// Un GitHub de mentira en este equipo, para probar las actualizaciones: una rama, sus archivos y un instalador. Puede cortar o dañar lo que entrega.
const http = require('http'), A = require('../src/arreglos.js');
async function finge() {
  let p = null, cortes = {}, danos = new Set(); const bajados = [], g = { tiene: true, rangos: [], pedidos: 0 }; const s = http.createServer((q, r) => {
    g.pedidos++; const u = decodeURIComponent(q.url), da = (d, nombre) => {
      if (danos.has(nombre)) { d = Buffer.from(d); d[0] ^= 1; } const m = /^bytes=(\d+)-$/.exec(q.headers.range || ''), a = m ? +m[1] : 0; if (m) g.rangos.push(nombre); r.writeHead(m ? 206 : 200, { 'content-length': d.length - a });
      if (cortes[nombre] > 0) { cortes[nombre]--; return r.write(d.subarray(a, a + (d.length - a >> 1)), () => setTimeout(() => r.destroy(), 60)); } r.end(d.subarray(a)); }, json = (x) => da(Buffer.from(JSON.stringify(x)), 'json');
    if (u === '/rama') return json({ commit: { sha: p.sha, commit: { committer: { date: p.fecha } } } }); if (u.startsWith('/compara/')) return json({ status: g.tiene ? 'ahead' : 'diverged' }); if (u.startsWith('/arbol/')) return json({ truncated: false, tree: Object.entries(p.archivos).map(([f, d]) => ({ path: f, type: 'blob', sha: A.huella(d), size: d.length })) });
    const m = /^\/archivo\/(\w{40})\/(.+)$/.exec(u); if (m && p.archivos[m[2]]) { bajados.push(m[1] + ' ' + m[2]); return da(p.archivos[m[2]], m[2]); } const x = p.casco[u.split('/').pop()]; if (u.startsWith('/casco/') && x) return da(x, 'casco'); r.writeHead(404).end();
  }); await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); const en = 'http://127.0.0.1:' + s.address().port;
  return Object.assign(g, { en, desde: { rama: en + '/rama', compara: en + '/compara/', arbol: en + '/arbol/', archivo: en + '/archivo/', casco: en + '/casco/' }, publica: (sha, fecha, archivos, casco = {}) => { p = { sha, fecha, archivos: Object.fromEntries(Object.entries(archivos).map(([f, d]) => [f, Buffer.from(d)])), casco }; }, corta: (f, n) => { cortes[f] = n; g.rangos.length = 0; }, dana: (f, si) => danos[si ? 'add' : 'delete'](f), bajados: (c) => bajados.filter((x) => x.startsWith(c)).map((x) => x.slice(41)), cierra: () => { s.closeAllConnections(); s.close(); } });
}
module.exports = { finge };
