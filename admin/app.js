const API = '/api';
const CAMPUS_CENTER = [51.2162, -0.8058];
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let token = localStorage.getItem('uca_admin_token');
let categories = [];
let locations = [];
let events = [];
let overviewMap, pickMap, pickMarker;

async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body && !(opts.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(API + path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { logout(); throw new Error('Please sign in again'); }
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

const catOf = (key) => categories.find((c) => c.key === key) || { name: key, colour: '#999' };
const pill = (key) => { const c = catOf(key); return `<span class="pill"><span class="dot" style="background:${c.colour}"></span>${esc(c.name)}</span>`; };
const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  $('#login-error').textContent = '';
  try {
    const { token: t, user } = await api('/auth/login', { method: 'POST', body: { email: f.get('email'), password: f.get('password') } });
    if (user.role !== 'admin') throw new Error('This account is not an admin');
    token = t; localStorage.setItem('uca_admin_token', t);
    start();
  } catch (err) { $('#login-error').textContent = err.message; }
});

function logout() {
  token = null; localStorage.removeItem('uca_admin_token');
  $('#app-view').classList.add('hidden'); $('#login-view').classList.remove('hidden');
}
$('#logout').addEventListener('click', logout);

async function start() {
  try {
    const me = await api('/auth/me');
    if (me.role !== 'admin') return logout();
    $('#who').textContent = me.email;
  } catch { return logout(); }
  $('#login-view').classList.add('hidden'); $('#app-view').classList.remove('hidden');
  categories = await api('/categories');
  const opts = categories.map((c) => `<option value="${c.key}">${esc(c.name)}</option>`).join('');
  $('#loc-filter').innerHTML = `<option value="">All categories</option>${opts}`;
  $('#loc-form [name=category]').innerHTML = opts;
  await reload();
  route();
}

async function reload() {
  [locations, events] = await Promise.all([api('/locations'), api('/events')]);
  renderDashboard(); renderLocations(); renderEvents();
}

function route() {
  const view = (location.hash || '#dashboard').slice(1);
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('hidden', v.id !== `view-${view}`));
  document.querySelectorAll('nav a[data-view]').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
  if (view === 'dashboard' && overviewMap) setTimeout(() => overviewMap.invalidateSize(), 50);
}
window.addEventListener('hashchange', route);

