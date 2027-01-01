// La puerta de la guía de usuario (guia/). Se baja solo cuando se abre: con el botón de Ayuda, o con Studio936Guia.open('practica') en un tema.
(function () {
  'use strict';
  let loading = null; const V = '?v=18';
  const load = () => loading || (loading = new Promise((ok, no) => {
    const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'guia/guia.css' + V; js.src = 'guia/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css);
  }));
  async function open(tema) {
    const T = window.Studio936TrackRecorder, en = document.documentElement.lang === 'en'; if (T?.isRecordingActive?.()) return T.say?.(en ? 'Finish recording, then open the guide.' : 'Termina de grabar y después abre la guía.');
    try { await load(); window.Studio936GuiaApp.open(typeof tema === 'string' ? tema : undefined); } catch (_) { T?.say?.(en ? 'I could not open the guide. Check your internet and try again.' : 'No pude abrir la guía. Revisa el internet y prueba otra vez.'); }
  }
  window.Studio936Guia = { open };
})();
