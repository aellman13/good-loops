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
