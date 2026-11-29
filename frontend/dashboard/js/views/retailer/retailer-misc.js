import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';
import { renderTable } from '../../components/table.js';
import { badge } from '../../components/badges.js';


export async function retailerProfileView() {
  const user = window.kkState.user || {};

  let retailer = null;
  let profileError = '';

  try {
    retailer = await api.retailers.my();
  } catch (error) {
    if (error.message === 'No retailer profile found') {
      retailer = null;
    } else {
      profileError = error.message || 'Could not load retailer profile.';
    }
  }

  const escapeHTML = value =>
    String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);

  const STATES = [
    'Andhra Pradesh', 'Bihar', 'Delhi', 'Gujarat', 'Haryana',
    'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra',
    'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana',
    'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
  ];

  const name = user.name || user.full_name || '';
  const email = user.email || '';

  return `
    <div class="kk-page-header">
      <h1>👤 My Profile</h1>
      <p>Manage your account and retailer business information.</p>
    </div>

    ${profileError
      ? `<div class="kk-error-box">${escapeHTML(profileError)}</div>`
      : ''}

    ${!retailer ? `
      <div class="kk-panel" style="max-width:850px;">
        <div class="kk-panel-header">
          <h2>🏪 Create Your Retailer Profile</h2>
        </div>

        <div class="kk-panel-body">
          <p style="color:var(--kk-muted);font-size:.88rem;margin-bottom:20px;">
            Add your business details to start using retailer services.
          </p>

          <form onsubmit="kkSaveRetailerProfile(event, true)">
            <div class="kk-form-grid">
              <div class="kk-form-row">
                <label>Business Name *</label>
                <input class="kk-input" id="ret-business"
                  placeholder="e.g. Fresh Mart" required>
              </div>

              <div class="kk-form-row">
                <label>Phone Number *</label>
                <input class="kk-input" id="ret-phone" type="tel"
                  placeholder="Enter your phone number" required>
              </div>

              <div class="kk-form-row">
                <label>City / District *</label>
                <input class="kk-input" id="ret-location"
                  placeholder="e.g. Jaipur" required>
              </div>

              <div class="kk-form-row">
                <label>State *</label>
                <select class="kk-select" id="ret-state" required>
                  <option value="">Select your state</option>
                  ${STATES.map(s =>
                    `<option value="${s}">${s}</option>`
                  ).join('')}
                </select>
              </div>

              <div class="kk-form-row">
                <label>Latitude <span style="color:var(--kk-muted);">(Optional)</span></label>
                <input class="kk-input" id="ret-lat" type="number"
                  step="any" placeholder="Enter latitude">
              </div>

              <div class="kk-form-row">
                <label>Longitude <span style="color:var(--kk-muted);">(Optional)</span></label>
                <input class="kk-input" id="ret-lng" type="number"
                  step="any" placeholder="Enter longitude">
              </div>
            </div>

            <div style="margin-top:12px;">
              <button class="kk-btn primary" type="submit">
                💾 Create Profile
              </button>
            </div>
          </form>
        </div>
      </div>
    ` : `
      <div class="kk-grid-2" style="align-items:start;">

        <div class="kk-panel">
          <div class="kk-panel-header">
            <h2>👤 Personal Information</h2>
          </div>

          <div class="kk-panel-body">
            <p style="font-size:.84rem;color:var(--kk-muted);margin-bottom:20px;">
              Your account information.
            </p>

            <div class="kk-form-row">
              <label>Full Name</label>
              <input class="kk-input"
                value="${escapeHTML(name)}"
                placeholder="Your full name"
                disabled>
            </div>

            <div class="kk-form-row">
              <label>Email Address</label>
              <input class="kk-input" type="email"
                value="${escapeHTML(email)}"
                placeholder="Your email address"
                disabled>
            </div>

            <div style="margin-top:16px;padding:12px 14px;
              background:var(--kk-green-light);border-radius:10px;">
              <p style="font-size:.8rem;color:var(--kk-green-deep);margin:0;">
                <strong>Note:</strong> Personal account details cannot be edited here.
              </p>
            </div>
          </div>
        </div>

        <div class="kk-panel">
          <div class="kk-panel-header">
            <h2>🏪 Business Details</h2>
          </div>

          <div class="kk-panel-body">
            <p style="font-size:.84rem;color:var(--kk-muted);margin-bottom:20px;">
              Keep your business information up to date.
            </p>

            <div id="ret-profile-msg"></div>

            <form onsubmit="kkSaveRetailerProfile(event, false)">
              <div class="kk-form-grid">

                <div class="kk-form-row">
                  <label>Business Name *</label>
                  <input class="kk-input" id="ret-business"
                    value="${escapeHTML(retailer.business_name)}"
                    placeholder="Enter business name" required>
                </div>

                <div class="kk-form-row">
                  <label>Phone Number *</label>
                  <input class="kk-input" id="ret-phone" type="tel"
                    value="${escapeHTML(retailer.phone)}"
                    placeholder="Enter phone number" required>
                </div>

                <div class="kk-form-row">
                  <label>City / District *</label>
                  <input class="kk-input" id="ret-location"
                    value="${escapeHTML(retailer.location)}"
                    placeholder="Enter city or district" required>
                </div>

                <div class="kk-form-row">
                  <label>State *</label>
                  <select class="kk-select" id="ret-state" required>
                    <option value="">Select your state</option>
                    ${STATES.map(s => `
                      <option value="${s}"
                        ${retailer.state === s ? 'selected' : ''}>
                        ${s}
                      </option>
                    `).join('')}
                  </select>
                </div>

                <div class="kk-form-row">
                  <label>Latitude <span style="color:var(--kk-muted);">(Optional)</span></label>
                  <input class="kk-input" id="ret-lat" type="number"
                    step="any"
                    value="${escapeHTML(retailer.latitude)}"
                    placeholder="Enter latitude">
                </div>

                <div class="kk-form-row">
                  <label>Longitude <span style="color:var(--kk-muted);">(Optional)</span></label>
                  <input class="kk-input" id="ret-lng" type="number"
                    step="any"
                    value="${escapeHTML(retailer.longitude)}"
                    placeholder="Enter longitude">
                </div>

              </div>

              <div style="margin-top:12px;">
                <button class="kk-btn primary" type="submit">
                  💾 Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>

      </div>
    `}
  `;
}

