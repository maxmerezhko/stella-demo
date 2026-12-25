// Хостел: сетка коек (этажи → комнаты → койки × дни месяца). Данные — в общей базе на сервере (cloud.js),
// а в демо без сервера — в браузере (localStorage).
'use strict';

const STORE_KEY = 'hostel.v1';
const CLOUD = document.documentElement.hasAttribute('data-cloud');   // метку ставит сервер: данные общие, вход по паролю
const cloud = { me: null, save() {} };   // наполняет cloud.js
const monthTitle = (y, m) => { const s = new Intl.DateTimeFormat(LOCALE[lang], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m, 1))).replace(/\s?г\.$/, ''); return s[0].toUpperCase() + s.slice(1); };
const weekday = d => new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'short', timeZone: 'UTC' }).format(new Date(d * 864e5)).replace('.', '');

// Наш хостел: два этажа, по бланку Stella «PRVI SPRAT / DRUGI SPRAT» (23.12.2026). Номера комнат можно переименовать в окне «Этажи и комнаты».
// 'P' — двухместная: две кровати, каждый гость записан отдельно (ему нужны свои eTurista, картон и налог).
const room = (id, floorId, beds) => beds === 'P'
  ? { id, floorId, name: id.slice(1), beds: 2, private: true }
  : { id, floorId, name: id.slice(1), beds };
const defaultLayout = () => ({
  floors: [{ id: 'f1', name: '1. sprat' }, { id: 'f2', name: '2. sprat' }],
  rooms: [
    room('r101', 'f1', 'P'), room('r102', 'f1', 6), { ...room('r103', 'f1', 10), sex: 'M' },
    room('r104', 'f1', 6),   room('r105', 'f1', 4), room('r106', 'f1', 'P'),
    room('r201', 'f2', 'P'), room('r202', 'f2', 6), room('r203', 'f2', 8),
    room('r204', 'f2', 8),   room('r205', 'f2', 'P'), room('r206', 'f2', 'P'),
  ],
});

// ---------- даты: строки YYYY-MM-DD, считаем в UTC, чтобы не ловить сдвиги часовых поясов
const toDay = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const fromDay = d => new Date(d * 864e5).toISOString().slice(0, 10);
const todayStr = () => { const n = new Date(); return fromDay(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5); };
const fmtDate = s => { const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };

// Данные Stella Di Notte из открытых источников (Booking, Expedia, Trip.com, 17.12.2026). Адрес — кириллицей, как в белом картоне.
// Телефон и подписанта заполняет владелец в «Данных хостела».
// Откуда пришла бронь. «Напрямую» и «С улицы» есть всегда, площадки владелец правит в настройках
// (название, метка на сетке, комиссия в %). Комиссии по умолчанию — ориентир, сверить с договором.
const DEFAULT_CHANNELS = [
  { id: 'direct', fixed: true, short: '', pct: 0 }, { id: 'walkin', fixed: true, short: '', pct: 0 },
  { id: 'booking1', name: 'Booking.com 1', short: 'B1', pct: 15 }, { id: 'booking2', name: 'Booking.com 2', short: 'B2', pct: 15 },
  { id: 'expedia', name: 'Expedia', short: 'EX', pct: 18 },
  { id: 'hostelworld', name: 'Hostelworld', short: 'HW', pct: 15 }, { id: 'trip', name: 'Trip.com', short: 'TC', pct: 15 },
];
const channels = () => state.channels || DEFAULT_CHANNELS;
const channelOf = b => channels().find(c => c.id === (b.source || 'direct')) || { id: b.source, name: b.source, short: '?', pct: 0 };
const channelName = c => c.name || t()[c.id === 'walkin' ? 'srcWalkin' : 'srcDirect'];
function fillSourceSelect(sel, cur) {
  const list = channels().slice();
  if (cur && !list.some(c => c.id === cur)) list.push(channelOf({ source: cur }));
  sel.replaceChildren(...list.map(c => { const o = el('option', null, channelName(c)); o.value = c.id; return o; }));
}
const DEFAULT_HOSTEL = { name: 'Hostel Stella Di Notte', street: 'Дечанска 11', city: 'Београд', municipality: 'Стари град', phone: '', signer: '' };

// ---------- состояние
let state = load();
let view = (() => { const td = todayStr(); return { y: +td.slice(0, 4), m: +td.slice(5, 7) - 1 }; })();
let editingId = null;

function load() {
  if (!CLOUD) try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && Array.isArray(s.rooms) && Array.isArray(s.bookings)) return migrate(s);
  } catch (e) { /* пусто или битые данные — начинаем с нуля */ }
  return { ...defaultLayout(), hostel: { ...DEFAULT_HOSTEL }, bookings: [] };
}

// До 16.12.2026 этажей не было, а комнаты были по эскизу (6, 10, 4, 5, 8 коек + приватная).
// Переносим такие данные в план по этажам; заселения переезжают в похожую комнату.
const OLD_ROOM_MAP = { r6: 'r102', r10: 'r103', r4: 'r105', r5: 'r204', r8: 'r203', pr: 'r101', prr: 'r101', rrr: 'r101' };
function migrate(s) {
  // 17.12.2026 интерфейс переведён на сербский: «1 этаж» → «1. sprat».
  // Пустые поля данных хостела заполняем данными Stella Di Notte, заполненные не трогаем.
  s.hostel = s.hostel || {};
  for (const [k, v] of Object.entries(DEFAULT_HOSTEL)) if (!s.hostel[k]) s.hostel[k] = v;
  if (Array.isArray(s.floors)) { s.floors.forEach(f => { f.name = f.name.replace(/^(\d+) этаж$/, '$1. sprat'); }); return s; }
  const layout = defaultLayout();
  s.bookings.forEach(b => {
    const [rid, n] = b.bed.split('-');
    if (OLD_ROOM_MAP[rid]) b.bed = `${OLD_ROOM_MAP[rid]}-${n}`;
  });
  return { ...layout, bookings: s.bookings };
}
const save = () => CLOUD ? cloud.save() : localStorage.setItem(STORE_KEY, JSON.stringify(state));

