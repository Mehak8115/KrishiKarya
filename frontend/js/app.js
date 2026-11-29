import { headerHTML } from './components/header.js';
import { footerHTML } from './components/footer.js';
import { loginModalHTML, searchOverlayHTML, apiLogin, apiRegister } from './components/modal.js';
import { showToast } from './components/toast.js';
import { homeView } from './views/home.js?v=20261129-lp15';
import { marketplaceView } from './views/marketplace.js?v=20261129-lp15';
import { aiToolView, processFile } from './views/ai-tool.js';
import { cartView } from './views/cart.js';
import { howItWorksView } from './views/how-it-works.js';
import { aboutView } from './views/about.js';
import { contactView } from './views/contact.js';
import { notFoundView } from './views/not-found.js';
import { demandForecastView, loadDemandForecast } from './views/demand-forecast.js';
import { farmerMatchView, loadFarmerMatch } from './views/farmer-match.js';
import { t } from './i18n.js';

const API = 'http://localhost:6002/api/v1';

/* =========================================================
   Global State
   ========================================================= */
window.state = {
  page: 'home',
  lang: localStorage.getItem('kk_lang') || 'en',
  mobileNavOpen: false,
  loginOpen: false,
  loginTab: 'farmer',
  authMode: 'login',          // 'login' | 'register'
  searchOpen: false,

  // Auth
  user: JSON.parse(localStorage.getItem('kk_user') || 'null'),
  token: localStorage.getItem('kk_token') || null,

  cart: JSON.parse(localStorage.getItem('kk_cart') || '[]'),
  produceListings: [],
  produceLoading: false,
  produceError: null,
  produceLoaded: false,
  checkoutLoading: false,
  checkoutError: null,
  marketFilters: { q:'', category:'all', location:'all', grade:'all', sort:'newest' },

  aiCurrent:  { disease:null, ripeness:null, quality:null },
  aiLoading:  { disease:false, ripeness:false, quality:false },
  aiHistory:  { disease:[], ripeness:[], quality:[] },

  // Demand forecast
  demandProduce: 'tomato',
  demandCity: 'Delhi',
  demandDays: 7,
  demandLoading: false,
  demandData: null,
  demandError: null,

  // Farmer match
  matchFilters: { produce:'tomato', qty:500, grade:'B', location:'all' },
  matchLoading: false,
  matchResult:  null,
  matchError:   null,
};

function saveCart()  { localStorage.setItem('kk_cart',  JSON.stringify(window.state.cart)); }

async function loadProduceListings() {
  window.state.produceLoading = true;
  window.state.produceError = null;
  try {
    const response = await fetch(`${API}/produce?limit=200`);
    if (!response.ok) throw new Error(`Could not load produce listings (HTTP ${response.status})`);
    const rows = await response.json();

    // Map all rows
    const all = rows.map(row => ({
      id: row.id,
      name: { en: row.name_en, hi: row.name_hi || row.name_en },
      icon: row.icon || 'leaf',
      category: row.category,
      farmer: 'Farm partner',
      farmerId: row.farmer_id,
      location: row.location,
      grade: row.grade,
      price: Number(row.price),
      unit: row.unit,
      stockKg: Number(row.stock_kg),
      listedAt: row.listed_at,
    }));

    // Deduplicate: keep one entry per produce name (prefer Grade A, then highest stock)
    const seen = new Map();
    all.forEach(p => {
      const key = p.name.en.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, p);
      } else {
        const existing = seen.get(key);
        // Prefer Grade A > B > C, then higher stock
        const gradeScore = g => ({ A:3, B:2, C:1 }[g] || 0);
        if (gradeScore(p.grade) > gradeScore(existing.grade) ||
           (p.grade === existing.grade && p.stockKg > existing.stockKg)) {
          seen.set(key, p);
        }
      }
    });

    window.state.produceListings = [...seen.values()];
    window.state.produceLoaded = true;
    window.state.cart = window.state.cart.filter(item =>
      window.state.produceListings.some(produce => produce.id === item.id)
    );
    saveCart();
  } catch (error) {
    window.state.produceError = error.message;
  } finally {
    window.state.produceLoading = false;
  }
}
function saveAuth()  {
  if (window.state.token) {
    localStorage.setItem('kk_token', window.state.token);
    localStorage.setItem('kk_user',  JSON.stringify(window.state.user));
  } else {
    localStorage.removeItem('kk_token');
    localStorage.removeItem('kk_user');
  }
}

