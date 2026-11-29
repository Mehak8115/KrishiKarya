import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';
import { gradeBadge } from '../../components/badges.js';
import { translateProduce, translateUnit } from '../../translations.js?v=20261129-admin28';

// Reuse the same image map from the frontend translations
const PRODUCE_IMAGES = {
  // ── Vegetables (verified Unsplash IDs) ──
  tomato:          '../images_produce/fresh tomato.jpg',
  'fresh tomato':  '../images_produce/fresh tomato.jpg',
  potato:          'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&q=80&fit=crop&auto=format',
  onion:           '../images_produce/onion.jpg',
  'red onion':     '../images_produce/Red Onion.jpg',
  cauliflower:     '../images_produce/cauliflower.jpg',
  cabbage:         'https://images.unsplash.com/photo-1594282486756-06f49bb34c05?w=400&q=80&fit=crop&auto=format',
  spinach:         'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=400&q=80&fit=crop&auto=format',
  'fresh spinach': 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=400&q=80&fit=crop&auto=format',
  carrot:          'https://images.unsplash.com/photo-1590868309235-ea34bed7bd7f?w=400&q=80&fit=crop&auto=format',
  capsicum:        'https://images.unsplash.com/photo-1596313086534-6288f43bbebc?w=400&q=80&fit=crop&auto=format',
  'bell pepper':   'https://images.unsplash.com/photo-1596313086534-6288f43bbebc?w=400&q=80&fit=crop&auto=format',
  cucumber:        'https://images.unsplash.com/photo-1587411768638-ec71f8e33b78?w=400&q=80&fit=crop&auto=format',
  pumpkin:         'https://images.unsplash.com/photo-1570586437263-ab629fccc818?w=400&q=80&fit=crop&auto=format',
  okra:            'https://images.unsplash.com/photo-1627735341168-bb54a05a7a1a?w=400&q=80&fit=crop&auto=format',
  ladyfinger:      'https://images.unsplash.com/photo-1627735341168-bb54a05a7a1a?w=400&q=80&fit=crop&auto=format',
  brinjal:         'https://images.unsplash.com/photo-1659261200833-ec8761558af7?w=400&q=80&fit=crop&auto=format',
  eggplant:        'https://images.unsplash.com/photo-1659261200833-ec8761558af7?w=400&q=80&fit=crop&auto=format',
  radish:          'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=400&q=80&fit=crop&auto=format',
  peas:            'https://images.unsplash.com/photo-1587049352851-8d4e89133924?w=400&q=80&fit=crop&auto=format',
  'green peas':    'https://images.unsplash.com/photo-1587049352851-8d4e89133924?w=400&q=80&fit=crop&auto=format',
  garlic:          'https://images.unsplash.com/photo-1540148426945-6cf22a6b2383?w=400&q=80&fit=crop&auto=format',
  ginger:          'https://images.unsplash.com/photo-1615485500704-8e990f9900f7?w=400&q=80&fit=crop&auto=format',
  chili:           '../images_produce/green chili.jpg',
  'green chili':   '../images_produce/green chili.jpg',
  'red chili':     '../images_produce/green chili.jpg',
  'bottle gourd':  'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&q=80&fit=crop&auto=format',
  'bitter gourd':  'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&q=80&fit=crop&auto=format',
  // ── Fruits ──
  mango:           '../images_produce/mango.jpg',
  'alphonso mango':'../images_produce/Alphonso Mango.jpg',
  banana:          'https://images.unsplash.com/photo-1587132137056-bfbf0166836e?w=400&q=80&fit=crop&auto=format',
  apple:           'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400&q=80&fit=crop&auto=format',
  pomegranate:     '../images_produce/pomogranate.jpg',
  grapes:          '../images_produce/grapes.jpg',
  'black grapes':  '../images_produce/black grapes.jpg',
  papaya:          'https://images.unsplash.com/photo-1517282009859-f000ec3b26fe?w=400&q=80&fit=crop&auto=format',
  guava:           'https://images.unsplash.com/photo-1536511132770-e5058c7e8c46?w=400&q=80&fit=crop&auto=format',
  orange:          'https://images.unsplash.com/photo-1597714026720-8f74c62310ba?w=400&q=80&fit=crop&auto=format',
  watermelon:      'https://images.unsplash.com/photo-1589984662646-e7b2e4962f18?w=400&q=80&fit=crop&auto=format',
  muskmelon:       'https://images.unsplash.com/photo-1571680323056-7f8f4e4b8d78?w=400&q=80&fit=crop&auto=format',
  pineapple:       'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?w=400&q=80&fit=crop&auto=format',
  lychee:          'https://images.unsplash.com/photo-1620127807576-10c2b8e0b1a4?w=400&q=80&fit=crop&auto=format',
  // ── Grains ──
  rice:            '../images_produce/rice.jpg',
  'basmati rice':  '../images_produce/Basmati Rice.jpg',
  wheat:           'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400&q=80&fit=crop&auto=format',
  corn:            '../images_produce/sweet corn.jpg',
  maize:           '../images_produce/sweet corn.jpg',
  'sweet corn':    '../images_produce/sweet corn.jpg',
  // ── Spices ──
  turmeric:        '../images_produce/tumeric.jpg',
  coriander:       'https://images.unsplash.com/photo-1565181002aea-6cfc72e57f2b?w=400&q=80&fit=crop&auto=format',
  mustard:         'https://images.unsplash.com/photo-1562548116-a5ef3f42f70f?w=400&q=80&fit=crop&auto=format',
  cumin:           'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&q=80&fit=crop&auto=format',
  // ── Cash crops ──
  sugarcane:       'https://images.unsplash.com/photo-1612528443702-f6741f70a049?w=400&q=80&fit=crop&auto=format',
  groundnut:       'https://images.unsplash.com/photo-1567892320421-4b22c6c88d8e?w=400&q=80&fit=crop&auto=format',
  peanut:          'https://images.unsplash.com/photo-1567892320421-4b22c6c88d8e?w=400&q=80&fit=crop&auto=format',
  default:         'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&q=80&fit=crop&auto=format',
};
function getImg(name) {
  const key = (name||'').trim().toLowerCase();
  return PRODUCE_IMAGES[key] || PRODUCE_IMAGES.default;
}

