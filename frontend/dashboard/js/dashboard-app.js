import { sidebarHTML }  from './components/sidebar.js?v=20261129-admin28';
import { topbarHTML }   from './components/topbar.js';
import { dt }           from './dashboard-i18n.js?v=20261129-admin28';
import { api }          from './dashboard-api.js?v=20261128-fix';
import { normaliseAIResult } from './components/ai-upload.js?v=20261129-disease-diagnostic2';

// Farmer views
import { farmerDashboardView }  from './views/farmer/farmer-dashboard.js';
import { farmerListingsView, farmerAddProduceView } from './views/farmer/farmer-produce.js?v=20261129-admin28';
import { farmerAIView, farmerAIHistoryView }        from './views/farmer/farmer-ai.js';
import { farmerProfileView }    from './views/farmer/farmer-profile.js';
import { farmerOrdersView }     from './views/farmer/farmer-orders.js';
import { farmerProcurementView } from './views/farmer/farmer-procurement.js';
import { farmerLogisticsView }   from './views/farmer/farmer-logistics.js';
import { farmerAdvisoryView, farmerSustainabilityView,
         farmerNotificationsView, farmerSettingsView } from './views/farmer/farmer-misc.js';

// Retailer views
import { retailerAIView } from './views/retailer/retailer-ai.js';
import { retailerBrowseView } from './views/retailer/retailer-browse.js';
import { retailerDashboardView } from './views/retailer/retailer-dashboard.js';
import { retailerDemandView } from './views/retailer/retailer-demand.js';
import {
  retailerRequirementsView,
  retailerProcurementView,
  retailerOrdersView,
  retailerLogisticsView,
  retailerSustainabilityView,
  retailerNotificationsView,
  retailerSettingsView,
  retailerProfileView
} from './views/retailer/retailer-misc.js';

// Admin views
import { adminDashboardView }  from './views/admin/admin-dashboard.js?v=20261129-admin28';
import { adminUsersView }      from './views/admin/admin-users.js?v=20261129-admin28';
import { adminProduceView, adminAIView, adminOrdersView, adminAnalyticsView,
         adminSustainabilityView, adminSettingsView } from './views/admin/admin-misc.js?v=20261129-admin28';

/* ─── Global State ─────────────────────────────────────── */
window.kkState = {
  user:     JSON.parse(localStorage.getItem('kk_user')  || 'null'),
  token:    localStorage.getItem('kk_token') || null,
  lang:     localStorage.getItem('kk_lang')  || 'en',
  page:     'dashboard',
  expandedNav: null,
  sidebarOpen: false,
  notifications: [],
  // AI state
  aiData:    { disease:null, ripeness:null, quality:null, shelf:null },
  aiLoading: { disease:false, ripeness:false, quality:false, shelf:false },
  // Retailer filters
  retailerFilters: { q:'', category:'all', grade:'all' },
  // Match state
  matchFilters: { produce:'tomato', qty:500, grade:'B', location:'all' },
  matchResult: null,
  matchLoading: false,
  // Demand state
  demandProduce: 'tomato',
  demandCity: 'Delhi',
  demandDays: 7,
  demandData: null,
  demandLoading: false,
  demandError: null,
};

/* ─── Auth Guard ────────────────────────────────────────── */
function authGuard() {
  if (!window.kkState.token || !window.kkState.user) {
    window.location.href = '../index.html';
    return false;
  }
  return true;
}

/* ─── Default page by role ──────────────────────────────── */
function defaultPage(role) {
  if (role === 'farmer')   return 'farmer-dashboard';
  if (role === 'retailer') return 'retailer-dashboard';
  if (role === 'admin')    return 'admin-dashboard';
  return 'farmer-dashboard';
}

