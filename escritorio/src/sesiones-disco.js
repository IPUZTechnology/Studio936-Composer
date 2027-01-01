// Las sesiones largas de la Consola, escritas en el disco mientras suenan. Una sesión a medias vive en su propia carpeta de trabajo,
// y solo al terminar pasa a la carpeta que escogió la persona: así Google Drive u OneDrive no suben un archivo a medio hacer.
// Si el programa se cierra o se va la luz, lo escrito queda ahí y se ofrece al volver. Nada se borra sin que la persona lo pida.
const fs = require('fs').promises, path = require('path'), { nombre } = require('./carpeta-disco.js');
const TASA = 44100, CABEZA = 80, MARCO = 4, CADA = 5000; // CADA: cada cuánto se obliga al disco a guardar de verdad
const hay = (f) => fs.access(f).then(() => true, () => false), respira = () => new Promise((r) => setImmediate(r));
// Un WAV cuenta hasta 4 GB, unas 6 horas y media en estéreo. Más larga va en RF64: lo mismo, con la cuenta en 64 bits en el hueco que aquí se reserva.
function cabeza(bytes, chans = 2) {
  const b = Buffer.alloc(CABEZA), largo = bytes + CABEZA - 8 > 0xffffffff, paso = chans * 2; b.write(largo ? 'RF64' : 'RIFF', 0); b.writeUInt32LE(largo ? 0xffffffff : bytes + CABEZA - 8, 4); b.write('WAVE', 8); b.write(largo ? 'ds64' : 'JUNK', 12); b.writeUInt32LE(28, 16);
  if (largo) { b.writeBigUInt64LE(BigInt(bytes + CABEZA - 8), 20); b.writeBigUInt64LE(BigInt(bytes), 28); b.writeBigUInt64LE(BigInt(bytes / paso), 36); }
  b.write('fmt ', 48); b.writeUInt32LE(16, 52); b.writeUInt16LE(1, 56); b.writeUInt16LE(chans, 58); b.writeUInt32LE(TASA, 60); b.writeUInt32LE(TASA * paso, 64); b.writeUInt16LE(paso, 68); b.writeUInt16LE(16, 70); b.write('data', 72); b.writeUInt32LE(largo ? 0xffffffff : bytes, 76); return b;
}
async function sella(f, chans = 2) { const h = await fs.open(f, 'r+'); try { const paso = chans * 2, n = Math.max(0, Math.floor(((await h.stat()).size - CABEZA) / paso) * paso); await h.truncate(n + CABEZA); await h.write(cabeza(n, chans), 0, CABEZA, 0); await h.sync(); return n; } finally { await h.close(); } }
async function lee(h, b, en) { let n = 0; while (n < b.length) { const r = await h.read(b, n, b.length - n, en + n); if (!r.bytesRead) break; n += r.bytesRead; } b.fill(0, n); return n; }
// 400 alturas de 0 a 1, mirando un pedacito de cada tramo: no hace falta leer horas de sonido.
async function onda(f, bytes) { const h = await fs.open(f, 'r'), out = [], b = Buffer.alloc(8192); try { for (let i = 0; i < 400; i++) { let s = 0, c = 0; for (let k = 0; k < 3; k++) { const n = await lee(h, b, CABEZA + Math.floor((i + k / 3) / 400 * bytes / MARCO) * MARCO); for (let p = 0; p + 1 < n; p += 4) { const v = b.readInt16LE(p); s += v * v; c++; } } out.push(Math.sqrt(s / Math.max(1, c))); } } finally { await h.close(); } const top = Math.max(...out, 1); return out.map((v) => Math.round(v / top * 100) / 100); }
// La mezcla completa: la música más lo que entró por micrófono o cable, corrido a su sitio. Las mismas cuentas de «together» en libreria/src/mesa.js.
async function junta(dir, pistas, bytes) {
  const paso = TASA * 5 * MARCO, m = await fs.open(path.join(dir, 'musica.wav'), 'r'), v = await Promise.all(pistas.map((p) => fs.open(path.join(dir, p.pista + '.wav'), 'r'))), o = await fs.open(path.join(dir, 'mezcla.wav'), 'w'), solos = await Promise.all(pistas.map((p) => fs.open(path.join(dir, p.pista + '-sola.wav'), 'w')));
  try {
    for (const h of [o, ...solos]) await h.write(Buffer.alloc(CABEZA), 0, CABEZA, 0); const a = Buffer.alloc(paso), b = pistas.map(() => Buffer.alloc(paso));
    for (let en = 0; en < bytes; en += paso) {
      const n = Math.min(paso, bytes - en), x = new Int16Array(a.buffer, a.byteOffset, paso / 2), y = b.map((q) => new Int16Array(q.buffer, q.byteOffset, paso / 2)), solo = y.map(() => new Int16Array(n / MARCO)); await lee(m, a, CABEZA + en); await Promise.all(v.map((h, k) => lee(h, b[k], CABEZA + en + pistas[k].tarde * MARCO)));
      for (let i = 0; i < n / MARCO; i++) { let s = 0; y.forEach((q, k) => { solo[k][i] = q[2 * i]; s += q[2 * i + 1]; }); for (const c of [0, 1]) { const w = (x[2 * i + c] + s) / 32768, z = Math.abs(w); x[2 * i + c] = (z < .8 ? w : Math.sign(w) * (.8 + .2 * Math.tanh((z - .8) / .2))) * 32767; } }
      await o.write(a, 0, n, CABEZA + en); await Promise.all(solos.map((h, k) => h.write(Buffer.from(solo[k].buffer), 0, n / 2, CABEZA + en / 2))); await respira();
    }
  } finally { for (const h of [m, ...v, o, ...solos]) await h.close(); }
  await sella(path.join(dir, 'mezcla.wav')); for (const p of pistas) await sella(path.join(dir, p.pista + '-sola.wav'), 1);
}
async function lleva(de, a) { try { await fs.rename(de, a); } catch (e) { if (e.code !== 'EXDEV') throw e; const t = a + '.parte'; try { await fs.copyFile(de, t); const h = await fs.open(t, 'r+'); try { await h.sync(); } finally { await h.close(); } await fs.rename(t, a); } catch (x) { await fs.rm(t, { force: true }); throw x; } await fs.rm(de, { force: true }); } }
async function libreEn(dir, base, ext) { let n = 1, f; do { f = path.join(dir, base + (n > 1 ? ' (' + n + ')' : '') + ext); n++; } while (await hay(f)); return f; }

