import { ic } from '../icons.js';
import { t } from '../i18n.js';

const API = 'http://localhost:6002/api/v1';

export function loginModalHTML() {
  const state = window.state;
  if (!state.loginOpen) return '';
  const tab      = state.loginTab  || 'farmer';
  const authMode = state.authMode  || 'login';   // 'login' | 'register'

  const loginForm = `
    <form onsubmit="submitLogin(event)" id="loginForm">
      <div class="form-row">
        <label>${t('login_email')}</label>
        <input id="auth-email" type="email" required placeholder="you@example.com" autocomplete="email">
      </div>
      <div class="form-row">
        <label>${t('login_password')}</label>
        <input id="auth-password" type="password" required placeholder="••••••••" autocomplete="current-password">
      </div>
      <div id="auth-error" style="color:var(--danger);font-size:.82rem;margin-bottom:8px;display:none;"></div>
      <button class="btn btn-primary" style="width:100%;margin-top:4px;" type="submit" id="auth-submit-btn">
        ${t('login_btn')}
      </button>
    </form>
    <p style="font-size:.82rem;color:var(--ink-muted);text-align:center;margin-top:14px;">
      Don't have an account? 
      <button onclick="setAuthMode('register')" style="background:none;border:none;color:var(--leaf-2);cursor:pointer;font-weight:600;">Register</button>
    </p>`;

  const registerForm = `
    <form onsubmit="submitRegister(event)" id="registerForm">
      <div class="form-row">
        <label>Full Name</label>
        <input id="reg-name" type="text" required placeholder="Your full name" autocomplete="name">
      </div>
      <div class="form-row">
        <label>${t('login_email')}</label>
        <input id="reg-email" type="email" required placeholder="you@example.com" autocomplete="email">
      </div>
      <div class="form-row">
        <label>${t('login_password')} <span style="font-size:.75rem;color:var(--ink-muted)">(min 8 chars)</span></label>
        <input id="reg-password" type="password" required placeholder="••••••••" minlength="8" autocomplete="new-password">
      </div>
      <div id="auth-error" style="color:var(--danger);font-size:.82rem;margin-bottom:8px;display:none;"></div>
      <button class="btn btn-primary" style="width:100%;margin-top:4px;" type="submit" id="auth-submit-btn">
        Create account
      </button>
    </form>
    <p style="font-size:.82rem;color:var(--ink-muted);text-align:center;margin-top:14px;">
      Already have an account?
      <button onclick="setAuthMode('login')" style="background:none;border:none;color:var(--leaf-2);cursor:pointer;font-weight:600;">Log in</button>
    </p>`;

  return `
  <div class="modal-overlay open" id="loginModal" onclick="handleModalBgClick(event)">
    <div class="modal-box" role="dialog" aria-modal="true" aria-label="${authMode === 'login' ? t('login_title') : 'Register'}">
      <button class="modal-close" onclick="closeLogin()" aria-label="Close">${ic('close')}</button>
      <h3>${authMode === 'login' ? t('login_title') : 'Create an account'}</h3>
      <p class="sub">${authMode === 'login' ? t('login_sub') : 'Join as a farmer or retailer.'}</p>
      <div class="modal-tabs">
        <button class="${tab==='farmer'?'active':''}" onclick="setLoginTab('farmer')">${t('login_tab1')}</button>
        <button class="${tab==='retailer'?'active':''}" onclick="setLoginTab('retailer')">${t('login_tab2')}</button>
      </div>
      ${authMode === 'login' ? loginForm : registerForm}
    </div>
  </div>`;
}

export function searchOverlayHTML() {
  const state = window.state;
  if (!state.searchOpen) return '';
  return `
  <div class="search-overlay open" id="searchOverlay" onclick="handleSearchBgClick(event)">
    <div class="search-box">
      <form onsubmit="submitSearch(event)">
        <input id="searchInput" type="text" placeholder="${t('search_placeholder')}" autocomplete="off" aria-label="Search">
      </form>
    </div>
  </div>`;
}

/* ── Auth API helpers (called from app.js) ── */
export async function apiLogin(email, password) {
  const form = new URLSearchParams();
  form.append('username', email);
  form.append('password', password);
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Login failed');
  }
  return res.json();   // { access_token, token_type }
}

export async function apiRegister(email, password, full_name, role) {
  const res = await fetch(`${API}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, full_name, role }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Registration failed');
  }
  return res.json();   // UserOut
}
