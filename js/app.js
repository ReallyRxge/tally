/* Navigation, events and start-up. */
const TABS = [['train', 'Train'], ['history', 'History'], ['food', 'Food'], ['progress', 'Progress'], ['plan', 'Plan']];
const topBar = t => `<header class="top"><h1>${t}</h1><button class="cbtn" data-a="coach">${I('chat')}Coach</button><button class="ib" data-a="settings" aria-label="Settings">${I('gear')}</button></header>`;
let route = '';
function render() {
  const h = location.hash.slice(1), r = VIEW[h] ? h : 'train', same = r === route, y = scrollY; const html = VIEW[r](); if (!html) return;
  if (!same) CH = {}; route = r; if (r !== 'workout' && r !== 'edit' && cur?.mode === 'edit') cur = null;
  $('#app').innerHTML = html; drawCharts($('#app')); scrollTo(0, same ? y : 0);
  const on = r === 'workout' ? 'train' : r === 'edit' ? 'history' : r === 'meals' ? 'food' : r;
  $('#nav div').innerHTML = TABS.map(([k, l]) => `<a href="#${k}" ${k === on ? 'aria-current="page"' : ''}>${I(k)}${l}</a>`).join('');
  const w = Store.get('active'), m = $('#mini'); m.hidden = !w || r === 'workout' || r === 'train' || r === 'coach'; if (w) { m.className = 'k-' + workKind(w); $('span', m).textContent = w.name; } tick();
}
/* New versions install themselves. The app looks for one when it opens, when it comes back to the front and every minute,
   then reloads as soon as that interrupts nothing: never mid-workout, with a sheet open, while typing or while the coach is writing. */
const Update = {
  ready: false, reg: null, last: 0,
  start() {
    const had = !!navigator.serviceWorker.controller; const was = Local.get('tally-version'); Local.set('tally-version', APP_VERSION); if (was && was !== APP_VERSION) setTimeout(() => toast(`Updated to version ${APP_VERSION}.`), 600);
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had || this.reg?.seen) { this.ready = true; this.apply(); } if (this.reg) this.reg.seen = true; });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { this.reg = r; r.seen = had || !!navigator.serviceWorker.controller; this.check(); }).catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.apply(); this.check(); } }); setInterval(() => { this.apply(); if (!document.hidden) this.check(); }, 5000);
  },
  check(force) { if (!this.reg || (!force && Date.now() - this.last < 60000)) return; this.last = Date.now(); this.reg.update().catch(() => {}); },
  busy: () => !!Store.get('active') || !!Timer.t || cur?.mode === 'edit' || Sheets.st.length > 0 || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || Coach.busy || Rev.busy || !!Coach.draft,
  apply() { if (this.ready && !this.busy()) { this.ready = false; location.reload(); } },
};
let goThen = null;
const nav = (v, then) => { goThen = then; if (location.hash === '#' + v) { render(); goThen = null; then?.(); } else location.hash = v; };
A.go = v => nav(v);
A.closeSheet = () => Sheets.close();
A.askYes = () => { const f = askFn; Sheets.close(); f?.(); };
function tick() { Timer.tick(); const w = Store.get('active'); if (w) for (const e of $$('.elapsed')) e.textContent = mmss((Date.now() - w.start) / 1000); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a]?.(b.dataset.v, b.dataset, b); });
document.addEventListener('input', e => { const s = e.target.dataset?.i; if (!s || e.target.tagName === 'SELECT') return; const [k, ...a] = s.split(':'); IN[k]?.(e.target.value, e.target, ...a); });
document.addEventListener('change', e => { const t = e.target, f = t.files; if (t.id === 'fimport' && f.length) importFiles([...f]); else if (t.id === 'frestore' && f[0]) restoreFile(f[0]); else if (t.id === 'cphoto' && f[0]) photoCode(f[0]); else if (t.tagName === 'SELECT' && t.dataset.i) { const [k, ...a] = t.dataset.i.split(':'); IN[k]?.(t.value, t, ...a); } if (f) t.value = ''; });
document.addEventListener('keydown', e => { const s = Sheets.st[Sheets.st.length - 1]; if (e.key === 'Escape' && s) return Sheets.close(); if (e.key === 'Enter' && e.target.id === 'ccode') A.typeCode(); if (e.key === 'Tab' && s) { const f = $$('button,input,select,textarea,a,[tabindex="0"]', s.el).filter(x => !x.disabled && x.offsetParent && !x.classList.contains('back')); if (!f.length) return; const a = document.activeElement; if (e.shiftKey && (a === f[0] || !s.el.contains(a))) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (a === f[f.length - 1] || !s.el.contains(a))) { e.preventDefault(); f[0].focus(); } } });
addEventListener('hashchange', () => { if (cur?.mode === 'live') flushCur(); if (Sheets.st.length) Sheets.all(); render(); const f = goThen; goThen = null; f?.(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (cur?.mode === 'live') flushCur(); } else { tick(); if (route === 'workout') Wake.on(); } });
addEventListener('pagehide', () => { if (cur?.mode === 'live') flushCur(); });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => drawCharts(document), 150); });
/* Another device saved something: pick it up, without disturbing whatever is being typed. */
Store.onRemote = () => { dirtyHist(); const a = Store.get('active'); if (cur?.mode === 'live' && a && a.id === cur.w.id && !saveCur.h) cur.w = clone(a); if (cur?.mode === 'live' && !a) cur = null; if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !Sheets.st.length) render(); };
(async () => {
  await Store.open(); Timer.load(); Push.ready();
  if (window.claude?.use) {
    const c = Store.connect().catch(() => false);
    if (!Store.docs.size) await Promise.race([c, new Promise(r => setTimeout(r, 10000))]);      // a new device: fetch what is already saved before showing an empty app
    else c.then(ok => { if (ok) Store.onRemote(); });
    coachConnect();
    claude.use('downloads').then(d => { if (d) { dl = d; canSave = true; } }).catch(() => {});
  } else if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) Update.start();
  render(); setInterval(tick, 250); setTimeout(() => Share.retry(), 4000);
})();