// Журнал событий для «Истории» и «Оплат за сегодня». Пишется с 17.12.2026, прошлое не восстановить.
function logEvent(type, b, extra = {}) {
  state.log = state.log || [];
  // каждое событие подписано тем, кто на смене (если смена открыта)
  const sh = CLOUD ? currentShift() : (state.shifts || []).find(x => !x.end);
  state.log.push({ ...(CLOUD ? { k: crypto.randomUUID(), by: cloud.me?.id } : {}), at: new Date().toISOString(), type, id: b.id, name: b.name, bed: b.bed, cur: b.currency, ...(sh ? { by: sh.staffId, shift: sh.id } : {}), ...extra });
  // на сервере журнал не режем: по нему считаются отчёты за год
  if (!CLOUD && state.log.length > 5000) state.log.splice(0, state.log.length - 5000);
}

// Нежелательные гости: совпадение по номеру документа или по фамилии и имени (в любом порядке).
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\u0430-\u044f\u0451\u0452\u045b\u0458\u0459\u045a\u045f0-9]/g, '');
function blacklistMatch(last, first, doc) {
  const d = norm(doc), n1 = norm(last + first), n2 = norm(first + last);
  return (state.blacklist || []).find(x => (d.length > 3 && norm(x.doc) === d) || (n1.length > 3 && [n1, n2].includes(norm(x.name))));
}

// ---------- комнаты и койки
const roomsOrdered = (s = state) => s.floors.flatMap(f => s.rooms.filter(r => r.floorId === f.id));
const sexWord = r => r.sex === 'M' ? t().rMale : r.sex === 'F' ? t().rFemale : '';
const roomSize = r => r.private ? (r.beds > 1 ? `${t().priv}, ${P(r.beds, 'bed')}` : t().priv) : [t().dormSize(r.beds), sexWord(r)].filter(Boolean).join(', ');
const oneUnit = r => r.private && r.beds < 2;   // комната, где койку выбирать не из чего
const roomLabel = r => r.private ? `${r.name} · ${roomSize(r)}` : [r.name, P(r.beds, 'bed'), sexWord(r)].filter(Boolean).join(' · ');
// тип комнаты одним списком: общая смешанная / мужская / женская / Private
const ROOM_TYPES = () => [['dorm', t().rMixed], ['M', t().rMaleT], ['F', t().rFemaleT], ['private', 'Private']];
const roomType = r => r.private ? 'private' : r.sex || 'dorm';
function setRoomType(r, type) {
  const was = !!r.private;
  delete r.private; delete r.sex;
  if (type === 'private') { r.private = true; if (!was) r.beds = 2; } else { if (type !== 'dorm') r.sex = type; if (was) r.beds = Math.max(r.beds, 4); }
}
// Апартаменты лежат в state.rooms с пометкой apt, вне этажей: { id, floorId: 'apt', apt: true, name, beds: гостей, address, price, currency }.
// Сдаются целиком: место 1 — основной гость (даты и цена), места 2+ — остальные гости (свои eTurista, картон и налог, цена 0).
const APT_FLOOR = { id: 'apt', apt: true, get name() { return t().aptT; } };
const aptsOf = (s = state) => s.rooms.filter(r => r.apt);
const slotOf = bedId => +bedId.slice(bedId.lastIndexOf('-') + 1);
const aptOf = bedId => state.rooms.find(r => r.apt && bedId?.startsWith(r.id + '-')) || null;
const isMate = b => !!b.bed && slotOf(b.bed) > 1 && !!aptOf(b.bed);
const taxable = b => b.price > 0 || isMate(b);
const matesOf = m => { const r = aptOf(m.bed); return !r || slotOf(m.bed) > 1 ? [] : state.bookings.filter(b => b.id !== m.id && b.bed.startsWith(r.id + '-') && b.from < m.to && m.from < b.to); };
const bedsOf = (s = state) => [...roomsOrdered(s), ...aptsOf(s)].flatMap(r => {
  const floor = r.apt ? APT_FLOOR : s.floors.find(f => f.id === r.floorId);
  return Array.from({ length: r.beds }, (_, i) => ({
    id: `${r.id}-${i + 1}`, room: r, floor, n: i + 1,
    label: r.apt ? r.name + (i ? ` · ${t().guestN(i + 1)}` : '') : oneUnit(r) ? roomLabel(r) : `${r.name} · ${t().bedN(i + 1)}`,
  }));
});
const allBeds = () => bedsOf(state);
const hostelBeds = () => allBeds().filter(b => !b.room.apt);   // занятость хостела считается без апартаментов

// Уборка: что надо убрать, видно из журнала — выезд ставит пометку, «убрано» снимает. Ключ — кровать или вся комната.
function dirtyMap() {
  const m = new Map(), rooms = new Set(state.rooms.map(r => r.id)), beds = new Set(allBeds().map(b => b.id));
  for (const e of state.log || []) {
    if (!e.bed) continue;
    if (e.type === 'out' || e.type === 'dirty') m.set(e.bed, { at: e.at, id: e.id });
    else if (e.type === 'clean' || ((e.type === 'in' || e.type === 'booked') && e.id && m.get(e.bed)?.id === e.id)) m.delete(e.bed);   // выезд отменили — пометка уходит
  }
  for (const k of m.keys()) if (!rooms.has(k) && !beds.has(k)) m.delete(k);
  return m;
}
// апартамент убирают целиком, поэтому пометка на любом его месте — это пометка на весь
const dirtyHas = (m, bedId) => { const r = aptOf(bedId), id = bedId.slice(0, bedId.lastIndexOf('-')); return m.has(bedId) || m.has(id) || !!r && [...m.keys()].some(k => k.startsWith(r.id + '-')); };

