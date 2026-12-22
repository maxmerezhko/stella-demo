// v4: передача гостя в eTurista через расширение Chrome и значения по умолчанию для остальных полей пријаве.
// Программа только отдаёт данные расширению на этом же компьютере; сохраняет пријаву в eTurista сам админ. Подключать после scan.js.
'use strict';
// «/» разделяет варианты названия: расширение выберет в списке eTurista первый подходящий
const ET_DEFAULTS = { entryPlace: 'Aerodrom Nikola Tesla / Aerodrom Beograd', service: 'Noćenje', motive: 'Odmor / Odmor i rekreacija / Turizam',
  arrOnline: 'Dolazak po osnovu rezervacije preko rezervacionih sistema / rezervacionih sistema', arrDirect: 'Individualni dolazak / Individualno' };
function etSet() { return { ...ET_DEFAULTS, ...(state.et || {}) }; }
const extReady = () => document.documentElement.dataset.stellaEt === '1';
const variants = s => String(s || '').split('/').map(x => x.trim()).filter(Boolean);
// в eTurista имя — только латиница и сербские буквы: É → E, Ø → O; đ š č ć ž остаются
const etName = s => [...String(s || '')].map(c => /[đšžčćĐŠŽČĆ]/.test(c) ? c : ({ ø: 'o', Ø: 'O', ł: 'l', Ł: 'L', ß: 'ss', æ: 'ae', Æ: 'AE' })[c] || c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).join('').replace(/['’]/g, '');

function etPayload(b) {
  const S = etSet(), bed = allBeds().find(x => x.id === b.bed), names = n => { const iso = isoByName(n); return iso ? countryVariants(iso) : variants(n); };
  const came = b.selfCheck?.doorAt || (state.log || []).findLast(e => e.id === b.id && e.type === 'in')?.at, at = came ? new Date(came) : new Date();
  const local = isLocalGuest(b.citizenship), p2 = n => String(n).padStart(2, '0');
  return { v: 1, id: b.id, name: b.name, local, lastName: etName(b.lastName), firstName: etName(b.firstName), sex: b.sex, birthDate: b.birthDate, birthPlace: b.birthPlace || '',
    birthCountry: names(b.birthCountry), citizenship: names(b.citizenship),
    docType: b.docType === 'Лична карта' ? ['Lična karta', 'Nacionalna lična karta'] : b.docType === 'Друга исправа' ? [] : ['Putna isprava', 'Pasoš', 'Strani pasoš', 'Putni list pasoš'],
    docNumber: b.docNumber, docIssued: b.docIssued || '', visa: b.visa || '', entryDate: b.entryDate, stayUntil: b.stayUntil,
    entryPlace: [...new Set([...(normName(b.entryPlace) === normName(variants(S.entryPlace)[0]) ? variants(S.entryPlace) : []), ...variants(b.entryPlace)])],
    object: variants(state.hostel?.name).flatMap(n => [n, n.replace(/^hostel\s+/i, '')]), service: variants(S.service), motive: variants(S.motive),
    arrival: variants(b.source && b.source !== 'direct' ? S.arrOnline : S.arrDirect), online: !!(b.source && b.source !== 'direct'),
    arriveDate: `${at.getFullYear()}-${p2(at.getMonth() + 1)}-${p2(at.getDate())}`, arriveTime: `${p2(at.getHours())}:${p2(at.getMinutes())}`, leaveDate: b.to,
    room: bed?.room.name || '', floor: (String(bed?.floor?.name || '').match(/\d+/) || [''])[0] };
}
function sendToEturista() {
  const L = t(), b = saveBooking(); if (!b) return;
  const miss = [...etMissing(b), ...(!isLocalGuest(b.citizenship) ? ['docIssued', 'stayUntil'].filter(k => !b[k]) : [])];
  if (miss.length && !confirm(L.etSendMiss(miss.map(k => L.req[k]).join(', ')))) return;
  if (!extReady()) { $('#booking-dialog').close(); return openSheet('etinstall'); }
  window.postMessage({ stellaEt: 'guest', guest: etPayload(b) }, location.origin);
  $('#booking-dialog').close();
}

SHEETS.etinstall = L => head(L.etInsT, L.etInsS) + `<ol class="steps">${L.etSteps.map(s => `<li>${s}</li>`).join('')}</ol>
  <div class="btn-row"><a class="more" href="stella-eturista.zip" download>${L.etDownload}</a></div><p class="note">${L.etInsNote}</p>`;
SHEETS.etset = L => { const S = etSet(); return head(L.etSetT, L.etSetS) + `<form id="et-form" class="et-form">${['entryPlace', 'service', 'motive', 'arrOnline', 'arrDirect'].map(k =>
  `<label>${L['et_' + k]}<input name="${k}" value="${esc(S[k])}" autocomplete="off"></label>`).join('')}
  <div class="btn-row"><button type="button" class="more" data-act="etinstall">${L.etInsT}</button><button class="more go">${L.save}</button></div></form><p class="note">${L.etSetNote}</p>`; };
Object.assign(STAFF_ACTIONS, { etset: () => needOwner(() => openSheet('etset')), etinstall: () => openSheet('etinstall') });
document.addEventListener('submit', e => {
  if (e.target.id !== 'et-form') return; e.preventDefault();
  state.et = Object.fromEntries(Object.keys(ET_DEFAULTS).map(k => [k, e.target.elements[k].value.trim() || ET_DEFAULTS[k]])); save(); openSheet('settings');
});

const _openDialogEt = window.openDialog;
window.openDialog = function (booking, preset) {
  _openDialogEt(booking, preset);
  const bar = $('#booking-dialog .dlg-actions'); bar.querySelector('.et-send')?.remove();
  if (isPhone()) return;   // расширение есть только в Chrome на компьютере
  $('#print-karton').insertAdjacentHTML('beforebegin', `<button type="button" class="ghost et-send">${t().etSend}</button>`);
  bar.querySelector('.et-send').onclick = sendToEturista;
};
