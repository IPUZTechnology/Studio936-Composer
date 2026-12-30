// La puerta de la sala de producción (produccion/): mezclar y masterizar. Se baja solo cuando se abre.
(function () {
  'use strict';
  let loading = null; const V = '?v=1';
  const load = () => loading || (loading = new Promise((ok, no) => {
    const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'produccion/produccion.css' + V; js.src = 'produccion/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css);
  }));
  async function open() {
    const T = window.Studio936TrackRecorder; if (T?.isRecordingActive?.()) return T.say?.('Termina de grabar y después abre la sala de producción.');
    try { await load(); window.Studio936ProduccionApp.open(); } catch (_) { T?.say?.('No pude abrir la sala. Revisa el internet y prueba otra vez.'); }
  }
  window.Studio936Produccion = { open };
})();
