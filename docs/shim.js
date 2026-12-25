// Website stand-in for the file download the app used inside Claude, plus offline support.
(() => {
  const save = async ({ filename, data }) => {
    const f = new File([data], filename, { type: /gpx$/.test(filename) ? 'application/gpx+xml' : 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  window.claude = { use: async n => n === 'downloads' ? { save } : null };
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
