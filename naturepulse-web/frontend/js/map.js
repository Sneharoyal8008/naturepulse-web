/* NaturePulse — Leaflet map helpers shared by dashboard, add-report and details */

const NPMap = {
  DEFAULT_CENTER: [12.9716, 77.5946], // Bengaluru
  layer: null,
  locationLayer: null,

  getStoredLocation() {
    try {
      const raw = localStorage.getItem('np_geo_location');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.lat !== 'number' || typeof parsed.lng !== 'number') return null;
      return parsed;
    } catch {
      return null;
    }
  },

  setStoredLocation(lat, lng) {
    try {
      localStorage.setItem('np_geo_location', JSON.stringify({ lat, lng, savedAt: Date.now() }));
    } catch {}
  },

  clearLocation() {
    try { localStorage.removeItem('np_geo_location'); } catch {}
  },

  async currentLocation({ refresh = false } = {}) {
    const cached = !refresh ? NPMap.getStoredLocation() : null;
    if (cached) return [cached.lat, cached.lng];
    return NPMap.locate({ refresh });
  },

  create(elId, center = NPMap.DEFAULT_CENTER, zoom = 12) {
    const map = L.map(elId, { scrollWheelZoom: true }).setView(center, zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    return map;
  },

  icon(type) {
    const glyph = type === 'pollution' ? '🏭' : type === 'user' ? '👤' : '🦌';
    const cls = type === 'pollution' ? 'pollution' : type === 'user' ? 'user' : 'wildlife';
    return L.divIcon({
      className: '',
      html: `<div class="np-marker ${cls}"><span>${glyph}</span></div>`,
      iconSize: [42, 42],
      iconAnchor: [21, 36],
      popupAnchor: [0, -32],
    });
  },

  distanceKm(lat1, lng1, lat2, lng2) {
    const toRad = deg => deg * Math.PI / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  },

  popupHtml(r) {
    const img = r.image_path || UI.fallbackImage(r.type);
    return `<div class="popup" style="min-width:210px">
      <img src="${UI.esc(UI.assetUrl(img))}" alt="">
      <div class="popup-title">${UI.esc(r.title)}</div>
      <div class="meta-line" style="margin-bottom:6px">
        ${UI.chip('type', r.type)} ${UI.chip('st', r.status)} ${UI.chip('sev', r.severity)}
      </div>
      <div class="faint">${UI.esc(r.location_name || (r.latitude.toFixed(4) + ', ' + r.longitude.toFixed(4)))}</div>
      ${r.distance_km !== null && r.distance_km !== undefined ? `<div class="distance-inline"><strong>${UI.esc(UI.distanceKmText(r.distance_km))} away</strong></div>` : ''}
      <div class="faint">${UI.esc(UI.timeAgo(r.created_at))} · by ${UI.esc(r.reporter_name || 'Citizen')}</div>
      <a class="btn sm" style="margin-top:8px" href="report-details.html?id=${r.id}">View details</a>
    </div>`;
  },

  /** Replaces all markers with the given reports; returns a map of id -> marker. */
  render(map, reports) {
    if (NPMap.layer) map.removeLayer(NPMap.layer);
    const markers = {};
    NPMap.layer = L.layerGroup();
    reports.forEach(r => {
      const m = L.marker([r.latitude, r.longitude], { icon: NPMap.icon(r.type) })
        .bindPopup(NPMap.popupHtml(r));
      markers[r.id] = m;
      NPMap.layer.addLayer(m);
    });
    NPMap.layer.addTo(map);
    return markers;
  },

  locate({ refresh = false } = {}) {
    return new Promise(resolve => {
      if (!navigator.geolocation) return resolve(null);
      if (!refresh) {
        const cached = NPMap.getStoredLocation();
        if (cached) return resolve([cached.lat, cached.lng]);
      }
      if (navigator.permissions?.query) {
        navigator.permissions.query({ name: 'geolocation' }).then(status => {
          if (status.state === 'denied') {
            const cached = NPMap.getStoredLocation();
            return resolve(cached ? [cached.lat, cached.lng] : null);
          }
          navigator.geolocation.getCurrentPosition(
            p => {
              const coords = [p.coords.latitude, p.coords.longitude];
              NPMap.setStoredLocation(coords[0], coords[1]);
              resolve(coords);
            },
            () => resolve(NPMap.getStoredLocation() ? [NPMap.getStoredLocation().lat, NPMap.getStoredLocation().lng] : null),
            { enableHighAccuracy: true, timeout: 8000 }
          );
        }).catch(() => {
          navigator.geolocation.getCurrentPosition(
            p => {
              const coords = [p.coords.latitude, p.coords.longitude];
              NPMap.setStoredLocation(coords[0], coords[1]);
              resolve(coords);
            },
            () => resolve(NPMap.getStoredLocation() ? [NPMap.getStoredLocation().lat, NPMap.getStoredLocation().lng] : null),
            { enableHighAccuracy: true, timeout: 8000 }
          );
        });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        p => {
          const coords = [p.coords.latitude, p.coords.longitude];
          NPMap.setStoredLocation(coords[0], coords[1]);
          resolve(coords);
        },
        () => resolve(NPMap.getStoredLocation() ? [NPMap.getStoredLocation().lat, NPMap.getStoredLocation().lng] : null),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  },

  showUserLocation(map, coords) {
    if (!coords) return null;
    if (NPMap.locationLayer) map.removeLayer(NPMap.locationLayer);
    NPMap.locationLayer = L.layerGroup();
    const marker = L.marker(coords, { icon: NPMap.icon('user') }).bindPopup('<strong>You are here</strong>');
    const circle = L.circle(coords, { radius: 180, color: '#17624a', fillColor: '#1f9d67', fillOpacity: 0.14, weight: 2 });
    NPMap.locationLayer.addLayer(circle);
    NPMap.locationLayer.addLayer(marker);
    NPMap.locationLayer.addTo(map);
    return marker;
  },

  /** Free-text place search via OpenStreetMap Nominatim. */
  async search(query) {
    const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(query);
    const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
    const rows = await res.json();
    if (!rows.length) return null;
    return { lat: parseFloat(rows[0].lat), lng: parseFloat(rows[0].lon), name: rows[0].display_name };
  },

  /** Reverse geocode coordinates to a readable place name. */
  async reverse(lat, lng) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
      const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
      const j = await res.json();
      return j.display_name || '';
    } catch { return ''; }
  },
};

window.NPMap = NPMap;
