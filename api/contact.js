import { sendEmail, getAdminEmail } from './_utils/resend.js';
import { getContactFormTemplate, getContactConfirmationTemplate } from './_utils/emailTemplates.js';
import handleContactRedirect from './_utils/contactChannelRedirect.js';

export default async function handler(req, res) {
  // Handle /contact/whatsapp and /contact/telegram rewrites (?channel=whatsapp|telegram)
  if ((req.method === 'GET' || req.method === 'HEAD') && req.query?.channel) {
    return handleContactRedirect(req, res);
  }

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method Not Allowed' });
  }

  const { name, email, subject, message } = req.body || {};

  if (!name || !email || !message) {
    return res.status(400).json({ success: false, error: 'Required fields missing.' });
  }

  try {
    const [adminResult, customerResult] = await Promise.all([
      sendEmail({
        to: getAdminEmail(),
        replyTo: email,
        subject: `New Customer Inquiry: ${subject || 'No Subject'}`,
        html: getContactFormTemplate(name, email, subject, message),
        template: 'contact_admin',
      }),
      sendEmail({
        to: email,
        subject: 'We have received your message!',
        html: getContactConfirmationTemplate(name),
        template: 'contact_customer',
      }),
    ]);

    if (adminResult.success === false && customerResult.success === false) {
      return res.status(500).json({ success: false, error: 'Failed to send message. Please try again later.' });
    }

    return res.status(200).json({ success: true, message: 'Message sent successfully.' });
  } catch (err) {
    console.error('Contact Form Error:', err);
    return res.status(500).json({ success: false, error: 'Failed to send message. Please try again later.' });
  }
}
