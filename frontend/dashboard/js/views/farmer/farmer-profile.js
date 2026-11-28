import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';

export async function farmerProfileView() {
  const user = window.kkState.user;

  // Try to load existing farmer profile
  let farmer = null;
  try { farmer = await api.farmers.my(); } catch(_) {}

  const STATES = [
    'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat',
    'Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh',
    'Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab',
    'Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh',
    'Uttarakhand','West Bengal','Delhi','Jammu & Kashmir',
  ];

  return `
  <div class="kk-page-header">
    <h1>👤 ${dt('farmProfile')}</h1>
    <p>Your farm and personal details.</p>
  </div>
  <div class="kk-grid-2" style="align-items:start;">
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>Personal Information</h2></div>
      <div class="kk-panel-body">
        <div id="profile-msg"></div>
        <form onsubmit="kkSaveProfile(event)">
          <div class="kk-form-row">
            <label>${dt('fullName')}*</label>
            <input class="kk-input" id="pf-name" value="${user?.name || ''}" required>
          </div>
          <div class="kk-form-row">
            <label>${dt('email')}*</label>
            <input class="kk-input" id="pf-email" type="email" value="${user?.email || ''}" required disabled
              style="background:var(--kk-bg-alt);color:var(--kk-muted);">
            <small style="color:var(--kk-muted);font-size:.74rem;">Email cannot be changed here</small>
          </div>
          <button class="kk-btn primary" type="submit">💾 ${dt('save')}</button>
        </form>
      </div>
    </div>

    <div class="kk-panel">
      <div class="kk-panel-header"><h2>🌾 ${dt('farmDetails')}</h2></div>
      <div class="kk-panel-body">
        <div id="farm-msg"></div>
        ${farmer
          ? `<!-- Update existing profile -->
          <form onsubmit="kkSaveFarm(event)">
            <div class="kk-form-row">
              <label>Farmer Name*</label>
              <input class="kk-input" id="farm-name" value="${farmer.name}" required>
            </div>
            <div class="kk-form-row">
              <label>${dt('phone')}*</label>
              <input class="kk-input" id="farm-phone" type="tel" value="${farmer.phone}" required>
            </div>
            <div class="kk-form-row">
              <label>${dt('location')} (Village / District)*</label>
              <input class="kk-input" id="farm-loc" value="${farmer.location}" required placeholder="e.g. Nashik, Maharashtra">
            </div>
            <div class="kk-form-row">
              <label>${dt('state')}*</label>
              <select class="kk-select" id="farm-state" required>
                ${STATES.map(s => `<option value="${s}" ${farmer.state === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
            <div class="kk-form-row">
              <label>Latitude <small style="color:var(--kk-muted)">(for route map, optional)</small></label>
              <input class="kk-input" id="farm-lat" type="number" step="0.000001"
                value="${farmer.latitude || ''}" placeholder="e.g. 20.0059">
            </div>
            <div class="kk-form-row">
              <label>Longitude <small style="color:var(--kk-muted)">(for route map, optional)</small></label>
              <input class="kk-input" id="farm-lng" type="number" step="0.000001"
                value="${farmer.longitude || ''}" placeholder="e.g. 73.7797">
            </div>
            <button class="kk-btn primary" type="submit">💾 ${dt('save')}</button>
          </form>`
          : `<!-- Create new farmer profile -->
          <div class="kk-error-box kk-mb" style="font-size:.84rem;">
            ⚠ No farmer profile found. Create one below to list produce and appear in matches.
          </div>
          <form onsubmit="kkCreateFarmerProfile(event)">
            <div class="kk-form-row">
              <label>Farmer Name*</label>
              <input class="kk-input" id="farm-name" required placeholder="Your name or farm name">
            </div>
            <div class="kk-form-row">
              <label>${dt('phone')}*</label>
              <input class="kk-input" id="farm-phone" type="tel" required placeholder="+91 98765 43210">
            </div>
            <div class="kk-form-row">
              <label>${dt('location')}*</label>
              <input class="kk-input" id="farm-loc" required placeholder="Village / District">
            </div>
            <div class="kk-form-row">
              <label>${dt('state')}*</label>
              <select class="kk-select" id="farm-state" required>
                <option value="">— Select State —</option>
                ${STATES.map(s => `<option value="${s}">${s}</option>`).join('')}
              </select>
            </div>
            <div class="kk-form-row">
              <label>Latitude <small style="color:var(--kk-muted)">(optional)</small></label>
              <input class="kk-input" id="farm-lat" type="number" step="0.000001" placeholder="e.g. 20.0059">
            </div>
            <div class="kk-form-row">
              <label>Longitude <small style="color:var(--kk-muted)">(optional)</small></label>
              <input class="kk-input" id="farm-lng" type="number" step="0.000001" placeholder="e.g. 73.7797">
            </div>
            <button class="kk-btn primary" type="submit">🌾 Create Farmer Profile</button>
          </form>`}
      </div>
    </div>
  </div>

  <div class="kk-panel kk-mt" style="max-width:480px;">
    <div class="kk-panel-header"><h2>🔒 Change Password</h2></div>
    <div class="kk-panel-body">
      <div id="pwd-msg"></div>
      <form onsubmit="kkChangePassword(event)">
        <div class="kk-form-row">
          <label>${dt('newPassword')}</label>
          <input class="kk-input" id="pwd-new" type="password" minlength="8" required placeholder="At least 8 characters">
        </div>
        <div class="kk-form-row">
          <label>${dt('confirmPassword')}</label>
          <input class="kk-input" id="pwd-confirm" type="password" required>
        </div>
        <button class="kk-btn primary" type="submit">🔑 ${dt('resetPassword')}</button>
      </form>
    </div>
  </div>`;
}
