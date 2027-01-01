// Por dónde entra el sonido al grabar: el Flow 8, un cable o el micrófono del computador.
// Pregunta la primera vez y cuando la entrada elegida ya no está; después graba de una y dice por dónde.
(function (root) {
  'use strict';
  const KEY = 's936_entrada_v1', CLEAN = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }; // sin «limpiar»: el modo llamada daña el sonido de todo el equipo
  // Nombre corto y qué esperar de cada entrada, según lo que dice el equipo.
  function about(label) {
    const t = String(label || '').trim(), is = (r) => r.test(t);
    if (is(/ · Todas las entradas$/)) return { name: t.replace(/^.*flow ?8.*? · /i, 'Flow 8 · ').replace(/ las entradas$/, ''), text: 'Cada entrada en su canal, como lo dejaste en «Conectar»', order: 0, whole: true };
    if (is(/ · Entradas? \d+( y \d+)?$/)) return { name: t.replace(/^.*flow ?8.*? · /i, 'Flow 8 · '), text: / y /.test(t) ? 'Las dos juntas, en estéreo' : 'Solo lo que está conectado ahí', order: 0 }; // la aplicación de Windows y Mac las da por separado
    if (is(/flow ?8/i)) return { name: 'Flow 8', text: 'Por USB: lo que tengas conectado a la consola, con tus pedales', order: 0 };
    if (is(/stereo mix|mezcla est|what u hear|loopback|blackhole|cable output/i)) return { name: t, text: 'Lo que suena en el computador, no tu voz', order: 4 };
    if (is(/hands-?free|manos libres|bluetooth|airpods|buds/i)) return { name: t, text: 'Bluetooth: mientras grabas, tus audífonos pueden sonar a llamada', order: 3 };
    if (is(/usb|interface|focusrite|scarlett|behringer|line|línea/i)) return { name: t, text: 'Entrada por cable', order: 1 };
    return { name: t || 'Micrófono', text: 'Al aire: también recoge el cuarto y los parlantes', order: 2 };
  }
  // Las entradas de verdad, sin las repetidas que agrega Windows («Predeterminado», «Comunicaciones»).
  function choices(devices) {
    const all = devices.filter((d) => d.kind === 'audioinput' && d.deviceId), real = all.filter((d) => d.deviceId !== 'default' && d.deviceId !== 'communications');
    return (real.length ? real : all.slice(0, 1)).map((d) => ({ id: d.deviceId, label: d.label, group: d.groupId || '', ...about(d.label) })).sort((a, b) => a.order - b.order);
  }
  // La que se eligió antes. El navegador puede cambiarle el código; entonces se reconoce por el nombre.
  const find = (list, saved) => (saved && (list.find((d) => d.id === saved.id) || list.find((d) => d.label && d.label === saved.label))) || null;
  // A dónde va cada entrada al grabar en `lane`. null: todo junto, como siempre. [{ lane, side }]: una o las dos entradas, cada una en su canal.
  function split(g, lane) {
    const into = g?.in || [], at = into.indexOf(lane), kind = (x) => String(x || '').replace(/\d+$/, ''), used = into.map((l, side) => ({ lane: l, side })).filter((x) => x.lane); if (!used.length || into.includes('estereo')) return null;
    if (at >= 0) return used; if (used.length === 1) return [{ lane, side: used[0].side }]; const near = used.filter((x) => kind(x.lane) === kind(lane)); return near.length === 1 ? [{ lane, side: near[0].side }] : null;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { about, choices, find, split }; return; }

  const media = () => navigator.mediaDevices, stop = (s) => s && s.getTracks().forEach((t) => t.stop());
  const list = async () => { try { return choices(await media().enumerateDevices()); } catch (_) { return []; } };
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } };
  // Lo que se dejó puesto en «Conectar mi equipo» (conectar/): { name, id, label, in: [canal de la entrada 1, canal de la 2], pedal }.
  const GEAR = 's936_equipo_v1', gear = () => { try { return JSON.parse(localStorage.getItem(GEAR)); } catch (_) { return null; } };
  const hear = (id, two = gear()?.id === id && !!id) => media().getUserMedia({ audio: { ...CLEAN, ...(two ? { channelCount: { ideal: 2 } } : {}), ...(id ? { deviceId: { exact: id } } : {}) } });
  const keep = (d, more) => { try { localStorage.setItem(KEY, JSON.stringify({ id: d?.id || '', label: d?.label || '' })); if (more) localStorage.setItem(GEAR, JSON.stringify({ ...gear(), name: d.name, id: d.id, label: d.label, ...more })); } catch (_) {} asked = true; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, fn, cls) => { const b = el('button', cls || '', text); b.type = 'button'; b.onclick = fn; return b; };
  let asked = false, box = null;

  function styles() {
    if (document.getElementById('s936en-css')) return; const s = el('style'); s.id = 's936en-css'; s.textContent = `
.s936en{width:min(440px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:0;border:1px solid rgba(255,255,255,.16);border-radius:16px;background:#0e1416;color:#e8f4f2;font:500 14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.6)}
.s936en::backdrop{background:rgba(0,0,0,.45)}
.s936en-in,.s936en-list,.s936en-ear,.s936en-more{display:flex;flex-direction:column}
.s936en-in{gap:14px;padding:18px}.s936en-list{gap:8px}.s936en-ear{gap:7px}.s936en-more{gap:4px}
.s936en h2{margin:0;font-size:18px;line-height:1.25;color:#fff}
.s936en p{margin:0;color:#a9bcb8}.s936en p.is-bad{color:#ffb4a8}
.s936en label{display:flex;align-items:center;gap:12px;cursor:pointer}
.s936en-list label{padding:11px 14px;border-radius:11px;border:1px solid rgba(255,255,255,.14);background:#141c1f}
.s936en-list label:hover{background:#1b2629}.s936en-list label:has(:checked){border-color:#26e8e0;background:#12292b}
.s936en-list label:has(:focus-visible){outline:2px solid #26e8e0;outline-offset:2px}
.s936en input{flex:none;width:18px;height:18px;margin:0;accent-color:#26e8e0}
.s936en label>span{display:flex;flex-direction:column;min-width:0;overflow-wrap:anywhere}.s936en label b{color:#fff;font-size:15px}
.s936en-more label{min-height:40px}
.s936en-bar{display:flex;gap:3px;height:12px}.s936en-bar i{flex:1;border-radius:2px;background:rgba(255,255,255,.12)}
.s936en-bar i.on{background:#26e8e0}.s936en-bar i.on.hi{background:#ffc857}.s936en-bar i.on.max{background:#ff5148}
.s936en button{font:inherit;min-height:42px;padding:0 15px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#182023;color:#e8f4f2;cursor:pointer}
.s936en button:hover{background:#212b2f}.s936en button:focus-visible{outline:2px solid #26e8e0;outline-offset:2px}
.s936en button.rec{border-color:#d23730;background:#d23730;color:#fff;font-weight:700}.s936en button.rec:hover{background:#e6463e}.s936en button:disabled{opacity:.45;cursor:default}
.s936en-end{display:flex;justify-content:flex-end;gap:10px}`; document.head.append(s);
  }

  // La ventana. Devuelve la entrada ya abierta, o null si se cancela. what: { title, go, mute: {get, set} }.
  function ask(what) {
    styles(); if (box) box.close(); return new Promise((ok) => {
      const me = box = el('dialog', 's936en'), inn = el('div', 's936en-in'), rows = el('div', 's936en-list'), say = el('p'), bar = el('div', 's936en-bar'), ear = el('div', 's936en-ear'), more = el('div', 's936en-more'), end = el('div', 's936en-end'), cells = Array.from({ length: 24 }, () => el('i'));
      let stream = null, now = null, src = null, look = 0, turn = 0, out = null, all = [], top = 0, since = 0; const ctx = root.__studio936AudioCtx;
      me.setAttribute('aria-label', what.title); say.setAttribute('role', 'status'); rows.setAttribute('role', 'radiogroup'); rows.setAttribute('aria-label', what.title); bar.append(...cells); bar.setAttribute('aria-hidden', 'true'); ear.append(say, bar);
      const deaf = () => { cancelAnimationFrame(look); try { src?.disconnect(); } catch (_) {} src = null; cells.forEach((c) => { c.className = ''; }); };
      const go = button(what.go || '● Grabar', () => { const d = all.find((x) => x.id === now); keep(d); out = stream; me.close(); }, 'rec');
      const tell = (t, bad) => { if (say.textContent !== t) say.textContent = t; say.classList.toggle('is-bad', !!bad); };
      function meter() {
        if (!ctx) return; ctx.resume?.(); const a = ctx.createAnalyser(), x = new Float32Array(a.fftSize = 2048); src = ctx.createMediaStreamSource(stream); src.connect(a); top = 0; since = performance.now();
        const step = () => { a.getFloatTimeDomainData(x); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); top = Math.max(p, top * .94); const n = top < .001 ? 0 : Math.max(0, Math.min(24, Math.round((20 * Math.log10(top) + 54) / 54 * 24)));
          cells.forEach((c, i) => { c.className = i < n ? 'on' + (i > 21 ? ' max' : i > 17 ? ' hi' : '') : ''; }); if (n > 6) since = performance.now();
          tell(n > 22 ? 'Muy fuerte: baja un poco el volumen de entrada.' : n > 6 ? 'Te está oyendo bien.' : performance.now() - since > 5000 ? 'No oigo nada por aquí. Prueba otra entrada o sube el volumen.' : 'Canta o toca algo para ver si te oye.'); look = requestAnimationFrame(step); }; step();
      }
      async function use(id) {
        const mine = ++turn; deaf(); stop(stream); stream = null; now = id; go.disabled = true; tell('Abriendo la entrada…'); let s;
        try { s = await hear(id); } catch (e) { if (mine === turn && me.open) tell(e.name === 'NotAllowedError' ? 'El navegador no tiene permiso para usar el micrófono. Dáselo con el ícono al lado de la dirección y prueba otra vez.' : 'No pude abrir esa entrada. Revisa que esté conectada y que otro programa no la esté usando.', true); return; }
        if (mine !== turn || !me.open) { stop(s); return; } stream = s; const real = s.getAudioTracks()[0]?.getSettings?.().deviceId; if (real && real !== 'default') now = real; go.disabled = false; await draw(); if (mine === turn && me.open) meter();
      }
      async function draw() {
        all = await list(); const mine = gear()?.label, named = all.filter((d) => d.label && (!d.whole || d.label === mine)); rows.replaceChildren(); if (named.length && !all.some((d) => d.id === now)) { const t = stream?.getAudioTracks()[0], group = t?.getSettings?.().groupId; now = (all.find((d) => d.label === t?.label.replace(/^[^-]*- /, '')) || all.find((d) => group && d.group === group) || {}).id || now; }
        named.forEach((d) => { const l = el('label'), r = el('input'), t = el('span'); r.type = 'radio'; r.name = 's936en'; r.checked = d.id === now; r.onchange = () => use(d.id); t.append(el('b', '', d.name), el('span', '', d.text)); l.append(r, t); rows.append(l); });
        if (!named.some((d) => /^Flow 8/.test(d.name))) rows.append(el('p', '', '¿Falta el Flow 8? Conéctalo por USB y préndelo: aparece aquí solo.'));
      }
      const plugged = async () => { const had = now; await draw(); if (!all.some((d) => d.id === had) && all[0] && me.open) use(all[0].id); };
      if (what.mute) { const l = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = what.mute.get(); c.onchange = () => what.mute.set(c.checked); l.append(c, el('span', '', 'Callar los músicos mientras grabo')); more.append(l); }
      const lib = root.Studio936SuiteProStructure; if (what.mute && lib?.openLibraryConfig) { const has = localStorage.getItem('s936_library_dir_name'), b = button(has ? 'Copia en la carpeta «' + has + '»' : 'Guardar también una copia en una carpeta…', () => { me.close(); lib.openLibraryConfig({}); }); more.append(b); }
      end.append(button('Cancelar', () => me.close()), go); inn.append(el('h2', '', what.title), rows, ear); if (more.childElementCount) inn.append(more); inn.append(end); me.append(inn);
      me.addEventListener('keydown', (e) => e.stopPropagation()); media().addEventListener?.('devicechange', plugged);
      me.addEventListener('close', () => { turn++; deaf(); media().removeEventListener?.('devicechange', plugged); if (stream && stream !== out) stop(stream); me.remove(); if (box === me) box = null; ok(out); });
      document.body.append(me); me.showModal(); go.disabled = true; list().then((l) => { all = l; const s = find(l, saved()); use(s ? s.id : l.find((d) => d.label && d.order === 0 && !d.whole)?.id || ''); });
    });
  }
  // Para grabar: pregunta si hace falta y entrega el micrófono abierto. null: la persona canceló.
  // Una guardada sin código es la que el equipo use por defecto.
  async function open(what) {
    if (!media()?.getUserMedia) throw new Error('sin entrada'); const s = saved(), d = (asked || !!gear()) && (s && !s.id ? s : find(await list(), s)); if (!d) return ask(what || { title: '¿Por dónde entra el sonido?' });
    try { return await hear(d.id); } catch (_) { return ask(what || { title: '¿Por dónde entra el sonido?' }); }
  }
  const name = (stream) => about(stream?.getAudioTracks?.()[0]?.label.replace(/^(default|predeterminado|communications|comunicaciones) - /i, '')).name;
  root.Studio936Entrada = { open, ask, name, list, hear, keep, gear, saved, expect: (lane) => { const g = gear(); return g && saved()?.label === g.label ? split(g, lane) : null; }, plan: (stream, lane) => { const g = gear(); return g && g.name === name(stream) ? split(g, lane) : null; }, forget: () => { asked = false; } };
})(typeof window !== 'undefined' ? window : globalThis);
