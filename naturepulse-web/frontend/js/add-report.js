/* NaturePulse — create a report */

const CATEGORIES = {
  wildlife:  ['Wildlife sighting', 'Injured animal', 'Human-wildlife conflict', 'Roadkill', 'Poaching / illegal activity', 'Other'],
  pollution: ['Air pollution', 'Water pollution', 'Land pollution', 'Noise pollution', 'Illegal dumping', 'Other'],
};

let map, pin, type = 'wildlife';

(async function init() {
  const user = await mountShell({ title: 'Report an incident', subtitle: 'Add a wildlife or pollution report to the live map', active: 'add-report.html' });
  if (!user) return;

  fillCategories();
  const gps = await NPMap.currentLocation();
  const start = gps || NPMap.DEFAULT_CENTER;
  map = NPMap.create('map', start, gps ? 15 : 12);
  pin = L.marker(start, { draggable: true, icon: NPMap.icon(type) }).addTo(map);
  pin.on('dragend', () => setPoint(pin.getLatLng().lat, pin.getLatLng().lng));
  map.on('click', e => setPoint(e.latlng.lat, e.latlng.lng));
  setPoint(start[0], start[1], false);

  bindUi();
})();

function fillCategories() {
  document.getElementById('category').innerHTML =
    CATEGORIES[type].map(c => `<option value="${c}">${c}</option>`).join('');
}

async function setPoint(lat, lng, lookup = true) {
  pin.setLatLng([lat, lng]);
  document.getElementById('lat').value = lat.toFixed(6);
  document.getElementById('lng').value = lng.toFixed(6);
  if (!lookup) return;
  const name = await NPMap.reverse(lat, lng);
  if (name && !document.getElementById('locationName').dataset.touched) {
    document.getElementById('locationName').value = name;
  }
}

function bindUi() {
  document.querySelectorAll('.type-opt').forEach(opt => opt.addEventListener('click', () => {
    document.querySelectorAll('.type-opt').forEach(o => o.classList.remove('on'));
    opt.classList.add('on');
    type = opt.dataset.type;
    fillCategories();
    pin.setIcon(NPMap.icon(type));
  }));

  document.getElementById('locationName').addEventListener('input', e => { e.target.dataset.touched = '1'; });

  document.getElementById('locateBtn').addEventListener('click', async () => {
    const gps = await NPMap.locate();
    if (!gps) return UI.toast('Location unavailable', true);
    map.setView(gps, 16); setPoint(gps[0], gps[1]);
  });

  const doSearch = async () => {
    const q = document.getElementById('placeSearch').value.trim();
    if (!q) return;
    const hit = await NPMap.search(q);
    if (!hit) return UI.toast('No place found', true);
    map.setView([hit.lat, hit.lng], 16);
    setPoint(hit.lat, hit.lng, false);
    document.getElementById('locationName').value = hit.name;
  };
  document.getElementById('searchBtn').addEventListener('click', doSearch);
  document.getElementById('placeSearch').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });

  document.getElementById('image').addEventListener('change', e => {
    const file = e.target.files[0];
    const img = document.getElementById('preview');
    if (!file) return img.classList.add('hidden');
    if (file.size > 5 * 1024 * 1024) { UI.toast('Image must be smaller than 5 MB', true); e.target.value = ''; return; }
    img.src = URL.createObjectURL(file);
    img.classList.remove('hidden');
  });

  document.getElementById('reportForm').addEventListener('submit', submit);
}

async function submit(e) {
  e.preventDefault();
  const alertBox = document.getElementById('alert');
  alertBox.classList.add('hidden');

  const title = document.getElementById('title').value.trim();
  const description = document.getElementById('description').value.trim();
  const lat = document.getElementById('lat').value;
  const lng = document.getElementById('lng').value;

  if (title.length < 3) return fail('Please add a short, clear title (at least 3 characters).');
  if (description.length < 5) return fail('Please describe what you saw.');
  if (lat === '' || lng === '') return fail('Please pick a location on the map.');

  const fd = new FormData();
  fd.append('title', title);
  fd.append('description', description);
  fd.append('type', type);
  fd.append('category', document.getElementById('category').value);
  fd.append('severity', document.getElementById('severity').value);
  fd.append('tags', document.getElementById('tags').value.trim());
  fd.append('latitude', lat);
  fd.append('longitude', lng);
  fd.append('location_name', document.getElementById('locationName').value.trim());
  const file = document.getElementById('image').files[0];
  if (file) fd.append('image', file);

  const btn = document.getElementById('submitBtn');
  btn.disabled = true; btn.textContent = 'Submitting…';
  try {
    const report = await API.createReport(fd);
    UI.toast('Report submitted — it is now live on the map');
    location.href = 'report-details.html?id=' + report.id;
  } catch (err) {
    fail(err.message);
    btn.disabled = false; btn.textContent = 'Submit report';
  }

  function fail(msg) {
    alertBox.textContent = msg;
    alertBox.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return false;
  }
}
