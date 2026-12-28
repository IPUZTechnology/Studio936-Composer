// Qué partes de la canción se ven. Un solo filtro para todo el estudio: Chart (bloques y lineal) y el editor de la canción.
// La estructura no se toca: solo se esconde lo que no se está trabajando. Se guarda por canción, y una parte nueva siempre se ve.
(function (root) {
  'use strict';
  const KEY = 's936_secciones_ocultas_v1';
  // Con todas a la vista, tocar una la deja sola; después, cada toque suma o quita. Si no queda ninguna, vuelven todas.
  function toggle(keys, hidden, key) {
    const off = keys.filter((k) => hidden.includes(k)); if (!off.length) return keys.length > 1 ? keys.filter((k) => k !== key) : [];
    const next = off.includes(key) ? off.filter((k) => k !== key) : off.concat(key); return next.length >= keys.length ? [] : next;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { toggle }; return; }

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; } }, song = () => String(root.Studio936AppBridge?.getTitle?.() || '');
  let paused = false;
  const hidden = () => { if (paused) return []; const all = read(); return all.song === song() && Array.isArray(all.keys) ? all.keys : []; };
  function set(keys) { try { localStorage.setItem(KEY, JSON.stringify({ song: song(), keys })); } catch (_) {} tell(); }
  const tell = () => root.dispatchEvent(new CustomEvent('studio936:secciones'));
  // De una lista [{ key }], las que se ven. Si todas están escondidas (cambió la canción), se ven todas.
  function pick(list) { const off = hidden(); if (!off.length) return list; const l = list.filter((p) => !off.includes(p.key)); return l.length ? l : list; }
  const some = (list) => pick(list).length < list.length;

  function styles() {
    if (document.getElementById('s936sc-css')) return; const s = document.createElement('style'); s.id = 's936sc-css'; s.textContent = `
.s936sc{display:flex;align-items:center;gap:6px;min-width:0;overflow-x:auto;scrollbar-width:none;padding:3px}
.s936sc::-webkit-scrollbar{display:none}
.s936sc button{display:flex;align-items:center;flex:0 0 auto;height:28px;padding:0 11px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:transparent;color:#a9bcb8;font:600 12px/1 Inter,system-ui,sans-serif;white-space:nowrap;cursor:pointer}
.s936sc button:hover{background:rgba(255,255,255,.09);color:#fff}
.s936sc button.is-on{border-color:rgba(0,255,204,.55);background:rgba(0,255,204,.14);color:#7dffe0}
.s936sc button:focus-visible{outline:2px solid #00ffcc;outline-offset:1px}
.s936sc.is-wrap{flex-wrap:wrap;overflow:visible}`;
    document.head.append(s);
  }
  // La fila para escoger: list = [{ key, label }], en el orden de la canción.
  function bar(list, wrap) {
    styles(); const box = document.createElement('div'); box.className = 's936sc' + (wrap ? ' is-wrap' : ''); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Partes de la canción a la vista');
    const off = some(list) ? hidden() : [], keys = list.map((p) => p.key), add = (text, title, on, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.title = title; b.className = on ? 'is-on' : ''; b.setAttribute('aria-pressed', String(on)); b.onclick = (e) => { e.stopPropagation(); fn(); }; box.append(b); };
    if (list.length < 2) return box; add('Todas', 'Ver toda la canción', !off.length, () => set([]));
    list.forEach((p) => { const on = off.length > 0 && !off.includes(p.key); add(p.label, !off.length ? 'Ver solo ' + p.label : (on ? 'Esconder ' : 'Ver también ') + p.label, on, () => set(toggle(keys, off, p.key))); });
    return box;
  }
  // Practicar tiene su propia manera de escoger: mientras está abierto, la canción está completa.
  function pause(on) { const was = hidden().length; paused = on; if (was || hidden().length) tell(); }
  root.Studio936Secciones = { pick, some, set, bar, pause, hidden };
})(typeof window !== 'undefined' ? window : globalThis);
