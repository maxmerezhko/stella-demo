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
const shortPlace = id => { const b = bedOf(id); return !b ? '' : b.room.apt ? b.label : oneUnit(b.room) ? `${b.room.name} · Private` : `${b.room.name} · ${t().bedN(b.n)}`; };
const roomOf = id => (bedOf(id)?.room || state.rooms.find(r => r.id === id))?.name || '';
// «Soba 103» — подпись записи об уборке в журнале; кровать дописывает evText
const cleanName = key => { const r = state.rooms.find(x => x.id === key || key.startsWith(x.id + '-')); return !r ? '' : r.apt ? r.name : t().room(r.name); };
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
const nightOcc = day => state.bookings.filter(b => occupiesNight(b, day) && !aptOf(b.bed));

// ---------- главный экран
function renderHome() {
  const L = t(), d = todayN(), T = today(), beds = hostelBeds();
  if (homeDay == null) homeDay = d;
  const name = (state.hostel?.name || '').replace(/^hostel\s+/i, '');
  $('#brand-name').textContent = name || L.brand;
  $('#shift-chip').innerHTML = shiftChip(L);
  $('#nav-reports').hidden = CLOUD && !ownerOpen();   // с сервером отчёты видит только владелец
  document.title = state.hostel?.name || L.title;
  $('#nav-apt').hidden = !aptsOf().length && !ownerOpen();
  if (CLOUD && cloud.me?.role === 'cleaner') return;   // уборщица видит только свой раздел
  const dateStr = new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  $('#dateline').textContent = dateStr[0].toUpperCase() + dateStr.slice(1);

  const occ = nightOcc(d), debtSum = T.debtors.map(b => [debtOf(b), b.currency]);
  const row = (b, cells, act) => `<tr><td class="n"><button class="lnk" data-act="open" data-id="${b.id}">${esc(b.name)}</button></td><td class="m">${esc(shortPlace(b.bed))}</td>${cells}<td class="a">${act}</td></tr>`;
  const sec = (title, note, rows) => `<section><h2>${title}<span>${note}</span></h2>${rows.length ? `<table>${rows.join('')}</table>` : `<p class="empty">${L.nothing}</p>`}</section>`;
  const debtCell = b => debtOf(b) ? `<td class="debt">${L.debtW} ${money(debtOf(b), b.currency)}</td>` : `<td class="m">${b.price ? L.paidW : ''}</td>`;

  const arr = T.arrivals.map(b => row(b, `<td class="m">${P(nightsOf(b), 'night')}</td>`, btn('checkin', b.id, L.checkin, 'go')));
  const dep = [...T.departures.map(b => row(b, debtCell(b), (debtOf(b) ? btn('payfull', b.id, L.collect) : '') + btn('checkout', b.id, L.checkout))),
    ...T.departed.map(b => row(b, `<td class="m">${L.left}</td>`, ''))];
  const debts = T.debtors.map(b => row(b, `<td class="debt">${money(debtOf(b), b.currency)}</td>`, btn('payfull', b.id, L.collect)));
  const etRows = T.noEt.map(b => row(b, `<td class="m">${esc(etMissing(b).map(k => L.req[k]).join(', '))}</td>`, btn('open', b.id, L.etFill)));
  const kart = T.noKarton.map(b => row(b, `<td class="tagc">${L.noKarton}</td>`, btn('open', b.id, L.karton)));

  const sh = currentShift(), who = onShift(), st = sh && who ? statsOf(shiftEvents(sh)) : null;
  const log = (state.log || []).slice(-6).reverse();
  const bl = state.blacklist || [];
  const roomsHtml = state.floors.map(f => `<div class="fl">${esc(floorName(f))}</div><div class="rooms">${roomsOrdered().filter(r => r.floorId === f.id).map(r => {
    const rb = beds.filter(b => b.room === r), busy = rb.filter(b => occ.some(x => x.bed === b.id)).length;
    return `<button class="room ${busy === rb.length ? 'full' : ''}" data-act="room" data-id="${r.id}"><b>${esc(r.name)}</b> ${busy}/${rb.length}<i style="--p:${rb.length ? busy / rb.length * 100 : 0}%"></i></button>`;
  }).join('')}</div>`).join('');

  const toClean = dirtyGroups().length;
  const night = typeof nightSections === 'function' ? nightSections(L, row, sec, btn) : { top: '', after: '' };
  $('#home-view').innerHTML = `
    <div class="main-col">
      <div class="sum">
        <button data-open="guests"><b>${T.inHouse.length}</b>${L.inHostel}</button>
        <button data-open="rooms"><b>${beds.length - occ.length} / ${beds.length}</b>${L.v4free}</button>
        ${toClean ? `<button data-view="clean"><b>${toClean}</b>${L.cn.sum}</button>` : ''}
        <button data-open="guests"><b>${T.arrivals.length}</b>${L.arrive}</button>
        <button data-open="guests"><b>${T.departures.length}</b>${L.leave}</button>
        <button data-open="pay" class="${T.debtors.length ? 'r' : ''}"><b>${debtSum.length ? esc(moneyList(debtSum)) : '0'}</b>${T.debtors.length ? L.payOwe(T.debtors.length) : L.payNone}</button>
      </div>
      ${night.top}
      ${flatScheme(L)}
      ${sec(L.v4arr, T.arrivals.length, arr)}
      ${night.after}
      ${sec(L.v4dep, T.departures.length + T.departed.length, dep)}
      ${sec(L.v4debt, debtSum.length ? esc(moneyList(debtSum)) : '', debts)}
      ${kart.length ? sec(L.v4kart, kart.length, kart) : ''}
      ${etRows.length ? sec(L.v4et, etRows.length, etRows) : ''}
    </div>
    <aside>
      <section><h2>${sh && who ? `${L.shift}: ${esc(who.name)}` : L.shift}<span>${sh && who ? L.since(clock(sh.start)) : ''}</span></h2>
        ${st ? `<table><tr><td>${L.v4taken}</td><td class="a">${esc(st.money)}</td></tr><tr><td>${L.stIn} / ${L.stOut}</td><td class="a">${st.in} / ${st.out}</td></tr></table>` : `<p class="empty">${staffList().length ? L.shiftNone : L.setupHint}</p>`}
        <div class="acts"><button class="tag" data-open="shift">${sh && who ? L.v4shiftBtn : L.v4shiftOpen}</button></div></section>
      <section><h2>${L.hist}<span><button class="lnk" data-open="hist">${L.v4all}</button></span></h2>
        ${log.length ? `<table class="log">${log.map(e => `<tr><td class="m">${timeOf(e.at)}</td><td><b>${esc(e.name)}</b> — ${evText(e)}</td></tr>`).join('')}</table>` : `<p class="empty">${L.histEmpty}</p>`}</section>
      <section><h2>${L.nw}<span>${bl.length}</span></h2><div class="acts"><button class="tag" data-open="nw">${L.v4openList}</button></div></section>
    </aside>`;
  $('#home-view').querySelectorAll('[data-open]').forEach(b => b.onclick = () => openSheet(b.dataset.open));
  $('#home-view').querySelectorAll('[data-day]').forEach(b => b.onclick = () => { homeDay = +b.dataset.day; renderHome(); });
  const dp = $('#home-view .day-pick'); if (dp) dp.onchange = () => { if (dp.value) { homeDay = toDay(dp.value); renderHome(); } };
}

