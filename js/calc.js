/* Pure logic: dates, training maths, calorie plan, CSV imports. No DOM, tested in tests/. */
const KG_LB = 2.2046226218;
const pad2 = n => String(n).padStart(2, '0');
const dkey = d => { d = d === undefined ? new Date() : new Date(d); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const dparse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = dparse(k); d.setDate(d.getDate() + n); return dkey(d); };
const weekStart = k => { const d = dparse(k); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dkey(d); };
const dayDiff = (a, b) => Math.round((dparse(b) - dparse(a)) / 864e5);
const num = v => { if (v === null || v === undefined || v === '') return null; const n = parseFloat(String(v).replace(/,(?=\d{3}\b)/g, '').replace(',', '.')); return isFinite(n) ? n : null; };

/* ---------- training ---------- */
const e1rm = (w, r) => !(w > 0) || !(r > 0) || r > 15 ? 0 : r === 1 ? w : w * (1 + r / 30);
const counted = s => s.done && s.t !== 'w';
const setVol = (s, type, body) => {
  if (!counted(s) || !s.r) return 0;
  if (type === 'bw') return ((body || 0) + (s.w || 0)) * s.r;
  if (type === 'as') return Math.max(0, (body || 0) - (s.w || 0)) * s.r;
  return (s.w || 0) * s.r;
};
/* "5-8" -> [5, 8], "5" -> [5, 5]. Times such as "30-60s" carry secs. */
const repRange = reps => { const m = String(reps || '').match(/^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*(s?)/i); return m ? { lo: +m[1], hi: +(m[2] || m[1]), secs: !!m[3] } : null; };
/* What to do next time, from how the sets went. Every set at the top of the range: go up. In the range,
   or a first slip below it: repeat. Well below it, or below it twice running: drop back about 10%.
   planned: sets there should have been. missedBefore: also fell short last time at this weight or lighter. */
function nextTarget(sets, reps, ex, { planned = 0, missedBefore = false, lb = false } = {}) {
  const rg = repRange(reps), T = ex.type; if (!rg || !['wr', 'bw', 'as', 'r', 't'].includes(T)) return null;
  const k = T === 't' ? 's' : 'r'; if ((k === 's') !== rg.secs) return null;
  const work = (sets || []).filter(s => s.done && ['n', 'f'].includes(s.t || 'n') && s[k] > 0); if (!work.length || (T === 'wr' && !work.some(s => s.w > 0))) return null;
  const u = lb ? 1 / KG_LB : 1, ws = work.map(s => s.w || 0), from = T === 'as' ? Math.min(...ws) : Math.max(...ws), lower = ['Quads', 'Hamstrings', 'Glutes', 'Lower back'].includes(ex.m);
  const step = u * (ex.eq === 'Barbell' && lower ? (lb ? 10 : 5) : ex.eq === 'Dumbbell' && from < 10 ? (lb ? 2.5 : 1) : lb ? 5 : 2.5), r3 = v => Math.round(v * 1000) / 1000;
  const main = work.filter(s => (s.w || 0) === from), avg = main.reduce((a, s) => a + s[k], 0) / main.length, o = { from, lo: rg.lo, hi: rg.hi, secs: rg.secs, w: T === 'r' || T === 't' ? null : from };
  if (work.every(s => s[k] >= rg.hi)) {
    if (work.length < planned) return { ...o, act: 'same', why: 'short' };
    if (T === 'r' || T === 't') return { ...o, act: 'up', why: 'top', more: T === 't' ? 10 : 2 };
    if (T === 'as' && !from) return { ...o, act: 'same', why: 'noHelp' };
    return { ...o, act: 'up', why: 'top', w: r3(T === 'as' ? Math.max(0, from - step) : from + step) };
  }
  if (avg < rg.lo) {
    const far = avg <= rg.lo - (rg.secs ? 10 : 2), can = T === 'wr' ? from > step : T === 'as' || (T === 'bw' && from > 0);
    if ((far || missedBefore) && can) return { ...o, act: 'down', why: far ? 'far' : 'twice', w: r3(T === 'as' ? from + step : T === 'bw' ? Math.max(0, from - step) : Math.min(from - step, Math.round(from * .9 / step) * step)) };
    return { ...o, act: 'same', why: 'low' };
  }
  return { ...o, act: 'same', why: work.length < planned ? 'short' : 'in' };
}
/* In a superset you only rest once the whole round is done. Returns {rest, next}. */
function afterSet(exs, ei, si) {
  const g = exs[ei].ss; if (!g) return { rest: true, next: null };
  const members = exs.map((x, i) => i).filter(i => exs[i].ss === g);
  const order = [...members.slice(members.indexOf(ei) + 1), ...members.slice(0, members.indexOf(ei))];
  const next = order.find(i => exs[i].sets[si] && !exs[i].sets[si].done);
  return next === undefined ? { rest: true, next: null } : { rest: false, next };
}
function plates(total, bar, avail) {
  let side = (total - bar) / 2; const out = [];
  if (side < 0) return { out, left: 0, under: true };
  for (const p of avail) while (side >= p - 1e-6) { out.push(p); side -= p; }
  return { out, left: Math.round(side * 2 * 100) / 100 };
}
const warmups = (w, inc) => w > 0 ? [[.4, 8], [.6, 5], [.8, 3]].map(([p, r]) => ({ w: Math.round(w * p / inc) * inc, r })).filter(s => s.w > 0) : [];

