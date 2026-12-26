// ---- website only: plan by minutes instead of miles, at the easy pace. S.miles always holds the matching distance, so everything else works as before.
S.by ??= 'mi'; S.time ??= 45;
const LO_MI = 1, HI_MI = 31, LO_MIN = 10; // one mile up to 50K
const byTime = () => S.by === 'min', maxMin = () => Math.min(360, Math.floor(HI_MI * S.pace / 5) * 5), paceOf = () => `${Math.floor(S.pace)}:${String(Math.round(S.pace % 1 * 60)).padStart(2, '0')}`;
function setMin(m) { S.time = Math.max(LO_MIN, Math.min(maxMin(), m)); S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(S.time / S.pace * 10) / 10)); S.tp = S.pace; S.tm = S.miles; keep(); }
// The pace or the distance can change elsewhere. A new pace keeps the minutes, a new distance changes them.
function minNow() { if (S.tp !== S.pace || S.tm == null) setMin(S.time); else if (S.tm !== S.miles) { S.time = Math.max(LO_MIN, Math.min(maxMin(), Math.round(S.miles * S.pace / 5) * 5)); S.tm = S.miles; } return S.time; }
const minText = m => m < 60 ? [m, 'min'] : [`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, 'h'];
function distRow() {
  const t = byTime(), v = t ? minNow() : S.miles, what = t ? 'Minutes' : 'Miles';
  const step = (d, w, c) => `<button class="step" data-d="${d}" aria-label="${t ? 'Five minutes' : 'Half a mile'} ${w}">${c}</button>`;
  const num = `${step(-1, 'less', '−')}<span class="num"><span id="mi">${t ? minText(v)[0] : v}</span><small id="miu">${t ? minText(v)[1] : 'mi'}</small></span>${step(1, 'more', '+')}`, open = rowOpen === 'dist', [a, z] = t ? [LO_MIN, maxMin()] : [LO_MI, HI_MI];
  const unit = `<button class="unit" data-w="unit" aria-label="Plan by ${t ? 'miles' : 'minutes'} instead"><b class="${t ? '' : 'on'}">Miles</b><b class="${t ? 'on' : ''}">Time</b></button>`;
  return `<div class="dist">${rowBtn(t ? 'Time' : 'Distance', '', 'dist', `${what}: ${v}. Slider, and miles or time`)}<span class="stp">${open ? unit : num}</span>${open ? `<div class="dopen"><div class="big">${num}</div><input type="range" id="${t ? 'mins' : 'miles'}" min="${a}" max="${z}" step="${t ? 5 : .5}" value="${v}" style="--v:${(v - a) / (z - a)}" aria-label="${what}"><div class="ends"><span>${t ? a + ' min' : a}</span><span>${t ? minText(z).join(' ') : z + ' mi'}</span></div>${t ? `<div class="atp"><span>Your easy pace</span><button class="step" data-pace="-.25" aria-label="15 seconds faster">−</button><b><span class="pacev">${paceText()}</span><small> a mile</small></b><button class="step" data-pace=".25" aria-label="15 seconds slower">+</button></div>` : ''}</div>` : ''}</div>`;
}
const findWord = () => byTime() ? `Find routes<small>, about ${S.miles.toFixed(1)} mi</small>` : 'Find routes';
function distShow() { const b = view.querySelector('[data-a=find]'); const g = $(byTime() ? '#mins' : '#miles'); $('#mi').textContent = byTime() ? minText(S.time)[0] : S.miles; if ($('#miu')) $('#miu').textContent = byTime() ? minText(S.time)[1] : 'mi'; if (g) fillBar(g); if (b && !busy) b.innerHTML = findWord(); }
function stepDist(d) { // in place, so a fast tap never lands on a button being redrawn
  if (byTime()) setMin(minNow() + d * 5); else { S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(S.miles * 2 + d) / 2)); keep(); }
  if (msg) { msg = ''; return plan(); } const g = $(byTime() ? '#mins' : '#miles'); if (g) g.value = byTime() ? S.time : S.miles; distShow();
}
view.addEventListener('input', e => { if (e.target.id === 'mins') { setMin(+e.target.value); distShow(); } });
view.addEventListener('click', e => { if (e.target.closest('button')?.dataset.w !== 'unit') return; if (byTime()) { S.by = 'mi'; S.miles = Math.max(LO_MI, Math.min(HI_MI, Math.round(S.miles * 2) / 2)); keep(); } else { S.by = 'min'; setMin(Math.round(S.miles * S.pace / 5) * 5); } msg = ''; plan(); });
