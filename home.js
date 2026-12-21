// Главный экран по наброску: слева «Оплаты», «Гости», «Комнаты»; по центру схема этажей; справа сводка дня,
// «История», «Нежелательные», «Админ». Нажатие открывает упрощённое окно. Все цифры — из state (app.js).
'use strict';

let homeDay = null, homeWin = null;          // день, который показывает схема (номер дня, как toDay)
let floorMode = 'all';       // 'all' или id этажа
let sheetState = null;       // какое окно открыто: { k, arg }

// ---------- расчёты
const todayN = () => toDay(todayStr());
const debtOf = b => Math.max(0, totalOf(b) - (b.paid || 0));
const money = (n, cur = 'RSD') => `${new Intl.NumberFormat(LOCALE[lang]).format(n)} ${cur}`;
const sumByCur = items => Object.entries(items.reduce((m, [n, c]) => (m[c || 'RSD'] = (m[c || 'RSD'] || 0) + n, m), {}));
const moneyList = items => sumByCur(items).map(([c, n]) => money(n, c)).join(' + ');
const bedOf = id => allBeds().find(x => x.id === id);
const shortPlace = id => { const b = bedOf(id); return !b ? '' : b.room.private ? `${b.room.name} · Private` : `${b.room.name} · ${t().bedN(b.n)}`; };
const roomOf = id => bedOf(id)?.room.name || '';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ini = n => esc((n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase());
const isToday = iso => iso && fromDay(Math.floor((Date.parse(iso) - new Date().getTimezoneOffset() * 6e4) / 864e5)) === todayStr();
const timeOf = iso => { const d = new Date(iso); return isToday(iso) ? d.toTimeString().slice(0, 5) : `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`; };

function today() {
  const d = todayN(), ds = todayStr();
  const inHouse = state.bookings.filter(b => b.status === 'in' && toDay(b.from) <= d && d <= toDay(b.to));
  return {
    inHouse,
    arrivals: state.bookings.filter(b => b.from === ds && b.status === 'booked'),
    departures: state.bookings.filter(b => b.to === ds && b.status === 'in'),
    departed: state.bookings.filter(b => b.to === ds && b.status === 'out'),
    noKarton: inHouse.filter(b => !b.kartonAt),
    noEt: [...inHouse, ...state.bookings.filter(b => b.from === ds && b.status === 'booked')].filter(b => etMissing(b).length),
    debtors: state.bookings.filter(b => b.status !== 'booked' && debtOf(b) > 0),
    paidToday: (state.log || []).filter(e => e.type === 'paid' && isToday(e.at)),
  };
}
const nightOcc = day => state.bookings.filter(b => occupiesNight(b, day));

// ---------- главный экран
function renderHome() {
  const L = t(), d = todayN(), T = today(), beds = allBeds();
  if (homeDay == null) homeDay = d;
  const name = (state.hostel?.name || '').replace(/^hostel\s+/i, '');
  $('#brand-name').textContent = name || L.brand;
  $('#shift-chip').innerHTML = shiftChip(L);
  document.title = state.hostel?.name || L.title;
  const dateStr = new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  $('#dateline').innerHTML = `<b>${dateStr[0].toUpperCase() + dateStr.slice(1)}</b>${state.hostel?.city ? ' · ' + esc(state.hostel.city) : ''}<span class="meta-x"> · ${L.meta(state.floors.length, beds.length)}</span>`;

  const occTonight = nightOcc(d).length, pct = beds.length ? Math.round(occTonight / beds.length * 100) : 0;
  const floorsMeters = state.floors.map(f => {
    const fb = beds.filter(b => b.floor === f), busy = nightOcc(d).filter(b => fb.some(x => x.id === b.bed)).length;
    const filled = fb.length ? Math.round(busy / fb.length * 10) : 0;
    return `<div class="floorline"><span>${esc(floorName(f))}</span><span>${busy} / ${fb.length}</span></div><div class="meter">${'<i class="f"></i>'.repeat(filled)}${'<i></i>'.repeat(10 - filled)}</div>`;
  }).join('');
  const debtSum = T.debtors.map(b => [debtOf(b), b.currency]);
  const paidSum = T.paidToday.map(e => [e.amount, e.cur]);
  if (homeWin == null || homeDay < homeWin || homeDay > homeWin + 7) homeWin = homeDay === d ? d - 1 : homeDay - 1;
  const days = Array.from({ length: 8 }, (_, i) => homeWin + i);
  const iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const wd = n => new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'short', timeZone: 'UTC' }).format(new Date(n * 864e5)).replace('.', '');
  const log = (state.log || []).slice(-4).reverse();
  const brief = T.arrivals.length + T.departures.length ? L.brief(T.arrivals.length, T.departures.length) : L.briefQuiet;
  const bl = state.blacklist || [];

  $('#home-view').innerHTML = `
    <div class="col">
      <button class="ticket" data-open="pay"><div class="no"><span>No. 01</span></div>
        ${T.debtors.length ? `<span class="seal">${T.debtors.length}</span>` : ''}<h3>${L.pay}</h3>
        <div class="num">${debtSum.length ? esc(moneyList(debtSum)).replace(/ (RSD|EUR|USD)/g, '<small>$1</small>') : '0'}</div>
        <div class="sub">${T.debtors.length ? L.payOwe(T.debtors.length) : L.payNone}${paidSum.length ? ' · ' + L.paidTodayS(moneyList(paidSum)) : ''}</div></button>
      <button class="ticket" data-open="guests"><div class="no"><span>No. 02</span></div>
        ${T.arrivals.length ? `<span class="seal y">${T.arrivals.length}</span>` : ''}<h3>${L.guests}</h3>
        <div class="num">${T.inHouse.length}<small>${L.inHostel}</small></div>
        <div class="trio"><div><b>${T.arrivals.length}</b><small>${L.arrive}</small></div><div><b>${T.departures.length}</b><small>${L.leave}</small></div><div><b>${T.noKarton.length}</b><small>${L.noKarton}</small></div></div></button>
      <button class="ticket" data-open="rooms"><div class="no"><span>No. 03</span><span>${occTonight} / ${beds.length}</span></div>
        <h3>${L.rooms}</h3><div class="num">${pct}<small>%</small></div><div class="sub">${L.freeBeds(beds.length - occTonight)}</div>${floorsMeters}</button>
    </div>

    <section class="scheme">
      <div class="s-top">
        <div><h2>${L.schemeT}</h2><span class="hint">${L.clickRoom}</span></div>
        ${state.floors.length > 1 ? `<div class="seg" id="seg">${[['all', L.bothFloors], ...state.floors.map(f => [f.id, floorName(f)])].map(([k, v]) => `<button data-f="${k}" class="${k === floorMode ? 'on' : ''}">${esc(v)}</button>`).join('')}</div>` : ''}
      </div>
      <div class="days" id="days"><button class="nav" data-jump="${homeDay - 7}" title="−7">‹</button>${days.map(n => `<button data-d="${n}" class="${n === homeDay ? 'on' : ''}">${n === d ? L.today : wd(n)}<b>${new Date(n * 864e5).getUTCDate()}</b></button>`).join('')}<button class="nav" data-jump="${homeDay + 7}" title="+7">›</button>${days.includes(d) ? '' : `<button class="nav" data-jump="${d}">${L.today}</button>`}<input type="date" class="day-pick" value="${iso(homeDay)}"></div>
      <div class="legend"><span><i></i>${L.lFree}</span><span><i style="background:var(--ink)"></i>${L.lBusy}</span><span><i style="background:var(--mustard);border-color:var(--mustard)"></i>${L.lArr}</span><span><i style="background:var(--red);border-color:var(--red)"></i>${L.lDebt}</span><span><i style="background:var(--mus-l)"></i>${L.lRoomPart}</span><span><i class="hatch"></i>${L.lRoomFull}</span></div>
      <div class="stage" id="stage"><div class="iso" id="iso"></div><div class="tip" id="tip"></div></div>
      <div class="s-foot" id="s-foot"></div>
    </section>

    <div class="col">
      <div class="brief" data-cap="${L.today}">${brief}${T.noKarton.length ? L.briefKarton(T.noKarton.map(b => esc(b.name)).join(', ')) : ''}</div>
      <button class="ticket" data-open="hist"><div class="no"><span>No. 04</span></div><h3>${L.hist}</h3>
        ${log.length ? `<ul class="ledger">${log.map(e => `<li><time>${timeOf(e.at)}</time><span><b>${esc(e.name)}</b> — ${evText(e)}</span></li>`).join('')}</ul>` : `<div class="sub" style="margin-top:8px">${L.histEmpty}</div>`}</button>
      <button class="ticket" data-open="nw"><div class="no"><span>No. 05</span></div><h3>${L.nw}</h3>
        <div class="num">${bl.length}<small>${L.onList}</small></div><div class="sub">${L.nwSub}</div></button>
      ${shiftTile(L)}
    </div>`;
  drawScheme();
  $('#home-view').querySelectorAll('[data-open]').forEach(b => b.onclick = () => openSheet(b.dataset.open));
  const seg = $('#seg');
  if (seg) seg.onclick = e => { const b = e.target.closest('button'); if (!b) return; floorMode = b.dataset.f; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); placeFloors(); };
  $('#days .day-pick').onchange = e => { if (e.target.value) { homeDay = toDay(e.target.value); renderHome(); } };
  $('#days').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.jump) { homeDay = +b.dataset.jump; renderHome(); return; } homeDay = +b.dataset.d; $('#days').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); drawScheme(); };
}