/* ---------- calorie plan ---------- */
const JOBS = { desk: ['Mostly sitting', 1.3], light: ['On my feet some of the day', 1.42], active: ['On my feet most of the day', 1.55], manual: ['Hard physical work', 1.7] };
const GOALS = {
  lose: { name: 'Lose fat', line: 'Fastest route to being leaner, holding on to muscle.' },
  recomp: { name: 'Build muscle and lose fat', line: 'Slower scale change, but shape and strength improve together.' },
  maintain: { name: 'Maintain', line: 'Hold your weight and keep getting stronger.' },
  gain: { name: 'Gain muscle', line: 'Fastest route to size, with a little fat gain.' },
};
const RATES = { lose: { slow: .4, steady: .6, fast: .9 }, gain: { slow: .15, steady: .25, fast: .4 } };
function bmr(p, kg) {
  if (p.bf) return 370 + 21.6 * kg * (1 - p.bf / 100);
  return 10 * kg + 6.25 * p.cm - 5 * p.age + (p.sex === 'f' ? -161 : 5);
}
function leanness(p, kg) {
  const bmi = kg / (p.cm / 100) ** 2;
  if (p.bf) { const f = p.sex === 'f' ? 8 : 0; return p.bf >= 25 + f ? 'high' : p.bf <= 13 + f ? 'lean' : 'mid'; }
  return bmi >= 28 ? 'high' : bmi < 21.5 ? 'lean' : 'mid';
}
function recommend(p, kg) {
  const l = leanness(p, kg), bmi = kg / (p.cm / 100) ** 2;
  if (p.age < 18) return { goal: 'maintain', why: 'You are still growing, so eat enough to fuel training. Any weight-loss target should come from a doctor or dietitian.' };
  if (bmi < 18.5) return { goal: 'gain', why: 'Your weight is low for your height, so a small surplus gives you the material to build with.' };
  if (l === 'high') return { goal: p.exp === 'new' ? 'recomp' : 'lose', why: p.exp === 'new'
    ? 'You are new to lifting and have stored energy to draw on. That is when building muscle in a deficit works best.'
    : 'You have enough stored energy to run a real deficit and keep your muscle while you train.' };
  if (l === 'lean') return { goal: 'gain', why: 'You are already lean, so a small surplus will build muscle faster than trying to do both at once.' };
  return p.exp === 'adv'
    ? { goal: 'gain', why: 'With years of training behind you, gaining and cutting in turn beats doing both at once. Start with a slow gain, or pick lose fat if you would rather be leaner first.' }
    : { goal: 'recomp', why: 'You are in the middle on body fat and still have progress in you. A small deficit with high protein lets you build and lean out together.' };
}
/* p: sex age cm bf job exp goal rate; days+mins of lifting per week; measured = maintenance seen in logs */
function calcPlan(p, kg, days, mins, measured) {
  const bmi = kg / (p.cm / 100) ** 2, base = bmr(p, kg), notes = [];
  const training = Math.round(4 * kg * (mins / 60) * days / 7);           // net ~4 kcal/kg/h for lifting
  const formula = base * JOBS[p.job][1] + training;
  const tdee = measured || formula;
  let goal = p.goal, delta = 0;
  if (p.age < 18 && (goal === 'lose' || goal === 'recomp')) { goal = 'maintain'; notes.push('Deficits are switched off for under-18s, so this is set to maintenance.'); }
  if (bmi < 18.5 && (goal === 'lose' || goal === 'recomp')) { goal = 'maintain'; notes.push('Your weight is already low for your height, so no deficit is applied.'); }
  const lean = leanness(p, kg);
  if (goal === 'lose') delta = -Math.min(kg * RATES.lose[p.rate] / 100 * 7700 / 7, tdee * .25);
  if (goal === 'gain') delta = Math.min(kg * RATES.gain[p.rate] / 100 * 7700 / 7, tdee * .15);
  if (goal === 'recomp') delta = -tdee * (lean === 'high' ? .15 : lean === 'lean' ? 0 : .08);
  let kcal = tdee + delta; const floor = p.sex === 'f' ? 1200 : 1500;
  if (kcal < floor && delta < 0) { kcal = Math.min(floor, tdee); notes.push(`Held at ${Math.round(kcal)} kcal. Going lower is something to do only with medical supervision.`); }
  kcal = Math.round(kcal / 10) * 10;
  const ref = p.bf ? kg : Math.min(kg, 27 * (p.cm / 100) ** 2);          // don't scale protein to excess weight
  const perKg = { lose: 2.2, recomp: 2.2, maintain: 1.8, gain: 1.8 }[goal];
  const protein = Math.round(p.bf ? Math.max(1.6 * ref, kg * (1 - p.bf / 100) * (goal === 'lose' || goal === 'recomp' ? 2.7 : 2.2)) : perKg * ref);
  const fat = Math.round(Math.max(.6 * ref, kcal * .27 / 9));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { goal, kcal, protein, carbs, fat, bmr: Math.round(base), training, tdee: Math.round(tdee), formula: Math.round(formula), measured: !!measured,
    perWeek: Math.round((kcal - tdee) * 7 / 7700 * 100) / 100, bmi: Math.round(bmi * 10) / 10, notes, fibre: 30 };
}
/* weights: {date: kg}. Smoothed so one salty dinner does not move the plan. */
function trend(weights) {
  let t = null, prev = null;
  return Object.keys(weights).sort().map(d => {
    const w = weights[d];
    if (t === null) t = w; else { const a = 1 - Math.pow(.9, Math.max(1, dayDiff(prev, d))); t += a * (w - t); }
    prev = d; return { d, w, t };
  });
}
/* Maintenance measured from what was eaten against how weight moved. intake: {date: kcal} */
function measuredTdee(weights, intake, today, formula) {
  const from = addDays(today, -28), ws = Object.keys(weights).filter(d => d >= from && d <= today).sort();
  const ks = Object.keys(intake).filter(d => d >= from && d < today && intake[d] >= 800);
  const need = { weighIns: Math.max(0, 6 - ws.length), foodDays: Math.max(0, 14 - ks.length) };
  const span = ws.length > 1 ? dayDiff(ws[0], ws[ws.length - 1]) : 0;
  if (need.weighIns || need.foodDays || span < 14) return { ok: false, ...need, span };
  const xs = ws.map(d => dayDiff(ws[0], d)), ys = ws.map(d => weights[d]), mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const avg = ks.reduce((a, d) => a + intake[d], 0) / ks.length;
  const raw = avg - slope * 7700;
  return { ok: true, kcal: Math.round(Math.min(formula * 1.25, Math.max(formula * .75, raw))), avg: Math.round(avg), slope };
}

