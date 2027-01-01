// Bikin versi artifact Claude dari kode yang sama dengan situs live.
// Jalankan dari folder repo:  npm run artifact   (atau: node scripts/build-artifact.mjs)
// Hasilnya ada di folder dist-artifact/. Folder itu yang diupload ke artifact Claude,
// jangan pernah edit artifact-nya langsung, supaya artifact dan live tetap sama.
//
// Yang diubah dibanding situs live (cuma bagian yang nggak bisa jalan di dalam Claude):
// - manifest PWA dibuang, path "/" diganti jadi relatif
// - rak game komunitas kosong, upload nggak ngirim apa-apa, halaman admin mati
// - tombol Download buka file .jar di pixelcult.vercel.app (Claude nggak ngizinin download langsung)
// Kalau ada teks di index.html / games.html yang berubah dan polanya nggak ketemu,
// script ini berhenti dengan pesan error. Itu tandanya script ini perlu disesuaikan.

import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist-artifact');
const LIVE = 'https://pixelcult.vercel.app/';
const FREE = ['Laser-Mayhem', 'Cube-3D', 'Crates-3D', 'mobapp-game'];
const COPY = ['wipe.js', 'licences.txt', 'player-source.txt', 'icon-180.png', 'icon-512.png', 'phone-black.svg', ...FREE.map(j => `games/${j}.jar`)];

function rep(s, a, b, count) {
  const n = s.split(a).length - 1;
  if (n === 0 || (count !== undefined && n !== count)) throw new Error(`Pola ketemu ${n}x (harusnya ${count ?? '1+'}): ${a.slice(0, 80)}`);
  return s.split(a).join(b);
}
// ganti dari awal `start` sampai akhir `end` (end dicari setelah start)
function cut(s, start, end, b, endLine = false) {
  const a = s.indexOf(start);
  if (a < 0) throw new Error(`Pola nggak ketemu: ${start.slice(0, 80)}`);
  let e = s.indexOf(end, a);
  if (e < 0) throw new Error(`Pola nggak ketemu: ${end.slice(0, 80)}`);
  e = endLine ? s.indexOf('\n', e) : e + end.length;
  return s.slice(0, a) + b + s.slice(e);
}
const read = f => readFileSync(join(ROOT, f), 'utf8');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'games'), { recursive: true });

// ---- index.html
let s = read('index.html');
s = rep(s, '<link rel="manifest" href="/manifest.webmanifest">', '', 1);
s = rep(s, 'href="/icon-180.png"', 'href="icon-180.png"', 1);
for (const j of FREE)
  s = rep(s, `<a class="go" href="games/${j}.jar" download `, `<a class="go" href="${LIVE}games/${j}.jar" target="_blank" rel="noopener" `, 1);
writeFileSync(join(OUT, 'index.html'), s);

// ---- games.html
let g = read('games.html');
g = rep(g, 'href="/icon-180.png"', 'href="icon-180.png"', 1);
g = rep(g, '<a href="/" data-go', '<a href="index.html" data-go', 1);
g = rep(g, 'href="/#', 'href="index.html#');
g = rep(g, '<p id="shut" hidden data-t="Upload belum dibuka. Coba lagi nanti.">Uploads are not open yet. Try again later.</p>',
  '<p id="shut" hidden data-t="Ini versi Claude. Rak game komunitas dan upload cuma jalan di pixelcult.vercel.app.">This is the Claude version. The community shelf and uploads only work on pixelcult.vercel.app.</p>', 1);
g = cut(g, 'async function load(){', 'draw()}', "async function load(){more=[];gate(true);$('shut').hidden=false;draw()}", true);
g = cut(g, "$('form').onsubmit=async e=>{", "$('go').disabled=false};",
  "$('form').onsubmit=e=>{e.preventDefault();$('msg').textContent=W('Uploads only work on pixelcult.vercel.app. Nothing was sent.','Upload cuma jalan di pixelcult.vercel.app. Nggak ada yang terkirim.')};");
g = rep(g, "const door=()=>{const on=location.hash==='#admin';", 'const door=()=>{const on=false;', 1);
g = rep(g, `<a class="go" href="\${g.free?g.file:'/api/games?jar='+esc(g.id)}" download `,
  `<a class="go" href="\${g.free?'${LIVE}'+g.file:'${LIVE}api/games?jar='+esc(g.id)}" target="_blank" rel="noopener" `, 1);
writeFileSync(join(OUT, 'games.html'), g);

for (const f of COPY) copyFileSync(join(ROOT, f), join(OUT, f));
console.log(`Selesai: ${COPY.length + 2} file di dist-artifact/`);
