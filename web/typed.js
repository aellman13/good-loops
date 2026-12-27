// ---- website only: workouts typed, pasted or tapped in, for people with no plan in intervals.icu. "4 x 1 mile, 2 min jog" becomes steps, and the steps a workout like any planned one.
const TYU = { mi: MI, km: 1000, m: 1, s: 1 }, TYWARM = 1.5;
// One amount: "90 sec", "1 mile", "2:00", "400". Null when there is none.
function tyQty(t, unit) {
  let q = t.match(/(\d+):(\d\d)(?!\d)/); if (q) return { v: +q[1] * 60 + +q[2], u: 's', raw: q[0] };
  q = t.match(/(\d+)\s*(?:min(?:ute)?s?|')\s*(\d+)\s*(?:sec(?:ond)?s?|s\b|")/i); if (q) return { v: q[1] * 60 + +q[2], u: 's', raw: q[0] };
  q = t.match(/(\d+)\s+(\d)\/(\d)|(\d)\/(\d)|(\d*\.\d+|\d+)/); if (!q) return null;
  const n = q[1] ? +q[1] + q[2] / q[3] : q[4] ? q[4] / q[5] : +q[6], r = t.slice(q.index + q[0].length), z = r.match(/^[\s-]*(?:of an? |an? )?(kilomet(?:er|re)s?|kms?|k|miles?|mi|met(?:er|re)s?|mtrs?|minutes?|mins?|hours?|hrs?|hr|h|seconds?|secs?|s|m|'|")(?![a-z])/i);
  const w = (z ? z[1] : unit || (n >= 100 ? 'm' : '')).toLowerCase(), raw = q[0] + (z ? z[0] : ''); if (!w || !(n > 0)) return null;
  if (/^k/.test(w)) return { v: n, u: 'km', raw }; if (/^mi(l|$)/.test(w)) return { v: n, u: 'mi', raw }; if (/^h/.test(w)) return { v: n * 3600, u: 's', raw }; if (/^s|^"/.test(w)) return { v: n, u: 's', raw }; if (/^mi?n|^'/.test(w)) return { v: n * 60, u: 's', raw };
  return w === 'm' && n < 50 ? { v: n * 60, u: 's', raw } : { v: n, u: 'm', raw };
}
const tyM = (s, V) => s.u === 's' ? s.v * (s.k === 'f' ? 1.03 : .7) * V : s.v * TYU[s.u];
const TYPACE = /(?:\b(?:at|in)\s+|@\s*)?(?:\b(?:current|goal|race)\s+)?(?:\b(?:half[- ]marathon|marathon|half|threshold|tempo|critical velocity|vo2(?:\s*max)?|hmp|mp|lt2?|cv|race|goal|interval|mile|\d+(?:\.\d+)?\s*(?:k|km|mi|miles?))\b\s*(?:race\s*)?(?:pace|effort|speed)\b)|(?:\bat\s+|@\s*)(?:\d+(?:\.\d+)?\s*k\b|mile\b|[a-z]\b)(?! ?\d)|\b(?:half[- ]marathon|marathon|threshold|tempo|critical velocity|vo2(?:\s*max)?|hmp|mp|lt2|lt|cv|t[- ]pace|i[- ]pace|r[- ]pace|sprints?)\b/gi;
const TYFILL = /\b(?:x|of|on|off|at|a|an|the|and|in|to|for|with|then|by|my|run|running|reps?|repeats?|intervals?|workouts?|speed|session|between|btwn|each|every|all|pace|effort|hard|fast|strong|quick|flat|track|road|easy|steady|slow|jog|jogging|rest|recovery|recover|recoveries|rec|float|walk|walking|standing|warm|cool|up|down|back|warmup|warmups|cooldown|wu|cd|hills?|uphills?|climbs?|climbing|long|grade|gradient|incline|slope|total|same|after|before|half|finish|race|goal|time|km|mi|mile|miles|m|min|mins|minutes?|sec|secs|seconds?)\b/gi;
// What the words ask for: steps of warmup, fast, jog, easy and cooldown, plus what was filled in and what made no sense.
function tyRead(text) {
  const bad = []; let t = ' ' + String(text || '').slice(0, 1200).replace(/[×✕]/g, 'x').replace(/[–—−]/g, '-').replace(/[’‘′]/g, "'").replace(/[“”″]/g, '"').toLowerCase().replace(/\bw\/?u\b|\bwarm[\s-]?ups?\b/g, ' warmup ').replace(/\bc\/?d\b|\b(?:cool|warm)[\s-]?downs?\b/g, ' cooldown ').replace(/\s*(?:\bw\/|\bw\s+(?=\d)|\bwith\b)\s*/g, ', ');
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, sixty: 60, ninety: 90 }; t = t.replace(new RegExp('\\b(' + Object.keys(NUM).join('|') + ')\\b', 'g'), z => NUM[z]).replace(/\bhalf[- ](?:a )?mile\b/g, '0.5 mile').replace(/\b(\d+)\s*times\s*/g, '$1 x ').replace(/(\d+)\s*sets? of\s*(\d+\s*x[^;\n]*?)(?=,[^,\n]*\bsets?\b|[;\n]|$)/g, '$1 x ($2)');
  t = t.replace(/\bx\s*(?=(?:miles?|mi|km|k)\b)/g, 'x 1 ').replace(/(\d+(?:\.\d+)?\s*(?:mi(?:les?)?|k(?:m)?))\s*(?:(?:long|easy)\b(?:\s*run\b)?|run\b)?\s*[,:]\s*(?=\d+\s*x)/, (z, a) => /long/.test(z) || /\d\s*(?:mi(?:les?)?|km?)(?:\s+(?:easy|run))*\s+(?:with|w\/)\s*\d+\s*x/i.test(String(text)) ? a + ' total, ' : z).replace(/\blong(?: run)?\s*(?:of\s*|:\s*)?(\d+(?:\.\d+)?\s*(?:mi(?:les?)?|k(?:m)?)\b)(?=[^\n]*\dx|[^\n]*\d x)/, 'long, $1 total, ');
  const t0 = t; t = t.replace(/\b(?:no|skip)\s+(?:warmup|cooldown)\b/g, ' ');
  const hill = /\bhills?\b|\buphills?\b|\bclimbs?\b/.test(t), gr = t.match(/(\d+(?:\.\d+)?)\s*%?\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*%/), g1 = t.match(/(\d+(?:\.\d+)?)\s*%/); t = t.replace(/(?:at\s+|@\s*)?\d+(?:\.\d+)?\s*%?\s*(?:-|to)\s*\d+(?:\.\d+)?\s*%|(?:at\s+|@\s*)?\d+(?:\.\d+)?\s*%/g, ' ');
  const tot = t.match(/(\d+(?:\.\d+)?)\s*(mi(?:les?)?|k(?:m)?)\s+(?:in\s+)?(?:total|all)\b|\btotal\s*(?:of\s+|:\s*)?(\d+(?:\.\d+)?)\s*(mi(?:les?)?|k(?:m)?)\b/); let total = tot ? (tot[1] || tot[3]) * (/^k/.test(tot[2] || tot[4]) ? 1000 : MI) : 0; if (tot) t = t.replace(tot[0], ' ');
  t = t.replace(/(?:\bat\s+|@\s*)?\d+:\d\d(?:\s*-\s*\d+:\d\d)?\s*(?:(?:\/|per )\s*(?:mi(?:les?)?|k(?:m)?)\b(?:\s*pace)?|pace)|(?:\bat\s+|@\s*)\d+:\d\d(?:\s*-\s*\d+:\d\d)?/g, ' !! ').replace(TYPACE, ' !! ');
  // long runs: "14 miles, last 4 fast"
  const lr = t.match(/(\d+(?:\.\d+)?)\s*(mi(?:les?)?|k(?:m)?)?\b[^\d]*?\b(?:last|final|finish(?:ing)?|end(?:ing)?)\s+(\d+(?:\.\d+)?)\s*(mi(?:les?)?|k(?:m)?|min(?:ute)?s?)?\b/);
  if (lr && !/\dx|x\s*\d/.test(t)) { const u = /^k/.test(lr[2] || lr[4] || '') ? 'km' : 'mi', a = lr[1] * TYU[u], f = /^min/.test(lr[4] || '') ? { v: lr[3] * 60, u: 's' } : { v: +lr[3], u }, fm = f.u === 's' ? 0 : f.v * TYU[u]; if (a > fm) { const left = t.replace(lr[0], ' ').replace(/!!/g, ' ').replace(TYFILL, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); return { steps: [{ k: 'w', v: a / TYU[u], u, less: f.u === 's' ? f.v : 0, g: 0 }, { k: 'f', ...f, g: 1 }].map((s, i) => i ? s : { ...s, v: +(s.v - fm / TYU[u]).toFixed(2) }), hill, grade: null, long: true, bad: left ? [left] : [], add: [] }; } }
  let gid = 0; const out = [], add = [];
  const split = s => { const o = []; let d = 0, c = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d = Math.max(0, d - 1); if (!d && /[,;\n+]/.test(ch)) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const isJog = c => /\b(?:jog\w*|rest|rec\w*|float|walk\w*|off|between|btwn|standing)\b/.test(c), left = (c, raws) => { let r = c; for (const z of raws) r = r.replace(z, ' '); r = r.replace(/!!/g, ' ').replace(/\b(\d+)\s*x\b/, ' ').replace(TYFILL, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); if (r) bad.push(r); };
  const defJog = (r, up) => up ? { ...r } : r.u === 's' ? { v: r.v >= 180 ? 120 : Math.max(60, r.v), u: 's' } : { v: r.v * TYU[r.u] <= 600 ? 200 : 400, u: 'm' };
  function read(s, L) {
    let last = null; // the repeats a jog that follows belongs to
    s = s.replace(/\bon\s*[/&]\s*(?=\d)|\/\s*(?=\d+\s*(?:min|sec|s|m)?\w*\s*(?:off|jog|rest|easy))/g, ' on, ').replace(/\bthen\b/g, ',').replace(/((?:\d+(?:\.\d+)?\s*-\s*){2,})(\d+(?:\.\d+)?)\s*([a-z]+)?/g, (_, a, b, u) => (a + b).split('-').map(n => n.trim() + ' ' + (/^(?:k|km|mi|miles?|m|meters?|metres?|min|mins|minutes?|sec|secs|seconds?)$/.test(u || '') ? u : '')).join(', ') + (/^(?:k|km|mi|miles?|m|meters?|metres?|min|mins|minutes?|sec|secs|seconds?)$/.test(u || '') ? '' : ' ' + (u || ''))).replace(/(\bx\s*\d+(?:\.\d+)?\s*(?:[a-z]+|'|")?)\s+(?=\d+(?::\d\d)?\s*(?:[a-z]+|'|")?\s*(?:jog|rest|rec|easy|float|walk|off))/g, '$1, ').replace(/(\d+\s*x\s*[^,(]*?\d[^,(]*?)\(([^()]*(?:jog|rest|rec|float|walk|off|easy)[^()]*)\)/g, '$1, $2');
    const C = split(s).map(c => c.trim()).filter(c => c.replace(/!!/g, '').trim() || /!!/.test(c));
    // "400, 800, 1200 m": a number with no unit takes the next one's
    for (let i = C.length - 2; i >= 0; i--) if (/^\d+(?:\.\d+)?$/.test(C[i]) && +C[i] < 100) { const z = tyQty(C[i + 1]); if (z) C[i] += ' ' + (z.u === 's' ? /sec|\ds\b/.test(z.raw) ? 'sec' : 'min' : z.u); }
    for (const c of C) {
      const par = c.match(/(\d+)\s*x\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)/); if (par) { const n = Math.min(40, +par[1]), G = []; read(par[2], G); const tail = G[G.length - 1]; for (let i = 0; i < n; i++) L.push(...G.map(z => ({ ...z }))); last = { set: G.length, n, L, end: L.length, tail }; left(c, [par[0]]); continue; }
      const q0 = c.match(/(\d+)\s*x\s*(?=[\d.])/), body = q0 ? c.slice(q0.index + q0[0].length) : c, a = tyQty(body); 
      if (q0 && a) { const n = Math.min(60, +q0[1]), k = isJog(body) ? 'j' : 'f', g = ++gid, j = ++gid; if (n < 1) { bad.push(c); continue; } const i0 = L.length; for (let i = 0; i < n; i++) { L.push({ k, v: a.v, u: a.u, g }); if (i < n - 1) L.push({ k: 'j', ...defJog(a, hill), g: j, d: 1 }); } last = { n, L, i0, end: L.length, j, a }; left(c, [q0[0], a.raw]); continue; }
      if (q0 || /^\d+\s*x/.test(c)) { bad.push(c.replace(/!!/g, '').trim()); continue; }
      if (/\bwarmup\b|\bcooldown\b/.test(c)) { const w = /\bwarmup\b/.test(c), d = /\bcooldown\b/.test(c), z = a || { v: TYWARM, u: 'mi' }; if (a) left(c, [a.raw]); else add.push(w ? 'warm' : 'cool'); if (w) L.unshift({ k: 'w', v: z.v, u: z.u, g: ++gid }); if (d) L.push({ k: 'c', v: z.v, u: z.u, g: ++gid }); continue; }
      if (last && (isJog(c) || a && last.n > 1 && !last.jogged && /\beasy\b/.test(c) && (a.u === 's' ? a.v <= 600 : a.v * TYU[a.u] < 1600))) { const B = last.L; if (!a) { left(c, []); if (last.j) for (const z of B) if (z.g === last.j) { delete z.d; if (/\bdown\b/.test(c)) Object.assign(z, { v: last.a.v, u: last.a.u }); } continue; } left(c.replace(/\bsets?\b/, ' '), [a.raw]);
        if (last.set) { const z = { k: 'j', v: a.v, u: a.u, g: ++gid }, from = last.end - last.set * last.n; for (let i = last.n - 1; i > 0; i--) { const p = from + i * last.set; if (B[p - 1]?.k === 'j') B[p - 1] = { ...z }; else B.splice(p, 0, { ...z }); } last = null; }
        else if (last.n > 1 && !last.jogged) { for (const z of B) if (z.g === last.j) { z.v = a.v; z.u = a.u; delete z.d; } last.jogged = true; }
        else L.push({ k: 'j', v: a.v, u: a.u, g: ++gid }); continue; }
      if (!a) { left(c, []); continue; }
      const k = isJog(c) ? 'j' : /\beasy\b|\bsteady\b|\bslow\b/.test(c) ? 'e' : /!!|\bfast\b|\bhard\b|\bstrong\b|\bon\b/.test(c) ? 'f' : '?'; left(c, [a.raw]); L.push({ k, v: a.v, u: a.u, g: ++gid }); if (k === 'j' && last) last = null; else if (k !== 'j') last = { n: 1, L, i0: L.length - 1, end: L.length };
    }
  }
  read(t.replace(/\bbetween sets\b/g, ' set jog ').replace(/\bset (?:rest|recovery)\b/g, ' set jog '), out);
  // a plain distance at either end of real repeats is the warmup or cooldown; anywhere else it's fast
  const some = out.some(s => s.k === 'f'); out.forEach((s, i) => { if (s.k === '?') s.k = some && i === 0 ? 'w' : some && i === out.length - 1 ? 'c' : 'f'; if (s.k === 'e') s.k = i === 0 ? 'w' : i === out.length - 1 ? 'c' : 'j'; });
  let after = null; while (out.length && out[out.length - 1].k === 'j') { const z = out[out.length - 1]; if (some && out.length > 1 && z.u !== 's' && z.v * TYU[z.u] >= 1600) z.k = 'c'; else after = out.pop(); if (z.k === 'c') break; }
  // fast parts written one after another get a jog between them, unless one is just a change of pace
  const plain = out.filter(s => s.k === 'f').length > 1; if (plain) for (let i = out.length - 1; i > 0; i--) if (out[i].k === 'f' && out[i - 1].k === 'f') { out.splice(i, 0, after ? { k: 'j', v: after.v, u: after.u, g: 9e3 } : { k: 'j', ...defJog(out[i - 1], hill), g: 9e3, d: 1 }); }
  if (!out.some(s => s.k === 'f')) return { steps: [], hill, bad, add, easy: out.length > 0 };
  if (out.some(s => s.d)) add.push('jog');
  const none = k => (k === 'w' ? /\bno\s+warmup\b/ : /\bno\s+cooldown\b/).test(t0); const isLong = /\blong\b/i.test(String(text)), V = 3.8, sum = out.reduce((q, s) => q + tyM(s, V), 0), rest = total > sum ? (total - sum) / MI : 0, W = out.some(s => s.k === 'w'), K = out.some(s => s.k === 'c'), near = m => Math.max(.25, Math.round(m * 4) / 4), c = K ? 0 : !rest ? TYWARM : isLong ? Math.min(1, rest / 4) : W ? rest : rest / 2;
  if (!W && !none('w')) { out.unshift({ k: 'w', v: near(rest ? rest - c : TYWARM), u: 'mi', g: 9001 }); if (!rest) add.push('warm'); } if (!K && !none('c')) { out.push({ k: 'c', v: near(c), u: 'mi', g: 9002 }); if (!rest) add.push('cool'); }
  return { steps: out, hill, grade: gr ? [+gr[1], +gr[2]] : g1 ? [g1[1] - 1, +g1[1] + 1] : null, long: isLong, bad, add: [...new Set(add)] };
}
const tyAmt = s => { if (s.u !== 's') return s.u === 'mi' ? `${+s.v.toFixed(2)} ${s.v === 1 ? 'mile' : 'mi'}` : `${+s.v.toFixed(2)} ${s.u}`; if (s.v >= 120 || s.v === 60 && s.k !== 'f') return s.v % 60 ? `${Math.floor(s.v / 60)}:${String(Math.round(s.v % 60)).padStart(2, '0')}` : s.v / 60 + ' min'; return s.v + ' sec'; };
// The steps back in words, so the box always says what the bars show.
function tyWrite(P, hill, grade) {
  const o = [], same = (a, b) => a && b && a.v === b.v && a.u === b.u, F = P.map((s, i) => s.k === 'f' ? i : -1).filter(i => i >= 0), w = P.find(s => s.k === 'w'), c = P.find(s => s.k === 'c'), usual = s => s.u === 'mi' && s.v === TYWARM, up = hill ? ' hill' + (grade ? ` at ${grade.join('-')}%` : '') : ''; if (w && !usual(w)) o.push(tyAmt(w) + ' warmup'); if (!w) o.push('no warmup');
  for (let i = 0; i < F.length;) { const f = P[F[i]], gap = q => P.slice(F[q] + 1, F[q + 1] ?? 0), jog = gap(i); let n = 1; while (i + n < F.length && same(P[F[i + n]], f) && gap(i + n - 1).length === 1 && jog.length === 1 && same(gap(i + n - 1)[0], jog[0])) n++;
    o.push((n > 1 ? n + ' x ' : '') + tyAmt(f) + (hill ? up : n > 1 ? '' : ' fast')); if (n > 1) o.push(tyAmt(jog[0]) + ' jog'); if (i + n < F.length) for (const z of gap(i + n - 1)) o.push(tyAmt(z) + ' jog'); i += n; }
  if (c && !usual(c)) o.push(tyAmt(c) + ' cooldown'); if (!c) o.push('no cooldown'); return o.join(', ');
}
// The steps as a workout like the ones read from a calendar.
function tyWork(T) {
  const P = T.steps, V = MI / (S.pace * 60) / .75, J = []; if (!P.some(s => s.k === 'f')) return null; for (const s of P) { const m = Math.max(0, tyM(s, V) - (s.less ? s.less * 1.03 * V : 0)), hard = s.k === 'f', p = J[J.length - 1]; p && p.hard === hard ? p.m += m : J.push({ m, hard, t: s.u === 's' }); }
  const H = J.filter(s => s.hard), a = J.findIndex(s => s.hard), b = J.findLastIndex(s => s.hard), sum = l => l.reduce((q, s) => q + s.m, 0), n = H.length, hard = sum(H), span = sum(J.slice(a, b + 1)), warm = sum(J.slice(0, a)), cool = sum(J.slice(b + 1)), miles = sum(J) / MI, timed = H[0].t; let rep = Math.max(...H.map(s => s.m)); if (T.hill && timed) rep *= .9;
  const kind = T.hill ? n > 1 && rep < 2500 ? 'hill' : 'hilly' : 'fast', at = runAt(), two = v => String(v).padStart(2, '0'), F = P.filter(s => s.k === 'f'), alike = F.every(f => f.v === F[0].v && f.u === F[0].u);
  return { timed, long: kind === 'fast' && rep >= 180 && hard < miles * MI * .8 && (!!T.long || miles >= 11 || warm >= 8000), mix: n > 1 && Math.min(...H.map(s => s.m)) < rep * .85, hard, id: 'typed', name: alike && !T.long ? (F.length > 1 ? F.length + ' × ' : '') + tyAmt(F[0]) + (T.hill ? ' hill' : F.length > 1 ? '' : ' fast') : `${miles.toFixed(1)} mi ${T.long ? 'long run' : 'workout'}`, date: `${isoDay(at)}T${two(at.getHours())}:${two(at.getMinutes())}:00`, kind, n, rep, rec: n > 1 ? (span - hard) / (n - 1) : 0, span, warm, cool, miles, grade: T.grade || [4, 8], graded: !!T.grade, segs: J.slice(a, b + 1).map(s => [Math.round(s.m), +s.hard, s.hard ? 1.03 : .7]), loc: '', lap: false, text: '', ...(alike ? { each: tyAmt(F[0]) } : {}) };
}
// ---- the screen: one box, common workouts under it, then bars to tap
const TYCOMMON = ['4 x 1 mile', '6 x 800 m', '10 x 400 m', '20 min tempo', '8 x 60 sec hill', '6 x 3 min hill'], tyX = t => esc(t.replace(/(\d) x (?=\d)/g, '$1 × '));
function tySet(text) { icu.msg = ''; icu.far = null; if (!text.trim()) { icu.ty = null; return; } const T = tyRead(text); icu.ty = { ...T, text, sel: Math.max(0, T.steps.findIndex(s => s.k === 'f')), one: false }; }
const tyMates = T => { const z = T.steps[T.sel]; return z ? T.steps.map((s, i) => s.k === z.k && s.g === z.g ? i : -1).filter(i => i >= 0) : []; };
// A run of the same repeats with nothing fast in between can grow or shrink.
const tyRow = (T, L) => { const a = L[0], b = L[L.length - 1]; return T.steps.slice(a, b + 1).filter(s => s.k === 'f').length === L.length; };
function tyTiles() {
  const L = [...LS.get('tyrec', []), ...TYCOMMON].filter((t, i, A) => A.indexOf(t) === i).slice(0, 6);
  return `<div class="tyg">${L.map(t => { const w = tyWork(tyRead(t)); return w ? `<button class="tyt" data-w="tytap" data-tt="${esc(t)}"><span><b>${tyX(t).replace(/(\d) sec\b/g, '$1 s')}</b><small>${w.miles.toFixed(1)} mi</small></span>${wbar(w)}</button>` : ''; }).join('')}</div><p class="dim">Mixed ones work too: 3 × 1 mile, 4 × 200 m</p>${icu.key ? '' : '<button class="alt" data-w="tyicu" style="width:100%">Use my intervals.icu calendar</button>'}`;
}
function tyBody(T) {
  const w = tyWork(T), bad = T.bad.length ? `<p class="w" role="status">Left out, not understood: ${T.bad.map(b => `“${esc(b)}”`).join(', ')}</p>` : '';
  if (!w) return `${bad}<p class="dim">${T.easy ? 'That’s an easy run. Plan a run finds those.' : 'Try 4 x 1 mile, 2 min jog'}</p>`;
  const V = MI / (S.pace * 60) / .75, z = T.steps[T.sel], M8 = tyMates(T), many = M8.length > 1, on = T.one ? [T.sel] : M8, st = (word, v, k) => `<div class="tyr"><span>${word}</span><button class="tys" data-w="tystep" data-tk="${k}" data-td="-1" aria-label="Less, ${word}">−</button>${k === 'n' ? `<b>${v}</b>` : `<button class="tyv" data-w="tytype" aria-label="${word}: ${v}. Type it">${v}</button>`}<button class="tys" data-w="tystep" data-tk="${k}" data-td="1" aria-label="More, ${word}">+</button></div>`, word = { w: T.long ? 'Easy first' : 'Warmup', c: T.long ? 'Easy home' : 'Cooldown', j: many && !T.one ? 'Each jog' : 'This jog', f: many && !T.one ? 'Each one' : many ? 'This one' : 'Fast part' }[z.k], add = [T.add.includes('warm') && T.add.includes('cool') ? 'warmup and cooldown' : T.add.includes('warm') ? 'warmup' : T.add.includes('cool') ? 'cooldown' : '', T.add.includes('jog') ? 'jogs' : ''].filter(Boolean).join(', ');
  return `<div class="wbar pick tyc${w.kind === 'fast' ? '' : ' up'}" role="group" aria-label="${asks(w)}">${T.steps.map((s, i) => { const x = Math.max(0, tyM(s, V) - (s.less ? s.less * 1.03 * V : 0)); return `<i class="${{ f: 'f', j: 'j' }[s.k] || 'e'}${on.includes(i) ? ' cur' : ''}" data-ti="${i}" role="button" tabindex="0" aria-label="${{ w: 'Warmup', c: 'Cooldown', j: 'Jog', f: 'Fast' }[s.k]}, ${tyAmt(s)}" style="flex-grow:${Math.round(x)}${s.k === 'f' ? ';height:92%' : ''}"></i>`; }).join('')}</div>
  <div class="tyb">${z.k === 'f' && !T.one && tyRow(T, M8) ? st('Repeats', M8.length, 'n') : ''}${st(word, tyAmt(z), 'v')}${many ? `<div class="seg" role="group" aria-label="Change">${[[0, `All ${M8.length}`], [1, 'Just this one']].map(([k, n]) => `<button data-w="tyone" data-tk="${k}" aria-pressed="${!!k === T.one}">${n}</button>`).join('')}</div>` : ''}</div>
  ${bad}<p class="dim">Tap any bar to change it. <b>${w.miles.toFixed(1)} mi in all</b>${add ? `<br>Added for you: ${add}` : ''}</p>${T.hill && w.kind === 'hilly' ? '<p class="dim">Too long to repeat on one hill here, so this looks for a hilly loop.</p>' : ''}
  <button class="go" data-w="tygo" ${busy ? 'disabled' : ''}>${busy ? 'Looking…' : w.kind === 'hill' ? 'Find a hill' : w.kind === 'hilly' ? 'Find a hilly loop' : icu.track != null ? 'Do it on this track' : w.long ? 'Find a route' : 'Find a flat path'}</button>`;
}
const tyShow = () => { const b = $('#tyb'); if (b) b.innerHTML = icu.ty ? tyBody(icu.ty) : icu.key && !icu.common ? workList() : tyTiles(); };
// Changing a bar rewrites the words in the box.
function tyEdit(f) { const T = icu.ty; f(T); T.add = T.add.filter(k => k === 'jog' ? T.steps.some(s => s.d) : T.steps.some(s => s.k === k[0] && s.g > 9000)); T.long = T.long && T.steps.some(s => s.k !== 'f'); for (const s of T.steps) if (s.less) { const V = MI / (S.pace * 60) / .75; s.v = +Math.max(.25, s.v - s.less * 1.03 * V / TYU[s.u]).toFixed(2); delete s.less; } T.text = tyWrite(T.steps, T.hill, T.grade); T.bad = []; icu.msg = ''; const q = $('#tyq'); if (q) { q.value = T.text; tySize(q); } tyShow(); }
const tySize = q => { q.style.height = '0'; q.style.height = Math.min(120, q.scrollHeight) + 'px'; };
const tyStep = (s, d) => { const g = s.u === 'mi' ? s.v + (d < 0 ? -.01 : 0) < 1 && s.k !== 'w' && s.k !== 'c' ? .25 : .5 : s.u === 'km' ? .5 : s.u === 'm' ? s.v + (d < 0 ? -1 : 0) < 1000 ? 100 : 200 : s.v + (d < 0 ? -1 : 0) < 120 ? 15 : s.v + (d < 0 ? -1 : 0) < 300 ? 30 : 60, v = (d > 0 ? Math.floor(s.v / g + 1e-6) + 1 : Math.ceil(s.v / g - 1e-6) - 1) * g; return Math.max(s.u === 'mi' ? .25 : s.u === 'km' ? .5 : s.u === 'm' ? 100 : 15, Math.min(s.u === 'mi' ? 20 : s.u === 'km' ? 30 : s.u === 'm' ? 5000 : 7200, v)); };
function tyPut(v, u) { tyEdit(T => { const L = T.one ? [T.sel] : tyMates(T); for (const i of L) { const s = T.steps[i]; delete s.d; delete s.less; s.v = v; s.u = u; if (s.g > 9000) s.g -= 1000; } }); }
view.addEventListener('input', e => { if (e.target.id !== 'tyq') return; tySize(e.target); tySet(e.target.value); view.querySelectorAll('.w[role=alert],[data-w=wfar],[data-w=wthere]').forEach(z => z.remove()); tyShow(); });
view.addEventListener('keydown', e => {
  if (e.target.id === 'tyq' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.blur(); }
  if (e.target.id === 'tyn' && e.key === 'Enter') e.target.blur(); if (e.target.dataset?.ti && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); icu.ty.sel = +e.target.dataset.ti; icu.ty.one = false; tyShow(); }
});
view.addEventListener('focusout', e => { if (e.target.id !== 'tyn' || !icu.ty) return; const s = icu.ty.steps[icu.ty.sel], q = tyQty(e.target.value.toLowerCase(), s.u === 's' ? s.v < 120 && s.v !== 60 ? 'sec' : 'min' : s.u); if (q && q.v * TYU[q.u] >= (q.u === 's' ? 5 : 50) && q.v * TYU[q.u] <= (q.u === 's' ? 14400 : 48000)) tyPut(q.v, q.u); else tyShow(); });
view.addEventListener('click', e => {
  const c = e.target.closest('.tyc'); if (c && icu.ty) { let b = null, m = 1e9; for (const i of c.children) { const r = i.getBoundingClientRect(), d = Math.max(r.left - e.clientX, e.clientX - r.right, 0); if (d < m) { m = d; b = i; } } const i = +b.dataset.ti, T = icu.ty; if (T.one && T.steps[i].g !== T.steps[T.sel].g) T.one = false; T.sel = i; return tyShow(); }
  const b = e.target.closest('button'), d = b?.dataset; if (!d?.w) return; const T = icu.ty;
  if (d.w === 'tytap') { tySet(d.tt); workView(); }
  if (d.w === 'tyclear') { icu.ty = null; icu.form = false; icu.msg = ''; workView(); }
  if (d.w === 'tyicu') { icu.form = true; workView(); }
  if (d.w === 'tytab') { icu.common = d.tk === '1'; workView(); }
  if (!T) return;
  if (d.w === 'tyone') { T.one = d.tk === '1'; tyShow(); }
  if (d.w === 'tytype') { const v = tyAmt(T.steps[T.sel]); b.outerHTML = `<input class="tyv" id="tyn" value="${v}" enterkeyhint="done" autocomplete="off" aria-label="Type an amount, such as 90 sec or 400 m">`; const n = $('#tyn'); n.focus(); n.select(); }
  if (d.w === 'tystep' && d.tk === 'v') { const s = T.steps[T.sel]; tyPut(+tyStep(s, +d.td).toFixed(2), s.u); }
  if (d.w === 'tystep' && d.tk === 'n') tyEdit(T => { const L = tyMates(T), z = L[L.length - 1], P = T.steps; if (+d.td > 0) { if (L.length >= 40) return; const f = { ...P[z] }, j = L.length > 1 ? { ...P[z - 1] } : { k: 'j', ...(T.hill ? { v: f.v, u: f.u } : f.u === 's' ? { v: f.v >= 180 ? 120 : Math.max(60, f.v), u: 's' } : { v: f.v * TYU[f.u] <= 600 ? 200 : 400, u: 'm' }), g: 7000 + z, d: 1 }; P.splice(z + 1, 0, j, f); } else if (L.length > 1) { const a = P.slice(0, z).findLastIndex(s => s.k === 'f'); P.splice(a + 1, z - a); if (T.sel >= P.length || P[T.sel].k !== 'f') T.sel = L[0]; } });
  if (d.w === 'tygo') { const w = tyWork(T); if (!w || busy) return; LS.set('tyrec', [T.text.trim(), ...LS.get('tyrec', []).filter(t => t !== T.text.trim())].slice(0, 3)); workFind(w, icu.track != null && w.kind === 'fast'); }
});
