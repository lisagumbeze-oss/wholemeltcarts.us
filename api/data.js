import crypto from 'crypto';
import { query } from './_utils/db.js';
import { getAdminSession } from './_utils/auth.js';
import { getSocialProofNotifications } from './_utils/socialProof.js';
import { sendEmail, getAdminEmail } from './_utils/resend.js';
import { getOrderStatusEmail } from './_utils/statusEmailTemplate.js';

const TABLE_CONFIG = {
  products: {
    publicRead: true,
    pk: 'id',
    columns: new Set([
      'id', 'name', 'type', 'price', 'images', 'original_price',
      'description', 'category', 'strain', 'slug', 'created_at',
    ]),
  },
  categories: {
    publicRead: true,
    pk: 'id',
    columns: new Set(['id', 'name', 'count']),
  },
  orders: {
    publicRead: false,
    pk: 'id',
    columns: new Set([
      'id', 'customer_name', 'email', 'total', 'payment_method',
      'account_detail', 'items', 'shipping_details', 'status', 'created_at',
    ]),
  },
  settings: {
    publicRead: true,
    pk: 'id',
    columns: new Set(['id', 'type', 'config', 'status']),
  },
  coupons: {
    publicRead: true,
    pk: 'id',
    columns: new Set([
      'id', 'code', 'description', 'discount_type', 'amount',
      'min_spend', 'max_spend', 'usage_limit', 'usage_count',
      'expires_at', 'status', 'created_at',
    ]),
  },
  blog_posts: {
    publicRead: true,
    pk: 'id',
    columns: new Set([
      'id', 'title', 'slug', 'excerpt', 'content', 'image',
      'category', 'author', 'status', 'seo_title', 'seo_description',
      'date', 'created_at',
    ]),
  },
  seo_settings: {
    publicRead: true,
    pk: 'id',
    columns: new Set([
      'id', 'site_title', 'site_description', 'og_image',
      'robots_txt', 'google_analytics_id', 'facebook_pixel_id',
      'created_at', 'updated_at',
    ]),
  },
};

function sanitizeColumns(tableCfg, columns) {
  if (!columns || columns === '*') return '*';
  const list = String(columns)
    .split(',')
    .map(c => c.trim())
    .filter(c => tableCfg.columns.has(c));
  return list.length > 0 ? list.map(c => `"${c}"`).join(', ') : '*';
}

function buildWhereClause(tableCfg, filters, params) {
  const clauses = [];

  for (const f of filters || []) {
    if (f.type === 'eq' && tableCfg.columns.has(f.column)) {
      params.push(f.value);
      clauses.push(`"${f.column}" = $${params.length}`);
    } else if (f.type === 'in' && tableCfg.columns.has(f.column) && Array.isArray(f.values)) {
      if (f.values.length === 0) {
        clauses.push('1 = 0');
      } else {
        params.push(f.values);
        clauses.push(`"${f.column}" = ANY($${params.length})`);
      }
    } else if (f.type === 'ilike' && tableCfg.columns.has(f.column)) {
      params.push(String(f.value));
      clauses.push(`"${f.column}"::text ILIKE $${params.length}`);
    } else if (f.type === 'or' && typeof f.expr === 'string') {
      // Supports Supabase-style "col1.ilike.%q%,col2.ilike.%q%"
      const parts = f.expr.split(',').map(p => p.trim()).filter(Boolean);
      const orClauses = [];
      for (const part of parts) {
        const m = part.match(/^([a-zA-Z0-9_]+)\.(ilike|eq)\.(.+)$/);
        if (!m) continue;
        const [, col, op, val] = m;
        if (!tableCfg.columns.has(col)) continue;
        params.push(val);
        if (op === 'ilike') {
          orClauses.push(`"${col}"::text ILIKE $${params.length}`);
        } else {
          orClauses.push(`"${col}" = $${params.length}`);
        }
      }
      if (orClauses.length > 0) {
        clauses.push(`(${orClauses.join(' OR ')})`);
      }
    }
  }

  return clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
}

