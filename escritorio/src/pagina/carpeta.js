// Cada vez que una canción se guarda en la Librería, queda también en el disco como proyecto «.s936», con sus grabaciones. Y se abre con doble clic.
(function (root) {
  'use strict';
  // La aplicación espera este aviso para dar por buena una versión recién puesta. Si falta una pieza, no se da, y vuelve la anterior.
  addEventListener('load', () => setTimeout(() => { if (['Studio936AppBridge', 'Studio936Library', 'Studio936TrackRecorder', 'Studio936Exportar', 'Studio936LibreriaApp'].every((k) => root[k])) root.Studio936Escritorio?.novedades.abrio(); }, 1200));
  const E = root.Studio936Escritorio, L = root.Studio936Library, X = root.Studio936Exportar; if (!E || !L || !X) return;
  let espera = 0, yendo = Promise.resolve(), ultimo = {}; const di = (t) => root.Studio936TrackRecorder?.say?.(t);
  async function copia() {
    const id = L.getCurrentOpenCompositionId(), c = id && L.getCompositions().find((x) => x.id === id); if (!c || ultimo[id] === c.updated) return; const cuando = c.updated;
    const r = await X.make('proyecto'); if (L.getCurrentOpenCompositionId() !== id) return; const d = await r.blob.arrayBuffer(), x = await E.carpeta.guarda({ id, titulo: c.title, datos: d });
    if (x.mal) di(x.mal === 'ENOSPC' ? 'La canción quedó en la Librería, pero no cabe en el disco.' : 'La canción quedó en la Librería, pero no pude copiarla en tu carpeta.'); else { ultimo[id] = cuando; di('También en tu disco: ' + x.carpeta + ' › ' + x.archivo); }
  }
  const pronto = () => { clearTimeout(espera); espera = setTimeout(() => { yendo = yendo.then(copia).catch((e) => console.warn('[Carpeta]', e)); }, 1500); };
  const guarda = L.saveOrUpdateCurrent; L.saveOrUpdateCurrent = function (...a) { const r = guarda.apply(this, a); pronto(); return r; };
  E.carpeta.abrir(async ({ nombre, datos }) => { try { const r = await X.read(new File([datos], nombre)); if (r.lost) di('Faltó el audio de ' + (r.lost === 1 ? 'una grabación' : r.lost + ' grabaciones') + '.'); L.openComposition(r.id); } catch (e) { console.warn('[Carpeta]', e); di('No pude abrir «' + nombre + '». No cambié nada.'); } });
  addEventListener('load', () => setTimeout(() => E.carpeta.lista(), 300));
})(window);
