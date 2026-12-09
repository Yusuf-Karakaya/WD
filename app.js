/* Düğün Defteri — uygulama mantığı.
 * Veriler tarayıcıda AES-GCM (256 bit) ile şifrelenir; anahtar kullanıcının şifresinden PBKDF2 ile türetilir.
 * Claude artifact içinde: paylaşımlı veritabanı (db) — sunucuda yalnızca şifreli metin durur.
 * Bağımsız açıldığında (GitHub Pages, dosya): bu tarayıcının localStorage'ı, yine şifreli.
 */
(() => {
'use strict';

const D = window.DATA;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
const GEV = ['isteme', 'nisan', 'kina', 'dugun'];
const EV_CAT = { isteme: 'soz', nisan: 'nisan', kina: 'kina', nikah: 'resmi', dugun: 'dugun' };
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
const TB = [['late', 'Zamanı geçenler'], ['w', 'Önümüzdeki 7 gün'], ['m', '8–30 gün içinde'], ['q', '1–3 ay içinde'], ['h', '3–6 ay içinde'], ['y', '6 aydan sonra'], ['done', 'Tamamlanan ve gerekmeyenler']];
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
const DEF = { gelin: '', damat: '', dates: { isteme: '', nisan: '', kina: '', nikah: '', dugun: '' }, guests: { nisan: 100, kina: 80, dugun: 300 }, level: 'o', gold: D.goldDefault, opt: false, target: 0 };
const emptyState = () => ({ settings: clone(DEF), items: {}, guests: {}, gifts: {} });
let S = emptyState();

const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const num = (v, lo, hi) => { const n = +v; return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : 0; };
function normSettings(v) {
  v = v && typeof v === 'object' ? v : {};
  const o = clone(DEF);
  o.gelin = str(v.gelin, 40); o.damat = str(v.damat, 40);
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
  for (const e of GEV) if (ev[e]) o.ev[e] = 1;
  return o;
}
function normGift(v) {
  if (!v || typeof v !== 'object') return null;
  return { kim: str(v.kim, 80) || 'İsimsiz', s: okSide(v.s) || 'o', et: GEV.includes(v.et) ? v.et : 'dugun', tur: TUR[v.tur] ? v.tur : 'ceyrek', q: num(v.q, 0, 1e9), not: str(v.not, 200), ts: num(v.ts, 0, 1e15) };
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
  r.nikah = pd(d.nikah) || (est.nikah = 1, dug);
  r.kina = pd(d.kina) || (est.kina = 1, addD(dug, -1));
  r.nisan = pd(d.nisan) || (est.nisan = 1, addD(dug, -150));
  r.isteme = pd(d.isteme) || (est.isteme = 1, addD(r.nisan, -45));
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

function model() {
  const E = evDates(), t0 = today0(), list = [], map = {};
  const push = (b, st, cu) => {
    st = st || {};
    const it = Object.assign({}, b, { cu, side: okSide(st.s) || b.s, done: !!st.d, skip: !!st.sk, a: +st.a || 0, p: +st.p || 0, n: st.n || '', dd: st.dd || '' });
    it.due = (it.dd && pd(it.dd)) || addD(E.d[CAT[it.c].ref], -it.off);
    it.dl = diffD(it.due, t0);
    it.late = !E.sample && !it.done && !it.skip && it.dl < 0;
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
  async verify(lock) { try { return (await this.unseal(lock.chk)) === CHK; } catch (e) { return false; } },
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
const LOCK = 'plan/lock', SET = 'plan/settings', LKEY = 'dugun-defteri-v1';
const Store = {
  mode: null, db: null, lock: null, lockSeen: false, lsOK: Keep.ok, localData: null,
  want: new Map(), busy: new Set(), failed: new Map(), active: 0, waiters: [], unsubs: [], ready: false,

  path: (col, id) => col === 'settings' ? SET : col + '/' + id,
  put(col, id, v) {
    if (this.mode === 'local') return this.saveLocalSoon();
    if (this.mode !== 'db') return;
    this.queueWrite(this.path(col, id), v == null ? null : clone(v));
  },
  queueWrite(path, v) {
    this.want.set(path, v);
    if (!this.busy.has(path)) this.flush(path);
  },
  async flush(path) {
    this.busy.add(path);
    try {
      while (this.want.has(path)) {
        const v = this.want.get(path); this.want.delete(path);
        await this.doWrite(path, v);
      }
    } finally { this.busy.delete(path); }
  },
  async slot() { while (this.active >= 4) await new Promise(r => this.waiters.push(r)); this.active++; },
  release() { this.active--; const w = this.waiters.shift(); if (w) w(); },
  async doWrite(path, v) {
    await this.slot();
    try {
      for (let tries = 0; ; tries++) {
        try {
          const ref = this.db.doc(path);
          if (v === null) await ref.delete();
          else await ref.set(path === LOCK ? v : await Crypt.seal(v));
          if (this.failed.delete(path) && !this.failed.size && App.connKind === 'write') conn('');
          return true;
        } catch (e) {
          const code = (e && e.code) || 'unavailable';
          if ((code === 'unavailable' || code === 'resource_exhausted') && tries < 2) { await sleep(600 + Math.random() * 900 + tries * 1600); continue; }
          this.failed.set(path, v); writeFailed(code);
          return false;
        }
      }
    } finally { this.release(); }
  },
  retryFailed() { const f = [...this.failed]; this.failed.clear(); conn(''); for (const [p, v] of f) this.queueWrite(p, v); },
  async drain(ms = 8000) { const end = Date.now() + ms; while ((this.want.size || this.busy.size) && Date.now() < end) await sleep(80); },

  /* ----- db ----- */
  initDb(db) {
    this.mode = 'db'; this.db = db;
    const timer = setTimeout(() => { if (!this.lockSeen) gate('slow', { msg: 'Sunucuya ulaşılamadı; bağlantı bekleniyor…' }); }, 10000);
    try {
      this.unsubLock = db.doc(LOCK).onSnapshot(snap => {
        if (snap.metadata.fromCache) return;
        clearTimeout(timer);
        const l = snap.exists ? snap.data() : null;
        onLock(validLock(l) ? clone(l) : null);
      }, err => { clearTimeout(timer); if (!this.lockSeen) gate('error', { code: err && err.code }); else conn('Sunucuyla bağlantı kesildi. Yedeğinizi indirip saklayın.'); });
    } catch (e) { clearTimeout(timer); gate('error', { code: 'init' }); }
  },
  subscribeData() {
    this.ready = false;
    return new Promise(resolve => {
      const db = this.db, parts = { settings: 0, items: 0, guests: 0, gifts: 0 }, seq = {}, cache = new Map();
      const timer = setTimeout(() => { if (!this.ready && !App.started && App.unlocked) gate('slow', { msg: 'Veriler yükleniyor; bağlantı yavaş…' }); }, 10000);
      const done = () => { if (!this.ready && Object.values(parts).every(Boolean)) { this.ready = true; clearTimeout(timer); resolve(); } };
      const dec = async (key, b) => {
        if (!isB(b)) return undefined;
        const k = key + '|' + b.iv;
        if (cache.has(k)) return cache.get(k);
        try { const v = await Crypt.unseal(b); cache.set(k, v); return v; } catch (e) { return undefined; }
      };
      const onErr = err => {
        clearTimeout(timer);
        const code = err && err.code;
        if (!this.ready && !App.started) { gate('error', { code }); return; }
        if (code === 'revoked') conn('Bu defterle bağlantı kesildi. Değişiklikler kaydedilemiyor; yedeğinizi indirin.');
        else conn('Canlı bağlantı koptu.', { act: 'reconnect', t: 'Yeniden bağlan' });
      };
      try {
        this.unsubs.push(db.doc(SET).onSnapshot(async snap => {
          const conf = !snap.metadata.fromCache;
          if (!conf && !parts.settings) return;
          const my = seq.settings = (seq.settings || 0) + 1;
          const v = snap.exists ? await dec('s', snap.data()) : null;
          if (my !== seq.settings || !App.unlocked) return;
          if (!isDirty('settings', null)) S.settings = normSettings(v);
          if (conf) { parts.settings = 1; done(); }
          if (this.ready) App.remote();
        }, onErr));
        for (const col of ['items', 'guests', 'gifts']) {
          this.unsubs.push(db.collection(col).onSnapshot(async snap => {
            const conf = !snap.metadata.fromCache;
            if (!conf && !parts[col]) return;
            const my = seq[col] = (seq[col] || 0) + 1;
            const out = {};
            await Promise.all(snap.docs.map(async d => { const v = await dec(col + '/' + d.id, d.data()); if (v !== undefined) out[d.id] = v; }));
            if (my !== seq[col] || !App.unlocked) return;
            const cur = S[col], next = {};
            for (const [id, v] of Object.entries(out)) { const n = NORM[col](v, id); if (n) next[id] = n; }
            for (const id of new Set([...Object.keys(cur), ...Object.keys(next)])) if (isDirty(col, id)) { if (cur[id]) next[id] = cur[id]; else delete next[id]; }
            S[col] = next;
            if (conf) { parts[col] = 1; done(); }
            if (this.ready) App.remote();
          }, onErr));
        }
      } catch (e) { onErr({ code: 'init' }); }
    });
  },
  unsubData() { this.unsubs.forEach(u => { try { u(); } catch (e) { /* yok */ } }); this.unsubs = []; this.ready = false; },

  /* ----- yerel ----- */
  initLocal() {
    this.mode = 'local';
    try {
      const raw = localStorage.getItem(LKEY); this.lsOK = true;
      const o = raw ? JSON.parse(raw) : null;
      if (o && validLock(o.lock)) { this.lock = o.lock; this.localData = isB(o.data) ? o.data : null; }
    } catch (e) { this.lsOK = false; }
    this.lockSeen = true;
    afterLock();
  },
  saveLocalSoon() { clearTimeout(this.lt); this.lt = setTimeout(() => this.saveLocalNow(), 300); },
  saveLocalNow() {
    clearTimeout(this.lt);
    this.lp = (this.lp || Promise.resolve()).then(async () => {
      if (!Crypt.dek || this.mode !== 'local') return;
      const data = await Crypt.seal(S);
      this.localData = data;
      if (!this.lsOK) return;
      try { localStorage.setItem(LKEY, JSON.stringify({ v: 1, lock: Crypt.lock, data })); }
      catch (e) { conn('Tarayıcı kaydı başarısız oldu (depolama dolu ya da kapalı). Yedeği indirip saklayın.'); }
    }).catch(() => {});
    return this.lp;
  },
  async saveLock(lock) {
    if (this.mode === 'db') await this.db.doc(LOCK).set(lock);
    Crypt.lock = lock; this.lock = lock;
    if (this.mode === 'local') await this.saveLocalNow();
  },
  async wipe(progress) {
    this.want.clear(); cancelDeb(); Keep.clear();
    if (this.mode === 'local') { try { localStorage.removeItem(LKEY); } catch (e) { /* yok */ } this.lock = null; this.localData = null; return true; }
    const paths = [SET];
    for (const col of ['items', 'guests', 'gifts']) {
      try { const q = await this.db.collection(col).get(); q.docs.forEach(d => paths.push(col + '/' + d.id)); } catch (e) { /* yok */ }
    }
    let n = 0, ok = true;
    await Promise.all(paths.map(async p => { if (!(await this.doWrite(p, null))) ok = false; progress && progress(++n, paths.length); }));
    if (!(await this.doWrite(LOCK, null))) ok = false;
    if (ok) { this.lock = null; conn(''); }
    return ok;
  }
};

/* yazma beklemeleri (yazarken uzaktan gelen eski değer ezmesin) */
const deb = new Map();
const dkey = (col, id) => col === 'settings' ? 'settings' : col + '/' + id;
function putSoon(col, id, ms = 600) {
  const k = dkey(col, id);
  clearTimeout(deb.get(k) && deb.get(k).t);
  const fire = () => { deb.delete(k); Store.put(col, id, col === 'settings' ? S.settings : (S[col][id] || null)); };
  if (ms <= 0) { deb.delete(k); fire(); return; }
  deb.set(k, { t: setTimeout(fire, ms), fire });
}
function flushDeb() { for (const [k, v] of [...deb]) { clearTimeout(v.t); deb.delete(k); v.fire(); } }
function cancelDeb() { for (const v of deb.values()) clearTimeout(v.t); deb.clear(); }
function isDirty(col, id) { const k = dkey(col, id), p = Store.path(col, id); return deb.has(k) || Store.want.has(p) || Store.busy.has(p); }

function writeFailed(code) {
  if (code === 'invalid_argument') { App.readonly = true; conn('Değişiklikler kaydedilemiyor: bu defteri yalnızca görüntüleme izniniz var. Sayfa sahibinden sizi "Katkıda bulunan" olarak eklemesini isteyin.', null, 'write'); return; }
  if (code === 'quota_exceeded') { conn('Kayıt alanı doldu; son değişiklikler kaydedilemedi.', { act: 'retry', t: 'Tekrar dene' }, 'write'); return; }
  if (code === 'revoked' || code === 'not_granted' || /^capability/.test(code)) { conn('Bu defterle bağlantı kesildi; değişiklikler kaydedilemiyor. Yedeğinizi indirip saklayın.', null, 'write'); return; }
  conn('Bazı değişiklikler kaydedilemedi (bağlantı sorunu).', { act: 'retry', t: 'Tekrar dene' }, 'write');
}

/* ---------- Uygulama durumu ---------- */
const App = {
  unlocked: false, started: false, gateMode: '', busyGate: false, triedKey: false, readonly: false,
  view: 'liste', open: new Set(), groupIds: {}, connKind: '', deferred: false, inArtifact: false, dl: null,
  ui: { fcat: 'all', fst: 'all', fside: 'all', fgrp: 'cat', folded: {}, gside: 'all' },
  remote() {
    clearTimeout(this.rt);
    this.rt = setTimeout(() => {
      if (!this.started) return;
      if (editingDynamic()) { this.deferred = true; const M = model(); renderHero(M); renderStats(M); return; }
      this.deferred = false; renderAll();
    }, 80);
  }
};
const UIKEY = 'dugun-defteri-ui';
try { const u = JSON.parse(localStorage.getItem(UIKEY) || 'null'); if (u && typeof u === 'object') Object.assign(App.ui, u, { folded: u.folded && typeof u.folded === 'object' ? u.folded : {} }); } catch (e) { /* yok */ }
if (App.ui.fcat !== 'all' && !CAT[App.ui.fcat]) App.ui.fcat = 'all';
const saveUI = () => { try { localStorage.setItem(UIKEY, JSON.stringify(App.ui)); } catch (e) { /* yok */ } };
function editingDynamic() {
  const a = document.activeElement;
  return !!(a && a.matches && a.matches('input,textarea,select') && a.closest('#list .dt, #gList, #tList'));
}

function conn(msg, btn, kind = 'info') {
  const c = $('#conn');
  if (!msg) { c.hidden = true; c.innerHTML = ''; App.connKind = ''; return; }
  c.innerHTML = `<span>${esc(msg)}</span>${btn ? `<button type="button" class="btn ghost small" data-act="${esc(btn.act)}">${esc(btn.t)}</button>` : ''}`;
  c.hidden = false; App.connKind = kind;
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
  const shared = Store.mode === 'db';
  const rem = Keep.ok ? '<label class="check"><input type="checkbox" name="rem"> Bu cihazda açık kalsın</label>' : '';
  const show = '<label class="check"><input type="checkbox" data-gact="show"> Şifreyi göster</label>';
  const msg = o.msg ? `<p class="gmsg" role="status">${esc(o.msg)}</p>` : '';
  let h = '';
  switch (mode) {
    case 'loading':
      h = `<p class="gsub" role="status">${esc(o.msg || 'Defter açılıyor…')}</p>`; break;
    case 'slow':
      h = `<p class="gsub" role="status">${esc(o.msg || 'Bağlantı bekleniyor…')}</p>${o.local ? '<button type="button" class="btn ghost" data-gact="local">Bu tarayıcıda kaydederek devam et</button>' : ''}`; break;
    case 'nocrypto':
      h = '<h2>Bu tarayıcı şifrelemeyi desteklemiyor</h2><p class="gsub">Defter verilerinizi şifreleyerek sakladığı için güncel bir tarayıcı (Chrome, Safari, Firefox, Edge) ve güvenli bağlantı (https) gerekiyor.</p>'; break;
    case 'error':
      h = `<h2>Defter açılamadı</h2><p class="gsub">Kayıtlara ulaşılamadı${o.code ? ` (${esc(o.code)})` : ''}. Sayfaya erişim izninizi ve bağlantınızı kontrol edip yeniden deneyin.</p><button type="button" class="btn" data-gact="reload">Yeniden dene</button>`; break;
    case 'setup':
      h = `<h2>Defterinize şifre koyun</h2>${msg}
        <p class="gsub">Listeniz, tutarlarınız, davetlileriniz ve takı kayıtlarınız bu şifreyle <b>şifrelenerek</b> saklanır. Şifreyi bilmeyen kimse içeriği okuyamaz${shared ? ', sayfaya erişebilen biri bile' : ''}.</p>
        <form class="gform" data-gform="setup" autocomplete="on">
          <input type="text" name="username" autocomplete="username" value="Düğün Defteri" class="sr" tabindex="-1" aria-hidden="true">
          <label>Şifre (en az 6 karakter)<input type="password" name="pw" autocomplete="new-password" minlength="6" required></label>
          <label>Şifre tekrar<input type="password" name="pw2" autocomplete="new-password" required></label>
          <div class="gchk">${show}${rem}</div>
          <p class="gerr" role="alert"></p>
          <button class="btn" type="submit">Şifreyi oluştur ve başla</button>
        </form>
        <p class="hint">Şifreyi unutursanız veriler <b>kurtarılamaz</b>; güvenli bir yere not edin.${shared ? ' Eşiniz de bu sayfayı aynı şifreyle açar.' : ''}</p>`; break;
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
        <p class="gsub">Veriler şifrenizle şifrelendiği için şifre olmadan <b>hiç kimse</b> (biz dahil) onları açamaz. ${shared ? 'Eşiniz şifreyi biliyorsa ondan isteyin. ' : ''}Bir yedek dosyanız varsa yeni defter açtıktan sonra eski şifresiyle yükleyebilirsiniz.</p>
        <p class="gsub">Tek seçenek defteri tamamen silip yeni şifreyle baştan başlamak.</p>
        <form class="gform" data-gform="wipe">
          <label class="check"><input type="checkbox" name="sure" required> Anladım, ${shared ? 'bu sayfadaki ' : 'bu tarayıcıdaki '}tüm kayıtlar kalıcı olarak silinecek</label>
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

async function onLock(lock) {
  const first = !Store.lockSeen;
  Store.lockSeen = true; Store.lock = lock;
  if (!App.unlocked) {
    if (App.busyGate) return;
    const m = App.gateMode;
    if (first || m === 'slow' || m === 'loading' || (m === 'setup' && lock) || ((m === 'unlock' || m === 'forgot') && !lock)) afterLock();
    return;
  }
  if (!lock) return lockNow({ wiped: true, msg: 'Defter başka bir cihazda tamamen silindi.' });
  if (await Crypt.verify(lock)) { Crypt.lock = lock; return; }
  lockNow({ wiped: true, msg: 'Defter başka bir cihazda yeni bir şifreyle yeniden oluşturuldu.' });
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
  App.unlocked = true; App.readonly = false;
  if (fresh) S = emptyState();
  else if (Store.mode === 'db') { S = emptyState(); gate('loading', { msg: 'Defter açılıyor…' }); await Store.subscribeData(); }
  else {
    S = emptyState();
    if (Store.localData) { try { S = norm(await Crypt.unseal(Store.localData)); } catch (e) { conn('Kayıtlı veriler okunamadı.'); } }
  }
  if (fresh && Store.mode === 'db') { gate('loading'); await Store.subscribeData(); }
  if (!App.unlocked) return;
  start();
}

async function lockNow(o = {}) {
  if (!App.unlocked) return;
  if (o.wiped) { cancelDeb(); Store.want.clear(); }
  else { flushDeb(); if (Store.mode === 'local') await Store.saveLocalNow(); else await Store.drain(); }
  if (!o.keepKey) Keep.clear();
  Store.unsubData();
  Crypt.forget();
  App.unlocked = false; App.started = false; App.triedKey = true; App.open.clear();
  S = emptyState();
  const d = $('#dlg'); if (d.open) d.close();
  clearDOM();
  conn('');
  gate(Store.lock ? 'unlock' : 'setup', { msg: o.msg });
}
function clearDOM() {
  ['#list', '#budget', '#gList', '#tList', '#gSum', '#tSum', '#stats', '#route', '#count', '#bLevels', '#bLead', '#listInfo', '#secInfo', '#storeInfo'].forEach(s => { const e = $(s); if (e) e.innerHTML = ''; });
  $('#couple').textContent = '';
  $$('#v-ayarlar input, #v-butce input, #q, #gq').forEach(i => { if (i.type === 'checkbox') i.checked = false; else if (i.type !== 'file') i.value = ''; });
}

async function submitGate(f) {
  const kind = f.dataset.gform;
  if (kind === 'setup') {
    const pw = f.pw.value, pw2 = f.pw2.value;
    if (pw.length < 6) return gerr(f, 'Şifre en az 6 karakter olmalı.');
    if (pw !== pw2) return gerr(f, 'İki şifre birbirini tutmuyor.');
    gerr(f, ''); gbusy(f, true, 'Şifreleniyor…'); App.busyGate = true;
    try {
      if (Store.mode === 'db') {
        const snap = await Store.db.doc(LOCK).get();
        if (snap.exists && validLock(snap.data())) { Store.lock = clone(snap.data()); App.busyGate = false; gate('unlock', { msg: 'Bu defter için az önce bir şifre oluşturulmuş. O şifreyle açın.' }); return; }
      }
      const lock = await Crypt.create(pw);
      if (Store.mode === 'db') await Store.db.doc(LOCK).set(lock);
      Store.lock = lock;
      if (f.rem && f.rem.checked) Keep.set(Crypt.raw);
      App.busyGate = false;
      if (Store.mode === 'local') { S = emptyState(); await Store.saveLocalNow(); }
      await unlocked(true);
      toast('Defteriniz hazır ve şifreli.');
    } catch (e) {
      App.busyGate = false; Crypt.forget(); gbusy(f, false);
      gerr(f, e && e.code === 'invalid_argument' ? 'Bu defteri oluşturma izniniz yok. Sayfa sahibinden sizi "Katkıda bulunan" olarak eklemesini isteyin.' : 'Kaydedilemedi; bağlantınızı kontrol edip tekrar deneyin.');
    }
  } else if (kind === 'unlock') {
    const pw = f.pw.value;
    if (!pw) return;
    gerr(f, ''); gbusy(f, true, 'Açılıyor…'); App.busyGate = true;
    const ok = await Crypt.open(Store.lock, pw);
    App.busyGate = false;
    if (!ok) { gbusy(f, false); gerr(f, 'Şifre yanlış.'); f.pw.select(); return; }
    if (f.rem && f.rem.checked) Keep.set(Crypt.raw);
    await unlocked(false);
  } else if (kind === 'wipe') {
    if (!f.sure.checked) return;
    gbusy(f, true, 'Siliniyor…'); App.busyGate = true;
    const ok = await Store.wipe((n, t) => { const b = f.querySelector('[type=submit]'); if (b) b.textContent = `Siliniyor… ${n}/${t}`; });
    App.busyGate = false;
    if (!ok) { gbusy(f, false); gerr(f, 'Bazı kayıtlar silinemedi. Silme izniniz olmayabilir ya da bağlantı koptu.'); return; }
    Store.lock = null; App.triedKey = true;
    gate('setup', { msg: 'Defter silindi. Yeni bir şifre belirleyin.' });
  }
}

/* ---------- Başlat ---------- */
async function boot() {
  initStatic();
  bindGate();
  if (!Crypt.ok) return gate('nocrypto');
  gate('loading');
  const cl = window.claude;
  App.inArtifact = !!(cl && typeof cl.use === 'function');
  if (App.inArtifact) {
    cl.use('downloads').then(d => { App.dl = d || null; }).catch(() => {});
    const dbP = cl.use('db').catch(() => null);
    let db = await Promise.race([dbP, sleep(10000).then(() => 'wait')]);
    if (db === 'wait') {
      gate('slow', { msg: 'Ortak kayıt bağlantısı bekleniyor…', local: true });
      db = await dbP;
      if (App.choseLocal) return;
    }
    if (db) return Store.initDb(db);
  }
  Store.initLocal();
}

let bound = false;
function start() {
  App.started = true;
  document.body.classList.remove('gated');
  const g = $('#gate'); if (g) g.remove();
  if (!bound) { bound = true; bindApp(); }
  if (Store.mode === 'local' && App.inArtifact) conn('Bu görünümde ortak kayıt kullanılamıyor; veriler yalnızca bu tarayıcıda (şifreli) saklanıyor. Düzenli yedek alın.');
  else if (Store.mode === 'local' && !Store.lsOK) conn('Bu tarayıcı kalıcı kayda izin vermiyor; sayfayı kapatınca değişiklikler kaybolur. Ayarlar\'dan yedek indirin.');
  setView((location.hash || '').slice(1) || App.view, true);
}

/* ---------- Görünümler ---------- */
const VIEWS = ['liste', 'butce', 'davetli', 'taki', 'rehber', 'ayarlar'];
function setView(v, initial) {
  if (!VIEWS.includes(v)) v = 'liste';
  App.view = v;
  $$('.view').forEach(s => { s.hidden = s.id !== 'v-' + v; });
  $$('#tabs a').forEach(a => { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const a = $('#tabs a[aria-current=page]');
  if (a) { const c = a.parentElement; if (a.offsetLeft < c.scrollLeft || a.offsetLeft + a.offsetWidth > c.scrollLeft + c.clientWidth) c.scrollLeft = a.offsetLeft - 16; }
  renderAll();
  if (App.jump) {
    const el = document.getElementById('it-' + App.jump); App.jump = null;
    if (el) { el.scrollIntoView({ block: 'center' }); el.querySelector('.ib').focus({ preventScroll: true }); }
    return;
  }
  if (!initial) { const top = $('#tabs').offsetTop; if (window.scrollY > top) window.scrollTo(0, top); }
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
  renderHero(M); renderStats(M);
  if (App.view === 'liste') renderList(M);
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

/* ----- Üst bant ----- */
function renderHero(M) {
  const st = S.settings, E = M.E, t0 = M.t0;
  $('#couple').textContent = st.gelin || st.damat ? `${st.gelin || 'Gelin'} & ${st.damat || 'Damat'}` : "İsteme'den balayına eksiksiz plan";
  const dd = diffD(E.d.dugun, t0);
  let c;
  if (E.sample) c = '<span>Düğün tarihini<br>henüz girmediniz</span><button type="button" class="cta" data-go="ayarlar">Tarih seçin</button>';
  else if (dd > 0) c = `<b>${NF.format(dd)}</b><span>gün kaldı<br><small>${esc(fDateW(E.d.dugun))}</small></span>`;
  else if (dd === 0) c = '<b>Bugün</b><span>düğün günü!<br><small>Mutluluklar</small></span>';
  else c = `<span>Evliliğinizin ${NF.format(-dd + 1)}. günü<br><small>Bir ömür mutluluklar</small></span>`;
  $('#count').innerHTML = c;

  const prog = {};
  for (const e of D.events) prog[e.id] = [0, 0];
  for (const it of M.list) {
    if (it.skip || it.off < 0) continue;
    const r = prog[CAT[it.c].ref]; r[1]++; if (it.done) r[0]++;
  }
  const stops = D.events.map(e => ({ e, d: E.d[e.id], est: !!E.est[e.id] })).sort((a, b) => a.d - b.d || a.e.i - b.e.i);
  const nextI = stops.findIndex(s => s.d >= t0);
  let html = stops.map((s, i) => {
    const [dn, tot] = prog[s.e.id]; const p = tot ? Math.round(dn / tot * 100) : 0;
    const cls = s.d < t0 ? ' past' : i === nextI ? ' next' : '';
    return `<li class="stop${cls}"><a href="#liste" data-ev="${s.e.id}" aria-label="${esc(s.e.t)}: ${esc(fDate(s.d))}${s.est ? ' (tahmini)' : ''}, görevlerin yüzde ${p}'i tamam"><span class="ring" style="--p:${p}"><i>${p}%</i></span><b>${esc(s.e.s)}</b><small class="${s.est ? 'est' : ''}">${esc(fDateS(s.d))}</small></a></li>`;
  }).join('');
  let pos;
  if (t0 < stops[0].d) pos = 4;
  else if (t0 > stops[4].d) pos = 96;
  else {
    let i = 0; while (i < 4 && !(t0 >= stops[i].d && t0 < stops[i + 1].d)) i++;
    if (i >= 4) pos = 90;
    else { const span = stops[i + 1].d - stops[i].d; pos = 10 + 20 * (i + (span > 0 ? (t0 - stops[i].d) / span : 0)); }
  }
  html += `<li class="today" style="left:${pos.toFixed(1)}%" aria-hidden="true">Bugün</li>`;
  $('#route').innerHTML = html;
  const note = $('#heroNote');
  const estN = Object.keys(E.est).length;
  if (E.sample) { note.innerHTML = 'Tarihler örnek: düğün tarihini girince tüm görevlerin son tarihleri ona göre hesaplanır. <button type="button" class="linkbtn" data-go="ayarlar">Tarihleri girin</button>'; note.hidden = false; }
  else if (estN) { note.textContent = '≈ işaretli tarihler düğün tarihine göre tahmin edildi; Ayarlar\'dan değiştirebilirsiniz.'; note.hidden = false; }
  else note.hidden = true;
}

/* ----- Özet kutuları ----- */
function renderStats(M) {
  const act = M.list.filter(i => !i.skip);
  const dn = act.filter(i => i.done).length;
  const late = act.filter(i => i.late).length;
  const week = act.filter(i => !i.done && i.dl >= 0 && i.dl <= 7).length;
  const T = totals(M);
  const pct = act.length ? Math.round(dn / act.length * 100) : 0;
  const tg = S.settings.target;
  $('#stats').innerHTML = `
    <div class="stat"><span>Tamamlanan</span><b>${dn} / ${act.length}</b><div class="ribbon" role="img" aria-label="Yüzde ${pct}"><i style="width:${pct}%"></i></div></div>
    <div class="stat"><span>Zamanı geçen</span><b class="${late ? 'late' : ''}">${late}</b><small>Önümüzdeki 7 gün: ${week} görev</small></div>
    <div class="stat"><span>Tahmini bütçe · ${LV[S.settings.level]}</span><b>${shortTL(T.total)}</b><small>${tg ? `Hedef ${shortTL(tg)} (%${Math.round(T.total / tg * 100)})` : `${T.nA} kalemde anlaşma var`}</small></div>
    <div class="stat"><span>Ödenen</span><b>${shortTL(T.paid)}</b><small>Anlaşmalardan kalan: ${shortTL(T.remain)}</small></div>`;
}

/* ----- Yapılacaklar ----- */
function isFolded(key) {
  const f = App.ui.folded;
  if (key in f) return !!f[key];
  if (key.startsWith('c:')) return key !== 'c:plan';
  return key === 't:h' || key === 't:y' || key === 't:done';
}
const bucket = it => it.done || it.skip ? 'done' : it.late ? 'late' : it.dl <= 7 ? 'w' : it.dl <= 30 ? 'm' : it.dl <= 90 ? 'q' : it.dl <= 180 ? 'h' : 'y';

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

function renderList(M) {
  const u = App.ui;
  $('#fcat').value = u.fcat; $('#fst').value = u.fst;
  segSet('#fside', u.fside); segSet('#fgrp', u.fgrp);
  const q = $('#q').value.trim();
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
    const folded = !q && isFolded(g.key);
    return `<section class="grp${folded ? ' folded' : ''}" data-g="${esc(g.key)}" data-t="${esc(g.title)}">
      <button type="button" class="gh" aria-expanded="${!folded}">${groupHead(g.title, g.list)}</button>
      ${folded ? '' : `<ul class="list">${g.list.map(it => rowHTML(it, timeMode)).join('')}</ul>`}
      ${g.c && !folded ? `<button type="button" class="gadd" data-act="addto" data-c="${g.c}">+ ${esc(CAT[g.c].t)} bölümüne kalem ekle</button>` : ''}
    </section>`;
  }).join('');
  $('#list').innerHTML = html || `<div class="empty"><p>Bu filtreye uyan görev yok.</p><button type="button" class="btn ghost small" data-act="clearf">Filtreleri temizle</button></div>`;
  const late = list.filter(i => i.late).length;
  $('#listInfo').innerHTML = `${list.length} görev${late ? ` · <b class="lt">${late} tanesinin zamanı geçti</b>` : ''}`;
  const allF = groups.length && groups.every(g => isFolded(g.key));
  $('[data-act=foldall]').textContent = allF ? 'Tümünü aç' : 'Tümünü daralt';
}
function groupHead(title, list) {
  const act = list.filter(i => !i.skip);
  const dn = act.filter(i => i.done).length, lt = act.filter(i => i.late).length;
  const sum = list.reduce((s, i) => s + (counts(i) ? planOf(i) : 0), 0);
  const pct = act.length ? Math.round(dn / act.length * 100) : 0;
  return `<span class="gt">${esc(title)}</span><span class="ge">${sum ? '~' + shortTL(sum) : ''}</span><span class="gm"><span>${dn}/${act.length} tamam${lt ? ` · <span class="lt">${lt} gecikmiş</span>` : ''}</span><span class="ribbon"><i style="width:${pct}%"></i></span></span>`;
}
function whenLabel(it) {
  if (it.done) return '';
  if (it.skip) return 'Gerek yok';
  const d = it.dl;
  if (d < 0) return it.late ? `${esc(fDateS(it.due))} · ${-d} gün geçti` : 'Şimdi';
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
  if (it.o) meta.push('<span class="tag opt">Opsiyonel</span>');
  if (it.cu) meta.push('<span class="tag opt">Sizin kaleminiz</span>');
  if (showCat) meta.push(`<span>${esc(CAT[it.c].t)}</span>`);
  const w = whenLabel(it); if (w) meta.push(`<span class="when">${w}</span>`);
  if (it.n) meta.push('<span class="tag note">Not var</span>');
  return `<span class="tt">${esc(it.t)}</span><span class="am">${am}</span><span class="mt">${meta.join('')}</span>`;
}
function rowHTML(it, showCat) {
  const open = App.open.has(it.id), id = esc(it.id);
  return `<li class="it${it.done ? ' done' : ''}${it.skip ? ' skip' : ''}${it.late ? ' late' : ''}${open ? ' open' : ''}" id="it-${id}" data-id="${id}">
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
      <label>Anlaşılan tutar (₺)<input id="f-${id}-a" data-f="a" inputmode="numeric" autocomplete="off" value="${it.a ? NF.format(it.a) : ''}" placeholder="${mx > 0 ? 'örn. ' + NF.format(est(it)) : 'Varsa'}"></label>
      <label>Ödenen (₺)<input id="f-${id}-p" data-f="p" inputmode="numeric" autocomplete="off" value="${it.p ? NF.format(it.p) : ''}" placeholder="0"></label>
      <label>Son tarih${it.dd ? ' (elle)' : ''}<input id="f-${id}-dd" data-f="dd" type="date" value="${ymd(it.due)}"></label>
      ${it.cu ? `<label>Tahmini tutar (₺)<input id="f-${id}-mx" data-f="mx" inputmode="numeric" autocomplete="off" value="${it.mx ? NF.format(it.mx) : ''}"></label>` : ''}
    </div>
    <label>Not: firma, telefon, kapora, model…<textarea id="f-${id}-n" data-f="n" rows="2" maxlength="2000">${esc(it.n)}</textarea></label>
    <div class="acts">
      <span class="side-l">Kim karşılıyor</span><div class="seg" role="group" aria-label="Taraf" data-side-of="${id}">${sides}</div>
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
    li.classList.toggle('done', it.done); li.classList.toggle('skip', it.skip); li.classList.toggle('late', it.late);
    li.querySelector('.ib').innerHTML = sumHTML(it, App.ui.fgrp === 'time');
    const calc = li.querySelector('.calc');
    if (calc && it.cu) { const [mn, mx] = rng(it); calc.textContent = mx > 0 ? `Piyasa aralığı ${rangeTL(mn, mx)}` : ''; }
    updGroupHead(li, M);
  }
  renderHero(M); renderStats(M);
}
function rerow(id, focusSel) {
  const li = document.getElementById('it-' + id);
  if (!li) return renderAll();
  const M = model(), it = M.map[id];
  if (!it) { const g = li.closest('.grp'); li.remove(); if (g) updGroupHead(g, M); renderHero(M); renderStats(M); return; }
  const tmp = document.createElement('ul');
  tmp.innerHTML = rowHTML(it, App.ui.fgrp === 'time');
  const nl = tmp.firstElementChild;
  li.replaceWith(nl);
  updGroupHead(nl, M); renderHero(M); renderStats(M);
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
  segSet('#blevel', st.level);
  setVal('#s-gdugun', NF.format(st.guests.dugun)); setVal('#s-gnisan', NF.format(st.guests.nisan)); setVal('#s-gkina', NF.format(st.guests.kina));
  setVal('#s-gold', NF.format(st.gold)); setVal('#s-target', st.target ? NF.format(st.target) : '');
  $('#s-opt').checked = st.opt;
  $('#goldHint').textContent = `Altın kalemleri (takı setleri, bilezik, çeyrek, avuç altını) gram ${tl(st.gold)} üzerinden 22 ayar ve işçilikle hesaplanır. ${D.priceDate} itibarıyla gram altın ~6.211 ₺ idi; güncel fiyatı girin.`;
  const T = totals(M), TL = { e: totals(M, 'e').total, o: totals(M, 'o').total, l: totals(M, 'l').total };
  $('#bLevels').innerHTML = ['e', 'o', 'l'].map(l => `<div class="${l === st.level ? 'on' : ''}"><span>${LV[l]}</span><b>${shortTL(TL[l])}</b></div>`).join('');
  $('#bLead').innerHTML = `${LV[st.level]} seviyede tahmini toplam <b>${tl(T.total)}</b>. Ekonomik piyasa aralığının alt ucunu, Lüks üst ucunu alır. Anlaşılan tutar girdiğiniz ${T.nA} kalemde tahmin yerine o tutar kullanılır${st.opt ? '' : '; opsiyonel kalemler hariç'}.`;

  let h = '';
  if (st.target > 0) {
    const p = T.total / st.target * 100;
    h += `<div class="target"><h3>Hedef bütçe</h3><p>Hedef ${tl(st.target)} · tahmin ${tl(T.total)} · ${p > 100 ? `<b class="lt">${shortTL(T.total - st.target)} aşıyor</b>` : `${shortTL(st.target - T.total)} pay kalıyor`}</p><div class="ribbon${p > 100 ? ' over' : ''}" role="img" aria-label="Hedefin yüzde ${Math.round(p)}'i"><i style="width:${Math.min(100, p).toFixed(1)}%"></i></div></div>`;
  }
  const tot = T.total || 1;
  h += '<h3>Kim ne kadar karşılıyor</h3><div class="sides">' + ['k', 'e', 'o'].map(s => `<div class="sidec ${s}"><h4>${SIDE[s]}</h4><b>${shortTL(T.side[s])}</b><p>%${Math.round(T.side[s] / tot * 100)} · ödenen ${shortTL(T.sideP[s])}</p></div>`).join('') + '</div>';
  h += `<div class="stackbar" role="img" aria-label="Kız tarafı yüzde ${Math.round(T.side.k / tot * 100)}, erkek tarafı yüzde ${Math.round(T.side.e / tot * 100)}, ortak yüzde ${Math.round(T.side.o / tot * 100)}">${['k', 'e', 'o'].map(s => `<i style="width:${(T.side[s] / tot * 100).toFixed(2)}%;background:var(--${s})"></i>`).join('')}</div>`;
  h += '<p class="hint">Taraflar geleneksel dağılıma göre atanmıştır; her kalemin tarafını Yapılacaklar listesinde değiştirebilirsiniz.</p>';

  const cats = D.cats.map(c => ({ c, v: (T.cat[c.id] || {}).v || 0, p: (T.cat[c.id] || {}).p || 0, a: (T.cat[c.id] || {}).a || 0 })).filter(x => x.v > 0 || x.p > 0);
  const mxv = Math.max(1, ...cats.map(x => x.v));
  h += '<h3>Bölümlere göre</h3><div class="legend"><span><i style="background:color-mix(in srgb, var(--red) 30%, transparent)"></i>Plan / tahmin</span><span><i style="background:var(--red)"></i>Ödenen</span></div><div class="bars">';
  h += [...cats].sort((a, b) => b.v - a.v).map(x => `<div class="bar"><span class="bl">${esc(x.c.t)}</span><span class="bt"><i style="width:${(x.v / mxv * 100).toFixed(1)}%"></i><u style="width:${(Math.min(x.p, x.v) / mxv * 100).toFixed(1)}%"></u></span><span class="bv">${shortTL(x.v)}</span></div>`).join('');
  h += '</div>';

  const pay = M.list.filter(i => !i.skip && i.a > 0 && i.p < i.a).sort((a, b) => a.due - b.due);
  h += '<h3>Kalan ödemeler</h3>';
  h += pay.length ? '<ul class="pay">' + pay.map(i => `<li><a href="#liste" data-item="${esc(i.id)}">${esc(i.t)}</a><b>${tl(i.a - i.p)}</b><small>${esc(CAT[i.c].t)} · son tarih ${esc(fDateS(i.due))}${i.late ? ' · <span class="lt">gecikti</span>' : ''} · anlaşılan ${tl(i.a)}, ödenen ${tl(i.p)}</small></li>`).join('') + '</ul>'
    : '<p class="hint">Bir kaleme anlaşılan tutar girdiğinizde kalan ödemeler burada son tarih sırasıyla listelenir.</p>';

  h += `<h3>Tablo</h3><div class="scroll"><table class="stack"><thead><tr><th>Bölüm</th><th class="n">Plan</th><th class="n">Anlaşılan</th><th class="n">Ödenen</th><th class="n">Kalan</th></tr></thead><tbody>`;
  h += cats.map(x => `<tr><td data-l="Bölüm">${esc(x.c.t)}</td><td class="n" data-l="Plan">${tl(x.v)}</td><td class="n" data-l="Anlaşılan">${x.a ? tl(x.a) : '–'}</td><td class="n" data-l="Ödenen">${x.p ? tl(x.p) : '–'}</td><td class="n" data-l="Kalan">${tl(Math.max(0, x.v - x.p))}</td></tr>`).join('');
  h += `</tbody><tfoot><tr><td data-l="">Toplam</td><td class="n" data-l="Plan">${tl(T.total)}</td><td class="n" data-l="Anlaşılan">${tl(T.agreed)}</td><td class="n" data-l="Ödenen">${tl(T.paid)}</td><td class="n" data-l="Kalan">${tl(Math.max(0, T.total - T.paid))}</td></tr></tfoot></table></div>`;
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
  const sum = guestSums();
  let s = '';
  if (!G.length) s = '<p class="hint">Henüz davetli eklenmedi. Aşağıdan aile aile ekleyin; Bütçe\'deki kişi sayılarını bu listeden güncelleyebilirsiniz.</p>';
  else {
    s = '<div class="sumgrid">' + GEV.map(e => { const x = sum[e]; return `<div class="sumc"><h4>${esc(EV[e].t)}</h4><b>${NF.format(x.inv)}</b><p>kişi · ${x.hh} hane · kız ${x.k}, erkek ${x.e}, ortak ${x.o}</p><p>${x.yes} geliyor · ${x.no} gelmiyor</p></div>`; }).join('') + '</div>';
    const st = S.settings.guests;
    const diff = ['nisan', 'kina', 'dugun'].some(e => sum[e].inv && sum[e].inv !== st[e]);
    s += `<div class="btnrow" style="margin-bottom:14px">${diff ? '<button type="button" class="btn ghost small" data-act="syncguests">Bütçedeki kişi sayılarını bu listeden al</button>' : ''}<button type="button" class="btn ghost small" data-act="exportguests">Listeyi indir (CSV)</button></div>`;
  }
  $('#gSum').innerHTML = s;
}
function renderGuestList() {
  const G = Object.entries(S.guests).map(([id, g]) => Object.assign({ id }, g));
  const q = lower($('#gq').value.trim()), side = App.ui.gside;
  const list = G.filter(g => (side === 'all' || g.s === side) && (!q || lower(g.ad + ' ' + g.gr + ' ' + g.tel).includes(q))).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  $('#gList').innerHTML = list.length ? '<ul class="cards">' + list.map(g => {
    const id = esc(g.id), tel = g.tel.replace(/[^\d+]/g, '');
    return `<li class="gcard" data-gid="${id}">
      <div><div class="gn">${esc(g.ad)}</div><div class="gmeta"><span class="tag ${g.s}">${SIDE_S[g.s]}</span>${g.gr ? `<span>${esc(g.gr)}</span>` : ''}${tel ? `<a href="tel:${esc(tel)}">${esc(g.tel)}</a>` : ''}</div></div>
      <button type="button" class="x" data-act="gdel" aria-label="Sil: ${esc(g.ad)}">×</button>
      <div class="gctl"><label class="gnl">Kişi<input class="gnum" id="gn-${id}" data-gf="n" inputmode="numeric" value="${g.n}" aria-label="Kişi sayısı: ${esc(g.ad)}"></label>
        ${GEV.map(e => `<button type="button" class="chip" data-act="gev" data-e="${e}" aria-pressed="${!!g.ev[e]}">${esc(EV[e].s)}</button>`).join('')}
        <select id="gr-${id}" data-gf="r" aria-label="Katılım: ${esc(g.ad)}">${Object.entries(RSVP).map(([k, t]) => `<option value="${k}"${g.r === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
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
  if (!L.length) s = '<p class="hint">Henüz kayıt yok. Takılar takıldıkça veya sonradan sayarken buraya ekleyin.</p>';
  else {
    const tot = L.reduce((x, g) => x + giftVal(g), 0);
    const side = { k: 0, e: 0, o: 0 }; L.forEach(g => side[g.s] += giftVal(g));
    const cnt = {}; L.forEach(g => cnt[g.tur] = (cnt[g.tur] || 0) + g.q);
    const goldTxt = Object.keys(TUR).filter(k => TUR[k].f && cnt[k]).map(k => `${NF2.format(cnt[k])} ${TUR[k].u} ${lower(TUR[k].t)}`).join(' · ');
    const cash = (cnt.tl || 0) + (cnt.doviz || 0);
    s = `<div class="sumgrid"><div class="sumc"><h4>Toplam tahmini değer</h4><b>${shortTL(tot)}</b><p>${L.length} kayıt · gram ${tl(S.settings.gold)} üzerinden</p></div>
      <div class="sumc"><h4>Taraflara göre</h4><p>Kız tarafı ${shortTL(side.k)}<br>Erkek tarafı ${shortTL(side.e)}<br>Ortak / dost ${shortTL(side.o)}</p></div>
      <div class="sumc"><h4>Neler takıldı</h4><p>${goldTxt || 'Altın yok'}${cash ? `<br>Para ve döviz: ${tl(cash)}` : ''}</p></div></div>
      <div class="btnrow" style="margin-bottom:14px"><button type="button" class="btn ghost small" data-act="exportgifts">Listeyi indir (CSV)</button></div>`;
  }
  $('#tSum').innerHTML = s;
  $('#tList').innerHTML = GEV.map(e => {
    const g = L.filter(x => x.et === e).sort((a, b) => b.ts - a.ts);
    if (!g.length) return '';
    const sub = g.reduce((x, y) => x + giftVal(y), 0);
    return `<h3 class="tgh">${esc(EV[e].t)} <span>${shortTL(sub)}</span></h3><ul class="cards">` + g.map(x => `<li class="gcard tcard" data-tid="${esc(x.id)}">
      <div><div class="gn">${esc(x.kim)}</div><div class="gmeta"><span class="tag ${x.s}">${SIDE_S[x.s]}</span><span>${esc(fmtQ(x))}</span>${x.not ? `<span>${esc(x.not)}</span>` : ''}</div></div>
      <span class="tval">${tl(giftVal(x))}</span>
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
    s.textContent = st.dates[k] ? fDateW(pd(st.dates[k])) : (M.E.est[k] ? `Boş · tahmini ${fDate(M.E.d[k])}` : '');
  }
  $('#s-remember').checked = Keep.on();
  $('#s-remember').disabled = !Keep.ok;
  const shared = Store.mode === 'db';
  $('#secInfo').innerHTML = (shared
    ? 'Defteriniz bu sayfanın veritabanında <b>şifrenizle şifrelenmiş</b> (AES-256) olarak saklanıyor. Sunucuda ve sayfayı görebilen herkeste yalnızca okunamaz şifreli metin bulunur; içeriği yalnızca şifreyi bilen açabilir.'
    : 'Defteriniz bu tarayıcıda <b>şifrenizle şifrelenmiş</b> (AES-256) olarak saklanıyor; şifre olmadan okunamaz.')
    + ' Şifre hiçbir yere gönderilmez ve kaybolursa kurtarılamaz. Ekrandan ayrılıp 15 dakika sonra dönerseniz defter kendiliğinden kilitlenir (cihazda açık kalsın seçili değilse).';
  $('#storeInfo').innerHTML = shared
    ? 'Değişiklikler anında kaydedilir. Eşiniz bu sayfaya <b>Katkıda bulunan</b> olarak erişebiliyorsa aynı şifreyle aynı defteri görür ve düzenler. Yedek dosyası da şifrelidir; CSV dışa aktarımı <b>şifresizdir</b>, dikkatli saklayın.'
    : 'Kayıt bu cihazdaki tarayıcıdadır. Başka cihaza geçmek için yedeği indirip orada "Yedekten yükle" ile açın. Yedek dosyası şifrelidir (aynı şifreyle açılır); CSV dışa aktarımı <b>şifresizdir</b>.';
  $('#printBtn').hidden = App.inArtifact;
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
    d.addEventListener('close', () => end(null), { once: true });
    d.showModal();
    const first = f.querySelector('input:not([type=checkbox]):not([readonly]), select, textarea:not([readonly])');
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

function chpwDlg() {
  return dialog({
    title: 'Şifreyi değiştir', ok: 'Değiştir',
    body: `<input type="text" name="username" autocomplete="username" value="Düğün Defteri" class="sr" tabindex="-1" aria-hidden="true">
      <label>Şu anki şifre<input type="password" name="cur" autocomplete="current-password" required></label>
      <label>Yeni şifre (en az 6 karakter)<input type="password" name="pw" autocomplete="new-password" required></label>
      <label>Yeni şifre tekrar<input type="password" name="pw2" autocomplete="new-password" required></label>
      <p class="hint">Verileriniz yeniden şifrelenmez; yalnızca kilit anahtarı yeni şifreyle sarılır. ${Store.mode === 'db' ? 'Eşinize yeni şifreyi söylemeyi unutmayın. ' : ''}Eski şifreyle alınmış yedekler eski şifreyle açılmaya devam eder.</p>`,
    onOk: async (f, err) => {
      if (f.pw.value.length < 6) { err('Yeni şifre en az 6 karakter olmalı.'); return false; }
      if (f.pw.value !== f.pw2.value) { err('Yeni şifreler birbirini tutmuyor.'); return false; }
      if (!(await Crypt.unwrap(Crypt.lock, f.cur.value))) { err('Şu anki şifre yanlış.'); return false; }
      const lock = await Crypt.wrap(f.pw.value, Crypt.raw);
      lock.chk = Crypt.lock.chk; lock.at = Date.now();
      try { await Store.saveLock(lock); } catch (e) { err('Kaydedilemedi; bağlantınızı kontrol edin.'); return false; }
      toast('Şifre değiştirildi');
      return true;
    }
  });
}

/* ---------- Dışa / içe aktarım ---------- */
async function download(filename, text, mime) {
  if (App.inArtifact) {
    if (App.dl) {
      try { await App.dl.save({ filename, data: text }); return; }
      catch (e) { if (e && e.code === 'declined') { toast('İndirme iptal edildi'); return; } }
    }
    return textDlg(filename, text, 'Bu görünümde dosya indirilemedi. Metni kopyalayıp bir dosyaya (' + esc(filename) + ') yapıştırarak saklayabilirsiniz.');
  }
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
    rows.push([CAT[it.c].t, it.t, SIDE[it.side], ymd(it.due), it.done ? 'Tamamlandı' : it.skip ? 'Gerek yok' : it.late ? 'Gecikti' : 'Yapılacak', it.o ? 'Evet' : '', Math.round(mn), Math.round(mx), counts(it) ? Math.round(planOf(it)) : 0, it.a ? Math.round(it.a) : '', it.p ? Math.round(it.p) : '', it.n]);
  }
  return csv(rows);
}
function guestsCSV() {
  const rows = [['Ad', 'Kişi', 'Taraf', 'Grup', 'Telefon', 'Söz', 'Nişan', 'Kına', 'Düğün', 'Katılım']];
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
  const old = S;
  cancelDeb();
  S = n;
  if (Store.mode === 'db') {
    for (const col of ['items', 'guests', 'gifts']) {
      for (const id of Object.keys(old[col])) if (!n[col][id]) Store.put(col, id, null);
      for (const id of Object.keys(n[col])) Store.put(col, id, n[col][id]);
    }
    Store.put('settings', null, n.settings);
  } else Store.saveLocalSoon();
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
    else if (a === 'local') { App.choseLocal = true; Store.initLocal(); }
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
      if (seg.id === 'fside') { App.ui.fside = v; saveUI(); renderList(model()); return; }
      if (seg.id === 'fgrp') { App.ui.fgrp = v; saveUI(); renderList(model()); return; }
      if (seg.id === 'gside') { App.ui.gside = v; saveUI(); renderGuests(); return; }
      if (seg.id === 'blevel') { S.settings.level = v; saveSettings(300); renderAll(); return; }
    }
    const gh = t.closest('.gh');
    if (gh) {
      const g = gh.closest('.grp'), key = g.dataset.g;
      App.ui.folded[key] = !isFolded(key); saveUI();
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
      go('liste');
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
      case 'foldall': {
        const keys = $$('#list .grp').map(g => g.dataset.g);
        const allF = keys.every(isFolded);
        keys.forEach(k => { App.ui.folded[k] = !allF; }); saveUI(); renderList(model()); break;
      }
      case 'clearf': Object.assign(App.ui, { fcat: 'all', fst: 'all', fside: 'all' }); $('#q').value = ''; saveUI(); renderList(model()); break;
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
      case 'retry': Store.retryFailed(); break;
      case 'reconnect': conn(''); Store.unsubData(); Store.subscribeData(); break;
      case 'syncguests': {
        const sum = guestSums(), g = S.settings.guests;
        ['nisan', 'kina', 'dugun'].forEach(e => { if (sum[e].inv) g[e] = sum[e].inv; });
        saveSettings(200); renderAll(); toast('Bütçedeki kişi sayıları güncellendi'); break;
      }
      case 'gev': {
        const c = ab.closest('.gcard'), gid = c.dataset.gid, g = S.guests[gid]; if (!g) break;
        const e2 = ab.dataset.e;
        patchGuest(gid, { ev: { [e2]: g.ev[e2] ? 0 : 1 } });
        const nb = $(`.gcard[data-gid="${CSS.escape(gid)}"] [data-e="${e2}"]`); if (nb) nb.focus();
        break;
      }
      case 'gdel': {
        const gid = ab.closest('.gcard').dataset.gid, rec = S.guests[gid]; if (!rec) break;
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
    if (el.dataset.gf === 'n') {
      const gid = el.closest('.gcard').dataset.gid, g = S.guests[gid];
      if (g) { S.guests[gid] = Object.assign({}, g, { n: Math.max(1, Math.min(999, Math.round(money(el.value)) || 1)) }); putSoon('guests', gid, 800); renderGuestSum(); }
      return;
    }
    const st = S.settings;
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
    if (el.id === 'fcat') { App.ui.fcat = el.value; if (el.value !== 'all') App.ui.folded['c:' + el.value] = false; saveUI(); renderList(model()); return; }
    if (el.id === 'fst') { App.ui.fst = el.value; saveUI(); renderList(model()); return; }
    if (el.dataset.f === 'dd') { const li = el.closest('.it'); if (li) patchItem(li.dataset.id, { dd: isYmd(el.value) ? el.value : '' }, { soft: true, ms: 300 }); return; }
    if (el.dataset.gf === 'r') { const gid = el.closest('.gcard').dataset.gid; if (S.guests[gid]) { S.guests[gid] = Object.assign({}, S.guests[gid], { r: el.value }); putSoon('guests', gid, 300); renderGuests(); const n = document.getElementById(el.id); if (n) n.focus(); } return; }
    if (el.id && el.id.startsWith('d-')) { const k = el.id.slice(2); if (k in S.settings.dates) { S.settings.dates[k] = isYmd(el.value) ? el.value : ''; saveSettings(300); renderAll(); } return; }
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
    if (App.deferred) setTimeout(() => { if (App.deferred && !editingDynamic()) { App.deferred = false; renderAll(); } }, 300);
  });

  $('#gForm').addEventListener('submit', e => {
    e.preventDefault();
    const ad = $('#g-ad').value.trim();
    if (!ad) { $('#g-ad').focus(); return; }
    const id = uid('g'), ev = {};
    GEV.forEach(k => { if ($('#g-ev-' + k).checked) ev[k] = 1; });
    S.guests[id] = normGuest({ ad, n: Math.round(money($('#g-n').value)) || 1, s: $('#g-s').value, gr: $('#g-gr').value, tel: $('#g-tel').value.trim(), ev, r: '', ts: Date.now() });
    putSoon('guests', id, 0);
    $('#g-ad').value = ''; $('#g-tel').value = ''; $('#g-n').value = '2';
    renderGuests(); $('#g-ad').focus();
    toast(`${ad} eklendi`);
  });
  $('#tForm').addEventListener('submit', e => {
    e.preventDefault();
    const kim = $('#t-kim').value.trim(), q = TUR[$('#t-tur').value].f ? numDec($('#t-q').value) : money($('#t-q').value);
    if (!kim) { $('#t-kim').focus(); return; }
    if (!(q > 0)) { $('#t-q').focus(); toast('Miktarı girin'); return; }
    const id = uid('t');
    S.gifts[id] = normGift({ kim, s: $('#t-s').value, et: $('#t-et').value, tur: $('#t-tur').value, q, not: $('#t-not').value.trim(), ts: Date.now() });
    putSoon('gifts', id, 0);
    $('#t-kim').value = ''; $('#t-not').value = ''; $('#t-q').value = TUR[$('#t-tur').value].f ? '1' : '';
    renderGifts(); $('#t-kim').focus();
    toast('Takı kaydedildi');
  });

  /* kilit: 15 dk arka planda kalınca (cihazda açık kalsın kapalıysa) */
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); flushDeb(); if (Store.mode === 'local' && App.unlocked) Store.saveLocalNow(); }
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
  $('#fcat').innerHTML = '<option value="all">Tüm bölümler</option>' + D.cats.map(c => `<option value="${c.id}">${esc(c.t)}</option>`).join('');
  $('#t-tur').innerHTML = Object.entries(TUR).map(([k, t]) => `<option value="${k}">${esc(t.t)}</option>`).join('');
  syncTur();
  $$('table.stack').forEach(tb => {
    const ths = $$('thead th', tb).map(th => th.textContent);
    $$('tbody tr', tb).forEach(tr => $$('td', tr).forEach((td, i) => { if (!td.dataset.l) td.dataset.l = ths[i] || ''; }));
  });
  if (!App.inArtifact && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !(window.claude)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}

boot();
})();
