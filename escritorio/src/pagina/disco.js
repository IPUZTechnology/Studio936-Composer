// Las sesiones largas de la Consola vistas desde la página: se mandan al disco segundo a segundo y se leen de ahí por pedazos, sin cargarlas completas.
// Lo usan libreria/src/mesa.js (grabar), libreria/src/Sesiones.jsx (la sección), js/suite-pro-library.js (tocarlas) y js/respaldo.js (subir la que la persona escoja).
(function (root) {
  'use strict';
  const E = root.Studio936Escritorio?.sesion; if (!E) return; const bien = async (p) => { const r = await p; if (r?.mal) throw Object.assign(new Error('disco'), { code: r.mal }); return r; }, url = (id, n) => '/_sesiones/' + id + (n === undefined ? '' : '/' + n);
  // Un archivo que no está en la memoria: size, type y slice(a, b).arrayBuffer(), como un File.
  const pedazo = (u, size, a = 0, b = size) => ({ size: Math.max(0, b - a), type: 'audio/wav', slice: (x = 0, y = b - a) => pedazo(u, size, Math.min(b, a + x), Math.min(b, a + y)),
    async arrayBuffer() { if (b <= a) return new ArrayBuffer(0); const r = await fetch(u, { headers: { range: 'bytes=' + a + '-' + (b - 1) }, cache: 'no-store' }); if (r.status !== 206) throw Object.assign(new Error('disco'), { code: 'no_esta' }); return r.arrayBuffer(); } });
  let estan = {};
  root.Studio936Disco = {
    empieza: () => bien(E.empieza()), escribe: (o) => bien(E.escribe(o)), termina: (id, titulo) => bien(E.termina({ id, titulo })), medias: async () => (await bien(E.medias())).lista,
    lugar: () => bien(E.lugar()), cambia: () => bien(E.cambia()), muestra: (id) => bien(E.muestra({ id })), renombra: (id, titulo) => bien(E.renombra({ id, titulo })), quita: (id) => bien(E.quita({ id })),
    async mira(ids) { estan = (await bien(E.estan({ ids }))).estan; return estan; }, url, esta: async (id) => (estan[id] = (await bien(E.estan({ ids: [id] }))).estan[id]) != null, falta: (id) => id in estan && estan[id] == null,
    blob: (disk) => pedazo(url(disk.id), disk.size), async aparte(id, n) { const u = url(id, n), r = await fetch(u, { headers: { range: 'bytes=0-0' } }); if (r.status !== 206) throw Object.assign(new Error('disco'), { code: 'no_esta' }); return pedazo(u, +r.headers.get('content-range').split('/')[1]); }
  };
  addEventListener('load', () => setTimeout(async () => { const l = await root.Studio936Disco.medias().catch(() => []); if (l.length) root.Studio936TrackRecorder?.say?.('Recuperamos una sesión que quedó a medias. Está en Librería, «Sesiones».'); }, 2500));
})(window);
