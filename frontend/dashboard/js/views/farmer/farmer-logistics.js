import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';

// City → approximate lat/lng for Indian cities (fallback when DB coords missing)
const CITY_COORDS = {
  'Delhi': [28.6139, 77.2090], 'Mumbai': [19.0760, 72.8777], 'Bengaluru': [12.9716, 77.5946],
  'Chennai': [13.0827, 80.2707], 'Kolkata': [22.5726, 88.3639], 'Hyderabad': [17.3850, 78.4867],
  'Pune': [18.5204, 73.8567], 'Jaipur': [26.9124, 75.7873], 'Lucknow': [26.8467, 80.9462],
  'Ahmedabad': [23.0225, 72.5714], 'Nashik': [20.0059, 73.7797], 'Nagpur': [21.1458, 79.0882],
  'Patna': [25.5941, 85.1376], 'Bhopal': [23.2599, 77.4126], 'Indore': [22.7196, 75.8577],
  'Chandigarh': [30.7333, 76.7794], 'Coimbatore': [11.0168, 76.9558], 'Vadodara': [22.3072, 73.1812],
  'Agra': [27.1767, 78.0081], 'Varanasi': [25.3176, 82.9739], 'Ludhiana': [30.9010, 75.8573],
  'Amritsar': [31.6340, 74.8723], 'Surat': [21.1702, 72.8311], 'Visakhapatnam': [17.6868, 83.2185],
};

function guessCoords(locationStr) {
  if (!locationStr) return null;
  const loc = locationStr.toLowerCase();
  for (const [city, coords] of Object.entries(CITY_COORDS)) {
    if (loc.includes(city.toLowerCase())) return coords;
  }
  return null;
}

export async function farmerLogisticsView() {
  let orders = [], error = '';
  try { orders = await api.orders.list(); } catch(e) { error = e.message; }

  const activeOrders = orders.filter(o => ['confirmed','shipped'].includes(o.status));

  return `
  <div class="kk-page-header">
    <h1>🚚 ${dt('logistics')} &amp; Route Map</h1>
    <p>Track pickup details and view the farmer-to-retailer route for active orders.</p>
  </div>
  ${error ? `<div class="kk-error-box">${error}</div>` : ''}

  ${activeOrders.length === 0 ? `
  <div class="kk-panel kk-mb">
    <div class="kk-panel-body">
      <div class="kk-empty">
        <div class="empty-icon">🚚</div>
        <h3>No active shipments</h3>
        <p>Logistics details appear here when you have confirmed or shipped orders.</p>
      </div>
    </div>
  </div>` : activeOrders.map(o => `
  <div class="kk-panel kk-mb">
    <div class="kk-panel-header">
      <h2>📦 Order #${o.id.slice(-8)}</h2>
      <span class="kk-badge ${o.status === 'confirmed' ? 'confirmed' : 'active'}">${o.status}</span>
    </div>
    <div class="kk-panel-body">
      <p style="font-size:.86rem;color:var(--kk-muted);margin-bottom:16px;">
        Delivery to: <strong>${o.delivery_address || '—'}</strong>
      </p>
      <button class="kk-btn primary" onclick="kkShowRouteMap('${o.id}','${(o.delivery_address||'').replace(/'/g,"\\'")}')">
        🗺 View Route Map
      </button>
    </div>
  </div>`).join('')}

  <!-- Map container (shown after button click) -->
  <div id="kk-map-container" style="display:none;" class="kk-panel">
    <div class="kk-panel-header">
      <h2 id="map-title">🗺 Route Map</h2>
      <button class="kk-btn secondary sm" onclick="document.getElementById('kk-map-container').style.display='none'">✕ Close</button>
    </div>
    <div class="kk-panel-body" style="padding:0;">
      <div id="kk-route-info" style="padding:12px 20px;font-size:.85rem;color:var(--kk-muted);background:var(--kk-bg-alt);
        border-bottom:1px solid var(--kk-border);"></div>
      <div id="kk-map" style="height:420px;width:100%;border-radius:0 0 12px 12px;"></div>
      <div style="padding:12px 20px;">
        <a id="map-external-link" href="#" target="_blank" rel="noopener"
          style="font-size:.82rem;color:var(--kk-green-deep);font-weight:600;text-decoration:none;">
          🔗 Open in Google Maps
        </a>
      </div>
    </div>
  </div>

  <!-- Leaflet CSS & JS loaded on demand -->
  <link rel="stylesheet" id="leaflet-css"
    href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />`;
}
