// Transisi piksel antarhalaman. Tautan dengan data-go menutup layar dulu, lalu halaman tujuan membukanya lagi.
{
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, KEY = 'pf-wipe';
const flag = v => { try { if (v === undefined) { const x = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); return x } sessionStorage.setItem(KEY, v) } catch {} };
let cv = null;
const sheet = () => { cv?.remove(); cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:40'; cv.width = innerWidth; cv.height = innerHeight; document.body.append(cv); return cv.getContext('2d') };
function run(x, open, done) {
  const s = Math.max(26, Math.round(Math.max(cv.width, cv.height) / 22)), C = Math.ceil(cv.width / s), n = C * Math.ceil(cv.height / s), o = [...Array(n).keys()];
  for (let i = n; i--;) { const j = Math.random() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]] }
  let t0 = 0, k = 0;
  requestAnimationFrame(function f(t) {
    t0 ||= t;
    for (const to = Math.min(n, Math.ceil((t - t0 + 1) / 300 * n)); k < to; k++) {
      const a = o[k] % C * s, b = (o[k] / C | 0) * s;
      if (open) x.clearRect(a, b, s, s); else { const q = Math.random(); x.fillStyle = q < .82 ? '#ffe14d' : q < .92 ? '#000' : '#fff'; x.fillRect(a, b, s, s) }
    }
    k < n ? requestAnimationFrame(f) : done();
  });
}
const gone = () => { cv?.remove(); cv = null };
if (flag() && !calm) {
  const x = sheet(); x.fillStyle = '#ffe14d'; x.fillRect(0, 0, cv.width, cv.height);
  const go = () => setTimeout(() => cv && run(x, true, gone), 70);
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', go) : go();
}
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[data-go]');
  if (!a || calm || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); if (cv) return;
  run(sheet(), false, () => { flag('1'); location.href = a.href });
});
// tombol Back bisa menghidupkan lagi halaman yang tadi tertutup
addEventListener('pageshow', e => { if (e.persisted) { flag(); gone() } });
}
