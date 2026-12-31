import { query } from './_utils/db.js';
import { sendEmail, getAdminEmail } from './_utils/resend.js';
import { getOrderConfirmationTemplate, getAdminOrderAlertTemplate } from './_utils/emailTemplates.js';
import { isBitcoinPayment, requiresBitcoinOnly } from './_utils/payments.js';
import { signOrderToken } from './_utils/contactToken.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const { orderId, cart, form, paymentMethod, finalTotal } = req.body;

  if (requiresBitcoinOnly(finalTotal) && !isBitcoinPayment(paymentMethod)) {
    return res.status(400).json({
      success: false,
      error: 'Orders under $100 must be paid with Bitcoin.',
    });
  }

  try {
    const cryptoApplied = isBitcoinPayment(paymentMethod);
    const shippingDetailsPayload = {
      ...(form ?? {}),
      cryptoDiscountApplied: cryptoApplied,
      cryptoDiscountPercent: cryptoApplied ? 10 : 0,
    };

    // 1. Save order to Neon Postgres (never blocked by email failures)
    await query(
      `INSERT INTO public.orders
        (id, customer_name, email, total, payment_method, account_detail, items, shipping_details, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, 'pending')`,
      [
        orderId,
        `${form.firstName} ${form.lastName}`,
        form.email,
        finalTotal,
        paymentMethod,
        form.email,
        JSON.stringify(cart ?? []),
        JSON.stringify(shippingDetailsPayload),
      ]
    );

    // 2. Prepare branded templates
    const customerEmailHtml = getOrderConfirmationTemplate(
      orderId,
      form.firstName,
      cart,
      finalTotal,
      form,
      paymentMethod
    );
    const adminEmailHtml = getAdminOrderAlertTemplate(
      orderId,
      `${form.firstName} ${form.lastName}`,
      form.email,
      cart,
      finalTotal,
      paymentMethod,
      form
    );

    // 3. New order rule: TWO SEPARATE sends (customer + admin) via Resend
    await Promise.all([
      sendEmail({
        to: form.email,
        subject: `Order #${orderId} received`,
        html: customerEmailHtml,
        idempotencyKey: `${orderId}:created:customer`,
        orderId,
        template: 'order_created_customer',
      }),
      sendEmail({
        to: getAdminEmail(),
        subject: `New order #${orderId} - $${Number(finalTotal).toFixed(2)} - ${form.firstName} ${form.lastName}`,
        html: adminEmailHtml,
        idempotencyKey: `${orderId}:created:admin`,
        orderId,
        template: 'order_created_admin',
      }),
    ]);

    return res.status(200).json({
      success: true,
      orderToken: signOrderToken(orderId),
      message: 'Order processed and emails queued via Resend.',
    });
  } catch (err) {
    console.error('Checkout Error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}
