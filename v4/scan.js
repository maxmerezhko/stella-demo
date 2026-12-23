// v4: зона «перетащите скан паспорта» в карточке гостя. Читает код внизу паспорта (MRZ) прямо в браузере:
// картинка никуда не отправляется и не сохраняется. Нужны mrz.js и vendor/ocr. Подключать после pay.js.
'use strict';
const isPhone = () => matchMedia('(pointer: coarse)').matches;
const OCR_DIR = new URL('vendor/ocr/', document.baseURI).href;

// ---------- распознавание
const ocrWorkers = {};
function ocrWorker(lang) {
  return ocrWorkers[lang] ||= (async () => {
    if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = OCR_DIR + 'tesseract.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    const w = await Tesseract.createWorker(lang, 1, { workerPath: OCR_DIR + 'worker.min.js', corePath: OCR_DIR + 'tesseract-core-simd-lstm.wasm.js', langPath: OCR_DIR.replace(/\/$/, '') });
    if (lang === 'mrz') await w.setParameters({ tessedit_pageseg_mode: '6' });
    return w;
  })().catch(e => { delete ocrWorkers[lang]; throw e; });
}

// PDF: сначала берём картинки JPEG, которые лежат внутри (так сохраняют сканеры, качество без потерь)…
async function pdfImages(file) {
  const u = new Uint8Array(await file.arrayBuffer()), END = [101, 110, 100, 115, 116, 114, 101, 97, 109], out = [];   // endstream
  for (let i = 0; i < u.length - 3; i++) {
    if (u[i] !== 0xFF || u[i + 1] !== 0xD8 || u[i + 2] !== 0xFF) continue;
    let j = i + 3; while (j < u.length && !END.every((c, k) => u[j + k] === c)) j++;
    out.push(u.subarray(i, j)); i = j;
  }
  const res = [];
  for (const x of out.sort((a, b) => b.length - a.length).slice(0, 6)) try { const c = await imageCanvas(new Blob([x], { type: 'image/jpeg' })); if (c.srcWidth >= 400) res.push(c); } catch { /* не картинка — пропускаем */ }
  return res;
}
// …а если кода в них нет — рисуем сами страницы: так читаются любые PDF
async function pdfPages(file) {
  const dir = new URL('vendor/pdf/', document.baseURI).href, lib = await import(dir + 'pdf.min.js');
  lib.GlobalWorkerOptions.workerSrc = dir + 'pdf.worker.min.js';
  const task = lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }), res = [];
  try {
    const doc = await task.promise;
    for (let n = 1; n <= Math.min(doc.numPages, 4); n++) {
      const page = await doc.getPage(n), v = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: 2200 / Math.max(v.width, v.height) }), c = document.createElement('canvas');
      c.width = Math.round(viewport.width); c.height = Math.round(viewport.height);
      await page.render({ canvasContext: c.getContext('2d'), viewport }).promise;
      res.push(await imageCanvas(c));
    }
  } finally { task.destroy(); }
  return res;
}
async function imageCanvas(src) {
  let bmp; try { bmp = await createImageBitmap(src, { imageOrientation: 'from-image' }); } catch { throw new Error('image'); }
  const k = Math.min(2, 2200 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.srcWidth = bmp.width;
  const g = c.getContext('2d'); g.filter = 'grayscale(1)'; g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return c;
}
// Читает файл: сначала быстро все картинки как есть, и только потом с поворотами и выравниванием.
async function readFile(file) {
  let imgs, best = null; const end = performance.now() + 15000;
  const pass = async (list, quick) => { for (const c of list) { const r = await readMrz(c, quick, end); if (r && (!best || r.score > best.score)) best = r; if (best?.score >= 3.5) return true; } return false; };
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    imgs = await pdfImages(file); if (await pass(imgs, true)) return best;
    try { imgs = await pdfPages(file); } catch (e) { console.warn('pdf', e); if (!imgs.length) throw new Error('pdf'); }
    if (await pass(imgs, true)) return best;
  } else imgs = [await imageCanvas(file)];
  await pass(imgs, false); return best;
}
function rotated(src, deg) {
  if (!deg) return src;
  const a = deg * Math.PI / 180, s = Math.abs(Math.sin(a)), k = Math.abs(Math.cos(a)), c = document.createElement('canvas');
  c.width = Math.round(src.width * k + src.height * s); c.height = Math.round(src.width * s + src.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, c.width, c.height);
  g.translate(c.width / 2, c.height / 2); g.rotate(a); g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}
