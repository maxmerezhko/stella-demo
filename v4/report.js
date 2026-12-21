// Отчёт за месяц и площадки продаж. Отчёт считает по ночам месяца: загрузку, выручку и комиссию
// по каждой площадке, деньги, полученные за месяц (по журналу оплат), и туристический налог для города.
// Окна отдаются в home.js через STAFF_SHEETS и STAFF_ACTIONS. Подключать после staff.js, до home.js.
'use strict';

let repMonth = null; // 'YYYY-MM'

const ymRange = ym => { const [y, m] = ym.split('-').map(Number); return [Date.UTC(y, m - 1, 1) / 864e5, Date.UTC(y, m, 1) / 864e5]; };
const ymShift = (ym, d) => { const [y, m] = ym.split('-').map(Number), x = new Date(Date.UTC(y, m - 1 + d, 1)); return x.toISOString().slice(0, 7); };
const nightsIn = (b, a, z) => Math.max(0, Math.min(toDay(b.to), z) - Math.max(toDay(b.from), a));

// туристический налог за ночи [a, z) — те же правила, что в taxOf
function taxIn(b, a, z) {
  if (b.taxExempt || !(b.price > 0)) return 0;
  const age = ageAt(b.birthDate, b.from);
  if (age != null && age < 7) return 0;
  let s = 0;
  for (let n = Math.max(toDay(b.from), a); n < Math.min(toDay(b.to), z); n++) s += taxRate(n);
  return age != null && age < 15 ? s / 2 : s;
}

function monthReport(ym) {
  const [a, z] = ymRange(ym), days = z - a, beds = allBeds().length;
  const rows = new Map(channels().map(c => [c.id, { c, stays: 0, nights: 0, rev: [], com: [] }]));
  const tax = { sum: 0, nights: 0, guests: 0, child: 0, free: 0 };
  let occ = 0, guests = 0;
  for (const b of state.bookings) {
    const n = nightsIn(b, a, z); if (!n) continue;
    const c = channelOf(b);
    if (!rows.has(c.id)) rows.set(c.id, { c, stays: 0, nights: 0, rev: [], com: [] });
    const r = rows.get(c.id), cur = b.currency || 'RSD', rev = (b.price || 0) * n;
    r.stays++; r.nights += n; r.rev.push([rev, cur]); r.com.push([Math.round(rev * (c.pct || 0) / 100), cur]);
    occ += n; guests++;
    const tx = taxIn(b, a, z), age = ageAt(b.birthDate, b.from);
    if (tx > 0) { tax.sum += tx; tax.nights += n; tax.guests++; if (age != null && age < 15) tax.child++; }
    else if (b.price > 0) tax.free++;
  }
  tax.sum = Math.round(tax.sum);
  const paid = (state.log || []).filter(e => e.type === 'paid' && e.amount && new Date(e.at).toISOString().slice(0, 7) === ym).map(e => [e.amount, e.cur]);
  const list = [...rows.values()].filter(r => r.stays);
  return { ym, days, beds, occ, pct: beds ? Math.round(occ * 100 / (beds * days)) : 0, guests, rows: list, tax, paid,
    rev: list.flatMap(r => r.rev), com: list.flatMap(r => r.com) };
}

const mList = items => { const s = moneyList(items.filter(([n]) => n)); return s || '0'; };
const netOf = (rev, com) => mList([...rev, ...com.map(([n, c]) => [-n, c])]);
const ymTitle = ym => { const [y, m] = ym.split('-').map(Number); return monthTitle(y, m - 1); };

function channelTable(L, R, cls) {
  return `<table class="${cls}"><tr><th>${L.thCh}</th><th>${L.thStays}</th><th>${L.thNights}</th><th>${L.thRev}</th><th>${L.thPct}</th><th>${L.thCom}</th><th>${L.thNet}</th></tr>` +
    R.rows.map(r => `<tr><td>${esc(channelName(r.c))}</td><td>${r.stays}</td><td>${r.nights}</td><td>${esc(mList(r.rev))}</td><td>${r.c.pct || 0}</td><td>${esc(mList(r.com))}</td><td>${esc(netOf(r.rev, r.com))}</td></tr>`).join('') +
    `<tr class="tot"><td>${L.thAll}</td><td>${R.guests}</td><td>${R.occ}</td><td>${esc(mList(R.rev))}</td><td></td><td>${esc(mList(R.com))}</td><td>${esc(netOf(R.rev, R.com))}</td></tr></table>`;
}
const taxRows = (L, T) => [[L.taxGuests, T.guests + (T.child ? ` (${L.taxChildN(T.child)})` : '')], [L.taxNights, T.nights], [L.taxFreeN, T.free], [L.taxSum, money(T.sum)]];

