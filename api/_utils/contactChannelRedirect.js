import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { products as localCatalog } from '../../src/data/products.js';
import { computeOrderSummary } from '../../src/lib/wholesalePricing.js';
import { query } from './db.js';
import { verifyOrderToken } from './contactToken.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.resolve(__dirname, '../../contact-channels.config.json');

const MAX_ENCODED_LEN = 1000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;

// In-memory rate limiter & aggregate click counters (no PII, no destination details)
const rateBuckets = new Map();
const clickCounters = new Map();

function loadConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return {
      enabled: true,
      linkMode: 'server',
      brand: 'Whole Melt Extracts',
      siteUrl: 'https://wholemeltcarts.us',
      currency: 'USD',
      currencySymbol: '$',
      whatsapp: { enabled: true },
      telegram: { enabled: true },
      showPriceInMessage: true,
      messageTemplates: {},
    };
  }
}

function normalizeWhatsApp(raw) {
  if (!raw) return null;
  const digits = String(raw).replace(/[\s\-()+\u00A0]/g, '');
  if (!/^[1-9][0-9]{7,14}$/.test(digits)) return null;
  return digits;
}

function normalizeTelegram(raw) {
  if (!raw) return null;
  let u = String(raw).trim();
  u = u.replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '');
  u = u.replace(/^@+/, '').split(/[/?#]/)[0];
  if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(u)) return null;
  return u;
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip) {
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
  }
  bucket.count += 1;
  rateBuckets.set(ip, bucket);

  // Periodic cleanup to bound memory
  if (rateBuckets.size > 1000) {
    for (const [key, b] of rateBuckets) {
      if (now - b.start > RATE_WINDOW_MS) rateBuckets.delete(key);
    }
  }
  return bucket.count <= RATE_LIMIT_MAX;
}

function recordClick(channel, loc) {
  const safeLoc = String(loc || 'unknown').replace(/[^a-z0-9_-]/gi, '').slice(0, 32) || 'unknown';
  const key = `${channel}:${safeLoc}`;
  clickCounters.set(key, (clickCounters.get(key) || 0) + 1);
}

function formatPrice(amount, config) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '';
  const sym = config.currencySymbol || '$';
  const curr = config.currency || 'USD';
  return `${sym}${num.toFixed(2)} ${curr}`;
}

function truncateMessageForUrl(message) {
  let text = String(message || '').trim();
  if (encodeURIComponent(text).length <= MAX_ENCODED_LEN) return text;
  while (text.length > 40 && encodeURIComponent(text + 'â€¦').length > MAX_ENCODED_LEN) {
    text = text.slice(0, -16).trimEnd();
  }
  return `${text}â€¦`;
}

async function resolveProductByIdOrSlug(identifier) {
  if (!identifier || typeof identifier !== 'string') return null;
  const clean = identifier.trim().slice(0, 140);
  if (!clean) return null;

  // Try database first for authoritative live pricing
  try {
    const res = await query(
      'SELECT id, slug, name, category, price, original_price, variations FROM public.products WHERE slug = $1 OR id::text = $1 LIMIT 1',
      [clean]
    );
    if (res?.rows?.[0]) return res.rows[0];
  } catch {
    // Fallback to local catalog if DB unavailable
  }

  return (
    localCatalog.find((p) => String(p.slug) === clean || String(p.id) === clean) || null
  );
}

function resolveCatalogItemSync(rawId) {
  if (!rawId) return { product: null, variant: null };
  const clean = String(rawId).trim();
  // Exact match on id or slug
  let product = localCatalog.find((p) => String(p.id) === clean || String(p.slug) === clean);
  if (product) return { product, variant: null };

  // Cart items with variation use `${product.id}-${variation.name}`
  const dashIdx = clean.indexOf('-');
  if (dashIdx > 0) {
    const baseId = clean.slice(0, dashIdx);
    const varName = clean.slice(dashIdx + 1);
    product = localCatalog.find((p) => String(p.id) === baseId);
    if (product && Array.isArray(product.variations)) {
      const matched = product.variations.find(
        (v) => String(v.name).toLowerCase() === varName.toLowerCase()
      );
      if (matched) return { product, variant: matched };
    }
    if (product) return { product, variant: null };
  }
  return { product: null, variant: null };
}

function parseItemPairs(rawItems) {
  if (!rawItems || typeof rawItems !== 'string') return [];
  return rawItems
    .split(',')
    .slice(0, 25)
    .map((pair) => {
      const lastColon = pair.lastIndexOf(':');
      if (lastColon <= 0) return null;
      const id = pair.slice(0, lastColon).trim();
      const qty = Math.min(9999, Math.max(1, parseInt(pair.slice(lastColon + 1), 10) || 1));
      if (!id) return null;
      return { id, qty };
    })
    .filter(Boolean);
}

