/* Exercise demonstrations (positions are in demos.js), drawn in code: one jointed figure, posed by key positions and moved between them.
   Units are roughly centimetres, y is up, the floor is 0. Angles are degrees: a limb at 0 hangs down, 90 points forwards, 180 up;
   a torso at 0 is upright, positive leans forwards, -90 lies on its back.
   Side view: hip [x,y] or s (shoulder), t torso, h hand (elbow worked out) or ua/fa arm angles, f ankle or th/sh leg angles, ft foot pitch.
   A trailing 2 (h2, f2, ua2...) poses the far limb. Front view (v:1): mirrored, and ul/fl shorten a limb that points at you. */
const Demo = (() => {
  const L = { torso: 50, ua: 29, fa: 27, th: 44, sh: 43 }, R = Math.PI / 180, sin = a => Math.sin(a * R), cos = a => Math.cos(a * R);
  const add = (p, a, l) => [p[0] + l * sin(a), p[1] - l * cos(a)], up = (p, t, l) => [p[0] + l * sin(t), p[1] + l * cos(t)];
  const ik = (a, b, l1, l2, side) => { let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || .01; const m = Math.min(d, l1 + l2 - .05), e = Math.max(m, Math.abs(l1 - l2) + .05); dx /= d; dy /= d; const x = (l1 * l1 - l2 * l2 + e * e) / (2 * e), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)) * side; return [[a[0] + dx * x - dy * y, a[1] + dy * x + dx * y], [a[0] + dx * e, a[1] + dy * e]]; };

  /* ---- joints for one pose ---- */
  function side(p) {
    const t = p.t || 0, S = p.s || up(p.hip || [0, 95], t, L.torso), H = p.s ? up(p.s, t, -L.torso) : p.hip || [0, 95], J = { S, H, t, n: p.n ?? t * .8, N: up(S, p.n ?? t * .8, 20) };
    for (const k of ['', '2']) {
      const g = n => p[n + k] ?? p[n], own = k && ['h', 'hs', 'ua'].some(n => p[n + k] != null), src = k && !own ? '' : k, q = n => p[n + src];
      if (p.hb) { const h = up(S, t - 90, 10); [J['E' + k], J['W' + k]] = ik(S, h, L.ua, L.fa, 1); } else if (q('h') || q('hs')) { const h = q('h') || [S[0] + q('hs')[0], S[1] + q('hs')[1]]; [J['E' + k], J['W' + k]] = ik(S, h, L.ua, L.fa, q('e') || -1); }
      else { J['E' + k] = add(S, q('ua') || 0, L.ua); J['W' + k] = add(J['E' + k], q('fa') ?? q('ua') ?? 0, L.fa); }
      const lo = k && ['f', 'th'].some(n => p[n + k] != null) ? k : '';
      if (p['th' + lo] != null) { J['K' + k] = add(H, p['th' + lo], L.th); J['A' + k] = add(J['K' + k], p['sh' + lo] ?? p['th' + lo], L.sh); }
      else [J['K' + k], J['A' + k]] = ik(H, p['f' + lo] || [0, 8], L.th, L.sh, p.kn || 1);
      const ft = g('ft') || 0; J['T' + k] = [J['A' + k][0] + 17 * cos(ft) + 4 * sin(ft), J['A' + k][1] + 17 * sin(ft) - 4 * cos(ft)]; J['B' + k] = [J['A' + k][0] - 5 * cos(ft) + 4 * sin(ft), J['A' + k][1] - 5 * sin(ft) - 4 * cos(ft)];
      J['G' + k] = p.wr != null ? add(J['W' + k], p.wr, 6) : J['W' + k]; J.wr = p.wr;
    }
    return J;
  }
  function front(p) {
    const H = p.hip || [0, 95], tl = p.tl ?? 1, x = p.tx || 0, S = [H[0] + x, H[1] + L.torso * tl], up = p.up || 0, J = { S, H, N: [S[0] + x * .3, S[1] + (p.hd ?? 20)] };
    for (const [k, m] of [['', 1], ['2', -1]]) {
      const q = n => p[n + k] ?? p[n], s = [S[0] + 19 * m, S[1] - 3 + up], h = [H[0] + 9 * m, H[1]]; J['S' + k] = s; J['H' + k] = h;
      const own = k && p.h2 ? p.h2 : p.h && [p.h[0] * m, p.h[1]];
      if (own && !(k && p.ua2 != null)) [J['E' + k], J['W' + k]] = ik(s, own, L.ua * (p.ul || 1), L.fa * (p.fl || 1), m * (p.e || -1));
      else { const a = (l, g, len) => [l[0] + m * len * sin(g), l[1] - len * cos(g)]; J['E' + k] = a(s, q('ua') || 0, L.ua * (q('ul') || 1)); J['W' + k] = a(J['E' + k], q('fa') ?? q('ua') ?? 0, L.fa * (q('fl') || 1)); }
      const f = q('f') || [11, 8], F = k && p.f2 ? p.f2 : [f[0] * m, f[1]], kn = q('k'); J['A' + k] = F; J['K' + k] = kn ? [k && p.k2 ? p.k2[0] : kn[0] * m, k && p.k2 ? p.k2[1] : kn[1]] : ik(h, F, L.th, L.sh, m)[0]; J['G' + k] = J['W' + k];
    }
    J.C = S; J.M = H; return J;
  }

  /* ---- drawing: a person in a tee and shorts, built from shaped limbs ---- */
  let now = 0;   // where in the loop we are, for kit that moves by itself
  const n = v => v.toFixed(1), mid = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const ln = (c, w, ...ps) => `<path class="${c}" style="stroke-width:${w}" d="M${ps.map(p => n(p[0]) + ' ' + n(-p[1])).join('L')}"/>`;
  const dot = (c, p, r) => `<circle class="${c}" cx="${n(p[0])}" cy="${n(-p[1])}" r="${r}"/>`;
  /* a smooth closed outline through points */
  const smooth = q => { const m = q.length, g = i => q[(i + m) % m]; let s = `M${n(q[0][0])} ${n(-q[0][1])}`; for (let i = 0; i < m; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); s += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(-b[1] - (c[1] - a[1]) / 6)} ${n(c[0] - (d[0] - b[0]) / 6)} ${n(-c[1] + (d[1] - b[1]) / 6)} ${n(c[0])} ${n(-c[1])}`; } return s + 'Z'; };
  /* a limb from a to b: rows of [how far along, width to the front, width to the back] */
  const frameOf = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || .01; return (k, o) => [a[0] + dx * k - dy / d * o, a[1] + dy * k + dx / d * o]; };
  const shape = (a, b, rows, g = 0) => { const at = frameOf(a, b); return smooth([...rows.map(r => at(r[0], r[1] + g)), ...rows.slice().reverse().map(r => at(r[0], -r[2] - g))]); };
  const fill = (c, d) => `<path class="${c}" d="${d}"/>`;
  const shade = rows => rows.map(r => [r[0], -r[2] * .35, r[2]]);
  const belly = (a, b, k0, k1, c, h) => { const at = frameOf(a, b), u = [0, .2, .5, .8, 1], w = [.15, .75, 1, .7, .15]; return fill('dm', smooth([...u.map((x, i) => at(k0 + (k1 - k0) * x, c + h * w[i])), ...u.map((x, i) => at(k0 + (k1 - k0) * x, c - h * w[i])).reverse()])); };
  const UA = [[-.12, 4, 4], [.02, 7.200, 7.200], [.25, 7.400, 7.400], [.55, 6.200, 6.400], [.85, 4.900, 4.900], [1.080, 4, 4]], FA = [[-.12, 3.500, 3.500], [.05, 5, 5], [.28, 5.800, 5.200], [.62, 4.300, 4.200], [.86, 3.200, 3.200], [.96, 3, 3]];
  const TH = [[-.1, 7, 7], [.05, 9.800, 9.800], [.3, 9.800, 9], [.65, 7.500, 7], [.92, 6, 5.600], [1.060, 4.800, 4.600]], SH = [[-.1, 4.500, 4.500], [.04, 5.700, 5.800], [.25, 5, 7.600], [.5, 4.300, 6.300], [.8, 3.500, 3.700], [1.040, 3.400, 3.600]];
  const SHORT = [[-.12, 8, 8], [.05, 10.800, 10.900], [.3, 11, 10.300], [.52, 10, 9.600]], SLEEVE = [[-.16, 5, 5], [.02, 8.400, 8.400], [.25, 8.500, 8.500], [.4, 8, 8]];
  const TEE = [[-.12, 4, 6], [.02, 8.500, 10], [.2, 12.500, 11.500], [.45, 11, 9], [.7, 9.500, 8.500], [.95, 10, 11], [1.080, 9, 10.500]];
  const HEAD = `<path class="ds ol" d="M-9.500 2C-11-7-5-12.500 1.500-12C7-11.500 9.500-8 9.600-4L9.800-2.500L12.200 1.600C12.300 2.600 11 2.900 10.200 3L10.300 5L9.700 6L9.900 7.500C9.600 10.600 8 12.300 5 12.300C1 12.300-2 9.700-3.500 7C-6 7-9 6-9.500 2Z"/><path class="dk" d="M-1.500 1C-.5 4.500 3 5.200 6 4.900L10.100 4.800C10.600 10.600 8.600 13 5 12.900C0 12.600-3.400 9.300-3.700 5Z"/><path class="dk" d="M-9.900 3C-12-7-6-14.200 2-13.600C7.500-13.200 10.400-9.700 10-6.300C6-8.200 3-7.700 1-6L.6-.5L-1.300-1.400C-3-2-4.200 1-3.200 3.200L-4.600 7C-7.500 6.500-9.300 5.500-9.900 3Z"/><ellipse class="ds ol" cx="-1.700" cy="1.200" rx="2" ry="2.900"/><circle class="dk" cx="6.700" cy="-1.300" r="1"/><path class="dn" d="M4.700-4L8.900-3.800M7.300 7.500L9.700 7.300"/>`;
  const FACE = `<ellipse class="ds ol" cx="-8.800" cy="1" rx="2" ry="3"/><ellipse class="ds ol" cx="8.800" cy="1" rx="2" ry="3"/><path class="ds ol" d="M-8.400-3C-8.600 6-5 12.500 0 12.500C5 12.500 8.600 6 8.400-3C8-10 4.500-12.500 0-12.500C-4.500-12.500-8-10-8.400-3Z"/><path class="dk" d="M-8.500 1C-8 9-4.500 13.200 0 13.200C4.500 13.200 8 9 8.500 1C7 4.500 4 5.200 0 5.200C-4 5.200-7 4.500-8.500 1Z"/><path class="dk" d="M-8.900-1C-10-10-5-14 0-14C5-14 10-10 8.900-1C8-6 6-7.800 0-7.800C-6-7.800-8-6-8.900-1Z"/><circle class="dk" cx="-3.400" cy="-1.300" r="1.100"/><circle class="dk" cx="3.400" cy="-1.300" r="1.100"/><path class="dn" d="M-5.300-3.900L-1.900-3.900M5.300-3.900L1.900-3.900M0-.6L-.8 2.400L.8 2.400"/><path class="dv" d="M-2.300 8L2.300 8"/>`;
  const BACK = `<ellipse class="ds ol" cx="-8.800" cy="1" rx="2" ry="3"/><ellipse class="ds ol" cx="8.800" cy="1" rx="2" ry="3"/><path class="ds ol" d="M-7 0L-5 13L5 13L7 0Z"/><path class="dk" d="M-8.900 2C-10-10-5-14 0-14C5-14 10-10 8.900 2C8 8 4 9 0 9C-4 9-8 8-8.900 2Z"/>`;
  const put = (p, a, s) => `<g transform="translate(${n(p[0])} ${n(-p[1])}) rotate(${n(a)})">${s}</g>`;

  /* muscles: along the limb from, to, how far off the middle, how thick */
  const TM = { Chest: [.07, .42, 6.500, 5.500], Abs: [.42, .95, 5.500, 4], Lats: [.2, .68, -5.500, 5], 'Upper back': [.02, .38, -6.500, 4.800], Traps: [-.16, .16, -3.500, 4], 'Lower back': [.58, .95, -5, 4], Glutes: [.84, 1.180, -4.800, 5.600] };
  const LM = { Quads: ['t', .12, .92, 4, 4.800], Hamstrings: ['t', .15, .92, -4, 4.300], Adductors: ['t', .08, .65, 0, 4.500], Calves: ['s', .04, .6, -3.500, 3.800] }, AM = { Biceps: ['u', .28, .95, 2.600, 3.500], Triceps: ['u', .2, .92, -2.600, 3.500], Forearms: ['f', .02, .7, .5, 4.200], 'Front delts': ['u', -.14, .36, 3, 4.600], 'Side delts': ['u', -.16, .36, 0, 6], 'Rear delts': ['u', -.14, .36, -3, 4.600] };
  const legHot = (J, k, hot, v) => hot.map(m => { const x = LM[m]; if (!x) return ''; const [a, b] = x[0] === 't' ? [J['H' + k] || J.H, J['K' + k]] : [J['K' + k], J['A' + k]]; return belly(a, b, x[1], x[2], v ? (m === 'Adductors' ? (k ? 5 : -5) : 0) : x[3], v ? x[4] * 1.150 : x[4]); }).join('');
  const armHot = (J, k, hot, v) => hot.map(m => { const x = AM[m]; if (!x) return ''; const [a, b] = x[0] === 'u' ? [J['S' + k] || J.S, J['E' + k]] : [J['E' + k], J['W' + k]]; return belly(a, b, x[1], x[2], v ? 0 : x[3], v ? x[4] * 1.100 : x[4]); }).join('');
  function shoe(J, k, v) {
    const A = J['A' + k];
    if (v) { const m = k ? -1 : 1, p = (x, y) => [A[0] + x * m, A[1] + y], s = [p(-4.500, 4), p(4.500, 4), p(8, -2), p(8.500, -7), p(-5.500, -7), p(-5.500, -2)]; return fill('dt ol', smooth(s)) + ln('da', 2, p(-5, -6.500), p(8, -6.500)); }
    const B = J['B' + k], T = J['T' + k], l = Math.hypot(T[0] - B[0], T[1] - B[1]) || 1, u = [(T[0] - B[0]) / l, (T[1] - B[1]) / l], p = (x, y) => [B[0] + u[0] * x - u[1] * y, B[1] + u[1] * x + u[0] * y];
    return fill('dt ol', smooth([p(-2, 0), p(-2, 5), p(0, 10.500), p(8.500, 10.500), p(13, 6.500), p(21, 4.300), p(24, 1.200), p(23, -2.200), p(11, -2.600), p(-1, -2.600)])) + ln('da', 2.200, p(-1, -1.800), p(22.500, -1.500));
  }
  const leg = (J, k, v) => {
    const h = J['H' + k] || J.H, K = J['K' + k], A = J['A' + k], t = shape(h, K, TH), s = shape(K, A, SH), low = fill('dz', shape(K, A, shade(SH))) + shoe(J, k, v), high = fill('dz', shape(h, K, shade(TH))) + fill('dh ol', shape(h, K, SHORT)) + fill('dz', shape(h, K, shade(SHORT)));
    return v && K[1] > h[1] ? fill('ol', t) + fill('ds', t) + high + fill('ds ol', s) + low : fill('ol', t) + fill('ol', s) + fill('ds', s) + fill('ds', t) + low + high;
  };
  const arm = (J, k) => { const s = J['S' + k] || J.S, E = J['E' + k], W = J['W' + k], u = shape(s, E, UA), f = shape(E, W, FA); return fill('ol', u) + fill('ol', f) + fill('ds', u) + fill('ds', f) + fill('dz', shape(E, W, shade(FA))) + fill('dz', shape(s, E, shade(UA))) + fill('de2 ol', shape(s, E, SLEEVE)) + fill('dz', shape(s, E, shade(SLEEVE))); };
  /* A closed hand. Seen from the front of the fingers it wraps a handle lying along g; seen end-on it is a side-on fist; on the floor it lies flat. */
  const fore = (J, k) => { const E = J['E' + k], W = J['W' + k]; return Math.atan2(W[0] - E[0], -(W[1] - E[1])) / R; };
  function hand(J, k, d) {
    const G = J['G' + k], W = J['W' + k], w = G !== W, a = w ? J.wr : fore(J, k), cap = (c, p, q, z) => ln(c, z, p, q);
    if (W[1] < 7.500 && !d.v && !w) { const p = [W[0] - 3, W[1] - 2.500], q = [W[0] + 8, W[1] - 3.500]; return cap('ho', W, p, 8) + cap('ho', p, q, 6.500) + cap('hs', W, p, 6) + cap('hs', p, q, 4.500); }
    if (d.fistEnd) { const u = [sin(a), -cos(a)], v = [cos(a), sin(a)], p = (x, y) => [G[0] + u[0] * x + v[0] * y, G[1] + u[1] * x + v[1] * y]; return fill('ds ol', smooth([p(-6, -3), p(-2, -5.200), p(3.500, -5), p(6, -1.500), p(5.500, 3), p(1.500, 5.500), p(-3, 5), p(-6, 3)])) + `<path class="hl" d="M${n(p(4.500, 3.500)[0])} ${n(-p(4.500, 3.500)[1])}Q${n(p(-.5, 5)[0])} ${n(-p(-.5, 5)[1])} ${n(p(-.5, 0)[0])} ${n(-p(-.5, 0)[1])}"/>`; }
    const g = d.g ?? a + 90, x = [sin(g), -cos(g)]; let y = [cos(g), sin(g)]; if (y[0] * sin(a) - y[1] * cos(a) < 0) y = [-y[0], -y[1]];
    const at = (p, q) => [G[0] + x[0] * p + y[0] * q, G[1] + x[1] * p + y[1] * q], f = [-4.200, -1.400, 1.400, 4.200], both = c => f.map((o, i) => cap(c, at(o, -2.800), at(o, i === 0 || i === 3 ? 2.200 : 3), c === 'ho' ? 4.800 : 3)).join('');
    return cap('ho', at(-3, -3.500), at(3, -3.500), 6) + both('ho') + cap('hs', at(-3.200, -3.500), at(3.200, -3.500), 4.200) + both('hs') + f.slice(1).map((o, i) => ln('hl', .8, at(o - 1.400, -1.500), at(o - 1.400, 3.500))).join('');
  }

  /* Kit. Each item is [kind, ...]; a point is [x,y] or the name of a joint. */
  const two = (c, w, a, b) => ln('do', w + 2, a, b) + ln(c, w, a, b);
  const disc = (p, r) => dot('dw ol', p, r) + dot('dw3', p, r * .78) + dot('dw2', p, r * .34) + dot('dw ol', p, 2.600);
  const rect = (c, x, y, w, h, r = 3) => `<rect class="${c}" x="${n(x)}" y="${n(-(y + h))}" width="${n(w)}" height="${n(h)}" rx="${r}"/>`;
  const KIT = {
    pad: (J, P, a, b, w = 7) => two('dp', w, P(a), P(b)), bar: (J, P, a, b, w = 4) => two('de', w, P(a), P(b)), rod: (J, P, a, b, w = 3) => two('dr', w, P(a), P(b)),
    /* a cable ends in a stirrup, so the handle sits in the hand */
    cable: (J, P, a, b = 'W') => { const p = P(a), q = P(b); let o = ''; if (/^W/.test(b)) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(p[0] - q[0]) / l, (p[1] - q[1]) / l], at = (x, y) => [q[0] + u[0] * x - u[1] * y, q[1] + u[1] * x + u[0] * y]; o = ln('dc', 1.800, at(0, -7), at(12, 0), at(0, 7)) + two('dr', 2.600, at(0, -7), at(0, 7)); } return ln('dc', 1.500, p, q) + o + disc(p, 5); },
    plate: (J, P, a = 'W', r = 21) => disc(P(a), r),
    /* dumbbells: lying across the hand, end-on (it hides the hand), or hanging from cupped hands */
    bell: (J, P, a = 'W', g) => { const p = P(a), k = a[1] === '2' ? '2' : ''; g = g ?? fore(J, k) + 90; const u = [sin(g), -cos(g)], w = [cos(g), sin(g)], at = (x, y) => [p[0] + u[0] * x + w[0] * y, p[1] + u[1] * x + w[1] * y]; return two('dr', 3, at(-12, 0), at(12, 0)) + [-1, 1].map(m => two('dw4', 7, at(m * 12.500, -4), at(m * 12.500, 4))).join(''); },
    end: (J, P, a = 'W', z = 8) => { const p = P(a); return fill('dw ol', 'M' + [0, 60, 120, 180, 240, 300].map(x => n(p[0] + z * cos(x)) + ' ' + n(-p[1] - z * sin(x))).join('L') + 'Z') + dot('dw3', p, z * .58) + dot('dw2', p, 1.800); },
    hang: (J, P) => { const p = J.W, at = (x, y) => [p[0] + x, p[1] - 1 - y]; return two('dr', 3.500, at(0, 0), at(0, 16)) + two('dw4', 7, at(-5, 3), at(5, 3)) + two('dw4', 7, at(-5, 18), at(5, 18)); },
    tail: (J, P) => { const q = [J.W[0] + 2, J.W[1] - 11]; return ln('do', 4, J.W, q) + dot('dw ol', q, 3); },
    kb: (J, P, a = 'W') => { const p = P(a), d = [p[0] - J.E[0], p[1] - J.E[1]], l = Math.hypot(...d) || 1, c = [p[0] + d[0] / l * 14, p[1] + d[1] / l * 14]; return two('dr', 3, p, c) + dot('dw ol', c, 9.500) + dot('dw3', c, 5); },
    long: (J, P, y = 'W', w = 58, r = 19) => { const p = P(y), c = J.W2 && y === 'W' ? (J.W[0] + J.W2[0]) / 2 : p[0]; return two('dr', 3, [c - w - 6, p[1]], [c + w + 6, p[1]]) + [-1, 1].map(m => rect('dw ol', c + m * (w - 5) - 3, p[1] - r, 6, r * 2) + rect('dw ol', c + m * (w + 1.500) - 2.500, p[1] - r * .7, 5, r * 1.400)).join(''); },
    box: (J, P, x, y, w, h) => rect('db ol', x, y, w, h) + rect('dz', x + w * .72, y, w * .28, h), dot: (J, P, a, r = 5) => dot('dw ol', P(a), r) + dot('dw2', P(a), r * .4),
    stack: (J, P, x, h = 200) => two('de', 5, [x, 0], [x, h]) + rect('dw ol', x - 9, 4, 18, 48, 2) + [14, 24, 34, 44].map(y => ln('dq2', 1, [x - 8, y], [x + 8, y])).join(''),
    /* bench along the back or chest of the starting pose */
    along: (J, P, o = 1, from = -.05, to = 1.250, J0) => { const a = J0.H, b = J0.S, d = [(b[0] - a[0]) / 50, (b[1] - a[1]) / 50], q = [-d[1] * 15 * o, d[0] * 15 * o], p = k => [a[0] + d[0] * 50 * k + q[0], a[1] + d[1] * 50 * k + q[1]], m = p((from + to) / 2); return two('de', 4, m, [m[0], 2]) + two('de', 4, [m[0] - 20, 2], [m[0] + 20, 2]) + two('dp', 8, p(from), p(to)); },
    seat: (J, P, dx = 0, w = 17, J0) => { const y = J0.H[1] - 14, x = J0.H[0] + dx; return two('de', 5, [x, y], [x, 2]) + two('de', 4, [x - 16, 2], [x + 16, 2]) + two('dp', 8, [x - w, y], [x + w, y]); },
    kn: (J, P, m) => ['', '2'].map((k, i) => { const x = J['K' + k][0] + (i ? -1 : 1) * m * 11; return two('dp', 7, [x, J['K' + k][1] - 9], [x, J['K' + k][1] + 7]); }).join(''),
    onback: J => { const a = up(up(J.H, J.t, 26), J.t - 90, 15), q = up(a, J.t, 18), r = up(a, J.t, -6); return two('dw4', 6, r, q); },
    sled: J => two('dp', 7, [J.H[0] - 15, J.H[1] - 13], [J.H[0] + 13, J.H[1] - 13]),
    ell: J => ['2', ''].map(k => two('de', 5, [-48, 26], [J['A' + k][0] + 18, J['A' + k][1] - 8]) + two('de', 3, [J['A' + k][0] + 16, J['A' + k][1] - 7], [50, 62]) + two('de', 3, [50, 62], J['W' + k])).join(''),
    rope: J => { const y = 2 * (97 + 97 * Math.cos(now * 2 * Math.PI)) - J.W[1]; return `<path class="dc" style="stroke-width:2.200" d="M${n(J.W2[0])} ${n(-J.W2[1])}C${n(J.W2[0] - 26)} ${n(-y)} ${n(J.W[0] + 26)} ${n(-y)} ${n(J.W[0])} ${n(-J.W[1])}"/>`; },
    /* a pad that travels with the back */
    rest: J => { const o = J.t - 90; return two('dp', 8, up(up(J.H, J.t, -6), o, 16), up(up(J.H, J.t, 56), o, 16)); },
  };
  const pts = (J, J0) => a => typeof a !== 'string' ? a : a[0] === '0' ? J0[a.slice(1)] : a === 'mid' ? mid(J.W, J.W2, .5) : a === 'back' ? up(J.S, J.t - 90, 9) : a === 'sole' ? mid(J.B, J.T, .6) : a === 'hipf' ? up(J.H, J.t + 90, 12) : a === 'shin' ? mid(J.K, J.A, .85) : a === 'shinF' ? frameOf(J.K, J.A)(.84, 9.500) : a === 'shinB' ? frameOf(J.K, J.A)(.84, -9.500) : J[a];
  function draw(d, m, J, J0) {
    const P = pts(J, J0), kit = (l = []) => l.map(([k, ...a]) => k === 'along' ? KIT.along(J, P, a[0] ?? 1, a[1] ?? -.05, a[2] ?? 1.250, J0) : k === 'seat' ? KIT.seat(J, P, a[0] ?? 0, a[1] ?? 17, J0) : KIT[k](J, P, ...a)).join('');
    const ends = l => (l || []).filter(k => k[0] === 'end'), soft = l => (l || []).filter(k => k[0] !== 'end' && !(k[0] === 'dot' && /^(W|mid)/.test(k[1])));
    d.fistEnd ??= !d.v && [...(d.fr || [])].some(k => ['plate', 'end'].includes(k[0]) && /^[WG]?$/.test(k[1] || '')); if (d.v && (d.fr || []).some(k => k[0] === 'long')) d.g = 90;
    const hot = [m, ...(d.hot || [])], floor = d.air ? '' : ln('dg', 2, [-400, -1.500], [400, -1.500]);
    if (d.v) {
      const c = J.C, h = J.M, at = frameOf(c, h), tee = smooth([at(-.19, 6), at(-.1, 14), at(.03, 20.500), at(.2, 18.500), at(.45, 15), at(.75, 13.500), at(1.060, 14.500), at(1.060, -14.500), at(.75, -13.500), at(.45, -15), at(.2, -18.500), at(.03, -20.500), at(-.1, -14), at(-.19, -6)]);
      const pair = (k0, k1, o, w) => [-1, 1].map(s => belly(c, h, k0, k1, o * s, w)).join(''), th = hot.map(x => x === 'Chest' ? pair(.04, .42, 7.500, 6.500) : x === 'Abs' ? belly(c, h, .38, .98, 0, 6) : x === 'Lats' ? pair(.2, .72, 11.500, 4.500) : x === 'Upper back' ? pair(.02, .4, 7, 5.500) : x === 'Traps' ? pair(-.24, .2, 6, 4) : x === 'Lower back' ? belly(c, h, .6, .98, 0, 6) : x === 'Glutes' ? (d.b ? pair(.86, 1.200, 7, 6) : pair(.8, 1.200, 12, 3.500)) : '').join('');
      const legs = leg(J, '2', 1) + leg(J, '', 1) + legHot(J, '', hot, 1) + legHot(J, '2', hot, 1), arms = arm(J, '2') + arm(J, '') + armHot(J, '', hot, 1) + armHot(J, '2', hot, 1), pelvis = fill('dh', smooth([at(.9, 14.500), at(1.150, 15), at(1.280, 7), at(1.280, -7), at(1.150, -15), at(.9, -14.500)]));
      const head = fill('ds ol', shape(c, J.N, [[-.1, 5.500, 5.500], [.5, 5, 5], [1, 5, 5]])) + put(J.N, 0, d.b ? BACK : FACE);
      return floor + kit(d.bk) + (d.over ? arms : '') + (d.lf ? '' : legs) + pelvis + (d.b ? head : '') + fill('de2 ol', tee) + fill('dz', smooth([at(.2, -18.500), at(.45, -15), at(.75, -13.500), at(1.060, -14.500), at(1.060, -9), at(.5, -10)])) + th + (d.b ? '' : head) + (d.lf ? legs : '') + kit(d.md) + (d.over ? '' : arms) + kit(soft(d.fr)) + hand(J, '2', d) + hand(J, '', d) + kit(ends(d.fr));
    }
    const pl = [...(d.fr || []), ...(d.md || [])].filter(k => k[0] === 'plate'), no = l => (l || []).filter(k => k[0] !== 'plate'), nearLeg = leg(J, '') + legHot(J, '', hot);
    const torso = fill('ds ol', shape(J.S, J.N, [[-.2, 5, 6], [.4, 4.600, 5], [1, 4.600, 5]])) + put(J.N, J.n, HEAD) + fill('de2 ol', shape(J.S, J.H, TEE)) + fill('dz', shape(J.S, J.H, shade(TEE))) + hot.map(x => TM[x] ? belly(J.S, J.H, ...TM[x]) : '').join('');
    return floor + kit(d.bk) + kit(pl) + `<g class="dfar" transform="translate(4 -2.500)">${arm(J, '2')}${d.free ? kit([['bell', 'W2']]) : ''}${hand(J, '2', d)}${leg(J, '2')}</g>` + (d.legsUp ? '' : nearLeg) + torso + (d.legsUp ? nearLeg : '') + kit(no(d.md)) + arm(J, '') + armHot(J, '', hot) + kit(soft(no(d.fr))) + hand(J, '', d) + kit(ends(d.fr));
  }

  /* ---- movement ---- */
  const lerp = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + ((b?.[i] ?? v) - v) * k) : typeof a === 'number' ? a + ((b ?? a) - a) * k : a;
  const blend = (a, b, k) => { const o = {}; for (const x in { ...a, ...b }) o[x] = lerp(a[x] ?? b[x], b[x] ?? a[x], k); return o; };
  const ease = k => k * k * (3 - 2 * k);
  function poseAt(d, t) {
    const K = d.p; if (K.length === 1) return K[0];
    if (d.loop) { const at = u => { const x = ((u % 1) + 1) % 1 * K.length, i = Math.floor(x); return blend(K[i], K[(i + 1) % K.length], d.soft === 0 ? x - i : (x - i + ease(x - i)) / 2); }; const a = at(t); if (d.half) { const b = at(t + .5); for (const x of ['th', 'sh', 'ua', 'fa', 'f', 'ft']) if (b[x] != null && !(d.half === 'legs' && (x === 'ua' || x === 'fa'))) a[x + '2'] = b[x]; } return a; }
    const seg = K.length - 1, hold = .1, u = t < .5 ? t * 2 : 2 - t * 2, x = Math.min(1, Math.max(0, (u - hold) / (1 - 2 * hold))) * seg, i = Math.min(seg - 1, Math.floor(x)); return blend(K[i], K[i + 1], ease(x - i));
  }
  const box = d => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const see = (p, r) => { if (!p) return; x0 = Math.min(x0, p[0] - r); x1 = Math.max(x1, p[0] + r); y0 = Math.min(y0, p[1] - r); y1 = Math.max(y1, p[1] + r); }; const J0 = d.v ? front(d.p[0]) : side(d.p[0]);
    for (let i = 0; i < 16; i++) { const J = (d.v ? front : side)(poseAt(d, i / 16)), P = pts(J, J0); for (const k in J) if (Array.isArray(J[k])) see(J[k], k === 'N' ? 16 : 11); for (const l of [d.bk, d.md, d.fr]) for (const [k, ...a] of l || []) { if (k === 'long') { const p = P(a[0] || 'W'); see([p[0] - (a[1] || 58), p[1]], 18); see([p[0] + (a[1] || 58), p[1]], 18); } else if (k === 'plate') see(P(a[0] || 'W'), a[1] || 21); else if (k === 'kb') see(P('W'), 20); else if (k === 'box') { see([a[0], a[1]], 2); see([a[0] + a[2], a[1] + a[3]], 2); } else if (k === 'rope') see([0, 178], 6); else if (k === 'stack') see([a[0], a[1] || 200], 6); else if (!['along', 'seat', 'grip'].includes(k)) for (const q of a) if (Array.isArray(q) || (typeof q === 'string')) see(P(q), 5); } }
    if (!d.air) y0 = Math.min(y0, -5); const w = Math.max(x1 - x0, y1 - y0) + 8, cx = (x0 + x1) / 2, top = d.air || w - 8 > y1 - y0 + 1 ? (y1 + y0) / 2 + w / 2 : y1 + 4; return [cx - w / 2, -top, w, w].map(n).join(' '); };
  /* Fill in what a position leaves out, so moving to and from it is right. */
  const full = d => { const has = k => d.p.some(p => p[k] != null), std = { hip: [0, 95], t: 0, ft: 0, tl: 1, ul: 1, fl: 1, tx: 0, up: 0, hd: 20, f: d.v ? [11, 8] : [0, 8] }; for (const k in std) if (has(k) && !(k === 'hip' && has('s')) && !(k === 'f' && has('th'))) for (const p of d.p) p[k] ??= std[k]; return d; };
  const cache = {};
  const get = ex => { if (!DEMOS[ex.id]) return null; if (cache[ex.id]) return cache[ex.id]; const d = full(DEMOS[ex.id]); return cache[ex.id] = { d, m: ex.m, vb: box(d), J0: (d.v ? front : side)(d.p[0]) }; };
  const frame = (c, t) => { now = t; return draw(c.d, c.m, (c.d.v ? front : side)(poseAt(c.d, t)), c.J0); };

  /* ---- playing: only what is on screen, and still for people who ask for less motion ---- */
  const live = new Set(); let raf = 0, last = 0, io = null; const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = at => { raf = 0; if (at - last > 38) { last = at; for (const e of live) { if (!e.isConnected) live.delete(e); else e.innerHTML = frame(e._c, at / (e._c.d.ms || 3000) % 1); } } if (live.size) raf = requestAnimationFrame(tick); };
  const seen = l => { for (const x of l) { const e = x.target; if (!x.isIntersecting) { live.delete(e); continue; } if (!e._c) { e._c = get(exOf(e.dataset.demo)); e.setAttribute('viewBox', e._c.vb); e.innerHTML = frame(e._c, .5); } if (!calm()) live.add(e); } if (live.size && !raf) raf = requestAnimationFrame(tick); };
  return {
    has: ex => !!(DEMO_PICS[ex.id] || DEMOS[ex.id]), pics: ex => DEMO_PICS[ex.id] || 0, get, frame, live,
    html: (ex, cls = '') => DEMO_PICS[ex.id] ? `<span class="demo pics ${cls}" role="img" aria-label="${esc(ex.name)}, start and finish">${Array.from({ length: DEMO_PICS[ex.id] }, (_, i) => `<img src="demo/${ex.id}-${i + 1}.webp" alt="" loading="lazy" decoding="async">`).join('')}</span>` : `<svg class="demo ${cls}" viewBox="0 0 1 1" data-demo="${esc(ex.id)}" role="img" aria-label="${esc(ex.name)}, moving demonstration"></svg>`,
    /* Call after drawing html(): each one is drawn and set going when it scrolls into view. */
    play(el) { io ||= new IntersectionObserver(seen, { rootMargin: '40px' }); for (const e of $$('[data-demo]', el)) io.observe(e); },
  };
})();
