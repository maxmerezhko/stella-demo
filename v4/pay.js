// v4: способ оплаты (наличные / карта / предоплата через Booking), статус оплаты как в кабинете Booking
// и история гостя в карточке (когда пришёл, кто заселил, кто и как принял деньги). Подключать после home.js.
'use strict';
const PAY_METHODS = ['cash', 'fx', 'card', 'booking'];
let payMethodNow = null;   // способ для следующей записи «оплачено» в журнал

// каждая запись «оплачено» получает способ оплаты
const _logEvent = window.logEvent;
window.logEvent = function (type, b, extra = {}) {
  if (type === 'paid' && payMethodNow && !extra.method) extra = { ...extra, method: payMethodNow };
  if (type === 'paid' && (extra.method || payMethodNow)) b.payMethod = extra.method || payMethodNow;
  return _logEvent(type, b, extra);
};

// поля в карточке: под «Плаћено» — способ и «карта заблокирована»
(function addFields() {
  const L = t(), paid = form.elements.paid.closest('.row3');
  paid.insertAdjacentHTML('afterend', `<div class="row2 pay-row">
    <label><span data-i="pmL">${L.pmL}</span> <select name="payMethod">${PAY_METHODS.map(m => `<option value="${m}" data-i="pm_${m}">${L['pm_' + m]}</option>`).join('')}</select></label>
    <label class="check"><input type="checkbox" name="preauth"> <span data-i="preauthL">${L.preauthL}</span></label></div>
    <p class="pay-st" id="pay-status"></p>`);
  form.addEventListener('input', payStatus);
})();

function payStatus() {
  const f = form.elements, L = t(), el = $('#pay-status'); if (!el) return;
  const n = f.from.value && f.to.value ? toDay(f.to.value) - toDay(f.from.value) : 0;
  const tmp = { price: +f.price.value || 0, bed: f.bed.value, from: f.from.value, to: f.to.value, currency: f.currency.value, birthDate: f.birthDate.value, taxExempt: f.taxExempt.checked };
  const total = n > 0 ? totalOf(tmp) : 0, paid = +f.paid.value || 0, cur = f.currency.value;
  let cls = 'no', txt = L.psNo;
  if (total && paid >= total) { cls = 'ok'; txt = L.psFull; }
  else if (paid > 0) { cls = 'part'; txt = L.psDeposit(money(paid, cur)); }
  else if (f.preauth.checked) { cls = 'part'; txt = L.psPreauth; }
  if (paid > 0 && f.preauth.checked && paid < total) txt += ' · ' + L.psPreauth;
  el.className = 'pay-st ' + cls;
  el.textContent = `${L.psL}: ${txt}`;
}

// история гостя: все записи журнала по этой брони
function guestHistory(b) {
  const L = t(), staffName = id => (state.staff || []).find(s => s.id === id)?.name || '';
  const evs = (state.log || []).filter(e => e.id === b.id).sort((x, y) => x.at < y.at ? -1 : 1);
  if (!evs.length) return '';
  return `<details class="g-hist" ${evs.length <= 6 ? 'open' : ''}><summary>${L.ghT} <small>${evs.length}</small></summary><ul>${evs.map(e =>
    `<li><time>${dayClock(e.at)}</time><span>${evText(e)}</span><small>${esc(staffName(e.by) || (['selfreg', 'selfin', 'door', 'help'].includes(e.type) ? L.ghGuest : ''))}</small></li>`).join('')}</ul></details>`;
}

const _openDialogPay = window.openDialog;
window.openDialog = function (booking, preset) {
  _openDialogPay(booking, preset);
  form.elements.payMethod.value = booking?.payMethod || (booking?.source === 'booking' && booking?.prepaid ? 'booking' : 'cash');
  form.elements.preauth.checked = !!booking?.preauth;
  payStatus();
  document.getElementById('g-hist-box')?.remove();
  if (booking) {
    const h = guestHistory(booking);
    if (h) form.querySelector('.dlg-actions').insertAdjacentHTML('beforebegin', `<div id="g-hist-box">${h}</div>`);
  }
};

const _saveBooking = window.saveBooking;
window.saveBooking = function () {
  payMethodNow = form.elements.payMethod.value;
  try {
    const b = _saveBooking();
    if (b) { b.preauth = form.elements.preauth.checked; if (!b.payMethod && b.paid) b.payMethod = payMethodNow; save(); }
    return b;
  } finally { payMethodNow = null; }
};

// «Наплати» на главной: сначала спросить, как заплатил
STAFF_SHEETS.paymethod = (L, id) => {
  const b = state.bookings.find(x => x.id === id); if (!b) return '';
  return head(b.name, L.pmAsk(money(debtOf(b), b.currency))) +
    `<div class="pm-pick">${PAY_METHODS.map(m => `<button class="tag ${m === 'cash' ? 'go' : ''}" data-act="paywith" data-id="${id}|${m}">${L['pm_' + m]}</button>`).join('')}</div>`;
};
SHEETS.paymethod = STAFF_SHEETS.paymethod;   // home.js уже собрал SHEETS
Object.assign(STAFF_ACTIONS, {
  paywith: v => {
    const [id, m] = v.split('|'), b = state.bookings.find(x => x.id === id); if (!b) return;
    const add = debtOf(b); if (!add) return closeSheet();
    b.paid = (b.paid || 0) + add;
    logEvent('paid', b, { amount: add, method: m });
    save(); render(); closeSheet();
  },
});
