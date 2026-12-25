// Демо-версия для презентации: при первом открытии в браузере заполняет хостел вымышленными гостями,
// персоналом и сменами. Подключается только в демо-сборке (deploy-demo.sh), в рабочей программе его нет.
// Все имена, документы и телефоны выдуманы. Кнопка «Сбросить демо» возвращает исходную картину.
'use strict';
(function () {
  const KEY = 'hostel.demo.v11';   // v11: уборка и апартаменты — у всех демо пересоздаётся
  const seeded = localStorage.getItem(KEY) && localStorage.getItem(STORE_KEY);
  window.resetDemo = () => { localStorage.removeItem(STORE_KEY); localStorage.removeItem(KEY); sessionStorage.clear(); location.href = location.pathname; };
  if (seeded) return;

  const d0 = toDay(todayStr()), D = n => fromDay(d0 + n);
  const iso = (dayOffset, hh, mm) => { const d = new Date(); d.setDate(d.getDate() + dayOffset); d.setHours(hh, mm, 0, 0); return d.toISOString(); };
  const people = [
    ['MÜLLER', 'ANNA', 'DE', 'Njemačka'], ['NOWAK', 'JAN', 'PL', 'Poljska'], ['LEE', 'SOO-JIN', 'KR', 'Koreja'], ['ROSSI', 'MARCO', 'IT', 'Italija'],
    ['KIM', 'HANA', 'KR', 'Koreja'], ['SANTOS', 'LUIS', 'BR', 'Brazil'], ['DUBOIS', 'CLAIRE', 'FR', 'Francuska'], ['NOVÁK', 'PETR', 'CZ', 'Češka'],
    ['BROWN', 'TOM', 'GB', 'Velika Britanija'], ['GARCÍA', 'ANA', 'ES', 'Španija'], ['SMITH', 'JOHN', 'US', 'SAD'], ['OLSEN', 'ERIK', 'NO', 'Norveška'],
    ['TANAKA', 'YUKI', 'JP', 'Japan'], ['WEBER', 'LENA', 'DE', 'Njemačka'], ['COSTA', 'RUI', 'PT', 'Portugalija'], ['HORVAT', 'IVA', 'HR', 'Hrvatska'],
    ['KOWALSKI', 'ADAM', 'PL', 'Poljska'], ['SILVA', 'BIA', 'BR', 'Brazil'], ['MOREAU', 'LUC', 'FR', 'Francuska'], ['JENSEN', 'MIA', 'DK', 'Danska'],
    ['NAGY', 'ZOLTÁN', 'HU', 'Mađarska'], ['POPA', 'ANA', 'RO', 'Rumunija'], ['EVANS', 'KATE', 'AU', 'Australija'], ['BAUER', 'MAX', 'AT', 'Austrija'],
    ['RICCI', 'GIA', 'IT', 'Italija'], ['MARTIN', 'NOAH', 'CA', 'Kanada'], ['YILMAZ', 'EMRE', 'TR', 'Turska'], ['IVANOVA', 'OLGA', 'KZ', 'Kazahstan'],
  ];
  const beds = allBeds();
  const MEN = new Set(['JAN', 'MARCO', 'LUIS', 'PETR', 'TOM', 'JOHN', 'ERIK', 'RUI', 'ADAM', 'LUC', 'ZOLTÁN', 'MAX', 'NOAH', 'EMRE']);
  const sexOf = p => MEN.has(p[1]) ? 'M' : 'F', fits = (bed, p) => !bed.room.sex || bed.room.sex === sexOf(p);
  // [кровать, с, по, статус, оплачено ночей, картон]
  const plan = [
    [0, -2, 2, 'in', 4, 1], [1, -1, 3, 'in', 1, 1], [2, -3, 1, 'in', 4, 1], [3, 0, 3, 'booked', 0, 0], [4, -2, 0, 'in', 2, 1],
    [6, -1, 2, 'in', 3, 1], [7, -4, 1, 'in', 5, 1], [8, 0, 2, 'booked', 0, 0], [10, -2, 4, 'in', 2, 0], [11, -1, 1, 'in', 2, 1],
    [13, -3, 0, 'in', 2, 1], [14, -1, 5, 'in', 6, 1], [16, -2, 2, 'in', 4, 1], [17, 0, 4, 'booked', 0, 0], [19, -5, 2, 'in', 7, 1],
    [21, -1, 3, 'in', 0, 1], [33, -2, 1, 'in', 3, 1], [34, -1, 2, 'in', 3, 1], [36, -3, 3, 'in', 6, 1], [38, 0, 2, 'booked', 0, 0],
    [40, -1, 0, 'in', 1, 1], [42, -2, 3, 'in', 5, 0], [44, 1, 4, 'booked', 0, 0], [46, -4, -1, 'out', 3, 1], [48, -1, 2, 'in', 3, 1],
    [50, 2, 5, 'booked', 0, 0], [55, -2, 1, 'in', 3, 1], [57, 0, 3, 'booked', 0, 0],
  ];
  const price = b => b.room.private ? 2100 : b.room.beds >= 8 ? 1500 : 1800;
  // в мужской комнате живут только мужчины: меняем местами с гостем из другой комнаты
  const who = plan.map((_, i) => i);
  plan.forEach((p, i) => {
    if (fits(beds[p[0]], people[who[i]])) return;
    const j = plan.findIndex((q, k) => q[3] === 'in' && !beds[q[0]].room.sex && fits(beds[p[0]], people[who[k]]));
    if (j >= 0) [who[i], who[j]] = [who[j], who[i]];
  });
  state.bookings = plan.filter(p => beds[p[0]]).map((p, i) => {
    const [ln, fn, cc, country] = people[who[i]], bed = beds[p[0]];
    const eur = i % 9 === 4, pr = eur ? (bed.room.private ? 18 : 15) : price(bed);
    return {
      id: 'demo' + i, lastName: ln, firstName: fn, name: `${ln} ${fn}`, bed: bed.id, from: D(p[1]), to: D(p[2]), status: p[3],
      price: pr, currency: eur ? 'EUR' : 'RSD', paid: pr * p[4], kartonAt: p[5] ? iso(p[1], 15, 10) : null,
      sex: sexOf(people[who[i]]), locker: p[3] === 'in' ? String(i + 1) : '', towel: p[3] === 'in' && i % 3 === 0, laundry: p[3] === 'in' && i % 7 === 2, birthDate: `${1985 + (i * 3) % 15}-0${1 + i % 9}-1${i % 9}`, birthPlace: country, birthCountry: country, citizenship: country, homeAddress: country,
      source: ['booking1', 'booking1', 'expedia', 'direct', 'booking2', 'hostelworld', 'walkin'][i % 7], docType: 'Пасош', docNumber: `${cc}${4810230 + i * 7919}`, phone: '', email: '',
      entryDate: D(p[1]), entryPlace: !p[5] ? '' : i % 3 ? 'Aerodrom Nikola Tesla' : 'Batrovci',
    };
  });
  // кто оплатил проживание полностью — оплатил и туристический налог
  state.bookings.forEach(b => { if (b.currency === 'RSD' && b.paid && b.paid >= b.price * nightsOf(b)) b.paid += taxOf(b); });
  state.blacklist = [{ id: 'bl1', name: 'PETROV KIRILL', doc: 'XX0000000', reason: 'oštećenje imovine, 2025', added: iso(-40, 12, 0) }];

  // Персонал Stella (имена настоящие, PIN выдуманы): владелец 0000, Stefan 1111, Mirko 2222, Merjem 3333, Lazar 4444, Adam 5555, Maxim 6666.
  const team = [['own', 'Vlasnik', 'owner', '0000'], ['ste', 'Stefan'], ['mir', 'Mirko'], ['mer', 'Merjem'], ['laz', 'Lazar'], ['ada', 'Adam'], ['max', 'Maxim']];
  state.staff = team.map(([id, name, role = 'admin', pin], i) => ({ id: 's-' + id, name, role, pin: pin || String(i).repeat(4), created: iso(-30, 9, 0) }));
  state.recovery = 'DEM-OST-ELA';
  // График смен с 21.12.2026 (как в «Raspored smena» хостела): I 09–15, II 15–22, III 22–09
  const R = { '2026-12-21': ['ste', 'mir', 'ada'], '2026-12-22': ['ste', 'laz', 'max'], '2026-12-23': ['mir', 'mer', 'max'], '2026-12-24': ['mir', 'mer', 'ada'],
    '2026-12-25': ['mer', 'max', 'ada'], '2026-12-26': ['mer', 'mir', 'max'], '2026-12-27': ['mir', 'ada', 'max'] };
  const DUTY = ['laz', 'ste', 'laz', 'ste', 'mir', 'laz', 'ste'];   // дежурный ночью из дома (для ночного заселения) — выдумано
  state.roster = Object.fromEntries(Object.entries(R).map(([k, v], i) => [k, [...v, DUTY[i]].map(x => 's-' + x)]));
  // смены в журнале идут по графику: вчера II смена (закрыта), сегодня I смена, и открыта та, что идёт сейчас
  const ros = (off, i, def) => state.roster[D(off)]?.[i] || def;
  const nm = id => state.staff.find(x => x.id === id).name, h = new Date().getHours();
  const y = ros(-1, 1, 's-ada'), mor = ros(0, 0, 's-ste');
  const cur = h < 9 ? { who: ros(-1, 2, 's-max'), off: -1, hh: 22 } : h < 15 ? { who: mor, off: 0, hh: 9 } : h < 22 ? { who: ros(0, 1, 's-mir'), off: 0, hh: 15 } : { who: ros(0, 2, 's-max'), off: 0, hh: 22 };
  state.shifts = [{ id: 'sh1', staffId: y, start: iso(-1, 15, 0), end: iso(-1, 22, 0) }];
  if (h >= 15) state.shifts.push({ id: 'sh2', staffId: mor, start: iso(0, 9, 0), end: iso(0, 15, 0) });
  if (h >= 22) state.shifts.push({ id: 'sh4', staffId: ros(0, 1, 's-mir'), start: iso(0, 15, 0), end: iso(0, 22, 0) });
  state.shifts.push({ id: 'sh3', staffId: cur.who, start: iso(cur.off, cur.hh, 0), end: null });
  const ev = (sh, by, dayOff, hh, mm, type, b, extra = {}) => ({ at: iso(dayOff, hh, mm), type, id: b?.id, name: b ? b.name : extra.name, bed: b?.bed, cur: b?.currency, by, shift: sh, ...extra });
  const bk = state.bookings, L = [];
  L.push(ev('sh1', y, -1, 15, 0, 'shiftStart', null, { name: nm(y) }));
  bk.filter(b => b.from === D(-1)).forEach((b, i) => { L.push(ev('sh1', y, -1, 15 + i % 5, 10 + i * 7 % 50, 'in', b)); if (b.paid) L.push(ev('sh1', y, -1, 15 + i % 5, 15 + i * 7 % 40, 'paid', b, { amount: b.paid })); });
  bk.filter(b => b.status === 'booked').slice(0, 3).forEach((b, i) => L.push(ev('sh1', y, -1, 16 + i, 30, 'new', b)));
  L.push(ev('sh1', y, -1, 22, 0, 'shiftEnd', null, { name: nm(y) }));
  // утренние дела сегодня — в I смене (если она ещё идёт, это и есть открытая смена)
  const ms = h >= 15 ? 'sh2' : 'sh3';
  if (h >= 9) {
    L.push(ev(ms, mor, 0, 9, 0, 'shiftStart', null, { name: nm(mor) }));
    bk.filter(b => b.to === D(0) && b.status === 'in').slice(0, 1).forEach(b => L.push(ev(ms, mor, 0, 9, 40, 'paid', b, { amount: b.price })));
    const out = bk.find(b => b.status === 'out'); if (out) L.push(ev(ms, mor, 0, 9, 55, 'out', out));
    bk.filter(b => b.from === D(0) && b.status === 'in').forEach(b => L.push(ev(ms, mor, 0, 10, 20, 'in', b)));
  }
  if (h >= 15) L.push(ev('sh2', mor, 0, 15, 0, 'shiftEnd', null, { name: nm(mor) }));
  if (h >= 22) { const m2 = ros(0, 1, 's-mir'); L.push(ev('sh4', m2, 0, 15, 0, 'shiftStart', null, { name: nm(m2) }), ev('sh4', m2, 0, 22, 0, 'shiftEnd', null, { name: nm(m2) })); }
  if (h < 9 || h >= 15) L.push(ev('sh3', cur.who, cur.off, cur.hh, 0, 'shiftStart', null, { name: nm(cur.who) }));
  // ночное заселение: двое вчерашних гостей вошли сами ночью (один звал дежурного), один сегодняшний уже заполнил регистрацию
  const nightIn = bk.filter(b => b.from === D(-1) && b.status === 'in').slice(0, 2);
  // вошли сами — значит, админ их не заселял и денег пока не брал (заплатят утром)
  for (let j = L.length - 1; j >= 0; j--) if (nightIn.some(b => b.id === L[j].id) && ['in', 'paid'].includes(L[j].type)) L.splice(j, 1);
  nightIn.forEach(b => { b.paid = 0; });
  nightIn.forEach((b, i) => {
    b.selfCheck = { regAt: iso(-1, 17 + i, 10), rulesAt: iso(-1, 17 + i, 10), photo: true, okAt: iso(-1, 17 + i, 25), doorAt: iso(0, 2 + i, 40) };
    if (i === 1) b.selfCheck.helpAt = iso(0, 3, 35);
    L.push(ev(null, null, -1, 17 + i, 10, 'selfreg', b), ev(null, null, 0, 2 + i, 40, 'selfin', b), ev(null, null, 0, 2 + i, 41, 'door', b));
    if (i === 1) L.push(ev(null, null, 0, 3, 35, 'help', b));
  });
  const regToday = bk.find(b => b.from === D(0) && b.status === 'booked');
  if (regToday) { regToday.selfCheck = { regAt: iso(-1, 21, 30), rulesAt: iso(-1, 21, 30), photo: true }; L.push(ev(null, null, -1, 21, 30, 'selfreg', regToday)); }
  // второй сегодняшний гость совпал со списком нежелательных: видно, как программа предупреждает (гость выдуман)
  const badToday = bk.filter(b => b.from === D(0) && b.status === 'booked')[1];
  if (badToday) {
    Object.assign(badToday, { lastName: 'PETROV', firstName: 'KIRILL', name: 'PETROV KIRILL', docNumber: 'XX0000000', sex: 'M', selfCheck: { regAt: iso(-1, 21, 50), rulesAt: iso(-1, 21, 50), photo: true } });
    L.filter(e => e.id === badToday.id).forEach(e => { e.name = badToday.name; });
    L.push(ev(null, null, -1, 21, 50, 'selfreg', badToday));
  }
  // способ оплаты: в основном наличные, часть картой, одна предоплата через Booking — выдумано
  L.filter(e => e.type === 'paid').forEach((e, i) => { e.method = ['cash', 'fx', 'card', 'cash', 'booking'][i % 5]; const b = bk.find(x => x.id === e.id); if (b) b.payMethod = e.method; });
  const pre = bk.find(b => b.status === 'booked' && !b.paid && b.from > D(0)); if (pre) pre.preauth = true;
  // Прошлый год: выехавшие и оплатившие гости на каждой кровати, летом плотнее. Нужен разделу «Отчёты». Всё выдумано.
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const LOAD = [.45, .5, .55, .65, .75, .8, .88, .9, .75, .65, .55, .6];   // загрузка по месяцам
  bk.filter(b => b.from < D(-1) && b.paid).forEach((b, i) => L.push(ev(null, null, toDay(b.from) - d0, 15 + i % 6, 20, 'paid', b, { amount: b.paid, method: i % 3 ? 'cash' : 'card' })));
  const past = [];
  beds.forEach((bed, bi) => {
    const busy = bk.filter(b => b.bed === bed.id && b.from <= D(0)).map(b => toDay(b.from) - d0);
    let end = busy.length ? Math.min(...busy) : -Math.floor(rnd() * 7);
    while (end > -365) {
      const load = LOAD[new Date((d0 + end) * 864e5).getUTCMonth()], n = 3 + Math.floor(rnd() * 6), pr = price(bed);
      let pi = Math.floor(rnd() * people.length); while (!fits(bed, people[pi])) pi = (pi + 1) % people.length;
      const p = people[pi], from = end - n;
      const b = { id: `past${bi}-${-end}`, lastName: p[0], firstName: p[1], name: `${p[0]} ${p[1]}`, bed: bed.id, from: D(from), to: D(end), status: 'out', price: pr, currency: 'RSD',
        citizenship: p[3], source: ['booking1', 'booking1', 'expedia', 'direct', 'hostelworld', 'walkin'][Math.floor(rnd() * 6)], kartonAt: iso(from, 15, 0) };
      b.paid = totalOf(b); b.payMethod = ['cash', 'cash', 'fx', 'card', 'card', 'booking'][Math.floor(rnd() * 6)];
      past.push(b); L.push(ev(null, null, from, 13 + Math.floor(rnd() * 9), Math.floor(rnd() * 60), 'paid', b, { amount: b.paid, method: b.payMethod }));
      end = from - Math.round(n * (1 / load - 1) * 2 * rnd());
    }
  });
  bk.push(...past);
  // уборка: вчера выехали с четырёх кроватей, одну уже убрали; на одну из оставшихся сегодня заезд
  for (const i of [3, 5, 9, 37]) {
    const g = past.filter(b => b.bed === beds[i].id).sort((x, y) => x.to < y.to ? 1 : -1)[0]; if (!g) continue;
    L.push(ev('sh1', y, -1, 21, 10 + i % 40, 'out', g));
    if (i === 5) L.push({ at: iso(0, h, 0), type: 'clean', name: t().room(beds[i].room.name), bed: g.bed, by: cur.who, shift: 'sh3' });
  }
  // апартаменты: в первом живут двое, второй забронирован. Всё выдумано
  state.rooms.push({ id: 'a1', floorId: 'apt', apt: true, name: 'Apartman 1', address: '', beds: 4, price: 60, currency: 'EUR' }, { id: 'a2', floorId: 'apt', apt: true, name: 'Apartman 2', address: '', beds: 2, price: 45, currency: 'EUR' });
  [['a1-1', 'HOFFMANN', 'PAUL', 'M', -1, 3, 'in', 60], ['a1-2', 'HOFFMANN', 'EVA', 'F', -1, 3, 'in', 0], ['a2-1', 'LARSEN', 'NILS', 'M', 2, 5, 'booked', 45]].forEach(([bed, lastName, firstName, sex, a, z, status, pr], i) => {
    const c = i < 2 ? 'Njemačka' : 'Norveška', b = { id: 'apt' + i, lastName, firstName, name: `${lastName} ${firstName}`, sex, bed, from: D(a), to: D(z), status, price: pr, currency: pr ? 'EUR' : 'RSD', paid: status === 'in' ? pr * 4 : 0,
      citizenship: c, birthCountry: c, birthPlace: c, birthDate: `198${i}-04-12`, docType: 'Пасош', docNumber: `AP${730114 + i * 7}`, entryDate: D(a), entryPlace: 'Aerodrom Nikola Tesla', source: 'direct', kartonAt: status === 'in' ? iso(a, 16, 0) : null };
    bk.push(b); if (status === 'in') { L.push(ev('sh1', y, a, 16, i, 'in', b)); if (b.paid) { b.payMethod = 'card'; L.push(ev('sh1', y, a, 16, 5, 'paid', b, { amount: b.paid, method: 'card' })); } }
  });
  state.log = L.sort((a, b) => a.at.localeCompare(b.at));

  state.lastExport = new Date().toISOString();
  save();
  render();
  localStorage.setItem(KEY, '1');
  sessionStorage.removeItem('hostel.owner');
})();