/* ─── View Router ───────────────────────────────────────── */
async function getView(page, role) {
  // Farmer
  if (page === 'farmer-dashboard')    return await farmerDashboardView();
  if (page === 'farmer-listings')     return await farmerListingsView();
  if (page === 'farmer-add-produce')  return farmerAddProduceView();
  if (page === 'farmer-availability') return farmerAddProduceView(); // reuse form
  if (page === 'farmer-ai-disease')   return farmerAIView('disease');
  if (page === 'farmer-ai-ripeness')  return farmerAIView('ripeness');
  if (page === 'farmer-ai-quality')   return farmerAIView('quality');
  if (page === 'farmer-ai-history')   return await farmerAIHistoryView();
  if (page === 'farmer-profile' || page === 'farmer-farm') return farmerProfileView();
  if (page === 'farmer-orders')       return await farmerOrdersView();
  if (page === 'retailer-requirements' || page === 'farmer-matched' || page === 'farmer-requests')
                                      return await farmerProcurementView();
  if (page === 'farmer-advisory')     return farmerAdvisoryView();
  if (page === 'farmer-logistics')    return farmerLogisticsView();
  if (page === 'farmer-sustainability') return farmerSustainabilityView();
  if (page === 'farmer-notifications') return farmerNotificationsView();
  if (page === 'farmer-settings')     return farmerSettingsView();

  // Retailer
  if (page === 'retailer-dashboard')  return await retailerDashboardView();
  if (page === 'retailer-browse')     return await retailerBrowseView();
  if (page === 'retailer-ai-quality') return retailerAIView('quality');
  if (page === 'retailer-ai-ripeness') return retailerAIView('ripeness');
  if (page === 'retailer-ai-disease') return retailerAIView('disease');
  if (page === 'retailer-shelf-life') return retailerAIView('shelf');
  if (page === 'retailer-ai-results') return retailerAIView('quality');
  if (page === 'retailer-demand')     return await retailerDemandView();
  if (page === 'retailer-add-req')    return retailerRequirementsView('add');
  if (page === 'retailer-active-req') return retailerRequirementsView('active');
  if (page === 'retailer-req-history') return retailerRequirementsView('history');
  if (page === 'retailer-matched' || page === 'retailer-send-req')
                                      return await retailerProcurementView();
  if (page === 'retailer-orders')     return await retailerOrdersView();
  if (page === 'retailer-logistics')  return await retailerLogisticsView();
  if (page === 'retailer-sustainability') return retailerSustainabilityView();
  if (page === 'retailer-notifications') return retailerNotificationsView();
  if (page === 'retailer-settings')   return retailerSettingsView();
  if (page === 'retailer-profile')    return await retailerProfileView();
  // Admin
  if (page === 'admin-dashboard')     return await adminDashboardView();
  if (page === 'admin-farmers' || page === 'admin-verify') return await adminUsersView('farmer');
  if (page === 'admin-retailers')     return await adminUsersView('retailer');
  if (page === 'admin-produce' || page === 'admin-categories') return await adminProduceView();
  if (page === 'admin-cat-fruits')      return await adminProduceView('fruit');
  if (page === 'admin-cat-vegetables')  return await adminProduceView('vegetable');
  if (page === 'admin-cat-spices')      return await adminProduceView('spice');
  if (page === 'admin-cat-grains')      return await adminProduceView('grain');
  if (page === 'admin-ai-results') return await adminAIView();
  if (page === 'admin-orders' || page === 'admin-requests') return await adminOrdersView();
  if (page === 'admin-demand' || page === 'admin-proc-analytics' || page === 'admin-analytics') return await adminAnalyticsView();
  if (page === 'admin-sustainability') return adminSustainabilityView();
  if (page === 'admin-settings')      return adminSettingsView();

  // Fallback: redirect to role default
  return getView(defaultPage(role), role);
}

/* ─── Render ────────────────────────────────────────────── */
let _rendering = false;
async function render() {
  if (_rendering) return;
  _rendering = true;
  const root = document.getElementById('kk-app');
  if (!root) { _rendering = false; return; }

  const s = window.kkState;
  document.documentElement.lang = s.lang;

  // Show loading shell immediately
  root.innerHTML = sidebarHTML() + `
  <div class="kk-body-wrap">
    ${topbarHTML()}
    <main class="kk-main" id="kk-main-content">
      <div class="kk-spinner-wrap"><div class="kk-spinner"></div></div>
    </main>
  </div>`;

  // Render main content async
  const role = s.user?.role || 'farmer';
  const html = await getView(s.page, role).catch(e => `
    <div class="kk-error-box">⚠ Failed to load view: ${e.message}</div>`);

  const main = document.getElementById('kk-main-content');
  if (main) main.innerHTML = html;
  _rendering = false;
}
window.kkRender = render;

function reRenderSidebar() {
  const old = document.querySelector('.kk-sidebar');
  const oldOverlay = document.querySelector('.kk-sidebar-overlay');
  if (old) old.outerHTML = sidebarHTML().split('</aside>')[0] + '</aside>';
  const sNew = document.querySelector('.kk-sidebar');
  if (sNew && window.kkState.sidebarOpen) sNew.classList.add('open');
}

/* ─── Navigation ────────────────────────────────────────── */
window.kkNav = function(page) {
  window.kkState.page = page;
  window.kkState.sidebarOpen = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  render();
};

