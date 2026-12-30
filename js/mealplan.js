/* Meal plan: a rotating week of meals from one supermarket, sized to the calorie target, with a shopping list. */
const SHOPS = { a: 'Aldi', s: 'Sainsbury’s', t: 'Tesco' };
let mpDay = null, mpWho = null;
const mplan = () => ({ shop: 'a', swap: {}, got: {}, ...Store.get('mplan') });
const setMplan = o => Store.put('mplan', { ...mplan(), ...o });
const mealAt = (m, shop) => ({ ...m, ...(m.at?.[shop] || {}) });
const mealById = id => MEAL_IDEAS.flat().find(m => m.id === id);
/* The dish for a slot on a date. The week rotates, so nothing repeats two days running unless it was swapped in. */
function mealFor(d, slot) { const wd = (dparse(d).getDay() + 6) % 7, l = MEAL_IDEAS[slot]; return l.find(m => m.id === mplan().swap[wd + '-' + slot]) || l[(wd + slot) % l.length]; }
/* Ready-made snacks have a sensible most, however high the target. */
const ONE_EACH = { shake: 1, berryshake: 1, plant: 1, balls: 1, bar: 2 };
/* Real amounts at a portion size. Eggs, slices, wraps and tins stay whole; the rest rounds to 5 g. */
function mealItems(meal, shop, mult = 1) {
  return mealAt(meal, shop).i.map(([role, q, whole]) => { const f = MEAL_FOODS[role][shop], n = whole ? Math.min(ONE_EACH[role] || 99, Math.max(1, Math.round(q * mult))) : 0, g = whole ? n * f.sg : Math.max(5, Math.round(q * (f.x || 1) * mult / 5) * 5); return { role, f, g, n }; });
}
const mealSum = items => sumFood(items.map(i => ({ fd: i.f, g: i.g })));
const itemText = i => i.n ? `${i.n} ${i.n > 1 ? i.f.sn.replace(/^\w+/, w => w + 's') : i.f.sn}` : `${i.g} ${['oatmilk', 'coco', 'oil'].includes(i.role) ? 'ml' : 'g'}${i.f.note ? ' ' + i.f.note : ''}`;
/* One portion size per meal, chosen together so the day lands on the calorie target with enough protein. */
const mpCache = new Map();
function mealDay(d) {
  const { shop } = mplan(), p = plan(), ms = MEAL_IDEAS.map((_, s) => mealFor(d, s)), key = [shop, p?.kcal, p?.protein, ...ms.map(m => m.id)].join(); if (mpCache.has(key)) return mpCache.get(key);
  const sizes = p ? [.5, .75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3] : [1], opt = ms.map(m => sizes.map(x => { const items = mealItems(m, shop, x); return { m, x, items, t: mealSum(items) }; })); let best = null;
  for (const a of opt[0]) for (const b of opt[1]) for (const c of opt[2]) for (const e of opt[3]) {
    const k = a.t.k + b.t.k + c.t.k + e.t.k, pr = a.t.p + b.t.p + c.t.p + e.t.p, x = [a.x, b.x, c.x, e.x], cost = p ? Math.abs(k - p.kcal) / p.kcal * 4 + Math.max(0, p.protein - pr) / p.protein + (Math.max(...x) - Math.min(...x)) * .12 : 0;
    if (!best || cost < best.cost) best = { cost, k, p: pr, meals: [a, b, c, e] };
  }
  best.t = sumFood(best.meals.flatMap(m => m.items.map(i => ({ fd: i.f, g: i.g })))); mpCache.set(key, best); return best;
}
const mpDays = () => Array.from({ length: 7 }, (_, i) => addDays(dkey(), i));
const eaten = (d, slot) => dayLog(d).e.some(e => e.m === slot && e.mp);
VIEW.meals = () => {
  const days = mpDays(), d = days.includes(mpDay) ? mpDay : days[0], { shop } = mplan(), r = mealDay(d), p = plan(), all = MEALS.every((_, s) => eaten(d, s));
  return `<header class="top"><button class="ib" data-a="go" data-v="food" aria-label="Back to food">${I('left')}</button><h1>Meal plan</h1></header>
  ${chips('mpShop', Object.entries(SHOPS), shop)}
  <div class="days" role="group" aria-label="Day">${days.map((x, i) => `<button data-a="mpDay" data-v="${x}" aria-pressed="${x === d}"><small>${i ? dfmt(x, { weekday: 'short' }) : 'Today'}</small><b>${dparse(x).getDate()}</b></button>`).join('')}</div>
  <section class="eat"><div class="big">${fmt(r.t.k)}</div><p style="font-weight:600">kcal${p ? ` of your ${fmt(p.kcal)} target` : ' at standard portions'}</p></section>${macro(r.t, p)}
  ${p ? '' : `<button class="btn s w" data-a="go" data-v="plan">Set my target to size these for me</button>`}
  ${r.meals.map((x, s) => { const m = mealAt(x.m, shop); return `<section class="meal"><div class="row"><h2>${MEALS[s]}</h2><button class="btn t" data-a="mpSwap" data-v="${s}">Swap</button></div><button class="li" data-a="mpMeal" data-v="${s}"><div><b>${esc(m.n)}</b><small>${fmt(x.t.p)} g protein${eaten(d, s) ? ', in your diary' : ''}</small></div><span class="num">${fmt(x.t.k)}<small>kcal</small></span>${I('right')}</button></section>`; }).join('')}
  <div class="stack sec"><button class="btn w" data-a="mpAll" ${all ? 'disabled' : ''}>${all ? 'This day is in your diary' : `Add ${d === days[0] ? 'today' : dfmt(d, { weekday: 'long' })} to my diary`}</button><button class="btn s w" data-a="mpList">Shopping list for the week</button><button class="btn s w" data-a="slOpen">My own shopping list</button></div>
  <p class="mute sm" style="margin-top:16px">Halal, with no red meat. Meals use no milk or soya, but most protein shakes and bars contain one or both. Snacks with gelatine or collagen are left out. ${shop === 'a' ? 'Aldi sells no certified halal chicken that we know of, so its meals use fish and eggs. ' : 'The chicken is from halal brands. Check for the halal logo on the pack. '} Values are per product from Open Food Facts. Recipes and stock change, so check the label, especially if you have an allergy.</p>`;
};
const mpNow = () => { const l = mpDays(); return l.includes(mpDay) ? mpDay : l[0]; };
A.mpShop = v => { setMplan({ shop: v, got: {} }); render(); }; A.mpDay = v => { mpDay = v; render(); };
A.mpSwap = v => { const s = +v, d = mpNow(), { shop } = mplan(), cur = mealFor(d, s); Sheets.open(`Choose ${MEALS[s].toLowerCase()}`, () => `<p class="mute">For every ${dfmt(d, { weekday: 'long' })}. Shown at standard size, then fitted to your day.</p><div>${MEAL_IDEAS[s].map(m => { const x = mealAt(m, shop), t = mealSum(mealItems(m, shop)); return `<button class="li" data-a="mpPick" data-v="${m.id}" data-s="${s}" aria-pressed="${m === cur}"><div><b>${esc(x.n)}</b><small>${fmt(t.p)} g protein, ${fmt(t.p / t.k * 100, 1)} g per 100 kcal</small></div><span class="num">${fmt(t.k)}<small>kcal</small></span>${m === cur ? I('check') : ''}</button>`; }).join('')}</div>`); };
A.mpPick = (v, o) => { const wd = (dparse(mpNow()).getDay() + 6) % 7; setMplan({ swap: { ...mplan().swap, [wd + '-' + o.s]: v } }); Sheets.close(); render(); };
A.mpMeal = v => { const s = +v, d = mpNow(), { shop } = mplan(), x = mealDay(d).meals[s], m = mealAt(x.m, shop); Sheets.open(m.n, () => `<p><b>${fmt(x.t.k)} kcal</b>, ${fmt(x.t.p)} g protein</p>${macro(x.t, null)}<h3>From ${SHOPS[shop]}</h3><div>${x.items.map(i => `<div class="li"><div><b>${esc(i.f.n)}</b><small>${esc(i.f.b)}, ${fmt(i.f.k * i.g / 100)} kcal, ${fmt(i.f.p * i.g / 100)} g protein</small></div><span class="num amt">${esc(itemText(i))}</span></div>`).join('')}</div><h3>Method</h3><p>${esc(m.how)}</p><button class="btn w" data-a="mpAdd" data-v="${s}">Add to ${MEALS[s].toLowerCase()}, ${d === dkey() ? 'today' : dfmt(d)}</button>`, { tall: true }); };
const mpEntries = (d, s) => mealDay(d).meals[s].items.map(i => ({ id: uid(), m: s, fd: compact(i.f), g: i.g, mp: 1 }));
const mpLog = (d, slots, msg) => { const es = slots.flatMap(s => mpEntries(d, s)); addEntries(es, d); Sheets.all(); render(); toast(msg, () => { delEntries(es.map(e => e.id), d); render(); }); };
A.mpAdd = v => mpLog(mpNow(), [+v], `Added to ${MEALS[+v].toLowerCase()}.`);
A.mpAll = () => { const d = mpNow(), l = MEALS.map((_, s) => s).filter(s => !eaten(d, s)); mpLog(d, l, `${plural(l.length, 'meal')} added to your diary.`); };
/* Everything the next seven days need, by aisle. Cooked and drained weights are turned back into what is bought. */
const RAW = { rice: 2.6, pasta: 2.2, spud: .75 };
function shopList() {
  const { shop } = mplan(), by = {};
  for (const d of mpDays()) for (const m of mealDay(d).meals) for (const i of m.items) { const o = by[i.role] ||= { role: i.role, f: i.f, g: 0, n: 0 }; o.g += i.g; o.n += i.n; }
  return MEAL_AISLES.map(a => [a, Object.values(by).filter(o => MEAL_FOODS[o.role].aisle === a).map(o => { const g = o.g / (RAW[o.role] && o.f.note ? RAW[o.role] : 1); return { ...o, need: o.n ? `${o.n} ${(o.f.sn.split(',')[0]) + (o.n > 1 ? 's' : '')}` : `${g >= 1000 ? fmt(g / 1000, 1) + (['oatmilk', 'coco'].includes(o.role) ? ' litres' : ' kg') : Math.ceil(g / 10) * 10 + (['oatmilk', 'coco', 'oil'].includes(o.role) ? ' ml' : ' g')}` }; })]).filter(([, l]) => l.length);
}
A.mpList = () => Sheets.open(`${SHOPS[mplan().shop]} shopping list`, () => { const got = mplan().got, l = shopList(); return `<p class="mute">What the next seven days use, at your portions. Tick things off as you go.</p><button class="btn s w" data-a="slWeek">Copy these to my own list</button>${l.map(([a, xs]) => `<h3>${a}</h3><div>${xs.map(o => `<button class="li tick" data-a="mpGot" data-v="${o.role}" role="checkbox" aria-checked="${!!got[o.role]}"><i>${got[o.role] ? I('check') : ''}</i><div><b>${esc(o.f.n)}</b><small>${esc(o.f.b)}</small></div><span class="num amt">${esc(o.need)}</span></button>`).join('')}</div>`).join('')}${Object.keys(got).length ? '<button class="btn t" data-a="mpClear">Untick everything</button>' : ''}`; }, { tall: true });
A.mpGot = v => { const got = { ...mplan().got }; if (got[v]) delete got[v]; else got[v] = 1; setMplan({ got }); Sheets.refresh(); }; A.mpClear = () => { setMplan({ got: {} }); Sheets.refresh(); };

