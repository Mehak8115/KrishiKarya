import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';
import { badge } from '../../components/badges.js';

export async function retailerLogisticsView() {
  let orders = [], error = '';
  try { orders = await api.orders.list(); } catch(e) { error = e.message; }

  const active = orders.filter(o => ['confirmed','shipped'].includes(o.status));
  const all    = orders.filter(o => o.status !== 'pending');

  const statusSteps = ['confirmed','shipped','delivered'];

  function timelineHTML(status) {
    return `
    <div style="display:flex;gap:0;align-items:center;flex-wrap:wrap;margin-top:14px;">
      ${statusSteps.map((s, i) => {
        const done    = statusSteps.indexOf(status) >= i;
        const current = status === s;
        return `
        <div style="display:flex;align-items:center;gap:0;flex:1;min-width:80px;">
          <div style="display:flex;flex-direction:column;align-items:center;flex:1;">
            <div style="width:30px;height:30px;border-radius:50%;border:2.5px solid ${done?'var(--kk-green-fresh)':'var(--kk-border)'};
              background:${done?'var(--kk-green-fresh)':'var(--kk-cream)'};
              display:flex;align-items:center;justify-content:center;
              color:${done?'#fff':'var(--kk-soft)'};font-size:.8rem;font-weight:700;
              ${current?'box-shadow:0 0 0 4px rgba(67,160,71,0.2);':''}">
              ${done ? '✓' : i+1}
            </div>
            <div style="font-size:.7rem;color:${done?'var(--kk-green-deep)':'var(--kk-soft)'};margin-top:5px;text-align:center;font-weight:${current?'700':'400'};">
              ${s.charAt(0).toUpperCase()+s.slice(1)}
            </div>
          </div>
          ${i < statusSteps.length-1 ? `<div style="height:2px;flex:1;background:${done && statusSteps.indexOf(status)>i?'var(--kk-green-fresh)':'var(--kk-border)'};margin-bottom:20px;"></div>` : ''}
        </div>`;
      }).join('')}
    </div>`;
  }

  return `
  <div class="kk-page-header">
    <h1>🚚 ${dt('logistics')} &amp; Route Map</h1>
    <p>Track your orders and view the farmer-to-delivery route.</p>
  </div>
  ${error ? `<div class="kk-error-box">${error}</div>` : ''}

  ${active.length > 0 ? active.map(o => `
  <div class="kk-panel kk-mb">
    <div class="kk-panel-header">
      <h2>📦 Order #${o.id.slice(-8)}</h2>
      ${badge(o.status)}
    </div>
    <div class="kk-panel-body">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
        <div>
          <div style="font-size:.78rem;color:var(--kk-muted);">Amount</div>
          <div style="font-weight:700;color:var(--kk-green-deep);">₹${parseFloat(o.total_amount).toFixed(0)}</div>
        </div>
        <div>
          <div style="font-size:.78rem;color:var(--kk-muted);">Delivery Address</div>
          <div style="font-size:.88rem;font-weight:600;">${o.delivery_address || '—'}</div>
        </div>
        <div>
          <div style="font-size:.78rem;color:var(--kk-muted);">Order Date</div>
          <div style="font-size:.88rem;">${new Date(o.created_at).toLocaleDateString('en-IN')}</div>
        </div>
      </div>
      ${timelineHTML(o.status)}
      <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap;">
        <button class="kk-btn primary" onclick="kkShowRetailerRouteMap('${o.id}','${(o.delivery_address||'').replace(/'/g,"\\'")}')">
          🗺 View Route Map
        </button>
        ${o.status === 'shipped' ? `
        <button class="kk-btn secondary" onclick="kkUpdateOrderStatus('${o.id}','delivered')">
          ✅ Mark Delivered
        </button>` : ''}
      </div>
    </div>
  </div>`).join('') : `
  <div class="kk-panel kk-mb">
    <div class="kk-panel-body">
      <div class="kk-empty">
        <div class="empty-icon">🚚</div>
        <h3>No active shipments</h3>
        <p>Confirmed and shipped orders will appear here.</p>
      </div>
    </div>
  </div>`}

  ${all.length > 0 ? `
  <div class="kk-panel">
    <div class="kk-panel-header"><h2>📋 Order History (${all.length})</h2></div>
    <div class="kk-panel-body" style="padding:0;">
      <div class="kk-table-wrap">
        <table class="kk-table">
          <thead><tr><th>Order</th><th>Status</th><th>Amount</th><th>Delivery Address</th><th>Date</th><th>Map</th></tr></thead>
          <tbody>
            ${all.map(o => `
            <tr>
              <td>#${o.id.slice(-8)}</td>
              <td>${badge(o.status)}</td>
              <td>₹${parseFloat(o.total_amount).toFixed(0)}</td>
              <td style="font-size:.82rem;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${o.delivery_address||'—'}</td>
              <td style="font-size:.82rem;">${new Date(o.created_at).toLocaleDateString('en-IN')}</td>
              <td><button class="kk-btn secondary sm"
                onclick="kkShowRetailerRouteMap('${o.id}','${(o.delivery_address||'').replace(/'/g,"\\'")}')">🗺</button></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>` : ''}

  <!-- Map panel -->
  <div id="kk-map-container" style="display:none;" class="kk-panel">
    <div class="kk-panel-header">
      <h2 id="map-title">🗺 Route Map</h2>
      <button class="kk-btn secondary sm" onclick="document.getElementById('kk-map-container').style.display='none'">✕ Close</button>
    </div>
    <div class="kk-panel-body" style="padding:0;">
      <div id="kk-route-info" style="padding:12px 20px;font-size:.85rem;color:var(--kk-muted);
        background:var(--kk-cream);border-bottom:1px solid var(--kk-border);"></div>
      <div id="kk-map" style="height:420px;width:100%;border-radius:0 0 12px 12px;"></div>
      <div style="padding:12px 20px;">
        <a id="map-external-link" href="#" target="_blank" rel="noopener"
          style="font-size:.82rem;color:var(--kk-green-deep);font-weight:600;text-decoration:none;">
          🔗 Open in Google Maps
        </a>
      </div>
    </div>
  </div>`;
}
