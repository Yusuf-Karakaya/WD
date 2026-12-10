/* Düğün Defteri — uygulama mantığı.
 * Veriler tarayıcıda AES-GCM (256 bit) ile şifrelenir; anahtar kullanıcının şifresinden PBKDF2 ile türetilir.
 * Kayıt bu tarayıcının localStorage'ındadır; yalnızca şifreli metin saklanır.
 */
(() => {
'use strict';

const D = window.DATA;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const lower = s => String(s || '').toLocaleLowerCase('tr');

/* ---------- Sayı ve tarih ---------- */
const NF = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const NF1 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const NF2 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const tl = n => NF.format(Math.round(+n || 0)) + ' ₺';
function parts(n) {
  n = Math.round(+n || 0); const a = Math.abs(n);
  if (a >= 1e6) return [(a >= 1e7 ? NF1 : NF2).format(n / 1e6), 'mn'];
  if (a >= 1e4) return [(a >= 1e5 ? NF : NF1).format(n / 1e3), 'bin'];
  return [NF.format(n), ''];
}
const short = n => parts(n).join(' ').trim();
const shortTL = n => short(n) + ' ₺';
function rangeTL(mn, mx) {
  mn = Math.round(mn); mx = Math.round(mx);
  if (mx <= 0) return '';
  if (mn >= mx) return shortTL(mx);
  if (mn <= 0) return 'en çok ' + shortTL(mx);
  const [a, u1] = parts(mn), [b, u2] = parts(mx);
  return u1 === u2 ? `${a}–${b}${u1 ? ' ' + u1 : ''} ₺` : `${a}${u1 ? ' ' + u1 : ''} – ${b} ${u2} ₺`;
}
/* "12.500" → 12500, "12.500,50" → 12500.5 */
function money(s) {
  s = String(s == null ? '' : s).replace(/[^\d,.]/g, '').replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.max(0, Math.min(n, 1e11)) : 0;
}
/* ondalık: "1,5" veya "1.5" → 1.5 */
function numDec(s) {
  const n = parseFloat(String(s == null ? '' : s).replace(/[^\d,.]/g, '').replace(',', '.'));
  return Number.isFinite(n) ? Math.max(0, Math.min(n, 1e9)) : 0;
}
function nice(n) {
  if (!(n > 0)) return 0;
  const s = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1));
  return Math.round(n / s) * s;
}
const pad = n => String(n).padStart(2, '0');
const isYmd = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
function pd(s) { if (!isYmd(s)) return null; const [y, m, d] = s.split('-').map(Number); const x = new Date(y, m - 1, d); return isNaN(x) ? null : x; }
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const diffD = (a, b) => Math.round((a - b) / 864e5);
const fDate = d => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const fDateW = d => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
const fDateS = d => d.toLocaleDateString('tr-TR', d.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });

const FOLD = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'i̇': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
function slug(s) {
  return lower(s).replace(/[çğıöşüâîû]/g, c => FOLD[c] || c).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '');
}
const uid = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- Sabitler ---------- */
const LV = { e: 'Ekonomik', o: 'Orta', l: 'Lüks' };
const SIDE = { k: 'Kız tarafı', e: 'Erkek tarafı', o: 'Ortak' };
const SIDE_S = { k: 'Kız', e: 'Erkek', o: 'Ortak' };
const okSide = s => (s === 'k' || s === 'e' || s === 'o') ? s : '';
const CAT = {}; D.cats.forEach((c, i) => CAT[c.id] = Object.assign({ i }, c));
const EV = {}; D.events.forEach((e, i) => EV[e.id] = Object.assign({ i }, e));
const GEV = ['nisan', 'kina', 'dugun'];
const EV_CAT = { nisan: 'nisan', kina: 'kina', dugun: 'dugun' };
/* eski kayıtlarda ayrı tutulan etkinlikler: isteme → nişan, nikah → düğün */
const EV_OLD = { isteme: 'nisan', nikah: 'dugun' };
const TUR = {
  ceyrek: { t: 'Çeyrek altın', f: 1.66, u: 'adet', ql: 'Adet' },
  yarim: { t: 'Yarım altın', f: 3.32, u: 'adet', ql: 'Adet' },
  tam: { t: 'Tam altın', f: 6.62, u: 'adet', ql: 'Adet' },
  ata: { t: 'Ata / Reşat lira', f: 6.75, u: 'adet', ql: 'Adet' },
  gram: { t: 'Gram altın (24 ayar)', f: 1, u: 'gr', ql: 'Gram' },
  bilezik: { t: 'Bilezik (22 ayar)', f: 0.916, u: 'gr', ql: 'Gram' },
  takiset: { t: 'Takı seti, kolye, küpe (22 ayar)', f: 0.916, u: 'gr', ql: 'Gram' },
  tl: { t: 'Para', u: '₺', ql: 'Tutar (₺)' },
  doviz: { t: 'Döviz', u: '₺', ql: 'TL karşılığı (₺)' },
  diger: { t: 'Diğer hediye', u: '₺', ql: 'Tahmini değer (₺)' }
};
const RSVP = { '': 'Cevap bekleniyor', y: 'Geliyor', n: 'Gelmiyor', m: 'Belki' };
const OFFS = [[365, '~1 yıl önce'], [270, '~9 ay önce'], [180, '~6 ay önce'], [120, '~4 ay önce'], [90, '~3 ay önce'], [60, '~2 ay önce'], [30, '~1 ay önce'], [14, '2 hafta önce'], [7, '1 hafta önce'], [1, '1 gün önce'], [0, 'Etkinlik günü'], [-7, '1 hafta sonra'], [-30, '1 ay sonra']];
const TB = [['late', 'Zamanı geçenler'], ['now', 'Bir an önce yapılacaklar'], ['w', 'Önümüzdeki 7 gün'], ['m', '8–30 gün içinde'], ['q', '1–3 ay içinde'], ['h', '3–6 ay içinde'], ['y', '6 aydan sonra'], ['done', 'Tamamlanan ve gerekmeyenler']];
const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const RINGS = '<svg class="rings" viewBox="0 0 120 76" width="120" height="76" aria-hidden="true"><circle cx="46" cy="44" r="25" fill="none" stroke="#f3c768" stroke-width="7"/><circle cx="74" cy="44" r="25" fill="none" stroke="#e7b552" stroke-width="7"/><path d="M74 4l7 8-7 8-7-8z" fill="#fff"/></svg>';

/* ---------- Hazır kalemler ---------- */
const BASE = [], BASEMAP = {};
for (const c of D.cats) (D.items[c.id] || []).forEach((r, i) => {
  const [t, off, s, mn, mx, x = {}] = r;
  const it = { id: x.id || slug(c.id + '-' + t), c: c.id, t, off, s, mn, mx, o: !!x.o, tip: x.tip || '', per: x.per || null, f: x.f || 1, g: x.g || null, k: x.k || 22, l: x.l || 1.12, ord: i };
  BASE.push(it); BASEMAP[it.id] = it;
});

/* ---------- Durum ---------- */
const DEF = { gelin: '', damat: '', dset: '', dates: { nisan: '', kina: '', dugun: '' }, guests: { nisan: 100, kina: 80, dugun: 300 }, level: 'o', gold: D.goldDefault, opt: false, target: 0 };
const emptyState = () => ({ settings: clone(DEF), items: {}, guests: {}, gifts: {} });
let S = emptyState();

const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const num = (v, lo, hi) => { const n = +v; return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : 0; };
function normSettings(v) {
  v = v && typeof v === 'object' ? v : {};
  const o = clone(DEF);
  o.gelin = str(v.gelin, 40); o.damat = str(v.damat, 40); o.dset = isYmd(v.dset) ? v.dset : '';
  const dt = v.dates && typeof v.dates === 'object' ? v.dates : {};
  for (const k of Object.keys(o.dates)) o.dates[k] = isYmd(dt[k]) ? dt[k] : '';
  const g = v.guests && typeof v.guests === 'object' ? v.guests : {};
  for (const k of Object.keys(o.guests)) if (g[k] !== undefined && g[k] !== null && g[k] !== '' && Number.isFinite(+g[k])) o.guests[k] = Math.round(num(g[k], 0, 100000));
  o.level = LV[v.level] ? v.level : 'o';
  if (+v.gold > 0) o.gold = num(v.gold, 1, 1e7);
  o.opt = v.opt === true;
  o.target = num(v.target, 0, 1e11);
  return o;
}
function normItem(v, id) {
  if (!v || typeof v !== 'object') return null;
  const o = {};
  if (v.d) o.d = 1;
  if (v.sk) o.sk = 1;
  if (+v.a > 0) o.a = num(v.a, 0, 1e11);
  if (+v.p > 0) o.p = num(v.p, 0, 1e11);
  if (typeof v.n === 'string' && v.n) o.n = v.n.slice(0, 2000);
  if (okSide(v.s)) o.s = v.s;
  if (isYmd(v.dd)) o.dd = v.dd;
  if (v.cu && !BASEMAP[id]) {
    o.cu = 1; o.t = str(v.t, 120) || 'Yeni kalem'; o.c = CAT[v.c] ? v.c : 'plan';
    o.off = Math.round(num(v.off, -400, 800)); o.s = okSide(v.s) || 'o';
    o.mn = num(v.mn, 0, 1e11); o.mx = Math.max(o.mn, num(v.mx, 0, 1e11)); if (v.o) o.o = 1; o.ts = num(v.ts, 0, 1e15);
  } else if (!BASEMAP[id]) return null;
  return o;
}
function normGuest(v) {
  if (!v || typeof v !== 'object') return null;
  const ev = v.ev && typeof v.ev === 'object' ? v.ev : {};
  const o = { ad: str(v.ad, 80) || 'İsimsiz', n: Math.max(1, Math.round(num(v.n, 1, 999))), s: okSide(v.s) || 'o', gr: str(v.gr, 30), tel: str(v.tel, 30), ev: {}, r: RSVP[v.r] !== undefined ? v.r : '', ts: num(v.ts, 0, 1e15) };
  for (const e of Object.keys(ev)) { const k = EV_OLD[e] || e; if (ev[e] && GEV.includes(k)) o.ev[k] = 1; }
  return o;
}
function normGift(v) {
  if (!v || typeof v !== 'object') return null;
  return { kim: str(v.kim, 80) || 'İsimsiz', s: okSide(v.s) || 'o', et: GEV.includes(EV_OLD[v.et] || v.et) ? EV_OLD[v.et] || v.et : 'dugun', tur: TUR[v.tur] ? v.tur : 'ceyrek', q: num(v.q, 0, 1e9), not: str(v.not, 200), ts: num(v.ts, 0, 1e15) };
}
const NORM = { items: normItem, guests: normGuest, gifts: normGift };
function norm(d) {
  d = d && typeof d === 'object' ? d : {};
  const o = { settings: normSettings(d.settings), items: {}, guests: {}, gifts: {} };
  for (const col of ['items', 'guests', 'gifts']) {
    const src = d[col] && typeof d[col] === 'object' ? d[col] : {};
    for (const [id, v] of Object.entries(src)) {
      if (!/^[A-Za-z0-9_\-.~:@+]{1,120}$/.test(id)) continue;
      const n = NORM[col](v, id); if (n) o[col][id] = n;
    }
  }
  return o;
}