async function renderDashboard() {
  const s = await api('/stats');
  $('#stats').innerHTML = [['Locations', s.locations], ['Photos', s.photos], ['Events', s.events], ['Students', s.students]]
    .map(([l, n]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');

  const max = Math.max(1, ...s.byCategory.map((b) => b.count));
  $('#by-category').innerHTML = categories.map((c) => {
    const n = s.byCategory.find((b) => b._id === c.key)?.count || 0;
    return `<div class="bar-row"><span>${esc(c.name)}</span><div class="bar" style="width:${(n / max) * 100}%;background:${c.colour}"></div><b>${n}</b></div>`;
  }).join('');

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const up = events.filter((e) => new Date(e.date) >= today).slice(0, 4);
  $('#upcoming').innerHTML = up.length ? up.map((e) => `<div class="event-row"><div class="date-chip">${new Date(e.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</div><div><b>${esc(e.title)}</b><div class="muted small">${esc(e.time)} · ${esc(e.location?.name || 'TBC')}</div></div></div>`).join('') : '<p class="muted">No upcoming events.</p>';

  if (!window.L) return;
  if (!overviewMap) {
    overviewMap = L.map('overview-map').setView(CAMPUS_CENTER, 17);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(overviewMap);
  }
  overviewMap.eachLayer((l) => { if (l instanceof L.CircleMarker) overviewMap.removeLayer(l); });
  locations.forEach((l) => L.circleMarker([l.coordinates.lat, l.coordinates.lng], { radius: 8, color: '#fff', weight: 2, fillColor: catOf(l.category).colour, fillOpacity: 1 })
    .bindTooltip(l.name).addTo(overviewMap));
}

function renderLocations() {
  const q = $('#loc-search').value.toLowerCase();
  const cat = $('#loc-filter').value;
  const rows = locations.filter((l) => (!cat || l.category === cat) && (!q || l.name.toLowerCase().includes(q)));
  $('#loc-table tbody').innerHTML = rows.map((l) => `<tr>
    <td><b>${esc(l.name)}</b><div class="muted small">${esc(l.shortDescription)}</div></td>
    <td>${pill(l.category)}</td>
    <td class="small">${esc(l.openingHours)}</td>
    <td>${l.photos.length}</td>
    <td class="actions"><button class="btn link" data-edit="${l._id}">Edit</button><button class="btn link danger" data-del="${l._id}">Delete</button></td>
  </tr>`).join('') || '<tr><td colspan="5" class="muted">No locations.</td></tr>';
}
$('#loc-search').addEventListener('input', renderLocations);
$('#loc-filter').addEventListener('change', renderLocations);
$('#loc-table').addEventListener('click', async (e) => {
  const edit = e.target.dataset.edit, del = e.target.dataset.del;
  if (edit) openLocation(locations.find((l) => l._id === edit));
  if (del && confirm('Delete this location? Its photos stay on the server until removed.')) {
    await api(`/locations/${del}`, { method: 'DELETE' }); await reload();
  }
});
$('#add-location').addEventListener('click', () => openLocation(null));

let editingLoc = null;
function openLocation(loc) {
  editingLoc = loc;
  const f = $('#loc-form');
  f.reset(); $('#loc-error').textContent = '';
  $('#loc-title').textContent = loc ? `Edit: ${loc.name}` : 'Add location';
  const v = loc || { coordinates: { lat: CAMPUS_CENTER[0], lng: CAMPUS_CENTER[1] }, floors: 1, accessible: true, facilities: [] };
  for (const k of ['name', 'category', 'shortDescription', 'description', 'openingHours', 'floors']) if (v[k] != null) f.elements[k].value = v[k];
  f.elements.accessible.checked = !!v.accessible;
  f.elements.facilities.value = (v.facilities || []).join(', ');
  f.elements.lat.value = v.coordinates.lat; f.elements.lng.value = v.coordinates.lng;
  renderPhotos();
  $('#loc-dialog').showModal();
  setTimeout(() => initPickMap([v.coordinates.lat, v.coordinates.lng]), 30);
}

function initPickMap(pos) {
  if (!window.L) return;
  if (!pickMap) {
    pickMap = L.map('pick-map');
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(pickMap);
    pickMarker = L.marker(pos, { draggable: true }).addTo(pickMap);
    const set = (ll) => { pickMarker.setLatLng(ll); $('#loc-form').elements.lat.value = ll.lat.toFixed(6); $('#loc-form').elements.lng.value = ll.lng.toFixed(6); };
    pickMap.on('click', (e) => set(e.latlng));
    pickMarker.on('dragend', () => set(pickMarker.getLatLng()));
  }
  pickMap.invalidateSize(); pickMap.setView(pos, 17); pickMarker.setLatLng(pos);
}

function renderPhotos() {
  $('#photo-block').style.opacity = editingLoc ? 1 : 0.5;
  $('#photo-input').disabled = !editingLoc;
  $('#photo-list').innerHTML = (editingLoc?.photos || []).map((p) => `<div class="photo"><img src="${esc(p)}" alt="" /><button type="button" data-photo="${esc(p)}" title="Remove">×</button></div>`).join('');
}
$('#photo-list').addEventListener('click', async (e) => {
  const photo = e.target.dataset.photo;
  if (!photo || !confirm('Remove this photo?')) return;
  editingLoc = await api(`/locations/${editingLoc._id}/photos`, { method: 'DELETE', body: { photo } });
  renderPhotos(); reload();
});
$('#photo-input').addEventListener('change', async (e) => {
  if (!e.target.files.length) return;
  const fd = new FormData();
  [...e.target.files].forEach((file) => fd.append('photos', file));
  try {
    editingLoc = await api(`/locations/${editingLoc._id}/photos`, { method: 'POST', body: fd });
    renderPhotos(); reload();
  } catch (err) { $('#loc-error').textContent = err.message; }
  e.target.value = '';
});

$('#loc-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const body = {
    name: f.name.value, category: f.category.value, shortDescription: f.shortDescription.value,
    description: f.description.value, openingHours: f.openingHours.value, floors: Number(f.floors.value) || 1,
    accessible: f.accessible.checked, campus: 'farnham',
    facilities: f.facilities.value.split(',').map((s) => s.trim()).filter(Boolean),
    coordinates: { lat: Number(f.lat.value), lng: Number(f.lng.value) },
  };
  try {
    if (editingLoc) { await api(`/locations/${editingLoc._id}`, { method: 'PUT', body }); $('#loc-dialog').close(); }
    else { editingLoc = await api('/locations', { method: 'POST', body }); renderPhotos(); $('#loc-title').textContent = `Edit: ${editingLoc.name} — now add photos`; }
    await reload();
  } catch (err) { $('#loc-error').textContent = err.message; }
});

function renderEvents() {
  $('#event-table tbody').innerHTML = events.map((e) => `<tr>
    <td>${fmtDate(e.date)}</td><td>${esc(e.time)}</td>
    <td><b>${esc(e.title)}</b><div class="muted small">${esc(e.description)}</div></td>
    <td>${esc(e.location?.name || '—')}</td>
    <td class="actions"><button class="btn link" data-edit="${e._id}">Edit</button><button class="btn link danger" data-del="${e._id}">Delete</button></td>
  </tr>`).join('') || '<tr><td colspan="5" class="muted">No events.</td></tr>';
  $('#event-form [name=location]').innerHTML = '<option value="">— none —</option>' + locations.map((l) => `<option value="${l._id}">${esc(l.name)}</option>`).join('');
}
$('#event-table').addEventListener('click', async (e) => {
  const edit = e.target.dataset.edit, del = e.target.dataset.del;
  if (edit) openEvent(events.find((x) => x._id === edit));
  if (del && confirm('Delete this event?')) { await api(`/events/${del}`, { method: 'DELETE' }); await reload(); }
});
$('#add-event').addEventListener('click', () => openEvent(null));

let editingEvent = null;
function openEvent(ev) {
  editingEvent = ev;
  const f = $('#event-form'); f.reset(); $('#event-error').textContent = '';
  $('#event-title').textContent = ev ? 'Edit event' : 'Add event';
  if (ev) {
    f.elements.title.value = ev.title; f.elements.description.value = ev.description || '';
    f.elements.date.value = ev.date.slice(0, 10); f.elements.time.value = ev.time || '';
    f.elements.location.value = ev.location?._id || '';
  }
  $('#event-dialog').showModal();
}
$('#event-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target.elements;
  const body = { title: f.title.value, description: f.description.value, date: f.date.value, time: f.time.value, location: f.location.value || undefined };
  try {
    await api(editingEvent ? `/events/${editingEvent._id}` : '/events', { method: editingEvent ? 'PUT' : 'POST', body });
    $('#event-dialog').close(); await reload();
  } catch (err) { $('#event-error').textContent = err.message; }
});

document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

if (token) start(); else logout();