// Как в карточке на эскизе («6/10/8»): этаж, комната и на сколько мест она рассчитана.
const placeText = bedId => {
  const b = allBeds().find(x => x.id === bedId);
  if (!b) return '';
  if (b.room.apt) return [t().aptT, b.label, b.room.address].filter(Boolean).join(' · ');
  return oneUnit(b.room)
    ? t().placePriv(floorName(b.floor), b.room.name)
    : t().placeDorm(floorName(b.floor), b.room.name, roomSize(b.room), b.n);
};

const nightsOf = b => toDay(b.to) - toDay(b.from);
// ---------- боравишна такса (Белград): за каждую ночь, в динарах.
// С 15.10.2026 — 240 RSD, раньше 160. Дети до 7 лет не платят, с 7 до 15 — половина.
// Другие льготы (инвалидность от 70 %, лечение) — галочка «освобождён» в карточке.
const TAX_RSD = [['2026-10-15', 240], ['0000-01-01', 160]];
const taxRate = day => { const ds = fromDay(day); return (TAX_RSD.find(([d]) => ds >= d) || [0, 0])[1]; };
function ageAt(birth, ds) {
  if (!birth || !ds) return null;
  const [by, bm, bd] = birth.split('-').map(Number), [y, m, d] = ds.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}
function taxOf(b) {
  if (b.taxExempt || !taxable(b) || !b.from || !b.to) return 0;
  const age = ageAt(b.birthDate, b.from);
  if (age != null && age < 7) return 0;
  let s = 0;
  for (let n = toDay(b.from); n < toDay(b.to); n++) s += taxRate(n);
  return Math.round(age != null && age < 15 ? s / 2 : s);
}
const taxInTotal = b => (b.currency || 'RSD') === 'RSD';
const totalOf = b => (b.price || 0) * nightsOf(b) + (taxInTotal(b) ? taxOf(b) : 0);
const isUnpaid = b => taxable(b) && (b.paid || 0) < totalOf(b);
const occupiesNight = (b, day) => toDay(b.from) <= day && day < toDay(b.to);

function conflict(bed, from, to, exceptId) {
  const f = toDay(from), e = toDay(to);
  return state.bookings.find(b => b.id !== exceptId && b.bed === bed && toDay(b.from) < e && f < toDay(b.to));
}
// Апартамент сдаётся одной компании: остальные гости живут не дольше основного. Меняются его даты или апартамент — они едут с ним.
function aptProblem(data, old) {
  const r = aptOf(data.bed);
  if (r && slotOf(data.bed) > 1) return state.bookings.some(m => m.id !== old?.id && m.bed === `${r.id}-1` && m.from <= data.from && data.to <= m.to) ? '' : t().aptNoMain;
  const mates = old ? matesOf(old) : [];
  if (!mates.length) return '';
  if (!r || mates.some(x => slotOf(x.bed) > r.beds)) return t().aptMates;
  const ids = new Set(mates.map(x => x.id));
  return mates.some(x => state.bookings.some(o => !ids.has(o.id) && o.bed === `${r.id}-${slotOf(x.bed)}` && o.from < data.to && data.from < o.to)) ? t().aptMates : '';
}
function moveMates(mates, old, now) {
  const r = aptOf(now.bed);
  for (const x of mates) {
    x.bed = `${r.id}-${slotOf(x.bed)}`;
    x.from = x.from === old.from || x.from < now.from || x.from >= now.to ? now.from : x.from;
    x.to = x.to === old.to || x.to > now.to || x.to <= x.from ? now.to : x.to;
  }
}

// ---------- отрисовка сетки
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

