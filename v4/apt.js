// Раздел «Апартаменты» (#apartmani): жильё, которое сдаётся целиком. Данные и правила — в app.js (APT_FLOOR, aptProblem).
// Добавляет и меняет апартаменты владелец. Подключать после clean.js, до home.js.
'use strict';

const APT_DAYS = 14;
function renderApt() {
  const box = $('#apt-view'); if (box.hidden) return;
  const L = t(), A = L.ap, ds = todayStr(), d0 = todayN(), dirty = dirtyMap(), list = aptsOf();
  const card = r => {
    const all = state.bookings.filter(b => b.bed === `${r.id}-1`).sort((a, b) => a.from < b.from ? -1 : 1);
    // выезжающий сегодня ещё в апартаменте, поэтому сначала он, потом тот, кто заезжает
    const cur = all.find(b => b.status === 'in' && b.from <= ds) || all.find(b => b.status === 'booked' && b.from <= ds && b.to > ds);
    const next = all.filter(b => b !== cur && b.status === 'booked' && b.from >= ds).slice(0, 3), mates = cur ? matesOf(cur) : [];
    const gone = !cur && all.find(b => occupiesNight(b, d0)), free = !cur && !gone, need = dirtyHas(dirty, `${r.id}-1`);
    const slot = cur && Array.from({ length: r.beds - 1 }, (_, i) => `${r.id}-${i + 2}`).find(s => !conflict(s, cur.from, cur.to));
    const guest = b => `<li><button class="lnk" data-act="open" data-id="${b.id}">${esc(b.name)}</button>${debtOf(b) ? `<span class="debt">${L.debtW} ${money(debtOf(b), b.currency)}</span>${btn('payfull', b.id, L.collect)}` : ''}</li>`;
    const days = Array.from({ length: APT_DAYS }, (_, i) => { const n = d0 + i, b = all.find(x => occupiesNight(x, n)), day = dFmt(n, { day: 'numeric', month: 'long' });
      return `<button class="${b ? 'b' : ''}" data-act="${b ? 'open' : 'aptbook'}" data-id="${b ? b.id : `${r.id}|${n}`}" title="${esc(`${day}: ${b ? b.name : L.free}`)}"><small>${dFmt(n, { weekday: 'short' }).replace('.', '')}</small>${new Date(n * 864e5).getUTCDate()}</button>`; }).join('');
    return `<section class="apt"><h2>${esc(r.name)}<span>${[A.upTo(r.beds), r.price ? `${money(r.price, r.currency)} ${A.night}` : ''].filter(Boolean).join(' · ')} <button class="lnk" data-act="aptedit" data-id="${r.id}">${A.edit}</button></span></h2>
      <div class="apt-b">${r.address ? `<p class="m">${esc(r.address)}</p>` : ''}
        <p class="apt-st"><b class="${free ? 'ok' : ''}">${cur ? cur.status === 'in' ? A.busy(fmtDate(cur.to)) : A.arr(fmtDate(cur.to)) : free ? L.free : A.left(fmtDate(gone.to))}</b>${need ? `<span class="tag y">${L.cn.need}</span>` : ''}</p>
        ${cur ? `<ul>${[cur, ...mates].map(guest).join('')}</ul>` : ''}
        <div class="apt-a">${cur ? (cur.status === 'booked' ? btn('checkin', cur.id, L.checkin, 'go') : btn('checkout', cur.id, L.checkout)) + (slot ? btn('aptmate', `${cur.id}|${slot}`, A.mate) : '') : free ? btn('aptbook', `${r.id}|${d0}`, L.place, 'go') : btn('open', gone.id, L.changeEnd)}</div>
        <div class="apt-d">${days}</div>
        ${next.length ? `<p class="m">${A.next}: ${next.map(b => `<button class="lnk" data-act="open" data-id="${b.id}">${esc(b.name)}</button> ${fmtDate(b.from)} → ${fmtDate(b.to)}`).join(', ')}</p>` : ''}</div></section>`;
  };
  box.innerHTML = `<div class="ap-top"><h1>${L.aptT}</h1><button class="tag" data-act="aptedit" data-id="">${A.add}</button></div>
    ${list.length ? `<div class="ap-grid">${list.map(card).join('')}</div>` : `<p class="empty">${A.none}</p>`}`;
}

STAFF_SHEETS.aptform = (L, id) => {
  const A = L.ap, r = state.rooms.find(x => x.id === id) || { name: `${A.one} ${aptsOf().length + 1}`, beds: 2, currency: 'EUR' };
  return head(id ? esc(r.name) : A.add, A.formS) + `<form class="et-form" id="apt-form" data-id="${id || ''}">
    <label>${L.chName}<input name="name" value="${esc(r.name)}" maxlength="60" required autocomplete="off"></label>
    <label>${A.addr}<input name="address" value="${esc(r.address || '')}" maxlength="200" autocomplete="off"></label>
    <div class="row3"><label>${A.max}<input name="beds" type="number" min="1" max="20" value="${r.beds}" required></label>
      <label>${A.price}<input name="price" type="number" min="0" step="1" value="${r.price || ''}"></label>
      <label>${L.currency}<select name="currency">${['EUR', 'RSD', 'USD'].map(c => `<option${c === r.currency ? ' selected' : ''}>${c}</option>`).join('')}</select></label></div>
    <p class="err" id="apt-err"></p>
    <div class="btn-row">${id ? `<button type="button" class="more danger-btn" data-aptdel>${L.delete}</button>` : ''}<button class="more go">${L.save}</button></div></form>`;
};
function wireAptForm() {
  const f = $('#apt-form'); if (!f) return;
  const id = f.dataset.id, err = m => { $('#apt-err').textContent = m; }, over = n => state.bookings.find(b => id && aptOf(b.bed)?.id === id && slotOf(b.bed) > n);
  f.onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f)), beds = Math.max(1, Math.min(20, Math.round(+v.beds) || 1)), name = v.name.trim(), x = over(beds);
    if (!name) return;
    if (x) return err(t().ap.used(x.name, fmtDate(x.from), fmtDate(x.to)));
    const data = { name, address: v.address.trim(), beds, price: Math.max(0, +v.price || 0), currency: v.currency };
    state.rooms = id ? state.rooms.map(r => r.id === id ? { ...r, ...data } : r) : [...state.rooms, { id: newId('a'), floorId: 'apt', apt: true, ...data }];
    save(); render(); closeSheet(); showView('apt');
  };
  const del = f.querySelector('[data-aptdel]');
  if (del) del.onclick = () => {
    const x = over(0);
    if (x) return err(t().ap.used(x.name, fmtDate(x.from), fmtDate(x.to)));
    if (!confirm(t().ap.delQ(state.rooms.find(r => r.id === id).name))) return;
    state.rooms = state.rooms.filter(r => r.id !== id); save(); render(); closeSheet();
  };
}
Object.assign(STAFF_ACTIONS, {
  aptedit: id => needOwner(() => openSheet('aptform', id)),
  aptbook: v => { const [id, n] = v.split('|'); openDialog(null, { bed: `${id}-1`, from: fromDay(+n), to: fromDay(+n + 1) }); },
  aptmate: v => { const [id, bed] = v.split('|'), m = state.bookings.find(b => b.id === id); openDialog(null, { bed, from: m.from, to: m.to }); form.elements.status.value = m.status; form.elements.source.value = m.source || 'direct'; updateInfo(); },
});
