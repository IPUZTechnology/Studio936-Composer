// La puerta de la Caja de ritmos (caja/): el segundo modo del panel de Batería. Se baja solo cuando se abre.
(function () {
  'use strict';
  let loading = null; const V = '?v=10';
  const load = () => loading || (loading = new Promise((ok, no) => {
    const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'caja/caja.css' + V; js.src = 'caja/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css);
  }));
  // o: { key (parte), take (una batería de la caja ya puesta, para seguirla) }. Devuelve si abrió.
  async function open(o) { try { await load(); await window.Studio936CajaApp.open(o); return true; } catch (e) { console.warn('[Caja]', e); return false; } }
  window.Studio936Caja = { open, load };
})();
