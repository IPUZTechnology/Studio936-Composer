// La puerta de «Empezar una canción» (empezar/). Sale después del video, una vez por pestaña, y también desde la Librería y desde Componer.
// Aquí se arma y se abre la canción: primero se guarda la que está abierta, y la nueva entra a Composiciones antes de abrirse.
(function (root) {
  'use strict';
  const KEY = 'studio936_empezar', V = '?v=7'; // sin «s936_» al principio: una canción nueva borra lo que empieza así
  let loading = null, isOpen = false, back = null;
  const asks = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}').off !== true; } catch (_) { return true; } };
  const setAsks = (on) => { try { localStorage.setItem(KEY, JSON.stringify({ off: !on })); } catch (_) {} };
  const L = () => root.Studio936Library, B = () => root.Studio936AppBridge, T = () => root.Studio936TrackRecorder;
  const load = () => loading || (loading = new Promise((ok, no) => {
    const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = 'empezar/empezar.css' + V; js.src = 'empezar/app.js' + V; css.onload = () => document.head.append(js); js.onload = ok; css.onerror = js.onerror = () => { css.remove(); js.remove(); loading = null; no(new Error('red')); }; document.head.append(css);
  }));
  function close() { if (!isOpen) return; isOpen = false; root.Studio936EmpezarApp?.close(); if (back?.isConnected) back.focus({ preventScroll: true }); back = null; }
  // La última: la que está en el editor y, si no es de la Librería, la que se tocó de última. La canción de muestra no cuenta.
  function last() {
    const all = L()?.getCompositions?.() || [], id = L()?.getCurrentOpenCompositionId?.(), item = all.find((c) => c.id === id) || null, parts = (p) => ((p?.estructura?.parts?.length ? p.estructura.parts : p?.arrangement) || []).map((x) => [x.section, x.label || x.section, Math.max(1, Number(x.bars) || 4)]);
    if (!item && B() && !L()?.isSample?.()) { const p = B().getProjectSnapshot(); if (p) return { title: p.title || 'Sin nombre', parts: parts(p), item: null }; }
    if (item && B()) { const p = B().getProjectSnapshot(); return { title: p?.title || item.title || 'Sin nombre', parts: parts(p || item.project), item }; } // como está en el editor, aunque falte guardarla
    const x = all.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0))[0]; return x ? { title: x.title || 'Sin nombre', parts: parts(x.project), item: x } : null;
  }
  const leaveRooms = () => { root.Studio936KaraokeMp3?.close?.(); root.Studio936Practica?.close?.(); };
  const free = () => { if (T()?.isRecordingActive?.()) throw { says: 'Termina de grabar y después empieza otra canción.' }; };
  async function resume(x) {
    free(); if (x.item) { leaveRooms(); if (!await L().openComposition(x.item.id)) return; } else { leaveRooms(); L().close(); } close();
  }
  // La que está abierta se guarda sin preguntar. Falso si no se pudo guardar y la persona prefiere no seguir.
  async function make(build, o) {
    free(); quiet(); const title = o.title || 'Nueva canción', now = B().getProjectSnapshot() || {};
    if (!await L().beforeNewSong(title, true)) return false;
    const author = root.Studio936Identidad?.fresh?.() || L().getCurrentUser?.()?.name || '', project = build({ ...o, title, author, now }), made = await L().addFromFile({ title, author, genre: project.style, project, nueva: true });
    leaveRooms(); if (!await L().openComposition(made.id, true)) throw { says: 'Quedó guardada en Composiciones, pero no se pudo abrir. Ábrela desde ahí.' }; close(); return made;
  }
  // Antes de oír un ritmo se calla todo lo demás. Falso si se está grabando.
  function quiet() { if (T()?.isRecordingActive?.()) return false; L()?.hush?.(); L()?.motor?.studioQuiet?.(); }
  const S = {
    asks, setAsks, last, resume, quiet, leave: close, inLibrary: () => !!L()?.motor?.isOpen, start: (build, o) => make(build, o), blank: (build) => make(build, {}),
    async sing(build) { if (await make(build, { partes: [{ section: 'verse', label: 'Verso', bars: 8 }] })) root.Studio936Cantalo.open(); },
  };
  async function open(ver) {
    if (isOpen) return; if (T()?.isRecordingActive?.()) return T().say?.('Termina de grabar y después empieza otra canción.');
    isOpen = true; back = document.activeElement;
    try { await load(); if (isOpen) root.Studio936EmpezarApp.open(S, typeof ver === 'string' ? ver : ''); } catch (_) { isOpen = false; T()?.say?.('No pude abrir esta parte. Revisa el internet y prueba otra vez.'); }
  }
  root.Studio936Empezar = { open, close, isOpen: () => isOpen, asks };
  // Se baja mientras corre el video, para que el estudio no se vea en medio. Si falla, se entra al estudio como siempre.
  if (root.Studio936Bienvenida?.first && asks()) { isOpen = true; load().then(() => { if (isOpen) root.Studio936EmpezarApp.open(S); }).catch(() => { isOpen = false; }); }
})(window);