function render() {
  const first = Date.UTC(view.y, view.m, 1) / 864e5;
  const count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const today = toDay(todayStr());
  const days = Array.from({ length: count }, (_, i) => first + i);
  const beds = hostelBeds(), hostelIds = new Set(beds.map(b => b.id)), dirty = dirtyMap();
  const dayW = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--day-w'));

  $('#month-title').textContent = monthTitle(view.y, view.m);
  const grid = $('#grid');
  grid.replaceChildren();

  const dayCells = (row, fill) => {
    const wrap = el('div', 'days');
    days.forEach(d => {
      const c = el('div', 'cell');
      const wd = new Date(d * 864e5).getUTCDay();
      if (wd === 0 || wd === 6) c.classList.add('weekend');
      if (d === today) c.classList.add('today');
      c.dataset.day = d;
      fill && fill(c, d);
      wrap.append(c);
    });
    row.append(wrap);
    return wrap;
  };
  // строка-итог: сколько мест свободно на ночь среди данных коек
  const freeRow = (cls, label, bedIds) => {
    const row = el('div', `row ${cls}`);
    row.append(el('div', 'label', label));
    dayCells(row, (c, d) => {
      const busy = state.bookings.filter(b => bedIds.has(b.bed) && occupiesNight(b, d)).length;
      const free = bedIds.size - busy;
      c.textContent = free;
      c.title = t().freeOf(free, bedIds.size);
      if (free === 0) c.classList.add('full');
    });
    return row;
  };

  const head = el('div', 'row head');
  head.append(el('div', 'label', t().bedCap));
  dayCells(head, (c, d) => {
    c.append(el('span', null, new Date(d * 864e5).getUTCDate()));
    c.append(el('small', null, weekday(d)));
  });
  grid.append(head);

  const showFloors = state.floors.length > 1; // у хостела в один этаж строка этажа не нужна
  for (const floor of state.floors) {
    const floorBeds = beds.filter(b => b.floor === floor);
    if (showFloors) grid.append(freeRow('floor-row', `${floorName(floor)} · ${P(floorBeds.length, 'bed')}`, new Set(floorBeds.map(b => b.id))));
    for (const r of state.rooms.filter(r => r.floorId === floor.id)) {
      const roomBeds = floorBeds.filter(b => b.room === r);
      if (!oneUnit(r)) grid.append(freeRow('room-row', roomLabel(r), new Set(roomBeds.map(b => b.id))));
      for (const bed of roomBeds) grid.append(bedRow(bed, oneUnit(r) ? roomLabel(r) : t().bedCapN(bed.n)));
    }
  }

  function bedRow(bed, label) {
    const row = el('div', 'row bed-row' + (bed.room.private ? ' private' : ''));
    row.dataset.bed = bed.id;
    const lab = el('div', 'label', label);
    if (dirtyHas(dirty, bed.id)) { lab.classList.add('to-clean'); lab.title = t().cn.need; }
    row.append(lab);
    const wrap = dayCells(row);
    for (const b of state.bookings.filter(b => b.bed === bed.id)) {
      const s = toDay(b.from) - first, e = toDay(b.to) - first; // e — день выезда (эта ночь свободна)
      if (e <= 0 || s >= count) continue;
      const cs = Math.max(s, 0), ce = Math.min(e, count);
      const mates = bed.room.apt ? matesOf(b).length : 0;
      const bar = el('div', `bar ${b.status}`, b.name + (mates ? ` +${mates}` : ''));
      if (isUnpaid(b)) bar.classList.add('unpaid');
      const ch = channelOf(b);
      if (ch.short) bar.prepend(el('span', 'src', ch.short));
      if (s < 0) bar.classList.add('cut-left');
      if (e > count) bar.classList.add('cut-right');
      bar.style.left = `${cs * dayW + 1}px`;
      bar.style.width = `${(ce - cs) * dayW - 3}px`;
      bar.title = `${b.name}\n${fmtDate(b.from)} → ${fmtDate(b.to)} (${P(nightsOf(b), 'night')})\n${channelName(ch)}` + (isUnpaid(b) ? '\n' + t().notPaidFull : '');
      bar.dataset.id = b.id;
      wrap.append(bar);
    }
    return row;
  }

  const apts = allBeds().filter(b => b.room.apt && b.n === 1);
  if (apts.length) {
    grid.append(freeRow('floor-row', t().aptT, new Set(apts.map(b => b.id))));
    for (const a of apts) grid.append(bedRow(a, a.room.name));
  }

  const foot = el('div', 'row foot');
  foot.append(el('div', 'label', t().occupied));
  dayCells(foot, (c, d) => {
    const n = state.bookings.filter(b => hostelIds.has(b.bed) && occupiesNight(b, d)).length;
    c.textContent = n;
    c.title = t().occupiedOf(n, beds.length);
  });
  grid.append(foot);
  if (typeof renderHome === 'function') renderHome();
  if (typeof renderReports === 'function') renderReports();
  if (typeof renderClean === 'function') { renderClean(); renderApt(); }
  renderBackupBar();
}

// Пока данные живут только в браузере, раз в сутки напоминаем скачать копию (скачивает владелец по коду).
function renderBackupBar() {
  const bar = $('#backup-bar'); if (!bar || CLOUD) return;   // на сервере копии делаются сами
  const last = state.lastExport ? Date.parse(state.lastExport) : 0, days = Math.floor((Date.now() - last) / 864e5);
  bar.hidden = !state.bookings.length || (last && Date.now() - last < 864e5);
  if (bar.hidden) return;
  bar.innerHTML = '';
  bar.append(el('span', null, last ? t().bkOld(days) : t().bkNever), el('span', 'muted', t().bkWhy));
  const b = el('button', 'primary', t().bkBtn); b.type = 'button';
  b.onclick = () => typeof STAFF_ACTIONS !== 'undefined' ? STAFF_ACTIONS.export() : $('#export').click();
  bar.append(b);
}

// ---------- выделение диапазона мышью
let drag = null;
$('#grid').addEventListener('mousedown', e => {
  const bar = e.target.closest('.bar');
  if (bar) { openDialog(state.bookings.find(b => b.id === bar.dataset.id)); return; }
  const cell = e.target.closest('.bed-row .cell');
  if (!cell) return;
  drag = { row: cell.closest('.bed-row'), start: +cell.dataset.day, end: +cell.dataset.day };
  paintSel();
});
$('#grid').addEventListener('mouseover', e => {
  if (!drag) return;
  const cell = e.target.closest('.cell');
  if (!cell || !cell.dataset.day) return;
  drag.end = +cell.dataset.day;
  paintSel();
});
window.addEventListener('mouseup', () => {
  if (!drag) return;
  const a = Math.min(drag.start, drag.end), b = Math.max(drag.start, drag.end);
  const bed = drag.row.dataset.bed;
  drag = null;
  paintSel();
  openDialog(null, { bed, from: fromDay(a), to: fromDay(b + 1) });
});
function paintSel() {
  document.querySelectorAll('.cell.sel').forEach(c => c.classList.remove('sel'));
  if (!drag) return;
  const a = Math.min(drag.start, drag.end), b = Math.max(drag.start, drag.end);
  drag.row.querySelectorAll('.cell').forEach(c => { if (+c.dataset.day >= a && +c.dataset.day <= b) c.classList.add('sel'); });
}

// ---------- карточка заселения
const dlg = $('#booking-dialog'), form = $('#booking-form');

