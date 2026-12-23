// Страница гостя для ночного (самостоятельного) заселения: открывается по личной ссылке guest.html?b=<id брони>.
// Гость заполняет данные для eTurista, видит свою кровать и открывает дверь подъезда кнопкой.
// Сейчас (демо, без сервера) читает и пишет те же данные браузера, что и программа (localStorage).
// Если брони в этом браузере нет (ссылку открыли на другом телефоне) — показывает пример гостя, ничего не сохраняя.
'use strict';
(function () {
  const KEY = 'hostel.v1';
  const TXT = {
    en: {
      hi: n => `Hi${n ? ', ' + n : ''}!`, stay: (a, b, n) => `Your stay: ${a} → ${b} · ${n} ${n === 1 ? 'night' : 'nights'}`,
      s1: 'Online check-in', s1note: 'Serbian law requires us to register every guest with the police (eTurista). Fill it in once — it takes 2 minutes.',
      lastName: 'Last name', firstName: 'First name', sex: 'Sex', sexM: 'Male', sexF: 'Female', birthDate: 'Date of birth', birthCountry: 'Country of birth',
      citizenship: 'Citizenship', docType: 'Document', docPassport: 'Passport', docId: 'ID card', docNumber: 'Document number',
      entryDate: 'Date you entered Serbia', entryPlace: 'Where you entered (airport / border)', phone: 'Phone (WhatsApp)', email: 'Email',
      photo: 'Photo of your passport page', photoNote: 'Staff will compare it with your document in the morning.',
      rulesT: 'House rules', rules: ['Quiet hours 23:00–08:00 — guests are sleeping in the dorms.', 'No smoking inside the building.', 'No visitors after 22:00.', 'Check-out by 11:00.'],
      agree: 'I agree to the house rules', send: 'Send check-in', need: 'Please fill in: ', needRules: 'Please accept the house rules.', needPhoto: 'Please add a photo of your passport page.', waitT: 'Staff are checking your details', waitNote: 'The door button and your bed will appear here once they confirm. You can keep this page open or come back later.', okT: 'Confirmed — you can come in', noT: 'We need to talk to you first', noNote: 'The door cannot be opened from this page. Please call the person on duty.',
      s1done: 'Check-in done', edit: 'Edit',
      s2: 'Your bed', lockedNote: 'Complete the online check-in to see your bed and the door button.', floor: n => `Floor ${n}`, room: 'Room', bed: n => `Bed ${n}`, priv: 'Private room',
      howT: 'How to get in', how: (addr, room) => [`Come to ${addr}.`, 'Press the green button below — the entrance door buzzes, push it.', `Go up to room ${room}. The hostel doors are open.`, 'Your bed is made, towel is on it. Please be quiet — others are sleeping.'],
      wifi: 'Wi-Fi', door: 'Open the entrance door', doorOk: 'Door is open — push it now', doorWhen: (d) => `The button works during your stay (from ${d}).`,
      s3: 'Need help?', s3note: 'Door not opening, someone in your bed, can’t find the hostel?', help: 'Call the person on duty',
      helpOk: n => `${n || 'The person on duty'} has been notified and will contact you in a few minutes.`, emergency: 'Emergency: 112 · ambulance 194 · police 192 · fire 193',
      demo: 'Demo: the door does not really open and the photo is not uploaded.', sample: 'This is an example guest — open the link from the hostel program to see a real booking.',
    },
    sr: {
      hi: n => `Zdravo${n ? ', ' + n : ''}!`, stay: (a, b, n) => `Vaš boravak: ${a} → ${b} · ${n} ${n === 1 ? 'noć' : n < 5 ? 'noći' : 'noći'}`,
      s1: 'Online prijava', s1note: 'Po zakonu svakog gosta prijavljujemo policiji (eTurista). Popunite jednom — traje 2 minuta.',
      lastName: 'Prezime', firstName: 'Ime', sex: 'Pol', sexM: 'Muški', sexF: 'Ženski', birthDate: 'Datum rođenja', birthCountry: 'Država rođenja',
      citizenship: 'Državljanstvo', docType: 'Dokument', docPassport: 'Pasoš', docId: 'Lična karta', docNumber: 'Broj dokumenta',
      entryDate: 'Datum ulaska u Srbiju', entryPlace: 'Mesto ulaska (aerodrom / granica)', phone: 'Telefon (WhatsApp)', email: 'Email',
      photo: 'Fotografija stranice pasoša', photoNote: 'Ujutru je zaposleni upoređuje sa dokumentom.',
      rulesT: 'Kućni red', rules: ['Noćni mir 23:00–08:00 — u sobama gosti spavaju.', 'Pušenje u zgradi nije dozvoljeno.', 'Posete nisu dozvoljene posle 22:00.', 'Odjava do 11:00.'],
      agree: 'Slažem se sa kućnim redom', send: 'Pošalji prijavu', need: 'Popunite: ', needRules: 'Prihvatite kućni red.', needPhoto: 'Dodajte fotografiju stranice pasoša.', waitT: 'Zaposleni proveravaju vaše podatke', waitNote: 'Kada potvrde, ovde će se pojaviti krevet i dugme za vrata. Stranicu možete ostaviti otvorenu ili se vratiti kasnije.', okT: 'Potvrđeno — možete da uđete', noT: 'Prvo moramo da razgovaramo', noNote: 'Vrata ne mogu da se otvore sa ove stranice. Pozovite dežurnog.',
      s1done: 'Prijava je popunjena', edit: 'Izmeni',
      s2: 'Vaš krevet', lockedNote: 'Popunite online prijavu da biste videli krevet i dugme za vrata.', floor: n => `${n}. sprat`, room: 'Soba', bed: n => `Krevet ${n}`, priv: 'Privatna soba',
      howT: 'Kako da uđete', how: (addr, room) => [`Dođite na adresu ${addr}.`, 'Pritisnite zeleno dugme ispod — ulazna vrata zuje, gurnite ih.', `Popnite se do sobe ${room}. Vrata hostela su otvorena.`, 'Krevet je namešten, peškir je na njemu. Molimo tišinu — drugi spavaju.'],
      wifi: 'Wi-Fi', door: 'Otvori ulazna vrata', doorOk: 'Vrata su otvorena — gurnite ih', doorWhen: (d) => `Dugme radi tokom vašeg boravka (od ${d}).`,
      s3: 'Treba vam pomoć?', s3note: 'Vrata se ne otvaraju, neko je u vašem krevetu, ne možete da nađete hostel?', help: 'Pozovi dežurnog',
      helpOk: n => `${n || 'Dežurni'} je obavešten i javiće vam se za nekoliko minuta.`, emergency: 'Hitno: 112 · hitna pomoć 194 · policija 192 · vatrogasci 193',
      demo: 'Demo: vrata se zaista ne otvaraju i fotografija se ne šalje.', sample: 'Ovo je primer gosta — otvorite link iz programa hostela da vidite pravu rezervaciju.',
    },
    ru: {
      hi: n => `Здравствуйте${n ? ', ' + n : ''}!`, stay: (a, b, n) => `Ваше проживание: ${a} → ${b} · ночей: ${n}`,
      s1: 'Онлайн-регистрация', s1note: 'По закону Сербии мы регистрируем каждого гостя в полиции (eTurista). Заполните один раз — это 2 минуты.',
      lastName: 'Фамилия', firstName: 'Имя', sex: 'Пол', sexM: 'Мужской', sexF: 'Женский', birthDate: 'Дата рождения', birthCountry: 'Страна рождения',
      citizenship: 'Гражданство', docType: 'Документ', docPassport: 'Паспорт', docId: 'ID-карта', docNumber: 'Номер документа',
      entryDate: 'Дата въезда в Сербию', entryPlace: 'Где въехали (аэропорт / граница)', phone: 'Телефон (WhatsApp)', email: 'Email',
      photo: 'Фото страницы паспорта', photoNote: 'Утром сотрудник сверит его с документом.',
      rulesT: 'Правила хостела', rules: ['Тишина с 23:00 до 08:00 — в комнатах спят гости.', 'Курить в здании нельзя.', 'Гости после 22:00 не допускаются.', 'Выезд до 11:00.'],
      agree: 'Согласен с правилами', send: 'Отправить регистрацию', need: 'Заполните: ', needRules: 'Примите правила хостела.', needPhoto: 'Приложите фото страницы паспорта.', waitT: 'Сотрудники проверяют ваши данные', waitNote: 'Когда они подтвердят, здесь появятся кровать и кнопка двери. Страницу можно не закрывать или вернуться позже.', okT: 'Подтверждено — можно входить', noT: 'Сначала нам нужно поговорить', noNote: 'С этой страницы дверь не откроется. Позвоните дежурному.',
      s1done: 'Регистрация заполнена', edit: 'Изменить',
      s2: 'Ваша кровать', lockedNote: 'Заполните онлайн-регистрацию, чтобы увидеть кровать и кнопку двери.', floor: n => `${n} этаж`, room: 'Комната', bed: n => `Кровать ${n}`, priv: 'Отдельная комната',
      howT: 'Как войти', how: (addr, room) => [`Подойдите к дому ${addr}.`, 'Нажмите зелёную кнопку ниже — дверь подъезда запищит, толкните её.', `Поднимитесь в комнату ${room}. Двери хостела открыты.`, 'Кровать застелена, полотенце на ней. Пожалуйста, тише — другие спят.'],
      wifi: 'Wi-Fi', door: 'Открыть дверь подъезда', doorOk: 'Дверь открыта — толкните её', doorWhen: (d) => `Кнопка работает в дни проживания (с ${d}).`,
      s3: 'Нужна помощь?', s3note: 'Дверь не открывается, на кровати кто-то спит, не можете найти хостел?', help: 'Позвать дежурного',
      helpOk: n => `${n || 'Дежурный'} получил сообщение и свяжется с вами через несколько минут.`, emergency: 'Экстренно: 112 · скорая 194 · полиция 192 · пожарные 193',
      demo: 'Демо: дверь на самом деле не открывается, фото никуда не отправляется.', sample: 'Это пример гостя — откройте ссылку из программы хостела, чтобы увидеть настоящую бронь.',
    },
  };
  const REQ = ['lastName', 'firstName', 'sex', 'birthDate', 'birthCountry', 'citizenship', 'docType', 'docNumber', 'entryDate', 'entryPlace'];
  const nav = (navigator.language || 'en').toLowerCase();
  let lang = localStorage.getItem('hostel.guestlang') || (/^(sr|hr|bs|me)/.test(nav) ? 'sr' : /^ru/.test(nav) ? 'ru' : 'en');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10);
  const todayIso = iso(new Date());
  const addDays = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
  const nights = b => Math.round((Date.parse(b.to) - Date.parse(b.from)) / 864e5);
  const dmy = s => s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.` : '';

  const id = new URLSearchParams(location.search).get('b');
  let st = null; try { st = JSON.parse(localStorage.getItem(KEY)); } catch { /* нет данных */ }
  let b = st?.bookings?.find(x => x.id === id);
  const sample = !b;
  if (sample) {   // пример гостя: ссылку открыли не в том браузере, где программа
    st = { hostel: { street: 'Dečanska 11', city: 'Beograd' }, floors: [{ id: 'f1', name: '1' }], rooms: [{ id: 'r102', name: '102', beds: 6, floorId: 'f1' }], bookings: [], roster: {} };
    b = { id: 'sample', name: 'GARCIA ANA', firstName: 'ANA', lastName: 'GARCIA', from: todayIso, to: addDays(todayIso, 2), bed: 'r102-3', status: 'booked', citizenship: 'Španija' };
  }
  b.selfCheck ||= {};
  let photoUrl = '', msg = '', doorMsg = '', helpMsg = '';

  // кровать: id вида «<id комнаты>-<номер>»
  const cut = (b.bed || '').lastIndexOf('-'), room = st.rooms?.find(r => r.id === b.bed.slice(0, cut)) || {}, bedN = b.bed.slice(cut + 1);
  const floor = st.floors?.find(f => f.id === room.floorId) || {}, floorN = (String(floor.name || '').match(/\d+/) || [''])[0];
  const addr = [st.hostel?.street, st.hostel?.city].filter(Boolean).join(', ') || 'Dečanska 11, Beograd';
  // дежурный сегодня ночью — строка «дежурный» в графике смен (до 9 утра — вчерашний)
  const types = st.shiftTypes || [{}, {}, {}, { oncall: true }];
  const onIdx = types.findIndex(x => x.oncall), dutyDay = new Date().getHours() < 9 ? addDays(todayIso, -1) : todayIso;
  const dutyId = onIdx >= 0 ? st.roster?.[dutyDay]?.[onIdx] : '', duty = st.staff?.find(s => s.id === dutyId)?.name || '';

  function persist(type) {
    if (sample) return;
    const cur = JSON.parse(localStorage.getItem(KEY));   // перечитываем: программа могла что-то поменять
    const i = cur.bookings.findIndex(x => x.id === b.id); if (i < 0) return;
    const sc = cur.bookings[i].selfCheck || {};   // решение о допуске принимает только персонал
    if (type !== 'selfreg') for (const k of ['okAt', 'noAt']) { if (sc[k]) b.selfCheck[k] = sc[k]; else delete b.selfCheck[k]; }
    cur.bookings[i] = b;
    if (type) {
      const sh = (cur.shifts || []).find(s => !s.end);
      (cur.log ||= []).push({ at: new Date().toISOString(), type, id: b.id, name: b.name, bed: b.bed, cur: b.currency, ...(sh ? { shift: sh.id } : {}) });
    }
    localStorage.setItem(KEY, JSON.stringify(cur));
  }

  function render() {
    const L = TXT[lang], reg = !!b.selfCheck.regAt, editing = !reg || b.selfCheck.editing, allowed = reg && !!b.selfCheck.okAt && !b.selfCheck.noAt, refused = reg && !!b.selfCheck.noAt;
    const active = b.from <= todayIso && todayIso <= b.to && b.status !== 'out';
    const f = k => esc(b[k] || '');
    const inp = (k, type = 'text') => `<label>${L[k]}<input name="${k}" type="${type}" value="${f(k)}" autocomplete="off"></label>`;
    document.documentElement.lang = lang;
    document.getElementById('app').innerHTML = `
      <header><img src="icon.svg" alt=""><b>Hostel Stella Di Notte</b>
        <span class="langs">${['en', 'sr', 'ru'].map(l => `<button data-l="${l}" class="${l === lang ? 'on' : ''}">${l.toUpperCase()}</button>`).join('')}</span></header>
      ${sample ? `<p class="muted">${L.sample}</p>` : ''}
      <div class="card"><h2>${L.hi(esc(cap(b.firstName || b.name.split(' ').slice(1).join(' '))))}</h2>
        <div class="muted">${L.stay(dmy(b.from), dmy(b.to), nights(b))}</div></div>

      <div class="card ${reg && !editing ? 'done' : ''}">
        <h2><span class="step">${reg && !editing ? '✓' : '1'}</span>${reg && !editing ? L.s1done : L.s1}</h2>
        ${editing ? `<p class="muted">${L.s1note}</p>
        <form id="reg" novalidate>
          <div class="two">${inp('lastName')}${inp('firstName')}</div>
          <div class="two"><label>${L.sex}<select name="sex"><option value=""></option><option value="M" ${b.sex === 'M' ? 'selected' : ''}>${L.sexM}</option><option value="F" ${b.sex === 'F' ? 'selected' : ''}>${L.sexF}</option></select></label>${inp('birthDate', 'date')}</div>
          <div class="two">${inp('citizenship')}${inp('birthCountry')}</div>
          <div class="two"><label>${L.docType}<select name="docType"><option value="Пасош">${L.docPassport}</option><option value="Лична карта" ${b.docType === 'Лична карта' ? 'selected' : ''}>${L.docId}</option></select></label>${inp('docNumber')}</div>
          <div class="two">${inp('entryDate', 'date')}${inp('entryPlace')}</div>
          <div class="two">${inp('phone', 'tel')}${inp('email', 'email')}</div>
          <label>${L.photo}<input name="photo" type="file" accept="image/*" capture="environment"></label>
          <div class="muted">${L.photoNote}</div>${photoUrl ? `<img class="thumb" src="${photoUrl}" alt="">` : ''}
          <h2 style="margin-top:14px;font-size:16px">${L.rulesT}</h2><ul class="rules">${L.rules.map(r => `<li>${r}</li>`).join('')}</ul>
          <label class="check"><input type="checkbox" name="agree" ${b.selfCheck.rulesAt ? 'checked' : ''}> ${L.agree}</label>
          ${msg ? `<div class="err">${esc(msg)}</div>` : ''}
          <button class="btn" type="submit">${L.send}</button>
        </form>` : `<p class="muted">${esc(b.lastName || '')} ${esc(b.firstName || '')} · ${esc(b.docNumber || '')}</p><button class="btn ghost" data-a="edit">${L.edit}</button>`}
      </div>

      <div class="card ${reg ? '' : 'locked'}" id="access">
        <h2><span class="step">2</span>${L.s2}</h2>
        ${allowed ? `<div class="status">✓ ${L.okT}</div><div class="bed">${room.private && room.beds < 2 ? L.priv + ' ' + esc(room.name) : `${L.room} ${esc(room.name || '')} · ${L.bed(esc(bedN))}`}</div>
        <div class="muted">${floorN ? L.floor(floorN) : ''}</div>
        <h2 style="margin-top:14px;font-size:16px">${L.howT}</h2>
        <ol class="how">${L.how(esc(addr), esc(room.name || '')).map(x => `<li>${x}</li>`).join('')}</ol>
        <div class="wifi"><span>${L.wifi}: <b>Stella-Guests</b></span><span>dobrodosli2026</span></div>
        <button class="btn door" data-a="door" ${active ? '' : 'disabled'}>🔓 ${L.door}</button>
        ${active ? '' : `<div class="muted">${L.doorWhen(dmy(b.from))}</div>`}
        ${doorMsg ? `<div class="status">✓ ${L.doorOk}</div>` : ''}` : reg ? `<div class="status ${refused ? 'warn' : 'wait'}">${refused ? L.noT : L.waitT}</div><p class="muted">${refused ? L.noNote : L.waitNote}</p>` : `<p class="muted">${L.lockedNote}</p>`}
      </div>

      <div class="card">
        <h2><span class="step">?</span>${L.s3}</h2>
        <p class="muted">${L.s3note}</p>
        <button class="btn ghost" data-a="help">📞 ${L.help}${duty ? ` (${esc(duty)})` : ''}</button>
        ${helpMsg ? `<div class="status">${L.helpOk(esc(duty))}</div>` : ''}
        <p class="muted" style="margin-top:10px">${L.emergency}</p>
      </div>
      <p class="demo">${L.demo}</p>`;
  }
  const cap = s => String(s || '').toLowerCase().replace(/(^|[\s-])\p{L}/gu, m => m.toUpperCase());

  document.addEventListener('click', e => {
    const l = e.target.closest('[data-l]');
    if (l) { lang = l.dataset.l; localStorage.setItem('hostel.guestlang', lang); return render(); }
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'edit') { b.selfCheck.editing = true; render(); }
    if (a === 'door') {
      if (!b.selfCheck.okAt || b.selfCheck.noAt) return;
      const now = new Date().toISOString();
      if (b.status === 'booked') { b.status = 'in'; b.selfCheck.doorAt = now; persist('selfin'); }
      persist('door');
      doorMsg = now; render();
      if (navigator.vibrate) navigator.vibrate(200);
    }
    if (a === 'help') { b.selfCheck.helpAt = new Date().toISOString(); persist('help'); helpMsg = '1'; render(); }
  });
  document.addEventListener('change', e => {
    if (e.target.name === 'photo' && e.target.files[0]) { photoUrl = URL.createObjectURL(e.target.files[0]); b.selfCheck.photo = true; syncForm(); render(); }
  });
  function syncForm() {
    const f = document.getElementById('reg'); if (!f) return;
    for (const k of [...REQ, 'phone', 'email']) if (f.elements[k]) b[k] = f.elements[k].value.trim();
  }
  document.addEventListener('submit', e => {
    if (e.target.id !== 'reg') return;
    e.preventDefault(); syncForm();
    const L = TXT[lang], miss = REQ.filter(k => !b[k]);
    if (miss.length) { msg = L.need + miss.map(k => L[k]).join(', '); return render(); }
    if (!b.selfCheck.photo) { msg = L.needPhoto; return render(); }
    if (!e.target.elements.agree.checked) { msg = L.needRules; return render(); }
    msg = '';
    b.lastName = b.lastName.toUpperCase(); b.firstName = b.firstName.toUpperCase();
    b.name = `${b.lastName} ${b.firstName}`;
    if (!b.selfCheck.doorAt) { delete b.selfCheck.okAt; delete b.selfCheck.noAt; }   // данные новые или изменились — подтвердить заново
    Object.assign(b.selfCheck, { regAt: b.selfCheck.regAt || new Date().toISOString(), rulesAt: new Date().toISOString(), editing: false });
    persist('selfreg');
    if (sample) setTimeout(() => { b.selfCheck.okAt = new Date().toISOString(); render(); }, 2500);   // в примере подтверждать некому
    render(); scrollTo({ top: 0, behavior: 'smooth' });
  });
  // персонал подтвердил или отказал — страница меняется сама
  addEventListener('storage', e => {
    if (e.key !== KEY || sample) return;
    const n = JSON.parse(localStorage.getItem(KEY))?.bookings?.find(x => x.id === b.id); if (!n) return;
    const form = !!document.getElementById('reg');
    if (form) { for (const k of ['okAt', 'noAt']) b.selfCheck[k] = n.selfCheck?.[k]; return; }
    b = n; b.selfCheck ||= {}; render();
  });
  render();
})();
