// Языки интерфейса: sr (для работы и показа продукта), ru, en. Белый картон всегда печатается по-сербски с английским.
// Выбор хранится в браузере под ключом hostel.lang (тот же ключ у макета главного экрана).
'use strict';

const LANGS = { sr: 'SR', ru: 'RU', en: 'EN' };
const LOCALE = { sr: 'sr-Latn-RS', ru: 'ru-RU', en: 'en-GB' };
// Язык из ссылки (?lang=sr|ru|en) главнее сохранённого: так ссылка для показа всегда открывается на нужном языке.
const urlLang = new URLSearchParams(location.search).get('lang');
if (LANGS[urlLang]) localStorage.setItem('hostel.lang', urlLang);
let lang = LANGS[localStorage.getItem('hostel.lang')] ? localStorage.getItem('hostel.lang') : 'sr';

const FORMS = {
  sr: { bed: ['krevet', 'kreveta', 'kreveta'], night: ['noć', 'noći', 'noći'], room: ['soba', 'sobe', 'soba'], stay: ['boravak', 'boravka', 'boravaka'], floor: ['sprat', 'sprata', 'spratova'], guest: ['gost', 'gosta', 'gostiju'], shift: ['smena', 'smene', 'smena'] },
  ru: { bed: ['кровать', 'кровати', 'кроватей'], night: ['ночь', 'ночи', 'ночей'], room: ['комната', 'комнаты', 'комнат'], stay: ['заселение', 'заселения', 'заселений'], floor: ['этаж', 'этажа', 'этажей'], guest: ['гость', 'гостя', 'гостей'], shift: ['смена', 'смены', 'смен'] },
  en: { bed: ['bed', 'beds'], night: ['night', 'nights'], room: ['room', 'rooms'], stay: ['booking', 'bookings'], floor: ['floor', 'floors'], guest: ['guest', 'guests'], shift: ['shift', 'shifts'] },
};
// n + слово в нужной форме: P(5, 'bed') → «5 kreveta» / «5 кроватей» / «5 beds»
function P(n, k) {
  const f = FORMS[lang][k];
  if (lang === 'en') return `${n} ${n === 1 ? f[0] : f[1]}`;
  const i = (n % 10 === 1 && n % 100 !== 11) ? 0 : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 1 : 2;
  return `${n} ${f[i]}`;
}

const STR = {
  sr: {
    title: 'Hostel', brand: 'Hostel',
    prevMonth: 'Prethodni mesec', nextMonth: 'Sledeći mesec', today: 'Danas', newGuest: '+ Novi gost',
    roomsBtn: 'Spratovi i sobe', roomsBtnT: 'Spratovi i sobe hostela', hostelBtn: 'Podaci hostela', hostelBtnT: 'Naziv i adresa hostela za beli karton',
    export: 'Izvoz', exportT: 'Sačuvaj sve podatke u fajl', import: 'Uvoz', importT: 'Učitaj podatke iz fajla',
    legBooked: 'Rezervacija', legIn: 'Prijavljen', legOut: 'Odjavljen', legUnpaid: 'Nije plaćeno',
    hint: 'Prevucite mišem preko slobodnih polja kreveta da smestite gosta. Kliknite na traku da otvorite karticu.',
    newGuestTitle: 'Novi gost',
    fsPerson: 'Ime i prezime', lastName: 'Prezime', firstName: 'Ime', sex: 'Pol', sexM: 'M', sexF: 'Ž', birthDate: 'Datum rođenja',
    citizenship: 'Državljanstvo', citizenshipPh: 'npr. Руска Федерација', birthPlace: 'Mesto rođenja', birthCountry: 'Država rođenja',
    fsContacts: 'Kontakt', phone: 'Telefon', email: 'Email', homeAddress: 'Kućna adresa', note: 'Napomena',
    fsStay: 'Boravak i plaćanje', bed: 'Krevet', from: 'Dolazak', to: 'Odlazak', status: 'Status',
    stBooked: 'Rezervacija', stIn: 'Prijavljen', stOut: 'Odjavljen', price: 'Cena po noći', currency: 'Valuta', paid: 'Plaćeno',
    fsDoc: 'Dokument i ulazak — za beli karton', docType: 'Dokument', docPassport: 'Pasoš', docId: 'Lična karta', docOther: 'Druga isprava',
    docNumber: 'Broj dokumenta', visa: 'Viza: vrsta, broj, mesto izdavanja', visaPh: 'ako je potrebna',
    entryDate: 'Datum ulaska u Srbiju', entryPlace: 'Mesto ulaska', entryPlacePh: 'npr. Аеродром Београд', stayUntil: 'Pravo boravka do',
    delete: 'Obriši', printKarton: '🖨 Beli karton', printKartonT: 'Sačuvaj i odštampaj prijavu i potvrdu', cancel: 'Otkaži', save: 'Sačuvaj',
    roomsTitle: 'Spratovi i sobe', roomsHelp: 'Navedite koje sobe su na kom spratu. Zajednička soba ima krevete, Private soba je zasebna: za svaki krevet upisuje se jedan gost.', addFloor: '+ Sprat',
    hostelTitle: 'Podaci hostela', hostelHelp: 'Štampaju se u belom kartonu kao adresa boravka gosta.',
    hName: 'Naziv', hNamePh: 'npr. Hostel Centar', hStreet: 'Ulica i broj', hStreetPh: 'npr. Кнез Михаилова 10', hCity: 'Grad / mesto', hCityPh: 'npr. Београд',
    hMun: 'Opština', hMunPh: 'npr. Стари град', hPhone: 'Telefon hostela', hSigner: 'Ko potpisuje karton (ovlašćeno lice)',
    floor: n => `${n}. sprat`, bedN: n => `krevet ${n}`, bedCap: 'Krevet', bedCapN: n => `Krevet ${n}`,
    dormSize: n => `${n}-krevetna`, placePriv: (f, r) => `${f} · soba ${r} · Private (cela soba)`, placeDorm: (f, r, size, n) => `${f} · soba ${r} (${size}) · krevet ${n}`,
    freeOf: (f, n) => `Slobodno ${f} od ${n}`, occupied: 'Zauzeto', occupiedOf: (b, n) => `Zauzeto ${b} od ${n}`, notPaidFull: 'Nije plaćeno u potpunosti',
    errName: 'Unesite prezime ili ime gosta.', errDates: 'Datum odlaska mora biti posle datuma dolaska.', errBusy: (n, a, b) => `Krevet je zauzet: ${n}, ${a} → ${b}.`,
    total: (t, c, p) => `Ukupno ${t} ${c}, plaćeno ${p}. `, debt: (d, c) => `Dug ${d} ${c}`, over: (d, c) => `Preplata ${d} ${c}`, paidFull: 'Plaćeno u potpunosti',
    req: { lastName: 'prezime', firstName: 'ime', birthDate: 'datum rođenja', citizenship: 'državljanstvo', docNumber: 'broj dokumenta' },
    needAddress: 'Adresa hostela nije uneta — potrebna je u kartonu kao adresa boravka. Uneti je sada?',
    missing: l => `U kartici nije popunjeno: ${l}. Ipak štampati?`, cut: '✂ iseći — donji deo dati gostu', kartonTitle: n => `Karton ${n}`,
    delConfirm: n => `Obrisati boravak gosta „${n}“?`,
    floorNamePh: 'Naziv sprata', roomsCount: (r, b) => `${P(r, 'room')}, ${P(b, 'bed')}`, up: 'Pomeri sprat gore u listi', down: 'Pomeri sprat dole u listi',
    delFloor: 'Obriši prazan sprat', roomNamePh: 'Broj / naziv', dorm: 'Zajednička', floorWord: 'sprat', moveFloor: 'Premesti na drugi sprat',
    bedsShort: 'kreveta', delRoom: 'Obriši sobu', addRoom: '+ Soba',
    errFloorName: 'Svaki sprat mora imati naziv.', errRoomName: 'Svaka soba mora imati broj ili naziv.', errNoRooms: 'Dodajte bar jednu sobu.',
    cantRemove: (l, n, a, b) => `Ne može se ukloniti ${l}: tu je upisan gost ${n} (${a} → ${b})`, andMore: n => ` i još ${n}`, moveFirst: '. Prvo premestite ili obrišite te boravke.',
    importConfirm: n => `Zameniti trenutne podatke podacima iz fajla (${P(n, 'stay')})?`, importBad: 'Ovo nije izvozni fajl hostela.',
  },
  ru: {
    title: 'Хостел', brand: 'Хостел',
    prevMonth: 'Предыдущий месяц', nextMonth: 'Следующий месяц', today: 'Сегодня', newGuest: '+ Новый гость',
    roomsBtn: 'Этажи и комнаты', roomsBtnT: 'Этажи и комнаты хостела', hostelBtn: 'Данные хостела', hostelBtnT: 'Название и адрес хостела для белого картона',
    export: 'Экспорт', exportT: 'Сохранить все данные в файл', import: 'Импорт', importT: 'Загрузить данные из файла',
    legBooked: 'Бронь', legIn: 'Заселён', legOut: 'Выехал', legUnpaid: 'Не оплачено',
    hint: 'Протяните мышью по свободным клеткам кровати, чтобы заселить гостя. Нажмите на полосу, чтобы открыть карточку.',
    newGuestTitle: 'Новый гость',
    fsPerson: 'ФИО', lastName: 'Фамилия', firstName: 'Имя', sex: 'Пол', sexM: 'М', sexF: 'Ж', birthDate: 'Дата рождения',
    citizenship: 'Гражданство', citizenshipPh: 'для картона по-сербски: Руска Федерација', birthPlace: 'Место рождения', birthCountry: 'Страна рождения',
    fsContacts: 'Контакты', phone: 'Телефон', email: 'Email', homeAddress: 'Домашний адрес', note: 'Заметка',
    fsStay: 'Проживание и оплата', bed: 'Кровать', from: 'Заезд', to: 'Выезд', status: 'Статус',
    stBooked: 'Бронь', stIn: 'Заселён', stOut: 'Выехал', price: 'Цена за ночь', currency: 'Валюта', paid: 'Оплачено',
    fsDoc: 'Документ и въезд — для белого картона', docType: 'Документ', docPassport: 'Паспорт', docId: 'ID-карта', docOther: 'Другой документ',
    docNumber: 'Номер документа', visa: 'Виза: вид, номер, где выдана', visaPh: 'если нужна',
    entryDate: 'Дата въезда в Сербию', entryPlace: 'Место въезда', entryPlacePh: 'напр. Аеродром Београд', stayUntil: 'Право пребывания до',
    delete: 'Удалить', printKarton: '🖨 Белый картон', printKartonT: 'Сохранить и напечатать пријаву и потврду', cancel: 'Отмена', save: 'Сохранить',
    roomsTitle: 'Этажи и комнаты', roomsHelp: 'Укажите, какие комнаты на каком этаже. Общая комната — с кроватями, Private — отдельная комната: на каждую кровать записывается один гость.', addFloor: '+ Этаж',
    hostelTitle: 'Данные хостела', hostelHelp: 'Печатаются в белом картоне как адрес пребывания гостя. Пишите по-сербски.',
    hName: 'Название', hNamePh: 'напр. Hostel Centar', hStreet: 'Улица и номер', hStreetPh: 'напр. Кнез Михаилова 10', hCity: 'Город', hCityPh: 'напр. Београд',
    hMun: 'Община', hMunPh: 'напр. Стари град', hPhone: 'Телефон хостела', hSigner: 'Кто подписывает картон (ответственное лицо)',
    floor: n => `${n} этаж`, bedN: n => `кровать ${n}`, bedCap: 'Кровать', bedCapN: n => `Кровать ${n}`,
    dormSize: n => `${n}-местная`, placePriv: (f, r) => `${f} · комната ${r} · Private (вся комната)`, placeDorm: (f, r, size, n) => `${f} · комната ${r} (${size}) · кровать ${n}`,
    freeOf: (f, n) => `Свободно ${f} из ${n}`, occupied: 'Занято', occupiedOf: (b, n) => `Занято ${b} из ${n}`, notPaidFull: 'Оплачено не полностью',
    errName: 'Укажите фамилию или имя гостя.', errDates: 'Дата выезда должна быть позже даты заезда.', errBusy: (n, a, b) => `Кровать занята: ${n}, ${a} → ${b}.`,
    total: (t, c, p) => `Итого ${t} ${c}, оплачено ${p}. `, debt: (d, c) => `Долг ${d} ${c}`, over: (d, c) => `Переплата ${d} ${c}`, paidFull: 'Оплачено полностью',
    req: { lastName: 'фамилия', firstName: 'имя', birthDate: 'дата рождения', citizenship: 'гражданство', docNumber: 'номер документа' },
    needAddress: 'Не заполнен адрес хостела — он нужен в картоне как адрес пребывания. Заполнить сейчас?',
    missing: l => `В карточке не заполнено: ${l}. Печатать всё равно?`, cut: '✂ отрезать — нижнюю часть отдать гостю', kartonTitle: n => `Картон ${n}`,
    delConfirm: n => `Удалить заселение «${n}»?`,
    floorNamePh: 'Название этажа', roomsCount: (r, b) => `${P(r, 'room')}, ${P(b, 'bed')}`, up: 'Поднять этаж выше в списке', down: 'Опустить этаж ниже в списке',
    delFloor: 'Удалить пустой этаж', roomNamePh: 'Номер / название', dorm: 'Общая', floorWord: 'этаж', moveFloor: 'Перенести на другой этаж',
    bedsShort: 'мест', delRoom: 'Удалить комнату', addRoom: '+ Комната',
    errFloorName: 'У каждого этажа должно быть название.', errRoomName: 'У каждой комнаты должен быть номер или название.', errNoRooms: 'Добавьте хотя бы одну комнату.',
    cantRemove: (l, n, a, b) => `Нельзя убрать ${l}: там записан ${n} (${a} → ${b})`, andMore: n => ` и ещё ${n}`, moveFirst: '. Сначала переселите или удалите эти заселения.',
    importConfirm: n => `Заменить текущие данные данными из файла (${P(n, 'stay')})?`, importBad: 'Это не файл экспорта хостела.',
  },
  en: {
    title: 'Hostel', brand: 'Hostel',
    prevMonth: 'Previous month', nextMonth: 'Next month', today: 'Today', newGuest: '+ New guest',
    roomsBtn: 'Floors & rooms', roomsBtnT: 'The hostel’s floors and rooms', hostelBtn: 'Hostel details', hostelBtnT: 'Hostel name and address for the white karton',
    export: 'Export', exportT: 'Save all data to a file', import: 'Import', importT: 'Load data from a file',
    legBooked: 'Booked', legIn: 'Checked in', legOut: 'Checked out', legUnpaid: 'Not paid',
    hint: 'Drag across free cells of a bed to book a guest. Click a bar to open the guest card.',
    newGuestTitle: 'New guest',
    fsPerson: 'Name', lastName: 'Surname', firstName: 'First name', sex: 'Sex', sexM: 'M', sexF: 'F', birthDate: 'Date of birth',
    citizenship: 'Nationality', citizenshipPh: 'in Serbian for the karton, e.g. Немачка', birthPlace: 'Place of birth', birthCountry: 'Country of birth',
    fsContacts: 'Contacts', phone: 'Phone', email: 'Email', homeAddress: 'Home address', note: 'Note',
    fsStay: 'Stay & payment', bed: 'Bed', from: 'Check-in', to: 'Check-out', status: 'Status',
    stBooked: 'Booked', stIn: 'Checked in', stOut: 'Checked out', price: 'Price per night', currency: 'Currency', paid: 'Paid',
    fsDoc: 'Document & entry — for the white karton', docType: 'Document', docPassport: 'Passport', docId: 'ID card', docOther: 'Other document',
    docNumber: 'Document number', visa: 'Visa: type, number, place of issue', visaPh: 'if needed',
    entryDate: 'Date of entry to Serbia', entryPlace: 'Place of entry', entryPlacePh: 'e.g. Аеродром Београд', stayUntil: 'Allowed to stay until',
    delete: 'Delete', printKarton: '🖨 White karton', printKartonT: 'Save and print the prijava and potvrda', cancel: 'Cancel', save: 'Save',
    roomsTitle: 'Floors & rooms', roomsHelp: 'Say which rooms are on which floor. A dorm has beds; a Private room is separate: enter one guest per bed.', addFloor: '+ Floor',
    hostelTitle: 'Hostel details', hostelHelp: 'Printed on the white karton as the guest’s address of stay. Write them in Serbian.',
    hName: 'Name', hNamePh: 'e.g. Hostel Centar', hStreet: 'Street and number', hStreetPh: 'e.g. Кнез Михаилова 10', hCity: 'City / town', hCityPh: 'e.g. Београд',
    hMun: 'Municipality', hMunPh: 'e.g. Стари град', hPhone: 'Hostel phone', hSigner: 'Who signs the karton (authorized person)',
    floor: n => `Floor ${n}`, bedN: n => `bed ${n}`, bedCap: 'Bed', bedCapN: n => `Bed ${n}`,
    dormSize: n => `${n}-bed dorm`, placePriv: (f, r) => `${f} · room ${r} · Private (whole room)`, placeDorm: (f, r, size, n) => `${f} · room ${r} (${size}) · bed ${n}`,
    freeOf: (f, n) => `${f} of ${n} free`, occupied: 'Taken', occupiedOf: (b, n) => `${b} of ${n} taken`, notPaidFull: 'Not fully paid',
    errName: 'Enter the guest’s surname or first name.', errDates: 'Check-out must be after check-in.', errBusy: (n, a, b) => `The bed is taken: ${n}, ${a} → ${b}.`,
    total: (t, c, p) => `Total ${t} ${c}, paid ${p}. `, debt: (d, c) => `Owes ${d} ${c}`, over: (d, c) => `Overpaid ${d} ${c}`, paidFull: 'Fully paid',
    req: { lastName: 'surname', firstName: 'first name', birthDate: 'date of birth', citizenship: 'nationality', docNumber: 'document number' },
    needAddress: 'The hostel address is missing — the karton needs it as the address of stay. Fill it in now?',
    missing: l => `Not filled in the card: ${l}. Print anyway?`, cut: '✂ cut here — give the bottom part to the guest', kartonTitle: n => `Karton ${n}`,
    delConfirm: n => `Delete the booking of “${n}”?`,
    floorNamePh: 'Floor name', roomsCount: (r, b) => `${P(r, 'room')}, ${P(b, 'bed')}`, up: 'Move floor up the list', down: 'Move floor down the list',
    delFloor: 'Delete empty floor', roomNamePh: 'Number / name', dorm: 'Dorm', floorWord: 'floor', moveFloor: 'Move to another floor',
    bedsShort: 'beds', delRoom: 'Delete room', addRoom: '+ Room',
    errFloorName: 'Every floor needs a name.', errRoomName: 'Every room needs a number or name.', errNoRooms: 'Add at least one room.',
    cantRemove: (l, n, a, b) => `Can’t remove ${l}: ${n} is booked there (${a} → ${b})`, andMore: n => ` and ${n} more`, moveFirst: '. Move or delete those bookings first.',
    importConfirm: n => `Replace the current data with the file (${P(n, 'stay')})?`, importBad: 'This is not a hostel export file.',
  },
};
const t = () => STR[lang];