// наклон: при каком повороте строки текста дают самые резкие горизонтальные полосы
function skewOf(src) {
  const k = 700 / Math.max(src.width, src.height), s = document.createElement('canvas');
  s.width = Math.round(src.width * k); s.height = Math.round(src.height * k); s.getContext('2d').drawImage(src, 0, 0, s.width, s.height);
  let best = 0, top = -1;
  for (let d = -9; d <= 9; d += 0.5) {
    const c = rotated(s, d), W = c.width, H = c.height, px = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    let prev = 0, v = 0;
    for (let y = 0; y < H; y++) { let sum = 0; for (let x = W * 0.15 | 0; x < W * 0.85; x++) sum += px[(y * W + x) * 4]; if (y) v += (sum - prev) ** 2; prev = sum; }
    v /= W * W * H; if (v > top) { top = v; best = d; }
  }
  return best;
}
async function readMrz(canvas, quick, end = Infinity) {
  const w = await ocrWorker('mrz'), good = []; let best = null, img = canvas, deg0 = 0;
  const attempt = async deg => {
    if (performance.now() > end) return true;   // дольше ждать незачем: проще переснять
    const c = rotated(canvas, deg), r = MRZ.parse((await w.recognize(c)).data.text);
    if (r?.score >= 3.5) good.push(r);
    if (r && (!best || r.score > best.score)) { best = r; img = c; deg0 = deg; }
    return best?.score >= 3.5;
  };
  const done = async () => {
    if (await attempt(0) || quick) return;
    const s0 = skewOf(canvas); if (s0 && await attempt(s0)) return;
    if (await attempt(180 + s0)) return;
    const s90 = skewOf(rotated(canvas, 90));
    if (await attempt(90 + s90)) return;
    if (await attempt(270 + s90)) return;
    for (const d of [1, -1, 2, -2]) if (await attempt(s0 + d)) return;
  };
  await done();
  // у имени нет контрольной цифры: на наклонном фото читаем ещё дважды и берём вариант, который повторился
  if (best?.score >= 3.5 && deg0 % 90) {
    for (const d of [0.7, -0.7]) await attempt(deg0 + d);
    const key = r => `${r.docNumber}|${r.lastName}|${r.firstName}`, n = r => good.filter(x => key(x) === key(r)).length;
    good.sort((a, b) => n(b) - n(a)); best = { ...good[0], unsure: n(good[0]) < 2 };
  }
  // контрольные цифры не сошлись — это не паспорт, а похожий текст: лучше сказать «не прочитано», чем заполнить чужим
  return best?.sure ? { ...best, img } : null;
}

// ---------- страны: код из паспорта ↔ название по-сербски (так они записаны в карточках)
const countryNames = new Intl.DisplayNames(['sr-Latn'], { type: 'region' });
const COUNTRY_ALIAS = { RU: ['Ruska Federacija'], US: ['Sjedinjene Američke Države', 'SAD'], GB: ['Velika Britanija', 'Ujedinjeno Kraljevstvo'], CZ: ['Češka Republika'], SK: ['Slovačka Republika'], NL: ['Holandija'],
  BY: ['Belorusija'], BA: ['Bosna i Hercegovina'], MK: ['Severna Makedonija', 'Makedonija'], KR: ['Južna Koreja', 'Republika Koreja'], CN: ['Kina', 'Narodna Republika Kina'], MD: ['Moldavija', 'Republika Moldavija'], IR: ['Iran', 'Islamska Republika Iran'],
  VN: ['Vijetnam'], TW: ['Tajvan'], HK: ['Hong Kong'], AE: ['Ujedinjeni Arapski Emirati'], ME: ['Crna Gora'], XK: ['Kosovo'], PS: ['Palestina'], SY: ['Sirija'], CI: ['Obala Slonovače'] };
