import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';
import { translateProduce, translateProduceInText, translateStatus, translateUnit } from '../../translations.js?v=20261129-admin28';

export async function farmerDashboardView() {
  let produceList = [], aiHistory = [], orders = [];
  try { produceList = await api.produce.list({ limit:20 }); } catch(_) {}
  try { aiHistory   = await api.ai.history(5); }              catch(_) {}
  try { orders      = await api.orders.list(); }              catch(_) {}

  const lang          = window.kkState?.lang || 'en';
  const totalProduce  = produceList.length;
  const totalStock    = produceList.reduce((s, p) => s + parseFloat(p.stock_kg || 0), 0).toFixed(0);
  const pendingOrders = orders.filter(o => o.status === 'pending').length;
  const name          = window.kkState.user?.name?.split(' ')[0] || '';

  const kgLabel = translateUnit('kg', lang);

  const stats = [
    { icon:'🌾', cls:'green',  value: totalProduce,          label: dt('totalProduce'),     action:"kkNav('farmer-listings')" },
    { icon:'⚖️', cls:'gold',   value:`${totalStock} ${kgLabel}`, label: dt('availableQty'), action:"kkNav('farmer-listings')" },
    { icon:'🤝', cls:'blue',   value:'—',                    label: dt('activeProcurement'), action:"kkNav('retailer-requirements')" },
    { icon:'🏪', cls:'orange', value:'—',                    label: dt('matchedRetailers'),  action:"kkNav('farmer-matched')" },
    { icon:'📦', cls:'red',    value: pendingOrders,         label: dt('pendingOrders'),     action:"kkNav('farmer-orders')" },
    { icon:'🤖', cls:'green',  value: aiHistory.length,      label: dt('recentAI'),          action:"kkNav('farmer-ai-history')" },
  ];

  // Show 4 tiles on main row for cleaner layout
  const statTiles = stats.slice(0,4).map(s => `
    <div class="kk-stat-tile" onclick="${s.action}">
      <div class="tile-icon ${s.cls}">${s.icon}</div>
      <div class="tile-body">
        <div class="tile-value">${s.value}</div>
        <div class="tile-label">${s.label}</div>
      </div>
      <span class="tile-arrow">›</span>
    </div>`).join('');

  // Extra two in second row
  const statTiles2 = stats.slice(4).map(s => `
    <div class="kk-stat-tile" onclick="${s.action}">
      <div class="tile-icon ${s.cls}">${s.icon}</div>
      <div class="tile-body">
        <div class="tile-value">${s.value}</div>
        <div class="tile-label">${s.label}</div>
      </div>
      <span class="tile-arrow">›</span>
    </div>`).join('');

  const qaCards = [
    { icon:'➕', label: lang==='hi'?'उपज जोड़ें':'Add Produce',    title: lang==='hi'?'नई सूची →':'New Listing →',   action:"kkNav('farmer-add-produce')", cls:'green' },
    { icon:'🤖', label: lang==='hi'?'एआई निरीक्षण':'AI Inspection', title: lang==='hi'?'फसल स्कैन →':'Scan Crop →',     action:"kkNav('farmer-ai-quality')",  cls:'gold' },
    { icon:'📦', label: lang==='hi'?'सभी देखें':'View All',         title: lang==='hi'?'ऑर्डर →':'Orders →',           action:"kkNav('farmer-orders')",       cls:'' },
    { icon:'🛒', label: lang==='hi'?'जाएँ':'Go to',                 title: lang==='hi'?'बाज़ार →':'Marketplace →',      action:"window.open('../index.html','_blank')", cls:'' },
  ].map(a => `
    <button class="kk-qa-card ${a.cls}" onclick="${a.action}">
      <div class="qa-icon">${a.icon}</div>
      <div class="qa-label">${a.label}</div>
      <div class="qa-title">${a.title}</div>
    </button>`).join('');

  const recentActivity = [
    ...orders.slice(0,2).map(o => ({
      icon:'📦', bg:'#EAF4E3',
      text:`${lang==='hi'?'ऑर्डर':'Order'} <strong>#${o.id.slice(-8).toUpperCase()}</strong> — ₹${parseFloat(o.total_amount).toFixed(0)}`,
      time: timeAgo(o.created_at),
    })),
    ...produceList.slice(0,2).map(p => ({
      icon:'🌾', bg:'#FEF3DC',
      text:`<strong>${translateProduce(p.name_en, lang)}</strong> ${lang==='hi'?'सूचीबद्ध':'listed'} — ${p.stock_kg} ${kgLabel} @ ₹${p.price}`,
      time: p.listed_at ? timeAgo(p.listed_at) : '—',
    })),
    ...aiHistory.slice(0,1).map(h => ({
      icon:'🤖', bg:'#E3F2FD',
      text:`${lang==='hi'?'एआई':'AI'} ${h.tool} ${lang==='hi'?'निरीक्षण':'inspection'} — ${lang==='hi'?'विश्वास':'confidence'} ${h.confidence}%`,
      time: timeAgo(h.analyzed_at),
    })),
  ].slice(0,5);

  if (recentActivity.length === 0) {
    recentActivity.push({ icon:'🌾', bg:'#EAF4E3', text: lang==='hi'?'कोई हालिया गतिविधि नहीं':'No recent activity yet', time:'—' });
  }

  const activityHTML = recentActivity.map(a => `
    <div class="kk-activity-item">
      <div class="kk-activity-icon" style="background:${a.bg};">${a.icon}</div>
      <div class="kk-activity-text">${a.text}</div>
      <div class="kk-activity-time">${a.time}</div>
    </div>`).join('');

  const heroText  = lang==='hi' ? `वापस स्वागत है, ${name}! 👋` : `Welcome back, ${name}! 👋`;
  const heroSub   = lang==='hi' ? 'मिलकर बढ़ें — समझदार, हरित और मज़बूत।' : "Let's grow together — smarter, greener and stronger.";
  const heroCTA   = lang==='hi' ? 'नई उपज जोड़ें →' : 'Add New Produce →';
  const qaTitle   = lang==='hi' ? '🌿 त्वरित कार्य' : '🌿 Quick Actions';
  const actTitle  = lang==='hi' ? '🕐 हाल की गतिविधि' : '🕐 Recent Activity';
  const viewAll   = lang==='hi' ? 'सभी देखें →' : 'View All →';
  const promoH    = lang==='hi' ? 'कृषि कार्य के साथ<br>स्मार्ट खेती' : 'Smart Farming<br>with Krishi Karya';
  const promoP    = lang==='hi' ? 'एआई-संचालित अंतर्दृष्टि, रियल-टाइम बाज़ार डेटा और बहुत कुछ।' : 'Get AI-powered insights, real-time market data and more.';
  const promoBtn  = lang==='hi' ? 'सुविधाएँ एक्सप्लोर करें →' : 'Explore Features →';

  return `
  <div class="kk-dash-hero">
    <div class="kk-dash-hero-bg">
      <img src="https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1200&q=70&fit=crop" alt="" onerror="this.style.display='none'">
    </div>
    <div class="kk-dash-hero-content">
      <h2>${heroText}</h2>
      <p>${heroSub}</p>
      <button class="kk-btn hero-cta" onclick="kkNav('farmer-add-produce')">${heroCTA}</button>
    </div>
  </div>

  <div class="kk-stat-row">${statTiles}</div>
  <div class="kk-stat-row" style="grid-template-columns:repeat(2,1fr);max-width:600px;">${statTiles2}</div>

  <div class="kk-panel-header" style="margin:16px 0 10px;padding:0;">
    <h2 style="font-size:.96rem;font-weight:700;color:var(--kk-green-deep);">${qaTitle}</h2>
  </div>
  <div class="kk-qa-grid kk-mb">${qaCards}</div>

  <div class="kk-grid-2">
    <div class="kk-panel">
      <div class="kk-panel-header">
        <h2>${actTitle}</h2>
        <button class="kk-btn sm secondary" onclick="kkNav('farmer-listings')">${viewAll}</button>
      </div>
      <div class="kk-panel-body">${activityHTML}</div>
    </div>
    <div class="kk-promo-card">
      <div class="kk-promo-deco">🌱</div>
      <h3>${promoH}</h3>
      <p>${promoP}</p>
      <button class="kk-btn" onclick="kkNav('farmer-ai-quality')">${promoBtn}</button>
    </div>
  </div>`;
}

function timeAgo(dateStr) {
  if (!dateStr) return '—';
  const diff = Date.now() - new Date(dateStr).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h/24)}d ago`;
}
