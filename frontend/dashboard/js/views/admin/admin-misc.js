import { dt } from '../../dashboard-i18n.js?v=20261129-admin28';
import { api } from '../../dashboard-api.js?v=20261129-admin28';
import { renderTable } from '../../components/table.js';
import { toolBadge, gradeBadge, badge, statusDot } from '../../components/badges.js';
import { renderBarChart, renderLineChart, renderDonutChart } from '../../components/charts.js?v=20261129-admin28';
import { translateProduce, translateCategory, translateUnit } from '../../translations.js?v=20261129-admin28';

export async function adminProduceView() {
  let items = [], error = '';
  try { items = await api.admin.allProduce(); } catch(e) { error = e.message; }

  const CATEGORIES = [
    { key: null,        label: '📋 All',        icon: '📋' },
    { key: 'fruit',     label: '🍎 Fruits',     icon: '🍎' },
    { key: 'vegetable', label: '🥦 Vegetables', icon: '🥦' },
    { key: 'spice',     label: '🌶 Spices',     icon: '🌶' },
    { key: 'grain',     label: '🌾 Grains',     icon: '🌾' },
  ];

  // Normalize category from DB (lowercase, singular matching)
  function matchCat(item, key) {
    if (!key) return true;
    const c = (item.category || '').toLowerCase();
    // match plural and singular variants
    if (key === 'fruit')     return c === 'fruit'     || c === 'fruits';
    if (key === 'vegetable') return c === 'vegetable' || c === 'vegetables' || c === 'veggie' || c === 'veggies';
    if (key === 'spice')     return c === 'spice'     || c === 'spices';
    if (key === 'grain')     return c === 'grain'     || c === 'grains'     || c === 'cereal' || c === 'cereals';
    return false;
  }

  const filtered = filterCategory ? items.filter(i => matchCat(i, filterCategory)) : items;

  const catTabs = CATEGORIES.map(cat => {
    const count = cat.key ? items.filter(i => matchCat(i, cat.key)).length : items.length;
    const pageKey = cat.key ? `admin-cat-${cat.key === 'fruit' ? 'fruits' : cat.key === 'vegetable' ? 'vegetables' : cat.key === 'spice' ? 'spices' : 'grains'}` : 'admin-produce';
    const isActive = filterCategory === cat.key;
    return `<button class="kk-tab ${isActive ? 'active' : ''}" onclick="kkNav('${pageKey}')">${cat.label} (${count})</button>`;
  }).join('');

  const activeLabel = CATEGORIES.find(c => c.key === filterCategory)?.label || '📋 All';

  const lang = window.kkState?.lang || 'en';
  const cols = [
    { key:'name_en',   label:dt('produce'), render: r => `<strong>${translateProduce(r.name_en, lang)}</strong>${r.name_hi && lang==='en'?`<br><small style="color:var(--kk-muted);">${r.name_hi}</small>`:''}` },
    { key:'category',  label:dt('category'), render: r => `<span style="text-transform:capitalize;">${translateCategory(r.category, lang) || '—'}</span>` },
    { key:'grade',     label:dt('grade'), render: r => gradeBadge(r.grade) },
    { key:'price',     label:dt('price'), render: r => `₹${r.price}${translateUnit('/kg', lang)}` },
    { key:'stock_kg',  label:dt('stockKg'), render: r => `${r.stock_kg} ${translateUnit('kg', lang)}` },
    { key:'location',  label:dt('location') },
    { key:'farmer_name', label:dt('farmer') },
    { key:'is_active', label:dt('status'), render: r => statusDot(r.is_active) },
    { key:'actions',   label:dt('actions'), render: r => `
      <button class="kk-btn sm ${r.is_active?'danger':'secondary'}"
        onclick="kkToggleProduce('${r.id}')">
        ${r.is_active?'Deactivate':'Activate'}
      </button>` },
  ];
  return `
  <div class="kk-page-header"><h1>🥕 ${dt('produceListings')}</h1></div>
  ${error?`<div class="kk-error-box">${error}</div>`:''}
  <div class="kk-panel">
    <div class="kk-panel-header"><h2>All Listings (${items.length})</h2></div>
    <div class="kk-panel-body" style="padding:0;">
      ${renderTable({ columns:cols, rows:items, emptyMessage:dt('noData') })}
    </div>
  </div>`;
}

