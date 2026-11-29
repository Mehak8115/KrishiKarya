import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';
import { translateProduce } from '../../translations.js?v=20261129-admin28';

const PRODUCE_LIST = [
  'tomato','onion','potato','wheat','rice','mango','banana','carrot','cauliflower','cabbage',
  'spinach','corn','sugarcane','turmeric','ginger','grapes','apple','orange','peas','garlic',
];
const CITIES = ['Delhi','Mumbai','Bengaluru','Chennai','Kolkata','Hyderabad','Pune','Jaipur','Lucknow','Ahmedabad'];

export async function retailerDemandView() {
  const sel     = window.kkState.demandProduce || 'tomato';
  const city    = window.kkState.demandCity || 'Delhi';
  const days    = Number(window.kkState.demandDays || 7);
  const loading = window.kkState.demandLoading;
  const data    = window.kkState.demandData;
  const error   = window.kkState.demandError;

  const lang    = window.kkState?.lang || 'en';
  const chipRow = PRODUCE_LIST.map(p =>
    `<button class="kk-btn sm ${sel===p?'primary':'secondary'}"
      style="text-transform:capitalize;" onclick="kkSelectDemand('${p}')">${translateProduce(p, lang) || p}</button>`
  ).join('');
  const totalForecast = data?.forecast.reduce((sum, point) => sum + (point.forecast || 0), 0) || 0;

  let content = '';
  if (loading) {
    content = `<div class="kk-spinner-wrap"><div class="kk-spinner"></div></div>`;
  } else if (error) {
    content = `<div class="kk-error-box">⚠ ${error}<br><small>Confirm the forecast model has been trained and the API is available on port 6002.</small></div>`;
  } else if (data) {
    const trendColor = data.trend === 'up' ? 'var(--kk-success)' : data.trend === 'down' ? 'var(--kk-danger)' : 'var(--kk-warn)';
    const trendIcon  = data.trend === 'up' ? '↑' : data.trend === 'down' ? '↓' : '→';

    const chartData = [
      ...data.history.slice(-14).map(h => ({ label: h.date?.slice(5), value: h.actual || 0 })),
      ...data.forecast.map(f => ({ label: f.date?.slice(5), value: 0, forecast: f.forecast || 0 })),
    ];

    const tableRows = [...data.history.slice(-7), ...data.forecast].map(row => `
      <tr>
        <td>${row.date}</td>
        <td style="text-align:right;">${row.actual != null ? Number(row.actual).toLocaleString(undefined,{maximumFractionDigits:0}) : '—'}</td>
        <td style="text-align:right;color:var(--kk-green-fresh);font-weight:${row.forecast?'600':'400'}">${row.forecast != null ? Number(row.forecast).toLocaleString(undefined,{maximumFractionDigits:0}) : '—'}</td>
        <td><span class="kk-badge ${row.forecast?'active':'confirmed'}">${row.forecast?'Forecast':'Reference'}</span></td>
      </tr>`).join('');

    content = `
    <div class="kk-cards-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:20px;">
      <div class="kk-stat-card">
        <div class="card-top"><div class="card-icon green">📈</div></div>
        <div class="card-value" style="color:${trendColor};font-size:1.6rem;">${trendIcon} ${Math.abs(data.trend_pct)}%</div>
        <div class="card-label">${days}-Day Trend</div>
      </div>
      <div class="kk-stat-card">
        <div class="card-top"><div class="card-icon gold">📦</div></div>
        <div class="card-value" style="font-size:1.5rem;">${Math.round(totalForecast).toLocaleString()}</div>
        <div class="card-label">Total next ${days} days (${data.unit})</div>
      </div>
      <div class="kk-stat-card">
        <div class="card-top"><div class="card-icon blue">📅</div></div>
        <div class="card-value" style="font-size:1.5rem;">${data.forecast[0]?.forecast != null ? Math.round(data.forecast[0].forecast).toLocaleString() : '—'}</div>
        <div class="card-label">Tomorrow (${data.unit})</div>
      </div>
    </div>
    <div class="kk-rec-box kk-mb">💡 <strong>AI Insight:</strong> ${data.insight}</div>
    <div class="kk-panel kk-mb">
      <div class="kk-panel-header" style="display:flex;align-items:center;justify-content:space-between;">
        <h2 style="margin:0;">📊 ${data.produce} — History &amp; Forecast (${data.unit})</h2>
        <div style="display:flex;gap:12px;font-size:.78rem;color:var(--kk-muted);">
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#1B5E20;margin-right:4px;"></span>Historical</span>
          <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#4caf50;margin-right:4px;"></span>Forecast</span>
        </div>
      </div>
      <div class="kk-panel-body" style="overflow-x:auto;padding:16px;">
        ${renderDashboardBarChart(data)}
      </div>
    </div>
    <div class="kk-panel">
      <div class="kk-panel-header"><h2>📋 Data Table — Last 7 Days + Forecast</h2></div>
      <div class="kk-panel-body" style="padding:0;">
        <div class="kk-table-wrap" style="max-height:320px;overflow-y:auto;">
          <table class="kk-table">
            <thead style="position:sticky;top:0;z-index:1;"><tr>
              <th>Date</th><th style="text-align:right">Reference (${data.unit})</th>
              <th style="text-align:right">Forecast (${data.unit})</th><th>Type</th>
            </tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      </div>
    </div>`;
  } else {
    content = `<div class="kk-empty"><div class="empty-icon">📊</div>
      <h3>Select a produce above</h3><p>Click a produce chip to load its demand forecast.</p></div>`;
  }

  return `
  <div class="kk-page-header">
    <h1>📊 ${dt('demandForecast')}</h1>
    <p>Daily demand forecasts for selected crops and markets.</p>
  </div>
  <div style="overflow-x:auto;white-space:nowrap;margin-bottom:24px;padding-bottom:4px;">
    <div style="display:inline-flex;gap:8px;">${chipRow}</div>
  </div>
  <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:20px;align-items:end;">
    <label>Market / city
      <select class="kk-select" onchange="kkUpdateDemandCity(this.value)">
        ${CITIES.map(value => `<option value="${value}" ${city===value?'selected':''}>${value}</option>`).join('')}
      </select>
    </label>
    <label>Forecast duration
      <select class="kk-select" onchange="kkUpdateDemandDays(this.value)">
        ${[7,14].map(value => `<option value="${value}" ${days===value?'selected':''}>${value} days</option>`).join('')}
      </select>
    </label>
  </div>
  ${content}`;
}

