import { query } from './_utils/db.js';

export default async function handler(req, res) {
  try {
    await query('SELECT id FROM public.orders LIMIT 1');
    console.log('Neon database ping successful.');
    return res.status(200).json({ success: true, message: 'Neon database pinged successfully.' });
  } catch (err) {
    console.error('Ping Exception:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}
