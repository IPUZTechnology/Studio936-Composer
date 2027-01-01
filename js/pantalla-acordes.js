// La puerta de la pantalla de acordes (acordes/): se abre al tocar un acorde del Chart. Se baja sola la primera vez.
(function () {
  'use strict';
  let loading = null; const V = '?v=4';
  const load = () => loading || (loading = new Promise((ok, no) => {
    const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'acordes/acordes.css' + V; js.src = 'acordes/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css);
  }));
  async function open(at) {
    const T = window.Studio936TrackRecorder; if (T?.isRecordingActive?.()) return T.say?.('Termina de grabar y después cambia el acorde.');
    try { await load(); window.Studio936AcordesApp.open(at); } catch (_) { T?.say?.('No pude abrir los acordes. Revisa el internet y prueba otra vez.'); }
  }
  // El mástil suelto para escribir melodía (js/teclado-guia.js).
  const mastil = (caja, o) => load().then(() => window.Studio936AcordesApp.mastil(caja, o));
  window.Studio936PantallaAcordes = { open, mastil };
})();
