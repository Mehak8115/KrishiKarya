import { ic } from '../icons.js';
import { t } from '../i18n.js';
import { CATEGORIES } from '../data.js';
import { translateProduce } from '../translations.js?v=20261129-lp11';

const PRODUCE_IMAGES = {
  // ── Vegetables (verified Unsplash IDs) ──
  tomato:          'images_produce/fresh tomato.jpg',
  'fresh tomato':  'images_produce/fresh tomato.jpg',
  potato:          'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&q=80&fit=crop&auto=format',
  onion:           'images_produce/onion.jpg',
  'red onion':     'images_produce/Red Onion.jpg',
  cauliflower:     'images_produce/cauliflower.jpg',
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
  chili:           'images_produce/green chili.jpg',
  'green chili':   'images_produce/green chili.jpg',
  'red chili':     'images_produce/green chili.jpg',
  'bottle gourd':  'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&q=80&fit=crop&auto=format',
  'bitter gourd':  'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&q=80&fit=crop&auto=format',
  // ── Fruits ──
  mango:           'images_produce/mango.jpg',
  'alphonso mango':'images_produce/Alphonso Mango.jpg',
  banana:          'https://images.unsplash.com/photo-1587132137056-bfbf0166836e?w=400&q=80&fit=crop&auto=format',
  apple:           'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400&q=80&fit=crop&auto=format',
  pomegranate:     'images_produce/pomogranate.jpg',
  grapes:          'images_produce/grapes.jpg',
  'black grapes':  'images_produce/black grapes.jpg',
  papaya:          'https://images.unsplash.com/photo-1517282009859-f000ec3b26fe?w=400&q=80&fit=crop&auto=format',
  guava:           'https://images.unsplash.com/photo-1536511132770-e5058c7e8c46?w=400&q=80&fit=crop&auto=format',
  orange:          'https://images.unsplash.com/photo-1597714026720-8f74c62310ba?w=400&q=80&fit=crop&auto=format',
  watermelon:      'https://images.unsplash.com/photo-1589984662646-e7b2e4962f18?w=400&q=80&fit=crop&auto=format',
  muskmelon:       'https://images.unsplash.com/photo-1571680323056-7f8f4e4b8d78?w=400&q=80&fit=crop&auto=format',
  pineapple:       'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?w=400&q=80&fit=crop&auto=format',
  lychee:          'https://images.unsplash.com/photo-1620127807576-10c2b8e0b1a4?w=400&q=80&fit=crop&auto=format',
  // ── Grains ──
  rice:            'images_produce/rice.jpg',
  'basmati rice':  'images_produce/Basmati Rice.jpg',
  wheat:           'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400&q=80&fit=crop&auto=format',
  corn:            'images_produce/sweet corn.jpg',
  maize:           'images_produce/sweet corn.jpg',
  'sweet corn':    'images_produce/sweet corn.jpg',
  // ── Spices ──
  turmeric:        'images_produce/tumeric.jpg',
  coriander:       'https://images.unsplash.com/photo-1565181002aea-6cfc72e57f2b?w=400&q=80&fit=crop&auto=format',
  mustard:         'https://images.unsplash.com/photo-1562548116-a5ef3f42f70f?w=400&q=80&fit=crop&auto=format',
  cumin:           'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&q=80&fit=crop&auto=format',
  // ── Cash crops ──
  sugarcane:       'https://images.unsplash.com/photo-1612528443702-f6741f70a049?w=400&q=80&fit=crop&auto=format',
  groundnut:       'https://images.unsplash.com/photo-1567892320421-4b22c6c88d8e?w=400&q=80&fit=crop&auto=format',
  peanut:          'https://images.unsplash.com/photo-1567892320421-4b22c6c88d8e?w=400&q=80&fit=crop&auto=format',
  default:         'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&q=80&fit=crop&auto=format',
};

export function getProduceImage(nameEn) {
  if (!nameEn) return PRODUCE_IMAGES.default;
  const key = nameEn.trim().toLowerCase();
  return PRODUCE_IMAGES[key] || PRODUCE_IMAGES.default;
}

export function produceCardHTML(p) {
  const lang = window.state?.lang || 'en';
  const inCart = window.state.cart.find(c => c.id === p.id);
  const nameEn = (p.name && p.name.en) ? p.name.en : (p.name_en || '');
  const displayName = lang === 'hi'
    ? (translateProduce(nameEn, 'hi') || nameEn)
    : nameEn;
  const imgSrc = getProduceImage(nameEn);
  return `
  <div class="produce-card">
    <div class="produce-thumb" style="padding:0;overflow:hidden;">
      <img src="${imgSrc}" alt="${nameEn}"
        style="width:100%;height:100%;object-fit:cover;border-radius:var(--radius-m) var(--radius-m) 0 0;"
        onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
      <div class="produce-icon-badge" style="display:none;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);">${ic('leaf')}</div>
      <span class="grade-chip">${t('quality_grade')} ${p.grade}</span>
    </div>
    <div class="produce-body">
      <h4>${displayName}</h4>
      <div class="produce-meta">${p.farmer || p.farmer_name || 'Farm partner'} · ${p.location}</div>
      <div class="produce-price-row">
        <div class="produce-price">₹${p.price}<span> ${t(p.unit) || (lang==='hi'?'/किग्रा':'/kg')}</span></div>
        <button class="add-cart-btn ${inCart?'added':''}" onclick="addToCart('${p.id}')">
          ${ic('cart')} ${inCart ? t('added') : t('add_to_cart')}
        </button>
      </div>
    </div>
  </div>`;
}