window.kkSaveRetailerProfile = async function (event, isNew) {
  event.preventDefault();

  const message = document.getElementById('ret-profile-msg');

  const data = {
    business_name: document.getElementById('ret-business').value.trim(),
    phone: document.getElementById('ret-phone').value.trim(),
    location: document.getElementById('ret-location').value.trim(),
    state: document.getElementById('ret-state').value,
    latitude: document.getElementById('ret-lat').value
      ? Number(document.getElementById('ret-lat').value)
      : null,
    longitude: document.getElementById('ret-lng').value
      ? Number(document.getElementById('ret-lng').value)
      : null
  };

  try {
    if (message) message.textContent = 'Saving profile...';

    if (isNew) {
      await api.retailers.create(data);
    } else {
      await api.retailers.updateMy(data);
    }

    

    window.kkState.page = 'profile';
    await window.kkRender();

  } catch (error) {
    console.error('Retailer profile save error:', error);

    if (message) {
      message.textContent = error.message || 'Could not save profile.';
    } else {
      alert(error.message || 'Could not save profile.');
    }
  }
};


export function retailerRequirementsView(mode = 'active') {
  const MODES = ['active','add','history'];
  const tabs = MODES.map(m =>
    `<button class="kk-tab ${mode===m?'active':''}" onclick="kkNav('retailer-${m==='add'?'add-req':m==='history'?'req-history':'active-req'}')">${
      m==='add'?'➕ Add New':m==='history'?'📋 History':'✅ Active'}</button>`).join('');

  if (mode === 'add') {
    return `
    <div class="kk-page-header"><h1>${dt('myRequirements')}</h1></div>
    <div class="kk-tabs">${tabs}</div>
    <div class="kk-panel" style="max-width:640px;">
      <div class="kk-panel-header"><h2>➕ ${dt('addRequirement')}</h2></div>
      <div class="kk-panel-body">
        <div id="req-msg"></div>
        <form onsubmit="kkAddRequirement(event)">
          <div class="kk-form-grid">
            <div class="kk-form-row">
              <label>${dt('produce')}*</label>
              <input class="kk-input" id="req-produce" required placeholder="e.g. Tomato">
            </div>
            <div class="kk-form-row">
              <label>${dt('quantity')} (kg)*</label>
              <input class="kk-input" id="req-qty" type="number" min="1" required placeholder="e.g. 500">
            </div>
            <div class="kk-form-row">
              <label>Min ${dt('grade')}*</label>
              <select class="kk-select" id="req-grade" required>
                <option value="A">A — Premium</option>
                <option value="B" selected>B — Standard</option>
                <option value="C">C — Processing</option>
              </select>
            </div>
            <div class="kk-form-row">
              <label>${dt('location')}</label>
              <input class="kk-input" id="req-location" placeholder="Preferred state/region">
            </div>
            <div class="kk-form-row">
              <label>Delivery Date*</label>
              <input class="kk-input" id="req-date" type="date" required>
            </div>
            <div class="kk-form-row">
              <label>Budget (₹/kg)</label>
              <input class="kk-input" id="req-budget" type="number" min="1" placeholder="Max price you'll pay">
            </div>
          </div>
          <button class="kk-btn primary" type="submit">📋 Submit Requirement</button>
        </form>
      </div>
    </div>`;
  }

  const mockReqs = [
    { id:'r1', produce:'Tomato',      qty:'500 kg',  grade:'B', location:'Maharashtra', date:'2026-10-15', status:'active' },
    { id:'r2', produce:'Onion',       qty:'1000 kg', grade:'A', location:'Nashik',      date:'2026-10-20', status:'active' },
    { id:'r3', produce:'Potato',      qty:'300 kg',  grade:'B', location:'UP',          date:'2026-09-30', status:'cancelled' },
    { id:'r4', produce:'Cauliflower', qty:'200 kg',  grade:'A', location:'Bihar',       date:'2026-11-05', status:'active' },
    { id:'r5', produce:'Carrot',      qty:'150 kg',  grade:'A', location:'Punjab',      date:'2026-11-10', status:'active' },
  ];
  const displayReqs = mode === 'history'
    ? mockReqs.filter(r => r.status === 'cancelled')
    : mode === 'active'
    ? mockReqs.filter(r => r.status === 'active')
    : mockReqs;
  const cols = [
    { key:'produce',  label:dt('produce') },
    { key:'qty',      label:dt('quantity') },
    { key:'grade',    label:dt('grade') },
    { key:'location', label:dt('location') },
    { key:'date',     label:'Delivery Date' },
    { key:'status',   label:dt('status'), render: r => badge(r.status) },
    { key:'actions',  label:dt('actions'), render: () => `<button class="kk-btn sm danger">Cancel</button>` },
  ];

  return `
  <div class="kk-page-header"><h1>${dt('myRequirements')}</h1></div>
  <div class="kk-tabs">${tabs}</div>
  <div class="kk-panel">
    <div class="kk-panel-header"><h2>${mode === 'history' ? '📋 History' : '✅ Active Requirements'} (${displayReqs.length})</h2></div>
    <div class="kk-panel-body" style="padding:0;">
      ${renderTable({ columns: cols, rows: displayReqs, emptyMessage: dt('noData') })}
    </div>
  </div>`;
}