function renderDashboardBarChart(data) {
  const all    = [...data.history, ...data.forecast];
  const vals   = all.map(p => p.actual ?? p.forecast ?? 0);
  const maxV   = Math.max(...vals) * 1.08 || 1;
  const minV   = Math.min(...vals) * 0.94;
  const range  = maxV - minV || 1;

  const BAR_W = 16, GAP = 4, H = 200;
  const padL = 60, padR = 12, padT = 12, padB = 44;
  const plotH = H - padT - padB;
  const W     = padL + all.length * (BAR_W + GAP) - GAP + padR;

  const xOf  = i => padL + i * (BAR_W + GAP);
  const barH = v => Math.max(2, Math.round(((v - minV) / range) * plotH));
  const yOf  = v => padT + plotH - barH(v);

  const grid = Array.from({length: 5}, (_, i) => {
    const v   = minV + (range / 4) * i;
    const y   = padT + plotH - ((v - minV) / range) * plotH;
    const lbl = v >= 1000 ? `${(v/1000).toFixed(1)}k` : Math.round(v).toString();
    return `<line x1="${padL}" y1="${y}" x2="${W-padR}" y2="${y}" stroke="#e5e5e5" stroke-width="1" stroke-dasharray="${i===0?'0':'3,3'}"/>
            <text x="${padL-5}" y="${y+4}" text-anchor="end" font-size="9.5" fill="#aaa">${lbl}</text>`;
  }).join('');

  const firstFIdx = all.findIndex(p => !!p.forecast);
  const fcastZone = firstFIdx >= 0
    ? `<rect x="${xOf(firstFIdx)}" y="${padT}" width="${W-padR-xOf(firstFIdx)}" height="${plotH}" fill="#f0faf3" opacity=".5"/>`
    : '';

  const every = all.length > 20 ? 5 : all.length > 10 ? 2 : 1;
  const bars = all.map((p, i) => {
    const v = p.actual ?? p.forecast ?? 0;
    const isFc = !!p.forecast;
    return `
      <rect x="${xOf(i)}" y="${yOf(v)}" width="${BAR_W}" height="${barH(v)}"
            fill="${isFc ? '#4caf50' : '#1B5E20'}" opacity="${isFc ? '.8' : '1'}" rx="2">
        <title>${p.date}: ${Math.round(v).toLocaleString()} ${data.unit}</title>
      </rect>
      ${i % every === 0 || i === all.length-1 ? `
      <text x="${xOf(i)+BAR_W/2}" y="${H-padB+13}" text-anchor="middle" font-size="9"
            fill="${isFc?'#4caf50':'#999'}" transform="rotate(-40,${xOf(i)+BAR_W/2},${H-padB+13})">${p.date.slice(5)}</text>` : ''}`;
  }).join('');

  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;min-width:${W}px;">
    ${grid}${fcastZone}
    <line x1="${padL}" y1="${padT+plotH}" x2="${W-padR}" y2="${padT+plotH}" stroke="#ccc" stroke-width="1"/>
    ${bars}
    ${firstFIdx>=0?`<text x="${xOf(firstFIdx)+4}" y="${padT+11}" font-size="9.5" fill="#4caf50" font-weight="700">Forecast →</text>`:''}
  </svg>`;
}