/* ---------- Model ---------- */
function evDates() {
  const d = S.settings.dates, r = {}, est = {};
  let dug = pd(d.dugun);
  if (!dug) { dug = addD(today0(), 300); while (dug.getDay() !== 6) dug = addD(dug, 1); est.dugun = 1; }
  r.dugun = dug;
  r.kina = pd(d.kina) || (est.kina = 1, addD(dug, -1));
  r.nisan = pd(d.nisan) || (est.nisan = 1, addD(dug, -150));
  r.nikah = r.dugun; r.isteme = r.nisan; /* aynı gün */
  return { d: r, est, sample: !!est.dugun };
}
function rng(it) {
  const st = S.settings;
  if (it.g) { const f = st.gold * (it.k / 24) * it.l; return [it.g[0] * f, it.g[1] * f]; }
  if (it.per) { const n = (+st.guests[it.per] || 0) * it.f; return [it.mn * n, it.mx * n]; }
  return [it.mn, it.mx];
}
function est(it, lvl = S.settings.level) {
  const [mn, mx] = rng(it);
  if (!(mx > 0)) return 0;
  if (lvl === 'e') return nice(mn);
  if (lvl === 'l') return nice(mx);
  return nice(mn > 0 ? Math.sqrt(mn * mx) : mx / 2);
}
const counts = it => !it.skip && (!it.o || S.settings.opt || it.a > 0 || it.p > 0 || it.done);
const planOf = (it, lvl) => it.skip ? 0 : it.a > 0 ? it.a : Math.max(est(it, lvl), it.p);

/* planlamaya başlanan gün: bundan önce süresi dolmuş görevler "gecikmiş" değil "bir an önce" sayılır */
function startDay() {
  const a = pd(S.settings.dset), l = Crypt.lock && +Crypt.lock.at ? new Date(+Crypt.lock.at) : null;
  if (l) l.setHours(0, 0, 0, 0);
  return a && l ? (a > l ? a : l) : a || l || null;
}
function model() {
  const E = evDates(), t0 = today0(), list = [], map = {}, s0 = startDay();
  const push = (b, st, cu) => {
    st = st || {};
    const it = Object.assign({}, b, { cu, side: okSide(st.s) || b.s, done: !!st.d, skip: !!st.sk, a: +st.a || 0, p: +st.p || 0, n: st.n || '', dd: st.dd || '' });
    it.due = (it.dd && pd(it.dd)) || addD(E.d[CAT[it.c].ref], -it.off);
    it.dl = diffD(it.due, t0);
    const open = !it.done && !it.skip;
    it.asap = open && it.dl < 0 && (E.sample || (!it.dd && s0 && it.due < s0));
    it.late = open && it.dl < 0 && !it.asap;
    list.push(it); map[it.id] = it;
  };
  for (const b of BASE) push(b, S.items[b.id], false);
  for (const [id, st] of Object.entries(S.items)) if (st && st.cu && !BASEMAP[id]) {
    push({ id, c: st.c, t: st.t, off: st.off, s: st.s, mn: st.mn, mx: st.mx, o: !!st.o, tip: '', per: null, f: 1, g: null, k: 22, l: 1, ord: 500 }, st, true);
  }
  return { E, t0, list, map };
}
function totals(M, lvl = S.settings.level) {
  const r = { total: 0, paid: 0, agreed: 0, remain: 0, nA: 0, side: { k: 0, e: 0, o: 0 }, sideP: { k: 0, e: 0, o: 0 }, cat: {} };
  for (const it of M.list) {
    if (!counts(it)) continue;
    const v = planOf(it, lvl);
    r.total += v; r.paid += it.p; r.side[it.side] += v; r.sideP[it.side] += it.p;
    if (it.a > 0) { r.agreed += it.a; r.nA++; r.remain += Math.max(0, it.a - it.p); }
    const c = r.cat[it.c] || (r.cat[it.c] = { v: 0, p: 0, a: 0, n: 0 });
    c.v += v; c.p += it.p; c.a += it.a; c.n++;
  }
  return r;
}

/* ---------- Şifreleme ---------- */
const ITER = 300000, CHK = 'dugun-defteri';
const te = new TextEncoder(), td = new TextDecoder();
function b64(buf) { const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const isB = v => v && typeof v === 'object' && typeof v.iv === 'string' && typeof v.ct === 'string';
const validLock = l => !!(l && typeof l === 'object' && typeof l.salt === 'string' && typeof l.iv === 'string' && typeof l.w === 'string' && isB(l.chk));

const Crypt = {
  ok: !!(window.crypto && crypto.subtle && crypto.getRandomValues),
  dek: null, raw: null, lock: null,
  async kek(pw, salt, it) {
    const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: Math.min(2e6, Math.max(1e5, +it || ITER)), hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  },
  importRaw: raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']),
  async useRaw(raw) { this.raw = new Uint8Array(raw); this.dek = await this.importRaw(this.raw); },
  async wrap(pw, raw) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const kek = await this.kek(pw, salt, ITER);
    const w = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, raw);
    return { v: 1, salt: b64(salt), it: ITER, iv: b64(iv), w: b64(w) };
  },
  /* şifreden ana anahtarı çöz; başarısızsa null */
  async unwrap(lock, pw) {
    try {
      const kek = await this.kek(pw, unb64(lock.salt), lock.it);
      const raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(lock.iv) }, kek, unb64(lock.w)));
      const key = await this.importRaw(raw);
      if (await this.unsealWith(key, lock.chk) !== CHK) return null;
      return { raw, key };
    } catch (e) { return null; }
  },
  async create(pw) {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    await this.useRaw(raw);
    const lock = await this.wrap(pw, raw);
    lock.chk = await this.seal(CHK); lock.at = Date.now();
    this.lock = lock; return lock;
  },
  async open(lock, pw) {
    const r = await this.unwrap(lock, pw);
    if (!r) return false;
    this.raw = r.raw; this.dek = r.key; this.lock = lock; return true;
  },
  async openRaw(lock, raw) {
    try { const key = await this.importRaw(raw); if (await this.unsealWith(key, lock.chk) !== CHK) return false; this.raw = new Uint8Array(raw); this.dek = key; this.lock = lock; return true; } catch (e) { return false; }
  },
  async seal(v) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = te.encode(JSON.stringify(v));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.dek, data);
    return { iv: b64(iv), ct: b64(ct) };
  },
  async unsealWith(key, b) { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(b.iv) }, key, unb64(b.ct)); return JSON.parse(td.decode(pt)); },
  unseal(b) { return this.unsealWith(this.dek, b); },
  forget() { if (this.raw) this.raw.fill(0); this.dek = null; this.raw = null; }
};

/* "Bu cihazda açık kalsın": ana anahtar bu tarayıcıda saklanır */
const Keep = {
  K: 'dugun-defteri-key',
  ok: (() => { try { const k = '__dd'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } })(),
  get() { try { const v = localStorage.getItem(this.K); return v ? unb64(v) : null; } catch (e) { return null; } },
  set(raw) { try { localStorage.setItem(this.K, b64(raw)); } catch (e) { /* yok */ } },
  clear() { try { localStorage.removeItem(this.K); } catch (e) { /* yok */ } },
  on() { try { return !!localStorage.getItem(this.K); } catch (e) { return false; } }
};

/* ---------- Kayıt ---------- */
const LKEY = 'dugun-defteri-v1';
const Store = {
  lock: null, lsOK: Keep.ok, localData: null,
  put() { this.saveLocalSoon(); },
  initLocal() {
    try {
      const raw = localStorage.getItem(LKEY); this.lsOK = true;
      const o = raw ? JSON.parse(raw) : null;
      if (o && validLock(o.lock)) { this.lock = o.lock; this.localData = isB(o.data) ? o.data : null; }
    } catch (e) { this.lsOK = false; }
    afterLock();
  },
  saveLocalSoon() { clearTimeout(this.lt); this.lt = setTimeout(() => this.saveLocalNow(), 300); },
  saveLocalNow() {
    clearTimeout(this.lt);
    this.lp = (this.lp || Promise.resolve()).then(async () => {
      if (!Crypt.dek) return;
      const data = await Crypt.seal(S);
      this.localData = data;
      if (!this.lsOK) return;
      try { localStorage.setItem(LKEY, JSON.stringify({ v: 1, lock: Crypt.lock, data })); }
      catch (e) { conn('Tarayıcı kaydı başarısız oldu (depolama dolu ya da kapalı). Yedeği indirip saklayın.'); }
    }).catch(() => {});
    return this.lp;
  },
  async saveLock(lock) {
    Crypt.lock = lock; this.lock = lock;
    await this.saveLocalNow();
  },
  wipe() {
    cancelDeb(); clearTimeout(this.lt); Keep.clear();
    try { localStorage.removeItem(LKEY); } catch (e) { /* yok */ }
    this.lock = null; this.localData = null;
    return true;
  }
};

/* yazma beklemeleri (hızlı yazarken her tuşta şifrelemesin) */
const deb = new Map();
const dkey = (col, id) => col === 'settings' ? 'settings' : col + '/' + id;
function putSoon(col, id, ms = 600) {
  const k = dkey(col, id);
  clearTimeout(deb.get(k) && deb.get(k).t);
  const fire = () => { deb.delete(k); Store.put(); };
  if (ms <= 0) { deb.delete(k); fire(); return; }
  deb.set(k, { t: setTimeout(fire, ms), fire });
}
function flushDeb() { for (const [k, v] of [...deb]) { clearTimeout(v.t); deb.delete(k); v.fire(); } }
function cancelDeb() { for (const v of deb.values()) clearTimeout(v.t); deb.clear(); }

/* ---------- Uygulama durumu ---------- */
const App = {
  unlocked: false, started: false, gateMode: '', triedKey: false,
  view: 'liste', open: new Set(), groupIds: {}, fx: new Set(), fsig: '',
  ui: { fcat: 'all', fst: 'all', fside: 'all', fgrp: 'cat', folded: {}, gside: 'all', introSkip: false, lastEt: 'dugun', lastS: 'k', lastTS: 'k' }
};
const UIKEY = 'dugun-defteri-ui';
try { const u = JSON.parse(localStorage.getItem(UIKEY) || 'null'); if (u && typeof u === 'object') Object.assign(App.ui, u, { folded: u.folded && typeof u.folded === 'object' ? u.folded : {} }); } catch (e) { /* yok */ }
if (App.ui.fcat !== 'all' && !CAT[App.ui.fcat]) App.ui.fcat = 'all';
if (!GEV.includes(App.ui.lastEt)) App.ui.lastEt = 'dugun';
if (!okSide(App.ui.lastS)) App.ui.lastS = 'k';
if (!okSide(App.ui.lastTS)) App.ui.lastTS = 'k';
const saveUI = () => { try { localStorage.setItem(UIKEY, JSON.stringify(App.ui)); } catch (e) { /* yok */ } };

function conn(msg, btn) {
  const c = $('#conn');
  if (!msg) { c.hidden = true; c.innerHTML = ''; return; }
  c.innerHTML = `<span>${esc(msg)}</span>${btn ? `<button type="button" class="btn ghost small" data-act="${esc(btn.act)}">${esc(btn.t)}</button>` : ''}`;
  c.hidden = false;
}
function toast(msg, undo) {
  const t = $('#toast');
  clearTimeout(App.tt);
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Geri al</button>' : ''}`;
  t.hidden = false;
  if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
  App.tt = setTimeout(() => { t.hidden = true; }, undo ? 7000 : 3500);
}