function fillBedSelect(sel) {
  sel.replaceChildren(...(aptsOf().length ? [...state.floors, APT_FLOOR] : state.floors).map(f => {
    const g = document.createElement('optgroup');
    g.label = floorName(f);
    allBeds().filter(b => b.floor === f).forEach(b => { const o = el('option', null, b.label); o.value = b.id; g.append(o); });
    return g;
  }));
}

// Поля карточки гостя. Текстовые обрезаются при сохранении, числовые — числа.
const TEXT_FIELDS = ['lastName', 'firstName', 'sex', 'birthDate', 'birthPlace', 'birthCountry', 'citizenship',
  'phone', 'messenger', 'email', 'homeAddress', 'note',
  'docType', 'docNumber', 'docIssued', 'visa', 'entryDate', 'entryPlace', 'stayUntil',
  'bed', 'from', 'to', 'status', 'currency', 'source', 'locker'];
const NUM_FIELDS = ['price', 'paid'];
const BOOL_FIELDS = ['taxExempt', 'laundry', 'towel'];

const aptPrice = bedId => { const r = aptOf(bedId); return r && slotOf(bedId) === 1 && r.price ? { price: r.price, currency: r.currency || 'EUR' } : {}; };

function openDialog(booking, preset = {}) {
  editingId = booking ? booking.id : null;
  fillBedSelect(form.elements.bed);
  fillSourceSelect(form.elements.source, booking?.source);
  const td = todayStr();
  const v = booking ? { ...booking } : {
    bed: preset.bed || allBeds()[0].id,
    from: preset.from || td, to: preset.to || fromDay(toDay(td) + 1),
    status: preset.from && toDay(preset.from) <= toDay(td) ? 'in' : 'booked',
    currency: 'RSD', docType: 'Пасош', entryDate: preset.from || td, source: 'direct', ...aptPrice(preset.bed),
  };
  v.source ||= 'direct';
  // Записи первой версии: одно поле «ФИО», «Гражданство» и «Номер паспорта» назывались иначе.
  if (booking && !v.lastName && !v.firstName && v.name) v.lastName = v.name;
  v.citizenship ??= v.country;
  v.docNumber ??= v.passport;
  for (const k of [...TEXT_FIELDS, ...NUM_FIELDS]) form.elements[k].value = v[k] ?? '';
  for (const k of BOOL_FIELDS) form.elements[k].checked = !!v[k];
  if (!form.elements.docType.value) form.elements.docType.value = 'Пасош';
  $('#dlg-title').textContent = booking ? booking.name : t().newGuestTitle;
  $('#delete').hidden = !booking;
  $('#form-error').textContent = '';
  updateInfo();
  dlg.showModal();
  form.elements.lastName.focus();
}

// Читает форму и сохраняет заселение. Возвращает запись или null, если есть ошибка.
function saveBooking() {
  const f = form.elements;
  const data = {};
  for (const k of TEXT_FIELDS) data[k] = f[k].value.trim();
  for (const k of NUM_FIELDS) data[k] = +f[k].value || 0;
  for (const k of BOOL_FIELDS) data[k] = f[k].checked;
  data.name = [data.lastName, data.firstName].filter(Boolean).join(' ');
  if (!data.name) return showError(t().errName), null;
  if (!data.from || !data.to || toDay(data.to) <= toDay(data.from)) return showError(t().errDates), null;
  const c = conflict(data.bed, data.from, data.to, editingId);
  if (c) return showError(t().errBusy(c.name, fmtDate(c.from), fmtDate(c.to))), null;
  let b = editingId ? state.bookings.find(x => x.id === editingId) : null;
  const apt = aptProblem(data, b);
  if (apt) return showError(apt), null;
  if (b) {
    const was = { status: b.status, paid: b.paid || 0, bed: b.bed, from: b.from, to: b.to }, mates = matesOf(b);
    delete b.country; delete b.passport; // старые названия полей
    Object.assign(b, data);
    if (mates.length) moveMates(mates, was, b);
    // переселили живущего гостя — старую кровать надо убрать
    if (was.status === 'in' && was.bed !== b.bed) logEvent('dirty', { name: cleanName(was.bed), bed: was.bed });
    if (was.status !== b.status) logEvent(b.status, b);
    if (b.paid !== was.paid) logEvent('paid', b, { amount: b.paid - was.paid });   // исправили сумму вниз — в журнале минус, иначе отчёт завышен
  } else {
    b = { id: crypto.randomUUID(), created: new Date().toISOString(), ...data };
    state.bookings.push(b);
    editingId = b.id;
    logEvent('new', b);
    if (b.status === 'in') logEvent('in', b);
    if (b.paid > 0) logEvent('paid', b, { amount: b.paid });
  }
  save(); render();
  return b;
}

// двухместная: кто уже записан на вторую кровать в эти даты, и что цена вводится на гостя
function roomHint(bedId, from, to, n) {
  const r = allBeds().find(x => x.id === bedId)?.room;
  if (r?.apt) {
    const main = slotOf(bedId) > 1 && n > 0 && state.bookings.find(b => b.bed === `${r.id}-1` && b.from < to && from < b.to);
    return slotOf(bedId) > 1 ? t().aptMateHint(main ? main.name : '—') : t().aptPriceHint;
  }
  if (!r?.private || oneUnit(r)) return '';
  const mates = n > 0 ? state.bookings.filter(b => b.id !== editingId && b.bed !== bedId && b.bed.startsWith(r.id + '-') && b.from < to && from < b.to) : [];
  return [mates.length && t().roomMates(mates.map(b => b.name).join(', ')), t().pricePer].filter(Boolean).join(' · ');
}

