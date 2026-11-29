import { ic } from '../icons.js';
import { t } from '../i18n.js';

const API = 'http://localhost:6002/api/v1';

const PRODUCE_LIST = [
  'tomato','onion','potato','wheat','rice','mango','banana','carrot',
  'cauliflower','cabbage','spinach','corn','sugarcane','turmeric',
  'ginger','grapes','apple','orange','peas','garlic'
];
const CITIES = [
  'Delhi','Mumbai','Bengaluru','Chennai','Kolkata',
  'Hyderabad','Pune','Jaipur','Lucknow','Ahmedabad'
];

function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

export function demandForecastView() {
  const state   = window.state;
  const sel     = state.demandProduce || 'tomato';
  const city    = state.demandCity    || 'Delhi';
  const days    = Number(state.demandDays || 7);
  const loading = state.demandLoading;
  const data    = state.demandData;
  const err     = state.demandError;

  /* ── derived values ─────────────────────────────────────────────── */
  const trend       = data?.trend ?? null;
  const trendPct    = data ? Math.abs(data.trend_pct) : 0;
  const trendUp     = trend === 'up';
  const trendDown   = trend === 'down';
  const trendColor  = trendUp ? '#1a7a3c' : trendDown ? '#c0392b' : '#8a6a00';
  const trendBg     = trendUp ? '#eaf9f0' : trendDown ? '#fdf0ef' : '#fef9ec';
  const trendArrow  = trendUp ? '↑' : trendDown ? '↓' : '→';
  const trendLabel  = trendUp ? 'Increasing' : trendDown ? 'Decreasing' : 'Stable';
  const totalFcast  = data?.forecast.reduce((s, p) => s + (p.forecast || 0), 0) ?? 0;
  const tomorrowVal = data?.forecast[0]?.forecast;

  return `
  <div class="container" style="max-width:1100px;">

    <!-- ── Page header ──────────────────────────────────────────── -->
    <div class="page-head" style="padding-bottom:4px;">
      <div class="breadcrumb">
        <a href="#" onclick="event.preventDefault();go('home')">${t('breadcrumb_home')}</a> /
        <span>Demand Forecast</span>
      </div>
      <h1 style="display:flex;align-items:center;gap:10px;">
        📊 <span>Demand Forecast</span>
      </h1>
      <p style="color:var(--ink-muted);font-size:.93rem;">Daily demand forecasts for selected crops and markets.</p>
    </div>

    <!-- ── Produce chips ────────────────────────────────────────── -->
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:16px 0 14px;">
      ${PRODUCE_LIST.map(p => `
        <button
          class="chip${sel === p ? ' active' : ''}"
          onclick="selectDemandProduce('${p}')"
          style="text-transform:capitalize;font-size:.75rem;padding:3px 10px;">
          ${cap(p)}
        </button>`).join('')}
    </div>

    <!-- ── Controls row ──────────────────────────────────────────── -->
    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:24px;">
      <div>
        <div style="font-size:.8rem;font-weight:600;color:var(--ink-muted);margin-bottom:5px;text-transform:uppercase;letter-spacing:.04em;">Market / city</div>
        <select class="field-input" style="min-width:160px;" onchange="selectDemandCity(this.value)">
          ${CITIES.map(c => `<option value="${c}"${city === c ? ' selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div>
        <div style="font-size:.8rem;font-weight:600;color:var(--ink-muted);margin-bottom:5px;text-transform:uppercase;letter-spacing:.04em;">Forecast duration</div>
        <select class="field-input" style="min-width:140px;" onchange="selectDemandDays(this.value)">
          ${[7, 14].map(d => `<option value="${d}"${days === d ? ' selected' : ''}>${d} days</option>`).join('')}
        </select>
      </div>
    </div>

    <!-- ── Loading / error ──────────────────────────────────────── -->
    ${loading ? `
      <div style="display:flex;align-items:center;gap:12px;padding:48px 0;color:var(--ink-muted);">
        <div class="spinner"></div>
        <span style="font-size:.95rem;">Loading forecast data…</span>
      </div>
    ` : err ? `
      <div style="background:#fdf0ef;border:1px solid #e8b4b0;border-radius:12px;padding:20px 24px;color:#922;">
        <strong>Error:</strong> ${err}
        <p style="margin-top:6px;font-size:.85rem;color:#666;">Make sure the backend is running on port 6002.</p>
      </div>
    ` : data ? renderData(data, days, trendColor, trendBg, trendArrow, trendLabel, trendPct, totalFcast, tomorrowVal)
    : `
      <div class="empty-state">
        <p>Select a produce above to load the forecast.</p>
      </div>
    `}
  </div>`;
}

function renderData(data, days, trendColor, trendBg, trendArrow, trendLabel, trendPct, totalFcast, tomorrowVal) {
  return `
    <!-- ── Summary cards ─────────────────────────────────────────── -->
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:20px;">

      ${summaryCard(
        '📈', 'Demand Trend',
        `<span style="color:${trendColor};font-size:1.4rem;font-weight:800;line-height:1.1;">${trendArrow} ${trendPct}%</span>
         <div style="font-size:.74rem;font-weight:600;color:${trendColor};margin-top:3px;">${trendLabel}</div>`,
        `${days}-Day Trend`, trendBg
      )}

      ${summaryCard(
        '📦', 'Total Forecast',
        `<span style="font-size:1.4rem;font-weight:800;color:var(--forest);line-height:1.1;">${Math.round(totalFcast).toLocaleString()}</span>`,
        `Next ${days} days (${data.unit})`
      )}

      ${summaryCard(
        '📅', 'Tomorrow',
        `<span style="font-size:1.4rem;font-weight:800;color:var(--forest);line-height:1.1;">${tomorrowVal != null ? Math.round(tomorrowVal).toLocaleString() : '—'}</span>`,
        `Forecast (${data.unit})`
      )}
    </div>

    <!-- ── AI Insight ────────────────────────────────────────────── -->
    <div style="background:var(--sage);border-left:4px solid var(--forest);border-radius:10px;padding:12px 16px;font-size:.88rem;color:var(--ink);margin-bottom:28px;">
      💡 <strong>AI Insight:</strong> ${data.insight}
    </div>

    <!-- ── Chart ─────────────────────────────────────────────────── -->
    <div style="background:#fff;border:1px solid var(--line);border-radius:14px;padding:24px 24px 18px;box-shadow:0 2px 8px rgba(0,0,0,.04);margin-bottom:24px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;flex-wrap:wrap;gap:10px;">
        <h3 style="font-size:1rem;font-weight:700;color:var(--ink);margin:0;">
          📊 ${data.produce} — History &amp; Forecast (${data.unit})
        </h3>
        <div style="display:flex;gap:14px;align-items:center;font-size:.78rem;color:var(--ink-muted);">
          <span style="display:flex;align-items:center;gap:5px;">
            <span style="width:12px;height:12px;border-radius:3px;background:#1F4A2C;display:inline-block;"></span> Historical
          </span>
          <span style="display:flex;align-items:center;gap:5px;">
            <span style="width:12px;height:12px;border-radius:3px;background:#4caf50;display:inline-block;opacity:.85;"></span> Forecast
          </span>
        </div>
      </div>
      <div style="overflow-x:auto;-webkit-overflow-scrolling:touch;">
        ${renderBarChart(data)}
      </div>
    </div>

    <!-- ── Data table ────────────────────────────────────────────── -->
    <div style="background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.04);margin-bottom:60px;">
      <div style="padding:16px 20px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;">
        <span style="font-size:.95rem;font-weight:700;color:var(--ink);">📋 Forecast Data</span>
        <span style="font-size:.78rem;color:var(--ink-muted);">${[...data.history, ...data.forecast].length} data points</span>
      </div>
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;min-width:460px;">
          <thead>
            <tr style="background:var(--cream-alt);">
              <th style="${thStyle()}">Date</th>
              <th style="${thStyle('right')}">Reference (${data.unit})</th>
              <th style="${thStyle('right')}">Forecast (${data.unit})</th>
              <th style="${thStyle('center')}">Type</th>
            </tr>
          </thead>
          <tbody>
            ${[...data.history, ...data.forecast].map((row, i) => `
              <tr style="border-bottom:1px solid var(--line);${i % 2 === 0 ? '' : 'background:#fafafa;'}">
                <td style="${tdStyle()}">${row.date}</td>
                <td style="${tdStyle('right')}">${row.actual != null ? Number(row.actual).toLocaleString(undefined, {maximumFractionDigits:0}) : '—'}</td>
                <td style="${tdStyle('right')};color:${row.forecast ? '#1a7a3c' : 'inherit'};font-weight:${row.forecast ? '600' : '400'};">
                  ${row.forecast != null ? Number(row.forecast).toLocaleString(undefined, {maximumFractionDigits:0}) : '—'}
                </td>
                <td style="${tdStyle('center')}">
                  <span style="font-size:.72rem;font-weight:700;padding:3px 10px;border-radius:20px;${row.forecast ? 'background:#e8f8ef;color:#1a7a3c;' : 'background:#f0f0f0;color:#666;'}">
                    ${row.forecast ? 'Forecast' : 'Historical'}
                  </span>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

function summaryCard(emoji, title, valueHTML, label, bgOverride) {
  return `
  <div style="background:${bgOverride || '#fff'};border:1px solid var(--line);border-radius:12px;padding:14px 16px 12px;box-shadow:0 1px 4px rgba(0,0,0,.04);display:flex;flex-direction:column;gap:4px;">
    <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px;">
      <span style="font-size:1.1rem;line-height:1;">${emoji}</span>
      <span style="font-size:.72rem;font-weight:600;color:var(--ink-muted);text-transform:uppercase;letter-spacing:.04em;">${title}</span>
    </div>
    <div style="line-height:1.2;">${valueHTML}</div>
    <div style="font-size:.74rem;color:var(--ink-muted);margin-top:1px;">${label}</div>
  </div>`;
}

function thStyle(align = 'left') {
  return `text-align:${align};padding:11px 16px;font-size:.75rem;text-transform:uppercase;letter-spacing:.05em;color:var(--ink-muted);font-weight:600;border-bottom:1px solid var(--line);white-space:nowrap;`;
}
function tdStyle(align = 'left') {
  return `text-align:${align};padding:10px 16px;font-size:.88rem;white-space:nowrap;`;
}

function renderBarChart(data) {
  const all    = [...data.history, ...data.forecast];
  const vals   = all.map(p => p.actual ?? p.forecast ?? 0);
  const maxV   = Math.max(...vals) * 1.08 || 1;
  const minV   = Math.min(...vals) * 0.94;
  const range  = maxV - minV || 1;

  /* chart dimensions */
  const BAR_W  = 18;
  const GAP    = 5;
  const H      = 220;
  const padL   = 68;
  const padR   = 16;
  const padT   = 14;
  const padB   = 48;
  const plotH  = H - padT - padB;
  const W      = padL + all.length * (BAR_W + GAP) - GAP + padR;

  const xOf  = i  => padL + i * (BAR_W + GAP);
  const barH = v  => Math.max(2, Math.round(((v - minV) / range) * plotH));
  const yOf  = v  => padT + plotH - barH(v);

  /* y-axis gridlines */
  const steps = 4;
  const grid = Array.from({length: steps + 1}, (_, i) => {
    const v   = minV + (range / steps) * i;
    const y   = padT + plotH - ((v - minV) / range) * plotH;
    const lbl = v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toString();
    return `
      <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}"
            stroke="#e8e8e8" stroke-width="1" stroke-dasharray="${i === 0 ? '0' : '3,3'}"/>
      <text x="${padL - 7}" y="${y + 4}" text-anchor="end" font-size="10" fill="#aaa">${lbl}</text>`;
  }).join('');

  /* forecast zone background */
  const firstFIdx = all.findIndex(p => !!p.forecast);
  const fcastZone = firstFIdx >= 0
    ? `<rect x="${xOf(firstFIdx)}" y="${padT}" width="${W - padR - xOf(firstFIdx)}"
             height="${plotH}" fill="#f0faf3" opacity=".55"/>`
    : '';

  /* bars */
  const bars = all.map((p, i) => {
    const v      = p.actual ?? p.forecast ?? 0;
    const isFc   = !!p.forecast;
    const fill   = isFc ? '#4caf50' : '#1F4A2C';
    const bh     = barH(v);
    const by     = yOf(v);
    const every  = all.length > 30 ? 7 : all.length > 15 ? 3 : 1;
    const showLbl = i % every === 0 || i === all.length - 1;
    return `
      <rect x="${xOf(i)}" y="${by}" width="${BAR_W}" height="${bh}"
            fill="${fill}" opacity="${isFc ? '.82' : '1'}" rx="2">
        <title>${p.date}: ${Math.round(v).toLocaleString()} ${data.unit}</title>
      </rect>
      ${showLbl ? `
      <text x="${xOf(i) + BAR_W / 2}" y="${H - padB + 14}" text-anchor="middle"
            font-size="9.5" fill="${isFc ? '#4caf50' : '#888'}"
            font-weight="${isFc ? '600' : '400'}"
            transform="rotate(-40,${xOf(i) + BAR_W / 2},${H - padB + 14})">${p.date.slice(5)}</text>` : ''}`;
  }).join('');

  /* forecast label */
  const fcastLabel = firstFIdx >= 0
    ? `<text x="${xOf(firstFIdx) + 4}" y="${padT + 12}" font-size="9.5" fill="#4caf50" font-weight="700">Forecast →</text>`
    : '';

  return `
  <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"
       style="display:block;min-width:${W}px;font-family:inherit;">
    ${grid}
    ${fcastZone}
    <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}"
          stroke="#ccc" stroke-width="1"/>
    ${bars}
    ${fcastLabel}
  </svg>`;
}

/* ── called from app.js ─────────────────────────────────────────── */
export async function loadDemandForecast(
  produce,
  city = window.state.demandCity || 'Delhi',
  days = window.state.demandDays || 7
) {
  window.state.demandLoading = true;
  window.state.demandError   = null;
  window.state.demandData    = null;
  window.render();

  try {
    const q   = new URLSearchParams({ produce, city, days: String(days) });
    const res = await fetch(`${API}/ai/demand-forecast?${q}`);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail || `API error ${res.status}`);
    }
    window.state.demandData = await res.json();
  } catch (e) {
    window.state.demandError = e.message;
  } finally {
    window.state.demandLoading = false;
    window.render();
  }
}
