import nodemailer from 'nodemailer';
import { query } from './_utils/db.js';
import { getOrderConfirmationTemplate, getAdminOrderAlertTemplate } from './_utils/emailTemplates.js';
import { isBitcoinPayment, requiresBitcoinOnly } from './_utils/payments.js';

// Email Transporter (SMTP) - Using the provided credentials
const transporter = nodemailer.createTransport({
  host: 'server551.iseencloud.net',
  port: 465,
  secure: true, 
  auth: {
    user: 'sales@wholemeltscarts.us',
    pass: 'o28!iZY}POdRJ*iK'
  }
});

// Vercel Serverless Function signature
export default async function handler(req, res) {
  // Allow CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const { orderId, cart, cartTotal, form, paymentMethod, finalTotal } = req.body;

  if (requiresBitcoinOnly(finalTotal) && !isBitcoinPayment(paymentMethod)) {
    return res.status(400).json({
      success: false,
      error: 'Orders under $100 must be paid with Bitcoin.'
    });
  }

  try {
    // 1. Save order to Neon Postgres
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
        JSON.stringify(form ?? {})
      ]
    );

    // 2. Prepare Emails with Premium Templates
    const customerEmailHtml = getOrderConfirmationTemplate(orderId, form.firstName, cart, finalTotal, form, paymentMethod);
    const adminEmailHtml = getAdminOrderAlertTemplate(orderId, `${form.firstName} ${form.lastName}`, form.email, cart, finalTotal, paymentMethod, form);

    // 3. Send Emails
    // Send to Customer
    await transporter.sendMail({
      from: '"Whole Melt Extracts" <sales@wholemeltcarts.us>',
      to: form.email,
      subject: `Order Confirmation - ${orderId}`,
      html: customerEmailHtml
    });

    // Send to Admin
    await transporter.sendMail({
      from: '"Whole Melt Extracts" <sales@wholemeltcarts.us>',
      to: 'sales@wholemeltcarts.us',
      subject: `New Order Alert - ${orderId}`,
      html: adminEmailHtml
    });

    return res.status(200).json({ 
      success: true, 
      message: 'Order processed and premium emails sent.'
    });

  } catch (err) {
    console.error('Checkout Error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}
