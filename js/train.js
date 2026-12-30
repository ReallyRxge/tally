/* Training: programs, routines, the live workout, history and progress. */
const A = {}, IN = {}, VIEW = {};
let cur = null;            // workout being edited: {mode:'live'|'edit', w}
let histIx = null;         // exercise id -> [{w, x}] newest first
const hist = id => { if (!histIx) { histIx = {}; for (const w of workouts()) for (const x of w.ex) (histIx[x.ex] ||= []).push({ w, x }); } return histIx[id] || []; };
const dirtyHist = () => { histIx = null; };
const nset = o => ({ t: 'n', done: false, ...o });
const vals = (s, ex) => { const f = TYPES[ex.type].f, o = []; if (f.includes('w') && (s.w || ex.type === 'wr')) o.push((ex.type === 'bw' ? '+' : ex.type === 'as' ? '−' : '') + wt(s.w || 0)); if (f.includes('d') && s.d) o.push(s.d >= 1000 ? fmt(s.d / 1000, 2) + ' km' : fmt(s.d) + ' m'); if (f.includes('s') && s.s) o.push(mmss(s.s)); const a = o.join(', '); return s.r ? (a ? a + ' × ' : '') + s.r + (a ? '' : ' reps') : a || '–'; };
const workKind = w => kindOf(w.kind);
const wStats = w => { const b = bodyKg(); let sets = 0, vol = 0; for (const x of w.ex) { const ex = exOf(x.ex); for (const s of x.sets) if (counted(s)) { sets++; vol += setVol(s, ex.type, b); } } return { sets, vol, sec: Math.max(0, ((w.end || Date.now()) - w.start) / 1000) }; };
const best = (id, before = Infinity) => { const o = { e: 0, w: 0, r: 0, s: 0, d: 0 }; for (const { w, x } of hist(id)) if (w.start < before) for (const s of x.sets) if (counted(s)) { o.e = Math.max(o.e, e1rm(s.w, s.r)); for (const k of ['w', 'r', 's', 'd']) o[k] = Math.max(o[k], s[k] || 0); } return o; };
function isRecord(ex, s, before) { if (!counted(s) || !hist(ex.id).some(h => h.w.start < before)) return false; const b = best(ex.id, before); return ex.type === 'wr' ? e1rm(s.w, s.r) > b.e + .01 && b.e > 0 : ex.type === 'bw' ? ((s.w || 0) > b.w || (s.r || 0) > b.r) : ex.type === 'r' ? s.r > b.r : ex.type === 't' ? s.s > b.s : ex.type === 'dt' ? s.d > b.d : false; }

/* ---------- train tab ---------- */
VIEW.train = () => {
  const p = Store.get('program'), rs = routines(), next = p && Store.get('r-' + p.rids[p.next % p.rids.length]), live = Store.get('active');
  const today = dkey(), ws = weekStart(today), done = {}; for (const w of workouts()) { const d = dkey(w.start); if (d >= ws) done[d] = w; else break; }
  const n = Object.keys(done).length;
  const week = `<div class="week">${[...'MTWTFSS'].map((l, i) => { const d = addDays(ws, i), w = done[d]; return `<div class="${d === today ? 'now' : ''}"><span>${l}</span><i class="${w ? 'k k-' + workKind(w) : ''}" ${w ? `title="${esc(w.name)}"` : ''}>${dparse(d).getDate()}</i></div>`; }).join('')}</div>`;
  const own = rs.filter(r => !p || !p.rids.includes(r.id));
  const hero = live ? `<section class="hero k-${workKind(live)}">${plateSVG(live.name)}<p>In progress</p><div class="big">${esc(live.name)}</div><p class="ln elapsed"></p><button class="btn" data-a="go" data-v="workout">Continue</button></section>`
    : next ? `<section class="hero k-${kindOf(next.kind)}">${plateSVG(next.name)}<p>${done[today] ? 'Done for today. Next up' : 'Next up'}</p><div class="big">${esc(next.name)}</div><p class="ln">${next.items.length} exercises, about ${p.mins} minutes</p><button class="btn" data-a="start" data-v="${next.id}">Start workout</button></section>`
    : `<section class="hero k-push">${plateSVG('Tally')}<div class="big">Pick your split</div><p class="ln">Choose a plan and it lines up your next session every day.</p><button class="btn" data-a="programs">See the plans</button></section>`;
  return topBar('Train') + hero + week + `<p class="mute">${p ? `${n} of ${p.days} sessions this week` : plural(n, 'session') + ' this week'}</p>
  <div class="row sec"><button class="btn s" data-a="startEmpty">${I('plus')}Empty workout</button><button class="btn s" data-a="tools">${I('clock')}Timer</button></div>
  ${p ? `<section class="sec"><div class="row"><h2 style="flex:1">${esc(p.name)}</h2><button class="btn t" data-a="programs">Change</button></div>${p.rids.map((id, i) => rowRoutine(Store.get('r-' + id), i === p.next % p.rids.length)).join('')}</section>` : ''}
  <section class="sec"><div class="row"><h2 style="flex:1">My routines</h2><button class="btn t" data-a="newRoutine">New routine</button></div>${own.map(r => rowRoutine(r)).join('') || '<p class="mute">Build your own, or save any finished workout as a routine.</p>'}</section>`;
};
const rowRoutine = (r, next) => !r ? '' : `<div class="li"><span class="disc k-${kindOf(r.kind)}"></span><button class="g" data-a="routine" data-v="${r.id}"><b>${esc(r.name)}${next ? ' (next)' : ''}</b><small>${esc(r.items.slice(0, 3).map(i => exOf(i.ex).name).join(', '))}${r.items.length > 3 ? ` and ${r.items.length - 3} more` : ''}</small></button><button class="btn s" data-a="start" data-v="${r.id}">Start</button></div>`;

A.programs = () => Sheets.open('Training plans', () => { const p = Store.get('program'); return PROGRAMS.map(g => `<div class="card"><h3>${esc(g.name)}</h3><p class="mute sm">${g.days} days a week. ${esc(g.level)}.</p><div class="row wrap" style="margin:12px 0;gap:6px">${g.list.map(d => `<span class="disc k-${d.kind}" title="${esc(d.name)}"></span>`).join('')}</div><p>${esc(g.blurb)}</p><div class="row" style="margin-top:14px"><button class="btn s" data-a="program" data-v="${g.id}">See sessions</button><button class="btn" data-a="useProgram" data-v="${g.id}">${p?.id === g.id ? 'Restart' : 'Use plan'}</button></div></div>`).join('') + (p ? '<button class="btn t" data-a="dropProgram">Stop following a plan</button>' : ''); }, { tall: true });
A.program = id => { const g = PROGRAMS.find(p => p.id === id); Sheets.open(g.name, () => g.list.map(d => `<div><h3>${esc(d.name)}</h3>${itemsList(d.items)}</div>`).join('') + `<button class="btn w" data-a="useProgram" data-v="${id}">Use this plan</button>`, { tall: true }); };
const itemsList = items => items.map((it, i) => { const ss = it.ss && items.filter(x => x.ss === it.ss).length > 1; return `<button class="li" data-a="exInfo" data-v="${it.ex}"><div><b>${esc(exOf(it.ex).name)}</b><small>${it.n} × ${esc(it.reps || 'any')}${ss ? `. Superset ${esc(it.ss)}` : ''}</small></div><span class="mute sm">${it.rest ? mmss(it.rest) + ' rest' : ''}</span></button>`; }).join('');
function useProgram(id) {
  const g = PROGRAMS.find(p => p.id === id), old = Store.get('program'), stamp = uid();
  if (old) for (const r of old.rids) if (!Store.get('r-' + r)?.edited) Store.del('r-' + r);
  const rids = g.list.map((d, i) => { const r = { id: stamp + i, o: Date.now() + i, name: d.name, kind: d.kind, items: clone(d.items) }; Store.put('r-' + r.id, r); return r.id; });
  Store.put('program', { id, name: g.name, days: g.days, mins: g.mins, rids, next: 0, started: Date.now() });
}
A.useProgram = id => { useProgram(id); Sheets.all(); toast('Plan set. Edit any session to suit your gym.'); render(); };
A.dropProgram = () => { Store.del('program'); Sheets.all(); render(); toast('Your sessions are still under My routines.'); };

