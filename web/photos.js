// ---- website only: Street View on the page. Every "photo" link opens here instead of leaving the app.
const SVKEY = '__SVKEY__';
const svUrl = (la, lo, h) => `https://www.google.com/maps/embed/v1/streetview?key=${SVKEY}&location=${la},${lo}&heading=${Math.round(h || 0)}&fov=85&radius=80`;
const frame = (la, lo, h) => `<iframe title="Street View" src="${esc(svUrl(la, lo, h))}" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
const canSV = () => !!SVKEY && navigator.onLine;
const readPano = u => { const q = new URL(u).searchParams, [a, b] = (q.get('viewpoint') || '').split(',').map(Number); return q.get('map_action') === 'pano' && a ? [a, b, +q.get('heading') || 0] : null; };
function openSV(la, lo, h, title, out) { const el = $('#sv'); el.innerHTML = `<div class="svbar"><b>${esc(title || 'Street View')}</b>${out ? `<a data-out="1" href="${esc(out)}" target="_blank" rel="noopener">Google Maps</a>` : ''}<button class="x" aria-label="Close">×</button></div>${frame(la, lo, h)}`; el.hidden = false; el.querySelector('.x').onclick = () => { el.hidden = true; el.innerHTML = ''; }; }
document.addEventListener('click', e => {
  const l = e.target.closest('a[href*="map_action=pano"]'); if (!l || l.dataset.out || !canSV()) return; const p = readPano(l.href); if (!p) return; e.preventDefault(); openSV(...p, 'Street View', l.href);
});
// The look-around on a route page, with a button for each spot Google is likely to have photographed.
// Google's cars don't drive trails, and a spot with nothing within reach shows a black panel. So on a path
// only the start (a lot or a street end) and the places where the route crosses a road get a button.
function svSpots(r) {
  if (!canSV()) return []; const T = r.cum.at(-1), hd = d => { const a = at(r, Math.max(0, Math.min(T - 30, d))), b = at(r, Math.min(T, Math.max(30, d + 30))); return Math.round((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360); };
  const mk = (d, w, x, y) => { const [la, lo] = ll(x, y); return [d, w, la.toFixed(6), lo.toFixed(6), hd(d)]; }, half = r.ob ? T / 2 + 30 : T;
  return [...spots(r).filter(([d], i) => !i || onStreet(r, d)).map(([d, w]) => mk(d, w, ...at(r, Math.max(0, Math.min(T - 30, d))))), ...r.xings.filter(z => z.d <= half && !onStreet(r, z.d)).map(z => mk(z.d, 'Crossing ' + z.name, z.x, z.y))]
    .sort((a, b) => a[0] - b[0]).filter((z, i, a) => !i || z[0] - a[i - 1][0] > 120).slice(0, 7);
}
function lookBox(r) {
  const L = svSpots(r); if (!L.length) return '';
  const first = L.find(z => onStreet(r, z[0])) || L[0]; return `<div id="look">${frame(first[2], first[3], first[4])}</div><div class="chips one" role="group" aria-label="Spots on the route">${L.map(z => `<button data-lk="${z.slice(2).join(',')}" data-d="0" aria-pressed="${z === first}">${(z[0] / MI).toFixed(1)} mi: ${esc(z[1])}</button>`).join('')}</div>`;
}
view.addEventListener('click', e => { const b = e.target.closest('[data-lk]'); if (!b) return; e.stopImmediatePropagation(); $('#look').innerHTML = frame(...b.dataset.lk.split(',')); b.parentNode.querySelectorAll('button').forEach(z => z.setAttribute('aria-pressed', z === b)); }, true);