function normalizeWriteValue(table, key, value) {
  if (table === 'orders' && (key === 'items' || key === 'shipping_details')) {
    return typeof value === 'string' ? value : JSON.stringify(value ?? (key === 'items' ? [] : {}));
  }
  if (table === 'settings' && key === 'config') {
    return typeof value === 'string' ? value : JSON.stringify(value ?? {});
  }
  if (table === 'products' && key === 'images') {
    return Array.isArray(value) ? value : [];
  }
  if (value === '') {
    if (key === 'expires_at' || key === 'original_price' || key === 'usage_limit' || key === 'max_spend') {
      return null;
    }
  }
  return value;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: { message: 'Method Not Allowed' } });
  }

  const isGet = req.method === 'GET';
  const parseJsonQuery = (val, fallback) => {
    if (typeof val !== 'string' || !val) return fallback;
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  };

  try {
    const q = req.query || {};
    const {
      table,
      action = 'select',
      columns = '*',
      filters = [],
      order = null,
      limit = null,
      range = null,
      single = false,
      count = null,
      payload = null,
    } = isGet
      ? {
          table: typeof q.table === 'string' ? q.table : undefined,
          action: typeof q.action === 'string' ? q.action : 'select',
          columns: typeof q.columns === 'string' ? q.columns : '*',
          filters: parseJsonQuery(q.filters, []),
          order: parseJsonQuery(q.order, null),
          limit: q.limit != null && q.limit !== '' ? Number.parseInt(String(q.limit), 10) : null,
          range: parseJsonQuery(q.range, null),
          single: q.single === 'true' || q.single === '1',
          count: typeof q.count === 'string' && q.count ? q.count : null,
          payload: null,
        }
      : req.body || {};

    if (isGet && action !== 'select' && action !== 'social_proof') {
      return res.status(405).json({ data: null, error: { message: 'Method Not Allowed' } });
    }

    if (action === 'social_proof') {
      const sp = await getSocialProofNotifications();
      res.setHeader(
        'Cache-Control',
        isGet ? 'public, s-maxage=300, stale-while-revalidate=3600' : 'no-store'
      );
      return res.status(200).json(sp);
    }

    if (action === 'send_order_update') {
      const session = getAdminSession(req);
      if (!session) {
        return res.status(401).json({ data: null, error: { message: 'Unauthorized' } });
      }
      const {
        orderId,
        updateId,
        type = 'message',
        subject,
        message = '',
        carrier = '',
        trackingNumber = '',
        newStatus = null,
        copyToAdmin = false,
      } = payload || {};

      if (!orderId || !subject) {
        return res.status(400).json({ data: null, error: { message: 'orderId and subject are required.' } });
      }

      const orderRes = await query('SELECT * FROM public.orders WHERE id = $1 LIMIT 1', [orderId]);
      const order = orderRes.rows[0];
      if (!order) {
        return res.status(404).json({ data: null, error: { message: 'Order not found.' } });
      }

      const esc = (v) =>
        String(v ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');

      // Save tracking / linked status back to order (single email only — never double-send status alert)
      const shipDetails = { ...(order.shipping_details || {}) };
      if (trackingNumber) shipDetails.tracking_number = trackingNumber;
      if (carrier) shipDetails.carrier = carrier;

      if (newStatus) {
        await query(
          'UPDATE public.orders SET status = $1, shipping_details = $2::jsonb WHERE id = $3',
          [newStatus, JSON.stringify(shipDetails), orderId]
        );
      } else if (trackingNumber || carrier) {
        await query(
          'UPDATE public.orders SET shipping_details = $1::jsonb WHERE id = $2',
          [JSON.stringify(shipDetails), orderId]
        );
      }

      const trackingHtml = trackingNumber
        ? `<div style="margin:18px 0;padding:12px 16px;background:#FAF8F4;border-left:3px solid #1F5F4A;border-radius:4px;font-size:14px;"><strong>${esc(carrier || 'Carrier')}:</strong> ${esc(trackingNumber)}</div>`
        : '';

      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8" /></head><body style="margin:0;padding:0;background:#FAF8F4;font-family:Arial,sans-serif;color:#181612;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;background:#FAF8F4;"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #EAE4D8;border-radius:10px;overflow:hidden;"><tr><td style="padding:22px 28px;background:#181612;text-align:center;"><div style="font-family:Georgia,serif;font-size:21px;font-weight:700;color:#F0D999;">Whole Melt Extracts</div></td></tr><tr><td style="padding:28px;"><h1 style="font-family:Georgia,serif;font-size:24px;margin:0 0 12px;color:#181612;">Order #${esc(order.id)} Update</h1><p style="font-size:15px;color:#4E493F;line-height:1.6;">Hi ${esc((order.customer_name || 'Valued Customer').split(' ')[0])},</p>${trackingHtml}<p style="font-size:15px;color:#4E493F;line-height:1.65;white-space:pre-line;">${esc(message)}</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:20px;background:#F2EFE8;border-radius:8px;padding:14px;"><tr><td style="font-size:13px;color:#545047;">Order Total</td><td align="right" style="font-size:14px;font-weight:700;color:#181612;">$${Number(order.total).toFixed(2)}</td></tr></table></td></tr><tr><td style="padding:18px 28px;background:#F2EFE8;text-align:center;font-size:12px;color:#766F63;">Questions? Reply to <a href="mailto:sales@wholemeltcarts.us" style="color:#9A7422;">sales@wholemeltcarts.us</a></td></tr></table></td></tr></table></body></html>`;

      const text = `Order #${order.id} Update\n\nHi ${(order.customer_name || 'Valued Customer').split(' ')[0]},\n${trackingNumber ? `${carrier || 'Carrier'}: ${trackingNumber}\n` : ''}${message}\n\nOrder Total: $${Number(order.total).toFixed(2)}\nQuestions? sales@wholemeltcarts.us`;

      // Use the linked status key when newStatus is set so automatic webhooks cannot double-send
      const idempotencyKey = newStatus
        ? `${order.id}:status:${String(newStatus).toLowerCase()}:customer`
        : `${order.id}:update:${updateId || Date.now()}:customer`;

      const sendResult = await sendEmail({
        to: order.email,
        subject,
        html,
        text,
        idempotencyKey,
        orderId: order.id,
        template: `admin_order_update_${type}`,
      });

      if (copyToAdmin) {
        await sendEmail({
          to: getAdminEmail(),
          subject: `[Copy] ${subject}`,
          html,
          text,
          idempotencyKey: `${idempotencyKey}:admin_copy`,
          orderId: order.id,
          template: `admin_order_update_copy_${type}`,
        });
      }

      return res.status(200).json({ data: sendResult, error: null });
    }

    const tableCfg = TABLE_CONFIG[table];
    if (!tableCfg) {
      return res.status(400).json({ data: null, error: { message: `Invalid table: ${table}` } });
    }

    const session = isGet ? null : getAdminSession(req);
    const isAdmin = Boolean(session);

    if ((action !== 'select' || !tableCfg.publicRead) && !isAdmin) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(401).json({ data: null, error: { message: 'Unauthorized' } });
    }

    if (action === 'select') {
      if (isGet && tableCfg.publicRead) {
        res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      } else {
        res.setHeader('Cache-Control', 'no-store');
      }
      const params = [];
      const selectCols = sanitizeColumns(tableCfg, columns);
      const effectiveFilters = [...(filters || [])];

      // Public reads of coupons only see active coupons
      if (!isAdmin && table === 'coupons') {
        effectiveFilters.push({ type: 'eq', column: 'status', value: 'active' });
      }
      // Public reads of blog_posts only see published posts
      if (!isAdmin && table === 'blog_posts') {
        effectiveFilters.push({ type: 'eq', column: 'status', value: 'published' });
      }

      const whereSql = buildWhereClause(tableCfg, effectiveFilters, params);

      let totalCount = null;
      if (count === 'exact') {
        const countRes = await query(`SELECT COUNT(*)::int AS cnt FROM public."${table}" ${whereSql}`, params);
        totalCount = countRes.rows[0]?.cnt ?? 0;
      }

      let orderSql = '';
      if (order && tableCfg.columns.has(order.column)) {
        const dir = order.ascending === false ? 'DESC' : 'ASC';
        orderSql = `ORDER BY "${order.column}" ${dir}`;
      }

      let limitSql = '';
      if (range && Number.isInteger(range.from) && Number.isInteger(range.to) && range.to >= range.from) {
        const lim = range.to - range.from + 1;
        params.push(lim, range.from);
        limitSql = `LIMIT $${params.length - 1} OFFSET $${params.length}`;
      } else if (Number.isInteger(limit) && limit > 0) {
        params.push(limit);
        limitSql = `LIMIT $${params.length}`;
      }

      const sql = `SELECT ${selectCols} FROM public."${table}" ${whereSql} ${orderSql} ${limitSql}`;
      const result = await query(sql, params);

      if (single) {
        if (result.rows.length === 0) {
          return res.status(200).json({ data: null, count: totalCount, error: { message: 'Row not found', code: 'PGRST116' } });
        }
        return res.status(200).json({ data: result.rows[0], count: totalCount, error: null });
      }

      return res.status(200).json({ data: result.rows, count: totalCount, error: null });
    }

    if (action === 'insert') {
      const rows = Array.isArray(payload) ? payload : [payload];
      const inserted = [];
      for (const rawRow of rows) {
        const row = { ...rawRow };
        if (table === 'products' && !row.id) {
          row.id = row.slug || `prod-${crypto.randomUUID().slice(0, 8)}`;
        }
        if (table === 'categories' && !row.id) {
          row.id = String(row.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        }
        const entries = Object.entries(row).filter(([k]) => tableCfg.columns.has(k));
        if (entries.length === 0) continue;

        const cols = entries.map(([k]) => `"${k}"`).join(', ');
        const params = entries.map(([k, v]) => normalizeWriteValue(table, k, v));
        const placeholders = params.map((_, idx) => `$${idx + 1}`).join(', ');
        const r = await query(
          `INSERT INTO public."${table}" (${cols}) VALUES (${placeholders}) RETURNING *`,
          params
        );
        if (r.rows[0]) inserted.push(r.rows[0]);
      }
      return res.status(200).json({ data: single ? inserted[0] || null : inserted, error: null });
    }

    if (action === 'update') {
      const entries = Object.entries(payload || {}).filter(
        ([k]) => tableCfg.columns.has(k) && k !== tableCfg.pk
      );
      if (entries.length === 0) {
        return res.status(200).json({ data: [], error: null });
      }
      const params = [];
      const sets = entries.map(([k, v]) => {
        params.push(normalizeWriteValue(table, k, v));
        return `"${k}" = $${params.length}`;
      });
      const whereSql = buildWhereClause(tableCfg, filters, params);
      if (!whereSql) {
        return res.status(400).json({ data: null, error: { message: 'Update requires a filter.' } });
      }
      // Capture previous statuses before updating orders so we only email on REAL transitions
      let previousOrdersById = null;
      if (table === 'orders' && payload && Object.prototype.hasOwnProperty.call(payload, 'status')) {
        const preParams = [];
        const preWhere = buildWhereClause(tableCfg, filters, preParams);
        const preRes = await query(
          `SELECT id, status, email, customer_name, total FROM public.orders ${preWhere}`,
          preParams
        );
        previousOrdersById = new Map(preRes.rows.map(row => [row.id, row]));
      }

      const r = await query(
        `UPDATE public."${table}" SET ${sets.join(', ')} ${whereSql} RETURNING *`,
        params
      );

      // Strict rule: status change emails go to the CUSTOMER ONLY (never admin, never CC/BCC)
      if (previousOrdersById && r.rows.length > 0) {
        for (const updated of r.rows) {
          const prev = previousOrdersById.get(updated.id);
          if (!prev) continue;
          const oldStatus = String(prev.status || '').toLowerCase();
          const newStatus = String(updated.status || '').toLowerCase();
          if (!newStatus || oldStatus === newStatus) continue;

          const mail = getOrderStatusEmail({
            orderId: updated.id,
            customerName: updated.customer_name,
            status: newStatus,
            total: updated.total,
            trackingNumber: payload?.tracking_number || updated.shipping_details?.tracking_number || null,
          });
          if (!mail) continue;

          await sendEmail({
            to: updated.email,
            subject: mail.subject,
            html: mail.html,
            text: mail.text,
            idempotencyKey: `${updated.id}:status:${newStatus}:customer`,
            orderId: updated.id,
            template: `order_status_${newStatus}_customer`,
          });
        }
      }

      return res.status(200).json({ data: single ? r.rows[0] || null : r.rows, error: null });
    }

    if (action === 'delete') {
      const params = [];
      const whereSql = buildWhereClause(tableCfg, filters, params);
      if (!whereSql) {
        return res.status(400).json({ data: null, error: { message: 'Delete requires a filter.' } });
      }
      const r = await query(`DELETE FROM public."${table}" ${whereSql} RETURNING *`, params);
      return res.status(200).json({ data: r.rows, error: null });
    }

    return res.status(400).json({ data: null, error: { message: `Invalid action: ${action}` } });
  } catch (err) {
    console.error('Data API error:', err);
    return res.status(500).json({ data: null, error: { message: err.message } });
  }
}
