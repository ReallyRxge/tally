const test = require('node:test'), assert = require('node:assert'), fs = require('fs');
const [h, ...rows] = fs.readFileSync(__dirname + '/../data/takeaway.csv', 'utf8').trim().split('\n').map(l => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '')));
const all = rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
test('every takeaway row is complete and adds up', () => {
  for (const f of all) { for (const k of ['k', 'p', 'c', 'f', 'sg']) assert.ok(f[k] !== '' && Number.isFinite(+f[k]), f.n + ' ' + k); const e = 4 * f.p + 4 * f.c + 9 * f.f + 2 * (+f.fi || 0); assert.ok(Math.abs(f.k - e) <= Math.max(25, f.k * .15) || /Macho Peas|Ultimate Philly Cheese|Chipotle Cheesy Bites|Falafel Bites|^Mustard$/.test(f.n), `${f.b} ${f.n}: ${f.k} kcal, ${e} from macros`); }   // those are like that at the source
});
test('known published portions', () => { for (const [b, n, k] of [["Nando's", 'Chicken Butterfly', 332], ["Pepe's", '1/4 Chicken', 399], ['KFC', 'Zinger Burger', 468], ['Greggs', 'Sausage Roll', 347], ['Burger King', 'Whopper', 595], ['Subway', 'Chicken Breast, footlong', 596], ['Subway', 'Chicken Breast, 6-inch (half a footlong)', 298], ["Domino's", 'Absolute Banger, large Classic', 251]]) { const f = all.find(f => f.b === b && f.n === n); assert.equal(Math.round(f.k * f.sg / 100), k, n); } });
