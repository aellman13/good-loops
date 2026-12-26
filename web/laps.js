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