// ---------- v4: плоская схема этажей (вид сверху), размеры в процентах — тянется под любой экран
function flatScheme(L) {
  const d = todayN(), day = homeDay, occ = nightOcc(day), beds = allBeds(), dirty = day === d ? dirtyMap() : new Map();
  const wd = n => new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'short', timeZone: 'UTC' }).format(new Date(n * 864e5)).replace('.', '');
  if (homeWin == null || day < homeWin || day > homeWin + 7) homeWin = day === d ? d - 1 : day - 1;
  const days = Array.from({ length: 8 }, (_, i) => homeWin + i);
  const iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const floors = state.floors.map(fl => {
    const lay = layoutOf(fl, true), fb = beds.filter(b => b.floor === fl), busy = occ.filter(b => fb.some(x => x.id === b.bed)).length;
    const pct = (v, all) => `${v / all * 100}%`;
    const items = lay.items.map(it => {
      const pos = `left:${pct(it.x, lay.w)};top:${pct(it.y, lay.h)};width:${pct(it.w, lay.w)};height:${pct(it.h, lay.h)}`;
      if (it.kind !== 'room') return `<div class="fx fx-${it.kind}" style="${pos}"><span>${esc(fixLabel(it))}</span></div>`;
      const r = state.rooms.find(x => x.id === it.roomId); if (!r) return '';
      const rb = fb.filter(b => b.room === r);
      const dots = rb.map(bed => {
        const b = occ.find(x => x.bed === bed.id);
        const c = !b ? (dirtyHas(dirty, bed.id) ? 'c' : '') : b.status !== 'booked' && debtOf(b) > 0 ? 'd' : toDay(b.from) === day && b.status === 'booked' ? 'a' : 'b';
        return `<i class="${c}" title="${b ? esc(b.name) : c === 'c' ? L.cn.need : L.free}"></i>`;
      }).join('');
      const nb = rb.filter(bed => occ.some(x => x.bed === bed.id)).length;
      return `<button class="rm ${nb === rb.length ? 'full' : nb ? 'part' : ''}" data-act="room" data-id="${r.id}" style="${pos}"><b>${esc(r.name)}</b><small>${nb}/${rb.length}</small><span class="dots">${dots}</span></button>`;
    }).join('');
    return `<div class="fp"><div class="fp-h"><b>${esc(floorName(fl))}</b><span>${L.occ(busy, fb.length)}</span></div><div class="fp-b" style="aspect-ratio:${lay.w}/${lay.h}">${items}</div></div>`;
  }).join('');
  return `<section class="scheme4"><h2>${L.schemeT}<span class="leg4"><span><i></i>${L.lFree}</span><span><i class="b"></i>${L.lBusy}</span><span><i class="a"></i>${L.lArr}</span><span><i class="d"></i>${L.lDebt}</span><span><i class="c"></i>${L.cn.need}</span></span></h2>
    <div class="days4"><button class="nav" data-day="${day - 7}" title="−7">‹</button>${days.map(n => `<button data-day="${n}" class="${n === day ? 'on' : ''}">${n === d ? L.today : wd(n)} <b>${new Date(n * 864e5).getUTCDate()}</b></button>`).join('')}<button class="nav" data-day="${day + 7}" title="+7">›</button>${days.includes(d) ? '' : `<button class="nav" data-day="${d}">${L.today}</button>`}<input type="date" class="day-pick" value="${iso(day)}"></div>
    <div class="fps">${floors}</div></section>`;
}