/* ---------- routines ---------- */
A.routine = id => Sheets.open(Store.get('r-' + id).name, () => { const r = Store.get('r-' + id); return r ? itemsList(r.items) + `<button class="btn w" data-a="start" data-v="${id}">Start workout</button><div class="row"><button class="btn s" data-a="editRoutine" data-v="${id}">Edit</button><button class="btn s" data-a="copyRoutine" data-v="${id}">Duplicate</button><button class="btn s" data-a="delRoutine" data-v="${id}">Delete</button></div>` : ''; }, { tall: true });
A.copyRoutine = id => { const r = clone(Store.get('r-' + id)); r.id = uid(); r.name += ' copy'; r.o = Date.now(); Store.put('r-' + r.id, r); Sheets.all(); render(); toast('Copied to My routines.'); };
A.delRoutine = id => { const r = Store.get('r-' + id), p = Store.get('program'); Store.del('r-' + id); if (p?.rids.includes(id)) { const rids = p.rids.filter(x => x !== id); rids.length ? Store.put('program', { ...p, rids, next: Math.min(p.next, rids.length - 1) }) : Store.del('program'); } Sheets.all(); render(); toast('Routine deleted.', () => { Store.put('r-' + id, r); if (p) Store.put('program', p); render(); }); };
let ed = null;
const editRoutine = r => { ed = clone(r); Sheets.open(r.name || 'New routine', edBody, { tall: true }); };
A.editRoutine = id => { Sheets.close(); editRoutine(Store.get('r-' + id)); };
A.newRoutine = () => editRoutine({ id: uid(), o: Date.now(), name: '', kind: 'own', items: [] });
const edBody = () => field('rn', 'Name', ed.name, { text: 1, ph: 'Arms and shoulders', i: 'rName' }) + select('rk', 'Colour', Object.entries(KIND), ed.kind, 'rKind')
  + ed.items.map((it, i) => { const g = it.ss && ed.items.filter(x => x.ss === it.ss).length > 1, linked = i < ed.items.length - 1 && it.ss && ed.items[i + 1].ss === it.ss;
    return `<div class="card" ${g ? 'style="box-shadow:inset 0 0 0 2px var(--blue)"' : ''}><div class="row"><b style="flex:1">${esc(exOf(it.ex).name)}</b><button class="ib" data-a="rMove" data-v="${i}" data-d="-1" aria-label="Move up">${I('up')}</button><button class="ib" data-a="rMove" data-v="${i}" data-d="1" aria-label="Move down">${I('down')}</button><button class="ib" data-a="rDel" data-v="${i}" aria-label="Remove">${I('trash')}</button></div><div class="g3">${field('rs' + i, 'Sets', it.n, { i: 'rf:' + i + ':n' })}${field('rr' + i, 'Reps', it.reps, { text: 1, ph: '8-12', i: 'rf:' + i + ':reps' })}${field('rt' + i, 'Rest (s)', it.rest, { i: 'rf:' + i + ':rest' })}</div><button class="btn s w" style="margin-top:10px" data-a="rSwap" data-v="${i}" aria-label="Replace ${esc(exOf(it.ex).name)}">${I('swap')}Replace</button></div>${i < ed.items.length - 1 ? `<button class="btn t" data-a="rLink" data-v="${i}">${I('link')}${linked ? 'Split this superset' : 'Superset with next'}</button>` : ''}`; }).join('')
  + `<div class="bar row"><button class="btn s" data-a="rAdd">${I('plus')}Add exercises</button><button class="btn" data-a="rSave">Save routine</button></div>`;
IN.rName = v => ed.name = v; IN.rKind = v => ed.kind = v;
IN.rf = (v, el, i, k) => ed.items[i][k] = k === 'reps' ? v : Math.max(0, Math.round(num(v) || 0));
A.rMove = (v, d) => { move(ed.items, +v, +d.d); Sheets.refresh(); };
A.rDel = v => { ed.items.splice(+v, 1); Sheets.refresh(); };
A.rLink = v => { link(ed.items, +v); Sheets.refresh(); };
A.rAdd = () => pickEx((ids, ss) => { const g = ss ? uid() : ''; ed.items.push(...ids.map(ex => ({ ex, n: 3, reps: '8-12', rest: settings().rest, ss: g }))); Sheets.refresh(); }, false, { demo: true });
A.rSwap = v => { const it = ed.items[+v], old = it.ex; pickSwap(old, id => { it.ex = id; Sheets.refresh(); toast(`${exOf(old).name} replaced. Sets, reps and rest kept.`, () => { it.ex = old; Sheets.refresh(); }); }, true); };
A.rSave = () => { if (!ed.items.length) return toast('Add at least one exercise.'); ed.name = ed.name.trim() || 'My routine'; ed.items.forEach(i => i.n = Math.max(1, i.n)); Store.put('r-' + ed.id, { ...ed, edited: true }); Sheets.all(); render(); toast('Routine saved.'); };
const move = (a, i, d) => { const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; tidy(a); };
/* Join i with i+1, or split them apart if they are already joined. */
function link(a, i) {
  const x = a[i], y = a[i + 1]; if (!y) return;
  if (x.ss && x.ss === y.ss) { const g = uid(); for (let j = i + 1; j < a.length && a[j].ss === x.ss; j++) a[j] = Object.assign(a[j], { ss: g }); }
  else { const g = x.ss || uid(), old = y.ss; y.ss = g; x.ss = g; if (old) for (let j = i + 2; j < a.length && a[j].ss === old; j++) a[j].ss = g; }
  tidy(a);
}
/* Superset members must sit together, and a group of one is not a superset. */
function tidy(a) { for (let i = 0, prev = null; i < a.length;) { let j = i; while (j < a.length && a[i].ss && a[j].ss === a[i].ss) j++; if (j === i) { i++; continue; } if (j - i < 2) a[i].ss = ''; else { const g = 'g' + i + uid(); for (let k = i; k < j; k++) a[k].ss = g; } i = j; } }

/* ---------- exercise picker ---------- */
let pk = null;
function pickEx(done, one, o = {}) { pk = { demo: o.demo, q: '', m: o.m || '', not: o.not, sel: [], done, one }; Sheets.open(o.title || (one ? 'Choose an exercise' : 'Add exercises'), () => `<input id="pq" type="search" placeholder="Search exercises" aria-label="Search exercises" data-i="pq" value="${esc(pk.q)}">${chips('pm', [['', 'All'], ...MUSCLES.map(m => [m, m])], pk.m)}<div id="plist">${pkList()}</div>${one ? '' : `<div id="pbar" class="bar">${pkBar()}</div>`}`, { tall: true, after: b => { Demo.play(b); const c = $('.chips [aria-pressed=true]', b); if (c) c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.offsetLeft - 60; } }); }
/* Replacing opens on the same muscle, since that is nearly always what is wanted. */
const pickSwap = (id, done, demo) => { const e = exOf(id); pickEx(([n]) => done(n), true, { title: 'Replace ' + e.name, m: MUSCLES.includes(e.m) ? e.m : '', not: id, demo }); };
const pkList = () => { const q = norm(pk.q).split(' ').filter(Boolean), used = new Set(workouts().slice(0, 30).flatMap(w => w.ex.map(x => x.ex)));
  const l = allEx().filter(e => e.id !== pk.not && (!pk.m || e.m === pk.m || e.sec.includes(pk.m)) && q.every(w => norm(e.name + ' ' + e.m + ' ' + e.eq).includes(w))).sort((a, b) => (b.m === pk.m) - (a.m === pk.m) || used.has(b.id) - used.has(a.id) || a.name.localeCompare(b.name));
  return l.map(e => { const n = pk.sel.indexOf(e.id), row = `<button class="${pk.demo ? 'g' : 'li'}" data-a="pick" data-v="${e.id}" aria-pressed="${n >= 0}"><div><b>${esc(e.name)}</b><small>${esc(e.m)}, ${esc(e.eq.toLowerCase())}</small></div>${n >= 0 ? `<span class="disc k-pull" style="width:32px;height:32px"></span>` : ''}</button>`; return pk.demo ? `<div class="li pkd">${Demo.has(e) ? `<button data-a="demo" data-v="${e.id}" aria-label="See how to do ${esc(e.name)}">${Demo.html(e)}</button>` : ''}${row}</div>` : row; }).join('') + `<button class="btn t" data-a="newEx">${I('plus')}Create${pk.q ? ` “${esc(pk.q)}”` : ' your own exercise'}</button>`; };
