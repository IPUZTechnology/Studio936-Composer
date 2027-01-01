// La puerta de Calíope (caliope/), la ayudante del estudio. Se baja sola cuando el estudio ya abrió, para no demorarlo.
(function () {
  'use strict';
  const V = '?v=1'; let loading = null;
  const load = () => loading || (loading = new Promise((ok, no) => {
    const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'caliope/caliope.css' + V; js.src = 'caliope/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css);
  }));
  window.Studio936Caliope = { open: () => load().then(() => window.Studio936CaliopeApp?.open()), load };
  const soon = () => (window.requestIdleCallback || ((f) => setTimeout(f, 1200)))(() => load().catch(() => {}), { timeout: 4000 });
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon);
})();
