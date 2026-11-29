import { dt } from '../../dashboard-i18n.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';
import { renderBarChart } from '../../components/charts.js?v=20261129-admin28';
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
        <td style="text-align:right;">${row.actual ?? '—'}</td>
        <td style="text-align:right;color:var(--kk-green-fresh);font-weight:${row.forecast?'600':'400'}">${row.forecast ?? '—'}</td>
        <td><span class="kk-badge ${row.forecast?'active':'confirmed'}">${row.forecast?'Forecast':'Reference'}</span></td>
      </tr>`).join('');

    content = `
    <div class="kk-cards-grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));margin-bottom:20px;">
      <div class="kk-stat-card">
        <div class="card-top"><div class="card-icon green">📈</div></div>
        <div class="card-value" style="color:${trendColor};">${trendIcon} ${Math.abs(data.trend_pct)}%</div>
        <div class="card-label">${days}-Day Trend</div>
      </div>
      <div class="kk-stat-card">
        <div class="card-top"><div class="card-icon gold">📅</div></div>
        <div class="card-value" style="font-size:1.4rem;">${Math.round(totalForecast).toLocaleString()}</div>
        <div class="card-label">Total next ${days} days (${data.unit})</div>
      </div>
      <div class="kk-stat-card">
        <div class="card-top"><div class="card-icon blue">📊</div></div>
        <div class="card-value" style="font-size:1.4rem;">${data.forecast[0]?.forecast ?? '—'}</div>
        <div class="card-label">Tomorrow (${data.unit})</div>
      </div>
    </div>
    <div class="kk-rec-box kk-mb">${data.notice}</div>
    <div class="kk-rec-box kk-mb">💡 <strong>AI Insight:</strong> ${data.insight}</div>
    <div class="kk-panel kk-mb">
      <div class="kk-panel-header"><h2>📊 ${data.produce} — History &amp; Forecast (${data.unit})</h2></div>
      <div class="kk-panel-body">
        ${renderBarChart(chartData, {
          height: 180, color: '#1B5E20', forecastColor: '#81C784',
          showLegend: true,
          legendItems: [{ color:'#1B5E20', label:'Reference' }, { color:'#81C784', label:'Forecast' }],
        })}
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
