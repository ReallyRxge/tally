/* Food sources: built-in tables first, then Open Food Facts live when the network allows it. */
const Foods = {
  list: null, loading: null, shards: {}, full: false, canLive: !(window.claude && window.claude.use),
  rows(text, src) { const r = parseCSV(text), h = r[0]; return r.slice(1).map(a => { const o = { src }; h.forEach((k, i) => { if (['n', 'b', 'code', 'cat', 'sn'].includes(k)) { if (a[i]) o[k] = a[i]; } else if (a[i] !== '' && a[i] !== undefined) o[k] = +a[i]; }); return o; }); },
  async file(p) { const r = await fetch(p); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); },
  load() { return this.loading ||= Promise.all([this.file('data/generic.csv'), this.file('data/popular.csv'), this.file('data/takeaway.csv')]).then(([g, p, t]) => { this.list = [...STAPLES, ...this.rows(t, 'take'), ...this.rows(g, 'generic'), ...this.rows(p, 'uk')].map(this.index); return this.list; }).catch(e => { this.loading = null; this.list ||= STAPLES.map(this.index); throw e; }); },
  index(f) { f.q ||= norm(f.n + ' ' + (f.b || '')) + (f.src === 'take' ? ' ' + norm(`${f.b} ${f.n}`.replace(/['’]/g, '')) : '');   // so "nandos" finds Nando's
    return f; },
  async shard(k) { return this.shards[k] ||= this.rows(await this.file(`data/uk/${k}.csv`), 'uk'); },
  /* Every UK product, for searching beyond the popular ones and for use without signal. */
  async loadAll(progress) {
    if (this.full) return; await this.load(); let done = 0; const keys = [...Array(100).keys()].map(pad2), next = async () => { while (keys.length) { await this.shard(keys.shift()); progress(++done); } };
    await Promise.all([next(), next(), next(), next(), next(), next()]);
    const have = new Set(this.list.map(f => f.code).filter(Boolean));
    for (const k in this.shards) for (const f of this.shards[k]) if (!have.has(f.code)) this.list.push(this.index(f));
    this.full = true;
  },
  search(q, extra, limit = 40, only) {
    const words = norm(q).split(' ').filter(Boolean); if (!words.length) return [];
    const hits = [], pool = [...extra.map(this.index), ...(this.list || STAPLES.map(this.index))];
    for (let i = 0; i < pool.length; i++) {
      const f = pool[i]; if (only && !only(f)) continue; let s = 0, ok = true; const pad = ' ' + f.q;
      for (const w of words) { const at = pad.indexOf(' ' + w); if (at < 0) { ok = false; break; } s += at === 0 ? 0 : 6 + Math.min(at, 40) / 10; if (!(pad + ' ').includes(' ' + w + ' ')) s += 3; }
      if (!ok) continue;
      s += (f.src === 'take' ? f.n.length : f.q.length) / 12 + ({ mine: -30, staple: -22, take: 5, generic: 4, uk: 2 + Math.min(i / 4000, 6) }[f.src] || 0);
      hits.push([s, f]);
    }
    const seen = new Set(), out = [];
    for (const [, f] of hits.sort((a, b) => a[0] - b[0])) { const k = f.q + '|' + Math.round(f.k / 5); if (seen.has(k)) continue; seen.add(k); out.push(f); if (out.length >= limit) break; }
    return out;
  },
  fromOFF(p) {
    const n = p.nutriments || {}, v = k => num(n[k + '_100g']); let k = v('energy-kcal'); if (k === null && v('energy') !== null) k = v('energy') / 4.184;
    const brand = Array.isArray(p.brands) ? p.brands[0] : (p.brands || '').split(',')[0];
    const f = { src: 'off', code: normCode(p.code || ''), n: (p.product_name_en || p.product_name || '').slice(0, 80), b: String(brand || '').replace(/^[a-z]{2}:(.*)/, (_, t) => t.replace(/-/g, ' ')).trim().slice(0, 30), k, p: v('proteins'), c: v('carbohydrates'), f: v('fat'), sa: v('saturated-fat'), su: v('sugars'), fi: v('fiber'), sl: v('salt') };
    f.partial = [f.k, f.p, f.c, f.f].includes(null) || !f.n; if (f.partial) f.told = FKEYS.filter(k => f[k] !== null); for (const key of FKEYS) f[key] ??= 0; f.k = Math.round(f.k);
    const sg = num(p.serving_quantity); if (sg > 0 && sg <= 1000) f.sg = sg; return f;
  },
  async live(url) { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 9000); try { const r = await fetch(url, { signal: ac.signal }); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } },
  /* {food} found, {missing:true} not in any database, {offline:true} built-in list missed and the live one could not be asked */
  async barcode(raw, mine) {
    const code = normCode(raw), own = mine.find(f => f.code === code); if (own) return { food: own };
    try { const f = (await this.shard(code.slice(-2).padStart(2, '0'))).find(f => f.code === code); if (f) return { food: f }; } catch (e) {}
    if (!this.canLive) return { offline: true };
    try {
      const j = await this.live(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(String(raw).replace(/\D/g, ''))}.json?fields=code,product_name,product_name_en,brands,nutriments,serving_quantity`);
      return j && j.product && j.status !== 0 ? { food: this.fromOFF({ ...j.product, code }) } : { missing: true };
    } catch (e) { return { offline: true }; }
  },
  async searchLive(q) {
    const F = 'code,product_name,product_name_en,brands,nutriments,serving_quantity', u = encodeURIComponent(q); let j;
    try { j = await this.live(`https://search.openfoodfacts.org/search?q=${u}&page_size=24&fields=${F}&langs=en`); }
    catch (e) { j = await this.live(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${u}&search_simple=1&action=process&json=1&page_size=24&fields=${F}`); }
    return (j?.hits || j?.products || []).map(p => this.fromOFF(p)).filter(f => !f.partial);
  },
};
/* Camera scanning: the browser's own detector where it exists (Android), ZXing elsewhere (iPhone). */
const Scan = {
  stream: null, on: false,
  lib() { return this._lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/zxing.min.js'; s.onload = () => ok(window.ZXing); s.onerror = () => { this._lib = null; no(new Error('Scanner did not load')); }; document.head.append(s); }); },
  async reader() {
    if (window.BarcodeDetector) try { const f = await BarcodeDetector.getSupportedFormats(); if (f.includes('ean_13')) { const d = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'].filter(x => f.includes(x)) }); return async c => (await d.detect(c))[0]?.rawValue; } } catch (e) {}
    const Z = await this.lib(), hints = new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A]], [Z.DecodeHintType.TRY_HARDER, true]]);
    const r = new Z.MultiFormatReader(); r.setHints(hints);
    return async c => { try { return r.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))).getText(); } catch (e) { return null; } };
  },
  async start(video, found) {
    this.stop(); this.on = true;
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    if (!this.on) { stream.getTracks().forEach(t => t.stop()); return; }
    this.stream = stream; video.srcObject = stream; await video.play();
    const read = await this.reader(), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); let last = '';
    while (this.on) {
      if (video.videoWidth) {
        const vw = video.videoWidth, vh = video.videoHeight, w = Math.round(vw * .86), h = Math.round(vh * .5); c.width = w; c.height = h; x.drawImage(video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, w, h);
        const code = await read(c).catch(() => null);
        if (code && validEAN(code)) { if (code === last) { this.stop(); found(code); return; } last = code; }
      }
      await new Promise(r => setTimeout(r, 120));
    }
  },
  stop() { this.on = false; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; },
  async photo(file) {
    const url = URL.createObjectURL(file), img = new Image(); img.src = url; try { await img.decode(); } finally { URL.revokeObjectURL(url); }
    const read = await this.reader(), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    for (const max of [1400, 900, 2200, 600]) for (const rot of [0, 1]) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
      c.width = rot ? h : w; c.height = rot ? w : h; x.save(); if (rot) { x.translate(h, 0); x.rotate(Math.PI / 2); } x.drawImage(img, 0, 0, w, h); x.restore();
      const code = await read(c).catch(() => null); if (code && validEAN(code)) return code;
    }
    return null;
  },
};
