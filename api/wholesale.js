import { sendEmail, getAdminEmail } from './_utils/resend.js';
import { getWholesaleInquiryTemplate, getWholesaleConfirmationTemplate } from './_utils/emailTemplates.js';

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

  const { name, email, business_name, location, estimated_volume, message } = req.body || {};

  if (!name || !email || !business_name || !location || !estimated_volume || !message) {
    return res.status(400).json({ success: false, error: 'Required fields missing.' });
  }

  try {
    const [adminResult, buyerResult] = await Promise.all([
      sendEmail({
        to: getAdminEmail(),
        replyTo: email,
        subject: `[WHOLESALE] ${business_name} - ${location}`,
        html: getWholesaleInquiryTemplate(name, email, business_name, location, estimated_volume, message),
        template: 'wholesale_admin',
      }),
      sendEmail({
        to: email,
        subject: 'Application Received: Whole Melt Extracts Distribution',
        html: getWholesaleConfirmationTemplate(name),
        template: 'wholesale_buyer',
      }),
    ]);

    if (adminResult.success === false && buyerResult.success === false) {
      return res.status(500).json({ success: false, error: 'Failed to dispatch inquiry.' });
    }

    return res.status(200).json({ success: true, message: 'Wholesale inquiry sent successfully.' });
  } catch (err) {
    console.error('Wholesale Form Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to dispatch inquiry.' });
  }
}
