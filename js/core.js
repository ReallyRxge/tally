/* Shared UI pieces: state helpers, icons, sheets, toast, timer, charts. */
const APP_VERSION = '2.9';   // keep in step with V in sw.js; tests/calc.test.js checks it
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fmt = (n, dp = 0) => (+(n || 0).toFixed(dp)).toLocaleString('en-GB', { maximumFractionDigits: dp });
const dfmt = (k, o = { weekday: 'short', day: 'numeric', month: 'short' }) => dparse(k).toLocaleDateString('en-GB', o);
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600); return h ? `${h}:${pad2(Math.floor(s % 3600 / 60))}:${pad2(s % 60)}` : `${Math.floor(s / 60)}:${pad2(s % 60)}`; };
const durText = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
const plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- state ---------- */
const settings = () => ({ unit: 'kg', hu: 'cm', rest: 90, bar: 20, sound: true, vibrate: true, wake: true, notify: true, review: true, ...Store.get('settings') });
const setSetting = o => Store.put('settings', { ...settings(), ...o });
const U = () => settings().unit;
const toU = kg => U() === 'lb' ? kg * KG_LB : kg, fromU = v => U() === 'lb' ? Math.round(v / KG_LB * 1000) / 1000 : v;
const wt = (kg, unit = true) => (kg === null || kg === undefined ? '–' : fmt(toU(kg), U() === 'lb' ? 1 : 2) + (unit ? ' ' + U() : ''));
const wtIn = kg => kg === null || kg === undefined ? '' : String(+toU(kg).toFixed(U() === 'lb' ? 1 : 2));
const allEx = () => [...EXERCISES, ...Store.all('e-')];
const EXMAP = Object.fromEntries(EXERCISES.map(e => [e.id, e]));
const exOf = id => EXMAP[id] || Store.get('e-' + id) || { id, name: 'Deleted exercise', m: 'Other', sec: [], eq: 'Other', type: 'wr' };
const workouts = () => Store.all('w-').sort((a, b) => b.start - a.start);
const routines = () => Store.all('r-').sort((a, b) => (a.o || 0) - (b.o || 0));
const weights = () => Object.assign({}, ...Store.all('b-').map(d => d.w));
const lastWeight = () => { const t = trend(weights()); return t.length ? t[t.length - 1] : null; };
const bodyKg = () => lastWeight()?.t || Store.get('profile')?.kg || 0;
const setWeight = (d, kg) => { const id = 'b-' + d.slice(0, 4), w = { ...(Store.get(id)?.w) }; if (kg === null) delete w[d]; else w[d] = kg; Store.put(id, { w }); };
const chunk = d => `d-${d.slice(0, 7)}-${Math.min(2, Math.floor((+d.slice(8) - 1) / 10))}`;
const dayLog = d => Store.get(chunk(d))?.days?.[d] || { e: [], water: 0 };
const setDay = (d, v) => { const days = { ...(Store.get(chunk(d))?.days) }; days[d] = v; Store.put(chunk(d), { days }); };
const intakeByDay = () => { const o = {}; for (const c of Store.all('d-')) for (const d in c.days) if (c.days[d].e?.length) o[d] = sumFood(c.days[d].e).k; return o; };
const KIND = { push: 'Push', pull: 'Pull', legs: 'Legs', upper: 'Upper', lower: 'Lower', full: 'Full body', own: 'Own' };
const kindOf = k => KIND[k] ? k : 'own';
function plan() {
  const p = Store.get('profile'); if (!p) return null;
  const kg = bodyKg(), prog = Store.get('program'), days = prog?.days || p.days || 0, mins = prog?.mins || 60, base = calcPlan(p, kg, days, mins);
  const m = measuredTdee(weights(), intakeByDay(), dkey(), base.formula);
  return { ...(p.adapt !== false && m.ok ? calcPlan(p, kg, days, mins, m.kcal) : base), m, kg, days, mins };
}

