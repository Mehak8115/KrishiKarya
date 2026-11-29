import { dt } from '../../dashboard-i18n.js';
import { badge } from '../../components/badges.js';
import { api } from '../../dashboard-api.js?v=20261128-fix';

const STATUS_TRANSITIONS = {
  pending:   ['confirmed', 'cancelled'],
  confirmed: ['shipped'],
  shipped:   [],
  delivered: [],
  cancelled: [],
};

function orderDetailHTML(o) {
  const items = (o.items || []).map(it => `
    <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--kk-border);font-size:.85rem;">
      <span>${it.produce_id ? it.produce_id.slice(-8) : '—'} &nbsp;×&nbsp; ${parseFloat(it.quantity)} kg</span>
      <span>₹${parseFloat(it.unit_price).toFixed(2)}/kg</span>
    </div>`).join('');
  const actions = STATUS_TRANSITIONS[o.status]?.map(next => `
    <button class="kk-btn sm ${next === 'cancelled' ? 'danger' : 'primary'}"
      onclick="kkUpdateOrderStatus('${o.id}', '${next}')">
      ${{ confirmed:'✅ Accept', shipped:'🚚 Mark Shipped', cancelled:'✗ Reject' }[next] || next}
    </button>`).join('') || '';

  return `
  <div class="kk-panel" style="margin-bottom:12px;">
    <div class="kk-panel-body" style="padding:16px 20px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
        <div>
          <div style="font-size:.78rem;color:var(--kk-muted);">Order ID</div>
          <div style="font-weight:700;font-size:.95rem;">#${o.id.slice(-8)}</div>
          <div style="margin-top:4px;">${badge(o.status)}</div>
        </div>
        <div>
          <div style="font-size:.78rem;color:var(--kk-muted);">Amount</div>
          <div style="font-weight:700;font-size:1.1rem;color:var(--kk-green-deep);">₹${parseFloat(o.total_amount).toFixed(0)}</div>
        </div>
        <div>
          <div style="font-size:.78rem;color:var(--kk-muted);">Date</div>
          <div style="font-size:.88rem;">${new Date(o.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</div>
        </div>
        <div style="max-width:220px;">
          <div style="font-size:.78rem;color:var(--kk-muted);">Delivery Address</div>
          <div style="font-size:.82rem;color:var(--kk-soft);">${o.delivery_address || '—'}</div>
        </div>
      </div>
      ${items ? `<div style="margin-top:12px;"><strong style="font-size:.82rem;">Items</strong>${items}</div>` : ''}
      ${actions ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">${actions}</div>` : ''}
    </div>
  </div>`;
}

export async function farmerOrdersView() {
  let orders = [], error = '';
  try { orders = await api.orders.list(); } catch(e) { error = e.message; }

  const pending   = orders.filter(o => o.status === 'pending');
  const active    = orders.filter(o => ['confirmed','shipped'].includes(o.status));
  const completed = orders.filter(o => ['delivered','cancelled'].includes(o.status));

  const tabs = [
    { key:'pending',   label:`⏳ Pending (${pending.length})`,     data: pending   },
    { key:'active',    label:`✅ Active (${active.length})`,        data: active    },
    { key:'completed', label:`📋 History (${completed.length})`,   data: completed },
  ];

  const activeTab = window.kkState.farmerOrderTab || 'pending';
  const rows = tabs.find(t => t.key === activeTab)?.data || pending;

  return `
  <div class="kk-page-header">
    <h1>📦 ${dt('orders')}</h1>
    <p>Incoming procurement requests and orders from retail buyers.</p>
  </div>
  ${error ? `<div class="kk-error-box">${error}</div>` : ''}
  <div class="kk-tabs" style="margin-bottom:20px;">
    ${tabs.map(t => `
      <button class="kk-tab ${activeTab === t.key ? 'active' : ''}"
        onclick="window.kkState.farmerOrderTab='${t.key}';kkNav('farmer-orders')">
        ${t.label}
      </button>`).join('')}
  </div>
  ${rows.length
    ? rows.map(o => orderDetailHTML(o)).join('')
    : `<div class="kk-empty"><div class="empty-icon">📦</div>
        <h3>No ${activeTab} orders</h3>
        <p>${activeTab === 'pending' ? 'New procurement requests from retailers will appear here.' : 'No orders in this category.'}</p>
       </div>`}`;
}
