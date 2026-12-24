/* Restaurant meals, from data/takeaway.csv (built by tools/takeaways.py from each chain's own published figures). */
const CHAINS = [["Nando's", 'read from its website menu, December 2026'], ["Pepe's", 'read from its nutrition page, December 2026'], ['KFC', 'from its November 2026 nutrition guide'], ["Domino's", 'from its guide dated 16 November 2026'], ['Greggs', 'read from its website, December 2026'], ['Subway', 'read from its website, December 2026'], ['Burger King', 'from its December 2026 nutrition list']];
let tkC = '', tkP = '';   // chain and pizza being looked at
const takeaways = () => (Foods.list || []).filter(f => f.src === 'take');
const tkRow = (f, i) => `<div class="li"><button class="g" data-a="pickFood" data-v="${i}"><b>${esc(f.n)}</b><small>${esc([tkC ? '' : f.b, unitOf(f), `${fmt(f.p * f.sg / 100)} g protein`].filter(Boolean).join(', '))}</small></button><span class="num">${fmt(f.k * f.sg / 100)}</span>${building() ? '' : `<button class="ib" data-a="tkAdd" data-v="${i}" aria-label="Add ${esc(f.n)}">${I('plus')}</button>`}</div>`;
function tkList(q) {
  const all = takeaways(), src = CHAINS.find(c => c[0] === tkC); fl = [];
  if (!all.length) return `<p class="mute">${esc(fnote || 'Loading the menus…')}</p>`;
  const nav = chips('tkChain', [['', 'All places'], ...CHAINS.map(([c]) => [c, c])], tkC), row = f => tkRow(f, fl.push(f) - 1);
  if (q) { const hit = Foods.search(q, [], 60, f => f.src === 'take' && (!tkC || f.b === tkC)); return nav + (hit.map(row).join('') || '<p>Nothing on these menus matches. Try fewer words.</p>'); }
  if (!tkC) return nav + CHAINS.map(([c]) => `<button class="li" data-a="tkChain" data-v="${esc(c)}"><div><b>${esc(c)}</b><small>${new Set(all.filter(f => f.b === c).map(f => f.cat === 'Pizza' ? f.n.split(', ')[0] : f.n)).size} items</small></div></button>`).join('') + '<p class="mute sm">The restaurants’ own published figures. Recipes and branches vary, so treat them as a close guide. Somewhere else? Use Photo, or Quick add if you know the calories.</p>';
  const mine = all.filter(f => f.b === tkC);
  if (tkP) return `<button class="btn s w" data-a="tkPizza" data-v="">Back to ${esc(tkC)}</button><h3>${esc(tkP)}, per slice</h3>` + mine.filter(f => f.cat === 'Pizza' && f.n.split(', ')[0] === tkP).map(row).join('');
  return nav + [...new Set(mine.map(f => f.cat))].map(c => `<h3>${esc(c)}</h3>` + (c === 'Pizza' ? [...new Set(mine.filter(f => f.cat === c).map(f => f.n.split(', ')[0]))].map(n => `<button class="li" data-a="tkPizza" data-v="${esc(n)}"><div><b>${esc(n)}</b><small>Choose size and crust</small></div></button>`).join('') : mine.filter(f => f.cat === c).map(row).join(''))).join('') + `<p class="mute sm">${esc(tkC)}’s own figures, ${esc(src[1])}.</p>`;
}
const tkShow = () => { fDraw(); const b = $('#flist')?.closest('.body'); if (b) b.scrollTop = 0; };
A.tkChain = v => { tkC = v; tkP = ''; tkShow(); };
A.tkPizza = v => { tkP = v; tkShow(); };
/* One portion straight in, with the list left open for the rest of the order. */
A.tkAdd = v => { const f = fl[+v], d = day(), e = { id: uid(), m: fMeal, fd: compact(f), g: f.sg, sv: true }; addEntries([e], d); render(); toast(`${f.n} added to ${MEALS[fMeal].toLowerCase()}.`, () => { delEntries([e.id], d); render(); }); };
