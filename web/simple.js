// ---- website only: fewer controls on each screen. One button for changing where routes go, the key inside the layers button, darkness worked out by the app, and the pace in one place.
// The key opens from the layers panel and closes on its own × or a tap on the map.
const keyShut = () => { $('#key').hidden = true; $('#keyb').setAttribute('aria-pressed', false); };
$('#keyb').addEventListener('click', () => { const k = $('#key'); if (!k.hidden) k.insertAdjacentHTML('afterbegin', '<button class="kx" aria-label="Close the key">×</button>'); });
$('#key').addEventListener('click', e => { if (e.target.closest('.kx')) keyShut(); }); cv.addEventListener('pointerdown', keyShut);
layEl.addEventListener('click', e => { if (e.target.closest('[data-key]')) { layOpen(false); if ($('#key').hidden) $('#keyb').click(); } });
// Go through, stay inside and block sit behind one button, where they can change the search.
const adjMenu = on => { $('#adjm').hidden = !on; $('#adj').setAttribute('aria-expanded', on); };
function railH() { $('#rail').hidden = !(screen === 'plan' && !opening || screen === 'results' && !R()?.wk); adjMenu(false); keyShut(); }
$('#adj').onclick = () => { layOpen(false); adjMenu($('#adjm').hidden); }; $('#adjm').addEventListener('click', () => adjMenu(false)); cv.addEventListener('pointerdown', () => adjMenu(false)); mapBtn.addEventListener('click', () => adjMenu(false));
// ---- darkness. The first and last 20 minutes around the sun still have light. Skipped for a place in another time zone, where "now" isn't when you'd run.
function darkness(m, at = new Date()) {
  if (Math.abs(REG[S.region].at[1] * 4 + at.getTimezoneOffset()) > 150) return null; const { rise, set } = sun(at), end = new Date(+at + m * S.pace * 6e4), T = 12e5;
  if (isNaN(rise) || isNaN(set)) return null; return at < rise - T ? { until: rise, end } : at > +set + T ? { until: sun(new Date(+at + 864e5)).rise, end } : end > +set + T ? { from: set, end } : null;
}
// Lit streets are on when you switch them on, or by themselves when the run would be in the dark. Switching them off holds for six hours.
let litOff = 0, litSaid = '';
const autoLit = () => !S.night && Date.now() - litOff > 216e5 && darkness(S.miles), night = () => S.night || !!autoLit();
const hm = d => clock(d).replace(/ [AP]M$/, '');
function litNote() { const d = autoLit(); return d ? `${d.until ? `It’s dark until ${hm(d.until)}` : `Sunset is ${hm(d.from)}`}, so lit streets are on.` : ''; }
const litTag = () => { const d = autoLit(); return d ? `${d.until ? `Dark until ${hm(d.until)}` : `Sunset ${hm(d.from)}`} · lit streets on` : ''; };
function litFlip() { if (night()) { S.night = false; litOff = Date.now(); } else { S.night = true; litOff = 0; } keep(); }
view.addEventListener('click', e => { if (e.target.closest('[data-w=litoff]')) { litFlip(); plan(); } });
// When a route is run: at its workout's own time if it has one, or now.
const darkRun = r => { const w = r.wk?.w?.date, d = w && /T\d\d:/.test(w) && !/T00:00/.test(w) ? new Date(w) : new Date(); return darkness(r.miles, d); };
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
view.addEventListener('click', e => { const b = e.target.closest('[data-pace]'); if (!b) return; S.pace = Math.max(5, Math.min(16, S.pace + +b.dataset.pace)); S.paceSet = true; keep(); view.querySelectorAll('.pacev').forEach(q => q.textContent = paceText()); if ($('#mins')) { setMin(S.time); distShow(); } });
// ---- water markers wait until water is switched on in the layers or picked under "I need"
const stopOn = p => p.t !== 4 && (p.t !== 2 || S.coffee) && (p.t !== 0 || S.water || layOn('water'));
// A map menu that reaches over the panel closes when the panel is touched.
$('#sheet').addEventListener('pointerdown', () => { if (!layEl.hidden) layOpen(false); if (!$('#adjm').hidden) adjMenu(false); if (!$('#key').hidden) keyShut(); });
