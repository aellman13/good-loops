// ---- website only: small shared pieces for the look in controls.css
const BI = { back: 'M15 5l-7 7 7 7', gps: 'M12 5.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22', save: 'M7 4h10v16l-5-4-5 4z', tree: 'M12 3l6 9h-3l4 6H5l4-6H6zM12 18v3', watch: 'M12 7a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M12 10.5v3.5M9.5 3.5h5M18 7l1.3-1.3', find: 'M10.5 4.5a6 6 0 1 0 0 12a6 6 0 0 0 0-12M15 15l5 5', trip: 'M5 8.5h14v11H5zM9 8.5V5h6v3.5', link: 'M12 15V4M8 7.5L12 3.5l4 4M6 12v8h12v-8', swap: 'M4 8.5h15M15.5 5L19 8.5L15.5 12M20 15.5H5M8.5 12L5 15.5L8.5 19', bin: 'M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13', map: 'M4 6.5l5-2l6 2l5-2v13l-5 2l-6-2l-5 2zM9 4.5v13M15 6.5v13', tune: 'M4 8h8M17.5 8H20M4 16h2.5M12 16h8M14.7 5.3a2.7 2.7 0 1 0 0 5.4a2.7 2.7 0 0 0 0-5.4M9.2 13.3a2.7 2.7 0 1 0 0 5.4a2.7 2.7 0 0 0 0-5.4', down: 'M6 9l6 6 6-6', edit: 'M4 20l1-4L16 5l3 3L8 19z' };
const bi = n => `<svg class="bi" viewBox="0 0 24 24" aria-hidden="true"><path d="${BI[n]}"/></svg>`;
// the colored part of a slider follows the thumb
const fillBar = e => e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min));
document.addEventListener('input', e => { if (e.target.type === 'range') fillBar(e.target); });
document.addEventListener('touchstart', () => {}, { passive: true }); // iPhones only show the pressed look on pages that listen for touches
// one row of the plan list: the word, the value, and the phone's own picker over the whole row
const pickRow = (word, val, id, say, L) => `<div class="pick"><span>${word}</span><span class="gv"><b>${val}</b>${bi('down')}</span><select id="${id}" aria-label="${say}">${L.map(([v, t, on]) => `<option value="${esc(String(v))}" ${on ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