function evText(e) {
  const ev = t().ev, f = ev[e.type];
  if (!f) return esc(e.type);
  return e.type === 'paid' ? f(money(e.amount, e.cur)) : f(esc(roomOf(e.bed)));
}

// ---------- изометрическая схема: этажи друг над другом, комнаты в два ряда вдоль коридора
const FLOOR_GAP = 270;
function drawScheme() {
  const L = t(), iso = $('#iso'), tip = $('#tip'), stage = $('#stage'), day = homeDay;
  const occ = nightOcc(day), beds = allBeds();
  iso.replaceChildren();
  const n = state.floors.length;
  // масштаб общий для всех этажей: самый широкий этаж занимает 540 px
  const lays = state.floors.map(fl => layoutOf(fl, true));
  const S = 540 / Math.max(...lays.map(l => l.w), 1), isoH = Math.min(260, Math.max(...lays.map(l => l.h)) * S);
  iso.style.height = `${isoH}px`;
  iso.style.marginTop = `${(n - 1) * FLOOR_GAP - 20}px`;
  stage.style.minHeight = `${(n - 1) * FLOOR_GAP + isoH + 90}px`;
  state.floors.forEach((fl, fi) => {
    const rooms = state.rooms.filter(r => r.floorId === fl.id);
    const fb = beds.filter(b => b.floor === fl), fbusy = occ.filter(b => fb.some(x => x.id === b.bed)).length;
    const f = el('div', 'floor'); f.dataset.f = fl.id; f.dataset.i = fi;
    f.innerHTML = `<div class="slab"></div><div class="flabel">${esc(floorName(fl))}<small>${fbusy}/${fb.length}</small></div>`;
    const lay = lays[fi], s = Math.min(S, 260 / lay.h);
    Object.assign(f.style, { right: 'auto', bottom: 'auto', width: `${lay.w * s}px`, height: `${lay.h * s}px` });
    const plan = el('div', 'plan abs');
    lay.items.forEach(it => {
      const room = it.kind === 'room' ? rooms.find(r => r.id === it.roomId) : null;
      if (it.kind === 'room' && !room) return;
      const node = room ? roomBox(room) : el('div', `fix fix-${it.kind}`);
      if (!room) node.innerHTML = `<span>${esc(fixLabel(it))}</span>`;
      Object.assign(node.style, { position: 'absolute', left: `${it.x * s + 2}px`, top: `${it.y * s + 2}px`, width: `${it.w * s - 4}px`, height: `${it.h * s - 4}px` });
      plan.append(node);
    });
    f.append(plan);
    iso.append(f);
  });
  placeFloors();

  function roomBox(room) {
    const rb = beds.filter(b => b.room === room);
    const list = rb.map(bed => ({ bed, b: occ.find(x => x.bed === bed.id) }));
    const busy = list.filter(x => x.b).length;
    const box = el('div', 'room ' + (busy === rb.length ? 'st-full' : busy ? 'st-part' : 'st-free'));
    box.style.flex = `${room.private ? 3 : Math.max(room.beds, 3)} 1 0`;
    const dots = list.map(({ b }) => `<i class="bed ${!b ? '' : b.status !== 'booked' && debtOf(b) > 0 ? 'busy debt' : toDay(b.from) === day ? 'busy arr' : 'busy'}"></i>`).join('');
    box.innerHTML = `<span class="rn">${esc(room.name)}</span><span class="rs">${room.private ? L.priv : t().dormSize(room.beds)}</span><div class="beds">${dots}</div>`;
    const debts = list.filter(x => x.b && x.b.status !== 'booked' && debtOf(x.b) > 0).length, arr = list.filter(x => x.b && toDay(x.b.from) === day).length;
    box.onmousemove = e => {
      const s = stage.getBoundingClientRect();
      tip.innerHTML = `<b>${L.room(esc(room.name))} · ${room.private ? L.priv : t().dormSize(room.beds)}</b>${L.occ(busy, rb.length)}${debts ? ` · ${L.debtW}: ${debts}` : ''}${arr ? ` · ${L.arrW}: ${arr}` : ''}`;
      tip.style.left = `${e.clientX - s.left + 14}px`; tip.style.top = `${e.clientY - s.top + 14}px`; tip.style.opacity = 1;
    };
    box.onmouseleave = () => { tip.style.opacity = 0; };
    box.onclick = () => openSheet('room', room.id);
    return box;
  }

  // итог по выбранной ночи
  const free = beds.length - occ.length;
  const privs = state.rooms.filter(r => r.private), privFree = privs.filter(r => !occ.some(b => bedOf(b.bed)?.room === r)).length;
  const best = state.rooms.filter(r => !r.private).map(r => [r, beds.filter(b => b.room === r && !occ.some(x => x.bed === b.id)).length]).sort((a, b) => b[1] - a[1])[0];
  $('#s-foot').innerHTML = `<div><b>${free}</b><small>${L.fFree}</small></div><div><b>${privFree} / ${privs.length}</b><small>${L.fPriv}</small></div>` +
    `<div><b>${best && best[1] ? esc(best[0].name) : '—'}</b><small>${L.fBest}${best && best[1] ? ': ' + best[1] : ''}</small></div><button data-view="grid">${L.navGrid} →</button>`;
}