STAFF_SHEETS.report = (L, ym) => {
  ym = repMonth = ym || repMonth || todayStr().slice(0, 7);
  const R = monthReport(ym);
  const nav = `<div class="rep-nav"><button class="more" data-act="repmonth" data-id="${ymShift(ym, -1)}">‹</button><b>${ymTitle(ym)}</b><button class="more" data-act="repmonth" data-id="${ymShift(ym, 1)}">›</button></div>`;
  if (!R.guests) return head(L.repT, L.repS) + nav + `<p class="empty">${L.repNone}</p>`;
  return head(L.repT, L.repS) + nav +
    `<div class="stats rep-stats"><div class="wide"><b>${R.pct}%</b><small>${L.repOcc(R.occ, R.beds * R.days)}</small></div>
      <div class="wide"><b>${esc(mList(R.rev))}</b><small>${L.repRev}</small></div>
      <div class="wide"><b>${esc(mList(R.com))}</b><small>${L.repCom}</small></div>
      <div class="wide"><b>${esc(mList(R.paid))}</b><small>${L.repPaid}</small></div></div>
    <div class="sec">${L.repByCh}</div><div class="rep-wrap">${channelTable(L, R, 'rep-t')}</div>
    <div class="sec">${L.repTax}</div><table class="rep-t kv">${taxRows(L, R.tax).map(([k, v]) => `<tr><td>${k}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table>
    <p class="note">${L.repTaxNote} ${L.repNote}</p>
    <div class="btn-row"><button class="more" data-act="repprint" data-id="${ym}">${L.repPrint}</button><button class="more" data-act="channels">${L.chBtn}</button></div>`;
};

function printReport(ym) {
  const L = t(), R = monthReport(ym);
  const rows = [[L.hostelTitle, state.hostel?.name || ''], [L.repT, ymTitle(ym)], [L.repOccL, `${R.pct}% — ${L.repOcc(R.occ, R.beds * R.days)}`],
    [L.repRev, mList(R.rev)], [L.repCom, mList(R.com)], [L.repPaid, mList(R.paid)]];
  const extra = `<h2>${esc(L.repByCh)}</h2>${channelTable(L, R, 'ev')}<h2>${esc(L.repTax)}</h2><table>${taxRows(L, R.tax).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table><p>${esc(L.repTaxNote)}</p>`;
  printLines(`${L.repT} — ${ymTitle(ym)}`, rows, extra);
}

// ---------- площадки и комиссии
const channelUsed = id => state.bookings.some(b => (b.source || 'direct') === id);
STAFF_SHEETS.channels = L => head(L.chT, L.chS) + `<form id="ch-form"><div class="rep-wrap"><table class="rep-t ch-t">
  <tr><th>${L.chName}</th><th>${L.chShort}</th><th>${L.chPct}</th><th></th></tr>
  ${channels().map(c => `<tr data-ch="${esc(c.id)}"><td>${c.fixed ? esc(channelName(c)) : `<input name="name" value="${esc(c.name)}" required autocomplete="off">`}</td>
    <td>${c.fixed ? '' : `<input name="short" maxlength="3" value="${esc(c.short)}" autocomplete="off">`}</td>
    <td><input name="pct" type="number" min="0" max="100" step="0.1" value="${c.pct || 0}"></td>
    <td>${c.fixed ? '' : `<button type="button" class="more" data-chdel="${esc(c.id)}" title="${L.remove}">×</button>`}</td></tr>`).join('')}
  </table></div><div class="btn-row"><button type="button" class="more" data-chadd>+ ${L.chAdd}</button><button class="tag go">${L.save}</button></div></form>
  <p class="note">${L.chNote}</p>`;

function wireReportForms() {
  const f = $('#ch-form'); if (!f) return;
  const collect = () => channels().map(c => {
    const tr = f.querySelector(`tr[data-ch="${CSS.escape(c.id)}"]`), v = n => tr?.querySelector(`[name="${n}"]`)?.value.trim();
    return { ...c, ...(c.fixed ? {} : { name: v('name') || c.name, short: (v('short') || '').toUpperCase() }), pct: Math.min(100, Math.max(0, +v('pct') || 0)) };
  });
  f.onsubmit = e => { e.preventDefault(); state.channels = collect(); save(); render(); openSheet('channels'); };
  f.onclick = e => {
    if (e.target.closest('[data-chadd]')) {
      state.channels = [...collect(), { id: 'c' + Math.random().toString(36).slice(2, 8), name: t().chNew, short: '', pct: 0 }];
      save(); openSheet('channels');
    }
    const del = e.target.closest('[data-chdel]');
    if (del) {
      if (channelUsed(del.dataset.chdel)) return alert(t().chUsed);
      state.channels = collect().filter(c => c.id !== del.dataset.chdel);
      save(); render(); openSheet('channels');
    }
  };
}

Object.assign(STAFF_ACTIONS, {
  report: () => needOwner(() => openSheet('report')),
  repmonth: ym => needOwner(() => openSheet('report', ym)),
  repprint: ym => printReport(ym),
  channels: () => needOwner(() => openSheet('channels')),
});
