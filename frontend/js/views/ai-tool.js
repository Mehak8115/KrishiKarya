import { ic } from '../icons.js';
import { t } from '../i18n.js';

const API = 'http://localhost:6002/api/v1';

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

function renderResultCard(result, lang) {
  if (!result) return '';
  const badgeClass = `badge-${escapeHTML(result.badge)}`;
  const summary = `
    <div class="result-card" role="status">
      <strong>Produce:</strong> ${result.produce
        ? `${escapeHTML(result.produce)} (${escapeHTML(result.produceConfidence)}% confidence)`
        : 'Not confidently identified'}
      <p>${escapeHTML(result.analysisSummary)}</p>
    </div>`;
  if (result.unidentified && result.type !== 'quality') {
    return `${summary}<div class="results-empty">Couldn't identify produce, upload a clearer photo.</div>`;
  }
  if (result.notSupported) {
    return `${summary}<div class="results-empty">${escapeHTML(result.reason || 'This analysis is not available for the identified produce.')}</div>`;
  }

  if (result.type === 'disease') {
    return `
    ${summary}
    <div class="result-card">
      <div class="result-top">
        <div class="result-title">${t('disease_status')}</div>
        <span class="result-badge ${badgeClass}">${escapeHTML(result.badgeLabel)}</span>
      </div>
      <div class="confidence-row">
        <span style="font-size:.82rem;color:var(--ink-muted)">${t('confidence')}: ${escapeHTML(result.confidence)}% · ${escapeHTML(result.confidenceLevel)}</span>
        <div class="confidence-bar"><div class="confidence-fill" style="width:${result.confidence}%"></div></div>
      </div>
      <div class="result-detail-row"><span>Disease / detected class</span><span>${escapeHTML(result.issue)}</span></div>
      <div class="result-detail-row"><span>Affected part</span><span>${escapeHTML(result.affectedPart)}</span></div>
      <div class="result-detail-row"><span>Reason</span><span>${escapeHTML(result.reason)}</span></div>
      <div class="result-detail-row"><span>${t('severity')}</span><span>${escapeHTML(result.severity)}</span></div>
      <div class="result-detail-row"><span>Spread risk</span><span>${escapeHTML(result.spreadRisk)}</span></div>
      <div class="rec-box"><strong>${t('recommendation')}:</strong> ${escapeHTML(result.suggestion)}</div>
    </div>`;
  }

  if (result.type === 'ripeness') {
    return `
    ${summary}
    <div class="result-card">
      <div class="result-top">
        <div class="result-title">${t('ripeness_stage')}</div>
        <span class="result-badge ${badgeClass}">${escapeHTML(result.badgeLabel)}</span>
      </div>
      <div class="confidence-row">
        <span style="font-size:.82rem;color:var(--ink-muted)">${t('confidence')}: ${escapeHTML(result.confidence)}% · ${escapeHTML(result.confidenceLevel)}</span>
        <div class="confidence-bar"><div class="confidence-fill" style="width:${result.confidence}%"></div></div>
      </div>
      <div class="result-detail-row"><span>Stage</span><span>${escapeHTML(result.stage)}</span></div>
      <div class="result-detail-row"><span>Ripe</span><span>${escapeHTML(result.stageScores.ripe)}%</span></div>
      <div class="result-detail-row"><span>Underripe</span><span>${escapeHTML(result.stageScores.underripe)}%</span></div>
      <div class="result-detail-row"><span>Overripe</span><span>${escapeHTML(result.stageScores.overripe)}%</span></div>
      <div class="result-detail-row"><span>Optimal sale window</span><span>${escapeHTML(result.optimalWindow)}</span></div>
      <div class="rec-box"><strong>${t('recommendation')}:</strong> ${escapeHTML(result.suggestion)}</div>
    </div>`;
  }

  // quality
  const gradeClass = `quality-grade-${String(result.grade || 'b').toLowerCase()}`;
  return `
  ${summary}
  <div class="result-card">
    <div class="result-top">
      <div class="result-title">Quality Grade</div>
      <span class="result-badge ${badgeClass}">${escapeHTML(result.badgeLabel)}</span>
    </div>
    <div class="quality-grade ${gradeClass}" aria-label="Grade ${escapeHTML(result.grade || 'B')}">
      <span>${escapeHTML(result.grade || 'B')}</span>
      <strong>Grade ${escapeHTML(result.grade || 'B')}</strong>
    </div>
    <div class="confidence-row">
      <span style="font-size:.82rem;color:var(--ink-muted)">${t('confidence')}: ${escapeHTML(result.confidence)}% · ${escapeHTML(result.confidenceLevel)}</span>
      <div class="confidence-bar"><div class="confidence-fill" style="width:${result.confidence}%"></div></div>
    </div>
    <div class="result-detail-row"><span>Estimated defect likelihood</span><span>${result.blemishPercentage == null ? 'Not available' : `${escapeHTML(result.blemishPercentage)}%`}</span></div>
    <div class="result-detail-row"><span>Measurement note</span><span>${escapeHTML(result.blemishMeasurement)}</span></div>
    <div class="result-detail-row"><span>Colour uniformity</span><span>${escapeHTML(result.colourUniformity)}</span></div>
    <div class="result-detail-row"><span>Market tier</span><span>${escapeHTML(result.marketTier)}</span></div>
    <div class="result-detail-row"><span>${t('size_uniformity')}</span><span>${escapeHTML(result.sizeUniformity)}</span></div>
    <div class="result-detail-row"><span>Visible damage</span><span>${escapeHTML(result.visibleDamage)}</span></div>
    <div class="result-detail-row"><span>Good / poor quality cues</span><span>${escapeHTML(result.goodProbability)}% / ${escapeHTML(result.badProbability)}%</span></div>
    <div class="result-detail-row"><span>${t('est_price')}</span><span>${escapeHTML(result.estimatedMarketPrice)}</span></div>
    <div class="rec-box"><strong>${t('recommendation')}:</strong> ${escapeHTML(result.suggestion)}<br><small>${escapeHTML(result.reason)}</small></div>
  </div>`;
}