// trabajo: la carpeta de las que van a medias. carpeta(): la que escogió la persona.
function sesiones({ trabajo, carpeta }) {
  const vivas = new Map(), dirDe = (id) => { if (!/^[a-z0-9]{6,40}$/.test(id)) throw Object.assign(new Error('id'), { code: 'id' }); return path.join(trabajo, id); }, ficha = (d) => path.join(d, 'ficha.json');
  const anota = async (s) => { const t = ficha(s.dir) + '.parte'; await fs.writeFile(t, JSON.stringify(s.ficha)); await fs.rename(t, ficha(s.dir)); };
  const cierra = async (s) => { await s.cola.catch(() => {}); for (const h of Object.values(s.h)) { await h.sync().catch(() => {}); await h.close().catch(() => {}); } s.h = {}; };
  const abre = async (s, p) => { if (!s.h[p]) { s.h[p] = await fs.open(path.join(s.dir, p + '.wav'), 'w+'); await s.h[p].write(cabeza(0), 0, CABEZA, 0); } return s.h[p]; };
  return {
    async empieza() { const id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), dir = dirDe(id); await fs.mkdir(dir, { recursive: true }); const s = { id, dir, h: {}, cola: Promise.resolve(), firme: Date.now(), ficha: { id, desde: Date.now(), pistas: {} } }; await abre(s, 'musica'); await anota(s); vivas.set(id, s); return { id }; },
    // en: la muestra donde va. Lo que entró a mitad de la sesión queda en su lugar.
    escribe(id, { pista, en, datos, papel, tarde }) {
      const s = vivas.get(id); if (!s || !['musica', 'mic', 'ax'].includes(pista) || !(en >= 0)) return Promise.reject(Object.assign(new Error('sesion'), { code: 'sesion' }));
      const va = async () => { const h = await abre(s, pista), b = Buffer.from(datos); let n = 0; while (n < b.length) n += (await h.write(b, n, b.length - n, CABEZA + en * MARCO + n)).bytesWritten; if (pista !== 'musica') { const p = s.ficha.pistas; if (!p[pista] || p[pista].tarde !== tarde || p[pista].papel !== papel) { p[pista] = { papel: String(papel || 'voz').slice(0, 20), tarde: Math.max(0, Math.min(TASA, Math.round(tarde) || 0)) }; await anota(s); } } if (Date.now() - s.firme > CADA) { s.firme = Date.now(); for (const x of Object.values(s.h)) await x.datasync(); } };
      return (s.cola = s.cola.then(va));
    },
    async termina(id, titulo) {
      const s = vivas.get(id); if (s) { await cierra(s); vivas.delete(id); } const dir = dirDe(id), f = JSON.parse(await fs.readFile(ficha(dir), 'utf8')), musica = path.join(dir, 'musica.wav'), pistas = [];
      const bytes = await sella(musica); for (const k of ['mic', 'ax']) if (f.pistas[k] && await hay(path.join(dir, k + '.wav'))) { await sella(path.join(dir, k + '.wav')); pistas.push({ pista: k, ...f.pistas[k] }); }
      if (pistas.length) await junta(dir, pistas, bytes); const mezcla = pistas.length ? path.join(dir, 'mezcla.wav') : musica, dibujo = await onda(mezcla, bytes), base = nombre(titulo); let destino = carpeta(), fuera = '', a;
      const pasa = async () => { await fs.mkdir(destino, { recursive: true }); a = await libreEn(destino, base, '.wav'); await lleva(mezcla, a); };
      try { await pasa(); } catch (e) { fuera = e.code || 'carpeta'; destino = path.join(trabajo, '..', 'Sesiones guardadas'); await pasa(); } // la carpeta escogida no está o no cabe: queda en el equipo, y se dice
      let aparte = null; if (pistas.length) { const d = await libreEn(destino, path.basename(a, '.wav') + ' (por separado)', ''); await fs.mkdir(d, { recursive: true }); aparte = { dir: d, pistas: [] }; const veces = {}; for (const [de, papel] of [['musica.wav', 'musica'], ...pistas.map((p) => [p.pista + '-sola.wav', p.papel])]) { const n = { musica: 'Música', voz: 'Voz', guitarra: 'Guitarra', teclas: 'Teclado' }[papel] || nombre(papel), x = path.join(d, n + (veces[n] ? ' ' + (veces[n] + 1) : '') + '.wav'); veces[n] = (veces[n] || 0) + 1; await lleva(path.join(dir, de), x); aparte.pistas.push({ papel, archivo: path.basename(x) }); } }
      await fs.rm(dir, { recursive: true, force: true }); return { id, path: a, size: bytes + CABEZA, dur: bytes / MARCO / TASA, desde: f.desde, onda: dibujo, aparte, fuera };
    },
    // Las que quedaron a medias la vez pasada, ya con su cabeza en regla para poderlas oír.
    async medias() { const out = []; for (const id of await fs.readdir(trabajo).catch(() => [])) { if (vivas.has(id)) continue; try { const dir = dirDe(id), f = JSON.parse(await fs.readFile(ficha(dir), 'utf8')), n = await sella(path.join(dir, 'musica.wav')); if (n < TASA * MARCO) continue; out.push({ id, desde: f.desde, dur: n / MARCO / TASA }); } catch (_) {} } return out.sort((a, b) => b.desde - a.desde); },
    media: (id) => path.join(dirDe(id), 'musica.wav'), viva: () => vivas.size > 0,
    async suelta() { for (const s of vivas.values()) await cierra(s); vivas.clear(); },
    async renombra(f, titulo) { const base = nombre(titulo); if (path.basename(f, '.wav') === base) return f; const a = await libreEn(path.dirname(f), base, '.wav'); await fs.rename(f, a); return a; }
  };
}
module.exports = { sesiones, cabeza, CABEZA, TASA };
