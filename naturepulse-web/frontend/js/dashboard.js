/* NaturePulse — map-first dashboard */

let map, markers = {}, currentType = '', center = NPMap.DEFAULT_CENTER, reports = [];
let currentLocation = null;

(async function init() {
  const user = await mountShell({
    title: 'Live incident map',
    subtitle: 'Nearby wildlife and pollution reports, updated continuously',
    active: 'dashboard.html',
  });
  if (!user) return;

  currentLocation = await NPMap.currentLocation();
  if (currentLocation) center = currentLocation;
  map = NPMap.create('map', center, currentLocation ? 14 : 12);
  map.on('popupopen', (e) => {
    const id = Number(e.popup._source?.options?.reportId);
    if (id) showDetail(reports.find(r => r.id === id));
  });

  if (currentLocation) {
    center = currentLocation;
    map.setView(center, 14);
    NPMap.showUserLocation(map, center);
  }

  bindToolbar();
  await Promise.all([loadStats(), loadReports()]);
  setInterval(loadReports, 25000); // keep the map fresh
})();

function bindToolbar() {
  document.getElementById('radius').addEventListener('change', loadReports);
  document.querySelectorAll('#typeSeg button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#typeSeg button').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    currentType = b.dataset.type;
    loadReports();
  }));
  document.getElementById('locateBtn').addEventListener('click', async () => {
    const gps = await NPMap.locate();
    if (!gps) return UI.toast('Location unavailable', true);
    currentLocation = gps;
    center = gps;
    map.setView(center, 14);
    NPMap.showUserLocation(map, center);
    loadReports();
  });
  const doSearch = async () => {
    const q = document.getElementById('placeSearch').value.trim();
    if (!q) return;
    const hit = await NPMap.search(q);
    if (!hit) return UI.toast('No place found for that search', true);
    center = [hit.lat, hit.lng];
    map.setView(center, 14);
    loadReports();
  };
  document.getElementById('searchBtn').addEventListener('click', doSearch);
  document.getElementById('placeSearch').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });
}

async function loadStats() {
  try {
    const s = await API.stats();
    document.getElementById('kpis').innerHTML = `
      ${kpi('Total reports', s.total, 'All incidents on the platform', '')}
      ${kpi('Wildlife', s.wildlife, 'Animal sightings & rescues', 'wild')}
      ${kpi('Pollution', s.pollution, 'Air, water and land issues', 'poll')}
      ${kpi('Critical', s.critical, 'Needs urgent attention', 'crit')}
      ${kpi('Resolved', s.resolved, 'Closed by the community', 'done')}`;
  } catch (e) { UI.toast(e.message, true); }
}

function kpi(label, value, hint, cls) {
  return `<div class="card kpi ${cls}"><div class="label">${label}</div>
          <div class="value">${value ?? 0}</div><div class="hint">${hint}</div></div>`;
}

async function loadReports() {
  const radius = document.getElementById('radius').value;
  try {
    reports = await API.nearby({ lat: center[0], lng: center[1], radius, type: currentType });
    if (!reports.length) {
      reports = await API.reports({ type: currentType, limit: 50 });
      if (currentLocation) {
        reports = reports.map(r => ({
          ...r,
          distance_km: NPMap.distanceKm(currentLocation[0], currentLocation[1], r.latitude, r.longitude),
        })).sort((a, b) => a.distance_km - b.distance_km);
      }
    }
    drawMarkers();
    renderActivity();
  } catch (e) { UI.toast(e.message, true); }
}

function drawMarkers() {
  if (NPMap.layer) map.removeLayer(NPMap.layer);
  NPMap.layer = L.layerGroup();
  markers = {};
  reports.forEach(r => {
    const m = L.marker([r.latitude, r.longitude], { icon: NPMap.icon(r.type), reportId: r.id })
      .bindPopup(NPMap.popupHtml(r));
    markers[r.id] = m;
    NPMap.layer.addLayer(m);
  });
  NPMap.layer.addTo(map);
  document.getElementById('mapCount').textContent = `${reports.length} incident${reports.length === 1 ? '' : 's'} shown`;
}

