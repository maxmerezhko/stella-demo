// v4: ночное (самостоятельное) заселение со стороны персонала.
// Кнопка «Ссылка для гостя» в карточке брони, блоки на главной «Проверить ночных гостей» и «Онлайн-регистрация сегодня».
// Страница самого гостя — guest.html / guest.js. Подключать после home.js.
'use strict';
const guestUrl = id => new URL(`guest.html?b=${encodeURIComponent(id)}`, location.href).href;

function openGuestLink(id, el) {
  const url = guestUrl(id);
  navigator.clipboard?.writeText(url).catch(() => {});
  window.open(url, '_blank');
  if (el) { const old = el.textContent; el.textContent = '✓ ' + t().glCopied; setTimeout(() => { el.textContent = old; }, 2000); }
}

// карточка брони: кнопка ссылки + строка о самостоятельной регистрации
const _openDialog = window.openDialog;
window.openDialog = function (booking, preset) {
  _openDialog(booking, preset);
  const L = t(), bar = document.querySelector('#booking-dialog .dlg-actions');
  bar.querySelector('.gl')?.remove(); document.getElementById('self-info')?.remove();
  if (!booking || CLOUD) return;   // страница гостя пока есть только в демо
  bar.querySelector('.spacer').insertAdjacentHTML('afterend', `<button type="button" class="ghost gl">🔗 ${L.glBtn}</button>`);
  bar.querySelector('.gl').onclick = e => openGuestLink(booking.id, e.currentTarget);
  const sc = booking.selfCheck || {};
  if (sc.regAt) document.getElementById('et-info').insertAdjacentHTML('afterend',
    `<p class="et ok" id="self-info">${L.nSelfInfo(dayClock(sc.regAt), sc.doorAt ? dayClock(sc.doorAt) : '')}${sc.verified ? ' · ' + L.nChecked : ''}</p>`);
};

const badGuest = b => blacklistMatch(b.lastName || '', b.firstName || '', b.docNumber || '');

// блоки на главной: что видит персонал утром и днём
function nightSections(L, row, sec, btn) {
  if (CLOUD) return { top: '', after: '' };
  const ds = todayStr();
  const toCheck = state.bookings.filter(b => b.selfCheck?.doorAt && !b.selfCheck.verified);
  const arrivals = state.bookings.filter(b => b.from === ds && b.status === 'booked');
  // дверь откроется только после подтверждения; совпадение со списком нежелательных — красным и с причиной
  const wait = state.bookings.filter(b => b.status === 'booked' && b.to > ds && b.selfCheck?.regAt && !b.selfCheck.okAt && !b.selfCheck.noAt);
  const waitRows = wait.map(b => { const bl = badGuest(b); return row(b,
    `<td class="${bl ? 'debt' : 'm'}">${bl ? L.blWarn(esc(bl.name), esc(bl.reason)) : (b.from === ds ? '' : fmtDate(b.from) + ' · ') + (b.selfCheck.photo ? L.nPhoto : L.nNoPhoto)}</td>`,
    btn('open', b.id, L.nPass) + btn('nightno', b.id, L.nNo) + btn('nightyes', b.id, L.nYes, bl ? '' : 'go')); });
  const checkRows = toCheck.map(b => row(b,
    `<td class="${b.selfCheck.helpAt ? 'debt' : 'm'}">${L.nEntered(dayClock(b.selfCheck.doorAt))}${b.selfCheck.helpAt ? ' · ' + L.nHelp : ''}</td>`,
    btn('open', b.id, L.nPass) + btn('nightok', b.id, L.nOk, 'go')));
  const regRows = arrivals.map(b => row(b,
    `<td class="${b.selfCheck?.noAt ? 'debt' : b.selfCheck?.okAt ? 'ok' : 'm'}">${!b.selfCheck?.regAt ? L.nNoReg : b.selfCheck.noAt ? L.nRefused : b.selfCheck.okAt ? '✓ ' + L.nAllowed : L.nWaits}</td>`,
    (b.selfCheck?.noAt ? btn('nightyes', b.id, L.nYes) : b.selfCheck?.okAt ? btn('nightno', b.id, L.nBack) : '') + btn('guestlink', b.id, '🔗 ' + L.glBtn)));
  return {
    top: (wait.length ? sec(L.nWaitT, wait.length, waitRows) : '') + (toCheck.length ? sec(L.nCheckT, toCheck.length, checkRows) : ''),
    after: arrivals.length ? sec(L.nRegT, `${arrivals.filter(b => b.selfCheck?.regAt).length} / ${arrivals.length}`, regRows) : '',
  };
}

Object.assign(STAFF_ACTIONS, {
  guestlink: id => openGuestLink(id),
  nightyes: id => {
    const b = state.bookings.find(x => x.id === id), L = t(); if (!b?.selfCheck) return;
    const bl = badGuest(b); if (bl && !confirm(`${L.blWarn(bl.name, bl.reason)}\n${L.nSure}`)) return;
    delete b.selfCheck.noAt; b.selfCheck.okAt = new Date().toISOString();
    logEvent('allow', b); save(); render();
  },
  nightno: id => {
    const b = state.bookings.find(x => x.id === id); if (!b?.selfCheck) return;
    delete b.selfCheck.okAt; b.selfCheck.noAt = new Date().toISOString();
    logEvent('refuse', b); save(); render();
  },
  nightok: id => {
    const b = state.bookings.find(x => x.id === id); if (!b) return;
    b.selfCheck.verified = new Date().toISOString();
    logEvent('verified', b); save(); render();
  },
});

// гость заполнил регистрацию или открыл дверь на своей странице (в демо — в соседней вкладке) — сразу видно в программе
window.addEventListener('storage', e => { if (e.key === STORE_KEY) { state = load(); render(); } });

// home.js рисует главную раньше, чем загружен этот файл — перерисовать с ночными блоками
renderHome();
