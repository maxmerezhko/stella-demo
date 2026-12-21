// План этажей (служебный редактор, для настройки хостела нами, не владельцем): где стоят комнаты, коридоры, лестницы, санузлы. Сетка в клетках (≈ 1 м).
// state.layout[floorId] = { w, h, items: [{ id, kind: 'room', roomId, x, y, w, h } | { id, kind: 'corr'|'stairs'|'wc'|'kitchen'|'reception'|'other', label, x, y, w, h }] }
// Пока этаж не расставлен, план строится автоматически (два ряда вдоль коридора). Схема на главной рисуется по этому плану.
'use strict';

const CELL = 34;
const FIX = { corr: [8, 2], stairs: [2, 3], wc: [2, 2], kitchen: [4, 3], reception: [3, 2], other: [3, 3] };
let planFloor = null, planSel = null;

const roomW = r => r.private ? 3 : Math.max(3, Math.ceil(r.beds * 0.75));
function autoLayout(fl) {
  const rooms = state.rooms.filter(r => r.floorId === fl.id), half = Math.ceil(rooms.length / 2);
  const rows = [rooms.slice(0, half), rooms.slice(half)];
  const W = Math.max(12, ...rows.map(r => r.reduce((s, x) => s + roomW(x), 0)));
  const items = [];
  rows.forEach((row, ri) => {
    let x = 0; const y = ri ? 4 : 0;
    const total = row.reduce((s, r) => s + roomW(r), 0), extra = W - total;
    row.forEach((r, i) => { const w = roomW(r) + (i === row.length - 1 ? extra : 0); items.push({ id: crypto.randomUUID(), kind: 'room', roomId: r.id, x, y, w, h: 3 }); x += w; });
  });
  items.push({ id: crypto.randomUUID(), kind: 'corr', label: '', x: 0, y: 3, w: W, h: 1 });
  return { w: W, h: 7, items };
}
// Сохранённый план без удалённых и перенесённых на другой этаж комнат. fill: комнаты, которых нет на плане, ставятся рядом снизу.
function layoutOf(fl, fill) {
  const saved = state.layout?.[fl.id];
  if (!saved) return autoLayout(fl);
  const lay = { w: saved.w, h: saved.h, items: saved.items.filter(it => it.kind !== 'room' || state.rooms.some(r => r.id === it.roomId && r.floorId === fl.id)) };
  const missing = state.rooms.filter(r => r.floorId === fl.id && !lay.items.some(it => it.roomId === r.id));
  if (fill && missing.length) {
    let x = 0; const y = lay.h;
    missing.forEach(r => { lay.items.push({ id: 'tmp' + r.id, kind: 'room', roomId: r.id, x, y, w: roomW(r), h: 4 }); x += roomW(r); });
    lay.h += 4; lay.w = Math.max(lay.w, x);
  }
  return lay;
}
const fixLabel = it => it.label || t().fixK[it.kind] || '';
const overlaps = (a, b) => a !== b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// ---------- редактор
function curLay() {
  const fl = state.floors.find(f => f.id === planFloor) || state.floors[0];
  planFloor = fl.id;
  state.layout = state.layout || {};
  if (!state.layout[fl.id]) state.layout[fl.id] = layoutOf(fl);
  const lay = state.layout[fl.id];
  lay.items = layoutOf(fl).items;   // убрать удалённые комнаты
  return { fl, lay };
}
function renderPlan() {
  const L = t(), { fl, lay } = curLay();
  const unplaced = state.rooms.filter(r => r.floorId === fl.id && !lay.items.some(it => it.roomId === r.id));
  const sel = lay.items.find(it => it.id === planSel);
  const selRoom = sel?.kind === 'room' ? state.rooms.find(r => r.id === sel.roomId) : null;
  $('#plan-view').innerHTML = `
    <div class="toolbar plan-bar">
      <button data-view="home">${L.back}</button><h1>${L.planT}</h1>
      ${state.floors.length > 1 ? `<div class="seg">${state.floors.map(f => `<button data-pf="${f.id}" class="${f.id === fl.id ? 'on' : ''}">${esc(floorName(f))}</button>`).join('')}</div>` : ''}
      <span class="hint">${L.planHint}</span>
    </div>
    <div class="plan-ed">
      <aside>
        <div class="sec">${L.unplaced}</div>
        ${unplaced.length ? unplaced.map(r => `<button class="pal room-pal" data-add-room="${r.id}"><b>${esc(r.name)}</b><small>${r.private ? L.priv : L.dormSize(r.beds)}</small></button>`).join('') : `<p class="empty">${L.allPlaced}</p>`}
        <div class="sec">${L.addFix}</div>
        <div class="pal-grid">${Object.keys(FIX).map(k => `<button class="pal" data-add-fix="${k}">+ ${L.fixK[k]}</button>`).join('')}</div>
        <div class="sec">${L.fSize}</div>
        <div class="dims"><label>${L.wLbl}<input type="number" min="4" max="80" data-dim="w" value="${lay.w}"></label><label>${L.hLbl}<input type="number" min="4" max="60" data-dim="h" value="${lay.h}"></label></div>
        <button class="small trim-btn" data-trim>${L.trimBtn}</button>
        <div class="sec">${L.selT}</div>
        ${sel ? `<div class="insp">
          ${selRoom ? `<label>${L.rnLbl}<input data-room="name" value="${esc(selRoom.name)}"></label>
            <div class="dims"><label>${L.rtLbl}<select data-room="type"><option value="dorm"${selRoom.private ? '' : ' selected'}>${L.dorm}</option><option value="private"${selRoom.private ? ' selected' : ''}>Private</option></select></label>
            ${selRoom.private ? '' : `<label>${L.rbLbl}<input type="number" min="1" max="40" data-room="beds" value="${selRoom.beds}"></label>`}</div>`
                    : `<label>${L.labelLbl}<input data-sel="label" value="${esc(sel.label || '')}" placeholder="${esc(L.fixK[sel.kind])}"></label>`}
          <div class="dims"><label>${L.wLbl}<input type="number" min="1" max="80" data-sel="w" value="${sel.w}"></label><label>${L.hLbl}<input type="number" min="1" max="60" data-sel="h" value="${sel.h}"></label></div>
          <button class="small" data-del-sel>${selRoom ? L.removeFromPlan : L.del}</button></div>` : `<p class="empty">${L.selNone}</p>`}
        <button class="small ghost auto-btn" data-auto>${L.autoBtn}</button>
      </aside>
      <div class="canvas-wrap"><div class="canvas" id="canvas" style="width:${lay.w * CELL}px;height:${lay.h * CELL}px">
        ${lay.items.map(it => {
          const r = it.kind === 'room' ? state.rooms.find(x => x.id === it.roomId) : null;
          const bad = lay.items.some(o => overlaps(it, o)) || it.x + it.w > lay.w || it.y + it.h > lay.h;
          return `<div class="pi pi-${it.kind}${it.id === planSel ? ' sel' : ''}${bad ? ' bad' : ''}" data-it="${it.id}" style="left:${it.x * CELL}px;top:${it.y * CELL}px;width:${it.w * CELL}px;height:${it.h * CELL}px">
            ${r ? `<b>${esc(r.name)}</b><small>${r.private ? L.priv : L.dormSize(r.beds)}</small>` : `<span>${esc(fixLabel(it))}</span>`}<i class="rh" data-rh></i></div>`;
        }).join('')}
      </div></div>
    </div>`;
}