function placeFloors() {
  const k = state.floors.findIndex(f => f.id === floorMode);
  $('#iso')?.querySelectorAll('.floor').forEach(f => {
    const i = +f.dataset.i;
    f.style.transform = `translateZ(${i * FLOOR_GAP + (k >= 0 && i > k ? 250 : 0)}px)`;
    f.style.opacity = k < 0 || i === k ? 1 : i > k ? 0 : .08;
    f.style.pointerEvents = k < 0 || i === k ? '' : 'none';
  });
}

// ---------- упрощённые окна
const ov = $('#overlay'), sheet = $('#sheet');
const head = (title, note) => `<header><div><h2>${title}</h2><small>${note}</small></div><button class="x" data-x>×</button></header>`;
const guestLi = (b, sub, right = '') => `<li><span class="ini">${ini(b.name)}</span><button class="who" data-act="open" data-id="${b.id}"><b>${esc(b.name)}</b><small>${sub}</small></button>${right}</li>`;
const btn = (act, id, text, cls = '') => `<button class="tag ${cls}" data-act="${act}" data-id="${id}">${text}</button>`;
const list = items => items.length ? `<ul class="list">${items.join('')}</ul>` : `<p class="empty">${t().nothing}</p>`;

const SHEETS = {
  pay: L => {
    const T = today();
    return head(L.payT, L.payS) + list(T.debtors.map(b => guestLi(b, `${shortPlace(b.bed)} · ${P(nightsOf(b), 'night')}`,
        `<span class="tag red">${money(debtOf(b), b.currency)}</span>${btn('payfull', b.id, L.markPaid, 'go')}`))) +
      `<div class="sec">${L.paidToday}</div>` + list(T.paidToday.slice().reverse().map(e => `<li><span class="ini">${ini(e.name)}</span><span class="who"><b>${esc(e.name)}</b><small>${timeOf(e.at)} · ${esc(roomOf(e.bed))}</small></span><span class="tag">${money(e.amount, e.cur)}</span></li>`));
  },
  guests: L => {
    const T = today();
    return head(L.gT, L.gS(T.inHouse.length)) +
      `<div class="sec">${L.gArr(T.arrivals.length)}</div>` + list(T.arrivals.map(b => guestLi(b, `${shortPlace(b.bed)} · ${P(nightsOf(b), 'night')}${b.paid ? '' : ''}`, btn('checkin', b.id, L.checkin, 'go')))) +
      `<div class="sec">${L.gLeave(T.departures.length + T.departed.length)}</div>` + list([
        ...T.departures.map(b => guestLi(b, `${shortPlace(b.bed)}${debtOf(b) ? ' · ' + L.debtW + ' ' + money(debtOf(b), b.currency) : ''}`,
          (debtOf(b) ? btn('open', b.id, L.collect, 'red') : '') + btn('checkout', b.id, L.checkout))),
        ...T.departed.map(b => guestLi(b, `${shortPlace(b.bed)} · ${L.left}`, '<span class="tag">✓</span>'))]) +
      `<div class="sec">${L.gKarton(T.noKarton.length)}</div>` + list(T.noKarton.map(b => guestLi(b, shortPlace(b.bed), btn('open', b.id, L.karton, 'y')))) +
      `<div class="sec">${L.gEt(T.noEt.length)}</div>` + list(T.noEt.map(b => guestLi(b, `${shortPlace(b.bed)} · ${esc(etMissing(b).map(k => L.req[k]).join(', '))}`, btn('open', b.id, L.etFill, 'y'))));
  },
  rooms: L => {
    const occ = nightOcc(todayN()), beds = allBeds();
    return head(L.rT, L.rS(occ.length, beds.length)) + `<ul class="list">${roomsOrdered().map(r => {
      const rb = beds.filter(b => b.room === r), free = rb.filter(b => !occ.some(x => x.bed === b.id)).length;
      return `<li><span class="ini">${esc(r.name)}</span><button class="who" data-act="room" data-id="${r.id}"><b>${r.private ? L.priv : t().dormSize(r.beds)}</b><small>${esc(floorName(state.floors.find(f => f.id === r.floorId)))}</small></button><span class="tag ${free ? '' : 'red'}">${free ? L.freeN(free) : L.full}</span></li>`;
    }).join('')}</ul><button class="more" data-view="grid">${L.navGrid} →</button>`;
  },
  room: (L, id) => {
    const r = state.rooms.find(x => x.id === id); if (!r) return '';
    const day = homeDay ?? todayN(), occ = nightOcc(day), rb = allBeds().filter(b => b.room === r);
    const busy = rb.filter(b => occ.some(x => x.bed === b.id)).length;
    const dayStr = fmtDate(fromDay(day));
    return head(L.room(esc(r.name)), `${esc(floorName(state.floors.find(f => f.id === r.floorId)))} · ${r.private ? L.priv : t().dormSize(r.beds)} · ${L.occ(busy, rb.length)} · ${dayStr}`) +
      `<ul class="list">${rb.map(bed => {
        const b = occ.find(x => x.bed === bed.id);
        if (!b) return `<li><span class="ini dashed">${bed.n}</span><span class="who"><b class="muted-b">${L.free}</b><small>${t().bedN(bed.n)}</small></span>${btn('book', bed.id, L.place, 'go')}</li>`;
        const tag = b.status !== 'booked' && debtOf(b) > 0 ? `<span class="tag red">${L.debtW} ${money(debtOf(b), b.currency)}</span>` : toDay(b.from) === day ? `<span class="tag y">${L.arrW}</span>` : b.price ? `<span class="tag">${L.paidW}</span>` : '';
        return guestLi(b, `${t().bedN(bed.n)} · ${L.until(fmtDate(b.to))}`, tag);
      }).join('')}</ul><button class="more" data-view="grid">${L.navGrid} →</button>`;
  },
  nw: L => {
    const bl = state.blacklist || [];
    return head(L.nwT, L.nwS) + (bl.length ? `<ul class="list">${bl.map(x => `<li><span class="ini">${ini(x.name)}</span><span class="who"><b>${esc(x.name)}</b><small>${[x.doc, x.reason].filter(Boolean).map(esc).join(' · ')}</small></span><button class="x" data-act="nwdel" data-id="${x.id}">×</button></li>`).join('')}</ul>` : `<p class="empty">${L.nwEmpty}</p>`) +
      `<form class="nw-form" id="nw-form"><input name="name" placeholder="${L.nwName}" required><input name="doc" placeholder="${L.nwDoc}"><input name="reason" placeholder="${L.nwReason}"><button class="tag go">${L.nwAdd}</button></form><p class="note">${L.nwNote}</p>`;
  },
  search: (L, q) => {
    const nq = norm(q);
    const hits = state.bookings.filter(b => [b.name, b.docNumber, b.phone, b.email, roomOf(b.bed)].some(v => norm(v).includes(nq)))
      .sort((a, b) => b.from.localeCompare(a.from)).slice(0, 40);
    return head(L.searchT(esc(q)), '') + (hits.length ? `<ul class="list">${hits.map(b => guestLi(b, `${shortPlace(b.bed)} · ${fmtDate(b.from)} → ${fmtDate(b.to)}`)).join('')}</ul>` : `<p class="empty">${L.searchNone}</p>`);
  },
};
Object.assign(SHEETS, STAFF_SHEETS);

