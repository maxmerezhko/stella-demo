// Разбор машиночитаемой зоны (MRZ) паспорта и ID-карты по ICAO 9303: TD3 (паспорт, 2×44), TD2 (2×36), TD1 (ID-карта, 3×30).
// Номер документа, дата рождения и срок действия защищены контрольными цифрами: если не сошлись — поле помечается как ненадёжное.
'use strict';
const MRZ = (() => {
  // ISO alpha-3 → alpha-2; D — так Германия пишет себя в паспортах
  const A3 = Object.fromEntries(('AFGAF ALBAL DZADZ ANDAD AGOAO ATGAG ARGAR ARMAM AUSAU AUTAT AZEAZ BHSBS BHRBH BGDBD BRBBB BLRBY BELBE BLZBZ BENBJ BTNBT BOLBO BIHBA BWABW BRABR BRNBN BGRBG BFABF BDIBI KHMKH CMRCM CANCA CPVCV CAFCF TCDTD CHLCL CHNCN COLCO COMKM COGCG CODCD CRICR CIVCI HRVHR CUBCU CYPCY CZECZ DNKDK DJIDJ DMADM DOMDO ECUEC EGYEG SLVSV GNQGQ ERIER ESTEE SWZSZ ETHET FJIFJ FINFI FRAFR GABGA GMBGM GEOGE DEUDE GHAGH GRCGR GRDGD GTMGT GINGN GNBGW GUYGY HTIHT HNDHN HUNHU ISLIS INDIN IDNID IRNIR IRQIQ IRLIE ISRIL ITAIT JAMJM JPNJP JORJO KAZKZ KENKE KIRKI PRKKP KORKR KWTKW KGZKG LAOLA LVALV LBNLB LSOLS LBRLR LBYLY LIELI LTULT LUXLU MDGMG MWIMW MYSMY MDVMV MLIML MLTMT MHLMH MRTMR MUSMU MEXMX FSMFM MDAMD MCOMC MNGMN MNEME MARMA MOZMZ MMRMM NAMNA NRUNR NPLNP NLDNL NZLNZ NICNI NERNE NGANG MKDMK NORNO OMNOM PAKPK PLWPW PANPA PNGPG PRYPY PERPE PHLPH POLPL PRTPT QATQA ROUROxRUSRU RWARW KNAKN LCALC VCTVC WSMWS SMRSM STPST SAUSA SENSN SRBRS SYCSC SLESL SGPSG SVKSK SVNSI SLBSB SOMSO ZAFZA SSDSS ESPES LKALK SDNSD SURSR SWESE CHECH SYRSY TWNTW TJKTJ TZATZ THATH TLSTL TGOTG TONTO TTOTT TUNTN TURTR TKMTM TUVTV UGAUG UKRUA AREAE GBRGB USAUS URYUY UZBUZ VUTVU VATVA VENVE VNMVN YEMYE ZMBZM ZWEZW PSEPS RKSXK HKGHK MACMO GBDGB GBNGB GBOGB GBPGB GBSGB')
    .replace('ROUROx', 'ROURO ').split(' ').map(x => [x.slice(0, 3), x.slice(3)]));
  A3.D = 'DE'; A3.KOS = 'XK';
  const NO_LAND = ['UTO', 'XXA', 'XXB', 'XXC', 'XXX', 'UNO', 'UNA', 'EUE'];   // верные коды без страны: образцы, лица без гражданства, ООН, ЕС
  const val = c => c === '<' ? 0 : c >= '0' && c <= '9' ? +c : c >= 'A' && c <= 'Z' ? c.charCodeAt(0) - 55 : NaN;
  const check = s => String([...s].reduce((a, c, i) => a + val(c) * [7, 3, 1][i % 3], 0) % 10);
  const DIG = { O: '0', Q: '0', D: '0', U: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8', T: '7', A: '4' };
  const LET = { 0: 'O', 1: 'I', 2: 'Z', 5: 'S', 6: 'G', 8: 'B' };
  const toDig = s => s.replace(/[A-Z]/g, c => DIG[c] || c), toLet = s => s.replace(/\d/g, c => LET[c] || c);

  // номер: если контрольная цифра не сошлась, пробуем похожие символы (О/0, I/1, B/8…). Берём, только если вариант единственный.
  function fixNumber(n, cd) {
    cd = toDig(cd);
    if (check(n) === cd) return { v: n, ok: true };
    const alt = { O: '0', 0: 'O', I: '1', 1: 'I', B: '8', 8: 'B', S: '5', 5: 'S', Z: '2', 2: 'Z', G: '6', 6: 'G' };
    const hits = [...n].map((c, i) => alt[c] ? n.slice(0, i) + alt[c] + n.slice(i + 1) : '').filter(x => x && check(x) === cd);
    return hits.length === 1 ? { v: hits[0], ok: true, fixed: true } : { v: n, ok: false };
  }
  function date(raw, cd, kind, now = new Date()) {
    const s = toDig(raw), ok = check(s) === toDig(cd);
    if (!/^\d{6}$/.test(s)) return { v: '', ok: false };
    const yy = +s.slice(0, 2), y2 = now.getFullYear() % 100;
    const y = kind === 'birth' ? (yy > y2 ? 1900 : 2000) + yy : (yy > y2 + 50 ? 1900 : 2000) + yy;
    const iso = `${y}-${s.slice(2, 4)}-${s.slice(4, 6)}`, d = new Date(iso + 'T00:00:00Z');
    const real = !isNaN(d) && d.toISOString().slice(0, 10) === iso && !(kind === 'birth' && d > now);
    return { v: real ? iso : '', ok: ok && real };
  }
  function names(s) {
    s = toLet(s.replace(/<{3,}.*$/, ''));   // после имени идут одни «<»; всё, что за ними, — мусор распознавания
    const [a, ...b] = s.split('<<');
    const nice = x => x.replace(/</g, ' ').replace(/\s+/g, ' ').trim();
    return { last: nice(a), first: nice(b.join(' ')) };
  }
  const country = c => { c = toLet(c).replace(/</g, ''); return { iso3: c, iso2: A3[c] || '' }; };

  function build(type, L, now) {
    const td1 = type === 'TD1';
    const num0 = td1 ? L[0].slice(5, 14) : L[1].slice(0, 9), numCd = td1 ? L[0][14] : L[1][9];
    const x = td1 ? { b: L[1].slice(0, 6), bc: L[1][6], s: L[1][7], e: L[1].slice(8, 14), ec: L[1][14], n: L[1].slice(15, 18), nm: L[2] }
      : { b: L[1].slice(13, 19), bc: L[1][19], s: L[1][20], e: L[1].slice(21, 27), ec: L[1][27], n: L[1].slice(10, 13), nm: L[0].slice(5) };
    let num;
    if (numCd === '<' && (td1 || type === 'TD2')) {   // длинный номер продолжается в дополнительном поле, контрольная — последняя
      const rest = (td1 ? L[0].slice(15, 30) : L[1].slice(28, 35)).split('<')[0];
      num = rest ? fixNumber(num0 + rest.slice(0, -1), rest.slice(-1)) : { v: num0, ok: false };
    } else num = fixNumber(num0, numCd);
    const birth = date(x.b, x.bc, 'birth', now), exp = date(x.e, x.ec, 'exp', now), nm = names(x.nm);
    const nat = country(x.n), issuer = country(L[0].slice(2, 5)), sex = { M: 'M', F: 'F' }[x.s] || '';
    const checks = { docNumber: num.ok, birthDate: birth.ok, expiry: exp.ok };
    return { type, docType: L[0][0] === 'P' ? 'passport' : L[0][0] === 'I' || L[0][0] === 'A' || L[0][0] === 'C' ? 'id' : 'other',
      lastName: nm.last, firstName: nm.first, docNumber: num.v.replace(/</g, ''), birthDate: birth.v, expiry: exp.v, sex,
      nationality: nat, issuer, checks, score: Object.values(checks).filter(Boolean).length + (nat.iso2 || NO_LAND.includes(nat.iso3) ? 0.5 : 0) + (nm.last ? 0.25 : 0), fixed: !!num.fixed, lines: L,
      sure: (num.ok && !num.fixed) + birth.ok + exp.ok >= 2 };   // меньше двух сошедшихся контрольных цифр — случайный текст
  }

  // Ищет в распознанном тексте строки кода и возвращает лучший вариант (или null).
  function parse(text, now) {
    const ls = String(text).toUpperCase().split(/\n/).map(l => l.replace(/[«‹]/g, '<').replace(/[^A-Z0-9<]/g, '')).filter(l => l.length >= 24);
    const pad = (l, n) => l.slice(0, n).padEnd(n, '<'), out = [];
    ls.forEach((a, i) => {
      const b = ls[i + 1], c = ls[i + 2];
      if (b && /^[PVIAC]/.test(a)) {
        if (a.length > 38 || b.length > 38) out.push(build('TD3', [pad(a, 44), pad(b, 44)], now));
        if (a.length >= 33 && a.length <= 39 && b.length <= 39) out.push(build('TD2', [pad(a, 36), pad(b, 36)], now));
      }
      if (b && c && /^[IAC]/.test(a) && a.length <= 33) out.push(build('TD1', [pad(a, 30), pad(b, 30), pad(c, 30)], now));
    });
    return out.sort((p, q) => q.score - p.score)[0] || null;
  }

  // Дата выдачи: в коде её нет. Берём с самой страницы и только если она подтверждается сроком действия:
  // выдан ровно 3, 5 или 10 лет назад от конца срока (± несколько дней). Иначе — пусто, заполнит админ.
  const MON = { JAN: 1, FEB: 2, MAR: 3, APR: 4, AVR: 4, MAY: 5, MAI: 5, MAJ: 5, JUN: 6, JUIN: 6, JUL: 7, JUIL: 7, AUG: 8, AVG: 8, SEP: 9, OCT: 10, OKT: 10, NOV: 11, DEC: 12, DEZ: 12 };
  function issueDate(text, birth, expiry, now = new Date()) {
    if (!expiry) return '';
    const T = String(text).toUpperCase(), found = new Set();
    const add = (d, m, y) => {
      if (y < 100) y += 2000 + y > now.getFullYear() ? 1900 : 2000;
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, t = new Date(iso + 'T00:00:00Z');
      if (!isNaN(t) && t.toISOString().slice(0, 10) === iso && t <= now && iso !== birth) found.add(iso);
    };
    for (const m of T.matchAll(/(?<!\d)(\d{1,2})\s?[.\/\- ]\s?(\d{1,2})\s?[.\/\- ]\s?(\d{4})(?!\d)/g)) add(+m[1], +m[2], +m[3]);
    for (const m of T.matchAll(/(?<!\d)(\d{4})[.\/\-](\d{2})[.\/\-](\d{2})(?!\d)/g)) add(+m[3], +m[2], +m[1]);
    for (const m of T.matchAll(/(?<!\d)(\d{1,2})[ .\-]*([A-Z]{3,4})[A-Z]*(?:\s?\/\s?[A-Z]+)?[ .\-]*(\d{4}|\d{2})(?!\d)/g)) { const k = MON[m[2]] || MON[m[2].slice(0, 3)]; if (k) add(+m[1], k, +m[3]); }
    const e = Date.parse(expiry), ok = [...found].filter(iso => [3, 5, 10].some(n => {
      const d = new Date(iso + 'T00:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() + n); return Math.abs(e - d) <= 3 * 864e5; }));
    return ok.length === 1 ? ok[0] : '';
  }
  return { parse, issueDate, check, A3 };
})();
if (typeof module !== 'undefined') module.exports = MRZ;