function evText(e) {
  const ev = t().ev, f = ev[e.type];
  if (!f) return esc(e.type);
  if (e.type === 'clean' || e.type === 'dirty') { const b = bedOf(e.bed); return f(b && !b.room.apt ? t().bedN(b.n) : ''); }
  return e.type === 'paid' ? f(money(e.amount, e.cur)) + (e.method && t()['pm_' + e.method] ? ` · ${t()['pm_' + e.method].toLowerCase()}` : '') : f(esc(roomOf(e.bed)));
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
    box.innerHTML = `<span class="rn">${esc(room.name)}</span><span class="rs">${room.private ? L.priv : t().dormSize(room.beds)}${room.sex ? (room.sex === 'M' ? ' ♂' : ' ♀') : ''}</span><div class="beds">${dots}</div>`;
    const debts = list.filter(x => x.b && x.b.status !== 'booked' && debtOf(x.b) > 0).length, arr = list.filter(x => x.b && toDay(x.b.from) === day).length;
    box.onmousemove = e => {
      const s = stage.getBoundingClientRect();
      tip.innerHTML = `<b>${L.room(esc(room.name))} · ${roomSize(room)}</b>${L.occ(busy, rb.length)}${debts ? ` · ${L.debtW}: ${debts}` : ''}${arr ? ` · ${L.arrW}: ${arr}` : ''}`;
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
      `<div class="sec">${L.gKarton(T.noKarton.length)}</div>` + list(T.noKarton.map(b => guestLi(b, shortPlace(b.bed), btn('open', b.id, L.karton, 'y'))));
  },
  rooms: L => {
    const occ = nightOcc(todayN()), beds = hostelBeds();
    return head(L.rT, L.rS(occ.length, beds.length)) + `<ul class="list">${roomsOrdered().map(r => {
      const rb = beds.filter(b => b.room === r), free = rb.filter(b => !occ.some(x => x.bed === b.id)).length;
      return `<li><span class="ini">${esc(r.name)}</span><button class="who" data-act="room" data-id="${r.id}"><b>${roomSize(r)}</b><small>${esc(floorName(state.floors.find(f => f.id === r.floorId)))}</small></button><span class="tag ${free ? '' : 'red'}">${free ? L.freeN(free) : L.full}</span></li>`;
    }).join('')}</ul><button class="more" data-view="grid">${L.navGrid} →</button>`;
  },
  room: (L, id) => {
    const r = state.rooms.find(x => x.id === id); if (!r) return '';
    const day = homeDay ?? todayN(), occ = nightOcc(day), rb = allBeds().filter(b => b.room === r);
    const busy = rb.filter(b => occ.some(x => x.bed === b.id)).length;
    const dirty = day === todayN() ? dirtyMap() : new Map();
    const dayStr = fmtDate(fromDay(day));
    return head(L.room(esc(r.name)), `${esc(floorName(state.floors.find(f => f.id === r.floorId)))} · ${roomSize(r)} · ${L.occ(busy, rb.length)} · ${dayStr}`) +
      `<ul class="list">${rb.map(bed => {
        const b = occ.find(x => x.bed === bed.id);
        if (!b) return `<li><span class="ini dashed">${bed.n}</span><span class="who"><b class="muted-b">${L.free}</b><small>${t().bedN(bed.n)}</small></span>${dirtyHas(dirty, bed.id) ? btn('cleaned', bed.id, L.cn.done, 'y') : ''}${btn('book', bed.id, L.place, 'go')}</li>`;
        const tag = b.status !== 'booked' && debtOf(b) > 0 ? `<span class="tag red">${L.debtW} ${money(debtOf(b), b.currency)}</span>` : toDay(b.from) === day ? `<span class="tag y">${L.arrW}</span>` : b.price ? `<span class="tag">${L.paidW}</span>` : '';
        return guestLi(b, [t().bedN(bed.n), L.until(fmtDate(b.to)), b.locker && `${L.lockerS} ${esc(b.locker)}`, b.towel && L.towelL.toLowerCase(), b.laundry && L.laundryL.toLowerCase()].filter(Boolean).join(' · '), tag);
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
  wireStaffForms(); wireAptForm();
}
const closeSheet = () => { ov.classList.remove('open'); sheetState = null; pinCtx = null; };
function refreshSheet() { if (sheetState && ov.classList.contains('open')) openSheet(sheetState.k, sheetState.arg); }

ov.addEventListener('click', e => {
  if (e.target === ov || e.target.closest('[data-x]:not([data-act])')) return closeSheet();
  if (e.target.closest('form')) return;
  doAct(e);
});
$('#home-view').addEventListener('click', doAct);
for (const id of ['#reports-view', '#clean-view', '#apt-view']) $(id).addEventListener('click', doAct);
function doAct(e) {
  const a = e.target.closest('[data-act]'); if (!a) return;
  const id = a.dataset.id, b = state.bookings.find(x => x.id === id);
  switch (a.dataset.act) {
    case 'open': closeSheet(); if (b) openDialog(b); return;
    case 'book': { closeSheet(); const day = homeDay ?? todayN(); openDialog(null, { bed: id, from: fromDay(day), to: fromDay(day + 1) }); return; }
    case 'room': openSheet('room', id); return;
    // основной гость апартамента заселяется и выезжает вместе со своей компанией
    case 'checkin':
      if (dirtyHas(dirtyMap(), b.bed) && !confirm(t().cn.sure)) return;
      for (const x of [b, ...matesOf(b).filter(m => m.status === 'booked')]) { x.status = 'in'; logEvent('in', x); } break;
    case 'checkout': for (const x of [b, ...matesOf(b).filter(m => m.status === 'in')]) { x.status = 'out'; logEvent('out', x); } break;
    case 'payfull': if (SHEETS.paymethod) return openSheet('paymethod', id); { const add = debtOf(b); b.paid = (b.paid || 0) + add; logEvent('paid', b, { amount: add }); break; }
    case 'nwdel': state.blacklist = (state.blacklist || []).filter(x => x.id !== id); break;
    default: if (STAFF_ACTIONS[a.dataset.act]) STAFF_ACTIONS[a.dataset.act](id); return;
  }
  save(); render(); refreshSheet();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('open')) closeSheet(); });

// ---------- поиск, переключение главная / сетка
$('#search').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const q = e.target.value.trim();
  if (q.length >= 2) openSheet('search', q);
});
function showView(v) {
  if (CLOUD && cloud.me?.role === 'cleaner') v = 'clean';
  if (v === 'reports' && !ownerOpen()) return needOwner(() => { closeSheet(); showView('reports'); });
  const hash = { grid: '#raspored', reports: '#izvestaji', clean: '#ciscenje', apt: '#apartmani', plan: PLAN_HASH }[v] || '';
  $('#home-view').hidden = v !== 'home';
  $('#grid-view').hidden = v !== 'grid';
  $('#plan-view').hidden = v !== 'plan';
  $('#reports-view').hidden = v !== 'reports';
  $('#clean-view').hidden = v !== 'clean';
  $('#apt-view').hidden = v !== 'apt';
  document.querySelectorAll('.views [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search);
  if (v === 'grid') scrollToToday();
  if (v === 'plan') renderPlan();
  if (v === 'reports') renderReports();
  if (v === 'clean') renderClean();
  if (v === 'apt') renderApt();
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
showView(location.hash === '#raspored' ? 'grid' : location.hash === '#izvestaji' && ownerOpen() ? 'reports' : location.hash === PLAN_HASH ? 'plan' : { '#ciscenje': 'clean', '#apartmani': 'apt' }[location.hash] || 'home');
