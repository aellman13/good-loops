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
