/* NaturePulse — shared list pages (wildlife, pollution, my reports) */

const STATUSES = ['open', 'pending', 'under_review', 'resolved', 'closed'];

function reportCard(r, { owner = false } = {}) {
  const summary = r.feedback_summary || {};
  const confirmed = summary.correct_count ?? 0;
  const incorrect = summary.incorrect_count ?? 0;
  return `<article class="card report-card" data-id="${r.id}">
    <div class="image-frame report-cover-frame">
      <img class="cover" src="${UI.esc(UI.assetUrl(r.image_path || UI.fallbackImage(r.type)))}" alt="${UI.esc(r.title)}">
    </div>
    <div class="body">
      <div class="meta-line">${UI.chip('type', r.type)} ${UI.chip('st', r.status)} ${UI.chip('sev', r.severity)}</div>
      <h3>${UI.esc(r.title)}</h3>
      <p class="desc">${UI.esc(r.description)}</p>
      <div class="meta-line">📍 <strong>${UI.esc(r.location_name || 'Unnamed location')}</strong></div>
      ${r.distance_km !== null && r.distance_km !== undefined ? `<div class="meta-line">${UI.distanceBlock(r.distance_km, 'Distance')}</div>` : ''}
      <div class="meta-line">🕒 ${UI.esc(UI.dateOf(r.created_at))} · 👤 ${UI.esc(r.reporter_name || 'Citizen')}</div>
      <div class="meta-line feedback-count-line">
        <span class="badge badge-success">${confirmed} confirmed</span>
        <span class="badge badge-danger">${incorrect} not correct</span>
      </div>
    </div>
    <div class="foot">
      <a class="btn sm" href="report-details.html?id=${r.id}">View details</a>
      ${owner ? `<select class="statusSel" style="width:auto">
        ${STATUSES.map(s => `<option value="${s}" ${s === r.status ? 'selected' : ''}>${UI.statusLabel(s)}</option>`).join('')}
      </select>` : `<button class="btn ghost sm reactBtn">👍 Confirm</button>`}
    </div>
  </article>`;
}

function wireCards(host, reload) {
  host.querySelectorAll('.report-card').forEach(card => {
    const id = Number(card.dataset.id);
    card.querySelector('.reactBtn')?.addEventListener('click', async () => {
      try { await API.react(id, 'confirm'); UI.toast('Confirmation recorded'); } catch (e) { UI.toast(e.message, true); }
    });
    card.querySelector('.statusSel')?.addEventListener('change', async (e) => {
      try { await API.updateStatus(id, e.target.value); UI.toast('Status updated'); reload && reload(); }
      catch (err) { UI.toast(err.message, true); }
    });
  });
}

/** Boots a filterable list page. */
async function listPage({ type, mine = false, title, subtitle, active }) {
  const user = await mountShell({ title, subtitle, active });
  if (!user) return;
  const host = document.getElementById('cards');
  const search = document.getElementById('q');
  const status = document.getElementById('status');
  const severity = document.getElementById('severity');

  async function load() {
    host.innerHTML = UI.skeleton(3);
    try {
      const params = { type, q: search.value.trim(), status: status.value, severity: severity?.value };
      const rows = mine ? await API.myReports(params) : await API.reports(params);
      const location = NPMap.getStoredLocation ? NPMap.getStoredLocation() : null;
      const rowsWithDistance = location
        ? rows.map(r => ({ ...r, distance_km: r.distance_km ?? NPMap.distanceKm(location.lat, location.lng, r.latitude, r.longitude) }))
        : rows;
      document.getElementById('count').textContent = `${rows.length} report${rows.length === 1 ? '' : 's'}`;
      host.innerHTML = rows.length
        ? rowsWithDistance.map(r => reportCard(r, { owner: mine || r.reporter_id === user.id })).join('')
        : UI.empty('No reports match these filters', 'Try clearing the search or choosing another status.');
      wireCards(host, load);
    } catch (e) { host.innerHTML = UI.empty(e.message); }
  }

  let t;
  search.addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 300); });
  status.addEventListener('change', load);
  severity?.addEventListener('change', load);
  load();
}

window.listPage = listPage;