function filteredProduce() {
  const f = window.state.marketFilters;
  const lang = window.state.lang;
  let list = (window.state.produceListings || []).filter(p => {
    if (f.category !== 'all' && p.category !== f.category) return false;
    if (f.location !== 'all' && p.location !== f.location) return false;
    if (f.grade !== 'all' && p.grade !== f.grade) return false;
    if (f.q) {
      const q = f.q.toLowerCase();
      const hay = (p.name.en + ' ' + p.name.hi + ' ' + p.farmer + ' ' + p.location).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (f.sort === 'price_low') list = list.slice().sort((a,b) => a.price - b.price);
  else if (f.sort === 'price_high') list = list.slice().sort((a,b) => b.price - a.price);
  else if (f.sort === 'grade') list = list.slice().sort((a,b) => a.grade.localeCompare(b.grade));
  else list = list.slice().sort((a,b) => new Date(b.listedAt) - new Date(a.listedAt));
  return list;
}

export function marketplaceView() {
  const f = window.state.marketFilters;
  const lang = window.state.lang;
  const list = filteredProduce();
  const allProduce = window.state.produceListings || [];
  const locations = [...new Set(allProduce.map(p => p.location))].sort();

  return `
  <div class="container">
    <div class="page-head">
      <h1>${t('mkt_h')}</h1>
      <p>${t('mkt_p')}</p>
    </div>
    <div class="marketplace-layout">
      <aside class="filters-panel">
        <div class="filters-title">${ic('filter')} ${t('filters')}</div>
        <div class="field-group">
          <label>${lang==='hi'?'खोज':'Search'}</label>
          <input class="field-input" type="text" placeholder="${t('search_ph')}"
            value="${f.q.replace(/"/g,'&quot;')}"
            oninput="setMarketFilter('q', this.value)">
        </div>
        <div class="field-group">
          <label>${t('category')}</label>
          <select class="field-input" onchange="setMarketFilter('category', this.value)">
            ${CATEGORIES.map(c => `<option value="${c.v}" ${f.category===c.v?'selected':''}>${lang==='hi'?c.hi:c.en}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label>${t('location')}</label>
          <select class="field-input" onchange="setMarketFilter('location', this.value)">
            <option value="all" ${f.location==='all'?'selected':''}>${t('all_locations')}</option>
            ${locations.map(l => `<option value="${l}" ${f.location===l?'selected':''}>${l}</option>`).join('')}
          </select>
        </div>
        <div class="field-group">
          <label>${t('quality_grade')}</label>
          <div class="chip-row">
            ${['all','A','B','C'].map(g => `<button class="chip ${f.grade===g?'active':''}" onclick="setMarketFilter('grade','${g}')">${g==='all'?(lang==='hi'?'सभी':'All'):g}</button>`).join('')}
          </div>
        </div>
        <div class="field-group">
          <label>${t('sort_by')}</label>
          <select class="field-input" onchange="setMarketFilter('sort', this.value)">
            <option value="newest" ${f.sort==='newest'?'selected':''}>${t('sort_newest')}</option>
            <option value="price_low" ${f.sort==='price_low'?'selected':''}>${t('sort_price_low')}</option>
            <option value="price_high" ${f.sort==='price_high'?'selected':''}>${t('sort_price_high')}</option>
            <option value="grade" ${f.sort==='grade'?'selected':''}>${t('sort_grade')}</option>
          </select>
        </div>
        <button class="clear-filters" onclick="clearMarketFilters()">${t('clear_filters')}</button>
      </aside>
      <div>
        <div class="results-bar">
          <div class="results-count">${t('results_showing')} ${list.length} ${t('results_of')} ${allProduce.length} ${t('results_listings')}</div>
        </div>
        ${window.state.produceError ? `<div class="empty-state" role="alert">${window.state.produceError}</div>` : window.state.produceLoading ? `<div class="empty-state">Loading current listings…</div>` : list.length
          ? `<div class="market-grid">${list.map(p => produceCardHTML(p)).join('')}</div>`
          : `<div class="empty-state"><h3>${t('no_results_h')}</h3><p>${t('no_results_p')}</p></div>`}
      </div>
    </div>
  </div>`;
}