/* ---------- CSV ---------- */
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.slice(0, (text + '\n').indexOf('\n'));
  const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && cur === '') q = true;
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
/* Dates such as 03/04/2026 are read day first unless the file proves otherwise. */
function dateReader(samples) {
  const us = samples.some(s => { const m = String(s).match(/^(\d{1,2})[/.](\d{1,2})[/.]\d{2,4}/); return m && +m[2] > 12; });
  return s => {
    s = String(s || '').trim(); let m;
    const tm = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i);
    let h = tm ? +tm[1] : 12, mi = tm ? +tm[2] : 0;
    if (tm && tm[3]) h = h % 12 + (/p/i.test(tm[3]) ? 12 : 0);
    if (m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)) return new Date(+m[1], m[2] - 1, +m[3], h, mi);
    if (m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/)) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return us ? new Date(y, m[1] - 1, +m[2], h, mi) : new Date(y, m[2] - 1, +m[1], h, mi); }
    const t = new Date(s.replace(/(\d{4}),\s*/, '$1 ')); return isNaN(t) ? null : t;
  };
}
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const mealOf = g => { g = norm(g); return /break/.test(g) ? 0 : /lunch/.test(g) ? 1 : /dinner|supper|evening|tea/.test(g) ? 2 : 3; };
const DUR = s => { s = String(s || '').trim(); let m; if (m = s.match(/^(\d+):(\d{2}):(\d{2})$/)) return +m[1] * 3600 + +m[2] * 60 + +m[3]; if (m = s.match(/^(\d+):(\d{2})$/)) return +m[1] * 60 + +m[2];
  const h = s.match(/([\d.]+)\s*h/), mm = s.match(/([\d.]+)\s*m/), ss = s.match(/([\d.]+)\s*s/); if (h || mm || ss) return (h ? h[1] * 3600 : 0) + (mm ? mm[1] * 60 : 0) + (ss ? +ss[1] : 0); return num(s); };

