// ---- website only: fewer controls on each screen. One button for changing where routes go, the key inside the layers button, darkness worked out by the app, and the pace in one place.
// The key opens from the layers panel and closes on its own × or a tap on the map.
const keyShut = () => { $('#key').hidden = true; $('#keyb').setAttribute('aria-pressed', false); };
$('#keyb').addEventListener('click', () => { const k = $('#key'); if (!k.hidden) k.insertAdjacentHTML('afterbegin', '<button class="kx" aria-label="Close the key">×</button>'); });
$('#key').addEventListener('click', e => { if (e.target.closest('.kx')) keyShut(); }); cv.addEventListener('pointerdown', keyShut);
layEl.addEventListener('click', e => { if (e.target.closest('[data-key]')) { layOpen(false); if ($('#key').hidden) $('#keyb').click(); } });
// Go through, stay inside and block sit behind one button, where they can change the search.
const adjMenu = on => { $('#adjm').hidden = !on; $('#adj').setAttribute('aria-expanded', on); };
function railH() { document.body.toggleAttribute('data-open', opening && screen === 'plan'); $('#rail').hidden = !(screen === 'plan' && !opening || screen === 'results' && !R()?.wk); adjMenu(false); keyShut(); }
$('#adj').onclick = () => { layOpen(false); adjMenu($('#adjm').hidden); }; $('#adjm').addEventListener('click', () => adjMenu(false)); cv.addEventListener('pointerdown', () => adjMenu(false)); mapBtn.addEventListener('click', () => adjMenu(false));
// ---- darkness. The first and last 20 minutes around the sun still have light. Skipped for a place in another time zone, where "now" isn't when you'd run.
function darkness(m, at = runAt()) {
  if (Math.abs(REG[S.region].at[1] * 4 + at.getTimezoneOffset()) > 150) return null; const { rise, set } = sun(at), end = new Date(+at + m * S.pace * 6e4), T = 12e5;
  if (isNaN(rise) || isNaN(set)) return null; return at < rise - T ? { until: rise, end } : at > +set + T ? { until: sun(new Date(+at + 864e5)).rise, end } : end > +set + T ? { from: set, end } : null;
}
// Lit streets are on when you switch them on, or by themselves when the run would be in the dark. Switching them off holds for six hours.
let litOff = LS.get('litoff', 0), litSaid = ''; // kept on the phone, so switching lit streets off survives closing the app
const autoLit = () => !S.night && Date.now() - litOff > 216e5 && darkness(S.miles), night = () => S.night || !!autoLit();
const hm = d => clock(d).replace(/ [AP]M$/, '');
function litNote() { const d = autoLit(); return d ? `${d.until ? S.when && S.when.m > 720 ? `It’ll be dark at ${hmOf(S.when.m)}` : `${S.when ? 'It’ll be' : 'It’s'} dark until ${hm(d.until)}` : `Sunset is ${hm(d.from)}`}, so lit streets are on.` : ''; }
const litTag = () => { const d = autoLit(); return d ? `${d.until ? `Dark until ${hm(d.until)}` : `Sunset ${hm(d.from)}`} · lit streets on` : ''; };
function litFlip() { if (night()) { S.night = false; litOff = Date.now(); } else { S.night = true; litOff = 0; } LS.set('litoff', litOff); keep(); }
view.addEventListener('click', e => { if (e.target.closest('[data-w=litoff]')) { litFlip(); plan(); } });
// When a route is run: at its workout's own time if it has one, or now.
const darkRun = r => { const w = r.wk?.w?.date, d = w && /T\d\d:/.test(w) && !/T00:00/.test(w) ? new Date(w) : runAt(); return darkness(r.miles, d); };
const darkTag = r => { const d = darkRun(r); return d && (d.until ? `Dark until ${hm(d.until)}` : `Sunset ${hm(d.from)}`); };
// A trail that is only open in daylight, on a run that would be in the dark.
const shutDark = r => { const g = r.trail > .3 && guide(r.trailName); return !!(g && /sunrise to sunset|dawn to dusk/.test(g.park) && darkRun(r)); };
function darkRow(r) {
  const d = darkRun(r); if (!d) return []; return [['Light', `${d.until ? `It’s dark until ${clock(d.until)}.` : `Sunset is ${clock(d.from)} and you’d finish at ${clock(d.end)}.`}${shutDark(r) ? ' This trail closes at sunset.' : ''}${r.unlit > .05 ? ` ${pc(r.unlit)} has no lighting recorded.` : ''}`]];
}
// ---- easy pace, set once on the Saved screen and kept with the plan
if (!S.paceSet && S.pace === 8.5) { S.pace = 9.5; keep(); } // 8:30 was the old default, stored without anyone choosing it
const paceText = () => { const s = Math.round(S.pace * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const paceRow = () => `<div class="row sp pace"><span>Easy pace<br><small class="dim">For run times and sunset</small></span><span class="row"><button class="step" data-pace="-.25" aria-label="15 seconds faster">−</button><b><span class="pacev">${paceText()}</span><small> a mile</small></b><button class="step" data-pace=".25" aria-label="15 seconds slower">+</button></span></div>`;
view.addEventListener('click', e => { const b = e.target.closest('[data-pace]'); if (!b) return; S.pace = Math.max(5, Math.min(16, S.pace + +b.dataset.pace)); S.paceSet = true; keep(); view.querySelectorAll('.pacev').forEach(q => q.textContent = paceText()); if ($('#mins')) { setMin(S.time); plan(); } });
// ---- water markers wait until water is switched on in the layers or picked under "I need"
const stopOn = p => p.t !== 4 && (p.t !== 2 || S.coffee) && (p.t !== 0 || S.water || layOn('water'));
// A map menu that reaches over the panel closes when the panel is touched.
$('#sheet').addEventListener('pointerdown', () => { if (!layEl.hidden) layOpen(false); if (!$('#adjm').hidden) adjMenu(false); if (!$('#key').hidden) keyShut(); });

// ---- nothing changes behind the runner's back
// A start at a trail lot needs no drive. The drive time the runner set is kept, and comes back when they next choose a start of their own.
let lotNext = false; let lotFrom = null; const driveOff = () => { lotFrom = S.start && (baseNow() || { p: ll(...S.start), n: S.startName }); if (S.drive) S.driveBack = S.mins; S.drive = false; lotNext = true; };
view.addEventListener('click', e => { if (e.target.closest('[data-dr]')) S.driveBack = null; }, true); // set by hand: nothing to bring back
const kmApart = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos(a[0] * Math.PI / 180)) * 111.1;
{ const base = setStart; setStart = function (x, y, n) {
    const lot = lotNext, back = !lot && S.driveBack; lotNext = false; if (lot) { const b = lotFrom || S.base; lotFrom = null; if (b) S.base = { p: b.p, n: b.n, at: ll(x, y) }; } else S.base = null; if (back) { S.drive = true; S.mins = back; S.driveBack = null; }
    // a finish picked for one place can't be the finish of a run somewhere else
    const f = S.way === 'one' && S.fk === 'spot' && S.fspot, far = f && !widening && kmApart(ll(x, y), [f.la, f.lo]) > Math.max(S.miles * 1.609 * 1.1, (FIN_MAX - 800) / 1000); if (far) S.way = 'loop';
    base(x, y, n);
    const say = [lot && S.driveBack ? `No drive from here. “Drive up to ${S.driveBack} min” returns when you change the start.` : '', back ? `“Drive up to ${back} min” is back on.` : '', far ? `${f.n} is too far to finish at, so this run ends back at the start.` : ''].filter(Boolean).join(' ');
    if (say) setTimeout(() => tip(say, far ? 'Keep that finish' : '', far ? () => { S.way = 'one'; keep(); tip(''); render(); draw(); } : null, true), 0);
  }; }
// "Avoid this" is a lasting rule, so it says so, and one tap takes it back.
avoid = async function (i, j) {
  const r = R(), c = r.cum, pts = [], id = uid(), n = G.names[G.edges.n[r.E[i]]] || ''; for (let q = i; q < j; q++) pts.push(at(r, (c[r.at[q]] + c[r.at[q + 1]]) / 2));
  store.put('avoid', id, { pts, n }); await change('around', { i, j }); if (R() === r) return store.del('avoid', id); // no way around it: no rule left behind
  tip(`Now ${R().miles.toFixed(1)} mi. New routes will avoid that stretch${n ? ' of ' + n : ''} too.`, 'Undo', () => { store.del('avoid', id); if (undo.length) routes[sel] = undo.pop(); tip('No longer avoided.'); render(); draw(); }, true);
};
// A tap on the map of the plan screen moves the start. It says so, names both places, and Undo stays until routes are asked for.
let stMoved = null; const movedBar = () => tipEl.querySelector('span').textContent.startsWith('Start moved');
const movedOff = () => { if (stMoved && !tipEl.hidden && movedBar()) tip(''); stMoved = null; };
const spotName = (x, y) => { try { const e = G.edges, N = G.nodes; let bn = 0, bd = 60; for (let i = 0; i < e.a.length; i++) { if (!e.n[i]) continue; const ax = N.x[e.a[i]] / 2, ay = N.y[e.a[i]] / 2, dx = N.x[e.b[i]] / 2 - ax, dy = N.y[e.b[i]] / 2 - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy); if (d < bd) { bd = d; bn = e.n[i]; } } return bn ? (bd < 25 ? '' : 'a spot near ') + G.names[bn] : ''; } catch (err) { return ''; } };
{ const base = setStart; setStart = function (x, y, n) {
    if (n !== 'the spot you tapped' || screen !== 'plan' || !S.start) { stMoved = null; return base(x, y, n); }
    const was = stMoved?.was || { start: [...S.start], startName: S.startName, auto: S.auto, way: S.way, drive: S.drive, mins: S.mins, driveBack: S.driveBack };
    const to = spotName(x, y) || n; S.auto = false; base(x, y, to); stMoved = { was, at: [x, y] };
    setTimeout(() => { if (!stMoved || stMoved.was !== was) return; const extra = !tipEl.hidden && !movedBar() ? ' ' + tipEl.querySelector('span').textContent : '';
      tip(`Start moved from ${was.startName || 'where it was'} to ${to}.${extra}`, 'Undo', () => { const w = was; stMoved = null; Object.assign(S, { start: w.start, startName: w.startName, auto: w.auto, way: w.way, drive: w.drive, mins: w.mins, driveBack: w.driveBack }); keep(); off = [...w.start]; tip('Start is back at ' + (w.startName || 'where it was') + '.'); render(); draw(); }, true); }, 0);
  }; }
view.addEventListener('click', e => { if (stMoved && e.target.closest('.go')) movedOff(); }, true);
{ const base = render; render = function () { if (stMoved && (screen !== 'plan' || !S.start || S.start[0] !== stMoved.at[0] || S.start[1] !== stMoved.at[1])) movedOff(); return base.apply(this, arguments); }; }
