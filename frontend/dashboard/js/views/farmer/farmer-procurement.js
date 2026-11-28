import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';

export async function farmerProcurementView() {
  let matches = [];
  try {
    const res = await api.ai.matchFarmers('tomato', 100, 'B', 'all');
    matches = res.matches || [];
  } catch(_) {}

  const matchCards = matches.length
    ? matches.map(m => `
      <div class="kk-panel" style="padding:18px 20px;display:flex;justify-content:space-between;align-items:center;gap:16px;">
        <div>
          <div style="font-weight:700;font-size:1rem;">${m.farmer_name}</div>
          <div style="font-size:.82rem;color:var(--kk-muted);">📍 ${m.location} &nbsp;·&nbsp; Grade ${m.grade} &nbsp;·&nbsp; ₹${m.price}/kg</div>
          <div style="font-size:.78rem;color:var(--kk-soft);margin-top:4px;">${m.match_reason}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:1.4rem;font-weight:800;color:var(--kk-green-deep);">${m.match_score}%</div>
          <div style="font-size:.7rem;color:var(--kk-muted);">match</div>
          <button class="kk-btn primary sm" style="margin-top:6px;" onclick="kkShowToast('Request sent to ${m.farmer_name}')">
            ${dt('sendRequest')}
          </button>
        </div>
      </div>`).join('')
    : `<div class="kk-empty"><p>${dt('noData')}</p></div>`;

  return `
  <div class="kk-page-header">
    <h1>🤝 ${dt('procurement')}</h1>
    <p>View retailer requirements and matched procurement opportunities.</p>
  </div>
  <div class="kk-panel kk-mb">
    <div class="kk-panel-header"><h2>📋 ${dt('retailerRequirements')}</h2></div>
    <div class="kk-panel-body">
      <div class="kk-empty"><div class="empty-icon">📋</div><h3>No active requirements</h3>
        <p>Retailer procurement requests will appear here.</p>
      </div>
    </div>
  </div>
  <div class="kk-panel">
    <div class="kk-panel-header"><h2>🏪 ${dt('matchedRetailers')}</h2></div>
    <div class="kk-panel-body" style="display:flex;flex-direction:column;gap:12px;">
      ${matchCards}
    </div>
  </div>`;
}
