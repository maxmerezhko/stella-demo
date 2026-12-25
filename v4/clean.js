// Раздел «Уборка» (#ciscenje): что освободилось и ждёт уборки, кто ещё не выехал, что убрано сегодня.
// Отдельного хранилища нет: пометки считаются из журнала (dirtyMap в app.js) — выезд ставит, «Убрано» снимает.
// Подключать после plan.js, до home.js. В окне нет имён гостей: им пользуется уборщица.
'use strict';

const cleanRoomOf = key => state.rooms.find(r => r.id === key || key.startsWith(r.id + '-'));
// грязное по комнатам; первыми те, куда сегодня кто-то заезжает
function dirtyGroups(m = dirtyMap()) {
  const ds = todayStr(), by = new Map();
  for (const [key, v] of m) { const r = cleanRoomOf(key); if (!by.has(r)) by.set(r, []); by.get(r).push({ key, ...v }); }
  return [...by].map(([r, items]) => {
    items.sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
    const soon = b => b.from === ds && b.status === 'booked' && b.bed.startsWith(r.id + '-') && (r.apt || items.some(x => x.key === r.id || x.key === b.bed));
    return { r, items, since: items.map(x => x.at).sort()[0], arr: state.bookings.some(soon) };
  }).sort((a, b) => b.arr - a.arr || (a.r.apt ? 1 : 0) - (b.r.apt ? 1 : 0) || a.r.name.localeCompare(b.r.name, undefined, { numeric: true }));
}
const cleanPlace = r => r.apt ? t().aptT : floorName(state.floors.find(f => f.id === r.floorId) || {}) || '';
const roomTitle = r => r.apt ? r.name : t().room(r.name);

function renderClean() {
  const box = $('#clean-view'); if (box.hidden) return;
  const L = t(), C = L.cn, G = dirtyGroups(), ds = todayStr();
  const wait = state.bookings.filter(b => b.status === 'in' && b.to <= ds && !isMate(b)).sort((a, b) => a.bed.localeCompare(b.bed, undefined, { numeric: true }));
  const m = dirtyMap(), done = [];   // последняя уборка каждой кровати за сегодня
  for (const e of (state.log || []).slice().reverse()) if (e.type === 'clean' && isToday(e.at) && cleanRoomOf(e.bed) && !m.has(e.bed) && !done.some(x => x.bed === e.bed)) done.push(e);
  const what = key => { const b = bedOf(key); return b && !b.room.apt ? L.bedN(b.n) : ''; };
  const card = ({ r, items, since, arr }) => `<li class="cl-card">
      <div class="cl-h"><b>${esc(roomTitle(r))}</b><small>${esc(cleanPlace(r))} · ${C.since(timeOf(since))}</small>${arr ? `<span class="tag red">${C.soon}</span>` : ''}</div>
      ${r.apt || (items.length === 1 && items[0].key === r.id) ? '' : `<div class="cl-beds">${items.map(x => `<button class="tag" data-act="cleaned" data-id="${x.key}" title="${C.done}">${x.key === r.id ? C.whole : what(x.key)}</button>`).join('')}</div>`}
      <button class="cl-ok" data-act="cleanroom" data-id="${r.id}">✓ ${r.apt || items.length < 2 ? C.done : C.doneAll}</button></li>`;
  const opt = r => `<option value="${r.id}">${esc(roomTitle(r))}</option>`;
  box.innerHTML = `<h1>${C.t}</h1>
    <p class="cl-sum">${G.length ? C.left(G.length) : C.none}</p>
    ${G.length ? `<ul class="cl-list">${G.map(card).join('')}</ul>` : ''}
    <form class="one-line" id="cl-mark"><select name="room" aria-label="${C.mark}">${[...roomsOrdered(), ...aptsOf()].map(opt).join('')}</select><button class="tag">${C.mark}</button></form>
    ${wait.length ? `<section><h2>${C.wait}<span>${wait.length}</span></h2><table>${wait.map(b => `<tr><td>${esc(cleanName(b.bed))}</td><td class="m">${what(b.bed)}</td></tr>`).join('')}</table></section>` : ''}
    ${done.length ? `<section><h2>${C.today}<span>${done.length}</span></h2><table>${done.map(e => `<tr><td class="m">${clock(e.at)}</td><td>${esc(cleanName(e.bed))}${what(e.bed) ? ' · ' + what(e.bed) : ''}</td><td class="m">${esc(staffName(e.by))}</td><td class="a"><button class="tag" data-act="uncleaned" data-id="${e.bed}">${C.undo}</button></td></tr>`).join('')}</table></section>` : ''}`;
  $('#cl-mark').onsubmit = e => { e.preventDefault(); markClean('dirty', [e.target.elements.room.value]); };
}

function markClean(type, keys) {
  for (const bed of keys) logEvent(type, { name: cleanName(bed), bed });
  save(); render(); refreshSheet();
}
Object.assign(STAFF_ACTIONS, {
  // кровать могла быть помечена и сама, и вместе со всей комнатой
  cleaned: id => { const r = cleanRoomOf(id), m = dirtyMap(); markClean('clean', m.has(id) ? [id] : [...m.keys()].filter(k => k === r.id || (r.apt && cleanRoomOf(k) === r))); },
  cleanroom: id => markClean('clean', [...dirtyMap().keys()].filter(k => cleanRoomOf(k).id === id)),
  uncleaned: id => markClean('dirty', [id]),
});
