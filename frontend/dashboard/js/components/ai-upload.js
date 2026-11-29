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

  // ── DISEASE — confidence-gated structured output ─────────────────────────
  const conf = result.confidence || 0;

  // Determine tier from backend or recompute
  const confidenceTier = result.confidenceTier || (conf >= 70 ? 'high' : conf >= 40 ? 'medium' : 'low');
  const isUnavailable  = result.confidenceAssessed === false;
  const isHigh    = !isUnavailable && confidenceTier === 'high';
  const isMedium  = !isUnavailable && confidenceTier === 'medium';
  const isLow     = !isUnavailable && confidenceTier === 'low';

  // Determine if healthy from status text
  const statusText = (result.status || '').toLowerCase();
  const diseaseNameText = (result.diseaseName || '');
  const isHealthy  = isHigh && (
    statusText.includes('no disease') ||
    statusText.includes('healthy') ||
    diseaseNameText.toLowerCase() === 'healthy'
  );

  // The disease name to display — use candidateDisease for medium, diseaseName for high
  const diseaseName = isMedium
    ? (result.candidateDisease || result.diseaseName || result.statusLabel || '—')
    : (result.diseaseName || result.statusLabel || '—');

  // Header badge
  let headerBadgeClass, headerBadgeText;
  if (isUnavailable) {
    headerBadgeClass = 'pending';
    headerBadgeText  = '❓ Uncertain';
  } else if (isHigh && isHealthy) {
    headerBadgeClass = 'active';
    headerBadgeText  = '✅ Healthy';
  } else if (isHigh) {
    headerBadgeClass = 'cancelled';
    headerBadgeText  = '🦠 Disease Detected';
  } else if (isMedium) {
    headerBadgeClass = 'pending';
    headerBadgeText  = '🔍 Possible Finding';
  } else {
    headerBadgeClass = 'pending';
    headerBadgeText  = '❓ Uncertain';
  }

  // Clean metric helpers — only shown when meaningful
  function cleanSeverityLabel(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const r = raw.toLowerCase();
    if (r === 'none' || r.includes('none identified') || r.includes('not ass')) return null;
    if (r === 'high' || r.includes('high')) return 'High';
    if (r === 'moderate' || r.includes('moderate')) return 'Moderate';
    if (r === 'low') return 'Low';
    return null;
  }
  function cleanAffectedLabel(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const m = raw.match(/([\d.]+)%/);
    return m ? `~${parseFloat(m[1]).toFixed(0)}%` : null;
  }
  function cleanSpreadLabel(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const r = raw.toLowerCase();
    if (r === 'none' || r.includes('none') || r.includes('not ass') || r.includes('no risk')) return null;
    if (r === 'high' || r.includes('high') || r.includes('decay')) return 'High';
    if (r === 'moderate' || r.includes('moderate') || r.includes('some')) return 'Moderate';
    if (r === 'low') return 'Low';
    return null;
  }

  const sevLabel      = cleanSeverityLabel(result.severity);
  const affectedLabel = cleanAffectedLabel(result.affectedArea);
  const spreadLabel   = cleanSpreadLabel(result.spreadRisk);

  const sevColor    = { High:'var(--kk-danger)', Moderate:'var(--kk-warn)', Low:'var(--kk-success)' };
  const spreadColor = { High:'var(--kk-danger)', Moderate:'var(--kk-warn)', Low:'var(--kk-success)' };

  // Confidence bar color
  const disConfBarColor = conf >= 70 ? 'var(--kk-success)' : conf >= 40 ? 'var(--kk-warn)' : 'var(--kk-danger)';

  // Build conditional body HTML
  let bodyHTML = '';

  if (isUnavailable) {
    bodyHTML = `
    <div style="background:#FFF8E1;border:1px solid #F9A825;border-radius:8px;padding:14px 16px;margin-bottom:14px;">
      <div style="font-weight:700;color:#8A5A0E;margin-bottom:6px;">❓ Crop Not Identified</div>
      <div style="font-size:.85rem;color:#5A3A00;">
        The image did not meet the minimum confidence threshold to identify the crop.
        Please upload a clear, well-lit close-up photo of <strong>one crop item</strong> filling most of the frame.
      </div>
    </div>
    ${result.produce ? _qRow('Best Guess Crop', result.produce) : ''}`;

  } else if (isHigh && isHealthy) {
    bodyHTML = `
    <div style="background:#EAF4E3;border:1px solid var(--kk-green-light);border-radius:8px;padding:14px 16px;margin-bottom:14px;">
      <div style="font-weight:700;color:var(--kk-success);font-size:1.05rem;">✅ No Disease Detected</div>
      <div style="font-size:.85rem;color:var(--kk-muted);margin-top:4px;">No disease pattern was found in this image at high confidence.</div>
    </div>
    ${_qRow('Produce',    escapeHTML(result.produce || '—'))}
    ${_qRow('Confidence', `${conf}%`)}`;

  } else if (isHigh) {
    bodyHTML = `
    <div style="background:#FFEBEE;border:1px solid var(--kk-danger);border-radius:8px;padding:14px 16px;margin-bottom:14px;">
      <div style="font-weight:700;color:var(--kk-danger);font-size:1.05rem;">🦠 Disease Detected</div>
      ${diseaseName && diseaseName !== '—' ? `<div style="font-size:.88rem;color:#5A0A0A;margin-top:4px;"><strong>${escapeHTML(diseaseName)}</strong></div>` : ''}
    </div>
    ${_qRow('Produce',    escapeHTML(result.produce || '—'))}
    ${_qRow('Disease',    escapeHTML(diseaseName || '—'))}
    ${_qRow('Confidence', `${conf}%`)}
    ${affectedLabel ? _qRow('Affected Area', affectedLabel) : ''}
    ${sevLabel ? `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-top:1px solid var(--kk-border);font-size:.85rem;gap:12px;">
      <span style="color:var(--kk-muted);flex-shrink:0;">Severity</span>
      <span style="font-weight:700;color:${sevColor[sevLabel] || 'var(--kk-text)'};">${sevLabel}</span></div>` : ''}
    ${spreadLabel ? `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-top:1px solid var(--kk-border);font-size:.85rem;gap:12px;">
      <span style="color:var(--kk-muted);flex-shrink:0;">Spread Risk</span>
      <span style="font-weight:700;color:${spreadColor[spreadLabel] || 'var(--kk-text)'};">${spreadLabel}</span></div>` : ''}`;

  } else if (isMedium) {
    bodyHTML = `
    <div style="background:#FFF3E0;border:1px solid var(--kk-warn);border-radius:8px;padding:14px 16px;margin-bottom:14px;">
      <div style="font-weight:700;color:var(--kk-warn);font-size:1rem;">🔍 Possible Finding — Verify Manually</div>
      ${diseaseName && diseaseName !== '—' ? `<div style="font-size:.85rem;color:#5A3A00;margin-top:4px;">Likely condition: <strong>${escapeHTML(diseaseName)}</strong></div>` : ''}
    </div>
    ${_qRow('Produce',       escapeHTML(result.produce || '—'))}
    ${_qRow('Likely Finding', escapeHTML(diseaseName || '—'))}
    ${_qRow('Confidence',    `${conf}% — Manual verification recommended`)}
    ${affectedLabel ? _qRow('Est. Affected Area', affectedLabel) : ''}
    ${sevLabel ? `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-top:1px solid var(--kk-border);font-size:.85rem;gap:12px;">
      <span style="color:var(--kk-muted);flex-shrink:0;">Severity (est.)</span>
      <span style="font-weight:700;color:${sevColor[sevLabel] || 'var(--kk-text)'};">${sevLabel}</span></div>` : ''}
    ${spreadLabel ? `<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-top:1px solid var(--kk-border);font-size:.85rem;gap:12px;">
      <span style="color:var(--kk-muted);flex-shrink:0;">Spread Risk (est.)</span>
      <span style="font-weight:700;color:${spreadColor[spreadLabel] || 'var(--kk-text)'};">${spreadLabel}</span></div>` : ''}`;

  } else {
    // LOW CONFIDENCE
    bodyHTML = `
    <div style="background:#F3E5F5;border:1px solid #9C27B0;border-radius:8px;padding:14px 16px;margin-bottom:14px;">
      <div style="font-weight:700;color:#6A0080;font-size:1rem;">❓ Uncertain — Needs Clear Close-Up</div>
      <div style="font-size:.85rem;color:#4A004A;margin-top:4px;">
        Confidence too low for a reliable result. Upload a clear, well-lit photo of <strong>one item</strong> filling the frame.
      </div>
    </div>
    ${_qRow('Produce',    escapeHTML(result.produce || '—'))}
    ${_qRow('Confidence', `${conf}% (insufficient for diagnosis)`)}`;
  }

  // Confidence bar
  const confBarHTML = isUnavailable ? '' : `
  <div style="margin:12px 0;">
    <div style="display:flex;justify-content:space-between;font-size:.78rem;color:var(--kk-muted);margin-bottom:4px;">
      <span>Detection Confidence</span><span style="font-weight:700;color:${disConfBarColor};">${conf}%</span>
    </div>
    <div style="height:7px;background:var(--kk-border);border-radius:6px;overflow:hidden;">
      <div style="width:${conf}%;height:100%;background:${disConfBarColor};border-radius:6px;transition:width .3s;"></div>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:.68rem;color:var(--kk-soft);margin-top:3px;">
      <span>0%</span><span style="color:var(--kk-warn);">40%</span><span style="color:var(--kk-success);">70%</span><span>100%</span>
    </div>
  </div>`;

  return `
  <div class="kk-ai-result" style="background:var(--kk-white);border:1.5px solid var(--kk-border);border-radius:var(--kk-radius);padding:22px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div style="font-size:1.05rem;font-weight:800;">Disease Inspection</div>
      <span class="kk-badge ${headerBadgeClass}" style="font-size:.78rem;">${escapeHTML(headerBadgeText)}</span>
    </div>
    ${confBarHTML}
    ${bodyHTML}
    <div class="kk-rec-box" style="margin-top:14px;">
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
    const conf = apiResult?.confidence || 0;
    return {
      ...base,
      produce:       detail.produce          || detail.what_is_the_image || '',
      statusLabel:   detail.status_label     || base.status,
      confidenceLevel: detail.confidence_level || '',
      confidenceAssessed: detail.confidence_assessed !== false,
      confidenceTier: detail.confidence_tier || (
        conf >= 70 ? 'high' : conf >= 40 ? 'medium' : 'low'
      ),
      produceConfidence: detail.produce_confidence ?? null,
      produceIdentified: detail.produce_identified === true,
      candidateDisease: detail.candidate_disease || '',
      rawModelConfidence: detail.raw_model_confidence_pct ?? null,
      classPrecisionCap: detail.class_precision_cap_pct ?? null,
      affectedArea:  detail.affected_area    || null,
      spreadRisk:    detail.spread_risk      || null,
      diseaseName:   detail.disease_name     || base.status,
      reason:        detail.reason          || '',
      issue:         detail.detected_issue  || '',
      severity:      detail.severity        || null,
      whatIsImage:   detail.what_is_the_image || '',
      lowConf:       detail.low_confidence  || false,
      mediumConf:    detail.medium_confidence || false,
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
