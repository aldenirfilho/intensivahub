/* CÓDICE 360X · Flashcards v2
   - Coleções oficiais (TEMI 2028 + R3 Clínica Médica) carregadas dos arquivos do app
   - Cards do usuário + progresso em IndexedDB (cache local) e, numa página do Claude, sincronizados
     automaticamente na nuvem do artifact (db por usuário) — mesmo login = mesmo progresso em todos os aparelhos.
   - Fora do Claude (GitHub Pages, iPhone/computador): sincroniza por um Gist secreto do GitHub (Hub) com a mesma chave em todos os aparelhos.
   - Ponte copiar/colar junta o progresso entre o app do GitHub e a página do Claude.
   - Importa .apkg (Anki legado e 2.1.50+), JSON de qualquer IA e TXT/CSV. */
"use strict";
const APP_VERSION = "4.27.0";
const DAY = 86400000, MIN = 60000;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const strip = h => String(h || "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<svg[\s\S]*?<\/svg>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/gi, " ").replace(/\s+/g, " ").trim();
const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const today = () => dayKey();
const endOfDay = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); };
function hash(str) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36); }
function hnum(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function toast(msg, ms = 2600) { const t = $("#toast"); t.innerHTML = msg; t.style.display = "block"; clearTimeout(toast._t); toast._t = setTimeout(() => t.style.display = "none", ms); }
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };

/* ---------------- Cores por tema ---------------- */
const PAL = ["#4dd4ff", "#5be38a", "#ff6b6b", "#b48cff", "#ffc14d", "#ff8a3d", "#f06bd0", "#2dd4bf", "#ffd166", "#7aa2ff", "#e85d75", "#a3e635", "#38bdf8", "#f59e0b", "#c084fc"];
function accentFor(deck) {
  const p = String(deck || "").split("::"), m = (p[1] || "").match(/^(\d{1,2})\s/);
  if (!m) return PAL[hnum(p[0] || "") % PAL.length];
  const n = +m[1] - 1, off = /cl[ií]nica/i.test(p[0]) ? 7 : 0;
  return PAL[(n + off) % PAL.length];
}
const CODICE_CSS = `.card{--acc:#4dd4ff;font-family:Inter,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:19px;line-height:1.5;text-align:left;color:#ece9e1;background:radial-gradient(600px 220px at 100% 0%,color-mix(in srgb,var(--acc) 14%,transparent),transparent 70%),#0e1116;padding:14px 16px;border-radius:14px;border:1px solid color-mix(in srgb,var(--acc) 35%,#2a3442);overflow-x:auto}
.tema{display:inline-block;font-size:13px;color:#0e1116;background:linear-gradient(90deg,var(--acc),#f3d77a);padding:3px 10px;border-radius:12px;font-weight:700;margin-bottom:10px}
.q{font-size:22px;font-weight:600;color:#fff;border-left:4px solid var(--acc);padding-left:10px}
hr#answer{border:0;height:2px;background:linear-gradient(90deg,#d4af37,var(--acc),transparent);margin:14px 0}
.a{background:#151b23;border:1px solid #2a3442;border-left:4px solid var(--acc);border-radius:10px;padding:12px 14px}
b{color:#fff}.r{color:#ff6b6b!important}.g{color:#5be38a!important}.y{color:#ffc14d!important}.c{color:#4dd4ff!important}
table.t{color:#ece9e1;border-collapse:collapse;width:100%;margin:8px 0;font-size:16px;border-radius:8px;overflow:hidden}
table.t th{background:color-mix(in srgb,var(--acc) 22%,#141b24);color:#fff;padding:7px 8px;border:1px solid #33414f;text-align:left}
table.t td{color:#ece9e1;padding:6px 8px;border:1px solid #2a3442;vertical-align:top}
table.t tr:nth-child(even) td{background:#121820}
table.t td:first-child{font-weight:600;color:color-mix(in srgb,var(--acc) 55%,#fff)}
ul{margin:6px 0;padding-left:22px}li{margin:3px 0}li::marker{color:var(--acc)}
img,svg{max-width:100%;height:auto}
.img{margin-top:12px;text-align:center}.img img,.img svg{max-width:100%;height:auto;border-radius:10px;border:1px solid #2a3442}.img img{cursor:zoom-in}
.img.ecg{margin:12px -4px 0}.img.ecg img{border-radius:6px;background:#fff;width:100%}.img.ecg::after{content:"🔍 toque no traçado para ampliar";display:block;font-size:12px;opacity:.65;margin-top:4px}
.img.fig{margin:12px -4px 0}.img.fig img{border-radius:6px;background:#000;width:100%}.img.fig::after{content:"🔍 toque na imagem para ampliar";display:block;font-size:12px;opacity:.65;margin-top:4px}
.peg{margin-top:12px;background:#2a2210;border-left:4px solid #ffc14d;border-radius:8px;padding:10px 12px;font-size:16px;color:#ffe9b8}
.src{margin-top:10px;font-size:13px;color:#8a94a3}
.cloze{color:var(--acc);font-weight:700;border-bottom:2px dotted var(--acc)}
.pill{display:inline-block;font-size:12px;padding:2px 8px;border-radius:20px;background:color-mix(in srgb,var(--acc) 25%,#1d2a36);color:#fff;margin-right:6px;vertical-align:2px}
.teaching-img{max-width:100%;border-radius:10px}.imgcap{font-size:12px;color:#8a94a3;text-align:center}
@media(max-width:560px){.card{font-size:17px;padding:12px}.q{font-size:19px}table.t{font-size:14px}}`;
const CODICE_LIGHT = `.card{color:#322d20;background:radial-gradient(600px 220px at 100% 0%,color-mix(in srgb,var(--acc) 14%,transparent),transparent 70%),#f8f9fa;border:1px solid color-mix(in srgb,var(--acc) 35%,#f0f2f5)}.tema{color:#f8f9fa;background:linear-gradient(90deg,var(--acc),#8c6f0d)}.q{color:#292929}hr#answer{background:linear-gradient(90deg,#a68824,var(--acc),transparent)}.a{background:#f6f7f9;border:1px solid #f0f2f5}b{color:#292929}.r{color:#990000!important}.g{color:#16833c!important}.y{color:#996400!important}.c{color:#007499!important}table.t{color:#322d20}table.t th{background:color-mix(in srgb,var(--acc) 22%,#f5f7f9);color:#292929;border:1px solid #eef1f4}table.t td{color:#322d20;border:1px solid #f0f2f5}table.t tr:nth-child(even) td{background:#f6f8fa}table.t td:first-child{color:color-mix(in srgb,var(--acc) 55%,#292929)}.img img,.img svg{border:1px solid #f0f2f5}.peg{background:#faf8f4;border-left:4px solid #996400;color:#996a00}.src{color:#4a525e}.pill{background:color-mix(in srgb,var(--acc) 25%,#f2f5f8);color:#292929}.imgcap{color:#4a525e}`;   // gerado por tools/theme/build_light.py (tema claro dos cards)
const isLight = () => document.documentElement.classList.contains("light");

/* ---------------- IndexedDB (cache local) ---------------- */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      let r; try { r = indexedDB.open("codice360x", 2); } catch (e) { return rej(e); }
      r.onupgradeneeded = (ev) => {
        const d = r.result, tx = r.transaction;
        for (const s of ["user", "prog", "media", "styles", "meta"]) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: s === "media" ? "name" : s === "meta" ? "k" : "id" });
        if (ev.oldVersion === 1 && d.objectStoreNames.contains("cards")) { // migração da v1
          tx.objectStore("cards").openCursor().onsuccess = e => {
            const cur = e.target.result; if (!cur) { d.deleteObjectStore("cards"); return; }
            const c = cur.value, mod = Date.now();
            if (c.srs && c.srs.reps) tx.objectStore("prog").put({ id: c.id, s: c.srs, susp: !!c.susp, mk: !!c.marked, mod });
            if (c.origin !== "oficial") tx.objectStore("user").put({ id: c.id, deck: c.deck, q: c.q, a: c.a, style: c.style || "codice", tags: c.tags || [], mod, created: c.created || mod });
            cur.continue();
          };
        }
      };
      r.onsuccess = () => { DB.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(store, mode = "readonly") { return DB.db.transaction(store, mode).objectStore(store); },
  all(store) { return new Promise((res, rej) => { const q = DB.tx(store).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  get(store, key) { return new Promise((res, rej) => { const q = DB.tx(store).get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  putMany(store, items) { return new Promise((res, rej) => { if (!items.length) return res(); const t = DB.db.transaction(store, "readwrite"), s = t.objectStore(store); items.forEach(i => s.put(i)); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
  put(store, item) { return DB.putMany(store, [item]); },
  delMany(store, keys) { return new Promise((res, rej) => { if (!keys.length) return res(); const t = DB.db.transaction(store, "readwrite"), s = t.objectStore(store); keys.forEach(k => s.delete(k)); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
  clear(store) { return new Promise((res, rej) => { const q = DB.tx(store, "readwrite").clear(); q.onsuccess = () => res(); q.onerror = () => rej(q.error); }); },
  async meta(k, def) { const r = await DB.get("meta", k); return r ? r.v : def; },
  setMeta(k, v) { return DB.put("meta", { k, v }); },
};

/* ---------------- Estado ---------------- */
const DEFAULTS = { newPerDay: 20, revPerDay: 300, steps: [1, 10], relearn: [10], grad: 1, easy: 4, startEase: 2.5, maxIvl: 3650, learnAhead: 20, cols: { temi: true, cm: true, ia: true } };
const S = { cards: [], byId: new Map(), official: [], user: new Map(), prog: new Map(), styles: new Map(), mediaURL: new Map(), mediaPath: {}, settings: null, settingsMod: 0, logs: {}, index: null };
const emptyLog = () => ({ nNew: 0, nRev: 0, nAns: 0, nOk: 0, ms: 0 });
const L0 = () => (S.logs[today()] = S.logs[today()] || emptyLog());
/* ---------- XP · níveis · registro de atividade (sincroniza junto com os logs) ---------- */
const act = l => !l ? 0 : (l.nAns === undefined && !l.xp ? Object.keys(l).length : (l.nAns || 0) + (l.qN || 0) + (l.mN || 0) + (l.nN || 0) + (l.sims || []).length + (l.xp || 0) / 1000);
const dayLogs = () => Object.entries(S.logs).filter(([k]) => /^\d/.test(k));
const QRES = () => (S.logs._q = S.logs._q || {}), MRES = () => (S.logs._m = S.logs._m || {}), NRES = () => (S.logs._n = S.logs._n || {});
const RANKS = ["🪶 Aprendiz", "🛡️ Escudeiro", "⚔️ Cavaleiro", "🏰 Paladino", "📜 Mestre", "👑 Grão-Mestre", "🐉 Lenda"];
function xpTotal() { return dayLogs().reduce((s, [, l]) => s + (l.xp || 0), 0); }
function levelOf(xp) { let lv = 1, need = 100, acc = 0; while (xp >= acc + need) { acc += need; lv++; need = 100 + 50 * (lv - 1); } return { lv, cur: xp - acc, need, rank: RANKS[Math.min(RANKS.length - 1, Math.floor((lv - 1) / 5))] }; }
function xpBadge() { const el = $("#xpBadge"); if (!el) return; const t = xpTotal(), L = levelOf(t), d = (S.logs[today()] || {}).xp || 0; el.innerHTML = `<b><span class="xpR">${L.rank} · </span>Nv ${L.lv}</b><span class="xpTrack"><i style="width:${Math.round(100 * L.cur / L.need)}%"></i></span><small>${t.toLocaleString("pt-BR")} XP · hoje +${d}</small>`; el.title = `Faltam ${L.need - L.cur} XP para o nível ${L.lv + 1}`; }
function addXP(n, why, src) {
  if (!n) return; const L = L0(), before = levelOf(xpTotal()).lv; L.xp = (L.xp || 0) + n; L.xs = L.xs || {}; L.xs[src || "c"] = (L.xs[src || "c"] || 0) + n; xpBadge();
  clearTimeout(addXP._t); addXP._t = setTimeout(() => ACH.check(), 400);
  const pop = $("#xpPop"); if (pop) { pop.textContent = `+${n} XP${why ? " · " + why : ""}`; pop.classList.remove("go"); void pop.offsetWidth; pop.classList.add("go"); }
  const after = levelOf(xpTotal()); if (after.lv > before) toast(`🎉 Subiu para o nível ${after.lv} — ${after.rank}!`, 4000);
}
function addSim(rec) { const L = L0(); (L.sims = L.sims || []).push(Object.assign({ t: Date.now() }, rec)); }
const limNew = L => S.settings.newPerDay + (L.xNew || 0), limRev = L => S.settings.revPerDay + (L.xRev || 0);
function metaBarHTML(compact) {
  const L = L0(), ln = limNew(L), lr = limRev(L), pn = ln ? Math.min(100, 100 * L.nNew / ln) : 100, pr = lr ? Math.min(100, 100 * L.nRev / lr) : 100;
  const col = p => p >= 100 ? "var(--ok,#5be38a)" : p >= 80 ? "var(--gold2)" : "var(--cy)";
  const b = (ic, lb, v, lim, pc) => `<div class="mbItem"><div class="mbLbl">${ic} ${lb} <b>${v}</b>/${lim}${pc >= 100 ? " ✅" : ""}</div><div class="mbTrack"><i style="width:${pc}%;background:${col(pc)}"></i></div></div>`;
  return `<div class="metaBar${compact ? " compact" : ""}">${compact ? "" : `<div class="mbHead">🎯 <b>Meta de hoje</b> <a href="#" class="mbEdit" data-medit="1">✏️ editar</a></div>`}<div class="mbRow">${b("🆕", "Novos", L.nNew, ln, pn)}${b("🔁", "Revisões", L.nRev, lr, pr)}</div></div>`;
}
function metaWarn() {
  const L = L0(), ln = limNew(L), lr = limRev(L); let msg = "";
  if (ln && !L.w80n && L.nNew >= Math.ceil(0.8 * ln) && L.nNew < ln) { L.w80n = 1; msg = `🔔 80% da meta de novos (${L.nNew}/${ln})`; }
  if (lr >= 10 && !L.w80r && L.nRev >= Math.ceil(0.8 * lr) && L.nRev < lr) { L.w80r = 1; msg = msg ? msg + " · " : ""; msg += `🔔 80% da meta de revisões (${L.nRev}/${lr})`; }
  if (msg) toast(msg + " — ao chegar em 100% você pode ampliar.", 3800);
}

/* ---------------- Repetição espaçada (SM-2 estilo Anki) ---------------- */
function newSRS() { return { st: "new", due: 0, ivl: 0, ease: S.settings?.startEase || 2.5, reps: 0, lapses: 0, step: 0 }; }
function schedule(srs, g, now = Date.now()) {
  const st = S.settings, o = Object.assign({}, srs);
  const fuzz = d => d < 3 ? d : Math.round(d * (0.95 + Math.random() * 0.1));
  const toReview = ivl => { o.st = "review"; o.ivl = Math.min(st.maxIvl, Math.max(1, ivl)); o.due = now + fuzz(o.ivl) * DAY; o.step = 0; };
  o.reps++;
  if (o.st === "new" || o.st === "learn") {
    const steps = st.steps.length ? st.steps : [1];
    if (o.st === "new") o.step = 0;
    o.st = "learn";
    if (g === 1) { o.step = 0; o.due = now + steps[0] * MIN; }
    else if (g === 2) { const m = o.step === 0 && steps.length > 1 ? (steps[0] + steps[1]) / 2 : steps[o.step] * 1.2; o.due = now + m * MIN; }
    else if (g === 3) { if (o.step + 1 >= steps.length) toReview(st.grad); else { o.step++; o.due = now + steps[o.step] * MIN; } }
    else toReview(st.easy);
  } else if (o.st === "relearn") {
    const steps = st.relearn.length ? st.relearn : [10];
    if (g === 1) { o.step = 0; o.due = now + steps[0] * MIN; }
    else if (g === 2) o.due = now + steps[o.step] * 1.5 * MIN;
    else if (g === 3) { if (o.step + 1 >= steps.length) toReview(o.ivl || 1); else { o.step++; o.due = now + steps[o.step] * MIN; } }
    else toReview((o.ivl || 1) + 1);
  } else {
    const ivl = o.ivl || 1;
    if (g === 1) { o.lapses++; o.ease = Math.max(1.3, o.ease - 0.2); o.ivl = 1; o.st = "relearn"; o.step = 0; o.due = now + (st.relearn[0] || 10) * MIN; }
    else if (g === 2) { o.ease = Math.max(1.3, o.ease - 0.15); toReview(Math.max(ivl + 1, Math.round(ivl * 1.2))); }
    else if (g === 3) toReview(Math.max(ivl + 1, Math.round(ivl * o.ease)));
    else { o.ease += 0.15; toReview(Math.max(ivl + 2, Math.round(ivl * o.ease * 1.3))); }
  }
  return o;
}
function fmtIvl(ms) {
  const m = ms / MIN;
  if (m < 60) return Math.max(1, Math.round(m)) + " min";
  if (m < 1440) return Math.round(m / 60) + " h";
  const d = m / 1440;
  if (d < 30) return Math.round(d) + " d";
  if (d < 365) return (d / 30).toFixed(1).replace(".0", "") + " m";
  return (d / 365).toFixed(1).replace(".0", "") + " a";
}

/* ---------------- Nuvem (página do Claude) ---------------- */
const NP = 32, NU = 48;
const shardP = id => "p" + String(hnum(id) % NP).padStart(2, "0");
const shardU = id => "u" + String(hnum(id) % NU).padStart(2, "0");
const ST = { new: "n", learn: "l", review: "r", relearn: "rl" }, STR = { n: "new", l: "learn", r: "review", rl: "relearn" };
const encP = p => [ST[p.s.st] || "n", Math.round(p.s.due), p.s.ivl, Math.round(p.s.ease * 100) / 100, p.s.reps, p.s.lapses, p.s.step, p.susp ? 1 : 0, p.mk ? 1 : 0, p.mod, p.hl && p.hl.length ? p.hl : 0, Array.isArray(p.cf) ? p.cf : 0];
const decP = (id, a) => ({ id, s: { st: STR[a[0]] || "new", due: a[1], ivl: a[2], ease: a[3], reps: a[4], lapses: a[5], step: a[6] }, susp: !!a[7], mk: !!a[8], mod: a[9], hl: Array.isArray(a[10]) ? a[10] : [], cf: Array.isArray(a[11]) ? a[11] : null });
const Cloud = {
  db: null, col: null, uid: null, assets: null, dl: null, on: false, busy: false, timer: null, lastSync: 0, err: "", mediaMap: {},
  dirty: { p: new Set(), u: new Set(), st: false, media: false },
  setStatus(kind, txt) { const el = $("#sync"); if (!el) return; el.className = "sync " + kind; el.textContent = txt; el.title = txt + " · toque para ver a sincronização"; },
  async init() {
    if (!window.claude || typeof window.claude.use !== "function") { this.setStatus("", "💾 Só neste aparelho"); return; }
    this.setStatus("busy", "⏳ Conectando…");
    try {
      const [user, db] = await Promise.all([claude.use("user"), claude.use("db")]);
      this.dl = await claude.use("downloads").catch(() => null);
      if (!user || !db) { this.setStatus("", "💾 Só neste aparelho"); return; }
      const uid = await user.id();
      if (!uid) { this.setStatus("", "💾 Entre na conta para sincronizar"); return; }
      this.uid = uid; this.db = db; this.col = db.collection("data/users/" + uid);
      this.assets = await claude.use("assets").catch(() => null);
      const snap = await Promise.race([this.col.get(), new Promise((_, r) => setTimeout(() => r(new Error("tempo esgotado")), 15000))]);
      const seen = { p: new Map(), u: new Map() };
      for (const d of snap.docs) this.applyDoc(d.id, d.data(), seen);
      // o que existe localmente e está mais novo/ausente na nuvem → enviar
      for (const p of S.prog.values()) if ((seen.p.get(p.id) || 0) < p.mod) this.dirty.p.add(shardP(p.id));
      for (const u of S.user.values()) if ((seen.u.get(u.id) || 0) < u.mod) this.dirty.u.add(shardU(u.id));
      if (!snap.docs.some(d => d.id === "state")) this.dirty.st = true;
      this.on = true; this.lastSync = Date.now();
      rebuildCards(); rerender();
      this.unsub = this.col.onSnapshot(qs => {
        let changed = false;
        for (const ch of qs.docChanges()) { if (ch.type === "removed" || ch.doc.metadata.hasPendingWrites) continue; if (this.applyDoc(ch.doc.id, ch.doc.data(), null)) changed = true; }
        if (changed) { rebuildCards(); if (location.hash !== "#estudar") rerender(); }
        this.lastSync = Date.now(); if (!this.busy) this.setStatus("ok", "☁️ Sincronizado");
      }, e => { this.err = e.code || String(e); this.setStatus("err", "⚠️ Sync pausado"); });
      this.setStatus("ok", "☁️ Sincronizado");
      this.schedule(500);
    } catch (e) { console.warn("nuvem", e); this.err = e.code || e.message || String(e); this.setStatus("err", "⚠️ Sem nuvem (local)"); }
  },
  /* aplica um documento remoto ao estado local; retorna true se mudou algo */
  applyDoc(id, data, seen) {
    if (!data) return false; let changed = false;
    if (id === "state") {
      if ((data.settingsMod || 0) > S.settingsMod && data.settings) { const oldCols = JSON.stringify(S.settings.cols); S.settings = Object.assign({}, DEFAULTS, data.settings); S.settings.cols = Object.assign({ temi: true, cm: true, ia: true }, S.settings.cols || {}); S.settingsMod = data.settingsMod; DB.setMeta("settings", { v: data.settings, mod: data.settingsMod }); changed = true; if (JSON.stringify(S.settings.cols) !== oldCols) loadOfficial().then(() => { rebuildCards(); rerender(); }); }
      const ml = mergeLogs(S.logs, data.logs || {}); if (stable(syncLogs(ml)) !== stable(syncLogs(S.logs))) { S.logs = ml; changed = true; }
      if (data.session && (!S.session || data.session.mod > S.session.mod)) { S.session = data.session; DB.setMeta("session", S.session); changed = true; }
      if (S.session && (!data.session || S.session.mod > data.session.mod)) this.dirty.st = true;
      if (changed) DB.setMeta("logs", S.logs);
      // se meu log local de algum dia é maior, preciso enviar
      if (stable(syncLogs(S.logs)) !== stable(syncLogs(data.logs || {}))) this.dirty.st = true;
      if ((data.settingsMod || 0) < S.settingsMod) this.dirty.st = true;
    } else if (/^p\d\d$/.test(id)) {
      const put = [];
      for (const [cid, a] of Object.entries(data.c || {})) {
        const r = decP(cid, a); seen && seen.p.set(cid, r.mod);
        const l = S.prog.get(cid);
        if (!l || r.mod > l.mod) { S.prog.set(cid, r); put.push(r); changed = true; }
        else if (l.mod > r.mod) this.dirty.p.add(id);
      }
      DB.putMany("prog", put);
    } else if (/^u\d\d$/.test(id)) {
      const put = [], del = [];
      for (const [cid, o] of Object.entries(data.c || {})) {
        seen && seen.u.set(cid, o.m);
        const l = S.user.get(cid), tm = this.tomb && this.tomb.get(cid);
        if (tm && tm >= (o.m || 0)) { if (!o.x) this.dirty.u.add(id); continue; }
        if (!l || o.m > l.mod) {
          changed = true;
          if (o.x) { S.user.delete(cid); del.push(cid); }
          else { const u = { id: cid, deck: o.d, q: o.q, a: o.a, style: o.st || "codice", tags: o.t || [], mod: o.m, created: o.c || o.m }; S.user.set(cid, u); put.push(u); }
        } else if (l.mod > o.m) this.dirty.u.add(id);
      }
      DB.putMany("user", put); DB.delMany("user", del);
    } else if (id === "media") {
      Object.assign(this.mediaMap, data.m || {});
    }
    return changed;
  },
  async pull() {
    if (!this.on || this.busy) return;
    try {
      const snap = await this.col.get(); let ch = false;
      for (const d of snap.docs) if (this.applyDoc(d.id, d.data(), null)) ch = true;
      this.lastSync = Date.now(); this.setStatus("ok", "☁️ Sincronizado " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
      if (ch) { rebuildCards(); if (location.hash !== "#estudar") rerender(); }
      if (this.dirty.p.size || this.dirty.u.size || this.dirty.st) this.schedule(300);
    } catch (e) { this.setStatus("err", "⚠️ Sem conexão — salvo no aparelho"); }
  },
  markP(id) { this.dirty.p.add(shardP(id)); this.schedule(); Hub.markP(id); },
  markU(id) { this.dirty.u.add(shardU(id)); this.schedule(); Hub.markU(id); },
  markSt() { this.dirty.st = true; this.schedule(); Hub.markSt(); },
  schedule(ms = 2500) { if (!this.on) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), ms); },
  async flush() {
    if (!this.on || this.busy) return; this.busy = true; this.setStatus("busy", "⏳ Sincronizando…");
    try {
      for (const sh of [...this.dirty.p]) {
        this.dirty.p.delete(sh); const ref = this.col.doc(sh);
        const remote = await ref.get(); if (remote.exists) this.applyDoc(sh, remote.data(), null); this.dirty.p.delete(sh);
        const c = {}; for (const p of S.prog.values()) if (shardP(p.id) === sh) c[p.id] = encP(p);
        await ref.set({ c, v: 1 });
      }
      for (const sh of [...this.dirty.u]) {
        this.dirty.u.delete(sh); const ref = this.col.doc(sh);
        const remote = await ref.get(); if (remote.exists) this.applyDoc(sh, remote.data(), null); this.dirty.u.delete(sh);
        const c = {}; if (remote.exists) for (const [k, o] of Object.entries(remote.data().c || {})) if (o.x && !S.user.has(k)) c[k] = o;
        for (const u of S.user.values()) if (shardU(u.id) === sh) c[u.id] = { d: u.deck, q: u.q, a: u.a, st: u.style, t: u.tags, m: u.mod, c: u.created };
        for (const [k, m] of (this.tomb || new Map())) if (shardU(k) === sh && !S.user.has(k)) c[k] = { x: 1, m };
        await ref.set({ c, v: 1 });
      }
      if (this.dirty.st) {
        this.dirty.st = false; const ref = this.col.doc("state"); const r = await ref.get(); if (r.exists) this.applyDoc("state", r.data(), null); this.dirty.st = false;
        const logs = syncLogs(S.logs);
        const { cols, newPerDay, revPerDay, steps, grad, easy } = S.settings;
        await ref.set({ settings: { cols, newPerDay, revPerDay, steps, grad, easy }, settingsMod: S.settingsMod, logs, session: S.session || null, app: APP_VERSION });
      }
      if (this.dirty.media) { this.dirty.media = false; await this.col.doc("media").set({ m: this.mediaMap }); }
      this.lastSync = Date.now(); this.err = ""; this.setStatus("ok", "☁️ Sincronizado " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
    } catch (e) {
      console.warn("flush", e); this.err = e.code || e.message || String(e);
      this.setStatus("err", e.code === "quota_exceeded" ? "⚠️ Nuvem cheia" : "⚠️ Erro de sync"); this.schedule(20000);
    } finally { this.busy = false; if (this.dirty.p.size || this.dirty.u.size || this.dirty.st || this.dirty.media) this.schedule(1500); }
  },
  async uploadMedia(name, blob) {
    if (!this.assets || this.mediaMap[name]) return;
    const ext = name.split(".").pop().toLowerCase();
    const type = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" }[ext];
    if (!type) return;
    try { const r = await this.assets.upload(blob, { type }); this.mediaMap[name] = r.id; this.dirty.media = true; this.schedule(); } catch (e) { console.warn("upload", name, e.code || e); }
  },
};


/* ---------------- Sincronização universal 360X ----------------
   • Hub GitHub (Gist secreto): funciona no app do GitHub Pages em qualquer aparelho (iPhone, Mac, PC).
     Mesma chave em todos os aparelhos → progresso, XP, questões e ajustes mesclados automaticamente.
   • Nuvem do Claude (Cloud, acima): funciona na página do Claude.
   • Ponte (copiar/colar): leva o progresso entre o app do GitHub e a página do Claude, que é isolada
     por segurança (não pode acessar o GitHub).
   Regra de mescla: por card vence o mais recente (mod); registros diários campo a campo (máximo);
   questões por data da última resposta; nada é apagado por falta de dado do outro lado. */
const stable = v => v === null || typeof v !== "object" ? JSON.stringify(v) : Array.isArray(v) ? "[" + v.map(stable).join(",") + "]" : "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
function mergeDay(a, b) {
  if (!a || typeof a !== "object") return b; if (!b || typeof b !== "object") return a;
  const o = Object.assign({}, a);
  for (const [k, v] of Object.entries(b)) {
    const x = o[k];
    if (typeof v === "number") o[k] = Math.max(typeof x === "number" ? x : -Infinity, v);
    else if (Array.isArray(v)) { const L = Array.isArray(x) ? x : [], seen = new Set(L.map(s => stable(s))); o[k] = L.concat(v.filter(s => !seen.has(stable(s)))); }
    else if (v && typeof v === "object") o[k] = mergeDay(x && typeof x === "object" ? x : null, v);
    else if (x === undefined) o[k] = v;
  }
  return o;
}
function mergeLogs(L, R) {
  const out = Object.assign({}, L);
  for (const [k, rv] of Object.entries(R || {})) {
    if (k === "_q") {
      const o = Object.assign({}, out._q || {});
      for (const [id, e] of Object.entries(rv || {})) { const c = o[id]; if (!Array.isArray(e)) continue; if (!c || (e[3] || 0) > (c[3] || 0) || ((e[3] || 0) === (c[3] || 0) && (e[1] || 0) > (c[1] || 0))) o[id] = e; }
      out._q = o;
    } else if (k === "_hu" || k === "_ce" || k === "_nb" || k === "_px" || k === "_nc") {   /* ☑️ _nc: checagem dos mnemônicos (4.26.0) */   // Honra (meus) e 📕🗒️💉 cadernos (4.25.0): vence o mod mais recente de cada item (inclui exclusões)
      const o = Object.assign({}, out[k] || {});
      for (const [id, e] of Object.entries(rv || {})) { if (!e || typeof e !== "object") continue; const c = o[id]; if (!c || (e.mod || 0) > (c.mod || 0)) o[id] = e; }
      out[k] = o;
    } else if (k === "_n" || k === "_h") {   // mnemônicos e 🕊️ Honra: treino pelo registro mais recente; favorito pelos carimbos de tempo
      const o = Object.assign({}, out[k] || {});
      for (const [id, e] of Object.entries(rv || {})) {
        if (!e || typeof e !== "object") continue; const c = o[id];
        if (!c || typeof c !== "object") { o[id] = e; continue; }
        const st = (e.t || 0) > (c.t || 0) ? e : c, x = {};
        for (const f of ["n", "ok", "s", "t"]) if (st[f] !== undefined) x[f] = st[f];
        const fv = Math.max(e.f || 0, c.f || 0), uf = Math.max(e.u || 0, c.u || 0); if (fv) x.f = fv; if (uf) x.u = uf;
        o[id] = x;
      }
      out[k] = o;
    } else if (k === "_cf") {   // 🎯 confiança (4.15.0): por item, vence a marcação mais recente
      const o = Object.assign({}, out._cf || {});
      for (const [id, e] of Object.entries(rv || {})) { if (!Array.isArray(e)) continue; const c = o[id]; if (!Array.isArray(c) || (e[1] || 0) > (c[1] || 0)) o[id] = e; }
      out._cf = o;
    } else if (k === "_fo") {   // ⏳ foco (4.22.0): sessões e estacionamento por id (união); ponto de partida pelo mais recente
      const c = out._fo || {}, r = rv || {}, o = Object.assign({}, c);
      o.s = Object.assign({}, c.s || {}, r.s || {}); o.p = mergeDay(c.p || null, r.p || null) || {};
      const b1 = c.b, b2 = r.b; o.b = b2 && (!b1 || (b2.t || 0) > (b1.t || 0)) ? b2 : b1; if (!o.b) delete o.b;
      out._fo = o;
    } else if (k === "_tt" || k === "_wl") { const c = out[k]; out[k] = rv && (!c || (rv.t || 0) > (c.t || 0)) ? rv : c;
    } else out[k] = mergeDay(out[k], rv);
  }
  return out;
}
const syncLogs = logs => { const o = {}, days = Object.keys(logs || {}).filter(k => /^\d/.test(k)).sort().slice(-120); for (const k of Object.keys(logs || {})) if (!/^\d/.test(k) || days.includes(k)) o[k] = logs[k]; return o; };
const encU = u => ({ d: u.deck, q: u.q, a: u.a, st: u.style, t: u.tags, m: u.mod, c: u.created });

const Sync = {
  /* fotografia completa do estado local (para Gist e Ponte) */
  snapshot() {
    const p = {}, u = {}; for (const x of S.prog.values()) p[x.id] = encP(x);
    for (const x of S.user.values()) u[x.id] = encU(x);
    for (const [k, m] of (Cloud.tomb || new Map())) if (!S.user.has(k)) u[k] = { x: 1, m };
    const { cols, newPerDay, revPerDay, steps, grad, easy } = S.settings;
    return { p, u, st: { settings: { cols, newPerDay, revPerDay, steps, grad, easy }, settingsMod: S.settingsMod, logs: syncLogs(S.logs), session: S.session || null } };
  },
  /* aplica dados remotos; devolve o que mudou aqui e o que o outro lado precisa receber */
  async apply(snap, { full = true } = {}) {
    const res = { changed: 0, upP: new Set(), upU: new Set(), upSt: false, gotP: 0 };
    const putP = [], putU = [], delU = [];
    if (snap.p) {
      for (const [id, a] of Object.entries(snap.p)) {
        const r = decP(id, a), l = S.prog.get(id);
        if (!l || r.mod > l.mod) { S.prog.set(id, r); putP.push(r); res.gotP++; Cloud.dirty.p.add(shardP(id)); }
        else if (l.mod > r.mod) res.upP.add(id);
      }
      if (full) for (const id of S.prog.keys()) if (!(id in snap.p)) res.upP.add(id);
    }
    if (snap.u) {
      for (const [id, o] of Object.entries(snap.u)) {
        const l = S.user.get(id), tm = Cloud.tomb && Cloud.tomb.get(id);
        if (tm && tm >= (o.m || 0)) { if (!o.x) res.upU.add(id); continue; }
        if (!l || (o.m || 0) > l.mod) {
          if (o.x) { if (l) { S.user.delete(id); delU.push(id); (Cloud.tomb = Cloud.tomb || new Map()).set(id, o.m); } }
          else { const x = { id, deck: o.d, q: o.q, a: o.a, style: o.st || "codice", tags: o.t || [], mod: o.m, created: o.c || o.m }; S.user.set(id, x); putU.push(x); }
          Cloud.dirty.u.add(shardU(id));
        } else if (l.mod > (o.m || 0)) res.upU.add(id);
      }
      if (full) { for (const id of S.user.keys()) if (!(id in snap.u)) res.upU.add(id); for (const id of (Cloud.tomb || new Map()).keys()) if (!(id in snap.u)) res.upU.add(id); }
    }
    if (snap.st) {
      const d = snap.st;
      if ((d.settingsMod || 0) > S.settingsMod && d.settings) { S.settings = Object.assign({}, DEFAULTS, S.settings, d.settings); S.settings.cols = Object.assign({ temi: true, cm: true, ia: true }, S.settings.cols || {}); S.settingsMod = d.settingsMod; await DB.setMeta("settings", { v: S.settings, mod: S.settingsMod }); res.changed++; Cloud.dirty.st = true; }
      else if ((d.settingsMod || 0) < S.settingsMod) res.upSt = true;
      if (d.session && (!S.session || (d.session.mod || 0) > (S.session.mod || 0))) { S.session = d.session; await DB.setMeta("session", S.session); Cloud.dirty.st = true; }
      else if (S.session && (!d.session || (S.session.mod || 0) > (d.session.mod || 0))) res.upSt = true;
      const m = mergeLogs(S.logs, d.logs || {});
      if (stable(syncLogs(m)) !== stable(syncLogs(S.logs))) { S.logs = m; await DB.setMeta("logs", S.logs); res.changed++; Cloud.dirty.st = true; }
      if (stable(syncLogs(m)) !== stable(syncLogs(d.logs || {}))) res.upSt = true;
    } else if (full) res.upSt = true;
    if (putP.length) await DB.putMany("prog", putP);
    if (putU.length) await DB.putMany("user", putU);
    if (delU.length) { await DB.delMany("user", delU); await DB.setMeta("tomb", [...Cloud.tomb]); }
    res.changed += putP.length + putU.length + delU.length;
    if (Cloud.on && res.changed) Cloud.schedule(1500);
    if (res.changed) { rebuildCards(); xpBadge(); if (location.hash !== "#estudar") rerender(); }
    return res;
  },
};

/* ---------- Hub GitHub (Gist secreto) ---------- */
const Hub = {
  API: "https://api.github.com", DESC: "CÓDICE 360X · sincronização de estudo (não apagar)", NP: 16, NU: 4,
  cfg: null, on: false, busy: false, timer: null, firstMark: 0, etag: "", lastSync: 0, err: "", devs: {}, dirty: { p: new Set(), u: new Set(), st: false }, again: false,
  inClaude() { return !!(window.claude && typeof window.claude.use === "function"); },
  shP(id) { return "p" + String(hnum(id) % this.NP).padStart(2, "0"); },
  shU(id) { return "u" + (hnum(id) % this.NU); },
  devName() {
    const ua = navigator.userAgent, pwa = (window.navigator.standalone || matchMedia("(display-mode: standalone)").matches) ? " (app)" : "";
    const b = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Computador";
    return b + pwa;
  },
  load() { try { this.cfg = JSON.parse(lsGet("hub360") || "null"); } catch (e) { this.cfg = null; } if (this.cfg && !this.cfg.dev) { this.cfg.dev = "d" + Math.random().toString(36).slice(2, 10); this.save(); } },
  save() { lsSet("hub360", JSON.stringify(this.cfg)); },
  status(kind, txt) { if (!this.inClaude()) Cloud.setStatus(kind, txt); },
  hhmm(t) { return new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); },
  async req(path, opt = {}) {
    const h = Object.assign({ Authorization: "Bearer " + this.cfg.token, Accept: "application/vnd.github+json" }, opt.headers || {});
    const r = await fetch(this.API + path, Object.assign({}, opt, { headers: h, cache: "no-store" }));
    if (r.status === 401) throw Object.assign(new Error("Chave inválida ou expirada"), { code: 401 });
    if (r.status === 403 || r.status === 404) { const t = await r.text().catch(() => ""); throw Object.assign(new Error(/rate limit/i.test(t) ? "Limite do GitHub atingido — tente em alguns minutos" : "A chave não tem a permissão “gist”"), { code: r.status }); }
    return r;
  },
  init() {
    this.load();
    if (this.inClaude() || !this.cfg || !this.cfg.token || !this.cfg.gist) { if (!this.inClaude()) this.status("", "☁️ Ativar sync"); return; }
    this.on = true; this.status("busy", "⏳ GitHub…"); this.sync(true);
  },
  /* conectar com a chave: acha o gist do CÓDICE ou cria um; depois resgata tudo o que existe aqui */
  async connect(token, name) {
    this.cfg = { token: token.trim(), gist: "", dev: (this.cfg && this.cfg.dev) || "d" + Math.random().toString(36).slice(2, 10), name: name || this.devName() };
    try {
      let id = "";
      for (let page = 1; page <= 3 && !id; page++) {
        const r = await this.req(`/gists?per_page=100&page=${page}`); const list = await r.json();
        const g = list.find(x => x.description === this.DESC); if (g) id = g.id; if (list.length < 100) break;
      }
      if (!id) {
        const r = await this.req("/gists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ description: this.DESC, public: false, files: { "codice360x.json": { content: JSON.stringify({ v: 1, criado: new Date().toISOString(), app: APP_VERSION }) } } }) });
        if (!r.ok) throw new Error("Não consegui criar o gist (" + r.status + ")");
        id = (await r.json()).id;
      }
      this.cfg.gist = id; this.save(); this.on = true; this.etag = "";
      const n = await this.sync(true);
      return n;
    } catch (e) { this.cfg = null; lsSet("hub360", "null"); this.on = false; throw e; }
  },
  disconnect() { this.on = false; this.cfg = null; lsSet("hub360", "null"); clearTimeout(this.timer); this.status("", "☁️ Ativar sync"); },
  markP(id) { if (!this.on) return; this.dirty.p.add(this.shP(id)); this.schedule(); },
  markU(id) { if (!this.on) return; this.dirty.u.add(this.shU(id)); this.schedule(); },
  markSt() { if (!this.on) return; this.dirty.st = true; this.schedule(); },
  schedule(ms = 6000) {
    if (!this.on) return; const now = Date.now(); if (!this.firstMark) this.firstMark = now;
    clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), Math.max(0, Math.min(ms, this.firstMark + 30000 - now)));
  },
  async readFiles(g) {
    const out = {};
    for (const [name, f] of Object.entries(g.files || {})) {
      let txt = f.content;
      if (f.truncated && f.raw_url) txt = await (await fetch(f.raw_url, { cache: "no-store" })).text();
      try { out[name.replace(/\.json$/, "")] = JSON.parse(txt); } catch (e) { }
    }
    return out;
  },
  /* puxa → mescla → envia só os fragmentos com novidade daqui. Devolve nº de itens enviados no 1º resgate */
  async sync(rescue = false) {
    if (!this.on) return 0; if (this.busy) { this.again = true; return 0; }
    this.busy = true; clearTimeout(this.timer); this.firstMark = 0; this.status("busy", "⏳ Sincronizando…");
    let sent = 0;
    try {
      const r = await this.req(`/gists/${this.cfg.gist}`, { headers: this.etag && !rescue ? { "If-None-Match": this.etag } : {} });
      if (r.status === 404) throw new Error("Gist não encontrado");
      if (r.status !== 304) {
        if (!r.ok) throw new Error("GitHub respondeu " + r.status);
        this.etag = r.headers.get("ETag") || ""; const g = await r.json(), F = await this.readFiles(g);
        const snap = { p: {}, u: {} }; let hasP = false, hasU = false;
        for (const [k, v] of Object.entries(F)) {
          if (/^p\d\d$/.test(k)) { Object.assign(snap.p, v.c || {}); hasP = true; }
          else if (/^u\d$/.test(k)) { Object.assign(snap.u, v.c || {}); hasU = true; }
          else if (k === "st") snap.st = v;
          else if (k === "meta") this.devs = v.devs || {};
        }
        const res = await Sync.apply(snap, { full: true });
        res.upP.forEach(id => this.dirty.p.add(this.shP(id))); res.upU.forEach(id => this.dirty.u.add(this.shU(id))); if (res.upSt) this.dirty.st = true;
        if (res.gotP && !rescue) toast(`☁️ ${res.gotP} card(s) atualizados de outro aparelho`);
      }
      if (this.dirty.p.size || this.dirty.u.size || this.dirty.st) {
        const files = {}, P = [...this.dirty.p], U = [...this.dirty.u]; this.dirty.p.clear(); this.dirty.u.clear();
        for (const sh of P) { const c = {}; for (const x of S.prog.values()) if (this.shP(x.id) === sh) c[x.id] = encP(x); files[sh + ".json"] = { content: JSON.stringify({ c }) }; sent += Object.keys(c).length; }
        for (const sh of U) { const c = {}; for (const x of S.user.values()) if (this.shU(x.id) === sh) c[x.id] = encU(x); for (const [k, m] of (Cloud.tomb || new Map())) if (this.shU(k) === sh && !S.user.has(k)) c[k] = { x: 1, m }; files[sh + ".json"] = { content: JSON.stringify({ c }) }; }
        if (this.dirty.st || rescue) { this.dirty.st = false; files["st.json"] = { content: JSON.stringify(Sync.snapshot().st) }; }
        this.devs[this.cfg.dev] = { n: this.cfg.name || this.devName(), t: Date.now(), app: APP_VERSION };
        files["meta.json"] = { content: JSON.stringify({ v: 1, app: APP_VERSION, t: Date.now(), devs: this.devs }) };
        const w = await this.req(`/gists/${this.cfg.gist}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ files }) });
        if (!w.ok) { P.forEach(s => this.dirty.p.add(s)); U.forEach(s => this.dirty.u.add(s)); this.dirty.st = true; throw new Error("Falha ao enviar (" + w.status + ")"); }
        this.etag = w.headers.get("ETag") || "";
      }
      this.lastSync = Date.now(); this.err = ""; this.status("ok", "☁️ GitHub ✓ " + this.hhmm(this.lastSync));
    } catch (e) {
      console.warn("hub", e); this.err = e.message || String(e);
      this.status("err", e.code === 401 || e.code === 403 ? "⚠️ Chave do GitHub" : navigator.onLine === false ? "📴 Offline — salvo aqui" : "⚠️ Sync pausado");
      if (rescue) { this.busy = false; throw e; }
      clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), 30000);
    } finally { this.busy = false; if (this.again) { this.again = false; this.schedule(1000); } }
    if (/^#ajustes/.test(location.hash)) renderSyncUI();
    return sent;
  },
};

/* ---------- Ponte (copiar/colar) entre o app do GitHub e a página do Claude ---------- */
const Ponte = {
  async pack() {
    const json = JSON.stringify(Object.assign({ f: "c360x-ponte-1", t: Date.now(), app: APP_VERSION }, Sync.snapshot()));
    const u8 = new TextEncoder().encode(json);
    const b64 = b => { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
    if (typeof CompressionStream === "function") { try { const z = new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()); return "C360X-Z:" + b64(z); } catch (e) { } }
    return "C360X-J:" + b64(u8);
  },
  async unpack(txt) {
    txt = String(txt || "").replace(/\s+/g, ""); const m = txt.match(/C360X-([ZJ]):([A-Za-z0-9+/=]+)/); if (!m) throw new Error("Código não reconhecido — copie de novo no outro app");
    const bin = atob(m[2]), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const raw = m[1] === "Z" ? new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()) : u8;
    const o = JSON.parse(new TextDecoder().decode(raw)); if (o.f !== "c360x-ponte-1") throw new Error("Formato desconhecido");
    return o;
  },
  async importar(txt) {
    const o = await this.unpack(txt), res = await Sync.apply(o, { full: false });
    if (Hub.on) { Hub.dirty.st = true; S.prog.forEach(p => Hub.dirty.p.add(Hub.shP(p.id))); Hub.schedule(500); }
    if (Cloud.on) { Cloud.dirty.st = true; Cloud.schedule(500); }
    return res;
  },
};

/* ---------------- Montagem dos cards ---------------- */
function progOf(id) { return S.prog.get(id); }
function cardFrom(base) {
  const p = progOf(base.id);
  return Object.assign(base, { srs: p ? p.s : newSRS(), susp: p ? p.susp : false, marked: p ? p.mk : false, hl: p && p.hl ? p.hl : [], cf: p && Array.isArray(p.cf) ? p.cf : null });
}
function rebuildCards() {
  const cols = S.settings.cols || {};
  const list = [];
  for (const o of S.official) if (cols[o.col] !== false) list.push(cardFrom(o));
  let k = 100000; for (const u of [...S.user.values()].sort((a, b) => (a.created || 0) - (b.created || 0))) {
    list.push(cardFrom({ id: u.id, deck: u.deck, q: u.q, a: u.a, style: u.style || "codice", tags: u.tags || [], ord: k++, user: true, txt: (strip(u.q) + " " + strip(u.a) + " " + (u.tags || []).join(" ")).toLowerCase() }));
  }
  S.cards = list; S.byId = new Map(list.map(c => [c.id, c]));
}
async function saveProg(c) {
  const p = { id: c.id, s: c.srs, susp: !!c.susp, mk: !!c.marked, hl: c.hl || [], cf: Array.isArray(c.cf) ? c.cf : null, mod: Date.now() };
  S.prog.set(c.id, p); await DB.put("prog", p); Cloud.markP(c.id);
}
async function saveLog() { await DB.setMeta("logs", S.logs); Cloud.markSt(); }
async function saveSettings() { S.settingsMod = Date.now(); await DB.setMeta("settings", { v: S.settings, mod: S.settingsMod }); Cloud.markSt(); }

/* ---------------- Formato CÓDICE (JSON) ---------------- */
const FIG_ALT = { ecg: "Traçado de ECG — toque para ampliar", vm: "Curvas do ventilador — toque para ampliar", us: "Imagem de POCUS — toque para ampliar" };
const figCls = n => /^vm_/.test(n) ? "fig vm" : /^us_/.test(n) ? "fig us" : "ecg";   // 📈 ECG · 🫁 curvas de VM · 🔊 POCUS
function imgHTML(v, cls) {
  if (!v) return "";
  v = String(v).trim(); const k = cls ? `"img ${cls}"` : "img", alt = cls ? ` alt="${FIG_ALT[cls.split(" ").pop()] || "Imagem — toque para ampliar"}"` : "";
  if (v.startsWith("<svg")) return `<div class=${k}>${v}</div>`;
  if (/^(data:|https?:)/i.test(v)) return `<div class=${k}><img src="${esc(v)}"${alt}></div>`;
  return `<div class=${k}><img data-m="${esc(v.replace(/^.*\//, ""))}"${alt}></div>`;
}
function renderCloze(text, n, answer) {
  return text.replace(/\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g, (m, num, body, hint) => {
    if (+num !== n) return body;
    return answer ? `<span class=cloze>${body}</span>` : `<span class=cloze>[${hint ? esc(strip(hint)) : "..."}]</span>`;
  });
}
function codiceHTML(c, clozeN) {
  const tail = c.deck.split("::").slice(-1)[0];
  let qf = c.f, af = c.f;
  if (clozeN) { qf = renderCloze(c.f, clozeN, false); af = renderCloze(c.f, clozeN, true); }
  const head = `<div class=tema>${esc(tail)}</div>`, fimg = c.imgf ? imgHTML(c.imgf, figCls(String(c.imgf).replace(/^.*\//, ""))) : "";   // imagem na FRENTE (ECG · VM · POCUS)
  return {
    q: `${head}<div class=q>${qf}</div>${fimg}`,
    a: `${head}<div class=q>${af}</div>${fimg}<hr id=answer>` + (c.b ? `<div class=a>${c.b}</div>` : "") + imgHTML(c.img) +
      (c.x ? `<div class=peg>🎯 <b>Pegadinha / Nerd</b><br>${c.x}</div>` : "") + (c.s ? `<div class=src>📚 ${c.s}</div>` : ""),
  };
}
const pick = (o, ...ks) => { for (const k of ks) { if (o[k] != null && o[k] !== "") return o[k]; } return ""; };
function normalizeCards(obj, forcedDeck) {
  const rootDeck = forcedDeck || pick(obj, "baralho", "deck", "deckName") || "Meus cards::" + today();
  const list = Array.isArray(obj) ? obj : (obj.cards || obj.flashcards || obj.notes || []);
  const out = [];
  list.forEach(r => {
    if (typeof r !== "object" || !r) return;
    const f = String(pick(r, "frente", "front", "pergunta", "question", "q", "Frente", "Front"));
    if (!f.trim()) return;
    let deck = forcedDeck ? forcedDeck : (pick(r, "baralho", "deck") || rootDeck);
    const sub = pick(r, "subtema", "subtopic", "subdeck", "subtopico");
    if (sub && !String(deck).endsWith("::" + sub)) deck += "::" + sub;
    let tags = pick(r, "tags", "etiquetas"); if (typeof tags === "string") tags = tags.split(/[\s,]+/).filter(Boolean); if (!Array.isArray(tags)) tags = [];
    const base = { deck: String(deck).replace(/\s*::\s*/g, "::"), f, b: String(pick(r, "verso", "back", "resposta", "answer", "a", "Verso", "Back")),
      x: String(pick(r, "pegadinha", "extra", "nerd", "dica", "curiosidade")), s: String(pick(r, "fonte", "source", "referencia", "ref")), img: pick(r, "imagem", "image", "img", "svg"), imgf: pick(r, "imagem_frente", "img_frente", "imgf"), tags };
    const clozes = [...new Set([...f.matchAll(/\{\{c(\d+)::/g)].map(m => +m[1]))].sort((a, b) => a - b);
    if (clozes.length) clozes.forEach(n => out.push(Object.assign({}, base, { cloze: n }))); else out.push(base);
  });
  return out;
}
const rawId = r => "c:" + hash(r.deck + "|" + strip(r.f) + "|" + (r.cloze || 0));
function extractJSON(text) {
  text = text.replace(/[“”]/g, '"').replace(/ /g, " ");
  const blocks = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map(m => m[1]);
  const cands = blocks.length ? blocks : [text.slice(Math.min(...["{", "["].map(ch => text.indexOf(ch) < 0 ? 1e9 : text.indexOf(ch))))];
  const out = [];
  for (let c of cands) {
    c = c.trim(); if (!c) continue;
    try { out.push(JSON.parse(c)); continue; } catch (e) { }
    try { out.push(JSON.parse(c.replace(/,\s*([}\]])/g, "$1"))); continue; } catch (e) { }
    const end = Math.max(c.lastIndexOf("}"), c.lastIndexOf("]"));
    try { out.push(JSON.parse(c.slice(0, end + 1).replace(/,\s*([}\]])/g, "$1"))); } catch (e) { throw new Error("JSON inválido: " + e.message); }
  }
  return out;
}
function parseTextLines(text, deck) {
  const out = [];
  for (const l of text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)) {
    if (/^#/.test(l)) continue;
    const parts = l.includes("\t") ? l.split("\t") : l.includes(" ;; ") ? l.split(" ;; ") : l.includes(";") ? l.split(";") : l.includes("|") ? l.split("|") : null;
    if (!parts || parts.length < 2 || /^(frente|front|pergunta)$/i.test(parts[0].trim())) continue;
    out.push({ frente: parts[0].trim(), verso: parts[1].trim(), pegadinha: (parts[2] || "").trim(), tags: (parts[3] || "").trim() });
  }
  return normalizeCards({ baralho: deck || "Meus cards::" + today(), cards: out });
}
async function storeMediaMap(midia) {
  const items = [];
  for (const [name, v] of Object.entries(midia || {})) {
    try {
      let blob;
      if (String(v).startsWith("data:")) blob = await (await fetch(v)).blob();
      else if (/^<svg/i.test(String(v))) blob = new Blob([v], { type: "image/svg+xml" });
      else blob = await (await fetch(new URL(v, location.href))).blob();
      items.push({ name, blob });
    } catch (e) { console.warn("mídia falhou", name, e); }
  }
  await DB.putMany("media", items);
  for (const i of items) { if (S.mediaURL.has(i.name)) { URL.revokeObjectURL(S.mediaURL.get(i.name)); S.mediaURL.delete(i.name); } Cloud.uploadMedia(i.name, i.blob); }
  return items.length;
}
/* grava cards do usuário (substitui conteúdo, mantém progresso) */
async function upsertUser(raws) {
  const now = Date.now(); let novos = 0, atual = 0; const put = [];
  for (const r of raws) {
    const id = r.id || rawId(r);
    if (S.official.some(o => o.id === id)) { atual++; continue; }
    const { q, a } = r.q ? { q: r.q, a: r.a } : codiceHTML(r, r.cloze);
    const old = S.user.get(id);
    const u = { id, deck: r.deck, q, a, style: r.style || "codice", tags: r.tags || [], mod: now, created: old ? old.created : now + put.length };
    old ? atual++ : novos++;
    S.user.set(id, u); put.push(u); Cloud.markU(id); if (Cloud.tomb) Cloud.tomb.delete(id);
  }
  await DB.putMany("user", put); rebuildCards();
  return { novos, atual };
}

/* ---------------- Coleções oficiais ---------------- */
// Carregamento robusto: concorrência limitada, novas tentativas e cópia local (IndexedDB) de cada baralho.
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fetchJSON(url, tries = 3, fresh = false) {
  let err;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { cache: fresh || i ? "no-cache" : "default" });
      if (!r.ok) throw new Error(r.status + " " + url);
      return await r.json();
    } catch (e) { err = e; if (i < tries - 1) await sleep(500 * (i + 1) * (i + 1)); }
  }
  throw err;
}
async function fetchPack(p, tries = 3) {
  let err;
  for (let i = 0; i < tries; i++) {
    try {
      if (typeof DecompressionStream !== "undefined" && p.gz) {
        const r = await fetch(p.gz + "?v=" + p.sha, { cache: i ? "no-cache" : "default" });
        if (!r.ok) throw new Error(r.status + " " + p.gz);
        let buf;
        if (p.enc === "b64") { const t = (await r.text()).trim(); buf = Uint8Array.from(atob(t), ch => ch.charCodeAt(0)); }
        else buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] === 0x1f && buf[1] === 0x8b) {
          const st = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
          return JSON.parse(await new Response(st).text());
        }
        return JSON.parse(new TextDecoder().decode(buf)); // servidor já descompactou
      }
      return await fetchJSON(p.json + "?v=" + p.sha, 1);
    } catch (e) {
      err = e; console.warn("pacote, tentativa", i + 1, p.nome, e);
      if (i === tries - 1 && p.json) { try { return await fetchJSON(p.json + "?v=" + p.sha, 2); } catch (e2) { err = e2; } }
      else await sleep(500 * (i + 1) * (i + 1));
    }
  }
  throw err;
}
let officialRetry = 0;
async function loadOfficial() {
  let idx = null, offline = false;
  try { idx = await fetchJSON("data/index.json", 3, true); }
  catch (e) { console.error(e); idx = await DB.meta("offIndex", null).catch(() => null); offline = true; }
  if (!idx) { toast("⚠️ Sem conexão para baixar as coleções. Seus cards próprios e o progresso continuam salvos."); scheduleOfficialRetry(); return; }
  S.index = idx;
  if (!offline) DB.setMeta("offIndex", idx).catch(() => {});
  const cols = (S.settings && S.settings.cols) || {};
  const decks = idx.decks.filter(d => cols[d.colecao || "temi"] !== false);
  const cachedVer = await DB.meta("offCacheVer", "").catch(() => ""), needCache = cachedVer !== idx.versao;
  const res = new Array(decks.length), failed = []; let next = 0, fromCache = 0;
  // 1) Pacotes: cópia local atual (sem download) → .json.gz → .json; o que faltar cai para os arquivos individuais
  const packData = {}, packStat = { local: 0, rede: 0, velho: 0, falhou: 0 };
  const packs = (idx.pacotes || []).filter(p => p.colecoes.some(c => cols[c] !== false));
  await Promise.all(packs.map(async p => {
    const c = await DB.meta("pack:" + p.nome, null).catch(() => null);
    const use = data => (data.decks || []).forEach(x => packData[x.arquivo] = x.j);
    if (c && c.sha === p.sha && !S.forcePacks) { use(c.data); packStat.local++; return; }
    if (!offline) {
      try { const data = await fetchPack(p); use(data); packStat.rede++; DB.setMeta("pack:" + p.nome, { sha: p.sha, data }).catch(() => {}); return; }
      catch (e) { console.warn("pacote falhou", p.nome, e); }
    }
    if (c) { use(c.data); packStat.velho++; return; }
    packStat.falhou++;
  }));
  decks.forEach((d, i) => { if (packData[d.arquivo]) res[i] = packData[d.arquivo]; });
  S.packStat = Object.assign(packStat, { total: packs.length, at: Date.now() });
  async function worker() {
    while (next < decks.length) {
      const i = next++, d = decks[i]; if (res[i]) continue; let j = null;
      if (!offline) {
        try { j = await fetchJSON(d.arquivo); if (needCache) DB.setMeta("deck:" + d.arquivo, j).catch(() => {}); }
        catch (e) { console.warn("baralho falhou", d.arquivo, e); }
      }
      if (!j) { j = await DB.meta("deck:" + d.arquivo, null).catch(() => null); if (j) fromCache++; else failed.push(d.arquivo); }
      res[i] = j;
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, decks.length) }, worker));
  if (!failed.length && !offline && needCache && !packs.length) DB.setMeta("offCacheVer", idx.versao).catch(() => {});
  const list = []; let ord = 0;
  decks.forEach((d, i) => {
    const j = res[i]; if (!j) return;
    Object.assign(S.mediaPath, j.midia || {});
    for (const r of normalizeCards(j)) {
      const { q, a } = codiceHTML(r, r.cloze);
      list.push({ id: rawId(r), deck: r.deck, q, a, style: "codice", tags: r.tags, ord: ord++, col: d.colecao || "temi", official: true,
        txt: (strip(r.f) + " " + strip(r.b) + " " + strip(r.x) + " " + strip(r.s) + " " + r.tags.join(" ")).toLowerCase() });
    }
  });
  if (list.length || !S.official) S.official = list;
  if (failed.length) { toast(`⚠️ ${failed.length} de ${decks.length} baralhos não baixaram agora; vou tentar de novo sozinho. O restante já está liberado.`); scheduleOfficialRetry(); }
  else if (offline || fromCache || packStat.velho) toast(`📦 Sem internet estável: usando a cópia salva no aparelho.`);
  if (!failed.length) officialRetry = 0;
  packInfo();
}
function packInfo() {
  const el = document.getElementById("colsInfo"), p = S.packStat; if (!el || !p) return;
  const h = new Date(p.at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  el.textContent = ` 📦 ${p.total} pacotes · ${p.local} já no aparelho · ${p.rede} baixados${p.velho ? ` · ${p.velho} cópia antiga` : ""}${p.falhou ? ` · ${p.falhou} via arquivos avulsos` : ""} · ${(S.official || []).length} cards · ${h}`;
}
document.addEventListener("click", async e => {
  if (!e.target.closest || !e.target.closest("#reloadCols")) return;
  toast("⏳ Baixando as coleções de novo…"); await DB.setMeta("offCacheVer", "").catch(() => {}); S.forcePacks = true;
  officialRetry = 0; await loadOfficial(); S.forcePacks = false; rebuildCards(); try { rerender(); } catch (er) { route(); }
  toast(`✅ ${S.official.length} cards oficiais carregados`);
});
function scheduleOfficialRetry() {
  if (officialRetry >= 4) return; officialRetry++;
  setTimeout(async () => { await loadOfficial(); rebuildCards(); try { rerender(); } catch (e) { route(); } }, 15000 * officialRetry);
}

/* ---------------- Renderização segura ---------------- */
function sanitize(html) {
  const doc = new DOMParser().parseFromString(`<div id="__r">${html}</div>`, "text/html");
  doc.querySelectorAll("script,iframe,object,embed,link,meta,base,form").forEach(e => e.remove());
  doc.querySelectorAll("*").forEach(el => [...el.attributes].forEach(a => {
    const n = a.name.toLowerCase(), v = a.value.trim().toLowerCase();
    if (n.startsWith("on") || ((n === "href" || n === "src" || n === "xlink:href") && v.startsWith("javascript:"))) el.removeAttribute(a.name);
  }));
  return doc.getElementById("__r").innerHTML;
}
/* 📦 Mídia empacotada (4.11.0): várias imagens num só .json (base64) — "arquivo.json#nome.png". Cache no aparelho por versão do índice. */
const MEDIAPACK = {
  got: new Map(),
  load(path) {
    if (!this.got.has(path)) this.got.set(path, (async () => {
      const ver = (S.index && S.index.versao) || "", c = await DB.meta("mpack:" + path, null).catch(() => null);
      if (c && c.v === ver && c.j) return c.j;
      try { const j = await fetchJSON(path, 2); DB.setMeta("mpack:" + path, { v: ver, j }).catch(() => {}); return j; }
      catch (e) { if (c && c.j) return c.j; this.got.delete(path); throw e; }
    })());
    return this.got.get(path);
  },
  async url(ref, name) {
    const [path, key] = ref.split("#");
    try {
      const j = await this.load(path), b64 = (j.itens || {})[key || name]; if (!b64) return null;
      const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const tp = /\.jpe?g$/i.test(key || name) || b64.startsWith("/9j/") ? "image/jpeg" : b64.startsWith("iVBOR") ? "image/png" : (j.tipo || "image/png");  // 4.24.0: pacotes mistos PNG + JPG
      const u = URL.createObjectURL(new Blob([u8], { type: tp })); S.mediaURL.set(name, u); return u;
    } catch (e) { console.warn("mídia empacotada falhou", path, e); return null; }
  },
};
async function mediaURL(name) {
  if (S.mediaURL.has(name)) return S.mediaURL.get(name);
  const mp = S.mediaPath[name];
  if (mp) return /\.json#/.test(mp) ? MEDIAPACK.url(mp, name) : mp;
  const m = await DB.get("media", name);
  if (m) { const u = URL.createObjectURL(m.blob); S.mediaURL.set(name, u); return u; }
  if (Cloud.mediaMap[name]) return "/_blob/" + Cloud.mediaMap[name];
  return null;
}
/* ---------------- 🔍 Zoom de imagens dos cards (4.11.0 · Compêndio de ECG) ---------------- */
const ZOOM = {
  box: null, img: null, lv: 0, LV: [1, 1.6, 2.5, 4],
  bind(root) {
    root.querySelectorAll(".img img").forEach(im => im.addEventListener("click", ev => { ev.stopPropagation(); ev.preventDefault(); if (im.src) ZOOM.open(im.src, im.alt); }));
  },
  build() {
    if (this.box) return;
    const b = document.createElement("div"); b.id = "zoomBox"; b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Imagem ampliada");
    b.innerHTML = `<div class="zbar"><button class="btn" data-z="-" aria-label="Diminuir">➖</button><span id="zLv">ajustar</span><button class="btn" data-z="+" aria-label="Ampliar">➕</button><button class="btn" data-z="fit" aria-label="Ajustar à tela">↔️</button><button class="btn" data-z="x" aria-label="Fechar">✖</button></div><div class="zscroll"><img alt=""></div><div class="zhint">📱 Gire o celular para paisagem · arraste para navegar · toque duplo = zoom</div>`;
    document.body.appendChild(b); this.box = b; this.img = b.querySelector("img");
    b.querySelectorAll("[data-z]").forEach(x => x.onclick = e => { e.stopPropagation(); const z = x.dataset.z; if (z === "x") return this.close(); this.set(z === "+" ? this.lv + 1 : z === "-" ? this.lv - 1 : 0); });
    this.img.addEventListener("dblclick", e => { e.preventDefault(); this.set(this.lv ? 0 : 2); });
    let last = 0; this.img.addEventListener("touchend", e => { const n = Date.now(); if (n - last < 300) { e.preventDefault(); this.set(this.lv ? 0 : 2); } last = n; });
    b.querySelector(".zscroll").addEventListener("click", e => { if (e.target === e.currentTarget && !this.lv) this.close(); });
    document.addEventListener("keydown", e => { if (this.box && this.box.classList.contains("on")) { if (e.key === "Escape") this.close(); else if (e.key === "+" || e.key === "=") this.set(this.lv + 1); else if (e.key === "-") this.set(this.lv - 1); } });
  },
  set(l) {
    this.lv = Math.max(0, Math.min(this.LV.length - 1, l));
    const fit = this.lv === 0; this.box.classList.toggle("fit", fit);
    this.img.style.width = fit ? "" : (this.LV[this.lv] * 100) + "vw";
    $("#zLv").textContent = fit ? "ajustar" : this.LV[this.lv] + "×";
  },
  open(src, alt) { this.build(); this.img.src = src; this.img.alt = alt || ""; this.set(0); this.box.classList.add("on"); document.documentElement.classList.add("zoomOpen"); },
  close() { if (!this.box) return; this.box.classList.remove("on"); document.documentElement.classList.remove("zoomOpen"); this.img.removeAttribute("src"); },
};
async function renderInto(host, html, styleId, deck) {
  const root = host.shadowRoot || host.attachShadow({ mode: "open" });
  const css = S.styles.get(styleId) || CODICE_CSS;
  const extra = styleId === "codice" ? "" : `.card{border-radius:14px;padding:14px 16px;min-height:200px;overflow-x:auto} img{max-width:100%;height:auto} table{max-width:100%}`;
  root.innerHTML = `<style>:host{display:block}${extra}${css}${HL_CSS}</style><style id="lt">${isLight() ? CODICE_LIGHT : ""}</style><div class="card${isLight() ? "" : " nightMode night_mode"}" style="--acc:${accentFor(deck)}">${sanitize(html)}</div>`;
  for (const img of root.querySelectorAll("[data-m]")) {
    const u = await mediaURL(img.getAttribute("data-m"));
    if (u) img.setAttribute("src", u); else img.setAttribute("alt", "🖼️ imagem ausente: " + img.getAttribute("data-m"));
  }
  ZOOM.bind(root);
  if (host.id === "cardHost") { HL.apply(root, HL.card()); HL.count(); }
}


/* ---------------- 🖍️ Destaques (amarelo / verde) ---------------- */
const HL_CSS = `mark.hl{color:#111!important;border-radius:3px;padding:0 1px;box-decoration-break:clone;-webkit-box-decoration-break:clone;cursor:pointer}
mark.hl.y{background:#fde047!important}mark.hl.g{background:#86efac!important}mark.hl *{color:#111!important}`;
const HL = {
  pend: "", sel: null, hideT: 0, from: 0,
  norm: t => String(t || "").replace(/\s+/g, ""),
  card() { if (Study.view != null && Study.undo[Study.view]) return S.byId.get(Study.undo[Study.view].id); return Study.cur; },
  apply(root, c) {
    const box = root.querySelector(".card"); if (!box || !c || !c.hl || !c.hl.length) return;
    const nodes = [], w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentNode.closest("style,script,svg") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n, N = "", map = [], off = 0;
    while ((n = w.nextNode())) { const v = n.nodeValue; nodes.push({ n, o: off, L: v.length }); for (let i = 0; i < v.length; i++) if (!/\s/.test(v[i])) { N += v[i]; map.push(off + i); } off += v.length; }
    const rg = [];
    for (const [t, col] of c.hl) {
      const k = this.norm(t); if (k.length < 2) continue;
      let i = N.indexOf(k);
      while (i >= 0) { rg.push([map[i], map[i + k.length - 1] + 1, col === "g" ? "g" : "y", t]); i = N.indexOf(k, i + k.length); }
    }
    if (!rg.length) return;
    rg.sort((a, b) => a[0] - b[0]); const ok = []; let end = -1; for (const r of rg) if (r[0] >= end) { ok.push(r); end = r[1]; }
    for (const { n, o, L } of nodes) {
      const seg = ok.filter(r => r[0] < o + L && r[1] > o); if (!seg.length) continue;
      const v = n.nodeValue, frag = document.createDocumentFragment(); let p = 0;
      for (const [a, b, col, t] of seg) {
        const s0 = Math.max(0, a - o), s1 = Math.min(L, b - o);
        if (s0 > p) frag.appendChild(document.createTextNode(v.slice(p, s0)));
        const m = document.createElement("mark"); m.className = "hl " + col; m.dataset.t = t; m.textContent = v.slice(s0, s1); frag.appendChild(m); p = s1;
      }
      if (p < L) frag.appendChild(document.createTextNode(v.slice(p)));
      n.parentNode.replaceChild(frag, n);
    }
  },
  text() {
    const host = $("#cardHost"), root = host.shadowRoot; if (!root) return "";
    const sel = (root.getSelection && root.getSelection()) || document.getSelection(); if (!sel || sel.isCollapsed) return "";
    const a = sel.anchorNode, inside = a && (root.contains(a) || host.contains(a) || a === host);
    if (!inside && Date.now() - this.from > 15000) return "";
    return sel.toString().replace(/\s+/g, " ").trim().slice(0, 400);
  },
  show(mode, t) {
    const b = $("#hlBar"); clearTimeout(this.hideT);
    this.pend = t; this.sel = mode === "edit" ? t : null;
    $("#hlTxt").textContent = "“" + (t.length > 60 ? t.slice(0, 58) + "…" : t) + "”";
    $("#hlDel").style.display = mode === "edit" ? "" : "none";
    b.classList.add("on");
  },
  hide(ms) { clearTimeout(this.hideT); this.hideT = setTimeout(() => $("#hlBar").classList.remove("on"), ms || 0); },
  async set(col) {
    const c = this.card(), t = this.pend; if (!c || !t) return this.hide();
    if (this.norm(t).length < 2) return toast("Selecione pelo menos 2 letras.");
    const k = this.norm(t);
    c.hl = (c.hl || []).filter(([x]) => this.norm(x) !== k && !(this.sel && this.norm(x) === this.norm(this.sel)));
    if (col) c.hl.push([t, col]);
    await saveProg(c); this.redraw(); this.hide();
    try { (($("#cardHost").shadowRoot.getSelection && $("#cardHost").shadowRoot.getSelection()) || document.getSelection()).removeAllRanges(); } catch (e) {}
    toast(col ? (col === "g" ? "🟩 Destacado em verde" : "🟨 Destacado em amarelo") : "🧽 Destaque removido");
  },
  async clearAll() {
    const c = this.card(); if (!c || !(c.hl && c.hl.length)) return toast("Este card não tem destaques.");
    c.hl = []; await saveProg(c); this.redraw(); toast("🧽 Destaques do card apagados");
  },
  redraw() {
    const c = this.card(); if (!c) return;
    const html = Study.view != null || Study.shown ? c.a : c.q;
    const y = scrollY; renderInto($("#cardHost"), html, c.style, c.deck).then(() => scrollTo(0, y));
    this.count();
  },
  count() { const c = this.card(), n = c && c.hl ? c.hl.length : 0; $("#bHl").textContent = n ? `🧽 Limpar destaques (${n})` : "🖍️ Destacar"; },
  init() {
    const host = $("#cardHost");
    host.addEventListener("pointerdown", () => { this.from = Date.now(); });
    host.addEventListener("touchstart", () => { this.from = Date.now(); }, { passive: true });
    let t0 = 0;
    document.addEventListener("selectionchange", () => {
      clearTimeout(t0); t0 = setTimeout(() => {
        if (location.hash !== "#estudar") return;
        const t = this.text(); if (t && this.norm(t).length >= 2) this.show("new", t); else if (!this.sel) this.hide(450);
      }, 180);
    });
    host.addEventListener("click", e => {
      const m = e.composedPath().find(x => x.tagName === "MARK" && x.classList && x.classList.contains("hl"));
      if (m && !this.text()) { e.stopPropagation(); this.show("edit", m.dataset.t || m.textContent); }
    });
    const bar = $("#hlBar");
    bar.addEventListener("pointerdown", e => { clearTimeout(this.hideT); e.preventDefault(); });
    bar.addEventListener("mousedown", e => e.preventDefault());
    $("#hlY").onclick = () => this.set("y"); $("#hlG").onclick = () => this.set("g");
    $("#hlDel").onclick = () => this.set(null); $("#hlX").onclick = () => { this.sel = null; this.hide(); };
    $("#bHl").onclick = () => { const c = this.card(); if (c && c.hl && c.hl.length) confirmAction(`Apagar os <b>${c.hl.length}</b> destaques deste card?`, () => this.clearAll()); else toast("🖍️ Selecione um trecho do card (arraste ou pressione e segure) e escolha 🟨 ou 🟩."); };
  },
};

/* ---------------- .apkg ---------------- */
let SQLp = null;
function loadSQL() {
  if (SQLp) return SQLp;
  SQLp = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "lib/sql-asm.js"; s.onload = () => initSqlJs().then(res, rej); s.onerror = () => rej(new Error("não carregou sql.js")); document.head.appendChild(s); });
  return SQLp;
}
const isZstd = u8 => u8.length > 4 && u8[0] === 0x28 && u8[1] === 0xb5 && u8[2] === 0x2f && u8[3] === 0xfd;
const unz = u8 => isZstd(u8) ? fzstd.decompress(u8) : u8;
function pb(u8) {
  const out = {}; let i = 0;
  const varint = () => { let r = 0, s = 0, b; do { b = u8[i++]; r += (b & 0x7f) * Math.pow(2, s); s += 7; } while (b & 0x80); return r; };
  while (i < u8.length) {
    const key = varint(), f = Math.floor(key / 8), w = key & 7; let v;
    if (w === 0) v = varint(); else if (w === 2) { const len = varint(); v = u8.subarray(i, i + len); i += len; }
    else if (w === 1) { i += 8; continue; } else if (w === 5) { i += 4; continue; } else break;
    (out[f] = out[f] || []).push(v);
  }
  return out;
}
const td = new TextDecoder();
const pbStr = (o, f) => o[f] && o[f][0] instanceof Uint8Array ? td.decode(o[f][0]) : "";
function renderTemplate(tpl, F, ord, answer, front, extra) {
  let s = tpl.replace(/\{\{\s*FrontSide\s*\}\}/g, front || "");
  for (let k = 0; k < 8; k++) {
    const n = s.replace(/\{\{([#^])\s*([^}]+?)\s*\}\}([\s\S]*?)\{\{\/\s*\2\s*\}\}/g, (m, t, name, body) => {
      const key = name.split(":").pop().trim(); const val = String(F[key] ?? extra[key] ?? "").replace(/<br\s*\/?>|&nbsp;|\s/gi, "");
      return (t === "#" ? !!val : !val) ? body : "";
    });
    if (n === s) break; s = n;
  }
  s = s.replace(/\{\{([^{}#^\/][^{}]*)\}\}/g, (m, expr) => {
    const parts = expr.split(":").map(x => x.trim()); const name = parts.pop(); const filters = parts;
    let v = F[name] ?? extra[name];
    if (v == null || filters.includes("type") || filters.some(f => f.startsWith("tts"))) return "";
    if (filters.includes("cloze")) v = renderCloze(v, ord + 1, answer);
    if (filters.includes("text")) v = esc(strip(v));
    if (filters.includes("hint")) v = `<details><summary>💡 dica</summary>${v}</details>`;
    return v;
  });
  return s.replace(/\[sound:[^\]]+\]/g, "");
}
const fixMediaRefs = html => html.replace(/<img([^>]*?)\ssrc=(["'])([^"']+)\2/gi, (m, pre, q, src) => /^(data:|https?:|blob:)/i.test(src) ? m : `<img${pre} data-m="${esc(decodeURIComponent(src))}"`);
async function importApkg(file, forcedDeck, log) {
  log("📦 Lendo pacote… (motor SQLite ~1,4 MB na 1ª vez)");
  const zip = await JSZip.loadAsync(file); const SQL = await loadSQL();
  const colName = zip.file("collection.anki21b") ? "collection.anki21b" : zip.file("collection.anki21") ? "collection.anki21" : "collection.anki2";
  if (!zip.file(colName)) throw new Error("Arquivo não parece um .apkg do Anki.");
  const db = new SQL.Database(unz(await zip.file(colName).async("uint8array")));
  const q = sql => { const r = db.exec(sql); if (!r.length) return []; const { columns, values } = r[0]; return values.map(v => Object.fromEntries(columns.map((c, i) => [c, v[i]]))); };
  const tables = q("select name from sqlite_master where type='table'").map(r => r.name);
  const models = {}, decks = {};
  if (tables.includes("notetypes")) {
    for (const nt of q("select id,name,config from notetypes")) { const cfg = pb(nt.config); models[nt.id] = { name: nt.name, type: cfg[1] && cfg[1][0] === 1 ? 1 : 0, css: pbStr(cfg, 3), flds: [], tmpls: [] }; }
    for (const f of q("select ntid,ord,name from fields order by ntid,ord")) models[f.ntid] && models[f.ntid].flds.push(f.name);
    for (const t of q("select ntid,ord,config from templates order by ntid,ord")) { const c = pb(t.config); models[t.ntid] && (models[t.ntid].tmpls[t.ord] = { qfmt: pbStr(c, 1), afmt: pbStr(c, 2) }); }
    for (const d of q("select id,name from decks")) decks[d.id] = String(d.name).replace(/\x1f/g, "::");
  } else {
    const col = q("select models,decks from col")[0];
    for (const [id, m] of Object.entries(JSON.parse(col.models))) models[id] = { name: m.name, type: m.type, css: m.css, flds: m.flds.sort((a, b) => a.ord - b.ord).map(f => f.name), tmpls: m.tmpls.sort((a, b) => a.ord - b.ord).map(t => ({ qfmt: t.qfmt, afmt: t.afmt })) };
    for (const [id, d] of Object.entries(JSON.parse(col.decks))) decks[id] = d.name;
  }
  let map = {}; const mediaFile = zip.file("media");
  if (mediaFile) { const raw = await mediaFile.async("uint8array"); if (raw[0] === 0x7b) map = JSON.parse(td.decode(raw)); else (pb(unz(raw))[1] || []).forEach((e, i) => { map[String(i)] = pbStr(pb(e), 1); }); }
  const mItems = [];
  for (const [num, name] of Object.entries(map)) {
    const f = zip.file(num); if (!f || !name) continue;
    const ext = name.split(".").pop().toLowerCase();
    const type = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" }[ext] || "application/octet-stream";
    mItems.push({ name, blob: new Blob([unz(await f.async("uint8array"))], { type }) });
  }
  await DB.putMany("media", mItems); log(`🖼️ ${mItems.length} imagens/mídias`);
  if (Cloud.assets && mItems.length) { log("☁️ Enviando imagens para a nuvem…"); for (const m of mItems) await Cloud.uploadMedia(m.name, m.blob); }
  const styleRows = Object.entries(models).map(([id, m]) => ({ id: "m:" + id, css: m.css || "" }));
  await DB.putMany("styles", styleRows); styleRows.forEach(s => S.styles.set(s.id, s.css));
  const rows = q("select c.id cid,c.did,c.odid,c.ord,n.mid,n.flds,n.tags,n.guid from cards c join notes n on c.nid=n.id order by c.id");
  log(`🎴 ${rows.length} cards encontrados — montando…`);
  const raw = [];
  for (const r of rows) {
    const m = models[r.mid]; if (!m) continue;
    const vals = String(r.flds).split("\x1f"); const F = {}; m.flds.forEach((n, i) => F[n] = vals[i] || "");
    const deckName = forcedDeck || decks[r.odid || r.did] || decks[r.did] || "Importados";
    const tpl = m.type === 1 ? m.tmpls[0] : m.tmpls[r.ord]; if (!tpl) continue;
    const extra = { Tags: String(r.tags || "").trim(), Deck: deckName, Subdeck: deckName.split("::").pop(), Card: "", Type: m.name };
    const qh = fixMediaRefs(renderTemplate(tpl.qfmt, F, r.ord, false, "", extra));
    const ah = fixMediaRefs(renderTemplate(tpl.afmt, F, r.ord, true, qh, extra));
    raw.push({ id: "a:" + r.guid + ":" + r.ord, deck: deckName, q: qh, a: ah, style: "m:" + r.mid, tags: String(r.tags || "").trim().split(/\s+/).filter(Boolean) });
  }
  db.close();
  return upsertUser(raw);
}
async function importText(text, forcedDeck, log) {
  const t = text.trim();
  if (/^[\[{]|```/.test(t) || t.includes('"cards"') || t.includes('"frente"')) {
    let tot = { novos: 0, atual: 0 };
    for (const o of extractJSON(t)) {
      if (o && /^codice360x-backup/.test(o.formato || "")) { await restoreBackup(o); log("🛟 Backup restaurado."); return { novos: (o.user || o.cards || []).length, atual: 0 }; }
      const nm = await storeMediaMap(o.midia || o.media); if (nm) log(`🖼️ ${nm} imagens`);
      const r = await upsertUser(normalizeCards(o, forcedDeck)); tot.novos += r.novos; tot.atual += r.atual;
    }
    return tot;
  }
  const cards = parseTextLines(t, forcedDeck);
  if (!cards.length) throw new Error("Não reconheci o formato. Cole o JSON da IA ou linhas 'frente ; verso'.");
  return upsertUser(cards);
}
async function importFiles(files, forcedDeck) {
  const box = document.createElement("div"); box.className = "panel"; $("#impLog").prepend(box);
  const log = m => { box.innerHTML += `<div>${m}</div>`; };
  for (const f of files) {
    log(`<b>📄 ${esc(f.name)}</b>`);
    try {
      const r = /\.(apkg|colpkg)$/i.test(f.name) ? await importApkg(f, forcedDeck, log) : await importText(await f.text(), forcedDeck, log);
      log(`✅ <b class="rv">${r.novos} novos</b> · ${r.atual} atualizados (progresso mantido)${Cloud.on ? " · ☁️ sincronizando" : ""}`);
    } catch (e) { console.error(e); log(`❌ <span style="color:var(--red)">${esc(e.message || e)}</span>`); }
  }
  rerender();
}

/* ---------------- Backup ---------------- */
const blobToDataURL = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
async function exportBackup() {
  toast("⏳ Gerando backup…");
  const media = {}; for (const m of await DB.all("media")) media[m.name] = await blobToDataURL(m.blob);
  const data = { formato: "codice360x-backup-v2", app: APP_VERSION, data: new Date().toISOString(), user: [...S.user.values()], prog: [...S.prog.values()], styles: await DB.all("styles"), settings: S.settings, logs: S.logs, media };
  const json = JSON.stringify(data), name = `codice360x-backup-${today()}.json`;
  if (Cloud.dl) { try { await Cloud.dl.save({ filename: name, data: new Blob([json], { type: "application/json" }) }); toast("✅ Backup salvo"); return; } catch (e) { if (e && e.code === "declined") return toast("Backup cancelado."); } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([json], { type: "application/json" })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  toast(`✅ Backup com ${S.user.size} cards próprios e ${S.prog.size} progressos.`);
}
async function restoreBackup(o) {
  const now = Date.now();
  if (o.formato === "codice360x-backup-v1") { // backup da v1: cards com srs embutido
    for (const c of o.cards || []) { if (c.srs && c.srs.reps) S.prog.set(c.id, { id: c.id, s: c.srs, susp: !!c.susp, mk: !!c.marked, mod: now }); if (c.origin !== "oficial") S.user.set(c.id, { id: c.id, deck: c.deck, q: c.q, a: c.a, style: c.style || "codice", tags: c.tags || [], mod: now, created: c.created || now }); }
  } else {
    for (const u of o.user || []) S.user.set(u.id, Object.assign({}, u, { mod: now }));
    for (const p of o.prog || []) S.prog.set(p.id, Object.assign({}, p, { mod: now }));
    if (o.settings) { S.settings = Object.assign({}, DEFAULTS, o.settings); await saveSettings(); }
    Object.assign(S.logs, o.logs || {});
  }
  await DB.putMany("user", [...S.user.values()]); await DB.putMany("prog", [...S.prog.values()]); await DB.putMany("styles", o.styles || []);
  (o.styles || []).forEach(s => S.styles.set(s.id, s.css));
  const items = []; for (const [name, v] of Object.entries(o.media || {})) items.push({ name, blob: await (await fetch(v)).blob() });
  await DB.putMany("media", items); items.forEach(i => Cloud.uploadMedia(i.name, i.blob));
  await DB.setMeta("logs", S.logs);
  S.user.forEach(u => Cloud.markU(u.id)); S.prog.forEach(p => Cloud.markP(p.id)); Cloud.markSt();
  rebuildCards();
}

/* ---------------- Contagens e fila ---------------- */
const inDeck = (c, prefix) => !prefix || c.deck === prefix || c.deck.startsWith(prefix + "::");
function counts(prefix) {
  const now = Date.now(), eod = endOfDay(), L = L0();
  let n = 0, l = 0, r = 0;
  for (const c of S.cards) {
    if (c.susp || !inDeck(c, prefix)) continue;
    const s = c.srs;
    if (s.st === "new") n++;
    else if (s.st === "learn" || s.st === "relearn") { if (s.due <= now + S.settings.learnAhead * MIN) l++; }
    else if (s.due <= eod) r++;
  }
  return { n: Math.min(n, Math.max(0, limNew(L) - L.nNew)), l, r: Math.min(r, Math.max(0, limRev(L) - L.nRev)), nAll: n, rAll: r };
}
const Study = { prefix: null, ids: null, cur: null, shown: false, undo: [], t0: 0, total: 0, done: 0, seen: new Set() };
function nextCard() {
  const now = Date.now(), eod = endOfDay(), st = S.settings, L = L0();
  const pool = S.cards.filter(c => !c.susp && (Study.ids ? Study.ids.has(c.id) : inDeck(c, Study.prefix)));
  if (Study.sim) { const id = Study.simOrder.find(i => !Study.seen.has(i) && S.byId.get(i)); return id ? S.byId.get(id) : null; }
  if (Study.ids) {
    const nd = pool.filter(c => !Study.seen.has(c.id) || ((c.srs.st === "learn" || c.srs.st === "relearn") && c.srs.due <= now + st.learnAhead * MIN));
    nd.sort((a, b) => (Study.seen.has(a.id) - Study.seen.has(b.id)) || a.srs.due - b.srs.due);
    return nd[0] || null;
  }
  const learnDue = pool.filter(c => (c.srs.st === "learn" || c.srs.st === "relearn") && c.srs.due <= now).sort((a, b) => a.srs.due - b.srs.due);
  if (learnDue.length) return learnDue[0];
  const rev = limRev(L) - L.nRev > 0 ? pool.filter(c => c.srs.st === "review" && c.srs.due <= eod).sort((a, b) => a.srs.due - b.srs.due) : [];
  const nw = limNew(L) - L.nNew > 0 ? pool.filter(c => c.srs.st === "new").sort((a, b) => a.ord - b.ord) : [];
  if (rev.length && (!nw.length || (L.nRev % 5 !== 4))) return rev[0];
  if (nw.length) return nw[0];
  if (rev.length) return rev[0];
  return pool.filter(c => (c.srs.st === "learn" || c.srs.st === "relearn") && c.srs.due <= now + st.learnAhead * MIN).sort((a, b) => a.srs.due - b.srs.due)[0] || null;
}


/* ---------------- Layout celular / desktop ---------------- */
const LAY = { modes: ["auto", "mobile", "desktop"], ic: { auto: "🔄 Auto", mobile: "📱 Celular", desktop: "🖥️ Desktop" },
  apply() { const m = lsGet("layout") || "auto"; document.documentElement.classList.toggle("lay-mobile", m === "mobile"); document.documentElement.classList.toggle("lay-desktop", m === "desktop"); const b = $("#layBtn"); if (b) { const [ic, ...tx] = this.ic[m].split(" "); b.innerHTML = `${ic}<span class="layTx"> ${tx.join(" ")}</span>`; b.title = "Visualização: " + this.ic[m] + " — toque para alternar"; } },
  next() { const m = lsGet("layout") || "auto"; const n = this.modes[(this.modes.indexOf(m) + 1) % 3]; lsSet("layout", n); this.apply(); toast("Visualização: " + this.ic[n]); } };
LAY.apply(); $("#layBtn").onclick = () => LAY.next();
/* ☀️/🌙 Tema claro: classe html.light (CSS em index.html entre LIGHT-START/END; cards via CODICE_LIGHT). Escolha guardada no aparelho. */
const THEME = {
  apply() {
    const L = lsGet("theme") === "light"; document.documentElement.classList.toggle("light", L);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = L ? "#f4efe2" : "#0b0e13";
    const b = $("#themeBtn"); if (b) { b.textContent = L ? "🌙" : "☀️"; b.title = L ? "Voltar ao tema escuro" : "Versão clara"; }
    for (const el of document.querySelectorAll("*")) if (el.shadowRoot) { const st = el.shadowRoot.getElementById("lt"), c = el.shadowRoot.querySelector(".card"); if (st) st.textContent = L ? CODICE_LIGHT : ""; if (c) { c.classList.toggle("nightMode", !L); c.classList.toggle("night_mode", !L); } }
    if (["", "#inicio"].includes(location.hash)) try { refreshHome(); } catch (e) {}
  },
  toggle() { lsSet("theme", lsGet("theme") === "light" ? "dark" : "light"); this.apply(); }
};
THEME.apply(); $("#themeBtn").onclick = () => THEME.toggle();

/* ---------------- 🔊 Áudio: leitura em voz alta (voz do próprio aparelho, sem internet) ----------------
   Botão 🔊 em cada card, questão, micropartícula, mnemônico, card/bússola/painel da Honra, no card de estudo
   e no cabeçalho (lê a tela atual ou o trecho selecionado). Mãos livres: lê sozinho a frente e o verso.
   Ajustes no aparelho: vozName, vozRate, vozAuto, vozSrc (localStorage). Fonte: tools/voz/voz.js */
const VOZ = {
  rates: [0.8, 1, 1.15, 1.3, 1.5, 1.7], chunks: [], k: 0, tok: 0, btn: null, label: "", paused: false, lastAuto: "",
  get ok() { return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined"; },
  get rate() { const r = parseFloat(lsGet("vozRate")); return r >= 0.5 && r <= 2 ? r : 1; },
  get auto() { return lsGet("vozAuto") === "1"; },
  get src() { return lsGet("vozSrc") === "1"; },
  voices() { try { return speechSynthesis.getVoices() || []; } catch (e) { return []; } },
  ptVoices() { return this.voices().filter(v => /^pt/i.test(v.lang)).sort((a, b) => this.score(b) - this.score(a)); },
  score(v) {
    let s = 0; if (/pt[-_]BR/i.test(v.lang)) s += 10;
    if (/luciana|francisca|thalita|google portugu|felipe|daniel|antonio|maria/i.test(v.name)) s += 3;
    if (/enhanced|premium|neural|natural|online/i.test(v.name)) s += 2; if (v.localService) s += 1; return s;
  },
  voice() { const n = lsGet("vozName"), all = this.voices(); return (n && all.find(v => v.name === n)) || this.ptVoices()[0] || null; },

  /* ---- texto → fala em português ---- */
  UN: [[/mmHg/g, " milímetros de mercúrio"], [/cmH2O|cmH₂O/g, " centímetros de água"], [/mEq\/L/g, " miliequivalentes por litro"], [/mmol\/L/g, " milimols por litro"],
    [/mg\/kg\/h/g, " miligramas por quilo por hora"], [/mcg\/kg\/min|µg\/kg\/min|μg\/kg\/min/g, " microgramas por quilo por minuto"], [/mL\/kg\/h/gi, " mililitros por quilo por hora"],
    [/mL\/kg/gi, " mililitros por quilo"], [/mg\/kg/g, " miligramas por quilo"], [/U\/kg\/h/g, " unidades por quilo por hora"], [/U\/kg/g, " unidades por quilo"], [/g\/kg/g, " gramas por quilo"],
    [/kcal\/kg/g, " quilocalorias por quilo"], [/mg\/dL/g, " miligramas por decilitro"], [/g\/dL/g, " gramas por decilitro"], [/mL\/min/gi, " mililitros por minuto"], [/L\/min/g, " litros por minuto"],
    [/mL\/h/gi, " mililitros por hora"], [/(\d)\s?mcg\b|(\d)\s?µg\b|(\d)\s?μg\b/g, (m, a, b, c) => (a || b || c) + " microgramas"], [/(\d)\s?mg\b/g, "$1 miligramas"], [/(\d)\s?mL\b/gi, "$1 mililitros"],
    [/(\d)\s?kg\b/g, "$1 quilos"], [/(\d)\s?g\b/g, "$1 gramas"], [/(\d)\s?h\b/g, "$1 horas"], [/(\d)\s?min\b/g, "$1 minutos"], [/(\d)\s?bpm\b/g, "$1 batimentos por minuto"], [/(\d)\s?irpm\b/g, "$1 incursões por minuto"],
    [/(\d)\s?°C/g, "$1 graus"], [/(\d)\s?mOsm\/kg/g, "$1 miliosmóis por quilo"], [/(\d)\s?UI\b/g, "$1 unidades internacionais"], [/(\d)\s?x\/dia/g, "$1 vezes ao dia"], [/(\d)\s?x\s?(\d)/g, "$1 vezes $2"]],
  SY: [[/≥/g, " maior ou igual a "], [/≤/g, " menor ou igual a "], [/≠/g, " diferente de "], [/≈/g, " aproximadamente "], [/±/g, " mais ou menos "], [/×/g, " vezes "],
    [/\s>\s?(?=\d)/g, " maior que "], [/\s<\s?(?=\d)/g, " menor que "], [/[→⇒➜➔⟶]/g, ", então, "], [/↑/g, " aumento de "], [/↓/g, " queda de "], [/~\s?(?=\d)/g, "cerca de "],
    [/(\d)\s?[–—-]\s?(\d)/g, "$1 a $2"], [/\be\/ou\b/g, "e ou"], [/(\d)\/(\d)/g, "$1 por $2"], [/(\p{L}\d?)\/(?=\p{L})/gu, "$1 sobre "], [/\[\s?(\.\.\.|…)\s?\]/g, " lacuna "], [/::/g, ", "], [/\bvs\.?\s/gi, " versus "], [/\bp\.\s?ex\.?/gi, "por exemplo"], [/\bex\.:/gi, "exemplo:"],
    [/\bc\/\s?(?=\p{L})/gu, "com "], [/\bs\/\s?(?=\p{L})/gu, "sem "], [/\bDx\b/g, "diagnóstico"], [/\bTx\b/g, "tratamento"], [/\bpct\b/gi, "paciente"], [/\bpcts\b/gi, "pacientes"],
    [/₂/g, "2"], [/₃/g, "3"], [/²/g, " ao quadrado"], [/³/g, " ao cubo"], [/(\d)\s?%/g, "$1 por cento"], [/\s&\s/g, " e "], [/[•·▪︎■□◆◇►▶◀◂▸]/g, ", "], [/[*_#`|]/g, " "], [/[✓✔☑]/g, " "], [/[✗✘☒]/g, " "]],
  clean(t) {
    t = String(t || "").replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍⃣]/gu, " ");
    for (const [a, b] of this.UN) t = t.replace(a, b);
    for (const [a, b] of this.SY) t = t.replace(a, b);
    return t.replace(/[ \t]+/g, " ").replace(/\s*\n[\s\n]*/g, "\n").split("\n").map(s => s.trim()).filter(s => /[\p{L}\p{N}]/u.test(s))
      .map(s => /[.!?:;…]$/.test(s) ? s : s + ".").join(" ").replace(/\s+([,.;:!?])/g, "$1").replace(/([,.;:])\1+/g, "$1").trim();
  },
  split(t) {   // pedaços curtos: o Chrome corta falas longas e o iPhone respeita melhor as pausas
    const out = [], max = 210;
    for (const s of t.split(/(?<=[.!?;:])\s+/)) {
      if (s.length <= max) { out.push(s); continue; }
      let cur = ""; for (const w of s.split(/(?<=,)\s+|\s+/)) { if ((cur + " " + w).length > max && cur) { out.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; }
      if (cur) out.push(cur);
    }
    const m = []; for (const s of out) { if (m.length && (m[m.length - 1] + " " + s).length <= max) m[m.length - 1] += " " + s; else m.push(s); }
    return m.filter(Boolean);
  },
  /* texto visível de um elemento (ignora botões, campos, atalhos e, por padrão, as fontes) */
  textOf(el, o = {}) {
    if (!el) return "";
    const out = [], BL = /^(DIV|P|LI|TR|TD|TH|H[1-6]|HR|BR|SECTION|ARTICLE|UL|OL|TABLE|BLOCKQUOTE|DT|DD|FIGCAPTION|SUMMARY|DETAILS|HEADER|FOOTER)$/;
    let on = !o.after, stop = false;
    const skip = ".vozBtn,.vozSkip,.kbd,[aria-hidden='true'],.mnTools,.mcN,.chk" + (this.src ? "" : ",.src,.qzRef") + (o.skip ? "," + o.skip : "");
    const walk = n => {
      if (stop) return;
      if (n.nodeType === 3) { if (on) out.push(n.nodeValue); return; }
      if (n.nodeType !== 1 && n.nodeType !== 11) return;
      if (n.nodeType === 1) {
        if (o.after && n === o.after) { on = true; return; }
        if (o.before && n === o.before) { stop = true; return; }
        if (/^(SCRIPT|STYLE|BUTTON|INPUT|SELECT|TEXTAREA|SVG|NOSCRIPT|TEMPLATE|IMG|CANVAS|VIDEO|AUDIO|OPTION)$/i.test(n.tagName)) return;
        if (n.matches && n.matches(skip)) return;
        let cs = null; try { cs = getComputedStyle(n); } catch (e) { }
        if (cs && (cs.display === "none" || cs.visibility === "hidden")) return;
        const bl = BL.test(n.tagName) || (cs && /block|flex|grid|list-item|table/.test(cs.display));
        if (bl && on) out.push("\n");
        for (const c of n.childNodes) walk(c);
        if (bl && on) out.push("\n");
      } else for (const c of n.childNodes) walk(c);
    };
    walk(el); return out.join("");
  },

  /* ---- fala ---- */
  say(text, o = {}) {
    if (!this.ok) { toast("🔇 Este navegador não tem leitura em voz. No iPhone, use o Safari ou o app pela tela inicial."); return false; }
    const t = this.clean(text), was = this.busy || !!(speechSynthesis.speaking || speechSynthesis.pending); this.stop(true);
    if (!t) { toast("🔇 Nada para ler aqui."); return false; }
    this.unlock();
    this.chunks = this.split(t); this.k = 0; this.paused = false; this.label = o.label || "Lendo"; this.srcEl = o.el || null; this.btn = o.btn || null;
    const tok = ++this.tok; if (this.btn) { this.btn.classList.add("on"); this.btn.dataset.ic = this.btn.textContent; this.btn.textContent = "⏹️"; }
    this.player(); if (was) setTimeout(() => { if (tok === this.tok) this.next(tok); }, 60); else this.next(tok); return true;
  },
  /* iPhone/iPad: a 1ª fala precisa nascer de um toque; uma fala muda "destrava" o restante (mãos livres) */
  unlock() { if (this._unl || !this.ok) return; this._unl = true; try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; u.lang = "pt-BR"; speechSynthesis.speak(u); } catch (e) { } },
  next(tok) {
    if (tok !== this.tok || this.paused) return;
    if (this.k >= this.chunks.length) return this.done();
    const u = new SpeechSynthesisUtterance(this.chunks[this.k]), v = this.voice();
    u.lang = v ? v.lang : "pt-BR"; if (v) u.voice = v; u.rate = this.rate; u.pitch = 1;
    u.onend = () => { if (tok !== this.tok || this.paused) return; this.k++; this.prog(); this.next(tok); };
    u.onerror = e => { if (tok !== this.tok) return; const er = e && e.error; if (er === "interrupted" || er === "canceled") return;
      if (er === "not-allowed") { this._unl = false; toast("🔇 O navegador bloqueou o áudio: toque em 🔊 de novo."); return this.done(); }
      if (this.k === 0) { toast("🔇 A voz deste aparelho não respondeu. Veja ⚙️ Ajustes › 🔊 Áudio."); return this.done(); }
      this.k++; this.next(tok); };
    this.u = u; try { speechSynthesis.speak(u); } catch (e) { this.done(); }
    this.prog();
  },
  pause() {
    if (!this.chunks.length) return;
    if (this.paused) { this.paused = false; const tok = ++this.tok; this.player(); setTimeout(() => this.next(tok), 40); }
    else { this.paused = true; this.tok++; try { speechSynthesis.cancel(); } catch (e) { } this.player(); }
  },
  stop(silent) {
    this.tok++; this.paused = false; this.chunks = []; this.k = 0;
    try { if (this.ok) speechSynthesis.cancel(); } catch (e) { }
    if (this.btn) { this.btn.classList.remove("on"); if (this.btn.dataset.ic) this.btn.textContent = this.btn.dataset.ic; }
    this.btn = null; this.srcEl = null; if (!silent) this.player();
  },
  done() { const b = this.btn; this.chunks = []; this.k = 0; if (b) { b.classList.remove("on"); if (b.dataset.ic) b.textContent = b.dataset.ic; } this.btn = null; this.srcEl = null; this.player(); },
  get busy() { return this.chunks.length > 0; },
  setRate(r) { lsSet("vozRate", String(r)); if (this.busy && !this.paused) { const tok = ++this.tok; try { speechSynthesis.cancel(); } catch (e) { } setTimeout(() => this.next(tok), 60); } this.player(); },
  /* mini-player fixo enquanto lê */
  player() {
    let p = $("#vozPlayer");
    if (!this.busy) { if (p) p.classList.remove("on"); $$(".vozHdr").forEach(b => b.textContent = "🔊"); return; }
    if (!p) { p = document.createElement("div"); p.id = "vozPlayer"; p.setAttribute("role", "region"); p.setAttribute("aria-label", "Leitura em voz alta"); document.body.appendChild(p); }
    p.innerHTML = `<span class="vpL">🔊 <b>${esc(this.label)}</b> <small id="vpN">${Math.min(this.k + 1, this.chunks.length)}/${this.chunks.length}</small></span>
      <button class="btn sm" id="vpP" aria-label="${this.paused ? "Continuar" : "Pausar"}">${this.paused ? "▶️" : "⏸️"}</button><button class="btn sm" id="vpR" aria-label="Velocidade">${this.rate.toString().replace(".", ",")}×</button><button class="btn sm" id="vpS" aria-label="Parar">⏹️</button>`;
    $("#vpP").onclick = () => this.pause(); $("#vpS").onclick = () => this.stop();
    $("#vpR").onclick = () => { const i = this.rates.indexOf(this.rate); this.setRate(this.rates[(i + 1) % this.rates.length]); };
    const bar = $(".bar.on"); p.style.bottom = (bar ? bar.offsetHeight + 10 : 14) + "px";
    p.classList.add("on"); $$(".vozHdr").forEach(b => b.textContent = "⏹️");
  },
  prog() { const n = $("#vpN"); if (n) n.textContent = Math.min(this.k + 1, this.chunks.length) + "/" + this.chunks.length; },

  /* ---- card de estudo (shadow DOM): frente antes de revelar, verso depois ---- */
  studyText(part) {
    const host = $("#cardHost"), root = host && host.shadowRoot, card = root && root.querySelector(".card"); if (!card) return "";
    const ans = root.querySelector("#answer");
    if (part === "a" && ans) return "Resposta. " + this.textOf(card, { after: ans });
    return this.textOf(card, ans ? { before: ans } : {});
  },
  study(btn) {
    if (this.busy && this.btn === btn) return this.stop();
    const hist = Study.view != null, part = hist || Study.shown ? "a" : "q";
    this.say(this.studyText(part), { label: part === "a" ? "Resposta do card" : "Pergunta do card", btn });
  },
  autoStudy(part) { if (this.auto && location.hash === "#estudar") this.say(this.studyText(part), { label: part === "a" ? "Resposta do card" : "Pergunta do card", btn: $("#bVoz") }); },

  /* ---- pontos com 🔊 em cada tela ---- */
  SPOTS: [
    { sel: "#qzHost .panel.qz", label: "Questão", auto: true, txt: el => { const e = el.querySelector(".qzEnun"), A = [...el.querySelectorAll(".qzAlt")];
      return "Questão. " + VOZ.textOf(e) + "\n" + A.map((b, i) => "Alternativa " + "ABCDE"[i] + ": " + VOZ.textOf(b.querySelector("span") || b)).join("\n"); } },
    { sel: "#qzCom", label: "Comentário", auto: true, need: ".qzRes" },
    { sel: "#mcHost .mcCard", label: "Micropartícula", slot: ".mcTop", auto: true },
    { sel: ".mnCard", label: "Mnemônico", slot: ".mnTools,.mcTop", auto: el => el.classList.contains("mnTrain") },
    { sel: "#hoHost .hoComp", label: "Bússola", slot: ".hoCompT" },
    { sel: "#hoHost .hoPanel", label: "Honra", not: ".mnCard,.hoComp,.hoForm,input,textarea,select,.hoBreath,.hoTimer", min: 40 },
    { sel: "#jrHost .panel", label: "Jornada", not: "input,select,textarea", min: 60 },
  ],
  decorate() {
    if (!this.ok) return;
    if (this.busy && this.srcEl && !this.srcEl.isConnected) this.stop();
    const v = $(".view.on"); if (!v) return;
    let autoEl = null, autoSp = null;
    for (const sp of this.SPOTS) for (const el of v.querySelectorAll(sp.sel)) {
      if (el.dataset.voz) continue;
      if (sp.need && !el.querySelector(sp.need)) continue;
      if (sp.not && el.querySelector(sp.not)) continue;
      if (sp.min && (el.textContent || "").trim().length < sp.min) continue;
      el.dataset.voz = "1";
      const b = document.createElement("button"); b.className = "vozBtn"; b.type = "button"; b.textContent = "🔊"; b.title = "Ouvir " + sp.label.toLowerCase() + " (L)"; b.setAttribute("aria-label", b.title);
      b.onclick = ev => { ev.stopPropagation(); if (this.busy && this.btn === b) return this.stop(); this.say(this.spotText(sp, el), { label: sp.label, btn: b, el }); };
      const slot = sp.slot && sp.slot.split(",").map(s => el.querySelector(s)).find(Boolean);
      if (slot) { b.classList.add("inl"); slot.appendChild(b); } else el.insertBefore(b, el.firstChild);
      const au = typeof sp.auto === "function" ? sp.auto(el) : sp.auto;
      if (au && !autoEl) { autoEl = el; autoSp = sp; autoEl._vb = b; }
    }
    if (autoEl && this.auto) { const t = this.spotText(autoSp, autoEl), sig = autoSp.label + "|" + t.slice(0, 300); if (sig !== this.lastAuto) { this.lastAuto = sig; this.say(t, { label: autoSp.label, btn: autoEl._vb, el: autoEl }); } }
  },
  spotText(sp, el) { return sp.txt ? sp.txt(el) : this.textOf(el, { skip: sp.sel === "#qzCom" ? "" : "#qzCom" }); },
  /* 🔊 do cabeçalho: trecho selecionado → card de estudo → tela inteira */
  screen(btn) {
    if (this.busy) return this.stop();
    const sel = String(window.getSelection ? window.getSelection() : "").trim();
    if (sel.length > 2) return this.say(sel, { label: "Trecho selecionado" });
    if (location.hash === "#estudar" && $("#cardHost").style.display !== "none") return this.study($("#bVoz"));
    const v = $(".view.on"); this.say(this.textOf(v, { skip: ".foot,#hlBar,.divTabs,.mnBar" }), { label: "Tela: " + (($("#nav a.on") || {}).textContent || "").replace(/[\p{Extended_Pictographic}️]/gu, "").trim() });
  },
  key(e) {
    if (/input|textarea|select/i.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return false;
    if (e.key !== "l" && e.key !== "L") return false;
    e.preventDefault();
    if (this.busy) { this.stop(); return true; }
    if (location.hash === "#estudar") { this.study($("#bVoz")); return true; }
    const b = $(".view.on .vozBtn"); if (b) b.click(); else this.screen();
    return true;
  },
  /* ⚙️ Ajustes › Áudio */
  settings() {
    const h = $("#vozSet"); if (!h) return;
    if (!this.ok) { h.innerHTML = `<h3>🔊 Áudio</h3><p class="metaNow">🔇 Este navegador não oferece leitura em voz. No iPhone/iPad funciona no Safari e no app instalado pela tela inicial.</p>`; return; }
    const pv = this.ptVoices(), cur = this.voice(), all = this.voices();
    const opts = (pv.length ? pv : all).map(v => `<option value="${esc(v.name)}" ${cur && v.name === cur.name ? "selected" : ""}>${esc(v.name)} · ${esc(v.lang)}</option>`).join("");
    h.innerHTML = `<h3>🔊 Áudio · leitura em voz alta</h3>
      <p class="metaNow">Toque em 🔊 em qualquer card, questão, micropartícula, mnemônico ou painel. O 🔊 do topo lê a tela inteira (ou o trecho que você selecionar). Atalho: <span class="kbd">L</span> ouvir/parar. Usa a voz do próprio aparelho: funciona sem internet e não gasta dados.</p>
      <div class="grid2"><div><label>🗣️ Voz</label><select id="vzVoice">${opts || `<option value="">Voz padrão em português</option>`}</select></div>
       <div><label>⏩ Velocidade: <b id="vzRv">${this.rate.toString().replace(".", ",")}×</b></label><input type="range" id="vzRate" min="0.6" max="2" step="0.05" value="${this.rate}"></div></div>
      <div class="metaRow"><label class="chkL"><input type="checkbox" id="vzAuto" ${this.auto ? "checked" : ""}> 🎧 <b>Mãos livres:</b> ler sozinho a pergunta ao aparecer e a resposta ao revelar (flashcards, questões, micropartículas e treino de mnemônicos)</label></div>
      <div class="metaRow"><label class="chkL"><input type="checkbox" id="vzSrc" ${this.src ? "checked" : ""}> 📚 Ler também as fontes e referências dos cards e questões</label></div>
      <div class="metaRow"><button class="btn" id="vzTest">▶️ Testar voz</button><span class="metaNow">${pv.length} voz(es) em português neste aparelho${pv.length ? "" : " — instale em Ajustes do sistema › Acessibilidade › Conteúdo falado › Vozes › Português (Brasil)"}.</span></div>`;
    $("#vzVoice").onchange = e => { lsSet("vozName", e.target.value); this.say("Voz escolhida. Bons estudos!", { label: "Teste" }); };
    $("#vzRate").oninput = e => { $("#vzRv").textContent = (+e.target.value).toString().replace(".", ",") + "×"; };
    $("#vzRate").onchange = e => this.setRate(+e.target.value);
    $("#vzAuto").onchange = e => { lsSet("vozAuto", e.target.checked ? "1" : "0"); toast(e.target.checked ? "🎧 Mãos livres ligado" : "🎧 Mãos livres desligado"); };
    $("#vzSrc").onchange = e => lsSet("vozSrc", e.target.checked ? "1" : "0");
    $("#vzTest").onclick = () => this.say("Códice 360X. Pressão arterial média maior ou igual a 65 milímetros de mercúrio. Bons estudos, doutor!", { label: "Teste de voz" });
  },
  init() {
    const hb = $("#vozBtn"); if (hb) { if (!this.ok) hb.style.display = "none"; else hb.onclick = () => this.screen(hb); }
    const sb = $("#bVoz"); if (sb) { if (!this.ok) sb.style.display = "none"; else sb.onclick = () => this.study(sb); }
    if (!this.ok) return;
    try { speechSynthesis.onvoiceschanged = () => { if (location.hash === "#ajustes") this.settings(); }; } catch (e) { }
    const m = $("main"); let t = 0;
    if (m && typeof MutationObserver !== "undefined") new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => this.decorate(), 40); }).observe(m, { childList: true, subtree: true });
    window.addEventListener("hashchange", () => { if (this.busy) this.stop(); this.lastAuto = ""; setTimeout(() => this.decorate(), 80); });
    document.addEventListener("keydown", e => { if (this.key(e)) e.stopImmediatePropagation(); }, true);
    window.addEventListener("pagehide", () => this.stop(true));
    const un = () => { if (this.auto) this.unlock(); document.removeEventListener("pointerdown", un, true); }; document.addEventListener("pointerdown", un, true);
  } };
VOZ.init();

/* ---------------- 🎯 Confiança no domínio 1–5 (4.15.0): caixinha em cada item de todas as abas, soma XP ----------------
   Onde fica: flashcards → no progresso do próprio card (c.cf, sincroniza junto com o card);
              demais itens → S.logs._cf[chave] = [nota 1–5, segundos, XP já dado no dia] (mescla: vence a marcação mais recente).
   Chaves: c:<card> · q:<questão> · m:<micropartícula> · n:<mnemônico> · h:<Honra card/mnemônico> · hb:<bússola> · g:<caso de gaso> · gf:<fórmula>.
   XP = a nota marcada (+1 a +5), uma vez por item por dia; trocar a nota no mesmo dia soma só a diferença para cima (nunca desconta). */
const CF = {
  LV: [null, ["🔴", "Não sei", "#ff6b6b"], ["🟠", "Vago", "#ff9d5c"], ["🟡", "Razoável", "#ffc14d"], ["🟢", "Seguro", "#5be38a"], ["💎", "Domino", "#4dd4ff"]],
  SEC: { c: "🎴 Flashcards", q: "❓ Questões", m: "💊 Micropartículas", n: "🧠 Mnemônicos", h: "🕊️ Honra", hb: "🧭 Bússolas", g: "🧪 Casos de gasometria", gf: "📐 Fórmulas", p: "💉 Prescrições" },
  R() { return (S.logs._cf = S.logs._cf || {}); },
  card(k) { return k.startsWith("c:") ? S.byId.get(k.slice(2)) : null; },
  get(k) { if (k.startsWith("c:")) { const c = this.card(k); return c && Array.isArray(c.cf) ? c.cf : null; } const e = this.R()[k]; return Array.isArray(e) ? e : null; },
  val(k) { const e = this.get(k); return e ? e[0] || 0 : 0; },
  low(k) { const v = this.val(k); return v > 0 && v <= 2; },
  isToday(e) { return !!e && dayKey((e[1] || 0) * 1000) === today(); },
  gotToday(k) { const e = this.get(k); return this.isToday(e) ? e[2] || 0 : 0; },
  slug: s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40),
  box(k, o = {}) {
    const v = this.val(k), g = this.gotToday(k), L = this.LV, short = o.sm || o.bar;
    return `<div class="cfBox vozSkip${o.sm ? " sm" : ""}${o.pri ? " pri" : ""}${o.bar ? " cfBar" : ""}${v ? " v" + v : ""}" data-cfk="${esc(k)}" role="group" aria-label="Confiança no domínio deste item, de 1 a 5">`
      + `<span class="cfLbl">🎯 ${short ? "Confiança" : "Confiança no domínio"}</span><span class="cfBtns">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="cfB${v === i ? " on" : ""}${v && i < v ? " lit" : ""}" data-cfv="${i}" style="--cfc:${L[i][2]}" aria-pressed="${v === i}" title="${i} · ${L[i][0]} ${L[i][1]} (+${i} XP)"><i aria-hidden="true">${v === i ? "☑" : "☐"}</i>${i}</button>`).join("")}</span>`
      + `<span class="cfSt">${v ? `${L[v][0]} <b>${L[v][1]}</b>${g ? ` · +${g} XP hoje` : ""}` : "marque de 1 a 5 · +1 a +5 XP"}</span>${CE.btn(k, short)}</div>`;
  },
  opts(el) { return { sm: el.classList.contains("sm"), pri: el.classList.contains("pri"), bar: el.classList.contains("cfBar") }; },
  paint(k, v) {
    for (const el of $$("[data-cfk]")) if (el.dataset.cfk === k) { const t = document.createElement("div"); t.innerHTML = this.box(k, this.opts(el)); const n = t.firstElementChild; el.replaceWith(n); const b = v && n.querySelector(`[data-cfv="${v}"]`); if (b) b.classList.add("pop"); }
  },
  async set(k, v) {
    v = Math.max(0, Math.min(5, Math.round(+v) || 0)); if (!v) return 0;
    const prev = this.get(k), same = this.isToday(prev); if (same && prev[0] === v) return 0;   // mesma nota no mesmo dia: nada muda
    const given = same ? prev[2] || 0 : 0, gain = Math.max(0, v - given), e = [v, Math.floor(Date.now() / 1000), Math.max(given, v)], c = this.card(k);
    if (k.startsWith("c:")) { if (!c) return 0; c.cf = e; } else this.R()[k] = e;
    const L = L0(); if (!same) L.cfN = (L.cfN || 0) + 1;
    if (gain) addXP(gain, `confiança ${this.LV[v][0]} ${v}`, "f");
    if (c) await saveProg(c);
    await saveLog();
    return gain;
  },
  async pick(el, v) { const k = el.dataset.cfk; await this.set(k, v); this.paint(k, v); },
  primary() {
    if (location.hash === "#estudar") return $("#barAns.on .cfBox") || $("#barHist.on .cfBox");
    return $$(".view.on .cfBox.pri").find(b => b.getClientRects().length) || null;
  },
  lowCards() { return (S.cards || []).filter(c => !c.susp && Array.isArray(c.cf) && c.cf[0] > 0 && c.cf[0] <= 2).map(c => c.id); },
  stats() {
    const d = [0, 0, 0, 0, 0, 0], sec = {};
    const add = (s, v) => { if (!(v >= 1 && v <= 5)) return; d[v]++; const o = sec[s] = sec[s] || { n: 0, sum: 0, low: 0, top: 0 }; o.n++; o.sum += v; if (v <= 2) o.low++; if (v === 5) o.top++; };
    for (const c of S.cards || []) if (Array.isArray(c.cf)) add("c", c.cf[0]);
    for (const [k, e] of Object.entries(S.logs._cf || {})) if (Array.isArray(e)) add(k.slice(0, k.indexOf(":")), e[0]);
    const n = d.reduce((a, b) => a + b, 0), sum = d.reduce((a, b, i) => a + b * i, 0);
    return { d, n, avg: n ? sum / n : 0, sec, low: d[1] + d[2], top: d[5] };
  },
  html() {
    const s = this.stats(), xp = dayLogs().reduce((a, [, l]) => a + ((l.xs || {}).f || 0), 0), low = this.lowCards().length, f1 = x => x.toFixed(1).replace(".", ",");
    const bars = [5, 4, 3, 2, 1].map(i => { const p = s.n ? Math.round(100 * s.d[i] / s.n) : 0; return `<div class="cfRowS"><span>${this.LV[i][0]} ${i} · ${this.LV[i][1]}</span><span class="xpTrack"><i style="width:${p}%;background:${this.LV[i][2]}"></i></span><small>${s.d[i].toLocaleString("pt-BR")} (${p}%)</small></div>`; }).join("");
    const secs = Object.entries(this.SEC).filter(([k]) => s.sec[k]).map(([k, nm]) => { const o = s.sec[k]; return `<tr><td>${nm}</td><td>${o.n.toLocaleString("pt-BR")}</td><td><b>${f1(o.sum / o.n)}</b></td><td>${o.low}</td><td>${o.top}</td></tr>`; }).join("");
    return `<div class="panel" id="cfPanel"><h2 style="margin-top:0">🎯 Confiança no domínio</h2>
      ${s.n ? `<div class="stats"><div class="stat"><b class="n">${s.n.toLocaleString("pt-BR")}</b><span>itens avaliados</span></div><div class="stat"><b style="color:var(--gold2)">${f1(s.avg)}</b><span>média (1–5)</span></div>
        <div class="stat"><b style="color:var(--cy)">💎 ${s.top.toLocaleString("pt-BR")}</b><span>domino (5)</span></div><div class="stat"><b style="color:var(--red)">${s.low.toLocaleString("pt-BR")}</b><span>a reforçar (1–2)</span></div><div class="stat"><b style="color:var(--amb)">${xp.toLocaleString("pt-BR")}</b><span>XP de confiança</span></div></div>
       <div class="cfDist">${bars}</div>${secs ? `<table class="t jrRank cfSec"><tr><th>Seção</th><th>Itens</th><th>Média</th><th>🔴 1–2</th><th>💎 5</th></tr>${secs}</table>` : ""}
       ${low ? `<div class="metaRow"><button class="btn gold" id="cfLowStudy">🔁 Estudar os ${low.toLocaleString("pt-BR")} flashcards com confiança 1–2</button></div>` : ""}` : `<p class="metaNow">Nenhum item avaliado ainda — a caixinha 🎯 aparece em cada item de todas as abas.</p>`}
      <p class="metaNow">🎯 A caixinha <b>1–5</b> aparece em cada flashcard (ao revelar), questão (ao responder), micropartícula, mnemônico, card e bússola da Honra, caso de gasometria e fórmula. Marcar dá <b>+1 a +5 XP</b> — o valor da nota —, uma vez por item por dia; trocar a nota no mesmo dia soma só a diferença. ⌨️ <span class="kbd">Shift</span> + <span class="kbd">1</span>–<span class="kbd">5</span> marca o item da tela. Filtros "🔴 Confiança baixa" em Questões, Mnemônicos e Honra; em 🔎 Buscar: <code>is:conf1</code>…<code>is:conf5</code>, <code>is:confbaixa</code>, <code>is:semconf</code>.</p></div>`;
  },
  bind(host) { const b = $("#cfLowStudy", host); if (b) b.onclick = () => startStudy(null, this.lowCards()); } };
document.addEventListener("click", e => {
  const b = e.target && e.target.closest ? e.target.closest("[data-cfv]") : null; if (!b) return;
  const box = b.closest("[data-cfk]"); if (!box) return; e.preventDefault(); CF.pick(box, +b.dataset.cfv);
});
document.addEventListener("keydown", e => {
  if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test((e.target || {}).tagName || "")) return;
  const m = /^Digit([1-5])$/.exec(e.code || ""); if (!m) return;
  const box = CF.primary(); if (!box) return; e.preventDefault(); CF.pick(box, +m[1]);
});

/* ---------------- Questões (TEMI / R3) ---------------- */
const DIVS = { temi: "🏛️ TEMI 2028", r3: "🩺 R3 Clínica Médica", gaso: "🧪 Gasometria" };
const DIVS_CURTO = { temi: "TEMI", r3: "R3", gaso: "Gasometria" };
const QZ = { div: lsGet("qzDiv") || "temi", tema: "", data: null, block: null, i: 0, ok: 0, done: false, pickd: null,
  async load() { if (!this.data) this.data = await fetch("data/questoes.json").then(r => r.json()).catch(() => ({ temi: [], r3: [], gaso: [] })); },
  async open() { await this.load(); if (!DIVS[this.div]) this.div = "temi"; this.block ? this.show() : this.home(); },
  list() { return (this.data[this.div] || []).filter(q => !this.tema || q.tema === this.tema); },
  home() {
    this.block = null; const all = this.data[this.div] || [], R = QRES(), feitas = all.filter(q => R[q.id]), certas = feitas.filter(q => R[q.id][0]).length;
    const temas = [...new Set(all.map(q => q.tema))].sort((a, b) => a.localeCompare(b, "pt"));
    const lst = this.list(), lote = lst.filter(q => q.lote === "2026-11"), ilu = lst.filter(q => q.fig), iluN = ilu.filter(q => !R[q.id]).length, lotN = lote.filter(q => !R[q.id]).length, pend = lst.filter(q => !R[q.id]).length, err = lst.filter(q => R[q.id] && !R[q.id][0]).length, low = lst.filter(q => CF.low("q:" + q.id)).length;
    $("#qzHost").innerHTML = `<div class="divTabs">${Object.entries(DIVS).map(([k, v]) => `<button class="btn ${k === this.div ? "gold" : ""}" data-div="${k}">${v}</button>`).join("")}</div>
     <div class="stats" style="margin:12px 0"><div class="stat"><b>${all.length}</b><span>questões</span></div><div class="stat"><b class="n">${feitas.length}</b><span>respondidas</span></div>
      <div class="stat"><b class="rv">${feitas.length ? Math.round(100 * certas / feitas.length) : 0}%</b><span>acerto (última tentativa)</span></div><div class="stat"><b style="color:var(--gold2)">${all.length - feitas.length}</b><span>inéditas</span></div></div>
     <div class="panel"><div class="metaRow"><label>📚 Tema:</label><select id="qzTema"><option value="">Todos os temas (${all.length})</option>${temas.map(t => `<option ${t === this.tema ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>
      <div class="metaRow"><button class="btn gold" data-st="10">▶️ Bloco de 10</button><button class="btn" data-st="20">▶️ Bloco de 20</button><button class="btn" data-st="new">🆕 Inéditas (${pend})</button><button class="btn" data-st="err" ${err ? "" : "disabled"}>🔁 Só as erradas (${err})</button><button class="btn" data-st="cf" ${low ? "" : "disabled"}>🔴 Confiança baixa (${low})</button><button class="btn" data-st="all">📚 Todas em ordem (${lst.length})</button>${lote.length ? `<button class="btn" data-st="lote" title="Questões ${lote[0].id.slice(0, 2)}601–${lote[0].id.slice(0, 2)}900, novas na 4.23.0">🆕 Lote nov/2026 · ${lotN} inéditas de ${lote.length}</button>` : ""}${ilu.length ? `<button class="btn" data-st="ilu" title="Questões ${ilu[0].id.slice(0, 2)}901–${ilu[0].id.slice(0, 2)}1100, cada uma com figura (ECG, monitor, RX, TC, lâmina, POCUS, gráficos) · novas na 4.24.0">🖼️ Ilustradas · ${iluN} inéditas de ${ilu.length}</button>` : ""}</div>
      <p class="metaNow">🗺️ Veja onde você acerta e erra em <a href="#jornada" style="color:var(--cy)">Jornada › Mapa de domínio</a>.</p>
      <p class="metaNow">⌨️ Atalhos: <span class="kbd">A</span>–<span class="kbd">E</span> ou <span class="kbd">1</span>–<span class="kbd">5</span> responder · <span class="kbd">Enter</span> próxima · ✨ +15 XP por acerto, +5 por tentativa · 🎯 confiança 1–5 depois de responder: +1 a +5 XP (<span class="kbd">Shift</span>+<span class="kbd">1</span>–<span class="kbd">5</span>).</p></div>`;
    $$("#qzHost [data-div]").forEach(b => b.onclick = () => { this.div = b.dataset.div; lsSet("qzDiv", this.div); this.tema = ""; this.home(); });
    $("#qzTema").onchange = e => { this.tema = e.target.value; this.home(); };
    $$("#qzHost [data-st]").forEach(b => b.onclick = () => {
      const R = QRES(), l = this.list(), k = b.dataset.st, sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const fresh = sh(l.filter(q => !R[q.id])), old = sh(l.filter(q => R[q.id]));
      const pick = k === "all" ? l : k === "new" ? fresh : k === "err" ? sh(l.filter(q => R[q.id] && !R[q.id][0])) : k === "cf" ? sh(l.filter(q => CF.low("q:" + q.id))) : k === "lote" ? fresh.filter(q => q.lote === "2026-11").concat(old.filter(q => q.lote === "2026-11")).slice(0, 20) : k === "ilu" ? fresh.filter(q => q.fig).concat(old.filter(q => q.fig)).slice(0, 20) : fresh.concat(old).slice(0, +k);
      if (!pick.length) return toast("Nenhuma questão nesse filtro.");
      this.block = pick; this.i = 0; this.ok = 0; this.pickd = null; this.show();
    });
  },
  show() {
    const q = this.block[this.i]; if (!q) return this.end();
    this.pickd = null;
    const QV = (S.logs._qv = S.logs._qv || {}); if (!QV[q.id]) { QV[q.id] = 1; addXP(1, "leitura", "r"); saveLog(); }
    $("#qzHost").innerHTML = `<div id="studyTop"><div class="grow">❓ ${DIVS[this.div]} · <b>${esc(q.tema)}</b></div><div class="cnt">${this.i + 1}/${this.block.length} · ✅ ${this.ok}</div></div>
     <div class="progress"><i style="width:${100 * this.i / this.block.length}%"></i></div>
     <div class="panel qz"><div class="qzEnun">${q.enun}</div>${q.fig ? `<figure class="qzFig img"><img alt="${esc(q.fig.alt || "Figura da questão")}" data-qf="1"><figcaption>🔍 toque na imagem para ampliar · figura sintética didática</figcaption></figure>` : ""}<div class="qzAlts">${q.alts.map((a, i) => `<button class="qzAlt" data-a="${i}"><b>${"ABCDE"[i]}</b><span>${a}</span></button>`).join("")}</div><div id="qzCom"></div></div>
     <div class="metaRow" style="justify-content:center"><button class="btn" id="qzQuit">⏹️ Encerrar bloco</button></div>`;
    $$("#qzHost .qzAlt").forEach(b => b.onclick = () => this.pick(+b.dataset.a));
    $("#qzQuit").onclick = () => this.end(); window.scrollTo({ top: 0 });
    if (q.fig) { const im = $("#qzHost [data-qf]"); MEDIAPACK.url(q.fig.p + "#" + q.fig.k, q.fig.k).then(u => { if (!im.isConnected) return; if (u) { im.src = u; ZOOM.bind(im.closest(".panel")); } else im.closest("figure").innerHTML = "<figcaption>🖼️ Figura indisponível agora (sem internet?). A questão continua respondível pelo enunciado.</figcaption>"; }); }
  },
  pick(i) {
    const q = this.block && this.block[this.i]; if (!q || this.pickd != null || i >= q.alts.length) return; this.pickd = i;
    const ok = i === q.gab, R = QRES(), prev = R[q.id], L = L0();
    R[q.id] = [ok ? 1 : 0, (prev ? prev[1] : 0) + 1, (prev ? prev[2] : 0) + (ok ? 1 : 0), Date.now()]; L.qN = (L.qN || 0) + 1; GZ.hr(L);
    if (ok) this.ok++; else CE.auto("q:" + q.id);   // 📕 4.25.0: questão errada entra no caderno (desligável)
    addXP(ok ? (prev && prev[2] ? 5 : 15) : 5, ok ? "acerto" : "tentativa", "q"); saveLog();
    $$("#qzHost .qzAlt").forEach((b, k) => { b.disabled = true; if (k === q.gab) b.classList.add("ok"); else if (k === i) b.classList.add("bad"); });
    const QC = (S.logs._qc = S.logs._qc || {}), lido = !!QC[q.id];
    const alts = q.porque ? `<div class="qzWhy">${q.alts.map((a, k) => `<div class="${k === q.gab ? "ok" : ""}"><b>${"ABCDE"[k]}</b> ${k === q.gab ? "✅" : "❌"} ${q.porque[k] || ""}</div>`).join("")}</div>` : "";
    $("#qzCom").innerHTML = `<div class="qzRes ${ok ? "ok" : "bad"}">${ok ? "✅ Correto!" : `❌ Gabarito: <b>${"ABCDE"[q.gab]}</b>`}</div>
      <div class="qzExp"><b>💡 Comentário</b><br>${q.com}${alts ? `<div style="margin-top:8px"><b>🔍 Alternativa por alternativa</b></div>${alts}` : ""}${q.pega ? `<div class="qzPega">🎯 <b>Pegadinha de prova:</b> ${q.pega}</div>` : ""}</div>${q.ref ? `<div class="qzRef">📚 ${esc(q.ref)}</div>` : ""}${CF.box("q:" + q.id, { pri: 1 })}
      <div class="metaRow" style="justify-content:space-between">${lido ? `<span class="chk on">✅ Comentário lido</span>` : `<button class="btn" id="qzChk">☑️ Li o comentário (+3 XP)</button>`}<button class="btn gold" id="qzNext">${this.i + 1 < this.block.length ? "Próxima ▶" : "🏁 Ver resultado"}</button></div>`;
    $("#qzNext").onclick = () => this.next();
    const ck = $("#qzChk"); if (ck) ck.onclick = () => { QC[q.id] = Date.now(); const L = L0(); L.qcN = (L.qcN || 0) + 1; addXP(3, "comentário", "r"); saveLog(); ck.outerHTML = `<span class="chk on">✅ Comentário lido</span>`; };
  },
  next() { if (this.pickd == null) return; this.i++; this.show(); },
  end() {
    const n = this.i + (this.pickd != null && this.block[this.i] ? 1 : 0), pc = n ? Math.round(100 * this.ok / n) : 0;
    if (n) { addSim({ k: "q", deck: `Questões ${DIVS_CURTO[this.div] || this.div}${this.tema ? "::" + this.tema : ""}`, ok: this.ok, n }); saveLog(); }
    this.block = null;
    $("#qzHost").innerHTML = `<div class="empty"><div style="font-size:46px">${pc >= 85 ? "🏆" : pc >= 70 ? "🎯" : "📚"}</div><h2>Bloco concluído</h2><p>Acertos: <b>${this.ok}</b>/${n} · <b>${pc}%</b> ${pc >= 85 ? "🟢" : pc >= 70 ? "🟡" : "🔴"}</p><div class="metaRow" style="justify-content:center"><button class="btn gold" id="qzBack">❓ Voltar às questões</button><a class="btn" href="#inicio">🏠 Início</a></div></div>`;
    $("#qzBack").onclick = () => this.home();
  } };

/* ---------------- 🧪 Motor ácido-base (espelho do gaso_engine.py; paridade testada: 4.000 casos + 3.000 extras de VM/venosa) ---------------- */
/* 🧪 GASO_ENG — motor de gasometria 360X (espelho de tools/gaso/gaso_engine.py; mesmas regras e códigos). */
const GASO_ENG = (() => {
  const NOME = { AM_AG: "Acidose metabólica com ânion gap elevado", AM_HC: "Acidose metabólica hiperclorêmica (ânion gap normal)", ALM: "Alcalose metabólica",
    AR_A: "Acidose respiratória aguda", AR_C: "Acidose respiratória crônica", AR_CA: "Acidose respiratória crônica agudizada", ALR_A: "Alcalose respiratória aguda",
    ALR_C: "Alcalose respiratória crônica", AR: "Acidose respiratória", ALR: "Alcalose respiratória", NORMAL: "Equilíbrio ácido-base normal" };
  const ORD = ["AM_AG", "AM_HC", "ALM", "AR_A", "AR_C", "AR_CA", "AR", "ALR_A", "ALR_C", "ALR", "NORMAL"];
  const f = (x, d = 1) => x == null || isNaN(x) ? "—" : Number(x).toFixed(d).replace(".", ",");
  const nz = v => v !== undefined && v !== null && v !== "" && !isNaN(v);
  function prep(lab) {
    const L = Object.assign({}, lab);
    for (const k of Object.keys(L)) if (L[k] === "" || L[k] === null) delete L[k];
    if (nz(L.hco3) && nz(L.pco2) && !nz(L.ph)) L.ph = Math.round((6.1 + Math.log10(L.hco3 / (0.03 * L.pco2))) * 100) / 100;
    if (nz(L.ag) && !nz(L.cl) && nz(L.na)) L.cl = L.na - L.ag - L.hco3;
    delete L.ag;
    if (nz(L.ph) && nz(L.hco3)) L.be = Math.round(0.93 * (L.hco3 - 24.4 + 14.8 * (L.ph - 7.4)) * 10) / 10;
    if (!nz(L.fio2) && nz(L.pao2)) L.fio2 = 0.21;
    return L;
  }
  function analyze(lab) {
    const L = prep(lab), ph = +L.ph, pc = +L.pco2, h = +L.hco3, st = [];
    let codes = [];
    const alb = nz(L.alb) ? +L.alb : null;
    let ag = null, agc = null;
    if (nz(L.na) && nz(L.cl)) { ag = L.na - (+L.cl + h); agc = alb != null ? ag + 2.5 * (4 - alb) : ag; }
    let agHigh = agc != null && agc > 12; const agHidden = agc != null && agc >= 16;
    const R = { lab: L, ag, agc };
    let side;
    if (ph < 7.35) { st.push(`pH ${f(ph, 2)} → <b>acidemia</b>`); side = "acid"; }
    else if (ph > 7.45) { st.push(`pH ${f(ph, 2)} → <b>alcalemia</b>`); side = "alk"; }
    else { st.push(`pH ${f(ph, 2)} → <b>dentro da faixa normal</b> (7,35–7,45): ou não há distúrbio ou há distúrbios que se anulam`); side = "nl"; }
    const winter = () => {
      const e = 1.5 * h + 8; R.exp = [e - 2, e + 2];
      let s = `Winter: 1,5 × ${f(h, 0)} + 8 = ${f(e)} ± 2 (${f(e - 2)}–${f(e + 2)}); PaCO₂ ${f(pc, 0)} → `;
      if (pc > e + 2) { codes.push("AR"); s += "<b>acima</b>: acidose respiratória associada"; }
      else if (pc < e - 2) { codes.push("ALR"); s += "<b>abaixo</b>: alcalose respiratória associada"; }
      else s += "compensação respiratória <b>adequada</b>";
      st.push(s);
    };
    const malk = () => {
      const e = Math.min(0.7 * h + 21, 55); R.exp = [e - 2, e + 2];
      let s = `PaCO₂ esperada = 0,7 × ${f(h, 0)} + 21 = ${f(e)} ± 2 (${f(e - 2)}–${f(e + 2)}); PaCO₂ ${f(pc, 0)} → `;
      if (pc > e + 2) { codes.push("AR"); s += "<b>acima</b>: acidose respiratória associada"; }
      else if (pc < e - 2) { codes.push("ALR"); s += "<b>abaixo</b>: alcalose respiratória associada"; }
      else s += "compensação respiratória <b>adequada</b>";
      st.push(s);
    };
    const racid = () => {
      const d = pc - 40, a = 24 + 0.1 * d, c = 24 + 0.35 * d; R.exp = [a, c];
      let s = `HCO₃⁻ esperado: aguda 24 + 0,1 × ${f(d, 0)} = ${f(a)} · crônica 24 + 0,35 × ${f(d, 0)} = ${f(c)}; HCO₃⁻ ${f(h, 0)} → `;
      if (h < a - 2) { codes.push("AR", "AM?"); s += "<b>abaixo do esperado</b>: acidose metabólica associada"; }
      else if (h <= a + 2 && (h - a) <= (c - h)) { codes.push("AR_A"); s += "<b>aguda</b>"; }
      else if (h >= c - 2 && h <= c + 2) { codes.push("AR_C"); s += "<b>crônica</b> (compensada pelo rim)"; }
      else if (h > c + 2) { codes.push("AR", "ALM"); s += "<b>acima do esperado</b>: alcalose metabólica associada"; }
      else { codes.push("AR_CA"); s += "<b>entre aguda e crônica</b>: crônica agudizada"; }
      st.push(s);
    };
    const ralk = () => {
      const d = 40 - pc, a = 24 - 0.2 * d, c = 24 - 0.4 * d; R.exp = [c, a];
      let s = `HCO₃⁻ esperado: aguda 24 − 0,2 × ${f(d, 0)} = ${f(a)} · crônica 24 − 0,4 × ${f(d, 0)} = ${f(c)}; HCO₃⁻ ${f(h, 0)} → `;
      if (h > a + 2) { codes.push("ALR", "ALM"); s += "<b>acima do esperado</b>: alcalose metabólica associada"; }
      else if (h >= a - 2 && (a - h) <= (h - c)) { codes.push("ALR_A"); s += "<b>aguda</b>"; }
      else if (h >= c - 2 && h <= c + 2) { codes.push("ALR_C"); s += "<b>crônica</b> (compensada pelo rim)"; }
      else if (h < c - 2) { codes.push("ALR", "AM?"); s += "<b>abaixo do esperado</b>: acidose metabólica associada"; }
      else { codes.push("ALR_C"); s += "em compensação (subaguda)"; }
      st.push(s);
    };
    R.side = side; R.prim = "NL";
    if (side === "acid") {
      if (h < 22) { st.push(`HCO₃⁻ ${f(h, 0)} ↓ → distúrbio primário <b>metabólico</b> (acidose metabólica)`); codes.push("AM?"); R.prim = "AM"; winter(); }
      else { st.push(`PaCO₂ ${f(pc, 0)} ↑ → distúrbio primário <b>respiratório</b> (acidose respiratória)`); R.prim = "AR"; racid(); }
    } else if (side === "alk") {
      if (h > 26) { st.push(`HCO₃⁻ ${f(h, 0)} ↑ → distúrbio primário <b>metabólico</b> (alcalose metabólica)`); codes.push("ALM"); R.prim = "ALM"; malk(); }
      else { st.push(`PaCO₂ ${f(pc, 0)} ↓ → distúrbio primário <b>respiratório</b> (alcalose respiratória)`); R.prim = "ALR"; ralk(); }
    } else {
      if (h >= 22 && h <= 26 && pc >= 35 && pc <= 45) st.push("PaCO₂ e HCO₃⁻ normais → sem distúrbio respiratório; olhar o AG (acidose oculta?)");
      else if ((h < 22 && pc > 45) || (h > 26 && pc < 35)) { st.push("HCO₃⁻ e PaCO₂ em sentidos opostos com pH normal → distúrbios opostos que se anulam"); codes.push(...(h < 22 ? ["AM?", "AR"] : ["ALM", "ALR"])); }
      else if (h < 22 && (ph < 7.40 || agHidden || pc >= 35)) { st.push(`HCO₃⁻ ${f(h, 0)} ↓ com pH no lado ácido (ou AG alto) → acidose metabólica; checar compensação`); codes.push("AM?"); winter(); }
      else if (pc < 35) { st.push(`PaCO₂ ${f(pc, 0)} ↓ com pH no lado alcalino → alcalose respiratória; checar compensação`); ralk(); }
      else if (h > 26 && (ph >= 7.40 || pc <= 45)) { st.push(`HCO₃⁻ ${f(h, 0)} ↑ com pH no lado alcalino → alcalose metabólica; checar compensação`); codes.push("ALM"); malk(); }
      else if (pc > 45) { st.push(`PaCO₂ ${f(pc, 0)} ↑ com pH no lado ácido → acidose respiratória; checar compensação`); racid(); }
      else st.push("Valores praticamente normais");
    }
    if (ag != null) {
      let s = `AG = ${f(L.na, 0)} − (${f(L.cl, 0)} + ${f(h, 0)}) = ${f(ag, 0)}`;
      if (alb != null && alb !== 4) s += `; corrigido pela albumina ${f(alb)}: ${f(ag, 0)} + 2,5 × (4 − ${f(alb)}) = <b>${f(agc)}</b>`;
      const amet = codes.includes("AM?");
      s += " → " + ((amet ? agHigh : agHidden) ? "<b>elevado</b>" : agHigh ? "limítrofe (13–15: sem valor isolado)" : "normal");
      st.push(s);
    }
    if (codes.includes("AM?")) { codes = codes.filter(c => c !== "AM?"); codes.push(agHigh ? "AM_AG" : "AM_HC"); }
    else if (!agHidden) agHigh = false;
    if (agHigh) {
      if (!codes.includes("AM_AG")) codes.push("AM_AG");
      if (h < 24) {
        const dd = (agc - 12) / (24 - h); R.dd = dd;
        let s = `Δ/Δ = (${f(agc)} − 12) / (24 − ${f(h, 0)}) = <b>${f(dd)}</b> → `;
        if (dd < 0.8) { s += "&lt; 0,8: acidose hiperclorêmica associada"; codes.push("AM_HC"); }
        else if (dd > 2) { s += "&gt; 2: alcalose metabólica associada"; codes.push("ALM"); }
        else s += "0,8–2: acidose com AG elevado <b>pura</b>";
        st.push(s);
      } else {
        const hc = h + (agc - 12); R.hco3c = hc;
        st.push(`AG elevado com HCO₃⁻ ≥ 24: HCO₃⁻ corrigido = ${f(h, 0)} + (${f(agc)} − 12) = ${f(hc)} → acidose com AG <b>mascarada</b>` + (hc > 26 ? " por alcalose metabólica" : ""));
        if (hc > 26 && !codes.includes("ALM")) codes.push("ALM");
      }
    }
    if (codes.some(c => ["AM_AG", "AM_HC", "ALM"].includes(c))) codes = codes.map(c => ["AR_A", "AR_C", "AR_CA"].includes(c) ? "AR" : ["ALR_A", "ALR_C"].includes(c) ? "ALR" : c);
    if (!codes.length) codes.push("NORMAL");
    codes = [...new Set(codes)];
    if (codes.includes("NORMAL") && codes.length > 1) codes = codes.filter(c => c !== "NORMAL");
    if (nz(L.osm) && nz(L.glic) && nz(L.ureia)) {
      const oc = 2 * L.na + L.glic / 18 + L.ureia / 6, gap = L.osm - oc; R.ogap = gap;
      st.push(`Osm calculada = 2 × ${f(L.na, 0)} + ${f(L.glic, 0)}/18 + ${f(L.ureia, 0)}/6 = ${f(oc)}; gap osmolar = ${f(L.osm, 0)} − ${f(oc)} = <b>${f(gap)}</b> → ` + (gap > 10 ? "<b>elevado</b> (&gt; 10): álcool tóxico?" : "normal"));
    }
    if (nz(L.una) && nz(L.uk) && nz(L.ucl)) {
      const u = +L.una + +L.uk - L.ucl; R.uag = u;
      st.push(`AG urinário = ${f(L.una, 0)} + ${f(L.uk, 0)} − ${f(L.ucl, 0)} = <b>${f(u, 0)}</b> → ` + (u < 0 ? "negativo: NH₄⁺ urinário preservado (perda GI)" : "positivo: falha de excreção de NH₄⁺ (ATR distal)"));
    } else if (nz(L.ucl) && codes.includes("ALM")) {
      const u = +L.ucl;
      st.push(`Cloro urinário ${f(u, 0)} mEq/L → ` + (u < 20 ? "&lt; 20: <b>responsiva a cloreto</b> (volume/cloro)" : u > 40 ? "&gt; 40: <b>resistente a cloreto</b>" : "intermediário"));
    }
    if (nz(L.pao2)) {
      const fi = +(L.fio2 || 0.21), pa = +L.pao2, patm = nz(L.patm) ? +L.patm : 760;
      const PA = fi * (patm - 47) - pc / 0.8, aa = PA - pa, pf = pa / fi; Object.assign(R, { PA, aa, pf });
      let s;
      if (fi <= 0.21 + 1e-6) {
        const ex = (nz(L.idade) ? +L.idade : 40) / 4 + 4; R.aa_exp = ex;
        s = `PAO₂ = 0,21 × (${f(patm, 0)} − 47) − ${f(pc, 0)}/0,8 = ${f(PA)}; A-a = ${f(PA)} − ${f(pa, 0)} = <b>${f(aa)}</b> (esperado ≈ ${f(ex)})`;
        if (pa < 80) s += " → hipoxemia " + (aa <= ex + 2 ? "com A-a <b>normal</b>: hipoventilação (ou PiO₂ baixa)" : "com A-a <b>elevado</b>: V/Q, shunt ou difusão");
        else s += " → oxigenação adequada";
      } else {
        s = `P/F = ${f(pa, 0)}/${f(fi, 2)} = <b>${f(pf, 0)}</b> → ` + (pf <= 100 ? "hipoxemia grave (≤ 100)" : pf <= 200 ? "hipoxemia moderada (101–200)" : pf <= 300 ? "hipoxemia leve (201–300)" : "&gt; 300") + `; PAO₂ ${f(PA, 0)}, A-a ${f(aa, 0)}`;
      }
      st.push(s);
    }
    R.codes = codes.sort((a, b) => ORD.indexOf(a) - ORD.indexOf(b));
    R.steps = st; R.dx = R.codes.map(c => NOME[c]).join(" + ");
    const ex = extras(L); R.x = ex[0]; R.xsteps = ex[1];
    return R;
  }
  const fh = (x, d = 1) => f(Math.floor(x * 10 ** d + 0.5 + 1e-9) / 10 ** d, d);
  const g = (x, d = 1) => Math.abs(x - Math.round(x)) < 1e-9 ? f(x, 0) : fh(x, d);
  const r0 = x => f(Math.floor(x + 0.5), 0);
  /* 4.14.0 · VM e gasometria venosa (espelho de extras() do Python) */
  function extras(L) {
    const X = {}, xs = [], pc = +L.pco2, vm = L.vm, ve = L.ven;
    if (vm) {
      const vc = nz(vm.vc) ? +vm.vc : null, fr = nz(vm.fr) ? +vm.fr : null, pbw = nz(vm.pbw) ? +vm.pbw : null;
      if (vc != null && fr != null) {
        const vmin = vc * fr / 1000; X.ve = vmin;
        let s = `Volume-minuto = ${g(vc)} mL × ${g(fr)} = <b>${fh(vmin)}</b> L/min`;
        if (pbw) {
          X.vckg = vc / pbw; s += `; VC = ${g(vc)}/${g(pbw)} = <b>${fh(vc / pbw)}</b> mL/kg de peso predito` + (vc / pbw > 8.05 ? " (&gt; 8: reduzir)" : "");
          const vr = vc * fr * pc / (pbw * 100 * 37.5); X.vr = vr;
          s += `; razão ventilatória = (${g(vc)} × ${g(fr)} × ${g(pc)}) / (${g(pbw)} × 100 × 37,5) = <b>${fh(vr, 2)}</b> (≈ 1 normal; maior = mais espaço morto)`;
        }
        xs.push(s);
      }
      if (nz(vm.pplat) && nz(vm.peep)) {
        const dp = vm.pplat - vm.peep; X.dp = dp;
        xs.push(`Driving pressure = Pplatô ${g(+vm.pplat)} − PEEP ${g(+vm.peep)} = <b>${g(dp)}</b> cmH₂O → ` + (dp > 15 ? "&gt; 15: lesivo — reduzir VC" : "≤ 15: protetor") + (vm.pplat > 30 ? "; Pplatô &gt; 30: reduzir VC" : ""));
      }
      if (nz(vm.etco2)) {
        const gp = pc - vm.etco2; X.gapet = gp;
        xs.push(`Gap PaCO₂ − EtCO₂ = ${g(pc)} − ${g(+vm.etco2)} = <b>${g(gp)}</b> mmHg → ` + (gp > 5 ? "&gt; 5: <b>espaço morto aumentado</b> (TEP, baixo débito, hiperdistensão, auto-PEEP)" : "2–5: normal"));
      }
      if (nz(vm.alvo) && fr != null) {
        const frn = fr * pc / vm.alvo; X.frn = frn;
        let s = `FR para PaCO₂ alvo ${g(+vm.alvo)}: ${g(fr)} × ${g(pc)}/${g(+vm.alvo)} = <b>${r0(frn)}</b> irpm`;
        if (frn > 35) s += " → acima de 35: risco de auto-PEEP — reduzir espaço morto (trocar HME por umidificador aquecido), prona, ECCO₂R/ECMO";
        if (vc != null) { const vcn = vc * pc / vm.alvo; X.vcn = vcn; s += `; ou VC ${g(vc)} × ${g(pc)}/${g(+vm.alvo)} ≈ ${r0(vcn)} mL` + (pbw ? ` (${fh(vcn / pbw)} mL/kg)` : ""); }
        xs.push(s);
      }
    }
    if (ve) {
      const kind = ve.kind || "central", pv = nz(ve.pco2) ? +ve.pco2 : null;
      if (kind === "periferica") {
        if (nz(ve.ph) && nz(L.ph)) {
          const dph = L.ph - ve.ph; X.dph = dph;
          xs.push(`Venosa periférica × arterial: pH ${fh(+ve.ph, 2)} × ${fh(+L.ph, 2)} (Δ ${fh(dph, 2)}; esperado 0,02–0,05)` + (pv != null ? `; PvCO₂ ${g(pv)} × PaCO₂ ${g(pc)} (Δ ${g(pv - pc)}; esperado ≈ 4–6, concordância ruim no choque)` : "") + (nz(ve.hco3) ? `; HCO₃⁻ ${g(+ve.hco3)} × ${g(+L.hco3)}` : ""));
        }
        return [X, xs];
      }
      if (pv != null) { const gap = pv - pc; X.gapco2 = gap; xs.push(`Gap CO₂ (Pcv−aCO₂) = ${g(pv)} − ${g(pc)} = <b>${g(gap)}</b> mmHg → ` + (gap > 6 ? "&gt; 6: <b>fluxo (débito cardíaco) insuficiente</b> para a produção de CO₂" : "≤ 6: fluxo adequado para o metabolismo")); }
      const sv = nz(ve.sat) ? +ve.sat : null, nm = kind === "mista" ? "SvO₂" : "ScvO₂";
      if (sv != null) xs.push(`${nm} ${g(sv)}% → ` + (sv < 70 ? "&lt; 70%: <b>extração aumentada</b> (oferta de O₂ baixa para o consumo)" : sv > 80 ? "&gt; 80%: <b>extração baixa</b> — fluxo alto ou falha de extração (sepse, microcirculação, shunt)" : "70–80%: faixa-alvo"));
      const sa = nz(L.sat) ? +L.sat : null, hb = nz(L.hb) ? +L.hb : null;
      if (sv != null && sa != null && hb != null && pv != null) {
        const ca = 1.34 * hb * sa / 100 + 0.003 * (nz(L.pao2) ? +L.pao2 : 0), cv = 1.34 * hb * sv / 100 + 0.003 * (nz(ve.pao2) ? +ve.pao2 : 0), d = ca - cv, r = (pv - pc) / d;
        Object.assign(X, { ca, cv, cav: d, ratio: r, ero2: (sa - sv) / sa });
        xs.push(`CaO₂ ${fh(ca)} − CvO₂ ${fh(cv)} = <b>${fh(d)}</b> mL/dL; extração ${r0(100 * (sa - sv) / sa)}%; gap CO₂/Ca−vO₂ = ${g(pv - pc)}/${fh(d)} = <b>${fh(r)}</b> → ` + (r > 1.4 ? "&gt; 1,4: sugere <b>metabolismo anaeróbio</b> (lactato de hipóxia tecidual)" : "≤ 1,4: sem sinal de anaerobiose global"));
      }
    }
    return [X, xs];
  }
  const ROWS = [["ph", "pH", "", 2], ["pco2", "PaCO₂", "mmHg", 0], ["hco3", "HCO₃⁻", "mEq/L", 0], ["be", "BE", "mEq/L", 1], ["pao2", "PaO₂", "mmHg", 0], ["sat", "SatO₂", "%", 0],
    ["na", "Na⁺", "mEq/L", 0], ["k", "K⁺", "mEq/L", 1], ["cl", "Cl⁻", "mEq/L", 0], ["alb", "Albumina", "g/dL", 1], ["lac", "Lactato", "mmol/L", 1], ["glic", "Glicose", "mg/dL", 0],
    ["ureia", "Ureia", "mg/dL", 0], ["cr", "Creatinina", "mg/dL", 1], ["osm", "Osm medida", "mOsm/kg", 0], ["cet", "β-OH-butirato", "mmol/L", 1], ["hb", "Hb", "g/dL", 1],
    ["cohb", "COHb", "%", 0], ["methb", "MetHb", "%", 0], ["svo2", "SvcO₂", "%", 0], ["una", "Na urinário", "mEq/L", 0], ["uk", "K urinário", "mEq/L", 0], ["ucl", "Cl urinário", "mEq/L", 0]];
  function panel(lab, titulo) {
    const L = prep(lab), ven = L.tipo === "venosa", fi = L.fio2, td = "padding:3px 7px;border:1px solid rgba(128,128,128,.35)";
    const hd = titulo || ("🩸 Gasometria " + (ven ? "venosa" : "arterial") + (fi ? ` · FiO₂ ${Math.round(fi * 100)}%` : "") + (L.peep ? ` · PEEP ${L.peep}` : ""));
    const cells = ROWS.filter(([k]) => nz(L[k])).map(([k, n, u, d]) => [ven && k === "pco2" ? "PvCO₂" : ven && k === "pao2" ? "PvO₂" : n, f(+L[k], d), u]);
    let h = `<table class="gaso" style="border-collapse:collapse;margin:8px 0 4px;font-size:15px;line-height:1.35"><tr><th colspan="4" style="${td};text-align:left;background:rgba(77,212,255,.13)">${hd}</th></tr>`;
    for (let i = 0; i < cells.length; i += 2) h += "<tr>" + cells.slice(i, i + 2).map(([n, v, u]) => `<td style="${td}">${n}</td><td style="${td}"><b>${v}</b> <small>${u}</small></td>`).join("") + (i + 1 >= cells.length ? `<td style="${td}"></td><td style="${td}"></td>` : "") + "</tr>";
    h += "</table>";
    const vm = L.vm, ve = L.ven, us = L.us;
    if (vm) h += block("🫁 Ventilador", [["Modo", vm.modo, "", null], ["VC", vm.vc, "mL", 0], ["FR", vm.fr, "irpm", 0], ["PEEP", vm.peep, "cmH₂O", 0], ["Pplatô", vm.pplat, "cmH₂O", 0], ["EtCO₂", vm.etco2, "mmHg", 0], ["Peso predito", vm.pbw, "kg", 0], ["PaCO₂ alvo", vm.alvo, "mmHg", 0]]
      .filter(([, v]) => v !== undefined && v !== null && v !== "").map(([n, v, u, d]) => [n, d == null ? v : f(+v, d), u]), td);
    if (ve) {
      const kind = ve.kind || "central", nm = { central: "🩸 Venosa central (simultânea)", mista: "🩸 Venosa mista (cateter de artéria pulmonar)", periferica: "🩸 Venosa periférica (simultânea)" }[kind];
      const sv = kind === "mista" ? "SvO₂" : kind === "central" ? "ScvO₂" : "SvO₂ periférica";
      h += block(nm, [["pH", ve.ph, "", 2], ["PvCO₂", ve.pco2, "mmHg", 0], ["HCO₃⁻", ve.hco3, "mEq/L", 0], ["PvO₂", ve.pao2, "mmHg", 0], [sv, ve.sat, "%", 0]].filter(([, v]) => nz(v)).map(([n, v, u, d]) => [n, f(+v, d), u]), td);
    }
    if (us) h += `<table class="gaso" style="border-collapse:collapse;margin:4px 0;font-size:15px;line-height:1.35"><tr><td style="${td};background:rgba(255,193,77,.12)">🔊 <b>POCUS:</b> ${us}</td></tr></table>`;
    return h;
  }
  function block(hd, cells, td) {
    let o = `<table class="gaso" style="border-collapse:collapse;margin:4px 0;font-size:15px;line-height:1.35"><tr><th colspan="4" style="${td};text-align:left;background:rgba(77,212,255,.13)">${hd}</th></tr>`;
    for (let i = 0; i < cells.length; i += 2) o += "<tr>" + cells.slice(i, i + 2).map(([n, v, u]) => `<td style="${td}">${n}</td><td style="${td}"><b>${v}</b> <small>${u}</small></td>`).join("") + (i + 1 >= cells.length ? `<td style="${td}"></td><td style="${td}"></td>` : "") + "</tr>";
    return o + "</table>";
  }
  return { analyze, prep, panel, extras, NOME, f };
})();
/* ---------------- 🧪 Gasometria 360X (4.13.0): casos guiados, analisador de beira-leito e fórmulas ---------------- */
const GZ = { NCARD: 450, NQ: 145, data: null, sub: lsGet("gzSub") || "casos", tema: "", cur: null, si: 0, picked: null, hits: 0, last: null,
  ROOT: "🧪 Gasometria 360X",
  async load() {   // cópia no aparelho para abrir sem internet
    if (this.data) return;
    try { const r = await fetch("data/gaso.json"); if (!r.ok) throw new Error(r.status); this.data = await r.json(); DB.setMeta("gz:data", this.data).catch(() => {}); }
    catch (e) { this.data = (await DB.meta("gz:data", null).catch(() => null)) || { casos: [] }; }
  },
  async open() { await this.load(); this.render(); },
  G() { return (S.logs._g = S.logs._g || {}); },
  temas() { return [...new Set(this.data.casos.map(c => c.deck))]; },
  list() { return this.data.casos.filter(c => !this.tema || c.deck === this.tema); },
  head() {
    const G = this.G(), all = this.data.casos, feitos = all.filter(c => G[c.n]).length, perf = all.filter(c => G[c.n] && G[c.n].p).length;
    const tabs = [["casos", "🎯 Casos guiados"], ["analisar", "🧮 Analisador"], ["formulas", "📐 Fórmulas"]];
    return `<div class="panel gzHero"><h2 style="margin:0 0 4px">🧪 Gasometria 360X</h2><p class="metaNow" style="margin:0">${this.NCARD} flashcards · ${this.NQ} questões · ${all.length} casos guiados · analisador com VM e venosa</p>
      <div class="metaRow" style="margin-top:10px"><button class="btn gold" id="gzStudy">🎴 Estudar os ${this.NCARD} flashcards</button><button class="btn" id="gzQz">❓ ${this.NQ} questões</button></div>
      <div class="stats" style="margin-top:10px"><div class="stat"><b class="n">${feitos}</b><span>casos resolvidos</span></div><div class="stat"><b style="color:var(--gold2)">${perf}</b><span>perfeitos ⭐</span></div><div class="stat"><b class="rv">${all.length - feitos}</b><span>inéditos</span></div></div></div>
      <div class="divTabs">${tabs.map(([k, v]) => `<button class="btn ${k === this.sub ? "gold" : ""}" data-gzsub="${k}">${v}</button>`).join("")}</div>`;
  },
  render() {
    const host = $("#gzHost"); if (!host) return;
    let body = "";
    if (this.sub === "casos") body = this.cur ? this.caseHTML() : this.casosHome();
    else if (this.sub === "analisar") body = this.formHTML();
    else body = this.formulasHTML();
    host.innerHTML = (this.cur && this.sub === "casos" ? "" : this.head()) + body;
    $$("#gzHost [data-gzsub]").forEach(b => b.onclick = () => { this.sub = b.dataset.gzsub; lsSet("gzSub", this.sub); this.cur = null; this.render(); });
    const st = $("#gzStudy"); if (st) st.onclick = () => startStudy(this.ROOT);
    const qz = $("#gzQz"); if (qz) qz.onclick = async () => { await QZ.load(); QZ.div = "gaso"; lsSet("qzDiv", "gaso"); QZ.tema = ""; QZ.block = null; location.hash = "questoes"; setTimeout(() => QZ.home(), 50); };
    this.bind(host);
  },
  casosHome() {
    const G = this.G(), l = this.list(), ined = l.filter(c => !G[c.n]).length, err = l.filter(c => G[c.n] && !G[c.n].p).length;
    return `<div class="panel"><div class="metaRow"><label>📚 Tema:</label><select id="gzTema"><option value="">Todos os temas (${this.data.casos.length})</option>${this.temas().map(t => `<option ${t === this.tema ? "selected" : ""} value="${esc(t)}">${esc(t)}</option>`).join("")}</select></div>
      <div class="metaRow"><button class="btn gold" data-gzgo="new">▶️ Caso inédito (${ined})</button><button class="btn" data-gzgo="any">🎲 Qualquer caso</button><button class="btn" data-gzgo="err" ${err ? "" : "disabled"}>🔁 Refazer imperfeitos (${err})</button></div>
      <p class="metaNow">🧭 Cada caso tem de 4 a 9 etapas: pH → distúrbio primário → compensação → ânion gap/Δ/Δ → oxigenação → diagnóstico; nos temas 11–13 entram também ventilador, POCUS, gap CO₂/ScvO₂ e a conduta. ✨ +3 XP por etapa certa, +10 se o caso sair perfeito. Atalhos: <span class="kbd">1</span>–<span class="kbd">6</span> responder · <span class="kbd">Enter</span> avançar.</p></div>`;
  },
  start(mode) {
    const G = this.G(), l = this.list(), sh = a => a[Math.floor(Math.random() * a.length)];
    const pool = mode === "new" ? l.filter(c => !G[c.n]) : mode === "err" ? l.filter(c => G[c.n] && !G[c.n].p) : l;
    if (!pool.length) return toast(mode === "new" ? "🏆 Você já resolveu todos os casos deste tema!" : "Nenhum caso nesse filtro.");
    this.cur = sh(pool.filter(c => c !== this.last).length ? pool.filter(c => c !== this.last) : pool); this.last = this.cur; this.si = 0; this.picked = null; this.hits = 0; this.render(); window.scrollTo({ top: 0 });
  },
  caseHTML() {
    const c = this.cur, s = c.steps[this.si], done = this.si >= c.steps.length;
    const trail = c.steps.slice(0, this.si).map((x, i) => `<div class="gzDone">${x.p} <b>${x.o[x.c]}</b></div>`).join("");
    let box;
    if (done) {
      const perf = this.hits === c.steps.length;
      box = `<div class="gzEnd ${perf ? "ok" : ""}"><div class="gzScore">${perf ? "⭐ Caso perfeito!" : `✅ ${this.hits}/${c.steps.length} etapas`}</div>
        <h3 style="margin:6px 0">✅ ${c.dx}</h3><div class="qzExp"><b>🩺 Por quê:</b> ${c.causa}<br><b>⚡ Conduta:</b> ${c.cond}<div class="qzPega">🎯 <b>Pegadinha:</b> ${c.peg}</div></div>${CF.box("g:" + c.n, { pri: 1 })}
        <div class="metaRow" style="justify-content:space-between"><button class="btn" id="gzBack">◀ Lista de casos</button><button class="btn gold" id="gzNextCase">▶️ Próximo caso</button></div></div>`;
    } else {
      box = `<div class="gzStep"><div class="gzQ">${s.p}</div><div class="qzAlts">${s.o.map((o, i) => `<button class="qzAlt ${this.picked != null ? (i === s.c ? "ok" : i === this.picked ? "bad" : "") : ""}" data-gzo="${i}" ${this.picked != null ? "disabled" : ""}><b>${i + 1}</b><span>${o}</span></button>`).join("")}</div>
        ${this.picked != null ? `<div class="qzRes ${this.picked === s.c ? "ok" : "bad"}">${this.picked === s.c ? "✅ Isso!" : `❌ Resposta: <b>${s.o[s.c]}</b>`}</div><div class="qzExp gzExp">🔎 ${s.e}</div>
        <div class="metaRow" style="justify-content:flex-end"><button class="btn gold" id="gzNext">${this.si + 1 < c.steps.length ? "Próxima etapa ▶" : "🏁 Ver diagnóstico e conduta"}</button></div>` : ""}</div>`;
    }
    return `<div id="studyTop"><div class="grow">🧪 <b>Caso #${String(c.n).padStart(3, "0")}</b> · ${esc(c.deck.slice(3))}</div><div class="cnt">${Math.min(this.si + 1, c.steps.length)}/${c.steps.length} · ✅ ${this.hits}</div></div>
      <div class="progress"><i style="width:${100 * this.si / c.steps.length}%"></i></div>
      <div class="panel gzCase"><div class="gzCtx">${c.ctx}</div>${GASO_ENG.panel(c.lab)}${trail}${box}</div>
      ${done ? "" : `<div class="metaRow" style="justify-content:center"><button class="btn" id="gzQuit">⏹️ Sair do caso</button></div>`}`;
  },
  pick(i) {
    const c = this.cur; if (!c || this.picked != null || this.si >= c.steps.length) return; const s = c.steps[this.si]; if (i >= s.o.length) return;
    this.picked = i; const ok = i === s.c; if (ok) { this.hits++; addXP(3, "etapa", "g"); }
    const L = L0(); L.gS = (L.gS || 0) + 1; if (ok) L.gSok = (L.gSok || 0) + 1; this.hr(L); saveLog(); this.render();
  },
  next() {
    const c = this.cur; if (!c || this.picked == null) return; this.si++; this.picked = null;
    if (this.si >= c.steps.length) {
      const G = this.G(), e = G[c.n] || { n: 0, p: 0, b: 0 }, perf = this.hits === c.steps.length, L = L0();
      e.n = (e.n || 0) + 1; e.b = Math.max(e.b || 0, Math.round(100 * this.hits / c.steps.length)); if (perf) e.p = (e.p || 0) + 1; e.t = Date.now(); G[c.n] = e;
      L.gN = (L.gN || 0) + 1; if (perf) { L.gP = (L.gP || 0) + 1; addXP(10, "caso perfeito", "g"); }
      saveLog();
    }
    this.render(); window.scrollTo({ top: 0 });
  },
  hr(L) { const h = new Date().getHours(); L.hr = L.hr || {}; L.hr[h] = (L.hr[h] || 0) + 1; },
  F: [["ph", "pH (opcional)", "0.01"], ["pco2", "PaCO₂ mmHg *", "1"], ["hco3", "HCO₃⁻ mEq/L *", "0.1"], ["na", "Na⁺", "1"], ["cl", "Cl⁻", "1"], ["alb", "Albumina g/dL", "0.1"],
      ["pao2", "PaO₂ mmHg", "1"], ["fio2", "FiO₂ %", "1"], ["idade", "Idade", "1"], ["lac", "Lactato", "0.1"], ["glic", "Glicose mg/dL", "1"], ["ureia", "Ureia mg/dL", "1"], ["osm", "Osm medida", "1"],
      ["una", "Na urinário", "1"], ["uk", "K urinário", "1"], ["ucl", "Cl urinário", "1"]],
  F2: [["fr", "FR irpm", "1"], ["vc", "VC mL", "1"], ["peep", "PEEP", "1"], ["pplat", "Pplatô", "1"], ["etco2", "EtCO₂ mmHg", "1"], ["alt", "Altura cm", "1"], ["alvo", "PaCO₂ alvo", "1"],
      ["pvco2", "PvCO₂ central", "1"], ["scvo2", "ScvO₂ %", "1"], ["hb", "Hb g/dL", "0.1"], ["sat", "SaO₂ %", "1"]],
  formHTML() {
    const v = lsGet("gzForm") ? JSON.parse(lsGet("gzForm")) : {};
    return `<div class="panel"><h2 style="margin-top:0">🧮 Analisador passo a passo</h2>
      <p class="metaNow">Digite os valores do laudo. Só PaCO₂ e HCO₃⁻ são obrigatórios; Na⁺ + Cl⁻ liberam o ânion gap; PaO₂ (+ FiO₂ e idade) libera A-a e P/F; osmolalidade, glicose e ureia liberam o gap osmolar.</p>
      <div class="gzForm">${this.F.map(([k, l, s]) => `<label>${l}<input type="number" inputmode="decimal" step="${s}" id="gzf_${k}" value="${v[k] != null ? esc(String(v[k])) : ""}"></label>`).join("")}</div>
      <details class="gzMore" ${["fr", "vc", "pvco2", "scvo2"].some(k => v[k] != null) ? "open" : ""}><summary>🫁 Ventilador e 🩸 venosa central (opcional): FR para a PaCO₂ alvo, driving pressure, espaço morto, gap CO₂ e ScvO₂</summary>
       <div class="gzForm2">${this.F2.map(([k, l, s]) => `<label>${l}<input type="number" inputmode="decimal" step="${s}" id="gzf_${k}" value="${v[k] != null ? esc(String(v[k])) : ""}"></label>`).join("")}
        <label>Sexo (peso predito)<select id="gzf_sexo"><option value="M" ${v.sexo !== "F" ? "selected" : ""}>Masculino</option><option value="F" ${v.sexo === "F" ? "selected" : ""}>Feminino</option></select></label></div></details>
      <div class="metaRow"><button class="btn gold" id="gzRun">🔎 Interpretar</button><button class="btn" id="gzEx">🎲 Exemplo de caso</button><button class="btn" id="gzClr">🧽 Limpar</button></div>
      <div id="gzOut"></div>
      <p class="metaNow">⚠️ Ferramenta didática: aplica fórmulas consagradas (Winter, compensações, AG corrigido, Δ/Δ, A-a, P/F) e não substitui o julgamento clínico nem a gasometria repetida.</p></div>`;
  },
  run() {
    const lab = {}, xv = {}; for (const [k] of this.F) { const el = $("#gzf_" + k); if (el && el.value !== "") lab[k] = parseFloat(String(el.value).replace(",", ".")); }
    for (const [k] of this.F2) { const el = $("#gzf_" + k); if (el && el.value !== "") xv[k] = parseFloat(String(el.value).replace(",", ".")); }
    const sx = ($("#gzf_sexo") || {}).value || "M";
    lsSet("gzForm", JSON.stringify(Object.assign({}, lab, xv, { sexo: sx })));
    if (xv.fr != null || xv.vc != null) {
      const vm = { modo: "informado" }; for (const k of ["fr", "vc", "peep", "pplat", "etco2", "alvo"]) if (xv[k] != null) vm[k] = xv[k];
      if (xv.alt > 100) vm.pbw = Math.round((sx === "F" ? 45.5 : 50) + 0.91 * (xv.alt - 152.4));
      lab.vm = vm;
    }
    if (xv.hb != null) lab.hb = xv.hb;
    if (xv.sat != null) lab.sat = xv.sat;
    if (xv.pvco2 != null || xv.scvo2 != null) { lab.ven = { kind: "central" }; if (xv.pvco2 != null) lab.ven.pco2 = xv.pvco2; if (xv.scvo2 != null) lab.ven.sat = xv.scvo2; }
    if (!(lab.pco2 > 0) || !(lab.hco3 > 0)) { $("#gzOut").innerHTML = `<div class="qzRes bad">Informe pelo menos PaCO₂ e HCO₃⁻.</div>`; return; }
    if (lab.fio2 != null) lab.fio2 = lab.fio2 > 1 ? lab.fio2 / 100 : lab.fio2;
    const R = GASO_ENG.analyze(lab), hh = 6.1 + Math.log10(lab.hco3 / (0.03 * lab.pco2)), warn = lab.ph != null && Math.abs(lab.ph - hh) > 0.05;
    const L = L0(); L.gA = (L.gA || 0) + 1; saveLog(); addXP(1, "análise", "g");
    $("#gzOut").innerHTML = `${warn ? `<div class="qzRes bad">⚠️ Laudo possivelmente incoerente: pH medido ${GASO_ENG.f(lab.ph, 2)} × calculado por Henderson-Hasselbalch ${GASO_ENG.f(hh, 2)}. Confira coleta/digitação antes de interpretar.</div>` : ""}
      ${GASO_ENG.panel(lab, "🩸 Laudo informado")}<div class="gzDx">✅ <b>${R.dx}</b></div><ol class="gzSteps">${R.steps.concat(R.xsteps || []).map(s => `<li>${s}</li>`).join("")}</ol>`;
  },
  formulasHTML() {
    const F = [["🧭 Henderson-Hasselbalch", "pH = 6,1 + log [HCO₃⁻ / (0,03 × PaCO₂)] · atalho [H⁺] = 24 × PaCO₂ / HCO₃⁻"], ["🔴 Winter (acidose metabólica)", "PaCO₂ esperada = 1,5 × HCO₃⁻ + 8 ± 2"],
      ["🔵 Alcalose metabólica", "PaCO₂ esperada = 0,7 × HCO₃⁻ + 21 ± 2 (raramente &gt; 55)"], ["🫁 Acidose respiratória", "HCO₃⁻ +1 (aguda) ou +3,5 (crônica) por 10 de PaCO₂"],
      ["🌬️ Alcalose respiratória", "HCO₃⁻ −2 (aguda) ou −4 (crônica) por 10 de PaCO₂"], ["🧪 Ânion gap", "AG = Na⁺ − (Cl⁻ + HCO₃⁻) · normal 8–12 · corrigido = AG + 2,5 × (4 − albumina)"],
      ["⚖️ Δ/Δ", "(AG − 12) / (24 − HCO₃⁻): &lt; 0,8 + hiperclorêmica · 0,8–2 pura · &gt; 2 + alcalose metabólica"], ["🍷 Gap osmolar", "Osm medida − (2 Na⁺ + glicose/18 + ureia/6) · &gt; 10 = álcool tóxico?"],
      ["🚽 AG urinário", "Na⁺u + K⁺u − Cl⁻u · negativo = perda GI · positivo = ATR distal"], ["🧂 Cloro urinário", "&lt; 20 responsiva a cloreto · &gt; 40 resistente"],
      ["💨 Gradiente A-a", "PAO₂ = FiO₂ × (Patm − 47) − PaCO₂/0,8 · A-a esperado ≈ idade/4 + 4"], ["🫁 P/F (Berlim, PEEP ≥ 5)", "leve 201–300 · moderada 101–200 · grave ≤ 100"],
      ["🩸 CaO₂ e DO₂", "CaO₂ = 1,34 × Hb × SatO₂ + 0,003 × PaO₂ · DO₂ = DC × CaO₂ × 10"], ["🧊 Déficit de HCO₃⁻", "0,5 × peso × (alvo − atual) — repor metade e reavaliar"],
      ["🍬 Na⁺ na hiperglicemia", "Na⁺ corrigido = Na⁺ + 1,6–2,4 × (glicose − 100)/100 (no AG use o medido)"], ["⚙️ Ajuste da VM", "FR nova ≈ FR atual × PaCO₂ atual / PaCO₂ desejada"],
      ["🧍 Peso predito", "homem 50 + 0,91 × (altura − 152,4) · mulher 45,5 + 0,91 × (altura − 152,4) · VC 6 mL/kg"], ["🫁 Driving pressure", "Pplatô − PEEP ≤ 15 cmH₂O · Pplatô ≤ 30"],
      ["💨 Gap PaCO₂ − EtCO₂", "normal 2–5 mmHg · maior = espaço morto (TEP, baixo débito, hiperdistensão)"], ["📊 Razão ventilatória", "(VE × PaCO₂) / (peso predito × 100 × 37,5) · ≈ 1 normal"],
      ["🩸 Gap CO₂ venoarterial", "PcvCO₂ − PaCO₂ &gt; 6 mmHg = fluxo (débito) insuficiente"], ["🧮 Gap CO₂ / Ca−vO₂", "&gt; ~1,4 sugere metabolismo anaeróbio (cortes variam)"],
      ["🩸 ScvO₂", "&lt; 70% extração alta · 70–80% alvo · &gt; 80% extração baixa/falha de extração"], ["❤️ Fick", "DC = VO₂ / (CaO₂ − CvO₂) × 10"]];
    return `<div class="panel"><h2 style="margin-top:0">📐 Fórmulas de bolso</h2><div class="gzForms">${F.map(([t, d]) => `<div class="gzF"><b>${t}</b><span>${d}</span>${CF.box("gf:" + CF.slug(t), { sm: 1 })}</div>`).join("")}</div>
      <p class="metaNow">💡 Ordem de leitura: pH → primário → compensação → AG corrigido → Δ/Δ → oxigenação. Pratique nos 🎯 casos guiados.</p></div>`;
  },
  bind(host) {
    $$("#gzHost .gzForm2 input").forEach(i => i.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); this.run(); } });
    const tm = $("#gzTema", host); if (tm) tm.onchange = e => { this.tema = e.target.value; this.render(); };
    $$("#gzHost [data-gzgo]").forEach(b => b.onclick = () => this.start(b.dataset.gzgo));
    $$("#gzHost [data-gzo]").forEach(b => b.onclick = () => this.pick(+b.dataset.gzo));
    const nx = $("#gzNext", host); if (nx) nx.onclick = () => this.next();
    const q = $("#gzQuit", host); if (q) q.onclick = () => { this.cur = null; this.render(); };
    const bk = $("#gzBack", host); if (bk) bk.onclick = () => { this.cur = null; this.render(); };
    const nc = $("#gzNextCase", host); if (nc) nc.onclick = () => this.start("new");
    const rn = $("#gzRun", host); if (rn) rn.onclick = () => this.run();
    const cl = $("#gzClr", host); if (cl) cl.onclick = () => { lsSet("gzForm", "{}"); this.render(); };
    const ex = $("#gzEx", host); if (ex) ex.onclick = () => { const c = this.data.casos[Math.floor(Math.random() * this.data.casos.length)]; const v = Object.assign({}, c.lab); delete v.ph; if (v.fio2) v.fio2 = Math.round(v.fio2 * 100);
      if (v.vm) { for (const k of ["fr", "vc", "peep", "pplat", "etco2", "alvo"]) if (v.vm[k] != null) v[k] = v.vm[k]; if (v.vm.pbw) { v.alt = Math.round((v.vm.pbw - 50) / 0.91 + 152.4); v.sexo = "M"; } }
      if (v.ven && v.ven.kind !== "periferica") { if (v.ven.pco2 != null) v.pvco2 = v.ven.pco2; if (v.ven.sat != null) v.scvo2 = v.ven.sat; }
      delete v.vm; delete v.ven; delete v.us; lsSet("gzForm", JSON.stringify(v)); this.render(); this.run(); toast(`🎲 ${c.ctx.slice(0, 90)}…`, 4500); };
    $$("#gzHost .gzForm input").forEach(i => i.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); this.run(); } });
  },
  key(e) {
    if (location.hash !== "#gaso" || this.sub !== "casos" || !this.cur) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test((e.target || {}).tagName || "")) return;
    const c = this.cur; if (this.si >= c.steps.length) return;
    if (this.picked == null) { const n = "123456".indexOf(e.key); if (n >= 0) { e.preventDefault(); this.pick(n); } }
    else if (e.key === "Enter") { e.preventDefault(); this.next(); }
  } };
document.addEventListener("keydown", e => GZ.key(e));

/* ---------------- Micropartículas (TEMI / R3) ---------------- */
const MC = { div: lsGet("mcDiv") || "temi", tema: "", data: null, i: 0, t0: 0,
  async load() {   // guarda uma cópia no aparelho para abrir sem internet
    if (this.data) return;
    try { const r = await fetch("data/micro.json"); if (!r.ok) throw new Error(r.status); this.data = await r.json(); DB.setMeta("mc:data", this.data).catch(() => {}); }
    catch (e) { this.data = (await DB.meta("mc:data", null).catch(() => null)) || { temi: [], r3: [] }; }
  },
  async open() { await this.load(); this.render(); },
  list() { return (this.data[this.div] || []).filter(m => !this.tema || m.tema === this.tema); },
  render() {
    const all = this.data[this.div] || [], M = MRES(), lidas = all.filter(m => M[m.id]).length, l = this.list();
    if (this.i >= l.length) this.i = Math.max(0, l.length - 1);
    const m = l[this.i], temas = [...new Set(all.map(x => x.tema))].sort((a, b) => a.localeCompare(b, "pt"));
    $("#mcHost").innerHTML = `<div class="divTabs">${Object.entries(DIVS).map(([k, v]) => `<button class="btn ${k === this.div ? "gold" : ""}" data-div="${k}">${v}</button>`).join("")}</div>
     <div class="metaRow"><select id="mcTema"><option value="">Todos os temas (${all.length})</option>${temas.map(t => `<option ${t === this.tema ? "selected" : ""}>${esc(t)}</option>`).join("")}</select><span class="metaNow">📖 Lidas: <b>${lidas}</b>/${all.length}</span><button class="btn sm" id="mcJump">⏭️ Próxima não lida</button></div>
     <div class="progress"><i style="width:${l.length ? 100 * (this.i + 1) / l.length : 0}%"></i></div>
     ${m ? `<div class="mcCard ${M[m.id] ? "lida" : ""}"><div class="mcTop"><span class="pill">${esc(m.tema)}</span><span class="mcN">${this.i + 1}/${l.length}${M[m.id] ? " · ✅ lida" : ""}</span></div>
       <div class="mcEmoji">${m.emoji || "💊"}</div><h2 class="mcTit">${m.titulo}</h2><div class="mcTxt">${m.texto}</div>${m.gancho ? `<div class="mcHook">🧠 ${m.gancho}</div>` : ""}
       ${m.comentario ? `<div class="qzExp mcCom"><b>💬 Comentário</b><br>${m.comentario}</div>` : ""}
       <div class="metaRow" style="justify-content:flex-end">${M[m.id] ? `<span class="chk on">✅ Lida e comentário conferido</span>` : `<button class="btn gold" id="mcChk">☑️ Li a micropartícula${m.comentario ? " e o comentário" : ""} (+${m.comentario ? 3 : 2} XP)</button>`}</div>${CF.box("m:" + m.id, { pri: 1 })}</div>` : `<p class="empty">Nenhuma micropartícula.</p>`}
     <div class="metaRow" style="justify-content:center"><button class="btn" id="mcPrev">◀ Anterior</button><button class="btn gold" id="mcNext">Próxima ▶</button></div>
     <p class="metaNow" style="text-align:center">⌨️ <span class="kbd">←</span> <span class="kbd">→</span> navegar · <span class="kbd">Enter</span> marcar como lida · ✨ XP só com o ☑️ de leitura</p>`;
    $$("#mcHost [data-div]").forEach(b => b.onclick = () => { this.div = b.dataset.div; lsSet("mcDiv", this.div); this.tema = ""; this.i = 0; this.render(); });
    $("#mcTema").onchange = e => { this.tema = e.target.value; this.i = 0; this.render(); };
    $("#mcPrev").onclick = () => this.go(-1); $("#mcNext").onclick = () => this.go(1);
    $("#mcJump").onclick = () => { const k = l.findIndex(x => !MRES()[x.id]); if (k < 0) return toast("🎉 Todas lidas neste filtro!"); this.i = k; this.render(); };
    const ck = $("#mcChk"); if (ck) ck.onclick = () => this.check();
    this.t0 = Date.now();
  },
  check() {
    const m = this.list()[this.i]; if (!m || MRES()[m.id]) return;
    MRES()[m.id] = Date.now(); const L = L0(); L.mN = (L.mN || 0) + 1; addXP(m.comentario ? 3 : 2, "leitura", "m"); saveLog(); this.render();
  },
  go(d) {
    const l = this.list(), m = l[this.i];
    this.i = Math.max(0, Math.min(l.length - 1, this.i + d)); this.render();
  } };


/* ---------------- 🖼️ Cartões-imagem de mnemônicos (canvas 1080×1920, funciona sem internet) ----------------
   Usado nas abas 🧠 Mnemônicos e 🕊️ Honra: botão 🖼️ em cada card e "Cartões dos ⭐ favoritos".
   Topo livre (≈300 px) para o relógio da tela de bloqueio do iPhone. */
const CARDIMG = {
  W: 1080, H: 1920,
  rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); },
  wrap(x, t, maxW) { const ws = String(t || "").split(/\s+/), L = []; let l = ""; for (const w of ws) { const k = l ? l + " " + w : w; if (x.measureText(k).width > maxW && l) { L.push(l); l = w; } else l = k; } if (l) L.push(l); return L; },
  layout(x, m, s, draw, y0) {
    const W = this.W, F = (wt, px, fam) => `${wt} ${Math.round(px * s)}px ${fam}`, SANS = "Inter, -apple-system, 'Segoe UI', Roboto, sans-serif", SER = "Georgia, 'Times New Roman', serif";
    let y = y0 || 330;
    x.textAlign = "center"; x.font = F(600, 28, SANS); x.fillStyle = "#9aa4b2"; if (draw) x.fillText(String(m.tema || ""), W / 2, y); y += 70 * s;
    x.font = F(700, 48, SER); x.fillStyle = "#f3d77a";
    for (const l of this.wrap(x, m.t, 880)) { if (draw) x.fillText(l, W / 2, y); y += 60 * s; }
    let sz = 120 * Math.min(s, 1.2); x.font = `700 ${sz}px ${SER}`; while (x.measureText(m.m).width > 900 && sz > 44) { sz -= 4; x.font = `700 ${sz}px ${SER}`; }
    y += sz * 0.95; x.fillStyle = "#d4af37"; if (draw) x.fillText(m.m, W / 2, y); y += 80 * s;
    x.textAlign = "left"; x.font = F(700, 38, SANS);
    const labW = Math.min(300 * s, Math.max(...m.k.map(k => x.measureText(String(k[0])).width)) + 10), X0 = 110, X1 = X0 + labW + 24, maxT = W - 110 - X1;
    for (const [lab, txt] of m.k) {
      x.font = F(700, 38, SANS); x.fillStyle = "#4dd4ff"; if (draw) x.fillText(String(lab), X0, y);
      x.font = F(400, 34, SANS); x.fillStyle = "#ece9e1";
      const ls = this.wrap(x, txt, maxT); ls.forEach((l, i) => { if (draw) x.fillText(l, X1, y + i * 44 * s); }); y += Math.max(1, ls.length) * 44 * s + 18 * s;
    }
    if (m.x) {
      x.font = F(600, 30, SANS); const ls = this.wrap(x, "🎯 " + m.x, W - 300), h = ls.length * 40 * s + 50 * s; y += 10 * s;
      if (draw) { x.fillStyle = "rgba(255,193,77,.12)"; x.strokeStyle = "rgba(255,193,77,.6)"; x.lineWidth = 2; this.rr(x, 110, y - 34 * s, W - 220, h, 20); x.fill(); x.stroke(); x.fillStyle = "#ffd98a"; ls.forEach((l, i) => x.fillText(l, 140, y + i * 40 * s)); }
      y += h;
    }
    return y;
  },
  draw(m) {
    const W = this.W, H = this.H, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    x.fillStyle = "#0b0e13"; x.fillRect(0, 0, W, H);
    const g = x.createRadialGradient(W / 2, 0, 40, W / 2, 0, 1150); g.addColorStop(0, "#2a2140"); g.addColorStop(1, "rgba(11,14,19,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = "#d4af37"; x.lineWidth = 4; this.rr(x, 34, 34, W - 68, H - 68, 46); x.stroke();
    x.strokeStyle = "rgba(212,175,55,.35)"; x.lineWidth = 2; this.rr(x, 48, 48, W - 96, H - 96, 38); x.stroke();
    x.textAlign = "center"; x.fillStyle = "#f3d77a"; x.font = "700 26px Georgia, serif"; x.fillText("⚜  CÓDICE 360X · MNEMÔNICO  ⚜", W / 2, 110);
    let s = 1.45; while (s > 0.55 && this.layout(x, m, s, false) > H - 190) s -= 0.05;
    const free = (H - 190) - this.layout(x, m, s, false);   // centraliza o bloco abaixo da faixa do relógio
    this.layout(x, m, s, true, 330 + Math.max(0, free * 0.45));
    x.textAlign = "center"; x.font = "500 24px Inter, sans-serif"; x.fillStyle = "#9aa4b2";
    x.fillText((m.o === "c" ? "🏛️ Clássico" : m.o === "u" ? "✍️ Meu" : "⚒️ 360X") + " · treine no CÓDICE 360X", W / 2, H - 100);
    return c;
  },
  slug: t => String(t || "cartao").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").slice(0, 40),
  show(list, titulo) {
    list = (list || []).filter(Boolean);
    if (!list.length) return toast("⭐ Nenhum favorito neste filtro — toque na ☆ de um mnemônico primeiro.");
    const max = 40, ov = document.createElement("div"); ov.className = "ciOv";
    ov.innerHTML = `<div class="ciBox"><div class="ciTop"><b>🖼️ ${esc(titulo || "Cartão-imagem")} · ${Math.min(list.length, max)}${list.length > max ? ` de ${list.length}` : ""}</b><button class="btn sm" id="ciX">✖️ Fechar</button></div>
      <p class="metaNow">📱 iPhone: toque e segure a imagem → “Salvar na Fotos” (serve de tela de bloqueio). 💻 Computador: ⬇️ Baixar.</p><div class="ciGrid"></div></div>`;
    document.body.appendChild(ov);
    const grid = ov.querySelector(".ciGrid"), close = () => ov.remove();
    ov.querySelector("#ciX").onclick = close; ov.onclick = e => { if (e.target === ov) close(); };
    list.slice(0, max).forEach((m, i) => setTimeout(() => {
      const url = this.draw(m).toDataURL("image/jpeg", 0.9), f = document.createElement("figure");
      f.innerHTML = `<img src="${url}" alt="${esc(m.t)}"><figcaption>${esc(m.m)}</figcaption><a class="btn sm" download="Mnemonico_360X_${this.slug(m.m)}.jpg" href="${url}">⬇️ Baixar</a>`;
      grid.appendChild(f);
    }, i * 30));
  } };

/* ---------------- Mnemônicos (TEMI / R3) ----------------
   Progresso em S.logs._n: { id: { n: treinos, ok: acertos, s: acertos seguidos, t: último treino, f: favoritou em, u: desfavoritou em } }
   Dominado = 2 acertos seguidos. Sincroniza junto com os registros (nuvem do Claude, Gist e Ponte). */
const MN = { div: lsGet("mnDiv") || "temi", tema: "", filt: "", q: "", mode: "lista", data: null, lim: 24, cur: null, hint: false, shown: false, sess: { n: 0, ok: 0 },
  nz: s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(),
  async load() {
    if (this.data) return;
    try { const r = await fetch("data/mnemonicos.json"); if (!r.ok) throw new Error(r.status); this.data = await r.json(); DB.setMeta("mn:data", this.data).catch(() => {}); }
    catch (e) { this.data = (await DB.meta("mn:data", null).catch(() => null)) || { temi: [], r3: [] }; }
  },
  async open() { await this.load(); this.render(); },
  st(id) { return NRES()[id] || {}; },
  dom(id) { return (this.st(id).s || 0) >= 2; },
  fav(id) { const e = this.st(id); return (e.f || 0) > (e.u || 0); },
  all() { return this.data[this.div] || []; },
  list() {
    const q = this.nz(this.q).trim(), f = this.filt;
    return this.all().filter(m => (!this.tema || m.tema === this.tema)
      && (!f || (f === "fav" && this.fav(m.id)) || (f === "pend" && !this.dom(m.id)) || (f === "dom" && this.dom(m.id)) || (f === "c" && m.o === "c") || (f === "o" && m.o === "o") || (f === "cf" && CF.low("n:" + m.id)) || (f === "cf0" && !CF.val("n:" + m.id)) || (f === "ck" && MNCK.st(m) === 2) || (f === "ckp" && MNCK.st(m) === 1) || (f === "ck0" && !MNCK.st(m)))
      && (!q || this.nz(m.t + " " + m.m + " " + m.k.map(k => k.join(" ")).join(" ") + " " + (m.x || "") + " " + (m.c || "")).includes(q)));
  },
  sig(m) { return `<div class="mnSig${m.m.length > 14 ? " long" : ""}">${esc(m.m)}</div>`; },
  body(m, ck) {
    const wide = m.tp !== "a" && m.k.some(k => k[0].length > 6), a = ck ? MNCK.bits(m) : null;   /* ☑️ 4.26.0: ck = caixinha em cada item */
    return `<table class="mnTab${wide ? " wide" : ""}${ck ? " ck" : ""}">${m.k.map((k, i) => `<tr${ck && a[i] ? ' class="on"' : ""}>${ck ? MNCK.cell(m, i, a[i]) : ""}<td class="l">${esc(k[0])}</td><td>${esc(k[1])}</td></tr>`).join("")}</table>${ck ? MNCK.bar(m) : ""}${m.x ? `<div class="mnTip">🎯 ${esc(m.x)}</div>` : ""}${m.c ? `<div class="mnCtx"><b>📖 Contexto</b>${esc(m.c)}</div>` : ""}`;
  },
  orig(m) { return `<span class="mnOrig ${m.o}" title="${m.o === "c" ? "Mnemônico, tríade, regra ou critério consagrado na literatura" : "Sigla criada no CÓDICE 360X para memorizar o conteúdo"}">${m.o === "c" ? "🏛️ Clássico" : "⚒️ 360X"}</span>`; },
  foot(m) { const e = this.st(m.id); return e.n ? `<div class="mnFoot">${this.dom(m.id) ? "✅ Dominado" : "🎯 Em treino"} · ${e.n} treino(s), ${e.ok || 0} acerto(s)</div>` : ""; },
  card(m) {
    return `<div class="mnCard${this.dom(m.id) ? " dom" : ""}"><div class="mcTop"><span class="pill">${esc(m.tema)}</span><span class="mnTools">${MNCK.chip(m)}${this.orig(m)}<button class="mnImg" data-img="${m.id}" title="Gerar cartão-imagem" aria-label="Gerar cartão-imagem">🖼️</button><button class="mnFav" data-fav="${m.id}" title="Favoritar" aria-label="Favoritar">${this.fav(m.id) ? "⭐" : "☆"}</button></span></div>
      <div class="mnTit">${esc(m.t)}</div>${this.sig(m)}${this.body(m, 1)}${this.foot(m)}${CF.box("n:" + m.id, { sm: 1 })}</div>`;
  },
  head() {
    const all = this.all(), temas = [...new Set(all.map(x => x.tema))], nDom = all.filter(m => this.dom(m.id)).length, nFav = all.filter(m => this.fav(m.id)).length, hoje = (S.logs[today()] || {}).nN || 0;
    const F = [["", "Todos"], ["pend", "🎯 Ainda não dominados"], ["dom", "✅ Dominados"], ["fav", "⭐ Favoritos"], ["c", "🏛️ Clássicos"], ["o", "⚒️ Criados no 360X"], ["cf", "🔴 Confiança baixa (1–2)"], ["cf0", "⬜ Confiança não marcada"], ["ck", "☑️ Checados por inteiro"], ["ckp", "◐ Checagem em andamento"], ["ck0", "☐ Ainda não checados"]];
    return `<div class="divTabs">${Object.entries(DIVS).map(([k, v]) => `<button class="btn ${k === this.div ? "gold" : ""}" data-div="${k}">${v}</button>`).join("")}</div>
     <div class="metaRow"><button class="btn ${this.mode === "lista" ? "cy" : ""}" data-mode="lista">📖 Consultar</button><button class="btn ${this.mode === "treino" ? "cy" : ""}" data-mode="treino">🎲 Treinar</button><button class="btn ${this.mode === "check" ? "cy" : ""}" data-mode="check">☑️ Checklist</button>
      <span class="metaNow">🧠 Dominados: <b>${nDom}</b>/${all.length} · ☑️ <b id="mnCkN">${MNCK.tot(all).full}</b> checados · ⭐ ${nFav} · hoje: ${hoje} treino(s)</span><button class="btn sm" id="mnFavImg" title="Cartões-imagem dos favoritos desta divisão">🖼️ Cartões dos ⭐</button></div>
     <div class="progress"><i style="width:${all.length ? 100 * nDom / all.length : 0}%"></i></div>
     <div class="mnBar"><select id="mnTema"><option value="">Todos os temas (${all.length})</option>${temas.map(t => `<option ${t === this.tema ? "selected" : ""} value="${esc(t)}">${esc(t)} (${all.filter(x => x.tema === t).length})</option>`).join("")}</select>
      <select id="mnFilt">${F.map(([v, l]) => `<option value="${v}" ${v === this.filt ? "selected" : ""}>${l}</option>`).join("")}</select>
      ${this.mode !== "treino" ? `<input type="search" id="mnQ" placeholder="🔎 Buscar sigla, tema ou palavra" value="${esc(this.q)}">` : ""}</div>`;
  },
  render() {
    if (!this.data) return;
    const host = $("#mnHost"); if (!host) return;
    if (this.mode === "treino") { if (!this.cur || !this.list().some(m => m.id === this.cur.id)) this.pick(); host.innerHTML = this.head() + this.train(); }
    else if (this.mode === "check") host.innerHTML = this.head() + MNCK.view(this.list());   /* ☑️ 4.26.0 */
    else {
      const l = this.list(), show = l.slice(0, this.lim);
      host.innerHTML = this.head() + (l.length ? `<p class="metaNow">${l.length} mnemônico(s) neste filtro · 🏛️ consagrado na literatura · ⚒️ sigla criada aqui</p><div class="mnGrid">${show.map(m => this.card(m)).join("")}</div>
        ${l.length > show.length ? `<div class="metaRow" style="justify-content:center"><button class="btn" id="mnMore">⬇️ Mostrar mais (${l.length - show.length} restantes)</button></div>` : ""}` : `<p class="empty">Nenhum mnemônico neste filtro.</p>`);
    }
    this.bind();
  },
  train() {
    const m = this.cur, l = this.list();
    if (!m) return `<p class="empty">Nenhum mnemônico neste filtro para treinar.</p>`;
    const top = `<div class="mcTop"><span class="pill">${esc(m.tema)}</span><span class="mnTools">${this.orig(m)}<button class="mnFav" data-fav="${m.id}" title="Favoritar" aria-label="Favoritar">${this.fav(m.id) ? "⭐" : "☆"}</button></span></div>`;
    const ses = `<p class="metaNow" style="text-align:center">Sessão: <b>${this.sess.ok}</b> lembrado(s) de ${this.sess.n} · ${l.length} no filtro · ⌨️ <span class="kbd">Espaço</span> revelar · <span class="kbd">1</span> <span class="kbd">2</span> <span class="kbd">3</span> responder</p>`;
    if (!this.shown) return `<div class="mnCard mnTrain">${top}<div class="mnAsk">🧠 Qual é o mnemônico?</div><div class="mnTit">${esc(m.t)}</div>
      ${this.hint ? this.sig(m) + `<p class="metaNow" style="text-align:center">Agora lembre o que cada parte significa.</p>` : ""}
      <div class="mnAns">${this.hint ? "" : `<button class="btn" id="mnHint">💡 Mostrar só a sigla</button>`}<button class="btn gold" id="mnShow">👁️ Revelar</button></div></div>${ses}`;
    return `<div class="mnCard mnTrain">${top}<div class="mnTit">${esc(m.t)}</div>${this.sig(m)}${this.body(m)}${CF.box("n:" + m.id, { pri: 1 })}
      <div class="mnAns"><button class="btn danger" data-g="0">❌ Não lembrei</button><button class="btn" data-g="1">🟡 Em parte (+1 XP)</button><button class="btn gold" data-g="2">✅ Lembrei (+2 XP)</button></div></div>${ses}`;
  },
  pick() {
    const l = this.list().filter(m => !this.cur || m.id !== this.cur.id), R = NRES();
    if (!l.length) { this.cur = this.list()[0] || null; this.hint = this.shown = false; return; }
    const sc = m => { const e = R[m.id]; return e && e.n ? (e.s || 0) * 1e13 + (e.t || 0) : -1; };
    const ord = l.map(m => [sc(m), Math.random(), m]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const pool = ord[0][0] < 0 ? ord.filter(x => x[0] < 0) : ord.slice(0, Math.min(5, ord.length));
    this.cur = pool[Math.floor(Math.random() * pool.length)][2]; this.hint = this.shown = false;
  },
  answer(g) {
    const m = this.cur; if (!m || !this.shown) return;
    const R = NRES(), e = R[m.id] = Object.assign({}, R[m.id] || {}), L = L0(), was = (e.s || 0) >= 2;
    e.n = (e.n || 0) + 1; e.t = Date.now();
    if (g === 2) { e.ok = (e.ok || 0) + 1; e.s = (e.s || 0) + 1; } else e.s = g === 1 ? Math.min(e.s || 0, 1) : 0;
    L.nN = (L.nN || 0) + 1; this.sess.n++; if (g === 2) this.sess.ok++;
    if (g) addXP(g, "mnemônico", "n");
    if (!was && e.s >= 2) toast("✅ Mnemônico dominado!");
    saveLog(); this.pick(); this.render();
  },
  toggleFav(id, btn) { const R = NRES(), e = R[id] = Object.assign({}, R[id] || {}), on = (e.f || 0) > (e.u || 0); e[on ? "u" : "f"] = Date.now(); if (btn) btn.textContent = on ? "☆" : "⭐"; saveLog(); },
  bind() {
    const host = $("#mnHost");
    $$("[data-div]", host).forEach(b => b.onclick = () => { this.div = b.dataset.div; lsSet("mnDiv", this.div); this.tema = ""; this.lim = 24; this.cur = null; this.render(); });
    $$("[data-mode]", host).forEach(b => b.onclick = () => { this.mode = b.dataset.mode; this.lim = 24; this.cur = null; this.sess = { n: 0, ok: 0 }; this.render(); });
    const t = $("#mnTema"), f = $("#mnFilt"), q = $("#mnQ"), more = $("#mnMore"), hint = $("#mnHint"), show = $("#mnShow");
    if (t) t.onchange = e => { this.tema = e.target.value; this.lim = 24; this.cur = null; this.render(); };
    if (f) f.onchange = e => { this.filt = e.target.value; this.lim = 24; this.cur = null; this.render(); };
    if (q) q.oninput = e => { this.q = e.target.value; this.lim = 24; clearTimeout(this._qt); this._qt = setTimeout(() => { this.render(); const n = $("#mnQ"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
    if (more) more.onclick = () => { this.lim += 24; this.render(); };
    if (hint) hint.onclick = () => { this.hint = true; this.render(); };
    if (show) show.onclick = () => { this.shown = true; this.render(); };
    $$("[data-g]", host).forEach(b => b.onclick = () => this.answer(+b.dataset.g));
    $$("[data-fav]", host).forEach(b => b.onclick = () => this.toggleFav(b.dataset.fav, b));
    $$("[data-img]", host).forEach(b => b.onclick = () => CARDIMG.show([this.all().find(m => m.id === b.dataset.img)]));
    const fi = $("#mnFavImg", host); if (fi) fi.onclick = () => CARDIMG.show(this.all().filter(m => this.fav(m.id)), "Favoritos " + DIVS[this.div]);
    MNCK.bind(host);   /* ☑️ 4.26.0 */
  },
  key(e) {
    if (this.mode !== "treino" || !this.cur) return;
    if (!this.shown) { if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); this.shown = true; this.render(); } else if (e.key === "d" || e.key === "D") { e.preventDefault(); this.hint = true; this.render(); } return; }
    const g = "123".indexOf(e.key); if (g >= 0) { e.preventDefault(); this.answer(g); }
  } };

/* ---------------- ☑️ 4.26.0: checagem dos itens dos mnemônicos (checklist de todos) ----------------
   ALDENIR ROCHA DE OLIVEIRA FILHO · PROJETO 360X
   Cada item (letra) de um mnemônico vira uma caixinha. No 📖 Consultar a caixinha fica ao lado de cada linha;
   no modo ☑️ Checklist aparecem todos os mnemônicos da divisão, agrupados por tema, com progresso por tema e geral.
   Registro em S.logs._nc { id: { b: "1010", c: 0|1, x: 0|1, mod } } — b = itens checados na ordem, c = todos checados,
   x = XP do mnemônico completo já concedido (uma vez só). Sincroniza pelo `mod` mais recente (regra do _hu/_ce). */
const NCRES = () => (S.logs._nc = S.logs._nc || {});
const MNCK = { open: new Set(), ro: new Set(), all: false, rz: 0, _tk: null,
  bits(m) { const e = NCRES()[m.id], b = e && !e.del && typeof e.b === "string" ? e.b : ""; return m.k.map((_, i) => b[i] === "1"); },
  n(m) { return this.bits(m).filter(Boolean).length; },
  st(m) { const n = this.n(m); return n === 0 ? 0 : n >= m.k.length ? 2 : 1; },
  pc: (a, b) => b ? Math.round(100 * a / b) : 0,
  save(m, arr) {
    const R = NCRES(), old = R[m.id] || {}, full = arr.length > 0 && arr.every(Boolean), x = old.x || 0;
    R[m.id] = { b: arr.map(v => v ? "1" : "0").join(""), c: full ? 1 : 0, x: x || (full ? 1 : 0), mod: Date.now() };
    const L = L0(); L.nC = (L.nC || 0) + 1;
    if (full && !x) { addXP(1, "mnemônico checado", "n"); toast("☑️ Mnemônico checado por inteiro! +1 XP"); }
    saveLog();
  },
  toggle(m, i) { const a = this.bits(m); a[i] = !a[i]; this.save(m, a); },
  setAll(m, v) { this.save(m, m.k.map(() => v)); },
  tot(l) { let full = 0, part = 0, it = 0, itT = 0; for (const m of l) { const n = this.n(m); it += n; itT += m.k.length; if (n >= m.k.length) full++; else if (n) part++; } return { n: l.length, full, part, it, itT }; },
  totTxt(T) { return `${T.full} de ${T.n} mnemônicos checados por inteiro · ${T.part} em andamento · ${T.it}/${T.itT} itens`; },
  grpTxt(T) { return `✓ ${T.full}/${T.n} · ${T.it}/${T.itT} itens`; },
  tk(t) { if (!this._tk || this._tk.div !== MN.div) this._tk = { div: MN.div, ts: [...new Set(MN.all().map(x => x.tema))] }; return "t" + this._tk.ts.indexOf(t); },
  chip(m) { const n = this.n(m), s = this.st(m); return `<span class="ckChip${s === 2 ? " f" : s ? " p" : ""}" data-ckchip="${m.id}" title="Itens checados">☑️ ${n}/${m.k.length}</span>`; },
  cell(m, i, on) { return `<td class="ck"><button class="nck${on ? " on" : ""}" data-nck="${m.id}" data-i="${i}" aria-pressed="${on}" aria-label="Checar o item ${esc(m.k[i][0])}">${on ? "✓" : ""}</button></td>`; },
  bar(m) { return `<div class="ckBar"><button class="btn sm" data-ckall="${m.id}" data-v="1">☑️ Marcar todos</button><button class="btn sm" data-ckall="${m.id}" data-v="0">↺ Limpar</button></div>`; },
  row(m) {
    const a = this.bits(m), n = a.filter(Boolean).length, s = n === 0 ? 0 : n >= a.length ? 2 : 1;
    return `<div class="ckRow${s === 2 ? " full" : ""}${this.ro.has(m.id) ? " open" : ""}" data-ckrow="${m.id}"><div class="ckHd">
      <button class="nck big${s === 2 ? " on" : s ? " part" : ""}" data-ckall="${m.id}" data-v="t" aria-label="Checar o mnemônico inteiro">${s === 2 ? "✓" : s ? "–" : ""}</button>
      <div class="ckT" data-cko="${m.id}"><b>${esc(m.t)}</b><small>${esc(m.m)}</small></div><span class="ckN" data-ckn="${m.id}">${n}/${a.length}</span><button class="ckX" data-cko="${m.id}" aria-label="Mostrar os itens">▾</button></div>
      <ul class="ckItems">${m.k.map((k, i) => `<li${a[i] ? ' class="on"' : ""}><button class="nck${a[i] ? " on" : ""}" data-nck="${m.id}" data-i="${i}" aria-pressed="${a[i]}" aria-label="Checar o item ${esc(k[0])}">${a[i] ? "✓" : ""}</button><span><b>${esc(k[0])}</b> ${esc(k[1])}</span></li>`).join("")}</ul></div>`;
  },
  rows(tk) { return MN.list().filter(m => this.tk(m.tema) === tk).map(m => this.row(m)).join(""); },
  view(l) {
    const all = MN.all(), A = this.tot(all), grp = new Map();
    for (const m of l) { if (!grp.has(m.tema)) grp.set(m.tema, []); grp.get(m.tema).push(m); }
    const force = !!(MN.tema || MN.q.trim()) || grp.size === 1, armed = this.rz > Date.now();
    const temas = [...grp].map(([t, ms]) => { const k = this.tk(t), T = this.tot(ms), op = force || this.all || this.open.has(k);
      return `<details class="ckTema" data-ckt="${k}"${op ? " open" : ""}><summary><span class="ckTn">${esc(t)}</span><span class="ckN" data-cktn="${k}">${this.grpTxt(T)}</span></summary>
        <div class="ckProg sm"><i data-cktb="${k}" style="width:${this.pc(T.it, T.itT)}%"></i></div><div class="ckBody" data-ckb="${k}">${op ? ms.map(m => this.row(m)).join("") : ""}</div></details>`; }).join("");
    return `<div class="panel ckPanel"><div class="ckTop"><div><b>☑️ Checklist · ${esc(DIVS[MN.div] || MN.div)}</b><div class="ckN" id="ckTot">${this.totTxt(A)}</div></div>
      <div class="ckBtns"><button class="btn sm" id="ckOpenAll">${this.all ? "▸ Fechar os temas" : "▾ Abrir os temas"}</button><button class="btn sm" id="ckExp">📋 Exportar (.md)</button><button class="btn sm danger" id="ckReset">${armed ? `⚠️ Confirmar: zerar ${l.length}` : "🔄 Zerar este filtro"}</button></div></div>
      <div class="ckProg"><i id="ckTotBar" style="width:${this.pc(A.it, A.itT)}%"></i></div>
      <p class="metaNow">Toque na caixinha de cada item para checar; a caixa grande marca o mnemônico inteiro e ▾ mostra os itens.${l.length !== all.length ? ` Filtro atual: ${l.length} de ${all.length}.` : ""}</p></div>
      ${l.length ? temas : `<p class="empty">Nenhum mnemônico neste filtro.</p>`}`;
  },
  paint(host, m) {
    const a = this.bits(m), n = a.filter(Boolean).length, s = this.st(m), id = m.id;
    $$(`[data-nck="${id}"]`, host).forEach(b => { const on = !!a[+b.dataset.i]; b.classList.toggle("on", on); b.textContent = on ? "✓" : ""; b.setAttribute("aria-pressed", on); const r = b.closest("tr,li"); if (r) r.classList.toggle("on", on); });
    $$(`[data-ckchip="${id}"]`, host).forEach(c => { c.outerHTML = this.chip(m); });
    $$(`[data-ckn="${id}"]`, host).forEach(c => { c.textContent = `${n}/${a.length}`; });
    $$(`.nck.big[data-ckall="${id}"]`, host).forEach(b => { b.classList.toggle("on", s === 2); b.classList.toggle("part", s === 1); b.textContent = s === 2 ? "✓" : s ? "–" : ""; });
    $$(`[data-ckrow="${id}"]`, host).forEach(r => r.classList.toggle("full", s === 2));
    const all = MN.all(), A = this.tot(all), mk = $("#mnCkN", host); if (mk) mk.textContent = A.full;
    if (MN.mode !== "check") return;
    const k = this.tk(m.tema), T = this.tot(MN.list().filter(x => x.tema === m.tema));
    const tn = $(`[data-cktn="${k}"]`, host), tb = $(`[data-cktb="${k}"]`, host), tt = $("#ckTot", host), tg = $("#ckTotBar", host);
    if (tn) tn.textContent = this.grpTxt(T); if (tb) tb.style.width = this.pc(T.it, T.itT) + "%";
    if (tt) tt.textContent = this.totTxt(A); if (tg) tg.style.width = this.pc(A.it, A.itT) + "%";
  },
  reset(l) { const R = NCRES(), t = Date.now(); let z = 0; for (const m of l) { const e = R[m.id]; if (e && (e.b || "").includes("1")) { R[m.id] = { b: "", c: 0, x: e.x || 0, mod: t }; z++; } } saveLog(); toast(`🔄 Checagem zerada em ${z} mnemônico(s)`); },
  exp(l) {
    const T = this.tot(l), out = [`# ☑️ Checklist de mnemônicos — ${DIVS[MN.div] || MN.div}`, "", `**ALDENIR ROCHA DE OLIVEIRA FILHO · PROJETO 360X** · Códice 360X ${APP_VERSION} · ${new Date().toLocaleDateString("pt-BR")}`, "", `Progresso: ${this.totTxt(T)}`, ""];
    let cur = null;
    for (const m of l) {
      if (m.tema !== cur) { cur = m.tema; const ms = l.filter(x => x.tema === cur); out.push(`## ${cur} (${this.tot(ms).full}/${ms.length})`, ""); }
      const a = this.bits(m); out.push(`### [${a.every(Boolean) ? "x" : " "}] ${m.t} — ${m.m}`); m.k.forEach((k, i) => out.push(`- [${a[i] ? "x" : " "}] **${k[0]}** — ${k[1]}`)); out.push("");
    }
    out.push("---", "CÓDICE 360X · ALDENIR ROCHA DE OLIVEIRA FILHO · PROJETO 360X");
    CAD.dl(`Checklist_mnemonicos_${MN.div.toUpperCase()}_${today()}.md`, out.join("\n")); toast("📋 Checklist exportado");
  },
  bind(host) {
    host.onclick = e => {
      const b = e.target.closest("[data-nck],[data-ckall],[data-cko]"); if (!b || !host.contains(b)) return;
      const id = b.dataset.nck || b.dataset.ckall || b.dataset.cko, m = MN.all().find(x => x.id === id); if (!m) return;
      if (b.dataset.nck) this.toggle(m, +b.dataset.i);
      else if (b.dataset.ckall) this.setAll(m, b.dataset.v === "1" ? true : b.dataset.v === "0" ? false : this.st(m) !== 2);
      else { const r = b.closest(".ckRow"); if (r) { r.classList.toggle("open"); if (r.classList.contains("open")) this.ro.add(id); else this.ro.delete(id); } return; }
      this.paint(host, m);
    };
    $$("details.ckTema", host).forEach(d => d.ontoggle = () => { const k = d.dataset.ckt, bd = d.querySelector(".ckBody"); if (d.open) { this.open.add(k); if (bd && !bd.children.length) bd.innerHTML = this.rows(k); } else this.open.delete(k); });
    const oa = $("#ckOpenAll", host), ex = $("#ckExp", host), rz = $("#ckReset", host);
    if (oa) oa.onclick = () => { this.all = !this.all; if (!this.all) this.open.clear(); MN.render(); };
    if (ex) ex.onclick = () => this.exp(MN.list());
    if (rz) rz.onclick = () => {
      if (this.rz > Date.now()) { this.rz = 0; this.reset(MN.list()); }
      else { this.rz = Date.now() + 4000; setTimeout(() => { if (this.rz && this.rz <= Date.now() + 100) { this.rz = 0; if (MN.mode === "check") MN.render(); } }, 4100); }
      MN.render();
    };
  } };

/* ---------------- 🕊️ Honra: guia espiritual, bússolas de decisão e fluxo ----------------
   Dados em data/honra.json (gerado por tools/ho/build_ho.py). Cópia no aparelho para abrir sem internet.
   Progresso em S.logs._h (mesmo formato de _n: n, ok, s, t, f, u) — sincroniza junto com os registros.
   Registro do dia: hN (treinos), hb (sessões de respiração), hf (filtros), hbu (bússolas), hz1–hz3 (exame da noite), hn (Modo Noite concluído), hg (gratidão/intenção).
   Itens próprios (✍️ Meus) em S.logs._hu: { id: { k: "m"|"b", d: {...}, mod, del } } — vence o mod mais recente. */
const HRES = () => (S.logs._h = S.logs._h || {}), HURES = () => (S.logs._hu = S.logs._hu || {});
const HO = { sub: lsGet("hoSub") || "hoje", data: null, tr: "", tema: "", filt: "", q: "", mode: "lista", lim: 24, cur: null, shown: false, hint: false, sess: { n: 0, ok: 0 },
  bu: null, fa: {}, fDone: false, msg: null, br: null,
  SUBS: [["hoje", "📜 Hoje"], ["noite", "🌙 Noite"], ["cards", "🎴 Cards"], ["mn", "🛡️ Mnemônicos"], ["bussola", "🧭 Bússolas"], ["filtro", "⚖️ Filtro"], ["fluxo", "🌬️ Fluxo"], ["meus", "✍️ Meus"]],
  ed: null, nt: null,
  nz: s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(),
  async load() {
    if (this.data) return;
    try { const r = await fetch("data/honra.json"); if (!r.ok) throw new Error(r.status); this.data = await r.json(); DB.setMeta("ho:data", this.data).catch(() => {}); }
    catch (e) { this.data = (await DB.meta("ho:data", null).catch(() => null)) || { cards: [], mn: [], bu: [], filtro: [], temas: [], trads: {} }; }
  },
  async open() { await this.load(); this.render(); },
  st(id) { return HRES()[id] || {}; },
  dom(id) { return (this.st(id).s || 0) >= 2; },
  fav(id) { const e = this.st(id); return (e.f || 0) > (e.u || 0); },
  T(k) { return (this.data.trads || {})[k] || { n: k, e: "📖", c: "#9aa4b2" }; },
  chip(k) { const t = this.T(k); return `<span class="hoTr" style="border-color:${t.c};color:${t.c}">${t.e} ${esc(t.n)}</span>`; },
  mine(k) { return Object.entries(HURES()).filter(([, e]) => e && e.k === k && !e.del && e.d).map(([id, e]) => Object.assign({}, e.d, { id, o: "u", mod: e.mod })); },
  mnAll() { return this.mine("m").concat(this.data.mn); },
  buAll() { return this.mine("b").concat(this.data.bu); },
  all() { return this.sub === "mn" ? this.mnAll() : this.data.cards; },
  list() {
    const q = this.nz(this.q).trim(), f = this.filt, mnK = this.sub === "mn";
    return this.all().filter(x => (!this.tema || x.tema === this.tema) && (mnK || !this.tr || x.tr === this.tr)
      && (!f || (f === "fav" && this.fav(x.id)) || (f === "pend" && !this.dom(x.id)) || (f === "dom" && this.dom(x.id)) || (f === "c" && x.o === "c") || (f === "o" && x.o === "o") || (f === "u" && x.o === "u") || (f === "cf" && CF.low("h:" + x.id)) || (f === "cf0" && !CF.val("h:" + x.id)))
      && (!q || this.nz(mnK ? x.t + " " + x.m + " " + x.k.map(k => k.join(" ")).join(" ") + " " + (x.x || "") + " " + (x.c || "") : x.q + " " + x.a + " " + x.r + " " + x.ap + " " + this.T(x.tr).n).includes(q)));
  },
  favBtn(id) { return `<button class="mnFav" data-fav="${id}" title="Favoritar" aria-label="Favoritar">${this.fav(id) ? "⭐" : "☆"}</button>`; },
  foot(id) { const e = this.st(id); return e.n ? `<div class="mnFoot">${this.dom(id) ? "✅ Dominado" : "🎯 Em treino"} · ${e.n} treino(s), ${e.ok || 0} acerto(s)</div>` : ""; },
  back(c) { return `<div class="hoA">${esc(c.a)}</div><div class="hoRef">📍 ${esc(c.r)} <small>· paráfrase 360X</small></div><div class="hoAp"><b>🧭 Faça hoje</b>${esc(c.ap)}</div>`; },
  cardC(c) {
    return `<div class="mnCard hoCard${this.dom(c.id) ? " dom" : ""}"><div class="mcTop">${this.chip(c.tr)}<span class="mnTools"><span class="pill">${esc(c.tema)}</span>${this.favBtn(c.id)}</span></div>
      <div class="mnTit">${esc(c.q)}</div>${this.back(c)}${this.foot(c.id)}${CF.box("h:" + c.id, { sm: 1 })}</div>`;
  },
  cardM(m) {
    return `<div class="mnCard${this.dom(m.id) ? " dom" : ""}"><div class="mcTop"><span class="pill">${esc(m.tema)}</span><span class="mnTools">${this.orig(m)}<button class="mnImg" data-img="${m.id}" title="Gerar cartão-imagem" aria-label="Gerar cartão-imagem">🖼️</button>${this.favBtn(m.id)}</span></div>
      <div class="mnTit">${esc(m.t)}</div>${MN.sig(m)}${MN.body(m)}${this.foot(m.id)}${CF.box("h:" + m.id, { sm: 1 })}</div>`;
  },
  orig(m) { return m.o === "u" ? `<span class="mnOrig u" title="Criado por você">✍️ Meu</span>` : MN.orig(m);
  },
  tabs() { return `<div class="hoSubs">${this.SUBS.map(([k, l]) => `<button class="btn ${k === this.sub ? "gold" : ""}" data-sub="${k}">${l}</button>`).join("")}</div>`; },
  head() {
    const D = this.data, mnK = this.sub === "mn", all = this.all(), nDom = all.filter(x => this.dom(x.id)).length, nFav = all.filter(x => this.fav(x.id)).length, hoje = (S.logs[today()] || {}).hN || 0;
    const temas = D.temas.concat(all.map(x => x.tema).filter(t => !D.temas.includes(t))).filter((t, i, a) => a.indexOf(t) === i && all.some(x => x.tema === t));
    const F = [["", "Todos"], ["pend", "🎯 Ainda não dominados"], ["dom", "✅ Dominados"], ["fav", "⭐ Favoritos"], ["cf", "🔴 Confiança baixa (1–2)"], ["cf0", "⬜ Confiança não marcada"]].concat(mnK ? [["c", "🏛️ Clássicos das tradições"], ["o", "⚒️ Criados no 360X"], ["u", "✍️ Meus"]] : []);
    return `<div class="metaRow"><button class="btn ${this.mode === "lista" ? "cy" : ""}" data-mode="lista">📖 Consultar</button><button class="btn ${this.mode === "treino" ? "cy" : ""}" data-mode="treino">🎲 Treinar</button>
      <span class="metaNow">🕊️ Dominados: <b>${nDom}</b>/${all.length} · ⭐ ${nFav} · hoje: ${hoje} treino(s)</span>${mnK ? `<button class="btn sm" id="hoFavImg" title="Cartões-imagem dos mnemônicos favoritos">🖼️ Cartões dos ⭐</button>` : ""}</div>
     <div class="progress"><i style="width:${all.length ? 100 * nDom / all.length : 0}%"></i></div>
     <div class="mnBar">${mnK ? "" : `<select id="hoTr"><option value="">Todas as tradições (${all.length})</option>${Object.entries(D.trads).map(([k, t]) => `<option value="${k}" ${k === this.tr ? "selected" : ""}>${t.e} ${esc(t.n)} (${all.filter(x => x.tr === k).length})</option>`).join("")}</select>`}
      <select id="hoTema"><option value="">Todos os temas</option>${temas.map(t => `<option ${t === this.tema ? "selected" : ""} value="${esc(t)}">${esc(t)} (${all.filter(x => x.tema === t).length})</option>`).join("")}</select>
      <select id="hoFilt">${F.map(([v, l]) => `<option value="${v}" ${v === this.filt ? "selected" : ""}>${l}</option>`).join("")}</select>
      ${this.mode === "lista" ? `<input type="search" id="hoQ" placeholder="🔎 Buscar palavra, livro ou referência" value="${esc(this.q)}">` : ""}</div>`;
  },
  pool() {
    const l = this.list(), show = l.slice(0, this.lim), mnK = this.sub === "mn";
    return l.length ? `<p class="metaNow">${l.length} ${mnK ? "mnemônico(s)" : "card(s)"} neste filtro${mnK ? " · 🏛️ lista clássica da tradição · ⚒️ sigla criada aqui" : " · textos parafraseados, com a referência para conferir no original"}</p>
      <div class="mnGrid">${show.map(x => mnK ? this.cardM(x) : this.cardC(x)).join("")}</div>
      ${l.length > show.length ? `<div class="metaRow" style="justify-content:center"><button class="btn" id="hoMore">⬇️ Mostrar mais (${l.length - show.length} restantes)</button></div>` : ""}` : `<p class="empty">Nada neste filtro.</p>`;
  },
  train() {
    const x = this.cur, l = this.list(), mnK = this.sub === "mn";
    if (!x) return `<p class="empty">Nada neste filtro para treinar.</p>`;
    const top = mnK ? `<div class="mcTop"><span class="pill">${esc(x.tema)}</span><span class="mnTools">${this.orig(x)}${this.favBtn(x.id)}</span></div>`
      : `<div class="mcTop">${this.chip(x.tr)}<span class="mnTools"><span class="pill">${esc(x.tema)}</span>${this.favBtn(x.id)}</span></div>`;
    const ses = `<p class="metaNow" style="text-align:center">Sessão: <b>${this.sess.ok}</b> lembrado(s) de ${this.sess.n} · ${l.length} no filtro · ⌨️ <span class="kbd">Espaço</span> revelar · <span class="kbd">1</span> <span class="kbd">2</span> <span class="kbd">3</span> responder</p>`;
    const q = mnK ? `<div class="mnAsk">🛡️ Qual é o mnemônico?</div><div class="mnTit">${esc(x.t)}</div>` : `<div class="mnAsk">🕊️ O que ensina?</div><div class="mnTit">${esc(x.q)}</div>`;
    if (!this.shown) return `<div class="mnCard mnTrain">${top}${q}
      ${this.hint ? (mnK ? MN.sig(x) : `<div class="hoRef" style="text-align:center">📍 ${esc(x.r)}</div>`) : ""}
      <div class="mnAns">${this.hint ? "" : `<button class="btn" id="hoHint">💡 ${mnK ? "Mostrar só a sigla" : "Mostrar a referência"}</button>`}<button class="btn gold" id="hoShow">👁️ Revelar</button></div></div>${ses}`;
    return `<div class="mnCard mnTrain">${top}${q}${mnK ? MN.sig(x) + MN.body(x) : this.back(x)}${CF.box("h:" + x.id, { pri: 1 })}
      <div class="mnAns"><button class="btn danger" data-g="0">❌ Não lembrei</button><button class="btn" data-g="1">🟡 Em parte (+1 XP)</button><button class="btn gold" data-g="2">✅ Lembrei (+2 XP)</button></div></div>${ses}`;
  },
  pick() {
    const l = this.list().filter(x => !this.cur || x.id !== this.cur.id), R = HRES();
    if (!l.length) { this.cur = this.list()[0] || null; this.hint = this.shown = false; return; }
    const sc = x => { const e = R[x.id]; return e && e.n ? (e.s || 0) * 1e13 + (e.t || 0) : -1; };
    const ord = l.map(x => [sc(x), Math.random(), x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const pool = ord[0][0] < 0 ? ord.filter(y => y[0] < 0) : ord.slice(0, Math.min(5, ord.length));
    this.cur = pool[Math.floor(Math.random() * pool.length)][2]; this.hint = this.shown = false;
  },
  answer(g) {
    const x = this.cur; if (!x || !this.shown) return;
    const R = HRES(), e = R[x.id] = Object.assign({}, R[x.id] || {}), L = L0(), was = (e.s || 0) >= 2;
    e.n = (e.n || 0) + 1; e.t = Date.now();
    if (g === 2) { e.ok = (e.ok || 0) + 1; e.s = (e.s || 0) + 1; } else e.s = g === 1 ? Math.min(e.s || 0, 1) : 0;
    L.hN = (L.hN || 0) + 1; this.sess.n++; if (g === 2) this.sess.ok++;
    if (g) addXP(g, "honra", "h");
    if (!was && e.s >= 2) toast("🕊️ Dominado!");
    saveLog(); this.pick(); this.render();
  },
  toggleFav(id, btn) { const R = HRES(), e = R[id] = Object.assign({}, R[id] || {}), on = (e.f || 0) > (e.u || 0); e[on ? "u" : "f"] = Date.now(); if (btn) btn.textContent = on ? "☆" : "⭐"; saveLog(); },
  dayIdx(n) { const d = today(); let h = 0; for (const ch of d) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % n; },
  hoje() {
    const D = this.data, L = S.logs[today()] || {}, c = this.msg, nDomC = D.cards.filter(x => this.dom(x.id)).length, nDomM = this.mnAll().filter(x => this.dom(x.id)).length, BU = this.buAll();
    const Z = [["hz1", "🤝 Fui leal ao agir pelos outros?"], ["hz2", "🫱 Fui digno de confiança com quem convivo?"], ["hz3", "📖 Pratiquei o que aprendi?"]];
    return `<div class="hoHero"><div class="hoBrasao">🕊️</div><div><h2 style="margin:0">Honra & Guia Espiritual</h2><p class="metaNow" style="margin:4px 0 0">${D.cards.length} cards de 6 tradições · ${this.mnAll().length} mnemônicos de honra · ${BU.length} bússolas · filtro de decisão · respiração</p></div></div>
     <div class="panel hoPanel hoNtCall"><div><b>🌙 Modo Noite · 5 minutos</b><br><span class="metaNow">Respiração → exame → mensagem → gratidão → bênção. ${L.hn ? "✅ Feito hoje." : ""}</span></div><button class="btn gold" data-sub="noite">▶️ Começar</button></div>
     <div class="panel hoPanel"><h3 style="margin-top:0">🧭 Como você está agora?</h3><p class="metaNow">Toque no que mais se parece com o momento — abre a bússola daquela situação.</p>
      <div class="hoChips">${BU.map(b => `<button class="hoChip" data-bu="${b.id}">${b.e} ${esc(b.t)}</button>`).join("")}</div></div>
     <div class="panel hoPanel"><h3 style="margin-top:0">📜 Mensagem de hoje</h3>
      ${c ? `<div class="mnCard hoCard">${`<div class="mcTop">${this.chip(c.tr)}<span class="pill">${esc(c.tema)}</span></div>`}<div class="mnTit">${esc(c.q)}</div>${this.back(c)}${CF.box("h:" + c.id, { sm: 1 })}</div>
        <div class="metaRow" style="justify-content:center"><button class="btn" id="hoMsg2">🔄 Outra mensagem</button></div>` : `<div class="metaRow"><button class="btn gold" id="hoMsg">📜 Mostrar a mensagem de hoje</button><span class="metaNow">Aparece só quando você pedir.</span></div>`}</div>
     <div class="grid2">
      <div class="panel hoPanel"><h3 style="margin-top:0">🌙 Exame da noite (Zengzi)</h3><p class="metaNow">Analectos 1:4 — três perguntas antes de dormir. +1 XP cada.</p>
       ${Z.map(([k, l]) => `<label class="hoChk"><input type="checkbox" data-hz="${k}" ${L[k] ? "checked disabled" : ""}> ${l}</label>`).join("")}</div>
      <div class="panel hoPanel"><h3 style="margin-top:0">📊 Seu caminho</h3>
       <div class="hoStat"><b>${nDomC}</b><span>cards dominados de ${D.cards.length}</span></div><div class="hoStat"><b>${nDomM}</b><span>mnemônicos dominados de ${this.mnAll().length}</span></div>
       <div class="hoStat"><b>${L.hb || 0}</b><span>respirações guiadas hoje</span></div><div class="hoStat"><b>${(L.hf || 0) + (L.hbu || 0)}</b><span>bússolas e filtros usados hoje</span></div></div></div>
     <p class="foot">🛡️ Conteúdo de reflexão e formação de caráter, com respeito a cada tradição; os textos são paráfrases com referência para conferir no original. 📖 Numeração: Bíblia e Salmos como na Almeida (hebraica; Bíblias católicas numeram vários Salmos com 1 a menos) · Alcorão na numeração padrão de Kufa (a da tradução de Helmi Nasr) · Analectos: número moderno (ctext) e, entre parênteses, o de James Legge. ✅ <b>352/352 referências conferidas</b> (13/11/2026) contra Almeida ACF, Helmi Nasr, Livro de Mórmon/D&amp;C, Sefaria (Avot, Talmud, Mishná), SuttaCentral e o texto chinês dos Analectos; 3 refs afinadas. Não substitui orientação religiosa, psicológica, médica ou jurídica. Em sofrimento intenso: <b>CVV 188</b> (24 h) · <b>SAMU 192</b>.</p>`;
  },
  bussola() {
    const D = this.data, BU = this.buAll(), b = BU.find(x => x.id === this.bu);
    const chips = `<div class="hoChips">${BU.map(x => `<button class="hoChip${x.id === this.bu ? " on" : ""}" data-bu="${x.id}">${x.e} ${esc(x.t)}</button>`).join("")}</div>`;
    if (!b) return `<div class="panel hoPanel"><h3 style="margin-top:0">🧭 Escolha a situação</h3>${chips}</div>`;
    const mns = (b.mn || []).map(s => this.mnAll().find(m => m.m === s)).filter(Boolean), used = ((S.logs[today()] || {}).hbuL || "").split(",").includes(b.id);
    return `<div class="hoComp"><div class="hoCompT">${b.e} ${esc(b.t)}</div><div class="hoSin">🔎 <b>Sinais:</b> ${esc(b.sin)}</div>
       ${b.al ? `<div class="hoAl">${esc(b.al)}</div>` : ""}
       <div class="hoRose"><div class="hoDir dn"><b>⬆️ Norte · princípio</b>${esc(b.N)}</div><div class="hoDir do"><b>⬅️ Oeste · espere e consulte</b>${esc(b.O)}</div>
        <div class="hoCenter"><span>🧭</span><i>${esc(b.q)}</i></div><div class="hoDir dl"><b>➡️ Leste · faça agora</b>${esc(b.L)}</div><div class="hoDir ds"><b>⬇️ Sul · evite</b>${esc(b.S)}</div></div>
       <div class="hoRefs"><b>📍 Fontes:</b> ${(b.refs || []).map(r => `<button class="hoRefB" data-ref="${esc(r.split(" (")[0])}">${esc(r)}</button>`).join("")}</div>
       <div class="metaRow" style="justify-content:flex-end">${b.o === "u" ? `<span class="mnOrig u">✍️ Minha bússola</span><button class="btn" data-edit="${b.id}">✏️ Editar</button>` : `<a class="btn" href="data/media/honra/${b.id}.jpg" target="_blank" rel="noopener" download="Bussola_360X_${b.id}.jpg">🖼️ Cartão para tela de bloqueio</a>`}${used ? `<span class="chk on">✅ Bússola usada hoje</span>` : `<button class="btn gold" id="hoBuOk">☑️ Usei esta bússola (+2 XP)</button>`}</div>${CF.box("hb:" + b.id, { pri: 1 })}</div>
     ${mns.length ? `<h3>🛡️ Mnemônicos desta bússola</h3><div class="mnGrid">${mns.map(m => this.cardM(m)).join("")}</div>` : ""}
     <div class="panel hoPanel"><h3 style="margin-top:0">Outras situações</h3>${chips}</div>`;
  },
  filtro() {
    const F = this.data.filtro, A = this.fa, ans = F.filter((_, i) => A[i] != null).length;
    let good = 0, tot = 0, red = [];
    F.forEach((f, i) => { if (A[i] == null) return; tot += f.w; if (A[i] === f.ok) good += f.w; else if (!f.ok && f.w >= 3) red.push(f.q); });
    const pct = tot ? Math.round(100 * good / tot) : 0;
    let v = "";
    if (ans === F.length) v = red.length ? `<div class="hoVer r">🔴 <b>Pare.</b> Sinal de alerta: ${red.map(esc).join(" · ")}<br>Não decida hoje. Verifique por outro canal e fale com alguém de confiança.</div>`
      : pct >= 85 ? `<div class="hoVer g">🟢 <b>Sinal verde (${pct}%).</b> Decisão bem fundamentada. Registre o porquê e siga em paz.</div>`
      : `<div class="hoVer y">🟡 <b>Espere 24–72 h (${pct}%).</b> Consulte alguém de confiança e responda de novo amanhã.</div>`;
    return `<div class="panel hoPanel"><h3 style="margin-top:0">⚖️ Filtro de Qualidade da Decisão 360X</h3><p class="metaNow">Pense numa decisão concreta e responda com honestidade. ${ans}/${F.length} respondidas.</p>
      ${F.map((f, i) => `<div class="hoFq"><span>${i + 1}. ${esc(f.q)}${f.w >= 3 ? " <b title=\"Peso alto\">⚠️</b>" : ""}</span><span class="hoYN"><button class="btn sm ${A[i] === true ? "cy" : ""}" data-fa="${i}" data-v="1">Sim</button><button class="btn sm ${A[i] === false ? "cy" : ""}" data-fa="${i}" data-v="0">Não</button></span></div>`).join("")}
      ${v}<div class="metaRow" style="justify-content:flex-end"><button class="btn" id="hoFReset">🔄 Novo filtro</button>${v && !this.fDone ? `<button class="btn gold" id="hoFOk">☑️ Registrar (+2 XP)</button>` : this.fDone ? `<span class="chk on">✅ Registrado</span>` : ""}</div></div>
     <p class="foot">Pergunta-mãe: <b>HONRA</b> — Honesto? Outros afetados? Necessário agora? Reversível? Alinhado aos valores? · Dois ⚠️ marcados no lado errado = golpe ou impulso até prova em contrário.</p>`;
  },
  MODES: { caixa: ["🟦 Caixa 4-4-4-4", [["Inspire", 4], ["Segure", 4], ["Expire", 4], ["Segure", 4]]], calma: ["🌊 Calmante 4-6", [["Inspire", 4], ["Expire", 6]]], suspiro: ["😮‍💨 Suspiro duplo", [["Inspire", 2], ["Mais um pouco", 1], ["Expire devagar", 6]]] },
  ANCORAS: ["Aquietai-vos (Salmos 46:10)", "Com a dificuldade vem a facilidade (Alcorão 94:5)", "Inspirando, sei que inspiro (MN 118)", "Paz à tua alma (D&C 121:7)", "O sábio não se angustia (Analectos 9:29)", "O Senhor te dê a paz (Números 6:26)", "Basta a cada dia o seu mal (Mateus 6:34)"],
  fluxo() {
    const m = lsGet("hoBr") || "calma", n = +(lsGet("hoBrN") || 6), b = this.br;
    return `<div class="panel hoPanel"><h3 style="margin-top:0">🌬️ Fluxo & Respiração</h3>
      <p class="metaNow">Aqui, "fluxo" é regular respiração e atenção: expirar mais longo que inspirar ajuda o corpo a sair do modo de alerta. Técnica de relaxamento, não tratamento.</p>
      <div class="metaRow">${Object.entries(this.MODES).map(([k, v]) => `<button class="btn ${k === m ? "cy" : ""}" data-br="${k}" ${b ? "disabled" : ""}>${v[0]}</button>`).join("")}
       <select id="hoBrN" ${b ? "disabled" : ""}>${[3, 6, 10, 15].map(x => `<option ${x === n ? "selected" : ""} value="${x}">${x} ciclos</option>`).join("")}</select></div>
      <div class="hoBreath"><div class="hoOrb" id="hoOrb"><span id="hoPh">${b ? "" : "Pronto"}</span><small id="hoCt"></small></div><div class="hoAnc" id="hoAnc">${esc(this.ANCORAS[this.dayIdx(this.ANCORAS.length)])}</div></div>
      <div class="metaRow" style="justify-content:center">${b ? `<button class="btn danger" id="hoBrStop">⏹️ Parar</button>` : `<button class="btn gold" id="hoBrGo">▶️ Começar (+3 XP ao concluir)</button>`}</div></div>`;
  },
  brStart(m, n, onDone) {
    m = m || lsGet("hoBr") || "calma"; n = n || +(lsGet("hoBrN") || 6); const ph = this.MODES[m][1];
    this.br = { m, n, c: 0, i: 0, t: 0, sub: this.sub, onDone }; this.render(true); this.brStep(ph);
  },
  brStep(ph) {
    const b = this.br; if (!b || location.hash !== "#honra" || this.sub !== b.sub) { this.br = null; return; }
    if (b.i >= ph.length) { b.i = 0; b.c++; if (b.c % 2 === 0) { const a = $("#hoAnc"); if (a) a.textContent = this.ANCORAS[(this.dayIdx(this.ANCORAS.length) + b.c / 2) % this.ANCORAS.length]; } }
    if (b.c >= b.n) { this.br = null; const L = L0(); L.hb = (L.hb || 0) + 1; addXP(3, "respiração", "h"); saveLog(); if (b.onDone) return b.onDone(); toast("🌬️ Respiração concluída. Que a paz te acompanhe."); this.render(); return; }
    const [lab, sec] = ph[b.i], orb = $("#hoOrb"), p = $("#hoPh"), ct = $("#hoCt");
    if (!orb) { this.br = null; return; }
    const sc = /Inspire|Mais/.test(lab) ? (lab === "Mais um pouco" ? 1.18 : 1.1) : /Expire/.test(lab) ? 0.62 : null;
    orb.style.transitionDuration = sec + "s"; if (sc) orb.style.transform = `scale(${sc})`;
    p.textContent = lab; let left = sec; ct.textContent = `${left}s · ciclo ${b.c + 1}/${b.n}`;
    clearInterval(b.iv); b.iv = setInterval(() => { left--; if (left > 0 && ct) ct.textContent = `${left}s · ciclo ${b.c + 1}/${b.n}`; }, 1000);
    b.t = setTimeout(() => { clearInterval(b.iv); b.i++; this.brStep(ph); }, sec * 1000);
  },
  brStop() { const b = this.br; if (b) { clearTimeout(b.t); clearInterval(b.iv); } this.br = null; this.render(); },
  render(force) {
    if (!this.data) return;
    const host = $("#hoHost"); if (!host) return;
    if (this.br && this.sub !== this.br.sub) this.brStop();
    let body = "";
    if (this.sub === "hoje") body = this.hoje();
    else if (this.sub === "bussola") body = this.bussola();
    else if (this.sub === "filtro") body = this.filtro();
    else if (this.sub === "meus") body = this.meus();
    else if (this.sub === "noite") { if (this.br && this.br.sub === "noite" && $("#hoOrb") && !force) return; body = this.noite(); }
    else if (this.sub === "fluxo") { if (this.br && $("#hoOrb") && !force) return; body = this.fluxo(); }
    else { if (this.mode === "treino" && (!this.cur || !this.list().some(x => x.id === this.cur.id))) this.pick(); body = this.head() + (this.mode === "treino" ? this.train() : this.pool()); }
    host.innerHTML = this.tabs() + body;
    this.bind();
  },
  go(sub) { this.sub = sub; lsSet("hoSub", sub); this.lim = 24; this.cur = null; this.sess = { n: 0, ok: 0 }; this.render(); const h = $("#hoHost"); if (h) h.scrollIntoView({ block: "start" }); },
  bind() {
    const host = $("#hoHost"), $h = s => $(s, host);
    $$("[data-sub]", host).forEach(b => b.onclick = () => { if (this.br) this.brStop(); this.go(b.dataset.sub); });
    $$("[data-mode]", host).forEach(b => b.onclick = () => { this.mode = b.dataset.mode; this.lim = 24; this.cur = null; this.sess = { n: 0, ok: 0 }; this.render(); });
    const tr = $h("#hoTr"), t = $h("#hoTema"), f = $h("#hoFilt"), q = $h("#hoQ"), more = $h("#hoMore"), hint = $h("#hoHint"), show = $h("#hoShow");
    if (tr) tr.onchange = e => { this.tr = e.target.value; this.lim = 24; this.cur = null; this.render(); };
    if (t) t.onchange = e => { this.tema = e.target.value; this.lim = 24; this.cur = null; this.render(); };
    if (f) f.onchange = e => { this.filt = e.target.value; this.lim = 24; this.cur = null; this.render(); };
    if (q) q.oninput = e => { this.q = e.target.value; this.lim = 24; clearTimeout(this._qt); this._qt = setTimeout(() => { this.render(); const n = $("#hoQ"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); };
    if (more) more.onclick = () => { this.lim += 24; this.render(); };
    if (hint) hint.onclick = () => { this.hint = true; this.render(); };
    if (show) show.onclick = () => { this.shown = true; this.render(); };
    $$("[data-g]", host).forEach(b => b.onclick = () => this.answer(+b.dataset.g));
    $$("[data-fav]", host).forEach(b => b.onclick = () => this.toggleFav(b.dataset.fav, b));
    $$("[data-bu]", host).forEach(b => b.onclick = () => { this.bu = b.dataset.bu; this.go("bussola"); });
    $$("[data-img]", host).forEach(b => b.onclick = () => CARDIMG.show([this.mnAll().find(m => m.id === b.dataset.img)]));
    const fi = $h("#hoFavImg"); if (fi) fi.onclick = () => CARDIMG.show(this.mnAll().filter(m => this.fav(m.id)), "Favoritos da Honra");
    $$("[data-ref]", host).forEach(b => b.onclick = () => { this.q = b.dataset.ref; this.tr = ""; this.tema = ""; this.filt = ""; this.mode = "lista"; this.go("cards"); });
    const bo = $h("#hoBuOk"); if (bo) bo.onclick = () => { const L = L0(), ids = (L.hbuL || "").split(",").filter(Boolean); if (ids.includes(this.bu)) return; ids.push(this.bu); L.hbuL = ids.join(","); L.hbu = ids.length; addXP(2, "bússola", "h"); saveLog(); this.render(); };
    const m1 = $h("#hoMsg"), m2 = $h("#hoMsg2"), C = this.data.cards;
    if (m1) m1.onclick = () => { this.msg = C[this.dayIdx(C.length)]; this.render(); };
    if (m2) m2.onclick = () => { this.msg = C[Math.floor(Math.random() * C.length)]; this.render(); };
    $$("[data-hz]", host).forEach(c => c.onchange = () => { if (!c.checked) return; const L = L0(); if (L[c.dataset.hz]) return; L[c.dataset.hz] = 1; addXP(1, "exame da noite", "h"); saveLog(); c.disabled = true; });
    $$("[data-fa]", host).forEach(b => b.onclick = () => { this.fa[+b.dataset.fa] = b.dataset.v === "1"; this.render(); });
    const fr = $h("#hoFReset"), fo = $h("#hoFOk");
    if (fr) fr.onclick = () => { this.fa = {}; this.fDone = false; this.render(); };
    if (fo) fo.onclick = () => { this.fDone = true; const L = L0(); L.hf = (L.hf || 0) + 1; addXP(2, "filtro de decisão", "h"); saveLog(); this.render(); };
    $$("[data-br]", host).forEach(b => b.onclick = () => { lsSet("hoBr", b.dataset.br); this.render(); });
    const bn = $h("#hoBrN"); if (bn) bn.onchange = e => lsSet("hoBrN", e.target.value);
    const bg = $h("#hoBrGo"), bs = $h("#hoBrStop");
    if (bg) bg.onclick = () => this.brStart();
    this.bindMeus(host); this.bindNoite(host);
    if (bs) bs.onclick = () => this.brStop();
  },
  /* ---- ✍️ Meus: criar e editar mnemônicos e bússolas próprios ---- */
  meus() {
    const E = this.ed || (this.ed = { k: "m" }), mns = this.mine("m"), bus = this.mine("b"), T = this.data.temas.concat(["✍️ Pessoal"]);
    const v = k => esc(E[k] == null ? "" : E[k]), inp = (k, ph, big) => big ? `<textarea id="ed_${k}" rows="${big}" placeholder="${ph}">${v(k)}</textarea>` : `<input id="ed_${k}" placeholder="${ph}" value="${v(k)}">`;
    const temaSel = `<select id="ed_tema">${T.map(t => `<option ${t === (E.tema || "✍️ Pessoal") ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    const itens = E.k === "m" && Array.isArray(E.k2) ? E.k2 : null;
    if (E.k === "m" && E.itens == null && itens) E.itens = itens.map(x => x[0] + " — " + x[1]).join("\n");
    const form = E.k === "m" ? `<div class="hoForm">
       <label>Tema ${temaSel}</label><label>Título (pergunta) ${inp("t", "Ex.: Antes de responder a uma mensagem difícil")}</label>
       <label>Sigla ou rótulo ${inp("m", "Ex.: CALMA")}</label>
       <label>Itens — um por linha (“C — Conte até 10” ou só o texto; as letras da sigla viram rótulos) ${inp("itens", "Conte até 10 (Enter) Afaste-se (Enter) …", 5)}</label>
       <label>🎯 Dica (opcional) ${inp("x", "Frase curta para lembrar")}</label><label>📖 Contexto / fonte (opcional) ${inp("c", "Ex.: Tiago 1:19 — quando uso", 2)}</label></div>`
      : `<div class="hoForm"><label>Emoji e título <span class="hoRow">${inp("e", "🧭")}${inp("t", "Ex.: Reunião tensa com a chefia")}</span></label>
       <label>🔎 Sinais (como reconhecer) ${inp("sin", "O que sinto ou percebo quando isso acontece", 2)}</label>
       <label>⬆️ Norte · princípio ${inp("N", "O valor que me guia", 2)}</label><label>⬇️ Sul · evitar ${inp("S", "O que eu não quero fazer", 2)}</label>
       <label>➡️ Leste · faça agora ${inp("L", "Ação de até 10 minutos", 2)}</label><label>⬅️ Oeste · espere e consulte ${inp("O", "Quem consultar, quanto esperar", 2)}</label>
       <label>🧭 Pergunta-chave ${inp("q", "A pergunta que me centra")}</label><label>📍 Fontes (separe com ;) ${inp("refs", "Provérbios 15:1; Alcorão 41:34")}</label>
       <label>🛡️ Siglas ligadas (separe com ;) ${inp("mn", "FREIO; PAUSA")}</label><label>⚠️ Alerta (opcional) ${inp("al", "Ex.: telefone de apoio")}</label></div>`;
    const row = (x, lab) => `<div class="hoMine"><span>${lab}</span><button class="btn sm" data-edit="${x.id}">✏️ Editar</button></div>`;
    return `<div class="panel hoPanel"><h3 style="margin-top:0">✍️ ${E.id ? "Editar" : "Criar"} ${E.k === "m" ? "mnemônico" : "bússola"}</h3>
      <div class="metaRow">${E.id ? "" : `<button class="btn ${E.k === "m" ? "cy" : ""}" data-ek="m">🛡️ Mnemônico</button><button class="btn ${E.k === "b" ? "cy" : ""}" data-ek="b">🧭 Bússola</button>`}</div>${form}
      <div class="metaRow" style="justify-content:flex-end">${E.id ? `<button class="btn danger" id="edDel">${E.delAsk ? "⚠️ Toque de novo para apagar" : "🗑️ Apagar"}</button><button class="btn" id="edNew">✖️ Cancelar</button>` : ""}<button class="btn gold" id="edSave">💾 Salvar</button></div>
      <p class="metaNow">Seus itens entram nas abas 🛡️ Mnemônicos (filtro ✍️ Meus), 🧭 Bússolas e no treino, e sincronizam entre aparelhos.</p></div>
     <div class="grid2"><div class="panel hoPanel"><h3 style="margin-top:0">🛡️ Meus mnemônicos (${mns.length})</h3>${mns.length ? mns.map(m => row(m, `<b>${esc(m.m)}</b> · ${esc(m.t)}`)).join("") : `<p class="metaNow">Nenhum ainda.</p>`}</div>
      <div class="panel hoPanel"><h3 style="margin-top:0">🧭 Minhas bússolas (${bus.length})</h3>${bus.length ? bus.map(b => row(b, `${b.e || "🧭"} ${esc(b.t)}`)).join("") : `<p class="metaNow">Nenhuma ainda.</p>`}</div></div>`;
  },
  edRead() { const E = this.ed; $$("#hoHost [id^=ed_]").forEach(el => E[el.id.slice(3)] = el.value); return E; },
  edSave() {
    const E = this.edRead(), t = (E.t || "").trim(), sp = s => String(s || "").split(/[;\n]/).map(x => x.trim()).filter(Boolean);
    let d;
    if (E.k === "m") {
      const sig = (E.m || "").trim(), lines = String(E.itens || "").split("\n").map(x => x.trim()).filter(Boolean);
      if (!t || !sig || !lines.length) return toast("Preencha título, sigla e ao menos um item.");
      const letters = [...sig.normalize("NFD").replace(/[̀-ͯ]/g, "")].filter(c => /[A-Za-z0-9]/.test(c));
      const k = lines.map((l, i) => { const m = l.match(/^(.{1,14}?)\s+[—–-]\s+(.+)$/); return m ? [m[1], m[2]] : [letters.length === lines.length ? letters[i].toUpperCase() : String(i + 1), l]; });
      d = { tema: E.tema || "✍️ Pessoal", t, m: sig, k, x: (E.x || "").trim(), c: (E.c || "").trim(), tp: letters.length === lines.length ? "a" : "l" };
    } else {
      if (!t || !(E.N || E.S || E.L || E.O)) return toast("Preencha o título e ao menos uma direção.");
      d = { e: (E.e || "🧭").trim() || "🧭", t, sin: (E.sin || "").trim(), N: (E.N || "").trim(), S: (E.S || "").trim(), L: (E.L || "").trim(), O: (E.O || "").trim(), q: (E.q || "").trim() || "O que é certo fazer agora?", refs: sp(E.refs), mn: sp(E.mn).map(x => x.toUpperCase()), al: (E.al || "").trim() };
    }
    const id = E.id || "hu" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    HURES()[id] = { k: E.k, d, mod: Date.now() }; saveLog(); addXP(2, "criação própria", "h");
    toast(E.id ? "💾 Atualizado" : "✅ Criado e sincronizando"); this.ed = { k: E.k }; this.render();
  },
  edOpen(id) {
    const e = HURES()[id]; if (!e || !e.d) return;
    this.ed = Object.assign({ id, k: e.k }, e.d);
    if (e.k === "m") { this.ed.itens = e.d.k.map(x => x[0] + " — " + x[1]).join("\n"); }
    else { this.ed.refs = (e.d.refs || []).join("; "); this.ed.mn = (e.d.mn || []).join("; "); }
    this.go("meus");
  },
  bindMeus(host) {
    $$("[data-edit]", host).forEach(b => b.onclick = () => this.edOpen(b.dataset.edit));
    if (this.sub !== "meus") return;
    $$("[data-ek]", host).forEach(b => b.onclick = () => { this.ed = { k: b.dataset.ek }; this.render(); });
    const sv = $("#edSave", host), dl = $("#edDel", host), nw = $("#edNew", host);
    if (sv) sv.onclick = () => this.edSave();
    if (nw) nw.onclick = () => { this.ed = { k: this.ed.k }; this.render(); };
    if (dl) dl.onclick = () => { const E = this.edRead(); if (!E.delAsk) { E.delAsk = 1; return this.render(); } HURES()[E.id] = { k: E.k, del: 1, mod: Date.now() }; saveLog(); toast("🗑️ Apagado"); this.ed = { k: E.k }; this.render(); };
  },
  /* ---- 🌙 Modo Noite: 5 minutos guiados ---- */
  NT: [["🌬️", "Respirar", 90], ["🌙", "Exame da noite", 60], ["📜", "Mensagem", 60], ["🙏", "Gratidão e intenção", 60], ["✨", "Bênção", 30]],
  noite() {
    const N = this.nt, L = S.logs[today()] || {};
    if (!N) return `<div class="panel hoPanel hoNt"><div class="hoNtMoon">🌙</div><h2 style="margin:6px 0">Modo Noite · 5 minutos</h2>
      <p class="metaNow">Uma sequência curta para fechar o dia em paz. Avance no seu ritmo; a barra só sugere o tempo.</p>
      <ol class="hoNtList">${this.NT.map(([e, t, s]) => `<li>${e} <b>${t}</b> <small>· ${s >= 60 ? s / 60 + " min" : s + " s"}</small></li>`).join("")}</ol>
      ${L.hn ? `<p class="chk on">✅ Você já fez o Modo Noite hoje — pode repetir quando quiser.</p>` : ""}
      <button class="btn gold" id="ntGo">▶️ Começar</button>
      <div class="hoRem"><b>🔔 Lembrete diário no Calendário</b><span class="metaNow">Cria um evento que se repete todo dia, com alarme, no app Calendário do celular. Nada roda em segundo plano; para parar, apague o evento.</span>
       <div class="metaRow" style="justify-content:center"><input type="time" id="ntTime" value="${esc(lsGet("ntTime") || "03:30")}" aria-label="Horário do lembrete"><button class="btn" id="ntIcs">📅 Baixar lembrete (.ics)</button></div>
       <span class="metaNow">Se o download não abrir aqui, use no iPhone o <a href="${this.GH}downloads/Lembrete_Modo_Noite_360X_0330.ics" target="_blank" rel="noopener">📎 lembrete pronto (03:30)</a>, no app do GitHub Pages.</span></div></div>`;
    const [e, tit, sec] = this.NT[N.i], dots = this.NT.map((x, i) => `<span class="${i < N.i ? "ok" : i === N.i ? "on" : ""}">${x[0]}</span>`).join("");
    let body = "";
    if (N.i === 0) body = `<div class="hoBreath"><div class="hoOrb" id="hoOrb"><span id="hoPh">${this.br ? "" : "Pronto"}</span><small id="hoCt"></small></div><div class="hoAnc" id="hoAnc">${esc(this.ANCORAS[this.dayIdx(this.ANCORAS.length)])}</div></div>
      <div class="metaRow" style="justify-content:center">${this.br ? `<button class="btn danger" id="hoBrStop">⏹️ Parar</button>` : `<button class="btn gold" id="ntBr">▶️ Respirar 9 ciclos (4-6)</button>`}</div>`;
    else if (N.i === 1) body = [["hz1", "🤝 Fui leal ao agir pelos outros hoje?"], ["hz2", "🫱 Fui digno de confiança com quem convivo?"], ["hz3", "📖 Pratiquei o que aprendi?"]].map(([k, l]) => `<label class="hoChk"><input type="checkbox" data-hz="${k}" ${L[k] ? "checked disabled" : ""}> ${l}</label>`).join("") + `<p class="metaNow">Analectos 1:4 — o exame diário de Zengzi. Sem culpa: só observar e ajustar amanhã.</p>`;
    else if (N.i === 2) { const c = this.msg || (this.msg = this.data.cards[this.dayIdx(this.data.cards.length)]); body = `<div class="mnCard hoCard"><div class="mcTop">${this.chip(c.tr)}<span class="pill">${esc(c.tema)}</span></div><div class="mnTit">${esc(c.q)}</div>${this.back(c)}</div>`; }
    else if (N.i === 3) body = `<div class="hoForm"><label>🙏 Três gratidões de hoje <textarea id="ntG" rows="3" placeholder="1.\n2.\n3.">${esc((L.hg || "").split("||")[0] || "")}</textarea></label>
      <label>🎯 Uma intenção para amanhã <input id="ntI" placeholder="Ex.: falar com calma no plantão" value="${esc((L.hg || "").split("||")[1] || "")}"></label></div><p class="metaNow">Fica guardado só no seu registro do dia.</p>`;
    else body = `<div class="hoBless">“Que o Senhor te abençoe e te guarde;<br>que faça resplandecer o seu rosto sobre ti;<br>que volte para ti o seu olhar e te dê a paz.”<small>Números 6:24-26 · paráfrase</small></div>
      <p class="metaNow" style="text-align:center">Solte o dia. O que ficou pendente espera por amanhã. 🌙</p>`;
    return `<div class="panel hoPanel hoNt"><div class="hoDots">${dots}</div><h2 style="margin:8px 0 4px">${e} ${tit}</h2>
      <div class="hoTimer"><i style="animation-duration:${sec}s" key="${N.i}-${N.k || 0}"></i></div>${body}
      <div class="metaRow" style="justify-content:space-between"><button class="btn" id="ntBack" ${N.i ? "" : "disabled"}>◀ Voltar</button>
      ${N.i < this.NT.length - 1 ? `<button class="btn gold" id="ntNext">Próximo ▶</button>` : `<button class="btn gold" id="ntEnd">✅ Concluir (+5 XP)</button>`}</div></div>`;
  },
  GH: "https://aldenirfilho.github.io/intensivahub/flashcards/",
  ics(hhmm) {
    const [h, mi] = String(hhmm || "03:30").split(":").map(Number), p = n => String(n).padStart(2, "0"), d = new Date(); d.setHours(h || 0, mi || 0, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1);
    const f = x => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`, now = new Date(), e = new Date(d.getTime() + 5 * 60000), url = this.GH + "#honra";
    const z = `${now.getUTCFullYear()}${p(now.getUTCMonth() + 1)}${p(now.getUTCDate())}T${p(now.getUTCHours())}${p(now.getUTCMinutes())}00Z`, q = t => t.replace(/([,;\\])/g, "\\$1");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CODICE 360X//Modo Noite//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:modo-noite-360x-${p(h)}${p(mi)}@codice360x`, `DTSTAMP:${z}`, `DTSTART:${f(d)}`, `DTEND:${f(e)}`, "RRULE:FREQ=DAILY",
      "SUMMARY:🌙 Modo Noite 360X · 5 min", `DESCRIPTION:${q("Respiração 4-6 → exame da noite → mensagem → gratidão → bênção. Abra: " + url)}`, `URL:${url}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:🌙 Hora do Modo Noite (5 min)", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n") + "\r\n";
  },
  ntSave() { const g = $("#ntG"), i = $("#ntI"); if (g || i) { const L = L0(); L.hg = (g ? g.value : "") + "||" + (i ? i.value : ""); saveLog(); } },
  bindNoite(host) {
    if (this.sub !== "noite") return;
    const go = $("#ntGo", host), nx = $("#ntNext", host), bk = $("#ntBack", host), en = $("#ntEnd", host), br = $("#ntBr", host);
    if (go) go.onclick = () => { this.nt = { i: 0, k: Date.now() }; this.render(); };
    const ic = $("#ntIcs", host), tm = $("#ntTime", host);
    if (tm) tm.onchange = () => lsSet("ntTime", tm.value);
    if (ic) ic.onclick = () => { const t = (tm && tm.value) || "03:30"; lsSet("ntTime", t); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([this.ics(t)], { type: "text/calendar" })); a.download = `Lembrete_Modo_Noite_360X_${t.replace(":", "")}.ics`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast("📅 Abra o arquivo e toque em “Adicionar ao Calendário”."); };
    if (br) br.onclick = () => this.brStart("calma", 9, () => { this.nt.i = 1; this.nt.k = Date.now(); this.render(); });
    if (nx) nx.onclick = () => { if (this.br) this.brStop(); this.ntSave(); this.nt.i++; this.nt.k = Date.now(); this.render(); };
    if (bk) bk.onclick = () => { if (this.br) this.brStop(); this.ntSave(); this.nt.i = Math.max(0, this.nt.i - 1); this.nt.k = Date.now(); this.render(); };
    if (en) en.onclick = () => { const L = L0(), first = !L.hn; L.hn = 1; if (first) addXP(5, "modo noite", "h"); saveLog(); this.nt = null; toast("🌙 Boa noite. Que a paz te acompanhe."); this.render(); };
  },
  key(e) {
    if ((this.sub !== "cards" && this.sub !== "mn") || this.mode !== "treino" || !this.cur) return;
    if (!this.shown) { if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); this.shown = true; this.render(); } else if (e.key === "d" || e.key === "D") { e.preventDefault(); this.hint = true; this.render(); } return; }
    const g = "123".indexOf(e.key); if (g >= 0) { e.preventDefault(); this.answer(g); }
  } };

/* ---------------- Jornada: conquistas, ranking semanal e painéis ---------------- */
const ACH_T = { medalha: "🏅 Medalhas", trofeu: "🏆 Troféus", titulo: "📜 Títulos", brasao: "🛡️ Brasões", honra: "🎖️ Honrarias" };
const ACH_BONUS = { medalha: 20, trofeu: 40, titulo: 50, brasao: 80, honra: 150 };
const XPSRC = { c: ["🎴 Flashcards", "#4dd4ff"], s: ["🧪 Simulados", "#ffc14d"], q: ["❓ Questões", "#5be38a"], r: ["📖 Leitura e comentários", "#b48cff"], m: ["💊 Micropartículas", "#ff8fb1"], n: ["🧠 Mnemônicos", "#7fd1b9"], h: ["🕊️ Honra", "#c9b6ff"], g: ["🧪 Gasometria", "#ff9d5c"], d: ["📆 Desafios", "#7fe0ff"], f: ["🎯 Confiança", "#ffd166"], o: ["⏳ Foco", "#9be7c4"], w: ["🌀 Espiral", "#3fd6e0"], a: ["🏆 Conquistas", "#e8c56a"], e: ["📕 Cadernos", "#e8a87c"] };
const isoWeek = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
/* ---------- 4.14.0: 📆 Desafios semanais (3 por semana, renovam na segunda-feira) ---------- */
const WC = {
  LV: { leve: ["🟢 Leve", 0.5, 0.6], padrao: ["🟡 Padrão", 1, 1], hard: ["🔴 Hardcore", 2, 1.8] },
  POOL: [   // [id, grupo, ícone, nome, alvo padrão, XP, métrica, descrição]
    ["cards", 0, "🎴", "Maratona da semana", 300, 80, w => w.cards, n => `Responder ${n.toLocaleString("pt-BR")} flashcards`],
    ["rev", 0, "🔁", "Guardião das revisões", 150, 80, w => w.rev, n => `Fazer ${n} revisões`],
    ["novos", 0, "🆕", "Desbravador", 70, 80, w => w.novos, n => `Estudar ${n} cards novos`],
    ["xp", 0, "⚡", "Semana de XP", 1500, 120, w => w.xp, n => `Somar ${n.toLocaleString("pt-BR")} XP na semana`],
    ["q", 1, "❓", "Questionador semanal", 60, 100, w => w.q, n => `Responder ${n} questões`],
    ["sim", 1, "🎯", "Bloco de elite", 2, 100, w => w.sim80, n => `Fechar ${n} bloco(s) de ≥ 10 questões com ≥ 80%`],
    ["gz", 1, "🧪", "Alquimista da semana", 15, 100, w => w.gN, n => `Resolver ${n} casos guiados de gasometria`],
    ["gzp", 1, "⭐", "Precisão ácido-base", 5, 100, w => w.gP, n => `Fechar ${n} casos de gasometria sem erro`],
    ["qc", 1, "📖", "Leitor de comentários", 30, 60, w => w.qc, n => `Ler ${n} comentários de questões`],
    ["dias", 2, "📆", "Presença", 5, 100, w => w.dias, n => `Estudar em ${n} dias da semana`],
    ["micro", 2, "💊", "Micro leitor", 20, 60, w => w.mN, n => `Ler ${n} micropartículas`],
    ["mn", 2, "🧠", "Treino de mnemônicos", 30, 60, w => w.nN, n => `Treinar ${n} mnemônicos`],
    ["honra", 2, "🕊️", "Fôlego e honra", 5, 60, w => w.hon, n => `Fazer ${n} práticas na aba Honra`],
    ["meta", 2, "🏹", "Juramento semanal", 4, 100, w => w.meta, n => `Cumprir a meta de novos em ${n} dias`]],
  lvl() { const w = S.logs._wl; return w && this.LV[w.lvl] ? w.lvl : (this.LV[lsGet("wcLvl")] ? lsGet("wcLvl") : "padrao"); },
  setLvl(l) { if (!this.LV[l]) return; S.logs._wl = { lvl: l, t: Date.now() }; lsSet("wcLvl", l); saveLog(); this.check(); },
  wk(t) { return isoWeek(t || Date.now()); },
  rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  pick(wk) { const r = this.rng(Math.round(wk / (7 * DAY)) * 7919 + 2028); return [0, 1, 2].map(g => { const l = this.POOL.filter(p => p[1] === g); return l[Math.floor(r() * l.length)]; }); },
  stats(wk) {
    const o = { cards: 0, rev: 0, novos: 0, xp: 0, q: 0, sim80: 0, gN: 0, gP: 0, qc: 0, dias: 0, mN: 0, nN: 0, hon: 0, meta: 0 }, nNew = S.settings.newPerDay || 0;
    for (const [d, l] of dayLogs()) {
      if (isoWeek(new Date(d + "T12:00").getTime()) !== wk) continue;
      o.cards += l.nAns || 0; o.rev += l.nRev || 0; o.novos += l.nNew || 0; o.xp += l.xp || 0; o.q += l.qN || 0; o.qc += l.qcN || 0; o.mN += l.mN || 0; o.nN += l.nN || 0;
      o.sim80 += (l.sims || []).filter(x => x.n >= 10 && x.ok / x.n >= 0.8).length; o.gN += l.gN || 0; o.gP += l.gP || 0;
      o.hon += (l.hN || 0) + (l.hb || 0) + (l.hn ? 1 : 0); if (nNew && (l.nNew || 0) >= nNew) o.meta++;
      if ((l.nAns || 0) + (l.qN || 0) + (l.mN || 0) + (l.nN || 0) + (l.hN || 0) + (l.hb || 0) + (l.gS || 0) + (l.gA || 0) + (l.sims || []).length > 0) o.dias++;
    }
    return o;
  },
  list(wk) {
    wk = wk || this.wk(); const [, k, kx] = this.LV[this.lvl()], st = this.stats(wk), D = (S.logs._wc || {})[wk] || {};
    return this.pick(wk).map(([id, , ic, nome, base, xp, fn, desc]) => {
      let alvo = Math.max(1, Math.round(base * k)); if (id === "dias" || id === "meta") alvo = Math.min(7, alvo);
      const v = fn(st); return { id, ic, nome, alvo, xp: Math.round(xp * kx), v, desc: desc(alvo), done: D[id] || 0 };
    });
  },
  check() {
    const wk = this.wk(), L = this.list(wk), W = (S.logs._wc = S.logs._wc || {}), D = (W[wk] = W[wk] || {}), novas = [];
    for (const c of L) if (!D[c.id] && c.v >= c.alvo) { D[c.id] = Date.now(); novas.push(c); }
    if (!novas.length) { if (!Object.keys(D).length) delete W[wk]; return false; }
    const perfeita = !D.all && L.every(c => D[c.id]); if (perfeita) D.all = Date.now();
    saveLog();
    for (const c of novas) addXP(c.xp, "desafio", "d");
    if (perfeita) addXP(100, "semana perfeita", "d");
    const c = novas[novas.length - 1];
    toast(perfeita ? "🏆 <b>Semana perfeita!</b> Os 3 desafios cumpridos · +100 XP" : `${c.ic} <b>Desafio cumprido!</b> ${esc(c.nome)} · +${c.xp} XP`, 4500);
    if (location.hash === "#jornada") JR.render();
    return true;
  },
  done() { let n = 0, all = 0; for (const D of Object.values(S.logs._wc || {})) { if (!D || typeof D !== "object") continue; n += Object.keys(D).filter(k => k !== "all").length; if (D.all) all++; } return { n, all }; },
  left() { const d = Math.ceil((this.wk() + 7 * DAY - Date.now()) / DAY); return d <= 1 ? "último dia" : `faltam ${d} dias`; },
  html() {
    const L = this.list(), lv = this.lvl(), T = this.done(), ok = L.filter(c => c.done).length;
    return `<div class="panel" id="wcPanel"><div class="wcHead"><h2 style="margin:0">📆 Desafios da semana <small style="color:var(--mut);font-weight:400">${ok}/3 · ${this.left()}</small></h2>
      <div class="wcLvl">${Object.entries(this.LV).map(([k, [n]]) => `<button class="btn sm ${k === lv ? "gold" : ""}" data-wcl="${k}">${n}</button>`).join("")}</div></div>
      <div class="wcGrid">${L.map(c => `<div class="wc ${c.done ? "on" : ""}"><b>${c.ic} ${esc(c.nome)}</b><small>${esc(c.desc)}</small><span class="xpTrack"><i style="width:${Math.min(100, Math.round(100 * c.v / c.alvo))}%"></i></span><small>${Math.min(c.v, c.alvo).toLocaleString("pt-BR")}/${c.alvo.toLocaleString("pt-BR")} · ${c.done ? "✅ cumprido" : `+${c.xp} XP`}</small></div>`).join("")}</div>
      <p class="metaNow">🔄 Renovam toda segunda-feira · fechar os 3 dá +100 XP (🏆 semana perfeita) · você já cumpriu <b>${T.n}</b> desafios e <b>${T.all}</b> semana(s) perfeita(s). O nível vale para a semana inteira e pode ser trocado quando quiser.</p></div>`;
  },
  mini() {
    const L = this.list(), ok = L.filter(c => c.done).length;
    return `<a href="#jornada" class="wcMini">📆 <b>Desafios da semana ${ok}/3</b> · ${L.map(c => `${c.done ? "✅" : c.ic} ${Math.min(c.v, c.alvo).toLocaleString("pt-BR")}/${c.alvo.toLocaleString("pt-BR")}`).join(" · ")} ›</a>`;
  },
  bind(host) { $$("[data-wcl]", host).forEach(b => b.onclick = () => { this.setLvl(b.dataset.wcl); if (location.hash === "#jornada") JR.render(); toast(`📆 Nível dos desafios: ${this.LV[b.dataset.wcl][0]}`); }); } };
function jStats() {
  const days = dayLogs().sort((a, b) => a[0].localeCompare(b[0])), act = l => (l.nAns || 0) + (l.qN || 0) + (l.mN || 0) + (l.nN || 0) + (l.hN || 0) + (l.hb || 0) + (l.hn || 0) + (l.gS || 0) + (l.gA || 0) + (l.foN || 0) + (l.sims || []).length > 0;
  const on = new Set(days.filter(([, l]) => act(l)).map(([d]) => d));
  let cur = 0; for (let i = on.has(today()) ? 0 : 1; on.has(dayKey(Date.now() - i * DAY)); i++) cur++;
  let max = 0, run = 0, prev = null, returns = 0, fenix = 0, sinceRet = -1;
  for (const d of [...on].sort()) { const t = new Date(d + "T12:00").getTime(), gap = prev ? Math.round((t - prev) / DAY) : 0; run = prev && gap === 1 ? run + 1 : 1; if (prev && gap >= 8) { returns++; sinceRet = 0; } if (sinceRet >= 0) { sinceRet = gap === 1 || sinceRet === 0 ? run : -1; if (sinceRet >= 7) { fenix++; sinceRet = -1; } } max = Math.max(max, run); prev = t; }
  const sims = days.flatMap(([, l]) => l.sims || []).filter(x => x.n >= 10).map(x => Math.round(100 * x.ok / x.n));
  const Q = S.logs._q || {}, qv = Object.values(Q), qOk = qv.filter(x => x[0]).length;
  const nNew = S.settings.newPerDay || 0, metaDays = days.filter(([, l]) => nNew && (l.nNew || 0) >= nNew).length;
  const wk = {}; for (const [d, l] of days) { const w = isoWeek(new Date(d + "T12:00").getTime()); wk[w] = (wk[w] || 0) + (l.xp || 0); }
  const xs = {}; for (const [, l] of days) for (const [k, v] of Object.entries(l.xs || {})) xs[k] = (xs[k] || 0) + v;
  // 📆 assiduidade: semanas seguidas, mês, fins de semana
  const wOn = [...new Set([...on].map(d => isoWeek(new Date(d + "T12:00").getTime())))].sort((a, b) => a - b);
  let wRun = 0, wMax = 0, wPrev = null; for (const w of wOn) { wRun = wPrev && Math.round((w - wPrev) / (7 * DAY)) === 1 ? wRun + 1 : 1; wMax = Math.max(wMax, wRun); wPrev = w; }
  const thisW = isoWeek(Date.now()), wCur = wOn.length && (wOn[wOn.length - 1] === thisW || wOn[wOn.length - 1] === thisW - 7 * DAY) ? wRun : 0;
  const byMonth = {}; for (const d of on) byMonth[d.slice(0, 7)] = (byMonth[d.slice(0, 7)] || 0) + 1;
  let fds = 0; for (const d of on) { const t = new Date(d + "T12:00"); if (t.getDay() === 6 && on.has(dayKey(t.getTime() + DAY))) fds++; }
  // 🎭 estilo: horário, ritmo, precisão, revisão, diversidade
  const hr = {}; for (const [, l] of days) for (const [h, n] of Object.entries(l.hr || {})) hr[h] = (hr[h] || 0) + n;
  const hsum = (a, b) => { let s = 0; for (let h = a; h <= b; h++) s += hr[h] || 0; return s; };
  const ans = days.map(([, l]) => l.nAns || 0), recent = days.filter(([d]) => d >= dayKey(Date.now() - 30 * DAY));
  const rA = recent.reduce((a, [, l]) => a + (l.nAns || 0), 0), rOk = recent.reduce((a, [, l]) => a + (l.nOk || 0), 0), rDays = recent.filter(([, l]) => act(l)).length;
  const rNew = recent.reduce((a, [, l]) => a + (l.nNew || 0), 0), rRev = recent.reduce((a, [, l]) => a + (l.nRev || 0), 0), rSrc = new Set(recent.flatMap(([, l]) => Object.keys(l.xs || {}).filter(k => k !== "a")));
  // 📚 categorias (pelas coleções ativas)
  const cat = {}, decks = new Set();
  for (const c of S.cards || []) { if (!c.official && c.origin !== "oficial" && !c.col) continue; const k = c.col || "temi", o = cat[k] = cat[k] || { tot: 0, st: 0, mat: 0 }; o.tot++; if (c.srs && c.srs.reps) { o.st++; decks.add(c.deck); if (c.srs.st === "review" && c.srs.ivl >= 21) o.mat++; } }
  const G = S.logs._g || {}, gv = Object.values(G), gq = Object.entries(Q).filter(([id]) => id.startsWith("QG")).map(([, v]) => v), qi = Object.entries(Q).filter(([id]) => /^Q[TR]\d+$/.test(id) && +id.slice(2) >= 901 && +id.slice(2) <= 1100).map(([, v]) => v), wcd = WC.done(), cfs = CF.stats(), fos = FO.stats();
  return { cur, max: Math.max(max, cur), xp: xpTotal(), lv: levelOf(xpTotal()).lv, sims, qAns: qv.length, qAcc: qv.length ? qOk / qv.length : 0, qc: Object.keys(S.logs._qc || {}).length,
    mic: Object.keys(S.logs._m || {}).length, mn: Object.values(S.logs._n || {}).filter(e => e && (e.s || 0) >= 2).length, nck: Object.values(S.logs._nc || {}).filter(e => e && e.c).length, hon: Object.values(S.logs._h || {}).filter(e => e && (e.s || 0) >= 2).length,
    hb: days.reduce((a, [, l]) => a + (l.hb || 0), 0), hbu: days.reduce((a, [, l]) => a + (l.hbu || 0) + (l.hf || 0), 0), hn: days.reduce((a, [, l]) => a + (l.hn ? 1 : 0), 0), cards: ans.reduce((a, b) => a + b, 0), metaDays, wk, xs, days,
    dias: on.size, wMax: Math.max(wMax, wCur), wCur, mesMax: Math.max(0, ...Object.values(byMonth)), mes: byMonth[today().slice(0, 7)] || 0, fds, returns, fenix,
    hr, coruja: hsum(0, 4), madrug: hsum(5, 7), noite: hsum(20, 23), maxDay: Math.max(0, ...ans), maxXP: Math.max(0, ...days.map(([, l]) => l.xp || 0)),
    perfDays: days.filter(([, l]) => (l.nAns || 0) >= 50 && l.nOk / l.nAns >= 0.95).length, maxRev: Math.max(0, ...days.map(([, l]) => l.nRev || 0)),
    balDays: days.filter(([, l]) => Object.keys(l.xs || {}).filter(k => k !== "a").length >= 4).length, gota: days.filter(([, l]) => (l.nAns || 0) >= 10 && (l.nAns || 0) <= 40).length,
    explor: decks.size, cat, rA, rOk, rDays, rNew, rRev, rSrc: rSrc.size,
    gN: gv.filter(e => e && e.n).length, gP: gv.filter(e => e && e.p).length, gA: days.reduce((a, [, l]) => a + (l.gA || 0), 0), gqA: gq.length, gqAcc: gq.length ? gq.filter(x => x[0]).length / gq.length : 0, qiA: qi.length, qiAcc: qi.length ? qi.filter(x => x[0]).length / qi.length : 0, wcN: wcd.n, wcAll: wcd.all, cfN: cfs.n, cf5: cfs.top, cfLow: cfs.low,
    spM: days.reduce((a, [, l]) => a + (l.spM || 0), 0), spC: days.reduce((a, [, l]) => a + (l.spC || 0), 0),   /* 🌀 Ciclo Espiral 360X (4.27.0) */
    foN: fos.n, foM: fos.min, foZ: fos.z25, foAvg: fos.l7 >= 7 ? Math.floor(fos.avg7) : 0, foDeg: fos.top, foRt: fos.rt, foRun: fos.maxRun,
    foAmb: fos.ss.filter(x => x.amb && x.cl).length, foN1: (n => Math.min(n.com ? n.com.n : 0, n.sem ? n.sem.n : 0))(AMB.n1()) };
}
const ACH_G = { prox: "⭐ Próximas", ass: "📆 Assiduidade", cat: "📚 Categorias", des: "🎯 Desempenho", est: "🎭 Estilo", tit: "📜 Títulos", hon: "🕊️ Honra", all: "🏅 Todas" };
const CATS = [["temi", "🏥", "Intensivista", "TEMI 2028"], ["cm", "🩺", "Clínico de Ouro", "R3 Clínica Médica"], ["ecg", "📈", "Leitor de Traçados", "Compêndio de ECG"], ["vmc", "🫁", "Domador do Ventilador", "Curvas de VM"], ["pocus", "🔊", "Vidente do Ultrassom", "POCUS na UTI"],
  ["gaso", "🧪", "Alquimista Ácido-Base", "Gasometria 360X"], ["ouro", "🧩", "Guardião dos Números", "Números de ouro"], ["ia360c", "✅", "Revisor 360X", "IAs 360X curados"], ["iac", "🧹", "Curador das IAs", "Outras IAs"], ["grok", "🤖", "Domador do Grok", "Grok revisado"], ["escr", "📜", "Guardião das Escrituras", "Escrituras & Axiomas 360X"]];
const ACH = { list: [],
  build() {
    const A = (id, tipo, ic, nome, desc, val, goal, grp) => this.list.push({ id, tipo, ic, nome, desc, val, goal, grp });
    [[3, "medalha", "🔥", "Chama Acesa"], [7, "medalha", "🕯️", "Vigília de 7 Dias"], [14, "trofeu", "⚔️", "Quinzena do Cavaleiro"], [30, "trofeu", "🏰", "Cerco de 30 Dias"], [60, "brasao", "🛡️", "Brasão da Constância"], [100, "brasao", "🐉", "Brasão do Dragão"], [180, "honra", "👑", "Honra da Perseverança"], [365, "honra", "🌟", "Honra ao Mérito Anual"]]
      .forEach(([n, t, ic, nm]) => A("st" + n, t, ic, nm, `Sequência de ${n} dias de estudo seguidos`, s => s.max, n, "ass"));
    const SIM = [[50, "medalha", "🥉", "Medalha de Bronze"], [60, "medalha", "🥈", "Medalha de Prata"], [70, "medalha", "🥇", "Medalha de Ouro"], [80, "trofeu", "🏆", "Troféu de Excelência"], [90, "brasao", "🛡️", "Brasão de Elite"], [100, "honra", "🎖️", "Honra ao Mérito"]];
    for (const [p, t, ic, nm] of SIM) [[1, "I"], [5, "II"], [20, "III"]].forEach(([k, r]) => A(`sim${p}_${k}`, t, ic, `${nm} ${r}`, `${k} simulado(s) ou bloco(s) de questões (≥ 10 itens) com nota ${p === 100 ? "de 100%" : "≥ " + p + "%"}`, s => s.sims.filter(x => x >= p).length, k, "des"));
    [[500, "Iniciado do Códice"], [1000, "Escriba"], [2500, "Bacharel das Runas"], [5000, "Mestre de Armas"], [10000, "Cavaleiro da Ordem"], [25000, "Comendador"], [50000, "Grão-Mestre do Códice"], [100000, "Lenda do TEMI"]]
      .forEach(([n, nm]) => A("xp" + n, "titulo", "📜", nm, `Acumular ${n.toLocaleString("pt-BR")} XP`, s => s.xp, n, "tit"));
    RANKS.forEach((r, i) => { if (i) A("rk" + i, "titulo", r.split(" ")[0], "Título: " + r.split(" ").slice(1).join(" "), `Alcançar o nível ${i * 5 + 1}`, s => s.lv, i * 5 + 1, "tit"); });
    [[10, "medalha"], [50, "medalha"], [100, "trofeu"], [200, "trofeu"], [400, "brasao"], [600, "honra"]].forEach(([n, t]) => A("qa" + n, t, "❓", `Questionador ${n}`, `Responder ${n} questões diferentes`, s => s.qAns, n, "cat"));
    A("acc70", "trofeu", "🎯", "Mira Certeira", "Acerto ≥ 70% com ≥ 50 questões", s => s.qAns >= 50 ? Math.round(100 * s.qAcc) : 0, 70, "des");
    A("acc80", "brasao", "🏹", "Arqueiro de Elite", "Acerto ≥ 80% com ≥ 100 questões", s => s.qAns >= 100 ? Math.round(100 * s.qAcc) : 0, 80, "des");
    A("acc90", "honra", "🦅", "Olho de Águia", "Acerto ≥ 90% com ≥ 200 questões", s => s.qAns >= 200 ? Math.round(100 * s.qAcc) : 0, 90, "des");
    [[10, "medalha"], [50, "medalha"], [100, "trofeu"], [200, "brasao"], [400, "honra"]].forEach(([n, t]) => A("qc" + n, t, "📖", `Leitor de Comentários ${n}`, `Marcar ☑️ ${n} comentários de questões como lidos`, s => s.qc, n, "cat"));
    [[10, "medalha"], [50, "trofeu"], [100, "brasao"], [200, "honra"], [400, "honra"], [600, "honra"]].forEach(([n, t]) => A("mc" + n, t, "💊", `Alquimista ${n}`, `Ler ${n} micropartículas (☑️)`, s => s.mic, n, "cat"));
    [[10, "medalha"], [50, "trofeu"], [150, "brasao"], [300, "honra"], [500, "honra"], [800, "honra"], [1000, "honra"]].forEach(([n, t]) => A("mn" + n, t, "🧠", `Mnemonista ${n}`, `Dominar ${n} mnemônicos (2 acertos seguidos no treino)`, s => s.mn, n, "cat"));
    [[25, "medalha"], [100, "trofeu"], [300, "brasao"], [700, "honra"], [1100, "honra"]].forEach(([n, t]) => A("nck" + n, t, "☑️", `Checklista ${n}`, `Checar todos os itens de ${n} mnemônicos (modo ☑️ Checklist)`, s => s.nck, n, "cat"));   /* ☑️ 4.26.0 */
    [[10, "medalha"], [50, "trofeu"], [150, "brasao"], [300, "honra"], [500, "honra"]].forEach(([n, t]) => A("ho" + n, t, "🕊️", `Peregrino da Honra ${n}`, `Dominar ${n} cards ou mnemônicos da aba 🕊️ Honra`, s => s.hon, n, "hon"));
    [[5, "medalha"], [30, "trofeu"], [100, "brasao"]].forEach(([n, t]) => A("hb" + n, t, "🌬️", `Fôlego Sereno ${n}`, `Concluir ${n} respirações guiadas na aba 🕊️ Honra`, s => s.hb, n, "hon"));
    [[1, "medalha"], [7, "trofeu"], [30, "brasao"], [100, "honra"]].forEach(([n, t]) => A("hn" + n, t, "🌙", `Vigília Serena ${n}`, `Concluir o Modo Noite em ${n} noite(s)`, s => s.hn, n, "hon"));
    [[5, "medalha"], [25, "trofeu"], [100, "brasao"]].forEach(([n, t]) => A("hu" + n, t, "🧭", `Bússola de Ouro ${n}`, `Usar ${n} bússolas ou filtros de decisão`, s => s.hbu, n, "hon"));
    [[100, "medalha"], [500, "medalha"], [1000, "trofeu"], [2500, "trofeu"], [5000, "brasao"], [10000, "honra"]].forEach(([n, t]) => A("cd" + n, t, "🎴", `Guardião de ${n.toLocaleString("pt-BR")} cards`, `Responder ${n.toLocaleString("pt-BR")} flashcards`, s => s.cards, n, "cat"));
    [[1, "medalha"], [7, "trofeu"], [30, "brasao"], [100, "honra"]].forEach(([n, t]) => A("mt" + n, t, "🎯", `Juramento Cumprido ${n}`, `Cumprir a meta diária de novos em ${n} dia(s)`, s => s.metaDays, n, "des"));
    A("wkrec", "trofeu", "📈", "Semana Recorde", "Superar sua melhor semana anterior (≥ 500 XP)", s => { const w = Object.entries(s.wk).sort((a, b) => a[0] - b[0]); if (w.length < 2) return 0; const last = w[w.length - 1][1], best = Math.max(...w.slice(0, -1).map(x => x[1])); return last >= 500 && last > best ? 1 : 0; }, 1, "des");
    /* ---------- 4.13.0: 📆 assiduidade ---------- */
    [[10, "medalha", "📅", "Dez Dias de Estrada"], [30, "medalha", "🗓️", "Mês de Presença"], [60, "trofeu", "🏛️", "Coluna do Templo"], [100, "brasao", "💯", "Centurião"], [200, "honra", "⛰️", "Montanha Movida"], [365, "honra", "🌍", "Volta ao Sol"]]
      .forEach(([n, t, ic, nm]) => A("dias" + n, t, ic, nm, `Estudar em ${n} dias diferentes (não precisam ser seguidos)`, s => s.dias, n, "ass"));
    [[4, "medalha", "🧱", "Quatro Semanas Firmes"], [12, "trofeu", "🏗️", "Trimestre Sem Falhas"], [26, "brasao", "🏯", "Semestre de Ferro"], [52, "honra", "🗿", "Ano Inquebrável"]]
      .forEach(([n, t, ic, nm]) => A("sem" + n, t, ic, nm, `Estudar em ${n} semanas seguidas (pelo menos 1 dia por semana)`, s => s.wMax, n, "ass"));
    A("mes20", "trofeu", "🌕", "Lua Cheia", "Estudar em 20 dias do mesmo mês", s => s.mesMax, 20, "ass");
    A("mes28", "brasao", "🌝", "Mês Completo", "Estudar em 28 dias do mesmo mês", s => s.mesMax, 28, "ass");
    [[4, "medalha"], [12, "trofeu"], [26, "brasao"]].forEach(([n, t]) => A("fds" + n, t, "🛡️", `Guardião do Fim de Semana ${n}`, `Estudar sábado E domingo em ${n} fins de semana`, s => s.fds, n, "ass"));
    A("ret1", "medalha", "🚪", "Retorno do Herói", "Voltar a estudar depois de uma pausa de 7+ dias (recomeçar também é vitória)", s => s.returns, 1, "ass");
    A("fenix", "trofeu", "🐦‍🔥", "Fênix", "Depois de uma pausa de 7+ dias, emendar 7 dias seguidos de estudo", s => s.fenix, 1, "ass");
    /* ---------- 4.13.0: 📚 categorias de estudo (por coleção ativa) ---------- */
    const TIER = [[10, "medalha", "🥉", "Aprendiz"], [25, "trofeu", "🥈", "Escudeiro"], [50, "brasao", "🥇", "Cavaleiro"], [100, "titulo", "👑", "Mestre"]];
    for (const [col, ic, nm, lbl] of CATS) for (const [p, t, mi, tn] of TIER)
      A(`cat_${col}_${p}`, t, p === 100 ? ic : mi, `${ic} ${nm} · ${tn}`, `Estudar ${p}% dos cards da coleção ${ic} ${lbl} (cada card respondido ao menos 1 vez)`, s => { const c = s.cat[col]; return c && c.tot ? Math.floor(100 * c.st / c.tot) : 0; }, p, p === 100 ? "tit" : "cat");
    for (const [col, ic, nm, lbl] of CATS.slice(0, 6)) A(`mat_${col}`, "honra", "🌳", `${ic} Raízes Profundas · ${nm}`, `Ter 50% dos cards de ${ic} ${lbl} maduros (intervalo ≥ 21 dias)`, s => { const c = s.cat[col]; return c && c.tot ? Math.floor(100 * c.mat / c.tot) : 0; }, 50, "cat");
    /* ---------- 4.13.0: 🧪 gasometria ---------- */
    [[5, "medalha"], [25, "trofeu"], [100, "brasao"], [235, "honra"]].forEach(([n, t]) => A("gz" + n, t, "🧪", `Decifrador de Gasometrias ${n}`, `Resolver ${n} casos guiados na aba 🧪 Gaso`, s => s.gN, n, "cat"));
    [[10, "trofeu"], [50, "brasao"], [150, "honra"]].forEach(([n, t]) => A("gzp" + n, t, "⭐", `Leitura Perfeita ${n}`, `Resolver ${n} casos guiados sem errar nenhuma etapa`, s => s.gP, n, "des"));
    [[5, "medalha"], [25, "trofeu"]].forEach(([n, t]) => A("gza" + n, t, "🧮", `Analista de Beira-Leito ${n}`, `Usar ${n} vezes o analisador passo a passo`, s => s.gA, n, "cat"));
    [[25, "medalha"], [100, "trofeu"], [145, "brasao"]].forEach(([n, t]) => A("gzq" + n, t, "❓", `Questões de Gasometria ${n}`, `Responder ${n} questões da divisão 🧪 Gasometria`, s => s.gqA, n, "cat"));
    A("gz328", "honra", "🏺", "Mestre dos 328 Casos", "Resolver todos os 328 casos guiados da aba 🧪 Gaso", s => s.gN, 328, "tit");
    /* ---------- 4.14.0: 📆 desafios semanais ---------- */
    [[1, "medalha", "📆", "Primeiro Desafio"], [10, "trofeu", "🗡️", "Desafiante"], [30, "brasao", "🛡️", "Veterano dos Desafios"], [100, "honra", "👑", "Senhor dos Desafios"]]
      .forEach(([n, t, ic, nm]) => A("wc" + n, t, ic, nm, `Cumprir ${n} desafio(s) semanal(is)`, s => s.wcN, n, "ass"));
    [[1, "trofeu", "🏆", "Semana Perfeita"], [4, "brasao", "🌟", "Mês de Ouro"], [12, "honra", "🐉", "Trimestre Lendário"]]
      .forEach(([n, t, ic, nm]) => A("wcp" + n, t, ic, nm, `Cumprir os 3 desafios em ${n} semana(s)`, s => s.wcAll, n, "des"));
    A("gzq80", "titulo", "⚗️", "Senhor das Gasometrias", "Acerto ≥ 80% com ≥ 50 questões de gasometria", s => s.gqA >= 50 ? Math.round(100 * s.gqAcc) : 0, 80, "tit");
    /* ---------- 4.15.0: 🎯 confiança no domínio ---------- */
    [[10, "medalha", "🎯", "Primeira Autoavaliação"], [100, "medalha", "🪞", "Espelho Honesto"], [500, "trofeu", "🧭", "Bússola Interior"], [2000, "brasao", "🔭", "Autoconhecimento"], [5000, "honra", "🌌", "Oráculo de Si Mesmo"]]
      .forEach(([n, t, ic, nm]) => A("cf" + n, t, ic, nm, `Marcar a confiança 🎯 (1–5) em ${n.toLocaleString("pt-BR")} itens diferentes`, s => s.cfN, n, "est"));
    [[50, "medalha"], [250, "trofeu"], [1000, "brasao"], [3000, "honra"]].forEach(([n, t]) => A("cf5_" + n, t, "💎", `Domínio Pleno ${n.toLocaleString("pt-BR")}`, `Ter ${n.toLocaleString("pt-BR")} itens com confiança 💎 5 (domino)`, s => s.cf5, n, "des"));
    [[25, "medalha"], [100, "trofeu"]].forEach(([n, t]) => A("cfh" + n, t, "🦁", `Coragem de Admitir ${n}`, `Marcar com honestidade ${n} itens como 🔴 1 ou 🟠 2 — saber o que ainda não sabe é o 1º passo`, s => s.cfLow, n, "est"));
    /* ---------- 4.22.0: ⏳ Foco 360X ---------- */
    /* ---------- 4.27.0: 🌀 Ciclo Espiral 360X ---------- */
    [[1, "medalha", "🌀", "Primeira Volta"], [10, "trofeu", "🌪️", "Dez Voltas na Espiral"], [50, "brasao", "🐚", "Concha de Fibonacci"], [100, "honra", "🌌", "Galáxia Espiral"]]
      .forEach(([n, t, ic, nm]) => A("spc" + n, t, ic, nm, `Completar ${n} ${n > 1 ? "ciclos" : "ciclo"} da 🌀 Espiral 360X`, s => s.spC, n, "ass"));
    [[10, "medalha"], [50, "trofeu"], [200, "brasao"], [1000, "honra"]].forEach(([n, t]) => A("sph" + n, t, "⏱️", `Horas na Espiral ${n}`, `Somar ${n.toLocaleString("pt-BR")} horas cronometradas na 🌀 Espiral 360X`, s => Math.floor(s.spM / 60), n, "est"));
    A("fo1", "medalha", "⏳", "Primeira Âncora", "Concluir 1 bloco na aba ⏳ Foco", s => s.foN, 1, "est");
    [[60, "medalha", "🕐", "Hora Focada"], [300, "trofeu", "🗡️", "Cinco Horas de Lâmina"], [1500, "brasao", "🧘", "Monge do Foco"], [6000, "honra", "🦉", "Mestre da Atenção"]]
      .forEach(([n, t, ic, nm]) => A("fom" + n, t, ic, nm, `Somar ${n.toLocaleString("pt-BR")} minutos no tema em blocos de foco`, s => s.foM, n, "est"));
    [[1, "trofeu", "🎯", "Zona 25"], [10, "brasao", "🛡️", "Guardião dos 25"], [50, "honra", "👑", "Senhor dos 25"]]
      .forEach(([n, t, ic, nm]) => A("foz" + n, t, ic, nm, `Fechar ${n} sessão(ões) limpa(s) de 25 min ou mais`, s => s.foZ, n, "des"));
    A("foavg25", "titulo", "🏹", "Foco Pleno 25", "Média de 25 min no tema nas últimas 7 sessões de foco", s => s.foAvg, 25, "tit");
    A("fodeg25", "titulo", "🪜", "Escalador da Atenção", "Chegar ao último degrau da escada do foco (25 min)", s => s.foDeg, 25, "tit");
    [[25, "medalha"], [100, "trofeu"], [400, "brasao"]].forEach(([n, t]) => A("fort" + n, t, "🔁", `Arte de Voltar ${n}`, `Perceber a divagação e voltar ao tema ${n} vezes (😵 voltei ou 🧭 checagem)`, s => s.foRt, n, "est"));
    [[3, "medalha", "🔥", "Três Dias de Foco"], [7, "trofeu", "📿", "Semana Focada"], [30, "brasao", "🏯", "Mês de Atenção"]]
      .forEach(([n, t, ic, nm]) => A("fod" + n, t, ic, nm, `Fazer ao menos 1 bloco de foco em ${n} dias seguidos`, s => s.foRun, n, "ass"));
    /* ---------- 4.23.0: 🎧 som de estudo ---------- */
    A("foamb5", "medalha", "🎧", "Trilha do Foco", "Fechar 5 blocos limpos com som de fundo", s => s.foAmb, 5, "est");
    A("fon1", "trofeu", "🔬", "Cientista de Si", "Fazer 3 blocos com som e 3 sem som (libera a comparação N-de-1 na aba 🎧 Sons)", s => s.foN1, 3, "des");
    /* ---------- 4.24.0: 🖼️ questões ilustradas (QT/QR 901–1100) ---------- */
    [[25, "medalha", "👁️", "Olho Clínico I"], [100, "trofeu", "🔎", "Olho Clínico II"], [200, "brasao", "🩻", "Olho Clínico III"], [400, "honra", "🔭", "Vidente das Imagens"]]
      .forEach(([n, t, ic, nm]) => A("qi" + n, t, ic, nm, `Responder ${n} questões ilustradas diferentes (🖼️ ECG, monitor, RX, TC, lâmina, POCUS, gráficos)`, s => s.qiA, n, "cat"));
    /* ---------- 4.25.0: 📕🗒️💉 cadernos ---------- */
    [[10, "medalha", "📕", "Escriba dos Erros I"], [50, "trofeu", "📕", "Escriba dos Erros II"], [200, "brasao", "📚", "Arquivista dos Erros"]].forEach(([n, t, ic, nm]) => A("ce" + n, t, ic, nm, `Ter ${n} itens no 📕 Caderno de Erros (ativos + dominados)`, () => CAD.st().ceA, n, "cat"));
    [[10, "medalha", "✅", "Erro Vencido I"], [50, "trofeu", "🗡️", "Erro Vencido II"], [150, "brasao", "🐉", "Matador de Erros"]].forEach(([n, t, ic, nm]) => A("ced" + n, t, ic, nm, `Dominar ${n} itens do 📕 Caderno de Erros`, () => CAD.st().ceD, n, "des"));
    [[10, "medalha", "🗒️", "Memória Externa I"], [50, "trofeu", "🗒️", "Memória Externa II"]].forEach(([n, t, ic, nm]) => A("nb" + n, t, ic, nm, `Escrever ${n} notas no 🗒️ Caderno de Notas`, () => CAD.st().nbN, n, "est"));
    [[30, "medalha", "🔔", "Lembrei!"], [200, "trofeu", "🔔", "Guardião dos Detalhes"]].forEach(([n, t, ic, nm]) => A("nbr" + n, t, ic, nm, `Relembrar ${n} vezes as notas com 🔔`, () => CAD.st().nbR, n, "ass"));
    [[25, "medalha", "💉", "Prescritor Aprendiz"], [100, "trofeu", "💉", "Prescritor Cavaleiro"], [250, "brasao", "⚕️", "Prescritor Mestre"]].forEach(([n, t, ic, nm]) => A("px" + n, t, ic, nm, `Estudar ${n} modelos do 💉 Caderno de Prescrições`, () => CAD.st().pxV, n, "cat"));
    A("px500", "titulo", "℞", "Senhor das Prescrições", "Estudar os 500 modelos do 💉 Caderno de Prescrições", () => CAD.st().pxV, 500, "tit");
    A("qi80", "titulo", "🩻", "Leitor de Imagens", "Acerto ≥ 80% com ≥ 100 questões ilustradas", s => s.qiA >= 100 ? Math.round(100 * s.qiAcc) : 0, 80, "tit");
    /* ---------- 4.13.0: 🎭 estilo de comportamento ---------- */
    [[100, "medalha"], [500, "trofeu"]].forEach(([n, t]) => A("coruja" + n, t, "🦉", `Coruja do Plantão ${n}`, `Responder ${n} itens entre 0h e 4h59 (madrugada de plantão)`, s => s.coruja, n, "est"));
    [[100, "medalha"], [500, "trofeu"]].forEach(([n, t]) => A("madr" + n, t, "🌅", `Madrugador ${n}`, `Responder ${n} itens entre 5h e 7h59`, s => s.madrug, n, "est"));
    A("noite300", "medalha", "🌙", "Estudante da Lua", "Responder 300 itens entre 20h e 23h59", s => s.noite, 300, "est");
    [[200, "medalha", "🏃", "Maratonista"], [500, "trofeu", "🏃‍♂️", "Ultramaratonista"], [1000, "brasao", "🦾", "Titã do Códice"]].forEach(([n, t, ic, nm]) => A("mara" + n, t, ic, nm, `Responder ${n} flashcards em um único dia`, s => s.maxDay, n, "est"));
    [[1000, "trofeu", "⚡", "Dia Épico"], [2500, "brasao", "🌋", "Dia Lendário"]].forEach(([n, t, ic, nm]) => A("dxp" + n, t, ic, nm, `Fazer ${n.toLocaleString("pt-BR")} XP em um único dia`, s => s.maxXP, n, "est"));
    [[1, "medalha"], [10, "trofeu"], [30, "brasao"]].forEach(([n, t]) => A("perf" + n, t, "💎", `Precisão Cirúrgica ${n}`, `Dias com ≥ 50 respostas e ≥ 95% de acerto: ${n}`, s => s.perfDays, n, "est"));
    [[100, "medalha", "🛡️", "Guardião da Memória"], [300, "trofeu", "🏰", "Fortaleza das Revisões"]].forEach(([n, t, ic, nm]) => A("rev" + n, t, ic, nm, `Fazer ${n} revisões em um único dia`, s => s.maxRev, n, "est"));
    [[25, "medalha"], [75, "trofeu"], [150, "brasao"]].forEach(([n, t]) => A("expl" + n, t, "🧭", `Explorador ${n}`, `Estudar cards de ${n} baralhos diferentes`, s => s.explor, n, "est"));
    [[5, "medalha"], [20, "trofeu"]].forEach(([n, t]) => A("bal" + n, t, "⚖️", `Polímata ${n}`, `Dias em que você ganhou XP em 4+ áreas diferentes: ${n}`, s => s.balDays, n, "est"));
    [[20, "medalha"], [60, "trofeu"]].forEach(([n, t]) => A("gota" + n, t, "💧", `Gota que Fura a Pedra ${n}`, `Dias com uma dose curta e constante (10 a 40 flashcards): ${n}`, s => s.gota, n, "est"));
  },
  got() { return (S.logs._a = S.logs._a || {}); },
  check() {
    if (!this.list.length) this.build();
    WC.check();
    const st = jStats(), G = this.got(), novas = [];
    for (const a of this.list) if (!G[a.id] && a.val(st) >= a.goal) { G[a.id] = Date.now(); novas.push(a); }
    if (!novas.length) return;
    saveLog();
    for (const a of novas) addXP(ACH_BONUS[a.tipo], "conquista", "a");
    const a = novas[novas.length - 1];
    toast(`${a.ic} <b>Nova conquista!</b> ${esc(a.nome)}${novas.length > 1 ? ` (+${novas.length - 1})` : ""} · ${ACH_T[a.tipo]}`, 4500);
    if (location.hash === "#jornada") JR.render();
  } };
function styleOf(st) {   // 🎭 perfil de estilo (últimos 30 dias) — sempre em tom positivo
  const tot = Object.values(st.hr).reduce((a, b) => a + b, 0), fx = [[0, 5, "🦉 Coruja da madrugada"], [6, 11, "🌅 Matinal"], [12, 17, "☀️ Vespertino"], [18, 23, "🌙 Noturno"]];
  let hora = "⏳ horário em medição", best = 0;
  if (tot >= 20) for (const [a, b, n] of fx) { let s = 0; for (let h = a; h <= b; h++) s += st.hr[h] || 0; if (s > best) { best = s; hora = n; } }
  const med = st.rDays ? Math.round(st.rA / st.rDays) : 0, acc = st.rA ? Math.round(100 * st.rOk / st.rA) : 0;
  const ritmo = !st.rDays ? "🌱 começando" : med < 30 ? "💧 Gota constante" : med <= 120 ? "⚙️ Ritmo firme" : "🏃 Maratonista";
  const prec = !st.rA ? "—" : acc >= 90 ? "🎯 Cirúrgico" : acc >= 75 ? "🧱 Consistente" : "🔁 Aprende errando (ótimo para fixar)";
  const foco = st.rNew + st.rRev < 20 ? "—" : st.rRev >= 3 * Math.max(1, st.rNew) ? "🛡️ Guardião da memória (revisões)" : st.rNew >= st.rRev ? "🧭 Desbravador (conteúdo novo)" : "⚖️ Equilibrado (novos + revisões)";
  const div = st.rSrc >= 5 ? "📚 Polímata (5+ áreas)" : st.rSrc >= 3 ? "🧩 Versátil (3–4 áreas)" : "🎯 Focado (1–2 áreas)";
  return { hora, ritmo, prec, foco, div, med, acc, dias: st.rDays };
}
const JR = { grp: lsGet("jrGrp") || "prox",
  async render() { await QZ.load();
    if (!ACH.list.length) ACH.build();
    const st = jStats(), G = ACH.got(), L = levelOf(st.xp), now = Date.now(), wNow = isoWeek(now);
    const d14 = []; for (let i = 13; i >= 0; i--) d14.push(dayKey(now - i * DAY));
    const xp14 = d14.map(d => (S.logs[d] || {}).xp || 0), W = []; for (let i = 11; i >= 0; i--) W.push(isoWeek(now - i * 7 * DAY));
    const wv = W.map(w => st.wk[w] || 0), lab = t => { const d = new Date(+t); return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0"); };
    const rank = Object.entries(st.wk).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), pos = rank.findIndex(([w]) => +w === wNow) + 1;
    const src = Object.entries(XPSRC).map(([k, [n, c]]) => ({ n, c, v: st.xs[k] || 0 })), tot = Object.values(st.xs).reduce((a, b) => a + b, 0) || 1;
    const nGot = ACH.list.filter(a => G[a.id]).length, prog = a => Math.min(1, a.val(st) / a.goal);
    const card = a => { const v = Math.min(a.goal, a.val(st)), ok = G[a.id]; return `<div class="ach ${ok ? "on" : ""}" title="${esc(a.desc)}"><div class="achIc">${ok ? a.ic : "🔒"}</div><div class="achTx"><b>${esc(a.nome)}</b><small>${esc(a.desc)}</small>${ok ? `<small class="achD">✅ ${new Date(G[a.id]).toLocaleDateString("pt-BR")} · ${ACH_T[a.tipo].split(" ")[0]} +${ACH_BONUS[a.tipo]} XP</small>` : `<span class="xpTrack"><i style="width:${Math.round(100 * v / a.goal)}%"></i></span><small>${typeof v === "number" ? v.toLocaleString("pt-BR") : v}/${a.goal.toLocaleString("pt-BR")}</small>`}</div></div>`; };
    const titles = ACH.list.filter(a => G[a.id] && (a.tipo === "titulo" || a.tipo === "honra")).sort((a, b) => G[b.id] - G[a.id]);
    const tt = (S.logs._tt && S.logs._tt.id) || "", tAt = titles.find(a => a.id === tt) || titles[0];
    let shown;
    if (this.grp === "prox") { const pend = ACH.list.filter(a => !G[a.id]).sort((a, b) => prog(b) - prog(a)).slice(0, 12), rec = ACH.list.filter(a => G[a.id]).sort((a, b) => G[b.id] - G[a.id]).slice(0, 6); shown = `<h3 class="achH">🔜 Mais perto de desbloquear</h3><div class="achGrid">${pend.map(card).join("")}</div>${rec.length ? `<h3 class="achH">🆕 Conquistas recentes</h3><div class="achGrid">${rec.map(card).join("")}</div>` : ""}`; }
    else { const lst = ACH.list.filter(a => this.grp === "all" || a.grp === this.grp); shown = Object.entries(ACH_T).map(([t, n]) => { const l = lst.filter(a => a.tipo === t); return l.length ? `<h3 class="achH">${n} <small>(${l.filter(a => G[a.id]).length}/${l.length})</small></h3><div class="achGrid">${l.sort((a, b) => (!!G[b.id]) - (!!G[a.id]) || prog(b) - prog(a)).map(card).join("")}</div>` : ""; }).join(""); }
    const sty = styleOf(st), cats = CATS.filter(([c]) => st.cat[c] && st.cat[c].tot);
    $("#jrHost").innerHTML = `
     <div class="panel jrHead"><div class="jrBig">${L.rank.split(" ")[0]}</div><div class="grow"><h2 style="margin:0">${L.rank} · Nível ${L.lv}</h2>
      ${tAt ? `<div class="jrTitle">🏷️ <b>${esc(tAt.nome)}</b>${titles.length > 1 ? ` <select id="jrTit" aria-label="Escolher título">${titles.map(a => `<option value="${a.id}" ${a === tAt ? "selected" : ""}>${esc(a.nome)}</option>`).join("")}</select>` : ""}</div>` : `<div class="jrTitle">🏷️ <small>Conquiste um 📜 título ou 🎖️ honraria para exibir aqui.</small></div>`}
      <span class="xpTrack" style="height:9px;margin:6px 0"><i style="width:${Math.round(100 * L.cur / L.need)}%"></i></span>
      <small style="color:var(--mut)">${st.xp.toLocaleString("pt-BR")} XP · faltam ${L.need - L.cur} para o nível ${L.lv + 1}</small></div></div>
     <div class="stats"><div class="stat"><b style="color:#ff8f5a">🔥 ${st.cur}</b><span>dias seguidos (recorde ${st.max})</span></div><div class="stat"><b class="n">${((S.logs[today()] || {}).xp || 0)}</b><span>XP hoje</span></div>
      <div class="stat"><b class="rv">${(st.wk[wNow] || 0).toLocaleString("pt-BR")}</b><span>XP nesta semana${pos ? ` · ${pos}º lugar` : ""}</span></div><div class="stat"><b style="color:var(--gold2)">${nGot}/${ACH.list.length}</b><span>conquistas</span></div>
      <div class="stat"><b>📆 ${st.dias}</b><span>dias de estudo · ${st.wCur} sem. seguidas</span></div><div class="stat"><b>🗓️ ${st.mes}</b><span>dias neste mês (recorde ${st.mesMax})</span></div></div>
     ${WC.html()}
     <div class="panel"><h2 style="margin-top:0">🎭 Seu estilo de estudo <small style="color:var(--mut);font-weight:400">(últimos 30 dias)</small></h2>
      <div class="styleChips"><span>${sty.hora}</span><span>${sty.ritmo}${sty.med ? ` · ${sty.med}/dia` : ""}</span><span>${sty.prec}${sty.acc ? ` · ${sty.acc}%` : ""}</span><span>${sty.foco}</span><span>${sty.div}</span></div>
      <p class="metaNow">Não existe estilo certo: o que importa é a constância. Os troféus 🎭 de estilo premiam o seu jeito de estudar — coruja de plantão, madrugador, maratonista ou gota constante.</p></div>
     ${cats.length ? `<div class="panel"><h2 style="margin-top:0">📚 Domínio por categoria</h2><div class="catGrid">${cats.map(([c, ic, nm, lbl]) => { const o = st.cat[c], p = Math.floor(100 * o.st / o.tot), tier = p >= 100 ? "👑 Mestre" : p >= 50 ? "🥇 Cavaleiro" : p >= 25 ? "🥈 Escudeiro" : p >= 10 ? "🥉 Aprendiz" : "🔒 a caminho"; return `<div class="catRow"><b>${ic} ${nm}</b> <small>${lbl}</small><span class="xpTrack"><i style="width:${p}%"></i></span><small>${p}% estudado · ${o.mat.toLocaleString("pt-BR")} maduros · ${tier}</small></div>`; }).join("")}</div></div>` : ""}
     ${CF.html()}
     <div class="panel"><h2 style="margin-top:0">📊 Painel de produtividade (XP)</h2><div class="charts">
      <div class="chart"><h3>📅 XP por dia (14 dias)</h3>${barSVG(xp14, d14.map(d => d.slice(8) + "/" + d.slice(5, 7)), ["#e8c56a"])}</div>
      <div class="chart"><h3>🗓️ XP por semana (12 semanas)</h3>${barSVG(wv, W.map(lab), W.map(w => w === wNow ? "#4dd4ff" : "#e8c56a"))}</div>
      <div class="chart" style="grid-column:1/-1"><h3>🧭 De onde vem seu XP</h3>${stackSVG(src.map(x => ({ n: x.n, v: x.v, c: x.c })))}
       <div class="legend">${src.map(x => `<span><i style="background:${x.c}"></i>${x.n}: <b>${x.v.toLocaleString("pt-BR")}</b> (${Math.round(100 * x.v / tot)}%)</span>`).join("")}</div></div></div></div>
     ${DOM.html()}
     <div class="panel"><h2 style="margin-top:0">🏟️ Ranking semanal de XP</h2><p class="metaNow">Suas semanas competem entre si: supere seu próprio recorde. 🥇🥈🥉</p>
      <table class="t jrRank"><tr><th>#</th><th>Semana</th><th>XP</th></tr>${rank.slice(0, 10).map(([w, v], i) => `<tr class="${+w === wNow ? "me" : ""}"><td>${["🥇", "🥈", "🥉"][i] || i + 1 + "º"}</td><td>${lab(w)}${+w === wNow ? " · esta semana" : ""}</td><td><b>${v.toLocaleString("pt-BR")}</b></td></tr>`).join("") || `<tr><td colspan=3>Estude para abrir o ranking.</td></tr>`}</table></div>
     <div class="panel"><h2 style="margin-top:0">🏰 Salão de troféus · Temporada I</h2>
      <div class="achSum">${Object.entries(ACH_T).map(([t, n]) => `<span>${n}: <b>${ACH.list.filter(a => a.tipo === t && G[a.id]).length}/${ACH.list.filter(a => a.tipo === t).length}</b></span>`).join("")}</div>
      <div class="jrChips">${Object.entries(ACH_G).map(([k, n]) => `<button class="btn sm ${k === this.grp ? "gold" : ""}" data-jrg="${k}">${n}${k !== "prox" && k !== "all" ? ` <small>${ACH.list.filter(a => a.grp === k && G[a.id]).length}/${ACH.list.filter(a => a.grp === k).length}</small>` : ""}</button>`).join("")}</div>
      ${shown}
      <p class="metaNow">✨ Bônus por conquista: medalha +20, troféu +40, título +50, brasão +80, honraria +150 XP. Categorias contam os cards das coleções ativas em ⚙️ Ajustes.</p></div>`;
    $$("#jrHost [data-jrg]").forEach(b => b.onclick = () => { this.grp = b.dataset.jrg; lsSet("jrGrp", this.grp); this.render(); });
    WC.bind($("#jrHost")); CF.bind($("#jrHost"));
    const ts = $("#jrTit"); if (ts) ts.onchange = () => { S.logs._tt = { id: ts.value, t: Date.now() }; saveLog(); this.render(); toast("🏷️ Título atualizado."); };
  } };


/* ---------------- Mapa de domínio (questões + simulados) ---------------- */
const DOM = {
  col: p => p == null ? "#2a3442" : p >= 85 ? "#5be38a" : p >= 70 ? "#ffc14d" : "#ff6b6b",
  rows() {
    const out = [], R = S.logs._q || {}, data = QZ.data || { temi: [], r3: [], gaso: [] };
    for (const div of Object.keys(DIVS)) {
      const by = {};
      for (const q of data[div] || []) { const t = by[q.tema] = by[q.tema] || { tot: 0, feitas: 0, ult: 0, at: 0, ok: 0 }; t.tot++; const r = R[q.id]; if (r) { t.feitas++; t.ult += r[0]; t.at += r[1]; t.ok += r[2]; } }
      for (const [tema, t] of Object.entries(by)) out.push({ fonte: "❓ " + (DIVS_CURTO[div] || div), div, tema, n: t.feitas, tot: t.tot, pct: t.feitas ? Math.round(100 * t.ult / t.feitas) : null, hist: t.at ? Math.round(100 * t.ok / t.at) : null });
    }
    const sd = {}; for (const [, l] of dayLogs()) for (const [k, [ok, n]] of Object.entries(l.sd || {})) { const v = sd[k] = sd[k] || [0, 0]; v[0] += ok; v[1] += n; }
    for (const [k, [ok, n]] of Object.entries(sd)) out.push({ fonte: "🧪 Simulado", tema: k.replace("::", " › "), n, tot: null, pct: n ? Math.round(100 * ok / n) : null, hist: null });
    return out;
  },
  html(limit) {
    const rows = this.rows(), done = rows.filter(r => r.n > 0).sort((a, b) => a.pct - b.pct), todo = rows.filter(r => !r.n && r.tot);
    const forte = done.filter(r => r.pct >= 85).length, medio = done.filter(r => r.pct >= 70 && r.pct < 85).length, fraco = done.filter(r => r.pct < 70).length;
    const row = r => `<tr><td>${r.fonte}</td><td><b>${esc(r.tema)}</b></td><td>${r.n}${r.tot ? "/" + r.tot : ""}</td><td><span class="domBar"><i style="width:${r.pct || 0}%;background:${this.col(r.pct)}"></i></span> <b style="color:${this.col(r.pct)}">${r.pct}%</b>${r.hist != null && r.hist !== r.pct ? `<small> · histórico ${r.hist}%</small>` : ""}</td><td>${r.div ? `<button class="btn sm" data-dom="${r.div}|${esc(r.tema)}">🎯 Treinar</button>` : ""}</td></tr>`;
    return `<div class="panel" id="domPanel"><h2 style="margin-top:0">🗺️ Mapa de domínio por tema</h2>
      <p class="metaNow">Ordenado do mais fraco para o mais forte. Questões: acerto na última tentativa de cada questão. Simulados: acerto por baralho. 🟢 ≥ 85% · 🟡 70–84% · 🔴 &lt; 70%.</p>
      <div class="achSum"><span>🔴 A reforçar: <b>${fraco}</b></span><span>🟡 Em consolidação: <b>${medio}</b></span><span>🟢 Dominados: <b>${forte}</b></span><span>⚪ Ainda não testados: <b>${todo.length}</b></span></div>
      ${done.length ? `<table class="t domT"><tr><th>Fonte</th><th>Tema</th><th>Feitas</th><th>Acerto</th><th></th></tr>${(limit ? done.slice(0, limit) : done).map(row).join("")}</table>` : `<p class="metaNow">Responda questões ou faça simulados para montar o mapa.</p>`}
      ${todo.length ? `<details><summary class="metaNow">⚪ Temas ainda não testados (${todo.length})</summary><div class="domTodo">${todo.map(r => `<button class="btn sm" data-dom="${r.div}|${esc(r.tema)}">${r.fonte} · ${esc(r.tema)} (${r.tot})</button>`).join("")}</div></details>` : ""}</div>`;
  } };
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-dom]"); if (!b) return;
  const [div, tema] = b.dataset.dom.split("|"); await QZ.load(); QZ.div = div; lsSet("qzDiv", div); QZ.tema = tema; QZ.block = null; location.hash = "questoes"; setTimeout(() => QZ.home(), 50);
});

/* ---------------- Gráficos (SVG) ---------------- */
function barSVG(vals, labels, colors, h = 120, fmt = v => v) {
  const W = 320, max = Math.max(1, ...vals), bw = W / vals.length;
  return `<svg viewBox="0 -12 ${W} ${h + 38}" role="img">` + vals.map((v, i) => {
    const bh = Math.round((v / max) * h), x = i * bw + 2, y = h - bh;
    return `<rect x="${x}" y="${y}" width="${bw - 4}" height="${Math.max(bh, v ? 2 : 0)}" rx="3" fill="${colors[i] || colors[0]}"><title>${labels[i]}: ${fmt(v)}</title></rect>` +
      (v && vals.length <= 16 ? `<text x="${x + (bw - 4) / 2}" y="${y - 3}" font-size="9" text-anchor="middle" fill="#9aa4b2">${fmt(v)}</text>` : "") +
      (i % Math.ceil(vals.length / 8) === 0 ? `<text x="${x + (bw - 4) / 2}" y="${h + 16}" font-size="9" text-anchor="middle" fill="#9aa4b2">${labels[i]}</text>` : "");
  }).join("") + `</svg>`;
}
function stackSVG(parts) {
  const tot = parts.reduce((s, p) => s + p.v, 0) || 1; let x = 0;
  return `<svg viewBox="0 0 320 22">` + parts.map(p => { const w = 320 * p.v / tot; const r = `<rect x="${x}" y="2" width="${Math.max(0, w - 1)}" height="18" rx="4" fill="${p.c}"><title>${p.n}: ${p.v}</title></rect>`; x += w; return r; }).join("") + `</svg>`;
}
function renderCharts() {
  const now = Date.now(), d0 = new Date(); d0.setHours(0, 0, 0, 0); const base = d0.getTime();
  const fc = Array(14).fill(0); let overdue = 0;
  for (const c of S.cards) { if (c.susp || c.srs.st === "new") continue; const k = Math.floor((c.srs.due - base) / DAY); if (k < 0) overdue++; else if (k < 14) fc[k]++; }
  fc[0] += overdue;
  const fl = fc.map((_, i) => i === 0 ? "hoje" : i === 1 ? "amanhã" : "+" + i);
  const days = [...Array(30)].map((_, i) => dayKey(now - (29 - i) * DAY));
  const ans = days.map(d => (S.logs[d] || {}).nAns || 0);
  const accCol = days.map(d => { const l = S.logs[d]; if (!l || !l.nAns) return "#2a3442"; const a = l.nOk / l.nAns; return a >= .85 ? "#5be38a" : a >= .7 ? "#ffc14d" : "#ff6b6b"; });
  const streak = (() => { let s = 0; for (let i = 0; ; i++) { const l = S.logs[dayKey(now - i * DAY)]; if (l && l.nAns) s++; else if (i > 0) break; else continue; if (i > 999) break; } return s; })();
  const cols = (S.index?.colecoes || []).filter(c => S.settings.cols[c.id] !== false);
  const colHTML = cols.map(col => {
    const cs = S.cards.filter(c => c.col === col.id || (!c.col && false));
    const n = cs.filter(c => c.srs.st === "new").length, l = cs.filter(c => c.srs.st === "learn" || c.srs.st === "relearn").length;
    const y = cs.filter(c => c.srs.st === "review" && c.srs.ivl < 21).length, m = cs.filter(c => c.srs.st === "review" && c.srs.ivl >= 21).length;
    return `<div style="margin-top:6px"><b>${col.icone} ${esc(col.nome)}</b> <span style="color:var(--mut);font-size:12px">${cs.length - n}/${cs.length} vistos</span>${stackSVG([{ n: "novos", v: n, c: "#2a3442" }, { n: "aprendendo", v: l, c: "#ff6b6b" }, { n: "jovens", v: y, c: "#ffc14d" }, { n: "maduros", v: m, c: "#5be38a" }])}</div>`;
  }).join("");
  const own = S.user.size ? `<div style="margin-top:6px"><b>✍️ Meus cards</b> <span style="color:var(--mut);font-size:12px">${S.user.size} cards</span></div>` : "";
  const sims = dayLogs().flatMap(([, l]) => l.sims || []).sort((a, b) => a.t - b.t);
  const wk = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  const W = []; for (let i = 11; i >= 0; i--) W.push(wk(Date.now() - i * 7 * DAY));
  const wv = W.map(w => { const xs = sims.filter(x => wk(x.t) === w); const n = xs.reduce((a, x) => a + x.n, 0); return n ? Math.round(100 * xs.reduce((a, x) => a + x.ok, 0) / n) : 0; });
  const pcol = v => v >= 85 ? "#5be38a" : v >= 70 ? "#ffc14d" : v ? "#ff6b6b" : "#2a3442";
  const last = sims.slice(-12);
  const simHTML = sims.length ? `<div class="chart"><h3>🧪 Nota semanal · simulados + questões (12 semanas)</h3>${barSVG(wv, W.map(w => { const d = new Date(w); return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0"); }), wv.map(pcol), 120, v => v + "%")}</div>
    <div class="chart"><h3>📋 Últimas ${last.length} sessões</h3>${barSVG(last.map(x => Math.round(100 * x.ok / x.n)), last.map(x => (x.k === "q" ? "❓" : "🧪") + new Date(x.t).getDate()), last.map(x => pcol(Math.round(100 * x.ok / x.n))), 120, v => v + "%")}
    <div class="legend">${last.slice(-3).reverse().map(x => `<span>${x.k === "q" ? "❓" : "🧪"} ${esc((x.deck || "").split("::").pop())} ${x.ok}/${x.n}</span>`).join("")}</div></div>` :
    `<div class="chart" style="grid-column:1/-1"><h3>🧪 Histórico de simulados</h3><p style="color:var(--mut);margin:0">Faça um 🧪 simulado ou um bloco de ❓ questões para ver sua nota semana a semana.</p></div>`;
  $("#charts").innerHTML = simHTML + `
   <div class="chart"><h3>📅 Previsão de revisões (14 dias)</h3>${barSVG(fc, fl, ["#4dd4ff"])}</div>
   <div class="chart"><h3>🔥 Últimos 30 dias · sequência: ${streak} dia(s)</h3>${barSVG(ans, days.map(d => d.slice(8) + "/" + d.slice(5, 7)), accCol)}
     <div class="legend"><span><i style="background:#5be38a"></i>≥ 85% acerto</span><span><i style="background:#ffc14d"></i>70–84%</span><span><i style="background:#ff6b6b"></i>&lt; 70%</span></div></div>
   <div class="chart" style="grid-column:1/-1"><h3>🏛️ Progresso por coleção</h3>${colHTML}${own}
     <div class="legend"><span><i style="background:#2a3442"></i>novos</span><span><i style="background:#ff6b6b"></i>aprendendo</span><span><i style="background:#ffc14d"></i>jovens (&lt; 21 d)</span><span><i style="background:#5be38a"></i>maduros (≥ 21 d)</span></div></div>`;
}

/* ---------------- UI: Início ---------------- */
function buildTree() {
  const root = { kids: new Map() };
  for (const c of S.cards) { let node = root, path = []; for (const p of c.deck.split("::")) { path.push(p); if (!node.kids.has(p)) node.kids.set(p, { name: p, full: path.join("::"), kids: new Map(), tot: 0, seen: 0 }); node = node.kids.get(p); node.tot++; if (c.srs.st !== "new") node.seen++; } }
  return root;
}
const openDecks = new Set(JSON.parse(lsGet("openDecks") || '["TEMI 2028","R3 Clínica Médica"]'));
function treeHTML(node, depth = 0) {
  const kids = [...node.kids.values()].sort((a, b) => a.name.localeCompare(b.name, "pt", { numeric: true }));
  return kids.map(k => {
    const c = counts(k.full), has = k.kids.size > 0, open = openDecks.has(k.full), acc = depth === 0 ? "#d4af37" : accentFor(k.full);
    const icon = depth === 0 ? (k.name === "TEMI 2028" ? "🏥 " : /cl[ií]nica/i.test(k.name) ? "🩺 " : /outras ias/i.test(k.name) ? "📦 " : "✍️ ") : "";
    const pct = Math.round(100 * k.seen / Math.max(1, k.tot));
    return `<li><div class="dk" data-deck="${esc(k.full)}" style="--acc:${acc}"><span class="tg" data-tg="${esc(k.full)}">${has ? (open ? "▾" : "▸") : "·"}</span><span class="nm">${icon}${esc(k.name)} <small style="color:var(--mut)">${k.tot}</small></span>
      <span class="cnt n">${c.n || ""}</span><span class="cnt l">${c.l || ""}</span><span class="cnt rv">${c.r || ""}</span></div>
      ${depth <= 1 ? `<div class="mini"><i style="width:${pct}%;background:${acc}"></i></div>` : ""}
      ${has ? `<ul class="tree sub ${open ? "open" : ""}">${treeHTML(k, depth + 1)}</ul>` : ""}</li>`;
  }).join("");
}
function refreshHome() {
  const all = counts(null), L = L0(), tot = S.cards.length;
  const ss = S.session; let rb = "";
  if (ss) {
    const pend = ss.ids ? ss.ids.filter(id => { const c = S.byId.get(id); return c && !c.susp && (c.srs.st === "new" || c.srs.due <= endOfDay()); }).length : (() => { const k = counts(ss.prefix); return k.n + k.l + k.r; })();
    const when = new Date(ss.mod).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    if (pend) rb = `<div class="panel" style="border-color:var(--gold);display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div class="grow">▶️ <b>Continuar de onde parou</b><br><small style="color:var(--mut)">${esc(ss.ids ? "🔎 Estudo filtrado" : (ss.prefix || "Todos os baralhos"))} · ${pend} pendente(s) · ${when}</small></div><button class="btn gold" id="resumeBtn">▶️ Continuar</button></div>`;
  }
  $("#resumeBox").innerHTML = rb; $("#metaHome").innerHTML = metaBarHTML(false) + WC.mini() + CAD.homeStrip(); CAD.bindHome();
  if (rb) $("#resumeBtn").onclick = () => startStudy(ss.prefix, ss.ids, true);
  const mature = S.cards.filter(c => c.srs.st === "review" && c.srs.ivl >= 21).length, acc = L.nAns ? Math.round(100 * L.nOk / L.nAns) : 0;
  $("#stats").innerHTML = `<div class="stat"><b class="n">${all.n}</b><span>novos hoje</span></div><div class="stat"><b class="rv">${all.r + all.l}</b><span>revisões pendentes</span></div>
   <div class="stat"><b>${L.nAns}</b><span>respondidos hoje · ${acc}% ✓</span></div><div class="stat"><b style="color:var(--gold2)">${tot}</b><span>cards · ${mature} maduros</span></div>`;
  renderCharts();
  $("#tree").innerHTML = tot ? treeHTML(buildTree()) : `<li class="empty">Nenhum card. Ative uma coleção em ⚙️ Ajustes ou vá em 📥 Importar.</li>`;
  $("#homeFoot").innerHTML = (Cloud.on ? "☁️ Progresso salvo na sua conta e sincronizado automaticamente entre aparelhos (abra esta mesma página logado)." : "💾 Progresso salvo neste aparelho. Abra o app pela página do Claude para sincronizar automaticamente; ou use ⚙️ Ajustes → Backup.")
    + `<div class="credAutor">📜 <b>Escrituras &amp; Axiomas 360X</b> · organização e axiomas: <b>Dr. Aldenir Rocha de Oliveira Filho</b> · <a href="autor/axiomas-360x.html">⚜️ Axiomas 360X — edição comentada</a> · <a href="autor/axiomas-360x.html#leitor">🎧 audiolivro · 🃏 axioma do dia</a> · <a href="autor/mapa-axiomas.html">🗺️ mapa</a></div>`;   /* 4.16.0 · créditos do autor */
  fillDeckSelects(); setTimeout(() => ACH.check(), 800);
}
function fillDeckSelects() {
  const names = [...new Set(S.cards.flatMap(c => { const p = c.deck.split("::"); return p.map((_, i) => p.slice(0, i + 1).join("::")); }))].sort((a, b) => a.localeCompare(b, "pt", { numeric: true }));
  const opts = names.map(n => `<option value="${esc(n)}">${esc(n.replace(/[^:]+::/g, "· "))}</option>`).join("");
  $("#qDeck").innerHTML = `<option value="">Todos os baralhos</option>` + opts;
  const sd = $("#simDeck"); if (sd) { const keep = sd.value; sd.innerHTML = `<option value="">🎲 Todas as coleções</option>` + names.filter(n => n.split("::").length <= 2).map(n => `<option value="${esc(n)}">${esc(n.replace(/[^:]+::/g, "· "))}</option>`).join(""); sd.value = keep; }
  const own = [...new Set([...S.user.values()].flatMap(u => { const p = u.deck.split("::"); return p.map((_, i) => p.slice(0, i + 1).join("::")); }))].sort();
  $("#delDeck").innerHTML = `<option value="">Escolha um baralho próprio…</option>` + own.map(n => `<option value="${esc(n)}">${esc(n.replace(/[^:]+::/g, "· "))}</option>`).join("");
}
$("#tree").addEventListener("click", e => {
  const tg = e.target.closest("[data-tg]");
  if (tg && tg.textContent !== "·") { const k = tg.dataset.tg; openDecks.has(k) ? openDecks.delete(k) : openDecks.add(k); lsSet("openDecks", JSON.stringify([...openDecks])); refreshHome(); return; }
  const dk = e.target.closest("[data-deck]"); if (dk) startStudy(dk.dataset.deck);
});
$("#studyAll").onclick = () => startStudy(null);
$("#simBtn").onclick = () => startSim(null, $("#simDeck").value || null, +$("#simN").value || 50);
document.addEventListener("click", e => { const a = e.target.closest("[data-medit]"); if (!a) return; e.preventDefault(); location.hash = "ajustes"; setTimeout(() => { const i = $("#sNew"); if (i) { i.focus(); i.scrollIntoView({ block: "center" }); } }, 150); });

/* ---------------- UI: Estudo ---------------- */
function saveSession(prefix, ids) {
  S.session = { prefix: prefix || null, ids: ids ? ids.slice(0, 400) : null, mod: Date.now() };
  DB.setMeta("session", S.session); Cloud.markSt();
}
function startStudy(prefix, ids, resume, sim) {
  if (!resume && !sim) saveSession(prefix, ids);
  Study.sim = sim ? { ok: 0, n: 0, miss: [] } : null; Study.simOrder = sim ? ids.slice() : null;
  Study.cur = null; Study.shown = false; Study.view = null; Study.prefix = prefix; Study.ids = ids ? new Set(ids) : null; Study.seen = new Set(); Study.undo = []; Study.done = 0; Study.started = true;
  const c = counts(prefix); Study.total = ids ? ids.length : c.n + c.l + c.r;
  if (location.hash !== "#estudar") location.hash = "estudar"; else showCard();
}
function startSim(ids, prefix, n, retry) {
  if (!ids) { const pool = S.cards.filter(c => !c.susp && inDeck(c, prefix || null)); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } ids = pool.slice(0, n || 50).map(c => c.id); }
  if (!ids.length) return toast("Nenhum card disponível para o simulado.");
  startStudy(null, ids, false, true); Study.sim.deck = prefix || "Todas as coleções"; Study.sim.retry = !!retry;
  toast(`🧪 Simulado com ${ids.length} cards — não altera agenda nem meta.`);
}
async function showCard() {
  if (VOZ.busy) VOZ.stop();
  Study.view = null; $("#histBanner").style.display = "none";
  const c = nextCard(); Study.cur = c; Study.shown = false;
  $("#studyDeck").textContent = Study.sim ? "🧪 Simulado — sem efeito na agenda" : Study.ids ? "🔎 Estudo filtrado (resultados da busca)" : "📚 " + (Study.prefix || "Todos os baralhos");
  $("#studyMeta").innerHTML = Study.sim ? `<div class="metaBar compact"><div class="mbLbl">🧪 Acertos: <b>${Study.sim.ok}</b>/${Study.sim.n}</div></div>` : metaBarHTML(true);
  const cc = counts(Study.prefix), L = L0();
  $("#studyCounts").innerHTML = Study.ids ? `<span class="cnt">${Study.done}/${Study.total}</span>` : `<span class="cnt n">${cc.n}</span> <span class="cnt l">${cc.l}</span> <span class="cnt rv">${cc.r}</span>`;
  $("#prog").style.width = Study.total ? Math.min(100, 100 * Study.done / Math.max(Study.total, Study.done + 1)) + "%" : "0";
  if (!c && Study.sim) {
    $("#cardHost").style.display = "none"; $("#studyTools").style.display = "none"; $("#studyEmpty").style.display = "block";
    const m = Study.sim, pc = m.n ? Math.round(100 * m.ok / m.n) : 0, miss = m.miss.slice();
    if (!m.saved && m.n && !m.retry) { m.saved = 1; addSim({ k: "sim", deck: m.deck, ok: m.ok, n: m.n }); saveLog(); }
    $("#studyEmpty").innerHTML = `<div style="font-size:46px">🧪</div><h2>Simulado concluído</h2><p>Acertos: <b>${m.ok}</b>/${m.n} · <b>${pc}%</b> ${pc >= 85 ? "🟢" : pc >= 70 ? "🟡" : "🔴"}</p>
      <p style="color:var(--mut)">Nada foi alterado na sua agenda nem na meta de hoje.</p>
      <div class="metaRow" style="justify-content:center">${miss.length ? `<button class="btn" id="simMiss">🔁 Refazer os ${miss.length} errados</button>` : ""}<button class="btn" id="simNew">🎲 Novo simulado</button><a class="btn gold" href="#inicio">🏠 Início</a></div>`;
    const dk = m.deck === "Todas as coleções" ? null : m.deck;
    if (miss.length) $("#simMiss").onclick = () => startSim(miss, dk, null, true);
    $("#simNew").onclick = () => startSim(null, dk, Study.simOrder.length);
    bars(null); return;
  }
  if (!c) {
    $("#cardHost").style.display = "none"; $("#studyTools").style.display = "none"; $("#studyEmpty").style.display = "block";
    const nxt = S.cards.filter(x => !x.susp && x.srs.st !== "new" && inDeck(x, Study.prefix)).map(x => x.srs.due).sort((a, b) => a - b)[0];
    const ca = counts(Study.prefix), ahead = S.cards.filter(x => !x.susp && x.srs.st === "review" && x.srs.due > endOfDay() && inDeck(x, Study.prefix)).length;
    const metaOk = !Study.ids && (ca.nAll > 0 || ca.rAll > 0);
    $("#studyEmpty").innerHTML = `<div style="font-size:46px">🏆</div><h2>Missão cumprida!</h2><p>Hoje: <b>${L.nAns}</b> respostas · <b>${L.nAns ? Math.round(100 * L.nOk / L.nAns) : 0}%</b> de acerto.</p>
      ${nxt ? `<p style="color:var(--mut)">Próximo card vence em <b>${fmtIvl(Math.max(MIN, nxt - Date.now()))}</b>.</p>` : ""}
      <div class="metaBox">
        <h3>🎯 Meta diária</h3>
        <p class="metaNow">🆕 Novos hoje: <b>${L.nNew}</b> / ${limNew(L)} · 🔁 Revisões hoje: <b>${L.nRev}</b> / ${limRev(L)}</p>
        <p class="metaNow">📦 Neste baralho ainda há <b>${ca.nAll}</b> novos e <b>${ca.rAll}</b> revisões vencidas à espera${ahead ? ` · <b>${ahead}</b> revisões futuras` : ""}.</p>
        ${metaOk ? `<div class="metaRow"><span>⏩ Continuar hoje:</span>
          <button class="btn" data-x="10">+10 novos</button><button class="btn" data-x="20">+20 novos</button><button class="btn" data-x="50">+50 novos</button>
          ${ca.rAll ? `<button class="btn" data-xr="100">+100 revisões</button>` : ""}</div>
        <div class="metaRow"><label>✏️ Quantos a mais hoje?</label><input type="number" id="mxNew" min="1" max="999" value="25" style="width:90px"><button class="btn gold" id="mxGo">▶️ Continuar estudando</button></div>` : `<p class="metaNow">✅ Nada pendente aqui além da meta.</p>`}
        ${ahead ? `<div class="metaRow"><button class="btn" id="mAhead">📖 Adiantar as próximas revisões (até 50)</button></div>` : ""}
        <div class="metaRow"><label>💾 Meta fixa (todos os dias):</label>
          <span>🆕 <input type="number" id="mNew" min="0" max="999" value="${S.settings.newPerDay}" style="width:80px"></span>
          <span>🔁 <input type="number" id="mRev" min="0" max="9999" value="${S.settings.revPerDay}" style="width:90px"></span>
          <button class="btn" id="mSave">Salvar meta</button></div>
      </div>
      <a class="btn gold" href="#inicio">🏠 Voltar ao início</a>`;
    const ext = async (xn, xr) => { const L1 = L0(); if (xn) L1.w80n = 0; if (xr) L1.w80r = 0; L1.xNew = (L1.xNew || 0) + xn; L1.xRev = (L1.xRev || 0) + xr; await saveLog(); const c2 = counts(Study.prefix); Study.total = Study.done + c2.n + c2.l + c2.r; toast(`⏩ Meta de hoje ampliada${xn ? ` +${xn} novos` : ""}${xr ? ` +${xr} revisões` : ""}.`); showCard(); };
    $("#studyEmpty").querySelectorAll("[data-x]").forEach(b => b.onclick = () => ext(+b.dataset.x, 0));
    $("#studyEmpty").querySelectorAll("[data-xr]").forEach(b => b.onclick = () => ext(0, +b.dataset.xr));
    const go = $("#mxGo"); if (go) go.onclick = () => { const v = Math.max(1, Math.min(999, +$("#mxNew").value || 0)); ext(v, ca.rAll ? v : 0); };
    const ah = $("#mAhead"); if (ah) ah.onclick = () => { const ids = S.cards.filter(x => !x.susp && x.srs.st === "review" && x.srs.due > endOfDay() && inDeck(x, Study.prefix)).sort((a, b) => a.srs.due - b.srs.due).slice(0, 50).map(x => x.id); startStudy(Study.prefix, ids); };
    $("#mSave").onclick = async () => { S.settings.newPerDay = Math.max(0, +$("#mNew").value || 0); S.settings.revPerDay = Math.max(0, +$("#mRev").value || 0); await saveSettings(); toast("💾 Meta diária salva."); const c2 = counts(Study.prefix); Study.total = Study.done + c2.n + c2.l + c2.r; showCard(); };
    bars(null); return;
  }
  $("#cardHost").style.display = "block"; $("#studyTools").style.display = "flex"; $("#studyEmpty").style.display = "none";
  $("#bMark").textContent = c.marked ? "🚩 Desmarcar" : "🚩 Marcar";
  await renderInto($("#cardHost"), c.q, c.style, c.deck); HL.count(); HL.sel = null; HL.hide();
  Study.t0 = Date.now(); bars("show"); window.scrollTo({ top: 0 }); VOZ.autoStudy("q");
}
function bars(which) {
  const st = location.hash === "#estudar";
  $("#barShow").classList.toggle("on", which === "show" && st);
  $("#barAns").classList.toggle("on", which === "ans" && st);
  $("#barHist").classList.toggle("on", which === "hist" && st);
  const ca = $("#cfStudy"), ch = $("#cfHist"), hv = which === "hist" && st && Study.view != null && Study.undo[Study.view];
  if (ca) ca.innerHTML = which === "ans" && st && Study.cur ? CF.box("c:" + Study.cur.id, { pri: 1, bar: 1 }) : "";
  if (ch) ch.innerHTML = hv ? CF.box("c:" + hv.id, { pri: 1, bar: 1 }) : "";
}
/* ---------- Voltar / Continuar (histórico da sessão) ---------- */
const GN = { 1: "De novo", 2: "Difícil", 3: "Bom", 4: "Fácil" };
async function histShow() {
  const h = Study.undo[Study.view], c = h && S.byId.get(h.id);
  if (!c) { Study.view = null; return histContinue(); }
  $("#cardHost").style.display = "block"; $("#studyEmpty").style.display = "none"; $("#studyTools").style.display = "flex";
  $("#histBanner").style.display = "block";
  $("#histBanner").innerHTML = `⬅️ <b>Revendo card anterior</b> ${Study.undo.length - Study.view} de ${Study.undo.length} · você respondeu <b>${GN[h.g] || "?"}</b> · próximo em ${c.srs.st === "review" ? fmtIvl(c.srs.ivl * DAY) : fmtIvl(Math.max(MIN, c.srs.due - Date.now()))}`;
  await renderInto($("#cardHost"), c.a, c.style, c.deck);
  $("#hBack").disabled = Study.view <= 0; HL.count(); bars("hist"); window.scrollTo({ top: 0 });
}
function histBack() {
  if (!Study.undo.length) return toast("Ainda não há card anterior nesta sessão.");
  Study.view = Study.view == null ? Study.undo.length - 1 : Math.max(0, Study.view - 1);
  histShow();
}
async function histContinue() {
  Study.view = null; $("#histBanner").style.display = "none";
  const c = Study.cur;
  if (!c) return showCard();
  await renderInto($("#cardHost"), Study.shown ? c.a : c.q, c.style, c.deck);
  bars(Study.shown ? "ans" : "show"); VOZ.autoStudy(Study.shown ? "a" : "q");
}
async function histRedo() {
  const i = Study.view; const h = Study.undo[i]; if (!h) return;
  const c = S.byId.get(h.id); if (!c) return;
  c.srs = h.srs; // volta ao estado de antes da resposta
  const L = S.logs[h.day]; if (L) { L.nAns = Math.max(0, L.nAns - 1); if (h.g > 1) L.nOk = Math.max(0, L.nOk - 1); if (h.wasNew) L.nNew = Math.max(0, L.nNew - 1); if (h.wasRev) L.nRev = Math.max(0, L.nRev - 1); }
  Study.undo.splice(i, 1); Study.done = Math.max(0, Study.done - 1); Study.seen.delete(c.id);
  await saveProg(c); await saveLog();
  Study.view = null; $("#histBanner").style.display = "none";
  Study.cur = c; Study.shown = false; await renderInto($("#cardHost"), c.q, c.style, c.deck); Study.t0 = Date.now(); bars("show");
  toast("🔁 Responda este card de novo");
}
async function reveal() {
  const c = Study.cur; if (!c || Study.shown) return; Study.shown = true; if (VOZ.busy) VOZ.stop();
  await renderInto($("#cardHost"), c.a, c.style, c.deck);
  const now = Date.now(); for (let g = 1; g <= 4; g++) $("#i" + g).textContent = fmtIvl(schedule(c.srs, g, now).due - now);
  bars("ans"); VOZ.autoStudy("a");
  const ans = $("#cardHost").shadowRoot.querySelector("#answer"); if (ans && ans.getBoundingClientRect().top > innerHeight * 0.6) ans.scrollIntoView({ behavior: "smooth", block: "start" });
}
async function answer(g) {
  const c = Study.cur; if (!c || !Study.shown) return;
  if (Study.sim) { { const k = c.deck.split("::").slice(0, 2).join("::"), Ls = L0(); Ls.sd = Ls.sd || {}; const v = Ls.sd[k] = Ls.sd[k] || [0, 0]; v[1]++; if (g > 1) v[0]++; } Study.sim.n++; if (g > 1) Study.sim.ok++; else Study.sim.miss.push(c.id); Study.seen.add(c.id); Study.done++; addXP(g > 1 ? 5 : 3, "", "s"); saveLog(); return showCard(); }
  const L = L0();
  const wasNew = c.srs.st === "new", wasRev = c.srs.st === "review";
  Study.undo.push({ id: c.id, srs: Object.assign({}, c.srs), log: Object.assign({}, L), g, wasNew, wasRev, day: today() });
  c.srs = schedule(c.srs, g); if (g === 1 && !Study.sim) CE.auto("c:" + c.id);   // 📕 4.25.0: "De novo" → caderno (se ligado)
  if (wasNew) L.nNew++; if (wasRev) L.nRev++; L.nAns++; if (g > 1) L.nOk++; GZ.hr(L); L.ms += Math.min(60000, Date.now() - Study.t0);
  Study.seen.add(c.id); if (g > 1 || Study.ids) Study.done++;
  addXP((wasNew ? 10 : 5) + (g > 1 ? 2 : 0), "", "c"); metaWarn(); await saveProg(c); await saveLog(); showCard();
}
async function undo() {
  if (Study.sim) return toast("🧪 No simulado não há desfazer — nada é gravado.");
  const u = Study.undo.pop(); if (!u) return toast("Nada para desfazer.");
  const c = S.byId.get(u.id); c.srs = u.srs; S.logs[u.day || today()] = u.log; Study.view = null; $("#histBanner").style.display = "none"; Study.done = Math.max(0, Study.done - 1);
  await saveProg(c); await saveLog(); Study.cur = c; Study.shown = false;
  await renderInto($("#cardHost"), c.q, c.style, c.deck); bars("show"); toast("↩️ Desfeito");
}
$("#bShow").onclick = reveal;
$$("#barAns [data-g]").forEach(b => b.onclick = () => answer(+b.dataset.g));
$("#bUndo").onclick = undo;
$("#bBack").onclick = histBack; $("#hBack").onclick = histBack; $("#hCont").onclick = histContinue; $("#hRedo").onclick = histRedo;
$("#bEnd").onclick = () => { location.hash = "inicio"; };
$("#bSusp").onclick = async () => { const c = Study.cur; if (!c) return; c.susp = true; await saveProg(c); toast("⏸️ Suspenso (reative em 🔎 Buscar → is:suspenso)"); showCard(); };
$("#bMark").onclick = async () => { const c = Study.cur; if (!c) return; c.marked = !c.marked; await saveProg(c); $("#bMark").textContent = c.marked ? "🚩 Desmarcar" : "🚩 Marcar"; toast(c.marked ? "🚩 Marcado" : "Desmarcado"); };
document.addEventListener("keydown", e => {
  if (/input|textarea|select/i.test(e.target.tagName)) return;
  if (location.hash === "#questoes" && (e.key === "c" || e.key === "C")) { const ck = $("#qzChk"); if (ck) { e.preventDefault(); ck.click(); } return; }
  if (location.hash === "#questoes") { const k = e.key.toUpperCase(), i = "ABCDE".indexOf(k) >= 0 ? "ABCDE".indexOf(k) : "12345".indexOf(e.key); if (i >= 0 && k.length === 1) { e.preventDefault(); QZ.pick(i); } else if (e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); QZ.next(); } return; }
  if (location.hash === "#mnemonicos") { MN.key(e); return; }
  if (location.hash === "#honra") { HO.key(e); return; }
  if (location.hash === "#micro") { if (e.key === "ArrowRight" || e.code === "Space") { e.preventDefault(); MC.go(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); MC.go(-1); } else if (e.key === "Enter") { e.preventDefault(); MC.check(); } return; }
  if (location.hash !== "#estudar" || /input|textarea|select/i.test(e.target.tagName)) return;
  if (e.key === "ArrowLeft") { e.preventDefault(); return histBack(); }
  if (e.key === "ArrowRight") { e.preventDefault(); if (Study.view != null) { if (Study.view < Study.undo.length - 1) { Study.view++; histShow(); } else histContinue(); } return; }
  if (Study.view != null) { if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); histContinue(); } return; }
  if ((e.code === "Space" || e.key === "Enter") && !Study.shown) { e.preventDefault(); reveal(); }
  else if (Study.shown && ["1", "2", "3", "4"].includes(e.key)) answer(+e.key);
  else if (Study.shown && (e.code === "Space" || e.key === "Enter")) { e.preventDefault(); answer(3); }
  else if (e.key === "z" || e.key === "Z") undo();
  else if (e.key === "m" || e.key === "M") $("#bMark").click();
  else if (e.key === "s" || e.key === "S") $("#bSusp").click();
});

/* ---------------- UI: Buscar ---------------- */
let lastResults = [];
function search() {
  const raw = $("#q").value.trim(), deckSel = $("#qDeck").value, terms = [], filt = { tag: [], deck: [], is: [] };
  (raw.match(/"[^"]+"|'[^']+'|\S+/g) || []).forEach(t => { const m = t.match(/^(tag|deck|is):(.+)$/i); if (m) filt[m[1].toLowerCase()].push(m[2].toLowerCase()); else terms.push(t.replace(/^["']|["']$/g, "").toLowerCase()); });
  const eod = endOfDay(), norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, ""), nterms = terms.map(norm);
  const res = S.cards.filter(c => {
    if (deckSel && !inDeck(c, deckSel)) return false;
    if (filt.deck.some(d => !norm(c.deck.toLowerCase()).includes(norm(d)))) return false;
    if (filt.tag.some(t => !c.tags.some(x => x.toLowerCase().includes(t)))) return false;
    for (const i of filt.is) {
      if (i === "new" && c.srs.st !== "new") return false;
      if (i === "due" && !(c.srs.st !== "new" && c.srs.due <= eod)) return false;
      if (i === "marcado" && !c.marked) return false;
      if (i === "suspenso" && !c.susp) return false;
      if (i === "dificil" && c.srs.lapses < 3) return false;
      if (i === "meu" && !c.user) return false;
      if (i === "destaque" && !(c.hl && c.hl.length)) return false;
      const cv = Array.isArray(c.cf) ? c.cf[0] || 0 : 0;
      if (/^conf[1-5]$/.test(i) && cv !== +i.slice(4)) return false;
      if (i === "confbaixa" && !(cv > 0 && cv <= 2)) return false;
      if (i === "semconf" && cv) return false;
    }
    if (nterms.length) { const t = norm(c.txt || ""); if (!nterms.every(x => t.includes(x))) return false; }
    return true;
  });
  lastResults = res;
  $("#qInfo").textContent = `${res.length} card(s)` + (res.length > 150 ? " — mostrando 150" : "");
  $("#qRes").innerHTML = res.slice(0, 150).map(c => `<div class="res" data-id="${esc(c.id)}" style="border-left:3px solid ${accentFor(c.deck)}"><div class="hd"><div class="q">${esc(strip(c.q).slice(0, 180))}</div>
    <span class="pill">${c.srs.st === "new" ? "novo" : c.srs.st === "review" ? fmtIvl(c.srs.ivl * DAY) : "aprendendo"}</span>${c.marked ? "🚩" : ""}${c.susp ? "⏸️" : ""}${Array.isArray(c.cf) && c.cf[0] ? `<span class="pill cfPill">${CF.LV[c.cf[0]][0]} ${c.cf[0]}</span>` : ""}</div>
    <div class="bd"><div style="font-size:12px;color:var(--mut);margin-bottom:6px">📚 ${esc(c.deck)}</div><div class="host"></div>${CF.box("c:" + c.id, { sm: 1 })}
    <div class="row" style="margin-top:8px"><button class="btn sm" data-act="susp">${c.susp ? "▶️ Reativar" : "⏸️ Suspender"}</button><button class="btn sm" data-act="mark">${c.marked ? "Desmarcar" : "🚩 Marcar"}</button>
    <button class="btn sm" data-act="reset">♻️ Reiniciar</button>${c.user ? `<button class="btn sm danger" data-act="del">🗑️ Apagar</button>` : ""}</div></div></div>`).join("");
}
let qT; $("#q").addEventListener("input", () => { clearTimeout(qT); qT = setTimeout(search, 180); });
$("#qDeck").addEventListener("change", search);
$("#qRes").addEventListener("click", async e => {
  const box = e.target.closest(".res"); if (!box) return; const c = S.byId.get(box.dataset.id); const act = e.target.closest("[data-act]")?.dataset.act;
  if (!act) { if (e.target.closest(".hd")) { box.classList.toggle("open"); if (box.classList.contains("open")) renderInto($(".host", box), c.a, c.style, c.deck); } return; }
  if (act === "susp") c.susp = !c.susp;
  if (act === "mark") c.marked = !c.marked;
  if (act === "reset") c.srs = newSRS();
  if (act === "del") { if (box.dataset.confirm !== "1") { box.dataset.confirm = "1"; e.target.textContent = "Confirmar?"; return; } await deleteUserCards([c.id]); box.remove(); toast("🗑️ Apagado"); return; }
  await saveProg(c); search();
});
$("#qStudy").onclick = () => { if (!lastResults.length) return toast("Faça uma busca primeiro."); startStudy(null, lastResults.filter(c => !c.susp).map(c => c.id)); };
async function deleteUserCards(ids) {
  Cloud.tomb = Cloud.tomb || new Map(); const now = Date.now();
  for (const id of ids) { S.user.delete(id); Cloud.tomb.set(id, now); Cloud.markU(id); }
  await DB.delMany("user", ids); await DB.setMeta("tomb", [...Cloud.tomb]); rebuildCards();
}

/* ---------------- UI: Importar ---------------- */
const drop = $("#drop"), fileIn = $("#file");
drop.onclick = () => fileIn.click();
fileIn.onchange = () => { importFiles([...fileIn.files], null); fileIn.value = ""; };
["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("hov"); }));
["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("hov"); }));
drop.addEventListener("drop", e => importFiles([...e.dataTransfer.files], null));
$("#pasteGo").onclick = async () => {
  const t = $("#paste").value; if (!t.trim()) return toast("Cole o texto primeiro.");
  const box = document.createElement("div"); box.className = "panel"; $("#impLog").prepend(box);
  try { const r = await importText(t, $("#pasteDeck").value.trim() || null, m => box.innerHTML += `<div>${m}</div>`); box.innerHTML += `<div>✅ <b class="rv">${r.novos} novos</b> · ${r.atual} atualizados${Cloud.on ? " · ☁️ sincronizando" : ""}</div>`; $("#paste").value = ""; rerender(); }
  catch (e) { box.innerHTML += `<div>❌ <span style="color:var(--red)">${esc(e.message)}</span></div>`; }
};

/* ---------------- UI: Prompt IA ---------------- */
const TEMAS = [
  ...["01 🦠 Sepse e Choque Séptico", "02 🫁 Ventilação Mecânica e SDRA", "03 ❤️ Hemodinâmica e Choque", "04 ⚗️ Distúrbios Ácido-Base", "05 🧂 Eletrólitos", "06 🫘 Rim, LRA e TRS", "07 🧠 Neurointensivismo", "08 😴 Sedação, Analgesia e Delirium", "09 ⚡ Cardiointensivismo e PCR", "10 🧫 Infecção e Antimicrobianos", "11 🩸 Hematologia, Coagulação e Transfusão", "12 🍬 Endocrinologia no Crítico", "13 🫃 Gastro, Fígado e Nutrição", "14 🚑 Trauma, Toxicologia e Ambiental", "15 ⚖️ Ética, Escores, Qualidade e POCUS"].map(t => "TEMI 2028::" + t),
  ...["01 🫀 Cardiologia", "02 🫁 Pneumologia", "03 🫘 Nefrologia", "04 🍬 Endocrinologia", "05 🫃 Gastroenterologia e Hepatologia", "06 🩸 Hematologia", "07 🦠 Infectologia", "08 🦴 Reumatologia", "09 🧠 Neurologia", "10 🎗️ Oncologia Clínica", "11 👴 Geriatria e Cuidados Paliativos", "12 🧘 Psiquiatria na Clínica", "13 🩺 Medicina Preventiva", "14 🧴 Dermatologia e Alergia", "15 💊 Farmacologia, Semiologia e Laboratório"].map(t => "R3 Clínica Médica::" + t),
  "Meus cards::Extras"];
$("#pTema").innerHTML = TEMAS.map(t => `<option value="${esc(t)}">${esc(t.replace("::", " › "))}</option>`).join("");
function buildPrompt() {
  const tema = $("#pTema").value, temaNome = tema.split("::").pop().replace(/^\d+\s*\S+\s*/, ""), sub = $("#pSub").value.trim() || "(subtemas variados dentro do tema)", n = $("#pN").value, nivel = $("#pNivel").value, tipo = $("#pTipo").value, img = $("#pImg").value === "1", mat = $("#pMat").value.trim();
  const prova = tema.startsWith("R3") ? "prova de residência R3 de Clínica Médica" : "prova de título TEMI/AMIB em Medicina Intensiva";
  const estilo = tipo === "cloze" ? "TODOS os cards em formato de lacuna (cloze): em \"frente\" escreva a frase com {{c1::termo}} (pode usar c2, c3 na mesma frase); \"verso\" traz o complemento/explicação." :
    tipo === "basico" ? "Todos os cards no formato pergunta → resposta." : "Maioria pergunta → resposta; cerca de 1 em cada 4 no formato lacuna (cloze) com {{c1::termo}} na \"frente\".";
  return `Você é um gerador de flashcards de alta qualidade para o app CÓDICE 360X (estudo para a ${prova}).

🎯 TAREFA
Crie exatamente ${n} flashcards sobre: ${temaNome} › ${sub}.
Nível: ${nivel}. Idioma: português do Brasil.
${mat ? `\n📄 MATERIAL-BASE (use APENAS este conteúdo como fonte factual; não acrescente dados que não estejam nele):\n"""\n${mat}\n"""\n` : ""}
✅ REGRAS DE CONTEÚDO
1. Um conceito por card. Pergunta direta e específica (critério, corte numérico, dose, conduta, droga de escolha, contraindicação, ensaio clínico marcante, pegadinha de prova).
2. Baseie-se em diretrizes atuais e ensaios clínicos de referência. Preencha "fonte" com a referência curta (ex.: "SSC 2021", "KDIGO 2024", "GOLD 2024"). NUNCA invente referência, dose ou número; na dúvida, não crie o card.
3. ${estilo}
4. "verso": curto e escaneável (≤ 60 palavras OU uma tabela pequena). Comece com 1 emoji. Use <b>negrito</b> nos números-chave e as cores: <b class=r>perigo/erro</b>, <b class=g>alvo/correto</b>, <b class=y>atenção</b>, <b class=c>destaque</b>.
5. Prefira TABELAS para comparações, classificações e doses: <table class=t><tr><th>A</th><th>B</th></tr><tr><td>..</td><td>..</td></tr></table>. Listas: <ul><li>..</li></ul>. Quebra: <br>.
6. "pegadinha": 1 frase com a pegadinha de prova, o erro comum ou uma curiosidade nerd.
7. "subtema": nome curto do subtema (3–5 palavras) para organizar o baralho.
8. "tags": 2–4 palavras-chave sem espaços.
${img ? `9. "imagem": quando um esquema visual ajudar (curva, algoritmo, escala, gráfico de barras, comparação), desenhe um SVG inline: <svg viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg">…</svg>, fundo transparente, textos fill="#e8e6df" font-size 16–20, cores #4dd4ff #d4af37 #ff6b6b #5be38a #b48cff, sem <script>, sem imagens externas. Até 1 SVG a cada 4 cards; nos demais "imagem": "".` : `9. "imagem": deixe sempre "".`}

📦 FORMATO DE SAÍDA (obrigatório)
Responda SOMENTE com um único bloco \`\`\`json válido, sem texto antes ou depois:
\`\`\`json
{
  "formato": "codice360x-v1",
  "baralho": "${tema.replace(/"/g, "")}",
  "cards": [
    { "subtema": "…", "frente": "…", "verso": "…", "pegadinha": "…", "fonte": "…", "tags": ["…"], "imagem": "" }
  ]
}
\`\`\`
Aspas duplas, aspas internas escapadas com \\", sem vírgula sobrando. Atributos HTML sem aspas (class=t) e, no SVG, use aspas simples nos atributos.
Se ficar longo, entregue em partes de no máximo 25 cards, cada uma como bloco JSON completo ("Parte 1/2").`;
}
const updPrompt = () => { $("#pOut").textContent = buildPrompt(); };
["#pTema", "#pSub", "#pN", "#pNivel", "#pTipo", "#pImg", "#pMat"].forEach(s => $(s).addEventListener("input", updPrompt));
$("#pCopy").onclick = async () => {
  try { await navigator.clipboard.writeText(buildPrompt()); toast("📋 Prompt copiado! Cole na IA."); }
  catch (e) { const r = document.createRange(); r.selectNodeContents($("#pOut")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast("Selecionei o texto — use Copiar do sistema."); }
};

/* ---------------- UI: Ajustes ---------------- */
function fillSettings() {
  const s = S.settings; $("#sNew").value = s.newPerDay; $("#sRev").value = s.revPerDay; $("#sSteps").value = s.steps.join(" "); $("#sGrad").value = s.grad + " " + s.easy;
  $("#colsBox").innerHTML = (S.index?.colecoes || []).map(c => `<label class="btn" style="cursor:pointer"><input type="checkbox" data-col="${c.id}" ${s.cols[c.id] !== false ? "checked" : ""}> ${c.icone} ${esc(c.nome)} (${c.cards})</label>`).join(""); packInfo();
  $$("#colsBox [data-col]").forEach(cb => cb.onchange = async () => { S.settings.cols = Object.assign({}, S.settings.cols, { [cb.dataset.col]: cb.checked }); await saveSettings(); toast("⏳ Carregando coleções…"); await loadOfficial(); rebuildCards(); toast("✅ Coleções atualizadas"); });
  renderSyncUI();
  $("#aboutBox").innerHTML = `CÓDICE 360X v${APP_VERSION} · ${S.cards.length} cards ativos (${S.official.length} oficiais + ${S.user.size} próprios) · SM-2 estilo Anki.<br>Conteúdo educativo — não substitui julgamento clínico nem diretrizes institucionais. Confira editais e versões atuais das diretrizes.`;
}
$("#syncNow").onclick = () => {
  if (Hub.on) { Hub.etag = ""; S.prog.forEach(p => Hub.dirty.p.add(Hub.shP(p.id))); Hub.dirty.st = true; Hub.sync().then(() => { toast(Hub.err ? "⚠️ " + esc(Hub.err) : "☁️ Sincronizado com o GitHub"); renderSyncUI(); }); return; }
  S.prog.forEach(p => Cloud.dirty.p.add(shardP(p.id))); Cloud.dirty.st = true; Cloud.flush().then(() => { toast("☁️ Sincronizado"); fillSettings(); });
};
function renderSyncUI() {
  const info = $("#syncInfo"), box = $("#hubBox"), pb = $("#ponteBox"); if (!info || !box || !pb) return;
  const hm = t => t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
  if (Hub.inClaude()) {
    info.innerHTML = Cloud.on ? `✅ <b>Nuvem do Claude ativa</b> — progresso, XP, questões e ajustes sincronizam sozinhos em todo aparelho que abrir <b>este link do Claude</b> (navegador do computador ou app Claude no iPhone). Última: <b>${hm(Cloud.lastSync)}</b>.`
      : `💾 Nuvem do Claude indisponível nesta visualização${Cloud.err ? ` (<span style="color:var(--red)">${esc(Cloud.err)}</span>)` : ""} — entre na sua conta do Claude.`;
    box.innerHTML = `<div class="hubNote">🐙 O app do <b>GitHub</b> sincroniza pelo GitHub. Esta página do Claude é isolada por segurança e não acessa o GitHub — para juntar os dois, use a 🌉 <b>Ponte</b> abaixo.</div>`;
    $("#syncNow").style.display = Cloud.on ? "" : "none";
  } else if (Hub.on) {
    const outros = Object.entries(Hub.devs).filter(([k]) => k !== Hub.cfg.dev).map(([, d]) => `<b>${esc(d.n)}</b> (${hm(d.t)})`).join(" · ") || "nenhum ainda — conecte o outro aparelho com a <b>mesma chave</b>";
    info.innerHTML = `✅ <b>Sincronização GitHub ativa</b> — automática: ao abrir o app, a cada 45 s e logo após você estudar.<br>📱 Este aparelho: <b>${esc(Hub.cfg.name || Hub.devName())}</b> · última: <b>${hm(Hub.lastSync)}</b>${Hub.err ? ` · <span style="color:var(--red)">${esc(Hub.err)}</span>` : ""}<br>🔗 Outros aparelhos: ${outros}`;
    box.innerHTML = `<div class="row" style="margin-top:8px"><button class="btn" id="hubCopy">📲 Copiar chave p/ outro aparelho</button><button class="btn danger" id="hubOff">🔌 Desconectar este aparelho</button></div>`;
    $("#syncNow").style.display = "";
    $("#hubCopy").onclick = async () => { try { await navigator.clipboard.writeText(Hub.cfg.token); toast("📋 Chave copiada — cole no outro aparelho em ⚙️ Ajustes"); } catch (e) { toast("Não consegui copiar — crie/cole a chave pelo GitHub."); } };
    $("#hubOff").onclick = () => { Hub.disconnect(); toast("🔌 Desconectado — o progresso continua salvo aqui"); renderSyncUI(); };
  } else {
    info.innerHTML = `💾 <b>Desligada</b> — o que você estuda aqui fica <b>só neste aparelho</b>. Ative uma vez em cada aparelho (iPhone e computador) com a <b>mesma chave</b>:`;
    box.innerHTML = `<ol class="hubSteps"><li>🔑 <a href="https://github.com/settings/tokens/new?scopes=gist&amp;description=CODICE%20360X%20sync" target="_blank" rel="noopener">Criar a chave no GitHub</a> — deixe marcado só <b>gist</b>, validade <b>No expiration</b> → <b>Generate token</b> → copie o código <b>ghp_…</b></li><li>📋 Cole aqui e toque em <b>Conectar</b>. Na 1ª vez, tudo o que você já estudou neste aparelho é <b>enviado (resgate)</b>.</li><li>💻 No outro aparelho, abra o mesmo app, ⚙️ Ajustes → cole a <b>mesma chave</b> → Conectar.</li></ol>
      <div class="row"><input type="password" id="hubTok" class="grow" placeholder="ghp_… (chave do GitHub)" autocomplete="off" autocapitalize="off" spellcheck="false"><input type="text" id="hubName" style="max-width:170px" value="${esc(Hub.devName())}" title="Nome deste aparelho"><button class="btn gold" id="hubGo">🔗 Conectar</button></div><div id="hubMsg" style="margin-top:6px;color:var(--mut)"></div>`;
    $("#syncNow").style.display = "none";
    $("#hubGo").onclick = async () => {
      const t = $("#hubTok").value.trim(), m = $("#hubMsg"); if (!/^(ghp_|github_pat_|gho_)[A-Za-z0-9_]{20,}$/.test(t)) { m.innerHTML = `<span style="color:var(--red)">Cole a chave completa (começa com ghp_).</span>`; return; }
      if (/^github_pat_/.test(t)) { m.innerHTML = `<span style="color:var(--red)">Essa é uma chave “fine-grained”, que não acessa gists. Use o link acima (Tokens <b>classic</b>, escopo gist).</span>`; return; }
      $("#hubGo").disabled = true; m.textContent = "⏳ Conectando e resgatando o progresso deste aparelho…";
      try { const n = await Hub.connect(t, $("#hubName").value.trim() || Hub.devName()); toast(`✅ Sincronização ativa · 🛟 ${n} card(s) com progresso enviados`, 4500); renderSyncUI(); }
      catch (e) { m.innerHTML = `<span style="color:var(--red)">❌ ${esc(e.message || e)}</span>`; $("#hubGo").disabled = false; }
    };
  }
  pb.innerHTML = `<h3 style="margin-top:0">🌉 Ponte Claude ⇄ GitHub</h3><p style="color:var(--mut);margin:4px 0 10px">Junta o progresso do app do GitHub com o da página do Claude (que não acessa o GitHub). 1) Num app: <b>📤 Copiar progresso</b>. 2) No outro: cole abaixo e <b>📥 Mesclar</b>. Nada é apagado — vale sempre a revisão mais recente de cada card.</p>
    <div class="row"><button class="btn cy" id="pnCopy">📤 Copiar progresso</button><small class="muted" id="pnSize"></small></div>
    <textarea id="pnIn" rows="3" placeholder="Cole aqui o código C360X-… copiado no outro app" style="width:100%;margin-top:8px;box-sizing:border-box"></textarea>
    <div class="row" style="margin-top:6px"><button class="btn gold" id="pnGo">📥 Mesclar progresso colado</button><small id="pnMsg" class="muted"></small></div>`;
  $("#pnCopy").onclick = async () => {
    const pr = Ponte.pack();
    try {
      if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ "text/plain": pr.then(t => new Blob([t], { type: "text/plain" })) })]);
      else await navigator.clipboard.writeText(await pr);
      const t = await pr; $("#pnSize").textContent = `${(t.length / 1024).toFixed(0)} KB · ${S.prog.size} cards`; toast("📋 Progresso copiado — cole no outro app (🌉 Ponte)");
    } catch (e) { const t = await pr, ta = $("#pnIn"); ta.value = t; ta.focus(); ta.select(); $("#pnSize").textContent = "Selecionei o código: use Copiar do sistema."; }
  };
  $("#pnGo").onclick = async () => {
    const m = $("#pnMsg"); m.textContent = "⏳ Mesclando…";
    try { const r = await Ponte.importar($("#pnIn").value); renderSyncUI(); $("#pnMsg").innerHTML = `✅ ${r.gotP} card(s) atualizados aqui${Hub.on ? " · enviando ao GitHub" : Cloud.on ? " · enviando à nuvem do Claude" : ""}`; toast("🌉 Progresso mesclado"); }
    catch (e) { $("#pnMsg").innerHTML = `<span style="color:var(--red)">❌ ${esc(e.message || e)}</span>`; }
  };
}
$("#sSave").onclick = async () => {
  const nums = s => s.split(/[\s,;]+/).map(Number).filter(x => x > 0), g = nums($("#sGrad").value);
  Object.assign(S.settings, { newPerDay: Math.max(0, +$("#sNew").value || 0), revPerDay: Math.max(0, +$("#sRev").value || 0), steps: nums($("#sSteps").value).length ? nums($("#sSteps").value) : [1, 10], grad: g[0] || 1, easy: g[1] || 4 });
  await saveSettings(); toast("💾 Ajustes salvos"); rerender();
};
$("#bkExp").onclick = exportBackup;
$("#bkImp").onclick = () => $("#bkFile").click();
$("#bkFile").onchange = async () => { const f = $("#bkFile").files[0]; if (!f) return; try { await restoreBackup(JSON.parse(await f.text())); toast("🛟 Backup restaurado"); rerender(); fillSettings(); } catch (e) { toast("❌ " + esc(e.message)); } };
function confirmAction(msg, fn) {
  $("#confirmBox").innerHTML = `<div class="panel" style="border-color:var(--red)">${msg}<div class="row" style="margin-top:8px"><button class="btn danger" id="cfYes">Sim, confirmar</button><button class="btn" id="cfNo">Cancelar</button></div></div>`;
  $("#cfNo").onclick = () => $("#confirmBox").innerHTML = "";
  $("#cfYes").onclick = async () => { $("#confirmBox").innerHTML = ""; await fn(); rerender(); fillSettings(); };
}
$("#delGo").onclick = () => { const d = $("#delDeck").value; if (!d) return; const ids = [...S.user.values()].filter(u => u.deck === d || u.deck.startsWith(d + "::")).map(u => u.id);
  confirmAction(`Apagar <b>${ids.length}</b> cards próprios de <b>${esc(d)}</b>?`, async () => { await deleteUserCards(ids); toast("🗑️ Baralho apagado"); }); };
$("#resetProg").onclick = () => confirmAction("Zerar o progresso de <b>todos</b> os cards (em todos os aparelhos)?", async () => { const now = Date.now(); S.cards.forEach(c => { c.srs = newSRS(); c.susp = false; c.marked = false; S.prog.set(c.id, { id: c.id, s: c.srs, susp: false, mk: false, hl: c.hl || [], mod: now }); Cloud.markP(c.id); }); await DB.putMany("prog", [...S.prog.values()]); toast("♻️ Progresso zerado"); });
$("#wipe").onclick = () => confirmAction("Apagar <b>todos os seus cards próprios e o progresso</b>? (as coleções oficiais continuam). Faça backup antes.", async () => {
  const ids = [...S.user.keys()]; await deleteUserCards(ids); const now = Date.now();
  S.prog.forEach(p => { p.s = newSRS(); p.susp = false; p.mk = false; p.mod = now; Cloud.markP(p.id); }); await DB.putMany("prog", [...S.prog.values()]); rebuildCards(); toast("💣 Apagado");
});

/* ---------- ⏳ FOCO 360X (4.22.0): condicionamento de foco e atenção — escada de 5 a 25 min num único tema ---------- */
const FO = {
  DEG: [5, 8, 10, 12, 15, 18, 20, 22, 25],
  DUR: [5, 8, 10, 12, 15, 18, 20, 22, 25, 30, 35, 45],
  PZMAX: 3 * MIN,
  ANC: { deck: ["🎴", "Baralho"], q: ["❓", "Questões"], gaso: ["🧪", "Gasometria"], micro: ["💊", "Micropartículas"], mn: ["🧠", "Mnemônicos"], honra: ["🕊️", "Honra"], livre: ["📖", "Fora do app"] },
  VIEW: { deck: "estudar", q: "questoes", gaso: "gaso", micro: "micro", mn: "mnemonicos", honra: "honra" },
  PH: { deck: "", q: "Ex.: Sepse e choque séptico", gaso: "Ex.: Acidose metabólica com AG alto", micro: "Ex.: Ventilação mecânica", mn: "Ex.: Antídotos", honra: "Ex.: Bússola da paciência", livre: "Ex.: Capítulo de SDRA do livro ou aula de VM" },
  CAUSAS: [["cel", "📱 Celular"], ["pens", "💭 Pensamento"], ["ruido", "🔊 Barulho"], ["sono", "😴 Cansaço ou sono"], ["fome", "🍽️ Fome ou sede"], ["pessoa", "🗣️ Alguém chamou"], ["tedio", "🥱 Tédio"], ["outro", "❔ Outro"]],
  DICA: { cel: "📵 Na próxima, deixe o celular em outro cômodo ou dentro de uma gaveta: longe dos olhos, longe da mão.", pens: "🗒️ Assim que o pensamento surgir, toque em 🗒️, anote em 5 palavras e volte. Ele fica guardado para depois.", ruido: "🎧 Fones com ruído branco ou abafador, ou troque de lugar antes de começar.", sono: "🌬️ Comece por um bloco menor e faça a pausa ativa em pé. Prefira o seu horário de mais energia.", fome: "💧 Água e um lanche leve antes do bloco evitam a interrupção no meio.", pessoa: "🚪 Avise antes: “estou em foco por 25 minutos, depois falo com você”.", tedio: "🔀 Mude o formato sem mudar o tema: dos cards para as questões ou o caso clínico do mesmo assunto.", outro: "🧭 Revise o ritual de largada: ele tira do caminho o que mais interrompe." },
  RIT: [["cel", "📵 Celular no silencioso, virado ou em outro cômodo"], ["agua", "💧 Água por perto"], ["wc", "🚻 Banheiro resolvido"], ["mesa", "🧹 Só o material deste tema na mesa e na tela"], ["notas", "🗒️ Sei onde anotar distrações (botão 🗒️ da barra)"]],
  QL: [null, ["😵", "Disperso"], ["🌫️", "Oscilante"], ["🙂", "Razoável"], ["🎯", "Bom"], ["💎", "Imersão total"]],
  SUBS: [["sessao", "⏳ Sessão"], ["prog", "📈 Progresso"], ["nota", "🗒️ Estacionamento"], ["som", "🎧 Sons"], ["met", "📘 Método"]],
  sub: lsGet("foSub") || "sessao", run: null, end: null, res: null, brk: null, outV: false, outH: false, ckOn: 0, tk: null, ac: null, wl: null,
  selDur: 0, rit: {}, resp: 0, conf: 0,
  R() { const r = (S.logs._fo = S.logs._fo || {}); if (!r.s || typeof r.s !== "object") r.s = {}; if (!r.p || typeof r.p !== "object") r.p = {}; return r; },
  opt(k, d) { const v = lsGet("fo_" + k); return v === null ? d : v === "1"; },
  setOpt(k, v) { lsSet("fo_" + k, v ? "1" : "0"); },
  ls(k) { try { const v = lsGet(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
  mmss(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); },
  m1(ms) { return Math.round(ms / 6000) / 10; },
  fmt(n) { return (Math.round(n * 10) / 10).toLocaleString("pt-BR"); },
  anc(r) { const a = this.ANC[r.an] || this.ANC.livre; return `${a[0]} ${esc(r.nm || a[1])}`; },
  sessions() { return Object.values(this.R().s).filter(x => x && x.t0).sort((a, b) => a.t0 - b.t0); },

  /* ---- 🪜 escada: refeita a partir do histórico (sincroniza sem conflito entre aparelhos) ---- */
  ladder() {
    const R = this.R(), b = R.b && typeof R.b === "object" ? R.b : null, N = this.DEG.length;
    let i = b ? Math.max(0, Math.min(N - 1, b.d | 0)) : 0, ok = 0, bad = 0, top = i;
    for (const x of this.sessions()) {
      if (!x.lad || (b && (x.te || x.t0) <= b.t) || x.dur !== this.DEG[i]) continue;
      if (x.cl) { ok++; bad = 0; if (ok >= 2 && i < N - 1) { i++; ok = 0; } else if (ok > 2) ok = 2; }
      else if (x.tr) { bad++; ok = 0; if (bad >= 2 && i > 0) { i--; bad = 0; } }
      top = Math.max(top, i);
    }
    return { i, min: this.DEG[i], ok, bad, top: this.DEG[top], last: i === N - 1, set: !!b };
  },
  stats() {
    const ss = this.sessions(), n = ss.length, min = ss.reduce((a, x) => a + (x.min || 0), 0), l7 = ss.slice(-7);
    const avg7 = l7.length ? l7.reduce((a, x) => a + (x.min || 0), 0) / l7.length : 0;
    const days = [...new Set(ss.map(x => dayKey(x.t0)))].sort(); let run = 0, maxRun = 0, prev = 0;
    for (const d of days) { const t = new Date(d + "T12:00").getTime(); run = prev && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1; maxRun = Math.max(maxRun, run); prev = t; }
    let cur = 0; const on = new Set(days); for (let k = on.has(today()) ? 0 : 1; on.has(dayKey(Date.now() - k * DAY)); k++) cur++;
    const ck = ss.reduce((a, x) => [a[0] + ((x.ck || [])[0] || 0), a[1] + ((x.ck || [])[1] || 0)], [0, 0]);
    const cs = {}; for (const x of ss) for (const c of x.cs || []) cs[c] = (cs[c] || 0) + 1;
    return { n, min: Math.round(min), avg7, l7: l7.length, cl: ss.filter(x => x.cl).length, z25: ss.filter(x => x.cl && x.dur >= 25).length, rt: ss.reduce((a, x) => a + (x.rt || 0), 0),
      dv: ss.reduce((a, x) => a + (x.dv || 0), 0), cur, maxRun, ck, cs, top: this.ladder().top, ss, hoje: ss.filter(x => dayKey(x.t0) === today()).length };
  },

  /* ---- ciclo de vida ---- */
  init() {
    this.run = this.ls("foRun"); this.end = this.ls("foEnd"); this.brk = this.ls("foBrk");
    const now = Date.now();
    if (this.run && (!this.run.t0 || now - this.run.t0 > 6 * 3600000)) { this.run = null; lsSet("foRun", ""); }
    if (this.run) {   // app fechado ou recarregado no meio do bloco: o intervalo sem o app conta como fora do tema
      const r = this.run, gap = now - (r.ls || now);
      if (r.pz) { if (now - r.pz > this.PZMAX) { r.pzT += this.PZMAX; r.pz = 0; } }
      else if (gap > 5000 && r.an !== "livre") { r.foT += Math.min(gap, Math.max(0, r.t0 + r.dur * MIN + r.pzT - (r.ls || now))); r.dv++; }
      r.fo = 0; r.ls = now; this.save();
    }
    if (this.brk && now - this.brk.t0 > this.brk.dur * MIN + 30 * MIN) { this.brk = null; lsSet("foBrk", ""); }
    const host = $("header"); if (host && !$("#foBar")) { const d = document.createElement("div"); d.id = "foBar"; d.className = "foBar vozSkip"; d.hidden = true; d.setAttribute("role", "status"); host.appendChild(d); }
    if (!$("#foNote")) { const d = document.createElement("div"); d.id = "foNote"; d.className = "foNote vozSkip"; d.hidden = true;
      d.innerHTML = `<b>🗒️ Estacionar pensamento</b><small>Anote em poucas palavras e volte ao tema. Fica guardado na aba ⏳ Foco.</small><input id="foNoteIn" maxlength="160" placeholder="Ex.: pagar a conta · responder o grupo · pesquisar X" autocomplete="off"><div class="row"><button class="btn gold sm" data-fo="notaOk">💾 Guardar e voltar</button><button class="btn sm" data-fo="notaX">Cancelar</button></div>`;
      document.body.appendChild(d); }
    document.addEventListener("click", e => { const b = e.target.closest("[data-fo],[data-foq],[data-foc],[data-foan],[data-fodur],[data-forit],[data-fobase],[data-fosub],[data-foopt],[data-fopk]"); if (b) this.click(b, e); });
    document.addEventListener("keydown", e => { if (e.target && e.target.id === "foNoteIn") { if (e.key === "Enter") { e.preventDefault(); this.act("notaOk"); } else if (e.key === "Escape") this.act("notaX"); } });
    document.addEventListener("visibilitychange", () => { this.outH = document.visibilityState === "hidden"; if (this.run) { this.sync(); if (!this.outH) this.lock(); } });
    clearInterval(this.tk); this.tk = setInterval(() => this.tick(), 1000);
    this.bar();
  },
  save() { if (this.run) { this.run.ls = Date.now(); lsSet("foRun", JSON.stringify(this.run)); } else lsSet("foRun", ""); },
  times(now = Date.now()) {
    const r = this.run, pz = r.pzT + (r.pz ? now - r.pz : 0), el = Math.max(0, Math.min(r.dur * MIN, now - r.t0 - pz)), fo = Math.min(el, r.foT + (r.fo ? now - r.fo : 0));
    return { el, rem: r.dur * MIN - el, fo, no: Math.max(0, el - fo) };
  },
  isOut() { const r = this.run; return !!r && r.an !== "livre" && !r.pz && (this.outV || this.outH); },
  sync(now = Date.now()) {   // entra ou sai do estado "fora do tema" (outra aba, outro app ou tela apagada)
    const r = this.run; if (!r) return;
    const out = this.isOut();
    if (out && !r.fo) { r.fo = now; r.foS = now; }
    else if (!out && r.fo) { r.foT += now - r.fo; const seg = now - (r.foS || r.fo); r.fo = 0; if (seg > 5000 && !r.pz) { r.dv++; toast("🔁 <b>De volta ao tema.</b> Perceber e voltar também é treino.", 2600); } }
    this.save(); this.bar();
  },
  route(view) {
    if (!this.run) { this.outV = false; return; }
    const ok = this.run.an === "livre" || view === "foco" || view === this.VIEW[this.run.an];
    if (this.outV !== !ok) { this.outV = !ok; this.sync(); }
  },
  tick() {
    const now = Date.now();
    if (this.brk) { const rem = this.brk.t0 + this.brk.dur * MIN - now; if (rem <= 0) { this.brk = null; lsSet("foBrk", ""); this.beep("fim"); toast("☕ <b>Pausa encerrada.</b> Pronto para o próximo bloco?", 4500); this.bar(); if (location.hash === "#foco") this.render(); } else this.paintBrk(rem); }
    const r = this.run; if (!r) return;
    if (r.pz && now - r.pz >= this.PZMAX) { this.act("retoma"); toast("▶️ A pausa de 3 min acabou — o bloco continua.", 3000); }
    if (!r.pz && document.visibilityState === "visible") this.save();
    const T = this.times(now);
    if (T.rem <= 0) return this.finish(true);
    if (this.ckOn && now - this.ckOn > 45000) { this.ckOn = 0; r.nck = now + this.nextCk(); this.bar(); }
    if (this.opt("ck", true) && !r.pz && !this.ckOn && now >= r.nck && T.rem > 2 * MIN && T.el > 2 * MIN && document.visibilityState === "visible" && !this.isOut()) this.ckShow();
    if (!r.half && T.el >= r.dur * MIN / 2 && r.dur >= 8) { r.half = 1; this.save(); toast("⏳ <b>Metade do caminho.</b> Siga no mesmo tema.", 2500); }
    if (!r.l2 && T.rem <= 2 * MIN && r.dur >= 8) { r.l2 = 1; this.save(); toast("🏁 <b>Últimos 2 minutos.</b> Feche o raciocínio.", 2500); }
    this.paint(T);
  },
  nextCk() { return (4 + Math.random() * 4) * MIN; },
  lock() { if (!this.opt("wl", true) || !this.run || !("wakeLock" in navigator)) return; try { navigator.wakeLock.request("screen").then(l => { this.wl = l; }).catch(() => { }); } catch (e) { } },
  unlock() { try { if (this.wl) this.wl.release(); } catch (e) { } this.wl = null; },
  beep(kind) {
    if (this.opt("som", true)) try {
      const C = this.ac || (this.ac = new (window.AudioContext || window.webkitAudioContext)()); if (C.state === "suspended") C.resume();
      const t = C.currentTime, notes = kind === "fim" ? [523.25, 659.25, 783.99] : kind === "ck" ? [880, 1174.66] : [659.25];
      notes.forEach((f, i) => { const o = C.createOscillator(), g = C.createGain(), s = t + i * 0.18; o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.16, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.6); o.connect(g); g.connect(C.destination); o.start(s); o.stop(s + 0.65); });
    } catch (e) { }
    try { if (navigator.vibrate) navigator.vibrate(kind === "fim" ? [120, 80, 120] : 60); } catch (e) { }
  },
  speak(t) { if (this.opt("voz", false) && VOZ.ok) VOZ.say(t, { label: "Foco" }); },

  /* ---- ações ---- */
  start() {
    const an = lsGet("foAn") || "deck", L = this.ladder(), dur = this.selDur || L.min, now = Date.now();
    let nm = "", prefix = null;
    if (an === "deck") { prefix = ($("#foDeck") || {}).value || lsGet("foDeck") || ""; if (!prefix) return toast("🎴 Escolha o baralho do tema."); lsSet("foDeck", prefix); nm = prefix.split("::").pop(); }
    else { nm = (($("#foNm") || {}).value || "").trim().slice(0, 80); if (an === "livre" && !nm) return toast("📖 Escreva qual é o tema (livro, aula ou artigo)."); lsSet("foNm", nm); }
    const meta = (($("#foMeta") || {}).value || "").trim().slice(0, 140), se = (($("#foSe") || {}).value || "").trim().slice(0, 140);
    if (se) lsSet("foSe", se);
    const nr = this.RIT.filter(([k]) => this.rit[k]).length, rit = nr >= 4 && !!meta ? 1 : 0;
    this.end = null; this.res = null; lsSet("foEnd", ""); this.brk = null; lsSet("foBrk", "");
    this.run = { id: "F" + now.toString(36) + Math.random().toString(36).slice(2, 6), t0: now, dur, an, nm, prefix, lad: dur === L.min ? 1 : 0, deg: L.min, rit, resp: this.resp ? 1 : 0, meta, se,
      pz: 0, pzT: 0, pzN: 0, fo: 0, foT: 0, dv: 0, rt: 0, ck: [0, 0], nck: now + this.nextCk(), half: 0, l2: 0 };
    this.rit = {}; this.resp = 0; this.selDur = 0; this.tmp = {}; this.outH = document.visibilityState === "hidden"; this.outV = false;
    this.beep("ini"); this.lock(); AMB.blockStart(); this.save();
    this.speak(`Foco de ${dur} minutos. Tema: ${nm || this.ANC[an][1]}. Começou.`);
    toast(`⏳ <b>Foco de ${dur} min começou</b> · ${this.anc(this.run)}${meta ? " · meta: " + esc(meta) : ""}`, 3500);
    if (an === "deck") { if (Study.prefix === prefix && Study.started) location.hash = "estudar"; else startStudy(prefix); }
    else if (this.VIEW[an]) location.hash = this.VIEW[an];
    else this.render();
    this.route((location.hash || "#inicio").slice(1)); this.bar();
  },
  finish(done) {
    const r = this.run; if (!r) return; const now = Date.now();
    if (r.pz) { r.pzT += now - r.pz; r.pz = 0; }
    if (r.fo) { r.foT += now - r.fo; if (now - (r.foS || r.fo) > 5000) r.dv++; r.fo = 0; }
    const T = this.times(now);
    this.end = { id: r.id, t0: r.t0, dur: r.dur, an: r.an, nm: r.nm, prefix: r.prefix, lad: r.lad, deg: r.deg, rit: r.rit, meta: r.meta, done: done ? 1 : 0,
      el: this.m1(T.el), min: this.m1(T.no), dv: r.dv, rt: r.rt, ck: r.ck, pzN: r.pzN, q: 0, cs: [], amb: r.amb || "" };
    this.run = null; this.ckOn = 0; this.save(); lsSet("foEnd", JSON.stringify(this.end)); this.unlock(); AMB.blockEnd();
    this.beep("fim"); this.speak(done ? "Bloco de foco concluído. Registre como foi." : "Bloco encerrado.");
    toast(done ? "✅ <b>Bloco de foco concluído!</b> Registre como foi." : "⏹️ Bloco encerrado. Registre como foi.", 4000);
    this.sub = "sessao"; lsSet("foSub", "sessao"); this.bar();
    if (location.hash !== "#foco") location.hash = "foco"; else this.render();
  },
  record(skip) {
    const e = this.end; if (!e) return; const L0b = this.ladder(), pct = e.dur ? e.min / e.dur : 0;
    const cl = e.done && pct >= 0.9 && e.dv <= 2 && (skip || e.q >= 3) ? 1 : 0, tr = (!e.done && e.el < 0.6 * e.dur) || pct < 0.7 ? 1 : 0;
    const rec = { t0: e.t0, te: Date.now(), dur: e.dur, an: e.an, nm: e.nm, lad: e.lad, el: e.el, min: e.min, dv: e.dv, rt: e.rt, ck: e.ck, q: skip ? 0 : e.q, cs: skip ? [] : e.cs, done: e.done, cl, tr, rit: e.rit, amb: e.amb || "" };
    if (e.meta) rec.meta = e.meta;
    this.R().s[e.id] = rec;
    const L1 = this.ladder(), up = L1.i > L0b.i && e.lad, down = L1.i < L0b.i && e.lad;
    const xp = { base: Math.min(e.dur, Math.round(e.min)), cl: cl ? 10 : 0, rit: e.rit ? 5 : 0, rt: Math.min(10, 2 * (e.rt || 0)), ref: skip ? 0 : 3, up: up ? 15 : 0 };
    rec.xp = Object.values(xp).reduce((a, b) => a + b, 0);
    const L = L0(); L.foN = (L.foN || 0) + 1; L.foM = (L.foM || 0) + Math.round(e.min);
    this.res = { rec, xp, up, down, L: L1, top: (e.cs || [])[0] || "" };
    this.end = null; lsSet("foEnd", "");
    saveLog(); if (rec.xp) addXP(rec.xp, "foco", "o");
    if (up) toast(`🪜 <b>Subiu de degrau:</b> agora ${L1.min} min!`, 4500);
    this.render(); this.bar();
  },
  click(b, ev) {
    const d = b.dataset;
    if (d.fo) { ev.preventDefault(); return this.act(d.fo, b); }
    if (d.fosub) { this.sub = d.fosub; lsSet("foSub", d.fosub); return this.render(); }
    if (d.foan) { lsSet("foAn", d.foan); return this.render(); }
    if (d.fodur) { this.selDur = +d.fodur; return this.render(); }
    if (d.forit) { this.rit[d.forit] = !this.rit[d.forit]; b.classList.toggle("on", !!this.rit[d.forit]); b.setAttribute("aria-pressed", this.rit[d.forit] ? "true" : "false"); return; }
    if (d.fobase) { const R = this.R(); R.b = { d: Math.max(0, this.DEG.indexOf(+d.fobase)), t: Date.now() }; saveLog(); this.selDur = 0; this.conf = 0; toast(`🪜 Ponto de partida: <b>${d.fobase} min</b>. A escada sobe com 2 sessões limpas seguidas.`, 4000); return this.render(); }
    if (d.foq && this.end) { this.end.q = +d.foq; lsSet("foEnd", JSON.stringify(this.end)); return this.render(); }
    if (d.foc && this.end) { const c = d.foc, l = this.end.cs = this.end.cs || []; const i = l.indexOf(c); if (i >= 0) l.splice(i, 1); else l.push(c); lsSet("foEnd", JSON.stringify(this.end)); b.classList.toggle("on", i < 0); return; }
    if (d.foopt) { const k = d.foopt, v = !this.opt(k, k !== "voz"); this.setOpt(k, v); b.classList.toggle("on", v); b.setAttribute("aria-pressed", v ? "true" : "false"); if (k === "wl") v ? this.lock() : this.unlock(); return; }
    if (d.fopk) { const R = this.R(), p = R.p[d.fopk]; if (!p) return; if (b.dataset.k === "ok") p.d = Date.now(); else p.del = 1; saveLog(); return this.render(); }
  },
  act(a, b) {
    const r = this.run, now = Date.now();
    switch (a) {
      case "go": return this.start();
      case "volta": if (!r) return; if (r.an === "deck") { if (Study.prefix === r.prefix && Study.started) location.hash = "estudar"; else startStudy(r.prefix); } else location.hash = this.VIEW[r.an] || "foco"; return;
      case "dist": if (!r) return; r.rt++; this.save(); this.bar(); this.paint(); return toast("🔁 <b>Notou e voltou: +1 retorno.</b> É exatamente o músculo que estamos treinando.", 2600);
      case "nota": { const n = $("#foNote"); n.hidden = false; const i = $("#foNoteIn"); i.value = ""; setTimeout(() => i.focus(), 30); return; }
      case "notaX": $("#foNote").hidden = true; return;
      case "notaOk": { const x = ($("#foNoteIn").value || "").trim(); $("#foNote").hidden = true; if (!x) return; const R = this.R(); R.p["P" + now.toString(36) + Math.random().toString(36).slice(2, 5)] = { x: x.slice(0, 160), t: now, d: 0 }; if (r) { r.pk = (r.pk || 0) + 1; this.save(); } saveLog(); toast("🗒️ <b>Estacionado.</b> Agora volte ao tema — depois você resolve.", 2600); if (location.hash === "#foco" && !r) this.render(); return; }
      case "ckS": case "ckN": if (!r) return; r.ck[1]++; if (a === "ckS") r.ck[0]++; else r.rt++; this.ckOn = 0; r.nck = now + this.nextCk(); this.save(); this.bar(); this.paint();
        return toast(a === "ckS" ? "✅ No tema. Siga assim." : "🔁 <b>Percebeu e voltou: +1 retorno.</b>", 2200);
      case "pausa": if (!r || r.pz) return; if (r.pzN >= 1) return toast("⏸️ A pausa de emergência já foi usada neste bloco."); r.pz = now; r.pzN++; this.sync(); this.render(); return toast("⏸️ Pausa de até 3 min. O relógio do bloco parou.", 2600);
      case "retoma": if (!r || !r.pz) return; r.pzT += Math.min(this.PZMAX, now - r.pz); r.pz = 0; this.sync(); this.render(); return;
      case "parar": if (!r) return; if (!this.conf) { this.conf = 1; this.render(); clearTimeout(this._cf); this._cf = setTimeout(() => { this.conf = 0; if (location.hash === "#foco") this.render(); }, 4000); return; } this.conf = 0; return this.finish(false);
      case "sim": if (!r || r.an !== "deck") return; return startSim(null, r.prefix, 50);
      case "salvar": return this.record(false);
      case "pular": return this.record(true);
      case "brk": { const n = this.stats().hoje, dur = n && n % 4 === 0 ? 15 : 5; this.brk = { t0: now, dur }; lsSet("foBrk", JSON.stringify(this.brk)); this.res = null; this.bar(); this.render(); return toast(`☕ Pausa ativa de ${dur} min começou.`, 2500); }
      case "brkEnd": this.brk = null; lsSet("foBrk", ""); this.bar(); this.render(); return;
      case "novo": this.res = null; this.render(); return;
      case "resp": return this.breathe(b);
      case "recal": { const R = this.R(); delete R.b; saveLog(); this.sub = "sessao"; lsSet("foSub", "sessao"); this.render(); return toast("🪜 Escolha de novo o ponto de partida."); }
      case "limpaPk": { const R = this.R(); let n = 0; for (const p of Object.values(R.p)) if (p && p.d && !p.del) { p.del = 1; n++; } saveLog(); this.render(); return toast(`🧹 ${n} item(ns) resolvido(s) arquivado(s).`); }
    }
  },
  breathe(b) {   // 3 ciclos de 4 s inspirando e 6 s soltando (30 s)
    const box = $("#foResp"); if (!box || box.dataset.on) return; box.dataset.on = "1"; let k = 0;
    const step = () => {
      if (k >= 6) { delete box.dataset.on; box.className = "foResp ok"; box.textContent = "✅ 3 respirações"; this.resp = 1; return; }
      const ins = k % 2 === 0; box.className = "foResp " + (ins ? "in" : "out"); box.textContent = (ins ? "🌬️ Inspire… " : "😮‍💨 Solte… ") + (Math.floor(k / 2) + 1) + "/3";
      k++; setTimeout(step, ins ? 4000 : 6000);
    };
    step();
  },
  ckShow() { this.ckOn = Date.now(); this.beep("ck"); this.bar(); },

  /* ---- barra fixa no topo (visível em todas as abas) ---- */
  bar() {
    const el = $("#foBar"); if (!el) return; const r = this.run;
    if (!r && !this.brk && !this.end) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false; el.className = "foBar vozSkip";
    if (this.end && !r) { el.innerHTML = `<a href="#foco" class="foClk">✅ <b>Bloco de foco encerrado</b></a><a class="btn sm gold" href="#foco">📝 Registrar ›</a>`; return; }
    if (!r && this.brk) { el.classList.add("brk"); el.innerHTML = `<a href="#foco" class="foClk">☕ Pausa ativa · <b id="foBT">${this.mmss(this.brk.t0 + this.brk.dur * MIN - Date.now())}</b></a><span class="foNm">levante, água, olhe longe</span><button class="btn sm" data-fo="brkEnd">⏭️ Encerrar pausa</button>`; return; }
    const T = this.times(), out = this.isOut();
    if (r.pz) { el.classList.add("pz"); el.innerHTML = `<a href="#foco" class="foClk">⏸️ Pausa · <b id="foBT">${this.mmss(this.PZMAX - (Date.now() - r.pz))}</b></a><span class="foNm">${this.anc(r)}</span><button class="btn sm gold" data-fo="retoma">▶️ Retomar</button>`; return; }
    if (this.ckOn) { el.classList.add("ck"); el.innerHTML = `<span class="foClk">🧭 <b>Você está no tema agora?</b></span><button class="btn sm gold" data-fo="ckS">✅ Sim</button><button class="btn sm" data-fo="ckN">😵 Divaguei, voltei</button>`; return; }
    if (out) el.classList.add("out");
    el.innerHTML = `<a href="#foco" class="foClk" title="Abrir a aba Foco">⏳ <b id="foBT">${this.mmss(T.rem)}</b></a><span class="foNm">${this.anc(r)}</span><span class="foSt" id="foBS" title="desvios · retornos">↪️ ${r.dv} · 🔁 ${r.rt}</span>`
      + (out ? `<button class="btn sm gold" data-fo="volta">🧭 Fora do tema · ↩️ Voltar</button>` : `<button class="btn sm" data-fo="dist" title="Me distraí e voltei (+1 retorno)" aria-label="Me distraí e voltei">😵 Voltei</button><button class="btn sm" data-fo="nota" title="Estacionar um pensamento" aria-label="Estacionar um pensamento">🗒️</button>`) + `<button class="btn sm ambBarB" data-amb="bar" title="Som de fundo" aria-label="Ligar ou desligar o som de fundo">${AMB.on ? "🎧" : "🔇"}</button>`;
  },
  paint(T) {
    const r = this.run; if (!r) return; T = T || this.times();
    const bt = $("#foBT"); if (bt && !r.pz && !this.ckOn) bt.textContent = this.mmss(T.rem); else if (bt && r.pz) bt.textContent = this.mmss(this.PZMAX - (Date.now() - r.pz));
    const bs = $("#foBS"); if (bs) bs.textContent = `↪️ ${r.dv} · 🔁 ${r.rt}`;
    if (location.hash !== "#foco") return;
    const c = $("#foArc"); if (c) c.style.strokeDashoffset = String(339.29 * (T.rem / (r.dur * MIN)));
    const t = $("#foTime"); if (t) t.textContent = r.pz ? "⏸️" : this.mmss(T.rem);
    const nt = $("#foNo"); if (nt) nt.textContent = `${this.fmt(T.no / MIN)} min no tema (${Math.round(100 * T.no / Math.max(1, T.el))}%)`;
    const dv = $("#foDv"); if (dv) dv.textContent = `↪️ ${r.dv} desvio(s) · 🔁 ${r.rt} retorno(s) · 🧭 ${r.ck[0]}/${r.ck[1]} no tema`;
  },
  paintBrk(rem) { const bt = $("#foBT"); if (bt && !this.run) bt.textContent = this.mmss(rem); const t = $("#foBrkT"); if (t) t.textContent = this.mmss(rem); },

  /* ---- aba ⏳ Foco ---- */
  open() { this.render(); },
  head(st, L) {
    const avg = st.avg7, pc = Math.min(100, Math.round(100 * avg / 25));
    const steps = this.DEG.map((m, i) => `<span class="foStep ${i < L.i ? "ok" : i === L.i ? "cur" : ""}" title="${m} min">${m}</span>`).join("");
    return `<div class="panel foHead"><div class="foTop"><div class="foBig">⏳</div><div class="grow"><h2 style="margin:0">Foco 360X</h2><small class="foSub">Condicionamento de foco e atenção: um tema por vez, subindo até 25 minutos.</small></div></div>
     <div class="foLad" aria-label="Escada do foco">${steps}</div>
     <div class="foKpi"><div><b>${L.min} min</b><span>🪜 degrau ${L.i + 1}/${this.DEG.length}${L.last ? " · Zona 25" : ` · ${L.ok}/2 limpas para subir`}</span></div>
      <div><b>${st.l7 ? this.fmt(avg) : "—"} min</b><span>📊 média no tema (últimas ${st.l7 || 7})</span><span class="xpTrack"><i style="width:${pc}%"></i></span></div>
      <div><b>${st.cur}</b><span>🔥 dia(s) seguidos com foco</span></div><div><b>${st.min.toLocaleString("pt-BR")}</b><span>⏱️ minutos no tema (total)</span></div></div></div>`;
  },
  render() {
    const h = $("#foHost"); if (!h) return;
    const st = this.stats(), L = this.ladder();
    const tabs = `<div class="hoSubs foSubs">${this.SUBS.map(([k, l]) => `<button class="btn ${k === this.sub ? "gold" : ""}" data-fosub="${k}">${l}${k === "nota" ? ` (${this.pk().filter(p => !p.d).length})` : ""}</button>`).join("")}</div>`;
    if (!this.run && !this.end && !this.res) { const keep = {}; for (const id of ["foMeta", "foSe", "foNm", "foDeck"]) { const el = $("#" + id); if (el) keep[id] = el.value; } this.tmp = Object.assign(this.tmp || {}, keep); }
    let body = "";
    if (this.sub === "prog") body = this.vProg(st, L); else if (this.sub === "nota") body = this.vNota(); else if (this.sub === "met") body = this.vMet(); else if (this.sub === "som") body = AMB.vSom();
    else body = this.run ? this.vRun() : this.end ? this.vEnd() : this.res ? this.vRes() : this.brk ? this.vBrk() : !L.set ? this.vBase() : this.vSetup(L);
    h.innerHTML = this.head(st, L) + tabs + body;
    if (this.run) this.paint();
  },
  vBase() {
    return `<div class="panel foCard"><h3>🪜 Ponto de partida</h3><p>Quanto tempo você consegue hoje, num só tema, <b>sem pegar no celular nem trocar de assunto</b>? Escolha um valor confortável: a escada sobe sozinha quando ficar fácil.</p>
     <div class="foChips">${[5, 8, 10, 12, 15, 20, 25].map(m => `<button class="btn" data-fobase="${m}">${m} min</button>`).join("")}</div>
     <p class="metaNow">Na dúvida, comece por <b>10 min</b>. Duas sessões limpas seguidas sobem um degrau; dois tropeços seguidos descem um, sem culpa: a escada se ajusta a você.</p></div>`;
  },
  decks() { return [...new Set(S.cards.flatMap(c => { const p = c.deck.split("::"); return p.map((_, i) => p.slice(0, i + 1).join("::")); }))].sort((a, b) => a.localeCompare(b, "pt", { numeric: true })); },
  vSetup(L) {
    const an = this.ANC[lsGet("foAn")] ? lsGet("foAn") : "deck", dur = this.selDur || L.min, T = this.tmp || {}, deck = T.foDeck ?? (lsGet("foDeck") || "");
    const ancB = Object.entries(this.ANC).map(([k, [ic, nm]]) => `<button class="btn sm ${k === an ? "gold" : ""}" data-foan="${k}" aria-pressed="${k === an}">${ic} ${nm}</button>`).join("");
    const pick = an === "deck" ? `<select id="foDeck" class="grow" aria-label="Baralho do tema"><option value="">Escolha o baralho…</option>${this.decks().map(n => `<option value="${esc(n)}" ${n === deck ? "selected" : ""}>${esc(n.replace(/[^:]+::/g, "· "))}</option>`).join("")}</select>`
      : `<input id="foNm" class="grow" maxlength="80" placeholder="${esc(this.PH[an])}" value="${esc(T.foNm ?? (lsGet("foNm") || ""))}" aria-label="Tema da sessão">`;
    const durB = this.DUR.map(m => `<button class="btn sm ${m === dur ? "gold" : ""} ${this.DEG.includes(m) ? "" : "x"}" data-fodur="${m}">${m}${m === L.min ? " 🪜" : ""}</button>`).join("");
    const opt = (k, d, lb) => `<button class="btn sm foOpt ${this.opt(k, d) ? "on" : ""}" data-foopt="${k}" aria-pressed="${this.opt(k, d)}">${lb}</button>`;
    return `<div class="panel foCard"><h3>1️⃣ Âncora: o único tema deste bloco</h3><div class="foChips">${ancB}</div><div class="row" style="margin-top:8px">${pick}</div>
      <p class="metaNow">${an === "livre" ? "📖 Fora do app: o relógio corre aqui e as 🧭 checagens perguntam se você segue no tema." : `Sair de ${this.ANC[an][0]} ${this.ANC[an][1]} (outra aba ou outro app) conta como <b>desvio</b> e o tempo fora não entra como foco.`}</p></div>
     <div class="panel foCard"><h3>2️⃣ Duração</h3><div class="foChips">${durB}</div>
      <p class="metaNow">${dur === L.min ? `🪜 <b>Sessão de degrau</b> (${L.min} min): conta para subir a escada.` : `🆓 <b>Sessão livre</b> (${dur} min): dá XP e entra na média, mas não mexe na escada (o degrau atual é ${L.min} min).`}</p></div>
     <div class="panel foCard"><h3>3️⃣ Ritual de largada <small>(1 min · +5 XP)</small></h3>
      <div class="foRit">${this.RIT.map(([k, l]) => `<button class="foChk ${this.rit[k] ? "on" : ""}" data-forit="${k}" aria-pressed="${!!this.rit[k]}">${l}</button>`).join("")}</div>
      <label class="foLbl">🎯 Meta concreta deste bloco<input id="foMeta" maxlength="140" placeholder="Ex.: 30 cards de choque · 10 questões de sepse · 8 páginas do capítulo" value="${esc(T.foMeta || "")}"></label>
      <label class="foLbl">🧭 Se eu me distrair, então…<input id="foSe" maxlength="140" value="${esc(T.foSe ?? (lsGet("foSe") || "anoto no 🗒️ em 5 palavras e volto ao tema"))}"></label>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-fo="resp">🌬️ 3 respirações (30 s)</button><span id="foResp" class="foResp">${this.resp ? "✅ 3 respirações" : ""}</span></div>
      <p class="metaNow">O bônus do ritual vale com 4 dos 5 itens marcados e a meta escrita.</p></div>
     ${AMB.panel()}
     <div class="panel foCard"><h3>⚙️ Durante o bloco</h3><div class="foChips">${opt("som", true, "🔔 Som e vibração")}${opt("ck", true, "🧭 Checagens de presença")}${opt("voz", false, "🗣️ Avisos por voz")}${opt("wl", true, "💡 Tela sempre ligada")}</div>
      <p class="metaNow">🧭 A cada 4 a 8 min, a barra do topo pergunta se você está no tema. Responder com honestidade é o treino: notar a divagação e voltar.</p></div>
     <button class="btn gold foGo" data-fo="go">▶️ Começar foco de ${dur} min</button>`;
  },
  vRun() {
    const r = this.run, out = this.isOut();
    return `<div class="panel foRun ${out ? "out" : ""}"><div class="foRing" role="timer" aria-label="Tempo restante do bloco"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" class="bg"/><circle id="foArc" cx="60" cy="60" r="54" class="fg" stroke-dasharray="339.29" stroke-dashoffset="339.29"/></svg><div class="foRingT"><b id="foTime">--:--</b><small>${r.dur} min · ${r.lad ? "🪜 degrau" : "🆓 livre"}</small></div></div>
      <div class="foInfo"><div class="foAnc">${this.anc(r)}</div>${r.meta ? `<div class="foMeta">🎯 ${esc(r.meta)}</div>` : ""}${r.se ? `<div class="foMeta">🧭 Se me distrair: ${esc(r.se)}</div>` : ""}
       <div id="foNo" class="foLive"></div><div id="foDv" class="foLive"></div>
       ${r.pz ? `<div class="foMeta">⏸️ Em pausa (até 3 min). O tempo do bloco está parado.</div>` : ""}
       <div class="foChips" style="margin-top:10px">${r.an !== "livre" ? `<button class="btn gold sm" data-fo="volta">↩️ Ir para o tema</button>` : ""}${r.an === "deck" ? `<button class="btn sm" data-fo="sim" title="Quando não houver cards pendentes no baralho">🎲 Simulado do mesmo baralho</button>` : ""}
        <button class="btn sm" data-fo="dist">😵 Me distraí, voltei</button><button class="btn sm" data-fo="nota">🗒️ Estacionar pensamento</button>
        ${r.pz ? `<button class="btn sm gold" data-fo="retoma">▶️ Retomar</button>` : `<button class="btn sm" data-fo="pausa" ${r.pzN ? "disabled" : ""}>⏸️ Pausa de emergência</button>`}
        <button class="btn sm ${this.conf ? "red" : ""}" data-fo="parar">${this.conf ? "⚠️ Toque de novo para encerrar" : "🛑 Encerrar"}</button></div>${AMB.mini()}</div></div>
     <p class="metaNow">🔁 <b>Divagar é normal:</b> o treino não é nunca se distrair, é perceber mais cedo e voltar. Cada “😵 voltei” e cada 🧭 respondida com honestidade fortalecem esse retorno.</p>`;
  },
  vEnd() {
    const e = this.end, pct = e.dur ? Math.round(100 * e.min / e.dur) : 0;
    return `<div class="panel foCard foEndC"><h3>${e.done ? "✅ Bloco concluído" : "⏹️ Bloco encerrado antes do tempo"} · ${this.anc(e)}</h3>
     <div class="foKpi"><div><b>${this.fmt(e.el)}/${e.dur}</b><span>⏱️ minutos do bloco</span></div><div><b>${this.fmt(e.min)} min</b><span>🎯 no tema (${pct}%)</span></div><div><b>${e.dv}</b><span>↪️ desvios</span></div><div><b>${e.rt}</b><span>🔁 retornos percebidos</span></div><div><b>${e.ck[0]}/${e.ck[1]}</b><span>🧭 checagens no tema</span></div></div>
     ${e.meta ? `<p class="foMeta">🎯 Meta: ${esc(e.meta)}</p>` : ""}
     <h4>Como foi a qualidade do foco?</h4><div class="foChips">${[1, 2, 3, 4, 5].map(i => `<button class="btn sm ${e.q === i ? "gold" : ""}" data-foq="${i}">${this.QL[i][0]} ${i} · ${this.QL[i][1]}</button>`).join("")}</div>
     <h4>O que mais puxou a sua atenção? <small>(opcional)</small></h4><div class="foChips">${this.CAUSAS.map(([k, l]) => `<button class="foChk ${(e.cs || []).includes(k) ? "on" : ""}" data-foc="${k}">${l}</button>`).join("")}</div>
     <div class="row" style="margin-top:12px"><button class="btn gold" data-fo="salvar" ${e.q ? "" : "disabled"}>💾 Registrar e ver o XP</button><button class="btn sm" data-fo="pular">Pular</button></div>
     ${e.q ? "" : `<p class="metaNow">Escolha a qualidade de 1 a 5 para registrar.</p>`}</div>`;
  },
  vRes() {
    const { rec, xp, up, down, L, top } = this.res, n = this.stats().hoje, longa = n && n % 4 === 0;
    const tit = rec.cl ? "🏅 Sessão limpa!" : rec.tr ? "🌱 Bloco de recalibração" : "👍 Bloco registrado";
    const lad = !rec.lad ? "🆓 Sessão livre: entrou na média e no XP, a escada não mudou." : up ? `🪜 <b>Subiu de degrau!</b> Próximo bloco: <b>${L.min} min</b>.` : down ? `🪜 A escada desceu para <b>${L.min} min</b> para consolidar a base. Isso é ajuste, não fracasso.` : L.last && rec.cl ? "🎯 <b>Zona 25.</b> Agora é manter: 25 minutos limpos viram hábito." : `🪜 Degrau de ${L.min} min: ${L.ok}/2 sessões limpas seguidas para subir.`;
    const parts = [["⏱️ minutos no tema", xp.base], ["🏅 sessão limpa", xp.cl], ["🧘 ritual", xp.rit], ["🔁 retornos", xp.rt], ["📝 reflexão", xp.ref], ["🪜 degrau novo", xp.up]].filter(p => p[1]);
    return `<div class="panel foCard"><h3>${tit}</h3><p>${lad}</p>
     <div class="foXp">${parts.map(([l, v]) => `<span>${l} <b>+${v}</b></span>`).join("")}<span class="tot">Total <b>+${rec.xp} XP</b></span></div>
     ${top && this.DICA[top] ? `<p class="foTip">💡 ${this.DICA[top]}</p>` : rec.dv > 2 ? `<p class="foTip">💡 Vários desvios: na próxima, ative o modo foco do aparelho e deixe só este app aberto.</p>` : ""}
     <div class="row" style="margin-top:10px"><button class="btn gold" data-fo="brk">☕ Pausa ativa de ${longa ? 15 : 5} min</button><button class="btn" data-fo="novo">▶️ Próximo bloco</button><button class="btn sm" data-fosub="prog">📈 Ver progresso</button></div>
     ${longa ? `<p class="metaNow">🍅 Quatro blocos hoje: hora da pausa longa (15 min).</p>` : ""}</div>`;
  },
  vBrk() {
    const rem = this.brk.t0 + this.brk.dur * MIN - Date.now();
    return `<div class="panel foCard foBrk"><h3>☕ Pausa ativa · <b id="foBrkT">${this.mmss(rem)}</b></h3>
     <ul class="foList"><li>🚶 Levante e ande 1 minuto</li><li>💧 Beba água</li><li>👀 Olhe para longe por 20 segundos</li><li>🌬️ Faça 3 respirações lentas</li><li>📵 Evite redes sociais na pausa: elas puxam para longe e a volta fica mais difícil</li></ul>
     <div class="row"><button class="btn gold" data-fo="brkEnd">▶️ Encerrar pausa e montar o próximo bloco</button></div></div>`;
  },
  pk() { return Object.entries(this.R().p).filter(([, p]) => p && !p.del && p.x).map(([id, p]) => Object.assign({ id }, p)).sort((a, b) => b.t - a.t); },
  vNota() {
    const L = this.pk(), ab = L.filter(p => !p.d), ok = L.filter(p => p.d);
    const li = p => `<li class="${p.d ? "ok" : ""}"><span>${esc(p.x)}</span><small>${new Date(p.t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</small>${p.d ? "" : `<button class="btn sm" data-fopk="${p.id}" data-k="ok">✅ Resolvido</button>`}<button class="btn sm" data-fopk="${p.id}" data-k="x" aria-label="Apagar">🗑️</button></li>`;
    return `<div class="panel foCard"><h3>🗒️ Estacionamento de distrações</h3><p class="metaNow">O que surgiu durante os blocos fica aqui, para resolver na pausa ou no fim do dia. Anotar tira o peso de lembrar e libera a atenção.</p>
     <div class="row"><button class="btn sm gold" data-fo="nota">➕ Anotar</button>${ok.length ? `<button class="btn sm" data-fo="limpaPk">🧹 Arquivar resolvidos</button>` : ""}</div>
     ${ab.length ? `<h4>Pendentes (${ab.length})</h4><ul class="foPk">${ab.map(li).join("")}</ul>` : `<p>Nada pendente. 🌿</p>`}${ok.length ? `<h4>Resolvidos (${ok.length})</h4><ul class="foPk">${ok.slice(0, 30).map(li).join("")}</ul>` : ""}</div>`;
  },
  vProg(st, L) {
    const last = st.ss.slice(-14), mx = Math.max(25, ...last.map(x => x.dur));
    const bars = last.map(x => `<div class="foBarR" title="${new Date(x.t0).toLocaleString("pt-BR")} · ${this.fmt(x.min)}/${x.dur} min"><span>${new Date(x.t0).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</span><i class="pl" style="width:${100 * x.dur / mx}%"><i class="no ${x.cl ? "cl" : x.tr ? "tr" : ""}" style="width:${Math.min(100, 100 * x.min / x.dur)}%"></i></i><b>${this.fmt(x.min)}${x.cl ? " ✅" : x.tr ? " 🌱" : ""}</b></div>`).join("");
    const cs = Object.entries(st.cs).sort((a, b) => b[1] - a[1]), cn = Object.fromEntries(this.CAUSAS);
    const fx = [[0, 5, "🦉 madrugada"], [6, 11, "🌅 manhã"], [12, 17, "☀️ tarde"], [18, 23, "🌙 noite"]], hb = fx.map(([a, b, n]) => { const l = st.ss.filter(x => { const h = new Date(x.t0).getHours(); return h >= a && h <= b; }); return [n, l.length, l.length ? l.reduce((s, x) => s + (x.dur ? x.min / x.dur : 0), 0) / l.length : 0]; }).filter(x => x[1] >= 2).sort((a, b) => b[2] - a[2]);
    return `<div class="panel foCard"><h3>📈 Progresso</h3><div class="foKpi">
      <div><b>${st.n}</b><span>blocos feitos</span></div><div><b>${st.cl}</b><span>🏅 sessões limpas</span></div><div><b>${st.z25}</b><span>🎯 limpas de 25+ min</span></div>
      <div><b>${st.maxRun}</b><span>🔥 maior sequência de dias</span></div><div><b>${st.rt}</b><span>🔁 retornos percebidos</span></div><div><b>${st.ck[1] ? Math.round(100 * st.ck[0] / st.ck[1]) + "%" : "—"}</b><span>🧭 checagens “no tema”</span></div></div>
      <h4>🪜 Escada</h4><div class="foLad">${this.DEG.map((m, i) => `<span class="foStep ${i < L.i ? "ok" : i === L.i ? "cur" : ""}">${m}</span>`).join("")}</div>
      <p class="metaNow">Degrau atual <b>${L.min} min</b> · maior degrau já alcançado <b>${L.top} min</b>. Regra: 2 sessões limpas seguidas sobem; 2 tropeços seguidos descem. <b>Limpa</b> = bloco completo, ≥ 90% do tempo no tema, até 2 desvios e qualidade ≥ 3. <b>Tropeço</b> = encerrado antes de 60% do tempo ou menos de 70% no tema.</p>
      <button class="btn sm" data-fo="recal">♻️ Recalibrar o ponto de partida</button>
      ${last.length ? `<h4>🗓️ Últimos ${last.length} blocos <small>(minutos no tema / duração)</small></h4><div class="foBars">${bars}</div>` : `<p>Nenhum bloco ainda. Comece pela aba ⏳ Sessão.</p>`}
      ${cs.length ? `<h4>🧲 O que mais puxa a sua atenção</h4><div class="foChips">${cs.map(([k, n]) => `<span class="pill">${cn[k] || k} · ${n}</span>`).join("")}</div>${this.DICA[cs[0][0]] ? `<p class="foTip">💡 ${this.DICA[cs[0][0]]}</p>` : ""}` : ""}
      ${hb.length ? `<h4>🕰️ Seu melhor horário</h4><p>${hb.map(([n, k, p], i) => `${i ? "" : "🥇 "}${n}: <b>${Math.round(100 * p)}%</b> do bloco no tema (${k} blocos)`).join(" · ")}</p>` : ""}</div>`;
  },
  vMet() {
    return `<div class="panel foCard foMet"><h3>📘 Como o treino funciona</h3>
     <ol class="foList">
      <li><b>🪜 Escada progressiva.</b> Você começa num tempo confortável e sobe em passos pequenos (5 → 8 → 10 → 12 → 15 → 18 → 20 → 22 → 25 min) quando o degrau fica fácil, como no treino físico. <small>Princípio de modelagem da análise do comportamento: aumentar a exigência aos poucos.</small></li>
      <li><b>⚓ Um único tema.</b> Cada bloco tem uma âncora: um baralho, as questões de um assunto ou um material fora do app. Trocar de aba ou de app conta como desvio, e o tempo fora não entra como foco.</li>
      <li><b>🔁 Perceber e voltar.</b> A mente divaga muito: num estudo com amostragem pelo celular, as pessoas pensavam em algo diferente do que faziam quase tão frequentemente quanto no que faziam. O treino é notar mais cedo e voltar. Por isso “😵 voltei” e as 🧭 checagens dão XP.</li>
      <li><b>🗒️ Estacionar distrações.</b> Anotar o pensamento intruso e adiar a ação é uma técnica dos programas de terapia cognitivo-comportamental para adultos com TDAH, cujo ensaio clínico mostrou melhora dos sintomas em quem já usava medicação.</li>
      <li><b>🧭 Se… então…</b> Decidir antes o que fazer quando a distração vier (“se eu me distrair, então anoto e volto”) é uma intenção de implementação, estratégia com efeito médio em metanálises de mudança de comportamento. <small>Citado de memória, a conferir.</small></li>
      <li><b>🍅 Blocos e pausas.</b> A técnica Pomodoro alterna 25 min de foco e 5 de pausa, com pausa longa a cada 4 blocos. Uma revisão de escopo de 2025 achou menos fadiga e menos distração com intervalos estruturados do que com pausas livres, mas com poucos ensaios e amostras pequenas.</li>
      <li><b>📵 Ambiente.</b> Celular longe e só o material do tema na mesa. Há estudos que sugerem que a simples presença do celular atrapalha, mas as replicações são inconsistentes: trate como medida de bom senso, não como prova.</li>
     </ol>
     <h4>🏁 Meta</h4><p>Chegar a <b>média de 25 minutos no tema</b> nas últimas 7 sessões. Esse é o título 🏹 Foco Pleno 25 na 🏆 Jornada.</p>
     <h4>📚 Referências (PubMed)</h4><ul class="foList refs">
      <li>Killingsworth MA, Gilbert DT. A wandering mind is an unhappy mind. <i>Science</i> 2010;330:932. <a href="https://doi.org/10.1126/science.1192439" target="_blank" rel="noopener">doi:10.1126/science.1192439</a></li>
      <li>Safren SA et al. Cognitive behavioral therapy vs relaxation with educational support for medication-treated adults with ADHD and persistent symptoms: RCT. <i>JAMA</i> 2010;304:875-80. <a href="https://doi.org/10.1001/jama.2010.1192" target="_blank" rel="noopener">doi:10.1001/jama.2010.1192</a></li>
      <li>Ogut E. Efficacy of the Pomodoro technique… a scoping review. <i>BMC Med Educ</i> 2025;25:1440. <a href="https://doi.org/10.1186/s12909-025-08001-0" target="_blank" rel="noopener">doi:10.1186/s12909-025-08001-0</a></li></ul>
     <p class="metaNow">⚠️ Treino de hábito de estudo, não tratamento. Não substitui avaliação nem acompanhamento profissional para dificuldades de atenção.</p></div>`;
  }
};

/* ---------------- 🎧 Som de estudo (4.23.0): ruídos e ambientes gerados no próprio aparelho (Web Audio, sem arquivos nem internet) ---------------- */
const AMB = {
  T: {
    rosa: ["🌸", "Ruído rosa", "Mais grave que o branco, lembra chuva fina constante. Bom ponto de partida."],
    chuva: ["🌧️", "Chuva", "Chuva no telhado com pingos soltos: ruído rosa filtrado + gotas."],
    marrom: ["🟤", "Ruído marrom", "Grave e abafado, como cachoeira ao longe. Mascara bem conversa e TV."],
    mar: ["🌊", "Ondas do mar", "Ondas lentas (6 a 10 s) que sobem e descem. Ritmo calmo para a respiração."],
    branco: ["⚪", "Ruído branco", "Chiado de TV fora do ar: todas as frequências por igual. É o mais estudado."]
  },
  SR: 32000, ac: null, mg: null, src: null, sg: null, cur: "", buf: {}, on: false, autoOn: false, _vt: 0,
  sel() { const v = lsGet("ambTipo"); return this.T[v] ? v : "rosa"; },
  vol() { const v = lsGet("ambVol"); return v === null || v === "" || isNaN(+v) ? 35 : Math.max(0, Math.min(100, +v)); },
  auto() { return lsGet("ambAuto") === "1"; },
  gain(v) { return 1.5 * Math.pow((v == null ? this.vol() : v) / 100, 2); },
  ctx() {
    const C = (typeof FO !== "undefined" && FO.ac) || this.ac || new (window.AudioContext || window.webkitAudioContext)();
    this.ac = C; if (typeof FO !== "undefined") FO.ac = C;
    if (C.state === "suspended") C.resume();
    if (!this.mg) { this.mg = C.createGain(); this.mg.gain.value = this.gain(); this.mg.connect(C.destination); }
    return C;
  },

  /* ---- síntese: cada som é um laço de 12–24 s com emenda cruzada (sem estalo na volta) ---- */
  make(tipo) {
    const sr = this.SR, R = Math.random, F = Math.round(0.6 * sr);
    let waves = null, len = Math.round((tipo === "chuva" ? 18 : 12) * sr);
    if (tipo === "mar") { waves = []; let tot = 0; while (tot < 22 * sr) { const d = Math.round((6.5 + 4 * R()) * sr); waves.push(d); tot += d; } len = tot; }
    const C = this.ctx(), out = C.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const n = len + F, g = new Float32Array(n);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0, hp = 0, hx = 0, lp = 0, lm = 0;
      const aHP = 1 / (1 + 2 * Math.PI * 400 / sr), aLP = 1 - Math.exp(-2 * Math.PI * 6000 / sr);
      for (let i = 0; i < n; i++) {
        const w = R() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        const pk = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
        br = (br + 0.02 * w) / 1.02; const bw = br * 3.5;
        if (tipo === "branco") g[i] = w;
        else if (tipo === "rosa") g[i] = pk;
        else if (tipo === "marrom") g[i] = bw;
        else if (tipo === "chuva") { hp = aHP * (hp + pk - hx); hx = pk; lp += aLP * (hp - lp); g[i] = lp + 0.35 * bw; }
        else g[i] = 0.65 * bw + 0.35 * pk;
      }
      if (tipo === "chuva") {   // pingos: senoides curtas e amortecidas, com clique de ruído no começo
        const nd = Math.round(len / sr * 22);
        for (let k = 0; k < nd; k++) {
          const p = Math.floor(R() * n), f = 1800 + R() * 3600, tau = (0.0015 + R() * 0.006) * sr, a = 0.08 + Math.pow(R(), 3) * 0.9, L = Math.min(n - p, Math.round(6 * tau)), ph = R() * 6.28;
          for (let j = 0; j < L; j++) { const e = Math.exp(-j / tau); g[p + j] += a * e * (Math.sin(ph + 2 * Math.PI * f * j / sr) + (j < tau * 0.5 ? (R() * 2 - 1) * 0.6 : 0)); }
        }
      }
      if (tipo === "mar") {   // envelope das ondas (mesmo desenho nos 2 canais, levemente defasado) + brilho que acompanha a crista
        const off = ch ? Math.round(0.25 * sr) : 0, env = new Float32Array(n); let p = 0;
        for (const d of waves) { const up = Math.round(d * (0.35 + 0.1 * R())), pk2 = 0.75 + 0.25 * R();
          for (let j = 0; j < d; j++) { const x = j < up ? Math.pow(Math.sin(Math.PI / 2 * j / up), 2) : Math.exp(-3.2 * (j - up) / (d - up)) * (1 - (j - up) / (d - up) * 0.04); env[(p + j + off) % len] = 0.22 + 0.78 * pk2 * x; }
          p += d; }
        for (let i = len; i < n; i++) env[i] = env[i - len];
        for (let i = 0; i < n; i++) { const fc = 250 + 2600 * env[i] * env[i], a = 1 - Math.exp(-2 * Math.PI * fc / sr); lm += a * (g[i] - lm); g[i] = lm * env[i] * 2.2; }
      }
      // emenda: os primeiros F amostras recebem o "rabo" do ruído com cruzamento linear → laço contínuo
      const d = out.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = i < F ? g[i] * (i / F) + g[len + i] * (1 - i / F) : g[i];
      let s = 0; for (let i = 0; i < len; i++) s += d[i] * d[i];
      const k = 0.12 / Math.sqrt(s / len || 1e-9); for (let i = 0; i < len; i++) d[i] = Math.max(-0.98, Math.min(0.98, d[i] * k));
    }
    return out;
  },

  /* ---- tocar / parar ---- */
  play(tipo, quiet) {
    tipo = this.T[tipo] ? tipo : this.sel();
    try {
      const C = this.ctx(), t = C.currentTime;
      if (this.src && this.cur === tipo) return this.paint();
      this.halt(0.8);
      const b = this.buf[tipo] || (this.buf = { [tipo]: this.make(tipo) })[tipo];
      const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.loop = true;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 2.5);
      s.connect(g); g.connect(this.mg); s.start(t, Math.random() * b.duration * 0.9);
      this.src = s; this.sg = g; this.cur = tipo; this.on = true; lsSet("ambTipo", tipo);
      if (FO.run) { FO.run.amb = tipo; FO.save(); }
      if (!quiet) toast(`${this.T[tipo][0]} <b>${this.T[tipo][1]}</b> tocando · volume ${this.vol()}%`, 2200);
    } catch (e) { toast("🎧 Este navegador não liberou o áudio. Toque de novo no botão do som."); }
    this.paint();
  },
  halt(sec) {
    if (!this.src) return; const C = this.ac, s = this.src, g = this.sg, t = C.currentTime;
    try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + sec); s.stop(t + sec + 0.05); } catch (e) { }
    this.src = null; this.sg = null;
  },
  stop(sec) { this.halt(sec == null ? 1.5 : sec); this.on = false; this.cur = ""; this.autoOn = false; this.paint(); },
  toggle() { this.on ? this.stop() : this.play(this.sel()); },
  setVol(v) {
    v = Math.max(0, Math.min(100, Math.round(+v || 0))); lsSet("ambVol", String(v));
    if (this.mg && this.ac) { const t = this.ac.currentTime; this.mg.gain.cancelScheduledValues(t); this.mg.gain.setTargetAtTime(this.gain(v), t, 0.08); }
    $$(".ambVolN").forEach(e => e.textContent = v + "%"); $$(".ambVol").forEach(e => { if (+e.value !== v) e.value = v; });
  },

  /* ---- ligação com o ⏳ Foco ---- */
  blockStart() { if (this.auto() && !this.on) { this.play(this.sel(), true); this.autoOn = true; } if (FO.run) FO.run.amb = this.on ? this.cur : ""; },
  blockEnd() { if (this.autoOn) this.stop(3); },
  init() {
    document.addEventListener("click", e => { const b = e.target.closest("[data-amb]"); if (!b) return; e.preventDefault(); this.act(b.dataset.amb, b); });
    document.addEventListener("input", e => { if (e.target.classList && e.target.classList.contains("ambVol")) this.setVol(e.target.value); });
    if (FO.run && FO.run.amb && this.auto()) {   // app recarregado no meio de um bloco com som: retoma no primeiro toque (o navegador exige um gesto)
      const go = () => { document.removeEventListener("pointerdown", go, true); if (FO.run && !this.on) { this.play(FO.run.amb, true); this.autoOn = true; } };
      document.addEventListener("pointerdown", go, true);
    }
  },
  act(a, b) {
    if (a === "tog" || a === "bar") return this.toggle();
    if (a === "stop") return this.stop();
    if (a === "auto") { const v = !this.auto(); lsSet("ambAuto", v ? "1" : "0"); b.classList.toggle("on", v); b.setAttribute("aria-pressed", String(v)); return toast(v ? "🔁 O som vai ligar junto com cada bloco de foco e desligar no fim." : "🔁 Som automático desligado."); }
    if (a.startsWith("t:")) { const k = a.slice(2); lsSet("ambTipo", k); return this.on ? this.play(k) : this.paint(); }
    if (a.startsWith("p:")) { const k = a.slice(2); return this.on && this.cur === k ? this.stop() : this.play(k); }
  },
  paint() {
    $$("[data-amb^='t:'],[data-amb^='p:']").forEach(e => { const k = e.dataset.amb.slice(2), live = this.on && this.cur === k; e.classList.toggle("gold", e.dataset.amb.startsWith("t:") ? k === (this.on ? this.cur : this.sel()) : live); e.classList.toggle("live", live); });
    $$("[data-amb='tog']").forEach(e => { e.textContent = this.on ? `⏹️ ${this.T[this.cur][0]} Parar` : `▶️ ${this.T[this.sel()][0]} Tocar`; e.classList.toggle("live", this.on); });
    $$(".ambBarB").forEach(e => { e.textContent = this.on ? "🎧" : "🔇"; e.title = this.on ? `${this.T[this.cur][1]} tocando — toque para parar` : "Ligar o som de fundo"; });
    $$(".ambNow").forEach(e => e.innerHTML = this.on ? `🔊 Tocando: <b>${this.T[this.cur][0]} ${this.T[this.cur][1]}</b>` : "🔇 Silêncio");
  },

  /* ---- interface ---- */
  vol_(cls) { const v = this.vol(); return `<label class="ambVolL ${cls || ""}">🔉 <input type="range" class="ambVol" min="0" max="100" step="1" value="${v}" aria-label="Volume do som de fundo"> <b class="ambVolN">${v}%</b></label>`; },
  mini() {
    return `<div class="ambMini"><span class="ambNow">${this.on ? `🔊 Tocando: <b>${this.T[this.cur][0]} ${this.T[this.cur][1]}</b>` : "🔇 Silêncio"}</span>
      <div class="foChips">${Object.entries(this.T).map(([k, [ic, nm]]) => `<button class="btn sm ${this.on && this.cur === k ? "gold live" : ""}" data-amb="p:${k}" title="${esc(nm)}">${ic}</button>`).join("")}<button class="btn sm" data-amb="stop">🔇</button></div>${this.vol_()}</div>`;
  },
  panel() {
    const sel = this.on ? this.cur : this.sel();
    return `<div class="panel foCard ambCard"><h3>🎧 Som de fundo <small>(opcional)</small></h3>
      <div class="foChips">${Object.entries(this.T).map(([k, [ic, nm]]) => `<button class="btn sm ${k === sel ? "gold" : ""} ${this.on && this.cur === k ? "live" : ""}" data-amb="t:${k}" title="${esc(this.T[k][2])}">${ic} ${nm}</button>`).join("")}</div>
      <div class="row" style="margin-top:8px;gap:10px;flex-wrap:wrap"><button class="btn sm ${this.on ? "live" : ""}" data-amb="tog">${this.on ? `⏹️ ${this.T[this.cur][0]} Parar` : `▶️ ${this.T[sel][0]} Tocar`}</button>${this.vol_()}
       <button class="btn sm foOpt ${this.auto() ? "on" : ""}" data-amb="auto" aria-pressed="${this.auto()}">🔁 Junto com o bloco</button></div>
      <p class="metaNow">💡 Comece pelo <b>🌸 rosa</b> ou pela <b>🌧️ chuva</b>, volume baixo (abaixo de uma conversa). Se atrapalhar, desligue: em quem não tem TDAH o ruído piorou o desempenho. Detalhes e a sua comparação pessoal em <a href="#foco" data-fosub="som" style="color:var(--cy)">🎧 Sons</a>.</p></div>`;
  },
  n1() {   // comparação N-de-1: blocos com som × sem som (só os registrados a partir da 4.23.0, que guardam o campo amb)
    const ss = FO.sessions().filter(x => "amb" in x && x.dur), g = { com: [], sem: [] };
    for (const x of ss) g[x.amb ? "com" : "sem"].push(x);
    const m = l => l.length ? { n: l.length, pc: l.reduce((a, x) => a + Math.min(1, (x.min || 0) / x.dur), 0) / l.length, min: l.reduce((a, x) => a + (x.min || 0), 0) / l.length, dv: l.reduce((a, x) => a + (x.dv || 0), 0) / l.length, cl: l.filter(x => x.cl).length / l.length } : null;
    const por = {}; for (const x of g.com) (por[x.amb] = por[x.amb] || []).push(x);
    return { com: m(g.com), sem: m(g.sem), por: Object.entries(por).map(([k, l]) => [k, m(l)]).sort((a, b) => b[1].pc - a[1].pc), ok: g.com.length >= 3 && g.sem.length >= 3 };
  },
  vSom() {
    const r = this.n1(), P = x => Math.round(100 * x) + "%", row = (lb, x) => x ? `<tr><td>${lb}</td><td>${x.n}</td><td><b>${P(x.pc)}</b></td><td>${FO.fmt(x.min)}</td><td>${FO.fmt(x.dv)}</td><td>${P(x.cl)}</td></tr>` : `<tr><td>${lb}</td><td colspan="5">ainda sem blocos</td></tr>`;
    let ver = "";
    if (r.ok) { const d = r.com.pc - r.sem.pc; ver = Math.abs(d) < 0.05 ? "⚖️ Por enquanto, sem diferença clara (menos de 5 pontos). Use o que for mais agradável." : d > 0 ? `🟢 Com som você ficou <b>${Math.round(100 * d)} pontos</b> a mais no tema. Vale manter.` : `🔴 Sem som você ficou <b>${Math.round(-100 * d)} pontos</b> a mais no tema. Para você, o silêncio parece melhor.`; }
    else ver = `🧪 Faltam blocos para comparar: ${r.com ? r.com.n : 0}/3 com som e ${r.sem ? r.sem.n : 0}/3 sem som.`;
    return `${this.panel()}
     <div class="panel foCard"><h3>🔬 Seu experimento N-de-1</h3>
      <p>O app guarda, em cada bloco de foco, se havia som e qual. Alterne por 2 semanas (ex.: <b>dias pares com som, ímpares sem</b>) e veja o resultado <b>em você</b>, que é o que importa.</p>
      <div class="tblWrap"><table class="t ambT"><tr><th></th><th>blocos</th><th>% no tema</th><th>min no tema</th><th>desvios</th><th>limpos</th></tr>${row("🎧 Com som", r.com)}${row("🔇 Sem som", r.sem)}${r.por.map(([k, x]) => row(`&nbsp;&nbsp;${this.T[k] ? this.T[k][0] + " " + this.T[k][1] : k}`, x)).join("")}</table></div>
      <p class="foTip">${ver}</p><small class="metaNow">Contam só os blocos registrados a partir da versão 4.23.0. É uma comparação simples, sem estatística: trate como pista, não como prova.</small></div>
     <div class="panel foCard foMet"><h3>📘 O que a ciência diz</h3><ol class="foList">
      <li><b>🧠 Ruído e TDAH.</b> Uma metanálise de 13 estudos (335 crianças e jovens universitários com TDAH ou muitos sintomas) achou <b>benefício pequeno</b> do ruído branco ou rosa em tarefas de atenção no laboratório (g ≈ 0,25). Nos participantes <b>sem</b> TDAH, o efeito foi <b>negativo</b> (g ≈ −0,21). Não houve estudos com ruído marrom.</li>
      <li><b>🎚️ Nem todo mundo responde igual.</b> Em 43 crianças com TDAH, quem tinha perfil mais <b>desatento</b> melhorou com ruído; quem tinha perfil mais <b>hiperativo/impulsivo</b> piorou. Daí o experimento N-de-1 acima.</li>
      <li><b>🌀 Por que funcionaria.</b> A hipótese é a da <b>ressonância estocástica</b> (modelo de excitação cerebral moderada): um pouco de ruído ajudaria um sistema com pouca excitação de base a detectar sinais. É hipótese, não mecanismo comprovado.</li>
      <li><b>👶 Limites.</b> Quase tudo foi feito em crianças e jovens, em tarefas de laboratório, por poucos minutos. Não há dados sólidos para adultos estudando 25 min, nem para chuva ou mar (são variações de ruído rosa/marrom com textura).</li>
      <li><b>👂 Proteja a audição.</b> Use o <b>menor volume que ainda “apaga” o ambiente</b>, abaixo do nível de uma conversa. Em fone, prefira volume do aparelho até ~60% e faça pausas: a OMS recomenda limitar a exposição a som alto <small>(citado de memória, a conferir)</small>.</li>
      <li><b>📱 Na prática.</b> O som é gerado no próprio aparelho (não gasta internet). No iPhone, o modo silencioso pode emudecer o som do navegador; com a tela bloqueada o som para. Ao recarregar o app no meio de um bloco, o som volta no primeiro toque na tela.</li></ol>
      <h4>📚 Referências (PubMed)</h4><ul class="foList refs">
       <li>Nigg JT, Bruton A, Kozlowski MB, Johnstone JM, Karalunas SL. Systematic review and meta-analysis: do white noise or pink noise help with task performance in youth with ADHD or with elevated attention problems? <i>J Am Acad Child Adolesc Psychiatry</i> 2024;63(8):778-88. <a href="https://doi.org/10.1016/j.jaac.2023.12.014" target="_blank" rel="noopener">doi:10.1016/j.jaac.2023.12.014</a></li>
       <li>Söderlund GBW, Hadjikhani N, Thorsson M et al. Sensory white noise in clinical ADHD: who benefits from noise, and who performs worse? <i>Scand J Child Adolesc Psychiatr Psychol</i> 2024;12(1):92-9. <a href="https://doi.org/10.2478/sjcapp-2024-0010" target="_blank" rel="noopener">doi:10.2478/sjcapp-2024-0010</a></li>
       <li>Jostrup E, Nyström M, Söderlund GBW et al. The influence of noise perception and parent-rated developmental characteristics on white noise benefits in children. <i>J Eye Mov Res</i> 2026;19(1):18. <a href="https://doi.org/10.3390/jemr19010018" target="_blank" rel="noopener">doi:10.3390/jemr19010018</a></li></ul>
      <p class="metaNow">⚠️ Ferramenta de ambiente de estudo, não tratamento. Não substitui avaliação nem acompanhamento profissional.</p></div>`;
  }
};

/* ================= 📕🗒️💉 Cadernos 360X (4.25.0): Erros · Notas · Prescrições =================
   ALDENIR ROCHA DE OLIVEIRA FILHO · PROJETO 360X
   - 📕 Caderno de Erros (CE): salva qualquer item do app (flashcard, questão, micropartícula, mnemônico, Honra, bússola,
     caso e fórmula de gasometria, prescrição) pelo botão 📕 que fica ao lado da caixinha 🎯, e trechos/tabelas pela seleção
     (botão 📕 do cabeçalho). Revisão mesclada (itens de todas as seções sorteados), refazer questões, estudar flashcards,
     mesclar itens numa nota. Dados: S.logs._ce {chave: {t, mod, del, src, ti, sn, h?, d, no, dom, st, n, lt}}.
   - 🗒️ Caderno de Notas (NB): lembretes de detalhes que costuma esquecer, com revisão espaçada (1→3→7→15→30→60→120 dias).
     Dados: S.logs._nb {id: {t, mod, del, ti, tx, tg, cor, pin, lem, iv, due, n, src}}.
   - 💉 Caderno de Prescrições (PX): 500 modelos (data/prescricoes.json) com quando usar, ℞ detalhada, monitorização, ajustes,
     contraindicações, alertas e referência; peso → doses por kg e mL/h. Dados: S.logs._px {id: {v, f, mod}}.
   Sincronização: _ce, _nb e _px se mesclam pelo `mod` mais recente de cada item (mesma regra do _hu da Honra). */
const CAD = {
  CRED: "ALDENIR ROCHA DE OLIVEIRA FILHO · PROJETO 360X",
  foot(x) { return `<div class="cadFoot">⚜️ ${x ? x + " · " : ""}<b>${this.CRED}</b></div>`; },
  nz: s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(),
  uid: p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  dl(name, text, type = "text/markdown") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); },
  async copy(text, ok = "📋 Copiado!") {
    try { await navigator.clipboard.writeText(text); toast(ok); return true; }
    catch (e) { const t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); let r = false; try { r = document.execCommand("copy"); } catch (x) {} t.remove(); toast(r ? ok : "Não consegui copiar — selecione o texto e use Copiar do sistema."); return r; }
  },
  clean(html, max = 9000) {   // trecho salvo: só marcação de texto e tabela (sem scripts, eventos, imagens ou links externos)
    const t = document.createElement("template"); t.innerHTML = String(html || "");
    t.content.querySelectorAll("script,style,iframe,object,embed,link,meta,img,video,audio,svg,canvas,button,input,select,textarea,form").forEach(n => n.remove());
    t.content.querySelectorAll("*").forEach(n => { for (const a of [...n.attributes]) { const nm = a.name.toLowerCase(); if (nm.startsWith("on") || nm === "id" || nm === "class" || nm === "style" || (nm === "href" && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name); } if (n.tagName === "A") { n.removeAttribute("href"); } });
    let h = t.innerHTML.replace(/\s+/g, " ").trim(); if (h.length > max) h = h.slice(0, max) + "…";
    return h;
  },
  view() { return (location.hash || "#inicio").slice(1); },
  VNAME: { inicio: "🏠 Início", estudar: "🎴 Estudar", questoes: "❓ Questões", micro: "💊 Micro", mnemonicos: "🧠 Mnemônicos", honra: "🕊️ Honra", gaso: "🧪 Gaso", foco: "⏳ Foco", jornada: "🏆 Jornada", buscar: "🔎 Buscar", erros: "📕 Erros", notas: "🗒️ Notas", prescricoes: "💉 Prescrições", auditoria: "🔍 Auditoria", inexoravel: "⚖️ Inexorável" },
  st() {   // números para conquistas e início
    const ce = Object.values(S.logs._ce || {}).filter(e => e && !e.del), nb = Object.values(S.logs._nb || {}).filter(e => e && !e.del), px = Object.values(S.logs._px || {});
    return { ceA: ce.length, ceD: ce.filter(e => e.dom).length, ceR: ce.reduce((a, e) => a + (e.n || 0), 0), nbN: nb.length, nbR: nb.reduce((a, e) => a + (e.n || 0), 0), pxV: px.filter(e => e && e.v).length, pxF: px.filter(e => e && e.f).length };
  },
  homeStrip() {
    const ce = CE.items(), at = ce.filter(e => !e.dom).length, due = NB.due().length, s = this.st();
    return `<div class="panel cadStrip"><a class="cadChip" href="#erros">📕 <b>${at}</b> no caderno de erros</a><a class="cadChip${due ? " hot" : ""}" href="#notas">🔔 <b>${due}</b> nota${due === 1 ? "" : "s"} para relembrar hoje</a><a class="cadChip" href="#prescricoes" id="pxDayLnk">💉 Prescrição do dia</a><span class="cadChip mut">℞ ${s.pxV}/500 estudadas</span></div>`;
  },
  bindHome() { const a = $("#pxDayLnk"); if (a) a.onclick = e => { e.preventDefault(); PX.day(); }; }
};

/* ---------------- 📕 Caderno de Erros ---------------- */
const CE = {
  T: { c: ["🎴", "Flashcard"], q: ["❓", "Questão"], m: ["💊", "Micropartícula"], n: ["🧠", "Mnemônico"], h: ["🕊️", "Honra"], hb: ["🧭", "Bússola"], g: ["🧪", "Caso de gasometria"], gf: ["📐", "Fórmula"], p: ["💉", "Prescrição"], s: ["✂️", "Trecho / tabela"] },
  mode: "lista", ft: "", fs: "ativos", q: "", lim: 30, opened: null, sel: new Set(), rv: null,
  R() { return (S.logs._ce = S.logs._ce || {}); },
  typ(k) { const i = String(k).indexOf(":"); return i > 0 ? k.slice(0, i) : "s"; },
  has(k) { const e = this.R()[k]; return !!e && !e.del; },
  items() { return Object.entries(this.R()).filter(([, e]) => e && !e.del).map(([k, e]) => Object.assign({ k }, e)).sort((a, b) => (b.t || 0) - (a.t || 0)); },
  opt(k) { return lsGet("ce_" + k) !== "0" && (k !== "c" || lsGet("ce_c") === "1"); },   // padrão: questões erradas entram sozinhas; flashcards "De novo" só se ligar
  btn(k, sm) { const on = this.has(k); return `<button type="button" class="ceB${on ? " on" : ""}${sm ? " sm" : ""}" data-cek="${esc(k)}" title="${on ? "Está no 📕 Caderno de Erros — toque para tirar" : "Salvar no 📕 Caderno de Erros"}" aria-pressed="${on}">${on ? "📕 No caderno ✓" : "📕 Caderno"}</button>`; },
  paint(k) { for (const b of $$("[data-cek]")) if (b.dataset.cek === k) { const t = document.createElement("div"); t.innerHTML = this.btn(k, b.classList.contains("sm")); b.replaceWith(t.firstElementChild); } },
  async meta(k, el) {   // título e prévia (texto) guardados junto da chave — servem de reserva se o item sair do app
    let ti = "", sn = "";
    try { const r = await this.res(k); if (r) { ti = r.ti || ""; sn = strip(r.b || r.f || ""); } } catch (e) {}
    if (!ti && el) { const box = el.closest(".gzF,.mnCard,.mcCard,.res,.pxDet,.hoPanel,.panel,.bar") || el.parentElement; const tx = box ? box.innerText || "" : ""; ti = tx.split("\n").map(s => s.trim()).find(s => s.length > 8) || ""; sn = tx; }
    return { ti: strip(ti).slice(0, 160), sn: strip(sn).slice(0, 600) };
  },
  async add(k, o = {}, el) {
    const R = this.R(), now = Date.now(), c = R[k] && !R[k].del ? R[k] : null;
    const m = c ? {} : await this.meta(k, el);
    R[k] = Object.assign({ t: now, src: "m", st: 0, n: 0, dom: 0, d: CAD.VNAME[CAD.view()] || "" }, c || {}, m, o, { mod: now, del: 0 });
    if (!c) { const L = L0(); L.ceN = (L.ceN || 0) + 1; }
    await saveLog(); this.paint(k); return R[k];
  },
  async rm(k) { const R = this.R(); R[k] = { mod: Date.now(), del: 1 }; await saveLog(); this.paint(k); },
  async toggle(k, el) { if (this.has(k)) { await this.rm(k); toast("📕 Tirado do caderno de erros"); } else { await this.add(k, {}, el); toast(`📕 Salvo no caderno de erros · <a href="#erros" style="color:var(--gold2)">abrir</a>`); } },
  async auto(k) { const t = this.typ(k); if (!this.opt(t) || this.has(k)) return; await this.add(k, { src: "a" }); },
  grab() {   // seleção atual (inclui o card do estudo, que fica num shadow DOM)
    let sel = null;
    try { const host = $("#cardHost"), r = host && host.shadowRoot; if (r && r.getSelection) { const s2 = r.getSelection(); if (s2 && !s2.isCollapsed && String(s2).trim()) sel = s2; } } catch (e) {}
    if (!sel) { const s1 = window.getSelection ? window.getSelection() : null; if (s1 && !s1.isCollapsed && String(s1).trim()) sel = s1; }
    if (!sel) return null; const a = sel.anchorNode, el = a && (a.nodeType === 1 ? a : a.parentElement);
    if (el && el.closest && el.closest("input,textarea,#ceHost,#nbHost")) return null;
    let html = ""; if (sel.rangeCount) { const d = document.createElement("div"); for (let i = 0; i < sel.rangeCount; i++) d.appendChild(sel.getRangeAt(i).cloneContents()); html = CAD.clean(d.innerHTML); }
    return { sel, txt: String(sel).trim(), html };
  },
  async capture() {   // botão 📕 do cabeçalho: salva o trecho/tabela selecionado; sem seleção, abre o caderno
    let g = this.grab(); if (!g && this.lastSel && Date.now() - this.lastSel.t < 30000) g = this.lastSel;
    if (!g || !g.txt) { location.hash = "erros"; return; }
    const k = CAD.uid("s:"), ti = g.txt.replace(/\s+/g, " ").slice(0, 90);
    await this.add(k, { src: "s", ti, sn: g.txt.slice(0, 600), h: g.html || esc(g.txt) });
    this.lastSel = null; try { g.sel.removeAllRanges(); } catch (e) {}
    toast(`✂️ Trecho salvo no 📕 caderno de erros · <a href="#erros" style="color:var(--gold2)">abrir</a>`);
  },
  /* resolve o conteúdo atual do item: título, frente (pergunta) e verso (resposta) em HTML */
  async res(k) {
    const t = this.typ(k), id = k.slice(t.length + 1), e = this.R()[k] || {};
    const find = (data, divs) => { for (const d of divs) { const x = (data[d] || []).find(i => String(i.id) === id); if (x) return x; } return null; };
    if (t === "c") { const c = S.byId.get(id); if (!c) return null; return { ti: strip(c.q).slice(0, 160), card: c, f: c.q, b: c.a, sub: c.deck }; }
    if (t === "q") { await QZ.load(); const q = find(QZ.data, ["temi", "r3", "gaso"]); if (!q) return null;
      return { ti: strip(q.enun).slice(0, 160), q, sub: q.tema, f: `<div class="qzEnun">${q.enun}</div>${q.fig ? `<figure class="qzFig img"><img alt="${esc(q.fig.alt || "Figura")}" data-qfk="${esc(q.fig.p + "#" + q.fig.k)}" data-qfn="${esc(q.fig.k)}"></figure>` : ""}<ol class="ceAlts">${q.alts.map((a, i) => `<li><b>${"ABCDE"[i]}</b> ${a}</li>`).join("")}</ol>`,
        b: `<div class="qzRes ok">✅ Gabarito ${"ABCDE"[q.gab]}: ${q.alts[q.gab]}</div><div class="qzExp">${q.com}${q.pega ? `<div class="qzPega">🎯 <b>Pegadinha:</b> ${q.pega}</div>` : ""}</div>${q.ref ? `<div class="qzRef">📚 ${esc(q.ref)}</div>` : ""}` }; }
    if (t === "m") { await MC.load(); const m = find(MC.data, ["temi", "r3"]); if (!m) return null;
      return { ti: strip(m.titulo), sub: m.tema, f: `<h3 class="ceH">${m.emoji || "💊"} ${m.titulo}</h3>`, b: `<div class="mcTxt">${m.texto}</div>${m.gancho ? `<div class="mcHook">🧠 ${m.gancho}</div>` : ""}${m.comentario ? `<div class="qzExp">${m.comentario}</div>` : ""}` }; }
    if (t === "n") { await MN.load(); const m = find(MN.data, ["temi", "r3"]); if (!m) return null; return this.mnRes(m); }
    if (t === "h" || t === "hb") { await HO.load(); const D = HO.data || {};
      if (t === "hb") { const b = (D.bu || []).find(x => String(x.id) === id); if (!b) return null; return { ti: strip(b.t), sub: "🧭 Bússola", f: `<h3 class="ceH">${b.e || "🧭"} ${b.t}</h3>${b.sin ? `<p>${b.sin}</p>` : ""}`, b: ["N", "S", "L"].filter(f => b[f]).map(f => `<p><b>${{ N: "💬 Norte", S: "⛔ Sombra", L: "🧭 Leme" }[f]}:</b> ${b[f]}</p>`).join("") }; }
      const c = (D.cards || []).find(x => String(x.id) === id); if (c) return { ti: strip(c.q), sub: c.tema, f: `<h3 class="ceH">🕊️ ${c.q}</h3>`, b: `<p>${c.a}</p>${c.r ? `<p class="qzRef">📖 ${esc(c.r)}</p>` : ""}${c.ap ? `<div class="mcHook">🌱 ${c.ap}</div>` : ""}` };
      const m = (D.mn || []).find(x => String(x.id) === id); if (m) return this.mnRes(m); return null; }
    if (t === "g") { await GZ.load(); const c = (GZ.data.casos || []).find(x => String(x.n) === id); if (!c) return null;
      const lab = c.lab && typeof c.lab === "object" ? Object.entries(c.lab).map(([a, v]) => `<span class="pill">${esc(a)} ${esc(v)}</span>`).join("") : "";
      return { ti: strip(c.ctx).slice(0, 160), sub: c.deck, f: `<p>${c.ctx}</p>${lab ? `<div class="ceGas">${lab}</div>` : ""}`, b: `<p><b>✅ ${c.dx || ""}</b></p>${c.causa ? `<p>${c.causa}</p>` : ""}${c.cond ? `<p>⚡ ${c.cond}</p>` : ""}${c.peg ? `<div class="qzPega">🎯 ${c.peg}</div>` : ""}` }; }
    if (t === "p") { await PX.load(); const p = PX.byId(id); if (!p) return null; return { ti: p.ti, sub: PX.AREA[p.area][0] + " · " + p.cat, f: `<h3 class="ceH">💉 ${esc(p.ti)}</h3><p><b>🎯 Quando usar:</b> ${PX.fmt(p.quando)}</p>`, b: PX.rxHTML(p) }; }
    if (t === "s") return { ti: e.ti || "Trecho", sub: e.d || "", f: `<h3 class="ceH">✂️ ${esc(e.ti || "Trecho salvo")}</h3>`, b: `<div class="ceSnip">${e.h || esc(e.sn || "")}</div>` };
    return null;
  },
  mnRes(m) { const k = (m.k || []).map(([a, b]) => `<li><b>${esc(a)}</b> — ${b}</li>`).join(""); return { ti: strip(m.t), sub: m.tema, f: `<h3 class="ceH">🧠 ${m.t}</h3>${m.m ? `<p class="mnSig">${esc(m.m)}</p>` : ""}`, b: `${k ? `<ul class="ceK">${k}</ul>` : ""}${m.x ? `<div class="mcHook">⚡ ${m.x}</div>` : ""}${m.c ? `<p class="metaNow">${m.c}</p>` : ""}` }; },
  async fill(host, r) {   // monta frente/verso (flashcards usam o mesmo renderizador do estudo)
    if (!r) { host.innerHTML = `<p class="metaNow">⚠️ Este item não está mais no app. Ficou a prévia salva.</p>`; return; }
    if (r.card) { host.innerHTML = `<div class="ceF host"></div><div class="ceBk host"></div>`; await renderInto($(".ceF", host), r.card.q, r.card.style, r.card.deck); await renderInto($(".ceBk", host), r.card.a, r.card.style, r.card.deck); return; }
    host.innerHTML = `<div class="ceF">${r.f || ""}</div><div class="ceBk">${r.b || ""}</div>`; this.figs(host);
  },
  figs(host) { for (const im of $$("[data-qfk]", host)) MEDIAPACK.url(im.dataset.qfk, im.dataset.qfn).then(u => { if (u && im.isConnected) { im.src = u; ZOOM.bind(im.closest(".ceF") || host); } }); },
  list() {
    const qn = CAD.nz(this.q).split(/\s+/).filter(Boolean);
    return this.items().filter(e => (!this.ft || this.typ(e.k) === this.ft) && (this.fs === "todos" || (this.fs === "dom" ? e.dom : !e.dom)) && (!qn.length || qn.every(w => CAD.nz([e.ti, e.sn, e.no, e.tg, e.d].join(" ")).includes(w))));
  },
  async open() { if (this.mode === "rev" && this.rv) return this.revShow(); this.render(); },
  render() {
    const all = this.items(), act = all.filter(e => !e.dom), dom = all.length - act.length, l = this.list(), cnt = {};
    for (const e of all) { const t = this.typ(e.k); cnt[t] = (cnt[t] || 0) + 1; }
    const qn = act.filter(e => this.typ(e.k) === "q").length, cn = act.filter(e => this.typ(e.k) === "c").length;
    $("#ceHost").innerHTML = `<div class="panel cadHero"><h2 style="margin:0 0 4px">📕 Caderno de Erros</h2><p class="metaNow" style="margin:0">Tudo que você errou, quase errou ou quer rever — de todas as seções, num lugar só.</p>
      <div class="stats" style="margin:10px 0"><div class="stat"><b class="n">${act.length}</b><span>ativos</span></div><div class="stat"><b style="color:var(--cy)">${dom}</b><span>✅ dominados</span></div><div class="stat"><b style="color:var(--gold2)">${all.reduce((a, e) => a + (e.n || 0), 0)}</b><span>revisões</span></div></div>
      <div class="metaRow"><button class="btn gold" id="ceRev" ${act.length ? "" : "disabled"}>🔀 Revisão mesclada (${Math.min(20, act.length)})</button><button class="btn" id="ceRevAll" ${act.length > 20 ? "" : "hidden"}>🔀 Todos (${act.length})</button><button class="btn" id="ceQz" ${qn ? "" : "disabled"}>❓ Refazer as questões (${qn})</button><button class="btn" id="ceCards" ${cn ? "" : "disabled"}>🎴 Estudar os flashcards (${cn})</button></div>
      <details class="ceHow"><summary>❔ Como salvar itens</summary><p class="metaNow">• Botão <b>📕 Caderno</b> ao lado da caixinha 🎯 em cada flashcard (ao revelar), questão (ao responder), micropartícula, mnemônico, card/bússola da Honra, caso e fórmula de gasometria e prescrição.<br>• <b>Trechos e tabelas:</b> selecione o texto (ou a tabela) em qualquer tela e toque no <b>📕</b> do cabeçalho.<br>• <b>Automático:</b> questões erradas entram sozinhas (desligável abaixo); flashcards marcados “De novo” também, se você ligar.</p>
       <div class="metaRow"><label class="chk2"><input type="checkbox" id="ceOptQ" ${this.opt("q") ? "checked" : ""}> ❓ Questões erradas entram sozinhas</label><label class="chk2"><input type="checkbox" id="ceOptC" ${this.opt("c") ? "checked" : ""}> 🎴 Flashcards “De novo” entram sozinhos</label></div></details></div>
     <div class="panel"><div class="metaRow ceFilt"><button class="btn sm ${!this.ft ? "gold" : ""}" data-ft="">Todos (${all.length})</button>${Object.entries(this.T).filter(([t]) => cnt[t]).map(([t, [ic, nm]]) => `<button class="btn sm ${this.ft === t ? "gold" : ""}" data-ft="${t}" title="${nm}">${ic} ${cnt[t]}</button>`).join("")}</div>
      <div class="metaRow"><select id="ceFs"><option value="ativos" ${this.fs === "ativos" ? "selected" : ""}>📕 Ativos</option><option value="dom" ${this.fs === "dom" ? "selected" : ""}>✅ Dominados</option><option value="todos" ${this.fs === "todos" ? "selected" : ""}>📚 Todos</option></select><input id="ceQ" class="grow" placeholder="🔎 Buscar no caderno (título, prévia, sua nota, tag)…" value="${esc(this.q)}"></div>
      <div class="metaRow"><button class="btn sm" id="ceSelAll">☑️ Selecionar visíveis</button><button class="btn sm" id="ceMerge" ${this.sel.size >= 1 ? "" : "disabled"}>🧩 Mesclar ${this.sel.size || ""} em uma nota</button><button class="btn sm" id="ceSelRev" ${this.sel.size >= 1 ? "" : "disabled"}>🔀 Revisar selecionados</button><button class="btn sm" id="ceSelNone" ${this.sel.size ? "" : "hidden"}>✖ Limpar seleção</button><button class="btn sm" id="ceExp" ${all.length ? "" : "disabled"}>📤 Exportar (.md)</button></div>
      <div id="ceList">${l.length ? l.slice(0, this.lim).map(e => this.row(e)).join("") : `<p class="empty">${all.length ? "Nada neste filtro." : "📕 Caderno vazio. Toque em <b>📕 Caderno</b> em qualquer item, ou erre uma questão 😉."}</p>`}</div>
      ${l.length > this.lim ? `<div class="metaRow" style="justify-content:center"><button class="btn" id="ceMore">⬇️ Mostrar mais (${l.length - this.lim})</button></div>` : ""}</div>${CAD.foot("📕 Caderno de Erros")}`;
    this.bind();
  },
  row(e) {
    const t = this.typ(e.k), [ic, nm] = this.T[t] || ["📌", "Item"], open = this.opened === e.k;
    return `<div class="ceRow${e.dom ? " dom" : ""}${open ? " open" : ""}" data-k="${esc(e.k)}"><div class="ceHd"><input type="checkbox" class="ceSel" ${this.sel.has(e.k) ? "checked" : ""} aria-label="Selecionar"><span class="pill" title="${nm}">${ic} ${nm}</span>${e.src === "a" ? `<span class="pill ceAuto" title="Entrou sozinho (resposta errada)">⚡ auto</span>` : ""}${e.dom ? `<span class="pill" style="color:#5be38a">✅ dominado</span>` : ""}${e.tg ? `<span class="pill ceTg">🏷️ ${esc(e.tg)}</span>` : ""}<span class="ceTi">${esc(e.ti || "(sem título)")}</span><span class="ceMeta">${e.n ? `🔁 ${e.n}× · ` : ""}${new Date(e.t || 0).toLocaleDateString("pt-BR")}</span></div>
      ${open ? `<div class="ceBd"><div class="ceBody"><p class="metaNow">⏳ carregando…</p></div>
        <label class="ceNoL">✍️ Minha nota sobre este erro<textarea class="ceNo" rows="2" placeholder="Por que errei? O detalhe que não posso esquecer…">${esc(e.no || "")}</textarea></label>
        <div class="metaRow"><input class="ceTgIn" placeholder="🏷️ tag (ex.: dose, prova, plantão)" value="${esc(e.tg || "")}"><button class="btn sm gold" data-a="save">💾 Salvar nota</button>${e.dom ? `<button class="btn sm" data-a="undom">↩️ Voltar para ativos</button>` : `<button class="btn sm" data-a="dom">✅ Dominei</button>`}${t === "q" ? `<button class="btn sm" data-a="redo">❓ Refazer</button>` : ""}${t === "c" ? `<button class="btn sm" data-a="study">🎴 Estudar</button>` : ""}${t === "p" ? `<button class="btn sm" data-a="px">💉 Abrir prescrição</button>` : ""}<button class="btn sm" data-a="note">🗒️ Virar nota</button><button class="btn sm danger" data-a="del">🗑️ Tirar</button></div></div>` : ""}</div>`;
  },
  bind() {
    const H = $("#ceHost");
    $$("[data-ft]", H).forEach(b => b.onclick = () => { this.ft = b.dataset.ft; this.lim = 30; this.render(); });
    $("#ceFs").onchange = e => { this.fs = e.target.value; this.render(); };
    let qT; $("#ceQ").oninput = e => { clearTimeout(qT); qT = setTimeout(() => { this.q = e.target.value; this.render(); const i = $("#ceQ"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); };
    const mo = $("#ceMore"); if (mo) mo.onclick = () => { this.lim += 30; this.render(); };
    $("#ceRev").onclick = () => this.revStart(this.items().filter(e => !e.dom).map(e => e.k), 20);
    $("#ceRevAll").onclick = () => this.revStart(this.items().filter(e => !e.dom).map(e => e.k), 9999);
    $("#ceQz").onclick = () => this.redoQ(this.items().filter(e => !e.dom && this.typ(e.k) === "q").map(e => e.k));
    $("#ceCards").onclick = () => { const ids = this.items().filter(e => !e.dom && this.typ(e.k) === "c").map(e => e.k.slice(2)).filter(id => S.byId.get(id)); if (!ids.length) return toast("Os flashcards salvos não estão nas coleções ativas."); startStudy(null, ids); };
    $("#ceOptQ").onchange = e => { lsSet("ce_q", e.target.checked ? "1" : "0"); toast(e.target.checked ? "❓ Questões erradas entram sozinhas" : "❓ Só entra o que você salvar"); };
    $("#ceOptC").onchange = e => { lsSet("ce_c", e.target.checked ? "1" : "0"); toast(e.target.checked ? "🎴 “De novo” entra sozinho" : "🎴 Só entra o que você salvar"); };
    $("#ceSelAll").onclick = () => { this.list().slice(0, this.lim).forEach(e => this.sel.add(e.k)); this.render(); };
    const sn = $("#ceSelNone"); if (sn) sn.onclick = () => { this.sel.clear(); this.render(); };
    $("#ceMerge").onclick = () => this.merge([...this.sel]);
    $("#ceSelRev").onclick = () => this.revStart([...this.sel], 9999);
    $("#ceExp").onclick = () => this.exportMd();
    $$(".ceRow", H).forEach(row => {
      const k = row.dataset.k;
      $(".ceSel", row).onchange = e => { e.target.checked ? this.sel.add(k) : this.sel.delete(k); this.render(); };
      $(".ceHd", row).onclick = e => { if (e.target.closest(".ceSel")) return; this.opened = this.opened === k ? null : k; this.render(); };
      if (this.opened === k) {
        this.res(k).then(r => { const b = $(".ceBody", row); if (b) this.fill(b, r || null).then(() => { if (!r) b.insertAdjacentHTML("beforeend", `<p>${esc((this.R()[k] || {}).sn || "")}</p>`); }); });
        $$("[data-a]", row).forEach(b => b.onclick = () => this.act(k, b.dataset.a, row, b));
      }
    });
  },
  async act(k, a, row, b) {
    const e = this.R()[k]; if (!e) return;
    if (a === "save") { e.no = $(".ceNo", row).value.trim().slice(0, 2000); e.tg = $(".ceTgIn", row).value.trim().slice(0, 40); e.mod = Date.now(); await saveLog(); toast("💾 Nota salva"); return this.render(); }
    if (a === "dom" || a === "undom") { e.dom = a === "dom" ? Date.now() : 0; e.mod = Date.now(); await saveLog(); if (a === "dom") { addXP(3, "erro vencido", "e"); toast("✅ Dominado! Saiu dos ativos (+3 XP)"); } return this.render(); }
    if (a === "redo") return this.redoQ([k]);
    if (a === "study") { const id = k.slice(2); if (!S.byId.get(id)) return toast("Este flashcard não está nas coleções ativas."); return startStudy(null, [id]); }
    if (a === "px") return PX.go(k.slice(2));
    if (a === "note") { const r = await this.res(k); const id = await NB.save({ ti: "📕 " + (e.ti || "Erro").slice(0, 90), tx: [e.no ? "✍️ " + e.no : "", strip(r ? r.b : e.sn || "").slice(0, 1500)].filter(Boolean).join("\n\n"), tg: e.tg || "erro", src: "ce" }); toast(`🗒️ Nota criada · <a href="#notas" style="color:var(--gold2)">abrir</a>`); return id; }
    if (a === "del") { if (b.dataset.cf !== "1") { b.dataset.cf = "1"; b.textContent = "Confirmar?"; return; } await this.rm(k); this.sel.delete(k); this.opened = null; toast("🗑️ Tirado do caderno"); return this.render(); }
  },
  async redoQ(keys) {
    await QZ.load(); const ids = new Set(keys.map(k => k.slice(2))), all = ["temi", "r3", "gaso"].flatMap(d => QZ.data[d] || []), bl = all.filter(q => ids.has(String(q.id)));
    if (!bl.length) return toast("Questões não encontradas.");
    for (let i = bl.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bl[i], bl[j]] = [bl[j], bl[i]]; }
    QZ.block = bl.slice(0, 50); QZ.i = 0; QZ.ok = 0; QZ.pickd = null; QZ.done = false;
    if (location.hash !== "#questoes") location.hash = "questoes"; else QZ.show();
  },
  async merge(keys) {
    if (!keys.length) return; const parts = [];
    for (const k of keys) { const e = this.R()[k] || {}, r = await this.res(k).catch(() => null), [ic] = this.T[this.typ(k)] || ["📌"]; parts.push(`${ic} ${e.ti || (r && r.ti) || k}${e.no ? `\n   ✍️ ${e.no}` : ""}\n   ${strip(r ? r.b : e.sn || "").slice(0, 400)}`); }
    await NB.save({ ti: `🧩 Mesclagem de ${keys.length} ${keys.length === 1 ? "item" : "itens"} do caderno de erros`, tx: parts.join("\n\n"), tg: "mesclagem", src: "ce" });
    this.sel.clear(); this.render(); toast(`🧩 Nota de mesclagem criada · <a href="#notas" style="color:var(--gold2)">abrir</a>`);
  },
  exportMd() {
    const L = this.items(), lines = [`# 📕 Caderno de Erros 360X`, ``, `_${CAD.CRED}_ · exportado em ${new Date().toLocaleString("pt-BR")} · ${L.length} itens`, ``];
    for (const e of L) { const [ic, nm] = this.T[this.typ(e.k)] || ["📌", "Item"]; lines.push(`## ${ic} ${e.ti || nm}`, `- Tipo: ${nm}${e.dom ? " · ✅ dominado" : ""}${e.tg ? ` · 🏷️ ${e.tg}` : ""} · salvo em ${new Date(e.t || 0).toLocaleDateString("pt-BR")}${e.n ? ` · revisado ${e.n}×` : ""}`); if (e.no) lines.push(`- ✍️ Nota: ${e.no}`); if (e.sn) lines.push(``, `> ${e.sn.replace(/\n+/g, " ").slice(0, 600)}`); lines.push(``); }
    CAD.dl(`Caderno_de_Erros_360X_${today()}.md`, lines.join("\n")); toast("📤 Caderno exportado");
  },
  /* 🔀 Revisão mesclada: itens de todas as seções, sorteados; frente → mostrar → ✅ acertei / 🔁 errei de novo */
  revStart(keys, max) {
    const l = keys.filter(k => this.has(k)); if (!l.length) return toast("Nada para revisar.");
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    this.rv = { l: l.slice(0, max), i: 0, ok: 0, shown: false }; this.mode = "rev"; this.revShow();
  },
  async revShow() {
    const R = this.rv, H = $("#ceHost"); if (!R) return this.render();
    if (R.i >= R.l.length) { const n = R.l.length; this.mode = "lista"; this.rv = null;
      H.innerHTML = `<div class="empty"><div style="font-size:46px">${R.ok === n ? "🏆" : "📕"}</div><h2>Revisão mesclada concluída</h2><p>✅ ${R.ok}/${n} lembrados · 🔁 ${n - R.ok} para rever</p><div class="metaRow" style="justify-content:center"><button class="btn gold" id="ceBack">📕 Voltar ao caderno</button></div></div>${CAD.foot("📕 Caderno de Erros")}`;
      $("#ceBack").onclick = () => this.render(); return; }
    const k = R.l[R.i], e = this.R()[k] || {}, [ic, nm] = this.T[this.typ(k)] || ["📌", "Item"];
    H.innerHTML = `<div class="metaRow"><span class="pill">🔀 Revisão mesclada ${R.i + 1}/${R.l.length}</span><span class="pill">${ic} ${nm}</span>${e.tg ? `<span class="pill">🏷️ ${esc(e.tg)}</span>` : ""}<span class="grow"></span><button class="btn sm" id="ceRvQuit">⏹️ Encerrar</button></div>
      <div class="progress"><i style="width:${100 * R.i / R.l.length}%"></i></div>
      <div class="panel ceRv${R.shown ? " shown" : ""}"><div id="ceRvBody"><p class="metaNow">⏳ carregando…</p></div>${e.no && R.shown ? `<div class="mcHook">✍️ <b>Sua nota:</b> ${esc(e.no)}</div>` : ""}</div>
      <div class="metaRow" style="justify-content:center">${R.shown ? `<button class="btn" id="ceRvBad">🔁 Errei de novo</button><button class="btn gold" id="ceRvOk">✅ Acertei${(e.st || 0) >= 2 ? " (vira dominado)" : ""}</button>` : `<button class="btn gold" id="ceRvShow">👁️ Mostrar resposta</button>`}</div>
      <p class="metaNow" style="text-align:center">⌨️ <span class="kbd">Espaço</span> mostrar · <span class="kbd">1</span> errei · <span class="kbd">2</span> acertei · 3 acertos seguidos = ✅ dominado · +1 XP por item</p>`;
    const r = await this.res(k).catch(() => null), body = $("#ceRvBody"); if (!body) return;
    await this.fill(body, r); if (!r) body.insertAdjacentHTML("beforeend", `<p>${esc(e.sn || "")}</p>`);
    $("#ceRvQuit").onclick = () => { this.rv = null; this.mode = "lista"; this.render(); };
    const sh = $("#ceRvShow"); if (sh) sh.onclick = () => { R.shown = true; this.revShow(); };
    const ok = $("#ceRvOk"), bad = $("#ceRvBad"); if (ok) ok.onclick = () => this.revAns(true); if (bad) bad.onclick = () => this.revAns(false);
  },
  async revAns(ok) {
    const R = this.rv; if (!R || !R.shown) return; const k = R.l[R.i], e = this.R()[k]; if (!e) return;
    e.n = (e.n || 0) + 1; e.lt = Date.now(); e.st = ok ? (e.st || 0) + 1 : 0; if (ok) R.ok++;
    if (ok && e.st >= 3 && !e.dom) { e.dom = Date.now(); toast("✅ 3 acertos seguidos — dominado!"); addXP(3, "erro vencido", "e"); }
    e.mod = Date.now(); const L = L0(); L.ceR = (L.ceR || 0) + 1; addXP(1, ok ? "lembrei" : "revisão", "e"); await saveLog();
    R.i++; R.shown = false; this.revShow();
  }
};
document.addEventListener("click", e => {
  const b = e.target && e.target.closest ? e.target.closest("[data-cek]") : null; if (!b) return;
  e.preventDefault(); e.stopPropagation(); CE.toggle(b.dataset.cek, b);
}, true);
document.addEventListener("selectionchange", () => { clearTimeout(CE._st); CE._st = setTimeout(() => { const g = CE.grab(); if (g && g.txt) CE.lastSel = Object.assign(g, { t: Date.now() }); }, 200); });
document.addEventListener("keydown", e => {
  if (CAD.view() !== "erros" || !CE.rv || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test((e.target || {}).tagName || "")) return;
  if (e.code === "Space" && !CE.rv.shown) { e.preventDefault(); CE.rv.shown = true; CE.revShow(); }
  else if (CE.rv.shown && (e.key === "1" || e.key === "2")) { e.preventDefault(); CE.revAns(e.key === "2"); }
});

/* ---------------- 🗒️ Caderno de Notas (lembretes com revisão espaçada) ---------------- */
const NB = {
  IV: [1, 3, 7, 15, 30, 60, 120], COR: { "": "⚪", r: "🟥", o: "🟧", y: "🟨", g: "🟩", b: "🟦", p: "🟪" },
  f: "", q: "", tg: "", ed: null, lim: 40,
  R() { return (S.logs._nb = S.logs._nb || {}); },
  items() { return Object.entries(this.R()).filter(([, e]) => e && !e.del).map(([id, e]) => Object.assign({ id }, e)).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || (b.mod || 0) - (a.mod || 0)); },
  due() { const eod = endOfDay(); return this.items().filter(e => e.lem && (e.due || 0) <= eod); },
  async save(o, id) {
    const R = this.R(), now = Date.now(); id = id || CAD.uid("nb");
    const c = R[id] && !R[id].del ? R[id] : { t: now, lem: true, iv: 0, due: now + DAY, n: 0, pin: false, cor: "" };
    R[id] = Object.assign({}, c, o, { mod: now, del: 0 }); R[id].ti = String(R[id].ti || "").slice(0, 140); R[id].tx = String(R[id].tx || "").slice(0, 6000); R[id].tg = String(R[id].tg || "").slice(0, 60);
    if (!c.t || c.t === now) { const L = L0(); L.nbN = (L.nbN || 0) + 1; }
    await saveLog(); return id;
  },
  async rm(id) { this.R()[id] = { mod: Date.now(), del: 1 }; await saveLog(); },
  async open() { this.render(); },
  md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\s)_(.+?)_(?=\s|$)/g, "$1<i>$2</i>").replace(/\n/g, "<br>"); },
  list() {
    const qn = CAD.nz(this.q).split(/\s+/).filter(Boolean), eod = endOfDay();
    return this.items().filter(e => (!this.f || (this.f === "pin" ? e.pin : this.f === "due" ? e.lem && (e.due || 0) <= eod : this.f === "lem" ? e.lem : this.f === "ce" ? e.src === "ce" : true)) && (!this.tg || (e.tg || "").split(/[,;]\s*/).includes(this.tg)) && (!qn.length || qn.every(w => CAD.nz([e.ti, e.tx, e.tg].join(" ")).includes(w))));
  },
  render() {
    const all = this.items(), due = this.due(), l = this.list(), tags = [...new Set(all.flatMap(e => (e.tg || "").split(/[,;]\s*/).filter(Boolean)))].sort((a, b) => a.localeCompare(b, "pt")), E = this.ed ? this.R()[this.ed] || {} : {};
    $("#nbHost").innerHTML = `<div class="panel cadHero"><h2 style="margin:0 0 4px">🗒️ Caderno de Notas</h2><p class="metaNow" style="margin:0">Os detalhes que costumam escapar — doses, cortes, pegadinhas, rotinas. Notas com 🔔 voltam em 1 → 3 → 7 → 15 → 30 → 60 → 120 dias.</p>
      <div class="stats" style="margin:10px 0"><div class="stat"><b class="n">${all.length}</b><span>notas</span></div><div class="stat"><b style="color:${due.length ? "var(--amb)" : "var(--mut)"}">🔔 ${due.length}</b><span>para relembrar hoje</span></div><div class="stat"><b style="color:var(--cy)">${all.filter(e => e.pin).length}</b><span>📌 fixadas</span></div></div>
      ${due.length ? `<div class="nbDue"><h3 style="margin:0 0 6px">🔔 Relembrar hoje</h3>${due.slice(0, 12).map(e => `<div class="nbDueR" data-id="${e.id}"><b>${this.COR[e.cor || ""]} ${esc(e.ti || "(sem título)")}</b><div class="nbTx">${this.md(e.tx || "")}</div><div class="metaRow"><button class="btn sm" data-r="0">🔁 Esqueci</button><button class="btn sm gold" data-r="1">✅ Lembrei (+1 XP)</button></div></div>`).join("")}</div>` : ""}</div>
     <div class="panel nbEd"><h3 style="margin-top:0">${this.ed ? "✏️ Editar nota" : "➕ Nova nota"}</h3>
      <input id="nbTi" placeholder="Título — ex.: Noradrenalina: diluição padrão" value="${esc(E.ti || "")}" maxlength="140">
      <textarea id="nbTx" rows="5" placeholder="O detalhe que você costuma esquecer… (**negrito** funciona)">${esc(E.tx || "")}</textarea>
      <div class="metaRow"><input id="nbTg" placeholder="🏷️ tags (vírgula): dose, uti, prova" value="${esc(E.tg || "")}"><select id="nbCor">${Object.entries(this.COR).map(([k, v]) => `<option value="${k}" ${k === (E.cor || "") ? "selected" : ""}>${v} ${{ "": "sem cor", r: "urgente", o: "importante", y: "atenção", g: "ok", b: "estudo", p: "pessoal" }[k]}</option>`).join("")}</select>
       <label class="chk2"><input type="checkbox" id="nbPin" ${E.pin ? "checked" : ""}> 📌 Fixar</label><label class="chk2"><input type="checkbox" id="nbLem" ${E.lem !== false ? "checked" : ""}> 🔔 Lembrar (revisão espaçada)</label></div>
      <div class="metaRow"><button class="btn gold" id="nbSave">💾 ${this.ed ? "Salvar alterações" : "Salvar nota"}</button>${this.ed ? `<button class="btn" id="nbCancel">✖ Cancelar</button>` : ""}</div></div>
     <div class="panel"><div class="metaRow"><select id="nbF"><option value="">📚 Todas (${all.length})</option><option value="due" ${this.f === "due" ? "selected" : ""}>🔔 Para hoje (${due.length})</option><option value="pin" ${this.f === "pin" ? "selected" : ""}>📌 Fixadas</option><option value="lem" ${this.f === "lem" ? "selected" : ""}>🔔 Com lembrete</option><option value="ce" ${this.f === "ce" ? "selected" : ""}>📕 Vindas do caderno de erros</option></select>
       <select id="nbTag"><option value="">🏷️ Todas as tags</option>${tags.map(t => `<option ${t === this.tg ? "selected" : ""}>${esc(t)}</option>`).join("")}</select><input id="nbQ" class="grow" placeholder="🔎 Buscar nas notas…" value="${esc(this.q)}"><button class="btn sm" id="nbExp" ${all.length ? "" : "disabled"}>📤 Exportar (.md)</button></div>
      <div class="nbGrid">${l.length ? l.slice(0, this.lim).map(e => this.card(e)).join("") : `<p class="empty">${all.length ? "Nada neste filtro." : "🗒️ Nenhuma nota ainda. Escreva acima o primeiro detalhe que costuma esquecer."}</p>`}</div>
      ${l.length > this.lim ? `<div class="metaRow" style="justify-content:center"><button class="btn" id="nbMore">⬇️ Mostrar mais (${l.length - this.lim})</button></div>` : ""}</div>${CAD.foot("🗒️ Caderno de Notas")}`;
    this.bind();
  },
  card(e) {
    const d = e.lem ? (e.due || 0) <= endOfDay() ? `<span class="pill" style="color:var(--amb)">🔔 hoje</span>` : `<span class="pill">🔔 ${new Date(e.due).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</span>` : "";
    return `<div class="nbCard c-${e.cor || "n"}" data-id="${e.id}"><div class="nbHd">${e.pin ? "📌 " : ""}<b>${this.COR[e.cor || ""]} ${esc(e.ti || "(sem título)")}</b></div><div class="nbTx">${this.md(e.tx || "")}</div>
      <div class="nbFt">${(e.tg || "").split(/[,;]\s*/).filter(Boolean).map(t => `<span class="pill">🏷️ ${esc(t)}</span>`).join("")}${d}${e.n ? `<span class="pill">🔁 ${e.n}×</span>` : ""}<span class="grow"></span><button class="btn sm" data-n="pin" title="Fixar">${e.pin ? "📍" : "📌"}</button><button class="btn sm" data-n="copy" title="Copiar">📋</button><button class="btn sm" data-n="edit" title="Editar">✏️</button><button class="btn sm danger" data-n="del" title="Apagar">🗑️</button></div></div>`;
  },
  bind() {
    $("#nbSave").onclick = async () => {
      const ti = $("#nbTi").value.trim(), tx = $("#nbTx").value.trim(); if (!ti && !tx) return toast("Escreva um título ou um texto.");
      const o = { ti: ti || tx.split("\n")[0].slice(0, 80), tx, tg: $("#nbTg").value.trim(), cor: $("#nbCor").value, pin: $("#nbPin").checked, lem: $("#nbLem").checked };
      const isNew = !this.ed; await this.save(o, this.ed || undefined); this.ed = null; if (isNew) addXP(2, "nota", "e"); toast(isNew ? "🗒️ Nota salva (+2 XP)" : "💾 Nota atualizada"); this.render();
    };
    const cc = $("#nbCancel"); if (cc) cc.onclick = () => { this.ed = null; this.render(); };
    $("#nbF").onchange = e => { this.f = e.target.value; this.render(); };
    $("#nbTag").onchange = e => { this.tg = e.target.value; this.render(); };
    let qT; $("#nbQ").oninput = e => { clearTimeout(qT); qT = setTimeout(() => { this.q = e.target.value; this.render(); const i = $("#nbQ"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); };
    $("#nbExp").onclick = () => this.exportMd();
    const mo = $("#nbMore"); if (mo) mo.onclick = () => { this.lim += 40; this.render(); };
    $$(".nbDueR").forEach(r => $$("[data-r]", r).forEach(b => b.onclick = () => this.review(r.dataset.id, b.dataset.r === "1")));
    $$(".nbCard").forEach(c => $$("[data-n]", c).forEach(b => b.onclick = async () => {
      const id = c.dataset.id, e = this.R()[id]; if (!e) return; const a = b.dataset.n;
      if (a === "pin") { e.pin = !e.pin; e.mod = Date.now(); await saveLog(); return this.render(); }
      if (a === "copy") return CAD.copy(`${e.ti}\n\n${e.tx}`, "📋 Nota copiada");
      if (a === "edit") { this.ed = id; this.render(); $("#nbTi").focus(); window.scrollTo({ top: $(".nbEd").offsetTop - 70, behavior: "smooth" }); return; }
      if (a === "del") { if (b.dataset.cf !== "1") { b.dataset.cf = "1"; b.textContent = "Apagar?"; return; } await this.rm(id); toast("🗑️ Nota apagada"); return this.render(); }
    }));
  },
  async review(id, ok) {
    const e = this.R()[id]; if (!e) return; const k = ok ? Math.min(this.IV.length - 1, (e.iv || 0) + (e.n ? 1 : 0)) : 0;
    e.iv = k; e.due = Date.now() + this.IV[k] * DAY; e.n = (e.n || 0) + 1; e.mod = Date.now(); const L = L0(); L.nbR = (L.nbR || 0) + 1;
    if (ok) addXP(1, "lembrei", "e"); await saveLog(); toast(ok ? `✅ Volta em ${this.IV[k]} dia(s)` : "🔁 Volta amanhã"); this.render();
  },
  exportMd() {
    const L = this.items(), out = [`# 🗒️ Caderno de Notas 360X`, ``, `_${CAD.CRED}_ · exportado em ${new Date().toLocaleString("pt-BR")} · ${L.length} notas`, ``];
    for (const e of L) out.push(`## ${e.pin ? "📌 " : ""}${this.COR[e.cor || ""]} ${e.ti || "(sem título)"}`, e.tg ? `🏷️ ${e.tg}` : "", ``, e.tx || "", ``);
    CAD.dl(`Caderno_de_Notas_360X_${today()}.md`, out.join("\n")); toast("📤 Notas exportadas");
  }
};

/* ---------------- 💉 Caderno de Prescrições ---------------- */
const PX = {
  AREA: { cm: ["🩺 Clínica Médica", "#4dd4ff"], uti: ["🏥 Medicina Intensiva", "#b48cff"], cardio: ["🫀 Cardiologia", "#ff6b6b"], emerg: ["🚑 Emergência", "#ffc14d"] },
  data: null, area: lsGet("pxArea") || "", cat: "", q: "", f: "", lim: 30, cur: null,
  async load() {
    if (this.data) return;
    try { const r = await fetch("data/prescricoes.json"); if (!r.ok) throw new Error(r.status); this.data = await r.json(); DB.setMeta("px:data", this.data).catch(() => {}); }
    catch (e) { this.data = (await DB.meta("px:data", null).catch(() => null)) || { itens: [] }; }
    this.idx = new Map(this.data.itens.map(p => [p.id, p]));
  },
  R() { return (S.logs._px = S.logs._px || {}); },
  byId(id) { return this.idx ? this.idx.get(id) : null; },
  kg() { const v = parseFloat(String(lsGet("pxKg") || "").replace(",", ".")); return v > 0 && v < 400 ? v : 0; },
  n: (x, d) => { const r = Math.round(x * 10 ** d) / 10 ** d; return r.toLocaleString("pt-BR", { maximumFractionDigits: d }); },
  fmt(s) {   // {kg:dose:unid:máx} → dose por kg; {mlh:mcg/kg/min:mcg/mL} e {mlhh:dose/kg/h:conc/mL} → mL/h; **negrito**
    const kg = this.kg(), n = this.n;
    return esc(s).replace(/\{kg:([\d.]+):([^:}]+?)(?::([\d.]+))?\}/g, (_, d, u, mx) => { d = +d; const tot = kg ? d * kg : 0, cap = mx && tot > +mx; return `<span class="pxDose">${n(d, 3)} ${u}/kg${kg ? ` → <b>${n(cap ? +mx : tot, tot < 10 ? 2 : 1)} ${u}</b>${cap ? " (dose máxima)" : ""}` : ""}${mx && !kg ? ` (máx. ${n(+mx, 2)} ${u})` : ""}</span>`; })
      .replace(/\{mlh:([\d.]+):([\d.]+)\}/g, (_, d, c) => kg ? `<span class="pxDose">≈ <b>${n(+d * kg * 60 / +c, 1)} mL/h</b> a ${n(+d, 3)} mcg/kg/min · ${n(kg, 1)} kg</span>` : `<span class="pxDose mut">(mL/h: informe o peso)</span>`)
      .replace(/\{mlhh:([\d.]+):([\d.]+)\}/g, (_, d, c) => kg ? `<span class="pxDose">≈ <b>${n(+d * kg / +c, 1)} mL/h</b> a ${n(+d, 3)}/kg/h · ${n(kg, 1)} kg</span>` : `<span class="pxDose mut">(mL/h: informe o peso)</span>`)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  },
  txt(s) { const h = this.fmt(s); const d = document.createElement("div"); d.innerHTML = h; return d.textContent.replace(/\s+/g, " ").trim(); },
  rxHTML(p) { return `<ol class="pxRx">${p.rx.map(l => `<li>${this.fmt(l)}</li>`).join("")}</ol>`; },
  list() {
    const qn = CAD.nz(this.q).split(/\s+/).filter(Boolean), R = this.R();
    return (this.data.itens || []).filter(p => (!this.area || p.area === this.area) && (!this.cat || p.cat === this.cat)
      && (!this.f || (this.f === "fav" ? R[p.id] && R[p.id].f : this.f === "nov" ? !(R[p.id] && R[p.id].v) : this.f === "est" ? R[p.id] && R[p.id].v : this.f === "low" ? CF.low("p:" + p.id) : true))
      && (!qn.length || qn.every(w => (p._s || (p._s = CAD.nz([p.ti, p.cat, p.quando, p.rx.join(" "), p.tags || ""].join(" ")))).includes(w))));
  },
  async open() { await this.load(); this.cur ? this.det(this.cur) : this.render(); },
  render() {
    this.cur = null; const all = this.data.itens || [], R = this.R(), est = all.filter(p => R[p.id] && R[p.id].v).length, l = this.list();
    const cats = [...new Set(all.filter(p => !this.area || p.area === this.area).map(p => p.cat))].sort((a, b) => a.localeCompare(b, "pt"));
    const cnt = a => all.filter(p => p.area === a).length;
    $("#pxHost").innerHTML = `<div class="panel cadHero"><h2 style="margin:0 0 4px">💉 Caderno de Prescrições <span class="pxRxSym">℞</span></h2><p class="metaNow" style="margin:0">${all.length} modelos de prescrição detalhados · quando usar · ℞ passo a passo · monitorização · ajustes · contraindicações · alertas</p>
      <div class="pxWarn">⚠️ <b>Modelos para estudo e apoio à decisão.</b> Antes de prescrever: confira alergias, peso, função renal e hepática, interações, gestação e o protocolo da sua instituição. A dose final é responsabilidade do prescritor.</div>
      <div class="stats" style="margin:10px 0"><div class="stat"><b class="n">${est}</b><span>estudadas</span></div><div class="stat"><b style="color:var(--gold2)">${all.length - est}</b><span>inéditas</span></div><div class="stat"><b style="color:var(--cy)">⭐ ${all.filter(p => R[p.id] && R[p.id].f).length}</b><span>favoritas</span></div></div>
      <div class="metaRow"><label>⚖️ Peso do paciente:</label><input id="pxKg" type="number" inputmode="decimal" min="1" max="350" step="0.1" placeholder="kg" value="${this.kg() || ""}" style="width:90px"><span class="metaNow">${this.kg() ? `doses por kg e mL/h calculados para <b>${this.n(this.kg(), 1)} kg</b>` : "preencha para ver doses por kg e vazões em mL/h"}</span><button class="btn sm" id="pxDayB">🎲 Prescrição do dia</button></div></div>
     <div class="panel"><div class="divTabs"><button class="btn ${!this.area ? "gold" : ""}" data-ar="">📚 Todas (${all.length})</button>${Object.entries(this.AREA).map(([k, [nm]]) => `<button class="btn ${k === this.area ? "gold" : ""}" data-ar="${k}">${nm} (${cnt(k)})</button>`).join("")}</div>
      <div class="metaRow"><select id="pxCat"><option value="">Todas as categorias (${cats.length})</option>${cats.map(c => `<option ${c === this.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
       <select id="pxF"><option value="">🔎 Todas</option><option value="fav" ${this.f === "fav" ? "selected" : ""}>⭐ Favoritas</option><option value="nov" ${this.f === "nov" ? "selected" : ""}>🆕 Não estudadas</option><option value="est" ${this.f === "est" ? "selected" : ""}>✅ Estudadas</option><option value="low" ${this.f === "low" ? "selected" : ""}>🔴 Confiança baixa</option></select>
       <input id="pxQ" class="grow" placeholder="🔎 Buscar: droga, doença, situação (ex.: noradrenalina, CAD, FA)…" value="${esc(this.q)}"></div>
      <p class="metaNow">${l.length} prescrição(ões) neste filtro</p>
      <div class="pxList">${l.slice(0, this.lim).map(p => `<button class="pxItem" data-id="${p.id}" style="--pxc:${this.AREA[p.area][1]}"><span class="pxTi">${R[p.id] && R[p.id].f ? "⭐ " : ""}${R[p.id] && R[p.id].v ? "✅ " : ""}${esc(p.ti)}</span><span class="pxSub">${this.AREA[p.area][0].split(" ")[0]} ${esc(p.cat)} · ${esc(strip(this.txt(p.quando)).slice(0, 120))}</span></button>`).join("") || `<p class="empty">Nada encontrado.</p>`}</div>
      ${l.length > this.lim ? `<div class="metaRow" style="justify-content:center"><button class="btn" id="pxMore">⬇️ Mostrar mais (${l.length - this.lim})</button></div>` : ""}</div>${CAD.foot("💉 Caderno de Prescrições · " + all.length + " modelos")}`;
    $$("#pxHost [data-ar]").forEach(b => b.onclick = () => { this.area = b.dataset.ar; lsSet("pxArea", this.area); this.cat = ""; this.lim = 30; this.render(); });
    $("#pxCat").onchange = e => { this.cat = e.target.value; this.lim = 30; this.render(); };
    $("#pxF").onchange = e => { this.f = e.target.value; this.lim = 30; this.render(); };
    let qT; $("#pxQ").oninput = e => { clearTimeout(qT); qT = setTimeout(() => { this.q = e.target.value; this.lim = 30; this.render(); const i = $("#pxQ"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); };
    $("#pxKg").onchange = e => { const v = parseFloat(String(e.target.value).replace(",", ".")); lsSet("pxKg", v > 0 && v < 400 ? String(v) : ""); this.render(); };
    $("#pxDayB").onclick = () => this.day();
    const mo = $("#pxMore"); if (mo) mo.onclick = () => { this.lim += 30; this.render(); };
    $$("#pxHost .pxItem").forEach(b => b.onclick = () => this.det(b.dataset.id));
  },
  det(id) {
    const p = this.byId(id); if (!p) return this.render(); this.cur = id;
    const R = this.R(), st = R[id] || {}, l = this.list(), i = l.findIndex(x => x.id === id), A = this.AREA[p.area], kg = this.kg();
    const sec = (ic, t, v) => v ? `<div class="pxSec"><h3>${ic} ${t}</h3><div>${Array.isArray(v) ? `<ul>${v.map(x => `<li>${this.fmt(x)}</li>`).join("")}</ul>` : this.fmt(v)}</div></div>` : "";
    $("#pxHost").innerHTML = `<div class="metaRow"><button class="btn sm" id="pxBack">◀ Lista</button><span class="pill" style="color:${A[1]}">${A[0]}</span><span class="pill">${esc(p.cat)}</span><span class="pill">${p.id}</span><span class="grow"></span><span class="metaNow">${i >= 0 ? `${i + 1}/${l.length}` : ""}</span></div>
      <div class="panel pxDet" style="border-top:3px solid ${A[1]}"><h2 style="margin-top:0">💉 ${esc(p.ti)}</h2>
       <div class="metaRow"><label>⚖️ Peso:</label><input id="pxKg2" type="number" inputmode="decimal" min="1" max="350" step="0.1" placeholder="kg" value="${kg || ""}" style="width:90px"><span class="metaNow">${kg ? `cálculos para ${this.n(kg, 1)} kg` : "informe para calcular doses/kg e mL/h"}</span></div>
       ${sec("🎯", "Quando usar", p.quando)}
       <div class="pxSec pxRxBox"><h3>℞ Prescrição</h3>${this.rxHTML(p)}</div>
       ${sec("📈", "Monitorização e metas", p.mon)}${sec("⚖️", "Ajustes (renal, hepático, idoso, gestação)", p.aj)}${sec("⛔", "Contraindicações / quando não usar", p.ci)}${sec("⚠️", "Alertas, erros comuns e pegadinhas", p.al)}
       ${p.ref ? `<div class="qzRef">📚 ${esc(p.ref)} · referência citada de memória — confira a versão vigente</div>` : ""}
       <div class="pxWarn sm">⚠️ Modelo de estudo: ajuste ao paciente e ao protocolo local.</div>
       <div class="metaRow"><button class="btn gold" id="pxCopy">📋 Copiar prescrição</button><button class="btn" id="pxFav">${st.f ? "⭐ Favorita" : "☆ Favoritar"}</button>${st.v ? `<span class="chk on">✅ Estudada</span>` : `<button class="btn" id="pxStudy">☑️ Estudei esta prescrição (+2 XP)</button>`}<button class="btn" id="pxNote">🗒️ Criar nota</button></div>
       ${CF.box("p:" + p.id, { pri: 1 })}</div>
      <div class="metaRow" style="justify-content:center"><button class="btn" id="pxPrev" ${i > 0 ? "" : "disabled"}>◀ Anterior</button><button class="btn gold" id="pxNext" ${i >= 0 && i < l.length - 1 ? "" : "disabled"}>Próxima ▶</button></div>${CAD.foot("💉 Caderno de Prescrições")}`;
    $("#pxBack").onclick = () => this.render();
    $("#pxKg2").onchange = e => { const v = parseFloat(String(e.target.value).replace(",", ".")); lsSet("pxKg", v > 0 && v < 400 ? String(v) : ""); this.det(id); };
    $("#pxCopy").onclick = () => CAD.copy(this.plain(p), "📋 Prescrição copiada — revise antes de usar");
    $("#pxFav").onclick = async () => { const e = R[id] = R[id] || {}; e.f = e.f ? 0 : Date.now(); e.mod = Date.now(); await saveLog(); this.det(id); };
    const sb = $("#pxStudy"); if (sb) sb.onclick = async () => { const e = R[id] = R[id] || {}; e.v = Date.now(); e.mod = Date.now(); const L = L0(); L.pxN = (L.pxN || 0) + 1; addXP(2, "prescrição", "e"); await saveLog(); this.det(id); };
    $("#pxNote").onclick = async () => { await NB.save({ ti: "💉 " + p.ti.slice(0, 120), tx: "✍️ \n\n" + this.plain(p).slice(0, 2500), tg: "prescrição", src: "px" }); toast(`🗒️ Nota criada · <a href="#notas" style="color:var(--gold2)">abrir</a>`); };
    const pv = $("#pxPrev"), nx = $("#pxNext"); if (pv) pv.onclick = () => l[i - 1] && this.det(l[i - 1].id); if (nx) nx.onclick = () => l[i + 1] && this.det(l[i + 1].id);
    window.scrollTo({ top: 0 });
  },
  plain(p) {
    const kg = this.kg(), L = [`${p.ti}`, `(${this.AREA[p.area][0].replace(/^\S+\s/, "")} · ${p.cat}${kg ? ` · peso ${this.n(kg, 1)} kg` : ""})`, ``, `QUANDO USAR: ${this.txt(p.quando)}`, ``, `PRESCRIÇÃO:`];
    p.rx.forEach((x, i) => L.push(`${i + 1}. ${this.txt(x)}`));
    for (const [t, v] of [["MONITORIZAÇÃO", p.mon], ["AJUSTES", p.aj], ["CONTRAINDICAÇÕES", p.ci], ["ALERTAS", p.al]]) if (v) L.push(``, `${t}: ${Array.isArray(v) ? v.map(x => this.txt(x)).join(" · ") : this.txt(v)}`);
    L.push(``, `⚠️ Modelo de estudo — conferir alergias, função renal/hepática, interações e protocolo local.`, `Fonte: Caderno de Prescrições 360X · ${CAD.CRED}`);
    return L.join("\n");
  },
  async go(id) { await this.load(); this.cur = id; if (location.hash !== "#prescricoes") location.hash = "prescricoes"; else this.det(id); },
  async day() { await this.load(); const all = this.data.itens || [], R = this.R(), nov = all.filter(p => !(R[p.id] && R[p.id].v)), pool = nov.length ? nov : all; if (!pool.length) return; let h = 0; for (const ch of today()) h = (h * 31 + ch.charCodeAt(0)) >>> 0; this.go(pool[h % pool.length].id); }
};
$("#ceHdr").addEventListener("mousedown", e => e.preventDefault()); $("#ceHdr").addEventListener("click", () => CE.capture());

/* ---------------- Roteamento ---------------- */
function rerender() {
  const v = (location.hash || "#inicio").slice(1);
  if (v === "inicio" || !v) refreshHome(); else if (v === "buscar") search(); else if (v === "ajustes") fillSettings();
}
function route() {
  const v0 = (location.hash || "#inicio").slice(1), v = v0 === "paradoxos" ? "inexoravel" : v0, valid = ["inicio", "estudar", "questoes", "micro", "mnemonicos", "honra", "auditoria", "inexoravel", "gaso", "foco", "jornada", "buscar", "importar", "prompt", "ajustes", "erros", "notas", "prescricoes"], view = valid.includes(v) ? v : "inicio";
  $$(".view").forEach(s => s.classList.toggle("on", s.id === "v-" + view));
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.v === view));
  { const nav = $("#nav"), on = $("#nav a.on"); if (nav && on && nav.scrollWidth > nav.clientWidth + 1) nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2; }   // aba ativa sempre visível no celular
  if (view === "inicio") refreshHome();
  if (view === "estudar") { if (!Study.started) { const ss = S.session; startStudy(ss ? ss.prefix : null, ss && ss.ids ? ss.ids : null, true); return; } Study.view != null ? histShow() : (Study.cur && Study.shown ? histContinue() : showCard()); } else bars(null);
  if (view === "buscar") search();
  if (view === "questoes") QZ.open();
  if (view === "micro") MC.open();
  if (view === "mnemonicos") MN.open();
  if (view === "honra") HO.open();
  if (view === "gaso") GZ.open();
  if (view === "foco") FO.open();
  if (view === "erros") CE.open();
  if (view === "notas") NB.open();
  if (view === "prescricoes") PX.open();
  FO.route(view);
  if (view === "jornada") JR.render();
  xpBadge();
  if (view === "prompt") updPrompt();
  if (view === "ajustes") { fillSettings(); VOZ.settings(); }
}
window.addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { Cloud.flush(); if (Hub.firstMark || Hub.dirty.p.size || Hub.dirty.st) Hub.sync(); } else { Cloud.pull(); Hub.sync(); } });
window.addEventListener("online", () => { Cloud.flush(); Cloud.pull(); Hub.sync(); });
window.addEventListener("pageshow", () => { Cloud.pull(); Hub.sync(); });
setInterval(() => { if (document.visibilityState === "visible") { Cloud.pull(); if (!Hub.busy) Hub.sync(); } }, 45000);
$("#sync").addEventListener("click", () => { location.hash = "#ajustes"; });

/* ---------- 🌀 Ciclo Espiral 360X (4.27.0): importa horas e XP da página espiral/ (mesmo navegador) ---------- */
const ESP = { K: "codice_espiral_q",
  imp() {
    let q; try { q = JSON.parse(lsGet(this.K) || "[]"); } catch (e) { q = []; } if (!Array.isArray(q) || !q.length) return;
    lsSet(this.K, "[]"); let xp = 0, min = 0, c = 0;
    for (const e of q) {
      if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.d)) continue; const x = Math.max(0, Math.round(+e.xp || 0)), m = Math.max(0, Math.round(+e.min || 0));
      const L = S.logs[e.d] = S.logs[e.d] || emptyLog(); L.xp = (L.xp || 0) + x; L.xs = L.xs || {}; L.xs.w = (L.xs.w || 0) + x;
      if (m) { L.spM = (L.spM || 0) + m; L.spN = (L.spN || 0) + 1; } if (e.c) L.spC = (L.spC || 0) + 1; xp += x; min += m; c += e.c ? 1 : 0;
    }
    if (!xp && !min) return; saveLog(); xpBadge(); setTimeout(() => ACH.check(), 400); if (location.hash === "#jornada") JR.render();
    toast(`🌀 <b>Espiral 360X:</b> +${xp.toLocaleString("pt-BR")} XP · ${(min / 60).toFixed(1).replace(".", ",")} h${c ? ` · ${c} ciclo${c > 1 ? "s" : ""} completo${c > 1 ? "s" : ""}` : ""} somados à 🏆 Jornada`, 5000);
  } };

(async function init() {
  try {
    await DB.open();
    const st = await DB.meta("settings", null);
    if (st && st.v) { S.settings = Object.assign({}, DEFAULTS, st.v); S.settingsMod = st.mod || 0; } else S.settings = Object.assign({}, DEFAULTS, st || {});
    S.settings.cols = Object.assign({ temi: true, cm: true, ia: true }, S.settings.cols || {});
    S.logs = await DB.meta("logs", {});
    S.session = await DB.meta("session", null);
    const old = await DB.get("meta", "log:" + today()); if (old && !S.logs[today()]) S.logs[today()] = old.v; // migração v1
    S.prog = new Map((await DB.all("prog")).map(p => [p.id, p]));
    S.user = new Map((await DB.all("user")).map(u => [u.id, u]));
    S.styles = new Map((await DB.all("styles")).map(s => [s.id, s.css]));
    Cloud.tomb = new Map(await DB.meta("tomb", []));
  } catch (e) { $("main").innerHTML = `<div class="panel">❌ O navegador bloqueou o armazenamento local (modo privado?).<br><small>${esc(e.message || e)}</small></div>`; return; }
  await loadOfficial(); rebuildCards(); route();
  HL.init();
  FO.init();
  AMB.init();
  Cloud.init();
  Hub.init();
  if (!Hub.on && !Hub.inClaude() && S.prog.size) setTimeout(() => toast("☁️ Seu progresso está <b>só neste aparelho</b> — toque no selo do topo e ative a sincronização em ⚙️ Ajustes.", 6000), 2500);
  ESP.imp(); window.addEventListener("storage", e => { if (e.key === ESP.K) ESP.imp(); }); document.addEventListener("visibilitychange", () => { if (!document.hidden) ESP.imp(); });
  if (window.__selftest) window.__selftest();
})();
