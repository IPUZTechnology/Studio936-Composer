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

  const COLORS = { intro: '#5DCAA5', verse: '#AFA9EC', verso: '#AFA9EC', prechorus: '#E8C468', chorus: '#F0997B', coro: '#F0997B', bridge: '#7BC3E8', interlude: '#6FD3E0', solo: '#F28FB1', outro: '#C99CE0', final: '#C99CE0', instrumental: '#7BC3E8' }, PARTS = ['#AFA9EC', '#F0997B', '#E8C468', '#F28FB1', '#6FD3E0', '#9BD17A'];
  // «verse2» es un verso: el color va por el tipo de parte.
  const color = (...ids) => { for (const id of ids) { const k = String(id || '').toLowerCase().replace(/[\d_-].*$/, ''); if (COLORS[k]) return COLORS[k]; if (k === 'parte') return PARTS[((parseInt(String(id).slice(5), 10) || 1) - 1) % PARTS.length]; } return '#8FB3AC'; };

  function styles() {
    if (document.getElementById('s936sc-css')) return; const s = document.createElement('style'); s.id = 's936sc-css'; s.textContent = `
.s936sc{display:flex;align-items:center;gap:5px;min-width:0;flex:0 1 auto;overflow-x:auto;scrollbar-width:none;padding:3px}
.s936sc::-webkit-scrollbar{display:none}
.s936sc.is-wrap{flex-wrap:wrap;overflow:visible}
.s936sc.is-map{flex:1 1 auto;gap:6px}.s936sc.is-map .s936sc-chip{flex:1 0 auto;height:46px;min-width:86px}.s936sc.is-map .s936sc-all{height:46px}
.s936sc.is-map .s936sc-chip::before{content:'';position:absolute;inset:0 auto 0 0;width:calc(var(--p,0)*100%);background:color-mix(in srgb,var(--c) 30%,transparent);pointer-events:none}
.s936sc.is-map .is-pick{background:color-mix(in srgb,var(--c) 34%,transparent);box-shadow:inset 0 0 0 1.5px var(--c)}.s936sc.is-map .is-now{opacity:1;box-shadow:inset 0 0 0 1.5px var(--c)}
.s936sc-chip{--c:#8fb3ac;position:relative;display:flex;align-items:stretch;flex:0 0 auto;height:40px;min-width:var(--w,60px);border-radius:10px;overflow:hidden;background:color-mix(in srgb,var(--c) 17%,transparent);transition:background .15s,opacity .15s}
.s936sc-chip::after{content:'';position:absolute;left:0;right:0;bottom:0;height:3px;background:var(--c);pointer-events:none}
.s936sc-chip:hover{background:color-mix(in srgb,var(--c) 32%,transparent)}
.s936sc-chip.is-off{background:rgba(255,255,255,.04);opacity:.62}.s936sc-chip.is-off::after{opacity:.35}.s936sc-chip.is-off:hover{opacity:1;background:color-mix(in srgb,var(--c) 18%,transparent)}
.s936sc-chip.is-drag{opacity:.35}
.s936sc button{border:0;background:none;color:inherit;font:inherit;cursor:pointer}
.s936sc-main{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:3px;flex:1;padding:0 12px 3px!important;color:color-mix(in srgb,var(--c) 45%,#fff)!important;white-space:nowrap;text-align:left}
.s936sc-main b{font:650 13px/1 Inter,system-ui,sans-serif;letter-spacing:.1px}.s936sc-main small{font:500 10.5px/1 Inter,system-ui,sans-serif;opacity:.72}
.s936sc-more{display:none;align-items:center;justify-content:center;width:26px;padding:0 0 3px!important;color:color-mix(in srgb,var(--c) 45%,#fff)!important;font:700 15px/1 system-ui!important}
.s936sc-chip:hover .s936sc-more,.s936sc-chip:focus-within .s936sc-more,.s936sc-chip.is-only .s936sc-more{display:flex}
.s936sc-chip:hover .s936sc-main,.s936sc-chip:focus-within .s936sc-main,.s936sc-chip.is-only .s936sc-main{padding-right:2px!important}
.s936sc-chip:not(.can-manage) .s936sc-main{padding-right:12px!important}
.s936sc-all,.s936sc-add{flex:0 0 auto;height:40px;border-radius:10px!important;font:650 13px/1 Inter,system-ui,sans-serif!important;color:#a9bcb8!important}
.s936sc-all{padding:0 13px!important;margin-right:3px}.s936sc-all:hover,.s936sc-add:hover{background:rgba(255,255,255,.08)!important;color:#fff!important}
.s936sc-all[aria-pressed=true]{color:#7dffe0!important;background:rgba(0,255,204,.12)!important}
.s936sc-add{display:flex;align-items:center;justify-content:center;width:40px;font-size:20px!important;border:1px dashed rgba(255,255,255,.22)!important}
.s936sc button:focus-visible{outline:2px solid #00ffcc;outline-offset:-2px}
.s936sc-pop{position:fixed;z-index:100001;display:flex;flex-direction:column;gap:2px;min-width:190px;padding:7px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:#11171a;box-shadow:0 14px 40px rgba(0,0,0,.45);color:#e8f4f2;font:500 14px/1.2 Inter,system-ui,sans-serif}
.s936sc-pop>button{min-height:40px;padding:0 12px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.s936sc-pop>button:hover,.s936sc-pop>button:focus-visible{background:rgba(255,255,255,.08);outline:none}.s936sc-pop>button:disabled{opacity:.35;cursor:default;background:none}
.s936sc-pop>button.is-del{color:#ff9d9d}
.s936sc-form{gap:10px;width:250px;padding:14px}
.s936sc-form label{display:flex;flex-direction:column;gap:5px;font-size:12px;color:#a9bcb8}
.s936sc-form :is(input,select){height:38px;min-width:0;padding:0 10px;border-radius:8px;border:1px solid rgba(255,255,255,.16);background:#0b1013;color:#fff;font:500 14px/1 Inter,system-ui,sans-serif}
.s936sc-form>button.is-go{min-height:42px;text-align:center;background:#00ffcc;color:#04211b;font-weight:700}.s936sc-form>button.is-go:hover{background:#5affdf}`;
    document.head.append(s);
  }

  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (tag === 'button') e.type = 'button'; if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  let pop = null;
  const away = (e) => { if (pop && !pop.contains(e.target)) close(); };
  function close() { pop?.remove(); pop = null; document.removeEventListener('pointerdown', away, true); }
  function show(el, at) {
    close(); pop = el; document.body.append(el); const r = at.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8)) + 'px'; el.style.top = Math.min(r.bottom + 6, innerHeight - el.offsetHeight - 8) + 'px';
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); at.focus?.(); } });
    setTimeout(() => document.addEventListener('pointerdown', away, true), 0); el.querySelector('button:not(:disabled),select')?.focus();
  }
  // Ordenar, agregar y quitar los hace la estructura de la canción, la misma de siempre; si todavía no se ha abierto, se prepara.
  let ready = false;
  function ask(name, detail) {
    if (!ready) { ready = true; if (!document.querySelector('#s936SuitePro .s936-cmp-shell')) { const c = document.createElement('div'); try { root.Studio936SuiteProStructure?.render({ container: c }); } catch (_) {} } }
    root.dispatchEvent(new CustomEvent('studio936:' + name + '-section' + (name === 'reorder' ? 's' : '') + '-request', { detail })); setTimeout(tell, 60);
  }
  const order = (list) => ask('reorder', { orderedKeys: list.map((p) => p.key), orderedSections: list.map((p) => p.section) });
  function menu(list, i, at) {
    const p = list[i], box = mk('div', 's936sc-pop'); box.setAttribute('role', 'menu'); box.setAttribute('aria-label', p.label);
    const add = (text, fn, off, cls) => { const b = mk('button', cls || '', text); b.setAttribute('role', 'menuitem'); b.disabled = !!off; b.onclick = () => { close(); fn(); }; box.append(b); };
    const move = (to) => { const l = list.slice(); l.splice(to, 0, l.splice(i, 1)[0]); order(l); };
    add('Editar letra y compases', () => root.Studio936Pentagram?.openBigEditor(p.key, p.bars, p.label)); add('Mover antes', () => move(i - 1), i === 0); add('Mover después', () => move(i + 1), i === list.length - 1);
    add('Quitar de la canción', () => ask('delete', { section: p.section, key: p.key }), false, 'is-del'); show(box, at);
  }
  const TYPES = [['verse', 'Verso'], ['chorus', 'Coro'], ['prechorus', 'Pre-coro'], ['bridge', 'Puente'], ['intro', 'Intro'], ['interlude', 'Interludio'], ['solo', 'Solo'], ['outro', 'Outro'], ['custom', 'Otra']];
  function create(at) {
    const f = mk('div', 's936sc-pop s936sc-form'); f.setAttribute('role', 'dialog'); f.setAttribute('aria-label', 'Agregar una parte');
    const field = (text, el) => { el.setAttribute('aria-label', text); const l = mk('label', '', text); l.append(el); f.append(l); return el; };
    const type = field('Parte', mk('select')); TYPES.forEach(([v, t]) => type.append(new Option(t, v))); const name = field('Nombre', mk('input')); name.placeholder = 'Opcional: Coro final'; name.maxLength = 40; const bars = field('Compases', mk('input')); bars.type = 'number'; bars.min = 1; bars.max = 64; bars.value = 8;
    const go = mk('button', 'is-go', 'Agregar'); go.onclick = () => { const n = Math.max(1, Math.min(64, Math.round(Number(bars.value)) || 8)); close(); ask('create', { type: type.value, name: name.value.trim(), bars: n }); }; f.append(go);
    f.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && e.target !== go) { e.preventDefault(); go.click(); } }); show(f, at);
  }

  // La canción de un vistazo: cada parte con su color y su largo. list = [{ key, section, label, bars }], en orden.
  // Tocar filtra. Con manage: clic derecho, mantener presionado o «⋮» para editar, mover y quitar; arrastrar para ordenar; «+» para agregar.
  function bar(list, { wrap, manage } = {}) {
    styles(); const box = mk('div', 's936sc' + (wrap ? ' is-wrap' : '')); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Partes de la canción');
    const off = some(list) ? hidden() : [], keys = list.map((p) => p.key), left = keys.length - keys.filter((k) => off.includes(k)).length; let from = -1;
    if (list.length > 1) { const all = mk('button', 's936sc-all', 'Todas'); all.title = 'Ver toda la canción'; all.setAttribute('aria-pressed', String(!off.length)); all.onclick = () => set([]); box.append(all); }
    list.forEach((p, i) => {
      const on = !off.includes(p.key), bars = Math.max(1, Number(p.bars) || 4), chip = mk('div', 's936sc-chip' + (on ? '' : ' is-off') + (manage ? ' can-manage' : '') + (on && left === 1 ? ' is-only' : '')), b = mk('button', 's936sc-main');
      chip.style.setProperty('--c', color(p.section, p.type)); chip.style.setProperty('--w', 62 + Math.min(16, bars) * 5 + 'px'); chip.dataset.key = p.key;
      b.append(mk('b', '', p.label), mk('small', '', bars + (bars === 1 ? ' compás' : ' compases'))); b.setAttribute('aria-label', p.label); b.setAttribute('aria-pressed', String(on && off.length > 0)); b.title = !off.length ? 'Ver solo ' + p.label : (on ? 'Esconder ' : 'Ver también ') + p.label;
      let held = 0, hold = 0; b.onclick = (e) => { e.stopPropagation(); if (Date.now() - held < 700) return; set(toggle(keys, off, p.key)); }; chip.append(b);
      if (manage) {
        const more = mk('button', 's936sc-more', '⋮'); more.title = 'Editar, mover o quitar ' + p.label; more.setAttribute('aria-label', 'Opciones de ' + p.label); more.onclick = (e) => { e.stopPropagation(); menu(list, i, chip); }; chip.append(more);
        chip.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); clearTimeout(hold); held = Date.now(); menu(list, i, chip); };
        chip.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; hold = setTimeout(() => { held = Date.now(); menu(list, i, chip); }, 500); }); ['pointerup', 'pointercancel', 'pointermove'].forEach((n) => chip.addEventListener(n, (e) => { if (n !== 'pointermove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 4) clearTimeout(hold); }));
        chip.draggable = true; chip.ondragstart = (e) => { from = i; chip.classList.add('is-drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.label); };
        chip.ondragover = (e) => { if (from < 0) return; e.preventDefault(); const me = box.querySelector('.is-drag'), r = chip.getBoundingClientRect(); if (me !== chip) box.insertBefore(me, e.clientX > r.left + r.width / 2 ? chip.nextSibling : chip); };
      }
      box.append(chip);
    });
    if (manage) {
      box.addEventListener('dragover', (e) => { if (from >= 0) e.preventDefault(); }); let done = false; box.addEventListener('drop', (e) => { e.preventDefault(); done = true; });
      box.addEventListener('dragend', () => { const now = [...box.querySelectorAll('.s936sc-chip')].map((c) => c.dataset.key); from = -1; if (done && now.join() !== keys.join()) order(now.map((k) => list.find((p) => p.key === k))); else if (!done) tell(); else box.querySelector('.is-drag')?.classList.remove('is-drag'); });
      const plus = mk('button', 's936sc-add', '+'); plus.title = 'Agregar una parte'; plus.setAttribute('aria-label', 'Agregar una parte'); plus.onclick = (e) => { e.stopPropagation(); create(plus); }; box.append(plus);
    }
    return box;
  }
  // La misma fila de partes, para escoger UNA (o toda la canción): ocupa el ancho según los compases, como un mapa de la canción.
  function choose(list, now, pick) {
    styles(); const box = mk('div', 's936sc is-map'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Qué parte practicar');
    const all = mk('button', 's936sc-all', 'Toda la canción'); all.setAttribute('aria-pressed', String(!now)); all.onclick = () => pick(''); box.append(all);
    list.forEach((p) => {
      const bars = Math.max(1, Number(p.bars) || 4), chip = mk('div', 's936sc-chip' + (now && now !== p.key ? ' is-off' : '') + (now === p.key ? ' is-pick' : '')), b = mk('button', 's936sc-main');
      chip.style.setProperty('--c', color(p.section, p.type, p.key)); chip.style.flexGrow = Math.min(16, bars); chip.dataset.key = p.key; b.append(mk('b', '', p.label), mk('small', '', bars + (bars === 1 ? ' compás' : ' compases')));
      b.setAttribute('aria-label', p.label); b.setAttribute('aria-pressed', String(now === p.key)); b.title = 'Practicar ' + p.label; b.onclick = () => pick(p.key); chip.append(b); box.append(chip);
    });
    return box;
  }
  // Practicar tiene su propia manera de escoger: mientras está abierto, la canción está completa.
  function pause(on) { const was = hidden().length; paused = on; if (was || hidden().length) tell(); }
  root.Studio936Secciones = { pick, some, set, bar, choose, pause, hidden, color };
})(typeof window !== 'undefined' ? window : globalThis);