const CYR = Object.fromEntries('аa бb вv гg дd ђđ еe жž зz иi јj кk лl љlj мm нn њnj оo пp рr сs тt ћć уu фf хh цc чč џdž шš'.split(' ').map(x => [x[0], x.slice(1)]));
const normName = s => String(s || '').toLowerCase().replace(/[а-џ]/g, c => CYR[c] ?? c).replace(/đ/g, 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const countryName = iso2 => iso2 === 'US' ? 'SAD' : iso2 === 'GB' ? 'Velika Britanija' : countryNames.of(iso2);
const countryVariants = iso2 => [...new Set([countryName(iso2), countryNames.of(iso2), ...(COUNTRY_ALIAS[iso2] || [])])];
const isoByName = (() => { let m; return name => {
  if (!m) { m = {}; for (const c of new Set(Object.values(MRZ.A3))) for (const n of countryVariants(c)) m[normName(n)] ??= c; }
  return m[normName(name)] || '';
}; })();

// ---------- зона
(function addZone() {
  $('#et-info').insertAdjacentHTML('beforebegin', `<label class="scan" id="scan"><input type="file" accept="image/*,application/pdf" multiple${isPhone() ? ' capture="environment"' : ''}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 17h10M7 19h7"/></svg>
    <span><b id="scan-t"></b><small id="scan-s"></small></span></label>`);
  const zone = $('#scan'), inp = zone.querySelector('input'), d = $('#booking-dialog');
  inp.onchange = () => { const f = [...inp.files]; inp.value = ''; if (f.length) scanFiles(f); };
  // бросить файл можно в любое место карточки — и промах мимо окна не откроет скан вместо программы
  const hasFile = e => [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragover', e => { if (!hasFile(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = d.open ? 'copy' : 'none'; zone.classList.toggle('over', d.open); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) zone.classList.remove('over'); });
  addEventListener('drop', e => { if (!hasFile(e)) return; e.preventDefault(); zone.classList.remove('over'); if (d.open) scanFiles([...e.dataTransfer.files]); });
  form.addEventListener('input', e => { if (e.isTrusted) e.target.closest('label')?.classList.remove('auto', 'bad'); });
})();
function zoneState(cls, title, sub) { const z = $('#scan'); z.className = 'scan ' + cls; $('#scan-t').textContent = title; $('#scan-s').textContent = sub || ''; }
const zoneIdle = () => zoneState('', isPhone() ? t().scPhone : t().scDrop, isPhone() ? t().scPhoneS : t().scDropS);

let scanRun = 0;
async function scanFiles(files) {
  const run = ++scanRun, L = t(), live = () => run === scanRun && $('#booking-dialog').open;
  zoneState('busy', L.scBusy, L.scBusyS);
  let best = null, err = 'scNoCode';
  for (const f of files.slice(0, 4)) {
    try { const r = await readFile(f); if (r && (!best || r.score > best.score)) best = r; if (best?.score >= 3.5) break; }
    catch (e) { console.warn('scan', e); err = e.message === 'pdf' ? 'scPdf' : e.message === 'image' ? 'scImage' : 'scFail'; }
  }
  if (!live()) return;   // карточку закрыли или бросили другой скан — чужие данные не подставляем
  if (!best) return zoneState('err', L[err], L.scManual);
  const issues = applyScan(best);
  zoneState(issues.length ? 'warn' : 'ok', `${L.scOk}: ${best.lastName} ${best.firstName}`, issues.length ? issues.join(' · ') : L.scCheck);
  // второй проход — обычный текст страницы: дата выдачи (в коде её нет) и сверка имени (в коде оно без контрольной цифры)
  let page = '';
  try { page = (await (await ocrWorker('eng')).recognize(best.img)).data.text; } catch (e) { console.warn('page text', e); }
  if (!live()) return;
  const iso = MRZ.issueDate(page, best.birthDate, best.expiry), f = form.elements;
  if (iso && !f.docIssued.value) { setField('docIssued', iso, 'auto'); updateInfo(); }
  const doubt = ['lastName', 'firstName'].filter(k => best[k] && f[k].value === best[k] && (best.unsure || !onPage(best[k], page)));
  if (doubt.length) {
    doubt.forEach(k => f[k].closest('label').classList.add('auto'));
    zoneState('warn', `${L.scOk}: ${best.lastName} ${best.firstName}`, [L.scName, ...issues].join(' · '));
  }
}
// есть ли имя из кода на самой странице (без строк кода; Ü в коде пишется как UE)
function onPage(name, page) {
  const n = s => normName(s).replace(/([aou])e/g, '$1'), text = page.split('\n').filter(l => !/[<«]{2}|<.*</.test(l)).map(n).join(' ').split(' ');
  return n(name).split(' ').every(w => text.includes(w));
}
function setField(k, v, mark) {
  const el = form.elements[k]; if (!v) return;
  el.value = v; const lb = el.closest('label'); lb.classList.remove('auto', 'bad'); if (mark) lb.classList.add(mark);
}
const addDays = (iso, n) => fromDay(toDay(iso) + n);
// безвизовый срок по гражданству: у этих стран 30 дней, у остальных безвизовых — 90. Поле всегда помечается «проверьте».
const stayDays = iso2 => ['RU', 'BY', 'KZ', 'CN'].includes(iso2) ? 30 : 90;
function applyScan(r) {
  const L = t(), f = form.elements, issues = [], nat = r.nationality.iso2, natName = nat ? countryName(nat) : '';
  // новый паспорт в старой карточке: прежние паспортные данные относились к другому документу
  if (f.docNumber.value && f.docNumber.value !== r.docNumber) f.docIssued.value = '';
  setField('lastName', r.lastName); setField('firstName', r.firstName); setField('sex', r.sex);
  setField('birthDate', r.birthDate, r.checks.birthDate ? '' : 'bad'); setField('docNumber', r.docNumber, r.checks.docNumber ? (r.fixed ? 'auto' : '') : 'bad');
  setField('docType', { passport: 'Пасош', id: 'Лична карта' }[r.docType] || 'Друга исправа');
  setField('citizenship', natName);
  if (natName && !f.birthCountry.value) setField('birthCountry', natName, 'auto');   // в коде страны рождения нет
  fillDefaults(nat);
  if (!r.checks.docNumber) issues.push(L.scBadNum); if (!r.checks.birthDate) issues.push(L.scBadBirth); if (!r.sex) issues.push(L.scNoSex); if (!nat) issues.push(L.scNoNat);
  if (r.expiry && r.checks.expiry && r.expiry < todayStr()) issues.push(L.scExpired(fmtDate(r.expiry)));
  updateInfo(); payStatus();
  return issues;
}
function fillDefaults(nat) {
  const f = form.elements; if (nat === 'RS') return;
  if (!f.entryDate.value) setField('entryDate', f.from.value, 'auto'); else f.entryDate.closest('label').classList.add('auto');
  if (!f.entryPlace.value) setField('entryPlace', etSet().entryPlace.split('/')[0].trim(), 'auto');
  if (!f.stayUntil.value && f.entryDate.value) setField('stayUntil', addDays(f.entryDate.value, stayDays(nat)), 'auto');
}

const _openDialogScan = window.openDialog;
window.openDialog = function (booking, preset) {
  scanRun++;
  form.querySelectorAll('label.auto, label.bad').forEach(l => l.classList.remove('auto', 'bad'));
  _openDialogScan(booking, preset); zoneIdle();
};
