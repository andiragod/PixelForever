// Rak game komunitas Pixel Cult. File dan catatannya disimpan di Vercel Blob (store PRIVATE).
// Butuh: Blob store yang tersambung ke project, dan env ADMIN_PASSWORD (minimal 12 karakter).
// Env UPLOADS=off menutup upload tanpa mengubah kode.
// Di deploy preview Vercel (branch selain main) semua file ditaruh di folder preview/ di Blob,
// jadi nyoba upload di link preview nggak nyentuh rak game yang live.
import { get, put, del, head, BlobPreconditionFailedError, BlobNotFoundError } from '@vercel/blob';
import { inflateRawSync } from 'node:zlib';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const P = process.env.VERCEL_ENV === 'preview' ? 'preview/' : '';
const DB = P + 'data.json', MAX = 4e6, MAX_WAIT = 100, MAX_ALL = 800e6, PER_IP = 5, PER_ALL = 40;
export const CATS = ['action', 'adventure', 'racing', 'puzzle', 'sport', 'simulation', 'rpg', 'other'];

const ready = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN) && (process.env.ADMIN_PASSWORD || '').length >= 12;
const open = () => ready() && process.env.UPLOADS !== 'off';
const json = (d, status = 200, cache = 'no-store') => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });
const fail = (code, status = 400) => json({ error: code }, status);
// jenis kesalahannya ikut dikirim supaya gampang dicari; isinya hanya masuk ke log Vercel
const broke = e => { console.error(e); return json({ error: 'server', kind: String(e?.constructor?.name || 'Error').slice(0, 60) }, 500) };
const sha = s => createHash('sha256').update(s).digest();
const clean = (s, n) => [...String(s ?? '').replace(/[\p{C}]+/gu, ' ').trim()].slice(0, n).join('');

// ---- pembatas sederhana, per server yang sedang hidup
const hits = new Map();
function allow(key, max, ms = 36e5) {
  const now = Date.now(), a = (hits.get(key) || []).filter(t => t > now - ms);
  if (hits.size > 5000) hits.clear();
  if (a.length >= max) { hits.set(key, a); return false }
  hits.set(key, [...a, now]); return true;
}
const ip = r => (r.headers.get('x-forwarded-for') || '?').split(',')[0].trim();
function admin(r) {
  const p = r.headers.get('x-admin');
  if (!ready() || !p) return false;
  const k = 'bad:' + ip(r), n = (hits.get(k) || []).filter(t => t > Date.now() - 9e5).length;
  if (n >= 10) return false;
  let given = ''; try { given = decodeURIComponent(p) } catch {}
  if (timingSafeEqual(sha(given), sha(process.env.ADMIN_PASSWORD))) return true;
  allow(k, 10, 9e5); return false;
}

// ---- catatan game: satu file, ditulis hanya kalau belum diubah orang lain
async function read(fresh) {
  const f = await get(DB, { access: 'private', useCache: !fresh });
  return f?.stream ? await new Response(f.stream).json() : { live: [], wait: [] };
}
async function edit(fn) {
  for (let i = 0; i < 5; i++) {
    // ETag diambil dari head(), sebelum isinya dibaca. ETag dari get() bisa berbentuk lemah (W/) dan selalu ditolak saat menulis.
    const etag = await head(DB).then(h => h.etag, e => { if (e instanceof BlobNotFoundError) return; throw e });
    const d = await read(true), out = fn(d);
    if (out?.error) return out;
    try {
      await put(DB, JSON.stringify(d), { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60, ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}) });
      return out;
    } catch (e) {
      // berubah di tengah jalan, atau file pertama baru saja dibuat orang lain: baca ulang
      if (!(e instanceof BlobPreconditionFailedError) && etag) throw e;
      if (i === 4) throw e;
    }
  }
}

