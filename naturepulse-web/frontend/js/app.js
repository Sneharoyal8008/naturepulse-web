/* NaturePulse — shared shell: auth guard, navigation, helpers */

const NAV = [
  { href: 'dashboard.html',         icon: '🗺️', label: 'Dashboard' },
  { href: 'wildlife-reports.html',  icon: '🦌', label: 'Wildlife Reports' },
  { href: 'pollution-reports.html', icon: '🏭', label: 'Pollution Reports' },
  { href: 'my-reports.html',        icon: '📋', label: 'My Reports' },
  { href: 'notifications.html',     icon: '🔔', label: 'Notifications', key: 'notifications' },
  { href: 'profile.html',           icon: '👤', label: 'Profile' },
];

const UI = {
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  },
  timeAgo(iso) {
    if (!iso) return '';
    const d = new Date(iso.replace(' ', 'T') + (iso.includes('Z') ? '' : 'Z'));
    const s = Math.max(1, Math.floor((Date.now() - d.getTime()) / 1000));
    if (s < 60) return s + 's ago';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 604800) return Math.floor(s / 86400) + 'd ago';
    return d.toLocaleDateString();
  },
  dateOf(iso) {
    if (!iso) return '';
    const d = new Date(iso.replace(' ', 'T') + (iso.includes('Z') ? '' : 'Z'));
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  },
  statusLabel(s) { return String(s || '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); },
  chip(kind, value) {
    if (!value) return '';
    const cls = kind === 'type' ? 'type-' + value : kind === 'sev' ? 'sev-' + value : 'st-' + value;
    const text = kind === 'st' ? UI.statusLabel(value) : value.charAt(0).toUpperCase() + value.slice(1);
    return `<span class="chip ${cls}">${UI.esc(text)}</span>`;
  },
  fallbackImage(type) {
    return type === 'pollution'
      ? 'https://images.unsplash.com/photo-1611273426858-450d8e3c9fce?auto=format&fit=crop&w=800&q=80'
      : 'https://images.unsplash.com/photo-1546182990-dffeafbe841d?auto=format&fit=crop&w=800&q=80';
  },
  assetUrl(path) {
    const value = String(path || '').trim();
    if (!value) return '';
    if (/^(https?:|data:|blob:)/i.test(value)) return value;
    if (value.startsWith('/')) return new URL(value.replace(/^\//, ''), window.APP_BASE || window.location.origin + '/').href;
    return new URL(value, window.APP_BASE || window.location.origin + '/').href;
  },
  distanceKmText(km) {
    if (km === null || km === undefined || Number.isNaN(Number(km))) return '';
    const value = Number(km);
    return value < 1 ? `${Math.max(0.1, value * 1000).toFixed(0)} m` : `${value.toFixed(1)} km`;
  },
  distanceBlock(km, label = 'Distance') {
    const text = UI.distanceKmText(km);
    return text ? `<div class="distance-block"><strong>${UI.esc(label)}: ${UI.esc(text)}</strong></div>` : '';
  },
  toast(message, isError = false) {
    let host = document.querySelector('.toast-host');
    if (!host) { host = document.createElement('div'); host.className = 'toast-host'; document.body.appendChild(host); }
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' err' : '');
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  },
  empty(msg, sub = '') {
    return `<div class="empty"><div class="big">🌱</div><div><strong>${UI.esc(msg)}</strong></div>
            ${sub ? `<div class="faint">${UI.esc(sub)}</div>` : ''}</div>`;
  },
  skeleton(n = 3) { return Array.from({ length: n }, () => '<div class="skeleton"></div>').join(''); },
};

/** Renders sidebar + topbar into a page and enforces the auth guard. */
async function mountShell({ title, subtitle, active }) {
  if (!Store.token) { location.href = 'login.html'; return null; }

  let user = Store.user;
  const app = document.querySelector('.app');
  const nav = NAV.map(i => `
    <a href="${i.href}" class="${i.href === active ? 'active' : ''}">
      <span class="ico">${i.icon}</span><span>${i.label}</span>
      ${i.key === 'notifications' ? '<span class="badge hidden" id="navUnread">0</span>' : ''}
    </a>`).join('');

  app.insertAdjacentHTML('afterbegin', `
    <aside class="sidebar" id="sidebar">
      <a class="brand on-dark" href="dashboard.html">
        <span class="leaf">🌿</span><span class="name">Nature<span>Pulse</span></span>
      </a>
      <nav class="nav">${nav}</nav>
      <div class="spacer"></div>
      <a class="btn ghost block" href="add-report.html">＋ Add Report</a>
      <button class="btn dark block" id="logoutBtn" style="margin-top:8px">Logout</button>
      <div class="side-foot">Citizen environment watch</div>
    </aside>`);

  const main = document.querySelector('.main');
  main.insertAdjacentHTML('afterbegin', `
    <header class="topbar">
      <button class="btn ghost sm menu-btn" id="menuBtn">☰</button>
      <div>
        <div class="page-title">${UI.esc(title)}</div>
        <div class="sub">${UI.esc(subtitle || '')}</div>
      </div>
      <div class="grow"></div>
      <a class="btn sm" href="add-report.html">＋ Report</a>
      <div class="who">
        <img id="topAvatar" alt="" src="${UI.esc(UI.assetUrl(user?.avatar_url || 'https://i.pravatar.cc/100?img=12'))}">
        <div>
          <div class="nm" id="topName">${UI.esc(user?.name || 'Citizen')}</div>
          <div class="rl" id="topRole">${UI.esc(user?.role || 'citizen')}</div>
        </div>
      </div>
    </header>`);

  document.getElementById('menuBtn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
  document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await API.logout(); } catch {}
    Store.clear();
    location.href = 'login.html';
  });

  // refresh identity + unread badge in the background
  try {
    user = await API.me();
    Store.user = user;
    document.getElementById('topName').textContent = user.name;
    document.getElementById('topRole').textContent = user.role;
    if (user.avatar_url) document.getElementById('topAvatar').src = user.avatar_url;
  } catch {}
  refreshUnread();
  setInterval(refreshUnread, 10000);
  window.addEventListener('focus', refreshUnread);
  return user;
}

async function refreshUnread() {
  try {
    const { unread } = await API.notifications();
    const badge = document.getElementById('navUnread');
    if (!badge) return;
    badge.textContent = unread;
    badge.classList.toggle('hidden', !unread);
  } catch {}
}

window.UI = UI;
window.mountShell = mountShell;
