// Route engine: scores every block for running, then builds and ranks loops.
// Runs in a Web Worker in the page, and in Node for tests. Units are metres on a local grid.
const MI = 1609.344;
class Engine {
  constructor(g) {
    const n = g.nodes, e = g.edges, N = n.x.length, M = e.a.length;
    Object.assign(this, { N, M, names: g.names });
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
        c *= [1, 1.05, 1.18, 1.38][cr] * (iso ? (p.night ? 2.6 : 1.5) : 1) * (f >> 9 & 1 ? 1.8 : 1) * [1, 1.6, 1.6, 1.04][sf] * (k === 7 ? 1 + 40 / Math.max(3, this.len[i]) : 1) * (f >> 10 & 1 ? .92 : 1);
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
    for (const s of o.spots) { const r = this.loops({ ...o, spots: undefined, start: s.p, include: [], area: null, end: null }); progress(++n / o.spots.length); if (r.error || r.risky) { lost.push({ name: s.t, at: s.n, why: r.error ? 'No route of this length fits from this lot' : 'Needs roads with no sidewalk' }); continue; } const fine = z => z.score - .6 * Math.min(1, z.park + z.water), q = r.routes.sort((a, b) => fine(a) - fine(b))[0]; Object.assign(q, { spot: s.n, trailOf: s.t, mins: s.m, total: fine(q) + s.m * .008 }); if (!by[s.t] || q.total < by[s.t].total) by[s.t] = q; }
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
    const stops = []; for (const [t, n, x, y, q] of this.places || []) { let b = 1e9, bd = 0; for (let q = 0; q < P.length; q++) { const d = Math.hypot(P[q][0] - x, P[q][1] - y); if (d < b) { b = d; bd = cum[q]; } } if (b < (t === 2 ? 45 : 70)) stops.push({ t, n, x, y, d: bd, q }); } stops.sort((a, b) => a.d - b.d);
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
if (typeof module !== 'undefined') module.exports = { Engine, segDist, inPoly };
else if (typeof WorkerGlobalScope !== 'undefined') {
  const ALL = {}; let E; onmessage = ({ data: m }) => {
    try {
      if (m.op === 'init') { E = ALL[m.rg] = new Engine(m.graph); E.places = m.places; E.circuits = m.circuits; return postMessage({ id: m.id, ok: 1 }); }
      E = ALL[m.rg]; const o = m.o, r = m.op === 'loops' ? E.loops(o, p => postMessage({ id: m.id, p })) : m.op === 'drive' ? E.drive(o, p => postMessage({ id: m.id, p })) : m.op === 'drag' ? E.drag(m.E, m.s, m.d, m.x, m.y, o) : m.op === 'around' ? E.around(m.E, m.s, m.i, m.j, o) : m.op === 'reverse' ? E.reverse(m.E, m.s, o) : m.op === 'describe' ? (E.setPrefs(o), E.describe(m.E, m.s, o)) : null;
      postMessage({ id: m.id, r });
    } catch (err) { postMessage({ id: m.id, err: String(err && err.message || err) }); }
  };
}
