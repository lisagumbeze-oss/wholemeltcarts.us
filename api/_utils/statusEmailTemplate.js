function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const STATUS_COPY = {
  paid: {
    subject: (id) => `Payment confirmed for order #${id}`,
    heading: 'Payment Confirmed',
    badge: 'PAID',
    badgeColor: '#1F5F4A',
    body: 'We have verified your payment and your order is now confirmed. Thank you for shopping with Whole Melt Extracts.',
  },
  verified: {
    subject: (id) => `Payment confirmed for order #${id}`,
    heading: 'Payment Confirmed',
    badge: 'VERIFIED',
    badgeColor: '#1F5F4A',
    body: 'We have verified your payment and your order is now confirmed. Thank you for shopping with Whole Melt Extracts.',
  },
  processing: {
    subject: (id) => `Your order #${id} is being prepared`,
    heading: 'Order In Preparation',
    badge: 'PROCESSING',
    badgeColor: '#9A7422',
    body: 'Our fulfillment team is carefully preparing and packaging your order for discreet dispatch.',
  },
  shipped: {
    subject: (id) => `Your order #${id} has shipped`,
    heading: 'Your Order Has Shipped',
    badge: 'SHIPPED',
    badgeColor: '#1F5F4A',
    body: 'Good news — your order is on its way! Use the tracking details below to follow delivery.',
  },
  delivered: {
    subject: (id) => `Your order #${id} was delivered`,
    heading: 'Order Delivered',
    badge: 'DELIVERED',
    badgeColor: '#1F5F4A',
    body: 'Your order has been marked as delivered. We hope you enjoy your Whole Melt Extracts experience.',
  },
  cancelled: {
    subject: (id) => `Your order #${id} was cancelled`,
    heading: 'Order Cancelled',
    badge: 'CANCELLED',
    badgeColor: '#B33A3A',
    body: 'Your order has been cancelled. If you believe this was a mistake or have questions, please reply to this email.',
  },
  refunded: {
    subject: (id) => `Refund issued for order #${id}`,
    heading: 'Refund Issued',
    badge: 'REFUNDED',
    badgeColor: '#545047',
    body: 'A refund has been processed for your order. Please allow standard settlement time depending on your payment method.',
  },
};

export function getOrderStatusEmail({ orderId, customerName, status, total, trackingNumber = null }) {
  const key = String(status || '').toLowerCase();
  const cfg = STATUS_COPY[key];
  if (!cfg) return null;

  const firstName = esc((customerName || 'Valued Customer').split(' ')[0]);
  const safeId = esc(orderId);
  const safeTotal = Number.isFinite(Number(total)) ? `$${Number(total).toFixed(2)}` : '';
  const trackingBlock = trackingNumber
    ? `<div style="margin:20px 0;padding:14px 16px;background:#FAF8F4;border-left:3px solid #1F5F4A;border-radius:4px;font-size:14px;color:#181612;">
        <strong>Tracking Number:</strong> ${esc(trackingNumber)}
      </div>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="color-scheme" content="light dark" />
  <title>${esc(cfg.subject(orderId))}</title>
</head>
<body style="margin:0;padding:0;background:#FAF8F4;font-family:Arial,Helvetica,sans-serif;color:#181612;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF8F4;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #EAE4D8;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;background:#181612;text-align:center;">
              <div style="font-family:Georgia,serif;font-size:22px;font-weight:700;color:#F0D999;letter-spacing:0.04em;">Whole Melt Extracts</div>
              <div style="font-size:11px;color:#C4BEB0;letter-spacing:0.18em;text-transform:uppercase;margin-top:4px;">Official Store</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${cfg.badgeColor};color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.08em;">${cfg.badge}</span>
              <h1 style="font-family:Georgia,serif;font-size:26px;margin:14px 0 12px;color:#181612;">${cfg.heading}</h1>
              <p style="font-size:15px;line-height:1.6;color:#4E493F;margin:0 0 16px;">Hi ${firstName},</p>
              <p style="font-size:15px;line-height:1.6;color:#4E493F;margin:0 0 20px;">${cfg.body}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F2EFE8;border-radius:8px;padding:16px;">
                <tr>
                  <td style="font-size:13px;color:#545047;">Order Number</td>
                  <td align="right" style="font-size:14px;font-weight:700;color:#181612;">#${safeId}</td>
                </tr>
                ${safeTotal ? `<tr><td style="font-size:13px;color:#545047;padding-top:8px;">Order Total</td><td align="right" style="font-size:14px;font-weight:700;color:#181612;padding-top:8px;">${safeTotal}</td></tr>` : ''}
              </table>
              ${trackingBlock}
              <div style="margin-top:28px;text-align:center;">
                <a href="https://wholemeltcarts.us/shop" style="display:inline-block;padding:12px 28px;background:#9A7422;color:#FFFFFF;text-decoration:none;border-radius:6px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;">Visit Store</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background:#F2EFE8;text-align:center;font-size:12px;color:#766F63;border-top:1px solid #EAE4D8;">
              Questions? Reply to this email or contact <a href="mailto:sales@wholemeltcarts.us" style="color:#9A7422;">sales@wholemeltcarts.us</a><br />
              &copy; ${new Date().getFullYear()} Whole Melt Extracts · <a href="https://wholemeltcarts.us" style="color:#9A7422;">wholemeltcarts.us</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `Hi ${(customerName || 'Valued Customer').split(' ')[0]},\n\n${cfg.heading} — Order #${orderId}\n${cfg.body}${trackingNumber ? `\nTracking Number: ${trackingNumber}` : ''}${safeTotal ? `\nTotal: ${safeTotal}` : ''}\n\nQuestions? sales@wholemeltcarts.us\nhttps://wholemeltcarts.us`;

  return {
    subject: cfg.subject(orderId),
    html,
    text,
  };
}