/* =========================================================
   Render
   ========================================================= */
function getViewHTML(page) {
  if (page === 'home')             return homeView();
  if (page === 'marketplace')      return marketplaceView();
  if (page === 'ai-disease')       return aiToolView('disease');
  if (page === 'ai-ripeness')      return aiToolView('ripeness');
  if (page === 'ai-quality')       return aiToolView('quality');
  if (page === 'cart')             return cartView();
  if (page === 'how-it-works')     return howItWorksView();
  if (page === 'about')            return aboutView();
  if (page === 'contact')          return contactView();
  if (page === 'demand-forecast')  return demandForecastView();
  if (page === 'farmer-match')     return farmerMatchView();
  return notFoundView();
}

export function render() {
  const root = document.getElementById('app-root');
  if (!root) return;
  const s = window.state;
  document.documentElement.lang = s.lang;
  document.body.classList.toggle('lang-hi', s.lang === 'hi');

  root.innerHTML =
    headerHTML() +
    `<main>${getViewHTML(s.page)}</main>` +
    footerHTML() +
    loginModalHTML() +
    searchOverlayHTML();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}
window.render = render;

/* =========================================================
   Router
   ========================================================= */
const ROUTE_MAP = {
  '/home':            'home',
  '/marketplace':     'marketplace',
  '/ai-disease':      'ai-disease',
  '/ai-ripeness':     'ai-ripeness',
  '/ai-quality':      'ai-quality',
  '/cart':            'cart',
  '/how-it-works':    'how-it-works',
  '/about':           'about',
  '/contact':         'contact',
  '/demand-forecast': 'demand-forecast',
  '/farmer-match':    'farmer-match',
};

function routeFromHash() {
  const hash = location.hash.replace('#', '');
  return ROUTE_MAP[hash] || 'home';
}

window.go = function(page) {
  window.state.page = page;
  window.state.mobileNavOpen = false;
  history.pushState(null, '', '#/' + page);
  if ((page === 'marketplace' || page === 'home') && !window.state.produceLoaded && !window.state.produceLoading) {
    loadProduceListings().then(render);
  }
  // Auto-load demand data on first visit
  if (page === 'demand-forecast' && !window.state.demandData && !window.state.demandLoading) {
    loadDemandForecast(window.state.demandProduce);
    return;
  }
  render();
};

window.addEventListener('popstate', () => {
  window.state.page = routeFromHash();
  render();
});

/* =========================================================
   Header actions
   ========================================================= */
window.toggleLang = function() {
  window.state.lang = window.state.lang === 'en' ? 'hi' : 'en';
  localStorage.setItem('kk_lang', window.state.lang);
  render();
};
window.toggleMobileNav = function() { window.state.mobileNavOpen = !window.state.mobileNavOpen; render(); };
window.toggleMobileSub = function() {
  const el = document.getElementById('mobileSub');
  if (el) el.style.display = el.style.display === 'none' ? 'flex' : 'none';
};
window.toggleAiDropdown = function(e) {
  e.stopPropagation();
  document.getElementById('aiDropdown')?.classList.toggle('open');
};
document.addEventListener('click', () => document.getElementById('aiDropdown')?.classList.remove('open'));

window.openSearch = function() {
  window.state.searchOpen = true;
  render();
  setTimeout(() => document.getElementById('searchInput')?.focus(), 30);
};
window.closeSearch  = function() { window.state.searchOpen = false; render(); };
window.handleSearchBgClick = function(e) { if (e.target === e.currentTarget) window.closeSearch(); };
window.submitSearch = function(e) {
  e.preventDefault();
  const val = document.getElementById('searchInput')?.value.trim() || '';
  window.closeSearch();
  window.state.marketFilters.q = val;
  go('marketplace');
};

