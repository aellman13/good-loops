// ---- website only: workouts from intervals.icu. The key and the workouts stay on this phone; the app only reads planned workouts.
const ZONE = [0, .7, .82, .91, .97, 1.03, 1.1, 1.2];
// One target as a share of threshold pace, or an exact speed in metres a second.
function effort(st) {
  const v = q => q == null ? null : q.start != null ? (q.start + (q.end ?? q.start)) / 2 : q.value, u = q => String(q?.units || '').toLowerCase(), z = q => ZONE[Math.max(1, Math.min(7, Math.round(v(q))))];
  const p = st.pace, h = st.hr, w = st.power;
  if (v(p) != null) { const n = v(p), t = u(p); if (/zone/.test(t)) return { x: z(p) }; if (/%/.test(t)) return { x: n / 100 }; const per = /100m/.test(t) ? 100 : /mi/.test(t.split('/')[1] || t.split('_')[1] || '') ? MI : /km/.test(t) ? 1000 : 0; if (per && n > 0) return { v: per / (/^min/.test(t) ? n * 60 : n) }; if (/m\/s/.test(t)) return { v: n }; }
  if (v(h) != null) { if (/zone/.test(u(h))) return { x: z(h) }; return { x: v(h) / 100 * (/lthr/.test(u(h)) ? .97 : 1.05) }; }
  if (v(w) != null) return { x: /zone/.test(u(w)) ? z(w) : v(w) / 100 };
  return { x: null };
}
function docSteps(L) { return (L || []).flatMap(s => s.steps?.length ? Array.from({ length: Math.min(60, s.reps || 1) }, () => docSteps(s.steps)).flat() : [{ d: s.distance || 0, t: s.duration || 0, ...effort(s) }]); }
// The same from the written steps, for workouts that come without the structured version.
function textSteps(text) {
  const out = []; let n = 1, g = []; const end = () => { for (let i = 0; i < n; i++) out.push(...g); g = []; n = 1; };
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim(), h = l.match(/(?:^|\s)(\d{1,2})\s*x$/i); if (!/^[-•]/.test(l)) { if (g.length) end(); if (h) n = +h[1]; else if (l) n = 1; continue; }
    const m = l.match(/(?:^|\s)((?:\d+(?:\.\d+)?(?:mi|km|mtr|h|m|s|'|"))+)(?=\s|$)(.*)/i); if (!m) continue; let d = 0, t = 0;
    for (const [, a, b] of m[1].matchAll(/(\d+(?:\.\d+)?)(mi|km|mtr|h|m|s|'|")/gi)) { const u = b.toLowerCase(); u === 'mi' ? d += a * MI : u === 'km' ? d += a * 1000 : u === 'mtr' ? d += +a : t += a * ({ h: 3600, m: 60, "'": 60 }[u] || 1); }
    const r = m[2], q = r.match(/(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?\s*%\s*(LTHR|HR)?/i), z = r.match(/\bZ(\d)/i), a = r.match(/(\d+):(\d\d)(?:\/(km|mi))?\S*\s*Pace/i);
    g.push({ d, t, ...(q ? effort({ [q[3] ? 'hr' : 'pace']: { start: +q[1], end: +(q[2] || q[1]), units: q[3] ? '%' + q[3] : '%pace' } }) : z ? { x: ZONE[z[1]] || .8 } : a ? { v: (/km/i.test(a[3]) ? 1000 : MI) / (a[1] * 60 + +a[2]) } : { x: null }) });
  }
  end(); return out;
}
// What a planned workout asks of a route. Null when it isn't a hill or speed workout.
function readWorkout(e, easyPace = 8.5) {
  if (!/run/i.test(e.type || '') || /virtual/i.test(e.type) || e.indoor) return null;
  const name = String(e.name || ''), all = String(e.description || ''), notes = all.split(/\n|(?<=[.!?])\s+/).filter(l => !/^\s*[-•]\s/.test(l) && !/treadmill/i.test(l)).join('\n'), doc = e.workout_doc || {};
  let L = docSteps(doc.steps); if (!L.some(s => s.d || s.t)) L = textSteps(all); const total = e.distance || doc.distance || 0;
  // threshold speed, from the planned distance where there is one
  let kd = 0, kt = 0; for (const s of L) { if (s.d) kd += s.d; else if (s.v) kd += s.v * s.t; else kt += s.t * (s.x || .75); } let V = kt > 60 && total > kd ? (total - kd) / kt : 0; if (!(V > 2 && V < 7)) V = MI / (easyPace * 60) / .75;
  for (const s of L) { s.x ??= s.v ? s.v / V : .7; s.m = s.d || s.t * (s.v || s.x * V); s.hard = s.x >= .86; }
  if (L.some(s => s.hard && s.m >= 180)) for (const s of L) if (s.hard && s.m < 180 && !/\bhills?\b|\buphill/i.test(name)) s.hard = false; // strides around longer fast parts
  const J = []; for (const s of L) { const p = J[J.length - 1]; if (p && p.hard && s.hard) { p.m += s.m; p.t += s.t; } else J.push({ ...s, timed: !s.d }); }
  let H = J.filter(s => s.hard), hillName = /\bhills?\b|\buphill/i.test(name), hillNote = /\bhill (?:reps?|repeats?|sprints?)\b|\d\s*%\s*(?:grade|gradient)/i.test(notes), hilly = /\bhilly\b/i.test(name) || /(?<!\b(?:no|not|avoid|skip)\b.{0,20})\bhilly (?:run|loop|route|course)\b/i.test(notes), hill = hillName || hillNote;
  let n = H.length, rep = n ? Math.max(...H.map(s => s.m)) : 0, a = J.findIndex(s => s.hard), b = J.findLastIndex(s => s.hard), sum = l => l.reduce((q, s) => q + s.m, 0), warm = n ? sum(J.slice(0, a)) : 0, cool = n ? sum(J.slice(b + 1)) : 0, span = n ? sum(J.slice(a, b + 1)) : 0, timed = n && H[0].timed, miles = (sum(J) || total) / MI;
  if (!n) { const q = name.match(/(\d{1,2})\s*x\s*(\d+(?:\.\d+)?)\s*(km|k|mi(?:les?)?\b|mins?\b|m\b|secs?\b|s\b|'|")/i); if (q) { const v = +q[2], u = q[3].toLowerCase(); n = +q[1]; timed = !(/^k/.test(u) || /^mi(l|$)/.test(u) || u === 'm' && v >= 100); rep = /^k/.test(u) ? v * 1000 : /^mi(l|$)/.test(u) ? v * MI : u === 'm' && v >= 100 ? v : v * (/^(min|m|')/.test(u) ? 60 : 1) * V; span = n * rep + (n - 1) * Math.min(400, rep); warm = cool = Math.max(1600, ((total || span + 3 * MI) - span) / 2); miles = (warm + cool + span) / MI; } }
  // a long run written only in words, such as "14 mi with last 4 at threshold"
  if (!n && /\blong\b/i.test(name)) { const q = (name + '\n' + notes).match(/(\blast\s+|\bfinal\s+|\bfinish(?:ing)?\s+(?:with\s+)?)?(\d+(?:\.\d+)?)\s*(km|k|mi(?:les?)?)?\b\s*(?:at|@)\s*(?:threshold|tempo|LT|CV|HMP?|MP|half|marathon|race)\b/i), tot = total || (name.match(/(\d+(?:\.\d+)?)\s*mi/i)?.[1] || 0) * MI; if (q && tot) { rep = span = q[2] * (/^k/i.test(q[3] || '') ? 1000 : MI); if (tot > span * 1.2) { n = 1; cool = q[1] ? 0 : Math.min(MI, (tot - span) / 4); warm = tot - span - cool; miles = tot / MI; } } }
  const hardM = H.length ? sum(H) : n * rep;
  if (hill && timed) rep *= .9; // the same effort covers less ground going up
  const long = !!n && hardM >= 1500 && rep >= 180 && hardM < miles * MI * .8 && (/\blong\b/i.test(name) || miles >= 11 || warm >= 8000); let mix = H.length > 1 && Math.min(...H.map(s => s.m)) < rep * .85;
  let kind = hill && n >= 2 && rep < 2500 ? 'hill' : hill || hilly ? 'hilly' : n && hardM >= 1500 && rep >= 180 && (long || !/\blong\b/i.test(name)) ? 'fast' : null; if (!kind || kind === 'hilly' && !(miles > 1)) return null;
  const gr = notes.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*%\s*(?:grade|gradient|incline|slope|hill)/i), g1 = notes.match(/(\d+(?:\.\d+)?)\s*%\s*(?:grade|gradient|incline|slope|hill)/i), loc = notes.match(/\blocation:?\s+([^\n]+)/i);
  return { timed: !!timed, long: long && kind === 'fast', mix, hard: hardM, id: String(e.id), name, date: e.start_date_local || '', kind, n, rep, rec: n > 1 ? Math.max(0, (span - hardM) / (n - 1)) : 0, span, warm, cool, miles, grade: gr ? [+gr[1], +gr[2]] : g1 ? [g1[1] - 1, +g1[1] + 1] : [4, 8], graded: !!(gr || g1), segs: H.length ? J.slice(a, b + 1).map(s => [Math.round(s.m), +s.hard, +s.x.toFixed(2)]) : null, loc: loc ? loc[1].replace(/[.,;]\s*$/, '').slice(0, 90) : '', lap: /\bloop|\blaps?\b/i.test(loc?.[1] || ''), text: name + '\n' + notes };
}
// ---- reading them in
const icu = { key: LS.get('icu', ''), list: LS.get('icuW', null), at: LS.get('icuT', 0), err: '', busy: false, cur: null, msg: '', form: false, ty: null, common: false };
const isoDay = d => d.toLocaleDateString('en-CA');
async function icuLoad() {
  if (!icu.key || icu.busy) return; const key = icu.key; icu.busy = true; icu.err = ''; if (screen === 'work') workView();
  try {
    const q = new URLSearchParams({ category: 'WORKOUT', oldest: isoDay(new Date()), newest: isoDay(new Date(Date.now() + 27 * 864e5)) });
    const r = await fetch('https://intervals.icu/api/v1/athlete/0/events?' + q, { headers: { Authorization: 'Basic ' + btoa('API_KEY:' + key) }, credentials: 'omit', cache: 'no-store' }); if (key !== icu.key) return;
    if (r.status === 401 || r.status === 403) { icu.err = 'Intervals.icu didn’t accept that key. Copy it again and paste the whole thing.'; icu.key = ''; LS.set('icu', ''); return; }
    if (!r.ok) throw 0; const L = await r.json(); icu.list = L.map(e => { try { return readWorkout(e, S.pace); } catch { return null; } }).filter(Boolean).sort((a, b) => a.date < b.date ? -1 : 1); icu.other = L.length - icu.list.length; icu.at = Date.now(); LS.set('icuW', icu.list); LS.set('icuT', icu.at); LS.set('icu', key);
  } catch { icu.err = navigator.onLine ? 'Intervals.icu isn’t answering. Try again in a minute.' : 'No signal, so these may be out of date.'; } finally { icu.busy = false; if (screen === 'work') workView(); }
}
const miOf = m => m < 320 ? Math.round(m * 3.281 / 50) * 50 + ' ft' : (m / MI).toFixed(m < 1200 ? 2 : 1) + ' mi';
const partsOf = w => w.mix ? `${miOf(w.hard)} fast in ${w.n} parts` : `${w.n > 1 ? w.n + ' × ' : ''}${w.each || miOf(w.rep)} fast`;
const asks = w => w.kind === 'hilly' ? `Hilly loop, ${w.miles.toFixed(1)} mi` : w.long ? `Long run, ${w.miles.toFixed(1)} mi. ${(w.warm / MI).toFixed(1)} mi easy, then ${partsOf(w)}${w.cool > 300 ? `, then ${(w.cool / MI).toFixed(1)} mi easy` : ' to finish'}` : `${w.kind === 'fast' ? partsOf(w) : `${w.n > 1 ? w.n + ' × ' : ''}${miOf(w.rep)}`}${w.kind === 'hill' ? ' uphill' + (w.graded ? `, ${w.grade.join(' to ')}% grade` : '') : ''}. ${(w.warm / MI).toFixed(1)} mi warmup, ${(w.cool / MI).toFixed(1)} mi cooldown`;
const dayOf = w => new Date(w.date.slice(0, 10) + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
// The workout as bars: width is distance, height is effort, and uphill repeats slope. Same colors as the map. With a route, the route's own distances.
function wbar(w, r) {
  if (w.kind === 'hilly') return `<svg class="wbar" viewBox="0 0 300 40" preserveAspectRatio="none" role="img" aria-label="${asks(w)}"><path d="M0 40V30C25 30 30 10 55 10S85 28 105 28 135 4 160 4 190 26 212 26 240 12 260 12 285 30 300 30V40Z" fill="${FAST}"/></svg>`;
  const all = r ? steps(r).map(s => [s.b - s.a, 'jfe'.indexOf(s.k), s.x]) : [[w.warm, 2], ...(w.segs || Array.from({ length: 2 * w.n - 1 }, (_, i) => i % 2 ? [w.rec, 0] : [w.rep, 1])), [w.cool, 2]].filter(s => s[0] > 15);
  return `<div class="wbar${w.kind === 'hill' ? ' up' : ''}" role="img" aria-label="${asks(w)}">${all.map(([m, k, x]) => `<i class="${['j', 'f', 'e'][k]}" style="flex-grow:${Math.round(m)}${k === 1 ? `;height:${Math.round(Math.max(62, Math.min(100, 70 + ((x || 1) - .86) * 125)))}%` : ''}"></i>`).join('')}</div>`;
}
const wsay = (w, k) => { if (k) w = { ...w, warm: k.way, cool: k.home }; const m = d => (d / MI).toFixed(1) + ' mi', [a, b] = w.long ? ['easy', 'easy'] : ['warmup', 'cooldown']; return `<p class="wsay">${w.kind === 'hilly' ? `<b>${w.miles.toFixed(1)} mi, hilly</b>` : `<span>${w.warm > 150 ? m(w.warm) + ' ' + a : ''}</span><b>${w.kind === 'hill' ? partsOf(w).replace(/ fast$/, ' uphill') : partsOf(w)}</b>${w.cool > 150 ? `<span>${m(w.cool)} ${b}</span>` : ''}`}</p>`; };
const wtiles = () => `<ul class="wkeys">${[['f', 'Fast'], ['j', 'Jog'], ['e', 'Easy']].map(([c, t]) => `<li><i class="${c}"></i>${t}</li>`).join('')}</ul>`;
function wcard(w) {
  const d = new Date(w.date.slice(0, 10) + 'T12:00'), t = w.date.slice(11, 16), at = /[1-9]/.test(t) ? new Date(w.date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '', f = o => d.toLocaleDateString('en-US', o);
  return `<li class="wcard"><div class="wtop"><span class="wday" aria-label="${dayOf(w)}">${f({ weekday: 'short' })}<b>${d.getDate()}</b>${f({ month: 'short' })}</span><div><b>${esc(w.name)}</b><span class="dim">${w.miles.toFixed(1)} mi${at ? ', ' + at : ''}</span></div></div>${wbar(w)}${wsay(w)}<div class="row"><button class="alt on" data-w="wgo" data-id="${esc(w.id)}" ${busy ? 'disabled' : ''}>${busy && icu.cur?.id === w.id ? 'Looking…' : w.kind === 'hill' ? 'Find a hill' : w.kind === 'hilly' ? 'Find a hilly loop' : w.long ? 'Find a route' : 'Find a flat path'}</button>${w.kind === 'fast' ? `<button class="alt" data-w="wtrack" data-id="${esc(w.id)}" ${busy ? 'disabled' : ''}>${icu.track == null ? 'Use a track' : 'Do it on this track'}</button>` : ''}</div></li>`;
}
function workView() {
  if (icu.form && !icu.key) { view.innerHTML = `<div class="row sp"><h1>Your calendar</h1><button class="txt" data-w="tyclear">Back</button></div>${icu.err ? `<p class="w" role="alert">${icu.err}</p>` : ''}<p>Reads the workouts you plan in <b>intervals.icu</b>, so there’s nothing to type.</p><label for="ik">Your intervals.icu key</label><div class="row"><input class="in" id="ik" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" style="flex:1"><button class="alt" data-w="wkey" style="flex:none">Connect</button></div><p class="dim">On <a href="https://intervals.icu/settings" target="_blank" rel="noopener" style="color:inherit">intervals.icu settings</a>, near the bottom, under Developer Settings. The key stays on this phone and goes only to intervals.icu. Good Loops only reads planned workouts.</p>`; return; }
  if (document.activeElement?.id === 'tyq') return tyShow();
  view.innerHTML = `<div class="row sp"><h1>Workouts</h1><button class="txt" ${icu.ty ? 'data-w="tyclear"' : 'data-a="plan"'}>Back</button></div>${icu.err ? `<p class="w" role="alert">${icu.err}</p>` : ''}${icu.msg ? `<p class="w" role="alert">${esc(icu.msg)}</p>${icu.far ? `<button class="alt" data-w="wthere" style="width:100%">Start at that track</button>` : '<button class="alt" data-w="wfar" style="width:100%">Trails to drive to</button>'}` : ''}
  <textarea id="tyq" rows="1" maxlength="1200" placeholder="Type or paste a workout" aria-label="Type or paste a workout" autocapitalize="off" autocomplete="off" spellcheck="false" enterkeyhint="done">${esc(icu.ty?.text || '')}</textarea>${icu.track != null && M.tracks?.[icu.track] ? `<p>Track: <b>${esc(M.tracks[icu.track][0])}</b> <button class="txt" data-w="anytrack">Clear</button></p>` : ''}
  ${icu.key && !icu.ty ? `<div class="seg" role="group" aria-label="Which workouts">${[[0, 'My calendar'], [1, 'Common ones']].map(([k, n]) => `<button data-w="tytab" data-tk="${k}" aria-pressed="${!!k === !!icu.common}">${n}</button>`).join('')}</div>` : ''}<div id="tyb"></div>`; tyShow(); tySize($('#tyq'));
}
// What's planned in intervals.icu for the next four weeks.
function workList() {
  const today = isoDay(new Date()), L = (icu.list || []).filter(w => w.date.slice(0, 10) >= today);
  return `<p class="dim">From <b>${esc(S.startName)}</b>. Next four weeks.</p>${icu.busy && !L.length ? '<p id="wbusy">Reading your calendar…</p>' : L.length ? `${wtiles()}<ul class="wcards">${L.map(wcard).join('')}</ul>` : icu.list ? '<p>No hill or speed workouts planned.</p>' : ''}
  <p class="dim">Easy runs aren’t listed, or long runs with no fast miles.</p><button class="txt" data-w="wload" style="margin-inline-end:20px">${icu.busy ? 'Reading…' : 'Refresh'}</button><button class="txt" data-w="wforget">Forget my key</button>`;
}
// Places in the workout's notes that are on this map.
const favs = w => { const t = norm(w.text); return (M.parkNames || []).filter(p => p[0].length > 5 && t.includes(norm(p[0]))).map(p => [p[1], p[2], Math.max(300, Math.sqrt(p[3] / Math.PI) * 1.5)]).slice(0, 5); };
const inPark = ([x, y]) => (M.parkNames || []).filter(p => !p[4] && Math.hypot(p[1] - x, p[2] - y) < Math.sqrt(p[3] / Math.PI) * 1.3).sort((a, b) => b[3] - a[3])[0]?.[0] || '';
async function workFind(w, track) {
  if (busy) return; const was = S.miles; icu.cur = w; icu.msg = ''; icu.far = null; S.drive = false; S.miles = Math.max(2, Math.min(20, w.long ? w.miles : Math.max(w.miles, w.warm / MI * 3.4))); let ok = false; try { ok = await enough(); } finally { S.miles = was; keep(); } if (!ok) return;
  screen = 'work'; busy = true; const tok = ++hintTok; workView(); const when = new Date(w.date), good = !isNaN(when) && /T\d\d:/.test(w.date) && !/T00:00/.test(w.date), s = good ? sun(when) : null, night = s ? when < s.rise || new Date(+when + w.miles * S.pace * 6e4) > s.set : S.night;
  const spots = (M.trails || []).flatMap(t => t.starts.map(z => ({ n: z[0], t: t.n, p: [z[1], z[2]], m: mins(z) })).sort((a, b) => a.m - b.m).slice(0, 2)).filter(z => z.m > 6 && z.m <= Math.max(30, S.mins)).sort((a, b) => a.m - b.m).slice(0, 12), home = S.region, quick = w.kind === 'fast' && !w.long && w.n > 2 && w.rep <= 1050, near = track || quick ? tracksNear(w) : [], laps = near.filter(t => t.ok).slice(0, 4).map(t => ({ i: t.i, n: t.t[0], v: t.t.v, e: t.t.e, lap: t.t[4].lap, open: t.t[3] === 'yes' })), wc = (M.places || []).filter(p => p[0] === 1 && !shut({ t: p[0], q: p[4] })).map(p => [p[2], p[3]]);
  if (track && !near.some(t => t.ok)) { busy = false; icu.far = near[0] || null; icu.msg = near[0] ? `${icu.track == null ? 'The nearest track is' : 'That track is'} ${(near[0].d / MI).toFixed(1)} mi away (${near[0].t[0]}). That’s farther than your warmup.` : 'No track with a known lap length on this map.'; return go('work'); }
  try {
    const o = { ...prefs(), miles: w.miles, night, include: [], area: null, end: null };
    const r = await ask(...(w.kind === 'hilly' ? ['loops', { o: { ...o, miles: Math.max(2, w.miles), hills: 'hilly' } }] : ['workout', { o: { ...o, kind: w.kind, long: w.long, n: w.n, rep: w.rep, rec: w.rec, span: w.span, warm: w.warm, cool: w.cool, segs: w.segs, grade: w.grade, lap: w.lap, early: good && when.getHours() < 7, fav: favs(w), spots, wc, rated: ratedPlaces(w), quick, ...(track ? { tracks: laps } : laps.length ? { also: laps } : {}) } }]));
    if (tok !== hintTok) return; busy = false; if (S.region !== home) return; if (r.error) { icu.msg = r.error; return go('work'); }
    routes = r.routes.map(q => { q = take(q, q); if (q.wk?.ring && q.wk.name && !/loop/i.test(q.wk.name)) q.wk.name += ' loop'; if (q.wk) { q.wk.w = w; q.wk.night = night; const p = q.wk.kind === 'track' ? '' : inPark(q.wk.at), n = q.wk.name.replace(/^The /, ''); q.lapName = q.wk.long && !q.wk.ring ? (n ? 'Fast on ' + n : 'Fast stretch' + (p ? ' in ' + p : '')) : n || (w.kind === 'hill' ? 'Hill' : q.wk.laps ? 'Path loop' : 'Path') + (p ? ' in ' + p : ''); q.note = asks(w); } return q; });
    lost = r.lost || []; hint = []; hintTok++; searched = `${w.name}, from ${S.startName}`; sel = 0; undo = []; go('results'); requestAnimationFrame(() => fit(routes.flatMap(q => q.P)));
  } catch { if (tok !== hintTok) return; busy = false; icu.msg = 'Something broke while looking. Try again.'; go('work'); }
}
// Places rated after a workout of the same sort, newest first.
const ratedPlaces = w => (FEEDBACK ? runsAll() : []).filter(([, q]) => q.wkp?.length && (q.wk?.w?.kind === 'hill') === (w.kind === 'hill')).map(([, q]) => ({ up: q.up, P: q.wkp.map(p => toXY(...p)) })).slice(0, 40);
// The part of a run where the fast running was, as a few points to rate it by.
const workPlace = r => { const k = r.wk; if (!k) return {}; const T = (r.cum ||= cumul(r.P)).at(-1), s = new Set(); for (let d = k.d0; d <= Math.min(k.d1, T); d += 45) s.add(ll(...at(r, d)).map(v => (Math.round(v * 2500) / 2500).toFixed(4)).join()); return { wkp: [...s].slice(0, 400).map(z => z.split(',').map(Number)), ...workSave(r) }; };
const pcts = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1), evenly = k => { if (k.kind === 'track') return 'Even'; if (!k.gr?.length || k.w.n < 2) return '–'; const a = Math.min(...k.gr), b = Math.max(...k.gr); return b - a <= .3 ? 'Even' : `${pcts(a)} to ${pcts(b)}%`; };
const wcText = k => k.wc == null ? 'None' : k.d0 - k.wc < 160 ? 'Right before' : `${((k.d0 - k.wc) / MI).toFixed(1)} mi before`;
const moreRows = k => [...(k.kind === 'hill' || k.w.n < 2 ? [] : [['Grade, by repeat', evenly(k)]]), ...(routes.some(r => r.wk?.wc != null) ? [['Bathroom first', wcText(k)]] : []), ...(routes.some(r => r.wk?.said) ? [['You said', k.said > 0 ? 'Liked it' : k.said < 0 ? 'Didn’t like it' : '–']] : [])];
const people = (w, early) => { const c = w.crowd - (early ? .25 : 0); return c < .15 ? 'Few' : c < .6 ? 'Some' : 'Busy'; };
const early = w => +w.date.slice(11, 13) > 0 && +w.date.slice(11, 13) < 7;
const endOf = k => k.w.cool > 300 ? `${(k.home / MI).toFixed(1)} mi before the finish` : k.end < 160 ? 'At your start' : `${(k.end / MI).toFixed(1)} mi from start`;
const wkRows = q => { const k = q.wk, w = k.w; if (k.long) return [['Fast miles', `${(k.d0 / MI).toFixed(1)} to ${(k.d1 / MI).toFixed(1)}`], ['They end', endOf(k)], ['Climb while fast', Math.round(k.up) + ' ft'], ['Car-free', pc(k.path)], ['Roads crossed', k.cross || 'None'], ['People', people(k, early(w)) + '*'], ['Lit', k.dark > .95 ? 'Not recorded' : pc(1 - k.dark)], ['Whole run', q.miles.toFixed(1) + ' mi'], ['Laps', k.ring ? 'About ' + k.all.toFixed(1) : 'None'], ['Traffic lights', q.lights || 'None'], ...moreRows(k)]; return [...(k.kind === 'track' ? trackRows(k) : [...(k.kind === 'hill' ? [['Grade', k.g.toFixed(1) + '%'], ['Hill length', miOf(k.len)], ['Climb each time', Math.round(k.rise) + ' ft']] : [['Stretch', k.laps ? miOf(k.len) + ' loop' : miOf(k.len)], ['Climb each time', Math.round(k.up) + ' ft'], ['Turnarounds', (k.turns ?? k.uturns) || 'None'], ['People', people(k, early(w)) + '*']]), ['Car-free', pc(k.path)], ['Roads crossed', k.cross || 'None'], ['Lit', k.dark > .95 ? 'Not recorded' : pc(1 - k.dark)]]), [w.long ? 'Easy first' : 'Jog there', (k.way / MI).toFixed(1) + ' mi'], [w.long ? 'Easy home' : 'Jog back', (k.home / MI).toFixed(1) + ' mi'], ['Total', q.miles.toFixed(1) + ' mi'], ...moreRows(k)]; };
// Whole-run numbers, kept out of sight until asked for.
const runRows = q => [['Climb in all', Math.round(q.climb) + ' ft'], ['Time at easy pace', dur(q.miles * S.pace)], ['Turns', q.turns.length], ['Traffic lights', lightCell(q)], ['Busy crossings', busyCell(q)]];
const workTable = (rows, open) => `<table><thead><tr><th></th>${routes.map((r, i) => `<th>${open ? `<button class="colb" data-ro="${i}" aria-pressed="${i === sel}" aria-label="Open route ${i + 1}">${i + 1}. ${esc(label(r, i) + wayTag(r))} ›</button>` : i + 1}</th>`).join('')}</tr></thead><tbody>${rows.map(([n, f]) => `<tr><td class="name">${n}</td>${routes.map((r, i) => `<td data-r="${i}" class="${i === sel ? 'on' : ''}">${f(r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
function workResults() {
  const r0 = R(), w = r0.wk.w, mine = routes.map(q => new Map(wkRows(q).filter(([n]) => n !== 'Traffic lights'))), main = Math.max(0, routes.findIndex(q => q.wk.kind !== 'track')), track = routes.some(q => q.wk.kind === 'track'), cell = (i, n) => mine[i].get(n) ?? (n === 'Stretch' ? lapLen(M.tracks[routes[i].wk.i]) + ' lap' : { 'Climb each time': 'Flat', Turnarounds: 'None', 'Car-free': '100%', 'Roads crossed': 'None' }[n] ?? '–'), extra = routes.map(runRows), drive = routes.some(r => r.mins);
  view.innerHTML = `<div class="row sp"><h1>${routes[main].wk.kind === 'track' ? 'Tracks' : track ? 'Places to run fast' : w.kind === 'hill' ? 'Hills' : w.long ? 'Long run' : 'Fast paths'}</h1><button class="txt" data-w="work">Change</button></div><p class="dim">${esc(searched)}</p>${wbar(w)}${wsay(w)}${w.loc ? `<p class="dim">Your plan says: ${esc(w.loc)}</p>` : ''}
  <div class="scroll">${workTable([['Match', r => match(r)], ...[...mine[main].keys()].map(n => [n, (r, i) => cell(i, n)]), ...(drive ? [['Drive', r => r.mins ? r.mins + ' min' : 'None']] : [])], true)}</div>${det('allnum', 'All the numbers', `<div class="scroll">${workTable(extra[0].map(([n], k) => [n, (r, i) => extra[i][k][1]]))}</div>`)}
  ${track ? `<p class="dim">${main || routes[main].wk.kind === 'track' ? '' : 'Track: '}${ASK}</p>` : ''}${routes[main].wk.kind === 'track' ? '' : w.kind === 'fast' ? '<p class="dim">*Estimate from the kind of place and the hour. There’s no live crowd data.</p>' : ''}
  <button class="go" data-a="open">Open route ${sel + 1}</button>${track ? '' : trackRow(w)}`;
}
function longBox(r, k) {
  const w = k.w, m = d => (d / MI).toFixed(1) + ' mi', off = (r.cum ||= cumul(r.P)).at(-1) - w.miles * MI, n = esc(k.name.replace(/^The /, '')), pt = inPark(k.at), on = n || (pt ? 'a path in ' + esc(pt) : 'a path');
  const easy = k.ring ? `${k.to > 160 ? m(k.to) + ' to join, then' : 'Start on'} laps of ${on}, ${m(k.ring)} each` : k.past ? `First a loop of ${m(k.d0 - k.past)} back past your start, then over to ${on}` : k.whole ? (r.ob ? k.d0 < r.cum.at(-1) / 2 ? 'The first part of the way out' : 'Out, and part of the way back' : 'The first part of one big loop') : `The long way over to ${on}`;
  const fast = `Mile ${(k.d0 / MI).toFixed(1)} to ${(k.d1 / MI).toFixed(1)}${w.n > 1 ? `, ${w.mix ? '' : w.n + ' × ' + miOf(w.rep) + ' '}with easy running between` : ''}. ${k.ring ? `About ${k.laps.toFixed(1)} lap${k.laps < 1.05 && k.laps > .95 ? '' : 's'}` : k.uturns ? `Back and forth on ${miOf(k.len)}, turning ${k.uturns === 1 ? 'once' : k.uturns + ' times'}` : `Mostly on ${on}`}`;
  return `<div class="box"><b>${esc(w.name)}</b>${dl2([['Easy', `${m(k.d0)}. ${easy}`], ['Fast', fast], w.cool > 300 ? ['Easy home', m(k.home)] : ['Fast ends', k.end < 160 ? 'At your start' : `${m(k.end)} from your start. Your plan has no cooldown, so that’s extra`], ...(Math.abs(off) > 500 ? [['Whole run', `${m(Math.abs(off))} ${off > 0 ? 'more' : 'less'} than planned`]] : []), ...(k.night ? [['Dark', k.dark > .95 ? 'No lighting is recorded where you run fast. Bring a light' : k.dark > .05 ? `Lighting is recorded on ${pc(1 - k.dark)} of the fast miles` : 'The fast miles are recorded as lit']] : [])])}${workWhere(r)}</div>`;
}
function workBox(r) {
  const k = r.wk; if (!k) return ''; if (k.long) return longBox(r, k); const w = k.w, back = k.home - w.cool, more = k.way - w.warm, off = d => Math.abs(d) < 400 ? '' : `, ${(Math.abs(d) / MI).toFixed(1)} ${d > 0 ? 'more' : 'less'} than planned`;
  const how = k.kind === 'track' ? trackHow(k, w) : k.kind === 'hill' ? `${k.n} times up, ${miOf(k.len)} at ${k.g.toFixed(1)}%, jogging back down${k.top ? ' between them. After the last one, carry on over the top toward home' : ''}${k.len > w.rep * 1.12 ? '. Stop when the repeat ends: the hill goes on' : k.len < w.rep * .9 ? '. The top comes a little early' : ''}` : k.laps ? `Keep going round a ${miOf(k.len)} loop, no turnarounds: about ${k.laps.toFixed(1)} lap${k.laps > .95 && k.laps < 1.05 ? '' : 's'} with the jogs` : k.turns ? `${k.turns === 1 ? 'Down and back' : 'Back and forth'} on ${miOf(k.len)}, turning ${k.turns < 3 ? ['', 'once', 'twice'][k.turns] : k.turns + ' times'}${w.n < 2 ? '' : !k.mid ? ', always in a jog' : k.turns === 1 ? '' : `, ${k.mid} of them mid-repeat`}` : k.uturns ? `Back and forth on ${miOf(k.len)}, turning ${k.uturns === 1 ? 'once' : k.uturns + ' times'}${w.n > 1 ? ' in each repeat' : ''}` : w.n > 1 && k.turns == null ? `One repeat each way on ${miOf(k.len)}` : `Straight through on ${miOf(k.len)}`;
  return `<div class="box"><b>${esc(w.name)}</b>${dl2([[w.long ? 'Easy first' : 'Warmup', `${(k.way / MI).toFixed(1)} mi to mile ${(k.d0 / MI).toFixed(1)}${off(more)}`], ...(k.wc != null ? [['Bathroom', `Mile ${(k.wc / MI).toFixed(1)}, ${k.d0 - k.wc < 160 ? 'right before the fast part' : ((k.d0 - k.wc) / MI).toFixed(1) + ' mi before the fast part'}`]] : []), ['Workout', how], [w.long ? 'Easy home' : 'Cooldown', `${(k.home / MI).toFixed(1)} mi${off(back)}`], ...(k.kind === 'track' ? [['Know first', ASK + ' The way onto the track is a guess']] : []), ...(k.night ? [['Dark', k.dark > .95 ? 'No lighting is recorded on the stretch. Bring a light' : k.dark > .05 ? `Lighting is recorded on ${pc(1 - k.dark)} of the stretch` : 'The stretch is recorded as lit']] : [])])}${workWhere(r)}</div>`;
}
view.addEventListener('click', e => { const b = e.target.closest('button'), d = b?.dataset; if (!d?.w) return;
  if (d.w === 'anytrack') { icu.track = null; icu.msg = ''; workView(); }
  if (d.w === 'wthere' && icu.far) { const { t, i } = icu.far; icu.track = i; S.start = [t[1], t[2]]; S.startName = t[0]; keep(); off = [t[1], t[2]]; workFind(icu.cur, true); }
  if (d.w === 'work') { if (screen === 'plan') { icu.track = null; icu.ty = null; icu.form = false; } icu.msg = ''; go('work'); if (Date.now() - icu.at > 6e5) icuLoad(); }
  if (d.w === 'wkey') { const k = $('#ik').value.trim(); if (!/^[\x21-\x7e]{8,200}$/.test(k)) return tip('Paste the whole key first.'); icu.key = k; icu.list = null; icuLoad(); }
  if (d.w === 'wload') icuLoad(); if (d.w === 'wforget') { icu.key = ''; icu.list = null; icu.at = 0; icu.err = ''; icu.form = false; for (const k of ['icu', 'icuW', 'icuT']) localStorage.removeItem('gl:' + k); workView(); tip('Key and workouts removed from this phone.'); }
  if (d.w === 'wtrack') { const w = icu.list?.find(z => z.id === d.id); if (w) workFind(w, true); }
  if (d.w === 'wgo') { const w = icu.list?.find(z => z.id === d.id); if (w) workFind(w); } if (d.w === 'wfar') { icu.msg = ''; farScreen(); }
});
view.addEventListener('keydown', e => { if (e.target.id === 'ik' && e.key === 'Enter') view.querySelector('[data-w=wkey]').click(); });
// ---- the workout drawn on the map: where the fast parts and the recovery jogs fall, as distances along the route
const FAST = '#c2187a', JOG = '#f2b134';
function workParts(r) {
  const k = r.wk, T = (r.cum ||= cumul(r.P)).at(-1), end = Math.min(k.d1, T), o = []; if (k.parts) return k.parts;
  if (k.kind === 'hill') { const up = Math.min(k.len, k.w.rep / .95); for (let i = 0; i < k.n; i++) { const a = k.d0 + 2 * i * k.len; o.push({ a, b: a + up, n: i + 1 }, { a: a + 2 * k.len - up, b: a + 2 * k.len }); } while (o.length && o[o.length - 1].a > end - 30) o.pop(); }
  else { const seg = k.w.segs || Array.from({ length: 2 * k.w.n - 1 }, (_, i) => i % 2 ? [k.w.rec, 0] : [k.w.rep, 1]); let d = k.d0, n = 0; for (const [m, hard] of seg) { if (d >= end - 20) break; const b = Math.min(end, d + m); o.push({ a: d, b, ...(hard ? { n: ++n } : {}) }); d = b; } }
  return k.parts = o;
}
// The two directions sit side by side, each on the runner's right, so up and down the same hill stay apart.
function side(P, px) { const Q = []; for (const p of P) { const q = [sx(p[0]), sy(p[1])], z = Q[Q.length - 1]; if (!z || Math.hypot(q[0] - z[0], q[1] - z[1]) > 2) Q.push(q); } return Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - (b[1] - a[1]) / l * px, q[1] + (b[0] - a[0]) / l * px]; }); }
// Route arrows are left off the workout stretch, which has its own.
const onWork = (r, i) => { const k = r.wk; if (!k) return false; k.pts ||= new Set(r.P.filter((_, j) => r.cum[j] >= k.d0 - 1 && r.cum[j] <= k.d1 + 1).map(String)); return k.pts.has(String(r.P[i])) && k.pts.has(String(r.P[i - 1])); };
function workLines(r, C) {
  const L = workParts(r), one = r.wk.kind === 'track' || r.wk.laps > 0 && r.wk.laps <= 1, off = one ? 0 : 4.5, ink = (P, w, c) => { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); P.forEach((p, i) => i ? cx.lineTo(...p) : cx.moveTo(...p)); cx.stroke(); };
  const D = L.map(p => [p, side(p.g ||= slice(r, p.a, p.b), off)]).filter(z => z[1].length > 1).sort((a, b) => !!a[0].n - !!b[0].n); for (const [p] of D) line(p.g, one ? 12 : 21, C.bg);
  for (const [, P] of D) ink(P, 9, C.ink); for (const [p, P] of D) ink(P, 6, p.n ? FAST : JOG); for (const [p, P] of D) if (!p.n) ink(P, 2.5, JOG); // where a jog shares ground with a fast part, both show
  const put = []; cx.fillStyle = '#fff'; for (const [p, P] of D) { if (!p.n && P.length < 6) continue; const i = P.length >> 1, a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], m = P[i]; if (put.some(q => Math.hypot(q[0] - m[0], q[1] - m[1]) < 26)) continue; put.push(m); cx.save(); cx.translate(...m); cx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); cx.fillStyle = p.n ? '#fff' : '#13201b'; cx.beginPath(); cx.moveTo(4, 0); cx.lineTo(-3, -3.2); cx.lineTo(-3, 3.2); cx.closePath(); cx.fill(); cx.restore(); }
}
const runs = L => L.reduce((o, n) => { const z = o[o.length - 1]; z && z[1] === n - 1 ? z[1] = n : o.push([n, n]); return o; }, []).map(([a, b]) => a === b ? a : `${a}–${b}`).join(', ');
function workMarks(r, C) {
  const k = r.wk, T = r.cum.at(-1), L = workParts(r), put = [], boxes = []; cx.font = '700 13px Barlow,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  // beside the line, on whichever side has room
  const pill = (d, t, f, c, must) => { const p = at(r, d), q = at(r, Math.min(T, d + 15)), X = sx(p[0]), Y = sy(p[1]); if (!must && (X < 0 || Y < 0 || X > vw || Y > vh)) return; const w = cx.measureText(t).width + 14, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(p[1] - q[1]) / l, ny = -(q[0] - p[0]) / l * -1;
    for (const g of [1, -1, 1.7, -1.7]) { const x = Math.max(w / 2 + 5, Math.min(vw - w / 2 - (screen === 'detail' ? 58 : 5), X + nx * g * (w / 2 + 12))), y = Math.max(16, Math.min(vh - 16, Y + ny * g * 22)); if (boxes.some(b => Math.abs(b[0] - x) < (b[2] + w) / 2 + 2 && Math.abs(b[1] - y) < 24)) continue; boxes.push([x, y, w, d]); cx.lineWidth = 2; cx.strokeStyle = C.ink; cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(x, y); cx.stroke(); cx.beginPath(); cx.roundRect(x - w / 2, y - 11, w, 22, 11); cx.fillStyle = f; cx.fill(); cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = c; cx.fillText(t, x, y + .5); return true; } };
  stepHits = boxes; if (screen === 'detail') { for (const p of L.filter(p => p.n)) { const q = at(r, p.a), X = sx(q[0]), Y = sy(q[1]), z = put.find(z => Math.hypot(z.X - X, z.Y - Y) < 30); z ? z.n.push(p.n) : put.push({ X, Y, d: p.a, n: [p.n] }); }
    for (const z of put) pill(z.d, k.kind === 'hill' ? `Up ×${z.n.length}` : L.filter(p => p.n).length === 1 ? 'Fast' : (put.length === 1 && z.n.length > 1 ? 'Fast ' : '') + runs(z.n), FAST, '#fff');
    if (k.long) pill(Math.min(k.d1, T) - 1, 'Fast ends', FAST, '#fff');
    if (k.kind === 'hill') pill(L[0].b, 'Jog down', JOG, '#13201b');
    for (const [a, b, t] of [[0, k.d0, k.w.long ? 'Easy' : 'Warmup'], [Math.min(k.d1, T), T, k.w.long ? k.w.cool > 300 ? 'Easy' : 'Jog home' : 'Cooldown']]) if ((b - a) * scale > 40) for (const f of [.5, .35, .65, .2, .8]) if (pill(a + (b - a) * f, t, C.bg, C.ink)) break; }
}
const wkey = c => `<svg width="28" height="10" aria-hidden="true"><line x1="3" y1="5" x2="25" y2="5" stroke="${c}" stroke-width="7" stroke-linecap="round"/></svg>`;
function workWhere(r) {
  const L = workParts(r), m = d => (d / MI).toFixed(r.wk.kind === 'hill' ? 2 : 1);
  return `<ul class="legend"><li>${wkey(FAST)}<span>${r.wk.kind === 'hill' ? 'Uphill repeats' : 'Fast'}</span></li>${L.some(p => !p.n) ? `<li>${wkey(JOG)}<span>${r.wk.w.long ? 'Easy between' : 'Recovery jog'}</span></li>` : ''}</ul>${r.wk.w.long && r.wk.w.n < 2 ? '' : det('d-reps', r.wk.w.long ? 'Where the fast miles fall' : 'Where each repeat falls', `<ol class="list">${L.filter(p => p.n).map(p => `<li>${r.wk.w.long ? 'Fast part' : 'Repeat'} ${p.n}: mile ${m(p.a)} to ${m(p.b)}</li>`).join('')}</ol><p class="dim">Approximate. Follow your watch for when each one starts and stops.</p>`)}`;
}
// After an edit, keep the marks if the workout stretch itself wasn't changed.
function workKeep(r, old) {
  if (!old.wk) return; const k = old.wk, near = d => { let b = 0; old.at.forEach((p, i) => { if (Math.abs(old.cum[p] - d) < Math.abs(old.cum[old.at[b]] - d)) b = i; }); return b; }, i0 = near(k.d0), i1 = near(k.d1), W = old.E.slice(i0, i1); if (!W.length) return;
  for (let i = 0; i + W.length <= r.E.length; i++) if (W.every((e, j) => r.E[i + j] === e)) { const d0 = r.cum[r.at[i]], d1 = r.cum[r.at[i + W.length]]; r.wk = { ...k, parts: null, pts: null, d0, d1, way: d0, home: r.cum.at(-1) - d1 }; return; }
}
const workSave = r => r.wk ? { wk: { ...r.wk, parts: null, pts: null, w: { ...r.wk.w, text: '' } } } : {};