/* ---------- icons ---------- */
const I = (() => {
  const P = {
    train: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10', history: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', food: 'M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 12.500V21M17 21v-7M17 14c-2 0-2.500-2-2.500-5S16 3 17 3z', progress: 'M4 19h16M7 16v-5M12 16V6M17 16V9', plan: 'M12 3a9 9 0 1 0 9 9h-9z M15.500 3.500a9 9 0 0 1 5 5h-5z',
    camera: 'M4 7.500h3.500L9 5h6l1.500 2.500H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.500a1 1 0 0 1 1-1zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', edit: 'M4 20l1-4.500L16 4.500a1.500 1.500 0 0 1 2 0l1.500 1.500a1.500 1.500 0 0 1 0 2L8.500 19 4 20zM14 6.500l3.500 3.500', chat: 'M12 4c5 0 9 3.200 9 7.500S17 19 12 19c-1 0-2-.1-2.900-.4L4 20.500l1.300-3.800C3.900 15.300 3 13.500 3 11.500 3 7.200 7 4 12 4zM8.500 11.500h.01M12 11.500h.01M15.500 11.500h.01', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', clock: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.500 2M9.500 2.500h5', plus: 'M12 5v14M5 12h14', check: 'M5 12.500l4.500 4.500L19 7.500', x: 'M6 6l12 12M18 6L6 18', more: 'M5 12h.01M12 12h.01M19 12h.01', left: 'M14.500 5l-7 7 7 7', right: 'M9.500 5l7 7-7 7', scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M13.500 9v6M16 9v6', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.500 16.500L21 21', swap: 'M4 8h14M14.500 4.500L18 8l-3.500 3.500M20 16H6M9.500 12.500L6 16l3.500 3.500', link: 'M9 7H7a5 5 0 0 0 0 10h2M15 7h2a5 5 0 0 1 0 10h-2M8.500 12h7', same: 'M6 9.500h12M6 14.500h12', up: 'M12 19V6M6 11l6-6 6 6', down: 'M12 5v13M6 13l6 6 6-6', trash: 'M5 7h14M10 4h4M7 7l1 13h8l1-13', drop: 'M12 3.500c3.500 4.500 6 7.200 6 10.500a6 6 0 0 1-12 0c0-3.300 2.500-6 6-10.500z',
  };
  return n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
})();
/* A bumper plate in the session's colour. */
const plateSVG = label => `<svg class="plate" viewBox="0 0 240 240" aria-hidden="true"><circle class="p1" cx="126" cy="126" r="112"/><circle class="p2" cx="120" cy="120" r="112"/><circle class="p3" cx="120" cy="120" r="104"/><circle class="p4" cx="120" cy="120" r="64"/><path class="p5" d="M18 95A105 105 0 0 1 72 26"/><defs><path id="ring" d="M120 120m-79 0a79 79 0 1 1 158 0a79 79 0 1 1-158 0"/></defs><text><textPath href="#ring" startOffset="5%">${esc(label)}</textPath></text><text><textPath href="#ring" startOffset="55%">${esc(label)}</textPath></text><circle class="p6" cx="120" cy="120" r="34"/><circle class="p7" cx="120" cy="120" r="17"/></svg>`;