/* =========================================================
   Auth modal actions
   ========================================================= */
window.openLogin  = function() { window.state.loginOpen = true; window.state.authMode = 'login'; render(); };
window.closeLogin = function() { window.state.loginOpen = false; render(); };
window.handleModalBgClick = function(e) { if (e.target === e.currentTarget) window.closeLogin(); };
window.setLoginTab  = function(tab)  { window.state.loginTab  = tab;  render(); };
window.setAuthMode  = function(mode) { window.state.authMode  = mode; render(); };

function _setAuthError(msg) {
  const el = document.getElementById('auth-error');
  if (!el) return;
  el.textContent = msg;
  el.style.display = msg ? 'block' : 'none';
}
function _setAuthLoading(loading) {
  const btn = document.getElementById('auth-submit-btn');
  if (btn) { btn.disabled = loading; btn.textContent = loading ? 'Please wait…' : (window.state.authMode === 'login' ? t('login_btn') : 'Create account'); }
}

window.submitLogin = async function(e) {
  e.preventDefault();
  const email    = document.getElementById('auth-email')?.value.trim();
  const password = document.getElementById('auth-password')?.value;
  if (!email || !password) return;

  _setAuthError('');
  _setAuthLoading(true);
  try {
    const data = await apiLogin(email, password);
const payload = JSON.parse(atob(data.access_token.split('.')[1]));

// Verify that the selected login role matches the registered account role.
const selectedRole = window.state.loginTab || 'farmer';
const accountRole = payload.role;

if (accountRole !== selectedRole && accountRole !== 'admin') {
    throw new Error(
        `This email is registered as ${accountRole}. ` +
        `Please select ${accountRole}, or register a separate ` +
        `${selectedRole} account using another email.`
    );
}
    window.state.token = data.access_token;
    window.state.user  = { id: payload.sub, role: payload.role, name: payload.name || email };
    saveAuth();
    window.closeLogin();
    showToast(`Welcome back, ${window.state.user.name || email}!`);
    // Redirect to dashboard
    setTimeout(() => { window.location.href = 'dashboard/index.html'; }, 500);
  } catch (err) {
    _setAuthError(err.message);
    _setAuthLoading(false);
  }
};

window.submitRegister = async function(e) {
  e.preventDefault();
  const name     = document.getElementById('reg-name')?.value.trim();
  const email    = document.getElementById('reg-email')?.value.trim();
  const password = document.getElementById('reg-password')?.value;
  const role     = window.state.loginTab;

  if (!name || !email || !password) return;
  _setAuthError('');
  _setAuthLoading(true);
  try {
    await apiRegister(email, password, name, role);
    const data    = await apiLogin(email, password);
    const payload = JSON.parse(atob(data.access_token.split('.')[1]));
    window.state.token = data.access_token;
    window.state.user  = { id: payload.sub, role: payload.role, name: name };
    saveAuth();
    window.closeLogin();
    showToast(`Welcome to Krishi Karya, ${name}!`);
    // Redirect to dashboard
    setTimeout(() => { window.location.href = 'dashboard/index.html'; }, 500);
  } catch (err) {
    _setAuthError(err.message);
    _setAuthLoading(false);
  }
};

window.logout = function() {
  window.state.token = null;
  window.state.user  = null;
  saveAuth();
  showToast('Logged out successfully');
  render();
};

/* =========================================================
   Cart actions
   ========================================================= */