function renderActivity() {
  const host = document.getElementById('activity');
  document.getElementById('activityMeta').textContent =
    `${reports.length} report${reports.length === 1 ? '' : 's'} in view`;
  if (!reports.length) { host.innerHTML = UI.empty('No incidents in this area yet', 'Be the first to report something nearby.'); return; }

  host.innerHTML = reports.map(r => `
    <div class="activity-item" data-id="${r.id}">
      <div class="thumb-frame">
        <img class="thumb" src="${UI.esc(UI.assetUrl(r.image_path || UI.fallbackImage(r.type)))}" alt="${UI.esc(r.title)}">
      </div>
      <div class="grow">
        <div class="t">${UI.esc(r.title)}</div>
        <div class="d">${UI.esc(r.description)}</div>
        <div class="meta">
          ${UI.chip('type', r.type)} ${UI.chip('st', r.status)} ${UI.chip('sev', r.severity)}
          <span class="faint">📍 <strong>${UI.esc(r.location_name || 'Unnamed location')}</strong></span>
          <span class="faint">· ${UI.esc(UI.timeAgo(r.created_at))}</span>
          <span class="faint">· ${UI.esc((r.feedback_summary?.correct_count ?? 0))} confirmed</span>
          <span class="faint">· ${UI.esc((r.feedback_summary?.incorrect_count ?? 0))} not correct</span>
          ${r.distance_km !== null && r.distance_km !== undefined ? `<span class="faint">· <strong>${UI.esc(UI.distanceKmText(r.distance_km))} away</strong></span>` : ''}
        </div>
      </div>
      <div class="acts">
        <button class="btn ghost sm" data-act="focus">Map</button>
        <a class="btn sm" href="report-details.html?id=${r.id}">View</a>
      </div>
    </div>`).join('');

  host.querySelectorAll('.activity-item').forEach(item => {
    const id = Number(item.dataset.id);
    item.querySelector('[data-act="focus"]').addEventListener('click', () => focusReport(id));
    item.addEventListener('click', (e) => { if (!e.target.closest('a,button')) showDetail(reports.find(r => r.id === id)); });
  });
}

function focusReport(id) {
  const r = reports.find(x => x.id === id);
  if (!r) return;
  map.setView([r.latitude, r.longitude], 15);
  markers[id]?.openPopup();
  showDetail(r);
  document.getElementById('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function showDetail(r) {
  if (!r) return;
  document.getElementById('selectedBody').innerHTML = `
    <div class="image-frame detail-hero-frame" style="min-height:170px">
      <img class="detail-hero" src="${UI.esc(UI.assetUrl(r.image_path || UI.fallbackImage(r.type)))}" alt="${UI.esc(r.title)}">
    </div>
    <h3 style="margin-top:12px">${UI.esc(r.title)}</h3>
    <div class="meta-line" style="margin-bottom:8px">
      ${UI.chip('type', r.type)} ${UI.chip('st', r.status)} ${UI.chip('sev', r.severity)}
    </div>
    <p class="muted">${UI.esc(r.description)}</p>
    <div class="faint">📍 <strong>${UI.esc(r.location_name || '')}</strong></div>
    ${r.distance_km !== null && r.distance_km !== undefined ? UI.distanceBlock(r.distance_km, 'Distance from you') : ''}
    <div class="faint">🧭 ${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}</div>
    <div class="faint">🕒 ${UI.esc(UI.dateOf(r.created_at))} · ${UI.esc(UI.timeAgo(r.created_at))}</div>
    <div class="faint">👤 ${UI.esc(r.reporter_name || 'Citizen')}</div>
    <div class="meta-line" style="margin-top:8px">
      <span class="badge badge-success">${(r.feedback_summary?.correct_count ?? 0)} confirmed</span>
      <span class="badge badge-danger">${(r.feedback_summary?.incorrect_count ?? 0)} not correct</span>
    </div>
    <div class="inline" style="margin-top:12px">
      <a class="btn sm" href="report-details.html?id=${r.id}">Open report</a>
      <button class="btn ghost sm" id="confirmBtn">👍 Confirm</button>
    </div>`;
  document.getElementById('confirmBtn').addEventListener('click', async () => {
    try { await API.react(r.id, 'confirm'); UI.toast('Thanks — your confirmation was recorded'); loadReports(); refreshUnread(); }
    catch (e) { UI.toast(e.message, true); }
  });
}