function changed() { save(); render(); }   // render() перерисует и главный экран

function freeSpot(lay, w, h) {
  for (let y = 0; y + h <= lay.h + 20; y++) for (let x = 0; x + w <= lay.w; x++) {
    const c = { x, y, w, h };
    if (!lay.items.some(o => overlaps(c, o))) { if (y + h > lay.h) lay.h = y + h; return { x, y }; }
  }
  return { x: 0, y: lay.h };
}

const pv = document.createElement('section');
pv.id = 'plan-view'; pv.hidden = true;
$('#grid-view').after(pv);

pv.addEventListener('click', e => {
  const { fl, lay } = curLay();
  const pf = e.target.closest('[data-pf]');
  if (pf) { planFloor = pf.dataset.pf; planSel = null; return renderPlan(); }
  const ar = e.target.closest('[data-add-room]');
  if (ar) { const r = state.rooms.find(x => x.id === ar.dataset.addRoom), w = roomW(r), p = freeSpot(lay, w, 4); const it = { id: crypto.randomUUID(), kind: 'room', roomId: r.id, ...p, w, h: 4 }; lay.items.push(it); planSel = it.id; changed(); return renderPlan(); }
  const af = e.target.closest('[data-add-fix]');
  if (af) { const [w, h] = FIX[af.dataset.addFix], p = freeSpot(lay, w, h); const it = { id: crypto.randomUUID(), kind: af.dataset.addFix, label: '', ...p, w, h }; lay.items.push(it); planSel = it.id; changed(); return renderPlan(); }
  if (e.target.closest('[data-trim]') && lay.items.length) {
    const x0 = Math.min(...lay.items.map(i => i.x)), y0 = Math.min(...lay.items.map(i => i.y));
    lay.items.forEach(i => { i.x -= x0; i.y -= y0; });
    lay.w = Math.max(4, ...lay.items.map(i => i.x + i.w)); lay.h = Math.max(4, ...lay.items.map(i => i.y + i.h));
    changed(); return renderPlan();
  }
  if (e.target.closest('[data-del-sel]')) { lay.items = lay.items.filter(it => it.id !== planSel); planSel = null; changed(); return renderPlan(); }
  if (e.target.closest('[data-auto]')) { if (!confirm(t().autoConfirm)) return; state.layout[fl.id] = autoLayout(fl); planSel = null; changed(); return renderPlan(); }
  if (e.target.id === 'canvas') { planSel = null; renderPlan(); }
});
pv.addEventListener('change', e => {
  const { lay } = curLay(), v = e.target;
  if (v.dataset.dim) lay[v.dataset.dim] = Math.max(4, Math.min(+v.max, Math.round(+v.value) || 4));
  const sel = lay.items.find(it => it.id === planSel);
  if (sel && v.dataset.sel === 'label') sel.label = v.value.trim();
  const room = sel?.kind === 'room' && state.rooms.find(r => r.id === sel.roomId);
  if (room && v.dataset.room) {
    const next = { ...room };
    if (v.dataset.room === 'name') next.name = v.value.trim() || room.name;
    if (v.dataset.room === 'type') { if (v.value === 'private') { next.private = true; next.beds = 1; } else { delete next.private; next.beds = Math.max(room.beds, 4); } }
    if (v.dataset.room === 'beds') next.beds = Math.max(1, Math.min(40, Math.round(+v.value) || 1));
    // нельзя убрать кровать, на которой есть бронь или гость
    const busy = state.bookings.find(b => b.bed.startsWith(room.id + '-') && +b.bed.slice(room.id.length + 1) > next.beds);
    if (busy) { alert(t().planBedBusy(busy.name, fmtDate(busy.from), fmtDate(busy.to))); return renderPlan(); }
    Object.keys(room).forEach(k => delete room[k]); Object.assign(room, next);
  }
  if (sel && (v.dataset.sel === 'w' || v.dataset.sel === 'h')) sel[v.dataset.sel] = Math.max(1, Math.min(+v.max, Math.round(+v.value) || 1));
  changed(); renderPlan();
});

