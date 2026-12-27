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