export async function retailerProcurementView() {
  const f = window.kkState.matchFilters || { produce:'tomato', qty:500, grade:'B', location:'all' };
  let result = null, loading = window.kkState.matchLoading, error = '';
  if (window.kkState.matchResult) result = window.kkState.matchResult;

  return `
  <div class="kk-page-header">
    <h1>🤝 ${dt('matchedFarmersList')}</h1>
    <p>Find farmers that match your procurement requirements.</p>
  </div>
  <div class="kk-panel kk-mb">
    <div class="kk-panel-header"><h2>Your Requirement</h2></div>
    <div class="kk-panel-body">
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px;">
        <div class="kk-form-row" style="margin:0;">
          <label style="font-size:.78rem;font-weight:600;">${dt('produce')}</label>
          <input class="kk-input" id="m-produce" value="${f.produce}"
            onchange="kkUpdateMatch('produce',this.value)">
        </div>
        <div class="kk-form-row" style="margin:0;">
          <label style="font-size:.78rem;font-weight:600;">Qty (kg)</label>
          <input class="kk-input" id="m-qty" type="number" value="${f.qty}"
            onchange="kkUpdateMatch('qty',this.value)">
        </div>
        <div class="kk-form-row" style="margin:0;">
          <label style="font-size:.78rem;font-weight:600;">Min Grade</label>
          <select class="kk-select" onchange="kkUpdateMatch('grade',this.value)">
            ${['A','B','C'].map(g => `<option value="${g}" ${f.grade===g?'selected':''}>${g}</option>`).join('')}
          </select>
        </div>
        <div class="kk-form-row" style="margin:0;">
          <label style="font-size:.78rem;font-weight:600;">Location</label>
          <input class="kk-input" id="m-loc" value="${f.location}"
            onchange="kkUpdateMatch('location',this.value)">
        </div>
      </div>
      <button class="kk-btn primary" onclick="kkRunMatch()">🔍 Find Matches</button>
    </div>
  </div>
  ${loading ? `<div class="kk-spinner-wrap"><div class="kk-spinner"></div></div>` : ''}
  ${result ? `
    <p style="font-size:.85rem;color:var(--kk-muted);margin-bottom:14px;">
      Matching for: <strong>${result.retailer_need}</strong> — ${result.matches.length} match${result.matches.length!==1?'es':''}
    </p>
    <div style="display:flex;flex-direction:column;gap:12px;">
      ${result.matches.map((m, i) => `
        <div class="kk-panel" style="padding:18px 20px;">
          <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
            <div style="width:44px;height:44px;border-radius:50%;background:${i===0?'var(--kk-green-deep)':'var(--kk-green-light)'};
              color:${i===0?'#fff':'var(--kk-green-deep)'};display:flex;align-items:center;justify-content:center;
              font-weight:800;font-size:1rem;flex-shrink:0;">#${i+1}</div>
            <div style="flex:1;">
              <div style="font-weight:700;font-size:1rem;">${m.farmer_name}</div>
              <div style="font-size:.82rem;color:var(--kk-muted);margin-top:2px;">
                📍 ${m.location} &nbsp;·&nbsp;
                <span class="kk-badge ${m.grade==='A'?'grade-a':'grade-b'}">Grade ${m.grade}</span>
                &nbsp;·&nbsp; Stock: ${m.stock_kg} kg
              </div>
              <div style="font-size:.78rem;color:var(--kk-soft);margin-top:4px;">${m.match_reason}</div>
              <div style="height:6px;background:var(--kk-border);border-radius:4px;margin-top:8px;overflow:hidden;max-width:220px;">
                <div style="width:${m.match_score}%;height:100%;background:var(--kk-green-fresh);border-radius:4px;"></div>
              </div>
              <span style="font-size:.72rem;color:var(--kk-muted);">Match score: ${m.match_score}%</span>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-size:1.4rem;font-weight:800;color:var(--kk-green-deep);">₹${m.price}</div>
              <div style="font-size:.72rem;color:var(--kk-muted);margin-bottom:8px;">per unit</div>
              <button class="kk-btn primary sm"
                  onclick="kkSendProcurementRequest(
                      '${m.produce_id}',
                      '${m.produce}',
                      ${m.price},
                      ${Math.min(Number(f.qty) || 100, Number(m.stock_kg) || 0)}
                  )">
                  ${dt('sendRequest')}
              </button>
              </button>
            </div>
          </div>
        </div>`).join('')}
    </div>
  ` : (!loading ? `<div class="kk-empty"><div class="empty-icon">🌾</div>
    <h3>Set requirements above</h3><p>Click "Find Matches" to see ranked farmers.</p></div>` : '')}`;
}