/* ---------- Kilit ekranı ---------- */
function gate(mode, o = {}) {
  App.gateMode = mode;
  document.body.classList.add('gated');
  let g = $('#gate');
  if (!g) { g = document.createElement('div'); g.id = 'gate'; g.className = 'gate'; document.body.prepend(g); }
  const rem = Keep.ok ? '<label class="check"><input type="checkbox" name="rem"> Bu cihazda açık kalsın</label>' : '';
  const show = '<label class="check"><input type="checkbox" data-gact="show"> Şifreyi göster</label>';
  const msg = o.msg ? `<p class="gmsg" role="status">${esc(o.msg)}</p>` : '';
  let h = '';
  switch (mode) {
    case 'loading':
      h = `<p class="gsub" role="status">${esc(o.msg || 'Defter açılıyor…')}</p>`; break;
    case 'nocrypto':
      h = '<h2>Bu tarayıcı şifrelemeyi desteklemiyor</h2><p class="gsub">Defter verilerinizi şifreleyerek sakladığı için güncel bir tarayıcı (Chrome, Safari, Firefox, Edge) ve güvenli bağlantı (https) gerekiyor.</p>'; break;
    case 'error':
      h = `<h2>Defter açılamadı</h2><p class="gsub">Kayıtlar okunamadı. Sayfayı yenileyip yeniden deneyin.</p><button type="button" class="btn" data-gact="reload">Yeniden dene</button>`; break;
    case 'setup':
      h = `<h2>Defterinize şifre koyun</h2>${msg}
        <p class="gsub">Listeniz, tutarlarınız, davetlileriniz ve takı kayıtlarınız bu şifreyle <b>şifrelenerek</b> saklanır. Şifreyi bilmeyen kimse içeriği okuyamaz.</p>
        <form class="gform" data-gform="setup" autocomplete="on">
          <input type="text" name="username" autocomplete="username" value="Düğün Defteri" class="sr" tabindex="-1" aria-hidden="true">
          <label>Şifre (en az 6 karakter)<input type="password" name="pw" autocomplete="new-password" minlength="6" required></label>
          <label>Şifre tekrar<input type="password" name="pw2" autocomplete="new-password" required></label>
          <div class="gchk">${show}${rem}</div>
          <p class="gerr" role="alert"></p>
          <button class="btn" type="submit">Şifreyi oluştur ve başla</button>
        </form>
        <p class="hint">Şifreyi unutursanız veriler <b>kurtarılamaz</b>; güvenli bir yere not edin.</p>`; break;
    case 'unlock':
      h = `<h2>Defter kilitli</h2>${msg}
        <form class="gform" data-gform="unlock" autocomplete="on">
          <input type="text" name="username" autocomplete="username" value="Düğün Defteri" class="sr" tabindex="-1" aria-hidden="true">
          <label>Şifre<input type="password" name="pw" autocomplete="current-password" required></label>
          <div class="gchk">${show}${rem}</div>
          <p class="gerr" role="alert"></p>
          <button class="btn" type="submit">Defteri aç</button>
        </form>
        <button type="button" class="linkbtn" data-gact="forgot">Şifremi unuttum</button>`; break;
    case 'forgot':
      h = `<h2>Şifrenizi mi unuttunuz?</h2>
        <p class="gsub">Veriler şifrenizle şifrelendiği için şifre olmadan <b>hiç kimse</b> (biz dahil) onları açamaz. Bir yedek dosyanız varsa yeni defter açtıktan sonra eski şifresiyle yükleyebilirsiniz.</p>
        <p class="gsub">Tek seçenek defteri tamamen silip yeni şifreyle baştan başlamak.</p>
        <form class="gform" data-gform="wipe">
          <label class="check"><input type="checkbox" name="sure" required> Anladım, bu tarayıcıdaki tüm kayıtlar kalıcı olarak silinecek</label>
          <p class="gerr" role="alert"></p>
          <div class="btnrow"><button type="button" class="btn ghost" data-gact="back">Geri dön</button><button class="btn warn" type="submit">Her şeyi sil ve yeniden başla</button></div>
        </form>`; break;
  }
  g.innerHTML = `<div class="gatecard" role="dialog" aria-modal="true" aria-labelledby="gT">${RINGS}<p class="gbrand" id="gT">Düğün Defteri</p>${h}</div>`;
  const f = g.querySelector('input[type=password]');
  if (f) setTimeout(() => f.focus(), 30);
}
const gerr = (f, m) => { const e = f.querySelector('.gerr'); if (e) e.textContent = m; };
function gbusy(f, on, label) {
  const b = f.querySelector('[type=submit]');
  if (!b) return;
  if (on) { b.dataset.t = b.textContent; b.textContent = label || 'Bekleyin…'; b.disabled = true; }
  else { b.textContent = b.dataset.t || b.textContent; b.disabled = false; }
}

async function afterLock() {
  const lock = Store.lock;
  if (!lock) return gate('setup');
  const raw = Keep.get();
  if (raw && !App.triedKey) {
    App.triedKey = true;
    gate('loading');
    if (await Crypt.openRaw(lock, raw)) return unlocked(false);
    Keep.clear();
  }
  gate('unlock');
}

async function unlocked(fresh) {
  App.unlocked = true;
  S = emptyState();
  if (!fresh && Store.localData) { try { S = norm(await Crypt.unseal(Store.localData)); } catch (e) { conn('Kayıtlı veriler okunamadı.'); } }
  if (!App.unlocked) return;
  start();
}

async function lockNow(o = {}) {
  if (!App.unlocked) return;
  flushDeb(); await Store.saveLocalNow();
  if (!o.keepKey) Keep.clear();
  Crypt.forget();
  App.unlocked = false; App.started = false; App.triedKey = true; App.open.clear();
  S = emptyState();
  const d = $('#dlg'); if (d.open) d.close();
  clearDOM();
  conn('');
  gate(Store.lock ? 'unlock' : 'setup', { msg: o.msg });
}
function clearDOM() {
  ['#list', '#budget', '#gList', '#tList', '#gSum', '#tSum', '#summary', '#listInfo', '#fchips'].forEach(s => { const e = $(s); if (e) e.innerHTML = ''; });
  $$('#v-ayarlar input, #v-butce input, #q, #gq').forEach(i => { if (i.type === 'checkbox') i.checked = false; else if (i.type !== 'file') i.value = ''; });
}

async function submitGate(f) {
  const kind = f.dataset.gform;
  if (kind === 'setup') {
    const pw = f.pw.value, pw2 = f.pw2.value;
    if (pw.length < 6) return gerr(f, 'Şifre en az 6 karakter olmalı.');
    if (pw !== pw2) return gerr(f, 'İki şifre birbirini tutmuyor.');
    gerr(f, ''); gbusy(f, true, 'Şifreleniyor…');
    try {
      const lock = await Crypt.create(pw);
      Store.lock = lock;
      if (f.rem && f.rem.checked) Keep.set(Crypt.raw);
      S = emptyState(); await Store.saveLocalNow();
      await unlocked(true);
      toast('Defteriniz hazır ve şifreli.');
    } catch (e) {
      Crypt.forget(); gbusy(f, false);
      gerr(f, 'Şifre oluşturulamadı; sayfayı yenileyip tekrar deneyin.');
    }
  } else if (kind === 'unlock') {
    const pw = f.pw.value;
    if (!pw) return;
    gerr(f, ''); gbusy(f, true, 'Açılıyor…');
    const ok = await Crypt.open(Store.lock, pw);
    if (!ok) { gbusy(f, false); gerr(f, 'Şifre yanlış.'); f.pw.select(); return; }
    if (f.rem && f.rem.checked) Keep.set(Crypt.raw);
    await unlocked(false);
  } else if (kind === 'wipe') {
    if (!f.sure.checked) return;
    Store.wipe(); App.triedKey = true;
    gate('setup', { msg: 'Defter silindi. Yeni bir şifre belirleyin.' });
  }
}

/* ---------- Başlat ---------- */
async function boot() {
  initStatic();
  bindGate();
  if (!Crypt.ok) return gate('nocrypto');
  Store.initLocal();
}

let bound = false;
function start() {
  App.started = true;
  document.body.classList.remove('gated');
  const g = $('#gate'); if (g) g.remove();
  if (!bound) { bound = true; bindApp(); }
  if (!Store.lsOK) conn('Bu tarayıcı kalıcı kayda izin vermiyor; sayfayı kapatınca değişiklikler kaybolur. Ayarlar\'dan yedek indirin.');
  setView((location.hash || '').slice(1) || App.view, true);
}

