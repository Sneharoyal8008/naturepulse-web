/* NaturePulse — notifications */
const ICONS = { nearby_report: '📍', status_change: '🔄', reaction: '👍', feedback: '💬', system: '🌿' };

(async function init() {
  if (!await mountShell({ title: 'Notifications', subtitle: 'Nearby activity, status changes and reactions', active: 'notifications.html' })) return;
  document.getElementById('markAll').addEventListener('click', async () => {
    try { await API.markRead(null); UI.toast('All notifications marked as read'); load(); refreshUnread(); }
    catch (e) { UI.toast(e.message, true); }
  });
  load();
  setInterval(() => { load(); refreshUnread(); }, 10000);
})();

async function load() {
  const host = document.getElementById('list');
  try {
    const { items } = await API.notifications();
    host.innerHTML = items.length ? items.map(n => `
      <div class="notif t-${n.type} ${n.is_read ? '' : 'unread'}" data-id="${n.id}">
        <div class="icon">${ICONS[n.type] || '🔔'}</div>
        <div style="flex:1;min-width:0">
          <div class="t">${UI.esc(n.title)}</div>
          <div class="m">${UI.esc(n.message)}</div>
          <div class="faint">${UI.esc(UI.timeAgo(n.created_at))}
            ${n.report_id ? `· <a href="report-details.html?id=${n.report_id}">Open report</a>` : ''}</div>
        </div>
        ${n.is_read ? '' : '<span class="unread-dot" title="Unread"></span>'}
      </div>`).join('') : UI.empty('No notifications yet', 'Alerts about nearby incidents will show up here.');

    host.querySelectorAll('.notif.unread').forEach(el => el.addEventListener('click', async () => {
      try { await API.markRead(Number(el.dataset.id)); el.classList.remove('unread'); el.querySelector('.unread-dot')?.remove(); refreshUnread(); } catch {}
    }));
  } catch (e) { host.innerHTML = UI.empty(e.message); }
}
