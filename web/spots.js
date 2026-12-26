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