function openSheet(k, arg) {
  sheetState = { k, arg };
  if (k !== 'pin') pinCtx = null;
  sheet.innerHTML = SHEETS[k](t(), arg);
  ov.classList.add('open');
  const nf = $('#nw-form');
  if (nf) nf.onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries(['name', 'doc', 'reason'].map(f => [f, nf.elements[f].value.trim()]));
    if (!v.name) return;
    (state.blacklist = state.blacklist || []).push({ id: crypto.randomUUID(), added: new Date().toISOString(), ...v });
    save(); render(); openSheet('nw');
  };
  wireStaffForms();
}
const closeSheet = () => { ov.classList.remove('open'); sheetState = null; pinCtx = null; };
function refreshSheet() { if (sheetState && ov.classList.contains('open')) openSheet(sheetState.k, sheetState.arg); }

ov.addEventListener('click', e => {
  if (e.target === ov || e.target.closest('[data-x]:not([data-act])')) return closeSheet();
  if (e.target.closest('form')) return;
  const a = e.target.closest('[data-act]'); if (!a) return;
  const id = a.dataset.id, b = state.bookings.find(x => x.id === id);
  switch (a.dataset.act) {
    case 'open': closeSheet(); if (b) openDialog(b); return;
    case 'book': { closeSheet(); const day = homeDay ?? todayN(); openDialog(null, { bed: id, from: fromDay(day), to: fromDay(day + 1) }); return; }
    case 'room': openSheet('room', id); return;
    case 'checkin': b.status = 'in'; logEvent('in', b); break;
    case 'checkout': b.status = 'out'; logEvent('out', b); break;
    case 'payfull': { const add = debtOf(b); b.paid = (b.paid || 0) + add; logEvent('paid', b, { amount: add }); break; }
    case 'nwdel': state.blacklist = (state.blacklist || []).filter(x => x.id !== id); break;
    default: if (STAFF_ACTIONS[a.dataset.act]) STAFF_ACTIONS[a.dataset.act](id); return;
  }
  save(); render(); refreshSheet();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('open')) closeSheet(); });

// ---------- поиск, переключение главная / сетка
$('#search').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const q = e.target.value.trim();
  if (q.length >= 2) openSheet('search', q);
});
function showView(v) {
  const hash = { grid: '#raspored', plan: PLAN_HASH }[v] || '';
  $('#home-view').hidden = v !== 'home';
  $('#grid-view').hidden = v !== 'grid';
  $('#plan-view').hidden = v !== 'plan';
  document.querySelectorAll('.views [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search);
  if (v === 'grid') scrollToToday();
  if (v === 'plan') renderPlan();
}
window.addEventListener('hashchange', () => { if (location.hash === PLAN_HASH) showView('plan'); });
document.addEventListener('click', e => {
  const v = e.target.closest('[data-view]'); if (!v) return;
  if (ov.classList.contains('open')) closeSheet();
  showView(v.dataset.view);
});
$('#go-home').onclick = () => showView('home');
$('#shift-chip').onclick = () => openSheet('shift');

renderHome();
showView(location.hash === '#raspored' ? 'grid' : location.hash === PLAN_HASH ? 'plan' : 'home');