const pkBar = () => { const n = pk.sel.length; return `<div class="row">${n > 1 ? `<button class="btn s" data-a="pickDone" data-v="ss">${I('link')}As superset</button>` : ''}<button class="btn" data-a="pickDone" ${n ? '' : 'disabled'}>${n ? 'Add ' + plural(n, 'exercise') : 'Tap exercises to add'}</button></div>`; };
const pkDraw = () => { $('#plist').innerHTML = pkList(); Demo.play($('#plist')); if (!pk.one) $('#pbar').innerHTML = pkBar(); };
IN.pq = v => { pk.q = v; pkDraw(); };
A.pm = v => { pk.m = v; Sheets.refresh(); };
A.pick = v => { if (pk.one) { const d = pk.done; Sheets.close(); return d([v]); } const i = pk.sel.indexOf(v); i < 0 ? pk.sel.push(v) : pk.sel.splice(i, 1); $('#pq')?.blur(); pkDraw(); };   // put the keyboard away so it does not cover the Add button
/* The demonstration, large. Only offered while building a plan. */
A.demo = id => { const e = exOf(id), on = pk.sel.includes(id); Sheets.open(e.name, () => `${Demo.html(e, 'big')}<p style="margin-top:14px"><b>Works</b> ${esc([e.m, ...e.sec].join(', ').toLowerCase())}. <span class="mute">${esc(e.eq)}</span></p>${Demo.pics(e) ? `<p class="mute sm"><a href="https://repdb.co" target="_blank" rel="noopener">Exercise data by RepDB (repdb.co)</a></p>` : ''}<div class="bar"><button class="btn w" data-a="demoPick" data-v="${id}">${pk.one ? 'Use this exercise' : on ? 'Take off my list' : 'Add to my list'}</button></div>`, { after: b => Demo.play(b) }); };
A.demoPick = id => { Sheets.close(); A.pick(id); };
A.pickDone = v => { const { done, sel } = pk; Sheets.close(); done(sel, v === 'ss'); };
A.newEx = () => { const q = pk.q; Sheets.open('New exercise', () => field('xn', 'Name', q, { text: 1 }) + select('xm', 'Main muscle', [...MUSCLES, 'Other'].map(m => [m, m]), pk.m || 'Chest') + select('xe', 'Equipment', EQUIPMENT.map(m => [m, m]), 'Machine') + select('xt', 'What you record', Object.entries(TYPES).map(([k, t]) => [k, t.label]), 'wr') + '<button class="btn w" data-a="saveEx">Save exercise</button>', { focus: '#xn' }); };
A.saveEx = () => { const name = $('#xn').value.trim(); if (!name) return toast('Give it a name.'); const e = { id: 'x' + uid(), name, m: $('#xm').value, sec: [], eq: $('#xe').value, type: $('#xt').value }; Store.put('e-' + e.id, e); Sheets.close(); A.pick(e.id); };

