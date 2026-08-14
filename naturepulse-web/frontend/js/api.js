/* NaturePulse — API client (vanilla fetch wrapper) */

// Default to the XAMPP backend location used by this workspace. These can still
// be overridden if you deploy the app elsewhere.
const APP_BASE = (window.NP_APP_BASE || 'http://localhost/naturepulse/');
const API_BASE = (window.NP_API_BASE || new URL('backend/index.php', APP_BASE).href);

const Store = {
  get token()  { return localStorage.getItem('np_token'); },
  set token(v) { v ? localStorage.setItem('np_token', v) : localStorage.removeItem('np_token'); },
  get user()   { try { return JSON.parse(localStorage.getItem('np_user') || 'null'); } catch { return null; } },
  set user(v)  { v ? localStorage.setItem('np_user', JSON.stringify(v)) : localStorage.removeItem('np_user'); },
  clear()      { localStorage.removeItem('np_token'); localStorage.removeItem('np_user'); },
};

window.APP_BASE = APP_BASE;

async function request(path, { method = 'GET', body, form, params } = {}) {
  const url = new URL(API_BASE + path, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });

  const headers = {};
  if (Store.token) headers.Authorization = 'Bearer ' + Store.token;
  let payload;
  if (form) { payload = form; }
  else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

  let res, data;
  try {
    res = await fetch(url, { method, headers, body: payload });
  } catch (e) {
    throw new Error('Cannot reach the NaturePulse server. Is PHP running?');
  }
  try { data = await res.json(); } catch { data = {}; }

  if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
    Store.clear();
    if (!location.pathname.endsWith('login.html')) location.href = 'login.html';
  }
  if (!res.ok || data.success === false) {
    const err = new Error(data.message || ('Request failed (' + res.status + ')'));
    err.errors = data.errors || null;
    err.status = res.status;
    throw err;
  }
  return data.data;
}

const API = {
  // auth
  login:    (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (payload)         => request('/auth/register', { method: 'POST', body: payload }),
  logout:   ()                => request('/auth/logout', { method: 'POST' }),
  me:       ()                => request('/auth/me'),

  // users
  profile:        ()   => request('/users/profile'),
  updateProfile:  (d)  => request('/users/update', { method: 'POST', body: d }),
  changePassword: (d)  => request('/users/change-password', { method: 'POST', body: d }),

  // reports
  reports:      (params)   => request('/reports/list', { params }),
  nearby:       (params)   => request('/reports/nearby', { params }),
  report:       (id)       => request('/reports/get-by-id', { params: { id } }),
  myReports:    (params)   => request('/reports/my-reports', { params }),
  stats:        ()         => request('/reports/stats'),
  createReport: (formData) => request('/reports/create', { method: 'POST', form: formData }),
  updateReport: (d)        => request('/reports/update', { method: 'POST', body: d }),
  updateStatus: (id, status, note) => request('/reports/update-status', { method: 'POST', body: { id, status, note } }),
  react:        (id, reaction)     => request('/reports/feedback', { method: 'POST', body: { id, action: 'reaction', message: reaction === 'confirm' ? 'correct' : reaction } }),
  reportFeedback: (id, type, message, extra = {}) => request('/reports/feedback', { method: 'POST', body: { id, type, message, ...extra } }),

  // notifications
  notifications: ()   => request('/notifications/list'),
  markRead:      (id) => request('/notifications/mark-read', { method: 'POST', body: { id } }),

  // uploads
  uploadImage: (file) => { const f = new FormData(); f.append('image', file); return request('/upload/image', { method: 'POST', form: f }); },
};

window.API = API;
window.Store = Store;