export async function retailerOrdersView() {
  let orders = [], error = '';
  try { orders = await api.orders.list(); } catch(e) { error = e.message; }
  const cols = [
    { key:'id',           label:'Order ID', render: r => `#${r.id.slice(-8)}` },
    { key:'status',       label:dt('status'), render: r => badge(r.status) },
    { key:'total_amount', label:dt('amount'), render: r => `₹${parseFloat(r.total_amount).toFixed(0)}` },
    { key:'created_at',   label:dt('date'),   render: r => new Date(r.created_at).toLocaleDateString() },
  ];
  return `
  <div class="kk-page-header"><h1>📦 ${dt('orders')}</h1></div>
  ${error ? `<div class="kk-error-box">${error}</div>` : ''}
  <div class="kk-panel">
    <div class="kk-panel-header"><h2>Order History (${orders.length})</h2>
      <button class="kk-btn sm secondary" onclick="kkNav('retailer-browse')">+ New Order</button>
    </div>
    <div class="kk-panel-body" style="padding:0;">
      ${renderTable({ columns:cols, rows:orders, emptyMessage:'No orders yet.' })}
    </div>
  </div>`;
}

export function retailerLogisticsView() {
  // Delegate to the dedicated logistics view
  return import('./retailer-logistics.js').then(m => m.retailerLogisticsView()).catch(() => `
    <div class="kk-page-header"><h1>🚚 Logistics</h1></div>
    <div class="kk-panel"><div class="kk-panel-body">
      <div class="kk-empty"><div class="empty-icon">🚚</div>
        <h3>No active pickups</h3><p>Logistics details appear when you have confirmed orders.</p>
      </div>
    </div></div>`);
}