function updateInfo() {
  const f = form.elements.from.value, to = form.elements.to.value;
  const n = f && to ? toDay(to) - toDay(f) : 0;
  $('#nights-info').textContent = n > 0 ? P(n, 'night') : '';
  $('#place-info').textContent = placeText(form.elements.bed.value);
  $('#room-info').textContent = roomHint(form.elements.bed.value, f, to, n);
  const price = +form.elements.price.value || 0, paid = +form.elements.paid.value || 0, cur = form.elements.currency.value;
  const tmp = { price, bed: form.elements.bed.value, from: f, to, currency: cur, birthDate: form.elements.birthDate.value, taxExempt: form.elements.taxExempt.checked };
  const stay = price * Math.max(n, 0), tax = n > 0 ? taxOf(tmp) : 0, total = n > 0 ? totalOf(tmp) : 0;
  const info = $('#total-info');
  info.replaceChildren();
  if (stay > 0 || tax > 0) {
    if (stay > 0) info.append(el('div', '', t().stayLine(n, price, stay, cur)));
    if (tax > 0) info.append(el('div', '', taxInTotal(tmp) ? t().taxLine(n, tax) : t().taxSep(n, tax)));
    else info.append(el('div', 'muted', form.elements.taxExempt.checked ? t().taxFree : t().taxChild));
    const line = el('div');
    line.append(t().total(total, cur, paid));
    const debt = total - paid;
    if (debt > 0) line.append(el('b', 'debt', t().debt(debt, cur)));
    else if (debt < 0) line.append(t().over(-debt, cur));
    else line.append(t().paidFull);
    info.append(line);
  }
  const bl = blacklistMatch(form.elements.lastName.value, form.elements.firstName.value, form.elements.docNumber.value);
  const rm = allBeds().find(x => x.id === form.elements.bed.value)?.room, sx = form.elements.sex.value;
  $('#form-warn').textContent = [bl && t().blWarn(bl.name, bl.reason), rm?.sex && sx && sx !== rm.sex && t().sexWarn(rm.name, sexWord(rm)), f && f <= todayStr() && to > todayStr() && form.elements.status.value !== 'out' && !(editingId && state.bookings.find(x => x.id === editingId)?.status === 'in') && dirtyHas(dirtyMap(), form.elements.bed.value) && t().cn.warn].filter(Boolean).join(' ');
  const miss = etMissing(Object.fromEntries(TEXT_FIELDS.map(k => [k, form.elements[k].value])));
  const et = $('#et-info');
  et.textContent = miss.length ? t().etMiss(miss.map(k => t().req[k]).join(', ')) : t().etOk;
  et.className = miss.length ? 'et miss' : 'et ok';
}
form.addEventListener('input', updateInfo);
form.elements.bed.addEventListener('change', () => { if (!editingId && !form.elements.price.value) { for (const [k, v] of Object.entries(aptPrice(form.elements.bed.value))) form.elements[k].value = v; updateInfo(); } });

form.addEventListener('submit', e => {
  e.preventDefault();
  if (saveBooking()) dlg.close();
});
const showError = m => { $('#form-error').textContent = m; };

// ---------- белый картон: пријава (подписывает гость, остаётся в хостеле) + потврда (отдаётся гостю)
// Поля — по Правилнику о начину пријављивања боравишта… странца (Сл. гласник РС 59/2009).
const KARTON_REQUIRED = ['lastName', 'firstName', 'birthDate', 'citizenship', 'docNumber'];
// Данные для пријаве в eTurista: ориентир по полям пријаве странца, сверить с самим порталом.
// Гражданам Сербии нужно меньше полей (там ещё ЈМБГ — поля пока нет).
const ETURISTA_FOREIGN = ['lastName', 'firstName', 'sex', 'birthDate', 'birthCountry', 'citizenship', 'docType', 'docNumber', 'entryDate', 'entryPlace'];
const ETURISTA_LOCAL = ['lastName', 'firstName', 'sex', 'birthDate', 'docNumber'];
const isLocalGuest = c => /^(srbija|србија|serbia|сербия|rs|srb)$/i.test((c || '').trim());
const etMissing = b => {
  const v = k => String(b[k] ?? (k === 'citizenship' ? b.country : k === 'docNumber' ? b.passport : '') ?? '').trim();
  return (isLocalGuest(v('citizenship')) ? ETURISTA_LOCAL : ETURISTA_FOREIGN).filter(k => !v(k));
};

$('#print-karton').onclick = () => {
  const missing = KARTON_REQUIRED.filter(k => !form.elements[k].value.trim()).map(k => t().req[k]);
  const h = state.hostel || {};
  if (!h.street || !h.city) {
    if (confirm(t().needAddress)) openHostel();
    return;
  }
  if (missing.length && !confirm(t().missing(missing.join(', ')))) return;
  const b = saveBooking();
  if (!b) return;
  b.kartonAt = new Date().toISOString();
  logEvent('karton', b);
  save(); render();
  $('#dlg-title').textContent = b.name;
  $('#delete').hidden = false;
  printKarton(b);
};

