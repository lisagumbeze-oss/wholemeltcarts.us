import { query } from './db.js';

const QUALIFYING_STATUSES = ['verified', 'paid', 'processing', 'shipped', 'delivered'];

const US_STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  DC: 'Washington, D.C.',
};

let cache = { at: 0, data: null };
const CACHE_TTL_MS = 1000 * 60 * 3; // 3 minutes

function normalizeState(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const upper = trimmed.toUpperCase();
  if (US_STATES[upper]) return US_STATES[upper];
  return trimmed;
}

function formatTimeBucket(isoDate) {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(15, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

export async function getSocialProofNotifications() {
  if (process.env.SOCIAL_PROOF_ENABLED === 'false') {
    return { enabled: false, mode: 'disabled', items: [] };
  }

  if (cache.data && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.data;
  }

  const MIN_ORDERS = 5;
  const K_THRESHOLD = 3;
  const WINDOW_DAYS = 30;
  const MIN_DELAY_MS = 15 * 60 * 1000;

  const [ordersRes, productsRes] = await Promise.all([
    query(
      `SELECT status, created_at, items, shipping_details
       FROM public.orders
       WHERE LOWER(status) = ANY($1)
         AND created_at >= NOW() - ($2 || ' days')::interval
       ORDER BY created_at DESC
       LIMIT 50`,
      [QUALIFYING_STATUSES, String(WINDOW_DAYS)]
    ),
    query(
      `SELECT id, name, slug, price, original_price, images, category, created_at
       FROM public.products
       WHERE slug IS NOT NULL
       ORDER BY created_at DESC
       LIMIT 60`
    ),
  ]);

  const productsById = new Map();
  const productsBySlug = new Map();
  for (const p of productsRes.rows) {
    productsById.set(p.id, p);
    if (p.slug) productsBySlug.set(p.slug, p);
  }

  // Filter qualifying orders (exclude opted-out, test, too-recent, empty-items)
  const qualifying = [];
  const stateCounts = new Map();
  const countryCounts = new Map();

  for (const o of ordersRes.rows) {
    const ship = o.shipping_details || {};
    if (ship.socialProofOptOut === true) continue;
    if (ship.isTest === true) continue;
    const ageMs = Date.now() - new Date(o.created_at).getTime();
    if (ageMs < MIN_DELAY_MS) continue;
    const items = Array.isArray(o.items) ? o.items : [];
    if (items.length === 0) continue;

    const country = (ship.country || '').trim() || 'United States';
    const state = country === 'United States' || country === 'US' ? normalizeState(ship.state) : null;

    if (state) stateCounts.set(state, (stateCounts.get(state) || 0) + 1);
    countryCounts.set(country, (countryCounts.get(country) || 0) + 1);

    qualifying.push({ createdAt: o.created_at, items, state, country });
  }

  let result;

  if (qualifying.length >= MIN_ORDERS) {
    // Strictly real, anonymized purchase notifications
    const notices = [];
    const seenProductIds = new Set();

    for (const o of qualifying) {
      const firstItem = o.items[0];
      if (!firstItem) continue;
      const product = productsById.get(firstItem.id) || productsBySlug.get(firstItem.slug);
      if (!product || seenProductIds.has(product.id)) continue;
      seenProductIds.add(product.id);

      // k-anonymity broadening: state -> country
      let locationLabel = o.country;
      if (o.state && (stateCounts.get(o.state) || 0) >= K_THRESHOLD) {
        locationLabel = o.state;
      }

      const isPromo =
        product.original_price && Number(product.original_price) > Number(product.price);

      notices.push({
        type: 'purchase',
        productId: product.id,
        productName: product.name,
        productImage: Array.isArray(product.images) ? product.images[0] || '' : '',
        productUrl: `/product/${product.slug}`,
        productKind: isPromo ? 'promo' : 'retail',
        locationLabel,
        timeBucket: formatTimeBucket(o.createdAt),
      });

      if (notices.length >= 20) break;
    }

    result = {
      enabled: true,
      mode: 'real_orders',
      qualifyingOrderCount: qualifying.length,
      items: notices,
    };
  } else {
    // Honest fallback: real catalog highlights only (no fabricated buyers or locations)
    const fallbackItems = [];

    for (const p of productsRes.rows) {
      const hasDiscount =
        p.original_price && Number(p.original_price) > Number(p.price);
      if (hasDiscount) {
        fallbackItems.push({
          type: 'promo',
          productId: p.id,
          productName: p.name,
          productImage: Array.isArray(p.images) ? p.images[0] || '' : '',
          productUrl: `/product/${p.slug}`,
          productKind: 'promo',
          locationLabel: null,
          timeBucket: 'Current Offer',
        });
      }
      if (fallbackItems.length >= 4) break;
    }

    for (const p of productsRes.rows) {
      if (fallbackItems.some((item) => item.productId === p.id)) continue;
      fallbackItems.push({
        type: 'new_arrival',
        productId: p.id,
        productName: p.name,
        productImage: Array.isArray(p.images) ? p.images[0] || '' : '',
        productUrl: `/product/${p.slug}`,
        productKind: 'retail',
        locationLabel: null,
        timeBucket: 'In Stock Now',
      });
      if (fallbackItems.length >= 8) break;
    }

    result = {
      enabled: true,
      mode: 'truthful_fallback',
      qualifyingOrderCount: qualifying.length,
      items: fallbackItems,
    };
  }

  cache = { at: Date.now(), data: result };
  return result;
}
