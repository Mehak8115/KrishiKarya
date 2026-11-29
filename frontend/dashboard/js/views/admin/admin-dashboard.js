import { dt } from '../../dashboard-i18n.js?v=20261129-admin28';
import { api } from '../../dashboard-api.js?v=20261129-admin28';
import { renderBarChart, renderDonutChart } from '../../components/charts.js?v=20261129-admin28';

export async function adminDashboardView() {
  let stats = { total_farmers:0, total_retailers:0, active_produce:0, total_orders:0, ai_inspections:0, ai_today:0, total_admins:0 };
  let recentUsers = [];
  try { stats = await api.admin.stats(); } catch(_) {}
  try { recentUsers = await api.admin.users(); recentUsers = recentUsers.slice(0,5); } catch(_) {}

  const name = window.kkState.user?.name?.split(' ')[0] || 'Admin';

  const statTiles = [
    { icon:'🌾', cls:'green',  value: stats.total_farmers,   label:'Total Farmers',     action:"kkNav('admin-farmers')" },
    { icon:'🏪', cls:'gold',   value: stats.total_retailers, label:'Total Retailers',   action:"kkNav('admin-retailers')" },
    { icon:'🥕', cls:'blue',   value: stats.active_produce,  label:'Active Listings',   action:"kkNav('admin-produce')" },
    { icon:'📦', cls:'orange', value: stats.total_orders,    label:'Total Orders',      action:"kkNav('admin-orders')" },
  ].map(s => `
    <div class="kk-stat-tile" onclick="${s.action}">
      <div class="tile-icon ${s.cls}">${s.icon}</div>
      <div class="tile-body">
        <div class="tile-value">${s.value}</div>
        <div class="tile-label">${s.label}</div>
      </div>
      <span class="tile-arrow">›</span>
    </div>`).join('');

  const stat2 = [
    { icon:'🤖', cls:'green', value: stats.ai_inspections, label:'Total AI Inspections', action:"kkNav('admin-ai-results')" },
    { icon:'⚡', cls:'red',   value: stats.ai_today,       label:'AI Today',              action:"kkNav('admin-analytics')" },
  ].map(s => `
    <div class="kk-stat-tile" onclick="${s.action}">
      <div class="tile-icon ${s.cls}">${s.icon}</div>
      <div class="tile-body">
        <div class="tile-value">${s.value}</div>
        <div class="tile-label">${s.label}</div>
      </div>
      <span class="tile-arrow">›</span>
    </div>`).join('');

  const qaCards = [
    { icon:'👥', label:'Manage',      title:'Users →',       action:"kkNav('admin-farmers')",    cls:'' },
    { icon:'🥕', label:'Review',      title:'Produce →',     action:"kkNav('admin-produce')",     cls:'gold' },
    { icon:'📦', label:'View All',    title:'Orders →',      action:"kkNav('admin-orders')",      cls:'' },
    { icon:'📊', label:'View',        title:'Analytics →',   action:"kkNav('admin-analytics')",   cls:'green' },
  ].map(a => `
    <button class="kk-qa-card ${a.cls}" onclick="${a.action}">
      <div class="qa-icon">${a.icon}</div>
      <div class="qa-label">${a.label}</div>
      <div class="qa-title">${a.title}</div>
    </button>`).join('');

  const userRows = recentUsers.map(u => `
    <div class="kk-activity-item">
      <div class="kk-activity-icon" style="background:${u.role==='farmer'?'#EAF4E3':'#FEF3DC'};">
        ${u.role==='farmer'?'🌾':'🏪'}
      </div>
      <div class="kk-activity-text">
        <strong>${u.full_name}</strong>
        <span style="color:var(--kk-muted);font-size:.78rem;margin-left:6px;">${u.email}</span>
      </div>
      <span class="kk-badge ${u.is_active?'active':'cancelled'}" style="font-size:.68rem;">${u.is_active?'Active':'Inactive'}</span>
    </div>`).join('');

  const donutData = [
    { label:'Farmers',   value: stats.total_farmers   || 1, color:'#1A6B3C' },
    { label:'Retailers', value: stats.total_retailers || 1, color:'#E8A020' },
    { label:'Admins',    value: stats.total_admins    || 1, color:'#1565C0' },
  ];

  return `
  <!-- Hero Banner -->
  <div class="kk-dash-hero">
    <div class="kk-dash-hero-bg">
      <img src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1200&q=70&fit=crop" alt="" onerror="this.style.display='none'">
    </div>
    <div class="kk-dash-hero-content">
      <h2>Welcome back, ${name}! 👋</h2>
      <p>${new Date().toLocaleDateString('en-IN',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</p>
      <button class="kk-btn hero-cta" onclick="kkNav('admin-analytics')">View Analytics →</button>
    </div>
  </div>

  <!-- Stat Tiles -->
  <div class="kk-stat-row">${statTiles}</div>
  <div class="kk-stat-row" style="grid-template-columns:repeat(2,1fr);max-width:600px;">${stat2}</div>

  <!-- Quick Actions -->
  <div class="kk-panel-header" style="margin:16px 0 10px;padding:0;">
    <h2 style="font-size:.96rem;font-weight:700;color:var(--kk-green-deep);display:flex;align-items:center;gap:7px;">🌿 Quick Actions</h2>
  </div>
  <div class="kk-qa-grid kk-mb">${qaCards}</div>

  <!-- Recent Users + User Distribution -->
  <div class="kk-grid-2">
    <div class="kk-panel">
      <div class="kk-panel-header">
        <h2>👥 Recent Registrations</h2>
        <button class="kk-btn sm secondary" onclick="kkNav('admin-farmers')">View All →</button>
      </div>
      <div class="kk-panel-body">
        ${userRows || '<div class="kk-empty"><p>No users yet</p></div>'}
      </div>
    </div>
    <div class="kk-promo-card">
      <div class="kk-promo-deco">🌱</div>
      <h3>Platform Overview<br>at a Glance</h3>
      <p>${stats.total_farmers} farmers · ${stats.total_retailers} retailers · ${stats.active_produce} active listings · ${stats.total_orders} orders</p>
      <button class="kk-btn" onclick="kkNav('admin-analytics')">View Full Analytics →</button>
    </div>
  </div>`;
}
