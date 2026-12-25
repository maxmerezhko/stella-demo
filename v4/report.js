// Раздел «Отчёты» (день, неделя, месяц, год; только для владельца) и площадки продаж. Деньги — по журналу оплат,
// загрузка, выручка по площадкам и туристический налог — по ночам внутри периода.
// Окна отдаются в home.js через STAFF_SHEETS и STAFF_ACTIONS. Подключать после staff.js, до home.js.
'use strict';

let rep = { m: 'day', d: null };   // какой период открыт: день / неделя / месяц / год и любой день внутри него
const REP_MODES = ['day', 'week', 'month', 'year'];
const REP_PAY = ['cash', 'fx', 'card', 'booking'];   // как PAY_METHODS в pay.js, но он загружается позже

const utcDay = (y, m, d) => Date.UTC(y, m, d) / 864e5;
const nightsIn = (b, a, z) => Math.max(0, Math.min(toDay(b.to), z) - Math.max(toDay(b.from), a));
const localDay = iso => { const d = new Date(iso); return utcDay(d.getFullYear(), d.getMonth(), d.getDate()); };

// границы периода [a, z) в номерах дней
function repRange(m, d) {
  const x = new Date(d * 864e5), y = x.getUTCFullYear(), mo = x.getUTCMonth();
  if (m === 'day') return [d, d + 1];
  if (m === 'week') return [mondayOf(d), mondayOf(d) + 7];
  return m === 'month' ? [utcDay(y, mo, 1), utcDay(y, mo + 1, 1)] : [utcDay(y, 0, 1), utcDay(y + 1, 0, 1)];
}
const dFmt = (n, o) => new Intl.DateTimeFormat(LOCALE[lang], { timeZone: 'UTC', ...o }).format(new Date(n * 864e5));
function repTitle(m, d) {
  const [a, z] = repRange(m, d), x = new Date(d * 864e5);
  if (m === 'day') return dFmt(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  if (m === 'week') return `${dFmt(a, { day: 'numeric', month: 'short' })} – ${dFmt(z - 1, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  return m === 'month' ? monthTitle(x.getUTCFullYear(), x.getUTCMonth()) : String(x.getUTCFullYear());
}

// туристический налог за ночи [a, z) — те же правила, что в taxOf
function taxIn(b, a, z) {
  if (b.taxExempt || !taxable(b)) return 0;
  const age = ageAt(b.birthDate, b.from);
  if (age != null && age < 7) return 0;
  let s = 0;
  for (let n = Math.max(toDay(b.from), a); n < Math.min(toDay(b.to), z); n++) s += taxRate(n);
  return age != null && age < 15 ? s / 2 : s;
}
// загрузка хостела — без апартаментов; у них своя: занятые ночи считаются по основному гостю
const occIn = (a, z) => state.bookings.reduce((s, b) => { const n = nightsIn(b, a, z); return n && !aptOf(b.bed) ? s + n : s; }, 0);

// Всё считается по сегодняшний день включительно: будущие брони в отчёт не попадают.
function periodReport(m, d) {
  const [a, full] = repRange(m, d), z = Math.max(a, Math.min(full, todayN() + 1)), beds = hostelBeds().length, apts = aptsOf().length;
  const rows = new Map(channels().map(c => [c.id, { c, stays: 0, nights: 0, rev: [], com: [] }]));
  const tax = { sum: 0, nights: 0, guests: 0, child: 0, free: 0 };
  let occ = 0, guests = 0, nights = 0, aptOcc = 0;
  for (const b of state.bookings) {
    const n = nightsIn(b, a, z); if (!n) continue;
    const c = channelOf(b);
    if (!rows.has(c.id)) rows.set(c.id, { c, stays: 0, nights: 0, rev: [], com: [] });
    const r = rows.get(c.id), cur = b.currency || 'RSD', rev = (b.price || 0) * n;
    r.stays++; r.nights += n; r.rev.push([rev, cur]); r.com.push([Math.round(rev * (c.pct || 0) / 100), cur]);
    nights += n; guests++;
    if (!aptOf(b.bed)) occ += n; else if (!isMate(b)) aptOcc += n;
    const tx = taxIn(b, a, z), age = ageAt(b.birthDate, b.from);
    if (tx > 0) { tax.sum += tx; tax.nights += n; tax.guests++; if (age != null && age < 15) tax.child++; }
    else if (taxable(b)) tax.free++;
  }
  tax.sum = Math.round(tax.sum);
  const isIn = n => n >= a && n < z;
  const pays = (state.log || []).filter(e => e.type === 'paid' && e.amount && isIn(localDay(e.at)));
  const debt = state.bookings.filter(b => b.status !== 'booked' && debtOf(b) > 0 && toDay(b.from) < z && toDay(b.to) >= a);
  const list = [...rows.values()].filter(r => r.stays), cap = beds * (z - a);
  return { a, z, full, cap, occ, pct: cap ? Math.round(occ * 100 / cap) : 0, guests, nights, apts, aptOcc, aptPct: apts && z > a ? Math.round(aptOcc * 100 / (apts * (z - a))) : 0, rows: list, tax, pays, debt,
    paid: pays.map(e => [e.amount, e.cur]),
    split: [...REP_PAY, ''].map(k => [k, pays.filter(e => (REP_PAY.includes(e.method) ? e.method : '') === k).map(e => [e.amount, e.cur])]).filter(x => x[1].length),
    arr: state.bookings.filter(b => b.status !== 'booked' && isIn(toDay(b.from))).length,
    dep: state.bookings.filter(b => b.status === 'out' && isIn(toDay(b.to))).length,
    rev: list.flatMap(r => r.rev), com: list.flatMap(r => r.com) };
}

const mList = items => { const s = moneyList(items.filter(([n]) => n).sort((x, y) => (y[1] === 'RSD') - (x[1] === 'RSD'))); return s || '0'; };
const netOf = (rev, com) => mList([...rev, ...com.map(([n, c]) => [-n, c])]);

function channelTable(L, R, cls) {
  return `<table class="${cls}"><tr><th>${L.thCh}</th><th>${L.thStays}</th><th>${L.thNights}</th><th>${L.thRev}</th><th>${L.thPct}</th><th>${L.thCom}</th><th>${L.thNet}</th></tr>` +
    R.rows.map(r => `<tr><td>${esc(channelName(r.c))}</td><td>${r.stays}</td><td>${r.nights}</td><td>${esc(mList(r.rev))}</td><td>${r.c.pct || 0}</td><td>${esc(mList(r.com))}</td><td>${esc(netOf(r.rev, r.com))}</td></tr>`).join('') +
    `<tr class="tot"><td>${L.thAll}</td><td>${R.guests}</td><td>${R.nights}</td><td>${esc(mList(R.rev))}</td><td></td><td>${esc(mList(R.com))}</td><td>${esc(netOf(R.rev, R.com))}</td></tr></table>`;
}
const taxRows = (L, T) => [[L.taxGuests, T.guests + (T.child ? ` (${L.taxChildN(T.child)})` : '')], [L.taxNights, T.nights], [L.taxFreeN, T.free], [L.taxSum, money(T.sum)]];

// столбики загрузки: по дням для недели и месяца, по месяцам для года; нажатие открывает этот день или месяц
function repBars(L, R) {
  const beds = hostelBeds().length, year = rep.m === 'year', out = [];
  for (let n = R.a, i = 0; n < R.full; i++) {
    const next = year ? repRange('month', n)[1] : n + 1, z = Math.min(next, R.z), on = n < R.z;
    const pct = on && beds ? Math.round(occIn(n, z) * 100 / (beds * (z - n))) : 0;
    const name = year ? dFmt(n, { month: 'short' }).replace('.', '') : rep.m === 'week' ? dFmt(n, { weekday: 'short' }).replace('.', '') : i % 5 === 0 ? i + 1 : '';
    const title = `${year ? dFmt(n, { month: 'long' }) : dFmt(n, { day: 'numeric', month: 'long' })}: ${pct}%`;
    out.push(`<button data-act="repgo" data-id="${year ? 'month' : 'day'}|${n}" ${on ? `title="${esc(title)}" aria-label="${esc(title)}"` : 'disabled'}><em>${on && rep.m !== 'month' ? pct + '%' : ''}</em><span><i style="height:${pct}%"></i></span><small>${esc(name)}</small></button>`);
    n = next;
  }
  return `<div class="bars bars-${rep.m}">${out.join('')}</div>`;
}

function renderReports() {
  const box = $('#reports-view'), L = t(), S = L.rp, d0 = todayN();
  if (box.hidden) return;
  if (!ownerOpen()) return showView('home');   // смена владельца закончилась — отчёт закрываем
  rep.d ??= d0;
  const R = periodReport(rep.m, rep.d), open = box.querySelector('details')?.open, big = rep.m === 'month' || rep.m === 'year';
  const first = (state.log || []).find(e => e.type === 'paid'), from = first ? localDay(first.at) : null;
  box.innerHTML = `
    <div class="rp-top"><div class="rp-modes">${REP_MODES.map(m => `<button data-act="repgo" data-id="${m}|${rep.d}" class="${m === rep.m ? 'on' : ''}">${S[m]}</button>`).join('')}</div>
      <div class="rp-nav"><button data-act="repgo" data-id="${rep.m}|${R.a - 1}" aria-label="‹">‹</button><b>${esc(repTitle(rep.m, rep.d))}</b><button data-act="repgo" data-id="${rep.m}|${R.full}" aria-label="›" ${R.full > d0 ? 'disabled' : ''}>›</button>
        ${d0 >= R.a && d0 < R.full ? '' : `<button data-act="repgo" data-id="${rep.m}|${d0}">${L.today}</button>`}</div>
      <input type="date" class="day-pick" value="${fromDay(rep.d)}" max="${fromDay(d0)}" aria-label="${S.pick}"></div>
    <div class="rp-nums">
      <div class="rp-money"><small>${S.paid}</small><b>${esc(mList(R.paid))}</b>${R.split.map(([k, v]) => `<span>${k ? L['pm_' + k] : S.noMethod}: ${esc(mList(v))}</span>`).join('')}</div>
      <div><small>${L.repOccL}</small><b>${R.pct}%</b><span>${L.repOcc(R.occ, R.cap)}</span>${R.apts ? `<span>${L.aptT}: ${R.aptPct}%</span>` : ''}</div>
      <div><small>${S.moves}</small><b>${R.arr} / ${R.dep}</b></div>
      <div class="${R.debt.length ? 'r' : ''}"><small>${S.debt}</small><b>${esc(mList(R.debt.map(b => [debtOf(b), b.currency])))}</b>${R.debt.length ? `<span>${S.debtN(R.debt.length)}</span>` : ''}</div>
    </div>
    ${rep.m === 'day'
      ? `<section><h2>${S.pays}</h2>${R.pays.length ? `<table class="rp-pays">${R.pays.map(e => `<tr><td>${clock(e.at)}</td><td>${esc(e.name)}</td><td>${e.method && L['pm_' + e.method] ? L['pm_' + e.method] : ''}</td><td>${esc(money(e.amount, e.cur))}</td></tr>`).join('')}</table>` : `<p class="empty">${S.noPays}</p>`}</section>`
      : `<section><h2>${S.bars[rep.m]}</h2>${repBars(L, R)}</section>`}
    ${big && R.guests ? `<details ${open ? 'open' : ''}><summary>${S.more}</summary>
      <h3>${L.repByCh}</h3><div class="rep-wrap">${channelTable(L, R, 'rep-t')}</div>
      <h3>${L.repTax}</h3><table class="rep-t kv">${taxRows(L, R.tax).map(([k, v]) => `<tr><td>${k}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table>
      <p class="note">${S.note}</p><button class="tag" data-act="channels">${L.chBtn}</button></details>` : ''}
    <div class="rp-foot"><button class="tag" data-act="repprint">${L.repPrint}</button>${from == null || from > R.a ? `<p>${S.since(from == null ? null : fmtDate(fromDay(from)))}</p>` : ''}</div>`;
  box.querySelector('.day-pick').onchange = e => { if (e.target.value) { rep.d = Math.min(toDay(e.target.value), d0); renderReports(); } };
}

function printReport() {
  const L = t(), S = L.rp, R = periodReport(rep.m, rep.d), title = `${S.t} — ${repTitle(rep.m, rep.d)}`;
  const rows = [[L.hostelTitle, state.hostel?.name || ''], [S.paid, mList(R.paid)], ...R.split.map(([k, v]) => [`— ${k ? L['pm_' + k] : S.noMethod}`, mList(v)]),
    [L.repOccL, `${R.pct}% (${L.repOcc(R.occ, R.cap)})`], ...(R.apts ? [[L.aptT, `${R.aptPct}%`]] : []), [S.moves, `${R.arr} / ${R.dep}`], [S.debt, mList(R.debt.map(b => [debtOf(b), b.currency]))]];
  const big = rep.m === 'month' || rep.m === 'year';
  printLines(title, rows, big && R.guests ? `<h2>${esc(L.repByCh)}</h2>${channelTable(L, R, 'ev')}<h2>${esc(L.repTax)}</h2><table>${taxRows(L, R.tax).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table><p>${esc(S.note)}</p>` : '');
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
  report: () => { closeSheet(); showView('reports'); },
  repgo: v => { const [m, d] = v.split('|'); rep = { m, d: Math.min(+d, todayN()) }; renderReports(); },
  repprint: () => printReport(),
  channels: () => needOwner(() => openSheet('channels')),
});
