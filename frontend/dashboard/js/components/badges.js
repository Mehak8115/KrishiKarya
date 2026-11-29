import { translateStatus, translateRipeness } from '../translations.js?v=20261129-admin28';

function _lang() { return window.kkState?.lang || 'en'; }

export function badge(status) {
  const map = {
    pending:'pending', active:'active', confirmed:'confirmed',
    shipped:'shipped', delivered:'delivered', cancelled:'cancelled',
    A:'grade-a', B:'grade-b', C:'grade-c',
    good:'good', warn:'warn', bad:'bad',
    farmer:'active', retailer:'confirmed', admin:'shipped',
    true:'active', false:'cancelled',
  };
  const cls   = map[status] || 'pending';
  const label = translateStatus(status, _lang()) || status;
  return `<span class="kk-badge ${cls}">${label}</span>`;
}

export function gradeBadge(g) {
  const colors = { A:'#1A6B3C', B:'#E65100', C:'#C62828' };
  const bgs    = { A:'#EAF4E3', B:'#FFF3E0', C:'#FFEBEE' };
  const lang   = _lang();
  const label  = lang === 'hi' ? `ग्रेड ${g}` : `Grade ${g}`;
  return `<span class="kk-badge" style="background:${bgs[g]||'#f5f5f5'};color:${colors[g]||'#555'}">${label}</span>`;
}

export function statusDot(active) {
  const lang   = _lang();
  const label  = active
    ? (lang === 'hi' ? 'सक्रिय'  : 'Active')
    : (lang === 'hi' ? 'निष्क्रिय' : 'Inactive');
  return `<span style="display:inline-flex;align-items:center;gap:5px;">
    <span style="width:8px;height:8px;border-radius:50%;background:${active ? 'var(--kk-success)' : 'var(--kk-danger)'};"></span>
    ${label}
  </span>`;
}

export function toolBadge(tool) {
  const map = { disease:'#C62828', ripeness:'#2E7D32', quality:'#1565C0' };
  const bg  = { disease:'#FFEBEE', ripeness:'#EAF4E3', quality:'#E3F2FD' };
  const lang = _lang();
  const labels = {
    disease:  { en:'Disease',  hi:'रोग' },
    ripeness: { en:'Ripeness', hi:'पकान' },
    quality:  { en:'Quality',  hi:'गुणवत्ता' },
  };
  const label = labels[tool]?.[lang] || tool;
  return `<span class="kk-badge" style="background:${bg[tool]||'#f5f5f5'};color:${map[tool]||'#555'}">${label}</span>`;
}
