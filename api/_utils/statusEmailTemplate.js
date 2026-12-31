import { signOrderToken } from './contactToken.js';

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const PROGRESS_STEPS = [
  { key: 'paid', label: 'Confirmed' },
  { key: 'processing', label: 'Preparing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

const STATUS_COPY = {
  paid: {
    subject: (id) => `Payment confirmed for order #${id}`,
    heading: 'Payment Confirmed',
    badge: 'PAID',
    badgeColor: '#1F5F4A',
    stepIndex: 0,
    body: 'Thank you — your payment has been verified and your order is now confirmed. Our team will begin preparing it for discreet dispatch shortly.',
    primaryCta: { label: 'Browse New Arrivals', url: 'https://wholemeltcarts.us/shop' },
  },
  verified: {
    subject: (id) => `Payment confirmed for order #${id}`,
    heading: 'Payment Confirmed',
    badge: 'VERIFIED',
    badgeColor: '#1F5F4A',
    stepIndex: 0,
    body: 'Thank you — your payment has been verified and your order is now confirmed. Our team will begin preparing it for discreet dispatch shortly.',
    primaryCta: { label: 'Browse New Arrivals', url: 'https://wholemeltcarts.us/shop' },
  },
  processing: {
    subject: (id) => `Your order #${id} is being prepared`,
    heading: 'Preparing Your Order',
    badge: 'PROCESSING',
    badgeColor: '#9A7422',
    stepIndex: 1,
    body: 'Your order is now being carefully packed in discreet, multi-layered protective packaging by our fulfillment team.',
    primaryCta: { label: 'Visit Lab & COA Hub', url: 'https://wholemeltcarts.us/lab-results' },
  },
  shipped: {
    subject: (id) => `Your order #${id} has shipped`,
    heading: 'Your Order Is On Its Way',
    badge: 'SHIPPED',
    badgeColor: '#1F5F4A',
    stepIndex: 2,
    body: 'Great news — your order has been dispatched and is in transit. Use the tracking details below to follow its progress to your door.',
    primaryCta: { label: 'Track / Shop Official Store', url: 'https://wholemeltcarts.us/shop' },
  },
  delivered: {
    subject: (id) => `Your order #${id} was delivered`,
    heading: 'Order Delivered',
    badge: 'DELIVERED',
    badgeColor: '#1F5F4A',
    stepIndex: 3,
    body: 'Your package has been marked as delivered. We hope you enjoy your Whole Melt Extracts order and thank you for choosing our official store.',
    primaryCta: { label: 'Shop Latest Drops', url: 'https://wholemeltcarts.us/shop' },
  },
  cancelled: {
    subject: (id) => `Your order #${id} was cancelled`,
    heading: 'Order Cancelled',
    badge: 'CANCELLED',
    badgeColor: '#B33A3A',
    stepIndex: -1,
    body: 'Your order has been cancelled. If you did not request this change or would like assistance placing a new order, reply to this email anytime.',
    primaryCta: { label: 'Return to Official Store', url: 'https://wholemeltcarts.us/shop' },
  },
  refunded: {
    subject: (id) => `Refund issued for order #${id}`,
    heading: 'Refund Processed',
    badge: 'REFUNDED',
    badgeColor: '#545047',
    stepIndex: -1,
    body: 'A refund has been processed for your order. Please allow standard settlement time depending on your payment method.',
    primaryCta: { label: 'Visit Official Store', url: 'https://wholemeltcarts.us/shop' },
  },
};

function renderProgressBar(activeIndex) {
  if (activeIndex < 0) return '';
  const cells = PROGRESS_STEPS.map((s, idx) => {
    const done = idx <= activeIndex;
    const barColor = done ? '#1F5F4A' : '#E5DFD3';
    const textColor = done ? '#181612' : '#968F82';
    const weight = idx === activeIndex ? '700' : '500';
    return `<td width="25%" style="padding:0 3px;vertical-align:top;">
      <div style="height:4px;border-radius:99px;background:${barColor};margin-bottom:6px;"></div>
      <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:${textColor};font-weight:${weight};text-align:center;">${s.label}</div>
    </td>`;
  }).join('');

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0 6px;"><tr>${cells}</tr></table>`;
}

export function getOrderStatusEmail({ orderId, customerName, status, total, trackingNumber = null, carrier = null }) {
  const key = String(status || '').toLowerCase();
  const cfg = STATUS_COPY[key];
  if (!cfg) return null;

  const firstName = esc((customerName || 'Valued Customer').split(' ')[0]);
  const safeId = esc(orderId);
  const safeTotal = Number.isFinite(Number(total)) ? `$${Number(total).toFixed(2)}` : '';

  const trackingBlock = trackingNumber
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;background:#F4F8F6;border-left:4px solid #1F5F4A;border-radius:6px;">
        <tr>
          <td style="padding:14px 18px;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#1F5F4A;font-weight:700;margin-bottom:4px;">${esc(carrier || 'Shipment')} Tracking Number</div>
            <div style="font-size:16px;font-weight:700;color:#181612;letter-spacing:0.02em;">${esc(trackingNumber)}</div>
          </td>
        </tr>
      </table>`
    : '';

  const orderToken = orderId ? signOrderToken(String(orderId)) : '';
  const contactQuery = orderToken ? `ctx=order&t=${encodeURIComponent(orderToken)}&loc=email` : 'loc=email';
  const waHref = `https://wholemeltcarts.us/contact/whatsapp?${contactQuery}`;
  const tgHref = `https://wholemeltcarts.us/contact/telegram?${contactQuery}`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <title>${esc(cfg.subject(orderId))}</title>
</head>
<body style="margin:0;padding:0;background:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,Helvetica,sans-serif;color:#181612;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(cfg.heading)} — Order #${safeId} from Whole Melt Extracts Official.</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF8F4;padding:32px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #EAE4D8;border-radius:14px;overflow:hidden;box-shadow:0 10px 30px rgba(24,22,18,0.06);">
          <!-- Header -->
          <tr>
            <td style="padding:28px 32px;background:#FAF8F4;text-align:center;border-bottom:3px solid #9A7422;">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:25px;font-weight:700;color:#9A7422;letter-spacing:0.04em;">Whole Melt Extracts</div>
              <div style="font-size:10px;color:#766F63;letter-spacing:0.22em;text-transform:uppercase;margin-top:5px;">Official Store · Atelier Collection</div>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:36px 32px 28px;">
              <div style="margin-bottom:14px;">
                <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:${cfg.badgeColor};color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.1em;">${cfg.badge}</span>
              </div>
              <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:29px;line-height:1.2;margin:0 0 14px;color:#181612;">${cfg.heading}</h1>
              <p style="font-size:15px;line-height:1.65;color:#4E493F;margin:0 0 12px;">Hi ${firstName},</p>
              <p style="font-size:15px;line-height:1.65;color:#4E493F;margin:0 0 22px;">${cfg.body}</p>

              ${renderProgressBar(cfg.stepIndex)}

              <!-- Order Summary Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0;background:#FAF8F4;border:1px solid #EAE4D8;border-radius:10px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#766F63;font-weight:600;">Order Number</td>
                        <td align="right" style="font-size:14px;font-weight:700;color:#181612;">#${safeId}</td>
                      </tr>
                      <tr>
                        <td style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#766F63;font-weight:600;padding-top:10px;">Status</td>
                        <td align="right" style="font-size:13px;font-weight:700;color:${cfg.badgeColor};padding-top:10px;">${cfg.badge}</td>
                      </tr>
                      ${safeTotal ? `<tr><td style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#766F63;font-weight:600;padding-top:10px;border-top:1px solid #EAE4D8;">Order Total</td><td align="right" style="font-size:16px;font-weight:700;color:#181612;padding-top:10px;border-top:1px solid #EAE4D8;">${safeTotal}</td></tr>` : ''}
                    </table>
                  </td>
                </tr>
              </table>

              ${trackingBlock}

              <!-- Primary CTA -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:26px auto 14px;">
                <tr>
                  <td align="center" bgcolor="#9A7422" style="border-radius:8px;">
                    <a href="${cfg.primaryCta.url}" style="display:inline-block;padding:14px 32px;font-size:13px;font-weight:700;color:#FFFFFF;text-decoration:none;text-transform:uppercase;letter-spacing:0.08em;">${cfg.primaryCta.label}</a>
                  </td>
                </tr>
              </table>

              <!-- Secondary Action Buttons -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px;">
                <tr>
                  <td width="34%" align="center" style="padding:0 4px;">
                    <a href="https://wholemeltcarts.us/wholesale" style="display:block;padding:11px 8px;border:1px solid #D8D1C2;border-radius:8px;font-size:12px;font-weight:700;color:#181612;text-decoration:none;text-align:center;">Bulk Deals</a>
                  </td>
                  <td width="33%" align="center" style="padding:0 4px;">
                    <a href="${waHref}" style="display:block;padding:11px 8px;border:1px solid #128C7E;border-radius:8px;font-size:12px;font-weight:700;color:#128C7E;text-decoration:none;text-align:center;">WhatsApp</a>
                  </td>
                  <td width="33%" align="center" style="padding:0 4px;">
                    <a href="${tgHref}" style="display:block;padding:11px 8px;border:1px solid #0088CC;border-radius:8px;font-size:12px;font-weight:700;color:#0088CC;text-decoration:none;text-align:center;">Telegram</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:22px 32px;background:#F2EFE8;text-align:center;font-size:12px;color:#766F63;border-top:1px solid #EAE4D8;line-height:1.7;">
              Need help with your order? Reply to this email or contact <a href="mailto:sales@wholemeltcarts.us" style="color:#9A7422;font-weight:600;text-decoration:none;">sales@wholemeltcarts.us</a><br />
              <a href="https://wholemeltcarts.us/deals" style="color:#545047;text-decoration:none;margin:0 6px;">Seasonal Deals</a> ·
              <a href="https://wholemeltcarts.us/lab-results" style="color:#545047;text-decoration:none;margin:0 6px;">Lab Hub</a> ·
              <a href="https://wholemeltcarts.us/shipping" style="color:#545047;text-decoration:none;margin:0 6px;">Shipping</a><br />
              &copy; ${new Date().getFullYear()} Whole Melt Extracts Official · <a href="https://wholemeltcarts.us" style="color:#9A7422;text-decoration:none;">wholemeltcarts.us</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `Hi ${(customerName || 'Valued Customer').split(' ')[0]},\n\n${cfg.heading} — Order #${orderId}\n${cfg.body}${trackingNumber ? `\n${carrier || 'Tracking'}: ${trackingNumber}` : ''}${safeTotal ? `\nOrder Total: ${safeTotal}` : ''}\n\n${cfg.primaryCta.label}: ${cfg.primaryCta.url}\nBulk Deals (Up to 30% Off): https://wholemeltcarts.us/wholesale\nSupport: sales@wholemeltcarts.us\nhttps://wholemeltcarts.us`;

  return { subject: cfg.subject(orderId), html, text };
}
