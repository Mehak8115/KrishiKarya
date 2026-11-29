const API = 'http://localhost:6002/api/v1';

function authHeaders(json = true) {
  const token = localStorage.getItem('kk_token');
  const h = {};
  if (token) h['Authorization'] = `Bearer ${token}`;
  if (json)  h['Content-Type']  = 'application/json';
  return h;
}

async function req(method, path, body, isMultipart = false) {
  const opts = { method, headers: authHeaders(!isMultipart) };
  if (body && !isMultipart) opts.body = JSON.stringify(body);
  if (body && isMultipart)  { opts.body = body; delete opts.headers['Content-Type']; }
  const res = await fetch(API + path, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  auth: {
    async login(email, password) {
      const form = new URLSearchParams({ username: email, password });
      const res  = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });
      if (!res.ok) { const e = await res.json().catch(()=>{}); throw new Error(e?.detail || 'Login failed'); }
      return res.json();
    },
    async register(data) { return req('POST', '/auth/register', data); },
    async me()           { return req('GET',  '/auth/me'); },
    logout() {
      localStorage.removeItem('kk_token');
      localStorage.removeItem('kk_user');
      window.location.href = '../index.html';
    },
  },

  produce: {
    async my()         { return req('GET', '/produce/my'); },
    async list(params = {}) {
      const q = new URLSearchParams(params).toString();
      return req('GET', `/produce${q ? '?' + q : ''}`);
    },
    async get(id)       { return req('GET',    `/produce/${id}`); },
    async create(data)  { return req('POST',   `/produce`, data); },
    async update(id, d) { return req('PUT',    `/produce/${id}`, d); },
    async deactivate(id){ return req('DELETE', `/produce/${id}`); },
  },

  farmers: {
    async list(params = {}) {
      const q = new URLSearchParams(params).toString();
      return req('GET', `/farmers${q ? '?' + q : ''}`);
    },
    async my()           { return req('GET',  '/farmers/my'); },
    async get(id)        { return req('GET',  `/farmers/${id}`); },
    async getLocation(id){ return req('GET',  `/farmers/${id}/location`); },
    async create(data)   { return req('POST', '/farmers', data); },
    async updateMy(data) { return req('PUT',  '/farmers/my', data); },
    async update(id,d)   { return req('PUT',  `/farmers/${id}`, d); },
  },
  retailers: {
    async my() {
        return req('GET', '/retailers/my');
    },
    async create(data) {
        return req('POST', '/retailers', data);
    },
    async updateMy(data) {
        return req('PUT', '/retailers/my', data);
    },
},

  orders: {
    async list()              { return req('GET',  '/orders'); },
    async get(id) {return req('GET', `/orders/${id}`);},
    async create(data)        { return req('POST', '/orders', data); },
    async updateStatus(id, s) { return req('PUT',  `/orders/${id}/status`, { status: s }); },
  },

  ai: {
    async analyze(file, tool) {
      const fd = new FormData(); fd.append('file', file); fd.append('tool', tool);
      return req('POST', '/ai/analyze', fd, true);
    },
    async analyzeAll(file) {
      const fd = new FormData(); fd.append('file', file);
      return req('POST', '/ai/analyze-all', fd, true);
    },
    async demandForecast(produce, city = 'Delhi', days = 7) {
      const q = new URLSearchParams({ produce, city, days: String(days) });
      return req('GET', `/ai/demand-forecast?${q}`);
    },
    async matchFarmers(produce, qty_kg, grade, location) {
      return req('GET', `/ai/match-farmers?produce=${produce}&qty_kg=${qty_kg}&grade=${grade}&location=${encodeURIComponent(location)}`);
    },
    async history(limit = 20) { return req('GET', `/ai/history?limit=${limit}`); },
  },

  admin: {
    async stats()             { return req('GET',   '/admin/stats'); },
    async users(role)         { return req('GET',   role ? `/admin/users?role=${role}` : '/admin/users'); },
    async toggleUser(id, on)  { return req('PATCH', `/admin/users/${id}`, { is_active: on }); },
    async aiInspections(tool) { return req('GET',   tool ? `/admin/ai-inspections?tool=${tool}` : '/admin/ai-inspections'); },
    async allProduce()        { return req('GET',   '/admin/produce'); },
    async toggleProduce(id)   { return req('PATCH', `/admin/produce/${id}/toggle`, {}); },
  },

  contact: {
    async submit(data) { return req('POST', '/contact', data); },
  },

  notifications: {
    async list(unreadOnly = false)  { return req('GET', `/notifications${unreadOnly?'?unread_only=true':''}`); },
    async count()                   { return req('GET', '/notifications/count'); },
    async markRead(id)              { return req('PATCH', `/notifications/${id}/read`, {}); },
    async markAllRead()             { return req('PATCH', '/notifications/mark-all-read', {}); },
  },
};
