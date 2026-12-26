import { query } from './db.js';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

function getDefaultFrom() {
  return process.env.EMAIL_FROM || 'Whole Melt Extracts <sales@wholemeltcarts.us>';
}

export function getAdminEmail() {
  return process.env.EMAIL_TO || process.env.ADMIN_ORDER_EMAILS || 'sales@wholemeltcarts.us';
}

function maskEmail(addr) {
  if (!addr || !addr.includes('@')) return 'unknown';
  const [user, domain] = addr.split('@');
  return `${user.slice(0, 2)}***@${domain}`;
}

/**
 * Centralized Resend email sender with:
 * - Kill switch (EMAIL_ENABLED=false)
 * - Staging redirect (EMAIL_TEST_RECIPIENT)
 * - DB-backed idempotency via public.email_log (never sends same key twice)
 * - Resend Idempotency-Key header
 * - Never throws to block order creation or status updates
 */
export async function sendEmail({
  to,
  from,
  replyTo,
  subject,
  html,
  text,
  idempotencyKey = null,
  orderId = null,
  template = 'generic',
}) {
  if (process.env.EMAIL_ENABLED === 'false') {
    return { skipped: true, reason: 'EMAIL_ENABLED=false' };
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(`[Resend] Missing RESEND_API_KEY — skipped template=${template}`);
    return { skipped: true, reason: 'MISSING_RESEND_API_KEY' };
  }

  const recipient = process.env.EMAIL_TEST_RECIPIENT || to;
  if (!recipient) {
    return { skipped: true, reason: 'NO_RECIPIENT' };
  }

  // Idempotency guard via public.email_log
  if (idempotencyKey) {
    try {
      const insertRes = await query(
        `INSERT INTO public.email_log (idempotency_key, order_id, template, recipient_masked, status, attempts)
         VALUES ($1, $2, $3, $4, 'queued', 1)
         ON CONFLICT (idempotency_key) DO NOTHING
         RETURNING id`,
        [idempotencyKey, orderId, template, maskEmail(recipient)]
      );
      if (insertRes.rows.length === 0) {
        return { skipped: true, reason: 'DUPLICATE_IDEMPOTENCY_KEY', idempotencyKey };
      }
    } catch (logErr) {
      // If email_log table isn't ready yet, still proceed using Resend's Idempotency-Key header
      console.warn('[Resend] email_log insert warning:', logErr.message);
    }
  }

  const payload = {
    from: from || getDefaultFrom(),
    to: Array.isArray(recipient) ? recipient : [recipient],
    subject,
    html,
  };
  if (text) payload.text = text;
  if (replyTo) payload.reply_to = replyTo;

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  try {
    const resp = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({}));

    if (!resp.ok) {
      const errMsg = data?.message || data?.error || `Resend HTTP ${resp.status}`;
      console.error(`[Resend] Failed (${template}):`, errMsg);
      if (idempotencyKey) {
        await query(
          `UPDATE public.email_log SET status = 'failed', last_error = $1, updated_at = NOW() WHERE idempotency_key = $2`,
          [errMsg, idempotencyKey]
        ).catch(() => {});
      }
      return { success: false, error: errMsg };
    }

    if (idempotencyKey) {
      await query(
        `UPDATE public.email_log SET status = 'sent', resend_email_id = $1, updated_at = NOW() WHERE idempotency_key = $2`,
        [data?.id || null, idempotencyKey]
      ).catch(() => {});
    }

    return { success: true, id: data?.id || null };
  } catch (err) {
    console.error(`[Resend] Network error (${template}):`, err.message);
    if (idempotencyKey) {
      await query(
        `UPDATE public.email_log SET status = 'failed', last_error = $1, updated_at = NOW() WHERE idempotency_key = $2`,
        [err.message, idempotencyKey]
      ).catch(() => {});
    }
    return { success: false, error: err.message };
  }
}