// ---- isi JAR: dibaca langsung supaya hanya aplikasi Java ME yang diterima
export function inspect(b) {
  const files = new Map();
  let e = b.length - 22;
  while (e >= 0 && e > b.length - 65558 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0 || b.readUInt32LE(e) !== 0x06054b50) throw 0;
  for (let i = 0, n = b.readUInt16LE(e + 10), p = b.readUInt32LE(e + 16); i < n; i++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw 0;
    const l = b.readUInt16LE(p + 28);
    files.set(b.toString('utf8', p + 46, p + 46 + l).toLowerCase(), { m: b.readUInt16LE(p + 10), z: b.readUInt32LE(p + 20), at: b.readUInt32LE(p + 42) });
    p += 46 + l + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  const file = (name, max) => {
    const f = files.get(name.replace(/^\//, '').toLowerCase());
    if (!f) return null;
    const s = f.at + 30 + b.readUInt16LE(f.at + 26) + b.readUInt16LE(f.at + 28), raw = b.subarray(s, s + f.z);
    return f.m === 8 ? inflateRawSync(raw, { maxOutputLength: max }) : raw.length <= max ? raw : null;
  };
  const mf = file('META-INF/MANIFEST.MF', 65536)?.toString('utf8').replace(/\r?\n /g, '') || '';
  const v = k => mf.match(new RegExp('^' + k + ':[ \\t]*(.*?)[ \\t]*\\r?$', 'mi'))?.[1] || '';
  if (!v('MIDlet-1') || ![...files.keys()].some(k => k.endsWith('.class'))) throw 0;
  const one = v('MIDlet-1').split(',').map(s => s.trim());
  let icon = '';
  for (const n of [v('MIDlet-Icon'), one[1]]) {
    if (!n) continue;
    let p = null; try { p = file(n, 12000) } catch {}
    if (p?.length > 24 && p.readUInt32BE(0) === 0x89504e47 && p.readUInt32BE(16) <= 128 && p.readUInt32BE(20) <= 128) { icon = 'data:image/png;base64,' + p.toString('base64'); break }
  }
  return { name: clean(v('MIDlet-Name') || one[0], 60), by: clean(v('MIDlet-Vendor'), 60), icon };
}

const shown = ({ hash, ...g }) => g;

export async function GET(r) {
  const q = new URL(r.url, 'http://x').searchParams;
  if (!ready()) return json({ on: false, games: [] }, 200, 'public, max-age=0, s-maxage=60');
  try {
    if (q.has('all')) {
      if (!admin(r)) return fail('password', 401);
      const d = await read(true);
      return json({ wait: d.wait.map(shown), live: d.live.map(shown) });
    }
    if (q.has('jar')) {
      const id = q.get('jar'), boss = r.headers.has('x-admin') && admin(r), d = await read(boss);
      const g = d.live.find(x => x.id === id) || (boss && d.wait.find(x => x.id === id));
      const f = g && await get(`${P}jar/${g.id}.jar`, { access: 'private' });
      if (!f?.stream) return fail('missing', 404);
      const name = g.name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'game';
      return new Response(f.stream, { headers: { 'content-type': 'application/java-archive', 'content-disposition': `attachment; filename="${name}.jar"`, 'x-content-type-options': 'nosniff', 'cache-control': boss ? 'no-store' : 'public, max-age=0, s-maxage=3600' } });
    }
    const d = await read(false);
    return json({ on: open(), games: d.live.map(shown) }, 200, 'public, max-age=0, s-maxage=300');
  } catch (e) { return broke(e) }
}

export async function POST(r) {
  if (!open()) return fail('closed', 503);
  if (+r.headers.get('content-length') > MAX + 1e4) return fail('big', 413);
  const boss = admin(r);
  if (r.headers.has('x-admin') && !boss) return fail('password', 401);
  if (!boss && (!allow('up:' + ip(r), PER_IP) || !allow('up', PER_ALL))) return fail('slow', 429);
  let id;
  try {
    let f; try { f = await r.formData() } catch { return fail('file') }
    const file = f.get('jar');
    if (!file || typeof file === 'string') return fail('file');
    if (file.size > MAX) return fail('big', 413);
    if (f.get('ok') !== '1') return fail('rights');
    const b = Buffer.from(await file.arrayBuffer());
    let info; try { info = inspect(b) } catch { return fail('jar') }
    const hash = sha(b).toString('hex');
    const check = d => [...d.live, ...d.wait].some(x => x.hash === hash) ? { error: 'same' }
      : !boss && d.wait.length >= MAX_WAIT || [...d.live, ...d.wait].reduce((n, x) => n + x.size, b.length) > MAX_ALL ? { error: 'full' } : null;
    const no = check(await read(true));
    if (no) return fail(no.error, 409);
    const g = { id: randomBytes(9).toString('hex'), name: clean(f.get('name'), 60) || info.name || 'Java game', by: info.by, icon: info.icon, size: b.length,
      cat: CATS.includes(f.get('cat')) ? f.get('cat') : 'other', desc: clean(f.get('desc'), 500), from: clean(f.get('from'), 30), at: Date.now(), hash };
    await put(`${P}jar/${g.id}.jar`, b, { access: 'private', contentType: 'application/java-archive' });
    id = g.id;
    const out = await edit(d => { const n = check(d); if (n) return n; (boss ? d.live : d.wait).unshift(g) });
    if (out?.error) { await del(`${P}jar/${id}.jar`); return fail(out.error, 409) }
    return json({ ok: true, live: boss });
  } catch (e) {
    if (id) await del(`${P}jar/${id}.jar`).catch(() => {});
    return broke(e);
  }
}

export async function PATCH(r) {
  if (!admin(r)) return fail('password', 401);
  try {
    const { id, act } = await r.json();
    if (!['show', 'del'].includes(act)) return fail('act');
    const out = await edit(d => {
      const g = [...d.wait, ...d.live].find(x => x.id === id);
      if (!g) return { error: 'missing' };
      d.wait = d.wait.filter(x => x.id !== id); d.live = d.live.filter(x => x.id !== id);
      if (act === 'show') d.live.unshift(g);
    });
    if (out?.error) return fail(out.error, 404);
    if (act === 'del') await del(`${P}jar/${id}.jar`);
    return json({ ok: true });
  } catch (e) { return broke(e) }
}
