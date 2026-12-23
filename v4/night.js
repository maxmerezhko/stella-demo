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

// блоки на главной: что видит персонал утром и днём
function nightSections(L, row, sec, btn) {
  if (CLOUD) return { top: '', after: '' };
  const ds = todayStr();
  const toCheck = state.bookings.filter(b => b.selfCheck?.doorAt && !b.selfCheck.verified);
  const arrivals = state.bookings.filter(b => b.from === ds && b.status === 'booked');
  const checkRows = toCheck.map(b => row(b,
    `<td class="${b.selfCheck.helpAt ? 'debt' : 'm'}">${L.nEntered(dayClock(b.selfCheck.doorAt))}${b.selfCheck.helpAt ? ' · ' + L.nHelp : ''}</td>`,
    btn('open', b.id, L.nPass) + btn('nightok', b.id, L.nOk, 'go')));
  const regRows = arrivals.map(b => row(b,
    `<td class="${b.selfCheck?.regAt ? 'ok' : 'm'}">${b.selfCheck?.regAt ? '✓ ' + L.nReg : L.nNoReg}</td>`,
    btn('guestlink', b.id, '🔗 ' + L.glBtn)));
  return {
    top: toCheck.length ? sec(L.nCheckT, toCheck.length, checkRows) : '',
    after: arrivals.length ? sec(L.nRegT, `${arrivals.filter(b => b.selfCheck?.regAt).length} / ${arrivals.length}`, regRows) : '',
  };
}

Object.assign(STAFF_ACTIONS, {
  guestlink: id => openGuestLink(id),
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
