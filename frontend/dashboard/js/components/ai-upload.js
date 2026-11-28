import { dt } from '../dashboard-i18n.js';

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char]);
}

function resultRow(label, value) {
  return `<div class="kk-result-row"><span>${escapeHTML(label)}</span><span>${escapeHTML(value ?? '—')}</span></div>`;
}

export function aiUploadHTML(tool, currentEntry, loading) {
  const thumb = currentEntry?.thumb;

  return `
  <div class="kk-dropzone ${loading ? '' : ''}" id="dz-${tool}"
       ondragover="event.preventDefault();this.classList.add('drag');"
       ondragleave="this.classList.remove('drag');"
       ondrop="kkAIDrop(event,'${tool}')">
    ${thumb
      ? `<img class="preview" src="${thumb}" alt="preview" style="max-height:220px;border-radius:10px;object-fit:contain;">`
      : `<div class="dz-icon">📷</div>
         <h4>${dt('uploadImage')}</h4>
         <p>${dt('dragDrop')}</p>
         <p style="font-size:.74rem;margin-top:4px;color:var(--kk-soft);">${dt('jpgPng')}</p>`}
    <input type="file" accept="image/png,image/jpeg" onchange="kkAIFileInput(event,'${tool}')">
  </div>`;
}

export function aiResultHTML(result, loading, error) {
  if (loading) {
    return `<div class="kk-spinner-wrap">
      <div class="kk-spinner"></div>
      <span style="margin-left:12px;color:var(--kk-muted);">${dt('analyzing')}</span>
    </div>`;
  }
  if (!result) {
    if (error) return `<div class="kk-error-box" role="alert">${escapeHTML(error)}</div>`;
    return `<div class="kk-empty">
      <div class="empty-icon">🤖</div>
      <h3>${dt('noAnalysis')}</h3>
      <p>${dt('noAnalysisSub')}</p>
    </div>`;
  }

  const confidence = Math.max(0, Math.min(100, Number(result.confidence) || 0));
  const confBarColor = confidence >= 80 ? 'var(--kk-green-fresh)' : confidence >= 60 ? 'var(--kk-gold)' : 'var(--kk-danger)';
  const confLabel = result.confidenceLabel || (confidence >= 80 ? 'High confidence' : confidence >= 60 ? 'Moderate confidence' : 'Low confidence');

  // ── QUALITY ──────────────────────────────────────────────────────────────
  if (result.type === 'quality') {
    const grade = result.grade || '?';
    const gradeColor = grade === 'A' ? 'var(--kk-green-deep)' : grade === 'B' ? 'var(--kk-warn)' : 'var(--kk-danger)';
    const gradeBg    = grade === 'A' ? 'var(--kk-success-bg)' : grade === 'B' ? 'var(--kk-warn-bg)' : 'var(--kk-danger-bg)';
    const badgeClass = grade === 'A' ? 'active' : grade === 'B' ? 'pending' : 'cancelled';

    return `
    <div class="kk-ai-result" style="background:var(--kk-white);border:1.5px solid var(--kk-border);border-radius:var(--kk-radius);padding:22px;">

      <!-- Header row -->
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <div style="font-size:1.05rem;font-weight:800;color:var(--kk-text);">Quality Grade</div>
        <span class="kk-badge ${badgeClass}" style="font-size:.82rem;padding:5px 14px;border-radius:20px;">Grade ${grade}</span>
      </div>

      <!-- Confidence bar -->
      <div style="font-size:.82rem;color:var(--kk-muted);display:flex;justify-content:space-between;margin-bottom:5px;">
        <span>Confidence: <strong style="color:var(--kk-text);">${confidence}%</strong></span>
        <span style="color:${confBarColor};font-weight:600;">${confLabel}</span>
      </div>
      <div style="height:7px;background:var(--kk-border);border-radius:6px;overflow:hidden;margin-bottom:18px;">
        <div style="width:${confidence}%;height:100%;background:${confBarColor};border-radius:6px;transition:width .4s;"></div>
      </div>

      <!-- Grade badge block -->
      <div style="display:flex;align-items:center;gap:14px;padding:14px 16px;
        background:${gradeBg};border-radius:var(--kk-radius-sm);margin-bottom:18px;">
        <div style="width:48px;height:48px;border-radius:12px;background:${gradeColor};
          color:#fff;display:flex;align-items:center;justify-content:center;
          font-size:1.5rem;font-weight:900;flex-shrink:0;">${grade}</div>
        <div>
          <div style="font-weight:800;font-size:1rem;color:var(--kk-text);">Grade ${grade}</div>
          <div style="font-size:.82rem;color:var(--kk-muted);margin-top:2px;">${escapeHTML(result.gradeDescription || '')}</div>
        </div>
      </div>

      <!-- Detail rows -->
      ${_qRow('Estimated defect likelihood', result.defectPct != null ? `${result.defectPct}%` : '—')}
      ${_qRow('Visible damage', result.visibleDamage)}
      ${_qRow('Market tier', result.marketTier)}
      ${_qRow('Suggested price band', result.priceBand)}
      ${_qRow('Good / poor quality cues', result.goodBadCues)}
      ${_qRow('Measurement note', result.measurementNote)}

      <!-- Recommendation -->
      <div class="kk-rec-box">
        <strong>Recommendation:</strong> ${escapeHTML(result.recommendation || '—')}
      </div>
    </div>`;
  }

  // ── RIPENESS ─────────────────────────────────────────────────────────────
  if (result.type === 'ripeness') {
    const stageIcon  = { ripe:'🟢', underripe:'🟡', overripe:'🔴' }[result.stage] || '⚪';
    const stageName  = { ripe:'Ripe', underripe:'Underripe', overripe:'Overripe', uncertain:'Uncertain' }[result.stage] || result.stage;
    const badgeClass = { ripe:'active', underripe:'pending', overripe:'cancelled' }[result.stage] || 'pending';
    const scores     = result.stageScores || {};
    const unavailable = result.unidentified || result.notSupported || result.stage === 'uncertain';

    const confidenceHTML = unavailable
      ? `<div style="font-size:.82rem;color:var(--kk-muted);margin:12px 0;">
          Ripeness assessment unavailable · Produce identification confidence:
          <strong style="color:var(--kk-text);">${Number(result.produceConfidence) || 0}%</strong>
        </div>`
      : `<div style="font-size:.82rem;color:var(--kk-muted);display:flex;justify-content:space-between;margin-bottom:5px;">
          <span>Confidence: <strong style="color:var(--kk-text);">${confidence}%</strong></span>
          <span style="color:${confBarColor};font-weight:600;">${confLabel}</span>
        </div>
        <div style="height:7px;background:var(--kk-border);border-radius:6px;overflow:hidden;margin-bottom:18px;">
          <div style="width:${confidence}%;height:100%;background:${confBarColor};border-radius:6px;"></div>
        </div>`;
    const stageRows = unavailable ? '' : ['ripe','underripe','overripe'].map(s => {
      const sc = Math.round(scores[s] || 0);
      const c  = { ripe:'var(--kk-green-fresh)', underripe:'var(--kk-gold)', overripe:'var(--kk-danger)' }[s];
      return `<div style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;font-size:.82rem;margin-bottom:3px;">
          <span style="text-transform:capitalize;font-weight:${result.stage===s?'700':'400'};">${s.charAt(0).toUpperCase()+s.slice(1)}</span>
          <strong style="color:${c};">${sc}%</strong>
        </div>
        <div style="height:6px;background:var(--kk-border);border-radius:4px;overflow:hidden;">
          <div style="width:${sc}%;height:100%;background:${c};border-radius:4px;"></div>
        </div>
      </div>`;
    }).join('');

    return `
    <div class="kk-ai-result" style="background:var(--kk-white);border:1.5px solid var(--kk-border);border-radius:var(--kk-radius);padding:22px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <div style="font-size:1.05rem;font-weight:800;">Ripeness / Freshness</div>
        <span class="kk-badge ${badgeClass}">${stageIcon} ${stageName}</span>
      </div>
      ${confidenceHTML}
      ${stageRows}

      ${_qRow('Produce', result.produce || '—')}
      ${_qRow('Estimated shelf life', result.shelfLife)}
      ${result.reason ? _qRow('Assessment', result.reason) : ''}
      <div class="kk-rec-box">
        <strong>Recommendation:</strong> ${escapeHTML(result.recommendation || '—')}
      </div>
    </div>`;
  }

  // ── DISEASE ───────────────────────────────────────────────────────────────
  const badgeClass = result.badge === 'good' ? 'active' : result.badge === 'warn' ? 'pending' : 'cancelled';
  const diseaseConfidence = result.confidenceAssessed === false
    ? 'Not assessed'
    : `${confidence}% (${result.confidenceLevel || confLabel})`;
  const cropIdentification = result.confidenceAssessed === false && result.produceConfidence != null
    ? _qRow(
      'Crop identification',
      `${result.produceConfidence}% (${result.produceIdentified ? 'confirmed' : 'candidate'})`,
    )
    : '';
  const rawModelScore = result.rawModelConfidence != null
    ? _qRow('Raw model score (uncalibrated)', `${result.rawModelConfidence}%`)
      + (result.classPrecisionCap != null
        ? _qRow('Held-out precision cap', `${result.classPrecisionCap}%`)
        : '')
    : '';
  return `
  <div class="kk-ai-result" style="background:var(--kk-white);border:1.5px solid var(--kk-border);border-radius:var(--kk-radius);padding:22px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div style="font-size:1.05rem;font-weight:800;">Disease Inspection</div>
      <span class="kk-badge ${badgeClass}">${escapeHTML(result.badgeLabel || result.badge)}</span>
    </div>
    ${_qRow('Produce', result.produce || 'Unidentified')}
    ${_qRow('Status', result.statusLabel || result.status)}
    ${_qRow('Confidence', diseaseConfidence)}
    ${cropIdentification}
    ${rawModelScore}
    ${result.confidenceAssessed === false && result.reason ? _qRow('Why no result', result.reason) : ''}
    ${result.candidateDisease ? _qRow('Possible finding', result.candidateDisease) : ''}
    ${_qRow('Affected area', result.affectedArea || 'Not measured')}
    ${_qRow('Severity', result.severity || 'Unassessed')}
    ${_qRow('Spread risk', result.spreadRisk || 'Not assessed')}
    <div class="kk-rec-box">
      <strong>Recommendation:</strong> ${escapeHTML(result.recommendation || '—')}
    </div>
  </div>`;
}