/* ---------- live workout ---------- */
const saveCur = () => { if (cur?.mode === 'live') { clearTimeout(saveCur.h); saveCur.h = setTimeout(flushCur, 350); } };
const flushCur = () => { clearTimeout(saveCur.h); saveCur.h = null; if (cur?.mode !== 'live') return; const { _t, ...old } = Store.get('active') || {}, { _t: t2, ...now } = cur.w; if (JSON.stringify(old) !== JSON.stringify(now)) Store.put('active', now); };
const newX = (ex, o = {}) => { const last = hist(ex)[0]?.x, n = o.n || last?.sets.filter(s => s.t !== 'w').length || 3; return { ex, rest: o.rest ?? last?.rest ?? settings().rest, reps: o.reps || '', ss: o.ss || '', note: o.note ?? last?.note ?? '', sets: Array.from({ length: n }, () => nset()) }; };
const startW = w => { if (Store.get('active')) { toast('Finish or discard the workout in progress first.'); Sheets.all(); return A.go('workout'); } cur = { mode: 'live', w }; Store.put('active', w); Sheets.all(); A.go('workout'); };
A.start = id => { const r = Store.get('r-' + id); startW({ id: uid(), rid: id, name: r.name, kind: r.kind, start: Date.now(), ex: r.items.map(i => newX(i.ex, i)) }); };
A.startEmpty = () => startW({ id: uid(), name: 'Workout', kind: 'own', start: Date.now(), ex: [] });
A.repeat = id => { const w = Store.get('w-' + id); startW({ id: uid(), name: w.name, kind: w.kind, start: Date.now(), ex: w.ex.map(x => ({ ...clone(x), sets: x.sets.map(s => nset({ t: s.t })) })) }); };
/* What to show in grey: the same set last time, else the set above, else the bottom of the rep range. */
function ghost(x, si, k) {
  const s = x.sets[si], same = a => a.filter(q => (q.t === 'w') === (s.t === 'w')), pos = same(x.sets.slice(0, si)).length;
  if (k === 'r' && x.aim) return x.aim;                                 // a new load brings its own rep goal
  const above = same(x.sets.slice(0, si)).reverse().find(q => q.done && q[k] != null); if (above && k === 'w' && s.t !== 'd') return above[k];
  const last = hist(x.ex).find(h => h.w.id !== cur.w.id && h.w.start < cur.w.start)?.x, l = last && same(last.sets); const v = l && (l[pos] || l[l.length - 1])?.[k]; if (v != null) return v;
  if (above) return above[k]; if (k === 'r') { const m = String(x.reps).match(/\d+/); return m && !/s/.test(x.reps) ? +m[0] : null; } if (k === 's' && /s/.test(x.reps)) return +(String(x.reps).match(/\d+/) || [])[0] || null; return null;
}
const prevText = (x, si, ex) => { const last = hist(x.ex).find(h => h.w.id !== cur.w.id && h.w.start < cur.w.start)?.x; if (!last) return '–'; const s = x.sets[si], same = a => a.filter(q => (q.t === 'w') === (s.t === 'w')), l = same(last.sets)[same(x.sets.slice(0, si)).length]; return l ? vals(l, ex) : '–'; };
const show = (k, v) => v == null ? '' : k === 'w' ? wtIn(v) : k === 's' ? mmss(v) : k === 'd' ? String(+(v / 1000).toFixed(3)) : String(v);
const showD = (k, v, ex) => k === 'd' && ex.type === 'wd' ? (v == null ? '' : String(v)) : show(k, v);
const read = (k, v, ex) => { if (String(v).trim() === '') return null; if (k === 's') return DUR(v); const n = num(v); return n === null ? null : k === 'w' ? fromU(n) : k === 'd' ? (ex.type === 'wd' ? n : n * 1000) : Math.round(n); };
const HEAD = (k, ex) => k === 'w' ? (ex.type === 'bw' ? '+' + U() : ex.type === 'as' ? 'Help ' + U() : U()) : { r: 'Reps', s: 'Time', d: ex.type === 'wd' ? 'Metres' : 'km' }[k];
/* The target after the latest session of this exercise in this rep range. A 5-8 day never sets the weight for a 10-15 day. */
const rangeOf = x => x.reps || (['t', 'wt'].includes(exOf(x.ex).type) ? '30-60s' : '8-12');
function targetFor(id, reps, before = Infinity) {
  const ex = exOf(id), hs = hist(id).filter(h => h.w.start < before && rangeOf(h.x) === reps); if (!hs.length) return null;
  const o = { planned: hs[0].x.n || 0, lb: U() === 'lb' }, prev = hs[1] && nextTarget(hs[1].x.sets, reps, ex, o), t = nextTarget(hs[0].x.sets, reps, ex, o); if (!t) return null;
  const again = prev && prev.why === 'low' && (ex.type === 'as' ? prev.from >= t.from : prev.from <= t.from);
  return { ...(again ? nextTarget(hs[0].x.sets, reps, ex, { ...o, missedBefore: true }) : t), wid: hs[0].w.id };
}
/* The same decision in words: what to do, and why. */
function targetText(t, ex) {
  const n = t.secs ? 'seconds' : 'reps', rg = t.lo === t.hi ? `${t.hi} ${n}` : `${t.lo} to ${t.hi} ${n}`, load = w => ex.type === 'bw' ? (w ? '+' + wt(w) : 'bodyweight') : ex.type === 'as' ? (w ? wt(w) + ' help' : 'no help') : wt(w);
  const what = t.w === null ? (t.act === 'up' ? `${t.hi + t.more} ${n}` : rg) : load(t.w), was = t.w === null ? '' : ` from ${load(t.from)}`;
  const why = { top: `You reached ${t.hi} ${n} on every set.`, short: 'You did fewer sets than planned. Get them all done first.', noHelp: 'You no longer need help. Move on to the unassisted version.', in: t.lo === t.hi ? 'Not every set got there yet.' : `You are in the range. Go up once every set reaches ${t.hi}.`, low: `Some sets fell under ${t.lo} ${n}. Give it one more go.`, far: `Well under ${t.lo} ${n}, so rebuild from a lighter load.`, twice: `Under ${t.lo} ${n} two sessions running, so rebuild from a lighter load.` }[t.why];
  return { verb: { up: ex.type === 'as' ? 'Less help' : 'Go up', same: 'Repeat', down: ex.type === 'as' ? 'More help' : 'Drop back' }[t.act], what, was: t.act === 'same' ? '' : was, why };
}
function exBlock(x, i, w, nxt) {
  const ex = exOf(x.ex), F = TYPES[ex.type].f, one = F.length < 2 ? ' one' : ''; let n = 0;
  const tg = cur.mode === 'live' && x.sets.every(s => !s.done && s.w == null) && targetFor(x.ex, rangeOf(x)), tt = tg && targetText(tg, ex);
  return `<div class="wex" id="x${i}"><div class="hd"><button class="g" data-a="exInfo" data-v="${x.ex}">${esc(ex.name)}</button><button class="ib" data-a="exMenu" data-v="${i}" aria-label="Options for ${esc(ex.name)}">${I('more')}</button></div>
  <p class="mute sm">${[x.reps && 'Aim for ' + esc(x.reps) + (/s/.test(x.reps) ? '' : ' reps'), x.rest ? mmss(x.rest) + ' rest' : 'No rest timer'].filter(Boolean).join('. ')}</p>${x.note ? `<p class="sm">${esc(x.note)}</p>` : ''}
  ${tg ? tg.act === 'same' || tg.w === null ? `<p class="sm"><b>${tt.verb}: ${esc(tt.what)}.</b> ${esc(tt.why)}</p>` : `<div class="hint"><span><b>${tt.verb} to ${esc(tt.what)}.</b> ${esc(tt.why)}</span><button data-a="bump" data-v="${i}" data-w="${tg.w}" data-r="${tg.act === 'up' ? tg.lo : tg.hi}">Use it</button></div>` : ''}
  <div class="set h${one}"><span>Set</span><span>Last time</span>${F.map(k => `<span>${HEAD(k, ex)}</span>`).join('')}<span></span></div>
  ${x.sets.map((s, j) => { if (s.t !== 'w') n++; return `<div class="set${one}${s.done ? ' done' : ''}${nxt && nxt[0] === i && nxt[1] === j ? ' nxt' : ''}" id="s${i}-${j}"><button class="n ${s.t}" data-a="setMenu" data-v="${i}" data-s="${j}" aria-label="Set ${j + 1} options">${s.t === 'n' ? n : { w: 'W', d: 'D', f: 'F' }[s.t]}</button><button class="pv" data-a="usePrev" data-v="${i}" data-s="${j}" aria-label="Copy last time">${esc(prevText(x, j, ex))}</button>${F.map(k => `<input id="i${i}-${j}-${k}" ${k === 's' ? 'inputmode="text"' : 'inputmode="decimal"'} autocomplete="off" aria-label="${HEAD(k, ex)}, set ${j + 1}" data-i="set:${i}:${j}:${k}" value="${esc(showD(k, s[k], ex))}" placeholder="${esc(showD(k, ghost(x, j, k), ex))}">`).join('')}<button class="ok" data-a="tick" data-v="${i}" data-s="${j}" aria-pressed="${s.done}" aria-label="Set ${j + 1} done">${I('check')}</button></div>`; }).join('')}
  <button class="btn t" data-a="addSet" data-v="${i}">${I('plus')}Add set</button></div>`;
}
/* Next unticked set: carry on from where you are, then wrap round to anything skipped. */
const nextUp = (w, at = cur?.at || 0) => { const g0 = w.ex[at]?.ss; let st = Math.min(at, w.ex.length - 1); while (g0 && w.ex[st - 1]?.ss === g0) st--; for (let n = 0; n < w.ex.length; n++) { const i = (st + n) % w.ex.length; const g = w.ex[i].ss, m = g ? w.ex.map((x, j) => j).filter(j => w.ex[j].ss === g) : [i]; if (m[0] !== i) continue; const max = Math.max(...m.map(j => w.ex[j].sets.length)); for (let s = 0; s < max; s++) for (const j of m) if (w.ex[j].sets[s] && !w.ex[j].sets[s].done) return [j, s]; } return null; };
const workoutView = () => {
  const w = cur.w, live = cur.mode === 'live', nxt = live && nextUp(w), out = [];
  for (let i = 0; i < w.ex.length;) { const g = w.ex[i].ss; let j = i + 1; if (g) while (j < w.ex.length && w.ex[j].ss === g) j++; const b = w.ex.slice(i, j).map((x, k) => exBlock(x, i + k, w, nxt)).join(''); out.push(j - i > 1 ? `<div class="ss"><span class="sst">${I('link')}${j - i > 2 ? 'Giant set' : 'Superset'}</span>${b}</div>` : b); i = j; }
  return `<header class="top${live ? ' stick' : ''}"><button class="ib" data-a="go" data-v="${live ? 'train' : 'history'}" aria-label="Back">${I('left')}</button><h1 style="font-size:22px"><button data-a="renameW">${esc(w.name)}</button></h1>${live ? `<b class="elapsed"></b><button class="ib tb" data-a="tools" aria-label="Set a timer">${I('clock')}</button>` : ''}<button class="btn" data-a="finish">${live ? 'Finish' : 'Save'}</button></header>
  ${live ? '' : `<div class="g2">${`<label class="fld"><span>Started</span><input type="datetime-local" id="wst" data-i="wStart" value="${dkey(w.start)}T${pad2(new Date(w.start).getHours())}:${pad2(new Date(w.start).getMinutes())}"></label>`}${field('wmin', 'Minutes', Math.round(((w.end || w.start) - w.start) / 60000), { i: 'wMin' })}</div>`}
  ${out.join('') || '<div class="sec stack"><h2>What are you training?</h2><p class="mute">Add one exercise, or tick a few and add them as a superset.</p></div>'}
  <div class="stack sec"><button class="btn s w" data-a="addEx">${I('plus')}Add exercises</button><label class="fld"><span>Workout notes</span><textarea id="wnote" data-i="wNote">${esc(w.note || '')}</textarea></label>${live ? '<button class="btn t" data-a="discard" style="color:var(--red)">Discard workout</button>' : ''}</div>`;
};
VIEW.workout = () => { if (cur?.mode !== 'live') { const w = Store.get('active'); if (!w) { cur = null; location.hash = 'train'; return ''; } cur = { mode: 'live', w: clone(w) }; } Wake.on(); return workoutView(); };
VIEW.edit = () => { if (cur?.mode !== 'edit') { location.hash = 'history'; return ''; } return workoutView(); };
IN.set = (v, el, i, j, k) => { const x = cur.w.ex[i]; x.sets[j][k] = read(k, v, exOf(x.ex)); saveCur(); };
IN.wNote = v => { cur.w.note = v; saveCur(); };
IN.wStart = v => { const t = new Date(v).getTime(); if (t) { const len = (cur.w.end || cur.w.start) - cur.w.start; cur.w.start = t; cur.w.end = t + len; } };
IN.wMin = v => { cur.w.end = cur.w.start + Math.max(0, num(v) || 0) * 60000; };
A.tick = (v, d) => {
  const i = +v, j = +d.s, x = cur.w.ex[i], s = x.sets[j], ex = exOf(x.ex), F = TYPES[ex.type].f;
  if (s.done) { s.done = false; flushCur(); return render(); }
  for (const k of F) if (s[k] == null) s[k] = ghost(x, j, k);
  const need = F.filter(k => k !== 'w' && s[k] == null); if (need.length && need.length === F.filter(k => k !== 'w').length) { $(`#i${i}-${j}-${need[0]}`)?.focus(); return toast(need[0] === 'r' ? 'Enter your reps first.' : need[0] === 's' ? 'Enter your time first.' : 'Enter your distance first.'); }
  if (ex.type === 'wr' && s.w == null) s.w = 0;
  s.done = true; cur.at = i; const rec = s.t !== 'w' && isRecord(ex, s, cur.w.start); if (rec) s.pr = true;
  if (cur.mode === 'live') {
    const a = afterSet(cur.w.ex, i, j), more = nextUp(cur.w);
    if (a.rest && more && s.t !== 'w') Timer.rest(x.rest, 'Next: ' + exOf(cur.w.ex[more[0]].ex).name);
    flushCur(); render();
    if (more && more[0] !== i) $(`#s${more[0]}-${more[1]}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (rec) toast(`New record: ${vals(s, ex)}`); else if (!more) toast('That is every set. Press Finish when you are ready.');
  } else render();
};
A.usePrev = (v, d) => { const x = cur.w.ex[+v], s = x.sets[+d.s]; for (const k of TYPES[exOf(x.ex).type].f) { const last = ghost(x, +d.s, k); if (last != null) s[k] = last; } flushCur(); render(); };
A.bump = (v, d) => { cur.w.ex[+v].aim = +d.r; cur.w.ex[+v].sets.forEach(s => { if (s.t !== 'w') s.w = +d.w; }); flushCur(); render(); };
A.addSet = v => { const x = cur.w.ex[+v]; x.sets.push(nset(cur.mode === 'edit' ? { ...x.sets[x.sets.length - 1], done: true } : {})); flushCur(); render(); };
A.addEx = () => pickEx((ids, ss) => { const g = ss ? uid() : ''; cur.w.ex.push(...ids.map(id => newX(id, { ss: g }))); flushCur(); render(); $(`#x${cur.w.ex.length - ids.length}`)?.scrollIntoView({ block: 'start' }); });
A.setMenu = (v, d) => { const x = cur.w.ex[+v], s = x.sets[+d.s]; Sheets.open(`Set ${+d.s + 1}`, () => `<h3>Type of set</h3>` + [['n', 'Working set'], ['w', 'Warm-up', 'left out of records and volume'], ['d', 'Drop set', 'straight on, with less weight'], ['f', 'To failure']].map(([t, l, h]) => `<button class="li" data-a="setType" data-v="${v}" data-s="${d.s}" data-t="${t}"><div><b>${l}</b>${h ? `<small>${h}</small>` : ''}</div>${s.t === t ? I('check') : ''}</button>`).join('') + `<h3>How hard was it? (RPE)</h3>${chips('setRpe', [['', 'Not set'], ...[6, 7, 8, 9, 10].map(n => [n, n])], s.rpe || '').replace(/data-a="setRpe"/g, `data-a="setRpe" data-e="${v}" data-s="${d.s}"`)}<button class="btn s w" data-a="delSet" data-v="${v}" data-s="${d.s}">${I('trash')}Delete set</button>`); };
A.setType = (v, d) => { cur.w.ex[+v].sets[+d.s].t = d.t; flushCur(); Sheets.close(); render(); };
A.setRpe = (v, d) => { cur.w.ex[+d.e].sets[+d.s].rpe = v ? +v : null; flushCur(); Sheets.refresh(); };
A.delSet = (v, d) => { Sheets.close(); dropSet(+v, +d.s); };
/* Removes a set (and the exercise with its last set). Undo puts it back where it was without touching anything entered since. */
function dropSet(i, j) {
  const w = cur.w, x = w.ex[i], s = x?.sets[j]; if (!s) return; const last = x.sets.length === 1, links = w.ex.map(e => [e, e.ss]);
  x.sets.splice(j, 1); if (last) { w.ex.splice(i, 1); tidy(w.ex); } flushCur(); render();
  toast(last ? `${exOf(x.ex).name} removed.` : 'Set deleted.', () => {
    if (cur?.w !== w) return; x.sets.splice(j, 0, s); if (last) { w.ex.splice(i, 0, x); for (const [e, g] of links) e.ss = g; tidy(w.ex); } flushCur(); render();
  });
}
/* Swipe a set, or a .swp row such as a shopping list item, left to delete it. Up and down still scrolls, and a short swipe springs back. */
{
  let g = null; const off = () => { const { el } = g; g = null; el.classList.remove('sw', 'go'); el.style.removeProperty('--sx'); };
  document.addEventListener('pointerdown', e => { if (g) { if (g.on) off(); g = null; return; } const el = e.target.closest?.('.set[id],.swp'); if (el && (cur || el.matches('.swp')) && e.button === 0) g = { el, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, d: 0, on: false }; });
  document.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return; const dx = g.x - e.clientX, dy = Math.abs(e.clientY - g.y);
    if (!g.on) { if (dy > 10 && dy > Math.abs(dx) || dx < -10) { g = null; return; } if (dx < 10 || dx < dy * 1.3) return; g.on = true; g.x -= 10; g.el.classList.add('sw'); getSelection()?.removeAllRanges(); }
    g.d = Math.max(0, g.x - e.clientX); g.go = g.d > g.el.offsetWidth * .36; g.el.style.setProperty('--sx', g.d + 'px'); g.el.classList.toggle('go', g.go);
  });
  document.addEventListener('pointerup', e => {
    if (!g || e.pointerId !== g.id) return; if (!g.on) { g = null; return; }
    const { el, d, t, go } = g, fling = d > 60 && d / (e.timeStamp - t) > .7, stop = c => { c.preventDefault(); c.stopPropagation(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, { capture: true }), 50);
    if (!go && !fling) return off(); if (el.matches('.swp')) { g = null; return slDrop(el.dataset.id); } const [, i, j] = el.id.match(/^s(\d+)-(\d+)$/); g = null; document.activeElement?.blur?.(); dropSet(+i, +j);
  });
  document.addEventListener('pointercancel', () => { if (g?.on) off(); g = null; });
}
A.exMenu = v => { const i = +v, w = cur.w, x = w.ex[i], ex = exOf(x.ex), b = (a, l, ic) => `<button class="li" data-a="${a}" data-v="${i}">${I(ic)}<div><b>${l}</b></div></button>`;
  Sheets.open(ex.name, () => (x.ss ? b('ssOut', 'Take out of superset', 'link') : '') + b('ssWith', x.ss ? 'Add another to this superset' : 'Superset with…', 'link') + (ex.type === 'wr' ? b('warm', 'Add warm-up sets', 'progress') : '') + b('swapEx', 'Replace exercise', 'swap') + `<div class="g2">${field('xrest', 'Rest (seconds)', x.rest, { i: 'xRest:' + i })}${field('xreps', 'Rep target', x.reps, { text: 1, ph: '8-12', i: 'xReps:' + i })}</div>${field('xnote', 'Note, shown next time too', x.note, { text: 1, ph: 'Seat on 4, narrow grip', i: 'xNote:' + i })}<div class="row"><button class="btn s" data-a="xMove" data-v="${i}" data-d="-1">${I('up')}Up</button><button class="btn s" data-a="xMove" data-v="${i}" data-d="1">${I('down')}Down</button><button class="btn s" data-a="xDel" data-v="${i}">${I('trash')}Remove</button></div>`, { onclose: () => { flushCur(); setTimeout(render); } }); };
IN.xRest = (v, el, i) => { const n = Math.max(0, Math.round(num(v) || 0)), g = cur.w.ex[i].ss; cur.w.ex.forEach((x, j) => { if (j === +i || (g && x.ss === g)) x.rest = n; }); };
IN.xReps = (v, el, i) => cur.w.ex[i].reps = v; IN.xNote = (v, el, i) => cur.w.ex[i].note = v;
/* Moving an exercise carries its whole superset past the neighbouring block. */
A.xMove = (v, d) => { const a = cur.w.ex, i = +v, dir = +d.d, j = i + dir; if (a[j] && a[i].ss && a[j].ss === a[i].ss) move(a, i, dir); else { let s = i, e = i; if (a[i].ss) { while (a[s - 1]?.ss === a[i].ss) s--; while (a[e + 1]?.ss === a[i].ss) e++; } const blk = a.splice(s, e - s + 1); let at = dir < 0 ? s - 1 : s; const n = a[at]; if (n) { if (n.ss) while (a[at + dir]?.ss === n.ss) at += dir; if (dir > 0) at++; } else at = Math.max(0, Math.min(at, a.length)); a.splice(at, 0, ...blk); } Sheets.close(); render(); };
A.xDel = v => { const w = cur.w, x = w.ex.splice(+v, 1)[0]; tidy(w.ex); Sheets.close(); render(); toast('Exercise removed.', () => { x.ss = ''; w.ex.splice(+v, 0, x); tidy(w.ex); flushCur(); render(); }); };
A.swapEx = v => { const w = cur.w, x = w.ex[+v]; Sheets.close(); pickSwap(x.ex, id => { const y = newX(id, { n: x.sets.filter(s => s.t !== 'w').length || 1, reps: x.reps, rest: x.rest, ss: x.ss, note: '' }); w.ex[w.ex.indexOf(x)] = y; flushCur(); render(); toast(`${exOf(x.ex).name} replaced. Reps and rest kept.`, () => { const i = w.ex.indexOf(y); if (cur?.w !== w || i < 0) return; w.ex[i] = { ...x, ss: y.ss }; flushCur(); render(); }); }); };
A.ssOut = v => { const a = cur.w.ex, x = a[+v], g = x.ss; let e = +v; while (a[e + 1]?.ss === g) e++; x.ss = ''; a.splice(+v, 1); a.splice(e, 0, x); tidy(a); Sheets.close(); render(); };
A.ssWith = v => { const i = +v, a = cur.w.ex, x = a[i]; Sheets.close(); Sheets.open('Superset ' + exOf(x.ex).name + ' with', () => a.map((y, j) => j === i || (x.ss && y.ss === x.ss) ? '' : `<button class="li" data-a="ssJoin" data-v="${i}" data-j="${j}"><div><b>${esc(exOf(y.ex).name)}</b><small>${plural(y.sets.length, 'set')}</small></div>${I('link')}</button>`).join('') + `<button class="btn w" data-a="ssNew" data-v="${i}">${I('plus')}A new exercise</button><p class="mute sm">You go straight from one to the other. The rest timer starts after the last exercise in each round.</p>`); };
function ssAdd(x, y) { const a = cur.w.ex, g = x.ss || uid(); x.ss = g; const at = a.indexOf(y); if (at >= 0) a.splice(at, 1); y.ss = g; let e = a.indexOf(x); while (a[e + 1]?.ss === g) e++; a.splice(e + 1, 0, y); tidy(a); flushCur(); render(); }
A.ssJoin = (v, d) => { const x = cur.w.ex[+v], y = cur.w.ex[+d.j]; Sheets.close(); ssAdd(x, y); };
A.ssNew = v => { const x = cur.w.ex[+v]; Sheets.close(); pickEx(([id]) => ssAdd(x, newX(id, { n: x.sets.length })), true); };
A.warm = v => { const x = cur.w.ex[+v], j = x.sets.findIndex(s => s.t !== 'w'), top = x.sets[j]?.w ?? ghost(x, j, 'w'); if (!top) { Sheets.close(); return toast('Enter your working weight first.'); } const inc = U() === 'lb' ? 5 / KG_LB : 2.5; x.sets = [...warmups(top, inc).map(s => nset({ t: 'w', w: Math.round(s.w * 1000) / 1000, r: s.r })), ...x.sets.filter(s => s.t !== 'w')]; Sheets.close(); render(); };
A.renameW = () => { Sheets.open('Workout name', () => field('wn', 'Name', cur.w.name, { text: 1 }) + select('wk', 'Colour', Object.entries(KIND), workKind(cur.w)) + '<button class="btn w" data-a="renameOk">Save</button>', { focus: '#wn' }); };
A.renameOk = () => { cur.w.name = $('#wn').value.trim() || 'Workout'; cur.w.kind = $('#wk').value; flushCur(); Sheets.close(); render(); };
A.discard = () => ask('Discard this workout?', 'The sets you have logged in it will be lost.', 'Discard', () => { clearTimeout(saveCur.h); cur = null; Store.del('active'); Timer.stop(); Wake.off(); A.go('train'); });
A.finish = () => {
  const w = cur.w, done = w.ex.reduce((a, x) => a + x.sets.filter(s => s.done).length, 0), left = w.ex.reduce((a, x) => a + x.sets.filter(s => !s.done).length, 0);
  if (!done) return toast('Tick off at least one set first.');
  if (left && cur.mode === 'live') return ask('Finish now?', `${plural(left, 'set')} not ticked. Those will be left out.`, 'Finish', saveWorkout, '');
  saveWorkout();
};
function saveWorkout() {
  const { w, mode } = cur; clearTimeout(saveCur.h); if (mode === 'live') w.skip = w.ex.filter(x => !x.sets.some(s => s.done)).map(x => x.ex); else delete w.coach;
  w.ex = w.ex.map(x => ({ ...x, ...(mode === 'live' ? { n: x.sets.filter(s => s.t !== 'w' && s.t !== 'd').length } : {}), sets: x.sets.filter(s => s.done) })).filter(x => x.sets.length); tidy(w.ex);
  if (mode === 'live') { w.end = Date.now(); const p = Store.get('program'), at = p ? p.rids.indexOf(w.rid) : -1; if (at >= 0) Store.put('program', { ...p, next: (at + 1) % p.rids.length }); Store.put('w-' + w.id, w); Store.del('active'); Timer.stop(); Wake.off(); } else Store.put('w-' + w.id, w);
  dirtyHist(); cur = null; nav('history', () => { if (mode !== 'live') return toast('Workout updated.'); A.workout(w.id); if (settings().review) review(w.id); });
}

/* ---------- history ---------- */
let calM = null;
VIEW.history = () => {
  const all = workouts(), m = calM || dkey().slice(0, 7), [y, mo] = m.split('-').map(Number), first = `${m}-01`, lead = (dparse(first).getDay() + 6) % 7, days = new Date(y, mo, 0).getDate(), by = {};
  for (const w of all) { const d = dkey(w.start); if (d.startsWith(m)) by[d] ||= w; }
  const list = all.filter(w => dkey(w.start).slice(0, 7) <= m).slice(0, 40);
  return topBar('History') + `<div class="row"><button class="ib" data-a="calMove" data-v="-1" aria-label="Previous month">${I('left')}</button><h2 style="flex:1;text-align:center">${dfmt(first, { month: 'long', year: 'numeric' })}</h2><button class="ib" data-a="calMove" data-v="1" aria-label="Next month">${I('right')}</button></div>
  <div class="cal">${[...'MTWTFSS'].map(d => `<span>${d}</span>`).join('')}${'<b></b>'.repeat(lead)}${Array.from({ length: days }, (_, i) => { const d = `${m}-${pad2(i + 1)}`, w = by[d], now = d === dkey() ? ' now' : ''; return w ? `<button class="k-${workKind(w)}${now}" data-a="workout" data-v="${w.id}" aria-label="${esc(w.name)}, ${dfmt(d)}">${i + 1}</button>` : `<i class="${now}">${i + 1}</i>`; }).join('')}</div>
  <section class="sec">${list.map(w => { const s = wStats(w); return `<button class="li" data-a="workout" data-v="${w.id}"><span class="disc k-${workKind(w)}"></span><div><b>${esc(w.name)}</b><small>${dfmt(dkey(w.start), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}. ${plural(s.sets, 'set')}${s.sec > 60 ? ', ' + durText(s.sec) : ''}</small></div><span class="num">${s.vol ? fmt(toU(s.vol)) + ' ' + U() : ''}</span></button>`; }).join('') || `<h2>No workouts yet</h2><p class="mute" style="margin:8px 0 14px">Finished sessions show up here. You can also bring in a CSV from RepCount, Strong or Hevy.</p><button class="btn" data-a="importer">Import workouts</button>`}</section>`;
};
A.calMove = v => { const [y, m] = (calM || dkey().slice(0, 7)).split('-').map(Number); calM = dkey(new Date(y, m - 1 + +v, 1)).slice(0, 7); render(); };
A.workout = id => { const g = () => Store.get('w-' + id); if (!g()) return; Sheets.open(g().name, () => { const w = g(); if (!w) return ''; const s = wStats(w), pr = w.ex.reduce((a, x) => a + x.sets.filter(q => q.pr).length, 0);
  return `<p class="mute">${dfmt(dkey(w.start), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><div class="stats"><div><b>${s.sec > 60 ? mmss(s.sec) : '–'}</b><span>Duration</span></div><div><b>${s.sets}</b><span>Sets</span></div><div><b>${fmt(toU(s.vol))}</b><span>Volume (${U()})</span></div><div><b>${pr}</b><span>Records</span></div></div>${w.note ? `<p>${esc(w.note)}</p>` : ''}${reviewHTML(w)}
  ${w.ex.map(x => { const ex = exOf(x.ex); let n = 0; return `<div><h3>${esc(ex.name)}${x.ss ? ' <span class="mute sm">in a superset</span>' : ''}</h3><table>${x.sets.map(q => `<tr><td>${q.t === 'w' ? 'Warm-up' : (n++, q.t === 'd' ? 'Drop set' : q.t === 'f' ? n + ' (failure)' : n)}</td><td>${esc(vals(q, ex))}${q.rpe ? ` at RPE ${esc(q.rpe)}` : ''}</td><td>${q.pr ? '<b>Record</b>' : ''}</td></tr>`).join('')}</table></div>`; }).join('')}
  <div class="row wrap"><button class="btn" data-a="repeat" data-v="${id}">Do it again</button><button class="btn s" data-a="editW" data-v="${id}">Edit</button></div><div class="row wrap"><button class="btn s" data-a="toRoutine" data-v="${id}">Save as routine</button><button class="btn s" data-a="delW" data-v="${id}">Delete</button></div>`; }, { tall: true }); };
A.editW = id => { if (Store.get('active')) flushCur(); cur = { mode: 'edit', w: clone(Store.get('w-' + id)) }; Sheets.all(); A.go('edit'); };
A.delW = id => { const w = Store.get('w-' + id); Store.del('w-' + id); dirtyHist(); Sheets.all(); render(); toast('Workout deleted.', () => { Store.put('w-' + id, w); dirtyHist(); render(); }); };
A.toRoutine = id => { const w = Store.get('w-' + id); Sheets.all(); editRoutine({ id: uid(), o: Date.now(), name: w.name, kind: workKind(w), items: w.ex.map(x => ({ ex: x.ex, n: x.sets.filter(s => s.t !== 'w').length || 1, reps: x.reps || '8-12', rest: x.rest ?? 90, ss: x.ss })) }); };

/* ---------- progress ---------- */
let pt = 'overview';
VIEW.progress = () => topBar('Progress') + chips('pTab', [['overview', 'Overview'], ['lifts', 'Exercises'], ['body', 'Body weight']], pt) + `<div class="stack" style="margin-top:20px">${{ overview: pOverview, lifts: pLifts, body: pBody }[pt]()}</div>`;
A.pTab = v => { pt = v; render(); };
function muscleSets(ws) { const o = {}; for (const w of ws) for (const x of w.ex) { const ex = exOf(x.ex), n = x.sets.filter(counted).length; if (ex.m === 'Cardio') continue; o[ex.m] = (o[ex.m] || 0) + n; for (const m of ex.sec) if (m !== 'Cardio') o[m] = (o[m] || 0) + n / 2; } return o; }
function pOverview() {
  const all = workouts(); if (!all.length) return '<h2>Your progress starts with one workout</h2><p class="mute">Weekly sets per muscle, volume and training time will appear here.</p><button class="btn" data-a="go" data-v="train">Go to training</button>';
  const ws = weekStart(dkey()), W = Array.from({ length: 12 }, (_, i) => addDays(ws, -7 * (11 - i))), g = Object.fromEntries(W.map(w => [w, []])); for (const w of all) g[weekStart(dkey(w.start))]?.push(w);
  const st = l => l.reduce((a, w) => { const s = wStats(w); a.sets += s.sets; a.vol += s.vol; a.sec += s.sec; return a; }, { sets: 0, vol: 0, sec: 0 }), now = st(g[ws]);
  const ago = Date.now() - 7 * 864e5, mus = muscleSets(all.filter(w => w.start > ago)), list = MUSCLES.filter(m => m !== 'Cardio' && m !== 'Adductors' && m !== 'Forearms'), max = Math.max(20, ...Object.values(mus));
  return `<h2>This week</h2><div class="stats"><div><b>${g[ws].length}</b><span>Workouts</span></div><div><b>${now.sets}</b><span>Sets</span></div><div><b>${fmt(toU(now.vol))}</b><span>Volume (${U()})</span></div><div><b>${durText(now.sec)}</b><span>Training time</span></div></div>
  <section class="sec"><h2>Sets per muscle, last 7 days</h2><p class="mute sm" style="margin-bottom:10px">Around 10 to 20 hard sets a week suits most people building muscle. Helping muscles count as half a set.</p>${list.map(m => `<div class="hb"><span>${m}</span><div class="tr"><i style="width:${(mus[m] || 0) / max * 100}%"></i></div><b>${fmt(mus[m] || 0, 1)}</b></div>`).join('')}</section>
  <section class="sec stack">${chart({ title: 'Workouts per week', kind: 'bar', pts: W.map(w => ({ x: w, y: g[w].length })), fmt: v => fmt(v, 1), h: 160 })}${chart({ title: `Volume per week (${U()})`, kind: 'bar', pts: W.map(w => ({ x: w, y: toU(st(g[w]).vol) })), fmt: v => fmt(v), h: 180 })}</section>`;
}
function pLifts() { const seen = {}; for (const w of workouts()) for (const x of w.ex) { const s = seen[x.ex] ||= { n: 0, last: w.start }; s.n++; } const l = Object.entries(seen).sort((a, b) => b[1].n - a[1].n);
  return l.map(([id, s]) => { const ex = exOf(id), b = best(id); return `<button class="li" data-a="exInfo" data-v="${id}"><div><b>${esc(ex.name)}</b><small>${s.n === 1 ? 'Once' : s.n + ' times'}, last ${dfmt(dkey(s.last), { day: 'numeric', month: 'short' })}</small></div><span class="num">${b.e ? wt(b.e) + '<small>est. 1RM</small>' : b.r ? b.r + ' reps' : b.s ? mmss(b.s) : ''}</span></button>`; }).join('') || '<h2>No lifts logged yet</h2><p class="mute">Each exercise gets its own charts and record table.</p>'; }
let xm = 'e', xr = 'all';
A.exInfo = id => { if (!TYPES[exOf(id).type].f.includes('w')) xm = 'top'; else xm = 'e'; Sheets.open(exOf(id).name, () => {
  const ex = exOf(id), H = hist(id), b = bodyKg(), F = TYPES[ex.type].f;
  const M = ex.type === 'wr' ? { e: 'Est. 1RM', w: 'Heaviest', v: 'Volume', n: 'Sets', r: 'Reps' } : ex.type === 'bw' ? { top: 'Most reps', w: 'Added weight', v: 'Volume', n: 'Sets' } : { top: F.includes('s') && !F.includes('d') ? 'Longest' : F.includes('d') ? 'Furthest' : 'Most reps', n: 'Sets' }; if (!M[xm]) xm = Object.keys(M)[0];
  const val = x => { const s = x.sets.filter(counted), mx = f => Math.max(0, ...s.map(f)); return { e: () => toU(mx(q => e1rm(q.w, q.r))), w: () => toU(mx(q => q.w || 0)), v: () => toU(s.reduce((a, q) => a + setVol(q, ex.type, b), 0)), n: () => s.length, r: () => s.reduce((a, q) => a + (q.r || 0), 0), top: () => mx(q => F.includes('d') ? q.d || 0 : F.includes('s') ? q.s || 0 : q.r || 0) }[xm](); };
  const from = xr === 'all' ? 0 : Date.now() - xr * 864e5, day = {}; for (const h of H) if (h.w.start >= from) { const d = dkey(h.w.start); day[d] = Math.max(day[d] || 0, val(h.x)); } const pts = Object.keys(day).sort().map(d => ({ x: d, y: day[d] })).filter(p => p.y);
  const f = xm === 'top' && F.includes('s') && !F.includes('d') ? mmss : xm === 'top' && F.includes('d') ? v => fmt(v) + ' m' : v => fmt(v, ['e', 'w'].includes(xm) ? 1 : 0);
  const rec = {}; if (ex.type === 'wr') for (const h of H) for (const s of h.x.sets) if (counted(s) && s.r <= 15 && s.w && s.r && (!rec[s.r] || s.w > rec[s.r].w)) rec[s.r] = { w: s.w, d: h.w.start };
  return `<p class="mute">${esc([ex.m, ...ex.sec].join(', '))}. ${esc(ex.eq)}.</p>` + (H.length ? `${chips('xm', Object.entries(M), xm)}${chart({ title: M[xm] + (['e', 'w', 'v'].includes(xm) ? ` (${U()})` : ''), pts, fmt: f, time: true })}${chips('xr', [[90, '3 months'], [365, '1 year'], ['all', 'All']], xr)}
  ${Object.keys(rec).length ? `<div><h3>Records by reps</h3><table><tr><th>Reps</th><th>Best weight</th><th>Date</th></tr>${Object.entries(rec).map(([r, x]) => `<tr><td>${r}</td><td><b>${wt(x.w)}</b></td><td>${dfmt(dkey(x.d), { day: 'numeric', month: 'short', year: '2-digit' })}</td></tr>`).join('')}</table></div>` : ''}
  <div><h3>History</h3>${H.slice(0, 20).map(h => `<button class="li" data-a="workout" data-v="${h.w.id}"><div><b>${dfmt(dkey(h.w.start))}</b><small>${esc(h.x.sets.filter(s => s.t !== 'w').map(s => vals(s, ex)).join(', '))}</small></div></button>`).join('')}</div>` : '<p>Log this exercise once and its charts, records and history will show here.</p>'); }, { tall: true }); };
A.xm = v => { xm = v; Sheets.refresh(); }; A.xr = v => { xr = v; Sheets.refresh(); };
function pBody() {
  const t = trend(weights()), l = t[t.length - 1], wk = t.filter(p => dayDiff(p.d, dkey()) >= 7).pop();
  return `<div class="row"><div style="flex:1">${field('bw', `Weight today (${U()})`, weights()[dkey()] ? wtIn(weights()[dkey()]) : '', { ph: l ? wtIn(l.w) : '' })}</div><button class="btn" style="flex:none;align-self:flex-end" data-a="saveBw">Save</button></div>
  ${l ? `<div class="stats"><div><b>${fmt(toU(l.t), 1)}</b><span>Trend (${U()})</span></div>${wk ? `<div><b>${(l.t - wk.t > 0 ? '+' : '') + fmt(toU(l.t - wk.t), 1)}</b><span>Since ${dfmt(wk.d, { day: 'numeric', month: 'short' })}</span></div>` : ''}</div>${chart({ title: `Body weight (${U()})`, pts: t.slice(-180).map(p => ({ x: p.d, y: toU(p.w), t: toU(p.t) })), fmt: v => fmt(v, 1), time: true, h: 220 })}<p class="mute sm">Dots are weigh-ins, the line is the smoothed trend. Your calorie plan follows the trend.</p><div>${t.slice(-10).reverse().map(p => `<div class="li"><div>${dfmt(p.d)}</div><span class="num">${wt(p.w)}</span><button class="ib" data-a="delBw" data-v="${p.d}" aria-label="Delete weight for ${dfmt(p.d)}">${I('trash')}</button></div>`).join('')}</div>` : '<p class="mute">Weigh in a few mornings a week. Your calorie plan adjusts as the trend moves.</p>'}`;
}
A.saveBw = () => { const v = num($('#bw').value), kg = v && fromU(v); if (!kg || kg < 25 || kg > 350) return toast('Enter your weight in ' + U() + '.'); const old = plan()?.kcal; setWeight(dkey(), kg); const now = plan()?.kcal; render(); toast(old && now !== old ? `Saved. Your target is now ${fmt(now)} kcal.` : 'Weight saved.'); };
A.delBw = d => { const k = weights()[d]; setWeight(d, null); render(); toast('Weight deleted.', () => { setWeight(d, k); render(); }); };

/* ---------- timer and plate tools ---------- */
let toolW = null; const lastT = () => +Local.get('tally-own-time') || settings().rest || 90;   // your last own time, else the usual rest
A.tools = () => { const nx = cur?.mode === 'live' && nextUp(cur.w); toolW = nx ? cur.w.ex[nx[0]].sets[nx[1]].w ?? ghost(cur.w.ex[nx[0]], nx[1], 'w') : null; Sheets.open('Timer and plates', () => `<h3>Your own time</h3><div class="tset"><label><input id="tmin" inputmode="numeric" maxlength="2" autocomplete="off" value="${Math.floor(lastT() / 60)}"><span>min</span></label><b>:</b><label><input id="tsec" inputmode="numeric" maxlength="2" autocomplete="off" value="${pad2(lastT() % 60)}"><span>sec</span></label><button class="btn" data-a="tCustom">Start</button></div><h3>Quick start</h3><div class="g3">${[30, 60, 90, 120, 180, 300].map(s => `<button class="btn s" data-a="tRest" data-v="${s}">${mmss(s)}</button>`).join('')}</div><button class="btn s w" data-a="tWatch">Start stopwatch</button><h3>Plate calculator</h3><div class="g2">${field('plw', `Total (${U()})`, wtIn(toolW), { i: 'plW' })}${field('plb', `Bar (${U()})`, wtIn(settings().bar), { i: 'plB' })}</div><div id="plout">${plOut()}</div>`); };
const PL = { kg: [[25, 'push', 100], [20, 'pull', 100], [15, 'legs', 92], [10, 'upper', 80], [5, 'own', 62], [2.5, 'push', 50], [1.25, 'own', 40]], lb: [[45, 'pull', 100], [35, 'legs', 92], [25, 'upper', 80], [10, 'own', 62], [5, 'pull', 50], [2.5, 'own', 40]] };
function plOut() { if (!toolW) return '<p class="mute">Enter a weight to see what goes on each side.</p>'; const P = PL[U()], r = plates(+toU(toolW).toFixed(2), +toU(settings().bar).toFixed(2), P.map(p => p[0])); if (r.under) return '<p class="mute">That is lighter than the bar.</p>'; return `<div class="pl">${r.out.map(p => { const x = P.find(q => q[0] === p); return `<i class="k-${x[1]}" style="height:${x[2]}px;background:var(--k);color:var(--kt)">${p}</i>`; }).join('')}</div><p>${r.out.length ? 'Each side: ' + r.out.join(', ') : 'Just the bar.'}${r.left ? ` (${r.left} ${U()} short with standard plates)` : ''}</p>`; }
IN.plW = v => { const n = num(v); toolW = n ? fromU(n) : null; $('#plout').innerHTML = plOut(); }; IN.plB = v => { const n = num(v); if (n !== null) setSetting({ bar: fromU(n) }); $('#plout').innerHTML = plOut(); };
A.tRest = v => { Timer.rest(+v, 'Rest'); Sheets.close(); }; A.tWatch = () => { Timer.watch(); Sheets.close(); }; A.tCustom = () => { const s = Math.round((num($('#tmin').value) || 0) * 60 + (num($('#tsec').value) || 0)); if (!(s > 0)) return toast('Enter a time first.'); Local.set('tally-own-time', s); A.tRest(s); };
document.addEventListener('focusin', e => { if (/^t(min|sec)$/.test(e.target.id)) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && /^t(min|sec)$/.test(e.target.id)) { e.preventDefault(); A.tCustom(); } });
A.tAdd = v => Timer.add(+v); A.tStop = () => Timer.stop();