// Названия этажей по умолчанию («1. sprat», «1 этаж», «Floor 1») показываем на текущем языке; свои названия не трогаем.
const AUTO_FLOOR = /^(?:(\d+)\. sprat|(\d+) этаж|Floor (\d+))$/;
const floorName = f => { const m = AUTO_FLOOR.exec(f.name || ''); return m ? t().floor(m[1] || m[2] || m[3]) : f.name; };

// Подписи в разметке: data-i — текст, data-i-ph — подсказка в поле, data-i-title — всплывающая подсказка.
function applyStatic() {
  const L = t();
  document.documentElement.lang = lang === 'sr' ? 'sr-Latn' : lang;
  document.title = L.title;
  document.querySelectorAll('[data-i]').forEach(e => { e.textContent = L[e.dataset.i]; });
  document.querySelectorAll('[data-i-ph]').forEach(e => { e.placeholder = L[e.dataset.iPh]; });
  document.querySelectorAll('[data-i-title]').forEach(e => { e.title = L[e.dataset.iTitle]; });
  document.querySelectorAll('#lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === lang));
}

// ---------- главный экран
Object.assign(STR.sr, {
  navHome: 'Početna', navGrid: 'Raspored kreveta', searchPh: 'Traži gosta, sobu, pasoš…',
  meta: (f, b) => `${P(f, 'floor')} · ${P(b, 'bed')}`,
  pay: 'Plaćanja', payOwe: n => `duguje ${P(n, 'guest')}`, payNone: 'niko ne duguje', paidTodayS: s => `danas naplaćeno ${s}`,
  guests: 'Gosti', inHostel: 'u hostelu', arrive: 'dolazi danas', leave: 'odlazi danas', noKarton: 'bez kartona',
  rooms: 'Sobe', freeBeds: n => `slobodno noćas: ${P(n, 'bed')}`,
  schemeT: 'Šema hostela', clickRoom: 'kliknite na sobu za goste', bothFloors: 'Svi spratovi',
  lFree: 'slobodan krevet', lBusy: 'zauzet', lArr: 'dolazi tog dana', lDebt: 'dug', lRoomPart: 'soba delimično puna', lRoomFull: 'soba puna',
  fFree: 'slobodnih kreveta te noći', fPriv: 'slobodne Private sobe', fBest: 'najviše slobodnih mesta',
  hist: 'Istorija', histEmpty: 'Još nema događaja. Ovde će se pojavljivati prijave, odjave i plaćanja.',
  nw: 'Nepoželjni gosti', onList: 'na listi', nwSub: 'Upozorenje u kartici gosta ako se ime ili dokument poklope',
  admin: 'Admin', onlyCode: 'Samo uz kod', adminSub: 'sobe, podaci hostela, izvoz i uvoz',
  brief: (a, d) => `${P(a, 'guest')} dolazi, ${P(d, 'guest')} odlazi danas.`, briefKarton: n => ` Beli karton nije odštampan: <b>${n}</b>.`, briefQuiet: 'Danas nema dolazaka ni odlazaka.',
  ev: { new: r => `nova rezervacija, ${r}`, booked: r => `vraćeno u rezervaciju, ${r}`, in: r => `prijava, ${r}`, out: r => `odjava, ${r}`, paid: s => `plaćeno ${s}`, karton: () => 'beli karton odštampan', delete: r => `rezervacija obrisana, ${r}` },
  payT: 'Plaćanja', payS: 'ko duguje i koliko', markPaid: 'Plaćeno', paidToday: 'Danas naplaćeno', nothing: 'nema',
  gT: 'Gosti danas', gS: n => `${n} u hostelu`, gArr: n => `Dolaze danas · ${n}`, gLeave: n => `Odlaze danas · ${n}`, gKarton: n => `Bez belog kartona · ${n}`,
  checkin: 'Prijavi', checkout: 'Odjavi', collect: 'Naplati', karton: 'Karton', left: 'odjavljen',
  rT: 'Sobe', rS: (b, n) => `${b} od ${n} zauzeto noćas`, full: 'puna', freeN: n => `slobodno ${n}`,
  room: n => `Soba ${n}`, priv: 'Private', occ: (b, n) => `${b}/${n} zauzeto`, until: d => `do ${d}`, free: 'Slobodno', place: 'Smesti', paidW: 'plaćeno', arrW: 'dolazi', debtW: 'dug',
  hT: 'Istorija', hS: 'poslednje promene, najnovije prve',
  nwT: 'Nepoželjni gosti', nwS: 'ne primamo ih ponovo', nwName: 'Prezime i ime', nwDoc: 'Broj dokumenta', nwReason: 'Razlog', nwAdd: 'Dodaj na listu', nwEmpty: 'Lista je prazna.', nwNote: 'Čuvajte samo ono što treba da se gost prepozna: ime, dokument, razlog u jednom redu.',
  aT: 'Admin', aSet: 'smislite kod od 4 cifre', aEnter: 'unesite kod', aWrong: 'pogrešan kod', aOpen: 'otključano', aPin: 'Promeni kod', aLock: 'Zaključaj',
  aNote: 'Kod čuva od slučajnih izmena. Pravu zaštitu daće server.',
  searchT: q => `Pretraga: „${q}“`, searchNone: 'Ništa nije nađeno.',
  blWarn: (n, r) => `Pažnja: gost je na listi nepoželjnih — ${n}${r ? ` (${r})` : ''}.`,
});
Object.assign(STR.ru, {
  navHome: 'Главная', navGrid: 'Сетка коек', searchPh: 'Найти гостя, комнату, паспорт…',
  meta: (f, b) => `${P(f, 'floor')} · ${P(b, 'bed')}`,
  pay: 'Оплаты', payOwe: n => `должны ${P(n, 'guest')}`, payNone: 'никто не должен', paidTodayS: s => `сегодня получено ${s}`,
  guests: 'Гости', inHostel: 'в хостеле', arrive: 'заезжают сегодня', leave: 'выезжают сегодня', noKarton: 'без картона',
  rooms: 'Комнаты', freeBeds: n => `свободно на ночь: ${P(n, 'bed')}`,
  schemeT: 'Схема хостела', clickRoom: 'нажмите на комнату, чтобы увидеть гостей', bothFloors: 'Все этажи',
  lFree: 'свободная кровать', lBusy: 'занята', lArr: 'заезд в этот день', lDebt: 'долг', lRoomPart: 'комната занята частично', lRoomFull: 'комната полная',
  fFree: 'свободных кроватей на эту ночь', fPriv: 'свободные Private', fBest: 'больше всего свободных мест',
  hist: 'История', histEmpty: 'Событий пока нет. Здесь появятся заселения, выезды и оплаты.',
  nw: 'Нежелательные гости', onList: 'в списке', nwSub: 'Карточка гостя предупредит, если совпадёт имя или документ',
  admin: 'Админ', onlyCode: 'Только по коду', adminSub: 'комнаты, данные хостела, экспорт и импорт',
  brief: (a, d) => `Сегодня заезжают ${P(a, 'guest')}, выезжают ${P(d, 'guest')}.`, briefKarton: n => ` Белый картон не напечатан: <b>${n}</b>.`, briefQuiet: 'Сегодня нет ни заездов, ни выездов.',
  ev: { new: r => `новая бронь, ${r}`, booked: r => `снова бронь, ${r}`, in: r => `заселение, ${r}`, out: r => `выезд, ${r}`, paid: s => `оплачено ${s}`, karton: () => 'белый картон напечатан', delete: r => `бронь удалена, ${r}` },
  payT: 'Оплаты', payS: 'кто должен и сколько', markPaid: 'Оплачено', paidToday: 'Получено сегодня', nothing: 'нет',
  gT: 'Гости сегодня', gS: n => `${n} в хостеле`, gArr: n => `Заезжают сегодня · ${n}`, gLeave: n => `Выезжают сегодня · ${n}`, gKarton: n => `Без белого картона · ${n}`,
  checkin: 'Заселить', checkout: 'Выселить', collect: 'Получить', karton: 'Картон', left: 'выехал',
  rT: 'Комнаты', rS: (b, n) => `занято ${b} из ${n} на эту ночь`, full: 'полная', freeN: n => `свободно ${n}`,
  room: n => `Комната ${n}`, priv: 'Private', occ: (b, n) => `занято ${b}/${n}`, until: d => `до ${d}`, free: 'Свободно', place: 'Заселить', paidW: 'оплачено', arrW: 'заезд', debtW: 'долг',
  hT: 'История', hS: 'последние изменения, новые сверху',
  nwT: 'Нежелательные гости', nwS: 'не заселяем повторно', nwName: 'Фамилия и имя', nwDoc: 'Номер документа', nwReason: 'Причина', nwAdd: 'Добавить в список', nwEmpty: 'Список пуст.', nwNote: 'Храните только то, что нужно, чтобы узнать гостя: имя, документ, причину одной строкой.',
  aT: 'Админ', aSet: 'придумайте код из 4 цифр', aEnter: 'введите код', aWrong: 'неверный код', aOpen: 'открыто', aPin: 'Сменить код', aLock: 'Закрыть',
  aNote: 'Код защищает от случайных изменений. Настоящую защиту даст сервер.',
  searchT: q => `Поиск: «${q}»`, searchNone: 'Ничего не найдено.',
  blWarn: (n, r) => `Внимание: гость в списке нежелательных — ${n}${r ? ` (${r})` : ''}.`,
});
Object.assign(STR.en, {
  navHome: 'Home', navGrid: 'Bed grid', searchPh: 'Find a guest, room, passport…',
  meta: (f, b) => `${P(f, 'floor')} · ${P(b, 'bed')}`,
  pay: 'Payments', payOwe: n => `${P(n, 'guest')} owe`, payNone: 'nobody owes', paidTodayS: s => `taken today ${s}`,
  guests: 'Guests', inHostel: 'in the hostel', arrive: 'arriving today', leave: 'leaving today', noKarton: 'no karton',
  rooms: 'Rooms', freeBeds: n => `free tonight: ${P(n, 'bed')}`,
  schemeT: 'Hostel map', clickRoom: 'click a room to see its guests', bothFloors: 'All floors',
  lFree: 'free bed', lBusy: 'taken', lArr: 'arriving that day', lDebt: 'owes', lRoomPart: 'room partly full', lRoomFull: 'room full',
  fFree: 'beds free that night', fPriv: 'private rooms free', fBest: 'most free beds',
  hist: 'History', histEmpty: 'No events yet. Check-ins, check-outs and payments will show up here.',
  nw: 'Not welcome', onList: 'on the list', nwSub: 'The guest card warns you if a name or document matches',
  admin: 'Admin', onlyCode: 'Code only', adminSub: 'rooms, hostel details, export and import',
  brief: (a, d) => `${P(a, 'guest')} arriving, ${P(d, 'guest')} leaving today.`, briefKarton: n => ` White karton not printed: <b>${n}</b>.`, briefQuiet: 'No arrivals or departures today.',
  ev: { new: r => `new booking, ${r}`, booked: r => `back to booked, ${r}`, in: r => `checked in, ${r}`, out: r => `checked out, ${r}`, paid: s => `paid ${s}`, karton: () => 'white karton printed', delete: r => `booking deleted, ${r}` },
  payT: 'Payments', payS: 'who owes and how much', markPaid: 'Paid', paidToday: 'Taken today', nothing: 'none',
  gT: 'Guests today', gS: n => `${n} in the hostel`, gArr: n => `Arriving today · ${n}`, gLeave: n => `Leaving today · ${n}`, gKarton: n => `No white karton · ${n}`,
  checkin: 'Check in', checkout: 'Check out', collect: 'Collect', karton: 'Karton', left: 'left',
  rT: 'Rooms', rS: (b, n) => `${b} of ${n} taken tonight`, full: 'full', freeN: n => `${n} free`,
  room: n => `Room ${n}`, priv: 'Private', occ: (b, n) => `${b}/${n} taken`, until: d => `until ${d}`, free: 'Free', place: 'Book', paidW: 'paid', arrW: 'arriving', debtW: 'owes',
  hT: 'History', hS: 'latest changes, newest first',
  nwT: 'Not welcome', nwS: 'we don’t take them again', nwName: 'Surname and name', nwDoc: 'Document number', nwReason: 'Reason', nwAdd: 'Add to the list', nwEmpty: 'The list is empty.', nwNote: 'Keep only what you need to recognise the guest: name, document, a one-line reason.',
  aT: 'Admin', aSet: 'choose a 4-digit code', aEnter: 'enter the code', aWrong: 'wrong code', aOpen: 'unlocked', aPin: 'Change code', aLock: 'Lock',
  aNote: 'The code guards against accidental changes. Real protection will come with a server.',
  searchT: q => `Search: “${q}”`, searchNone: 'Nothing found.',
  blWarn: (n, r) => `Warning: this guest is on the not-welcome list — ${n}${r ? ` (${r})` : ''}.`,
});

// ---------- персонал и смены
Object.assign(STR.ru, {
  shift: 'Смена', since: t => `с ${t}`, shiftNone: 'смена не открыта', shiftOpenHint: 'нажмите, чтобы начать', setupHint: 'настройте персонал и коды',
  stMoney: 'принято денег', stIn: 'Заселил', stOut: 'Выселил', stNew: 'Новых броней', stKarton: 'Картонов', stEvents: 'Что сделано за смену',
  setupT: 'Первый запуск', setupS: 'сначала — владелец', ownerName: 'Имя владельца', next: 'Дальше',
  setupNote: 'Владелец добавляет администраторов, сбрасывает им забытые коды и видит статистику каждого. После кода программа покажет код восстановления — его нужно записать.',
  whoWorks: 'Кто сейчас работает?', pickName: 'выберите себя и введите свой код', roleOwner: 'владелец', roleAdmin: 'администратор', pinNone: 'код не задан',
  forgot: 'Забыли код?', recPendingNote: 'Код восстановления ещё не записан.', recBtn: 'Код восстановления', closeShift: 'Закрыть смену', settings: 'Настройки',
  pinOwner: 'код владельца', pinSet: n => `${n}: придумайте код из 4 цифр`, pinConfirm: 'повторите код', pinEnter: n => `${n}: введите код`, codeT: 'Код',
  pinMismatch: 'коды не совпали, придумайте заново', pinWrong: 'неверный код',
  forgotT: 'Забыли код',
  forgotAdmin: '<b>Администратор.</b> Попросите владельца: Настройки → Персонал → ваше имя → «Сбросить код». При следующем входе вы придумаете новый. История и статистика сохраняются.',
  forgotOwner: '<b>Владелец.</b> Введите код восстановления, который вы записали при первом запуске. После этого задайте новый код — старый код восстановления перестанет действовать, программа выдаст новый.',
  recPh: 'Код восстановления, например K7M-2QX-9PD', recWrong: 'Код восстановления не подходит.',
  recT: 'Код восстановления', recS: 'для владельца, если он забудет свой код',
  recText: 'Запишите его на бумаге или распечатайте и храните отдельно от ресепшена, не в этом компьютере. Без него забытый код владельца можно вернуть только из файла экспорта.',
  recPrint: 'Распечатать', recDone: 'Я записал',
  shiftDoneT: 'Смена закрыта', printReport: 'Печать отчёта', done: 'Готово',
  setT: 'Настройки', ownerMode: 'вход по коду владельца', staffBtn: 'Персонал и смены', lockSet: 'Закрыть настройки',
  aNote: 'Код защищает от случайных нажатий и подписывает действия: данные пока хранятся в этом браузере. Делайте экспорт раз в неделю.',
  staffT: 'Персонал', staffS: 'нажмите на имя — смены, деньги, история', shiftsN: n => P(n, 'shift'), staffName: 'Имя', addStaff: 'Добавить',
  staffNote: 'Новый сотрудник придумает свой код при первом входе. Удалённый сотрудник остаётся в истории.',
  shiftsT: 'Смены', openNow: 'идёт сейчас', resetPin: 'Сбросить код', remove: 'Удалить',
  all: 'Все', noShift: 'без смены',
  resetConfirm: n => `Сбросить код для ${n}? При следующем входе он придумает новый.`, lastOwner: 'Нельзя удалить единственного владельца.',
  onShiftNow: 'Сначала закройте смену этого сотрудника.', removeConfirm: n => `Удалить ${n} из персонала? Его смены и история останутся.`,
  hostelTitle: 'Хостел', repT: 'Отчёт смены', repTime: 'Время', repSign: 'Подпись', dur: (h, m) => `${h} ч ${m} мин`, ownerDefault: 'Владелец',
});
Object.assign(STR.ru.ev, { shiftStart: () => 'начал смену', shiftEnd: () => 'закрыл смену' });

Object.assign(STR.en, {
  shift: 'Shift', since: t => `since ${t}`, shiftNone: 'no shift open', shiftOpenHint: 'tap to start', setupHint: 'set up staff and codes',
  stMoney: 'money taken', stIn: 'Checked in', stOut: 'Checked out', stNew: 'New bookings', stKarton: 'Kartons', stEvents: 'Done this shift',
  setupT: 'First start', setupS: 'the owner first', ownerName: "Owner's name", next: 'Next',
  setupNote: 'The owner adds receptionists, resets their forgotten codes and sees everyone’s figures. After the code you will get a recovery code — write it down.',
  whoWorks: 'Who is working now?', pickName: 'pick yourself and enter your code', roleOwner: 'owner', roleAdmin: 'receptionist', pinNone: 'no code yet',
  forgot: 'Forgot the code?', recPendingNote: 'The recovery code is not written down yet.', recBtn: 'Recovery code', closeShift: 'Close shift', settings: 'Settings',
  pinOwner: "owner's code", pinSet: n => `${n}: choose a 4-digit code`, pinConfirm: 'repeat the code', pinEnter: n => `${n}: enter your code`, codeT: 'Code',
  pinMismatch: 'codes did not match, choose again', pinWrong: 'wrong code',
  forgotT: 'Forgot the code',
  forgotAdmin: '<b>Receptionist.</b> Ask the owner: Settings → Staff → your name → “Reset code”. Next time you will choose a new one. History and figures are kept.',
  forgotOwner: '<b>Owner.</b> Enter the recovery code you wrote down at first start, then choose a new code. The old recovery code stops working and you get a new one.',
  recPh: 'Recovery code, e.g. K7M-2QX-9PD', recWrong: 'The recovery code does not match.',
  recT: 'Recovery code', recS: 'for the owner, if the code is forgotten',
  recText: 'Write it on paper or print it and keep it away from the reception desk, not on this computer. Without it a forgotten owner code can only be restored from an export file.',
  recPrint: 'Print', recDone: 'I wrote it down',
  shiftDoneT: 'Shift closed', printReport: 'Print report', done: 'Done',
  setT: 'Settings', ownerMode: "signed in with the owner's code", staffBtn: 'Staff and shifts', lockSet: 'Close settings',
  aNote: 'Codes prevent accidental changes and sign every action; the data still lives in this browser. Export once a week.',
  staffT: 'Staff', staffS: 'tap a name — shifts, money, history', shiftsN: n => P(n, 'shift'), staffName: 'Name', addStaff: 'Add',
  staffNote: 'A new person chooses their code on first sign-in. Removed staff stay in the history.',
  shiftsT: 'Shifts', openNow: 'open now', resetPin: 'Reset code', remove: 'Remove',
  all: 'All', noShift: 'no shift',
  resetConfirm: n => `Reset the code for ${n}? They will choose a new one next time.`, lastOwner: 'You cannot remove the only owner.',
  onShiftNow: "Close this person's shift first.", removeConfirm: n => `Remove ${n} from staff? Their shifts and history stay.`,
  hostelTitle: 'Hostel', repT: 'Shift report', repTime: 'Time', repSign: 'Signature', dur: (h, m) => `${h} h ${m} min`, ownerDefault: 'Owner',
});
Object.assign(STR.en.ev, { shiftStart: () => 'started the shift', shiftEnd: () => 'closed the shift' });

Object.assign(STR.sr, {
  shift: 'Smena', since: t => `od ${t}`, shiftNone: 'smena nije otvorena', shiftOpenHint: 'kliknite da počnete', setupHint: 'podesite osoblje i kodove',
  stMoney: 'primljeno novca', stIn: 'Prijavio', stOut: 'Odjavio', stNew: 'Novih rezervacija', stKarton: 'Kartona', stEvents: 'Urađeno u smeni',
  setupT: 'Prvo pokretanje', setupS: 'prvo vlasnik', ownerName: 'Ime vlasnika', next: 'Dalje',
  setupNote: 'Vlasnik dodaje recepcionere, resetuje im zaboravljene kodove i vidi statistiku svakog. Posle koda program će pokazati kod za oporavak — zapišite ga.',
  whoWorks: 'Ko sada radi?', pickName: 'izaberite sebe i unesite svoj kod', roleOwner: 'vlasnik', roleAdmin: 'recepcioner', pinNone: 'kod nije postavljen',
  forgot: 'Zaboravili ste kod?', recPendingNote: 'Kod za oporavak još nije zapisan.', recBtn: 'Kod za oporavak', closeShift: 'Zatvori smenu', settings: 'Podešavanja',
  pinOwner: 'kod vlasnika', pinSet: n => `${n}: smislite kod od 4 cifre`, pinConfirm: 'ponovite kod', pinEnter: n => `${n}: unesite kod`, codeT: 'Kod',
  pinMismatch: 'kodovi se ne poklapaju, smislite ponovo', pinWrong: 'pogrešan kod',
  forgotT: 'Zaboravljen kod',
  forgotAdmin: '<b>Recepcioner.</b> Zamolite vlasnika: Podešavanja → Osoblje → vaše ime → „Resetuj kod”. Pri sledećem ulasku smislićete novi. Istorija i statistika ostaju.',
  forgotOwner: '<b>Vlasnik.</b> Unesite kod za oporavak koji ste zapisali pri prvom pokretanju, zatim postavite novi kod. Stari kod za oporavak prestaje da važi i dobijate novi.',
  recPh: 'Kod za oporavak, npr. K7M-2QX-9PD', recWrong: 'Kod za oporavak nije ispravan.',
  recT: 'Kod za oporavak', recS: 'za vlasnika, ako zaboravi svoj kod',
  recText: 'Zapišite ga na papir ili odštampajte i čuvajte odvojeno od recepcije, ne na ovom računaru. Bez njega se zaboravljen kod vlasnika vraća samo iz fajla izvoza.',
  recPrint: 'Štampaj', recDone: 'Zapisao sam',
  shiftDoneT: 'Smena zatvorena', printReport: 'Štampaj izveštaj', done: 'Gotovo',
  setT: 'Podešavanja', ownerMode: 'ulaz kodom vlasnika', staffBtn: 'Osoblje i smene', lockSet: 'Zatvori podešavanja',
  aNote: 'Kodovi štite od slučajnih promena i potpisuju svaku radnju; podaci su i dalje u ovom pregledaču. Radite izvoz jednom nedeljno.',
  staffT: 'Osoblje', staffS: 'kliknite na ime — smene, novac, istorija', shiftsN: n => P(n, 'shift'), staffName: 'Ime', addStaff: 'Dodaj',
  staffNote: 'Novi zaposleni smišlja svoj kod pri prvom ulasku. Uklonjeni zaposleni ostaju u istoriji.',
  shiftsT: 'Smene', openNow: 'traje sada', resetPin: 'Resetuj kod', remove: 'Ukloni',
  all: 'Svi', noShift: 'bez smene',
  resetConfirm: n => `Resetovati kod za ${n}? Pri sledećem ulasku smisliće novi.`, lastOwner: 'Ne možete ukloniti jedinog vlasnika.',
  onShiftNow: 'Prvo zatvorite smenu ovog zaposlenog.', removeConfirm: n => `Ukloniti ${n} iz osoblja? Smene i istorija ostaju.`,
  hostelTitle: 'Hostel', repT: 'Izveštaj smene', repTime: 'Vreme', repSign: 'Potpis', dur: (h, m) => `${h} č ${m} min`, ownerDefault: 'Vlasnik',
});
Object.assign(STR.sr.ev, { shiftStart: () => 'započeo smenu', shiftEnd: () => 'zatvorio smenu' });

// ---------- служебный редактор плана этажей (#servis-plan)
Object.assign(STR.ru, {
  back: '← Главная', planT: 'План этажей', planHint: 'перетаскивайте мышью, размер — за уголок; клетка ≈ 1 м',
  unplaced: 'Не на плане', allPlaced: 'все комнаты на плане', addFix: 'Добавить', fSize: 'Размер этажа, клеток',
  selT: 'Выбрано', selNone: 'нажмите на элемент плана', labelLbl: 'Подпись', wLbl: 'ширина', hLbl: 'глубина',
  removeFromPlan: 'Убрать с плана', del: 'Удалить', autoBtn: 'Расставить заново автоматически',
  autoConfirm: 'Расставить комнаты этого этажа автоматически? Текущая расстановка пропадёт.',
  fixK: { corr: 'Коридор', stairs: 'Лестница', wc: 'Санузел', kitchen: 'Кухня', reception: 'Ресепшен', other: 'Другое' },
});
Object.assign(STR.en, {
  back: '← Home', planT: 'Floor plan', planHint: 'drag with the mouse, resize by the corner; one cell ≈ 1 m',
  unplaced: 'Not on the plan', allPlaced: 'all rooms are placed', addFix: 'Add', fSize: 'Floor size, cells',
  selT: 'Selected', selNone: 'click an element of the plan', labelLbl: 'Label', wLbl: 'width', hLbl: 'depth',
  removeFromPlan: 'Remove from plan', del: 'Delete', autoBtn: 'Re-arrange automatically',
  autoConfirm: 'Arrange the rooms of this floor automatically? The current layout will be lost.',
  fixK: { corr: 'Corridor', stairs: 'Stairs', wc: 'WC', kitchen: 'Kitchen', reception: 'Reception', other: 'Other' },
});
Object.assign(STR.sr, {
  back: '← Početna', planT: 'Plan spratova', planHint: 'prevlačite mišem, veličina — za ugao; polje ≈ 1 m',
  unplaced: 'Nije na planu', allPlaced: 'sve sobe su na planu', addFix: 'Dodaj', fSize: 'Veličina sprata, polja',
  selT: 'Izabrano', selNone: 'kliknite na element plana', labelLbl: 'Natpis', wLbl: 'širina', hLbl: 'dubina',
  removeFromPlan: 'Ukloni sa plana', del: 'Obriši', autoBtn: 'Rasporedi ponovo automatski',
  autoConfirm: 'Automatski rasporediti sobe ovog sprata? Trenutni raspored će nestati.',
  fixK: { corr: 'Hodnik', stairs: 'Stepenište', wc: 'Toalet', kitchen: 'Kuhinja', reception: 'Recepcija', other: 'Ostalo' },
});

Object.assign(STR.ru, { rnLbl: 'Номер комнаты', rtLbl: 'тип', rbLbl: 'кроватей', planBedBusy: (n, a, b) => `Нельзя убрать кровать: на ней ${n} (${a} – ${b}). Сначала перенесите гостя в сетке коек.` });
Object.assign(STR.en, { rnLbl: 'Room number', rtLbl: 'type', rbLbl: 'beds', planBedBusy: (n, a, b) => `Cannot remove the bed: ${n} is booked on it (${a} – ${b}). Move the guest in the bed grid first.` });
Object.assign(STR.sr, { rnLbl: 'Broj sobe', rtLbl: 'tip', rbLbl: 'kreveta', planBedBusy: (n, a, b) => `Krevet se ne može ukloniti: na njemu je ${n} (${a} – ${b}). Prvo premestite gosta u rasporedu.` });
Object.assign(STR.ru, { trimBtn: 'Подогнать этаж под комнаты' });
Object.assign(STR.en, { trimBtn: 'Fit the floor to the rooms' });
Object.assign(STR.sr, { trimBtn: 'Prilagodi sprat sobama' });

// v4: подписи нового главного экрана
Object.assign(STR.sr, { v4free: 'slobodno noćas', v4arr: 'Dolasci danas', v4dep: 'Odlasci danas', v4debt: 'Dugovanja', v4kart: 'Bez belog kartona', v4rooms: 'Sobe noćas', v4roomsS: 'zauzeto / kreveta', v4taken: 'Primljeno', v4shiftBtn: 'Smena', v4shiftOpen: 'Otvori smenu', v4all: 'sve', v4openList: 'Otvori listu' });
Object.assign(STR.ru, { v4free: 'свободно на ночь', v4arr: 'Заезды сегодня', v4dep: 'Выезды сегодня', v4debt: 'Долги', v4kart: 'Без белого картона', v4rooms: 'Комнаты на ночь', v4roomsS: 'занято / кроватей', v4taken: 'Получено', v4shiftBtn: 'Смена', v4shiftOpen: 'Открыть смену', v4all: 'все', v4openList: 'Открыть список' });
Object.assign(STR.en, { v4free: 'free tonight', v4arr: 'Arrivals today', v4dep: 'Departures today', v4debt: 'Debts', v4kart: 'No white karton', v4rooms: 'Rooms tonight', v4roomsS: 'taken / beds', v4taken: 'Taken', v4shiftBtn: 'Shift', v4shiftOpen: 'Open shift', v4all: 'all', v4openList: 'Open list' });

// боравишна такса в карточке гостя
Object.assign(STR.sr, { taxExemptL: 'Oslobođen boravišne takse', stayLine: (n, p, s, c) => `Smeštaj: ${n} × ${p} = ${s} ${c}`, taxLine: (n, s) => `Boravišna taksa (${P(n, 'night')}): ${s} RSD`, taxSep: (n, s) => `Boravišna taksa (${P(n, 'night')}): ${s} RSD — naplatiti posebno u dinarima`, taxFree: 'Boravišna taksa: oslobođen', taxChild: 'Boravišna taksa: dete do 7 godina, ne plaća' });
Object.assign(STR.ru, { taxExemptL: 'Освобождён от туристического налога', stayLine: (n, p, s, c) => `Проживание: ${n} × ${p} = ${s} ${c}`, taxLine: (n, s) => `Туристический налог (${P(n, 'night')}): ${s} RSD`, taxSep: (n, s) => `Туристический налог (${P(n, 'night')}): ${s} RSD — взять отдельно в динарах`, taxFree: 'Туристический налог: освобождён', taxChild: 'Туристический налог: ребёнок до 7 лет, не платит' });
Object.assign(STR.en, { taxExemptL: 'Exempt from tourist tax', stayLine: (n, p, s, c) => `Stay: ${n} × ${p} = ${s} ${c}`, taxLine: (n, s) => `Tourist tax (${P(n, 'night')}): ${s} RSD`, taxSep: (n, s) => `Tourist tax (${P(n, 'night')}): ${s} RSD — collect separately in dinars`, taxFree: 'Tourist tax: exempt', taxChild: 'Tourist tax: child under 7, free' });
// Источник брони, площадки и отчёты (report.js)
Object.assign(STR.sr, { srcL: 'Izvor rezervacije', srcDirect: 'Direktno', srcWalkin: 'Sa ulice', repBtn: 'Mesečni izveštaj',
  repOccL: 'Popunjenost', repOcc: (o, c) => `${o} od ${c} noćenja`, repByCh: 'Po kanalima prodaje',
  thCh: 'Kanal', thStays: 'Gostiju', thNights: 'Noćenja', thRev: 'Prihod', thPct: 'Provizija, %', thCom: 'Provizija', thNet: 'Ostaje', thAll: 'Ukupno',
  repTax: 'Boravišna taksa', taxGuests: 'Gostiju koji plaćaju', taxChildN: n => `od toga ${n} dece 7–14, pola iznosa`, taxNights: 'Noćenja', taxFreeN: 'Oslobođeni i deca do 7', taxSum: 'Za uplatu',
  repPrint: 'Štampaj izveštaj', chBtn: 'Kanali i provizije', chT: 'Kanali prodaje', chS: 'odakle dolaze gosti i koliko uzima svaki sajt',
  chName: 'Naziv', chShort: 'Oznaka', chPct: 'Provizija, %', chAdd: 'Dodaj kanal', chNew: 'Novi kanal', chUsed: 'Ovaj kanal ima rezervacije i ne može se obrisati.',
  chNote: 'Oznaka (do 3 slova) se vidi na traci gosta u tabeli. Proviziju proverite u ugovoru sa sajtom.' });
Object.assign(STR.ru, { srcL: 'Откуда бронь', srcDirect: 'Напрямую', srcWalkin: 'С улицы', repBtn: 'Отчёт за месяц',
  repOccL: 'Загрузка', repOcc: (o, c) => `${o} из ${c} ночей`, repByCh: 'По площадкам',
  thCh: 'Площадка', thStays: 'Гостей', thNights: 'Ночей', thRev: 'Выручка', thPct: 'Комиссия, %', thCom: 'Комиссия', thNet: 'Остаётся', thAll: 'Всего',
  repTax: 'Туристический налог', taxGuests: 'Гостей, которые платят', taxChildN: n => `из них ${n} детей 7–14, половина суммы`, taxNights: 'Ночей', taxFreeN: 'Освобождены и дети до 7', taxSum: 'К уплате',
  repPrint: 'Печать отчёта', chBtn: 'Площадки и комиссии', chT: 'Площадки продаж', chS: 'откуда приходят гости и сколько берёт каждый сайт',
  chName: 'Название', chShort: 'Метка', chPct: 'Комиссия, %', chAdd: 'Добавить площадку', chNew: 'Новая площадка', chUsed: 'У этой площадки есть брони, её нельзя удалить.',
  chNote: 'Метка (до 3 букв) видна на полоске гостя в сетке. Комиссию сверьте с договором площадки.' });
Object.assign(STR.en, { srcL: 'Booking source', srcDirect: 'Direct', srcWalkin: 'Walk-in', repBtn: 'Monthly report',
  repOccL: 'Occupancy', repOcc: (o, c) => `${o} of ${c} bed-nights`, repByCh: 'By channel',
  thCh: 'Channel', thStays: 'Guests', thNights: 'Nights', thRev: 'Revenue', thPct: 'Commission, %', thCom: 'Commission', thNet: 'Net', thAll: 'Total',
  repTax: 'Tourist tax', taxGuests: 'Paying guests', taxChildN: n => `incl. ${n} children 7–14, half rate`, taxNights: 'Nights', taxFreeN: 'Exempt and children under 7', taxSum: 'To pay',
  repPrint: 'Print report', chBtn: 'Channels and commissions', chT: 'Sales channels', chS: 'where guests come from and what each site takes',
  chName: 'Name', chShort: 'Tag', chPct: 'Commission, %', chAdd: 'Add channel', chNew: 'New channel', chUsed: 'This channel has bookings and cannot be removed.',
  chNote: 'The tag (up to 3 letters) shows on the guest bar in the grid. Check the commission in your contract with the site.' });
// eTurista и резервная копия
FORMS.sr.day = ['dan', 'dana', 'dana']; FORMS.ru.day = ['день', 'дня', 'дней']; FORMS.en.day = ['day', 'days'];
Object.assign(STR.sr.req, { sex: 'pol', birthCountry: 'država rođenja', docType: 'vrsta dokumenta', entryDate: 'datum ulaska u Srbiju', entryPlace: 'mesto ulaska' });
Object.assign(STR.ru.req, { sex: 'пол', birthCountry: 'страна рождения', docType: 'вид документа', entryDate: 'дата въезда в Сербию', entryPlace: 'место въезда' });
Object.assign(STR.en.req, { sex: 'sex', birthCountry: 'country of birth', docType: 'document type', entryDate: 'date of entry to Serbia', entryPlace: 'place of entry' });
Object.assign(STR.sr, { etMiss: l => `Za eTurista nedostaje: ${l}`, etOk: 'Podaci za eTurista su popunjeni', v4et: 'Nedostaju podaci za eTurista', gEt: n => `Nedostaju podaci za eTurista · ${n}`, etFill: 'Dopuni',
  bkNever: 'Rezervna kopija još nije napravljena.', bkOld: n => `Poslednja rezervna kopija: pre ${P(n, 'day')}.`, bkWhy: 'Podaci se čuvaju samo u ovom pregledaču.', bkBtn: 'Preuzmi kopiju' });
Object.assign(STR.ru, { etMiss: l => `Для eTurista не хватает: ${l}`, etOk: 'Данные для eTurista заполнены', v4et: 'Не хватает данных для eTurista', gEt: n => `Не хватает данных для eTurista · ${n}`, etFill: 'Дополнить',
  bkNever: 'Резервная копия ещё не делалась.', bkOld: n => `Последняя резервная копия: ${P(n, 'day')} назад.`, bkWhy: 'Данные хранятся только в этом браузере.', bkBtn: 'Скачать копию' });
Object.assign(STR.en, { etMiss: l => `Missing for eTurista: ${l}`, etOk: 'eTurista data complete', v4et: 'Missing eTurista data', gEt: n => `Missing eTurista data · ${n}`, etFill: 'Complete',
  bkNever: 'No backup has been made yet.', bkOld: n => `Last backup: ${P(n, 'day')} ago.`, bkWhy: 'Data is stored only in this browser.', bkBtn: 'Download backup' });

// график смен
Object.assign(STR.sr, { rosBtn: 'Raspored smena', rosT: 'Raspored smena', rosShift: 'smena', rosCopy: 'Kopiraj prošlu nedelju', rosEdit: 'Izmeni raspored', rosDue: 'po rasporedu', rosNow: (n, s) => `Sada po rasporedu radi <b>${n}</b> (${s} smena).`, rosNote: 'Raspored menja vlasnik. Ko je po rasporedu na smeni, prvi je u listi kad se otvara smena.' });
Object.assign(STR.ru, { rosBtn: 'График смен', rosT: 'График смен', rosShift: 'смена', rosCopy: 'Скопировать прошлую неделю', rosEdit: 'Изменить график', rosDue: 'по графику', rosNow: (n, s) => `Сейчас по графику работает <b>${n}</b> (${s} смена).`, rosNote: 'График меняет владелец. Кто стоит в графике, первым предлагается при открытии смены.' });
Object.assign(STR.en, { rosBtn: 'Shift schedule', rosT: 'Shift schedule', rosShift: 'shift', rosCopy: 'Copy last week', rosEdit: 'Edit schedule', rosDue: 'scheduled', rosNow: (n, s) => `On shift now by schedule: <b>${n}</b> (shift ${s}).`, rosNote: 'Only the owner edits the schedule. Whoever is scheduled is shown first when a shift is opened.' });

// ночное (самостоятельное) заселение
Object.assign(STR.sr, { glBtn: 'Link za gosta', glCopied: 'link kopiran', nCheckT: 'Proveri noćne goste', nEntered: t => `samostalno ušao u ${t}`, nHelp: 'tražio pomoć', nPass: 'Pasoš', nOk: 'Provereno',
  nRegT: 'Online prijava za danas', nReg: 'prijava popunjena', nNoReg: 'nije popunio — pošalji link', nSelfInfo: (r, d) => `Online prijava ${r}${d ? `, samostalno ušao ${d}` : ''}`, nChecked: 'provereno', rosOncall: 'Dežurni noću' });
Object.assign(STR.ru, { glBtn: 'Ссылка для гостя', glCopied: 'ссылка скопирована', nCheckT: 'Проверить ночных гостей', nEntered: t => `вошёл сам в ${t}`, nHelp: 'звал на помощь', nPass: 'Паспорт', nOk: 'Проверено',
  nRegT: 'Онлайн-регистрация на сегодня', nReg: 'регистрация заполнена', nNoReg: 'не заполнил — отправьте ссылку', nSelfInfo: (r, d) => `Онлайн-регистрация ${r}${d ? `, вошёл сам ${d}` : ''}`, nChecked: 'проверено', rosOncall: 'Дежурный ночью' });
Object.assign(STR.en, { glBtn: 'Guest link', glCopied: 'link copied', nCheckT: 'Check night guests', nEntered: t => `let themselves in at ${t}`, nHelp: 'asked for help', nPass: 'Passport', nOk: 'Checked',
  nRegT: 'Online check-in for today', nReg: 'check-in done', nNoReg: 'not done — send the link', nSelfInfo: (r, d) => `Online check-in ${r}${d ? `, let themselves in ${d}` : ''}`, nChecked: 'checked', rosOncall: 'On duty at night' });
Object.assign(STR.sr.ev, { selfreg: r => `online prijava popunjena, ${r}`, selfin: r => `sam ušao noću, ${r}`, door: r => `otvorio ulazna vrata, ${r}`, help: r => `gost traži pomoć, ${r}`, verified: r => `noćni gost proveren, ${r}` });
Object.assign(STR.ru.ev, { selfreg: r => `онлайн-регистрация, ${r}`, selfin: r => `заселился сам ночью, ${r}`, door: r => `открыл дверь подъезда, ${r}`, help: r => `гость зовёт на помощь, ${r}`, verified: r => `ночной гость проверен, ${r}` });
Object.assign(STR.en.ev, { selfreg: r => `online check-in done, ${r}`, selfin: r => `self check-in at night, ${r}`, door: r => `opened the entrance door, ${r}`, help: r => `guest asked for help, ${r}`, verified: r => `night guest checked, ${r}` });

// способ и статус оплаты, история гостя
Object.assign(STR.sr, { pmL: 'Način plaćanja', pm_cash: 'Gotovina', pm_card: 'Kartica', pm_booking: 'Unapred preko Bookinga', preauthL: 'Kartica blokirana (pre-autorizacija)',
  psL: 'Status plaćanja', psFull: 'plaćeno u potpunosti', psDeposit: s => `dao depozit ${s}`, psPreauth: 'kartica blokirana', psNo: 'još nije platio',
  pmAsk: s => `Naplati ${s} — kako je platio?`, ghT: 'Istorija gosta', ghGuest: 'gost sam', stCash: 'gotovina — treba da bude u kasi', stCard: 'kartica', stBk: 'preko Bookinga' });
Object.assign(STR.ru, { pmL: 'Способ оплаты', pm_cash: 'Наличные', pm_card: 'Карта', pm_booking: 'Предоплата через Booking', preauthL: 'Карта заблокирована (преавторизация)',
  psL: 'Статус оплаты', psFull: 'оплачено полностью', psDeposit: s => `внёс депозит ${s}`, psPreauth: 'карта заблокирована', psNo: 'ещё не оплатил',
  pmAsk: s => `Принять ${s} — как заплатил?`, ghT: 'История гостя', ghGuest: 'гость сам', stCash: 'наличными — должно быть в кассе', stCard: 'картой', stBk: 'через Booking' });
Object.assign(STR.en, { pmL: 'Payment method', pm_cash: 'Cash', pm_card: 'Card', pm_booking: 'Prepaid via Booking', preauthL: 'Card pre-authorised',
  psL: 'Payment status', psFull: 'paid in full', psDeposit: s => `deposit ${s}`, psPreauth: 'card pre-authorised', psNo: 'not paid yet',
  pmAsk: s => `Collect ${s} — how did they pay?`, ghT: 'Guest history', ghGuest: 'guest', stCash: 'cash — should be in the till', stCard: 'card', stBk: 'via Booking' });

// скан паспорта и eTurista
Object.assign(STR.sr, { docIssued: 'Datum izdavanja dokumenta', scDrop: 'Prevucite skeniran pasoš ovde', scDropS: 'ili kliknite da izaberete fajl · JPG, PNG, PDF', scPhone: 'Slikaj pasoš', scPhoneS: 'cela strana sa dva reda koda na dnu',
  scBusy: 'Čitam pasoš…', scBusyS: 'prvi put traje nekoliko sekundi duže', scOk: 'Pročitano', scCheck: 'Proverite žuta polja — toga nema u kodu pasoša', scManual: 'Probajte ponovo ili upišite ručno',
  scNoCode: 'Kod na dnu pasoša nije pročitan — potrebni su celi redovi, bez odsjaja', scPdf: 'Ovaj PDF ne mogu da pročitam — sačuvajte sken kao JPG', scImage: 'Ovaj fajl nije slika koju mogu da otvorim (JPG, PNG, PDF)', scFail: 'Čitač nije učitan — proverite internet',
  scName: 'uporedite ime i prezime sa pasošem', scBadNum: 'proverite broj dokumenta', scBadBirth: 'proverite datum rođenja', scNoSex: 'izaberite pol', scNoNat: 'upišite državljanstvo', scExpired: d => `dokument je istekao ${d}`,
  etSend: 'Prenesi u eTurista', etSendMiss: l => `Za eTurista nedostaje: ${l}. Ipak preneti?`, etInsT: 'Dodatak za Chrome', etInsS: 'popunjava prijavu na portalu eTurista podacima iz kartice', etDownload: 'Preuzmi dodatak',
  etSteps: ['Preuzmite dodatak i raspakujte ZIP u folder koji nećete brisati.', 'U Chrome otvorite <b>chrome://extensions</b> i uključite <b>Developer mode</b> gore desno.', 'Kliknite <b>Load unpacked</b> i izaberite taj folder.', 'Osvežite ovu stranicu (F5).'],
  etInsNote: 'Podešava se jednom na računaru recepcije. Dodatak samo popunjava polja: prijavu proverava i čuva zaposleni.', etSetT: 'eTurista', etSetS: 'vrednosti koje se same popunjavaju',
  et_entryPlace: 'Mesto ulaska u Srbiju', et_service: 'Vrsta pruženih usluga', et_motive: 'Primarni motiv dolaska', et_arrOnline: 'Način dolaska — Booking i drugi sajtovi', et_arrDirect: 'Način dolaska — bez posrednika',
  etSetNote: 'Upišite naziv kao u listi na portalu eTurista. Više mogućih naziva odvojite znakom „/“.' });
Object.assign(STR.ru, { docIssued: 'Дата выдачи документа', scDrop: 'Перетащите сюда скан паспорта', scDropS: 'или нажмите, чтобы выбрать файл · JPG, PNG, PDF', scPhone: 'Сфотографировать паспорт', scPhoneS: 'вся страница с двумя строками кода внизу',
  scBusy: 'Читаю паспорт…', scBusyS: 'в первый раз на несколько секунд дольше', scOk: 'Прочитано', scCheck: 'Проверьте жёлтые поля — их нет в коде паспорта', scManual: 'Попробуйте ещё раз или заполните вручную',
  scNoCode: 'Код внизу паспорта не прочитан — нужны строки целиком и без бликов', scPdf: 'Этот PDF не читается — сохраните скан как JPG', scImage: 'Не могу открыть этот файл (нужен JPG, PNG или PDF)', scFail: 'Распознавание не загрузилось — проверьте интернет',
  scName: 'сверьте имя и фамилию с паспортом', scBadNum: 'проверьте номер документа', scBadBirth: 'проверьте дату рождения', scNoSex: 'выберите пол', scNoNat: 'впишите гражданство', scExpired: d => `документ просрочен ${d}`,
  etSend: 'Передать в eTurista', etSendMiss: l => `Для eTurista не хватает: ${l}. Всё равно передать?`, etInsT: 'Расширение для Chrome', etInsS: 'заполняет пријаву на портале eTurista данными из карточки', etDownload: 'Скачать расширение',
  etSteps: ['Скачайте расширение и распакуйте ZIP в папку, которую не будете удалять.', 'В Chrome откройте <b>chrome://extensions</b> и включите <b>Режим разработчика</b> справа вверху.', 'Нажмите <b>Загрузить распакованное</b> и выберите эту папку.', 'Обновите эту страницу (F5).'],
  etInsNote: 'Настраивается один раз на компьютере ресепшена. Расширение только заполняет поля: проверяет и сохраняет пријаву сотрудник.', etSetT: 'eTurista', etSetS: 'значения, которые подставляются сами',
  et_entryPlace: 'Место въезда в Сербию', et_service: 'Вид услуги', et_motive: 'Основная цель приезда', et_arrOnline: 'Способ прибытия — Booking и другие сайты', et_arrDirect: 'Способ прибытия — напрямую',
  etSetNote: 'Пишите название так, как в списке на портале eTurista. Несколько возможных названий разделите знаком «/».' });
Object.assign(STR.en, { docIssued: 'Document issue date', scDrop: 'Drop the passport scan here', scDropS: 'or click to choose a file · JPG, PNG, PDF', scPhone: 'Take a photo of the passport', scPhoneS: 'the whole page with the two code lines at the bottom',
  scBusy: 'Reading the passport…', scBusyS: 'the first time takes a few seconds longer', scOk: 'Read', scCheck: 'Check the yellow fields — they are not in the passport code', scManual: 'Try again or fill it in by hand',
  scNoCode: 'Could not read the code at the bottom — the lines must be complete, without glare', scPdf: 'Cannot read this PDF — save the scan as JPG', scImage: 'Cannot open this file (use JPG, PNG or PDF)', scFail: 'The reader did not load — check the internet',
  scName: 'compare the name with the passport', scBadNum: 'check the document number', scBadBirth: 'check the date of birth', scNoSex: 'choose the sex', scNoNat: 'enter the nationality', scExpired: d => `document expired ${d}`,
  etSend: 'Send to eTurista', etSendMiss: l => `Missing for eTurista: ${l}. Send anyway?`, etInsT: 'Chrome extension', etInsS: 'fills in the eTurista form with data from the card', etDownload: 'Download extension',
  etSteps: ['Download the extension and unzip it into a folder you will keep.', 'In Chrome open <b>chrome://extensions</b> and turn on <b>Developer mode</b> at the top right.', 'Click <b>Load unpacked</b> and choose that folder.', 'Reload this page (F5).'],
  etInsNote: 'Set up once on the reception computer. The extension only fills in fields: staff check and save the registration.', etSetT: 'eTurista', etSetS: 'values filled in automatically',
  et_entryPlace: 'Place of entry to Serbia', et_service: 'Type of service', et_motive: 'Main purpose of visit', et_arrOnline: 'Way of arrival — Booking and other sites', et_arrDirect: 'Way of arrival — direct',
  etSetNote: 'Write the name as it appears in the list on eTurista. Separate alternative names with “/”.' });
Object.assign(STR.sr.req, { docIssued: 'datum izdavanja dokumenta', stayUntil: 'boravak odobren do' });
Object.assign(STR.ru.req, { docIssued: 'дата выдачи документа', stayUntil: 'срок пребывания' });
Object.assign(STR.en.req, { docIssued: 'document issue date', stayUntil: 'allowed to stay until' });

// общая база и вход (только с сервером, cloud.js)
Object.assign(STR.sr, { pinMismatch2: 'Lozinke se ne poklapaju.', clOff: 'Nema veze sa serverom. Pokušavam ponovo…', clOffDirty: 'Nema veze sa serverom. Poslednja izmena još nije sačuvana — ne zatvarajte stranicu.',
  clErr: { bad: i => `Nije sačuvano: neispravan podatak${i.what ? ` (${i.what})` : ''}.`, changed: i => `${i.name ? i.name + ': p' : 'P'}odatke je upravo izmenio neko drugi. Proverite i ponovite izmenu.`, gone: () => 'Neko je već obrisao ovaj zapis.', nobed: () => 'Ovaj krevet više ne postoji.', bedused: i => `Nije sačuvano: na tom krevetu je ${i.name}.`,
    owner: () => 'Ovo može samo vlasnik.', shift: () => 'Neko je upravo otvorio smenu.', nametaken: () => 'Već postoji zaposleni sa tim imenom.', lastowner: () => 'Ne možete ukloniti jedinog vlasnika.', onshift: () => 'Prvo zatvorite smenu ovog zaposlenog.', self: () => 'Svoju lozinku menjate u prozoru smene.',
    wrong: () => 'Podaci za prijavu nisu tačni.', slow: () => 'Previše pokušaja. Sačekajte 15 minuta.', short: () => 'Lozinka mora imati najmanje 8 znakova.', auth: () => 'Prijavite se ponovo.' },
  cl: { loginT: 'Prijava', loginS: 'Unesite svoje ime i lozinku.', loginB: 'Prijavi se', loginL: 'Imam lozinku', again: 'Prijava je istekla. Prijavite se ponovo.', joinT: 'Prvi ulazak', joinS: 'Unesite kod koji ste dobili od vlasnika i smislite lozinku.', joinB: 'Sačuvaj i uđi', joinL: 'Imam kod od vlasnika',
    recoverT: 'Vlasnik je zaboravio lozinku', recoverS: 'Potreban je kod za oporavak zapisan na papiru. Zaposlenima novi kod daje vlasnik.', recoverB: 'Promeni lozinku', recoverL: 'Vlasnik: zaboravljena lozinka', setupT: 'Prvo pokretanje', setupS: 'Napravite nalog vlasnika. Kod se vidi na serveru.', setupB: 'Napravi',
    f_name: 'Ime', f_password: 'Lozinka', f_passwordN: 'Nova lozinka', f_password2: 'Lozinka još jednom', f_old: 'Sadašnja lozinka', f_code: 'Kod od vlasnika', f_code1: 'Kod prvog pokretanja', f_codeR: 'Kod za oporavak',
    pass: 'Promeni lozinku', passOk: 'Lozinka je promenjena.', out: 'Odjavi se', start: 'Počni smenu', otherShift: (n, s) => `Otvorena je smena: ${n}, od ${s}.`, due: n => `Po rasporedu sada radi ${n}.`, takeOver: n => `Smena „${n}“ je još otvorena. Zatvoriti je i početi vašu?`,
    noPass: 'još nije ušao/la', reset: 'Novi kod za ulazak', resetQ: n => `Poništiti lozinku za ${n}? Dobiće novi kod za ulazak.`, staffNote: 'Novi zaposleni dobija jednokratni kod i sam smišlja lozinku. Uklonjeni zaposleni ostaju u istoriji.', ownT: 'Samo za vlasnika', ownS: 'Za ovo se mora prijaviti vlasnik.',
    invT: n => `Kod za: ${n}`, invS: 'važi 3 dana, za jedan ulazak', invN: 'Predajte ga lično. Na ekranu za prijavu treba izabrati „Imam kod od vlasnika“. Kod se više neće prikazati.', recN: 'Zapišite ga na papir i čuvajte van recepcije. Njime vlasnik vraća pristup ako zaboravi lozinku. Kod se više neće prikazati.', recNew: 'stari kod prestaje da važi; potvrdite svojom lozinkom',
    priv: 'Podaci iz pasoša', privL: 'Obriši podatke iz pasoša posle toliko dana od odlaska', privPh: 'ne briši', privN: 'Briše se broj i podaci dokumenta, rođenja i ulaska u zemlju. Ime, datumi i plaćanja ostaju. Iz rezervnih kopija nestaju još 14 dana kasnije. Proverite sa knjigovođom koliko dugo morate da ih čuvate.', privQ: n => `Podaci iz pasoša brisaće se zauvek ${n} dana posle odlaska gosta. Uključiti?`,
    server: 'Podaci su na serveru i zajednički su za sve računare.', bk: d => `Poslednja rezervna kopija: ${d}.`, impFull: 'Uvoz je moguć samo dok u programu nema gostiju.' } });
Object.assign(STR.ru, { pinMismatch2: 'Пароли не совпадают.', clOff: 'Нет связи с сервером. Пробую ещё раз…', clOffDirty: 'Нет связи с сервером. Последнее изменение ещё не сохранено — не закрывайте страницу.',
  clErr: { bad: i => `Не сохранено: неверное значение${i.what ? ` (${i.what})` : ''}.`, changed: i => `${i.name ? i.name + ': д' : 'Д'}анные только что изменил кто-то другой. Проверьте и повторите.`, gone: () => 'Эту запись уже удалили.', nobed: () => 'Такой кровати больше нет.', bedused: i => `Не сохранено: на этой кровати ${i.name}.`,
    owner: () => 'Это может только владелец.', shift: () => 'Кто-то только что открыл смену.', nametaken: () => 'Сотрудник с таким именем уже есть.', lastowner: () => 'Нельзя удалить единственного владельца.', onshift: () => 'Сначала закройте смену этого сотрудника.', self: () => 'Свой пароль меняют в окне смены.',
    wrong: () => 'Данные для входа неверны.', slow: () => 'Слишком много попыток. Подождите 15 минут.', short: () => 'В пароле должно быть не меньше 8 символов.', auth: () => 'Войдите ещё раз.' },
  cl: { loginT: 'Вход', loginS: 'Введите своё имя и пароль.', loginB: 'Войти', loginL: 'У меня есть пароль', again: 'Вход истёк. Войдите ещё раз.', joinT: 'Первый вход', joinS: 'Введите код от владельца и придумайте пароль.', joinB: 'Сохранить и войти', joinL: 'У меня код от владельца',
    recoverT: 'Владелец забыл пароль', recoverS: 'Нужен код восстановления, записанный на бумаге. Работникам новый код выдаёт владелец.', recoverB: 'Сменить пароль', recoverL: 'Владелец: забыл пароль', setupT: 'Первый запуск', setupS: 'Создайте вход владельца. Код виден на сервере.', setupB: 'Создать',
    f_name: 'Имя', f_password: 'Пароль', f_passwordN: 'Новый пароль', f_password2: 'Пароль ещё раз', f_old: 'Текущий пароль', f_code: 'Код от владельца', f_code1: 'Код первого запуска', f_codeR: 'Код восстановления',
    pass: 'Сменить пароль', passOk: 'Пароль изменён.', out: 'Выйти', start: 'Начать смену', otherShift: (n, s) => `Открыта смена: ${n}, с ${s}.`, due: n => `По графику сейчас работает ${n}.`, takeOver: n => `Смена «${n}» ещё открыта. Закрыть её и начать вашу?`,
    noPass: 'ещё не входил(а)', reset: 'Новый код для входа', resetQ: n => `Сбросить пароль для ${n}? Понадобится новый код для входа.`, staffNote: 'Новый сотрудник получает одноразовый код и сам придумывает пароль. Удалённые остаются в истории.', ownT: 'Только для владельца', ownS: 'Для этого должен войти владелец.',
    invT: n => `Код для: ${n}`, invS: 'действует 3 дня, на один вход', invN: 'Передайте лично. На экране входа нужно выбрать «У меня код от владельца». Больше код не покажется.', recN: 'Запишите на бумаге и храните не на ресепшене. С ним владелец вернёт доступ, если забудет пароль. Больше код не покажется.', recNew: 'старый код перестанет действовать; подтвердите своим паролем',
    priv: 'Паспортные данные', privL: 'Стирать паспортные данные через столько дней после выезда', privPh: 'не стирать', privN: 'Стираются номер и данные документа, рождения и въезда. Имя, даты и оплаты остаются. Из резервных копий данные уйдут ещё через 14 дней. Уточните у бухгалтера, сколько вы обязаны их хранить.', privQ: n => `Паспортные данные будут стираться навсегда через ${n} дней после выезда. Включить?`,
    server: 'Данные на сервере, общие для всех компьютеров.', bk: d => `Последняя резервная копия: ${d}.`, impFull: 'Импорт возможен, только пока в программе нет гостей.' } });
Object.assign(STR.en, { pinMismatch2: 'The passwords do not match.', clOff: 'No connection to the server. Trying again…', clOffDirty: 'No connection to the server. The last change is not saved yet — do not close this page.',
  clErr: { bad: i => `Not saved: invalid value${i.what ? ` (${i.what})` : ''}.`, changed: i => `${i.name ? i.name + ': s' : 'S'}omeone else has just changed this. Check it and try again.`, gone: () => 'This record has already been deleted.', nobed: () => 'This bed no longer exists.', bedused: i => `Not saved: ${i.name} is in that bed.`,
    owner: () => 'Only the owner can do this.', shift: () => 'Someone has just opened a shift.', nametaken: () => 'There is already a person with this name.', lastowner: () => 'You cannot remove the only owner.', onshift: () => "Close this person's shift first.", self: () => 'Change your own password in the shift window.',
    wrong: () => 'The sign-in details are not correct.', slow: () => 'Too many attempts. Wait 15 minutes.', short: () => 'The password must have at least 8 characters.', auth: () => 'Please sign in again.' },
  cl: { loginT: 'Sign in', loginS: 'Enter your name and password.', loginB: 'Sign in', loginL: 'I have a password', again: 'Your session has ended. Please sign in again.', joinT: 'First sign-in', joinS: 'Enter the code from the owner and choose a password.', joinB: 'Save and sign in', joinL: 'I have a code from the owner',
    recoverT: 'Owner forgot the password', recoverS: 'You need the recovery code written on paper. Staff get a new code from the owner.', recoverB: 'Change password', recoverL: 'Owner: forgot password', setupT: 'First start', setupS: 'Create the owner account. The code is shown on the server.', setupB: 'Create',
    f_name: 'Name', f_password: 'Password', f_passwordN: 'New password', f_password2: 'Password again', f_old: 'Current password', f_code: 'Code from the owner', f_code1: 'First start code', f_codeR: 'Recovery code',
    pass: 'Change password', passOk: 'Password changed.', out: 'Sign out', start: 'Start shift', otherShift: (n, s) => `Open shift: ${n}, since ${s}.`, due: n => `${n} is scheduled now.`, takeOver: n => `The shift of ${n} is still open. Close it and start yours?`,
    noPass: 'has not signed in yet', reset: 'New sign-in code', resetQ: n => `Reset the password for ${n}? They will need a new sign-in code.`, staffNote: 'A new person gets a one-time code and chooses their own password. Removed staff stay in the history.', ownT: 'Owner only', ownS: 'The owner has to sign in for this.',
    invT: n => `Code for: ${n}`, invS: 'valid for 3 days, one use', invN: 'Hand it over in person. On the sign-in screen choose “I have a code from the owner”. It will not be shown again.', recN: 'Write it on paper and keep it away from the reception. It lets the owner back in after a forgotten password. It will not be shown again.', recNew: 'the old code will stop working; confirm with your password',
    priv: 'Passport data', privL: 'Erase passport data this many days after departure', privPh: 'never', privN: 'Erases the document, birth and entry details. Name, dates and payments stay. Backups lose the data 14 days later. Check with your accountant how long you must keep it.', privQ: n => `Passport data will be erased permanently ${n} days after departure. Turn on?`,
    server: 'The data is on the server and shared by all computers.', bk: d => `Last backup: ${d}.`, impFull: 'Import is possible only while there are no guests in the program.' } });
// Раздел «Отчёты» (report.js)
STR.sr.rp = { t: 'Izveštaj', nav: 'Izveštaji', day: 'Dan', week: 'Nedelja', month: 'Mesec', year: 'Godina', pick: 'Izaberi datum', paid: 'Primljeno', noMethod: 'Način nije upisan', moves: 'Došlo / otišlo', debt: 'Nije plaćeno', debtN: n => `gostiju: ${n}`,
  pays: 'Uplate', noPays: 'Tog dana nema uplata.', bars: { week: 'Popunjenost po danima', month: 'Popunjenost po danima', year: 'Popunjenost po mesecima' }, more: 'Kanali prodaje i boravišna taksa',
  note: 'Računa se po noćenjima unutar perioda, zaključno sa danas. Provizija se računa od cene smeštaja bez takse.', since: d => d ? `Uplate se beleže od ${d}` : 'Još nema zabeleženih uplata.' };
STR.ru.rp = { t: 'Отчёт', nav: 'Отчёты', day: 'День', week: 'Неделя', month: 'Месяц', year: 'Год', pick: 'Выбрать дату', paid: 'Получено', noMethod: 'Способ не указан', moves: 'Заехали / выехали', debt: 'Не оплачено', debtN: n => `гостей: ${n}`,
  pays: 'Оплаты', noPays: 'В этот день оплат нет.', bars: { week: 'Загрузка по дням', month: 'Загрузка по дням', year: 'Загрузка по месяцам' }, more: 'Площадки и туристический налог',
  note: 'Считается по ночам внутри периода, по сегодняшний день включительно. Комиссия — от цены проживания без налога.', since: d => d ? `Оплаты записываются с ${d}` : 'Записанных оплат пока нет.' };
STR.en.rp = { t: 'Report', nav: 'Reports', day: 'Day', week: 'Week', month: 'Month', year: 'Year', pick: 'Pick a date', paid: 'Received', noMethod: 'Method not set', moves: 'Arrived / left', debt: 'Unpaid', debtN: n => `guests: ${n}`,
  pays: 'Payments', noPays: 'No payments on this day.', bars: { week: 'Occupancy by day', month: 'Occupancy by day', year: 'Occupancy by month' }, more: 'Channels and tourist tax',
  note: 'Counted by nights within the period, up to and including today. Commission is taken from the room price without tax.', since: d => d ? `Payments are recorded since ${d}` : 'No payments recorded yet.' };
for (const k of ['sr', 'ru', 'en']) { STR[k].navRep = STR[k].rp.nav; STR[k].repBtn = STR[k].rp.nav; }
// Допуск ночного гостя: дверь открывается только после подтверждения (night.js)
Object.assign(STR.sr, { nWaitT: 'Potvrdi ulazak noćnih gostiju', nPhoto: 'poslao fotografiju pasoša', nNoPhoto: 'bez fotografije pasoša', nYes: 'Dozvoli', nNo: 'Odbij', nBack: 'Povuci dozvolu', nAllowed: 'ulazak dozvoljen', nRefused: 'ulazak odbijen', nWaits: 'čeka potvrdu', nSure: 'Ipak dozvoliti ulazak?' });
Object.assign(STR.ru, { nWaitT: 'Подтвердить вход ночных гостей', nPhoto: 'прислал фото паспорта', nNoPhoto: 'без фото паспорта', nYes: 'Впустить', nNo: 'Отказать', nBack: 'Отозвать', nAllowed: 'вход разрешён', nRefused: 'во входе отказано', nWaits: 'ждёт подтверждения', nSure: 'Всё равно впустить?' });
Object.assign(STR.en, { nWaitT: 'Confirm entry for night guests', nPhoto: 'sent a passport photo', nNoPhoto: 'no passport photo', nYes: 'Allow', nNo: 'Refuse', nBack: 'Withdraw', nAllowed: 'entry allowed', nRefused: 'entry refused', nWaits: 'waiting for confirmation', nSure: 'Allow entry anyway?' });
Object.assign(STR.sr.ev, { allow: r => `dozvoljen samostalan ulazak, ${r}`, refuse: r => `odbijen samostalan ulazak, ${r}` });
Object.assign(STR.ru.ev, { allow: r => `разрешён самостоятельный вход, ${r}`, refuse: r => `отказано в самостоятельном входе, ${r}` });
Object.assign(STR.en.ev, { allow: r => `self check-in allowed, ${r}`, refuse: r => `self check-in refused, ${r}` });

// поля с бланков Stella «Detalji o gostu» и типы комнат
Object.assign(STR.sr, { rMale: 'muška', rFemale: 'ženska', rMixed: 'Zajednička, mešovita', rMaleT: 'Zajednička, muška', rFemaleT: 'Zajednička, ženska',
  lockerL: 'Broj lokera', lockerS: 'loker', towelL: 'Peškir', laundryL: 'Pranje veša', pm_fx: 'Devizno (gotovina)', stFx: 'devizno — treba da bude u kasi',
  roomMates: s => `U sobi je i: ${s}`, pricePer: 'cena je po gostu', sexWarn: (r, k) => `Soba ${r} je ${k}.` });
Object.assign(STR.ru, { rMale: 'мужская', rFemale: 'женская', rMixed: 'Общая, смешанная', rMaleT: 'Общая, мужская', rFemaleT: 'Общая, женская',
  lockerL: 'Номер шкафчика', lockerS: 'шкафчик', towelL: 'Полотенце', laundryL: 'Стирка', pm_fx: 'Валюта (наличные)', stFx: 'валютой — должно быть в кассе',
  roomMates: s => `В комнате также: ${s}`, pricePer: 'цена за гостя', sexWarn: (r, k) => `Комната ${r} — ${k}.` });
Object.assign(STR.en, { rMale: 'male', rFemale: 'female', rMixed: 'Dorm, mixed', rMaleT: 'Dorm, male', rFemaleT: 'Dorm, female',
  lockerL: 'Locker number', lockerS: 'locker', towelL: 'Towel', laundryL: 'Laundry', pm_fx: 'Foreign cash', stFx: 'foreign cash — should be in the till',
  roomMates: s => `Also in the room: ${s}`, pricePer: 'price is per guest', sexWarn: (r, k) => `Room ${r} is ${k}.` });

// Уборка (clean.js) и апартаменты (apt.js)
Object.assign(STR.sr, { navClean: 'Čišćenje', navApt: 'Apartmani', aptT: 'Apartmani', guestN: n => `gost ${n}`,
  aptNoMain: 'Prvo upišite glavnog gosta apartmana za te datume.', aptMates: 'Ostali gosti ne mogu da pređu u taj smeštaj za te datume. Prvo izmenite njihove boravke.', aptDelMates: 'Prvo obrišite ostale goste iz ovog apartmana.',
  aptMateHint: n => `Glavni gost: ${n}. Smeštaj plaća on, ovde je samo boravišna taksa.`, aptPriceHint: 'cena je za ceo apartman',
  cn: { t: 'Čišćenje', role: 'Čišćenje', need: 'treba očistiti', sum: 'soba za čišćenje', left: n => `Za čišćenje: ${P(n, 'room')}`, none: 'Sve je očišćeno.', since: s => `od ${s}`, soon: 'gost dolazi danas', whole: 'cela soba',
    done: 'Očišćeno', doneAll: 'Sve očišćeno', mark: 'Treba očistiti', wait: 'Odlaze danas, još nisu odjavljeni', today: 'Očišćeno danas', undo: 'Vrati', warn: 'Krevet još nije očišćen.', sure: 'Krevet još nije označen kao očišćen. Ipak prijaviti gosta?' },
  ap: { one: 'Apartman', add: '+ Apartman', edit: 'Izmeni', none: 'Još nema apartmana. Dodaje ih vlasnik.', upTo: n => `do ${P(n, 'guest')}`, night: 'po noći', busy: d => `Zauzeto do ${d}`, arr: d => `Dolazi danas, do ${d}`, left: d => `Gost je otišao, ali je upisan do ${d}`, mate: '+ Gost', next: 'Sledeće',
    formS: 'izdaje se ceo, jednoj grupi gostiju', addr: 'Adresa za beli karton, ako nije u hostelu', max: 'Najviše gostiju', price: 'Cena po noći', used: (n, a, b) => `Tu je upisan gost ${n} (${a} → ${b}).`, delQ: n => `Obrisati „${n}“?` } });
Object.assign(STR.ru, { navClean: 'Уборка', navApt: 'Апартаменты', aptT: 'Апартаменты', guestN: n => `гость ${n}`,
  aptNoMain: 'Сначала запишите основного гостя апартаментов на эти даты.', aptMates: 'Остальные гости не могут переехать туда на эти даты. Сначала измените их проживание.', aptDelMates: 'Сначала удалите остальных гостей из этих апартаментов.',
  aptMateHint: n => `Основной гость: ${n}. Проживание платит он, здесь только туристический налог.`, aptPriceHint: 'цена за апартаменты целиком',
  cn: { t: 'Уборка', role: 'Уборка', need: 'нужна уборка', sum: 'комнат убрать', left: n => `Нужно убрать: ${P(n, 'room')}`, none: 'Всё убрано.', since: s => `с ${s}`, soon: 'сегодня заезд', whole: 'вся комната',
    done: 'Убрано', doneAll: 'Всё убрано', mark: 'Нужна уборка', wait: 'Выезжают сегодня, ещё не выселены', today: 'Убрано сегодня', undo: 'Вернуть', warn: 'Кровать ещё не убрана.', sure: 'Кровать не отмечена как убранная. Всё равно заселить?' },
  ap: { one: 'Апартаменты', add: '+ Апартаменты', edit: 'Изменить', none: 'Апартаментов пока нет. Их добавляет владелец.', upTo: n => `до ${n} ${n === 1 ? 'гостя' : 'гостей'}`, night: 'за ночь', busy: d => `Занято до ${d}`, arr: d => `Заезд сегодня, до ${d}`, left: d => `Гость уехал, но записан до ${d}`, mate: '+ Гость', next: 'Дальше',
    formS: 'сдаются целиком, одной компании', addr: 'Адрес для белого картона, если не в хостеле', max: 'Гостей, максимум', price: 'Цена за ночь', used: (n, a, b) => `Там записан гость ${n} (${a} → ${b}).`, delQ: n => `Удалить «${n}»?` } });
Object.assign(STR.en, { navClean: 'Cleaning', navApt: 'Apartments', aptT: 'Apartments', guestN: n => `guest ${n}`,
  aptNoMain: 'First add the main guest of the apartment for these dates.', aptMates: 'The other guests cannot move there for these dates. Change their stays first.', aptDelMates: 'First delete the other guests of this apartment.',
  aptMateHint: n => `Main guest: ${n}. They pay for the stay, only the tourist tax is here.`, aptPriceHint: 'price is for the whole apartment',
  cn: { t: 'Cleaning', role: 'Cleaning', need: 'needs cleaning', sum: 'rooms to clean', left: n => `To clean: ${P(n, 'room')}`, none: 'Everything is clean.', since: s => `since ${s}`, soon: 'arrival today', whole: 'whole room',
    done: 'Cleaned', doneAll: 'All cleaned', mark: 'Needs cleaning', wait: 'Leaving today, not checked out yet', today: 'Cleaned today', undo: 'Undo', warn: 'The bed has not been cleaned yet.', sure: 'The bed is not marked as cleaned. Check the guest in anyway?' },
  ap: { one: 'Apartment', add: '+ Apartment', edit: 'Edit', none: 'No apartments yet. The owner adds them.', upTo: n => `up to ${P(n, 'guest')}`, night: 'per night', busy: d => `Taken until ${d}`, arr: d => `Arriving today, until ${d}`, left: d => `The guest left but is booked until ${d}`, mate: '+ Guest', next: 'Next',
    formS: 'rented as a whole, to one group', addr: 'Address for the white karton, if not in the hostel', max: 'Guests, at most', price: 'Price per night', used: (n, a, b) => `${n} is booked there (${a} → ${b}).`, delQ: n => `Delete “${n}”?` } });
const BR = s => (s ? ', ' + s : '');
Object.assign(STR.sr.ev, { clean: s => 'očišćeno' + BR(s), dirty: s => 'treba očistiti' + BR(s) });
Object.assign(STR.ru.ev, { clean: s => 'убрано' + BR(s), dirty: s => 'нужна уборка' + BR(s) });
Object.assign(STR.en.ev, { clean: s => 'cleaned' + BR(s), dirty: s => 'needs cleaning' + BR(s) });
Object.assign(STR.sr, { changeEnd: 'Promeni datum odlaska' }); Object.assign(STR.ru, { changeEnd: 'Изменить дату выезда' }); Object.assign(STR.en, { changeEnd: 'Change the leaving date' });
