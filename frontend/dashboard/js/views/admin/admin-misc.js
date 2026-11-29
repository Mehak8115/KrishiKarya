import { dt } from '../../dashboard-i18n.js?v=20261129-admin28';
import { api } from '../../dashboard-api.js?v=20261129-admin28';
import { renderTable } from '../../components/table.js';
import { toolBadge, gradeBadge, badge, statusDot } from '../../components/badges.js';
import { renderBarChart, renderLineChart, renderDonutChart } from '../../components/charts.js?v=20261129-admin28';
import { translateProduce, translateCategory, translateUnit } from '../../translations.js?v=20261129-admin28';

export async function adminProduceView(filterCategory = null) {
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
  <div class="kk-page-header"><h1>🥕 ${dt('produceManagement')}</h1></div>
  ${error?`<div class="kk-error-box">${error}</div>`:''}
  <div class="kk-tabs" style="margin-bottom:20px;">${catTabs}</div>
  <div class="kk-panel">
    <div class="kk-panel-header">
      <h2>${activeLabel} (${filtered.length})</h2>
      <input class="kk-input" placeholder="Search produce…"
        style="width:200px;padding:7px 11px;font-size:.84rem;"
        oninput="kkFilterTable(this.value,'produce-table')">
    </div>
    <div class="kk-panel-body" style="padding:0;">
      ${renderTable({ columns:cols, rows:filtered, emptyMessage:dt('noData'), id:'produce-table' })}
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

export async function adminAnalyticsView() {
  // ── Fetch all real data ──────────────────────────────────
  let stats    = { total_farmers:0, total_retailers:0, total_admins:0, active_produce:0, total_orders:0, ai_inspections:0, ai_today:0 };
  let orders   = [];
  let aiRecords = [];
  let produce  = [];
  try { stats     = await api.admin.stats(); }       catch(_) {}
  try { orders    = await api.orders.list(); }        catch(_) {}
  try { aiRecords = await api.admin.aiInspections(); } catch(_) {}
  try { produce   = await api.admin.allProduce(); }   catch(_) {}

  // ── Order status counts ──────────────────────────────────
  const statusCount = { pending:0, confirmed:0, shipped:0, delivered:0, cancelled:0 };
  orders.forEach(o => { if (statusCount[o.status] != null) statusCount[o.status]++; });

  const orderOutcomes = [
    { label:'Delivered', value:statusCount.delivered, color:'#43A047' },
    { label:'Shipped',   value:statusCount.shipped,   color:'#F9A825' },
    { label:'Confirmed', value:statusCount.confirmed, color:'#42A5F5' },
    { label:'Pending',   value:statusCount.pending,   color:'#1565C0' },
    { label:'Cancelled', value:statusCount.cancelled, color:'#EF5350' },
  ].filter(d => d.value > 0);
  if (!orderOutcomes.length) orderOutcomes.push({ label:'No orders', value:1, color:'#ccc' });

  // ── Revenue & order counts per month (last 6) ────────────
  const now = new Date();
  const months6 = Array.from({ length:6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return { label:d.toLocaleString('en-IN',{month:'short'}), orders:0, revenue:0, year:d.getFullYear(), month:d.getMonth() };
  });
  orders.forEach(o => {
    const d = new Date(o.created_at);
    const b = months6.find(m => m.year===d.getFullYear() && m.month===d.getMonth());
    if (b) { b.orders++; b.revenue += parseFloat(o.total_amount)||0; }
  });
  const ordersChartData = months6.map(b => ({ label:b.label, value:b.orders }));
  const revChartData    = months6.map(b => ({ label:b.label, value:Math.round(b.revenue) }));

  // ── AI inspections per day (last 10 days) ───────────────
  const aiDayBuckets = Array.from({ length:10 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 9 + i);
    return { label: `${d.getDate()}/${d.getMonth()+1}`, value:0, dateStr: d.toDateString() };
  });
  aiRecords.forEach(r => {
    if (!r.analyzed_at) return;
    const ds = new Date(r.analyzed_at).toDateString();
    const b  = aiDayBuckets.find(x => x.dateStr === ds);
    if (b) b.value++;
  });

  // ── AI by tool ───────────────────────────────────────────
  const byTool = { disease:0, ripeness:0, quality:0 };
  aiRecords.forEach(r => { if (byTool[r.tool]!=null) byTool[r.tool]++; });
  const aiDonut = [
    { label:'Disease',  value:byTool.disease,  color:'#C62828' },
    { label:'Ripeness', value:byTool.ripeness, color:'#43A047' },
    { label:'Quality',  value:byTool.quality,  color:'#1565C0' },
  ].filter(d => d.value > 0);
  if (!aiDonut.length) aiDonut.push({ label:'No inspections', value:1, color:'#ccc' });

  // ── AI grade distribution ────────────────────────────────
  const gradeCount = { A:0, B:0, C:0, D:0 };
  // Count grades from AI inspection records
  aiRecords.forEach(r => {
    const g = (r.grade_result || '').toUpperCase().trim();
    if (g === 'A' || g === 'B' || g === 'C' || g === 'D') gradeCount[g]++;
  });
  // Also count grades from produce listings
  produce.forEach(p => {
    const g = (p.grade || '').toUpperCase().trim();
    if (g === 'A' || g === 'B' || g === 'C' || g === 'D') gradeCount[g]++;
  });
  const gradeColors = { A:'#43A047', B:'#66BB6A', C:'#F9A825', D:'#EF5350' };
  const gradeDonut = Object.entries(gradeCount)
    .filter(([,v]) => v > 0)
    .map(([g,v]) => ({ label:`Grade ${g}`, value:v, color:gradeColors[g] }));
  if (!gradeDonut.length) gradeDonut.push({ label:'No data', value:1, color:'#ccc' });

  // ── User distribution ────────────────────────────────────
  const userDonut = [
    { label:'Farmers',   value:stats.total_farmers   || 0, color:'#43A047' },
    { label:'Retailers', value:stats.total_retailers || 0, color:'#F9A825' },
    { label:'Admins',    value:stats.total_admins    || 0, color:'#1565C0' },
  ].filter(d => d.value > 0);
  if (!userDonut.length) userDonut.push({ label:'No users', value:1, color:'#ccc' });

  // ── Demand forecast — fixed example: Tomato, Delhi, 7 days ─
  const demandProduce = 'tomato';
  let demandData = null;
  try { demandData = await api.ai.demandForecast(demandProduce, 'Delhi', 7); } catch(_) {}

  let demandChartHTML = `<div class="kk-empty" style="padding:30px 0;"><p>Demand forecast unavailable — ensure the backend ML model is running.</p></div>`;
  let demandTableRows = '';
  let demandTrend = '';

  if (demandData?.forecast?.length) {
    const fData = demandData.forecast.slice(0, 7).map((d, i) => ({
      label: d.date
        ? new Date(d.date).toLocaleDateString('en-IN', { day:'numeric', month:'short' })
        : `Day ${i+1}`,
      value: Math.round(d.forecast ?? 0),
    }));

    demandChartHTML = renderLineChart(fData, {
      height: 160,
      color: '#1565C0',
      fillColor: 'rgba(21,101,192,0.12)',
    });

    const trendIcon = demandData.trend === 'up' ? '📈' : demandData.trend === 'down' ? '📉' : '➡️';
    demandTrend = `${trendIcon} ${demandData.insight || ''}`;

    demandTableRows = demandData.forecast.slice(0, 7).map(d => `
      <tr>
        <td>${d.date ? new Date(d.date).toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short' }) : '—'}</td>
        <td><strong>${Math.round(d.forecast ?? 0).toLocaleString('en-IN')} kg</strong></td>
      </tr>`).join('');
  }

  // ── Top produce by stock ─────────────────────────────────
  // Deduplicate by name before charting to avoid repetitive labels
  const seenNames = new Set();
  const uniqueProduce = produce.filter(p => {
    const key = p.name_en.toLowerCase();
    if (seenNames.has(key)) return false;
    seenNames.add(key);
    return true;
  });
  const topProduce = [...uniqueProduce].sort((a,b) => b.stock_kg - a.stock_kg).slice(0,8);
  const produceStockChart = topProduce.length
    ? renderBarChart(
        topProduce.map(p => ({
          // Use up to 7 chars but try to cut at a word boundary
          label: p.name_en.length <= 7 ? p.name_en : p.name_en.slice(0,6) + '…',
          fullLabel: p.name_en,
          value: p.stock_kg,
        })),
        { height:160, color:'#43A047', yLabel:'kg' }
      )
    : `<div class="kk-empty"><p>No produce data</p></div>`;

  // ── Produce by category ──────────────────────────────────
  const catCount = {};
  produce.forEach(p => { const c = p.category||'other'; catCount[c]=(catCount[c]||0)+1; });
  const catColors = { fruit:'#43A047', fruits:'#43A047', vegetable:'#F9A825', vegetables:'#F9A825', spice:'#C62828', spices:'#C62828', grain:'#1565C0', grains:'#1565C0' };
  const catDonut = Object.entries(catCount).map(([c,v]) => ({ label:c.charAt(0).toUpperCase()+c.slice(1), value:v, color:catColors[c.toLowerCase()]||'#90A4AE' }));
  if (!catDonut.length) catDonut.push({ label:'No produce', value:1, color:'#ccc' });

  // ── Summary numbers ──────────────────────────────────────
  const totalRevenue    = orders.reduce((s,o) => s+(parseFloat(o.total_amount)||0), 0);
  const deliveredOrders = orders.filter(o => o.status==='delivered').length;
  const fulfillmentRate = orders.length ? Math.round((deliveredOrders/orders.length)*100) : 0;
  const avgOrderValue   = orders.length ? Math.round(totalRevenue/orders.length) : 0;

  // ── Recent orders table ──────────────────────────────────
  const recentOrders = [...orders].sort((a,b) => new Date(b.created_at)-new Date(a.created_at)).slice(0,8);

  return `
  <div class="kk-page-header">
    <h1>📊 ${dt('analytics')}</h1>
    <p>Live platform data — orders, revenue, AI inspections, produce stock &amp; demand forecast.</p>
  </div>

  <!-- Summary Cards -->
  <div class="kk-cards-grid" style="margin-bottom:24px;">
    <div class="kk-stat-card">
      <div class="card-top"><div class="card-icon green">📦</div></div>
      <div class="card-value">${orders.length}</div>
      <div class="card-label">Total Orders</div>
    </div>
    <div class="kk-stat-card">
      <div class="card-top"><div class="card-icon gold">₹</div></div>
      <div class="card-value">₹${totalRevenue.toLocaleString('en-IN',{maximumFractionDigits:0})}</div>
      <div class="card-label">Total Revenue</div>
    </div>
    <div class="kk-stat-card">
      <div class="card-top"><div class="card-icon blue">🤖</div></div>
      <div class="card-value">${aiRecords.length}</div>
      <div class="card-label">AI Inspections</div>
    </div>
    <div class="kk-stat-card">
      <div class="card-top"><div class="card-icon green">✅</div></div>
      <div class="card-value">${fulfillmentRate}%</div>
      <div class="card-label">Fulfillment Rate</div>
    </div>
    <div class="kk-stat-card">
      <div class="card-top"><div class="card-icon orange">🛒</div></div>
      <div class="card-value">₹${avgOrderValue.toLocaleString('en-IN')}</div>
      <div class="card-label">Avg. Order Value</div>
    </div>
    <div class="kk-stat-card">
      <div class="card-top"><div class="card-icon green">🥕</div></div>
      <div class="card-value">${produce.length}</div>
      <div class="card-label">Active Listings</div>
    </div>
  </div>

  <!-- Orders & Revenue Charts -->
  <div class="kk-grid-2 kk-mb">
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>📦 Orders per Month</h2></div>
      <div class="kk-panel-body">
        ${renderBarChart(ordersChartData, { height:160, color:'#1B5E20' })}
        <p style="font-size:.78rem;color:var(--kk-muted);margin:10px 0 0;">Last 6 months — ${orders.length} total orders</p>
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>₹ Revenue per Month</h2></div>
      <div class="kk-panel-body">
        ${renderBarChart(revChartData, { height:160, color:'#F9A825', yLabel:'₹' })}
        <p style="font-size:.78rem;color:var(--kk-muted);margin:10px 0 0;">Total ₹${totalRevenue.toLocaleString('en-IN',{maximumFractionDigits:0})}</p>
      </div>
    </div>
  </div>

  <!-- Demand Forecast -->
  <div class="kk-panel kk-mb">
    <div class="kk-panel-header">
      <h2>📈 Demand Forecast — Tomato, Delhi (Next 7 days)</h2>
    </div>
    <div class="kk-panel-body">
      ${demandTrend ? `<p style="font-size:.82rem;margin:0 0 14px;color:var(--kk-text);">${demandTrend}</p>` : ''}
      <div class="kk-grid-2" style="gap:20px;align-items:start;">
        <div>
          ${demandChartHTML}
          <p style="font-size:.78rem;color:var(--kk-muted);margin:8px 0 0;">
            Predicted daily demand in kg · ML model · Delhi market
          </p>
        </div>
        <div>
          ${demandTableRows ? `
          <div class="kk-table-wrap">
            <table class="kk-table">
              <thead><tr><th>Date</th><th>Predicted Demand</th></tr></thead>
              <tbody>${demandTableRows}</tbody>
            </table>
          </div>` : `<div class="kk-empty" style="padding:20px 0;"><p>No forecast data available</p></div>`}
        </div>
      </div>
    </div>
  </div>

  <!-- AI Analytics -->
  <div class="kk-grid-2 kk-mb">
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>🤖 AI Inspections — Last 10 Days</h2></div>
      <div class="kk-panel-body">
        ${renderLineChart(aiDayBuckets, { height:150, color:'#C62828', fillColor:'rgba(198,40,40,0.10)' })}
        <p style="font-size:.78rem;color:var(--kk-muted);margin:8px 0 0;">${aiRecords.length} total inspections · ${stats.ai_today} today</p>
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>🏆 Produce Stock — Top 8</h2></div>
      <div class="kk-panel-body">
        ${produceStockChart}
        <p style="font-size:.78rem;color:var(--kk-muted);margin:8px 0 0;">Current stock in kg across all active listings</p>
      </div>
    </div>
  </div>

  <!-- Donut charts row -->
  <div class="kk-grid-3 kk-mb" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>📦 Order Status</h2></div>
      <div class="kk-panel-body">
        ${renderDonutChart(orderOutcomes, { title:'', size:130 })}
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:4px;">
          ${Object.entries(statusCount).map(([k,v]) => `
            <div style="display:flex;justify-content:space-between;font-size:.8rem;">
              <span style="text-transform:capitalize;">${k}</span><strong>${v}</strong>
            </div>`).join('')}
        </div>
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>🤖 AI Tool Usage</h2></div>
      <div class="kk-panel-body">
        ${renderDonutChart(aiDonut, { title:'', size:130 })}
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:4px;">
          ${Object.entries(byTool).map(([k,v]) => `
            <div style="display:flex;justify-content:space-between;font-size:.8rem;">
              <span style="text-transform:capitalize;">${k}</span><strong>${v}</strong>
            </div>`).join('')}
        </div>
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>⭐ AI Grade Results</h2></div>
      <div class="kk-panel-body">
        ${renderDonutChart(gradeDonut, { title:'', size:130 })}
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:4px;">
          ${Object.entries(gradeCount).map(([g,v]) => `
            <div style="display:flex;justify-content:space-between;font-size:.8rem;">
              <span style="display:flex;align-items:center;gap:6px;">
                <span style="width:8px;height:8px;border-radius:50%;background:${{A:'#43A047',B:'#66BB6A',C:'#F9A825',D:'#EF5350'}[g]||'#999'};display:inline-block;"></span>
                Grade ${g}
              </span>
              <strong>${v}</strong>
            </div>`).join('')}
        </div>
      </div>
    </div>
  </div>

  <!-- Produce & User donuts -->
  <div class="kk-grid-2 kk-mb">
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>🥕 Produce by Category</h2></div>
      <div class="kk-panel-body">
        ${renderDonutChart(catDonut, { title:'', size:130 })}
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:4px;">
          ${Object.entries(catCount).map(([c,v]) => `
            <div style="display:flex;justify-content:space-between;font-size:.8rem;">
              <span style="text-transform:capitalize;">${c}</span><strong>${v}</strong>
            </div>`).join('')}
        </div>
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>👥 User Distribution</h2></div>
      <div class="kk-panel-body">
        ${renderDonutChart(userDonut, { title:'', size:130 })}
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:4px;">
          <div style="display:flex;justify-content:space-between;font-size:.8rem;"><span>🌾 Farmers</span><strong>${stats.total_farmers||0}</strong></div>
          <div style="display:flex;justify-content:space-between;font-size:.8rem;"><span>🏪 Retailers</span><strong>${stats.total_retailers||0}</strong></div>
          <div style="display:flex;justify-content:space-between;font-size:.8rem;"><span>👨‍💼 Admins</span><strong>${stats.total_admins||0}</strong></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Recent Orders Table -->
  <div class="kk-panel kk-mb">
    <div class="kk-panel-header">
      <h2>🕐 Recent Orders (last 8)</h2>
      <button class="kk-btn sm secondary" onclick="kkNav('admin-orders')">View All</button>
    </div>
    <div class="kk-panel-body" style="padding:0;">
      <div class="kk-table-wrap">
        <table class="kk-table">
          <thead><tr><th>Order ID</th><th>Status</th><th>Amount</th><th>Date</th></tr></thead>
          <tbody>
            ${recentOrders.length ? recentOrders.map(o => `
              <tr>
                <td><code style="font-size:.8rem;">#${o.id.slice(-8)}</code></td>
                <td><span class="kk-badge ${o.status}">${o.status}</span></td>
                <td><strong>₹${parseFloat(o.total_amount).toFixed(0)}</strong></td>
                <td style="color:var(--kk-muted);font-size:.8rem;">${new Date(o.created_at).toLocaleDateString('en-IN')}</td>
              </tr>`).join('')
            : '<tr><td colspan="4" style="text-align:center;padding:24px;color:var(--kk-muted);">No orders yet</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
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
