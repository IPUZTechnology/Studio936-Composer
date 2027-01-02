// Por dónde suena el estudio: el bafle, el Flow 8 o los audífonos que el computador ya vea. Se escoge en «Conectar» (conectar/) y vale para todo.
// Va antes que cualquier sonido, también en las ventanas de Cántalo y Karaoke: lo que se cree después (relojes de audio, reproductores) nace con la salida puesta.
// Solo Chrome y Edge dejan escogerla (AudioContext.setSinkId); en los demás manda el sistema. YouTube suena aparte y siempre va por la del sistema.
(function (root) {
  'use strict';
  const KEY = 's936_salida_v1';
  // «Altavoces (JBL Flip 5) (Bluetooth)» es un nombre de Windows; aquí se dice «JBL Flip 5» y qué esperar.
  function about(label) {
    const t = String(label || '').replace(/^(default|predeterminad[oa]|communications|comunicaciones)\s*-\s*/i, '').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim(), blue = /\(bluetooth\)|bluetooth|airpods|buds/i.test(t), clean = t.replace(/\s*\((bluetooth|built-in|virtual)\)\s*$/i, ''), m = /^([^(]+?)\s*\((.+)\)$/.exec(clean), kind = m ? m[1] : clean, inside = (m ? m[2] : clean).replace(/^\d+\s*-\s*/, '').replace(/\((r|tm)\)/gi, '').trim(), is = (r) => r.test(t), ears = /head|auricular|aud[ií]fono|airpods|buds|casco/i.test(kind);
    if (is(/flow ?8/i)) return { name: 'Flow 8', text: 'Por USB: suena en lo que tengas conectado a la consola', art: 'consola', order: 0 };
    if (is(/hands-?free|manos libres|ag audio/i)) return { name: inside, text: 'Modo llamada: suena mal. Escoge la otra con este nombre', art: 'audifonos', order: 5 };
    if (is(/hdmi|displayport|nvidia|intel.*(display|pantalla)|amd high|\btv\b/i)) return { name: inside === kind || !m ? inside : kind, text: 'Los parlantes de la pantalla o del televisor', art: 'bafle', order: 4 };
    if (blue) return { name: inside, text: 'Sin cable: bueno para oír. Para grabar o tocar, mejor con cable', art: ears ? 'audifonos' : 'bafle', order: 2 };
    if (is(/realtek|high definition audio|built-in|integrad|macbook|imac|conexant|internal/i)) return ears ? { name: 'Audífonos del computador', text: 'Lo conectado en el hueco de audífonos', art: 'audifonos', order: 3 } : { name: 'Parlantes del computador', text: 'O lo que esté conectado en su salida de audio', art: 'computador', order: 3 };
    return { name: inside || 'Salida de sonido', text: m ? kind : 'Conectado al computador', art: ears ? 'audifonos' : 'bafle', order: 1 };
  }
  // Las salidas de verdad, sin las repetidas que agrega Windows. Si dos quedan con el mismo nombre, se muestra el completo.
  function choices(devices) {
    const l = devices.filter((d) => d.kind === 'audiooutput' && d.deviceId && d.label && d.deviceId !== 'default' && d.deviceId !== 'communications').map((d) => ({ id: d.deviceId, label: d.label, ...about(d.label) }));
    return l.map((d) => (l.filter((x) => x.name === d.name).length > 1 ? { ...d, name: d.label } : d)).sort((a, b) => a.order - b.order);
  }
  const find = (list, s) => (s && (list.find((d) => d.id === s.id) || list.find((d) => d.label === s.label))) || null; // el navegador puede cambiarle el código: se reconoce por el nombre
  // La que el sistema está usando: Windows y Mac la mandan como «Predeterminado - …»
  const usual = (devices) => { const d = devices.find((x) => x.kind === 'audiooutput' && x.deviceId === 'default' && / - /.test(x.label)); return d ? about(d.label).name : ''; };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { about, choices, find, usual }; return; }

  const Base = root.AudioContext, can = !!Base?.prototype.setSinkId, media = navigator.mediaDevices, ctxs = new Set(), ears = new Set();
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } };
  let want = '', turn = 0, state = 'equipo'; // equipo: la del sistema · puesta · falta: no está conectada · permiso: el navegador no deja verla
  const route = (x) => (x.state === 'closed' ? (ctxs.delete(x), Promise.resolve()) : (x.sinkId || '') === want ? Promise.resolve() : x.setSinkId(want));
  // Los reproductores (Librería, Rockola, Radio): el que está sonando se muda; el que está en pausa se muda al volver a sonar.
  const tags = new Set(), send = (a) => { if (a.setSinkId && (a.sinkId || '') !== want) a.setSinkId(want).catch(() => {}); }, on = (a) => { if (!tags.has(a)) { tags.add(a); a.addEventListener('pause', () => tags.delete(a), { once: true }); } send(a); };
  const all = async () => { try { return await media.enumerateDevices(); } catch (_) { return []; } }, list = async () => choices(await all());
  async function look() { // pone la escogida si está; si no está, suena por la del sistema y se dice
    if (!can) return state; const mine = ++turn, s = saved(); let to = 'equipo', id = '';
    if (s) { const raw = await all(); if (mine !== turn) return state; const d = find(choices(raw), s); if (d) { to = 'puesta'; id = d.id; } else if (raw.some((x) => x.label)) to = 'falta'; else { to = 'permiso'; id = s.id; } }
    want = id; const done = await Promise.allSettled([...ctxs].map(route)); if (mine !== turn) return state;
    if (to === 'permiso' && done.length && done.every((r) => r.status === 'fulfilled')) to = 'puesta';
    if (done.some((r) => r.status === 'rejected')) { if (to === 'puesta') to = 'falta'; want = ''; await Promise.allSettled([...ctxs].map(route)); if (mine !== turn) return state; }
    tags.forEach(send);
    if (to !== state) { const was = state; state = to; ears.forEach((f) => f(to, was)); } return state;
  }
  async function choose(d) { try { if (d) localStorage.setItem(KEY, JSON.stringify({ id: d.id, label: d.label, name: d.name })); else localStorage.removeItem(KEY); } catch (_) {} const r = await look(); ears.forEach((f) => f(r, r)); return r; }
  // El navegador solo muestra las salidas a quien ya tiene permiso de micrófono. Se pide, se suelta enseguida y no se graba nada.
  async function ask() { let l = await list(); if (!l.length) { (await media.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })).getTracks().forEach((t) => t.stop()); l = await list(); await look(); } return l; }
  if (can) {
    root.AudioContext = class AudioContext extends Base { constructor(o) { super(o); ctxs.add(this); this.addEventListener('error', look); if (want) route(this).catch(() => {}); } };
    const M = root.HTMLMediaElement.prototype, play = M.play, Tag = root.Audio;
    M.play = function () { on(this); return play.call(this); };
    root.Audio = function Audio(src) { const a = src === undefined ? new Tag() : new Tag(src); send(a); return a; }; root.Audio.prototype = Tag.prototype;
    document.addEventListener('play', (e) => on(e.target), true); // los que arrancan con sus propios botones
    media?.addEventListener?.('devicechange', look); root.addEventListener('focus', look); // hay equipos que no avisan el cambio: se mira también al volver
    root.addEventListener('storage', (e) => { if (e.key === KEY) look(); }); // lo que se escoja en una ventana vale en las otras
    look();
  }
  root.Studio936Salida = { can, about, list, ask, choose, look, saved, usual: async () => usual(await all()), state: () => state, on: (f) => { ears.add(f); return () => ears.delete(f); } };
})(typeof window !== 'undefined' ? window : globalThis);
