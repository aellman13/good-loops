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