export function retailerSustainabilityView() {
  return `
  <div class="kk-page-header"><h1>♻️ ${dt('sustainability')}</h1></div>
  <div class="kk-cards-grid">
    <div class="kk-stat-card"><div class="card-top"><div class="card-icon green">🌱</div></div>
      <div class="card-value">18%</div><div class="card-label">${dt('wasteReduction')}</div></div>
    <div class="kk-stat-card"><div class="card-top"><div class="card-icon gold">🤝</div></div>
      <div class="card-value">85%</div><div class="card-label">Local Sourcing</div></div>
    <div class="kk-stat-card"><div class="card-top"><div class="card-icon blue">♻️</div></div>
      <div class="card-value">420 kg</div><div class="card-label">CO₂ Saved</div></div>
    <div class="kk-stat-card"><div class="card-top"><div class="card-icon green">🚜</div></div>
      <div class="card-value">12</div><div class="card-label">Farmers Supported</div></div>
  </div>`;
}

export async function retailerNotificationsView() {
  let items = [], error = '';
  try {
    items = await api.notifications.list();
    api.notifications.markAllRead().catch(()=>{});
    window.kkState.notifications = [];
  } catch(e) {
    error = e.message;
    items = [
      { id:'n1', title:'Farmer Accepted Request', message:'Ramesh Kumar accepted your Wheat request — 500 kg.', type:'request', is_read:false, created_at: new Date().toISOString() },
      { id:'n2', title:'Order Confirmed',          message:'Order #f3d1 confirmed — delivery in 2 days.',      type:'order',   is_read:false, created_at: new Date(Date.now()-3600000).toISOString() },
      { id:'n3', title:'New Produce Listed',       message:'Vijay Patil listed fresh Tomatoes — Grade B.',     type:'produce', is_read:true,  created_at: new Date(Date.now()-86400000).toISOString() },
    ];
  }

  const typeIcon = { order:'📦', produce:'🌾', request:'🤝', system:'⚙️', info:'ℹ️' };

  return `
  <div class="kk-page-header">
    <h1>🔔 ${dt('notifications')}</h1>
    <button class="kk-btn secondary sm" onclick="kkMarkAllRead()">✓ Mark all read</button>
  </div>
  ${error ? `<div class="kk-error-box">${error}</div>` : ''}
  <div class="kk-panel">
    <div class="kk-panel-body" style="padding:0;">
      ${items.length === 0
        ? `<div class="kk-empty"><div class="empty-icon">🔔</div><h3>${dt('noNotifications')}</h3></div>`
        : items.map(n => `
          <div style="display:flex;align-items:flex-start;gap:14px;padding:16px 20px;
            border-bottom:1px solid var(--kk-border);
            background:${n.is_read ? '' : 'rgba(67,160,71,0.04)'};">
            <div style="font-size:1.5rem;flex-shrink:0;">${typeIcon[n.type] || '🔔'}</div>
            <div style="flex:1;">
              <div style="font-size:.92rem;font-weight:${n.is_read?'400':'700'};color:var(--kk-text);">${n.title}</div>
              <div style="font-size:.82rem;color:var(--kk-muted);margin-top:3px;">${n.message}</div>
              <div style="font-size:.72rem;color:var(--kk-soft);margin-top:4px;">${new Date(n.created_at).toLocaleString()}</div>
            </div>
            ${!n.is_read ? '<span class="kk-badge active" style="flex-shrink:0;">New</span>' : ''}
          </div>`).join('')}
    </div>
  </div>`;
}

export function retailerSettingsView() {
  const lang = window.kkState?.lang || 'en';
  return `
  <div class="kk-page-header"><h1>⚙️ ${dt('settings')}</h1></div>
  <div class="kk-panel" style="max-width:520px;">
    <div class="kk-panel-header"><h2>Preferences</h2></div>
    <div class="kk-panel-body">
      <div class="kk-form-row">
        <label>${dt('language')}</label>
        <div style="display:flex;gap:10px;">
          <button class="kk-btn ${lang==='en'?'primary':'secondary'}" onclick="kkSetLang('en')">🇬🇧 English</button>
          <button class="kk-btn ${lang==='hi'?'primary':'secondary'}" onclick="kkSetLang('hi')">🇮🇳 हिंदी</button>
        </div>
      </div>
      <button class="kk-btn primary" onclick="kkShowToast('Settings saved!')" style="margin-top:20px;">💾 ${dt('save')}</button>
    </div>
  </div>`;
}

