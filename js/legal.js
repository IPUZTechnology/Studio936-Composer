// La puerta de los términos y la privacidad (legal/). Se baja solo cuando se abre: Studio936Legal.open('terminos') o open('privacidad').
(function () {
  'use strict';
  let loading = null; const V = '?v=3';
  const load = () => loading || (loading = new Promise((ok, no) => {
    const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'legal/legal.css' + V; js.src = 'legal/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css);
  }));
  window.Studio936Legal = { async open(cual) { try { await load(); window.Studio936LegalApp.open(cual); return true; } catch (_) { return false; } } };
})();
