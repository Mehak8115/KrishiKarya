import { ic } from '../icons.js';
import { t } from '../i18n.js';
import { produceCardHTML } from './marketplace.js';

function heroSVG() {
  return `<svg viewBox="0 0 1240 520" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="1" y2="0.3">
        <stop offset="0%" stop-color="#0f2a12"/>
        <stop offset="55%" stop-color="#2f5f2e"/>
        <stop offset="100%" stop-color="#e8b95a"/>
      </linearGradient>
      <radialGradient id="sun" cx="85%" cy="30%" r="45%">
        <stop offset="0%" stop-color="#ffe6a8" stop-opacity="0.9"/>
        <stop offset="100%" stop-color="#ffe6a8" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1240" height="520" fill="url(#sky)"/>
    <circle cx="1054" cy="150" r="260" fill="url(#sun)"/>
    <g opacity="0.5" fill="#0f2a12">
      <path d="M0 340 Q 150 300 320 335 T 640 330 T 960 345 T 1240 320 V520 H0 Z"/>
    </g>
    <g opacity="0.65" fill="#1c3d1c">
      <path d="M0 380 Q 180 350 380 380 T 760 375 T 1240 380 V520 H0 Z"/>
    </g>
    <g stroke="#defac0" stroke-width="2" opacity="0.35">
      ${Array.from({length:26}).map((_,i) => {
        const x = i*50 - 10;
        return `<path d="M${x} 520 C ${x-6} 470, ${x+10} 440, ${x-2} 400" fill="none"/>`;
      }).join('')}
    </g>
    <g transform="translate(70,250)" opacity="0.92">
      <ellipse cx="70" cy="255" rx="80" ry="14" fill="#0b1c0b" opacity="0.3"/>
      <path d="M70 60 C40 60 30 90 34 120 L44 240 L96 240 L106 120 C110 90 100 60 70 60 Z" fill="#eef0e6"/>
      <path d="M40 100 Q70 130 100 100 L96 240 L44 240 Z" fill="#dfe3d2"/>
      <circle cx="70" cy="34" r="30" fill="#e8c9a0"/>
      <path d="M36 26 Q70 -6 104 26 Q104 6 70 2 Q36 6 36 26 Z" fill="#f4efe1"/>
      <rect x="20" y="150" width="34" height="46" rx="8" fill="#dcae54" opacity="0.9"/>
    </g>
  </svg>`;
}

export function homeView() {
  return `
  <section class="hero">
    <div class="hero-bg">${heroSVG()}</div>
    <div class="hero-scrim"></div>
    <div class="hero-inner">
      <div class="hero-badge">${ic('sparkle')} ${t('hero_badge')}</div>
      <h1>${t('hero_h1')}</h1>
      <p class="lede">${t('hero_lede')}</p>
      <div class="hero-ctas">
        <button class="btn btn-amber" onclick="go('marketplace')">${t('hero_cta1')} ${ic('arrowRight')}</button>
        <button class="btn" style="background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.5);" onclick="go('ai-quality')">${t('hero_cta2')}</button>
      </div>
    </div>
  </section>

  <div class="feature-strip-wrap">
    <div class="container">
      <div class="feature-strip">
        <div class="feature-item">
          <div class="feature-icon">${ic('people')}</div>
          <h4>${t('feat1_h')}</h4><p>${t('feat1_p')}</p>
        </div>
        <div class="feature-item">
          <div class="feature-icon">${ic('truck')}</div>
          <h4>${t('feat2_h')}</h4><p>${t('feat2_p')}</p>
        </div>
        <div class="feature-item">
          <div class="feature-icon">${ic('shield')}</div>
          <h4>${t('feat3_h')}</h4><p>${t('feat3_p')}</p>
        </div>
        <div class="feature-item">
          <div class="feature-icon">${ic('sparkle')}</div>
          <h4>${t('feat4_h')}</h4><p>${t('feat4_p')}</p>
        </div>
      </div>
    </div>
  </div>

  <section class="section">
    <div class="container">
      <div class="section-head">
        <div><h2>${t('fresh_h')}</h2><p>${t('fresh_p')}</p></div>
        <a class="view-all" href="#" onclick="event.preventDefault();go('marketplace')">${t('view_all')} ${ic('arrowRight')}</a>
      </div>
      <div class="grid-4">
        ${(window.state.produceListings || []).slice(0,4).map(p => produceCardHTML(p)).join('')}
      </div>
    </div>
  </section>

  <section class="section alt">
    <div class="container">
      <div class="section-head">
        <div><h2>${t('tools_h')}</h2><p>${t('tools_p')}</p></div>
      </div>
      <div class="grid-3">
        <div class="tool-card">
          <div class="circle-icon">${ic('bug')}</div>
          <h3>${t('ai_disease')}</h3>
          <p>${t('tool_disease_d')}</p>
          <button class="link-arrow" onclick="go('ai-disease')">${t('upload_image')} ${ic('arrowRight')}</button>
        </div>
        <div class="tool-card">
          <div class="circle-icon">${ic('sparkle')}</div>
          <h3>${t('ai_ripeness')}</h3>
          <p>${t('tool_ripeness_d')}</p>
          <button class="link-arrow" onclick="go('ai-ripeness')">${t('upload_image')} ${ic('arrowRight')}</button>
        </div>
        <div class="tool-card">
          <div class="circle-icon">${ic('scan')}</div>
          <h3>${t('ai_quality')}</h3>
          <p>${t('tool_quality_d')}</p>
          <button class="link-arrow" onclick="go('ai-quality')">${t('upload_image')} ${ic('arrowRight')}</button>
        </div>
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="container">
      <div class="section-head">
        <div><h2>More Tools</h2><p>Data-driven tools to optimise supply and procurement decisions.</p></div>
      </div>
      <div class="grid-3">
        <div class="tool-card">
          <div class="circle-icon">${ic('sparkle')}</div>
          <h3>Demand Forecasting</h3>
          <p>Predict future produce demand to plan procurement and manage inventory better.</p>
          <button class="link-arrow" onclick="go('demand-forecast')">View forecast ${ic('arrowRight')}</button>
        </div>
        <div class="tool-card">
          <div class="circle-icon">${ic('people')}</div>
          <h3>Farmer–Retailer Matching</h3>
          <p>Find the best-matched farmers for your produce needs based on quantity, grade and location.</p>
          <button class="link-arrow" onclick="go('farmer-match')">Find matches ${ic('arrowRight')}</button>
        </div>
        <div class="tool-card">
          <div class="circle-icon">${ic('truck')}</div>
          <h3>Pan-India Logistics</h3>
          <p>Cold-chain and last-mile delivery tracked from farm gate to store. Coming soon.</p>
          <button class="link-arrow" onclick="go('how-it-works')">Learn more ${ic('arrowRight')}</button>
        </div>
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="container">
      <div class="dual-cta">
        <div class="dual-cta-card farmer">
          <h3>${t('cta_farmer_h')}</h3>
          <p>${t('cta_farmer_p')}</p>
          <button class="btn" onclick="go('ai-quality')">${t('cta_farmer_btn')}</button>
        </div>
        <div class="dual-cta-card retailer">
          <h3>${t('cta_retailer_h')}</h3>
          <p>${t('cta_retailer_p')}</p>
          <button class="btn" onclick="go('marketplace')">${t('cta_retailer_btn')}</button>
        </div>
      </div>
    </div>
  </section>`;
}