function printKarton(b) {
  const h = state.hostel || {};
  const d = s => s ? fmtDate(s) : '';
  const apt = aptOf(b.bed);   // у апартамента может быть свой адрес
  const address = apt?.address ? [h.name, apt.address].filter(Boolean).join(', ') : [h.name, h.street, [h.city, h.municipality && `општина ${h.municipality}`].filter(Boolean).join(', ')].filter(Boolean).join(', ');
  const doc = [b.docType, b.docNumber].filter(Boolean).join(' ');
  const birth = [b.birthPlace, b.birthCountry].filter(Boolean).join(', ');
  const entry = [d(b.entryDate), b.entryPlace].filter(Boolean).join(', ');
  const fullName = [b.lastName, b.firstName].filter(Boolean).join(' ') || b.name;

  const row = (sr, en, val) => {
    const r = el('div', 'k-row');
    const l = el('div', 'k-label'); l.append(el('span', null, sr), el('small', null, en));
    r.append(l, el('div', 'k-val', val || ''));
    return r;
  };
  const part = (title, en, rows, sign) => {
    const p = el('section', 'k-part');
    p.append(el('h3', null, title), el('div', 'k-en', en), ...rows);
    const s = el('div', 'k-sign');
    if (sign.stamp) s.append(el('div', 'k-stamp', 'М.П.'));
    const line = el('div', 'k-line');
    line.append(el('div', 'k-signer', sign.name || ''), el('span', null, sign.sr), el('small', null, sign.en));
    s.append(line);
    p.append(s);
    return p;
  };

  const prijava = part('ПРИЈАВА БОРАВИШТА СТРАНЦА', 'REGISTRATION OF RESIDENCE (STAY) OF THE FOREIGNER', [
    row('Презиме и име', 'Surname and name', fullName),
    row('Пол', 'Sex', b.sex === 'M' ? 'М / M' : b.sex === 'F' ? 'Ж / F' : ''),
    row('Датум рођења', 'Date of birth', d(b.birthDate)),
    row('Место и држава рођења', 'Place and country of birth', birth),
    row('Држављанство', 'Nationality', b.citizenship),
    row('Врста и број путне или друге исправе', 'Type and number of travel document', doc),
    row('Врста и број визе и место издавања', 'Type and number of visa, place of issuance', b.visa),
    row('Датум и место уласка у Републику Србију', 'Date and place of entry to the Republic of Serbia', entry),
    row('Има право боравка до', 'Given right to stay until', d(b.stayUntil)),
    row('Боравиште и адреса у Републици Србији', 'Residence and address in the Republic of Serbia', address),
    row('Датум пријаве', 'Date of registration', d(b.from)),
    row('Датум одјаве', 'Date of departure', d(b.to)),
  ], { sr: 'Потпис подносиоца пријаве', en: 'Signature of the applicant' });

  const potvrda = part('ПОТВРДА О ПРИЈАВИ БОРАВИШТА СТРАНЦА', 'CONFIRMATION OF REGISTRATION OF RESIDENCE (STAY) OF THE FOREIGNER', [
    row('Презиме и име', 'Surname and name', fullName),
    row('Врста и број путне или друге исправе', 'Type and number of travel document', doc),
    row('Боравиште и адреса', 'Residence and address in the Republic of Serbia', address),
    row('Датум пријаве', 'Date of registration', d(b.from)),
    row('Датум одјаве', 'Date of departure', d(b.to)),
  ], { sr: 'Потпис овлашћеног лица', en: 'Signature of the authorized person', name: h.signer, stamp: true });

  const cut = el('div', 'k-cut', t().cut);
  $('#print-area').replaceChildren(prijava, cut, potvrda);
  document.title = t().kartonTitle(fullName);
  window.print();
  document.title = state.hostel?.name || t().title;
}

// ---------- данные хостела
const hdlg = $('#hostel-dialog'), hform = $('#hostel-form');
const HOSTEL_FIELDS = ['name', 'street', 'city', 'municipality', 'phone', 'signer'];
function openHostel() {
  const h = state.hostel || {};
  HOSTEL_FIELDS.forEach(k => { hform.elements[k].value = h[k] || ''; });
  hdlg.showModal();
  hform.elements.name.focus();
}
hform.addEventListener('submit', e => {
  e.preventDefault();
  state.hostel = Object.fromEntries(HOSTEL_FIELDS.map(k => [k, hform.elements[k].value.trim()]));
  save(); hdlg.close(); render();
});
$('#hostel-cancel').onclick = () => hdlg.close();
$('#hostel-btn').onclick = openHostel;

$('#cancel').onclick = () => dlg.close();
$('#delete').onclick = () => {
  const b = state.bookings.find(x => x.id === editingId);
  if (b && matesOf(b).length) return showError(t().aptDelMates);
  if (!b || !confirm(t().delConfirm(b.name))) return;
  logEvent('delete', b);
  state.bookings = state.bookings.filter(x => x.id !== editingId);
  save(); dlg.close(); render();
};

// ---------- окно «Этажи и комнаты»
const rdlg = $('#rooms-dialog');
let draft = null;
const newId = p => p + Math.random().toString(36).slice(2, 8);

function openRooms() {
  draft = JSON.parse(JSON.stringify({ floors: state.floors, rooms: state.rooms }));
  $('#rooms-error').textContent = '';
  renderRooms();
  rdlg.showModal();
}

