const t = require('node:test'), a = require('node:assert'); const C = require('../js/calc.js');
const D = (() => { const fs = require('fs'), src = fs.readFileSync(__dirname + '/../js/data.js', 'utf8'); const m = { exports: {} }; new Function('module', src)(m); return m.exports; })();
const P = { sex: 'm', age: 30, cm: 180, job: 'desk', exp: 'some', goal: 'recomp', rate: 'steady' };
t('programs only use known exercises, and hit every main muscle twice a week', () => {
  const ex = Object.fromEntries(D.EXERCISES.map(e => [e.id, e])); a.equal(Object.keys(ex).length, D.EXERCISES.length);
  for (const p of D.PROGRAMS) { a.equal(p.list.length, p.days); const hit = {}; for (const d of p.list) { const s = new Set(); for (const i of d.items) { a.ok(ex[i.ex], i.ex); s.add(ex[i.ex].m); ex[i.ex].sec.forEach(m => s.add(m)); if (i.ss) a.ok(d.items.filter(x => x.ss === i.ss).length > 1); } s.forEach(m => hit[m] = (hit[m] || 0) + 1); }
    for (const m of ['Chest', 'Quads', 'Hamstrings', 'Glutes', 'Biceps', 'Triceps', 'Front delts', 'Side delts', 'Upper back', 'Lats', 'Calves', 'Abs']) if (p.id !== 'fb3') a.ok(hit[m] >= 2, `${p.id} ${m} ${hit[m]}`); }
});
t('calorie plan follows Mifflin-St Jeor and moves with weight, split and goal', () => {
  const c = C.calcPlan(P, 80, 6, 65); a.equal(c.bmr, 1780); a.equal(c.formula, Math.round(1780 * 1.3 + c.training)); a.ok(c.kcal < c.tdee);
  a.ok(C.calcPlan(P, 90, 6, 65).kcal > c.kcal); a.ok(C.calcPlan(P, 80, 4, 70).kcal < c.kcal);
  a.ok(C.calcPlan({ ...P, goal: 'lose' }, 80, 6, 65).kcal < c.kcal); a.ok(C.calcPlan({ ...P, goal: 'gain' }, 80, 6, 65).kcal > c.tdee);
  a.ok(Math.abs(c.protein * 4 + c.carbs * 4 + c.fat * 9 - c.kcal) < 12); a.equal(c.protein, 176);
});
t('safety limits', () => {
  a.equal(C.calcPlan({ ...P, age: 16, goal: 'lose' }, 80, 3, 60).goal, 'maintain'); a.equal(C.calcPlan({ ...P, goal: 'lose' }, 55, 3, 60).goal, 'maintain');
  const f = C.calcPlan({ ...P, sex: 'f', cm: 155, age: 60, goal: 'lose', rate: 'fast' }, 60, 0, 60); a.ok(f.kcal >= 1200);
  a.equal(C.recommend({ ...P, exp: 'new' }, 100).goal, 'recomp'); a.equal(C.recommend(P, 100).goal, 'lose'); a.equal(C.recommend(P, 65).goal, 'gain'); a.equal(C.recommend(P, 80).goal, 'recomp');
});
t('measured maintenance', () => {
  const w = {}, k = {}; for (let i = 1; i <= 28; i++) { const d = C.addDays('2026-06-30', -i); w[d] = 80 + i * .05; k[d] = 2200; }
  const m = C.measuredTdee(w, k, '2026-06-30', 2500); a.ok(m.ok); a.ok(Math.abs(m.kcal - 2585) <= 1, m.kcal); a.equal(C.measuredTdee({}, {}, '2026-06-30', 2500).ok, false);
});
t('supersets: rest only after the round', () => {
  const s = d => ({ done: d }), x = [{ ss: 'a', sets: [s(true), s(false)] }, { ss: 'a', sets: [s(false), s(false)] }, { ss: '', sets: [s(false)] }];
  a.deepEqual(C.afterSet(x, 0, 0), { rest: false, next: 1 }); x[1].sets[0].done = true; a.deepEqual(C.afterSet(x, 1, 0), { rest: true, next: null }); a.equal(C.afterSet(x, 2, 0).rest, true);
});
t('strength maths', () => {
  a.equal(C.e1rm(100, 1), 100); a.equal(Math.round(C.e1rm(100, 5)), 117); a.deepEqual(C.plates(100, 20, [25, 20, 15, 10, 5, 2.5, 1.25]).out, [25, 15]);
  const ex = { type: 'wr', eq: 'Barbell', m: 'Chest' }, d = r => ({ done: true, t: 'n', w: 60, r }); const N = (r, o, e = ex, rg = '5-8') => { const n = C.nextTarget(r.map(d), rg, e, o); return n && [n.act, n.w, n.why]; };
  a.deepEqual(N([8, 8, 8]), ['up', 62.5, 'top']); a.deepEqual(N([8, 7, 6]), ['same', 60, 'in']); a.deepEqual(N([8, 8], { planned: 4 }), ['same', 60, 'short']);
  a.deepEqual(N([5, 4, 4]), ['same', 60, 'low']); a.deepEqual(N([5, 4, 4], { missedBefore: true }), ['down', 55, 'twice']); a.deepEqual(N([3, 3, 2]), ['down', 55, 'far']);
  a.equal(N([8, 8], {}, { ...ex, m: 'Quads' })[1], 65); a.deepEqual(N([8, 8], {}, { ...ex, type: 'as' }), ['up', 57.5, 'top']); a.deepEqual(N([3, 3], {}, { ...ex, type: 'as' }), ['down', 62.5, 'far']);
  a.deepEqual(C.nextTarget([{ done: true, t: 'n', r: 3 }], '6-10', { ...ex, type: 'bw' }).act, 'same'); a.equal(N([5, 5], {}, ex, '5')[0], 'up'); a.equal(N([60], {}, ex, '30-60s'), null); a.equal(C.nextTarget([d(12)], '', ex), null);
  a.equal(C.nextTarget([{ done: true, t: 'w', w: 20, r: 12 }], '5-8', ex), null); a.equal(Math.round(C.nextTarget([{ done: true, t: 'n', w: 135 / 2.2046226218, r: 8 }], '5-8', ex, { lb: true }).w * 2.2046226218 * 10) / 10, 140);
});
t('Cronometer servings and biometrics', () => {
  const r = C.importCSV('Day,Time,Group,Food Name,Amount,Energy (kcal),Alcohol (g),Sodium (mg),Carbs (g),Fiber (g),Sugars (g),Net Carbs (g),Fat (g),Saturated (g),Protein (g),Category\n2026-01-02,,Breakfast,"Oats, rolled",50.00 g,190,0,400,33.5,5,0.5,28,3.2,0.6,6.6,Cereal\n2026-01-02,,Breakfast,"Oats, rolled",50.00 g,190,0,0,33.5,5,0.5,28,3.2,0.6,6.6,Cereal\n2026-01-02,,Uncategorized,Apple,1 medium,95,0,0,25,4,19,21,0.3,0,0.5,Fruit', { unit: 'kg' });
  a.equal(r.kind, 'food'); a.equal(r.app, 'Cronometer'); const d = r.days['2026-01-02']; a.equal(d.length, 3); a.notEqual(d[0].id, d[1].id); a.equal(d[0].fd.n, 'Oats, rolled'); a.equal(d[0].fd.c, 33.5); a.equal(d[0].fd.sl, 1); a.equal(d[0].fd.fi, 5); a.equal(d[0].m, 0); a.equal(d[2].m, 3); a.equal(d[0].al, '50.00 g');
  const b = C.importCSV('Day,Time,Group,Metric,Unit,Amount\n2026-01-02,08:00 AM,,Weight,lbs,176.4\n2026-01-02,,,Blood Pressure,mmHg,120/80', {}); a.deepEqual(b.weights, { '2026-01-02': 80.01 });
});
t('MyFitnessPal, Strong, Hevy and an unknown layout', () => {
  const m = C.importCSV('Date,Meal,Calories,Fat (g),Saturated Fat,Polyunsaturated Fat,Monounsaturated Fat,Trans Fat,Cholesterol,Sodium (mg),Potassium,Carbohydrates (g),Fiber,Sugar,Protein (g),Vitamin A,Vitamin C,Calcium,Iron,Note\n2026-03-01,Lunch,650.5,20,5,0,0,0,0,800,0,70,8,10,45,0,0,0,0,', {}); a.equal(m.app, 'MyFitnessPal'); const e = m.days['2026-03-01'][0]; a.equal(e.m, 1); a.equal(e.fd.sa, 5); a.equal(e.fd.c, 70); a.equal(e.fd.p, 45);
  const s = C.importCSV('Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2026-03-01 18:00:00,Push,1h 5m,Bench Press (Barbell),W,40,8,0,0,,,\n2026-03-01 18:00:00,Push,1h 5m,Bench Press (Barbell),1,80,8,0,0,,,8', { unit: 'kg' }); a.equal(s.app, 'Strong'); const w = s.workouts[0]; a.equal(w.name, 'Push'); a.equal(w.end - w.start, 3900000); a.deepEqual(w.ex[0].sets.map(x => x.t), ['w', 'n']); a.equal(w.ex[0].sets[1].w, 80); a.equal(w.ex[0].sets[1].rpe, 8);
  const h = C.importCSV('"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n"Arms","28 Mar 2026, 17:29","28 Mar 2026, 18:29","","Bicep Curl (Dumbbell)",0,"",0,"normal",12.5,12,,,\n"Arms","28 Mar 2026, 17:29","28 Mar 2026, 18:29","","Triceps Rope Pushdown",0,"",0,"dropset",25,12,,,', {}); a.equal(h.app, 'Hevy'); a.equal(h.workouts[0].end - h.workouts[0].start, 36e5); a.equal(h.workouts[0].ex[0].ss, h.workouts[0].ex[1].ss); a.ok(h.workouts[0].ex[0].ss); a.equal(h.workouts[0].ex[1].sets[0].t, 'd');
  const g = C.importCSV('Date;Workout;Exercise;Weight (lb);Reps\n03/04/2026;Legs;Squat;225;5', {}); a.equal(C.dkey(g.workouts[0].start), '2026-04-03'); a.equal(Math.round(g.workouts[0].ex[0].sets[0].w), 102);
  a.equal(C.importCSV('foo,bar\n1,2', {}).kind, 'unknown');
});
t('barcodes and dates', () => { a.ok(C.validEAN('5000157024671')); a.ok(!C.validEAN('5000157024672')); a.equal(C.normCode('0012345678905'), '12345678905'); a.equal(C.dkey(C.dateReader(['12/25/2026'])('01/02/2026')), '2026-01-02'); a.equal(C.weekStart('2026-12-20'), '2026-12-14'); });

test('version matches the offline cache name', () => {
  const read = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8');
  a.equal(read('sw.js').match(/const V = 'tally-(.+?)'/)[1], read('js/core.js').match(/APP_VERSION = '(.+?)'/)[1]);
});