/* ---------- Görünümler ---------- */
const VIEWS = ['liste', 'butce', 'davetli', 'taki', 'rehber', 'ayarlar'];
function setView(v, initial) {
  if (!VIEWS.includes(v)) v = 'liste';
  App.view = v;
  $$('.view').forEach(s => { s.hidden = s.id !== 'v-' + v; });
  const nv = v === 'rehber' ? 'ayarlar' : v;
  $$('#tabs a').forEach(a => { if (a.dataset.v === nv) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  renderAll();
  if (App.jump) {
    const el = document.getElementById('it-' + App.jump); App.jump = null;
    if (el) { el.scrollIntoView({ block: 'center' }); el.querySelector('.ib').focus({ preventScroll: true }); }
    return;
  }
  if (App.toList) { App.toList = false; toListTop(); return; }
  if (!initial) window.scrollTo(0, 0);
}
function toListTop() {
  const t = $('#ltools'); if (!t) return;
  const y = t.getBoundingClientRect().top + window.scrollY - 12;
  if (Math.abs(window.scrollY - y) > 4) window.scrollTo(0, y);
}
function go(v) { if (location.hash !== '#' + v) location.hash = v; else setView(v); }
function reveal(id) { App.jump = id; if (App.view !== 'liste') go('liste'); else setView('liste', true); }

function renderAll() {
  if (!App.started) return;
  const a = document.activeElement;
  const fid = a && a.id;
  const li = a && a.closest && a.closest('.it');
  const act = a && a.dataset && a.dataset.act;
  const M = model();
  if (App.view === 'liste') { renderSummary(M); renderList(M); }
  else if (App.view === 'butce') renderBudget(M);
  else if (App.view === 'davetli') renderGuests();
  else if (App.view === 'taki') renderGifts();
  else if (App.view === 'ayarlar') renderSettings(M);
  if (a && !document.contains(a)) {
    let t = fid && document.getElementById(fid);
    if (!t && li) { const nl = document.getElementById(li.id); t = nl && (act ? nl.querySelector(`[data-act="${act}"]`) : nl.querySelector('.ib')); }
    if (t) t.focus({ preventScroll: true });
  }
}

/* ----- Özet kartı ----- */
const fDM = d => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
function renderSummary(M) {
  const box = $('#summary'); if (!box) return;
  const st = S.settings, E = M.E, t0 = M.t0;
  const act = M.list.filter(i => !i.skip), dn = act.filter(i => i.done).length;
  const pct = act.length ? Math.round(dn / act.length * 100) : 0;
  if (E.sample && !App.ui.introSkip) {
    if (box.querySelector('.intro') && box.contains(document.activeElement)) return;
    box.innerHTML = `<div class="card intro">
      <h2>Hoş geldiniz</h2>
      <p class="hint">Önce düğün tarihinizi girin; listedeki ${act.length} görevin her biri bu tarihe göre zamanlanır.</p>
      <label>Düğün tarihi<input type="date" id="i-dugun"></label>
      <div class="two"><label>Gelin<input id="i-gelin" value="${esc(st.gelin)}" autocomplete="off" placeholder="Ad"></label><label>Damat<input id="i-damat" value="${esc(st.damat)}" autocomplete="off" placeholder="Ad"></label></div>
      <button type="button" class="linkbtn" data-act="introskip">Tarih henüz belli değil, şimdilik geç</button>
    </div>`;
    return;
  }
  const late = act.filter(i => i.late).length, asap = act.filter(i => i.asap).length;
  const week = E.sample ? 0 : act.filter(i => !i.done && i.dl >= 0 && i.dl <= 7).length;
  const names = st.gelin || st.damat ? `${st.gelin || 'Gelin'} & ${st.damat || 'Damat'}` : '';
  const dd = diffD(E.d.dugun, t0);
  let cd;
  if (E.sample) cd = '<p class="cd small">Düğün tarihi henüz belli değil</p><button type="button" class="setdate" data-go="ayarlar">Tarihi gir</button>';
  else if (dd > 0) cd = `<p class="cd"><b>${NF.format(dd)}</b> gün kaldı</p><p class="cdate">${esc(fDateW(E.d.dugun))}</p>`;
  else if (dd === 0) cd = '<p class="cd"><b>Bugün</b> düğün günü!</p>';
  else cd = `<p class="cd">Evliliğinizin <b>${NF.format(-dd + 1)}.</b> günü</p>`;
  const stops = D.events.map(e => ({ e, d: E.d[e.id], est: !!E.est[e.id] })).sort((a, b) => a.d - b.d || a.e.i - b.e.i);
  const nextI = E.sample ? -1 : stops.findIndex(x => x.d >= t0);
  const evs = stops.map((x, i) => `<li class="${!E.sample && x.d < t0 ? 'past' : i === nextI ? 'next' : ''}"><button type="button" data-ev="${x.e.id}" aria-label="${esc(x.e.t)}${E.sample ? '' : ': ' + esc(fDate(x.d)) + (x.est ? ' (tahmini)' : '')} görevlerini göster"><b>${esc(x.e.s)}</b><small>${E.sample ? '–' : (x.est ? '≈' : '') + esc(fDM(x.d))}</small></button></li>`).join('');
  const al = [];
  if (late) al.push(`<button type="button" class="alert late" data-act="showlate">${late} görevin zamanı geçti</button>`);
  if (asap && !E.sample) al.push(`<button type="button" class="alert" data-act="showasap">${asap} görev bir an önce yapılmalı</button>`);
  if (week) al.push(`<button type="button" class="alert" data-act="showweek">Bu hafta ${week} görev var</button>`);
  box.innerHTML = `<div class="sum">
    ${names ? `<p class="names">${esc(names)}</p>` : ''}${cd}
    <div class="prog"><span>${dn} / ${act.length} görev tamamlandı</span><b>%${pct}</b></div>
    <div class="ribbon" role="img" aria-label="Yüzde ${pct}"><i style="width:${pct}%"></i></div>
    <ol class="evrow">${evs}</ol>
    ${al.length ? `<div class="alerts">${al.join('')}</div>` : ''}
  </div>`;
}

/* ----- Yapılacaklar ----- */
function isFolded(key) {
  const f = App.ui.folded;
  if (key in f) return !!f[key];
  if (key.startsWith('c:')) return key !== 'c:plan';
  return key === 't:h' || key === 't:y' || key === 't:done';
}
const bucket = it => it.done || it.skip ? 'done' : it.late ? 'late' : it.asap ? 'now' : it.dl <= 7 ? 'w' : it.dl <= 30 ? 'm' : it.dl <= 90 ? 'q' : it.dl <= 180 ? 'h' : 'y';

function filtered(M) {
  const u = App.ui, q = lower($('#q').value.trim());
  return M.list.filter(it => {
    if (u.fcat !== 'all' && it.c !== u.fcat) return false;
    if (u.fside !== 'all' && it.side !== u.fside) return false;
    switch (u.fst) {
      case 'todo': if (it.done || it.skip) return false; break;
      case 'late': if (!it.late) return false; break;
      case 'money': if (it.skip || it.a > 0 || !(rng(it)[1] > 0)) return false; break;
      case 'done': if (!it.done) return false; break;
      case 'skip': if (!it.skip) return false; break;
      case 'opt': if (!it.o) return false; break;
    }
    if (q && !lower(it.t + ' ' + it.tip + ' ' + it.n + ' ' + CAT[it.c].t).includes(q)) return false;
    return true;
  }).sort((a, b) => a.due - b.due || a.ord - b.ord || a.t.localeCompare(b.t, 'tr'));
}

const FST = [['all', 'Tümü'], ['todo', 'Yapılacaklar'], ['late', 'Zamanı geçenler'], ['done', 'Tamamlananlar'], ['money', 'Tutarı girilmemiş'], ['opt', 'Opsiyoneller'], ['skip', 'Gerek yok dediklerim']];
const FSTL = Object.fromEntries(FST);
function activeFilters() {
  const u = App.ui, a = [];
  if (u.fst !== 'all') a.push(['fst', FSTL[u.fst]]);
  if (u.fside !== 'all') a.push(['fside', SIDE[u.fside]]);
  if (u.fcat !== 'all') a.push(['fcat', CAT[u.fcat].t]);
  return a;
}
function renderList(M) {
  const u = App.ui;
  segSet('#fgrp', u.fgrp);
  const q = $('#q').value.trim();
  const af = activeFilters(), auto = !!(q || af.length);
  const sig = [q, u.fst, u.fside, u.fcat, u.fgrp].join('|');
  if (sig !== App.fsig) { App.fsig = sig; App.fx.clear(); }
  $('#fcount').textContent = af.length; $('#fcount').hidden = !af.length;
  $('#fchips').innerHTML = af.map(([k, t]) => `<button type="button" class="fchip" data-act="unf" data-k="${k}" aria-label="Filtreyi kaldır: ${esc(t)}">${esc(t)}<span aria-hidden="true">×</span></button>`).join('') + (af.length > 1 ? '<button type="button" class="linkbtn" data-act="clearf">Hepsini kaldır</button>' : '');
  const list = filtered(M);
  const groups = [];
  if (u.fgrp === 'cat') {
    const by = {}; list.forEach(it => (by[it.c] = by[it.c] || []).push(it));
    D.cats.forEach(c => { if (by[c.id]) groups.push({ key: 'c:' + c.id, title: c.t, list: by[c.id], c: c.id }); });
  } else {
    const by = {}; list.forEach(it => { const b = bucket(it); (by[b] = by[b] || []).push(it); });
    TB.forEach(([k, t]) => { if (by[k]) groups.push({ key: 't:' + k, title: t, list: by[k] }); });
  }
  App.groupIds = {};
  const timeMode = u.fgrp === 'time';
  const html = groups.map(g => {
    App.groupIds[g.key] = g.list.map(i => i.id);
    const folded = auto ? App.fx.has(g.key) : isFolded(g.key);
    return `<section class="grp${folded ? ' folded' : ''}" data-g="${esc(g.key)}" data-t="${esc(g.title)}">
      <button type="button" class="gh" aria-expanded="${!folded}">${groupHead(g.title, g.list)}</button>
      ${folded ? '' : `<ul class="list">${g.list.map(it => rowHTML(it, timeMode)).join('')}</ul>`}
      ${g.c && !folded ? `<button type="button" class="gadd" data-act="addto" data-c="${g.c}">+ ${esc(CAT[g.c].t)} bölümüne kalem ekle</button>` : ''}
    </section>`;
  }).join('');
  $('#list').innerHTML = html || `<div class="empty"><p>Bu aramaya ya da filtreye uyan görev yok.</p><button type="button" class="btn ghost small" data-act="clearf">Filtreleri temizle</button></div>`;
  $('#listInfo').textContent = `${NF.format(list.length)} görev`;
}
function groupHead(title, list) {
  const act = list.filter(i => !i.skip);
  const dn = act.filter(i => i.done).length, lt = act.filter(i => i.late).length;
  const sum = list.reduce((s, i) => s + (counts(i) ? planOf(i) : 0), 0);
  const pct = act.length ? Math.round(dn / act.length * 100) : 0;
  return `<span class="gt">${esc(title)}</span><span class="ge">${sum ? '~' + shortTL(sum) : ''}</span><span class="gm"><span>${dn}/${act.length} tamam${lt ? ` · <span class="lt">${lt} gecikti</span>` : ''}</span><span class="ribbon"><i style="width:${pct}%"></i></span></span>`;
}
function whenLabel(it) {
  if (it.done) return '';
  if (it.skip) return 'Gerek yok';
  const d = it.dl;
  if (it.asap) return 'Bir an önce';
  if (d < 0) return `${esc(fDateS(it.due))} · ${-d} gün geçti`;
  if (d === 0) return 'Bugün';
  if (d === 1) return 'Yarın';
  if (d <= 30) return `${esc(fDateS(it.due))} · ${d} gün`;
  return esc(fDateS(it.due));
}
function sumHTML(it, showCat) {
  const [mn, mx] = rng(it);
  let am = '';
  if (it.a > 0) am = `<b>${tl(it.a)}</b><small>${it.p >= it.a ? 'ödendi' : it.p > 0 ? 'ödenen ' + shortTL(it.p) : 'anlaşıldı'}</small>`;
  else if (it.p > 0) am = `<b>${tl(it.p)}</b><small>ödendi</small>`;
  else if (mx > 0) am = `${rangeTL(mn, mx)}<small>tahmini</small>`;
  const meta = [`<span class="tag ${it.side}">${SIDE_S[it.side]}</span>`];
  const w = whenLabel(it); if (w) meta.push(`<span class="when">${w}</span>`);
  if (showCat) meta.push(`<span>${esc(CAT[it.c].t)}</span>`);
  if (it.o) meta.push('<span>opsiyonel</span>');
  if (it.n) meta.push('<span>· not var</span>');
  return `<span class="tt">${esc(it.t)}</span><span class="am">${am}</span><span class="mt">${meta.join('')}</span>`;
}
function rowHTML(it, showCat) {
  const open = App.open.has(it.id), id = esc(it.id);
  return `<li class="it${it.done ? ' done' : ''}${it.skip ? ' skip' : ''}${it.late ? ' late' : ''}${it.asap ? ' asap' : ''}${open ? ' open' : ''}" id="it-${id}" data-id="${id}">
    <div class="row"><button type="button" class="ck" data-act="toggle" aria-pressed="${it.done}" aria-label="Tamamlandı: ${esc(it.t)}"><span>${CHECK}</span></button><button type="button" class="ib" data-act="open" aria-expanded="${open}">${sumHTML(it, showCat)}</button></div>
    ${open ? detailHTML(it) : ''}</li>`;
}
function detailHTML(it) {
  const st = S.settings, id = esc(it.id), [mn, mx] = rng(it);
  let calc = '';
  if (it.per) calc = `Kişi başı ${rangeTL(it.mn, it.mx)} × ${NF.format(st.guests[it.per])} ${esc(lower(EV[it.per].s))} davetlisi${it.f !== 1 ? ' × ' + NF2.format(it.f) : ''} = ${rangeTL(mn, mx)}`;
  else if (it.g) calc = `${NF2.format(it.g[0])}–${NF2.format(it.g[1])} gr × ${it.k} ayar × gram ${tl(st.gold)}${it.l > 1 ? ' + işçilik' : ''} = ${rangeTL(mn, mx)}`;
  else if (mx > 0) calc = `Piyasa aralığı ${rangeTL(mn, mx)}`;
  if (mx > 0) calc += ` · ${LV[st.level]} seviyede ~${tl(est(it))}`;
  const sides = ['k', 'e', 'o'].map(s => `<button type="button" data-v="${s}" aria-pressed="${it.side === s}">${SIDE_S[s]}</button>`).join('');
  return `<div class="dt">
    ${it.tip ? `<p class="tip">${esc(it.tip)}</p>` : ''}
    ${calc ? `<p class="calc">${calc}</p>` : ''}
    ${it.cu ? `<label>Başlık<input id="f-${id}-t" data-f="t" value="${esc(it.t)}" maxlength="120" autocomplete="off"></label>` : ''}
    <div class="two">
      <label>Anlaştığınız tutar (₺)<input id="f-${id}-a" data-f="a" inputmode="numeric" autocomplete="off" value="${it.a ? NF.format(it.a) : ''}" placeholder="${mx > 0 ? 'örn. ' + NF.format(est(it)) : 'Varsa'}"></label>
      <label>Ödediğiniz (₺)<input id="f-${id}-p" data-f="p" inputmode="numeric" autocomplete="off" value="${it.p ? NF.format(it.p) : ''}" placeholder="0"></label>
      <label>Son tarih${it.dd ? ' (elle)' : ''}<input id="f-${id}-dd" data-f="dd" type="date" value="${ymd(it.due)}"></label>
      ${it.cu ? `<label>Tahmini tutar (₺)<input id="f-${id}-mx" data-f="mx" inputmode="numeric" autocomplete="off" value="${it.mx ? NF.format(it.mx) : ''}"></label>` : ''}
    </div>
    <label>Not (firma, telefon, kapora…)<textarea id="f-${id}-n" data-f="n" rows="2" maxlength="2000">${esc(it.n)}</textarea></label>
    <div class="side">Kim karşılıyor<div class="seg" role="group" aria-label="Kim karşılıyor" data-side-of="${id}">${sides}</div></div>
    <div class="acts">
      <button type="button" class="btn ghost small" data-act="skip">${it.skip ? 'Listeye geri al' : 'Bize gerekmiyor'}</button>
      ${it.dd ? '<button type="button" class="btn ghost small" data-act="resetdd">Tarihi otomatiğe al</button>' : ''}
      ${it.cu ? '<button type="button" class="btn ghost small" data-act="delitem">Kalemi sil</button>' : ''}
    </div>
  </div>`;
}

function patchItem(id, patch, how = {}) {
  const base = BASEMAP[id];
  const cur = Object.assign({}, S.items[id] || {}, patch);
  const keepCu = ['cu', 't', 'c', 'off', 's', 'mn', 'mx', 'ts'];
  for (const k of Object.keys(cur)) {
    const v = cur[k];
    if (v === '' || v === 0 || v === false || v == null) { if (!(cur.cu && keepCu.includes(k))) delete cur[k]; }
  }
  if (base && cur.s === base.s) delete cur.s;
  if (Object.keys(cur).length) S.items[id] = cur; else delete S.items[id];
  putSoon('items', id, how.ms == null ? 600 : how.ms);
  if (how.soft) softItem(id);
  else if (how.row) rerow(id, how.focus);
  else renderAll();
}
function softItem(id) {
  const M = model(), it = M.map[id], li = document.getElementById('it-' + id);
  if (li && it) {
    li.classList.toggle('done', it.done); li.classList.toggle('skip', it.skip); li.classList.toggle('late', it.late); li.classList.toggle('asap', it.asap);
    li.querySelector('.ib').innerHTML = sumHTML(it, App.ui.fgrp === 'time');
    const calc = li.querySelector('.calc');
    if (calc && it.cu) { const [mn, mx] = rng(it); calc.textContent = mx > 0 ? `Piyasa aralığı ${rangeTL(mn, mx)}` : ''; }
    updGroupHead(li, M);
  }
  renderSummary(M);
}
function rerow(id, focusSel) {
  const li = document.getElementById('it-' + id);
  if (!li) return renderAll();
  const M = model(), it = M.map[id];
  if (!it) { const g = li.closest('.grp'); li.remove(); if (g) updGroupHead(g, M); renderSummary(M); return; }
  const tmp = document.createElement('ul');
  tmp.innerHTML = rowHTML(it, App.ui.fgrp === 'time');
  const nl = tmp.firstElementChild;
  li.replaceWith(nl);
  updGroupHead(nl, M); renderSummary(M);
  if (focusSel) { const f = nl.querySelector(focusSel); if (f) f.focus(); }
}
function updGroupHead(el, M) {
  const g = el.closest ? el.closest('.grp') : null;
  if (!g) return;
  const list = (App.groupIds[g.dataset.g] || []).map(i => M.map[i]).filter(Boolean);
  g.querySelector('.gh').innerHTML = groupHead(g.dataset.t, list);
}

/* ----- Bütçe ----- */
function renderBudget(M) {
  const st = S.settings;
  setVal('#s-gdugun', NF.format(st.guests.dugun)); setVal('#s-gnisan', NF.format(st.guests.nisan)); setVal('#s-gkina', NF.format(st.guests.kina));
  setVal('#s-gold', NF.format(st.gold)); setVal('#s-target', st.target ? NF.format(st.target) : '');
  $('#s-opt').checked = st.opt;
  $('#goldHint').textContent = `${D.priceDate} itibarıyla gram altın ~6.211 ₺ idi; güncel fiyatı girin. Ekonomik seviye piyasa fiyatlarının alt ucunu, Lüks üst ucunu alır.`;
  const T = totals(M), TL = { e: totals(M, 'e').total, o: totals(M, 'o').total, l: totals(M, 'l').total };

  let h = `<div class="card bsum">
    <span class="lbl">Tahmini toplam masraf</span>
    <b class="big">${tl(T.total)}</b>
    <div class="seg wide lv" id="blevel" role="group" aria-label="Bütçe seviyesi">${['e', 'o', 'l'].map(l => `<button type="button" data-v="${l}" aria-pressed="${l === st.level}">${LV[l]}<small>${shortTL(TL[l])}</small></button>`).join('')}</div>
    <div class="trio"><div><span>Anlaşılan</span><b>${shortTL(T.agreed)}</b></div><div><span>Ödenen</span><b>${shortTL(T.paid)}</b></div><div><span>Kalan ödeme</span><b>${shortTL(T.remain)}</b></div></div>`;
  if (st.target > 0) {
    const p = T.total / st.target * 100;
    h += `<div class="target"><p>Hedefiniz ${tl(st.target)} · ${p > 100 ? `<b class="lt">${shortTL(T.total - st.target)} aşıyor</b>` : `${shortTL(st.target - T.total)} pay kalıyor`}</p><div class="ribbon${p > 100 ? ' over' : ''}" role="img" aria-label="Hedefin yüzde ${Math.round(p)}'i"><i style="width:${Math.min(100, p).toFixed(1)}%"></i></div></div>`;
  }
  h += `<p class="hint">${NF.format(st.guests.dugun)} kişilik düğün, ${NF.format(st.guests.nisan)} kişilik nişan, ${NF.format(st.guests.kina)} kişilik kına ve gram altın ${tl(st.gold)} ile hesaplandı${st.opt ? ' (opsiyoneller dahil)' : ''}. <button type="button" class="linkbtn" data-act="bset">Değiştir</button></p></div>`;

  const tot = T.total || 1;
  h += `<h3>Kim ne kadar karşılıyor</h3><div class="card bblock">
    <div class="stackbar" role="img" aria-label="Kız tarafı yüzde ${Math.round(T.side.k / tot * 100)}, erkek tarafı yüzde ${Math.round(T.side.e / tot * 100)}, ortak yüzde ${Math.round(T.side.o / tot * 100)}">${['k', 'e', 'o'].map(x => `<i style="width:${(T.side[x] / tot * 100).toFixed(2)}%;background:var(--${x})"></i>`).join('')}</div>
    <ul class="legend2">${['k', 'e', 'o'].map(x => `<li><i class="dot ${x}"></i><span>${SIDE[x]}${T.sideP[x] ? ` <small class="hint">· ödenen ${shortTL(T.sideP[x])}</small>` : ''}</span><b>${shortTL(T.side[x])}</b><small>%${Math.round(T.side[x] / tot * 100)}</small></li>`).join('')}</ul>
    <p class="hint" style="margin:0">Geleneksel dağılıma göre. Bir kalemin tarafını görevin içinden değiştirebilirsiniz.</p></div>`;

  const cats = D.cats.map(c => ({ c, v: (T.cat[c.id] || {}).v || 0, p: (T.cat[c.id] || {}).p || 0 })).filter(x => x.v > 0 || x.p > 0).sort((a, b) => b.v - a.v);
  const mxv = Math.max(1, ...cats.map(x => x.v));
  h += '<h3>Nereye gidiyor</h3><ul class="card clist">' + cats.map(x => `<li><button type="button" data-cat="${x.c.id}" aria-label="${esc(x.c.t)}: ${tl(x.v)}. Görevleri göster"><span class="cn">${esc(x.c.t)}</span><b>${shortTL(x.v)}</b><span class="cb"><i style="width:${(x.v / mxv * 100).toFixed(1)}%"></i><u style="width:${(Math.min(x.p, x.v) / mxv * 100).toFixed(1)}%"></u></span>${x.p ? `<small>Ödenen ${shortTL(x.p)}</small>` : ''}</button></li>`).join('') + '</ul>';

  const pay = M.list.filter(i => !i.skip && i.a > 0 && i.p < i.a).sort((a, b) => a.due - b.due);
  if (pay.length) h += '<h3>Kalan ödemeler</h3><ul class="card pay">' + pay.map(i => `<li><a href="#liste" data-item="${esc(i.id)}">${esc(i.t)}</a><b>${tl(i.a - i.p)}</b><small>Son tarih ${esc(fDateS(i.due))}${i.late ? ' · <span class="lt">gecikti</span>' : ''} · anlaşılan ${tl(i.a)}, ödenen ${tl(i.p)}</small></li>`).join('') + '</ul>';
  else h += '<p class="hint">Bir göreve anlaştığınız tutarı girdiğinizde kalan ödemeler burada tarih sırasıyla listelenir.</p>';
  $('#budget').innerHTML = h;
}

/* ----- Davetliler ----- */
function guestSums() {
  const sum = {};
  for (const e of GEV) sum[e] = { inv: 0, yes: 0, no: 0, hh: 0, k: 0, e: 0, o: 0 };
  for (const g of Object.values(S.guests)) for (const e of GEV) if (g.ev[e]) {
    const s = sum[e]; s.inv += g.n; s.hh++; s[g.s] += g.n;
    if (g.r === 'y') s.yes += g.n; if (g.r === 'n') s.no += g.n;
  }
  return sum;
}
function renderGuests() { segSet('#gside', App.ui.gside); renderGuestSum(); renderGuestList(); }
function renderGuestSum() {
  const G = Object.keys(S.guests);
  $('#gtools').hidden = !G.length;
  if (!G.length) { $('#gSum').innerHTML = '<div class="empty"><p><b>Henüz davetli yok.</b></p><p>Aile aile ekleyin; kimin hangi etkinliğe çağrıldığını ve gelip gelmeyeceğini burada tutun.</p></div>'; return; }
  const sum = guestSums(), st = S.settings.guests;
  let s = '<div class="minis">' + ['dugun', 'nisan', 'kina'].map(e => { const x = sum[e]; return `<div class="mini"><span>${esc(EV[e].s)}</span><b>${NF.format(x.inv)}</b><small>${x.inv ? (x.yes ? `kişi · ${x.yes} geliyor` : 'kişi davetli') : 'davetli yok'}</small></div>`; }).join('') + '</div>';
  const diff = ['nisan', 'kina', 'dugun'].some(e => sum[e].inv && sum[e].inv !== st[e]);
  s += `<div class="subacts">${diff ? '<button type="button" class="linkbtn" data-act="syncguests">Bütçedeki kişi sayılarını bu listeye eşitle</button>' : ''}<button type="button" class="linkbtn" data-act="exportguests">Listeyi indir (Excel)</button></div>`;
  $('#gSum').innerHTML = s;
}
function renderGuestList() {
  const G = Object.entries(S.guests).map(([id, g]) => Object.assign({ id }, g));
  const q = lower($('#gq').value.trim()), side = App.ui.gside;
  const list = G.filter(g => (side === 'all' || g.s === side) && (!q || lower(g.ad + ' ' + g.gr + ' ' + g.tel).includes(q))).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  $('#gList').innerHTML = list.length ? '<ul class="cards">' + list.map(g => {
    const id = esc(g.id), evs = GEV.filter(e => g.ev[e]).map(e => EV[e].s).join(', ');
    return `<li class="gcard" data-gid="${id}">
      <button type="button" class="gmain" data-act="gedit" aria-label="Düzenle: ${esc(g.ad)}"><span class="gn">${esc(g.ad)}</span><span class="gmeta"><span class="tag ${g.s}">${SIDE_S[g.s]}</span><span>${g.n} kişi</span>${evs ? `<span>· ${esc(evs)}</span>` : '<span class="lt">· etkinlik seçilmedi</span>'}</span></button>
      <select id="gr-${id}" data-gf="r" class="${g.r}" aria-label="Katılım: ${esc(g.ad)}">${Object.entries(RSVP).map(([k, t]) => `<option value="${k}"${g.r === k ? ' selected' : ''}>${k ? t : 'Cevap yok'}</option>`).join('')}</select>
    </li>`;
  }).join('') + '</ul>' : (G.length ? '<div class="empty">Aramaya uyan davetli yok.</div>' : '');
}
function patchGuest(id, patch) {
  const g = S.guests[id]; if (!g) return;
  S.guests[id] = Object.assign({}, g, patch, { ev: Object.assign({}, g.ev, patch.ev || {}) });
  for (const e of GEV) if (!S.guests[id].ev[e]) delete S.guests[id].ev[e];
  putSoon('guests', id, 300);
  renderGuests();
}

/* ----- Takı defteri ----- */
const giftVal = g => TUR[g.tur].f ? g.q * TUR[g.tur].f * S.settings.gold : g.q;
const fmtQ = g => TUR[g.tur].f ? `${NF2.format(g.q)} ${TUR[g.tur].u} ${lower(TUR[g.tur].t)}` : `${TUR[g.tur].t}: ${tl(g.q)}`;
function renderGifts() {
  const L = Object.entries(S.gifts).map(([id, g]) => Object.assign({ id }, g));
  let s = '';
  if (!L.length) s = '<div class="empty"><p><b>Henüz kayıt yok.</b></p><p>Takılar takıldıkça ya da sonradan sayarken ekleyin. Altınların değeri, Bütçe ayarlarındaki gram fiyatıyla hesaplanır.</p></div>';
  else {
    const tot = L.reduce((x, g) => x + giftVal(g), 0);
    const side = { k: 0, e: 0, o: 0 }; L.forEach(g => side[g.s] += giftVal(g));
    const cnt = {}; L.forEach(g => cnt[g.tur] = (cnt[g.tur] || 0) + g.q);
    const goldTxt = Object.keys(TUR).filter(k => TUR[k].f && cnt[k]).map(k => `${NF2.format(cnt[k])} ${TUR[k].u} ${lower(TUR[k].t)}`).join(', ');
    const cash = (cnt.tl || 0) + (cnt.doviz || 0);
    s = `<div class="card tsum"><span class="hint">Toplam tahmini değer · ${L.length} kayıt</span><b class="big">${tl(tot)}</b>
      <p>${goldTxt || 'Altın yok'}${cash ? ` · para ve döviz ${tl(cash)}` : ''}</p>
      <p>Kız tarafı ${shortTL(side.k)} · Erkek tarafı ${shortTL(side.e)} · Ortak ${shortTL(side.o)}</p></div>
      <div class="subacts"><button type="button" class="linkbtn" data-act="exportgifts">Listeyi indir (Excel)</button></div>`;
  }
  $('#tSum').innerHTML = s;
  $('#tList').innerHTML = GEV.map(e => {
    const g = L.filter(x => x.et === e).sort((a, b) => b.ts - a.ts);
    if (!g.length) return '';
    const sub = g.reduce((x, y) => x + giftVal(y), 0);
    return `<h3 class="tgh">${esc(EV[e].t)} <span>${shortTL(sub)}</span></h3><ul class="cards">` + g.map(x => `<li class="gcard tcard" data-tid="${esc(x.id)}">
      <div><span class="gn">${esc(x.kim)}</span><span class="gmeta"><span class="tag ${x.s}">${SIDE_S[x.s]}</span><span>${esc(fmtQ(x))}</span>${x.not ? `<span>· ${esc(x.not)}</span>` : ''}</span></div>
      <span class="tval">${shortTL(giftVal(x))}</span>
      <button type="button" class="x" data-act="tdel" aria-label="Sil: ${esc(x.kim)}">×</button></li>`).join('') + '</ul>';
  }).join('');
}

/* ----- Ayarlar ----- */
function renderSettings(M) {
  const st = S.settings;
  setVal('#s-gelin', st.gelin); setVal('#s-damat', st.damat);
  for (const k of Object.keys(st.dates)) {
    setVal('#d-' + k, st.dates[k]);
    const inp = $('#d-' + k), lab = inp.parentElement;
    let s = lab.querySelector('.dest');
    if (!s) { s = document.createElement('small'); s.className = 'dest'; lab.appendChild(s); }
    s.textContent = st.dates[k] ? fDateW(pd(st.dates[k])) : (M.E.est[k] ? (M.E.sample ? 'Düğün tarihine göre hesaplanacak' : `Girilmedi · tahmini ${fDate(M.E.d[k])}`) : '');
  }
  $('#s-remember').checked = Keep.on();
  $('#s-remember').disabled = !Keep.ok;
}
function setVal(sel, v) { const el = $(sel); if (el && document.activeElement !== el && el.value !== String(v)) el.value = v; }
function segSet(sel, v) { $$(sel + ' button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); }
const saveSettings = (ms = 700) => putSoon('settings', null, ms);

/* ---------- Diyaloglar ---------- */
function dialog({ title, body = '', ok = 'Tamam', cancel = 'Vazgeç', danger = false, onOk }) {
  return new Promise(resolve => {
    const d = $('#dlg');
    d.innerHTML = `<form method="dialog" novalidate><h3>${esc(title)}</h3>${body}<p class="gerr" role="alert"></p><div class="btnrow">${cancel ? `<button type="button" class="btn ghost" data-x>${esc(cancel)}</button>` : ''}<button class="btn${danger ? ' warn' : ''}" type="submit">${esc(ok)}</button></div></form>`;
    const f = d.querySelector('form');
    let settled = false;
    const end = v => { if (settled) return; settled = true; if (d.open) d.close(); resolve(v); };
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!onOk) return end(true);
      const b = f.querySelector('[type=submit]'); b.disabled = true;
      try {
        const r = await onOk(f, m => { f.querySelector('.gerr').textContent = m; });
        if (r === false) { b.disabled = false; return; }
        end(r === undefined ? true : r);
      } catch (err) { b.disabled = false; f.querySelector('.gerr').textContent = 'Bir hata oluştu.'; }
    });
    const x = f.querySelector('[data-x]'); if (x) x.addEventListener('click', () => end(null));
    /* önceki pencerenin geç gelen 'close' olayı yeni pencereyi kapatmasın */
    const onClose = () => { if (d.open) return; d.removeEventListener('close', onClose); end(null); };
    d.addEventListener('close', onClose);
    d.showModal();
    const first = f.querySelector('input:not([type=checkbox]):not([type=radio]):not([readonly]), textarea:not([readonly])');
    if (first) first.focus();
  });
}
const confirmDlg = (title, text, ok, danger = true) => dialog({ title, body: `<p>${text}</p>`, ok, danger });
function textDlg(title, text, note) {
  return dialog({
    title, ok: 'Kopyala', cancel: 'Kapat',
    body: `${note ? `<p class="hint">${note}</p>` : ''}<textarea readonly>${esc(text)}</textarea>`,
    onOk: async (f, err) => {
      const ta = f.querySelector('textarea');
      try { await navigator.clipboard.writeText(text); toast('Panoya kopyalandı'); return true; }
      catch (e) { ta.focus(); ta.select(); try { if (document.execCommand('copy')) { toast('Panoya kopyalandı'); return true; } } catch (e2) { /* yok */ } err('Kopyalanamadı; metni seçip elle kopyalayın.'); return false; }
    }
  });
}

function addItemDlg(cat) {
  const c0 = cat || (App.ui.fcat !== 'all' ? App.ui.fcat : 'plan');
  return dialog({
    title: 'Kalem ekle', ok: 'Ekle',
    body: `<label>Görev veya alınacak şey<input name="t" required maxlength="120" autocomplete="off" placeholder="Örn. Kına için tef ekibi"></label>
      <div class="fgrid">
        <label>Bölüm<select name="c">${D.cats.map(c => `<option value="${c.id}"${c.id === c0 ? ' selected' : ''}>${esc(c.t)}</option>`).join('')}</select></label>
        <label>Kim karşılıyor<select name="s"><option value="o">Ortak</option><option value="k">Kız tarafı</option><option value="e">Erkek tarafı</option></select></label>
        <label>Ne zaman<select name="off">${OFFS.map(([d, t]) => `<option value="${d}"${d === 30 ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Tahmini tutar (₺)<input name="mx" inputmode="numeric" autocomplete="off" placeholder="İsteğe bağlı"></label>
      </div>
      <p class="hint">"Ne zaman", seçtiğiniz bölümün etkinliğine göre (ör. Nişan bölümünde nişan tarihine) hesaplanır; sonradan tam tarih girebilirsiniz.</p>
      <label class="check"><input type="checkbox" name="o"> Opsiyonel</label>`,
    onOk: (f, err) => {
      const t = f.t.value.trim();
      if (!t) { err('Bir başlık yazın.'); f.t.focus(); return false; }
      const id = uid('u'), mx = money(f.mx.value);
      S.items[id] = { cu: 1, t, c: f.c.value, s: f.s.value, off: +f.off.value, mn: mx, mx, ts: Date.now() };
      if (f.o.checked) S.items[id].o = 1;
      putSoon('items', id, 0);
      App.open.add(id);
      const u = App.ui;
      if (u.fcat !== 'all' && u.fcat !== f.c.value) u.fcat = f.c.value;
      if (!['all', 'todo', 'opt'].includes(u.fst) || (u.fst === 'opt' && !f.o.checked)) u.fst = 'all';
      if (u.fside !== 'all' && u.fside !== f.s.value) u.fside = 'all';
      u.folded['c:' + f.c.value] = false; saveUI();
      $('#q').value = '';
      return id;
    }
  }).then(id => {
    if (!id) return;
    reveal(id);
    toast('Kalem eklendi');
  });
}

function filterDlg() {
  const u = App.ui;
  const radios = (name, opts, cur) => `<div class="chips">${opts.map(([v, t]) => `<label class="chip"><input type="radio" name="${name}" value="${v}"${v === cur ? ' checked' : ''}>${esc(t)}</label>`).join('')}</div>`;
  const p = dialog({
    title: 'Filtrele', ok: 'Göster',
    body: `<fieldset class="fset"><legend>Durum</legend>${radios('st', FST, u.fst)}</fieldset>
      <fieldset class="fset"><legend>Kim karşılıyor</legend>${radios('side', [['all', 'Hepsi'], ['k', 'Kız tarafı'], ['e', 'Erkek tarafı'], ['o', 'Ortak']], u.fside)}</fieldset>
      <label>Bölüm<select name="cat"><option value="all">Tüm bölümler</option>${D.cats.map(c => `<option value="${c.id}"${c.id === u.fcat ? ' selected' : ''}>${esc(c.t)}</option>`).join('')}</select></label>
      <button type="button" class="linkbtn" data-fclear style="justify-self:start">Filtreleri temizle</button>`,
    onOk: f => ({ st: f.st.value || 'all', side: f.side.value || 'all', cat: f.cat.value })
  });
  const f = $('#dlg form'), c = f && f.querySelector('[data-fclear]');
  if (c) c.addEventListener('click', () => { f.querySelector('input[name=st][value=all]').checked = true; f.querySelector('input[name=side][value=all]').checked = true; f.cat.value = 'all'; });
  p.then(r => {
    if (!r) return;
    Object.assign(App.ui, { fst: r.st, fside: r.side, fcat: r.cat }); saveUI();
    renderList(model()); toListTop();
  });
}

const GR = ['Aile', 'Akraba', 'Arkadaş', 'İş', 'Komşu', 'Diğer'];
const opts = (o, cur) => Object.entries(o).map(([k, t]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(t)}</option>`).join('');
function guestDlg(id) {
  const g = id ? S.guests[id] : null;
  const v = g || { ad: '', n: 2, s: App.ui.lastS, gr: 'Aile', tel: '', ev: { nisan: 1, dugun: 1 }, r: '' };
  const grs = GR.includes(v.gr) || !v.gr ? GR : [v.gr, ...GR];
  return dialog({
    title: g ? 'Davetliyi düzenle' : 'Davetli ekle', ok: g ? 'Kaydet' : 'Ekle',
    body: `<label>Ad soyad / aile<input name="ad" required maxlength="80" autocomplete="off" value="${esc(v.ad)}" placeholder="Örn. Yılmaz ailesi"></label>
      <div class="fgrid">
        <label>Kaç kişi<input name="n" inputmode="numeric" autocomplete="off" value="${v.n}"></label>
        <label>Taraf<select name="s">${opts({ k: 'Kız tarafı', e: 'Erkek tarafı', o: 'Ortak' }, v.s)}</select></label>
        <label>Grup<select name="gr">${grs.map(x => `<option${x === v.gr ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
        <label>Telefon<input name="tel" inputmode="tel" autocomplete="off" value="${esc(v.tel)}" placeholder="İsteğe bağlı"></label>
      </div>
      <fieldset class="fset"><legend>Hangi etkinliklere çağrıldı</legend><div class="chips">${GEV.map(e => `<label class="chip"><input type="checkbox" name="ev-${e}"${v.ev[e] ? ' checked' : ''}>${esc(EV[e].s)}</label>`).join('')}</div></fieldset>
      <label>Katılım<select name="r">${opts(RSVP, v.r)}</select></label>
      ${g ? `<button type="button" class="linkbtn danger" data-act="gdel" data-gid="${esc(id)}">Bu davetliyi sil</button>` : ''}`,
    onOk: (f, err) => {
      const ad = f.ad.value.trim();
      if (!ad) { err('Bir ad yazın.'); f.ad.focus(); return false; }
      const ev = {}; GEV.forEach(e => { if (f['ev-' + e].checked) ev[e] = 1; });
      const gid = id || uid('g');
      S.guests[gid] = normGuest({ ad, n: Math.round(money(f.n.value)) || 1, s: f.s.value, gr: f.gr.value, tel: f.tel.value.trim(), ev, r: f.r.value, ts: g ? g.ts : Date.now() });
      App.ui.lastS = f.s.value; saveUI();
      putSoon('guests', gid, 0);
      return gid;
    }
  }).then(gid => { if (!gid) return; renderGuests(); toast(id ? 'Kaydedildi' : `${S.guests[gid].ad} eklendi`); });
}
function giftDlg() {
  const u = App.ui;
  return dialog({
    title: 'Takı ekle', ok: 'Ekle',
    body: `<label>Kim taktı<input name="kim" required maxlength="80" autocomplete="off" placeholder="Örn. Hatice teyze"></label>
      <div class="fgrid">
        <label>Ne taktı<select name="tur" id="t-tur">${Object.entries(TUR).map(([k, t]) => `<option value="${k}">${esc(t.t)}</option>`).join('')}</select></label>
        <label id="t-qwrap">Adet<input name="q" id="t-q" inputmode="decimal" autocomplete="off" value="1"></label>
        <label>Taraf<select name="s">${opts({ k: 'Kız tarafı', e: 'Erkek tarafı', o: 'Ortak / dost' }, u.lastTS)}</select></label>
        <label>Hangi etkinlikte<select name="et">${GEV.map(e => `<option value="${e}"${e === u.lastEt ? ' selected' : ''}>${esc(EV[e].s)}</option>`).join('')}</select></label>
      </div>
      <label>Not<input name="not" maxlength="200" autocomplete="off" placeholder="İsteğe bağlı"></label>`,
    onOk: (f, err) => {
      const kim = f.kim.value.trim(), tur = f.tur.value, q = TUR[tur].f ? numDec(f.q.value) : money(f.q.value);
      if (!kim) { err('Kimin taktığını yazın.'); f.kim.focus(); return false; }
      if (!(q > 0)) { err('Miktarı girin.'); f.q.focus(); return false; }
      const id = uid('t');
      S.gifts[id] = normGift({ kim, s: f.s.value, et: f.et.value, tur, q, not: f.not.value.trim(), ts: Date.now() });
      Object.assign(App.ui, { lastEt: f.et.value, lastTS: f.s.value }); saveUI();
      putSoon('gifts', id, 0);
      return id;
    }
  }).then(id => { if (!id) return; renderGifts(); toast('Takı kaydedildi'); });
}

function chpwDlg() {
  return dialog({
    title: 'Şifreyi değiştir', ok: 'Değiştir',
    body: `<input type="text" name="username" autocomplete="username" value="Düğün Defteri" class="sr" tabindex="-1" aria-hidden="true">
      <label>Şu anki şifre<input type="password" name="cur" autocomplete="current-password" required></label>
      <label>Yeni şifre (en az 6 karakter)<input type="password" name="pw" autocomplete="new-password" required></label>
      <label>Yeni şifre tekrar<input type="password" name="pw2" autocomplete="new-password" required></label>
      <p class="hint">Verileriniz yeniden şifrelenmez; yalnızca kilit anahtarı yeni şifreyle sarılır. Eski şifreyle alınmış yedekler eski şifreyle açılmaya devam eder.</p>`,
    onOk: async (f, err) => {
      if (f.pw.value.length < 6) { err('Yeni şifre en az 6 karakter olmalı.'); return false; }
      if (f.pw.value !== f.pw2.value) { err('Yeni şifreler birbirini tutmuyor.'); return false; }
      if (!(await Crypt.unwrap(Crypt.lock, f.cur.value))) { err('Şu anki şifre yanlış.'); return false; }
      const lock = await Crypt.wrap(f.pw.value, Crypt.raw);
      lock.chk = Crypt.lock.chk; lock.at = Crypt.lock.at || Date.now();
      try { await Store.saveLock(lock); } catch (e) { err('Kaydedilemedi; bağlantınızı kontrol edin.'); return false; }
      toast('Şifre değiştirildi');
      return true;
    }
  });
}

/* ---------- Dışa / içe aktarım ---------- */
async function download(filename, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
const stamp = () => ymd(new Date());
async function backupText() {
  flushDeb();
  return JSON.stringify({ app: 'dugun-defteri', v: 1, at: new Date().toISOString(), lock: Crypt.lock, data: await Crypt.seal(S) });
}
function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const csv = rows => '﻿' + rows.map(r => r.map(csvCell).join(';')).join('\r\n');
function itemsCSV() {
  const M = model();
  const rows = [['Bölüm', 'Görev', 'Taraf', 'Son tarih', 'Durum', 'Opsiyonel', 'Tahmini en az', 'Tahmini en çok', 'Plan (' + LV[S.settings.level] + ')', 'Anlaşılan', 'Ödenen', 'Not']];
  const sorted = [...M.list].sort((a, b) => CAT[a.c].i - CAT[b.c].i || a.due - b.due);
  for (const it of sorted) {
    const [mn, mx] = rng(it);
    rows.push([CAT[it.c].t, it.t, SIDE[it.side], ymd(it.due), it.done ? 'Tamamlandı' : it.skip ? 'Gerek yok' : it.late ? 'Gecikti' : it.asap ? 'Bir an önce' : 'Yapılacak', it.o ? 'Evet' : '', Math.round(mn), Math.round(mx), counts(it) ? Math.round(planOf(it)) : 0, it.a ? Math.round(it.a) : '', it.p ? Math.round(it.p) : '', it.n]);
  }
  return csv(rows);
}
function guestsCSV() {
  const rows = [['Ad', 'Kişi', 'Taraf', 'Grup', 'Telefon', ...GEV.map(e => EV[e].s), 'Katılım']];
  Object.values(S.guests).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).forEach(g => rows.push([g.ad, g.n, SIDE[g.s], g.gr, g.tel, ...GEV.map(e => g.ev[e] ? 'Evet' : ''), RSVP[g.r]]));
  return csv(rows);
}
function giftsCSV() {
  const rows = [['Kim', 'Taraf', 'Etkinlik', 'Ne', 'Miktar', 'Birim', 'Tahmini değer (₺)', 'Not']];
  Object.values(S.gifts).sort((a, b) => GEV.indexOf(a.et) - GEV.indexOf(b.et) || a.ts - b.ts).forEach(g => rows.push([g.kim, SIDE[g.s], EV[g.et].t, TUR[g.tur].t, g.q, TUR[g.tur].u, Math.round(giftVal(g)), g.not]));
  return csv(rows);
}

async function importText(text) {
  let o;
  try { o = JSON.parse(text); } catch (e) { toast('Dosya okunamadı: geçerli bir yedek değil.'); return; }
  let data = null;
  if (o && o.app === 'dugun-defteri' && isB(o.data)) {
    try { data = await Crypt.unseal(o.data); } catch (e) { data = null; }
    if (!data) {
      if (!validLock(o.lock)) { toast('Yedek bozuk görünüyor.'); return; }
      data = await dialog({
        title: 'Yedeğin şifresi', ok: 'Aç',
        body: '<p>Bu yedek farklı bir şifreyle alınmış. Yedeği alırken kullandığınız şifreyi girin.</p><input type="text" name="username" autocomplete="username" value="Düğün Defteri" class="sr" tabindex="-1" aria-hidden="true"><label>Yedeğin şifresi<input type="password" name="pw" autocomplete="current-password" required></label>',
        onOk: async (f, err) => {
          const k = await Crypt.unwrap(o.lock, f.pw.value);
          if (!k) { err('Şifre yanlış.'); return false; }
          try { return await Crypt.unsealWith(k.key, o.data); } catch (e) { err('Yedek çözülemedi.'); return false; }
        }
      });
      if (!data) return;
    }
  } else if (o && typeof o === 'object' && (o.items || o.settings || o.guests)) data = o;
  else { toast('Bu dosya bir Düğün Defteri yedeği değil.'); return; }
  const n = norm(data);
  const ok = await confirmDlg('Yedek yüklensin mi?', `Şu anki defterin yerine yedekteki veriler gelecek: ${Object.keys(n.items).length} kalem kaydı, ${Object.keys(n.guests).length} davetli, ${Object.keys(n.gifts).length} takı kaydı. Şifreniz değişmez.`, 'Yedeği yükle');
  if (!ok) return;
  replaceAll(n);
  toast('Yedek yüklendi');
}
function replaceAll(n) {
  cancelDeb();
  S = n;
  Store.saveLocalSoon();
  App.open.clear();
  renderAll();
}
function resetData() {
  return confirmDlg('Her şey sıfırlansın mı?', 'Tüm işaretler, tutarlar, notlar, eklediğiniz kalemler, davetliler ve takı kayıtları silinecek. İsimler, tarihler, bütçe ayarları ve şifreniz kalır. Bu işlem geri alınamaz.', 'Sıfırla').then(ok => {
    if (!ok) return;
    const fresh = { settings: S.settings, items: {}, guests: {}, gifts: {} };
    replaceAll(fresh);
    toast('Defter sıfırlandı');
  });
}

/* ---------- Olaylar ---------- */
function bindGate() {
  document.addEventListener('submit', e => {
    const f = e.target;
    if (f.closest && f.closest('#gate')) { e.preventDefault(); submitGate(f); }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-gact]');
    if (!b || !b.closest('#gate')) return;
    const a = b.dataset.gact;
    if (a === 'show') $$('#gate input[name^=pw]').forEach(i => { i.type = b.checked ? 'text' : 'password'; });
    else if (a === 'forgot') gate('forgot');
    else if (a === 'back') gate(Store.lock ? 'unlock' : 'setup');
    else if (a === 'reload') location.reload();
  });
}

function bindApp() {
  window.addEventListener('hashchange', () => { if (App.started) setView(location.hash.slice(1)); });

  document.addEventListener('click', e => {
    if (!App.started) return;
    const t = e.target;
    const segB = t.closest('.seg > button');
    if (segB) {
      const seg = segB.parentElement, v = segB.dataset.v;
      if (seg.dataset.sideOf) { const li = seg.closest('.it'); patchItem(li.dataset.id, { s: v }, { row: true, ms: 300, focus: `.seg button[data-v="${v}"]` }); return; }
      if (seg.id === 'fgrp') { App.ui.fgrp = v; saveUI(); renderList(model()); return; }
      if (seg.id === 'gside') { App.ui.gside = v; saveUI(); renderGuests(); return; }
      if (seg.id === 'blevel') { S.settings.level = v; saveSettings(300); renderAll(); return; }
    }
    const gh = t.closest('.gh');
    if (gh) {
      const g = gh.closest('.grp'), key = g.dataset.g;
      if ($('#q').value.trim() || activeFilters().length) { if (App.fx.has(key)) App.fx.delete(key); else App.fx.add(key); }
      else { App.ui.folded[key] = !isFolded(key); saveUI(); }
      renderList(model());
      const ng = $(`.grp[data-g="${CSS.escape(key)}"] .gh`); if (ng) ng.focus({ preventScroll: true });
      return;
    }
    const goB = t.closest('[data-go]');
    if (goB) { e.preventDefault(); go(goB.dataset.go); return; }
    const evB = t.closest('[data-ev]');
    if (evB) {
      e.preventDefault();
      const c = EV_CAT[evB.dataset.ev];
      Object.assign(App.ui, { fcat: c, fst: 'all', fside: 'all', fgrp: 'cat' }); App.ui.folded['c:' + c] = false; saveUI();
      $('#q').value = '';
      App.toList = true; go('liste');
      return;
    }
    const catB = t.closest('[data-cat]');
    if (catB) {
      Object.assign(App.ui, { fcat: catB.dataset.cat, fst: 'all', fside: 'all', fgrp: 'cat' }); saveUI();
      $('#q').value = '';
      App.toList = true; go('liste');
      return;
    }
    const itB = t.closest('[data-item]');
    if (itB) { e.preventDefault(); jumpTo(itB.dataset.item); return; }

    const ab = t.closest('[data-act]');
    if (!ab) return;
    const act = ab.dataset.act, li = ab.closest('.it'), id = li && li.dataset.id;
    const M = id ? model() : null, it = M && M.map[id];
    switch (act) {
      case 'toggle': if (it) patchItem(id, { d: it.done ? 0 : 1, sk: 0 }, { row: true, ms: 250, focus: '.ck' }); break;
      case 'open': if (it) { if (App.open.has(id)) App.open.delete(id); else App.open.add(id); rerow(id, '.ib'); } break;
      case 'skip':
        if (it) {
          const was = { sk: it.skip ? 1 : 0, d: it.done ? 1 : 0 };
          patchItem(id, { sk: it.skip ? 0 : 1, d: 0 }, { row: true, ms: 300, focus: '[data-act=skip]' });
          if (!it.skip) toast('"Gerek yok" olarak işaretlendi', () => patchItem(id, was, { row: true, ms: 300 }));
        }
        break;
      case 'resetdd': if (it) patchItem(id, { dd: '' }, { row: true, ms: 300, focus: '[data-f=dd]' }); break;
      case 'delitem':
        if (it && it.cu) {
          const rec = S.items[id]; delete S.items[id]; App.open.delete(id); putSoon('items', id, 0); renderAll();
          toast('Kalem silindi', () => { S.items[id] = rec; putSoon('items', id, 0); renderAll(); });
        }
        break;
      case 'clearf': Object.assign(App.ui, { fcat: 'all', fst: 'all', fside: 'all' }); $('#q').value = ''; saveUI(); renderList(model()); break;
      case 'unf': App.ui[ab.dataset.k] = 'all'; saveUI(); renderList(model()); { const n = $('#fchips .fchip') || $('[data-act=filters]'); n.focus(); } break;
      case 'filters': filterDlg(); break;
      case 'showlate': Object.assign(App.ui, { fst: 'late', fside: 'all', fcat: 'all' }); $('#q').value = ''; saveUI(); renderList(model()); toListTop(); break;
      case 'showasap': Object.assign(App.ui, { fst: 'all', fside: 'all', fcat: 'all', fgrp: 'time' }); App.ui.folded['t:now'] = false; $('#q').value = ''; saveUI(); renderList(model()); toListTop(); break;
      case 'showweek': Object.assign(App.ui, { fst: 'all', fside: 'all', fcat: 'all', fgrp: 'time' }); App.ui.folded['t:w'] = false; App.ui.folded['t:late'] = false; $('#q').value = ''; saveUI(); renderList(model()); toListTop(); break;
      case 'introskip': App.ui.introSkip = true; saveUI(); renderSummary(model()); break;
      case 'bset': { const d = $('#bset'); d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); const i = $('#s-gdugun'); if (i) i.focus({ preventScroll: true }); break; }
      case 'addguest': guestDlg(); break;
      case 'gedit': guestDlg(ab.closest('.gcard').dataset.gid); break;
      case 'addgift': giftDlg(); break;
      case 'additem': addItemDlg(); break;
      case 'addto': addItemDlg(ab.dataset.c); break;
      case 'locknow': lockNow({ msg: 'Defter kilitlendi.' }); break;
      case 'chpw': chpwDlg(); break;
      case 'exportjson': backupText().then(t => download(`dugun-defteri-yedek-${stamp()}.json`, t, 'application/json')); break;
      case 'copyjson': backupText().then(t => textDlg('Şifreli yedek', t, 'Bu metin şifrelidir; yalnızca defter şifrenizle açılır. Kopyalayıp güvenli bir yere (ör. kendinize e-posta) kaydedin, gerektiğinde "Yapıştırarak yükle" ile geri yükleyin.')); break;
      case 'exportcsv': download(`dugun-defteri-liste-${stamp()}.csv`, itemsCSV(), 'text/csv'); break;
      case 'exportguests': download(`dugun-defteri-davetliler-${stamp()}.csv`, guestsCSV(), 'text/csv'); break;
      case 'exportgifts': download(`dugun-defteri-takilar-${stamp()}.csv`, giftsCSV(), 'text/csv'); break;
      case 'pastejson':
        dialog({ title: 'Yapıştırarak yükle', ok: 'Devam', body: '<p class="hint">Daha önce kopyaladığınız yedek metnini yapıştırın.</p><textarea name="t" required></textarea>', onOk: f => f.t.value.trim() || false })
          .then(t => { if (t) importText(t); });
        break;
      case 'print': window.print(); break;
      case 'reset': resetData(); break;
      case 'syncguests': {
        const sum = guestSums(), g = S.settings.guests;
        ['nisan', 'kina', 'dugun'].forEach(e => { if (sum[e].inv) g[e] = sum[e].inv; });
        saveSettings(200); renderAll(); toast('Bütçedeki kişi sayıları güncellendi'); break;
      }
      case 'gdel': {
        const gid = ab.dataset.gid || (ab.closest('.gcard') || {}).dataset.gid, rec = S.guests[gid]; if (!rec) break;
        const d = $('#dlg'); if (d.open) d.close();
        delete S.guests[gid]; putSoon('guests', gid, 0); renderGuests();
        toast(`${rec.ad} silindi`, () => { S.guests[gid] = rec; putSoon('guests', gid, 0); renderGuests(); });
        break;
      }
      case 'tdel': {
        const tid = ab.closest('.gcard').dataset.tid, rec = S.gifts[tid]; if (!rec) break;
        delete S.gifts[tid]; putSoon('gifts', tid, 0); renderGifts();
        toast('Kayıt silindi', () => { S.gifts[tid] = rec; putSoon('gifts', tid, 0); renderGifts(); });
        break;
      }
    }
  });

  let qT;
  document.addEventListener('input', e => {
    if (!App.started) return;
    const el = e.target;
    if (el.id === 'q') { clearTimeout(qT); qT = setTimeout(() => renderList(model()), 140); return; }
    if (el.id === 'gq') { renderGuestList(); return; }
    const li = el.closest('.it');
    if (li && el.dataset.f) {
      const id = li.dataset.id, f = el.dataset.f;
      if (f === 'a' || f === 'p') patchItem(id, { [f]: money(el.value) }, { soft: true });
      else if (f === 'mx') { const v = money(el.value); patchItem(id, { mn: v, mx: v }, { soft: true }); }
      else if (f === 'n') patchItem(id, { n: el.value.slice(0, 2000) }, { soft: true, ms: 900 });
      else if (f === 't') patchItem(id, { t: el.value.slice(0, 120) || 'Yeni kalem' }, { soft: true, ms: 900 });
      return;
    }
    const st = S.settings;
    if (el.id === 'i-gelin' || el.id === 'i-damat') { st[el.id.slice(2)] = el.value.slice(0, 40); saveSettings(); return; }
    switch (el.id) {
      case 's-gelin': st.gelin = el.value.slice(0, 40); break;
      case 's-damat': st.damat = el.value.slice(0, 40); break;
      case 's-gdugun': st.guests.dugun = Math.min(100000, Math.round(money(el.value))); break;
      case 's-gnisan': st.guests.nisan = Math.min(100000, Math.round(money(el.value))); break;
      case 's-gkina': st.guests.kina = Math.min(100000, Math.round(money(el.value))); break;
      case 's-gold': { const n = money(el.value); if (n > 0) st.gold = n; else return; break; }
      case 's-target': st.target = money(el.value); break;
      default: return;
    }
    saveSettings();
    renderAll();
  });

  document.addEventListener('change', e => {
    if (!App.started) return;
    const el = e.target;
    if (el.id === 'i-dugun') { if (isYmd(el.value) && pd(el.value).getFullYear() >= 2000) { S.settings.dates.dugun = el.value; S.settings.dset = ymd(today0()); saveSettings(300); document.activeElement.blur(); renderAll(); toast('Düğün tarihi kaydedildi; görevler buna göre zamanlandı'); } return; }
    if (el.dataset.f === 'dd') { const li = el.closest('.it'); if (li) patchItem(li.dataset.id, { dd: isYmd(el.value) ? el.value : '' }, { soft: true, ms: 300 }); return; }
    if (el.dataset.gf === 'r') { const gid = el.closest('.gcard').dataset.gid; if (S.guests[gid]) { S.guests[gid] = Object.assign({}, S.guests[gid], { r: el.value }); putSoon('guests', gid, 300); renderGuests(); const n = document.getElementById(el.id); if (n) n.focus(); } return; }
    if (el.id && el.id.startsWith('d-')) { const k = el.id.slice(2); if (k in S.settings.dates) { S.settings.dates[k] = isYmd(el.value) ? el.value : ''; S.settings.dset = ymd(today0()); saveSettings(300); renderAll(); } return; }
    if (el.id === 's-opt') { S.settings.opt = el.checked; saveSettings(300); renderAll(); return; }
    if (el.id === 's-remember') { if (el.checked) { Keep.set(Crypt.raw); toast('Bu cihazda açık kalacak'); } else { Keep.clear(); toast('Her açılışta şifre sorulacak'); } return; }
    if (el.id === 't-tur') { syncTur(); return; }
    if (el.id === 'importFile') {
      const file = el.files && el.files[0]; el.value = '';
      if (!file) return;
      if (file.size > 5e6) { toast('Dosya çok büyük.'); return; }
      file.text().then(importText).catch(() => toast('Dosya okunamadı.'));
    }
  });

  /* sayı alanlarını odaktan çıkınca biçimle */
  document.addEventListener('focusout', e => {
    const el = e.target;
    if (el.matches && el.matches('.dt input[data-f=a], .dt input[data-f=p], .dt input[data-f=mx]')) { const n = money(el.value); el.value = n ? NF.format(n) : ''; }
    if (el.matches && el.matches('#v-butce input.dat')) setTimeout(() => { if (App.view === 'butce') renderBudget(model()); }, 0);
  });

  /* kilit: 15 dk arka planda kalınca (cihazda açık kalsın kapalıysa) */
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); flushDeb(); if (App.unlocked) Store.saveLocalNow(); }
    else if (App.unlocked && hiddenAt && Date.now() - hiddenAt > 15 * 60e3 && !Keep.on()) lockNow({ msg: 'Güvenlik için defter kilitlendi.', keepKey: true });
  });
  window.addEventListener('pagehide', () => { flushDeb(); });
}

function jumpTo(id) {
  const it = model().map[id];
  if (!it) return;
  Object.assign(App.ui, { fcat: 'all', fst: 'all', fside: 'all', fgrp: 'cat' });
  App.ui.folded['c:' + it.c] = false; saveUI();
  $('#q').value = '';
  App.open.add(id);
  reveal(id);
}
function syncTur() {
  const t = TUR[$('#t-tur').value];
  $('#t-qwrap').firstChild.nodeValue = t.ql;
  $('#t-q').setAttribute('inputmode', t.f ? 'decimal' : 'numeric');
  if (!t.f && $('#t-q').value === '1') $('#t-q').value = '';
  if (t.f && !$('#t-q').value) $('#t-q').value = '1';
}

function initStatic() {
  $$('table.stack').forEach(tb => {
    const ths = $$('thead th', tb).map(th => th.textContent);
    $$('tbody tr', tb).forEach(tr => $$('td', tr).forEach((td, i) => { if (!td.dataset.l) td.dataset.l = ths[i] || ''; }));
  });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}

boot();
})();