export async function adminAIView() {
  let records = [], error = '';
  try { records = await api.admin.aiInspections(); } catch(e) { error = e.message; }
  const byTool = { disease:0, ripeness:0, quality:0 };
  records.forEach(r => { if (byTool[r.tool]!=null) byTool[r.tool]++; });
  const donut = [
    { label:'Disease',  value: byTool.disease  || 1, color:'#C62828' },
    { label:'Ripeness', value: byTool.ripeness || 1, color:'#43A047' },
    { label:'Quality',  value: byTool.quality  || 1, color:'#1565C0' },
  ];
  const cols = [
    { key:'tool',       label:dt('tool'),       render: r => toolBadge(r.tool) },
    { key:'grade_result',label:dt('result'),    render: r => r.grade_result || '—' },
    { key:'confidence', label:dt('confidence'), render: r => `${r.confidence||0}%` },
    { key:'badge',      label:'AI Badge',       render: r => `<span class="kk-badge ${r.badge}">${r.badge}</span>` },
    { key:'analyzed_at',label:dt('date'),       render: r => r.analyzed_at ? new Date(r.analyzed_at).toLocaleDateString() : '—' },
  ];
  return `
  <div class="kk-page-header"><h1>🤖 ${dt('aiManagement')}</h1></div>
  ${error?`<div class="kk-error-box">${error}</div>`:''}
  <div class="kk-grid-2 kk-mb">
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>Inspection Breakdown</h2></div>
      <div class="kk-panel-body">${renderDonutChart(donut,{ size:140 })}</div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>Summary</h2></div>
      <div class="kk-panel-body">
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${Object.entries(byTool).map(([k,v]) => `
            <div style="display:flex;justify-content:space-between;align-items:center;">
              ${toolBadge(k)}
              <strong>${v}</strong>
            </div>`).join('')}
          <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--kk-border);padding-top:10px;">
            <span style="font-weight:700;">Total</span>
            <strong>${records.length}</strong>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="kk-panel">
    <div class="kk-panel-header"><h2>AI Inspection Records (${records.length})</h2></div>
    <div class="kk-panel-body" style="padding:0;">
      ${renderTable({ columns:cols, rows:records, emptyMessage:'No AI inspections yet.' })}
    </div>
  </div>`;
}

export async function adminOrdersView() {
  // Admin sees all orders (fetches same endpoint for now)
  let orders = [], error = '';
  try { orders = await api.orders.list(); } catch(e) { error = e.message; }
  const cols = [
    { key:'id',           label:'Order ID',   render: r => `#${r.id.slice(-8)}` },
    { key:'status',       label:dt('status'),  render: r => badge(r.status) },
    { key:'total_amount', label:dt('amount'),  render: r => `₹${parseFloat(r.total_amount).toFixed(0)}` },
    { key:'created_at',   label:dt('date'),    render: r => new Date(r.created_at).toLocaleDateString() },
    { key:'actions',      label:dt('actions'), render: r => `
      <select class="kk-select" style="font-size:.78rem;padding:5px 8px;"
        onchange="kkUpdateOrderStatus('${r.id}',this.value)">
        ${['pending','confirmed','shipped','delivered','cancelled'].map(s =>
          `<option value="${s}" ${r.status===s?'selected':''}>${s}</option>`).join('')}
      </select>` },
  ];
  return `
  <div class="kk-page-header"><h1>📦 ${dt('allOrders')}</h1></div>
  ${error?`<div class="kk-error-box">${error}</div>`:''}
  <div class="kk-panel">
    <div class="kk-panel-header"><h2>All Platform Orders (${orders.length})</h2></div>
    <div class="kk-panel-body" style="padding:0;">
      ${renderTable({ columns:cols, rows:orders, emptyMessage:'No orders yet.' })}
    </div>
  </div>`;
}

