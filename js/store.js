/* Records live in memory, are saved to this device (IndexedDB), and, when the page runs as a
   Claude artifact, are copied to the viewer's private cloud store. Newest write of a record wins. */
const Store = {
  docs: new Map(), idb: null, cloud: null, status: 'device', lastT: 0, queue: new Map(), busy: false, onRemote: null, err: '',
  async open() {
    try {
      this.idb = await new Promise((ok, no) => { const r = indexedDB.open('tally', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); setTimeout(() => no(new Error('timeout')), 4000); });
      await new Promise((ok, no) => { const c = this.idb.transaction('docs').objectStore('docs').openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return ok(); this.docs.set(x.key, x.value); this.lastT = Math.max(this.lastT, x.value._t || 0); x.continue(); }; c.onerror = () => no(c.error); });
    } catch (e) { this.idb = null; this.status = 'memory'; }
    try { navigator.storage?.persist?.(); } catch (e) {}
  },
  get(id) { const d = this.docs.get(id); return d && !d._x ? d : null; },
  all(prefix) { const o = []; for (const [k, v] of this.docs) if (!v._x && k.startsWith(prefix)) o.push(v); return o; },
  put(id, body) {
    this.lastT = Math.max(Date.now(), this.lastT + 1);
    const d = { ...JSON.parse(JSON.stringify(body)), _t: this.lastT };   // a copy, so later edits to body cannot leak in
    this.docs.set(id, d); this.local(id, d); this.push(id); return d;
  },
  del(id) { if (this.docs.has(id)) { this.lastT = Math.max(Date.now(), this.lastT + 1); const d = { _x: true, _t: this.lastT }; this.docs.set(id, d); this.local(id, d); this.push(id); } },
  local(id, d) { if (!this.idb) return; try { const tx = this.idb.transaction('docs', 'readwrite'); tx.objectStore('docs').put(JSON.parse(JSON.stringify(d)), id); tx.onabort = () => { this.err = 'This device is out of storage space.'; }; } catch (e) { this.err = 'Could not save on this device.'; } },
  push(id) { if (!this.cloud) return; this.queue.set(id, true); this.flush(); },
  async flush() {
    if (this.busy || !this.cloud) return; this.busy = true; await new Promise(r => setTimeout(r, 700));
    let fails = 0;
    while (this.queue.size && fails < 5) {
      const id = this.queue.keys().next().value; this.queue.delete(id);
      try { await this.cloud.doc(id).set(JSON.parse(JSON.stringify(this.docs.get(id)))); fails = 0; }
      catch (e) {
        if (['invalid_argument', 'quota_exceeded', 'revoked', 'not_granted'].includes(e?.code)) { this.status = 'device'; this.err = e.code === 'quota_exceeded' ? 'Cloud copy is full. Everything is still saved on this device.' : 'Cloud copy is not available here. Everything is still saved on this device.'; this.cloud = null; break; }
        this.queue.set(id, true); fails++; await new Promise(r => setTimeout(r, 1500 * 2 ** fails));
      }
    }
    this.busy = false;
    if (this.queue.size && this.cloud) setTimeout(() => this.flush(), 60000);
  },
  merge(id, d) {
    if (!d || !d._t) return false; const mine = this.docs.get(id);
    if (mine && (mine._t || 0) >= d._t) return false;
    d = JSON.parse(JSON.stringify(d)); this.docs.set(id, d); this.lastT = Math.max(this.lastT, d._t); this.local(id, d); return true;
  },
  /* Resolves true once the cloud copy has been read in full. */
  async connect() {
    if (!window.claude?.use) return false;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return false;
    const uid = await user.id(); if (!uid) return false;
    const col = db.collection('data/users/' + uid), have = new Map(); let after = 0;
    for (;;) { const s = await col.where('_t', '>', after).orderBy('_t').limit(1000).get(); for (const x of s.docs) { const b = x.data(); have.set(x.id, b._t); after = Math.max(after, b._t); this.merge(x.id, b); } if (s.docs.length < 1000) break; }
    this.cloud = col; this.status = 'cloud'; this.err = '';
    for (const [id, d] of this.docs) if ((d._t || 0) > (have.get(id) || 0)) this.queue.set(id, true);
    this.flush();
    col.where('_t', '>', Date.now() - 864e5).onSnapshot(s => { let ch = false; for (const c of s.docChanges()) if (c.type !== 'removed' && this.merge(c.doc.id, c.doc.data())) ch = true; if (ch) this.onRemote?.(); }, () => {});
    return true;
  },
  dump() { return { app: 'tally', version: 1, saved: new Date().toISOString(), docs: Object.fromEntries([...this.docs].filter(([, d]) => !d._x)) }; },
  restore(o) { if (o?.app !== 'tally' || typeof o.docs !== 'object') throw new Error('That is not a Tally backup file.'); let n = 0; for (const id in o.docs) if (/^[\w.:-]{1,80}$/.test(id) && o.docs[id] && typeof o.docs[id] === 'object') { this.put(id, o.docs[id]); n++; } return n; },
};