// перетаскивание и изменение размера, шаг — одна клетка
pv.addEventListener('pointerdown', e => {
  const node = e.target.closest('.pi'); if (!node) return;
  e.preventDefault();
  const { lay } = curLay(), it = lay.items.find(x => x.id === node.dataset.it), resize = !!e.target.closest('[data-rh]');
  const start = { px: e.clientX, py: e.clientY, x: it.x, y: it.y, w: it.w, h: it.h };
  const minW = it.kind === 'room' ? 2 : 1;
  let moved = false;
  if (planSel !== it.id) { planSel = it.id; pv.querySelectorAll('.pi.sel').forEach(n => n.classList.remove('sel')); node.classList.add('sel'); }
  node.setPointerCapture(e.pointerId);
  node.onpointermove = m => {
    const dx = Math.round((m.clientX - start.px) / CELL), dy = Math.round((m.clientY - start.py) / CELL);
    if (resize) { it.w = Math.max(minW, Math.min(lay.w - it.x, start.w + dx)); it.h = Math.max(minW, Math.min(lay.h - it.y, start.h + dy)); }
    else { it.x = Math.max(0, Math.min(lay.w - it.w, start.x + dx)); it.y = Math.max(0, Math.min(lay.h - it.h, start.y + dy)); }
    moved = moved || dx || dy;
    Object.assign(node.style, { left: `${it.x * CELL}px`, top: `${it.y * CELL}px`, width: `${it.w * CELL}px`, height: `${it.h * CELL}px` });
  };
  node.onpointerup = () => { node.onpointermove = node.onpointerup = null; if (moved) changed(); renderPlan(); };
});

// Редактор служебный, только для нас: в интерфейсе хостела кнопки нет, открывается по адресу …/#servis-plan.
const PLAN_HASH = '#servis-plan';
