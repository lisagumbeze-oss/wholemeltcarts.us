import crypto from 'crypto';

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getSecret() {
  return (
    process.env.CONTACT_TOKEN_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.DATABASE_URL ||
    'wm-contact-order-token-fallback'
  );
}

/**
 * Create a signed, expiring token encoding an orderId for safe order-enquiry redirects.
 */
export function signOrderToken(orderId) {
  if (!orderId || typeof orderId !== 'string') return '';
  const cleanId = orderId.trim().slice(0, 48);
  if (!/^[A-Za-z0-9_-]{3,48}$/.test(cleanId)) return '';
  const exp = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ o: cleanId, e: exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

/**
 * Verify a signed order token and return the orderId if valid & unexpired, else null.
 */
export function verifyOrderToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expected = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.o !== 'string' || typeof parsed.e !== 'number') return null;
    if (Date.now() > parsed.e) return null;
    if (!/^[A-Za-z0-9_-]{3,48}$/.test(parsed.o)) return null;
    return parsed.o;
  } catch {
    return null;
  }
}
