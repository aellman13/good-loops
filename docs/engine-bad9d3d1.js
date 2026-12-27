// Route engine: scores every block for running, then builds and ranks loops.
// Runs in a Web Worker in the page, and in Node for tests. Units are metres on a local grid.
const MI = 1609.344;
class Engine {
  constructor(g) {
    const n = g.nodes, e = g.edges, N = n.x.length, M = e.a.length;
    Object.assign(this, { N, M, names: g.names, trk: g.trk ?? M, tid: g.tid || [] });
    this.x = Float32Array.from(n.x, v => v / 2); this.y = Float32Array.from(n.y, v => v / 2);
    this.el = Float32Array.from(n.e, v => v / 2); this.sig = Uint8Array.from(n.s);
    this.a = Int32Array.from(e.a); this.b = Int32Array.from(e.b); this.len = Float32Array.from(e.l);
    this.k = Uint8Array.from(e.k); this.nm = Int32Array.from(e.n); this.f = Uint32Array.from(e.f);
    this.q = Uint16Array.from(e.q); this.geo = e.g;
    this.cars = Uint16Array.from(e.v || new Array(M).fill(0)); this.loud = Uint8Array.from(e.z || new Array(M).fill(0)); // vehicles a day, in hundreds
    this.walk = Uint8Array.from(e.h || new Array(M).fill(0)); // sidewalk on the left (bits 0-1) and right (2-3) going a to b: 0 not known, 1 yes, 2 none, 3 across the other half of a divided road
    this.halt = Uint8Array.from(e.t || new Array(M).fill(0)); // traffic on this street has a stop sign at end a (bit 0), end b (bit 1)
    this.park = Float32Array.from(e.q, v => Math.floor(v / 40) / 9);
    this.water = Float32Array.from(e.q, v => Math.floor(v % 40 / 4) / 9);
    this.fun = Uint8Array.from(e.q, v => v % 4);
    // adjacency
    const d = new Int32Array(N + 1);
    for (let i = 0; i < M; i++) { d[this.a[i] + 1]++; d[this.b[i] + 1]++; }
    for (let i = 0; i < N; i++) d[i + 1] += d[i];
    this.off = d; const p = d.slice(); this.adj = new Int32Array(2 * M);
    for (let i = 0; i < M; i++) { this.adj[p[this.a[i]]++] = i; this.adj[p[this.b[i]]++] = i; }
    // heading leaving each end of each edge
    this.ha = new Float32Array(M); this.hb = new Float32Array(M);
    for (let i = 0; i < M; i++) {
      const P = this.pts(i), L = P.length;
      const at = (from, s) => { let j = from, q = from + s; while (q > 0 && q < L - 1 && Math.hypot(P[q][0] - P[j][0], P[q][1] - P[j][1]) < 15) q += s; return Math.atan2(P[q][1] - P[j][1], P[q][0] - P[j][0]); };
      this.ha[i] = at(0, 1); this.hb[i] = at(L - 1, -1);
    }
    this.nq = new Float32Array(N); // how nice it is to pass through a node
    for (let v = 0; v < N; v++) { let s = 0, c = 0; for (let j = d[v]; j < d[v + 1]; j++) { const i = this.adj[j]; c++; s += Math.max(this.park[i], this.water[i]) + .08 * this.fun[i] - (this.sd(i) === 2 ? 1 : 0) - (this.f[i] >> 8 & 1) - .25 * (this.f[i] >> 6 & 3) - (this.k[i] >= 5 ? .4 : 0) + (this.f[i] >> 10 & 1) * .3; } this.nq[v] = s / Math.max(1, c); }
    this.cell = 200; this.grid = new Map();
    for (let v = 0; v < N; v++) { const key = this.gk(this.x[v], this.y[v]); (this.grid.get(key) || this.grid.set(key, []).get(key)).push(v); }
    // Signals are often mapped a few metres from the junction they control: copy them to junction nodes within 20 m.
    { const add = []; for (let v = 0; v < N; v++) if (this.sig[v] === 2) this.near(this.x[v], this.y[v], 20, u => { if (this.sig[u] === 2) return; let road = 0; const nm = new Set(); for (let j = this.off[u]; j < this.off[u + 1]; j++) { const e = this.adj[j]; nm.add(this.nm[e]); if (this.k[e] >= 1 && this.k[e] <= 6 && this.k[e] !== 2) road = 1; } if (road && nm.size > 1) add.push(u); }); for (const u of add) this.sig[u] = 2; }
    this.dist = new Float64Array(N); this.pe = new Int32Array(N); this.st = new Int32Array(N); this.done = new Int32Array(N); this.tick = 0;
    this.use = new Float32Array(M).fill(1);
    this.setPrefs({});
  }
  gk(x, y) { return Math.floor(x / this.cell) * 100003 + Math.floor(y / this.cell); }
  // What is underfoot: 0 paved path, 1 sidewalk, 2 packed gravel, 3 dirt or rough, 4 road without sidewalk, 5 street, sidewalk not recorded, 6 path, surface not recorded
  ground(i) { const f = this.f[i], k = this.k[i], z = f >> 4 & 3; if (k === 8) return -1; if (k === 0 || k === 7) return f >> 14 & 1 ? 6 : z === 3 ? 2 : z || k === 7 ? 3 : 0; return [1, 5, 4][this.sd(i)]; }
  sd(i) { return this.k[i] >= 1 && this.k[i] <= 6 ? this.f[i] & 3 : 0; }
  // Cars to expect where the runner crosses street e at node u, in hundreds a day. A real count wins over a guess from the road's class; a stop sign makes it a quiet crossing.
  traffic(e, u) {
    if (this.halt[e] >> (this.a[e] === u ? 0 : 1) & 1) return 0; let c = this.cars[e]; const k = this.k[e], fast = this.f[e] >> 13 & 1 ? 60 : 0;
    if (!c && k >= 4 && this.nm[e]) for (let j = this.off[u]; j < this.off[u + 1]; j++) { const q = this.adj[j]; if (this.nm[q] === this.nm[e]) c = Math.max(c, this.cars[q]); }
    return Math.max(c || (k >= 5 ? 80 : k === 4 ? 50 : 0), fast);
  }
  pts(i) {
    let x = this.x[this.a[i]], y = this.y[this.a[i]]; const o = [[x, y]], g = this.geo[i];
    if (g) for (let j = 0; j < g.length; j += 2) o.push([x += g[j] / 2, y += g[j + 1] / 2]);
    o.push([this.x[this.b[i]], this.y[this.b[i]]]); return o;
  }
  mid(i) { const P = this.pts(i); let t = this.len[i] / 2; for (let j = 1; j < P.length; j++) { const d = Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]); if (t <= d || j === P.length - 1) { const r = d ? Math.min(1, t / d) : 0; return [P[j - 1][0] + r * (P[j][0] - P[j - 1][0]), P[j - 1][1] + r * (P[j][1] - P[j - 1][1])]; } t -= d; } }
  setPrefs(p) {
    p = this.p = Object.assign({ hills: 'rolling', night: false, easy: 60, trails: true, blocks: [], area: null, avoid: [] }, p);
    const w = this.w = new Float64Array(this.M), BASE = [.82, 1, 1.7, 1.18, 1.5, 1.8, 4, 4, 1.05];
    let lo = 9;
    for (let i = 0; i < this.M; i++) {
      const f = this.f[i], k = this.k[i], sd = this.sd(i), lit = f >> 2 & 3, sf = f >> 4 & 3, cr = f >> 6 & 3, iso = f >> 8 & 1;
      let c = BASE[k] * (sd === 2 ? 3.5 : sd === 1 ? (k <= 2 ? 1.12 : 1.5) : 1) * (f >> 13 & 1 ? 1.8 : 1) * (f >> 12 & 1 ? (p.trails ? .6 : .9) : 1);
      if (this.loud[i]) c *= 1.1;
      if (this.cars[i] > 50) c *= (this.cars[i] > 100 ? 1.3 : 1.15) * (sd ? 1.3 : 1);
      if (k !== 8) {
        c *= (1 - .32 * this.park[i]) * (1 - .3 * this.water[i]) * (1 - .035 * this.fun[i]);
        c *= [1, 1.05, 1.18, 1.38][cr] * (iso ? (p.night ? 2.6 : 1.5) : 1) * (f >> 9 & 1 ? 1.8 : 1) * [1, 1.6, p.mud ? 3.2 : 1.6, 1.04][sf] * (k === 7 ? 1 + 40 / Math.max(3, this.len[i]) : 1) * (f >> 10 & 1 ? .92 : 1);
        if (p.night) c *= lit === 2 ? 3 : lit === 0 ? 1.8 : 1;
        const gr = Math.abs(this.el[this.a[i]] - this.el[this.b[i]]) / Math.max(40, this.len[i]);
        if (p.hills === 'flat') c *= 1 + Math.min(1.2, gr * 18); else if (p.hills === 'hilly') c *= 1.12 - Math.min(.45, gr * 11);
      }
      w[i] = c;
    }
    if (p.blocks.length || p.area) for (let i = 0; i < this.M; i++) {
      const m = this.mid(i), A = [this.x[this.a[i]], this.y[this.a[i]]], B = [this.x[this.b[i]], this.y[this.b[i]]];
      if (p.blocks.some(r => inPoly(r, m) || inPoly(r, A) || inPoly(r, B))) w[i] = Infinity;
      else if (p.area && !inPoly(p.area, m)) w[i] *= 12;
    }
    this.avoidSet = new Set();
    for (const [x, y] of p.avoid) { const i = this.nearEdge(x, y, 12); if (i >= 0) { w[i] *= 6; this.avoidSet.add(i); } }
    for (let i = 0; i < this.M; i++) if (w[i] < lo) lo = w[i];
    this.lo = lo; this.turnCost = 14 + p.easy * 1.1;
  }
  near(x, y, r, fn) { const c = this.cell; for (let gx = Math.floor((x - r) / c); gx <= Math.floor((x + r) / c); gx++) for (let gy = Math.floor((y - r) / c); gy <= Math.floor((y + r) / c); gy++) for (const v of this.grid.get(gx * 100003 + gy) || []) { const d = Math.hypot(this.x[v] - x, this.y[v] - y); if (d <= r) fn(v, d); } }
  open(v) { for (let j = this.off[v]; j < this.off[v + 1]; j++) if (this.w[this.adj[j]] < 1e9) return true; return false; }
  nearNode(x, y, r = 1500) { for (let q = 150; q <= r * 2; q *= 2) { let b = -1, bd = 1e9; this.near(x, y, q, (v, d) => { if (d < bd && this.open(v)) { bd = d; b = v; } }); if (b >= 0) return b; } return -1; }
  nearEdge(x, y, r = 60) { const s = new Set(); this.near(x, y, 450, v => { for (let j = this.off[v]; j < this.off[v + 1]; j++) s.add(this.adj[j]); }); let b = -1, bd = r; for (const i of s) { if (this.k[i] === 8) continue; const d = segDist(this.pts(i), x, y).d; if (d < bd) { bd = d; b = i; } } return b; }
  // A* with stop and turn costs. Returns edge list or null.
  path(s, t) {
    if (s === t) return [];
    const T = ++this.tick, { x, y, dist, pe, st, done, off, adj, a, b, w, len, use, sig, ha, hb, turnCost: tc } = this, h = this.lo * .98, tx = x[t], ty = y[t];
    const H = [], K = []; let n = 0;
    const push = (v, k) => { let i = n++; while (i > 0) { const p = i - 1 >> 1; if (K[p] <= k) break; H[i] = H[p]; K[i] = K[p]; i = p; } H[i] = v; K[i] = k; };
    const pop = () => { const r = H[0], v = H[--n], k = K[n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; H[i] = H[c]; K[i] = K[c]; i = c; } H[i] = v; K[i] = k; return r; };
    dist[s] = 0; pe[s] = -1; st[s] = T; push(s, 0);
    while (n) {
      const u = pop(); if (done[u] === T) continue; done[u] = T;
      if (u === t) { const o = []; let v = t; while (pe[v] >= 0) { const e = pe[v]; o.push(e); v = a[e] === v ? b[e] : a[e]; } return o.reverse(); }
      const p = pe[u], inH = p < 0 ? 0 : (a[p] === u ? ha[p] : hb[p]);
      for (let j = off[u]; j < off[u + 1]; j++) {
        const e = adj[j], v = a[e] === u ? b[e] : a[e]; if (done[v] === T) continue;
        let c = w[e] * len[e] * use[e]; if (!(c < 1e9)) continue;
        if (p >= 0) { let d = Math.abs((a[e] === u ? ha[e] : hb[e]) - inH); if (d > Math.PI) d = 2 * Math.PI - d; const turn = Math.PI - d; if (turn > .7) c += tc; if (sig[u]) c += sig[u] === 2 ? 38 : 16; }
        const nd = dist[u] + c; if (st[v] !== T || nd < dist[v]) { dist[v] = nd; st[v] = T; pe[v] = e; push(v, nd + h * Math.hypot(x[v] - tx, y[v] - ty)); }
      }
    }
    return null;
  }
  // Route through a list of nodes, discouraging repeats.
  thread(stops, keep = []) {
    const t = [], out = [], mark = e => { if (this.use[e] === 1) t.push(e); this.use[e] = 2.6; };
    keep.forEach(mark); let ok = true;
    for (let i = 1; i < stops.length; i++) { const p = this.path(stops[i - 1], stops[i]); if (!p) { ok = false; break; } p.forEach(mark); out.push(p); }
    for (const e of t) this.use[e] = 1;
    return ok ? out : null;
  }
  // Named circuits, built once: each follows only the streets it lists.
  cir() {
    if (this._cs) return this._cs; this.calm = new Set(); const keep = this.w, base = this.p; this.setPrefs({});
    this._cs = (this.circuits || []).map(c => { const ok = new Set(c.only || []), w0 = this.w, w2 = Float64Array.from(w0, (v, i) => !ok.size || ok.has(this.names[this.nm[i]]) ? v : v * 40);
      const on = p => { let b = -1, bd = 1e9; this.near(p[0], p[1], 500, (v, d) => { if (d >= bd) return; for (let j = this.off[v]; j < this.off[v + 1]; j++) if (!ok.size || ok.has(this.names[this.nm[this.adj[j]]])) { bd = d; b = v; break; } }); return b; };
      const ns = c.pts.map(on); if (ns.some(v => v < 0)) return null; this.w = w2; const tc = this.turnCost; this.turnCost = 0; const legs = this.thread([...ns, ns[0]]); this.w = w0; this.turnCost = tc; if (!legs) return null; const { E, g } = this.ring(legs.flat(), ns[0]);
      if (c.calm) for (const v of this.nodesOf(E, g)) this.calm.add(v); return { n: c.n, short: c.short, g, E, L: this.L(E) }; }).filter(Boolean);
    this.setPrefs(base); return this._cs;
  }
  // Best there-and-back turnaround points at a given one-way distance, one per direction, and the best on each named trail.
  turnarounds(s, half, tol) {
    const T = ++this.tick, { x, y, dist, pe, st, done, off, adj, a, b, w, len, sig } = this, pl = new Map([[s, 0]]), H = [[0, s]], best = new Array(16), byTrail = {};
    const push = z => { let i = H.push(z) - 1; while (i) { const p = i - 1 >> 1; if (H[p][0] <= z[0]) break; H[i] = H[p]; i = p; } H[i] = z; };
    const pop = () => { const r = H[0], z = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= z[0]) break; H[i] = H[c]; i = c; } H[i] = z; } return r; };
    dist[s] = 0; st[s] = T; pe[s] = -1;
    while (H.length) {
      const [d, u] = pop(); if (done[u] === T) continue; done[u] = T; const l = pl.get(u); if (l > half + tol) continue;
      if (Math.abs(l - half) <= tol) { const k = Math.floor((Math.atan2(y[u] - y[s], x[u] - x[s]) / 2 / Math.PI + 1) * 16) % 16, q = d / l + Math.max(0, 2 * Math.abs(l - half) / MI - .05) * .9; if (!best[k] || q < best[k].q) best[k] = { q, u }; const e = pe[u], n = e >= 0 && this.f[e] >> 12 & 1 && this.names[this.nm[e]]; if (n && (!byTrail[n] || q < byTrail[n].q)) byTrail[n] = { q, u }; }
      for (let j = off[u]; j < off[u + 1]; j++) { const e = adj[j], v = a[e] === u ? b[e] : a[e];
        // a car-free path can be turned on partway along, so a there-and-back stays on the trail and still hits the distance
        if (e !== pe[u] && this.f[e] >> 12 & 1 && w[e] < 20 && half - l > 25 && l + len[e] - half > 25) { const n = this.names[this.nm[e]] + '~', q = (d + w[e] * (half - l)) / half; if (!byTrail[n] || q < byTrail[n].q) byTrail[n] = { q, u, e, cut: l + len[e] - half }; }
        if (done[v] === T) continue; const nd = d + w[e] * len[e] + (pe[u] >= 0 ? sig[u] * 14 : 0); if (nd < 1e9 && (st[v] !== T || nd < dist[v])) { dist[v] = nd; st[v] = T; pe[v] = e; pl.set(v, l + len[e]); push([nd, v]); } }
    }
    const top = best.filter(Boolean).sort((p, q) => p.q - q.q).slice(0, 8), more = Object.values(byTrail).filter(z => z.e != null || !top.some(t => t.u === z.u)).sort((p, q) => p.q - q.q).slice(0, 7); return [...top, ...more].map(({ u, e: last, cut }) => { const o = []; let v = u; while (pe[v] >= 0) { const e = pe[v]; o.push(e); v = a[e] === v ? b[e] : a[e]; } o.reverse(); if (last != null) { o.push(last); o.cut = cut; } return o; });
  }
  trim(E, s, hold) { // drop there-and-back spurs unless they reach a place the runner asked for
    const o = []; let v = s; const at = [s];
    for (const e of E) { const u = this.a[e] === v ? this.b[e] : this.a[e]; if (o.length && o[o.length - 1] === e && !hold.has(v)) { o.pop(); at.pop(); } else { o.push(e); at.push(u); } v = u; }
    return o;
  }
  L(E) { let s = 0; for (const e of E) s += this.len[e]; return s; }
  // near a target point pick a pleasant node to aim for
  aim(x, y, r) { let b = -1, bs = -1e9; this.near(x, y, r, (v, d) => { const s = this.nq[v] * 1.9 - d / r; if (s > bs && this.open(v) && (!this.p.area || inPoly(this.p.area, [this.x[v], this.y[v]]))) { bs = s; b = v; } }); return b >= 0 ? b : this.p.area ? -1 : this.nearNode(x, y); }
  loops(o, progress = () => {}) {
    // tol is the most a route may miss by; the search keeps trying until one is within NEAR
    this.setPrefs(o); const D = o.miles * MI, tol = .5 * MI, NEAR = .08 * MI, S = this.nearNode(o.start[0], o.start[1]);
    if (S < 0) return { error: 'No runnable street near that start.' };
    const End = o.end ? this.nearNode(o.end[0], o.end[1]) : S, musts = (o.include || []).map(p => this.nearNode(p[0], p[1])).filter(v => v >= 0), hold = new Set(musts);
    const C = [], X = v => [this.x[v], this.y[v]], sx = this.x[S], sy = this.y[S];
    const add = (stops, laps = 1) => { const legs = this.thread(stops); if (!legs) return 0; let E = this.trim(legs.flat(), S, hold); if (laps > 1) { const one = E; for (let i = 1; i < laps; i++) E = E.concat(one); } const L = this.L(E); if (Math.abs(L - D) <= tol && E.length) C.push({ E, L, laps }); return L; };
    let shortest = 0;
    if (musts.length) {
      const ord = tour([S, ...musts, End], X), base = this.thread(ord), L0 = base ? this.L(this.trim(base.flat(), S, hold)) : 0; shortest = L0;
      if (!base) return { error: 'Those places can’t be reached with your blocked areas.' };
      if (L0 > D + tol) return { error: `Reaching those places takes about ${(L0 / MI).toFixed(1)} miles. Raise the distance or drop a place.`, need: L0 / MI };
      add(ord);
      const jobs = []; for (let g = 0; g < ord.length - 1; g++) for (const side of [1, -1]) for (const sl of [-.5, 0, .5]) jobs.push([g, side, sl]);
      jobs.forEach(([g, side, sl], n) => {
        const A = X(ord[g]), B = X(ord[g + 1]), dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1, ux = d > 50 ? dx / d : Math.cos(n), uy = d > 50 ? dy / d : Math.sin(n);
        let h = Math.max(200, (D - L0) * .42);
        for (let it = 0; it < 8; it++) { const px = A[0] + dx / 2 + side * -uy * h + ux * sl * h, py = A[1] + dy / 2 + side * ux * h + uy * sl * h, v = this.aim(px, py, Math.max(150, h * .3)); if (v < 0) break; const L = add([...ord.slice(0, g + 1), v, ...ord.slice(g + 1)]); if (!L) break; if (Math.abs(L - D) < NEAR) break; const k = (D - L0) / Math.max(200, L - L0); h *= Math.max(.5, Math.min(1.7, k)); }
        progress((n + 1) / jobs.length);
      });
    } else {
      const go = (T, laps, NB) => {
        const shapes = [[.42, 1], [.75, 1], [1.15, .85], [0, 1]], tot = NB * shapes.length; let n = 0;
        const hi = this.turnCost; for (let bi = 0; bi < NB; bi++) for (const [phi, rr] of shapes) {
          this.turnCost = n % 3 === 1 ? hi * .4 : hi; // mix simple and scenic candidates
          const th = bi / NB * 2 * Math.PI + phi * .3; let r = T * (phi ? .3 : .4);
          for (let it = 0; it < 7; it++) {
            const tg = phi ? [th - phi, th + phi] : [th], vs = tg.map((q, j) => this.aim(sx + Math.cos(q) * r * (j ? rr : 1), sy + Math.sin(q) * r * (j ? rr : 1), Math.max(180, r * .28)));
            if (vs.some(v => v < 0)) break; const L = add([S, ...vs, End], laps) / laps; if (!L) break; if (Math.abs(L * laps - D) < NEAR) break; r *= Math.max(.55, Math.min(1.6, T / L));
          }
          progress(++n / tot);
        }
        this.turnCost = hi;
      };
      go(D, 1, o.miles > 13 ? 12 : 16);
      if (!o.end && !o.area) for (const out of this.turnarounds(S, D / 2, tol * .45)) { const E = [...out, ...[...out].reverse()], cut = out.cut || 0; C.push({ E, L: this.L(E) - 2 * cut, laps: 1, ob: 1, cut }); }
      // named circuits, such as laps of a park: run there, lap, run home
      if (!o.end && !o.area && this.circuits?.length) {
        C.push(...this.lapRuns(S, D, tol));
      }
      // run to a good spot, lap it, run home
      if (!o.end && (o.miles >= 5 || o.area)) {
        const hubs = []; for (let q = 0; q < 12; q++) for (const r of o.area ? [700, 1300, 2200] : [700, 1300]) { const v = this.aim(sx + Math.cos(q * .5236) * r, sy + Math.sin(q * .5236) * r, 500); if (v >= 0 && this.nq[v] > .45 && hubs.every(h => Math.hypot(this.x[h] - this.x[v], this.y[h] - this.y[v]) > 250)) hubs.push(v); }
        hubs.sort((p, q) => this.nq[q] - this.nq[p]);
        for (const H of hubs.slice(0, 4)) {
          const out = this.path(S, H); if (!out) continue; const lo = this.L(out);
          for (const k of [2, 3]) { const T = (D - 2 * lo) / k; if (T < (o.area ? 1800 : 3500) || k === 3 && o.miles < 11 && !o.area) continue;
            for (let q = 0; q < 12; q++) { let r = T * .3; for (let it = 0; it < 6; it++) {
              const th = q * 1.047, ph = q < 6 ? .55 : 1, vs = [th - ph, th + ph].map(z => this.aim(this.x[H] + Math.cos(z) * r, this.y[H] + Math.sin(z) * r, Math.max(180, r * .3))); if (vs.some(v => v < 0)) break;
              const lg = this.thread([H, ...vs, H]); if (!lg) break; const lap = this.trim(lg.flat(), H, new Set()), l = this.L(lap); if (!lap.length) break;
              let E = [...out]; for (let z = 0; z < k; z++) E = E.concat(lap); E = this.trim(E.concat([...out].reverse()), S, new Set()); const L = this.L(E);
              if (Math.abs(L - D) <= tol) { C.push({ E, L, laps: k }); if (Math.abs(L - D) < NEAR) break; } r *= Math.max(.55, Math.min(1.6, T / l)); } } }
        }
      }
      if (o.area && !o.end) for (const k of [2, 3, 4]) if (D / k > 1500) go(D / k, k, 10);
    }
    if (!C.length) return { error: shortest ? 'I couldn’t stretch that to your distance. Try a mile or two more.' : 'No good loop at that distance from here. Try a different start, distance or area.' };
    for (const c of C) if (!c.cir && !c.cut) { const half = c.ob && c.E.slice(0, c.E.length / 2), E = half ? this.tidy(half, S, hold) : this.tidy(c.E, S, hold), F = half ? [...E, ...[...E].reverse()] : E, L = this.L(F); if (F.length && Math.abs(L - D) <= tol + 150) { c.E = F; c.L = L; } }
    for (const c of C) { c.R = this.describe(c.E, S, c.cut ? { ...o, cut: c.cut } : o); c.score = this.rank(c, o, D) + (c.extra || 0); }
    C.sort((p, q) => p.score - q.score); { const seen = new Set(); C.splice(0, C.length, ...C.filter(c => !c.lapName || !seen.has(c.lapName) && seen.add(c.lapName))); }
    // Fewer good routes beat a list padded with bad ones.
    const good = this.spare(C.filter(c => c.R.fast < 100 && c.R.nosw < Math.max(700, c.L * .1) && c.score < C[0].score + .9)), risky = !good.length, bad = risky ? [] : C.filter(c => !good.includes(c) && !c.E.some(e => this.avoidSet.has(e))); if (!risky) C.splice(0, C.length, ...good); else C.length = Math.min(C.length, 1);
    const ov = (c, p) => { const s = new Set(c.E); let m = 0; for (const x of new Set(p.E)) if (s.has(x)) m += this.len[x]; return m / Math.min(c.L, p.L); };
    const pick = []; for (const lim of [.45, .6, .75, .9]) for (const c of C) { if (pick.length === 3) break; if (pick.includes(c) || (c.laps > 1 && !o.area && pick.filter(p => p.laps > 1).length > (c.cir ? 1 : 0)) || (c.ob && (pick.filter(p => p.ob).length > 1 || pick.some(p => p.ob && ov(c, p) > .3)))) continue; const s = new Set(c.E); if (pick.every(p => { let m = 0; for (const e of new Set(p.E)) if (s.has(e)) m += this.len[e]; return m / Math.min(c.L, p.L) < lim; })) pick.push(c); }
    // The limits above allow two out-and-backs. One on a trail nobody has shown yet joins too when it scores at least as well as the last pick, so a rail trail across town isn't lost to a weaker street loop. Its distance miss doesn't count here: an out-and-back can only turn at a junction, and those can be half a mile apart.
    const onTrail = c => c.R.trail >= .35 && c.R.trailName, floor = pick.length < 3 ? pick[0]?.score + .5 : Math.max(...pick.map(p => p.score)); if (!o.end && !o.area) for (const c of C) { if (pick.length > 4) break; if (c.ob && c.score - c.R.parts.dist <= floor && onTrail(c) && !pick.includes(c) && pick.every(p => onTrail(p) !== onTrail(c) && ov(c, p) < .5)) pick.push(c); }
    pick.sort((p, q) => p.score - q.score);
    // what almost made it, and why it didn't
    const over = (c, p) => { const s = new Set(c.E); let m = 0; for (const e of new Set(p.E)) if (s.has(e)) m += this.len[e]; return m / Math.min(c.L, p.L); }, lost = [];
    if (pick.length) { const W = pick[0].R, per = z => (z.lights * 1.5 + z.crossings * .5) / z.miles, pc = v => Math.round(v * 100) + '%', say = (c, why) => ({ miles: c.R.miles, top: c.R.trail > .4 && c.R.trailName ? [c.R.trailName] : c.R.top, ob: c.R.ob, score: c.score, why, c, r: Object.assign(c.R, { laps: c.laps, score: c.score, lapName: c.lapName, want: o.miles }) });
      const why = c => { const r = c.R, j = pick.findIndex(p => over(c, p) >= .6); if (j >= 0) return 'Nearly the same as route ' + (j + 1) + ', which scored better';
        return [[(per(r) - per(W)) / 2.5, `More stops: about ${Math.round((r.lights + r.crossings) / r.miles)} crossings a mile against ${Math.round((W.lights + W.crossings) / W.miles)}`], [(W.trail - r.trail) * 2.2, `Less trail: ${pc(r.trail)} against ${pc(W.trail)}`], [(r.climb / r.miles - W.climb / W.miles) / 35, `Hillier: ${Math.round(r.climb)} ft of climbing against ${Math.round(W.climb)}`], [(r.nosw - W.nosw) / 300, `${Math.round(r.nosw * 3.281 / 10) * 10} ft on roads with no sidewalk`], [(r.turns.length / r.miles - W.turns.length / W.miles) / 1.2, `More turns: ${r.turns.length} against ${W.turns.length}`], [(r.busy - W.busy) * 5, `More busy streets: ${pc(r.busy)} of the route`], [(r.detour - W.detour) * 2, 'Wanders and doubles back']].sort((a, b) => b[0] - a[0])[0][1]; };
      const seen = new Set(); for (const c of C) { if (lost.length === 2) break; if (pick.includes(c)) continue; const w = why(c); if (seen.has(w.slice(0, 10)) || lost.some(l => over(c, l.c) > .6)) continue; seen.add(w.slice(0, 10)); lost.push(say(c, w)); }
      const b = bad[0]; if (b) lost.push(say(b, b.R.fast >= 100 ? `${Math.round(b.R.fast * 3.281 / 100) * 100} ft on a 45 mph road with no sidewalk` : b.R.nosw >= Math.max(700, b.L * .1) ? `${(b.R.nosw / MI).toFixed(1)} mi on roads with no sidewalk` : 'Scored far below the best route'));
      for (const l of lost) delete l.c; }
    if (o.wind != null) for (const c of pick) { // run into the wind first
      const P = c.R.P, wx = Math.sin(o.wind * Math.PI / 180), wy = Math.cos(o.wind * Math.PI / 180), H = P.length; let half = 0, t = 0, d = 0; const tot = c.L;
      for (let i = 1; i < H; i++) { const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1]; d += Math.hypot(dx, dy); const h = dx * wx + dy * wy; d < tot / 2 ? half += h : t += h; }
      if (half < t && !o.end) c.R = this.describe([...c.E].reverse(), S, o); }
    return { routes: pick.map(c => Object.assign(c.R, { laps: c.laps, score: c.score, lapName: c.lapName, want: o.miles })), tried: C.length, risky, lost };
  }
  // Try trailheads within reach and keep the best route from each trail.
  drive(o, progress) {
    const by = {}, lost = []; let n = 0;
    for (const s of o.spots) { const r = this.loops({ ...o, spots: undefined, mud: s.mud ?? o.mud, start: s.p, include: [], area: null, end: null }); progress(++n / o.spots.length); if (r.error || r.risky) { lost.push({ name: s.t, at: s.n, why: r.error ? 'No route of this length fits from this lot' : 'Needs roads with no sidewalk' }); continue; } const fine = z => o.mix ? z.score : z.score - .6 * Math.min(1, z.park + z.water), q = r.routes.sort((a, b) => fine(a) - fine(b))[0]; Object.assign(q, { spot: s.n, trailOf: s.t, mins: s.m, total: fine(q) + s.m * .008 }); if (!by[s.t] || q.total < by[s.t].total) by[s.t] = q; }
    const all = Object.values(by).sort((p, q) => p.total - q.total), R = all.slice(0, 4);
    for (const q of all.slice(4)) lost.push({ name: q.trailOf, at: q.spot, why: `Ranked lower: ${Math.round(q.trail * 100)}% trail, ${Math.round(q.climb)} ft of climbing, ${q.mins} min away` });
    return R.length ? { routes: R, lost: lost.filter((l, i) => !by[l.name] && lost.findIndex(z => z.name === l.name) === i || all.indexOf(by[l.name]) > 3 && l.why.startsWith('Ranked')).slice(0, 4) } : { error: 'No clean route at that distance from the trailheads in reach. Try a longer drive or a different distance.' };
  }
  // Leave out routes over stretches marked to avoid, when any good ones go around them.
  spare(C) { const ok = C.filter(c => !c.E.some(e => this.avoidSet.has(e))); return ok.length ? ok : C; }
  rank(c, o, D) {
    const r = c.R, mi = r.miles; let cost = 0; for (const e of c.E) cost += Math.min(20, this.w[e]) * this.len[e];
    // the parts of the score are kept (r.parts) so the app can say why one route ranks above another
    const q = { ground: cost / c.L, lights: r.lights / mi * .13, cross: r.crossings / mi * .012 + r.xings.filter(z => !z.light).length / mi * .25, turns: r.turns.length / mi * (.015 + (o.easy ?? 60) / 100 * .085) + r.selfCross * .02 * ((o.easy ?? 60) / 60), repeat: r.repeat * (r.ob ? (r.trail > .9 ? .03 : r.trail > .6 ? .1 : .2) : c.cir ? .08 : c.laps > 1 ? .26 : .45), detour: r.detour * .9, ask: 0, dist: 0 };
    if (o.water && mi > 3) q.ask += r.stops.some(p => p.t === 0) ? 0 : .25;
    if (o.toilet) q.ask += r.stops.some(p => p.t === 1) ? 0 : .25;
    const g = r.climb / mi; if (o.hills === 'flat') q.ask += g / 60; if (o.hills === 'hilly') q.ask -= Math.min(1.6, g / 60);
    if (D) { const m = (c.L - D) / MI; q.dist = Math.max(0, Math.abs(m) - .05) * (m < 0 ? 1.1 : .8); } // off the distance asked for: free within a twentieth of a mile, and short costs more than long
    r.parts = q; return q.ground + q.lights + q.cross + q.turns + q.repeat + q.detour + q.ask + q.dist;
  }
  isOB(E) { const n = E.length; if (n < 2 || n % 2) return false; for (let i = 0; i < n / 2; i++) if (E[i] !== E[n - 1 - i]) return false; return true; }
  coords(E, s, cut) { const P = [[this.x[s], this.y[s]]], at = [0]; let v = s; for (const e of E) { let q = this.pts(e); if (this.a[e] !== v) q = q.reverse(); for (let i = 1; i < q.length; i++) P.push(q[i]); v = this.a[e] === v ? this.b[e] : this.a[e]; at.push(P.length - 1); }
    // cut: a there-and-back that turns before the end of its last stretch. The line stops that many metres short and comes back.
    if (cut > 0 && this.isOB(E)) { const h = E.length / 2, m = at[h], sg = i => Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); let i = m, rem = cut; while (i - 1 > at[h - 1] && sg(i) <= rem) { rem -= sg(i); i--; } const g = sg(i), t = Math.min(1, rem / (g || 1)), T = [P[i][0] + (P[i - 1][0] - P[i][0]) * t, P[i][1] + (P[i - 1][1] - P[i][1]) * t], gone = 2 * (m - i); P.splice(i, 2 * (m - i) + 1, T); at[h] = i; for (let j = h + 1; j < at.length; j++) at[j] -= gone; }
    return { P, at }; }
  describe(E, s, o = {}) {
    if (this.circuits && !this._cs) { const p = this.p; this.cir(); this.setPrefs(p); }
    const { P, at } = this.coords(E, s, o.cut), cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const total = cum[cum.length - 1] || 1, miles = total / MI, nodes = [s]; let v = s; for (const e of E) nodes.push(v = this.a[e] === v ? this.b[e] : this.a[e]);
    let park = 0, water = 0, off = 0, quiet = 0, busy = 0, fun = 0, near = 0, litU = 0, rep = 0, trail = 0, dirt = 0, packed = 0, firmDirt = 0, fast = 0, nosw = 0, loud = 0; const under = [], unsure = []; // unsure: stretches whose surface is a best guess, [kind, from, to]
    { let lg = 0; for (let i = 0; i < E.length; i++) { let z = this.ground(E[i]); if (z < 0) z = lg; lg = z; const a = cum[at[i]], b = cum[at[i + 1]], p = under[under.length - 1]; if (p && p[0] === z) p[2] = b; else under.push([z, a, b]); if (this.f[E[i]] >> 16 & 1) { const q = unsure[unsure.length - 1]; if (q && q[0] === z && q[2] === a) q[2] = b; else unsure.push([z, a, b]); } } } const tn = {}, ob = this.isOB(E);
    { const cell = new Map(), S = []; for (let d = 0, j = 0; d < total; d += 25) { while (j < cum.length - 2 && cum[j + 1] < d) j++; const q = (d - cum[j]) / Math.max(.01, cum[j + 1] - cum[j]); S.push([P[j][0] + q * (P[j + 1][0] - P[j][0]), P[j][1] + q * (P[j + 1][1] - P[j][1]), d]); } for (const p of S) { const k = Math.floor(p[0] / 45) + '_' + Math.floor(p[1] / 45); (cell.get(k) || cell.set(k, []).get(k)).push(p); }
      for (const p of S) { let hit = false; for (let i = -1; i < 2 && !hit; i++) for (let j = -1; j < 2 && !hit; j++) for (const z of cell.get((Math.floor(p[0] / 45) + i) + '_' + (Math.floor(p[1] / 45) + j)) || []) if (Math.abs(z[2] - p[2]) > 250 && total - Math.abs(z[2] - p[2]) > 250 && Math.hypot(z[0] - p[0], z[1] - p[1]) < 42) { hit = true; break; } if (hit) rep += 25; } }
    for (const e of E) { const l = this.len[e], k = this.k[e]; park += this.park[e] >= .5 ? l : 0; if (this.f[e] >> 12 & 1) { trail += l; const n = this.names[this.nm[e]]; if (n) tn[n] = (tn[n] || 0) + l; } { const z = this.f[e] >> 4 & 3; if (z === 2) dirt += l; if (z === 3) { packed += l; if (this.f[e] >> 15 & 1) firmDirt += l; } if (this.sd(e) === 2) { nosw += l; if (this.f[e] >> 13 & 1) fast += l; } } water += this.water[e] >= .5 ? l : 0; if (k === 0 || k === 7) off += l; else if (k === 8) ; else if (k <= 2) quiet += l; else if (k >= 4) busy += l; if (this.fun[e] >= 2) fun += l; if (this.loud[e]) loud += l; if (this.fun[e] >= 1) near += l; if ((this.f[e] >> 2 & 3) !== 1 && k !== 8) litU += l; }
    const evs = []; let lights = 0, crossings = 0, last = -99; const visits = new Map(); let selfCross = 0;
    // Which roads the runner really crosses, given the side of each street they are on (see sides()).
    const sigs = [], xings = [], crossed = this.sides(E, nodes);
    for (let i = 1; i < nodes.length - 1; i++) { const u = nodes[i], d = cum[at[i]];
      if (visits.has(u) && E[i - 1] !== E[visits.get(u)] && !E.slice(0, i - 1).includes(E[i])) selfCross++; visits.set(u, i);
      const X = crossed[i]; if (!X || !X.length) continue; let best = X[0], sc = -1, top = 0; for (const e of X) { const v = this.traffic(e, u); if (v > sc) { sc = v; best = e; } top = Math.max(top, this.k[e]); }
      const lit = this.sig[u] === 2, name = this.names[this.nm[best]] || '';
      if (d - last > 35) { if (lit) { lights++; last = d; evs.push([d, 2]); sigs.push({ d, x: this.x[u], y: this.y[u], name }); } else if (top >= 3 || this.sig[u] === 1) { crossings++; last = d; evs.push([d, 1]); } }
      if (sc >= 50 && (!xings.length || d - xings[xings.length - 1].d > 60)) xings.push({ d, x: this.x[u], y: this.y[u], name: name || 'a main road', cars: this.cars[best] * 100, ...(() => { let light = lit, mark = this.sig[u] === 1; let far = 0; if (!light) { const R = this.k[E[i - 1]] >= 1 || this.k[E[i]] >= 1 ? 90 : 45; let bd = 1e9; this.near(this.x[u], this.y[u], R, (v, d) => { if (this.sig[v] === 2) bd = Math.min(bd, d); else if (this.sig[v] === 1 && d <= 30) mark = true; }); if (bd < 1e9) { light = true; if (bd > 30) far = Math.round(bd / 5) * 5; } } const k = this.k[best], fast = this.f[best] >> 13 & 1, c = this.cars[best] * 100; return { light, far, mark, k, fast, i, risk: light ? 0 : fast || (c ? c >= 10000 : k >= 5) ? 2 : 1 }; })() }); }
    // detours: long wanders that come back to almost the same spot
    let detour = 0; { const Q = [], st = 60; for (let d = 0, j = 0; d < total; d += st) { while (j < cum.length - 2 && cum[j + 1] < d) j++; Q.push(P[j]); } const n = Q.length, mk = new Uint8Array(n), mx = Math.min(2600 / st, n * .3) | 0;
      for (let i = 0; i < n; i++) for (let j = Math.min(n - 1, i + mx); j > i + 4; j--) { const g = Math.hypot(Q[i][0] - Q[j][0], Q[i][1] - Q[j][1]); if (g < 170 && (j - i) * st > 4.5 * Math.max(50, g)) { mk.fill(1, i, j); break; } }
      if (!ob) detour = mk.reduce((s, v) => s + v, 0) / n; }
    // turns, with the name of the street turned onto
    const pt = d => { d = Math.max(0, Math.min(total, d)); let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; cum[m] <= d ? lo = m : hi = m; } const q = cum[hi] - cum[lo] ? (d - cum[lo]) / (cum[hi] - cum[lo]) : 0; return [P[lo][0] + q * (P[hi][0] - P[lo][0]), P[lo][1] + q * (P[hi][1] - P[lo][1])]; };
    const nameAhead = i => { let d = 0; for (let j = i; j < E.length && d < 140; j++) { if (this.nm[E[j]]) return this.names[this.nm[E[j]]]; d += this.len[E[j]]; } return this.park[E[Math.min(E.length - 1, i + 1)]] > .5 ? 'the park path' : 'the path'; };
    const turns = []; let ld = -99;
    for (let i = 1; i < nodes.length - 1; i++) { const u = nodes[i]; if (this.off[u + 1] - this.off[u] < 3) continue; const d = cum[at[i]]; if (d - ld < 45) continue; const A = pt(d - 28), B = pt(d), C = pt(d + 28); let t = Math.atan2(C[1] - B[1], C[0] - B[0]) - Math.atan2(B[1] - A[1], B[0] - A[0]); while (t > Math.PI) t -= 2 * Math.PI; while (t < -Math.PI) t += 2 * Math.PI; if (Math.abs(t) > (this.nm[E[i - 1]] && this.nm[E[i - 1]] === this.nm[E[i]] ? 1.5 : .75)) { turns.push({ d, dir: Math.abs(t) > 2.6 && E[i] === E[i - 1] ? 'Turn around' : (Math.abs(t) > 2.3 ? 'Sharp ' : '') + (t > 0 ? 'left' : 'right').replace(/^./, c => Math.abs(t) > 2.3 ? c : c.toUpperCase()), on: nameAhead(i), x: B[0], y: B[1] }); ld = d; } }
    // elevation, holding bridge decks level instead of dropping to the river
    const ev = nodes.map(u => this.el[u]); let i = 0; let bump = 0;
    while (i < E.length) { if (!(this.f[E[i]] >> 11 & 1)) { i++; continue; } let j = i; while (j < E.length && (this.f[E[j]] >> 11 & 1)) j++; const l = cum[at[j]] - cum[at[i]], big = l > 900 ? 34 : 0; if (big) bump++; for (let q = i + 1; q < j; q++) { const r = (cum[at[q]] - cum[at[i]]) / (l || 1); ev[q] = ev[i] + r * (ev[j] - ev[i]) + big * Math.sin(Math.PI * r); } i = j; }
    const prof = []; { const NS = 120; let k = 0; for (let q = 0; q <= NS; q++) { const d = total * q / NS; while (k < nodes.length - 2 && cum[at[k + 1]] < d) k++; const a = cum[at[k]], b = cum[at[k + 1]] ?? a; prof.push(ev[k] + (b > a ? Math.min(1, (d - a) / (b - a)) : 0) * ((ev[k + 1] ?? ev[k]) - ev[k])); } }
    let climb = 0, ref = prof[0]; for (const z of prof) { if (z > ref + 1.5) { climb += z - ref; ref = z; } else if (z < ref - 1.5) ref = z; }
    // stretches worth a look before running
    const why = e => { const f = this.f[e], k = this.k[e]; if (k === 8) return ''; if (this.avoidSet.has(e)) return 'You marked this to avoid'; if (f >> 13 & 1 && this.sd(e)) return 'Fast road, 45 mph or more, no sidewalk mapped'; if (this.sd(e) === 2) return 'No sidewalk mapped'; if (k === 7) return 'Stairs'; if (f >> 9 & 1) return 'Unnamed path, check it’s public'; if (o.night && (f >> 2 & 3) === 2) return 'Not lit'; if (f >> 8 & 1) return 'Isolated or industrial'; if ((f >> 6 & 3) === 3) return 'More street crime reported here'; if ((f >> 4 & 3) === 2) return f >> 14 & 1 ? 'Path surface not recorded' : 'Dirt or rough path'; if ((f >> 4 & 3) === 1) return 'Cobblestones'; return ''; };
    const flags = []; for (let q = 0; q < E.length; q++) { const y = why(E[q]); if (!y) continue; let j = q, l = 0; while (j < E.length && why(E[j]) === y) l += this.len[E[j++]]; const m = pt((cum[at[q]] + cum[at[j]]) / 2); if (l > 60 || y === 'Stairs' && l > 6) flags.push({ why: y, len: l, d: cum[at[q]], x: m[0], y: m[1], on: this.names[this.nm[E[q]]] || 'Unnamed path', from: q, to: j }); q = j - 1; }
    { const u = new Set(); for (let q = 0; q < flags.length; q++) { const k = flags[q].why + Math.round(flags[q].x / 40) + '_' + Math.round(flags[q].y / 40); if (u.has(k)) flags.splice(q--, 1); else u.add(k); } }
    // stops within a short jog of the route
    const stops = [], cells = new Map(), cell = v => Math.floor(v / 70); P.forEach((p, q) => { const k = cell(p[0]) * 1e5 + cell(p[1]), c = cells.get(k); c ? c.push(q) : cells.set(k, [q]); }); for (const [t, n, x, y, q] of this.places || []) { let b = 1e9, bd = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of cells.get((cell(x) + i) * 1e5 + cell(y) + j) || []) { const d = Math.hypot(P[q][0] - x, P[q][1] - y); if (d < b || d === b && cum[q] < bd) { b = d; bd = cum[q]; } } if (b < (t === 2 ? 45 : 70)) stops.push({ t, n, x, y, d: bd, q }); } stops.sort((a, b) => a.d - b.d);
    // one note per mile, so the route can be read before it is run
    const mileNotes = []; { const nM = Math.max(1, Math.ceil(total / MI - .08)), top = o => Object.entries(o).sort((p, q) => q[1] - p[1]);
      for (let m = 0; m < nM; m++) { const a = m * MI, b = m === nM - 1 ? total : a + MI, g = {}, nm = {}; let up = 0, wat = 0, pk = 0, len = 0;
        for (let i = 0; i < E.length; i++) { const s = cum[at[i]], t = cum[at[i + 1]], o2 = Math.min(t, b) - Math.max(s, a); if (o2 <= 0) continue; const e = E[i], z = this.ground(e); if (z >= 0) g[z] = (g[z] || 0) + o2; const n = this.names[this.nm[e]]; if (n) nm[n] = (nm[n] || 0) + o2; if (this.water[e] >= .5) wat += o2; if (this.park[e] >= .5) pk += o2; len += o2; const dz = ev[i + 1] - ev[i]; if (dz > 0) up += dz * o2 / Math.max(1, t - s); }
        const mid = pt((a + b) / 2), In = d => d >= a && d < b;
        mileNotes.push({ m: m + 1, len: (b - a) / MI, g: top(g).filter(z => z[1] > 150).slice(0, 3).map(z => +z[0]), on: top(nm).filter(z => z[1] > 200).slice(0, 2).map(z => z[0]), li: evs.filter(z => In(z[0]) && z[1] === 2).length, cr: evs.filter(z => In(z[0]) && z[1] !== 2).length, up: up * 3.281, water: wat / (len || 1), park: pk / (len || 1), x: mid[0], y: mid[1], flags: [...new Set([...flags.filter(f => In(f.d)).map(f => f.why), ...xings.filter(z => In(z.d)).map(z => 'Crosses ' + z.name)])], loud: (() => { let s = 0, n = 0; for (let i = 0; i < E.length; i++) { const o2 = Math.min(cum[at[i + 1]], b) - Math.max(cum[at[i]], a); if (o2 > 0) { n += o2; if (this.loud[E[i]]) s += o2; } } return s / (n || 1) > .5; })(), stops: [...new Set(stops.filter(s => In(s.d) && s.t < 2).map(s => s.t))], turns: turns.filter(q => In(q.d)).length }); } }
    const streets = {}; for (const e of E) { const n = this.names[this.nm[e]]; if (n) streets[n] = (streets[n] || 0) + this.len[e]; }
    const top = Object.entries(streets).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    return { E: [...E], s, cut: o.cut > 0 && this.isOB(E) ? o.cut : 0, P: P.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]), at, miles, climb: climb * 3.281, prof: prof.map(z => Math.round(z * 3.281)), park: park / total, water: water / total, off: off / total, quiet: quiet / total, busy: busy / total, fun: fun / total, near: near / total, mileNotes, unlit: litU / total, repeat: Math.min(1, rep / total), lights, crossings, turns, flags, stops, selfCross: ob ? 0 : selfCross, detour, ob, trail: trail / total, trailName: Object.entries(tn).sort((a, b) => b[1] - a[1])[0]?.[0] || '', dirt: dirt / total, packed: packed / total, firmDirt: packed ? firmDirt / packed : 0, fast, nosw, under, unsure, loud: loud / total, xings, sigs, top, bridge: bump > 0 };
  }
  // The route follows street centre lines, so work out which side of each street the runner is on:
  // the side that crosses the fewest (and quietest) roads, staying where a sidewalk is mapped. Returns, per route node, the roads crossed there.
  sides(E, nodes, force) {
    const n = E.length, sided = e => { const k = this.k[e]; return k === 1 || k >= 3 && k <= 6; }, INF = 1e9;
    const wt = (e, u) => { const k = this.k[e]; if (!sided(e)) return k === 2 ? .05 : 0; const v = this.traffic(e, u); return (1 + v / 40) * (this.sig[u] === 2 || k === 1 ? 1 : this.sig[u] === 1 ? 1.5 : 2.5); };
    // cost and list of roads crossed going from edge a (side sa) to edge b (side sb) around node u
    const turn = (u, a, b, sa, sb, list) => {
      const ed = []; for (let j = this.off[u]; j < this.off[u + 1]; j++) { const e = this.adj[j]; if (this.a[e] === this.b[e]) continue; ed.push([this.a[e] === u ? this.ha[e] : this.hb[e], e]); }
      ed.sort((p, q) => p[0] - q[0]); const m = ed.length, ia = ed.findIndex(p => p[1] === a), ib = ed.findIndex(p => p[1] === b); if (ia < 0 || ib < 0 || m < 2) return list ? [] : 0;
      // gap g lies between edge g and edge g+1, going anticlockwise
      const far = (e, s) => { const h = this.walk[e], out = this.a[e] === u; return sided(e) && ((s === 1) === out ? h >> 2 : h & 3) === 3; }, ta = far(a, 1 - sa), tb = far(b, sb), wa = this.a[a] === u ? this.ha[a] : this.hb[a], wb = this.a[b] === u ? this.ha[b] : this.hb[b];
      // where a road splits into two halves or joins again, the sidewalk follows the outer half, so that half is not crossed
      const half = e => { if (ta === tb) return false; const d = (this.a[e] === u ? this.ha[e] : this.hb[e]) - (tb ? wb : wa); return this.k[e] === this.k[tb ? b : a] && Math.cos(d) > .7; };
      const from = sided(a) ? [sa ? ia : (ia + m - 1) % m] : [ia, (ia + m - 1) % m], to = sided(b) ? [sb ? (ib + m - 1) % m : ib] : [ib, (ib + m - 1) % m];
      let bc = INF, bl = null; for (const g of from) for (const h of to) for (const dir of [1, -1]) { let c = 0; const l = []; for (let q = g; q !== h;) { let e; if (dir > 0) { q = (q + 1) % m; e = ed[q][1]; } else { e = ed[q][1]; q = (q + m - 1) % m; } if (e !== a && e !== b && this.nm[e] && this.nm[e] === this.nm[a] && this.nm[e] === this.nm[b] || e !== a && e !== b && half(e)) continue; /* a fork of the street you are on: your sidewalk just follows it */ c += wt(e, u) + .001; l.push(e); } if (c < bc) { bc = c; bl = l; } }
      return list ? bl.filter(sided) : bc;
    };
    // running on a side with no sidewalk while the other side has one costs more the longer it lasts (a side nobody has mapped only breaks ties); side 0 is left of travel, 1 right
    const off = (i, s) => { const e = E[i]; if (!sided(e)) return 0; const h = this.walk[e], flip = this.a[e] !== nodes[i], L = h & 3, R = h >> 2, me = (s === 1) !== flip ? R : L, other = (s === 1) !== flip ? L : R; return !(other & 1) || me & 1 ? 0 : this.len[e] * (me === 2 ? .06 : .0002); };
    // changing sides while staying on a street belongs at a light or where the route turns off, not at some corner on the way
    const swap = (i, u, sa, sb) => sa !== sb && this.sig[u] !== 2 && sided(E[i]) && this.nm[E[i]] && this.nm[E[i]] === this.nm[E[i - 1]] ? 3 : 0;
    const cost = n ? [[off(0, 0), off(0, 1)]] : [[0, 0]], back = [];
    for (let i = 1; i < n; i++) { const u = nodes[i], c = [INF, INF], bk = [0, 0]; for (let sb = 0; sb < 2; sb++) for (let sa = 0; sa < 2; sa++) { const v = cost[i - 1][sa] + turn(u, E[i - 1], E[i], sa, sb) + swap(i, u, sa, sb); if (v < c[sb]) { c[sb] = v; bk[sb] = sa; } } c[0] += off(i, 0); c[1] += off(i, 1); cost.push(c); back.push(bk); }
    const side = force || new Uint8Array(n); if (n && !force) { side[n - 1] = cost[n - 1][1] < cost[n - 1][0] ? 1 : 0; for (let i = n - 1; i > 0; i--) side[i - 1] = back[i - 1][side[i]]; }
    const out = new Array(n + 1); for (let i = 1; i < n; i++) out[i] = turn(nodes[i], E[i - 1], E[i], side[i - 1], side[i], true); out.side = side; return out;
  }
  nodesOf(E, s) { const o = [s]; let v = s; for (const e of E) o.push(v = this.a[e] === v ? this.b[e] : this.a[e]); return o; }
  // Pull the line near position d (metres along) to a new point, leaving the rest alone.
  drag(E, s, d, x, y, o) {
    this.setPrefs(o); if (this.isOB(E)) { const h = E.slice(0, E.length / 2), t = this.L(h), z = this.dragE(h, s, d > t ? 2 * t - d : d, x, y); return z && this.describe([...z, ...[...z].reverse()], s, o); }
    const z = this.dragE(E, s, d, x, y); return z && this.describe(z, s, o);
  }
  holds(E, N, v) { const h = new Set([v]); for (let i = 1; i < E.length; i++) if (E[i] === E[i - 1]) h.add(N[i]); return h; }
  dragE(E, s, d, x, y) {
    const N = this.nodesOf(E, s), V = this.nearNode(x, y), cum = [0]; for (const e of E) cum.push(cum[cum.length - 1] + this.len[e]);
    let q = 0; while (q < E.length - 1 && cum[q + 1] < d) q++; const far = Math.hypot(this.x[N[q]] - this.x[V], this.y[N[q]] - this.y[V]), win = Math.max(250, far * 1.1);
    let i = q, j = q + 1; while (i > 0 && cum[q] - cum[i] < win) i--; while (j < E.length && cum[j] - cum[q] < win) j++;
    const mid = this.thread([N[i], V, N[j]], [...E.slice(0, i), ...E.slice(j)]); if (!mid) return null;
    return this.trim([...E.slice(0, i), ...mid.flat(), ...E.slice(j)], s, this.holds(E, N, V));
  }
  // Route around edges i..j-1, which the runner has just marked to avoid.
  around(E, s, i, j, o) {
    this.setPrefs(o); const bad = new Set(E.slice(i, j)), ob = this.isOB(E); if (ob) E = E.slice(0, E.length / 2); // laps and there-and-backs pass a stretch more than once
    for (let from = 0, n = 0; n < 12; n++) {
      let p = from; while (p < E.length && !bad.has(E[p])) p++; if (p >= E.length) break; let q = p; while (q < E.length && bad.has(E[q])) q++;
      const N = this.nodesOf(E, s), a = Math.max(0, p - 2), b = ob && q >= E.length ? q : Math.min(E.length, q + 2), m = this.thread([N[a], N[b]], [...E.slice(0, a), ...E.slice(b)]); if (!m) return null;
      const mid = m.flat(); E = this.trim([...E.slice(0, a), ...mid, ...E.slice(b)], s, this.holds(E, N, -1)); from = a + mid.length;
    }
    return this.describe(ob ? [...E, ...[...E].reverse()] : E, s, o);
  }
  reverse(E, s, o) { this.setPrefs(o); const N = this.nodesOf(E, s); return this.describe([...E].reverse(), N[N.length - 1], o); }
}
function inPoly(r, [x, y]) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
function segDist(P, x, y) { let b = 1e9, bi = 0, s = 0, bs = 0; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], L = Math.hypot(dx, dy), t = L ? Math.max(0, Math.min(1, ((x - P[i - 1][0]) * dx + (y - P[i - 1][1]) * dy) / (L * L))) : 0, d = Math.hypot(x - P[i - 1][0] - t * dx, y - P[i - 1][1] - t * dy); if (d < b) { b = d; bi = i; bs = s + t * L; } s += L; } return { d: b, i: bi, s: bs }; }
function tour(v, X) { const S = v[0], T = v[v.length - 1], m = v.slice(1, -1), D = (a, b) => Math.hypot(X(a)[0] - X(b)[0], X(a)[1] - X(b)[1]); if (m.length > 7) return v; let best = null, bl = 1e12; const rec = (o, rest, l) => { if (l >= bl) return; if (!rest.length) { l += D(o[o.length - 1], T); if (l < bl) { bl = l; best = [...o, T]; } return; } rest.forEach((r, i) => rec([...o, r], rest.filter((_, j) => j !== i), l + D(o[o.length - 1], r))); }; rec([S], m, 0); return best; }
// ---- website only: tidier lines and better park laps. Short stubs are cut, a lap starts where the runner meets the loop,
// and a shorter lap across the middle fills distances that whole laps miss.
Object.assign(Engine.prototype, {
  // Busy crossings without a light in a short piece of route, used to check that a shortcut is no worse.
  hard(E, s) { const N = this.nodesOf(E, s), X = this.sides(E, N); let c = 0; for (let i = 1; i < E.length; i++) if (this.sig[N[i]] !== 2) for (const e of X[i] || []) if (this.traffic(e, N[i]) >= 50) { c++; break; } return c; },
  back(e, u, n) { let d = Math.abs((this.a[n] === u ? this.ha[n] : this.hb[n]) - (this.a[e] === u ? this.ha[e] : this.hb[e])); if (d > Math.PI) d = 2 * Math.PI - d; return d < 1.05; },
  // Shortest way from u to any node in `to` (node -> longest length allowed), on edges no worse than wmax, and not on dirt unless soft. Returns the first one found.
  hop(u, to, wmax, max, soft) {
    const D = new Map([[u, 0]]), P = new Map(), Q = [[0, u]], done = new Set();
    while (Q.length) {
      let m = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[m][0]) m = i; const [d, v] = Q.splice(m, 1)[0]; if (done.has(v)) continue; done.add(v);
      if (v !== u && to.has(v) && d <= to.get(v)) { const o = []; let z = v; while (z !== u) { const e = P.get(z); o.push(e); z = this.a[e] === z ? this.b[e] : this.a[e]; } return { v, E: o.reverse(), L: d }; }
      for (let j = this.off[v]; j < this.off[v + 1]; j++) { const e = this.adj[j], n = this.a[e] === v ? this.b[e] : this.a[e], nd = d + this.len[e]; if (this.w[e] > wmax || !soft && this.ground(e) === 3 || nd > max || nd >= (D.get(n) ?? 1e9)) continue; D.set(n, nd); P.set(n, e); Q.push([nd, n]); }
    } return null;
  },
  // Cut stubs: up to 350 m of route that ends up close to where it began, when a way under half as long joins the two (or a fifth shorter, if the stub doubles back sharply). Places the runner asked for stay.
  tidy(E, s, hold = new Set()) {
    E = this.trim(E, s, hold); let N = this.nodesOf(E, s);
    for (let i = 0; i < E.length; i++) {
      const to = new Map(), at = new Map(); let l = 0, top = 0, wm = 0, f = .5;
      for (let j = i + 1; j <= E.length; j++) { const e = E[j - 1]; l += this.len[e]; if (l > 350 || j > i + 1 && hold.has(N[j - 1])) break; wm = Math.max(wm, this.w[e]); if (j > i + 1 && f === .5 && this.back(E[j - 2], N[j - 1], e)) f = .8; if (l < 12 || N[j] === N[i]) { if (N[j] === N[i] && l > 12) { to.clear(); at.clear(); at.set(-1, j); break; } continue; } if (Math.hypot(this.x[N[j]] - this.x[N[i]], this.y[N[j]] - this.y[N[i]]) < l * f) { to.set(N[j], l * f); at.set(N[j], j); top = Math.max(top, l * f); } }
      let cut = null; if (at.has(-1)) cut = { j: at.get(-1), E: [] }; else if (to.size) { const h = this.hop(N[i], to, Math.max(1.2, wm * 1.25), top, E.slice(i, i + 12).some(e => this.ground(e) === 3)); if (h) cut = { j: at.get(h.v), E: h.E }; }
      if (!cut) continue; const a = Math.max(0, i - 3), b = Math.min(E.length, cut.j + 3), was = E.slice(a, b), now = [...E.slice(a, i), ...cut.E, ...E.slice(cut.j, b)];
      if (!now.length || this.hard(now, N[a]) > this.hard(was, N[a])) continue;
      E = this.trim([...E.slice(0, i), ...cut.E, ...E.slice(cut.j)], s, hold); N = this.nodesOf(E, s); i = Math.max(-1, i - 4);
    }
    return E;
  },
  // A recommended route without stubs, unless that makes it too short for what its source says.
  neat(t, p) { if (!t || p.kind === 'ob') return t; const base = this.p; this.setPrefs({}); const c = p.kind === 'laps' ? this.ring(t.E, t.s) : { E: this.tidy(t.E, t.s), g: t.s }, L = this.L(c.E); this.setPrefs(base); return c.E.length && Math.abs(L / MI - p.mi) <= Math.max(.15, p.mi * .1) ? { E: c.E, L, s: c.g } : t; },
  // A closed circuit without its own stubs, also where the end meets the start.
  ring(E, s) {
    E = this.tidy(E, s); while (E.length > 2 && E[0] === E[E.length - 1]) { s = this.nodesOf([E[0]], s)[1]; E = E.slice(1, -1); }
    const h = E.length >> 1, N = this.nodesOf(E, s), T = this.tidy([...E.slice(h), ...E.slice(0, h)], N[h]); return { E: T, g: N[h], L: this.L(T) };
  },
  // The same circuit, starting where someone coming from node S meets it, with the way there.
  meet(c, S) {
    const N = this.nodesOf(c.E, c.g), on = new Map(); N.slice(0, -1).forEach((v, i) => on.has(v) || on.set(v, i)); if (on.has(S)) return { way: [], a: 0, E: [...c.E.slice(on.get(S)), ...c.E.slice(0, on.get(S))], g: S };
    const D = v => Math.hypot(this.x[v] - this.x[S], this.y[v] - this.y[S]), near = []; for (const v of [...on.keys()].sort((p, q) => D(p) - D(q))) { if (near.every(u => Math.hypot(this.x[u] - this.x[v], this.y[u] - this.y[v]) > 250)) near.push(v); if (near.length === 3) break; }
    let b = null; for (const v of near) { let p = this.path(S, v); if (!p) continue; const M = this.nodesOf(p, S), k = M.findIndex(u => on.has(u)); p = p.slice(0, k); const a = this.L(p), q = p.reduce((z, e) => z + this.w[e] * this.len[e], 0); if (!b || q < b.q) b = { q, way: p, a, g: M[k] }; }
    if (!b) return null; const i = on.get(b.g); return { ...b, E: [...c.E.slice(i), ...c.E.slice(0, i)] };
  },
  // Ways across the middle of a circuit that run as well as the circuit does, found once.
  across(c) {
    if (c.cuts) return c.cuts; const base = this.p, w = this.w; this.setPrefs({}); const N = this.nodesOf(c.E, c.g).slice(0, -1), at = new Map(N.map((v, i) => [v, i])), cum = [0], own = new Set(c.E); for (const e of c.E) cum.push(cum[cum.length - 1] + this.len[e]);
    const q0 = c.E.reduce((z, e) => z + this.w[e] * this.len[e], 0) / c.L, all = [];
    for (const u of N) {
      const D = new Map([[u, 0]]), P = new Map(), Q = [[0, u]], done = new Set();
      while (Q.length) {
        let m = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[m][0]) m = i; const [d, v] = Q.splice(m, 1)[0]; if (done.has(v)) continue; done.add(v);
        if (v !== u && at.has(v)) { if (at.get(v) > at.get(u)) { const o = []; let z = v; while (z !== u) { const e = P.get(z); o.push(e); z = this.a[e] === z ? this.b[e] : this.a[e]; } const L = this.L(o), i = at.get(u), j = at.get(v), arc = cum[j] - cum[i]; if (L > 200 && d / L < q0 * 1.12 && Math.min(arc, c.L - arc) > L * 1.15 && Math.min(arc, c.L - arc) > c.L * .12) all.push({ i, j, E: o.reverse(), L, q: d / L }); } continue; }
        for (let j = this.off[v]; j < this.off[v + 1]; j++) { const e = this.adj[j], n = this.a[e] === v ? this.b[e] : this.a[e], nd = d + this.w[e] * this.len[e]; if (own.has(e) || [2, 3].includes(this.ground(e)) || this.w[e] > q0 * 1.6 || nd > c.L * .4 * q0 || nd >= (D.get(n) ?? 1e9)) continue; D.set(n, nd); P.set(n, e); Q.push([nd, n]); }
      }
    }
    all.sort((a, b) => a.q - b.q); const out = []; for (const z of all) { if (out.length === 6) break; const s = new Set(z.E); if (!out.some(o => this.L(o.E.filter(e => s.has(e))) > .6 * Math.min(o.L, z.L))) out.push(z); }
    this.setPrefs(base); this.w = w; const mid = E => { let x = 0, y = 0, l = 0; for (const e of E) { const m = this.mid(e), k = this.len[e]; x += m[0] * k; y += m[1] * k; l += k; } return [x / l, y / l]; };
    c.mid = mid(c.E); c.of = mid; return c.cuts = out.map(z => { const n = {}; for (const e of z.E) { const k = this.names[this.nm[e]]; if (k) n[k] = (n[k] || 0) + this.len[e]; } return { E: z.E, L: z.L, a: N[z.i], b: N[z.j], on: Object.entries(n).sort((p, q) => q[1] - p[1])[0]?.[0] || '' }; });
  },
  // The shorter laps from the point where the runner meets the circuit, each with where it lies in the park.
  shortLaps(c, m) {
    const N = this.nodesOf(m.E, m.g); return this.across(c).filter(z => N.includes(z.a) && N.includes(z.b)).map(z => {
      let i = N.indexOf(z.a), j = N.indexOf(z.b), X = z.E; if (i > j) { [i, j] = [j, i]; X = [...X].reverse(); } const E = this.tidy([...m.E.slice(0, i), ...X, ...m.E.slice(j)], m.g), p = c.of(E), dx = p[0] - c.mid[0], dy = p[1] - c.mid[1];
      return { E, L: this.L(E), on: z.on, part: Math.abs(dy) > Math.abs(dx) ? dy > 0 ? 'upper' : 'lower' : dx > 0 ? 'east' : 'west' }; }).filter(z => z.L > 1200 && z.L < c.L * .95 && z.E.every(e => this.w[e] < 1e9));
  },
  // A lap that leaves the circuit for a moment where the runner marked a stretch to avoid, or null when nothing goes around it.
  lapAround(m) {
    const bad = e => this.avoidSet.has(e); if (!m || !m.E.some(bad)) return m; const at = m.E.findIndex(e => !bad(e)); if (at < 0) return null;
    const w = this.w; let E = m.E;
    for (let k = 0; k < 12 && E.some(bad); k++) {
      const N = this.nodesOf(E, m.g), i = E.findIndex(bad); let j = i, b = null; while (j < E.length && bad(E[j])) j++;
      for (const g of [0, 2, 5, 10, 18, 30]) {
        const u = Math.max(0, i - g), v = Math.min(E.length, j + g), rest = [...E.slice(0, u), ...E.slice(v)]; this.w = w.slice(); for (const e of rest) this.w[e] *= 5; for (const e of this.avoidSet) this.w[e] *= 50; // no doubling back along the lap
        const p = this.path(N[u], N[v]), was = new Set(rest); this.w = w; if (!p || p.some(e => bad(e) || was.has(e)) || this.L(p) > this.L(E.slice(u, v)) + 700) continue;
        const c = p.reduce((z, e) => z + w[e] * this.len[e], 0) - E.slice(u, v).reduce((z, e) => z + (bad(e) ? 0 : w[e] * this.len[e]), 0); if (!b || c < b.c) b = { c, E: [...E.slice(0, u), ...p, ...E.slice(v)] };
      }
      if (!b) return null; E = b.E;
    }
    E = this.tidy(E, m.g); return E.length && !E.some(bad) && this.L(E) > m.E.reduce((z, e) => z + this.len[e], 0) * .8 ? { ...m, E } : null;
  },
  // Runs built on a circuit near S: whole laps, laps of the circuit and the sidewalk around it, whole laps plus shorter ones,
  // and where neither fits, a last lap that turns back partway or leaves early for home.
  lapRuns(S, D, tol) {
    const byN = {}, R = []; for (const c of this.cir()) (byN[c.n] ||= []).push(c);
    for (const n in byN) {
      const M = byN[n].map(c => { const m = this.lapAround(this.meet(c, S)); return m && m.a <= D * .35 && m.E.every(e => this.w[e] < 1e9) ? { ...m, c, L: this.L(m.E), home: [...m.way].reverse() } : null; }), [p, q] = M, times = (E, k) => { let o = []; for (let i = 0; i < k; i++) o = o.concat(E); return o; }, s = k => k > 1 ? 's' : '';
      const add = (E, laps, lapName, cost) => { const L = this.L(E), miss = Math.abs(L - D); if (E.length && miss <= tol) R.push({ E, L, laps, of: n, cir: 1, lapName: /^\d/.test(lapName) ? `${n}, ${lapName}` : `${n} ${lapName}`, extra: cost + miss / MI * .15 + Math.max(0, laps - 3) * .015 }); };
      for (const m of [p, q]) if (m) for (let k = 1; k <= 8; k++) add([...m.way, ...times(m.E, k), ...m.home], k, m === p ? `${k} lap${s(k)}` : `${k} outside lap${s(k)}`, 0);
      const hop = p && q && (p.g === q.g ? [] : this.path(p.g, q.g)); if (hop) for (let i = 1; i <= 7; i++) for (let j = 1; j <= 7; j++) add([...p.way, ...times(p.E, i), ...hop, ...times(q.E, j), ...[...hop].reverse(), ...p.home], i + j, `${i} lap${s(i)} + ${j} outside`, 0);
      if (!p || this.L(p.E.filter(e => this.k[e] === 0)) < p.L * .6) continue;
      for (const z of this.shortLaps(p.c, p)) for (let k = 1; k <= 6; k++) for (let i = 0; i <= 6; i++) add([...p.way, ...times(p.E, i), ...times(z.E, k), ...p.home], i + k, i ? `${i} lap${s(i)} + ${k} shorter` : `${z.part} loop, ${k} lap${s(k)}`, i ? .02 * k - .01 : .02);
      if (R.some(r => r.of === n)) continue; // a shorter lap is the preferred way to make up the distance; these two are only for when none fits
      const T = D - 2 * p.a, N = this.nodesOf(p.E, p.g), cum = [0]; for (const e of p.E) cum.push(cum[cum.length - 1] + this.len[e]);
      const i = Math.floor(T / p.L), rest = T - i * p.L; if (!i || rest < 800) continue; let h = 0; while (h < p.E.length && cum[h + 1] < rest / 2) h++; const part = p.E.slice(0, h);
      add([...p.way, ...times(p.E, i), ...part, ...[...part].reverse(), ...p.home], i + .5, `${i} lap${s(i)} + out and back`, .06);
      let b = null; for (let k = 3; k < p.E.length; k += 3) { const o = this.path(N[k], S); if (!o) continue; const f = Math.abs(p.a + i * p.L + cum[k] + this.L(o) - D); if (cum[k] > 600 && (!b || f < b.f)) b = { f, k, o }; }
      if (b) add(this.trim([...p.way, ...times(p.E, i), ...p.E.slice(0, b.k), ...b.o], S, new Set()), i + cum[b.k] / p.L, `${i} lap${s(i)} and part of one`, .06);
    }
    return this.avoidSet.size ? R.filter(r => !r.E.some(e => this.avoidSet.has(e))) : R;
  }
});
// ---- website only: where to do a workout. Finds hills for repeats and flat, car-free stretches for fast running, then builds the whole run around one.
const EXTRA = 1609 + 200; // metres of jogging beyond the plan that a better spot is worth
Object.assign(Engine.prototype, {
  // Roads met at node u by someone running from edge a to edge b, other than the street they are on.
  roadsAt(u, a, b) { let n = 0; for (let j = this.off[u]; j < this.off[u + 1]; j++) { const e = this.adj[j], k = this.k[e]; if (e === a || e === b || !(k === 1 || k >= 3 && k <= 6) || this.nm[e] && (this.nm[e] === this.nm[a] || this.nm[e] === this.nm[b])) continue; n = Math.max(n, k >= 4 || this.cars[e] > 50 || this.f[e] >> 13 & 1 ? 3 : k === 3 ? 2 : 1); } return n; },
  leave(e, u) { return this.a[e] === u ? this.ha[e] : this.hb[e]; },
  bend(a, u, b) { let d = Math.abs(this.leave(a, u) - this.leave(b, u)); if (d > Math.PI) d = 2 * Math.PI - d; return Math.PI - d; },
  // How bad one metre of this edge is for running fast: 0 is a smooth path with no cars. Null means never.
  rough(e, night) {
    const f = this.f[e], k = this.k[e], z = f >> 4 & 3, sd = this.sd(e); if (!(this.w[e] < 1e9) || k === 7 || k >= 5 && k !== 8 || sd === 2 || this.avoidSet.has(e)) return null; if (k === 8) return .3;
    return [0, .5, .35, .8, 1.2][k] + (k && sd === 1 ? .3 : 0) + [0, .8, f >> 14 & 1 ? .2 : .7, .03][z] + (f >> 8 & 1 ? night ? .5 : .15 : 0) + (f >> 9 & 1 ? .4 : 0) + (f >> 6 & 3) * .06 + this.fun[e] * .07 + (k === 0 && !this.nm[e] && this.park[e] > .5 ? .08 : 0) + (this.loud[e] ? .05 : 0) + (night ? [.15, 0, .5, .15][f >> 2 & 3] : 0);
  },
  // Steady climbs close to the length of one repeat.
  hills(o) {
    const { rep: Lr, grade: [lo, hi], night } = o, out = [];
    for (let s = 0; s < this.N; s++) for (let j = this.off[s]; j < this.off[s + 1]; j++) {
      let e = this.adj[j], u = this.a[e] === s ? this.b[e] : this.a[e], r = this.rough(e, night); if (r == null || this.k[e] === 8 || this.f[e] >> 11 & 1 || this.el[u] <= this.el[s]) continue;
      const E = [e], N = [s, u], cum = [0, this.len[e]], used = new Set([s, u]); let bad = r * this.len[e], cross = 0, turn = 0;
      while (cum[cum.length - 1] < Lr * .92 && E.length < 60) {
        let be = -1, bs = 1e9, br = 0; for (let q = this.off[u]; q < this.off[u + 1]; q++) { const n = this.adj[q], v = this.a[n] === u ? this.b[n] : this.a[n]; if (used.has(v)) continue; const rr = this.rough(n, night), t = this.bend(e, u, n); if (rr == null || t > 1.1 || this.f[n] >> 11 & 1 || this.el[v] < this.el[u] - 1) continue; const g = (this.el[v] - this.el[u]) / Math.max(30, this.len[n]), sc = t + rr - Math.min(.1, g) * 4 - (this.nm[n] && this.nm[n] === this.nm[e] ? .5 : 0); if (sc < bs) { bs = sc; be = n; br = rr; } }
        if (be < 0) break; const x = this.roadsAt(u, e, be); cross += x; turn += this.bend(e, u, be) > .75 ? 1 : 0; e = be; u = this.a[e] === u ? this.b[e] : this.a[e]; E.push(e); N.push(u); used.add(u); bad += br * this.len[e]; cum.push(cum[cum.length - 1] + this.len[e]);
      }
      const L = cum[cum.length - 1], rise = this.el[u] - this.el[s]; if (L < Lr * .8 || L > Lr * 1.6 || rise < 3) continue;
      const g = rise / L * 100, h = d => { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const a = this.el[N[i - 1]], b = this.el[N[i]]; return a + (b - a) * (d - cum[i - 1]) / Math.max(1, cum[i] - cum[i - 1]); }, part = [0, 1, 2].map(i => (h((i + 1) * L / 3) - h(i * L / 3)) / (L / 3) * 100), uneven = Math.max(...part) - Math.min(...part);
      const miss = Math.max(0, lo - g, g - hi); if (miss > 2.5) continue;
      out.push({ E, s, t: u, L, rise, g, uneven, cross, bad: miss * .3 + Math.max(0, uneven - 2) * .03 + cross * .12 + turn * .05 + bad / L * .7 + Math.abs(L - Lr) / Lr * .25 });
    }
    return this.sift(out, 400);
  },
  // Turnarounds when a fast session goes back and forth on L metres: how many in all, and how many break up a fast part.
  turns(L, o, Q = o.span || o.n * o.rep + (o.n - 1) * (o.rec || 0)) {
    const seg = o.segs || Array.from({ length: 2 * o.n - 1 }, (_, i) => i % 2 ? [o.rec || 0, 0] : [o.rep, 1]); let all = 0, mid = 0;
    for (let d = L; d < Q - 60; d += L) { all++; let a = 0; for (const [m, hard] of seg) { if (hard && d > a + 60 && d < a + m - 60) mid++; a += m; } }
    return { all, mid, cost: Math.min(.6, o.quick ? all * .008 + mid * .08 : all * .015 + mid * .06) };
  },
  // Net grade of each fast part, in percent, for a route whose session starts d0 metres in. Repeats that differ are hard to compare.
  grades(E, s, d0, o) {
    const N = this.nodesOf(E, s), cum = [0]; for (const e of E) cum.push(cum[cum.length - 1] + this.len[e]); const h = d => { let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const a = this.el[N[i - 1]], b = this.el[N[i]]; return a + (b - a) * Math.max(0, Math.min(1, (d - cum[i - 1]) / Math.max(1, cum[i] - cum[i - 1]))); };
    const g = []; let d = d0; for (const [m, hard] of o.segs || Array.from({ length: 2 * o.n - 1 }, (_, i) => i % 2 ? [o.rec || 0, 0] : [o.rep, 1])) { if (hard) g.push(Math.round((h(d + m) - h(d)) / Math.max(1, m) * 1000) / 10); d += m; } return g;
  },
  // The last open bathroom passed before metre d0, as metres along the route. Null when there is none.
  wcAt(E, s, d0) { let u = s, d = 0, at = this._wc?.has(s) ? 0 : null; for (const e of E) { u = this.a[e] === u ? this.b[e] : this.a[e]; d += this.len[e]; if (d > d0 + 30) break; if (this._wc?.has(u)) at = d; } return at; },
  // Bathrooms the runner can use, and the junctions beside them.
  bathrooms(L) { this._wc = new Set(); this._wn = []; for (const [x, y] of L || []) { const v = this.nearNode(x, y, 150); if (v < 0) continue; this._wn.push(v); this._wc.add(v); this.near(x, y, 80, q => { this._wc.add(q); }); } },
  // What the runner said about this place after a workout: 1, -1, or 0 for nothing. The newest verdict wins.
  said(N, o) { const Q = [.25, .5, .75].map(q => N[Math.floor((N.length - 1) * q)]); for (const r of o.rated || []) if (Q.filter(v => r.P.some(p => Math.hypot(p[0] - this.x[v], p[1] - this.y[v]) < 60)).length > 1) return r.up; return 0; },
  // How much of a stretch to use, so that it has the fewest turnarounds and they fall in the jogs where they can.
  leg(c, o) {
    let L = 0, best = null; const full = this.turns(c.L, o); if (!full.all) return { ...c, turn2: full };
    c.E.forEach((e, i) => { L += this.len[e]; if (L < c.L * .5) return; const t = this.turns(L, o); if (!best || t.cost < best.t.cost) best = { t, L, i }; });
    return best.t.cost < full.cost ? { ...c, E: c.E.slice(0, best.i + 1), t: this.nodesOf(c.E, c.s)[best.i + 1], L: best.L, turn2: best.t } : { ...c, turn2: full };
  },
  // Flat stretches with no cars and few crossings: one way for a repeat, or a circuit to lap.
  flats(o) {
    const { rep: Lr, night } = o, half = (o.span || o.n * Lr) / 2, wants = [Lr > 4000 ? Math.max(2500, Lr / 2) : Lr, half - 25].filter((v, i) => !i || v > Lr * 1.15), want = wants[0], far = Math.max(6500, Math.min(9000, half + 300)), out = [], seen = new Map();
    const good = new Uint8Array(this.M); for (let e = 0; e < this.M; e++) { const r = this.rough(e, night); good[e] = r != null && r < .45 ? 1 : 0; }
    for (let s = 0; s < this.N; s++) {
      let ok = 0; for (let j = this.off[s]; j < this.off[s + 1]; j++) ok |= good[this.adj[j]]; if (!ok) continue;
      const ck = Math.floor(this.x[s] / 150) + '_' + Math.floor(this.y[s] / 150); if ((seen.get(ck) || 0) > 1) continue; seen.set(ck, (seen.get(ck) || 0) + 1);
      for (let j = this.off[s]; j < this.off[s + 1]; j++) {
        let e = this.adj[j], u = s, bad = 0, L = 0, cross = 0, turn = 0, up = 0, down = 0, crowd = 0, best = [], next = good[e] ? e : -1; const E = [], used = new Set([s]), snap = closed => ({ E: [...E], s, t: u, L, cross, turn, up, down, crowd: crowd / L, bad: bad / L + Math.max(0, Math.max(up, down) / L - .01) * 9 + cross / (L / 1000) * (o.quick ? .14 : .18) + turn / (L / 1000) * .025 + Math.max(0, crowd / L) * .18 * (o.early ? .5 : 1) + (closed ? Math.max(0, (o.span || 0) / L - 3) * .03 : 0), closed });
        while (next >= 0 && L < far) {
          if (E.length) { cross += this.roadsAt(u, e, next); if (this.bend(e, u, next) > .75) turn++; } const v = this.a[next] === u ? this.b[next] : this.a[next], l = this.len[next], br = this.f[next] >> 11 & 1;
          bad += (this.rough(next, night) + (br && l > 150 ? .15 : 0)) * l; if (!br) { const z = this.el[v] - this.el[u]; z > 0 ? up += z : down -= z; } crowd += (this.fun[next] * .5 + (this.park[next] > .5 ? .35 : 0) + (this.f[next] >> 10 & 1 ? .35 : 0) - (this.f[next] >> 8 & 1 ? .5 : 0)) * l;
          E.push(next); e = next; u = v; L += l;
          if (u === s) { if (L >= 700) out.push(snap(true)); break; }
          if (used.has(u)) break; used.add(u);
          if (best.length < wants.length && L >= wants[best.length]) best.push(snap(false));
          next = -1; let bs = 1.6; for (let q = this.off[u]; q < this.off[u + 1]; q++) { const n = this.adj[q], v2 = this.a[n] === u ? this.b[n] : this.a[n]; if (n === e || used.has(v2) && v2 !== s) continue; const rr = this.rough(n, night); if (rr == null || rr > .9) continue; const t = this.bend(e, u, n); if (t > 1.7) continue; const sc = t * .7 + rr * 1.6 + this.roadsAt(u, e, n) * .1 - (this.nm[n] && this.nm[n] === this.nm[e] ? .6 : 0); if (sc < bs) { bs = sc; next = n; } }
        }
        if (best.length < wants.length && u !== s && L >= Math.max(500, want * .4) && !(best.length && L < best[0].L * 1.15)) best.push(snap(false));
        for (const c of best) { c.bad += this.turns(c.L, o).cost; out.push(c); }
      }
    }
    // named circuits, such as the park loops, judged the same way
    for (const c of this.circuits?.length ? this.cir() : []) { let u = c.g, L = 0, bad = 0, up = 0, down = 0, crowd = 0, cross = 0; const N = this.nodesOf(c.E, c.g); c.E.forEach((e, i) => { const l = this.len[e], z = this.el[N[i + 1]] - this.el[u]; z > 0 ? up += z : down -= z; bad += (this.rough(e, night) ?? 1.5) * l; crowd += (this.fun[e] * .5 + (this.park[e] > .5 ? .35 : 0)) * l; if (i) cross += this.roadsAt(u, c.E[i - 1], e); L += l; u = N[i + 1]; }); if (L > 700) out.push({ E: c.E, s: c.g, t: c.g, L, cross, turn: 0, up, down, crowd: crowd / L, bad: bad / L + Math.max(0, up / L - .01) * 9 + cross / (L / 1000) * .18 + crowd / L * .18 * (o.early ? .5 : 1), closed: true, cir: c.n + ' ' + c.short }); }
    this.setPrefs({ ...o, hills: 'rolling' }); return this.sift(out, 1000);
  },
  // Keep the best few hundred, dropping near copies.
  sift(L, n) { L.sort((p, q) => p.bad - q.bad); const at = new Map(), o = [], ends = new Set(); for (const c of L) { const id = c.closed ? '' : [Math.min(c.s, c.t), Math.max(c.s, c.t), Math.round(c.L)].join(); if (id && ends.has(id)) continue; if (id && !c.rise) ends.add(id); const v = c.E[c.E.length >> 1], k = v + (c.closed ? 'c' : c.rise ? '' : 'l' + Math.round(c.L / 1200)); if (at.has(k)) continue; let hit = 0; for (const e of c.E) hit += at.get('e' + e) >= (c.rise ? 2 : 4) ? this.len[e] : 0; if (hit > c.L * .7) continue; at.set(k, 1); for (const e of c.E) at.set('e' + e, (at.get('e' + e) || 0) + 1); o.push(c); if (o.length >= n) break; } return o; },
  // Where the car-free paths are: one point for each 300 m square that has a fair length of them.
  pathSpots() {
    if (this._ps) return this._ps; const C = new Map(); for (let e = 0; e < (this.trk ?? this.M); e++) { if (this.k[e] || !(this.w[e] < 1e9) || this.len[e] < 20) continue; const v = this.a[e], k = Math.floor(this.x[v] / 300) + '_' + Math.floor(this.y[v] / 300), c = C.get(k) || { m: 0, l: 0 }; c.m += this.len[e]; if (this.len[e] > c.l && this.open(v)) { c.l = this.len[e]; c.v = v; c.x = this.x[v]; c.y = this.y[v]; } C.set(k, c); }
    return this._ps = [...C.values()].filter(c => c.v != null && c.m > 150).map(c => ({ ...c, m: Math.min(900, c.m) }));
  },
  // Out and back on car-free path from v, about m metres each way. Null when the path there is too short.
  stroll(v, m) {
    let best = null; for (let j = this.off[v]; j < this.off[v + 1]; j++) {
      let e = this.adj[j], u = v, L = 0; const E = [], used = new Set([v]); if (this.k[e] || e >= this.trk || (this.rough(e, this.p.night) ?? 1) > .45) continue;
      while (e >= 0) {
        if (L + this.len[e] > m + 250) break; E.push(e); L += this.len[e]; u = this.a[e] === u ? this.b[e] : this.a[e]; used.add(u); if (L > m - 80) break;
        let n = -1, bs = 1.3; for (let q = this.off[u]; q < this.off[u + 1]; q++) { const c = this.adj[q], z = this.a[c] === u ? this.b[c] : this.a[c]; if (used.has(z) || this.k[c] || c >= this.trk || (this.rough(c, this.p.night) ?? 1) > .45) continue; const t = this.bend(e, u, c) - (this.nm[c] && this.nm[c] === this.nm[e] ? .5 : 0); if (t < bs) { bs = t; n = c; } } e = n;
      }
      if (L > 300 && (!best || Math.abs(L - m) < Math.abs(best.L - m))) best = { E, L };
    }
    return best && [...best.E, ...[...best.E].reverse()];
  },
  // A way from a to b of about the asked length, so the warmup jog comes out right.
  jog(a, b, want, wc) {
    const p = this.path(a, b); if (!p) return null; let best = p, L = this.L(p); if (want - L < 350) return { E: p, L };
    // Metres run beside traffic count against a jog, so paths and quiet streets win over sidewalks on bigger roads.
    const street = E => { let m = 0; for (const e of E) m += this.len[e] * [0, .35, .5, 1, 1.4, 1.6, 2, .3, .2][this.k[e]] * (1 - .5 * this.park[e]); return m; };
    best.sc = undefined; let gap = want - L; const X = (this.x[a] + this.x[b]) / 2, Y = (this.y[a] + this.y[b]) / 2;
    const judge = (E, more = 0) => { const l = this.L(E), miss = Math.abs(l - want) + (l > want ? 100 : 0); let c = 0, x = 0, u = a; E.forEach((e, i) => { if (i && (this.sig[u] || this.roadsAt(u, E[i - 1], e) > 1)) x++; c += Math.min(6, this.w[e]) * this.len[e]; u = this.a[e] === u ? this.b[e] : this.a[e]; }); let sc = miss + c / l * 160 + x * 45 + street(E) * .45; sc += more; if (wc && this._wc?.size) { const at = this.wcAt(E, a, l); if (at != null) sc -= l - at < 1700 ? 320 : 180; } if (sc < (best.sc ?? 1e9) && miss < gap) { best = E; best.sc = sc; } return { l, miss }; };
    // straight there, then easy miles out and back on the path itself
    for (const [v, first] of [[b, false], [a, true]]) { const w = this.stroll(v, gap / 2); if (w) judge(first ? [...w, ...p] : [...p, ...w], 150); }
    // by way of the biggest pieces of path that fit the distance
    for (const v of this.pathSpots().map(z => { const d = (Math.hypot(this.x[a] - z.x, this.y[a] - z.y) + Math.hypot(this.x[b] - z.x, this.y[b] - z.y)) * 1.25; return { v: z.v, q: z.m - Math.abs(d - want) * .8, d }; }).filter(z => z.d > want * .55 && z.d < want * 1.1).sort((p, q) => q.q - p.q).slice(0, 6)) { const g = this.thread([a, v.v, b]); if (g) judge(this.trim(g.flat(), a, new Set())); }
    // or by way of a bathroom
    if (wc) for (const v of (this._wn || []).map(v => ({ v, d: (Math.hypot(this.x[a] - this.x[v], this.y[a] - this.y[v]) + Math.hypot(this.x[b] - this.x[v], this.y[b] - this.y[v])) * 1.25, e: Math.hypot(this.x[b] - this.x[v], this.y[b] - this.y[v]) })).filter(z => z.d < want * 1.1).sort((p, q) => p.e - q.e).slice(0, 4)) { const g = this.thread([a, v.v, b]); if (g) judge(this.trim(g.flat(), a, new Set([v.v]))); }
    for (let q = 0; q < 10; q++) { const th = q * .628; let r = Math.max(200, gap * .4); for (let it = 0; it < 4; it++) {
      const v = this.aim(X + Math.cos(th) * r, Y + Math.sin(th) * r, Math.max(150, r * .3)); if (v < 0) break; const g = this.thread([a, v, b]); if (!g) break; const { l, miss } = judge(this.trim(g.flat(), a, new Set())); if (miss < 160) break; r *= Math.max(.5, Math.min(1.8, (want - L + 200) / Math.max(200, l - L + 200))); } }
    return { E: best, L: this.L(best) };
  },
  // A workout in laps of a running track. o.tracks: [{ i, v (where the way in meets the lap), e (its edges in order from v), lap }]
  onTrack(o, progress) {
    const got = [], S0 = o.start, need = (o.warm || 0) * 1.12 + 250;
    o.tracks.forEach((t, q) => {
      this.setPrefs({ ...o, hills: 'rolling', track: t.i }); const S = this.nearNode(S0[0], S0[1]); if (S < 0) return; const way = o.long ? (this._easy = {}, this.easyTo(S, t.v, o.warm, { ...o, track: t.i })) : this.jog(S, t.v, o.warm || 0, 1); progress((q + 1) / o.tracks.length); if (!way || way.L > Math.max(1200, need)) return;
      const Q = o.span || o.n * o.rep, sec = []; let l = 0; while (l < Q - this.len[t.e[0]] / 2) { const e = t.e[sec.length % t.e.length]; sec.push(e); l += this.len[e]; }
      const end = this.nodesOf(sec, t.v).pop(), home = this.jog(end, S, o.cool || 0); if (!home) return; const over = (Math.max(0, way.L - (o.warm || 0) - 300) + Math.max(0, home.L - (o.cool || 0) - 300)) / 1609;
      const E = [...way.E, ...sec, ...home.E]; got.push(Object.assign(this.describe(E, S, o), { score: .32 + over * .15 + (t.lap === 400 ? 0 : .15) + (o.also && !t.open ? .1 : 0) - this.said([t.v, t.v, t.v], o) * .2 + (way.L + home.L) / 1609 * .01, wk: { kind: 'track', said: this.said([t.v, t.v, t.v], o), wc: this.wcAt(E, S, way.L), n: o.n, i: t.i, d0: way.L, d1: way.L + l, len: t.lap, name: t.n, way: way.L, home: home.L, past: way.past, laps: l / t.lap, path: 1, dark: (this.f[t.e[0]] >> 2 & 3) === 1 ? 0 : 1, at: [this.x[t.v], this.y[t.v]] } }));
    });
    this.setPrefs(o); got.sort((a, b) => a.score - b.score); return got.length ? { routes: got.slice(0, 3), lost: [] } : { error: 'No track within your warmup.' };
  },
  // o: kind 'hill' or 'fast', n repeats of rep metres with rec metres of jogging between, warm and cool metres, grade [lo, hi], start, spots, fav [[x, y, r]]
  workout(o, progress = () => {}) {
    this.setPrefs({ ...o, hills: 'rolling' }); this.bathrooms(o.wc);
    if (o.tracks) return this.onTrack(o, progress); if (o.long) return this.longRun(o, progress);
    this._ps = null; this.setPrefs({ ...o, hills: 'rolling' }); const S = this.nearNode(o.start[0], o.start[1]); if (S < 0) return { error: 'No runnable street near that start.' };
    const hill = o.kind === 'hill', all = hill ? this.hills(o) : this.flats(o); progress(.4);
    if (o.rated?.length) for (const c of all) c.said = this.said(this.nodesOf(c.E, c.s), o);
    const mid = c => { const e = c.E[c.E.length >> 1]; return [this.x[this.a[e]], this.y[this.a[e]]]; }, liked = c => (o.fav || []).some(([x, y, r]) => { const m = mid(c); return Math.hypot(m[0] - x, m[1] - y) < r; });
    const turnAt = (c, near) => { // where to join it: the bottom of a hill, either end of a stretch, or the closest point of a circuit
      if (hill) return c; const D = v => Math.hypot(this.x[v] - this.x[near], this.y[v] - this.y[near]); if (!c.closed) return D(c.t) < D(c.s) ? { ...c, E: [...c.E].reverse(), s: c.t, t: c.s } : c;
      const N = this.nodesOf(c.E, c.s); let b = 0; for (let i = 1; i < c.E.length; i++) if (D(N[i]) < D(N[b])) b = i; return { ...c, E: [...c.E.slice(b), ...c.E.slice(0, b)], s: N[b], t: N[b] }; };
    const from = (st, limit, keep, mins) => {
      const sx = this.x[st], sy = this.y[st], near = all.map(c => { c = turnAt(c, st); if (!hill && !c.closed) c = this.leg(c, o); const d = Math.hypot(this.x[c.s] - sx, this.y[c.s] - sy) * 1.2; return { c, d, far: d * 1.85 > (o.warm || 0) + (o.cool || 0) + EXTRA ? 1 : 0, q: c.bad + Math.max(0, d - (o.cool || 0)) / 1609 * .06 - (liked(c) ? c.cir && o.lap ? .35 : .15 : 0) - (c.said > 0 ? .2 : c.said < 0 ? -.35 : 0) }; }).filter(z => z.d < limit).sort((a, b) => a.far - b.far || a.q - b.q), got = [];
      const tried = new Map(); let left = keep; // near copies of one path don't crowd out the others
      for (const { c, q } of near) {
        if (!left) break; let seen = 0; for (const e of c.E) if ((tried.get(e) || 0) > 1) seen += this.len[e]; if (seen > c.L * .6) continue; left--; for (const e of c.E) tried.set(e, (tried.get(e) || 0) + 1);
        let way = this.path(st, c.s); if (!way || this.L(way) > limit) continue; way = this.jog(st, c.s, o.warm || 0, 1); let sec = [];
        if (hill) for (let i = 0; i < o.n; i++) sec = sec.concat(c.E, [...c.E].reverse());
        else { const Q = o.span || o.n * o.rep + (o.n - 1) * (o.rec || 0); let l = 0, back = false; while (l < Q - 60) { for (const e of back ? [...c.E].reverse() : c.E) { sec.push(e); l += this.len[e]; if (l >= Q - 60) break; } if (!c.closed) back = !back; } }
        let top = 0, end = this.nodesOf(sec, c.s).pop(), home = this.jog(end, st, o.cool || 0);
        if (hill && home && home.E[0] === c.E[0]) { sec = sec.slice(0, -c.E.length); end = c.t; top = 1; home = this.jog(end, st, o.cool || 0); } // home is over the hill, so finish at the top
        if (!home) continue; if (home.L > limit * 1.25) continue;
        const Ls = this.L(sec), over = (Math.max(0, way.L - (o.warm || 0) - 300) + Math.max(0, home.L - (o.cool || 0) - 300)) / 1609;
        const nm = {}; for (const e of c.E) { const t = this.names[this.nm[e]]; if (t) nm[t] = (nm[t] || 0) + this.len[e]; } const name = Object.entries(nm).sort((a, b) => b[1] - a[1])[0];
        const X = this.sides(c.E, this.nodesOf(c.E, c.s)); let cross = 0; for (let i = 1; i < c.E.length; i++) if (X[i]?.length) cross++;
        let path = 0, dark = 0; for (const e of c.E) { if (this.k[e] === 0) path += this.len[e]; if ((this.f[e] >> 2 & 3) !== 1) dark += this.len[e]; }
        const turn = hill || c.closed ? null : this.turns(c.L, o, Ls);
        const whole = [...way.E, ...sec, ...home.E], br = c.E.reduce((m, e) => m + (this.f[e] >> 11 & 1 ? this.len[e] : 0), 0), gr = hill || o.n < 2 || br > c.L * .2 ? null : this.grades(whole, st, way.L, o), apart = gr ? Math.min(.1, Math.max(0, Math.max(...gr) - Math.min(...gr) - .8) * .04) : 0;
        got.push({ c, E: whole, extra: way.L + home.L - (o.warm || 0) - (o.cool || 0), score: apart + .3 + Math.max(0, q + ((o.fav || []).length ? .15 : 0)) + over * .12, wk: { kind: o.kind, said: c.said || 0, gr, wc: this.wcAt(whole, st, way.L), n: o.n, d0: way.L, d1: way.L + Ls, len: c.L, name: c.cir || (name && name[1] > c.L * .4 ? name[0] : ''), cross, path: path / c.L, dark: dark / c.L, way: way.L, home: home.L, liked: liked(c), at: mid(c), ...(hill ? { rise: c.rise * 3.281, g: c.g, uneven: c.uneven, top } : { laps: c.closed ? Ls / c.L : 0, turns: turn?.all || 0, mid: turn?.mid || 0, up: Math.max(c.up, c.down) * 3.281, crowd: c.crowd }) }, mins });
      }
      // no more than about a mile of extra jogging, unless there is nothing closer
      const near1 = got.filter(z => z.extra < EXTRA); return (near1.length ? near1 : got.sort((a, b) => a.extra - b.extra).slice(0, 1)).sort((a, b) => a.score - b.score);
    };
    const ov = (p, q) => { const s = new Set(p.c.E); let m = 0; for (const e of q.c.E) if (s.has(e)) m += this.len[e]; return m / Math.min(p.c.L, q.c.L); };
    const limit = Math.max(1200, (o.warm || 0) * (hill ? 1.12 : 1.3) + (hill ? 250 : 500)), foot = from(S, limit, hill ? 16 : 24), pick = []; progress(.7);
    for (const z of foot) { if (pick.length === 3) break; if (z.score > foot[0].score + .8) break; if (pick.every(p => ov(p, z) < .35)) pick.push(z); }
    if (o.also?.length) { const t = this.onTrack({ ...o, tracks: o.also }, () => {}).routes?.[0]; if (t && t.wk.way + t.wk.home - (o.warm || 0) - (o.cool || 0) < EXTRA) { if (pick.length === 3) pick.pop(); pick.push({ track: t, score: t.score, c: { E: [], L: 1 } }); pick.sort((a, b) => a.score - b.score); } }
    let drive = null; (o.spots || []).forEach((p, i, a) => { const v = this.nearNode(p.p[0], p.p[1], 400); if (v >= 0) { const b = from(v, Math.min(limit, 2600), 3, p.m)[0]; if (b && (!drive || b.score + p.m * .007 < drive.score + drive.mins * .007)) { drive = b; b.spot = p.n; b.trailOf = p.t; b.st = v; } } progress(.7 + .3 * (i + 1) / a.length); });

    if (drive && pick.length && (drive.score + drive.mins * .007 > pick[0].score - .12 || pick.some(p => p.score < drive.score + .15 && ov(p, drive) > .3))) drive = null;
    const L = [...pick, ...(drive ? [drive] : [])]; if (!L.length) return { error: hill ? 'No hill that fits within your warmup.' : 'No flat, car-free stretch within your warmup.' };
    return { routes: L.map(z => z.track || Object.assign(this.describe(z.E, z.st ?? S, o), { score: z.score, wk: z.wk, ...(z.spot ? { spot: z.spot, trailOf: z.trailOf, mins: z.mins } : {}) })), lost: [] };
  }
});
// Track laps are on the map but closed to ordinary routes: only a track workout opens the one it uses.
{ const set = Engine.prototype.setPrefs; Engine.prototype.setPrefs = function (p) { set.call(this, p); for (let i = this.trk; i < this.M; i++) this.w[i] = p?.track != null && this.tid[i - this.trk] === p.track ? .9 : Infinity; }; }
// ---- website only: long runs with fast miles in them. The easy miles are laps or a loop, and the fast miles come at the planned point, ending as near the start as the map allows.
Object.assign(Engine.prototype, {
  // How well a route suits fast running between a and b metres along it.
  fastPart(E, s, a, b, o) {
    const N = this.nodesOf(E, s), X = this.sides(E, N), nm = {}, W = []; let d = 0, bad = 0, cross = 0, turn = 0, up = 0, down = 0, path = 0, dark = 0, crowd = 0, L = 0, at = null;
    E.forEach((e, i) => {
      const l = this.len[e], q = Math.min(d + l, b) - Math.max(d, a), z = this.el[N[i + 1]] - this.el[N[i]]; if (q > 0) {
        if (d > a && i) { if (X[i]?.length) cross++; if (this.bend(E[i - 1], N[i], e) > .75) turn++; }
        W.push(e); L += q; bad += (this.rough(e, o.night) ?? 1.5) * q; if (!(this.f[e] >> 11 & 1)) z > 0 ? up += z * q / l : down -= z * q / l; if (this.k[e] === 0) path += q; if ((this.f[e] >> 2 & 3) !== 1) dark += q;
        crowd += (this.fun[e] * .5 + (this.park[e] > .5 ? .35 : 0) + (this.f[e] >> 10 & 1 ? .35 : 0)) * q; const n = this.names[this.nm[e]]; if (n) nm[n] = (nm[n] || 0) + q; if (!at && d + l >= (a + b) / 2) at = [this.x[N[i]], this.y[N[i]]];
      } d += l; });
    if (!L) return null; const top = Object.entries(nm).sort((p, q) => q[1] - p[1])[0];
    return { W, cross, turn, up: up * 3.281, path: path / L, dark: dark / L, crowd: crowd / L, at, name: top && top[1] > L * .35 ? top[0] : '', bad: bad / L + Math.max(0, Math.max(up, down) / L - .01) * 9 + cross / (L / 1000) * .2 + turn / (L / 1000) * .03 + Math.max(0, crowd / L) * .18 * (o.early ? .5 : 1) };
  },
  // Easy miles that end at v: a loop back past the start, then the way over. Short ones are one padded jog.
  easyTo(S, v, want, o) {
    const p = this.path(S, v); if (!p) return null; const l = this.L(p); if (want - l < 5000) return this.jog(S, v, want);
    const miles = Math.round((want - l) / 804.67) / 2, c = this._easy ||= {}, near = Object.keys(c).find(k => Math.abs(k - miles) <= .5), r = near ? c[near] : c[miles] = { q: (this.loops({ ...o, miles, hills: 'rolling' }).routes || []).sort((p, q) => p.score + Math.abs(p.miles - miles) * .5 - q.score - Math.abs(q.miles - miles) * .5)[0] }; this.setPrefs({ ...o, hills: 'rolling' });
    return r.q && r.q.s === S ? { E: [...r.q.E, ...p], L: this.L(r.q.E) + l, past: l } : this.jog(S, v, want);
  },
  longRun(o, progress) {
    const p0 = { ...o, hills: 'rolling' }, warm = o.warm || 0, cool = o.cool || 0, span = o.span, far = Math.max(1200, Math.min(warm, cool + 2600)); this._easy = {}; this.setPrefs(p0);
    const S0 = this.nearNode(o.start[0], o.start[1]); if (S0 < 0) return { error: 'No runnable street near that start.' }; const all = this.flats(o); progress(.2);
    const from = (S, full) => {
      const C = [], D = v => Math.hypot(this.x[v] - this.x[S], this.y[v] - this.y[S]) * 1.2, add = (E, home, x) => C.push({ E, L: this.L(E), home, ...x });
      // the whole run as one good route, either way round
      const goal = warm + span + cool; this.setPrefs(p0);
      if (full) for (const r of this.loops({ ...p0, miles: goal / 1609.344 }).routes || []) if (r.s === S) { add(r.E, 0, { laps: r.laps, lap: r.lapName }); if (!r.ob && !r.lapName) add([...r.E].reverse(), 0, {}); }
      this.setPrefs(p0); if (!full) for (const out of this.turnarounds(S, goal / 2, 400)) add([...out, ...[...out].reverse()], 0, {}); progress(.5);
      // laps of one circuit, joined at whichever point makes the distance come out right, so the last fast mile ends at the point closest to the start
      const rings = all.filter(c => c.closed && c.L >= 1600).map(c => { const N = this.nodesOf(c.E, c.s); let b = 0; for (let i = 1; i < c.E.length; i++) if (D(N[i]) < D(N[b])) b = i; return { ...c, E: [...c.E.slice(b), ...c.E.slice(0, b)], s: N[b], d: D(N[b]) }; }).filter(c => c.d < far).map(c => ({ ...c, q: c.bad + c.d / 1609 * .08 - (c.cir && o.lap ? .3 : 0) })).sort((a, b) => a.q - b.q).slice(0, full ? 8 : 3);
      for (const c of rings) {
        const home = c.s === S ? [] : this.path(c.s, S), hl = home && this.L(home); if (!home || hl > far * 1.2) continue; const T = warm + span + Math.max(cool, hl), N = this.nodesOf(c.E, c.s), cum = [0]; for (const e of c.E) cum.push(cum[cum.length - 1] + this.len[e]); let best = null, d0 = 0;
        for (let q = 0; q < 10; q++) { let i = 0; if (q) while (cum[i] < c.L * q / 10) i++; if (i >= c.E.length) continue; const way = N[i] === S ? [] : this.path(S, N[i]); if (!way) continue; const w = this.L(way), arc = i ? c.L - cum[i] : 0, n = Math.max(0, Math.round((T - w - arc - hl) / c.L)), tot = w + arc + n * c.L + hl; if (!q) d0 = w; const miss = Math.abs(tot - T) * (tot < T ? 1.3 : 1) + Math.max(0, w - d0) * .4; if (n + arc && (!best || miss < best.miss)) best = { miss, way, i, n, w, arc }; }
        if (!best || best.miss > 2200) continue; let E = [...best.way, ...(best.i ? c.E.slice(best.i) : [])]; for (let i = 0; i < best.n; i++) E = E.concat(c.E); add([...E, ...home], hl, { to: best.w, ring: c.L, laps: best.n + best.arc / c.L, lap: c.cir || '' }); }
      progress(.7);
      // an easy loop first, then the fast miles on the best stretch nearby
      const st = all.filter(c => !c.closed).map(c => D(c.t) < D(c.s) ? { ...c, E: [...c.E].reverse(), s: c.t, t: c.s } : c).map(c => ({ ...c, d: D(c.s) })).filter(c => c.d < far).map(c => ({ ...c, q: c.bad + Math.max(0, c.d - cool) / 1609 * .15 })).sort((a, b) => a.q - b.q).slice(0, full ? 5 : 2);
      for (let c of st) { c = this.leg(c, o); const sec = []; let l = 0, back = false; while (l < span - 60) { for (const e of back ? [...c.E].reverse() : c.E) { sec.push(e); l += this.len[e]; if (l >= span - 60) break; } back = !back; }
        const end = this.nodesOf(sec, c.s).pop(), home = this.jog(end, S, cool); if (!home || home.L > far * 1.4) continue; const way = full ? this.easyTo(S, c.s, warm, p0) : this.jog(S, c.s, warm); if (!way) continue; add([...way.E, ...sec, ...home.E], home.L, { len: c.L, past: way.past, uturns: c.turn2.all, d0: way.L, d1: way.L + l }); }
      const out = []; this.setPrefs(p0);
      for (const c of C) { const d1 = c.d1 ?? c.L - Math.max(cool, c.home), d0 = c.d0 ?? Math.max(0, d1 - span), f = this.fastPart(c.E, S, d0, d1, o); if (!f || d0 < warm * .6) continue; const R = this.describe(c.E, S, o); if (R.fast > 100) continue;
        const like = (o.fav || []).some(([x, y, r]) => Math.hypot(f.at[0] - x, f.at[1] - y) < r), over = Math.max(0, Math.abs(c.L - goal) - 300) / 1609;
        const last = this.fastPart(c.E, S, d1 - (d1 - d0) * .4, d1, o), score = .3 + f.bad * .7 + (last || f).bad * .3 + (R.lights * 1.5 + R.crossings * .5) / R.miles * .025 + R.nosw / c.L * .5 + R.detour * .2 + over * .12 + Math.max(0, c.home - cool) / 1609 * .12 + Math.max(0, (c.laps || 0) - 5) * .04 + (c.uturns || 0) * .04 + ((o.fav || []).length ? .15 : 0) - (like ? c.lap && o.lap ? .4 : .15 : 0);
        out.push({ R, W: f.W, extra: c.L - goal, score, wk: { kind: 'fast', long: 1, gr: o.n > 1 ? this.grades(c.E, S, d0, o) : null, wc: this.wcAt(c.E, S, d0), n: o.n, d0, d1, len: c.len || d1 - d0, name: c.lap || f.name, cross: f.cross, path: f.path, dark: f.dark, way: d0, home: c.L - d1, end: c.home, at: f.at, laps: c.ring ? (d1 - d0) / c.ring : 0, ring: c.ring || 0, all: c.laps || 0, to: c.to, past: c.past, uturns: c.uturns || 0, up: f.up, crowd: f.crowd, whole: !c.ring && !c.len, liked: like } }); }
      const near1 = out.filter(z => z.extra < EXTRA); return (near1.length ? near1 : out.sort((a, b) => a.extra - b.extra).slice(0, 1)).sort((a, b) => a.score - b.score);
    };
    const share = (A, B) => { const s = new Set(A); let m = 0, t = 0; for (const e of new Set(B)) { t += this.len[e]; if (s.has(e)) m += this.len[e]; } return m / t; }, same = (p, q) => share(p.W, q.W) > .5 && share(p.R.E, q.R.E) > .5;
    const foot = from(S0, true), pick = []; for (const z of foot) { if (pick.length === 3 || z.score > foot[0].score + .8) break; if (!pick.some(p => same(p, z))) pick.push(z); }
    let drive = null; (o.spots || []).slice(0, 5).forEach((p, i, a) => { const v = this.nearNode(p.p[0], p.p[1], 400), b = v >= 0 && from(v, false)[0]; if (b && (!drive || b.score + p.m * .007 < drive.score + drive.mins * .007)) drive = Object.assign(b, { mins: p.m, spot: p.n, trailOf: p.t }); progress(.75 + .25 * (i + 1) / a.length); });
    if (drive && pick.length && (drive.score + drive.mins * .007 > pick[0].score - .2 || pick.some(p => same(p, drive)))) drive = null;
    this._easy = null; this.setPrefs(p0); const L = [...pick, ...(drive ? [drive] : [])]; if (!L.length) return { error: 'No route at that distance has a good place for the fast miles.' };
    return { routes: L.map(z => Object.assign(z.R, { score: z.score, wk: z.wk, ...(z.spot ? { spot: z.spot, trailOf: z.trailOf, mins: z.mins } : {}) })), lost: [] };
  }
});
// ---- website only: routes runners recommend, traced from written descriptions (picks.json) onto this map
Object.assign(Engine.prototype, {
  // Follow the named streets and trails through the route's points, or the shortest way between close-set points when `only` is an empty list. Null when this map can't hold it or the length comes out wrong.
  trace(p) {
    const c = this._tr ||= {}; if (p.id in c) return c[p.id]; c[p.id] = null; const base = this.p; this.setPrefs({});
    const ok = new Set(p.only || []), w0 = this.w, tc = this.turnCost, named = e => ok.has(this.names[this.nm[e]]);
    const on = q => { let b = -1, bd = 1e9; this.near(q[0], q[1], 150, (v, d) => { if (d >= bd) return; let hit = !ok.size; for (let j = this.off[v]; j < this.off[v + 1] && !hit; j++) hit = named(this.adj[j]); if (hit) { bd = d; b = v; } }); return b >= 0 ? b : this.nearNode(q[0], q[1], 75); };
    const tight = p.only && !p.only.length, ns = p.pts.map(q => tight ? this.onLine(q) : on(q));
    if (!ns.some(v => v < 0 || v == null)) {
      this.w = Float64Array.from(w0, (v, i) => named(i) ? .5 : ok.size ? v * 6 : tight && v < 1e9 ? 1 : v); const lo = this.lo; this.lo = .4; this.turnCost = 0;
      // a stop is a junction, or a stretch of path to run along in whichever direction is shorter
      const first = ns[0].e == null ? ns[0] : ns[0].a, legs = []; let at = first, good = true;
      const stops = p.kind === 'ob' ? ns.slice(1) : [...ns.slice(1), ns[0]], far = (v, s) => { const x = s.e == null ? s : s.a; return Math.hypot(this.x[v] - this.x[x], this.y[v] - this.y[x]); };
      for (let i = 0; i < stops.length && good; i++) {
        const s = stops[i]; if (s.e == null || (i === stops.length - 1 && p.kind !== 'ob')) { const v = s.e == null ? s : first, l = this.path(at, v); if (l) legs.push(...l); else good = false; at = v; continue; }
        if (legs[legs.length - 1] === s.e) continue; let best = null;
        for (const [u, v] of [[s.a, s.b], [s.b, s.a]]) { const l = this.path(at, u); if (!l) continue; const c = this.L(l) + (stops[i + 1] == null ? 0 : far(v, stops[i + 1])), e = l[l.length - 1] === s.e ? l : [...l, s.e]; if (!best || c < best.c) best = { c, l: e, v: e === l ? u : v }; }
        if (best) { legs.push(...best.l); at = best.v; } else good = false;
      }
      // a point just off the road makes a short there-and-back spur: cut those, keep real turnarounds
      for (let i = 1; i < legs.length; i++) if (legs[i] === legs[i - 1]) { let n = 1; while (i - 1 - n >= 0 && i + n < legs.length && legs[i - 1 - n] === legs[i + n]) n++; if (this.L(legs.slice(i, i + n)) < 250) { legs.splice(i - n, 2 * n); i = Math.max(0, i - n - 1); } }
      this.lo = lo; const L = this.L(legs); if (good && Math.abs(L / MI - p.mi) <= Math.max(.15, p.mi * .1)) c[p.id] = { E: legs, L, s: first };
    }
    this.w = w0; this.turnCost = tc; this.setPrefs(base); return c[p.id] = this.neat(c[p.id], p);
  },
  // The junction within 15 m of a point, or else the piece of street or path nearest to it, within 60 m.
  onLine(q) {
    let n = -1, nd = 15; this.near(q[0], q[1], 15, (v, d) => { if (d < nd && this.open(v)) { nd = d; n = v; } }); if (n >= 0) return n; let r = null, bd = 60; const seen = new Set();
    this.near(q[0], q[1], 520, v => { for (let j = this.off[v]; j < this.off[v + 1]; j++) { const e = this.adj[j]; if (seen.has(e) || !(this.w[e] < 1e9)) continue; seen.add(e); const P = this.coords([e], v).P; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], x = P[i][0] - a, y = P[i][1] - b, t = Math.max(0, Math.min(1, ((q[0] - a) * x + (q[1] - b) * y) / (x * x + y * y || 1))), d = Math.hypot(q[0] - a - t * x, q[1] - b - t * y); if (d < bd) { bd = d; const N = this.nodesOf([e], v); r = { e, a: v, b: N[1] }; } } } });
    return r;
  },
  // One recommended route at about D metres, starting from node S.
  pickFrom(p, t, S, D) {
    const N = this.nodesOf(t.E, t.s); let k = -1, bd = 1e9; N.forEach((v, i) => { const d = Math.hypot(this.x[v] - this.x[S], this.y[v] - this.y[S]); if (d < bd) { bd = d; k = i; } });
    const out = N[k] === S ? [] : this.path(S, N[k]); if (!out) return null; const a = this.L(out), back = [...out].reverse(); if (a > D * .3) return null;
    if (p.kind === 'ob') {
      if (D < (p.min || 2) * MI - 805) return null; const want = D / 2 - a, side = [t.E.slice(k), t.E.slice(0, k).reverse()].map(e => ({ e, l: this.L(e) })).sort((x, y) => y.l - x.l)[0];
      if (want < 800 || side.l < want - 400) return null; const e = []; let l = 0; for (const i of side.e) { if (l + this.len[i] / 2 > want) break; e.push(i); l += this.len[i]; }
      if (Math.abs(l - want) > 400) return null; const h = [...out, ...e]; return { E: [...h, ...[...h].reverse()], ob: 1 };
    }
    const lap = [...t.E.slice(k), ...t.E.slice(0, k)], n = p.kind === 'laps' ? Math.max(1, Math.round((D - 2 * a) / t.L)) : 1, E = [...out]; for (let i = 0; i < n; i++) E.push(...lap);
    E.push(...back); return Math.abs(this.L(E) - D) <= MI ? { E, laps: n } : null;
  },
  // o.picks: the routes with their start in map units and minutes away. Each comes back on foot from the runner's start, from its own start, or both, with the shape of the whole recommended line.
  picks(o) {
    this.setPrefs(o); const D = o.miles * MI, home = this.nearNode(o.start[0], o.start[1]), R = [];
    for (const p of o.picks) {
      const t = this.trace(p); if (!t) continue; for (const away of p.far ? [false, true] : [false]) {
      const S = away ? this.nearNode(p.at[0], p.at[1], 300) : home, c = S >= 0 && this.pickFrom(p, t, S, D);
      if (!c || c.E.some(e => !(this.w[e] < 1e9) || this.avoidSet.has(e))) continue;
      const r = this.describe(c.E, S, o); if (r.fast > 100 || r.nosw > Math.max(700, this.L(c.E) * .15)) continue;
      R.push(Object.assign(r, { laps: c.laps || 1, score: this.rank({ E: c.E, R: r, L: this.L(c.E), laps: c.laps || 1, cir: p.kind === 'laps' }, o, D), pick: p.id, line: this.coords(t.E, t.s).P, ...(away ? { mins: p.m, spot: p.park } : {}) }));
    } }
    return R;
  }
});
// ---- website only: one-way runs. Finds good places to finish about the right distance away, or good ways to one chosen place.
Object.assign(Engine.prototype, {
  // The most pleasant way from s to everywhere within `max` metres of running, as one tree.
  reachAll(s, max) {
    const T = ++this.tick, { dist, pe, st, done, off, adj, a, b, w, len, sig } = this, far = new Float32Array(this.N).fill(-1), H = [[0, s]];
    const push = z => { let i = H.push(z) - 1; while (i) { const p = i - 1 >> 1; if (H[p][0] <= z[0]) break; H[i] = H[p]; i = p; } H[i] = z; };
    const pop = () => { const r = H[0], z = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= z[0]) break; H[i] = H[c]; i = c; } H[i] = z; } return r; };
    dist[s] = 0; st[s] = T; pe[s] = -1; far[s] = 0;
    while (H.length) { const [d, u] = pop(); if (done[u] === T) continue; done[u] = T; if (far[u] > max) continue;
      for (let j = off[u]; j < off[u + 1]; j++) { const e = adj[j], v = a[e] === u ? b[e] : a[e]; if (done[v] === T) continue; const nd = d + w[e] * len[e] + (pe[u] >= 0 ? sig[u] * 14 : 0); if (nd < 1e9 && (st[v] !== T || nd < dist[v])) { dist[v] = nd; st[v] = T; pe[v] = e; far[v] = far[u] + len[e]; push([nd, v]); } } }
    return v => done[v] === T ? { l: far[v], q: dist[v] / Math.max(1, far[v]) } : null;
  },
  // o.ends: places to finish, { n, k, p: [x, y] }. o.fixed: there is only one and the runner chose it, so the run may come out longer than asked.
  oneway(o, progress = () => {}) {
    this.setPrefs(o); const tol = .5 * MI, S = this.nearNode(o.start[0], o.start[1]); let D = o.miles * MI; if (S < 0) return { error: 'No runnable street near that start.' };
    const musts = (o.include || []).map(p => this.nearNode(p[0], p[1])).filter(v => v >= 0), X = v => [this.x[v], this.y[v]], ends = o.ends.map(e => ({ ...e, v: this.nearNode(e.p[0], e.p[1], 150) })).filter(e => e.v >= 0 && e.v !== S && Math.hypot(this.x[e.v] - e.p[0], this.y[e.v] - e.p[1]) < 400);
    if (!ends.length) return { error: o.fixed ? 'That place isn’t on this map.' : 'None of those on this map.' };
    const via = v => tour([S, ...musts, v], X), crow = v => via(v).reduce((s, q, i, a) => i ? s + Math.hypot(this.x[q] - this.x[a[i - 1]], this.y[q] - this.y[a[i - 1]]) : 0, 0);
    const at = this.reachAll(S, o.fixed ? 60000 : D + tol * 2), L = ends.map(e => ({ ...e, ...at(e.v) })).filter(e => e.l > 0).map(e => musts.length ? { ...e, l: Math.max(e.l, crow(e.v) * 1.25) } : e), gap = (p, q) => Math.hypot(p.p[0] - q.p[0], p.p[1] - q.p[1]); let need = 0;
    if (o.fixed) { if (!L.length) return { error: 'That place can’t be reached on foot from your start.' }; const p = this.thread(via(L[0].v)), l = p ? this.L(this.trim(p.flat(), S, new Set([L[0].v, ...musts]))) : L[0].l; if (l > D + tol) { need = l / MI; D = l; } }
    // near enough to the distance as they are, then closer ones that need a longer way round
    const thin = (Q, n) => { const o = []; for (const e of Q) { if (o.length === n) break; if (o.every(z => gap(z, e) > 450)) o.push(e); } return o; };
    const pick = o.fixed ? [L[0]] : [...thin(L.filter(e => Math.abs(e.l - D) <= tol * 1.5).sort((a, b) => a.q - b.q), 9), ...thin(L.filter(e => e.l < D - tol && e.l > D * .55).sort((a, b) => a.q - b.q || b.l - a.l), 6)];
    if (!pick.length) return { error: 'None of those are about that far away. Try a different distance or another kind of finish.', far: 1 };
    const C = [], hi = this.turnCost, room = need ? tol * 2 : tol;
    pick.forEach((e, n) => {
      const hold = new Set([e.v, ...musts]), ord = via(e.v), seen = new Set(), A = X(S), B = X(e.v), dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1;
      const add = stops => { const legs = this.thread(stops); if (!legs) return 0; const E = this.tidy(legs.flat(), S, hold), l = this.L(E), k = E.length + '_' + Math.round(l); if (E.length && Math.abs(l - D) <= room && !seen.has(k)) { seen.add(k); C.push({ E, L: l, laps: 1, e }); } return l; };
      for (const t of [1, .4]) { this.turnCost = hi * t; const l0 = add(ord); if (!l0) break;
        if (t === 1 || o.fixed) for (const side of [1, -1]) for (const sl of o.fixed ? [-.3, 0, .3] : [-.2, .2]) { let h = Math.max(200, Math.sqrt(Math.max(0, D * D - l0 * l0)) * .42); // bend the line out to one side until the length fits
          for (let it = 0; it < 6; it++) { const v = this.aim(A[0] + dx * (.5 + sl) - dy / d * side * h, A[1] + dy * (.5 + sl) + dx / d * side * h, Math.max(150, h * .3)); if (v < 0) break; const l = add(via(e.v).length > 2 ? [S, v, ...ord.slice(1)] : [S, v, e.v]); if (!l || Math.abs(l - D) < tol * .8) break; h *= Math.max(.5, Math.min(1.7, (D - l0) / Math.max(200, l - l0) || .5)); } } }
      this.turnCost = hi; progress((n + 1) / pick.length);
    });
    if (!C.length) return { error: 'I couldn’t make that distance fit. Try a mile more or less.' };
    for (const c of C) { c.R = this.describe(c.E, S, o); c.score = this.rank(c, o, D); } C.sort((a, b) => a.score - b.score);
    const good = this.spare(C.filter(c => c.R.fast < 100 && c.R.nosw < Math.max(700, c.L * .1) && c.score < C[0].score + .9)), risky = !good.length, P = risky ? C.slice(0, 1) : good, out = [];
    const same = (c, p) => { const s = new Set(c.E); let m = 0; for (const e of new Set(p.E)) if (s.has(e)) m += this.len[e]; return m / Math.min(c.L, p.L); };
    for (const lim of [.5, .7, .85]) for (const c of P) { if (out.length === (o.fixed ? 3 : 4)) break; if (out.includes(c)) continue; if (out.every(p => same(c, p) < lim && (o.fixed || gap(p.e, c.e) > 450))) out.push(c); }
    out.sort((a, b) => a.score - b.score);
    return { routes: out.map(c => Object.assign(c.R, { laps: 1, score: c.score, fin: { n: c.e.n, k: c.e.k, x: c.e.p[0], y: c.e.p[1] } })), risky, need, lost: [], tried: C.length };
  }
});
// ---- website only: turn a route you drive to into one that starts at your door: run to the trail, along it, and home the same way.
Object.assign(Engine.prototype, {
  // o.E: the driven route's streets. o.names: what its trail is called. o.keep: the miles of that route.
  // Gives a run at o.miles, and a longer one that keeps the trail miles, whichever of them work; or why neither does (o.why, with the miles each way).
  runto(o) {
    this.setPrefs(o); const S = this.nearNode(o.start[0], o.start[1], 400), D = o.miles * MI, MAX = Math.min(20 * MI, D * 2 + .25 * MI); if (S < 0) return { why: 'off' };
    const free = e => this.f[e] >> 12 & 1, isT = new Set((o.names || []).map(n => n.toLowerCase().replace(/^the /, ''))), on = new Set(), ok = e => this.w[e] < 1e6 && !this.avoidSet.has(e);
    const base = [...isT].map(n => n.replace(/ (rail )?(trail|path)$/, '')); // a trail's own connector or extension is part of it: "O&W Connector" leads to "The O&W Rail Trail"
    const has = this.names.map(n => { n = (n || '').toLowerCase().replace(/^the /, ''); return isT.has(n) || base.some(b => b.length > 2 && n.startsWith(b + ' ') && /^(rail )?(trail )?(connector|extension|spur|link)( trail)?$/.test(n.slice(b.length + 1))); }); for (let e = 0; e < this.M; e++) if (free(e) && has[this.nm[e]]) on.add(e); for (const e of o.E) if (free(e)) on.add(e);
    if (!on.size) return { why: 'none' };
    // places to join the trail, the easiest to reach first, spread out along it
    const at = this.reachAll(S, MAX / 2), J = [], ends = new Set(); for (const e of on) { ends.add(this.a[e]); ends.add(this.b[e]); }
    const L = [...ends].map(v => ({ v, ...at(v) })).filter(z => z.l >= 0).sort((a, b) => a.l * a.q - b.l * b.q); if (!L.length) return { why: 'far' };
    for (const z of L) { if (J.length === 5) break; if (J.every(p => Math.hypot(this.x[p.v] - this.x[z.v], this.y[p.v] - this.y[z.v]) > 500)) J.push(z); }
    const legs = J.map(z => { const E = z.v === S ? [] : this.path(S, z.v); return E && { ...z, E, l: this.L(E) }; }).filter(Boolean), out = [], near = Math.min(...legs.map(z => z.l)); let bad = null;
    const make = (T, least) => { // every way of joining it and heading along it that comes to T in all
      const C = [];
      for (const z of legs) { const half = T / 2 - z.l; if (half < least / 2) continue;
        for (const way of this.along(z.v, half, on, new Set(z.E), ok)) { const one = [...z.E, ...way.E], E = [...one, ...[...one].reverse()], l = this.L(E) - 2 * way.cut; if (l < T - .5 * MI || 2 * way.on < least) continue; const R = this.describe(E, S, way.cut ? { ...o, cut: way.cut } : o), c = { E, L: l, laps: 1, ob: 1, cut: way.cut, R };
          if (R.fast >= 100 || R.nosw >= Math.max(700, l * .1)) { bad ||= { fast: R.fast >= 100, m: R.fast >= 100 ? R.fast : R.nosw }; continue; } c.score = this.rank(c, o, T); // where the trail really begins on this run: the way to the joining place may already follow it
          let first = 0, sum = 0, i = 0; while (i < z.E.length && !on.has(z.E[i])) first += this.len[z.E[i++]]; for (; i < z.E.length; i++) if (on.has(z.E[i])) sum += this.len[z.E[i]]; const early = sum > .7 * (z.l - first);
          C.push(Object.assign(R, { laps: 1, score: c.score, want: T / MI, to: early ? first : z.l, on: 2 * (way.on + (early ? sum : 0)) })); } }
      return C.sort((a, b) => a.score - b.score)[0];
    };
    const same = make(D, Math.max(.8 * MI, D * .2)); if (same) out.push(same);
    for (const k of [o.keep * MI, o.keep * MI * .75, o.keep * MI * .5]) { const T = 2 * near + k; if (T > MAX || T < D + .75 * MI || same && k < o.keep * MI * .7 && k < same.on + MI) continue; const r = make(Math.round(T / MI * 2) / 2 * MI, k * .6); if (r && (!same || r.on > same.on + .5 * MI)) { out.push(r); break; } }
    // no longer run along the trail itself: run to the driven route's own loop, once round it, and home
    if (!out.some(r => r.want > o.miles)) {
      const N = this.nodesOf(o.E, o.s), z = [...new Set(this.isOB(o.E) ? [o.s] : N)].map(v => ({ v, ...at(v) })).filter(z => z.l >= 0).sort((a, b) => a.l * a.q - b.l * b.q)[0], go = z && (z.v === S ? [] : this.path(S, z.v)), l = go ? this.L(go) : 0;
      if (go && l > 150 && 2 * l + o.keep * MI <= MAX && 2 * l + o.keep * MI >= D + .5 * MI) { const i = N.indexOf(z.v), E = [...go, ...o.E.slice(i), ...o.E.slice(0, i), ...[...go].reverse()], R = this.describe(E, S, o);
        if (R.fast >= 100 || R.nosw >= Math.max(700, this.L(E) * .1)) bad ||= { fast: R.fast >= 100, m: R.fast >= 100 ? R.fast : R.nosw }; else out.push(Object.assign(R, { laps: 1, score: this.rank({ E, L: this.L(E), laps: 1, R }, o, R.miles * MI), want: R.miles, to: l, on: o.keep * MI, whole: 1 })); }
    }
    return out.length ? { routes: out } : { why: bad ? 'road' : 2 * near < D * .8 ? 'short' : 'far', near, ...bad };
  },
  // The best way each direction along the trail from node s, `need` metres long, keeping to `on` and bridging short gaps. The last stretch may be cut partway.
  along(s, need, on, ban, ok) {
    const best = new Map([[s, { d: 0, l: 0, t: 0, e: -1 }]]), done = new Set(), H = [[0, s]], ends = [];
    while (H.length) {
      let m = 0; for (let i = 1; i < H.length; i++) if (H[i][0] < H[m][0]) m = i; const [d, u] = H[m]; H[m] = H[H.length - 1]; H.pop(); if (done.has(u)) continue; done.add(u); const z = best.get(u); let tip = true;
      for (let j = this.off[u]; j < this.off[u + 1]; j++) {
        const e = this.adj[j]; if (e === z.e || ban.has(e) || !ok(e)) continue; const v = this.a[e] === u ? this.b[e] : this.a[e], l = this.len[e], T = on.has(e); if (!T && l + z.l - z.t > Math.max(250, need * .12)) continue; // a trail that breaks off for more than this isn't followed
        if (z.l + l >= need) { if (T) { ends.push({ u, e, cut: z.l + l - need, on: z.t + need - z.l, d: z.d + need - z.l }); tip = false; } continue; }
        const nd = z.d + l * (T ? 1 : 4); if (T) tip = false; if (!done.has(v) && !(best.get(v)?.d <= nd)) { best.set(v, { d: nd, l: z.l + l, t: z.t + (T ? l : 0), e }); H.push([nd, v]); }
      }
      if (tip && z.e >= 0 && on.has(z.e) && need - z.l < .25 * MI) ends.push({ u, e: -1, cut: 0, on: z.t, d: z.d + 400 }); // the trail's end, near enough
    }
    const back = u => { const E = []; while (best.get(u).e >= 0) { const e = best.get(u).e; E.push(e); u = this.a[e] === u ? this.b[e] : this.a[e]; } return E.reverse(); };
    const ways = []; for (const q of ends.sort((a, b) => b.on - b.d * .5 - (a.on - a.d * .5))) { if (ways.length === 4) break; const E = back(q.u); if (q.e >= 0) E.push(q.e); if (E.length && !ways.some(w => w.E[0] === E[0] && w.E[Math.min(w.E.length, E.length) >> 1] === E[Math.min(w.E.length, E.length) >> 1])) ways.push({ E, cut: q.cut, on: q.on }); }
    return ways;
  }
});
// ---- website only: trace a saved line onto this map's streets. P is the line in map metres.
Engine.prototype.match = function (P, o) {
  this.setPrefs(o || {}); const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = cum[cum.length - 1]; if (!(T > 200) || T > 2e5) return null;
  const at = (d, k = 0) => { while (k < P.length - 2 && cum[k + 1] < d) k++; const q = Math.min(1, (d - cum[k]) / ((cum[k + 1] - cum[k]) || 1)); return [P[k][0] + q * (P[k + 1][0] - P[k][0]), P[k][1] + q * (P[k + 1][1] - P[k][1]), k]; };
  const ST = 5, line = t => { const X = []; let k = 0; for (let d = 0; d < t; d += ST) { const p = at(d, k); k = p[2]; X.push(p); } X.push(at(t)); return X; };
  // there and back on one line: trace it once and mirror it, so both ways stay the same street
  let ob = true; for (let d = 0; ob && d < T / 2; d += 40) { const a = at(d), b = at(T - d); ob = Math.hypot(a[0] - b[0], a[1] - b[1]) < 6; }
  const X = line(ob ? T / 2 : T), N = X.length - 1;
  // Where a point is along the line, looking only ahead of place i, about l metres on.
  const spot = (x, y, i, l) => { const w = i + l / ST, hi = Math.min(N, Math.ceil(i + l * 1.8 / ST + 10)), lo = Math.max(i, Math.floor(i + l * .4 / ST - 4)); let b = null; for (let j = lo; j <= hi; j++) { const h = Math.hypot(X[j][0] - x, X[j][1] - y), c = h + Math.abs(j - w) * ST * .5; if (!b || c < b.c) b = { j, h, c }; } return b; };
  // Follow the line from node s at place i as far as the streets allow. Cost grows with distance from the line.
  const chase = (s, i, end) => {
    const best = new Map(), H = [], push = z => { let q = H.push(z) - 1; while (q) { const p = (q - 1) >> 1; if (H[p].c <= z.c) break; H[q] = H[p]; q = p; } H[q] = z; }, take = () => { const t = H[0], z = H.pop(); if (H.length) { let q = 0; for (;;) { let c = 2 * q + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1].c < H[c].c) c++; if (H[c].c >= z.c) break; H[q] = H[c]; q = c; } H[q] = z; } return t; };
    push({ c: 0, v: s, i }); let far = null, steps = 0;
    while (H.length && steps++ < 4e5) {
      const z = take(), key = z.v * 65536 + (z.i >> 1); if (best.has(key)) continue; best.set(key, 1); if (!far || z.i > far.i || z.i === far.i && z.h < far.h) far = z;
      if (z.i >= N - 6 && (end < 0 ? z.h < 25 : z.v === end)) return { z, done: true };
      for (let j = this.off[z.v]; j < this.off[z.v + 1]; j++) {
        const e = this.adj[j]; const u = this.a[e] === z.v ? this.b[e] : this.a[e]; let q = this.pts(e); if (this.a[e] !== z.v) q = [...q].reverse(); let c = 0, p = z.i, h = 0, ok = true;
        for (let m = 1; ok && m < q.length; m++) { const [ax, ay] = q[m - 1], dx = q[m][0] - ax, dy = q[m][1] - ay, l = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(l / 25)); for (let g = 1; g <= n; g++) { const b = spot(ax + dx * g / n, ay + dy * g / n, p, l / n); if (!b || b.h > 45) { ok = false; break; } c += (l / n) * (b.h / 12) + Math.abs((b.j - p) * ST - l / n) * 1.5; p = b.j; h = b.h; } }
        if (ok && !best.has(u * 65536 + (p >> 1))) push({ c: z.c + c + .01, v: u, i: p, h, e, from: z });
      }
    }
    return { z: far, done: false };
  };
  const back = z => { const E = []; for (; z.from; z = z.from) E.push(z.e); return E.reverse(); };
  let s = -1, sd = 60; this.near(X[0][0], X[0][1], 60, (v, d) => { if (d >= sd) return; if (this.off[v + 1] > this.off[v]) { sd = d; s = v; } }); if (s < 0) s = this.nearNode(X[0][0], X[0][1], 400); if (s < 0) return null;
  const closed = !ob && Math.hypot(X[N][0] - X[0][0], X[N][1] - X[0][1]) < 30, end = closed ? s : -1, E = []; let v = s, i = 0;
  for (let n = 0; n < 12; n++) {
    const { z, done } = chase(v, i, end); E.push(...back(z)); v = z.v; if (done) break; if (z.i >= N - 6 && end < 0) break;
    // a gap in this map: take the best way round to where the line picks up again
    let hop = null; for (let j = z.i + 12; !hop && j <= N + 11; j += 12) { const q = X[Math.min(j, N)], u = j >= N && end >= 0 ? end : this.nearNode(q[0], q[1], 75); if (u < 0 || u === v) continue; const w = this.path(v, u); if (w && w.length && this.L(w) < 4 * (Math.min(j, N) - z.i) * ST + 400) hop = { w, u, j: Math.min(j, N) }; }
    if (!hop) return null; E.push(...hop.w); v = hop.u; i = hop.j; if (i >= N - 6 && (end < 0 || v === end)) break;
  }
  if (closed && v !== s) return null; if (!E.length) return null;
  const all = ob ? [...E, ...[...E].reverse()] : E; return this.describe(all, s, o);
};
if (typeof module !== 'undefined') module.exports = { Engine, segDist, inPoly };
else if (typeof WorkerGlobalScope !== 'undefined') {
  const ALL = {}; let E; onmessage = ({ data: m }) => {
    try {
      if (m.op === 'init') { E = ALL[m.rg] = new Engine(m.graph); E.places = m.places; E.circuits = m.circuits; return postMessage({ id: m.id, ok: 1 }); }
      E = ALL[m.rg]; const o = m.o, r = m.op === 'runto' ? E.runto(o) : m.op === 'workout' ? E.workout(o, p => postMessage({ id: m.id, p })) : m.op === 'picks' ? E.picks(o) : m.op === 'oneway' ? E.oneway(o, p => postMessage({ id: m.id, p })) : m.op === 'match' ? E.match(m.P, o) : m.op === 'loops' ? E.loops(o, p => postMessage({ id: m.id, p })) : m.op === 'drive' ? E.drive(o, p => postMessage({ id: m.id, p })) : m.op === 'drag' ? E.drag(m.E, m.s, m.d, m.x, m.y, o) : m.op === 'around' ? E.around(m.E, m.s, m.i, m.j, o) : m.op === 'reverse' ? E.reverse(m.E, m.s, o) : m.op === 'describe' ? (E.setPrefs(o), E.describe(m.E, m.s, o)) : null;
      if (r?.E && ['drag', 'around', 'reverse', 'describe', 'match'].includes(m.op)) r.score = E.rank({ E: r.E, R: r, L: E.L(r.E), laps: m.laps || 1, cir: m.cir }, o);
      postMessage({ id: m.id, r });
    } catch (err) { postMessage({ id: m.id, err: String(err && err.message || err) }); }
  };
}