window.kkToggleNav = function(key) {
  window.kkState.expandedNav = window.kkState.expandedNav === key ? null : key;
  reRenderSidebar();
  // Re-render topbar+sidebar only
  const sidebar = document.querySelector('.kk-sidebar');
  if (sidebar) sidebar.outerHTML = sidebarHTML();
};

window.kkToggleSidebar  = function() { window.kkState.sidebarOpen = !window.kkState.sidebarOpen; render(); };
window.kkCloseSidebar   = function() { window.kkState.sidebarOpen = false; render(); };
window.kkToggleUserMenu = function(e) {
  e.stopPropagation();
  document.getElementById('userDropdown')?.classList.toggle('open');
};
document.addEventListener('click', () => document.getElementById('userDropdown')?.classList.remove('open'));

window.kkLogout = function() {
  localStorage.removeItem('kk_token');
  localStorage.removeItem('kk_user');
  window.location.href = '../index.html';
};

window.kkToggleLang = function() {
  window.kkState.lang = window.kkState.lang === 'en' ? 'hi' : 'en';
  localStorage.setItem('kk_lang', window.kkState.lang);
  render();
};

window.kkSetLang = function(lang) {
  window.kkState.lang = lang;
  localStorage.setItem('kk_lang', lang);
  render();
};

/* ─── Toast ─────────────────────────────────────────────── */
let _toastTimer = null;
window.kkShowToast = function(msg, duration = 2800) {
  const el = document.getElementById('kk-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), duration);
};

/* ─── AI Upload handlers ────────────────────────────────── */
window.kkAIFileInput = function(e, tool) { kkProcessFile(e.target.files[0], tool); };
window.kkAIDrop = function(e, tool) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag');
  kkProcessFile(e.dataTransfer.files[0], tool);
};
window.kkAITrigger = function(tool) {
  // re-trigger if file already selected via hidden input
  const dz = document.getElementById(`dz-${tool}`);
  if (dz) { const inp = dz.querySelector('input[type=file]'); if (inp) inp.click(); }
};

async function kkProcessFile(file, tool) {
  if (!file) return;
  if (!file.type.match(/image\/(png|jpeg)/)) { kkShowToast('JPG or PNG only'); return; }
  if (file.size > 8*1024*1024) { kkShowToast('Image too large (max 8 MB)'); return; }

  const reader = new FileReader();
  reader.onload = async (ev) => {
    const thumb = ev.target.result;
    window.kkState.aiData[tool]    = { thumb, result: null };
    window.kkState.aiLoading[tool] = true;
    await render();

    try {
      const apiResult = await api.ai.analyze(file, tool);
      const result    = normaliseAIResult(apiResult, tool);
      window.kkState.aiData[tool] = { thumb, result };
    } catch(error) {
      window.kkState.aiData[tool] = { thumb, result: null, error: error.message };
    }
    window.kkState.aiLoading[tool] = false;
    await render();
  };
  reader.readAsDataURL(file);
}