/* ---------- sharing a food with everyone ----------
   Tally has no server. Shared foods go to Open Food Facts, the public database every copy of the app already looks in.
   The sign-in is the person's own free account, kept on this device only and sent to no one else. */
const Share = {
  acc() { try { return JSON.parse(Local.get('tally-off')) || null; } catch (e) { return null; } },
  can: () => Foods.canLive,
  async post(path, o) { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000); try { return await fetch('https://world.openfoodfacts.org/cgi/' + path, { method: 'POST', body: new URLSearchParams(o), signal: ac.signal, credentials: 'omit' }); } finally { clearTimeout(t); } },
  /* 'ok', 'exists' (someone got there first, so theirs is left alone), 'auth', 'offline' or 'error' */
  async send(f) {
    const a = this.acc(); if (!a) return 'auth';
    try {
      const j = await Foods.live(`https://world.openfoodfacts.org/api/v2/product/${f.code}.json?fields=code,product_name,product_name_en,brands,nutriments`);
      if (j?.product && j.status !== 0 && !Foods.fromOFF({ ...j.product, code: f.code }).partial) return 'exists';
      const u = Local.get('tally-uuid') || uid() + uid(); Local.set('tally-uuid', u);
      const o = { user_id: a.u, password: a.p, code: f.code, lang: 'en', lc: 'en', product_name: f.n, ...(f.b ? { add_brands: f.b } : {}), add_countries: 'United Kingdom', nutrition_data_per: '100g', ...(f.sg ? { serving_size: `${f.sg} ${base(f)}` } : {}), comment: 'Added from the label with Tally', app_name: 'Tally', app_version: APP_VERSION, app_uuid: u };
      const N = { k: ['energy-kcal', 'kcal'], p: ['proteins', 'g'], c: ['carbohydrates', 'g'], f: ['fat', 'g'], sa: ['saturated-fat', 'g'], su: ['sugars', 'g'], fi: ['fiber', 'g'], sl: ['salt', 'g'] };
      for (const k of f.told || []) { o[`nutriment_${N[k][0]}`] = f[k]; o[`nutriment_${N[k][0]}_unit`] = N[k][1]; }
      const r = await this.post('product_jqm2.pl', o); if (r.status === 401 || r.status === 403) return 'auth'; if (!r.ok) return 'error';
      const s = await r.json().catch(() => null); return s && +s.status === 1 ? 'ok' : /password|user/i.test(s?.status_verbose || '') ? 'auth' : 'error';
    } catch (e) { return 'offline'; }
  },
  async one(id) {
    const f = Store.get('f-' + id); if (!f) return; const r = await this.send(f), now = Store.get('f-' + id); if (!now) return r;
    Store.put('f-' + id, { ...now, sh: r === 'ok' || r === 'exists' ? 'done' : 'wait' });
    toast({ ok: `${f.n} is now shared. Anyone who scans it will find it.`, exists: `${f.n} was already in the shared database.`, auth: 'Saved for you. Sign in again to share it.', offline: 'Saved for you. It will be shared when you are back online.', error: 'Saved for you. The shared database did not accept it, so it will try again later.' }[r]);
    if (r === 'auth') shareSetup(() => this.one(id)); return r;
  },
  async retry() { if (!this.can() || !this.acc() || navigator.onLine === false) return; for (const f of Store.all('f-').filter(f => f.sh === 'wait')) { const r = await this.send(f), now = Store.get('f-' + f.id); if (r !== 'ok' && r !== 'exists') break; if (now) Store.put('f-' + f.id, { ...now, sh: 'done' }); } },
};
let shareNext = null;
function shareSetup(next) {
  shareNext = next || null; const a = Share.acc();
  Sheets.open('Sharing foods', () => `<p>Foods you share go to Open Food Facts, the free public database Tally looks in. Anyone using Tally, or any app built on it, can then scan them.</p>${a ? `<p class="card">Signed in as <b>${esc(a.u)}</b>.</p>` : ''}<a class="btn s w" href="https://world.openfoodfacts.org/cgi/user.pl" target="_blank" rel="noopener">Create a free account</a>${field('offu', 'Username (not your email)', a?.u, { text: 1 })}<label class="fld"><span>Password</span><input id="offp" type="password" autocomplete="current-password"></label><p id="offm" role="alert"></p><button class="btn w" data-a="shareIn">Sign in</button>${a ? '<button class="btn t" data-a="shareOut">Sign out on this device</button>' : ''}<p class="mute sm">Shared entries are public and show that username. The sign-in stays on this device, is left out of backups and only goes to Open Food Facts. Use a password you do not use anywhere else.</p>`, { tall: true });
}
A.shareSetup = () => shareSetup(); A.shareOut = () => { Local.set('tally-off', ''); Sheets.close(); Sheets.refresh(); toast('Signed out.'); };
A.shareIn = async (_, __, b) => {
  const u = $('#offu').value.trim(), p = $('#offp').value, say = t => { const m = $('#offm'); if (m) m.textContent = t; }; if (!u || !p) return say('Enter your username and password.'); if (u.includes('@')) return say('Use your username, not your email address.');
  b.disabled = true; say('Checking…'); let r = null; try { r = await Share.post('session.pl', { user_id: u, password: p, body: '0' }); } catch (e) {} b.disabled = false;
  if (!r) return say('Could not reach Open Food Facts. Check your connection and try again.'); if (r.status === 401 || r.status === 403) return say('That username and password did not match.'); if (!r.ok) return say('Open Food Facts is busy. Try again in a minute.');
  Local.set('tally-off', JSON.stringify({ u, p })); const n = shareNext; shareNext = null; Sheets.close(); Sheets.refresh(); toast('Signed in.'); if (n) n(); else Share.retry();
};
addEventListener('online', () => Share.retry());
