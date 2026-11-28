import { dt } from '../../dashboard-i18n.js';
import { aiUploadHTML, aiResultHTML } from '../../components/ai-upload.js?v=20261129-disease-diagnostic2';

export function retailerAIView(tool) {
  const state   = window.kkState;
  const current = state.aiData?.[tool];
  const loading = state.aiLoading?.[tool];
  const toolMap = { quality:'retailer-ai-quality', ripeness:'retailer-ai-ripeness',
                    disease:'retailer-ai-disease', shelf:'retailer-shelf-life' };

  const tabs = [
    { key:'quality',  icon:'⭐', label: dt('qualityGrade'),    nav:'retailer-ai-quality' },
    { key:'ripeness', icon:'🍅', label: dt('ripeness'),         nav:'retailer-ai-ripeness' },
    { key:'disease',  icon:'🦠', label: dt('disease'),          nav:'retailer-ai-disease' },
    { key:'shelf',    icon:'⏱', label: dt('shelfLife'),        nav:'retailer-shelf-life' },
  ];

  const activeTab = tool === 'shelf' ? 'shelf' : tool;
  const tabHTML = tabs.map(t =>
    `<button class="kk-tab ${activeTab===t.key?'active':''}" onclick="kkNav('${t.nav}')">${t.icon} ${t.label}</button>`
  ).join('');

  // For shelf-life, show a prediction based on ripeness result
  if (tool === 'shelf') {
    const ripenessResult = state.aiData?.ripeness?.result;
    let prediction = '';
    if (ripenessResult && !ripenessResult.unidentified && !ripenessResult.notSupported) {
      const ripenessStage = ripenessResult.stage?.toLowerCase();
      const shelfDays = ripenessStage === 'ripe' ? 'Sell within 2 days'
                      : ripenessStage === 'underripe' ? 'Ready in 3-5 days'
                      : ripenessStage === 'overripe' ? 'Sell or process immediately' : null;
      prediction = `
      <div class="kk-ai-result">
        <div class="result-top">
          <div class="result-title">Shelf-Life Prediction</div>
          <span class="kk-badge ${shelfDays ? 'active' : 'warn'}">${shelfDays ? 'Ready' : 'Needs review'}</span>
        </div>
        <div class="kk-result-row"><span>Produce</span><span>${ripenessResult.produceName || 'Unidentified'}</span></div>
        <div class="kk-result-row"><span>Optimal sale window</span><span>${shelfDays || 'Unavailable — verify manually'}</span></div>
        <div class="kk-result-row"><span>Based On</span><span>${ripenessResult.stage || 'Ripeness analysis'}</span></div>
        ${shelfDays ? '<div class="kk-result-row"><span>Storage Recommendation</span><span>Cool dry place, 10–15°C</span></div>' : ''}
        <div class="kk-rec-box">
          <strong>Advice:</strong> ${shelfDays
            ? 'Store in a cool, ventilated environment. Check daily for signs of over-ripening.'
            : 'No estimate is available because ripeness was uncertain. Upload a clearer close-up photo or inspect manually.'}
        </div>
      </div>`;
    } else {
      prediction = `<div class="kk-empty">
        <div class="empty-icon">⏱</div>
        <h3>${ripenessResult ? 'No reliable shelf-life estimate' : 'Analyse a produce image first'}</h3>
        <p>${ripenessResult ? 'The shared analysis could not identify supported produce with enough confidence.' : 'Shelf-life guidance is derived from the shared produce and ripeness analysis.'}</p>
        <button class="kk-btn primary" onclick="kkNav('retailer-ai-ripeness')">🍅 Go to Ripeness Detection</button>
      </div>`;
    }
    return `
    <div class="kk-page-header"><h1>🤖 ${dt('aiInsights')}</h1></div>
    <div class="kk-tabs">${tabHTML}</div>
    <div style="max-width:560px;">${prediction}</div>`;
  }

  return `
  <div class="kk-page-header">
    <h1>🤖 ${dt('aiInsights')}</h1>
    <p>Upload a produce photo for instant AI quality, ripeness and disease analysis.</p>
  </div>
  <div class="kk-tabs">${tabHTML}</div>
  <div class="kk-grid-2">
    <div>
      ${aiUploadHTML(tool, current, loading)}
      ${loading ? '' : `
      <button class="kk-btn primary" style="width:100%;margin-top:12px;" onclick="kkAITrigger('${tool}')">
        🔍 Analyse Image
      </button>`}
    </div>
    <div>${aiResultHTML(current?.result, loading, current?.error)}</div>
  </div>`;
}