const SAFE_PAGE_TITLES = {
  '/': 'Home',
  '/shop': 'Shop',
  '/cart': 'Shopping Cart',
  '/checkout': 'Checkout',
  '/contact': 'Contact Us',
  '/wholesale': 'Wholesale & Bulk Orders',
  '/deals': 'Deals',
  '/faq': 'FAQs',
  '/about': 'About Us',
  '/shipping': 'Shipping Information',
  '/strains': 'Strain Library',
  '/lab-results': 'Lab Results Hub',
  '/blog': 'Journal',
  '/wishlist': 'Wishlist',
  '/how-to-pay-with-crypto': 'How to Pay with Crypto',
  '/privacy': 'Privacy Policy',
  '/terms': 'Terms of Service',
};

function sanitizePagePath(rawPage) {
  if (!rawPage || typeof rawPage !== 'string') return '/';
  const cleaned = rawPage.trim().split(/[?#]/)[0];
  if (!cleaned.startsWith('/') || cleaned.startsWith('//') || cleaned.includes('..')) {
    return '/';
  }
  if (!/^\/[A-Za-z0-9/_-]{0,120}$/.test(cleaned)) return '/';
  return cleaned;
}

function withUtm(url, channel, campaign) {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}utm_source=${encodeURIComponent(channel)}&utm_medium=chat&utm_campaign=${encodeURIComponent(campaign)}`;
}

async function buildMessage({ channel, queryParams, config }) {
  const brand = config.brand || 'Whole Melt Extracts';
  const siteUrl = (config.siteUrl || 'https://wholemeltcarts.us').replace(/\/+$/, '');
  const templates = config.messageTemplates || {};

  const ctx = String(queryParams.ctx || '').toLowerCase();
  const productParam = queryParams.p ? String(queryParams.p).trim() : '';

  // 1. Product enquiry
  if (productParam) {
    const product = await resolveProductByIdOrSlug(productParam);
    if (product) {
      const qty = Math.min(999, Math.max(1, parseInt(queryParams.q, 10) || 1));
      const variantParam = queryParams.v ? String(queryParams.v).trim() : '';
      let matchedVariant = null;
      if (variantParam && Array.isArray(product.variations)) {
        matchedVariant = product.variations.find(
          (v) => String(v.name).toLowerCase() === variantParam.toLowerCase()
        );
      }

      const unitPrice = matchedVariant ? matchedVariant.price : product.price;
      const canonicalUrl = `${siteUrl}/product/${encodeURIComponent(product.slug || product.id)}`;
      const trackedUrl = withUtm(canonicalUrl, channel, 'product_enquiry');

      const greeting = (templates.product?.greeting || "Hello {Brand}, I'm interested in this product:")
        .replace('{Brand}', brand);
      const closing = templates.product?.closing || 'Is it available?';

      const lines = [greeting, product.name];
      if (matchedVariant) lines.push(`Variant: ${matchedVariant.name}`);
      if (qty > 1) lines.push(`Quantity: ${qty}`);
      if (config.showPriceInMessage && unitPrice != null) {
        lines.push(`Price: ${formatPrice(unitPrice, config)}`);
      }
      if (product.id) lines.push(`SKU: ${product.id}`);
      lines.push(trackedUrl);
      lines.push(closing);
      return lines.join('\n');
    }
    // Tampered or unknown product ID -> safe general fallback
  }

  // 2. Order confirmation enquiry (signed, expiring token only)
  if (ctx === 'order' && queryParams.t) {
    const verifiedOrderId = verifyOrderToken(String(queryParams.t));
    if (verifiedOrderId) {
      return (templates.order?.greeting || 'Hello {Brand}, I have a question about my order #{OrderId}.')
        .replace('{Brand}', brand)
        .replace('{OrderId}', verifiedOrderId);
    }
  }

  // 3. Cart enquiry
  if (ctx === 'cart') {
    const greeting = (templates.cart?.greeting || 'Hello {Brand}, I need help with my cart:')
      .replace('{Brand}', brand);
    const pairs = parseItemPairs(queryParams.items);
    const resolved = [];
    let total = 0;

    for (const pair of pairs) {
      const { product, variant } = resolveCatalogItemSync(pair.id);
      if (!product) continue;
      const unitPrice = parseFloat(variant ? variant.price : product.price) || 0;
      const name = variant ? `${product.name} (${variant.name})` : product.name;
      total += unitPrice * pair.qty;
      resolved.push({ name, qty: pair.qty });
    }

    if (resolved.length > 0) {
      const shown = resolved.slice(0, 10);
      const lines = [greeting, ...shown.map((item) => `- ${item.name} x ${item.qty}`)];
      if (resolved.length > 10) {
        lines.push(`...and ${resolved.length - 10} more item(s)`);
      }
      if (config.showPriceInMessage && total > 0) {
        lines.push(`Cart total: ${formatPrice(total, config)}`);
      }
      lines.push(withUtm(`${siteUrl}/cart`, channel, 'cart_enquiry'));
      return lines.join('\n');
    }

    return `${greeting}\n${withUtm(`${siteUrl}/cart`, channel, 'cart_enquiry')}`;
  }

  // 4. Wholesale / bulk enquiry
  if (ctx === 'wholesale') {
    const pairs = parseItemPairs(queryParams.items);
    const entries = [];
    for (const pair of pairs) {
      const { product } = resolveCatalogItemSync(pair.id);
      if (product) entries.push({ product, qty: pair.qty });
    }

    const rawInv = queryParams.inv ? String(queryParams.inv).trim() : '';
    const safeInv = /^WM-INV-[A-Z0-9-]{4,24}$/i.test(rawInv) ? rawInv : '';

    if (entries.length > 0) {
      const summary = computeOrderSummary(entries);
      const greeting = (templates.wholesale?.greeting || "Hello {Brand}, I'm inquiring about a wholesale order:")
        .replace('{Brand}', brand);
      const lines = [greeting];
      if (safeInv) lines.push(`Invoice #: ${safeInv}`);
      const shown = summary.lines.slice(0, 10);
      for (const line of shown) {
        lines.push(`- ${line.product.name} x ${line.qty}`);
      }
      if (summary.lines.length > 10) {
        lines.push(`...and ${summary.lines.length - 10} more item(s)`);
      }
      lines.push(`Total units: ${summary.totalQty} (${summary.activeTier.label})`);
      if (config.showPriceInMessage) {
        lines.push(`Estimated total: ${formatPrice(summary.grandTotal, config)}`);
      }
      lines.push(withUtm(`${siteUrl}/wholesale`, channel, 'wholesale_enquiry'));
      return lines.join('\n');
    }

    const rawCat = queryParams.cat ? String(queryParams.cat).trim().toLowerCase() : '';
    const knownCategories = new Set(localCatalog.map((p) => String(p.category || '').toLowerCase()));
    const categoryLabel = knownCategories.has(rawCat) ? rawCat.replace(/-/g, ' ') : 'your catalog';
    const emptyMsg = (templates.wholesale?.emptyCategory || "Hello {Brand}, I'm interested in bulk pricing for {Category}.")
      .replace('{Brand}', brand)
      .replace('{Category}', categoryLabel);
    const lines = [emptyMsg];
    if (safeInv) lines.push(`Invoice #: ${safeInv}`);
    lines.push(withUtm(`${siteUrl}/wholesale`, channel, 'wholesale_enquiry'));
    return lines.join('\n');
  }

  // 5. Crypto payment guide enquiry
  if (ctx === 'crypto') {
    const cryptoMsg = (
      templates.crypto?.greeting ||
      "Hello {Brand}, I'm ready to send my completed Bitcoin payment screenshot for my order on wholemeltcarts.us."
    ).replace('{Brand}', brand);
    return `${cryptoMsg}\n${withUtm(`${siteUrl}/how-to-pay-with-crypto`, channel, 'crypto_support')}`;
  }

  // 6. General / page-aware fallback
  const safePath = sanitizePagePath(queryParams.page);
  const pageTitle =
    SAFE_PAGE_TITLES[safePath] ||
    (safePath.startsWith('/blog/') ? 'Journal Article' : 'Whole Melt Extracts');
  const greeting = (templates.general?.greeting || 'Hello {Brand}, I have a question.')
    .replace('{Brand}', brand);
  const pageUrl = withUtm(`${siteUrl}${safePath === '/' ? '' : safePath}`, channel, 'general_enquiry');
  return `${greeting}\nPage: ${pageTitle}\n${pageUrl}`;
}

