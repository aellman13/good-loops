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
