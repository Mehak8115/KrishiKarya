import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';
import { translateProduce, translateProduceInText, translateStatus } from '../../translations.js?v=20261129-admin28';

export async function retailerDashboardView() {
  let orders = [], aiHistory = [];
  try { orders    = await api.orders.list(); }   catch(_) {}
  try { aiHistory = await api.ai.history(5); }   catch(_) {}

  const lang         = window.kkState?.lang || 'en';
  const pending      = orders.filter(o => o.status === 'pending').length;
  const confirmed    = orders.filter(o => o.status === 'confirmed').length;
  const totalSpend   = orders.reduce((s, o) => s + (parseFloat(o.total_amount) || 0), 0);
  const name         = window.kkState.user?.name?.split(' ')[0] || '';

  const stats = [
    { icon:'🛒', cls:'green',  value: pending,                          label: dt('pendingOrders'),       action:"kkNav('retailer-orders')" },
    { icon:'🚜', cls:'gold',   value: confirmed,                        label: dt('procurementStatus'),   action:"kkNav('retailer-matched')" },
    { icon:'🌿', cls:'blue',   value:`₹${totalSpend.toFixed(0)}`,       label: lang==='hi'?'कुल खरीद':'Total Purchases', action:"kkNav('retailer-orders')" },
    { icon:'📈', cls:'orange', value: aiHistory.length,                  label: dt('activeRequirements'), action:"kkNav('retailer-active-req')" },
  ];

  const statTiles = stats.map(s => `
    <div class="kk-stat-tile" onclick="${s.action}">
      <div class="tile-icon ${s.cls}">${s.icon}</div>
      <div class="tile-body">
        <div class="tile-value">${s.value}</div>
        <div class="tile-label">${s.label}</div>
      </div>
      <span class="tile-arrow">›</span>
    </div>`).join('');

  const qaCards = [
    { icon:'📋', label: lang==='hi'?'आवश्यकता पोस्ट करें':'Post Requirement', title: lang==='hi'?'उपज के लिए →':'for Produce →', action:"kkNav('retailer-add-req')",   cls:'' },
    { icon:'🏪', label: lang==='hi'?'ब्राउज़ करें':'Browse',                   title: lang==='hi'?'बाज़ार →':'Marketplace →',       action:"kkNav('retailer-browse')",    cls:'gold' },
    { icon:'🚚', label: lang==='hi'?'ट्रैक करें':'Track',                       title: lang==='hi'?'डिलीवरी →':'Deliveries →',       action:"kkNav('retailer-logistics')", cls:'' },
    { icon:'📊', label: lang==='hi'?'देखें':'View AI',                          title: lang==='hi'?'एआई अंतर्दृष्टि →':'Insights →',  action:"kkNav('retailer-demand')",    cls:'green' },
  ].map(a => `
    <button class="kk-qa-card ${a.cls}" onclick="${a.action}">
      <div class="qa-icon">${a.icon}</div>
      <div class="qa-label">${a.label}</div>
      <div class="qa-title">${a.title}</div>
    </button>`).join('');

  const recentActivity = [
    ...orders.slice(0,2).map(o => ({
      icon:'🛒', bg:'#EAF4E3',
      text:`${lang==='hi'?'नया ऑर्डर':'New order'} <strong>#${o.id.slice(-8).toUpperCase()}</strong> ${lang==='hi'?'दिया गया':'placed'}`,
      time: o.created_at ? timeAgo(o.created_at) : '—',
    })),
    ...(aiHistory.slice(0,1).map(h => ({
      icon:'🌿', bg:'#EAF4E3',
      text: lang==='hi'
        ? `<strong>${h.tool}</strong> के लिए मांग पूर्वानुमान अपडेट किया गया`
        : `Demand forecast updated for <strong>${h.tool}</strong>`,
      time: h.analyzed_at ? timeAgo(h.analyzed_at) : '—',
    }))),
  ].slice(0,5);

  if (recentActivity.length === 0) {
    recentActivity.push({ icon:'🛒', bg:'#EAF4E3', text: lang==='hi'?'कोई हालिया गतिविधि नहीं':'No recent activity yet', time:'—' });
  }

  const activityHTML = recentActivity.map(a => `
    <div class="kk-activity-item">
      <div class="kk-activity-icon" style="background:${a.bg};">${a.icon}</div>
      <div class="kk-activity-text">${a.text}</div>
      <div class="kk-activity-time">${a.time}</div>
    </div>`).join('');

  const heroText   = lang==='hi' ? `वापस स्वागत है, ${name}! 👋` : `Welcome back, ${name}! 👋`;
  const heroSub    = lang==='hi' ? 'मिलकर बढ़ें — समझदार, हरित और मज़बूत।' : "Let's grow together — smarter, greener and stronger.";
  const heroCTA    = lang==='hi' ? 'बाज़ार एक्सप्लोर करें →' : 'Explore Marketplace →';
  const actTitle   = lang==='hi' ? '🕐 हाल की गतिविधि' : '🕐 Recent Activity';
  const viewAllTxt = lang==='hi' ? 'सभी देखें →' : 'View All →';
  const promoH     = lang==='hi' ? 'कृषि कार्य के साथ\nस्मार्ट खेती' : 'Smart Farming\nwith Krishi Karya';
  const promoP     = lang==='hi' ? 'एआई-संचालित अंतर्दृष्टि, रियल-टाइम बाज़ार डेटा और बहुत कुछ।' : 'Get AI-powered insights, real-time market data and more.';
  const promoBtn   = lang==='hi' ? 'सुविधाएँ एक्सप्लोर करें →' : 'Explore Features →';
  const qaTitle    = lang==='hi' ? '🌿 त्वरित कार्य' : '🌿 Quick Actions';

  return `
  <div class="kk-dash-hero">
    <div class="kk-dash-hero-bg">
      <img src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1200&q=70&fit=crop" alt="" onerror="this.style.display='none'">
    </div>
    <div class="kk-dash-hero-content">
      <h2>${heroText}</h2>
      <p>${heroSub}</p>
      <button class="kk-btn hero-cta" onclick="kkNav('retailer-browse')">${heroCTA}</button>
    </div>
  </div>

  <div class="kk-stat-row">${stats.map(s => `
    <div class="kk-stat-tile" onclick="${s.action}">
      <div class="tile-icon ${s.cls}">${s.icon}</div>
      <div class="tile-body">
        <div class="tile-value">${s.value}</div>
        <div class="tile-label">${s.label}</div>
      </div>
      <span class="tile-arrow">›</span>
    </div>`).join('')}</div>

  <div class="kk-panel-header" style="margin-bottom:12px;padding:0;">
    <h2 style="font-size:.96rem;font-weight:700;color:var(--kk-green-deep);">${qaTitle}</h2>
  </div>
  <div class="kk-qa-grid kk-mb">${qaCards}</div>

  <div class="kk-grid-2">
    <div class="kk-panel">
      <div class="kk-panel-header">
        <h2>${actTitle}</h2>
        <button class="kk-btn sm secondary" onclick="kkNav('retailer-orders')">${viewAllTxt}</button>
      </div>
      <div class="kk-panel-body">${activityHTML}</div>
    </div>
    <div class="kk-promo-card">
      <div class="kk-promo-deco">🌱</div>
      <h3>${promoH.replace('\n','<br>')}</h3>
      <p>${promoP}</p>
      <button class="kk-btn" onclick="kkNav('retailer-ai-quality')">${promoBtn}</button>
    </div>
  </div>`;
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h/24)}d ago`;
}