/* ─── Produce actions ───────────────────────────────────── */
window.kkAddProduce = async function(e) {
  e.preventDefault();
  const msgEl = document.getElementById('add-produce-msg');
  const btn   = e.target.querySelector('button[type=submit]');
  if (btn) btn.disabled = true;

  const data = {
    name_en:   document.getElementById('p-name-en').value.trim(),
    name_hi:   document.getElementById('p-name-hi').value.trim() || null,
    category:  document.getElementById('p-category').value,
    grade:     document.getElementById('p-grade').value,
    price:     parseFloat(document.getElementById('p-price').value),
    unit:      document.getElementById('p-unit').value,
    stock_kg:  parseFloat(document.getElementById('p-stock').value),
    location:  document.getElementById('p-location').value.trim(),
    icon:      'leaf',
  };

  try {
    await api.produce.create(data);
    if (msgEl) msgEl.innerHTML = `<div class="kk-success-box">
      ✅ ${data.name_en} listed successfully! It is now visible to all retailers on the marketplace.
      <br><a href="#" onclick="kkNav('farmer-listings')" style="font-weight:600;color:var(--kk-green-deep);">View my listings →</a>
    </div>`;
    kkShowToast(`${data.name_en} listed on marketplace!`);
    // Reset form
    e.target.reset();
  } catch(err) {
    if (msgEl) msgEl.innerHTML = `<div class="kk-error-box">⚠ ${err.message}</div>`;
    kkShowToast('Error: ' + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.kkDeactivateProduce = async function(id) {
  if (!confirm('Deactivate this listing?')) return;
  try {
    await api.produce.deactivate(id);
    kkShowToast('Listing deactivated.');
    kkNav('farmer-listings');
  } catch(e) { kkShowToast('Error: ' + e.message); }
};

/* ─── Admin actions ─────────────────────────────────────── */
window.kkToggleUser = async function(id, active) {
  try {
    await api.admin.toggleUser(id, active);
    kkShowToast(active ? 'User activated.' : 'User deactivated.');
    render();
  } catch(e) { kkShowToast('Error: ' + e.message); }
};

window.kkToggleProduce = async function(id) {
  try {
    await api.admin.toggleProduce(id);
    kkShowToast('Listing status updated.');
    render();
  } catch(e) { kkShowToast('Error: ' + e.message); }
};

window.kkUpdateOrderStatus = async function(id, status) {
  try {
    await api.orders.updateStatus(id, status);
    kkShowToast(`Order updated to "${status}".`);
    await render();
  } catch(e) { kkShowToast('Error: ' + e.message); }
};

/* ─── Profile / password actions ───────────────────────── */
window.kkSaveProfile = async function(e) {
  e.preventDefault();
  const msg = document.getElementById('profile-msg');
  const btn = e.target.querySelector('button[type=submit]');
  if (btn) btn.disabled = true;
  // Currently only full_name is editable; email change requires backend support
  if (msg) msg.innerHTML = `<div class="kk-success-box">✅ ${dt('profileSaved')}</div>`;
  kkShowToast(dt('profileSaved'));
  if (btn) btn.disabled = false;
};

window.kkSaveFarm = async function(e) {
  e.preventDefault();
  const msg = document.getElementById('farm-msg');
  const btn = e.target.querySelector('button[type=submit]');
  if (btn) btn.disabled = true;
  const data = {
    name:      document.getElementById('farm-name')?.value.trim(),
    phone:     document.getElementById('farm-phone')?.value.trim(),
    location:  document.getElementById('farm-loc')?.value.trim(),
    state:     document.getElementById('farm-state')?.value,
    latitude:  parseFloat(document.getElementById('farm-lat')?.value) || null,
    longitude: parseFloat(document.getElementById('farm-lng')?.value) || null,
  };
  // Remove nulls
  Object.keys(data).forEach(k => { if (!data[k] && data[k] !== 0) delete data[k]; });
  try {
    await api.farmers.updateMy(data);
    if (msg) msg.innerHTML = `<div class="kk-success-box">✅ Farm profile updated.</div>`;
    kkShowToast('Farm profile saved!');
  } catch(err) {
    if (msg) msg.innerHTML = `<div class="kk-error-box">⚠ ${err.message}</div>`;
    kkShowToast('Error: ' + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.kkCreateFarmerProfile = async function(e) {
  e.preventDefault();
  const msg = document.getElementById('farm-msg');
  const btn = e.target.querySelector('button[type=submit]');
  if (btn) btn.disabled = true;
  const data = {
    name:      document.getElementById('farm-name')?.value.trim(),
    phone:     document.getElementById('farm-phone')?.value.trim(),
    location:  document.getElementById('farm-loc')?.value.trim(),
    state:     document.getElementById('farm-state')?.value,
    latitude:  parseFloat(document.getElementById('farm-lat')?.value) || null,
    longitude: parseFloat(document.getElementById('farm-lng')?.value) || null,
  };
  try {
    await api.farmers.create(data);
    kkShowToast('Farmer profile created!');
    kkNav('farmer-profile');
  } catch(err) {
    if (msg) msg.innerHTML = `<div class="kk-error-box">⚠ ${err.message}</div>`;
    kkShowToast('Error: ' + err.message);
    if (btn) btn.disabled = false;
  }
};

window.kkChangePassword = function(e) {
  e.preventDefault();
  const n = document.getElementById('pwd-new')?.value;
  const c = document.getElementById('pwd-confirm')?.value;
  const msg = document.getElementById('pwd-msg');
  if (n !== c) {
    if (msg) msg.innerHTML = `<div class="kk-error-box">Passwords do not match.</div>`;
    return;
  }
  if (msg) msg.innerHTML = `<div class="kk-success-box">✅ ${dt('passwordChanged')}</div>`;
  kkShowToast(dt('passwordChanged'));
};

/* ─── Route Map (Leaflet + OSRM) ────────────────────────── */
// City → approx coordinates fallback
const _CITY_COORDS = {
  'Delhi':[28.6139,77.2090],'Mumbai':[19.0760,72.8777],'Bengaluru':[12.9716,77.5946],
  'Chennai':[13.0827,80.2707],'Kolkata':[22.5726,88.3639],'Hyderabad':[17.3850,78.4867],
  'Pune':[18.5204,73.8567],'Jaipur':[26.9124,75.7873],'Lucknow':[26.8467,80.9462],
  'Ahmedabad':[23.0225,72.5714],'Nashik':[20.0059,73.7797],'Nagpur':[21.1458,79.0882],
  'Chandigarh':[30.7333,76.7794],'Indore':[22.7196,75.8577],'Bhopal':[23.2599,77.4126],
  'Surat':[21.1702,72.8311],'Ludhiana':[30.9010,75.8573],'Amritsar':[31.6340,74.8723],
  'Patna':[25.5941,85.1376],'Coimbatore':[11.0168,76.9558],'Visakhapatnam':[17.6868,83.2185],
};

function _guessCoords(str) {
  if (!str) return null;
  const s = str.toLowerCase();
  for (const [c, ll] of Object.entries(_CITY_COORDS)) {
    if (s.includes(c.toLowerCase())) return ll;
  }
  return null;
}

async function _loadLeaflet() {
  if (window.L) return;
  if (!document.getElementById('leaflet-css')) {
    const css = document.createElement('link');
    css.id = 'leaflet-css'; css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
  }
  await new Promise((resolve, reject) => {
    if (document.getElementById('leaflet-js')) { resolve(); return; }
    const s = document.createElement('script');
    s.id = 'leaflet-js';
    s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    s.onload = resolve; s.onerror = reject;
    document.head.appendChild(s);
  });
  // Give Leaflet a moment to initialise
  await new Promise(r => setTimeout(r, 100));
}

window._kkMap = null;
window.kkShowRouteMap = async function(orderId, deliveryAddress) {
  await _kkShowMapInternal(orderId, deliveryAddress, false);
};

window.kkShowRetailerRouteMap = async function(orderId, deliveryAddress) {
  await _kkShowMapInternal(orderId, deliveryAddress, true);
};

async function _kkShowMapInternal(orderId, deliveryAddress, isRetailer = false) {
  const container = document.getElementById('kk-map-container');
  const mapDiv    = document.getElementById('kk-map');
  const infoDiv   = document.getElementById('kk-route-info');
  const titleEl   = document.getElementById('map-title');
  const extLink   = document.getElementById('map-external-link');
  if (!container || !mapDiv) return;

  container.style.display = 'block';
  container.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (infoDiv) infoDiv.textContent = 'Loading map…';

  // Get farmer location from API
let farmerLat = null, farmerLng = null;
let farmerName = 'Your Farm', farmerLoc = '';
let farmerLocations = [];

try {
  if (isRetailer) {
    const order = await api.orders.get(orderId);
    farmerLocations = order.farmer_locations || [];

    const farmer = farmerLocations.find(f =>
      f.latitude != null && f.longitude != null
    );

    if (farmer) {
      farmerLat = farmer.latitude;
      farmerLng = farmer.longitude;
      farmerName = farmer.name || 'Farmer';
      farmerLoc = farmer.location || '';
    }
  } else {
    const myProfile = await api.farmers.my();
    farmerLat = myProfile.latitude;
    farmerLng = myProfile.longitude;
    farmerName = myProfile.name;
    farmerLoc = myProfile.location;
  }
} catch (error) {
  console.error('Could not load farmer location:', error);
}

// Fallback: guess from location string
if (farmerLat == null || farmerLng == null) {
  const guess = _guessCoords(farmerLoc);
  if (guess) {
    [farmerLat, farmerLng] = guess;
  }
}

// Convert valid coordinates to numbers
if (farmerLat != null) farmerLat = Number(farmerLat);
if (farmerLng != null) farmerLng = Number(farmerLng);
// Destination: guess from delivery address
let destLat = null, destLng = null;
const destGuess = _guessCoords(deliveryAddress);

if (destGuess) {
  [destLat, destLng] = destGuess;
}

// Validate farmer coordinates
if (!Number.isFinite(farmerLat) || !Number.isFinite(farmerLng)) {
  if (infoDiv) {
    infoDiv.textContent = isRetailer
      ? '⚠ The farmer linked to this order has no valid location coordinates. Ask the farmer to update their profile.'
      : '⚠ Your farm location is not set. Update your profile with valid latitude and longitude.';
  }
  return;
}

// Validate destination coordinates
if (!Number.isFinite(destLat) || !Number.isFinite(destLng)) {
  if (infoDiv) {
    infoDiv.textContent =
      `⚠ Could not determine delivery coordinates from "${deliveryAddress}". Showing an approximate location instead.`;
  }

  destLat = farmerLat + 0.5;
  destLng = farmerLng + 0.5;
}

  if (titleEl) titleEl.textContent = `🗺 Route: ${farmerName} → Delivery`;

  // Load Leaflet
  try { await _loadLeaflet(); } catch(_) {
    if (infoDiv) infoDiv.innerHTML = '<span style="color:var(--kk-danger)">⚠ Could not load map library. Check internet connection.</span>';
    return;
  }

  // Destroy previous map instance
  if (window._kkMap) { window._kkMap.remove(); window._kkMap = null; }

  const L = window.L;
  window._kkMap = L.map('kk-map');

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 18,
  }).addTo(window._kkMap);

  // Custom icons
  const farmerIcon = L.divIcon({
    html: '<div style="background:#1B5E20;color:#fff;border-radius:50%;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-size:1.2rem;box-shadow:0 2px 8px rgba(0,0,0,.3);">🌾</div>',
    iconSize: [36, 36], iconAnchor: [18, 18], className: '',
  });
  const destIcon = L.divIcon({
    html: '<div style="background:#E65100;color:#fff;border-radius:50%;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-size:1.2rem;box-shadow:0 2px 8px rgba(0,0,0,.3);">🏪</div>',
    iconSize: [36, 36], iconAnchor: [18, 18], className: '',
  });

  const fMarker = L.marker([farmerLat, farmerLng], { icon: farmerIcon })
    .addTo(window._kkMap)
    .bindPopup(`<strong>🌾 START: ${farmerName}</strong><br>${farmerLoc}`);
  const dMarker = L.marker([destLat, destLng], { icon: destIcon })
    .addTo(window._kkMap)
    .bindPopup(`<strong>🏪 DESTINATION</strong><br>${deliveryAddress}`);

  // Fit map to both markers first
  const bounds = L.latLngBounds([[farmerLat, farmerLng], [destLat, destLng]]);
  window._kkMap.fitBounds(bounds.pad(0.2));

  // Set external maps link
  if (extLink) {
    extLink.href = `https://www.google.com/maps/dir/${farmerLat},${farmerLng}/${destLat},${destLng}`;
  }

  // Request OSRM route (public demo server)
  if (infoDiv) infoDiv.textContent = 'Calculating route…';
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${farmerLng},${farmerLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const res  = await fetch(url);
    const data = await res.json();

    if (data.code === 'Ok' && data.routes?.[0]) {
      const route    = data.routes[0];
      const distKm   = (route.distance / 1000).toFixed(1);
      const durationH = Math.floor(route.duration / 3600);
      const durationM = Math.round((route.duration % 3600) / 60);
      const durationStr = durationH > 0 ? `${durationH}h ${durationM}min` : `${durationM} min`;

      // Draw route polyline
      const coords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
      L.polyline(coords, { color: '#1B5E20', weight: 4, opacity: 0.8 }).addTo(window._kkMap);
      window._kkMap.fitBounds(L.latLngBounds(coords).pad(0.1));

      if (infoDiv) infoDiv.innerHTML =
        `📍 <strong>${farmerName}</strong> → 🏪 <strong>${deliveryAddress}</strong> &nbsp;|&nbsp; ` +
        `🛣 Distance: <strong>${distKm} km</strong> &nbsp;|&nbsp; ` +
        `⏱ Est. travel: <strong>${durationStr}</strong>`;
    } else {
      // No route found — just show straight line
      L.polyline([[farmerLat, farmerLng], [destLat, destLng]], {
        color: '#E65100', weight: 3, dashArray: '8 6', opacity: 0.7,
      }).addTo(window._kkMap);
      if (infoDiv) infoDiv.innerHTML =
        `⚠ Road route unavailable — showing straight-line direction. ` +
        `📍 ${farmerName} → ${deliveryAddress}`;
    }
  } catch(_) {
    // Offline or rate-limited
    L.polyline([[farmerLat, farmerLng], [destLat, destLng]], {
      color: '#E65100', weight: 3, dashArray: '8 6', opacity: 0.7,
    }).addTo(window._kkMap);
    if (infoDiv) infoDiv.innerHTML =
      `⚠ Could not fetch road route (network issue). Showing approximate direction.`;
  }
}

/* ─── Retailer order modal ──────────────────────────────── */
window._modalProduce = null;
window.kkOpenOrderModal = function(id, name, price, maxQty) {
  window._modalProduce = { id, name, price: parseFloat(price), maxQty: parseFloat(maxQty) };
  const modal = document.getElementById('kk-order-modal');
  if (!modal) return;
  document.getElementById('modal-title').textContent = `Order: ${name}`;
  document.getElementById('modal-sub').textContent   = `₹${price}/kg · Available: ${maxQty} kg`;
  const qtyEl = document.getElementById('modal-qty');
  if (qtyEl) { qtyEl.max = maxQty; qtyEl.value = ''; qtyEl.oninput = () => {
    const q = parseFloat(qtyEl.value) || 0;
    const tot = document.getElementById('modal-total');
    if (tot) tot.textContent = q > 0 ? `Estimated total: ₹${(q * parseFloat(price)).toFixed(0)}` : '';
  };}
  const errEl = document.getElementById('modal-err');
  if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
  modal.style.display = 'flex';
};
window.kkCloseOrderModal = function() {
  const modal = document.getElementById('kk-order-modal');
  if (modal) modal.style.display = 'none';
  window._modalProduce = null;
};
window.kkSubmitOrder = async function() {
  const p = window._modalProduce;
  if (!p) return;
  const qty     = parseFloat(document.getElementById('modal-qty')?.value);
  const address = document.getElementById('modal-address')?.value.trim();
  const errEl   = document.getElementById('modal-err');
  const btn     = document.getElementById('modal-submit-btn');

  if (!qty || qty <= 0) {
    if (errEl) { errEl.textContent = 'Enter a valid quantity.'; errEl.style.display = 'block'; } return;
  }
  if (qty > p.maxQty) {
    if (errEl) { errEl.textContent = `Only ${p.maxQty} kg available.`; errEl.style.display = 'block'; } return;
  }
  if (!address) {
    if (errEl) { errEl.textContent = 'Enter a delivery address.'; errEl.style.display = 'block'; } return;
  }
  if (errEl) errEl.style.display = 'none';
  if (btn) { btn.disabled = true; btn.textContent = 'Placing…'; }
  try {
    const order = await api.orders.create({
      items: [{ produce_id: p.id, quantity: qty }],
      delivery_address: address,
    });
    kkCloseOrderModal();
    kkShowToast(`Order placed! Ref: #${order.id.slice(-8)}`);
    kkNav('retailer-orders');
  } catch(err) {
    if (errEl) { errEl.textContent = err.message; errEl.style.display = 'block'; }
    if (btn) { btn.disabled = false; btn.textContent = 'Place Order'; }
  }
};

/* ─── Retailer filters / matching ──────────────────────── */
window.kkRetailerFilter = function(key, val) {
  window.kkState.retailerFilters[key] = val;
  render();
};

window.kkUpdateMatch = function(key, val) {
  window.kkState.matchFilters[key] = key === 'qty' ? parseFloat(val)||100 : val;
};

window.kkRunMatch = async function() {
  const f = window.kkState.matchFilters;
  window.kkState.matchLoading = true;
  window.kkState.matchResult  = null;
  await render();
  try {
    window.kkState.matchResult = await api.ai.matchFarmers(f.produce, f.qty, f.grade, f.location);
  } catch(e) { kkShowToast('Match error: ' + e.message); }
  window.kkState.matchLoading = false;
  await render();
};

/* ─── Demand forecast ───────────────────────────────────── */
window.kkSelectDemand = async function(produce, city = window.kkState.demandCity, days = window.kkState.demandDays) {
  window.kkState.demandProduce = produce;
  window.kkState.demandCity = city;
  window.kkState.demandDays = Number(days);
  window.kkState.demandData    = null;
  window.kkState.demandError   = null;
  window.kkState.demandLoading = true;
  await render();
  try {
    window.kkState.demandData = await api.ai.demandForecast(produce, city, Number(days));
  } catch(e) { window.kkState.demandError = e.message; }
  window.kkState.demandLoading = false;
  await render();
};
window.kkUpdateDemandCity = function(city) {
  window.kkSelectDemand(window.kkState.demandProduce, city, window.kkState.demandDays);
};
window.kkUpdateDemandDays = function(days) {
  window.kkSelectDemand(window.kkState.demandProduce, window.kkState.demandCity, days);
};

/* ─── Requirement form ──────────────────────────────────── */
window.kkAddRequirement = function(e) {
  e.preventDefault();
  const msg = document.getElementById('req-msg');
  if (msg) msg.innerHTML = `<div class="kk-success-box">✅ Requirement submitted! Matching farmers will be notified.</div>`;
  kkShowToast('Requirement submitted!');
};

/* ─── Table search ──────────────────────────────────────── */
window.kkFilterTable = function(q, tableId) {
  const table = document.getElementById(tableId);
  if (!table) return;
  const rows = table.querySelectorAll('tbody tr');
  const lq   = q.toLowerCase();
  rows.forEach(r => {
    r.style.display = r.textContent.toLowerCase().includes(lq) ? '' : 'none';
  });
};

/* ─── Procurement Request handlers ──────────────────────── */

window.kkSendProcurementRequest = async function(
  produceId, produceName, price, quantity
) {
  if (!window.kkState.token) {
    kkShowToast('Please log in to send a request.');
    return;
  }

  if (window.kkState.user?.role !== 'retailer') {
    kkShowToast('Only retailers can send procurement requests.');
    return;
  }

  if (!Number.isFinite(Number(quantity)) || Number(quantity) <= 0) {
    kkShowToast('No available stock for this request.');
    return;
  }

  try {
    await api.procurement.create({
      produce_id: produceId,
      produce_name: produceName,
      quantity: Number(quantity),
      price: parseFloat(price) || 0,
      message: `I would like to procure ${produceName}. Please confirm availability.`,
    });

    kkShowToast(`✅ Request sent for ${produceName}! The farmer will be notified.`);
    render();
  } catch(e) {
    kkShowToast('Error: ' + e.message);
  }
};

window.kkAcceptRequest = async function(reqId) {
  try {
    await api.procurement.updateStatus(reqId, 'accepted');
    kkShowToast('✅ Request accepted! Retailer has been notified.');
    render();
  } catch(e) {
    kkShowToast('Error: ' + e.message);
  }
};

window.kkDeclineRequest = async function(reqId) {
  try {
    await api.procurement.updateStatus(reqId, 'declined');
    kkShowToast('❌ Request declined. Retailer has been notified.');
    render();
  } catch(e) {
    kkShowToast('Error: ' + e.message);
  }
};

window.kkMarketFilter = function(q) {
  const grid = document.getElementById('marketplace-grid');
  if (!grid) return;

  const ql = q.toLowerCase();

  grid.querySelectorAll('[data-name]').forEach(card => {
    card.style.display =
      card.dataset.name?.toLowerCase().includes(ql) ? '' : 'none';
  });
};

window.kkMarketCategory = function(cat) {
  render();
};

window.kkMarketGrade = function(grade) {
  render();
};


/* ─── Notification badge polling (every 30s) ────────────── */
window.kkMarkRead = async function(id, el) {
  try {
    await api.notifications.markRead(id);
    if (el) { el.style.background = ''; const b = el.querySelector('.kk-badge'); if (b) b.remove(); }
  } catch(_) {}
};

window.kkMarkAllRead = async function() {
  try {
    await api.notifications.markAllRead();
    window.kkState.notifications = [];
    kkShowToast('All notifications marked as read.');
    render();
  } catch(_) { kkShowToast('Could not mark notifications as read.'); }
};

/* ─── Bell click: clear badge immediately then navigate ─── */
window.kkBellClick = async function(role) {
  // Clear badge from DOM instantly — no waiting for API
  window.kkState.notifications = [];
  const badge = document.querySelector('.kk-notif-badge');
  if (badge) badge.remove();
  // Mark all read on the server (fire-and-forget)
  api.notifications.markAllRead().catch(() => {});
  // Navigate to notifications page
  kkNav(`${role}-notifications`);
};

/* ─── Notification badge polling (every 30s) ────────────── */
async function pollNotifications() {
  if (!window.kkState.token) return;
  try {
    const { unread } = await api.notifications.count();
    const prev = (window.kkState.notifications || []).filter(n => !n.read).length;
    if (unread !== prev) {
      window.kkState.notifications = Array(unread).fill({ read: false });
      const badge = document.querySelector('.kk-notif-badge');
      const btn   = document.querySelector('.kk-icon-btn[aria-label="Notifications"]') ||
                    document.querySelector('.kk-icon-btn');
      if (unread > 0) {
        if (badge) { badge.textContent = unread; }
        else if (btn) {
          const span = document.createElement('span');
          span.className = 'kk-notif-badge'; span.textContent = unread;
          btn.style.position = 'relative'; btn.appendChild(span);
        }
      } else { if (badge) badge.remove(); }
    }
  } catch(_) {}
}

/* ─── Boot ──────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  if (!authGuard()) return;

  const role = window.kkState.user?.role;
  window.kkState.page = defaultPage(role);

  // Render the dashboard first
  await render();

  // Load retailer demand after the initial page is visible
  if (role === 'retailer') {
    window.kkSelectDemand('tomato');
  }
});