/* ---------- sheets, toast ---------- */
const Sheets = {
  st: [],
  open(title, body, o = {}) {
    if (Date.now() - (toast.at || 0) > 400) $('#toast').className = '';
    const el = document.createElement('div'); el.className = 'sheet' + (o.tall ? ' tall' : ''); el.innerHTML = `<div class="back" data-a="closeSheet"></div><section role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1"><header><h2></h2><button class="ib" data-a="closeSheet" aria-label="Close">${I('x')}</button></header><div class="body"></div></section>`;
    const s = { el, body, o, back: document.activeElement }; $('h2', el).textContent = title; $('#sheets').append(el); this.st.push(s); this.draw(s); document.body.classList.add('locked');
    $('section', el).focus({ preventScroll: true }); if (o.focus) setTimeout(() => { if (this.st[this.st.length - 1] === s) $(o.focus, el)?.focus(); }, 60); return s;
  },
  draw(s) { const b = $('.body', s.el), y = b.scrollTop; b.innerHTML = s.body(); b.scrollTop = y; drawCharts(b); s.o.after?.(b); },
  refresh() { const s = this.st[this.st.length - 1]; if (s) this.draw(s); },
  title(t) { const s = this.st[this.st.length - 1]; if (s) $('h2', s.el).textContent = t; },
  close(n = 1) { while (n-- > 0 && this.st.length) { const s = this.st.pop(); s.o.onclose?.(); s.el.remove(); try { s.back?.focus?.({ preventScroll: true }); } catch (e) {} } if (!this.st.length) document.body.classList.remove('locked'); },
  all() { this.close(this.st.length); },
};
function toast(msg, undo) { const t = $('#toast'); clearTimeout(toast.h); toast.at = Date.now(); t.innerHTML = `<span></span>${undo ? '<button>Undo</button>' : ''}`; $('span', t).textContent = msg; t.style.setProperty('--tb', (Sheets.st.length ? ($('.bar', Sheets.st[Sheets.st.length - 1].el)?.offsetHeight || 10) : innerHeight - Math.min(...$$('#dock>*:not([hidden]),#nav').map(e => e.getBoundingClientRect().top)) + 10) + 'px'); t.className = 'on'; if (undo) $('button', t).onclick = () => { undo(); t.className = ''; }; toast.h = setTimeout(() => t.className = '', undo ? 7000 : 3200); }
let askFn = null;
const ask = (title, text, yes, fn, cls = 'red') => { askFn = fn; Sheets.open(title, () => `<p>${esc(text)}</p><div class="row"><button class="btn s" data-a="closeSheet">Keep</button><button class="btn ${cls}" data-a="askYes">${esc(yes)}</button></div>`); };
const chips = (name, opts, val) => `<div class="chips" role="group">${opts.map(([v, l]) => `<button data-a="${name}" data-v="${esc(v)}" aria-pressed="${String(v) === String(val)}">${esc(l)}</button>`).join('')}</div>`;
const field = (id, label, val, o = {}) => `<label class="fld"><span>${esc(label)}</span><input id="${id}" value="${esc(val ?? '')}" ${o.text ? '' : 'inputmode="decimal"'} autocomplete="off" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${o.i ? `data-i="${o.i}"` : ''}></label>`;
const select = (id, label, opts, val, i) => `<label class="fld"><span>${esc(label)}</span><select id="${id}" ${i ? `data-i="${i}"` : ''}>${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;

/* ---------- timer: runs on timestamps so it stays right if the phone sleeps ---------- */
/* Lock-screen notification: a small Worker (see push/) pings this phone when the rest is over, even when the phone has paused the page.
   It gets the phone's push address and the delay only. Without signal, or without PUSH_URL, the page shows the notification itself. */
const PUSH_URL = '';
const Push = {
  sub: null, set: false, n: 0,
  on: () => !!PUSH_URL && settings().notify && 'PushManager' in window && 'Notification' in window && Notification.permission === 'granted',
  async ready() {
    if (!this.on()) return null; if (this.sub) return this.sub;
    try {
      let key = Local.get('tally-push-key'); if (!key) { key = (await (await fetch(PUSH_URL)).json()).key; Local.set('tally-push-key', key); }
      const pm = (await navigator.serviceWorker.ready).pushManager, raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      let s = await pm.getSubscription(); const k = s?.options?.applicationServerKey; if (k && String(new Uint8Array(k)) !== String(raw)) { await s.unsubscribe(); s = null; }
      return this.sub = (s || await pm.subscribe({ userVisibleOnly: true, applicationServerKey: raw })).toJSON();
    } catch (e) { return null; }
  },
  async plan(end, label) {
    const n = this.n = Math.max(Date.now(), this.n + 1); this.set = false; const sub = await this.ready(); if (n !== this.n || !sub || end - Date.now() < 500) return;
    try { (await caches.open('note')).put('note', new Response(label && label !== 'Rest' ? label : '')); } catch (e) {}
    try { const r = await this.send(sub, end - Date.now(), n); if (n === this.n) this.set = r.ok; } catch (e) {}
  },
  drop() { this.n = Math.max(Date.now(), this.n + 1); this.set = false; if (this.sub) this.send(this.sub, 0, this.n).catch(() => {}); },
  send: (sub, wait, n) => fetch(PUSH_URL, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sub, wait, n }) }),
};
const BURSTS = [0, 1, 2, 3].flatMap(k => [[k, 988], [k + .2, 988], [k + .4, 1319]]);   // [seconds, pitch]
const Timer = {
  t: null, ac: null,
  load() { try { this.t = JSON.parse(localStorage.getItem('tally-timer')); } catch (e) {} if (this.t?.end && this.t.end < Date.now()) this.t = null; },
  save() { try { this.t ? localStorage.setItem('tally-timer', JSON.stringify(this.t)) : localStorage.removeItem('tally-timer'); } catch (e) {} this.tick(); },
  unlock() { try { this.ac ||= new (window.AudioContext || window.webkitAudioContext)(); this.ac.resume(); } catch (e) {} },
  rest(sec, label) { this.hush(); this.unlock(); if (!(sec > 0)) return; if (settings().notify && 'Notification' in window && Notification.permission === 'default') this.allow(); this.t = { end: Date.now() + sec * 1000, total: sec, label }; this.save(); Push.plan(this.t.end, label); },
  watch() { this.hush(); if (this.t?.end) Push.drop(); this.unlock(); this.t = { from: Date.now(), label: 'Stopwatch' }; this.save(); },
  add(s) { if (!this.t?.end) return; this.t.end = Math.max(Date.now(), this.t.end + s * 1000); this.t.total = Math.max(5, this.t.total + s); this.save(); if (this.t) Push.plan(this.t.end, this.t.label); },
  stop() { this.hush(); if (this.t?.end) Push.drop(); this.t = null; this.save(); },
  /* The alarm: four loud bursts over about four seconds. A tap anywhere, or the next rest, silences it. */
  beep() {
    const s = settings(); if (s.vibrate) try { navigator.vibrate?.([300, 120, 300, 120, 300, 500, 300, 120, 300, 120, 300]); } catch (e) {}
    if (!s.sound || !this.ac) return;
    try {
      this.ac.resume(); const m = this.out = this.ac.createGain(), t0 = this.ac.currentTime + .03; m.connect(this.ac.destination);
      for (const [d, f] of BURSTS) { const o = this.ac.createOscillator(), g = this.ac.createGain(), t = t0 + d; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55, t + .01); g.gain.setValueAtTime(.55, t + .11); g.gain.exponentialRampToValueAtTime(.0001, t + .15); o.connect(g).connect(m); o.start(t); o.stop(t + .16); }
      const quiet = () => { try { m.disconnect(); } catch (e) {} if (this.out === m) this.out = null; removeEventListener('pointerdown', quiet, true); }; addEventListener('pointerdown', quiet, true); setTimeout(quiet, 4500);
    } catch (e) {}
  },
  hush() { if (this.out) { try { this.out.disconnect(); } catch (e) {} this.out = null; } try { navigator.serviceWorker?.getRegistration().then(r => r?.getNotifications({ tag: 'rest' })).then(l => l?.forEach(n => n.close())).catch(() => {}); } catch (e) {} },
  allow() { try { return Promise.resolve(Notification.requestPermission()).catch(() => 'denied'); } catch (e) { return Promise.resolve('denied'); } },
  async notify(label) { if (!settings().notify || !('Notification' in window) || Notification.permission !== 'granted') return; try { const r = await navigator.serviceWorker?.getRegistration(); await r?.showNotification('Rest over', { body: label && label !== 'Rest' ? label : 'Time for your next set.', tag: 'rest', renotify: true, icon: 'icons/icon-192.png' }); } catch (e) {} },
  tick() {
    const el = $('#timer'), t = this.t; document.body.classList.toggle('timing', !!t);
    if (!t) { el.hidden = true; return; } el.hidden = false;
    if (t.end) { const left = (t.end - Date.now()) / 1000; if (left <= 0) { const late = left < -3; this.t = null; this.save(); if (!late) { this.beep(); if (!Push.set) this.notify(t.label); } toast('Rest over. Next set.'); return; } $('b', el).textContent = mmss(Math.ceil(left)); $('i', el).style.width = Math.min(100, left / t.total * 100) + '%'; }
    else { $('b', el).textContent = mmss((Date.now() - t.from) / 1000); $('i', el).style.width = '0'; }
    $('.tl', el).textContent = t.label || 'Rest'; el.classList.toggle('sw', !t.end);
  },
};
const Wake = { l: null, async on() { if (!settings().wake || this.l || document.hidden) return; try { this.l = await navigator.wakeLock.request('screen'); this.l.onrelease = () => this.l = null; } catch (e) {} }, off() { this.l?.release?.(); this.l = null; } };

/* ---------- charts: one series, one axis, hover or tap for values ---------- */
let CH = {};
const chart = o => { const id = 'c' + uid(); CH[id] = o; return `<figure class="chart" data-c="${id}"><figcaption>${esc(o.title)}</figcaption><div class="plot"></div></figure>`; };
const drawCharts = r => $$('[data-c]', r).forEach(el => CH[el.dataset.c] && drawChart(el, CH[el.dataset.c]));
function ticks(lo, hi, n = 4) { const raw = (hi - lo || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw); const a = []; for (let v = Math.floor(lo / s) * s; v < hi + s * .999; v += s) a.push(+v.toFixed(6)); return a; }
function drawChart(el, o) {
  const box = $('.plot', el), W = box.clientWidth; if (!W) return; const H = o.h || 190, pts = o.pts, bar = o.kind === 'bar', f = o.fmt || (v => fmt(v, 1));
  if (!pts.length) { box.innerHTML = '<p class="mute">Nothing to plot yet.</p>'; return; }
  const ys = pts.flatMap(p => p.t === undefined ? [p.y] : [p.y, p.t]); const lo = Math.min(...ys), hi = Math.max(...ys), pad = hi - lo < Math.abs(hi) * .02 ? Math.max(1, Math.abs(hi) * .03) : 0; let T = ticks(bar ? 0 : Math.max(0, lo - pad), bar ? Math.max(1, hi) : hi + pad); if (T.length < 2) T = [T[0], T[0] + 1];
  const y0 = T[0], y1 = T[T.length - 1], L = Math.max(...T.map(v => f(v).length)) * 7.2 + 10, R = 14, B = 24, top = 10, h = H - B - top;
  const X = o.time && pts.length > 1 ? (a => i => L + 6 + (W - L - R - 12) * dayDiff(pts[0].x, pts[i].x) / a)(Math.max(1, dayDiff(pts[0].x, pts[pts.length - 1].x))) : bar ? i => L + (W - L - R) * (i + .5) / pts.length : i => pts.length === 1 ? (L + W - R) / 2 : L + 6 + (W - L - R - 12) * i / (pts.length - 1);
  const Y = v => top + h * (1 - (v - y0) / (y1 - y0)), bw = Math.min(24, (W - L - R) / pts.length - 2);
  const lab = o.xf || (p => dfmt(p.x, { day: 'numeric', month: 'short' })), show = [...new Set(pts.length < 2 ? [0] : W > 460 && pts.length > 4 ? [0, Math.floor((pts.length - 1) / 2), pts.length - 1] : [0, pts.length - 1])];
  const path = k => pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p[k]).toFixed(1)}`).join('');
  box.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(o.title)}, latest ${esc(f(pts[pts.length - 1].y))}">${T.map(v => `<path class="grid" d="M${L} ${Y(v)}H${W - R}"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${esc(f(v))}</text>`).join('')}
  ${bar ? pts.map((p, i) => p.y > 0 ? `<path class="bar" d="M${X(i) - bw / 2} ${Y(y0)}V${Math.min(Y(y0), Y(p.y) + 4)}q0-4 4-4h${Math.max(0, bw - 8)}q4 0 4 4V${Y(y0)}z"/>` : '').join('') : pts[0].t !== undefined ? pts.map((p, i) => `<circle class="soft" cx="${X(i)}" cy="${Y(p.y)}" r="3"/>`).join('') + `<path class="line" d="${path('t')}"/>` : `<path class="line" d="${path('y')}"/>` + (pts.length < 40 ? pts.map((p, i) => `<circle class="dot" cx="${X(i)}" cy="${Y(p.y)}" r="4"/>`).join('') : '')}
  ${show.map(i => `<text class="ax" x="${X(i)}" y="${H - 5}" text-anchor="${pts.length < 2 ? 'middle' : i === 0 && !bar ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}">${esc(lab(pts[i]))}</text>`).join('')}<path class="cross" d=""/></svg><div class="tip" hidden></div>`;
  const tip = $('.tip', box), cross = $('.cross', box);
  box.onpointermove = box.onpointerdown = e => { const x = e.clientX - box.getBoundingClientRect().left; let b = 0; pts.forEach((p, i) => { if (Math.abs(X(i) - x) < Math.abs(X(b) - x)) b = i; }); const p = pts[b]; tip.hidden = false; tip.textContent = `${lab(p)}: ${f(p.y)}${p.t !== undefined ? ` (trend ${f(p.t)})` : ''}`; tip.style.left = Math.min(W - tip.offsetWidth, Math.max(0, X(b) - tip.offsetWidth / 2)) + 'px'; cross.setAttribute('d', `M${X(b)} ${top}V${top + h}`); };
  box.onpointerleave = () => { tip.hidden = true; cross.setAttribute('d', ''); };
}
