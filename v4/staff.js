// Персонал и смены. Каждый администратор работает под своим кодом: открыл смену — все события подписаны его именем
// и сменой. Владелец управляет персоналом и настройками. Забытый код: администратору сбрасывает владелец,
// владелец меняет свой по коду восстановления (выдаётся один раз при первом запуске, можно перевыпустить).
// Окна и действия отдаются в home.js через STAFF_SHEETS и STAFF_ACTIONS. Подключать до home.js.
'use strict';

let pinCtx = null;   // { mode: 'enter' | 'set' | 'confirm' | 'owner', staffId, buf, first, msg, then }
let histFilter = 'all';

const staffList = () => state.staff || [];
const staffById = id => staffList().find(s => s.id === id);
const staffName = id => (staffById(id) || (state.staffArchive || []).find(s => s.id === id))?.name || '';
const currentShift = () => (state.shifts || []).find(s => !s.end && (!CLOUD || s.staffId === cloud.me?.id)) || null;   // с сервером — только своя
const onShift = () => staffById(currentShift()?.staffId) || null;
const ownerOpen = () => CLOUD ? cloud.me?.role === 'owner' : onShift()?.role === 'owner' || sessionStorage.getItem('hostel.owner') === '1';
const roleName = (L, s) => s.role === 'owner' ? L.roleOwner : s.role === 'cleaner' ? L.cn.role : L.roleAdmin;
const owners = () => staffList().filter(s => s.role === 'owner');
const genRecovery = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('').replace(/(.{3})(?=.)/g, '$1-');
const clock = iso => new Date(iso).toTimeString().slice(0, 5);
const dayClock = iso => { const d = new Date(iso); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}. ${clock(iso)}`; };
const durationOf = (a, b) => { const m = Math.max(0, Math.round((Date.parse(b || new Date().toISOString()) - Date.parse(a)) / 6e4)); return t().dur(Math.floor(m / 60), m % 60); };

// Код первой версии (один на всех) становится кодом владельца.
function migrateStaff() {
  if (CLOUD || state.staff || !state.adminPin) return;
  state.staff = [{ id: crypto.randomUUID(), name: t().ownerDefault, role: 'owner', pin: state.adminPin, created: new Date().toISOString() }];
  delete state.adminPin;
  state.recovery = genRecovery();
  state.recoveryPending = true;
  save();
}

// Сводка по набору событий: деньги по валютам и движение гостей.
function statsOf(events) {
  const c = type => events.filter(e => e.type === type).length;
  const by = m => moneyList(events.filter(e => e.type === 'paid' && e.method === m).map(e => [e.amount, e.cur]));
  return { money: moneyList(events.filter(e => e.type === 'paid').map(e => [e.amount, e.cur])) || '0', cash: by('cash'), fx: by('fx'), card: by('card'), bk: by('booking'), in: c('in'), out: c('out'), new: c('new'), karton: c('karton') };
}
const shiftEvents = sh => (state.log || []).filter(e => e.shift === sh.id);
const statBlock = (L, s) => `<div class="stats">
  <div class="wide"><b>${esc(s.money)}</b><small>${L.stMoney}</small></div>
  ${s.cash || s.fx || s.card || s.bk ? `<div class="wide pay-split">${[[s.cash, L.stCash], [s.fx, L.stFx], [s.card, L.stCard], [s.bk, L.stBk]].filter(x => x[0]).map(([v, k]) => `<span><b>${esc(v)}</b> ${k}</span>`).join('')}</div>` : ''}
  <div><b>${s.in}</b><small>${L.stIn}</small></div><div><b>${s.out}</b><small>${L.stOut}</small></div>
  <div><b>${s.new}</b><small>${L.stNew}</small></div><div><b>${s.karton}</b><small>${L.stKarton}</small></div></div>`;
const evLi = e => `<li><span class="ini">${ini(e.name || staffName(e.by))}</span><span class="who"><b>${esc(e.name || '')}</b><small>${timeOf(e.at)} · ${evText(e)}${e.by && histFilter === 'all' ? ` · <i>${esc(staffName(e.by))}</i>` : ''}</small></span></li>`;

// ---------- плитка и шапка
function shiftTile(L) {
  const sh = currentShift(), who = onShift();
  if (!sh || !who) return `<button class="ticket t-admin" data-open="shift"><div class="no"><span>No. 06</span><span>PIN</span></div><h3>${L.shift}</h3>
    <div class="sub" style="margin-top:6px">${staffList().length ? L.shiftNone + ' — ' + L.shiftOpenHint : L.setupHint}</div><div class="dots"><i></i><i></i><i></i><i></i></div></button>`;
  const s = statsOf(shiftEvents(sh));
  return `<button class="ticket t-admin" data-open="shift"><div class="no"><span>No. 06</span><span>${L.since(clock(sh.start))}</span></div><h3>${L.shift}: ${esc(who.name)}</h3>
    <div class="num light">${esc(s.money).replace(/ (RSD|EUR|USD)/g, '<small>$1</small>')}</div><div class="sub">${L.stIn.toLowerCase()} ${s.in} · ${L.stOut.toLowerCase()} ${s.out} · ${L.stNew.toLowerCase()} ${s.new}</div></button>`;
}
function shiftChip(L) {
  if (CLOUD && cloud.me?.role === 'cleaner') return esc(cloud.me.name);
  const sh = currentShift(), who = onShift();
  return sh && who ? `<span class="dot on"></span>${esc(who.name)} · ${L.since(clock(sh.start))}` : `<span class="dot"></span>${CLOUD && cloud.me ? esc(cloud.me.name) + ' · ' : ''}${L.shiftNone}`;
}

// ---------- окна
const padHtml = buf => `<div class="code">${[0, 1, 2, 3].map(i => `<span>${i < buf.length ? '•' : ''}</span>`).join('')}</div>
  <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(n => n === '' ? '<span></span>' : `<button data-act="pinkey" data-id="${n}">${n}</button>`).join('')}</div>`;

const STAFF_SHEETS = {
  shift: L => {
    migrateStaff();
    if (!staffList().length) return head(L.setupT, L.setupS) +
      `<form class="one-line" id="setup-form"><input name="name" placeholder="${L.ownerName}" required autocomplete="off"><button class="tag go">${L.next}</button></form><p class="note">${L.setupNote}</p>`;
    const sh = currentShift(), who = onShift();
    const due = scheduledNow()?.staffId;
    if (!sh || !who) return head(L.whoWorks, L.pickName) + `<div class="staff-pick">${[...staffList()].sort((a, b) => (b.id === due) - (a.id === due)).map(s =>
        `<button data-act="startas" data-id="${s.id}" class="${s.id === due ? 'due' : ''}"><b>${esc(s.name)}</b><small>${s.id === due ? L.rosDue + ' · ' : ''}${roleName(L, s)}${s.pin ? '' : ' · ' + L.pinNone}</small></button>`).join('')}</div>
      <button class="linklike" data-act="forgot">${L.forgot}</button>`;
    const ev = shiftEvents(sh);
    return head(`${L.shift}: ${esc(who.name)}`, `${L.since(dayClock(sh.start))} · ${durationOf(sh.start)}`) + statBlock(L, statsOf(ev)) +
      (state.recoveryPending && who.role === 'owner' ? `<p class="note warn-note">${L.recPendingNote} <button class="linklike" data-act="showrec">${L.recBtn}</button></p>` : '') +
      `<div class="sec">${L.stEvents}</div>` + (ev.length ? `<ul class="list">${ev.slice(-40).reverse().map(evLi).join('')}</ul>` : `<p class="empty">${L.nothing}</p>`) +
      `<div class="btn-row"><button class="more" data-act="endshift">${L.closeShift}</button><button class="more" data-act="roster">${L.rosBtn}</button><button class="more" data-act="settings">${L.settings}</button></div>`;
  },
  pin: L => {
    const s = staffById(pinCtx.staffId);
    const title = pinCtx.mode === 'owner' ? L.pinOwner : pinCtx.mode === 'set' ? L.pinSet(esc(s.name)) : pinCtx.mode === 'confirm' ? L.pinConfirm : L.pinEnter(esc(s.name));
    return head(L.codeT, pinCtx.msg ? `<span class="err">${pinCtx.msg}</span>` : title) + padHtml(pinCtx.buf) +
      (pinCtx.mode === 'enter' || pinCtx.mode === 'owner' ? `<button class="linklike" data-act="forgot">${L.forgot}</button>` : '');
  },
  forgot: L => head(L.forgotT, '') + `<p class="note">${L.forgotAdmin}</p><p class="note">${L.forgotOwner}</p>
    <form class="one-line" id="recover-form">${owners().length > 1 ? `<select name="who">${owners().map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select>` : ''}
    <input name="code" placeholder="${L.recPh}" autocomplete="off" required><button class="tag go">${L.next}</button></form><p class="err" id="recover-err"></p>`,
  recovery: L => head(L.recT, L.recS) + `<div class="rec-code">${esc(state.recovery)}</div><p class="note">${L.recText}</p>
    <div class="btn-row"><button class="more" data-act="recprint">${L.recPrint}</button><button class="more" data-act="recdone">${L.recDone}</button></div>`,
  shiftDone: (L, id) => {
    const sh = state.shifts.find(s => s.id === id);
    return head(L.shiftDoneT, `${esc(staffName(sh.staffId))} · ${dayClock(sh.start)} → ${clock(sh.end)} · ${durationOf(sh.start, sh.end)}`) + statBlock(L, statsOf(shiftEvents(sh))) +
      `<div class="btn-row"><button class="more" data-act="printshift" data-id="${sh.id}">${L.printReport}</button><button class="more" data-act="close">${L.done}</button></div>`;
  },
  settings: L => head(L.setT, onShift()?.role === 'owner' ? esc(onShift().name) : L.ownerMode) + `<div class="admin-grid">
    <button data-act="staff">${L.staffBtn}</button><button data-act="allhist">${L.hT}</button>
    <button data-act="rooms">${L.roomsBtn}</button><button data-act="hostel">${L.hostelBtn}</button>
    <button data-act="report">${L.repBtn}</button><button data-act="channels">${L.chBtn}</button>
    <button data-act="roster">${L.rosBtn}</button><button data-act="etset">eTurista</button>
    <button data-act="export">${L.export}</button><button data-act="import">${L.import}</button>
    <button data-act="showrec">${L.recBtn}</button><button data-act="locksettings">${L.lockSet}</button></div><p class="note">${L.aNote}</p>`,
  staff: L => head(L.staffT, L.staffS) + `<ul class="list">${staffList().map(s => {
      const sh = (state.shifts || []).filter(x => x.staffId === s.id), st = statsOf((state.log || []).filter(e => e.by === s.id));
      return `<li><span class="ini">${ini(s.name)}</span><button class="who" data-act="staffone" data-id="${s.id}"><b>${esc(s.name)}</b><small>${roleName(L, s)} · ${L.shiftsN(sh.length)} · ${esc(st.money)}${s.pin ? '' : ' · ' + L.pinNone}</small></button></li>`;
    }).join('')}</ul>
    <form class="one-line" id="staff-form"><input name="name" placeholder="${L.staffName}" required autocomplete="off"><select name="role"><option value="admin">${L.roleAdmin}</option><option value="owner">${L.roleOwner}</option>${CLOUD ? `<option value="cleaner">${L.cn.role}</option>` : ''}</select><button class="tag go">${L.addStaff}</button></form>
    <p class="note">${L.staffNote}</p>`,
  staffone: (L, id) => {
    const s = staffById(id); if (!s) return '';
    const shifts = (state.shifts || []).filter(x => x.staffId === id).slice().reverse();
    const ev = (state.log || []).filter(e => e.by === id);
    return head(esc(s.name), `${roleName(L, s)} · ${L.shiftsN(shifts.length)}${s.pin ? '' : ' · ' + L.pinNone}`) + statBlock(L, statsOf(ev)) +
      `<div class="sec">${L.shiftsT}</div>` + (shifts.length ? `<ul class="list">${shifts.slice(0, 30).map(sh => { const st = statsOf(shiftEvents(sh));
        return `<li><button class="who" data-act="shiftview" data-id="${sh.id}"><b>${dayClock(sh.start)} → ${sh.end ? clock(sh.end) : L.openNow}</b><small>${durationOf(sh.start, sh.end)} · ${esc(st.money)} · ${L.stIn.toLowerCase()} ${st.in} · ${L.stOut.toLowerCase()} ${st.out}</small></button></li>`; }).join('')}</ul>` : `<p class="empty">${L.nothing}</p>`) +
      `<div class="sec">${L.hT}</div>` + (ev.length ? `<ul class="list">${ev.slice(-30).reverse().map(evLi).join('')}</ul>` : `<p class="empty">${L.nothing}</p>`) +
      `<div class="btn-row"><button class="more" data-act="resetpin" data-id="${id}">${L.resetPin}</button><button class="more danger-btn" data-act="removestaff" data-id="${id}">${L.remove}</button></div>`;
  },
  shiftview: (L, id) => {
    const sh = state.shifts.find(s => s.id === id), who = staffById(sh.staffId), ev = shiftEvents(sh);
    return head(`${L.shift}: ${esc(who?.name || '')}`, `${dayClock(sh.start)} → ${sh.end ? clock(sh.end) : L.openNow} · ${durationOf(sh.start, sh.end)}`) + statBlock(L, statsOf(ev)) +
      `<div class="sec">${L.stEvents}</div>` + (ev.length ? `<ul class="list">${ev.slice().reverse().map(evLi).join('')}</ul>` : `<p class="empty">${L.nothing}</p>`) +
      `<div class="btn-row"><button class="more" data-act="printshift" data-id="${sh.id}">${L.printReport}</button><button class="more" data-act="staffone" data-id="${sh.staffId}">← ${esc(who?.name || '')}</button></div>`;
  },
};

// История с фильтром по администратору (заменяет общую в home.js)
STAFF_SHEETS.hist = L => {
  const all = state.log || [], log = (histFilter === 'all' ? all : histFilter === 'none' ? all.filter(e => !e.by) : all.filter(e => e.by === histFilter)).slice(-100).reverse();
  const chips = [['all', L.all], ...staffList().map(s => [s.id, s.name]), ...(all.some(e => !e.by) ? [['none', L.noShift]] : [])];
  return head(L.hT, L.hS) + (staffList().length ? `<div class="chips">${chips.map(([k, v]) => `<button data-act="histf" data-id="${k}" class="${k === histFilter ? 'on' : ''}">${esc(v)}</button>`).join('')}</div>` : '') +
    (log.length ? `<ul class="list">${log.map(evLi).join('')}</ul>` : `<p class="empty">${L.histEmpty}</p>`);
};

// ---------- действия
function askPin(ctx) { pinCtx = { buf: '', msg: '', ...ctx }; openSheet('pin'); }
function startShift(s) {
  const now = new Date().toISOString(), cur = currentShift();
  if (cur) { logEvent('shiftEnd', { name: staffById(cur.staffId)?.name }); cur.end = now; }
  (state.shifts = state.shifts || []).push({ id: crypto.randomUUID(), staffId: s.id, start: now, end: null });
  sessionStorage.removeItem('hostel.owner');
  logEvent('shiftStart', { name: s.name });
  save(); render();
  openSheet(state.recoveryPending && s.role === 'owner' ? 'recovery' : 'shift');
}
const needOwner = then => ownerOpen() ? then() : CLOUD ? openSheet('onlyowner') : askPin({ mode: 'owner', then: () => { sessionStorage.setItem('hostel.owner', '1'); then(); } });

// ---------- график смен (распоред): типы смен + кто в какую смену стоит по датам
// state.shiftTypes = [{ name, from, to }], state.roster = { 'YYYY-MM-DD': [staffId для каждой смены] }
const DEF_SHIFT_TYPES = [{ name: 'I', from: '09:00', to: '15:00' }, { name: 'II', from: '15:00', to: '22:00' }, { name: 'III', from: '22:00', to: '09:00' }, { name: 'D', from: '22:00', to: '09:00', oncall: true }];
const shiftTypes = () => state.shiftTypes || DEF_SHIFT_TYPES;
const rosterAt = (n, i) => (state.roster || {})[fromDay(n)]?.[i] || '';
const mondayOf = n => n - (new Date(n * 864e5).getUTCDay() + 6) % 7;
const hm = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);
// кто должен работать сейчас по графику (ночная смена переходит через полночь)
function scheduledNow() {
  const now = new Date(), d = todayN(), min = now.getHours() * 60 + now.getMinutes();
  for (const [day, back] of [[d, 0], [d - 1, 1]]) for (const [i, ty] of shiftTypes().entries()) { if (ty.oncall) continue;
    const a = hm(ty.from), b = hm(ty.to), over = b <= a;
    const hit = back ? over && min < b : min >= a && (over || min < b);
    if (hit && rosterAt(day, i)) return { staffId: rosterAt(day, i), type: i };
  }
  return null;
}
let rosWeek = null;
STAFF_SHEETS.roster = L => {
  const d = todayN(); rosWeek ??= mondayOf(d);
  const days = Array.from({ length: 7 }, (_, i) => rosWeek + i), edit = ownerOpen();
  const fmt = (n, o) => new Intl.DateTimeFormat(LOCALE[lang], { timeZone: 'UTC', ...o }).format(new Date(n * 864e5)).replace(/\.$/, '');
  const cell = (n, i) => { const id = rosterAt(n, i);
    return edit ? `<select data-ros="${fromDay(n)}|${i}"><option value="">—</option>${staffList().filter(s => s.role !== 'cleaner').map(s => `<option value="${s.id}"${s.id === id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`
      : `<span class="${id && id === onShift()?.id ? 'me' : ''}">${esc(staffName(id)) || '—'}</span>`; };
  const now = scheduledNow();
  return head(L.rosT, `${fmt(days[0], { day: 'numeric', month: 'numeric' })} – ${fmt(days[6], { day: 'numeric', month: 'numeric', year: 'numeric' })}`) +
    `<div class="rep-nav"><button class="more" data-act="rosweek" data-id="-7">‹</button><button class="more" data-act="rosweek" data-id="0">${L.today}</button><button class="more" data-act="rosweek" data-id="7">›</button></div>` +
    (now ? `<p class="note">${L.rosNow(esc(staffName(now.staffId)), esc(shiftTypes()[now.type].name))}</p>` : '') +
    `<div class="rep-wrap"><table class="rep-t ros-t"><thead><tr><th></th>${days.map(n => `<th class="${n === d ? 'today' : ''}">${fmt(n, { weekday: 'short' })}<small>${fmt(n, { day: 'numeric', month: 'numeric' })}</small></th>`).join('')}</tr></thead>
    <tbody>${shiftTypes().map((ty, i) => `<tr><th>${ty.oncall ? L.rosOncall : `${esc(ty.name)} ${L.rosShift}`}<small>${ty.from}–${ty.to}</small></th>${days.map(n => `<td class="${n === d ? 'today' : ''}">${cell(n, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` +
    `<div class="btn-row">${edit ? `<button class="more" data-act="roscopy">${L.rosCopy}</button>` : `<button class="more" data-act="rosedit">${L.rosEdit}</button>`}</div><p class="note">${L.rosNote}</p>`;
};

const STAFF_ACTIONS = {
  roster: () => openSheet('roster'),
  rosedit: () => needOwner(() => openSheet('roster')),
  rosweek: id => { const m = mondayOf(todayN()); rosWeek = +id ? (rosWeek ?? m) + +id : m; openSheet('roster'); },
  roscopy: () => needOwner(() => {
    const r = state.roster ||= {};
    for (let i = 0; i < 7; i++) { const src = r[fromDay(rosWeek - 7 + i)], k = fromDay(rosWeek + i); if (src && !(r[k] || []).some(Boolean)) r[k] = [...src]; }
    save(); openSheet('roster');
  }),
  startas: id => { const s = staffById(id); s.pin ? askPin({ mode: 'enter', staffId: id, then: () => startShift(s) }) : askPin({ mode: 'set', staffId: id, then: () => startShift(s) }); },
  pinkey: key => {
    const c = pinCtx; if (!c) return;
    c.msg = '';
    if (key === '⌫') c.buf = c.buf.slice(0, -1); else if (c.buf.length < 4) c.buf += key;
    if (c.buf.length === 4) {
      const L = t(), s = staffById(c.staffId), code = c.buf; c.buf = '';
      if (c.mode === 'set') { c.first = code; c.mode = 'confirm'; }
      else if (c.mode === 'confirm') {
        if (code !== c.first) { c.mode = 'set'; c.msg = L.pinMismatch; }
        else { s.pin = code; save(); const then = c.then; pinCtx = null; return then(); }
      } else if (c.mode === 'enter') {
        if (code === s.pin) { const then = c.then; pinCtx = null; return then(); }
        c.msg = L.pinWrong;
      } else if (c.mode === 'owner') {
        if (owners().some(o => o.pin === code)) { const then = c.then; pinCtx = null; return then(); }
        c.msg = L.pinWrong;
      }
    }
    sheet.innerHTML = SHEETS.pin(t());
  },
  forgot: () => openSheet('forgot'),
  endshift: () => { const sh = currentShift(); if (!sh) return; logEvent('shiftEnd', { name: onShift()?.name }); sh.end = new Date().toISOString(); sessionStorage.removeItem('hostel.owner'); save(); render(); openSheet('shiftDone', sh.id); },
  settings: () => needOwner(() => openSheet('settings')),
  locksettings: () => { sessionStorage.removeItem('hostel.owner'); closeSheet(); },
  staff: () => needOwner(() => openSheet('staff')),
  staffone: id => needOwner(() => openSheet('staffone', id)),
  shiftview: id => needOwner(() => openSheet('shiftview', id)),
  allhist: () => openSheet('hist'),
  histf: id => { histFilter = id; openSheet('hist'); },
  resetpin: id => needOwner(() => { const s = staffById(id); if (!confirm(t().resetConfirm(s.name))) return; s.pin = null; save(); openSheet('staffone', id); }),
  removestaff: id => needOwner(() => {
    const s = staffById(id), L = t();
    if (s.role === 'owner' && owners().length === 1) return alert(L.lastOwner);
    if (currentShift()?.staffId === id) return alert(L.onShiftNow);
    if (!confirm(L.removeConfirm(s.name))) return;
    s.removed = true; state.staff = staffList().filter(x => x.id !== id); (state.staffArchive = state.staffArchive || []).push(s);
    save(); openSheet('staff');
  }),
  showrec: () => needOwner(() => openSheet('recovery')),
  recdone: () => { delete state.recoveryPending; save(); openSheet(currentShift() ? 'shift' : 'settings'); },
  recprint: () => printLines(t().recT, [[t().hostelTitle, state.hostel?.name || ''], [t().recT, state.recovery]]),
  printshift: id => printShift(state.shifts.find(s => s.id === id)),
  close: () => closeSheet(),
  rooms: () => needOwner(() => { closeSheet(); openRooms(); }),
  hostel: () => needOwner(() => { closeSheet(); openHostel(); }),
  export: () => needOwner(() => $('#export').click()),
  import: () => needOwner(() => { closeSheet(); $('#import').click(); }),
};

// формы в окнах персонала
function wireStaffForms() {
  if (typeof wireReportForms === 'function') wireReportForms();
  document.querySelectorAll('[data-ros]').forEach(x => x.onchange = () => {
    const [k, i] = x.dataset.ros.split('|'), r = state.roster ||= {};
    (r[k] ||= [])[+i] = x.value; save();
  });
  const sf = $('#setup-form');
  if (sf) sf.onsubmit = e => {
    e.preventDefault();
    const name = sf.elements.name.value.trim(); if (!name) return;
    const s = { id: crypto.randomUUID(), name, role: 'owner', pin: null, created: new Date().toISOString() };
    state.staff = [s]; state.recovery = genRecovery(); state.recoveryPending = true; save();
    askPin({ mode: 'set', staffId: s.id, then: () => startShift(s) });
  };
  const ff = $('#staff-form');
  if (ff) ff.onsubmit = e => {
    e.preventDefault();
    const name = ff.elements.name.value.trim(); if (!name) return;
    state.staff.push({ id: crypto.randomUUID(), name, role: ff.elements.role.value, pin: null, created: new Date().toISOString() });
    save(); openSheet('staff');
  };
  const rf = $('#recover-form');
  if (rf) rf.onsubmit = e => {
    e.preventDefault();
    const code = rf.elements.code.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!state.recovery || code !== state.recovery.replace(/-/g, '')) { $('#recover-err').textContent = t().recWrong; return; }
    const o = staffById(rf.elements.who?.value) || owners()[0];
    state.recovery = genRecovery(); state.recoveryPending = true;   // старый код больше не действует
    save();
    askPin({ mode: 'set', staffId: o.id, then: () => { sessionStorage.setItem('hostel.owner', '1'); openSheet('recovery'); } });
  };
}

// ---------- печать: отчёт смены и код восстановления
function printLines(title, rows, extra = '') {
  const area = $('#print-area');
  area.innerHTML = `<div class="rep"><h1>${esc(title)}</h1><table>${rows.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>${extra}</div>`;
  const tt = document.title; document.title = title; window.print(); document.title = tt;
}
function printShift(sh) {
  const L = t(), who = staffById(sh.staffId) || (state.staffArchive || []).find(s => s.id === sh.staffId), ev = shiftEvents(sh), s = statsOf(ev);
  const rows = [[L.hostelTitle, state.hostel?.name || ''], [L.shift, who?.name || ''], [L.repTime, `${dayClock(sh.start)} → ${sh.end ? dayClock(sh.end) : L.openNow} (${durationOf(sh.start, sh.end)})`],
    [L.stMoney, s.money], ...[[s.cash, L.stCash], [s.fx, L.stFx], [s.card, L.stCard], [s.bk, L.stBk]].filter(x => x[0]).map(([v, k]) => [`  ${k}`, v]), [L.stIn, s.in], [L.stOut, s.out], [L.stNew, s.new], [L.stKarton, s.karton]];
  const list = `<h2>${esc(L.stEvents)}</h2><table class="ev">${ev.map(e => `<tr><td>${clock(e.at)}</td><td>${esc(e.name || '')}</td><td>${evText(e)}</td></tr>`).join('')}</table><p class="sign">${esc(L.repSign)}: ____________________</p>`;
  printLines(`${L.repT} — ${who?.name || ''}`, rows, list);
}
