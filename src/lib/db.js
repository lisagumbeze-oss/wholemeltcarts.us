const TOKEN_KEY = 'wm_admin_token';
const authListeners = new Set();
const PUBLIC_READ_TABLES = new Set([
  'products',
  'categories',
  'settings',
  'coupons',
  'blog_posts',
  'seo_settings',
]);

function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

function notifyAuth(event, session) {
  for (const cb of authListeners) {
    try {
      cb(event, session);
    } catch {
      // ignore listener errors
    }
  }
}

function getAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

class QueryBuilder {
  constructor(table) {
    this.table = table;
    this.action = 'select';
    this.columns = '*';
    this.filters = [];
    this.orderBy = null;
    this.limitVal = null;
    this.rangeVal = null;
    this.isSingle = false;
    this.countMode = null;
    this.payload = null;
  }

  select(columns = '*', options = {}) {
    if (this.action === 'select') {
      this.columns = columns;
      if (options?.count) this.countMode = options.count;
    }
    return this;
  }

  insert(rows) {
    this.action = 'insert';
    this.payload = rows;
    return this;
  }

  update(values) {
    this.action = 'update';
    this.payload = values;
    return this;
  }

  delete() {
    this.action = 'delete';
    return this;
  }

  eq(column, value) {
    this.filters.push({ type: 'eq', column, value });
    return this;
  }

  in(column, values) {
    this.filters.push({ type: 'in', column, values });
    return this;
  }

  ilike(column, value) {
    this.filters.push({ type: 'ilike', column, value });
    return this;
  }

  or(expr) {
    this.filters.push({ type: 'or', expr });
    return this;
  }

  order(column, options = {}) {
    this.orderBy = { column, ascending: options.ascending !== false };
    return this;
  }

  limit(n) {
    this.limitVal = n;
    return this;
  }

  range(from, to) {
    this.rangeVal = { from, to };
    return this;
  }

  single() {
    this.isSingle = true;
    return this;
  }

  async execute() {
    try {
      const canUsePublicGet =
        this.action === 'select' &&
        PUBLIC_READ_TABLES.has(this.table) &&
        !getStoredToken();

      let resp;
      if (canUsePublicGet) {
        const params = new URLSearchParams({ table: this.table, action: 'select' });
        if (this.columns && this.columns !== '*') params.set('columns', this.columns);
        if (this.filters.length > 0) params.set('filters', JSON.stringify(this.filters));
        if (this.orderBy) params.set('order', JSON.stringify(this.orderBy));
        if (this.limitVal != null) params.set('limit', String(this.limitVal));
        if (this.rangeVal) params.set('range', JSON.stringify(this.rangeVal));
        if (this.isSingle) params.set('single', 'true');
        if (this.countMode) params.set('count', this.countMode);
        resp = await fetch(`/api/data?${params.toString()}`, {
          method: 'GET',
        });
      } else {
        resp = await fetch('/api/data', {
          method: 'POST',
          headers: getAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({
            table: this.table,
            action: this.action,
            columns: this.columns,
            filters: this.filters,
            order: this.orderBy,
            limit: this.limitVal,
            range: this.rangeVal,
            single: this.isSingle,
            count: this.countMode,
            payload: this.payload,
          }),
        });
      }
      const json = await resp.json();
      if (!resp.ok) {
        return {
          data: null,
          count: null,
          error: json.error || { message: `Request failed (${resp.status})` },
        };
      }
      return {
        data: json.data ?? null,
        count: json.count ?? null,
        error: json.error ?? null,
      };
    } catch (err) {
      return { data: null, count: null, error: { message: err.message } };
    }
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

export const db = {
  from(table) {
    return new QueryBuilder(table);
  },
  auth: {
    async getSession() {
      try {
        const resp = await fetch('/api/admin-auth', {
          method: 'POST',
          headers: getAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({ action: 'session' }),
        });
        const json = await resp.json();
        const session = json.session || null;
        if (!session) setStoredToken(null);
        return { data: { session }, error: null };
      } catch (err) {
        return { data: { session: null }, error: { message: err.message } };
      }
    },
    onAuthStateChange(callback) {
      authListeners.add(callback);
      return {
        data: {
          subscription: {
            unsubscribe: () => authListeners.delete(callback),
          },
        },
      };
    },
    async signInWithPassword({ email, password }) {
      try {
        const resp = await fetch('/api/admin-auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ action: 'login', email, password }),
        });
        const json = await resp.json();
        if (!resp.ok) {
          return { data: { session: null }, error: { message: json.error || 'Login failed' } };
        }
        if (json.token) setStoredToken(json.token);
        notifyAuth('SIGNED_IN', json.session || null);
        return { data: { session: json.session || null }, error: null };
      } catch (err) {
        return { data: { session: null }, error: { message: err.message } };
      }
    },
    async signOut() {
      try {
        await fetch('/api/admin-auth', {
          method: 'POST',
          headers: getAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({ action: 'logout' }),
        });
      } finally {
        setStoredToken(null);
        notifyAuth('SIGNED_OUT', null);
      }
      return { error: null };
    },
  },
};