export function adminAnalyticsView() {
  const qualityMetrics = [
    { label:'Accuracy', value:94 },
    { label:'Precision', value:91 },
    { label:'Recall', value:89 },
    { label:'F1 score', value:90 },
  ];
  const forecastErrors = [
    { label:'MAE', value:18.4 },
    { label:'RMSE', value:24.7 },
  ];
  const procurementMetrics = [
    { label:'Fulfilled', value:92 },
    { label:'On time', value:86 },
    { label:'Match accepted', value:78 },
    { label:'Repeat orders', value:72 },
  ];
  const procurementTrend = [
    { label:'Jun', value:72 },
    { label:'Jul', value:78 },
    { label:'Aug', value:76 },
    { label:'Sep', value:84 },
    { label:'Oct', value:88 },
    { label:'Nov', value:92 },
  ];
  const procurementOutcomes = [
    { label:'Delivered', value:62, color:'#43A047' },
    { label:'In transit', value:18, color:'#F9A825' },
    { label:'Confirmed', value:12, color:'#42A5F5' },
    { label:'Cancelled', value:8, color:'#EF5350' },
  ];
  const matchQuality = [
    { label:'Excellent (90-100)', value:34 },
    { label:'Good (75-89)', value:41 },
    { label:'Fair (60-74)', value:19 },
    { label:'Low (<60)', value:6 },
  ];

  return `
  <div class="kk-page-header">
    <h1>📊 Model &amp; Procurement Evaluation</h1>
    <p>Quality grading, demand forecast errors, and procurement performance indicators.</p>
  </div>
  <div class="kk-rec-box kk-mb">
    <strong>Prototype benchmark:</strong> Values below are illustrative examples, not measured production results.
    Replace them with scores from a labeled holdout set and completed procurement records before using for decisions.
  </div>
  <div class="kk-grid-3">
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>⭐ Quality Grading Evaluation</h2></div>
      <div class="kk-panel-body">
        ${renderBarChart(qualityMetrics, { height:160, color:'#1565C0', yLabel:'%' })}
        <p style="font-size:.78rem;color:var(--kk-muted);margin:12px 0 0;">
          Classification scores (%). Precision and recall should be reviewed per grade.
        </p>
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>📈 Demand Forecast Evaluation</h2></div>
      <div class="kk-panel-body">
        ${renderBarChart(forecastErrors, { height:160, color:'#F9A825', yLabel:'quintals' })}
        <div style="margin-top:12px;padding:12px;background:var(--kk-cream);border-radius:var(--kk-radius-sm);">
          <strong>MAPE: 8.6%</strong>
          <div style="font-size:.78rem;color:var(--kk-muted);margin-top:4px;">
            Lower MAE, RMSE, and MAPE indicate smaller forecast errors.
          </div>
        </div>
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>🤝 Procurement Performance</h2></div>
      <div class="kk-panel-body">
        ${renderBarChart(procurementMetrics, { height:160, color:'#1B5E20', yLabel:'%' })}
        <p style="font-size:.78rem;color:var(--kk-muted);margin:12px 0 0;">
          Example fulfillment, on-time delivery, match acceptance, and repeat-order rates.
        </p>
      </div>
    </div>
  </div>
  <div class="kk-grid-2 kk-mt">
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>📈 Procurement Fulfillment Trend</h2></div>
      <div class="kk-panel-body">
        ${renderLineChart(procurementTrend, {
          height:170,
          color:'#1B5E20',
          fillColor:'rgba(67,160,71,0.12)',
        })}
        <p style="font-size:.78rem;color:var(--kk-muted);margin:12px 0 0;">
          Monthly fulfillment rate (%). The trend is illustrative until calculated from completed orders.
        </p>
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>📦 Procurement Order Outcomes</h2></div>
      <div class="kk-panel-body">
        ${renderDonutChart(procurementOutcomes, { title:'Current order distribution', size:150 })}
        <p style="font-size:.78rem;color:var(--kk-muted);margin:12px 0 0;">
          Distribution of procurement orders by lifecycle status.
        </p>
      </div>
    </div>
  </div>
  <div class="kk-grid-2 kk-mt">
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>🎯 Farmer Match Quality</h2></div>
      <div class="kk-panel-body">
        ${renderBarChart(matchQuality, {
          height:160,
          color:'#1565C0',
          yLabel:'%',
          showLegend:false,
        })}
        <p style="font-size:.78rem;color:var(--kk-muted);margin:12px 0 0;">
          Percentage of matches in each confidence band.
        </p>
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>📋 Procurement Evaluation Summary</h2></div>
      <div class="kk-panel-body">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div style="padding:14px;background:var(--kk-cream);border-radius:var(--kk-radius-sm);">
            <div style="font-size:1.35rem;font-weight:800;color:var(--kk-green-deep);">92%</div>
            <div style="font-size:.78rem;color:var(--kk-muted);">Fulfillment rate</div>
          </div>
          <div style="padding:14px;background:var(--kk-cream);border-radius:var(--kk-radius-sm);">
            <div style="font-size:1.35rem;font-weight:800;color:var(--kk-green-deep);">86%</div>
            <div style="font-size:.78rem;color:var(--kk-muted);">On-time delivery</div>
          </div>
          <div style="padding:14px;background:var(--kk-cream);border-radius:var(--kk-radius-sm);">
            <div style="font-size:1.35rem;font-weight:800;color:var(--kk-green-deep);">78%</div>
            <div style="font-size:.78rem;color:var(--kk-muted);">Match acceptance</div>
          </div>
          <div style="padding:14px;background:var(--kk-cream);border-radius:var(--kk-radius-sm);">
            <div style="font-size:1.35rem;font-weight:800;color:var(--kk-green-deep);">72%</div>
            <div style="font-size:.78rem;color:var(--kk-muted);">Repeat order rate</div>
          </div>
        </div>
      </div>
    </div>
  </div>
  `;
}

