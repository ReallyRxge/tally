/* Tally rest push: sends one phone one "Rest over" notification after a set number of milliseconds.
   It is told a push address and a delay, never what the workout is. It makes its own keys the first time it runs. */
import { DurableObject } from 'cloudflare:workers';

const HOSTS = /^(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.push\.apple\.com|[\w-]+\.notify\.windows\.com)$/;
const MAX = 3600e3, LATE = 60e3;
const enc = new TextEncoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const EC = { name: 'ECDSA', namedCurve: 'P-256' }, DH = { name: 'ECDH', namedCurve: 'P-256' };

async function token(origin, k, site) {   // VAPID, RFC 8292
  const body = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(enc.encode(JSON.stringify({ aud: origin, exp: Math.floor(Date.now() / 1000) + 6 * 3600, sub: site })));
  const key = await crypto.subtle.importKey('jwk', k.priv, EC, false, ['sign']);
  return `vapid t=${body}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(body)))}, k=${k.pub}`;
}
async function seal(text, keys) {         // aes128gcm, RFC 8291
  const theirs = un64(keys.p256dh), auth = un64(keys.auth), salt = crypto.getRandomValues(new Uint8Array(16));
  const me = await crypto.subtle.generateKey(DH, true, ['deriveBits']), mine = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey));
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, DH, false, []) }, me.privateKey, 256);
  const hk = async (ikm, salt, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
  const ikm = await hk(shared, auth, join(enc.encode('WebPush: info\0'), theirs, mine), 32);
  const cek = await hk(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hk(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), mine, ct);
}

export class Rest extends DurableObject {
  /* One object called "keys" holds the key pair. */
  async keys() {
    let k = await this.ctx.storage.get('k'); if (k) return k;
    return this.ctx.blockConcurrencyWhile(async () => {
      if (k = await this.ctx.storage.get('k')) return k;
      const p = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']); k = { pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), priv: await crypto.subtle.exportKey('jwk', p.privateKey) };
      await this.ctx.storage.put('k', k); return k;
    });
  }
  /* One object per phone holds at most one waiting notification. n rises with every request, so a late one cannot undo a newer one. */
  async plan(sub, wait, n) {
    if (n <= (await this.ctx.storage.get('n') || 0)) return; await this.ctx.storage.put('n', n);
    if (!wait) { await this.ctx.storage.delete('job'); return this.ctx.storage.deleteAlarm(); }
    const at = Date.now() + wait; await this.ctx.storage.put('job', { sub, at }); await this.ctx.storage.setAlarm(at);
  }
  async alarm() {
    const j = await this.ctx.storage.get('job'); if (!j) return; if (Date.now() - j.at > LATE) return this.ctx.storage.delete('job');
    const k = await this.env.REST.get(this.env.REST.idFromName('keys')).keys(), body = await seal('{"rest":1}', j.sub.keys);
    const r = await fetch(j.sub.endpoint, { method: 'POST', body, headers: { TTL: '60', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: await token(new URL(j.sub.endpoint).origin, k, this.env.SITE) } });
    if (r.status >= 500 || r.status === 429) throw Error('push service said ' + r.status);   // Cloudflare tries again
    if (!r.ok) console.log('refused', r.status, (await r.text()).slice(0, 200)); await this.ctx.storage.delete('job');
  }
}

export default {
  async fetch(req, env) {
    const site = new URL(env.SITE).origin, cors = { 'Access-Control-Allow-Origin': site, 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    const say = (o, status = 200) => Response.json(o, { status, headers: cors }), box = n => env.REST.get(env.REST.idFromName(n));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method === 'GET') return say({ tally: 'push', key: (await box('keys').keys()).pub });
    if (req.method !== 'POST' || req.headers.get('Origin') !== site) return say({ error: 'no' }, 403);
    try {
      const raw = await req.text(); if (raw.length > 4000) throw 0; const { sub, wait, n } = JSON.parse(raw), u = new URL(sub.endpoint);
      if (u.protocol !== 'https:' || u.port || !HOSTS.test(u.hostname) || un64(sub.keys.p256dh).length !== 65 || un64(sub.keys.auth).length !== 16 || !(wait >= 0 && wait <= MAX) || !(n > 0 && n < Date.now() + 86400e3)) throw 0;
      const id = b64(await crypto.subtle.digest('SHA-256', enc.encode(sub.endpoint)));
      await box('p-' + id).plan({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, wait, n); return say({ ok: true });
    } catch (e) { return say({ error: 'bad request' }, 400); }
  },
};
