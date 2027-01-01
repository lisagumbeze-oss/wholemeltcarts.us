import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { products as localCatalog } from './src/data/products.js';
import handleAiConcierge from './api/ai-concierge.js';
import handleDataApi from './api/data.js';
import handleAdminAuth from './api/admin-auth.js';
import handlePingDb from './api/ping-db.js';
import handleCheckout from './api/checkout.js';
import handleConfirmPayment from './api/confirm-payment.js';
import handleContact from './api/contact.js';
import handleContactRedirect from './api/_utils/contactChannelRedirect.js';
import handleWholesale from './api/wholesale.js';
import {
  getFeedOrigin,
  buildProductFeedItems,
  buildGoogleMerchantXml,
  buildGoogleMerchantCsv,
} from './api/productFeed.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ═══ Product feeds (dynamic; must precede static so /feed/* is never ambiguous) ═══
app.get('/feed/products.json', (req, res) => {
  try {
    const origin = getFeedOrigin(req);
    const items = buildProductFeedItems(localCatalog, origin);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json({
      title: 'Whole Melt Extracts — Product catalog',
      home_page_url: origin,
      feed_url: `${origin}/feed/products.json`,
      feeds: {
        json: `${origin}/feed/products.json`,
        csv: `${origin}/feed/products.csv`,
        xml: `${origin}/feed/products.xml`,
      },
      updated: new Date().toISOString(),
      item_count: items.length,
      items,
    });
  } catch (err) {
    console.error('Product JSON feed error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/feed/products.xml', (req, res) => {
  try {
    const origin = getFeedOrigin(req);
    const xml = buildGoogleMerchantXml(localCatalog, origin);
    res.setHeader('Content-Type', 'text/xml; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(xml);
  } catch (err) {
    console.error('Product XML feed error:', err);
    res.status(500).type('text/plain').send(err.message);
  }
});

app.get('/feed/products.csv', (req, res) => {
  try {
    const origin = getFeedOrigin(req);
    const csv = buildGoogleMerchantCsv(localCatalog, origin);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="products.csv"');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send('\uFEFF' + csv);
  } catch (err) {
    console.error('Product CSV feed error:', err);
    res.status(500).type('text/plain').send(err.message);
  }
});

// ═══ Contact Channel Redirects (WhatsApp / Telegram — server-side privacy) ═══
app.get('/contact/:channel', (req, res, next) => {
  const ch = String(req.params.channel || '').toLowerCase();
  if (ch !== 'whatsapp' && ch !== 'telegram') return next();
  return handleContactRedirect(req, res);
});

// Serve static files from the 'dist' directory
app.use(express.static('dist'));
// Fallback to 'public' for dev or if dist isn't built
app.use(express.static('public'));

// ═══ Form & Order APIs (Resend-backed, shared with Vercel serverless) ═══
app.post('/api/wholesale', handleWholesale);
app.post('/api/contact', handleContact);
app.post('/api/checkout', handleCheckout);
app.post('/api/confirm-payment', handleConfirmPayment);

// ═══ AI Concierge ═══
app.post('/api/chat', handleAiConcierge);

// ═══ Neon Data & Admin Auth APIs ═══
app.all('/api/data', handleDataApi);
app.all('/api/admin-auth', handleAdminAuth);
app.get('/api/ping-db', handlePingDb);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
