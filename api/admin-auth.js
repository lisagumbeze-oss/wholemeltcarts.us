import { query } from './_utils/db.js';
import {
  verifyPassword,
  signSessionToken,
  getAdminSession,
  setSessionCookie,
  clearSessionCookie,
} from './_utils/auth.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    if (req.method === 'GET') {
      const session = getAdminSession(req);
      return res.status(200).json({ session: session ? { user: { id: session.sub, email: session.email, role: session.role } } : null });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method Not Allowed' });
    }

    const { action, email, password } = req.body || {};

    if (action === 'logout') {
      clearSessionCookie(res);
      return res.status(200).json({ success: true });
    }

    if (action === 'session') {
      const session = getAdminSession(req);
      return res.status(200).json({ session: session ? { user: { id: session.sub, email: session.email, role: session.role } } : null });
    }

    if (action === 'login') {
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const result = await query(
        'SELECT id, email, password_hash, role FROM public.admin_users WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [String(email).trim()]
      );

      const user = result.rows[0];
      if (!user || !verifyPassword(String(password), user.password_hash)) {
        return res.status(401).json({ error: 'Invalid login credentials' });
      }

      const token = signSessionToken({
        sub: user.id,
        email: user.email,
        role: user.role || 'admin',
      });
      setSessionCookie(res, token);

      return res.status(200).json({
        token,
        session: {
          user: {
            id: user.id,
            email: user.email,
            role: user.role || 'admin',
          },
        },
      });
    }

    return res.status(400).json({ error: 'Invalid action.' });
  } catch (err) {
    console.error('Admin auth error:', err);
    return res.status(500).json({ error: err.message });
  }
}
