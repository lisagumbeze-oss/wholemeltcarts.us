import { getBitcoinPaymentInstructions, isBitcoinPayment } from './payments.js';
import { signOrderToken } from './contactToken.js';

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatAddress(sd = {}) {
  const lines = [
    sd.address || sd.street || '',
    [sd.city, sd.state, sd.zip || sd.postalCode].filter(Boolean).join(', '),
    sd.country || '',
  ].filter(Boolean);
  return lines.length > 0 ? lines.map(esc).join('<br />') : 'Not provided';
}

function renderItemsRows(items = []) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) {
    return `<tr><td colspan="3" style="padding:12px;color:#766F63;font-size:13px;">No line items recorded.</td></tr>`;
  }
  return list
    .map((item) => {
      const qty = Number(item.qty || item.quantity || 1);
      const price = Number(item.price || 0);
      const lineTotal = price * qty;
      return `<tr>
        <td style="padding:11px 8px;border-bottom:1px solid #EAE4D8;font-size:13px;color:#181612;">
          <strong>${esc(item.name || 'Product')}</strong>
          ${item.variant ? `<div style="font-size:11px;color:#766F63;">${esc(item.variant)}</div>` : ''}
        </td>
        <td align="center" style="padding:11px 8px;border-bottom:1px solid #EAE4D8;font-size:13px;color:#4E493F;">&times; ${qty}</td>
        <td align="right" style="padding:11px 8px;border-bottom:1px solid #EAE4D8;font-size:13px;font-weight:700;color:#181612;">$${lineTotal.toFixed(2)}</td>
      </tr>`;
    })
    .join('');
}