function _qRow(label, value) {
  return `<div style="display:flex;justify-content:space-between;align-items:flex-start;
    padding:9px 0;border-top:1px solid var(--kk-border);font-size:.85rem;gap:12px;">
    <span style="color:var(--kk-muted);flex-shrink:0;">${escapeHTML(label)}</span>
    <span style="font-weight:600;color:var(--kk-text);text-align:right;">${escapeHTML(String(value ?? '—'))}</span>
  </div>`;
}

export function normaliseAIResult(apiResult, tool) {
  const detail = apiResult?.detail || {};
  const base = {
    type:            tool,
    status:          apiResult?.status      || 'Unavailable',
    badge:           apiResult?.badge       || 'warn',
    badgeLabel:      apiResult?.badge_label || 'Unavailable',
    confidence:      apiResult?.confidence  || 0,
    recommendation:  apiResult?.recommendation || detail.suggestion || '',
    image:           detail.image || '',
  };

  if (tool === 'disease') {
    return {
      ...base,
      produce:       detail.produce          || detail.what_is_the_image || '',
      statusLabel:   detail.status_label     || base.status,
      confidenceLevel: detail.confidence_level || '',
      confidenceAssessed: detail.confidence_assessed !== false,
      produceConfidence: detail.produce_confidence ?? null,
      produceIdentified: detail.produce_identified === true,
      candidateDisease: detail.candidate_disease || '',
      rawModelConfidence: detail.raw_model_confidence_pct ?? null,
      classPrecisionCap: detail.class_precision_cap_pct ?? null,
      affectedArea:  detail.affected_area    || 'Not measured by this classifier',
      spreadRisk:    detail.spread_risk      || 'Not assessed by this classifier',
      diseaseName:   detail.disease_name     || base.status,
      reason:        detail.reason          || '',
      issue:         detail.detected_issue  || '',
      severity:      detail.severity        || 'Unassessed',
      whatIsImage:   detail.what_is_the_image || '',
      lowConf:       detail.low_confidence  || false,
      top3:          detail.top_predictions || [],
    };
  }

  if (tool === 'ripeness') {
    return {
      ...base,
      stage:         detail.stage          || base.status,
      produce:       detail.produce        || '',
      produceConfidence: detail.produce_confidence ?? 0,
      stageScores:   detail.stage_scores   || {},
      shelfLife:     detail.estimated_shelf_life || '—',
      reason:        detail.reason         || '',
      unidentified:  detail.produce_identified === false,
      notSupported:  detail.ripeness_supported === false,
      lowConf:       detail.low_confidence || false,
      top3:          detail.top_predictions || [],
    };
  }

  // quality
  return {
    ...base,
    grade:            detail.grade                  || base.status,
    gradeDescription: detail.grade_description      || '',
    produce:          detail.produce                || '',
    confidenceLabel:  detail.confidence_label       || '',
    defectPct:        detail.estimated_defect_pct   ?? null,
    visibleDamage:    detail.visible_damage         || '—',
    marketTier:       detail.market_tier            || '—',
    priceBand:        detail.suggested_price_band   || detail.estimated_market_price || '—',
    goodBadCues:      detail.good_poor_cues         || `${detail.good_probability ?? '—'}% / ${detail.bad_probability ?? '—'}%`,
    measurementNote:  detail.measurement_note       || 'Classifier estimate, not measured pixel area',
    goodProbability:  detail.good_probability       ?? 0,
    badProbability:   detail.bad_probability        ?? 0,
    top3:             detail.top_predictions        || [],
  };
}