export default async function handler(req, res) {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.status(405).send('Method Not Allowed');
  }

  const channel = String(req.params?.channel || req.query?.channel || '').toLowerCase();
  if (channel !== 'whatsapp' && channel !== 'telegram') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.status(404).send('Not Found');
  }

  const config = loadConfig();
  if (!config.enabled || !config[channel]?.enabled) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.status(404).send('Channel Disabled');
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    res.setHeader('Retry-After', '60');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.status(429).send('Too Many Requests');
  }

  const destination =
    channel === 'whatsapp'
      ? normalizeWhatsApp(process.env.WHATSAPP_NUMBER)
      : normalizeTelegram(process.env.TELEGRAM_USERNAME);

  if (!destination) {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.status(503).send('Contact channel not configured');
  }

  const rawMessage = await buildMessage({
    channel,
    queryParams: req.query || {},
    config,
  });
  const finalMessage = truncateMessageForUrl(rawMessage);
  const encodedText = encodeURIComponent(finalMessage);

  recordClick(channel, req.query?.loc);

  const targetUrl =
    channel === 'whatsapp'
      ? `https://wa.me/${destination}?text=${encodedText}`
      : `https://t.me/${destination}?text=${encodedText}`;

  res.setHeader('Location', targetUrl);
  return res.status(302).end();
}