export const getBaseTemplate = (content, preheader = 'Update from Whole Melt Extracts Official', orderId = '') => {
  const token = orderId ? signOrderToken(String(orderId)) : '';
  const contactQuery = token ? `ctx=order&t=${encodeURIComponent(token)}&loc=email` : 'loc=email';
  const waHref = `https://wholemeltcarts.us/contact/whatsapp?${contactQuery}`;
  const tgHref = `https://wholemeltcarts.us/contact/telegram?${contactQuery}`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <title>Whole Melt Extracts Official</title>
</head>
<body style="margin:0;padding:0;background:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,Helvetica,sans-serif;color:#181612;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF8F4;padding:30px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #EAE4D8;border-radius:14px;overflow:hidden;box-shadow:0 10px 30px rgba(24,22,18,0.06);">
          <tr>
            <td style="padding:26px 32px;background:#FAF8F4;text-align:center;border-bottom:3px solid #9A7422;">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:700;color:#9A7422;letter-spacing:0.04em;">Whole Melt Extracts</div>
              <div style="font-size:10px;color:#766F63;letter-spacing:0.22em;text-transform:uppercase;margin-top:4px;">Official Store · Atelier Collection</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${content}
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:26px;">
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
          <tr>
            <td style="padding:20px 32px;background:#F2EFE8;text-align:center;font-size:12px;color:#766F63;border-top:1px solid #EAE4D8;line-height:1.7;">
              Support: <a href="mailto:sales@wholemeltcarts.us" style="color:#9A7422;font-weight:600;text-decoration:none;">sales@wholemeltcarts.us</a><br />
              <a href="https://wholemeltcarts.us/deals" style="color:#545047;text-decoration:none;margin:0 6px;">Seasonal Deals</a> ·
              <a href="https://wholemeltcarts.us/lab-results" style="color:#545047;text-decoration:none;margin:0 6px;">Lab Hub</a> ·
              <a href="https://wholemeltcarts.us/shipping" style="color:#545047;text-decoration:none;margin:0 6px;">Shipping</a><br />
              &copy; ${new Date().getFullYear()} Whole Melt Extracts · <a href="https://wholemeltcarts.us" style="color:#9A7422;text-decoration:none;">wholemeltcarts.us</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

export const getOrderConfirmationTemplate = (orderId, customerName, items, total, shippingDetails = {}, paymentMethod = '') => {
  const isBtc = isBitcoinPayment(paymentMethod);
  const fullName = `${shippingDetails.firstName || customerName || ''} ${shippingDetails.lastName || ''}`.trim() || customerName || 'Customer';
  const cryptoNote = shippingDetails.cryptoDiscountApplied || isBtc
    ? `<tr><td colspan="2" style="padding:6px 0;font-size:13px;color:#1F5F4A;font-weight:700;">Crypto Discount Applied</td><td align="right" style="padding:6px 0;font-size:13px;color:#1F5F4A;font-weight:700;">10% OFF</td></tr>`
    : '';

  const btcBox = isBtc
    ? `<div style="margin:20px 0;padding:16px 18px;background:#FAF8F4;color:#181612;border-radius:10px;border:1px solid #EAE4D8;border-left:4px solid #9A7422;">${getBitcoinPaymentInstructions(orderId, total)}</div>`
    : `<div style="margin:20px 0;padding:14px 16px;background:#FAF8F4;border-left:3px solid #9A7422;border-radius:6px;font-size:13px;color:#4E493F;line-height:1.6;">
        If you selected a manual payment method (Zelle, CashApp, Venmo, Apple Cash, or Chime), please send a screenshot of your payment to <a href="mailto:sales@wholemeltcarts.us" style="color:#9A7422;font-weight:700;">sales@wholemeltcarts.us</a> with Order ID <strong>#${esc(orderId)}</strong>.
      </div>`;

  const content = `
    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:#1F5F4A;color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.1em;">ORDER RECEIVED</span>
    <h1 style="font-family:Georgia,serif;font-size:28px;margin:14px 0 10px;color:#181612;">Thank You For Your Order!</h1>
    <p style="font-size:15px;color:#4E493F;line-height:1.65;margin:0 0 20px;">
      Hi ${esc(fullName)}, we have received your order <strong>#${esc(orderId)}</strong>. Below is your complete order summary for your records.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF8F4;border:1px solid #EAE4D8;border-radius:10px;margin-bottom:20px;">
      <tr>
        <td style="padding:14px 16px;font-size:13px;color:#4E493F;line-height:1.6;" width="50%" valign="top">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#766F63;margin-bottom:4px;">Shipping To</div>
          <strong>${esc(fullName)}</strong><br />
          ${formatAddress(shippingDetails)}<br />
          ${shippingDetails.phone ? `Phone: ${esc(shippingDetails.phone)}<br />` : ''}
          ${shippingDetails.email ? esc(shippingDetails.email) : ''}
        </td>
        <td style="padding:14px 16px;font-size:13px;color:#4E493F;line-height:1.6;" width="50%" valign="top">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#766F63;margin-bottom:4px;">Order Info</div>
          <strong>Order #:</strong> ${esc(orderId)}<br />
          <strong>Payment:</strong> ${esc(paymentMethod)}<br />
          <strong>Status:</strong> Pending Verification
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:14px;">
      <thead>
        <tr>
          <th align="left" style="padding:8px;background:#F2EFE8;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#545047;">Item</th>
          <th align="center" style="padding:8px;background:#F2EFE8;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#545047;">Qty</th>
          <th align="right" style="padding:8px;background:#F2EFE8;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#545047;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${renderItemsRows(items)}
        ${cryptoNote}
        <tr>
          <td colspan="2" style="padding:14px 8px 4px;font-size:15px;font-weight:700;color:#181612;">Order Total (USD)</td>
          <td align="right" style="padding:14px 8px 4px;font-size:18px;font-weight:700;color:#9A7422;">$${Number(total).toFixed(2)}</td>
        </tr>
      </tbody>
    </table>

    ${btcBox}

    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px auto 0;">
      <tr>
        <td align="center" bgcolor="#9A7422" style="border-radius:8px;">
          <a href="https://wholemeltcarts.us/shop" style="display:inline-block;padding:13px 30px;font-size:13px;font-weight:700;color:#FFFFFF;text-decoration:none;text-transform:uppercase;letter-spacing:0.08em;">Continue Shopping</a>
        </td>
      </tr>
    </table>
  `;

  return getBaseTemplate(content, `Order #${orderId} received — $${Number(total).toFixed(2)}`);
};

export const getAdminOrderAlertTemplate = (orderId, customerName, customerEmail, items, total, paymentMethod, shippingDetails = {}) => {
  const isCrypto = shippingDetails.cryptoDiscountApplied || isBitcoinPayment(paymentMethod);
  const content = `
    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:#9A7422;color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.1em;">NEW ORDER ALERT</span>
    <h1 style="font-family:Georgia,serif;font-size:26px;margin:14px 0 8px;color:#181612;">New Order #${esc(orderId)}</h1>
    <p style="font-size:15px;color:#4E493F;margin:0 0 18px;">Total: <strong style="color:#181612;">$${Number(total).toFixed(2)}</strong> &middot; Method: <strong>${esc(paymentMethod)}</strong>${isCrypto ? ' (10% Crypto Discount)' : ''}</p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF8F4;border:1px solid #EAE4D8;border-radius:10px;margin-bottom:18px;">
      <tr>
        <td style="padding:14px 16px;font-size:13px;color:#4E493F;line-height:1.6;" width="50%" valign="top">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#766F63;margin-bottom:4px;">Customer</div>
          <strong>${esc(customerName)}</strong><br />
          ${esc(customerEmail)}<br />
          ${shippingDetails.phone ? `Phone: ${esc(shippingDetails.phone)}` : 'Phone: Not provided'}
        </td>
        <td style="padding:14px 16px;font-size:13px;color:#4E493F;line-height:1.6;" width="50%" valign="top">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#766F63;margin-bottom:4px;">Shipping Address</div>
          ${formatAddress(shippingDetails)}
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
      <thead>
        <tr>
          <th align="left" style="padding:8px;background:#F2EFE8;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#545047;">Item</th>
          <th align="center" style="padding:8px;background:#F2EFE8;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#545047;">Qty</th>
          <th align="right" style="padding:8px;background:#F2EFE8;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#545047;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${renderItemsRows(items)}
        <tr>
          <td colspan="2" style="padding:12px 8px 4px;font-size:15px;font-weight:700;color:#181612;">Order Total (USD)</td>
          <td align="right" style="padding:12px 8px 4px;font-size:18px;font-weight:700;color:#1F5F4A;">$${Number(total).toFixed(2)}</td>
        </tr>
      </tbody>
    </table>

    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:18px auto 0;">
      <tr>
        <td align="center" bgcolor="#181612" style="border-radius:8px;">
          <a href="https://wholemeltcarts.us/admin/orders" style="display:inline-block;padding:13px 28px;font-size:13px;font-weight:700;color:#F0D999;text-decoration:none;text-transform:uppercase;letter-spacing:0.08em;">Open Admin Orders</a>
        </td>
      </tr>
    </table>
  `;
  return getBaseTemplate(content, `New order #${orderId} - $${Number(total).toFixed(2)}`);
};

export const getPaymentClaimedAdminTemplate = (orderId, customerName, customerEmail, total, paymentMethod, paymentClaimedAt) => {
  const content = `
    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:#1F5F4A;color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.1em;">PAYMENT REPORTED</span>
    <h1 style="font-family:Georgia,serif;font-size:24px;margin:14px 0 10px;color:#181612;">Order #${esc(orderId)}</h1>
    <p style="font-size:15px;color:#4E493F;line-height:1.65;">
      <strong>${esc(customerName)}</strong> (${esc(customerEmail)}) clicked <em>I Have Paid</em> for <strong>$${Number(total).toFixed(2)}</strong> via <strong>${esc(paymentMethod)}</strong> at ${esc(paymentClaimedAt)}.
    </p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px auto 0;">
      <tr>
        <td align="center" bgcolor="#181612" style="border-radius:8px;">
          <a href="https://wholemeltcarts.us/admin/orders" style="display:inline-block;padding:12px 26px;font-size:13px;font-weight:700;color:#F0D999;text-decoration:none;text-transform:uppercase;letter-spacing:0.08em;">Verify Order</a>
        </td>
      </tr>
    </table>
  `;
  return getBaseTemplate(content, `Payment reported for order #${orderId}`);
};

export const getContactFormTemplate = (name, email, subject, message) => {
  const content = `
    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:#9A7422;color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.1em;">CONTACT INQUIRY</span>
    <h1 style="font-family:Georgia,serif;font-size:24px;margin:14px 0 10px;color:#181612;">${esc(subject || 'New Customer Inquiry')}</h1>
    <p style="font-size:14px;color:#4E493F;margin:0 0 14px;">From: <strong>${esc(name)}</strong> &lt;${esc(email)}&gt;</p>
    <div style="padding:16px;background:#FAF8F4;border-left:3px solid #9A7422;border-radius:6px;font-size:14px;color:#181612;line-height:1.65;white-space:pre-line;">${esc(message)}</div>
  `;
  return getBaseTemplate(content, `New inquiry from ${name}`);
};

export const getContactConfirmationTemplate = (name) => {
  const content = `
    <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 12px;color:#181612;">Message Received</h1>
    <p style="font-size:15px;color:#4E493F;line-height:1.65;">Hi ${esc(name)}, thank you for reaching out to Whole Melt Extracts Official. Our support team has received your message and will reply shortly.</p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px auto 0;">
      <tr>
        <td align="center" bgcolor="#9A7422" style="border-radius:8px;">
          <a href="https://wholemeltcarts.us/shop" style="display:inline-block;padding:12px 28px;font-size:13px;font-weight:700;color:#FFFFFF;text-decoration:none;text-transform:uppercase;letter-spacing:0.08em;">Visit Official Store</a>
        </td>
      </tr>
    </table>
  `;
  return getBaseTemplate(content, 'We received your message at Whole Melt Extracts');
};

export const getWholesaleInquiryTemplate = (name, email, businessName, location, volume, message) => {
  const content = `
    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:#1F5F4A;color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.1em;">WHOLESALE / INVOICE LEAD</span>
    <h1 style="font-family:Georgia,serif;font-size:24px;margin:14px 0 10px;color:#181612;">${esc(businessName)}</h1>
    <p style="font-size:14px;color:#4E493F;line-height:1.7;">
      <strong>Name:</strong> ${esc(name)}<br />
      <strong>Email:</strong> ${esc(email)}<br />
      <strong>Location:</strong> ${esc(location)}<br />
      <strong>Volume:</strong> ${esc(volume)}
    </p>
    <div style="margin-top:14px;padding:16px;background:#FAF8F4;border-left:3px solid #1F5F4A;border-radius:6px;font-size:14px;color:#181612;line-height:1.65;white-space:pre-line;">${esc(message)}</div>
  `;
  return getBaseTemplate(content, `Wholesale inquiry: ${businessName}`);
};

export const getWholesaleConfirmationTemplate = (name) => {
  const content = `
    <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 12px;color:#181612;">Wholesale Request Received</h1>
    <p style="font-size:15px;color:#4E493F;line-height:1.65;">Hi ${esc(name)}, our wholesale team has received your inquiry/proforma invoice request and will follow up shortly.</p>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px auto 0;">
      <tr>
        <td align="center" bgcolor="#9A7422" style="border-radius:8px;">
          <a href="https://wholemeltcarts.us/wholesale" style="display:inline-block;padding:12px 28px;font-size:13px;font-weight:700;color:#FFFFFF;text-decoration:none;text-transform:uppercase;letter-spacing:0.08em;">Open Bulk Order Builder</a>
        </td>
      </tr>
    </table>
  `;
  return getBaseTemplate(content, 'Whole Melt Extracts Wholesale Request Received');
};
