// Общая база: вход работника, сохранение на сервер и обновления с других компьютеров. Подключать последним.
// Остальная программа работает как раньше: меняет state и зовёт save(). Здесь каждое сохранение сравнивается с тем,
// что известно серверу, и уходит одним пакетом. Сервер отказал (кровать заняли, гостя изменил другой) — откатываем и объясняем.
'use strict';
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

if (CLOUD) (() => {
  const LISTS = { b: ['bookings', 'id'], l: ['log', 'k'], s: ['shifts', 'id'], n: ['blacklist', 'id'] };
  const CFG = ['floors', 'rooms', 'hostel', 'channels', 'layout', 'et', 'shiftTypes', 'privacy'];
  const base = new Map();          // что лежит на сервере: ключ → { rev, json }
  let rev = 0, inflight = null, timer = 0, offline = false, loaded = false, lastForm = null, toastTimer = 0, opened = null;
  const J = JSON.stringify, eq = (a, b) => J(a ?? null) === J(b ?? null);

  async function call(method, path, body) {
    let r; try { r = await fetch('api/' + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body && J(body), signal: AbortSignal.timeout(20000) }); }
    catch { throw Object.assign(new Error('net'), { code: 'net' }); }
    let d = null; try { d = await r.json(); } catch { /* прокси вернул не JSON */ }
    if (r.status >= 500 || !d) throw Object.assign(new Error('net'), { code: 'net' });
    if (!r.ok) throw Object.assign(new Error(d.error), { code: d.error, info: d });
    return d;
  }

  // ---------- state ↔ документы
  function split() {
    const m = new Map();
    for (const [p, [list, id]] of Object.entries(LISTS)) for (const x of state[list] || []) if (x[id]) m.set(`${p}:${x[id]}`, x);
    for (const [day, v] of Object.entries(state.roster || {})) m.set('r:' + day, v);
    for (const c of CFG) if (state[c]) m.set('c:' + c, state[c]);
    return m;
  }
  function diff(local = split()) {
    const ops = [], owner = cloud.me?.role === 'owner';
    for (const [k, v] of local) {
      const p = k[0], was = base.get(k), json = J(v);
      if (was?.json === json || ((p === 'c' || p === 'r') && !owner)) continue;
      if (p === 'c' || p === 'r') ops.push({ k, put: v, rev: was?.rev });
      else if (!was) ops.push({ k, make: v });
      else if (p === 'b' || p === 's') {
        const old = JSON.parse(was.json), set = {}, before = {}, unset = [];
        for (const f of Object.keys(v)) if (v[f] !== undefined && !eq(v[f], old[f])) { set[f] = v[f]; before[f] = old[f]; }
        for (const f of Object.keys(old)) if (v[f] === undefined) { unset.push(f); before[f] = old[f]; }
        if (Object.keys(set).length || unset.length) ops.push({ k, set, was: before, ...(unset.length ? { unset } : {}) });
      }
    }
    for (const [k, was] of base) if ((k[0] === 'b' || k[0] === 'n') && !local.has(k)) ops.push({ k, del: true, rev: was.rev });
    return ops;
  }
  function putLocal(k, doc) {
    const p = k.split(':')[0], id = k.slice(p.length + 1);
    if (p === 'c') { if (doc) state[id] = doc; else delete state[id]; }
    else if (p === 'r') { (state.roster ||= {})[id] = doc; }
    else if (p === 'staff') {
      for (const l of ['staff', 'staffArchive']) state[l] = (state[l] || []).filter(x => x.id !== id);
      if (doc) state[doc.removed ? 'staffArchive' : 'staff'].push(doc);
      state.staff.sort((a, b) => a.created < b.created ? -1 : 1);
    } else {
      const [list, key] = LISTS[p], arr = state[list] ||= [], i = arr.findIndex(x => x[key] === id);
      if (!doc) { if (i >= 0) arr.splice(i, 1); } else if (i >= 0) arr[i] = doc; else arr.push(doc);
    }
  }
  // Принять версии с сервера. ref — с чем сравнивать, чтобы не потерять то, что изменили, пока ждали ответа.
  function accept(res, ref, force) {
    const local = loaded ? split() : new Map(), owner = cloud.me?.role === 'owner'; let touched = false;
    for (const { k, rev: r, doc } of res.docs) {
      // персонал и чужие настройки браузер сам не меняет — берём как есть
      if (k.startsWith('staff:') || (!owner && /^[cr]:/.test(k))) { if (doc) base.set(k, { rev: r, json: J(doc) }); else base.delete(k); putLocal(k, doc); touched = true; continue; }
      const mine = local.has(k) ? J(local.get(k)) : null, known = ref?.has(k) ? ref.get(k) : base.get(k)?.json ?? null, json = doc ? J(doc) : null;
      let next = doc;
      if (!force && loaded && mine !== known && k[0] === 'b' && mine && doc) {
        const a = JSON.parse(known || '{}'), b = JSON.parse(mine); next = { ...doc };
        for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) if (!eq(a[f], b[f])) { if (b[f] === undefined) delete next[f]; else next[f] = b[f]; }
      } else if (!force && loaded && mine !== known && mine !== json && k[0] !== 'l') continue;   // своё ещё не отправлено — решит сервер
      if (opened && k === 'b:' + opened.id) remoteEdit(doc, base.get(k)?.json);
      if (json) base.set(k, { rev: r, json }); else base.delete(k);
      if (mine !== J(next ?? null) || (!next && mine)) { putLocal(k, next); touched = true; }
    }
    rev = Math.max(rev, res.rev);
    if (touched) for (const [l, f] of [['log', 'at'], ['bookings', 'created'], ['shifts', 'start']]) state[l]?.sort((a, b) => (a[f] || '') < (b[f] || '') ? -1 : (a[f] || '') > (b[f] || '') ? 1 : 0);
    return touched;
  }

  // ---------- отправка
  cloud.save = () => { if (!timer) timer = setTimeout(() => { timer = 0; flush(); }, 0); };
  const pending = () => !!inflight || (loaded && diff().length > 0);
  async function flush() {
    if (!loaded || !cloud.me) return;
    if (!inflight) {
      const local = split(), ops = diff(local); if (!ops.length) return;
      inflight = { id: crypto.randomUUID(), ops, ref: new Map(ops.map(o => [o.k, local.has(o.k) ? J(local.get(o.k)) : null])), form: lastForm }; lastForm = null;
    } else if (inflight.busy) return;
    const f = inflight; f.busy = true;
    try {
      const res = await call('POST', 'sync', { id: f.id, since: rev, ops: f.ops });
      inflight = null; net(true); if (accept(res, f.ref)) repaint(); flush();
    } catch (e) {
      f.busy = false;
      if (e.code === 'net') { net(false); return setTimeout(flush, 3000); }   // тот же пакет с тем же номером: дважды не запишется
      if (e.code === 'auth') return showLogin();
      inflight = null; refuse(e, f);
    }
  }
  function refuse(e, f) {
    const L = t(), i = e.info || {}, local = split();
    for (const k of new Set([...f.ops.map(o => o.k), ...diff(local).map(o => o.k)])) { const b = base.get(k); putLocal(k, b ? JSON.parse(b.json) : null); }
    if (i.current) accept(i.current, null, true);
    repaint();
    const msg = e.code === 'busy' ? L.errBusy(i.name, fmtDate(i.from), fmtDate(i.to)) : (L.clErr[e.code] || L.clErr.bad)(i);
    // введённое в карточке не пропадает: открываем её снова с тем, что набрал работник
    const op = f.form && f.ops.find(o => o.k === 'b:' + f.form.id && !o.del), now = f.form && state.bookings.find(b => b.id === f.form.id);
    if (op && !dlg.open && (op.make || now)) {
      openDialog(op.make ? null : now);
      const keep = op.make ? Object.keys(f.form.v) : Object.keys(op.set || {}).filter(k => !(i.fields || []).includes(k));
      for (const k of keep) setValue(k, f.form.v[k]);
      updateInfo(); payStatus(); showError(msg); $('#form-error').scrollIntoView({ block: 'center' });
    } else toast(msg);
  }

  // ---------- обновления с других компьютеров
  async function poll() {
    if (loaded && cloud.me && !inflight && !timer && !document.hidden) try {
      const res = await call('GET', 'changes?since=' + rev); net(true);
      if (!inflight && accept(res)) repaint();
      if (!inflight && diff().length) flush();
    } catch (e) { if (e.code === 'auth') showLogin(); else if (e.code === 'net') net(false); }
    setTimeout(poll, 4000);
  }
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && loaded && !inflight) try { if (accept(await call('GET', 'changes?since=' + rev))) repaint(); } catch { /* поймает poll */ } });
  let late = 0;
  function repaint() {
    if (typeof drag !== 'undefined' && drag) { clearTimeout(late); late = setTimeout(repaint, 500); return; }   // не дёргаем сетку под рукой
    const w = $('#grid-wrap'), x = w.scrollLeft, y = w.scrollTop; render(); w.scrollLeft = x; w.scrollTop = y;
    const typing = sheet.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if (sheetState && !typing && !['invite', 'reccode', 'channels', 'etset'].includes(sheetState.k)) refreshSheet();
  }

  // ---------- карточка открыта, а гостя в это время изменил другой работник
  const FF = [...TEXT_FIELDS, ...NUM_FIELDS, 'payMethod', ...BOOL_FIELDS, 'preauth'];
  const getValue = k => { const e = form.elements[k]; return e.type === 'checkbox' ? e.checked : e.value; };
  const setValue = (k, v) => { const e = form.elements[k]; if (e.type === 'checkbox') e.checked = !!v; else e.value = v ?? ''; };
  function remoteEdit(doc, oldJson) {
    if (!dlg.open || editingId !== opened.id) return;
    if (!doc) { dlg.close(); return toast(t().clErr.gone({})); }
    const old = JSON.parse(oldJson || '{}'), both = [];
    for (const k of FF) {
      if (eq(old[k], doc[k])) continue;
      if (String(getValue(k)) === String(opened.v[k])) { setValue(k, doc[k]); opened.v[k] = getValue(k); }
      else if (String(getValue(k)) !== String(doc[k] ?? '')) both.push(k);
    }
    updateInfo(); payStatus();
    if (both.length) showError(t().clErr.changed({ name: doc.name }));
  }
  const _open = window.openDialog;
  window.openDialog = function (booking, preset) { _open(booking, preset); opened = booking ? { id: booking.id, v: Object.fromEntries(FF.map(k => [k, getValue(k)])) } : null; };
  const _save = window.saveBooking;
  window.saveBooking = function () {
    const v = Object.fromEntries(FF.map(k => [k, getValue(k)])), b = _save();
    if (b) { lastForm = { id: b.id, v }; opened = { id: b.id, v }; }
    return b;
  };

  // ---------- сообщения
  function toast(msg) {
    let e = $('#toast'); if (!e) { e = el('div'); e.id = 'toast'; e.setAttribute('role', 'alert'); e.onclick = () => e.remove(); document.body.append(e); }
    e.textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => e.remove(), 12000);
  }
  function net(ok) {
    offline = !ok; const bar = $('#backup-bar'); bar.hidden = ok; bar.className = 'net-off';
    if (!ok) bar.textContent = pending() ? t().clOffDirty : t().clOff;
  }
  addEventListener('beforeunload', e => { if (pending()) e.preventDefault(); });

  // ---------- вход
  const box = el('div'); box.id = 'login'; document.body.append(box);
  let mode = 'login', again = false, cardWasOpen = false;
  const F = { login: ['name', 'password'], join: ['name', 'code', 'password', 'password2'], recover: ['name', 'code', 'password', 'password2'], setup: ['code', 'name', 'password', 'password2'] };
  function showLogin(m = 'login', err = '') {
    const L = t().cl, v = Object.fromEntries([...box.querySelectorAll('input')].map(i => [i.name, i.value])); mode = m;
    if (cloud.me) { again = true; v.name ||= cloud.me.name; }
    document.documentElement.classList.remove('ready'); if (dlg.open) { cardWasOpen = true; dlg.close(); }
    box.innerHTML = `<form><div class="lang">${Object.keys(LANGS).map(l => `<button type="button" data-l="${l}" class="${l === lang ? 'on' : ''}">${l.toUpperCase()}</button>`).join('')}</div>
      <h1>${L[m + 'T']}</h1><p>${again && m === 'login' ? L.again : L[m + 'S']}</p>
      ${F[m].map(f => `<label>${L['f_' + f + (m === 'setup' && f === 'code' ? '1' : m === 'recover' && f === 'code' ? 'R' : '')] || L['f_' + f]}<input name="${f}" ${f.startsWith('password') ? 'type="password"' : 'type="text"'} autocomplete="off" autocapitalize="off" spellcheck="false" required></label>`).join('')}
      <p class="err">${esc(err)}</p><button class="go">${L[m + 'B']}</button>
      ${m === 'setup' ? '' : `<div class="alt">${['login', 'join', 'recover'].filter(x => x !== m).map(x => `<button type="button" data-m="${x}">${L[x + 'L']}</button>`).join('')}</div>`}</form>`;
    for (const i of box.querySelectorAll('input')) if (v[i.name] && !i.name.startsWith('password')) i.value = v[i.name];
    ([...box.querySelectorAll('input')].find(i => !i.value) || box.querySelector('input')).focus();
  }
  box.addEventListener('click', e => {
    const l = e.target.closest('[data-l]'), m = e.target.closest('[data-m]');
    if (l) { lang = l.dataset.l; localStorage.setItem('hostel.lang', lang); applyStatic(); showLogin(mode); }
    if (m) showLogin(m.dataset.m);
  });
  box.addEventListener('submit', async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target)), L = t(), b = box.querySelector('.go');
    if ('password2' in v && v.password !== v.password2) return showLogin(mode, L.pinMismatch2);
    b.disabled = true;
    try {
      const r = await call('POST', mode, v), before = cloud.me;
      if (before && before.id !== r.user.id) { inflight = null; return hardReload(); }   // другой человек: чужое несохранённое не переносим
      box.replaceChildren(); await enter(r.user, r.recovery);
    } catch (x) { showLogin(mode, x.code === 'net' ? L.clOff : (L.clErr[x.code] || L.clErr.bad)(x.info || {})); }
  });
  const hardReload = () => { loaded = false; location.reload(); };
  async function enter(user, recovery) {
    cloud.me = user;
    if (!loaded) {
      accept(await call('GET', 'changes?since=0')); loaded = true;
      if (user.role === 'owner' && !base.has('c:rooms')) flush();   // первый запуск: отправляем план этажей по умолчанию
      setTimeout(poll, 4000);
    } else { if (inflight) inflight.busy = false; flush(); }
    document.documentElement.classList.add('ready'); document.documentElement.classList.toggle('cleaner', user.role === 'cleaner'); applyStatic(); render();
    if (user.role === 'cleaner') return showView('clean');
    if (cardWasOpen) { cardWasOpen = false; return dlg.showModal(); }   // набранное в карточке осталось в полях
    if (recovery) openSheet('reccode', recovery); else if (!currentShift() && user.role !== 'owner') openSheet('shift');
  }

  // ---------- окна: смена, персонал, пароль. Коды из 4 цифр с сервером не используются
  const act = async (fn, L = t()) => { try { return await fn(); } catch (e) { toast(e.code === 'net' ? L.clOff : (L.clErr[e.code] || L.clErr.bad)(e.info || {})); } };
  const demoShift = SHEETS.shift, demoSettings = SHEETS.settings, demoOne = SHEETS.staffone, demoStaff = SHEETS.staff;
  const swap = (html, from, to) => html.replace(from, to);
  const mineRow = L => `<div class="btn-row"><button class="more" data-act="mypass">${L.cl.pass}</button><button class="more" data-act="logout">${L.cl.out}</button></div>`;
  Object.assign(SHEETS, {
    shift: L => {
      if (cloud.me.role === 'cleaner') return head(esc(cloud.me.name), L.cn.role) + mineRow(L);
      if (currentShift()) return demoShift(L) + mineRow(L);
      const open = (state.shifts || []).find(s => !s.end), due = scheduledNow()?.staffId;
      return head(esc(cloud.me.name), roleName(L, cloud.me)) +
        (open ? `<p class="note">${L.cl.otherShift(esc(staffName(open.staffId)), dayClock(open.start))}</p>` : '') +
        (due && due !== cloud.me.id ? `<p class="note">${L.cl.due(esc(staffName(due)))}</p>` : '') +
        `<div class="btn-row"><button class="more go" data-act="startmine">${L.cl.start}</button>${cloud.me.role === 'owner' ? `<button class="more" data-act="settings">${L.settings}</button>` : `<button class="more" data-act="roster">${L.rosBtn}</button>`}</div>` + mineRow(L);
    },
    settings: L => swap(swap(demoSettings(L).replace(L.ownerMode, esc(cloud.me.name)), /<button data-act="showrec">.*?<\/button><button data-act="locksettings">.*?<\/button>/s, `<button data-act="showrec">${L.recBtn}</button><button data-act="privacy">${L.cl.priv}</button>`), L.aNote, `<span id="bk-note">${L.cl.server}</span>`),
    staff: L => swap(swap(demoStaff(L), 'id="staff-form"', 'id="cl-staff"'), L.staffNote, L.cl.staffNote).replaceAll(L.pinNone, L.cl.noPass),
    staffone: (L, id) => swap(demoOne(L, id), L.resetPin, L.cl.reset).replaceAll(L.pinNone, L.cl.noPass),
    onlyowner: L => head(L.cl.ownT, '') + `<p class="note">${L.cl.ownS}</p>` + mineRow(L),
    invite: (L, d) => head(L.cl.invT(esc(d.name)), L.cl.invS) + `<div class="rec-code">${esc(d.code)}</div><p class="note">${L.cl.invN}</p><div class="btn-row"><button class="more" data-act="staff">${L.done}</button></div>`,
    reccode: (L, c) => head(L.recT, L.recS) + `<div class="rec-code">${esc(c)}</div><p class="note">${L.cl.recN}</p>
      <div class="btn-row"><button class="more" data-act="clrecprint" data-id="${esc(c)}">${L.recPrint}</button><button class="more" data-act="recok">${L.recDone}</button></div>`,
    recovery: L => head(L.recT, L.cl.recNew) + `<form class="one-line" id="cl-rec"><input name="password" type="password" placeholder="${L.cl.f_password}" autocomplete="off" required><button class="tag go">${L.next}</button></form>`,
    mypass: L => head(L.cl.pass, '') + `<form class="et-form" id="cl-pass">${['old', 'password', 'password2'].map(f => `<label>${L.cl['f_' + f + (f === 'password' ? 'N' : '')]}<input name="${f}" type="password" autocomplete="off" required></label>`).join('')}<div class="btn-row"><button class="more go">${L.save}</button></div></form>`,
    privacy: L => head(L.cl.priv, '') + `<form class="et-form" id="cl-priv"><label>${L.cl.privL}<input name="docDays" type="number" min="30" max="3650" value="${state.privacy?.docDays || ''}" placeholder="${L.cl.privPh}"></label><div class="btn-row"><button class="more go">${L.save}</button></div></form><p class="note">${L.cl.privN}</p>`,
  });
  const logout = async () => { if (pending()) return toast(t().clOffDirty); await act(async () => { await call('POST', 'logout', {}); hardReload(); }); };
  Object.assign(STAFF_ACTIONS, {
    startmine: () => {
      const prev = (state.shifts || []).find(s => !s.end), now = new Date().toISOString();
      if (prev && !confirm(t().cl.takeOver(staffName(prev.staffId)))) return;
      if (prev) { logEvent('shiftEnd', { name: staffName(prev.staffId) }, { shift: prev.id }); prev.end = now; }
      (state.shifts ||= []).push({ id: crypto.randomUUID(), staffId: cloud.me.id, start: now, end: null });
      logEvent('shiftStart', { name: cloud.me.name }); save(); render(); openSheet('shift');
    },
    logout, mypass: () => openSheet('mypass'), privacy: () => needOwner(() => openSheet('privacy')), recok: () => closeSheet(),
    clrecprint: c => printLines(t().recT, [[t().hostelTitle, state.hostel?.name || ''], [t().recT, c]]),
    resetpin: id => needOwner(() => act(async () => { if (!confirm(t().cl.resetQ(staffById(id).name))) return; openSheet('invite', await call('POST', 'staff/reset', { id })); })),
    removestaff: id => needOwner(() => act(async () => { if (!confirm(t().removeConfirm(staffById(id).name))) return; await call('POST', 'staff/remove', { id }); accept(await call('GET', 'changes?since=' + rev)); openSheet('staff'); })),
    settings: () => needOwner(async () => {
      openSheet('settings'); const r = await act(() => call('GET', 'backups')), n = $('#bk-note'), last = r?.list.at(-1)?.slice(7, 17);
      if (n && last) n.textContent += ' ' + t().cl.bk(fmtDate(last));
    }),
  });
  const wantImport = STAFF_ACTIONS.import;
  STAFF_ACTIONS.import = () => state.bookings.length ? toast(t().cl.impFull) : wantImport();
  cloud.import = s => { for (const k of ['bookings', 'blacklist', ...CFG]) if (s[k]) state[k] = s[k]; };   // журнал, смены и персонал на сервере свои
  const sending = new WeakSet();
  document.addEventListener('submit', e => {
    const f = e.target, L = t(); if (!['cl-staff', 'cl-rec', 'cl-pass', 'cl-priv'].includes(f.id)) return;
    e.preventDefault(); if (sending.has(f)) return; sending.add(f);
    const v = Object.fromEntries(new FormData(f));
    act(async () => {
      if (f.id === 'cl-staff') { const r = await call('POST', 'staff', v); accept(await call('GET', 'changes?since=' + rev)); openSheet('invite', r); }
      if (f.id === 'cl-rec') openSheet('reccode', (await call('POST', 'recovery', v)).recovery);
      if (f.id === 'cl-pass') { if (v.password !== v.password2) return toast(L.pinMismatch2); await call('POST', 'password', v); openSheet('shift'); toast(L.cl.passOk); }
      if (f.id === 'cl-priv') { const n = +v.docDays || 0; if (n && !confirm(L.cl.privQ(n))) return; state.privacy = { docDays: n }; save(); openSheet('settings'); }
    }).finally(() => sending.delete(f));
  });

  // ---------- старт
  (async function boot() {
    try { const m = await call('GET', 'me'); if (m.setup) showLogin('setup'); else if (m.user) await enter(m.user); else showLogin(); }
    catch { box.innerHTML = `<form><h1>${t().clOff}</h1></form>`; setTimeout(boot, 3000); }
  })();
})();
