// Una copia de cada canción en el disco, con su nombre. Se escribe aparte y se cambia de una vez: si se va la luz, queda la anterior.
// La versión de antes pasa a «Versiones anteriores». Nunca se borra ni se pisa el archivo de otra canción.
const fs = require('fs').promises, path = require('path');
const nombre = (t) => String(t || '').normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90).replace(/[. ]+$/, '').replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, '$1_') || 'Sin título';
const hay = (f) => fs.access(f).then(() => true, () => false);
async function guardar(dir, id, titulo, datos, archivos) {
  await fs.mkdir(dir, { recursive: true }); const suyo = Object.hasOwn(archivos, id) ? path.basename(archivos[id]) : null, ajenos = new Set(Object.entries(archivos).filter(([k]) => k !== id).map(([, v]) => v.toLowerCase())), base = nombre(titulo);
  let f = base + '.s936', n = 2; while (f !== suyo && (ajenos.has(f.toLowerCase()) || await hay(path.join(dir, f)))) f = base + ' (' + n++ + ').s936';
  const a = path.join(dir, f), parte = a + '.parte', h = await fs.open(parte, 'w'); try { await h.writeFile(datos); await h.sync(); } finally { await h.close(); }
  const antes = suyo && path.join(dir, suyo); if (antes && await hay(antes)) { const v = path.join(dir, 'Versiones anteriores'); await fs.mkdir(v, { recursive: true }); await fs.rename(antes, path.join(v, suyo)); }
  await fs.rename(parte, a); return a;
}
module.exports = { nombre, guardar };
