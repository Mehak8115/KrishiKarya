import { dt } from '../../dashboard-i18n.js';
import { renderTable } from '../../components/table.js';
import { gradeBadge, statusDot } from '../../components/badges.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';
import { translateProduce, translateCategory, translateUnit } from '../../translations.js?v=20261129-admin28';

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
export async function farmerListingsView() {
  let items = [];
  let error = '';
  const lang = window.kkState?.lang || 'en';
  try { items = await api.produce.my(); } catch(e) { error = e.message; }

  const columns = [
    { key:'name_en', label:dt('produce'), render: r => `
      <div style="display:flex;align-items:center;gap:10px;">
        <img src="${getImg(r.name_en)}" alt="${r.name_en}"
          style="width:40px;height:40px;border-radius:8px;object-fit:cover;flex-shrink:0;"
          onerror="this.style.display='none'">
        <strong>${translateProduce(r.name_en, lang)}</strong>
      </div>` },
    { key:'category', label:dt('category'), render: r => translateCategory(r.category, lang) },
    { key:'grade',    label:dt('grade'), render: r => gradeBadge(r.grade) },
    { key:'price',    label:dt('price'), render: r => `₹${r.price} ${translateUnit('/kg', lang)}` },
    { key:'stock_kg', label:dt('stockKg'), render: r => `${r.stock_kg} ${translateUnit('kg', lang)}` },
    { key:'location', label:dt('location') },
    { key:'is_active',label:dt('status'), render: r => statusDot(r.is_active) },
    { key:'actions',  label:dt('actions'), render: r => `
      <button class="kk-btn sm secondary" onclick="kkNav('farmer-add-produce')" title="Edit">✏️</button>
      <button class="kk-btn sm danger" style="margin-left:4px;"
        onclick="kkDeactivateProduce('${r.id}')" title="Deactivate">🗑</button>` },
  ];

  return `
  <div class="kk-page-header">
    <h1>${dt('myListings')}</h1>
    <p>Manage your active produce listings on the marketplace.</p>
  </div>
  ${error ? `<div class="kk-error-box">⚠ ${error}</div>` : ''}
  <div class="kk-panel">
    <div class="kk-panel-header">
      <h2>🌾 All Listings (${items.length})</h2>
      <button class="kk-btn primary sm" onclick="kkNav('farmer-add-produce')">➕ ${dt('addProduce')}</button>
    </div>
    <div class="kk-panel-body" style="padding:0;">
      ${renderTable({ columns, rows: items, emptyMessage: dt('noData') })}
    </div>
  </div>`;
}

export function farmerAddProduceView() {
  return `
  <div class="kk-page-header">
    <h1>➕ ${dt('addProduce')}</h1>
    <p>List a new crop on the Krishi Karya marketplace.</p>
  </div>
  <div class="kk-panel" style="max-width:680px;">
    <div class="kk-panel-header"><h2>Produce Details</h2></div>
    <div class="kk-panel-body">
      <div id="add-produce-msg"></div>
      <form onsubmit="kkAddProduce(event)">
        <div class="kk-form-grid">
          <div class="kk-form-row">
            <label>${dt('produceName')} (English)*</label>
            <input class="kk-input" id="p-name-en" required placeholder="e.g. Tomato">
          </div>
          <div class="kk-form-row">
            <label>${dt('produceName')} (हिंदी)</label>
            <input class="kk-input" id="p-name-hi" placeholder="e.g. टमाटर">
          </div>
          <div class="kk-form-row">
            <label>${dt('category')}*</label>
            <select class="kk-select" id="p-category" required>
              <option value="">-- Select --</option>
              <option value="vegetable">Vegetable</option>
              <option value="fruit">Fruit</option>
              <option value="grain">Grain</option>
              <option value="spice">Spice</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div class="kk-form-row">
            <label>${dt('grade')}*</label>
            <select class="kk-select" id="p-grade" required>
              <option value="A">A — Premium</option>
              <option value="B" selected>B — Standard</option>
              <option value="C">C — Processing</option>
            </select>
          </div>
          <div class="kk-form-row">
            <label>${dt('price')} (₹)*</label>
            <input class="kk-input" id="p-price" type="number" min="1" required placeholder="e.g. 25">
          </div>
          <div class="kk-form-row">
            <label>${dt('unit')}*</label>
            <select class="kk-select" id="p-unit" required>
              <option value="per_kg">Per kg</option>
              <option value="per_dozen">Per dozen</option>
              <option value="per_qtl">Per quintal</option>
            </select>
          </div>
          <div class="kk-form-row">
            <label>${dt('stockKg')} (kg)*</label>
            <input class="kk-input" id="p-stock" type="number" min="1" required placeholder="e.g. 500">
          </div>
          <div class="kk-form-row">
            <label>${dt('location')}*</label>
            <input class="kk-input" id="p-location" required placeholder="e.g. Nashik, Maharashtra">
          </div>
        </div>
        <button class="kk-btn primary" type="submit">➕ ${dt('addProduce')}</button>
      </form>
    </div>
  </div>`;
}