window.addToCart = function(id) {
  const produce = window.state.produceListings.find(item => item.id === id);
  if (!produce || produce.stockKg <= 0) {
    showToast('This listing is no longer available.');
    return;
  }
  const existing = window.state.cart.find(c => c.id === id);
  if (existing) existing.qty = Math.min(produce.stockKg, existing.qty + 1);
  else window.state.cart.push({ id, qty: 1 });
  saveCart();
  showToast(t('toast_added_cart'));
  render();
};
window.removeFromCart = function(id) {
  window.state.cart = window.state.cart.filter(c => c.id !== id);
  saveCart();
  showToast(t('toast_removed_cart'));
  render();
};
window.changeQty = function(id, delta) {
  const item = window.state.cart.find(c => c.id === id);
  if (!item) return;
  const produce = window.state.produceListings.find(row => row.id === id);
  if (!produce) return;
  item.qty = Math.min(produce.stockKg, Math.max(1, item.qty + delta));
  saveCart();
  render();
};
window.checkout = async function() {
  if (!window.state.token || !window.state.user) {
    window.state.checkoutError = 'Sign in as a retailer to place an order.';
    window.openLogin();
    return;
  }
  if (window.state.user.role !== 'retailer') {
    window.state.checkoutError = 'Only retailer accounts can place orders.';
    render();
    return;
  }
  const deliveryAddress = document.getElementById('delivery-address')?.value.trim();
  if (!deliveryAddress) {
    window.state.checkoutError = 'Enter a delivery address.';
    render();
    return;
  }
  let items;
  try {
    items = window.state.cart.map(item => {
      const produce = window.state.produceListings.find(row => row.id === item.id);
      if (!produce || item.qty > produce.stockKg) {
        throw new Error('A cart listing has insufficient current stock.');
      }
      return { produce_id: item.id, quantity: item.qty };
    });
  } catch (error) {
    window.state.checkoutError = error.message;
    render();
    return;
  }
  window.state.checkoutLoading = true;
  window.state.checkoutError = null;
  render();
  try {
    const response = await fetch(`${API}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${window.state.token}`,
      },
      body: JSON.stringify({ items, delivery_address: deliveryAddress }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.detail || `Order failed (HTTP ${response.status})`);
    window.state.cart = [];
    saveCart();
    await loadProduceListings();
    showToast(`Order placed. Reference: ${String(body.id).slice(-8)}`);
  } catch (error) {
    window.state.checkoutError = error.message;
  } finally {
    window.state.checkoutLoading = false;
    render();
  }
};

/* =========================================================
   Marketplace filters
   ========================================================= */
window.setMarketFilter = function(key, val) {
  window.state.marketFilters[key] = val;
  const root = document.getElementById('app-root');
  if (root) {
    const s = window.state;
    root.innerHTML =
      headerHTML() + `<main>${getViewHTML(s.page)}</main>` + footerHTML() + loginModalHTML() + searchOverlayHTML();
  }
};
window.clearMarketFilters = function() {
  window.state.marketFilters = { q:'', category:'all', location:'all', grade:'all', sort:'newest' };
  render();
};

/* =========================================================
   AI Tool actions
   ========================================================= */
window.handleFileInput = function(e, tool) { processFile(e.target.files[0], tool); };
window.handleDrop = function(e, tool) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag');
  processFile(e.dataTransfer.files[0], tool);
};
window.selectHistory = function(tool, id) {
  const entry = window.state.aiHistory[tool].find(h => h.id === id);
  if (entry) { window.state.aiCurrent[tool] = entry; render(); }
};

/* =========================================================
   Global helpers
   ========================================================= */
/* =========================================================
   Demand Forecast actions
   ========================================================= */
window.selectDemandProduce = function(produce) {
  window.state.demandProduce = produce;
  window.state.demandData    = null;
  window.state.demandError   = null;
  loadDemandForecast(produce, window.state.demandCity, window.state.demandDays);
};
window.selectDemandCity = function(city) {
  window.state.demandCity = city;
  loadDemandForecast(window.state.demandProduce, city, window.state.demandDays);
};
window.selectDemandDays = function(days) {
  window.state.demandDays = Number(days);
  loadDemandForecast(window.state.demandProduce, window.state.demandCity, window.state.demandDays);
};

/* =========================================================
   Farmer Match actions
   ========================================================= */
window.updateMatchFilter = function(key, val) {
  window.state.matchFilters[key] = key === 'qty' ? parseFloat(val) || 100 : val;
};

window.runFarmerMatch = function() {
  const f = window.state.matchFilters;
  loadFarmerMatch(f.produce, f.qty, f.grade, f.location);
};
window.showToastGlobal = showToast;

/* =========================================================
   Boot
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  window.state.page = routeFromHash();
  loadProduceListings().then(render);
});