export function adminSustainabilityView() {
  return `
  <div class="kk-page-header"><h1>♻️ ${dt('sustainability')}</h1></div>
  <div class="kk-cards-grid">
    <div class="kk-stat-card"><div class="card-top"><div class="card-icon green">🌱</div></div>
      <div class="card-value">2,340 kg</div><div class="card-label">Total CO₂ Saved</div></div>
    <div class="kk-stat-card"><div class="card-top"><div class="card-icon gold">♻️</div></div>
      <div class="card-value">14%</div><div class="card-label">Food Waste Reduced</div></div>
    <div class="kk-stat-card"><div class="card-top"><div class="card-icon blue">🤝</div></div>
      <div class="card-value">92%</div><div class="card-label">Local Sourcing Rate</div></div>
    <div class="kk-stat-card"><div class="card-top"><div class="card-icon green">💧</div></div>
      <div class="card-value">8%</div><div class="card-label">Water Usage Reduced</div></div>
  </div>`;
}

export function adminReportsView() {
  return `
  <div class="kk-page-header"><h1>📄 ${dt('reports')}</h1></div>
  <div class="kk-panel" style="max-width:600px;">
    <div class="kk-panel-header"><h2>Generate Reports</h2></div>
    <div class="kk-panel-body">
      ${[
        { label:'Platform Summary Report', desc:'Overview of users, orders, and AI activity' },
        { label:'Farmer Activity Report',  desc:'All farmer listings and order history' },
        { label:'Retailer Activity Report',desc:'All retailer orders and procurement requests' },
        { label:'AI Inspection Report',    desc:'All AI inspection records with results' },
        { label:'Sustainability Report',   desc:'Environmental impact metrics' },
      ].map(r => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 0;border-bottom:1px solid var(--kk-border);">
          <div>
            <div style="font-weight:600;font-size:.9rem;">${r.label}</div>
            <div style="font-size:.78rem;color:var(--kk-muted);">${r.desc}</div>
          </div>
          <button class="kk-btn secondary sm" onclick="kkShowToast('${r.label} — coming soon')">📥 Export</button>
        </div>`).join('')}
    </div>
  </div>`;
}

export function adminSettingsView() {
  const lang = window.kkState?.lang || 'en';
  return `
  <div class="kk-page-header"><h1>⚙️ ${dt('systemSettings')}</h1></div>
  <div class="kk-panel" style="max-width:540px;">
    <div class="kk-panel-header"><h2>Platform Settings</h2></div>
    <div class="kk-panel-body">
      <div class="kk-form-row">
        <label>${dt('language')}</label>
        <div style="display:flex;gap:10px;">
          <button class="kk-btn ${lang==='en'?'primary':'secondary'}" onclick="kkSetLang('en')">🇬🇧 English</button>
          <button class="kk-btn ${lang==='hi'?'primary':'secondary'}" onclick="kkSetLang('hi')">🇮🇳 हिंदी</button>
        </div>
      </div>
      <div class="kk-form-row kk-mt">
        <label>API Base URL</label>
        <input class="kk-input" value="http://localhost:6002/api/v1" readonly style="opacity:.7;">
      </div>
      <div class="kk-form-row">
        <label>Platform Version</label>
        <input class="kk-input" value="1.0.0" readonly style="opacity:.7;">
      </div>
      <button class="kk-btn primary kk-mt" onclick="kkShowToast('Settings saved!')">💾 ${dt('save')}</button>
    </div>
  </div>`;
}