const CATEGORIES = ['all','vegetable','fruit','grain','spice'];
const GRADES     = ['all','A','B','C'];

if (!window.kkRetailerCart) window.kkRetailerCart = {};

export async function retailerBrowseView() {
  const f = window.kkState.retailerFilters || { q:'', category:'all', grade:'all' };
  let items = [], error = '';
  try {
    const params = {};
    if (f.category !== 'all') params.category = f.category;
    if (f.grade    !== 'all') params.grade     = f.grade;
    if (f.q)                  params.q         = f.q;
    items = await api.produce.list({ ...params, limit:50 });
  } catch(e) { error = e.message; }

  const produceCards = items.map(p => {
    const lang = window.kkState?.lang || 'en';
    const imgSrc = getImg(p.name_en);
    return `
    <div class="kk-produce-card">
      <div class="kk-produce-thumb" style="padding:0;overflow:hidden;position:relative;">
        <img src="${imgSrc}" alt="${p.name_en}"
          style="width:100%;height:100%;object-fit:cover;"
          onerror="this.style.display='none'">
        <span class="kk-badge ${p.grade==='A'?'grade-a':p.grade==='B'?'grade-b':'grade-c'}"
          style="position:absolute;top:8px;left:8px;">Grade ${p.grade}</span>
      </div>
      <div class="kk-produce-body">
        <h4>${translateProduce(p.name_en, lang)}</h4>
        <div class="meta">📍 ${p.location} &nbsp;·&nbsp; ${p.stock_kg} ${translateUnit('kg', lang)}</div>
        <div class="price-row">
          <span class="kk-price">₹${p.price}<small style="font-size:.7rem;font-weight:400;color:var(--kk-muted);">${translateUnit('/kg', lang)}</small></span>
          <button class="kk-btn primary sm" onclick="kkOpenOrderModal('${p.id}','${p.name_en}',${p.price},${p.stock_kg})">
            🛒 ${dt('order') || 'Order'}
          </button>
        </div>
      </div>
    </div>`;
  }).join('');

  return `
  <div class="kk-page-header">
    <h1>🔍 ${dt('browseProduce')}</h1>
    <p>Browse fresh produce from verified farms across India.</p>
  </div>
  ${error ? `<div class="kk-error-box">${error}</div>` : ''}

  <!-- Filters -->
  <div class="kk-panel kk-mb">
    <div class="kk-panel-body" style="padding:16px 20px;">
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;">
        <div style="flex:1;min-width:200px;">
          <label style="font-size:.8rem;font-weight:600;display:block;margin-bottom:4px;">Search</label>
          <input class="kk-input" placeholder="Tomato, wheat…" value="${f.q}"
            oninput="kkRetailerFilter('q',this.value)">
        </div>
        <div>
          <label style="font-size:.8rem;font-weight:600;display:block;margin-bottom:4px;">${dt('category')}</label>
          <select class="kk-select" onchange="kkRetailerFilter('category',this.value)" style="min-width:130px;">
            ${CATEGORIES.map(c => `<option value="${c}" ${f.category===c?'selected':''}>${c === 'all' ? 'All Categories' : c.charAt(0).toUpperCase()+c.slice(1)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label style="font-size:.8rem;font-weight:600;display:block;margin-bottom:4px;">${dt('grade')}</label>
          <div style="display:flex;gap:6px;">
            ${GRADES.map(g => `<button class="kk-btn sm ${f.grade===g?'primary':'secondary'}" onclick="kkRetailerFilter('grade','${g}')">${g==='all'?'All':g}</button>`).join('')}
          </div>
        </div>
      </div>
    </div>
  </div>

  <div style="font-size:.85rem;color:var(--kk-muted);margin-bottom:14px;">
    Showing ${items.length} listing${items.length !== 1 ? 's' : ''}
  </div>
  ${items.length
    ? `<div class="kk-produce-grid">${produceCards}</div>`
    : `<div class="kk-empty"><div class="empty-icon">🔍</div><h3>${dt('noData')}</h3><p>Try adjusting your filters.</p></div>`}

  <!-- Order Modal -->
  <div id="kk-order-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;
    display:none;align-items:center;justify-content:center;">
    <div style="background:#fff;border-radius:16px;padding:32px;width:90%;max-width:420px;box-shadow:0 20px 60px rgba(0,0,0,.2);">
      <h3 style="margin-bottom:4px;color:var(--kk-green-deep);" id="modal-title">Place Order</h3>
      <p id="modal-sub" style="font-size:.84rem;color:var(--kk-muted);margin-bottom:20px;"></p>
      <div id="modal-err" style="display:none;" class="kk-error-box kk-mb"></div>
      <div class="kk-form-row">
        <label>Quantity (kg) *</label>
        <input class="kk-input" id="modal-qty" type="number" min="1" step="0.5" placeholder="e.g. 100">
      </div>
      <div class="kk-form-row">
        <label>Delivery Address *</label>
        <input class="kk-input" id="modal-address" placeholder="Your delivery address">
      </div>
      <div id="modal-total" style="font-size:.88rem;color:var(--kk-green-deep);font-weight:600;margin-bottom:16px;"></div>
      <div style="display:flex;gap:12px;">
        <button class="kk-btn secondary" style="flex:1;" onclick="kkCloseOrderModal()">Cancel</button>
        <button class="kk-btn primary"   style="flex:1;" id="modal-submit-btn" onclick="kkSubmitOrder()">Place Order</button>
      </div>
    </div>
  </div>`;
}