function renderRooms() {
  const box = $('#rooms-editor');
  box.replaceChildren();
  draft.floors.forEach((floor, fi) => {
    const block = el('section', 'floor-block');
    const head = el('div', 'floor-head');
    const fname = el('input'); fname.value = floorName(floor); fname.placeholder = t().floorNamePh;
    fname.oninput = () => { floor.name = fname.value; };
    head.append(fname);
    const rooms = draft.rooms.filter(r => r.floorId === floor.id);
    const beds = rooms.reduce((s, r) => s + r.beds, 0);
    head.append(el('span', 'muted', t().roomsCount(rooms.length, beds)));
    if (fi > 0) head.append(iconBtn('↑', t().up, () => { move(draft.floors, fi, -1); renderRooms(); }));
    if (fi < draft.floors.length - 1) head.append(iconBtn('↓', t().down, () => { move(draft.floors, fi, 1); renderRooms(); }));
    if (!rooms.length && draft.floors.length > 1) head.append(iconBtn('×', t().delFloor, () => { draft.floors.splice(fi, 1); renderRooms(); }));
    block.append(head);

    for (const r of rooms) {
      const line = el('div', 'room-line');
      const name = el('input', 'r-name'); name.value = r.name; name.placeholder = t().roomNamePh;
      name.oninput = () => { r.name = name.value; };
      const type = el('select');
      type.append(...ROOM_TYPES().map(([v, n]) => new Option(n, v)));
      type.value = roomType(r);
      const bedsIn = el('input', 'r-beds'); bedsIn.type = 'number'; bedsIn.min = 1; bedsIn.max = 40; bedsIn.value = r.beds;
      bedsIn.oninput = () => { r.beds = Math.max(1, Math.min(40, parseInt(bedsIn.value) || 1)); };
      type.onchange = () => {
        setRoomType(r, type.value);
        renderRooms();
      };
      const floorSel = el('select', 'r-floor');
      draft.floors.forEach(f => floorSel.append(new Option(f.name ? floorName(f) : t().floorWord, f.id)));
      floorSel.value = r.floorId;
      floorSel.title = t().moveFloor;
      floorSel.onchange = () => { r.floorId = floorSel.value; renderRooms(); };
      line.append(name, type, bedsIn, el('span', 'muted', t().bedsShort), floorSel,
        iconBtn('×', t().delRoom, () => { draft.rooms.splice(draft.rooms.indexOf(r), 1); renderRooms(); }));
      block.append(line);
    }
    const add = el('button', 'ghost small', t().addRoom);
    add.type = 'button';
    add.onclick = () => {
      draft.rooms.push({ id: newId('r'), floorId: floor.id, name: String((fi + 1) * 100 + rooms.length + 1), beds: 6 });
      renderRooms();
    };
    block.append(add);
    box.append(block);
  });
}
const iconBtn = (t, title, fn) => { const b = el('button', 'icon', t); b.type = 'button'; b.title = title; b.onclick = fn; return b; };
const move = (arr, i, d) => { const [x] = arr.splice(i, 1); arr.splice(i + d, 0, x); };

$('#add-floor').onclick = () => {
  draft.floors.push({ id: newId('f'), name: t().floor(draft.floors.length + 1) });
  renderRooms();
};
$('#rooms-cancel').onclick = () => rdlg.close();
$('#rooms-save').onclick = () => {
  const err = m => { $('#rooms-error').textContent = m; };
  if (draft.floors.some(f => !f.name.trim())) return err(t().errFloorName);
  if (draft.rooms.some(r => !r.name.trim())) return err(t().errRoomName);
  if (!draft.rooms.some(r => !r.apt)) return err(t().errNoRooms);
  // Нельзя убрать койку, на которой есть заселения: иначе гость пропадёт из сетки.
  const kept = new Set(bedsOf({ ...draft }).map(b => b.id));
  const lost = state.bookings.filter(b => !kept.has(b.bed));
  if (lost.length) {
    const b = lost[0], old = allBeds().find(x => x.id === b.bed);
    return err(t().cantRemove(old ? old.label : b.bed, b.name, fmtDate(b.from), fmtDate(b.to)) +
      (lost.length > 1 ? t().andMore(lost.length - 1) : '') + t().moveFirst);
  }
  draft.floors.forEach(f => { f.name = f.name.trim(); });
  draft.rooms.forEach(r => { r.name = r.name.trim(); });
  state.floors = draft.floors;
  state.rooms = draft.rooms;
  save(); rdlg.close(); render();
};
$('#rooms-btn').onclick = openRooms;

// ---------- навигация и прочее
const shift = d => { view.m += d; if (view.m < 0) { view.m = 11; view.y--; } if (view.m > 11) { view.m = 0; view.y++; } render(); };
$('#prev').onclick = () => shift(-1);
$('#next').onclick = () => shift(1);
$('#today').onclick = () => { const td = todayStr(); view = { y: +td.slice(0, 4), m: +td.slice(5, 7) - 1 }; render(); scrollToToday(); };
$('#new-booking').onclick = () => openDialog(null);

$('#export').onclick = () => {
  state.lastExport = new Date().toISOString(); save(); renderBackupBar();
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = el('a'); a.href = URL.createObjectURL(blob); a.download = `hostel-${todayStr()}.json`; a.click();
  URL.revokeObjectURL(a.href);
};
$('#import').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const s = JSON.parse(await file.text());
    if (!Array.isArray(s.rooms) || !Array.isArray(s.bookings)) throw new Error();
    if (!confirm(t().importConfirm(s.bookings.length))) return;
    if (CLOUD) cloud.import(s); else state = migrate(s);
    save(); render();
  } catch { alert(t().importBad); }
  e.target.value = '';
};

function scrollToToday() {
  // сегодня — сразу за закреплённой колонкой с кроватями, перед ним видно 2 прошлых дня (на телефоне — 1)
  const c = document.querySelector('.head .cell.today'), wrap = $('#grid-wrap'); if (!c) return;
  const label = document.querySelector('.head .cell')?.offsetWidth || 0, back = wrap.clientWidth < 600 ? 1 : 2;
  wrap.scrollLeft = Math.max(0, c.offsetLeft - label - back * c.offsetWidth);
}

$('#lang').onclick = e => {
  const b = e.target.closest('[data-lang]'); if (!b) return;
  lang = b.dataset.lang; localStorage.setItem('hostel.lang', lang);
  applyStatic(); render();
  if (dlg.open) { const v = form.elements.bed.value, src = form.elements.source.value; fillBedSelect(form.elements.bed); form.elements.bed.value = v; fillSourceSelect(form.elements.source, src); form.elements.source.value = src; updateInfo(); if (!editingId) $('#dlg-title').textContent = t().newGuestTitle; }
  if (rdlg.open) renderRooms();
  if (typeof refreshSheet === 'function') refreshSheet();
};

applyStatic();
render();