export function aiToolView(tool) {
  const state   = window.state;
  const titleKey = {disease:'ai_disease_h', ripeness:'ai_ripeness_h', quality:'ai_quality_h'}[tool];
  const subKey   = {disease:'ai_disease_p', ripeness:'ai_ripeness_p', quality:'ai_quality_p'}[tool];
  const current  = state.aiCurrent[tool];
  const loading  = state.aiLoading[tool];
  const history  = state.aiHistory[tool];
  const lang     = state.lang;

  // Extra badge for quality tool — shows it uses backend AI
  const qualityBadge = tool === 'quality'
    ? `<div style="display:inline-flex;align-items:center;gap:6px;background:var(--sage);color:var(--leaf-2);font-size:.78rem;font-weight:600;padding:5px 12px;border-radius:20px;margin-bottom:16px;">
         ${ic('sparkle')} Powered by backend AI — grades are stored in the database
       </div>`
    : '';

  let resultsInner = '';
  if (loading) {
    resultsInner = `<div class="analyzing"><div class="spinner"></div> ${t('analyzing')}</div>`;
  } else if (current && current.result) {
    resultsInner = renderResultCard(current.result, lang);
    if (history.length > 1) {
      resultsInner += `
      <p style="font-size:.82rem;color:var(--ink-muted);margin-top:16px;">${t('recent_analyses')}</p>
      <div class="history-thumb-row">
        ${history.map(h => `<img class="history-thumb ${h.id===current.id?'active':''}" src="${h.thumb}" onclick="selectHistory('${tool}','${h.id}')" alt="history">`).join('')}
      </div>`;
    }
  } else if (current && current.error) {
    resultsInner = `<div class="results-empty" role="alert">${escapeHTML(current.error)}</div>`;
  } else {
    resultsInner = `<div class="results-empty">
      <p style="margin-bottom:6px;font-weight:600;color:var(--ink);">${t('no_analyses')}</p>
      <p>${t('no_analyses_sub')}</p>
    </div>`;
  }

  return `
  <div class="container">
    <div class="page-head" style="padding-bottom:0;">
      <div class="breadcrumb">
        <a href="#" onclick="event.preventDefault();go('home')">${t('breadcrumb_home')}</a> /
        <span>${t('nav_ai')}</span>
      </div>
      <h1>${t(titleKey)}</h1>
      <p>${t(subKey)}</p>
      ${qualityBadge}
    </div>
    <div class="ai-layout" style="margin-top:26px;">
      <div class="dropzone" id="dz-${tool}"
           ondragover="event.preventDefault();this.classList.add('drag');"
           ondragleave="this.classList.remove('drag');"
           ondrop="handleDrop(event,'${tool}')">
        ${current && current.thumb ? `<img class="preview" src="${current.thumb}" alt="preview">` : `
        <div class="upload-icon">${ic('upload')}</div>
        <h4>${t('dz_h')}</h4>
        <p>${t('dz_p')}</p>
        <p>${t('dz_hint')}</p>`}
        <input type="file" accept="image/png,image/jpeg" onchange="handleFileInput(event,'${tool}')">
      </div>
      <div class="results-panel">${resultsInner}</div>
    </div>
  </div>`;
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload  = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

/* ── Send the image to the backend; never substitute a mock prediction. ── */
export async function processFile(file, tool) {
  if (!file) return;
  if (!file.type.match(/image\/(png|jpeg)/)) {
    window.showToastGlobal('Please upload a JPG or PNG image.');
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    window.showToastGlobal('Image is larger than 8 MB.');
    return;
  }

  let dataUrl;
  try { dataUrl = await fileToDataUrl(file); } catch(e) { return; }

  window.state.aiLoading[tool] = true;
  window.state.aiCurrent[tool] = { id:'x', thumb: dataUrl, result: null };
  window.render();

  try {
    // Try real backend API
    const formData = new FormData();
    formData.append('file', file);
    const headers = {};
    if (window.state.token) headers.Authorization = `Bearer ${window.state.token}`;
    const resp = await fetch(`${API}/ai/analyze-all`, { method: 'POST', headers, body: formData });
    if (!resp.ok) {
      const body = await resp.json().catch(() => ({}));
      throw new Error(body.detail || `Analysis failed (HTTP ${resp.status})`);
    }

    const analysis = await resp.json();
    const apiResult = analysis.results?.[tool];
    const detail = apiResult?.detail || {};
    const produce = analysis.produce || {};

    // Normalise API response to match local result shape
    const result = {
      type:       tool,
      badge:      apiResult?.badge || 'warn',
      badgeLabel: apiResult?.badge_label || 'Unavailable',
      confidence: apiResult?.confidence || 0,
      confidenceLevel: detail.confidence_level || 'Uncertain',
      produce: produce.name || null,
      produceConfidence: produce.confidence ?? detail.produce_confidence ?? 0,
      analysisSummary: analysis.summary,
      unidentified: !produce.identified || detail.unidentified,
      notSupported: !apiResult || detail.not_supported,
      reason: detail.reason || apiResult?.recommendation,
      // tool-specific fields
      ...(tool === 'disease'  ? {
        issue: detail.disease_name,
        affectedPart: detail.affected_part,
        reason: detail.reason,
        severity: detail.severity,
        spreadRisk: detail.spread_risk,
        suggestion: detail.suggestion,
      } : {}),
      ...(tool === 'ripeness' ? {
        stage: detail.stage,
        stageScores: detail.stage_scores,
        optimalWindow: detail.estimated_optimal_window,
        suggestion: detail.suggestion,
      } : {}),
      ...(tool === 'quality'  ? {
        grade: detail.grade,
        blemishPercentage: detail.blemish_percentage,
        blemishMeasurement: detail.blemish_measurement,
        colourUniformity: detail.colour_uniformity,
        sizeUniformity: detail.size_uniformity,
        visibleDamage: detail.visible_damage,
        marketTier: detail.market_tier,
        estimatedMarketPrice: detail.estimated_market_price,
        goodProbability: detail.good_probability,
        badProbability: detail.bad_probability,
        reason: detail.reason,
        suggestion: detail.suggestion,
      } : {}),
    };

    const id    = 'a' + Date.now();
    const entry = { id, thumb: dataUrl, result };
    window.state.aiHistory[tool] = [entry, ...window.state.aiHistory[tool]].slice(0, 6);
    window.state.aiCurrent[tool] = entry;
    window.state.aiLoading[tool] = false;
    window.render();

  } catch (error) {
    window.state.aiCurrent[tool] = { id: 'a' + Date.now(), thumb: dataUrl, error: error.message };
    window.state.aiLoading[tool] = false;
    window.render();
  }
}
