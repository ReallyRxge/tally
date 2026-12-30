/* The person's own shopping list: anything they type, plus the meal plan's week if they want it. */
const slist = () => clone(Store.get('shop')?.items || []);
const slPut = items => { Store.put('shop', { items }); slDraw(); };
const slSame = (a, b) => norm(a) === norm(b);
const slRow = x => `<div class="li swp" data-id="${esc(x.id)}"><button class="g tick" data-a="slTick" data-v="${esc(x.id)}" role="checkbox" aria-checked="${!!x.got}"><i>${x.got ? I('check') : ''}</i><span><b>${esc(x.n)}</b>${x.q ? `<small>${esc(x.q)}</small>` : ''}</span></button><button class="ib" data-a="slEdit" data-v="${esc(x.id)}" aria-label="Edit ${esc(x.n)}">${I('edit')}</button></div>`;
function slHTML() {
  const l = slist(), todo = l.filter(x => !x.got), got = l.filter(x => x.got);
  return `${l.length ? `<div class="row sp"><b>${todo.length} to buy</b><button class="btn t" data-a="slAll">Clear list</button></div>` : ''}${todo.map(slRow).join('') || `<p class="mute">${got.length ? 'Everything is ticked off.' : 'Your list is empty. Type something above to start.'}</p>`}${got.length ? `<h3 style="margin-top:22px">Got it</h3>${got.map(slRow).join('')}<button class="btn s w" data-a="slClear" style="margin-top:14px">Remove ticked items</button>` : ''}${l.length ? '<p class="mute sm" style="margin-top:12px">Swipe an item left to delete it.</p>' : ''}`;
}
/* Only the list is redrawn, so the keyboard stays up while adding several things. */
const slDraw = () => { const el = $('#sl'); if (el) el.innerHTML = slHTML(); const c = $('#slcount'); if (c) c.textContent = slCount(); };
const slCount = () => { const n = slist().filter(x => !x.got).length; return n ? `${plural(n, 'thing')} to buy` : 'Add anything you need'; };
A.slOpen = () => Sheets.open('My shopping list', () => `<div class="row"><input id="slq" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Rice 2 kg, washing up liquid…" aria-label="Add an item"><button class="btn" style="flex:none" data-a="slAdd">Add</button></div><div id="sl" style="margin-top:10px">${slHTML()}</div><button class="btn t" data-a="slWeek">Add this week’s meal plan food</button>`, { tall: true, focus: '#slq' });
A.slAdd = () => {
  const el = $('#slq'), n = el.value.trim().replace(/\s+/g, ' '); el.focus(); if (!n) return toast('Type what you need.');
  const l = slist(), old = l.find(x => slSame(x.n, n)); if (old && !old.got) { el.value = ''; return toast(`${old.n} is already on your list.`); }
  slPut([...l.filter(x => x !== old), old ? { ...old, got: 0 } : { id: uid(), n }]); el.value = '';
};
A.slTick = v => { const l = slist(), x = l.find(x => x.id === v); if (!x) return; x.got = x.got ? 0 : 1; slPut(l); $(`#sl [data-a=slTick][data-v="${v}"]`)?.focus({ preventScroll: true }); };
A.slClear = () => { const old = slist(), l = old.filter(x => !x.got); slPut(l); toast(`${plural(old.length - l.length, 'item')} removed.`, () => slPut([...slist(), ...old.filter(x => x.got)])); };
A.slEdit = v => { const x = slist().find(x => x.id === v); if (x) Sheets.open('Edit item', () => `${field('sln', 'Item', x.n, { text: 1 })}${field('slqty', 'Amount (optional)', x.q, { text: 1, ph: '2 packs' })}<button class="btn w" data-a="slSave" data-v="${esc(v)}">Save</button><button class="btn s w" data-a="slDel" data-v="${esc(v)}">Remove from list</button>`); };
A.slSave = v => { const l = slist(), x = l.find(x => x.id === v), n = $('#sln').value.trim().slice(0, 80); if (!n) return toast('Give it a name.'); if (x) { x.n = n; x.q = $('#slqty').value.trim().slice(0, 40); } Sheets.close(); slPut(l); };
A.slAll = () => ask('Clear your shopping list?', `This removes ${plural(slist().length, 'item')}, ticked or not.`, 'Clear list', () => { const old = slist(); slPut([]); toast('List cleared.', () => slPut([...old, ...slist()])); });
A.slDel = v => { Sheets.close(); slDrop(v); };
const slDrop = v => { const l = slist(), i = l.findIndex(x => x.id === v), x = l[i]; if (!x) return; l.splice(i, 1); slPut(l); toast(`${x.n} removed.`, () => { const n = slist(); n.splice(i, 0, x); slPut(n); }); };
/* Food already on the list gets the new amount instead of a second line. */
A.slWeek = () => {
  const l = slist(), before = clone(l), all = shopList().flatMap(([, xs]) => xs); let added = 0;
  for (const o of all) { const n = o.f.b && !norm(o.f.n).includes(norm(o.f.b)) ? `${o.f.n}, ${o.f.b}` : o.f.n, x = l.find(x => slSame(x.n, n)); if (x) { x.q = o.need; x.got = 0; } else { l.push({ id: uid(), n, q: o.need }); added++; } }
  slPut(l); toast(added ? `${plural(added, 'item')} added to your list.` : 'Already on your list. Amounts updated.', () => slPut(before));
};
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'slq' && !e.isComposing) { e.preventDefault(); A.slAdd(); } });