/* Works out which app a file came from and turns it into this app's records.
   opts.unit is used when the file does not say kg or lb. */
function importCSV(text, opts) {
  const rows = parseCSV(text); if (rows.length < 2) return { kind: 'unknown', headers: rows[0] || [], error: 'There are no rows in this file.' };
  const raw = rows[0].map(h => h.trim()), H = raw.map(norm), body = rows.slice(1);
  const col = (...names) => { for (const n of names) { const i = H.indexOf(n); if (i >= 0) return i; } for (const n of names) { const i = H.findIndex(h => h.startsWith(n + ' ')); if (i >= 0) return i; } return -1; };
  const at = (r, i) => i < 0 ? null : r[i];
  const energy = col('energy kcal', 'calories', 'energy', 'kcal'), kj = energy >= 0 && /kj/.test(H[energy]) ? 1 / 4.184 : 1;
  const day = col('day', 'date', 'start time', 'workout date', 'start', 'started');
  const fail = why => ({ kind: 'unknown', headers: raw, error: why });
  if (day < 0) return fail('No date column was found.');
  const rd = dateReader(body.map(r => r[day]));

  if (H.includes('metric') && H.includes('unit') && H.includes('amount')) {
    const weights = {}; let n = 0;
    for (const r of body) { if (norm(r[col('metric')]) !== 'weight') continue; let v = num(r[col('amount')]); const d = rd(r[day]); if (!v || !d) continue;
      const u = norm(r[col('unit')]); if (/lb|pound/.test(u)) v /= KG_LB; else if (/^st/.test(u)) v *= 6.35029; weights[dkey(d)] = Math.round(v * 100) / 100; n++; }
    return { kind: 'weights', app: 'Cronometer', weights, count: n };
  }
  const exercise = col('exercise name', 'exercise title', 'exercise', 'lift', 'movement'), reps = col('reps', 'repetitions', 'rep');
  if (exercise >= 0 && reps >= 0) {
    const wi = col('weight kg', 'weight lbs', 'weight lb', 'weight', 'load'), si = col('seconds', 'duration seconds', 'time seconds', 'time', 'exercise duration'), di = col('distance km', 'distance m', 'distance miles', 'distance');
    const title = col('workout name', 'title', 'workout', 'routine', 'session', 'name'), wd = col('duration', 'workout duration'), end = col('end time', 'end', 'finished'), ty = col('set type', 'type', 'set order'), ss = col('superset id', 'superset'), rpe = col('rpe'), note = col('notes', 'note', 'comment', 'exercise notes'), ui = col('weight unit', 'unit'), clock = H[day] === 'date' ? col('start time', 'time of day') : -1;
    const distU = di >= 0 ? (/km/.test(H[di]) ? 1000 : /mile/.test(H[di]) ? 1609.34 : /\bm\b|met/.test(H[di]) ? 1 : 1000) : 1;
    const by = new Map();
    for (const r of body) {
      const d = rd(clock >= 0 && r[clock] ? r[day] + ' ' + r[clock] : r[day]), name = (r[exercise] || '').trim(); if (!d || !name) continue;
      const wn = (at(r, title) || 'Workout').trim() || 'Workout', key = d.getTime() + '|' + wn;
      if (!by.has(key)) { const e = end >= 0 ? rd(r[end]) : null, du = wd >= 0 && wd !== si ? DUR(r[wd]) : null;
        by.set(key, { name: wn, start: d.getTime(), end: e && e > d ? e.getTime() : d.getTime() + (du || 0) * 1000, ex: [] }); }
      const w = by.get(key), gs = ss >= 0 && r[ss] !== '' && r[ss] !== undefined ? 's' + r[ss] : '';
      let x = w.ex.find(x => x.name === name && x.ss === gs); if (!x) w.ex.push(x = { name, ss: gs, sets: [], note: '' });
      const t = String(at(r, ty) || '').toLowerCase(); if (/rest|note/.test(t)) continue;
      const u = ui >= 0 ? norm(r[ui]) : wi >= 0 ? H[wi] : ''; let kg = num(at(r, wi)); if (kg !== null && (/lb/.test(u) || (!/kg/.test(u) && opts.unit === 'lb'))) kg /= KG_LB;
      const dist = num(at(r, di)), sec = si >= 0 ? DUR(r[si]) : null;
      const s = { t: /^w|warm/.test(t) ? 'w' : /^d|drop/.test(t) ? 'd' : /^f|fail/.test(t) ? 'f' : 'n', done: true };
      if (kg) s.w = Math.round(kg * 1000) / 1000; if (num(r[reps])) s.r = num(r[reps]); if (sec) s.s = Math.round(sec); if (dist) s.d = Math.round(dist * distU); if (rpe >= 0 && num(r[rpe])) s.rpe = num(r[rpe]);
      if (note >= 0 && r[note] && !x.note) x.note = r[note];
      if (s.r || s.s || s.d) x.sets.push(s);
    }
    const workouts = [...by.values()].map(w => ({ ...w, ex: w.ex.filter(x => x.sets.length) })).filter(w => w.ex.length);
    for (const w of workouts) { w.id = 'i' + hash(w.start + w.name); for (const x of w.ex) if (x.ss && w.ex.filter(y => y.ss === x.ss).length < 2) x.ss = ''; }
    return workouts.length ? { kind: 'workouts', app: H.includes('exercise title') ? 'Hevy' : H.includes('set order') ? 'Strong' : 'workout file', workouts, count: workouts.length } : fail('Exercise columns were found, but no sets could be read.');
  }
  const P = col('protein g', 'protein'), C = col('carbs g', 'carbohydrates g', 'carbohydrates', 'carbs', 'net carbs g'), F = col('fat g', 'fat', 'total fat');
  if (energy >= 0 && P >= 0) {
    const name = col('food name', 'food', 'item', 'name', 'description'), group = col('group', 'meal'), amount = col('amount', 'quantity', 'serving');
    const extra = { sa: col('saturated g', 'saturated fat', 'saturated'), su: col('sugars g', 'sugar', 'sugars'), fi: col('fiber g', 'fiber', 'fibre', 'fibre g') }, na = col('sodium mg', 'sodium', 'salt g');
    const days = {}, seen = {}; let n = 0;
    for (const r of body) {
      const d = rd(r[day]), k = num(r[energy]); if (!d || k === null || /^total/i.test(r[day])) continue;
      const fd = { n: (at(r, name) || (group >= 0 ? r[group] : 'Imported day') || 'Imported').trim(), k: Math.round(k * kj * 10) / 10, p: num(at(r, P)) || 0, c: num(at(r, C)) || 0, f: num(at(r, F)) || 0 };
      for (const e in extra) fd[e] = num(at(r, extra[e])) || 0;
      const s = num(at(r, na)) || 0; fd.sl = Math.round((na >= 0 && /salt/.test(H[na]) ? s : s * 2.5 / 1000) * 100) / 100;
      const dk = dkey(d), sig = hash(dk + fd.n + (at(r, amount) || '') + (at(r, group) || '') + fd.k); seen[sig] = (seen[sig] || 0) + 1;
      (days[dk] = days[dk] || []).push({ id: 'i' + sig + (seen[sig] > 1 ? '-' + seen[sig] : ''), m: mealOf(at(r, group) || ''), fd, g: 100, al: (at(r, amount) || '').trim() }); n++;
    }
    return n ? { kind: 'food', app: name >= 0 && group >= 0 ? 'Cronometer' : group >= 0 ? 'MyFitnessPal' : 'daily totals', days, count: n, summary: name < 0 && group < 0 } : fail('No food rows could be read.');
  }
  const w = col('weight kg', 'weight lbs', 'weight lb', 'weight', 'body weight');
  if (w >= 0) { const weights = {}; let n = 0; const lb = /lb/.test(H[w]) || (!/kg/.test(H[w]) && opts.unit === 'lb');
    for (const r of body) { const d = rd(r[day]), v = num(r[w]); if (d && v) { weights[dkey(d)] = Math.round((lb ? v / KG_LB : v) * 100) / 100; n++; } }
    return n ? { kind: 'weights', app: 'weight file', weights, count: n } : fail('No weights could be read.'); }
  return fail('These columns do not match a food, workout or weight export.');
}
const sumFood = es => { const t = { k: 0, p: 0, c: 0, f: 0, sa: 0, su: 0, fi: 0, sl: 0 }; for (const e of es || []) for (const k in t) t[k] += (e.fd[k] || 0) * e.g / 100; return t; };
const normCode = c => String(c).replace(/\D/g, '').replace(/^0+/, '');
/* Rejects misread barcodes: EAN-13, EAN-8 and UPC-A all share this check digit. */
const validEAN = c => { c = String(c).replace(/\D/g, ''); if (![8, 12, 13, 14].includes(c.length)) return false; const d = [...c].reverse().map(Number); return d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0) % 10 === 0; };
if (typeof module !== 'undefined') module.exports = { dkey, dparse, addDays, weekStart, dayDiff, num, e1rm, setVol, nextTarget, repRange, afterSet, plates, warmups, recommend, calcPlan, trend, measuredTdee, parseCSV, importCSV, sumFood, normCode, validEAN, dateReader };
