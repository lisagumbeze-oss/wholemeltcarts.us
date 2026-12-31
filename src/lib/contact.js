import contactConfig from '../../contact-channels.config.json';

export const CONTACT_CONFIG = contactConfig;

export function isContactEnabled() {
  return Boolean(contactConfig?.enabled);
}

export function getEnabledChannels() {
  if (!isContactEnabled()) return [];
  const channels = [];
  if (contactConfig?.whatsapp?.enabled) channels.push('whatsapp');
  if (contactConfig?.telegram?.enabled) channels.push('telegram');
  return channels;
}

export function isPageExcluded(pathname = '') {
  if (!isContactEnabled()) return true;
  const list = contactConfig?.excludePages || [];
  return list.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function buildQuery(params) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

export function getContactHref(channel, params = {}) {
  const safeChannel = channel === 'telegram' ? 'telegram' : 'whatsapp';
  return `/contact/${safeChannel}${buildQuery(params)}`;
}

export function getProductContactHref(channel, product, { variant = null, qty = 1, loc = 'product_page' } = {}) {
  const p = product?.slug || product?.id || '';
  return getContactHref(channel, {
    p,
    v: variant || undefined,
    q: qty > 1 ? qty : undefined,
    loc,
  });
}

export function getCartContactHref(channel, cart = [], { loc = 'cart' } = {}) {
  const items = Array.isArray(cart)
    ? cart
        .slice(0, 15)
        .map((item) => `${item.id}:${Math.max(1, parseInt(item.qty, 10) || 1)}`)
        .join(',')
    : '';
  return getContactHref(channel, {
    ctx: 'cart',
    items: items || undefined,
    loc,
  });
}

export function getWholesaleContactHref(
  channel,
  { lines = [], category = '', invoiceNo = '', loc = 'wholesale' } = {}
) {
  const items = Array.isArray(lines) && lines.length > 0
    ? lines
        .slice(0, 15)
        .map((l) => `${l.product?.id || l.id}:${Math.max(1, parseInt(l.qty, 10) || 1)}`)
        .join(',')
    : '';
  return getContactHref(channel, {
    ctx: 'wholesale',
    items: items || undefined,
    cat: !items && category && category !== 'all' ? category : undefined,
    inv: invoiceNo || undefined,
    loc,
  });
}

export function getOrderContactHref(channel, orderToken, { loc = 'order' } = {}) {
  if (!orderToken) {
    return getGeneralContactHref(channel, { page: '/checkout', loc });
  }
  return getContactHref(channel, {
    ctx: 'order',
    t: orderToken,
    loc,
  });
}

export function getGeneralContactHref(channel, { page = '/', ctx = 'general', loc = 'general' } = {}) {
  return getContactHref(channel, {
    ctx,
    page: ctx === 'general' ? page : undefined,
    loc,
  });
}

// Analytics event (respects existing gtag; never records phone number, username, or PII)
export function trackContactClick({ channel, location, productId = '', category = '', pageType = '' }) {
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', 'contact_click', {
        channel,
        location,
        product_id: productId || undefined,
        category: category || undefined,
        page_type: pageType || undefined,
      });
    }
  } catch {
    // ignore analytics failures
  }
}

// Lightweight live page-context store so the floating dock reflects live PDP variant/qty or wholesale selection
let liveContext = null;
const listeners = new Set();

export function setLiveContactContext(ctx) {
  liveContext = ctx;
  listeners.forEach((fn) => fn(liveContext));
}

export function getLiveContactContext() {
  return liveContext;
}

export function subscribeLiveContactContext(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
