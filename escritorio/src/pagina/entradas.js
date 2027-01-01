// Las entradas de la tarjeta, una por una, para todo el estudio. El resto del programa no cambia: las pide como si fueran micrófonos distintos.
// «FLOW 8 · Entrada 3» → deviceId «s936:…|2+1» (empieza en el canal 2 y toma 1). Las de un mismo aparato se abren juntas y quedan alineadas.
(function (root) {
  'use strict';
  const media = navigator.mediaDevices; if (!media) return;
  if (root !== root.parent) { try { const de = root.parent.navigator.mediaDevices; if (root.parent.Studio936Escritorio) { media.getUserMedia = (c) => de.getUserMedia(c); media.enumerateDevices = () => de.enumerateDevices(); } } catch (_) {} return; }
  const E = root.Studio936Escritorio; if (!E) return;
  const pide = media.getUserMedia.bind(media), lista = media.enumerateDevices.bind(media), MIO = 's936:', abiertos = new Map(), esperan = new Map(); const malos = new Set(); let sabe = null, ctx = null, toma = 0;
  const aparatos = () => sabe && (abiertos.size || Date.now() - sabe.at < 5000) ? sabe.l : (sabe = { at: Date.now(), l: E.sonido.lista().then((r) => r.aparatos || []).catch(() => []) }).l;
  media.addEventListener('devicechange', () => { if (!abiertos.size) sabe = null; });
  function puertos(d) {
    const l = [], da = (a, n, t) => l.push({ kind: 'audioinput', deviceId: MIO + d.id + '|' + a + '+' + n, groupId: MIO + d.id, label: d.nombre.replace(/^(.*?) \((.+)\)$/, '$2') + ' · ' + t, toJSON() { return { kind: this.kind, deviceId: this.deviceId, groupId: this.groupId, label: this.label }; } });
    for (let c = 0; c < d.canales; c++) da(c, 1, 'Entrada ' + (c + 1)); for (let c = 0; c + 1 < d.canales; c += 2) da(c, 2, 'Entradas ' + (c + 1) + ' y ' + (c + 2)); if (d.canales > 2) da(0, d.canales, 'Todas las entradas'); return l;
  }
  media.enumerateDevices = async () => { const [a, b] = await Promise.all([lista(), aparatos()]); // La misma tarjeta vista por el navegador, con solo dos entradas, no se repite; si la nuestra no abrió, vuelve a salir.
    const ya = b.filter((d) => !malos.has(d.id)).map((d) => puertos(d)[0].label.replace(/ · Entrada 1$/, '').toLowerCase()); return [...a.filter((d) => d.kind !== 'audioinput' || /^(default|communications)$/.test(d.deviceId) || !ya.some((n) => d.label.toLowerCase().includes(n))), ...b.flatMap(puertos)]; };
  addEventListener('message', (e) => { if (e.source !== root || !e.data || !e.data.s936puerto) return; const f = esperan.get(e.data.s936puerto); esperan.delete(e.data.s936puerto); f?.(e.ports[0]); });

  // Cuánto colchón necesita este equipo con esta tarjeta para que no haya huecos. Se aprende una vez; si sobra, se va bajando.
  const CLAVE = 's936_escritorio_colchon_v1', sabido = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (_) { return {}; } }, aprende = (id, v) => { try { localStorage.setItem(CLAVE, JSON.stringify({ ...sabido(), [id]: Math.round(v * 1e4) / 1e4 })); } catch (_) {} };
  const falla = (n, t) => { throw new DOMException(t, n); };
  // Una lectura de la tarjeta dentro del reloj de audio que la pide. Cada una recibe sus propios bloques, directo del lector: la ventana puede trabarse y no se pierde nada.
  const SEGURO = .35, cargas = new WeakMap(), rutas = new WeakMap(), carga = (c) => { if (!cargas.has(c)) cargas.set(c, c.audioWorklet.addModule('/_escritorio/reloj-worklet.js')); return cargas.get(c); };
  async function lectura(c, id, seguro) {
    await carga(c); const n = ++toma, puerto = new Promise((ok) => esperan.set(n, ok)), r = await E.sonido.abre({ id, tasa: c.sampleRate, toma: n }); if (r.mal) { esperan.delete(n); if (r.mal !== 'permiso') malos.add(id); falla(r.mal === 'permiso' ? 'NotAllowedError' : r.mal === 'no-esta' ? 'NotFoundError' : 'NotReadableError', String(r.mal)); }
    const nodo = new AudioWorkletNode(c, 's936-reloj', { numberOfInputs: 0, outputChannelCount: [r.canales], processorOptions: { ...r, aprendido: sabido()[id] || 0, seguro } }), parte = c.createChannelSplitter(r.canales), x = { ...r, nodo, parte, faltas: 0 };
    nodo.port.onmessage = (e) => { Object.assign(x, e.data); if (e.data.aprende) aprende(id, e.data.aprende); }; nodo.connect(parte); nodo.port.postMessage({ puerto: true }, [await puerto]); x.fin = () => { nodo.port.postMessage({ fin: true }); nodo.disconnect(); parte.disconnect(); }; return x;
  }
  // Todo lo que se pide de un mismo aparato en un mismo reloj sale de una sola lectura: voz y guitarra quedan alineadas a la muestra.
  const juntas = new WeakMap(), vivas = new Set(); async function comparte(c, id, seguro) {
    if (!juntas.has(c)) juntas.set(c, new Map()); const m = juntas.get(c), k = id + (seguro ? '|s' : ''); if (!m.has(k)) { const v = { usos: 0, p: lectura(c, id, seguro) }; m.set(k, v); v.p.catch(() => { if (m.get(k) === v) m.delete(k); }); }
    const v = m.get(k); v.usos++; let ya = false; const x = await v.p; x.seguro = seguro || 0; vivas.add(x); return { x, suelta() { if (ya) return; ya = true; if (--v.usos) return; if (m.get(k) === v) m.delete(k); vivas.delete(x); x.fin(); } };
  }
  async function aparato(id) {
    if (abiertos.has(id)) return abiertos.get(id);
    const p = (async () => {
      ctx = ctx || new AudioContext({ latencyHint: 'interactive' }); await ctx.resume();
      const x = await lectura(ctx, id); return Object.assign(x, { id, usos: new Set(), desde: Date.now(), colchon: Math.max((x.bloque * 1.5 + 128) / x.tasa + .008, Math.min(.12, sabido()[id] || 0)) });
    })();
    abiertos.set(id, p); p.catch(() => abiertos.delete(id)); return p;
  }
  function suelta(a, u) { if (!a.usos.delete(u)) return; clearInterval(u.mira); u.sale.disconnect(); if (a.usos.size) return; if (!a.faltas && Date.now() - a.desde > 60000) aprende(a.id, (sabido()[a.id] || 0) * .9); abiertos.delete(a.id); a.fin(); } // el lector cierra el aparato cuando ya nadie lo escucha
  async function abre(codigo) {
    const m = /^s936:(.+)\|(\d+)\+(\d+)$/.exec(codigo), d = m && (await aparatos()).find((x) => x.id === m[1]); if (!d || +m[2] + +m[3] > d.canales) falla('NotFoundError', 'Esa entrada no está conectada');
    const a = await aparato(d.id), desde = +m[2], n = +m[3], r = { id: d.id, desde, n, todo: n > 2 }, sale = ctx.createMediaStreamDestination(); sale.channelCount = r.todo ? 1 : n; sale.channelCountMode = 'explicit'; if (!r.todo) sale.channelInterpretation = 'discrete';
    const quita = junta(ctx, a, r, sale), t = sale.stream.getAudioTracks()[0], u = { t, sale: { disconnect: quita } }, info = puertos(d).find((x) => x.deviceId === codigo), para = t.stop.bind(t); a.usos.add(u);
    Object.defineProperty(t, 'label', { value: info.label }); t.getSettings = () => ({ deviceId: codigo, groupId: info.groupId, channelCount: n, sampleRate: ctx.sampleRate, latency: a.retraso + a.colchon, echoCancellation: false, noiseSuppression: false, autoGainControl: false });
    t.stop = () => { para(); suelta(a, u); }; u.mira = setInterval(() => { if (t.readyState === 'ended') suelta(a, u); }, 1000); rutas.set(t, r); return sale.stream;
  }
  // El resto del estudio escucha con createMediaStreamSource. Con una entrada nuestra, el sonido llega directo a ese reloj, sin pasar por otro.
  const fuente = AudioContext.prototype.createMediaStreamSource, ruta = (s) => { const t = s?.getAudioTracks?.()[0]; return t && rutas.get(t); };
  // Lleva a «sale» las entradas de esa ruta. Con la tarjeta completa: las pedidas en «lados», cada una aparte; o, para quien graba un solo sonido, la mezcla de las que están en uso.
  const enUso = (n) => { let l = []; try { l = JSON.parse(localStorage.getItem('s936_equipo_v1')).in.map((x, i) => (x ? i : -1)).filter((i) => i >= 0 && i < n); } catch (_) {} return l.length ? l : [0]; };
  function junta(c, x, m, sale, lados) {
    const suma = m.todo && !lados, l = lados || (m.todo ? enUso(m.n) : Array.from({ length: m.n }, (_, k) => m.desde + k)), j = suma ? c.createGain() : c.createChannelMerger(l.length); l.forEach((k, i) => (suma ? x.parte.connect(j, k) : x.parte.connect(j, k, i))); j.connect(sale);
    return () => { l.forEach((k, i) => { try { suma ? x.parte.disconnect(j, k) : x.parte.disconnect(j, k, i); } catch (_) {} }); j.disconnect(); };
  }
  function alFinal(s, f) { const t = s.getAudioTracks()[0], i = setInterval(() => { if (t.readyState === 'ended') { clearInterval(i); f(); } }, 500); return () => clearInterval(i); }
  const directa = (c, s, lados) => { const m = ruta(s), sale = c.createGain(); sale.mediaStream = s;
    comparte(c, m.id).then(({ x, suelta }) => { const quita = junta(c, x, m, sale, lados); alFinal(s, () => { quita(); suelta(); }); }).catch((e) => { console.warn('[Entradas]', e.message); fuente.call(c, s).connect(sale); }); return sale;
  };
  AudioContext.prototype.createMediaStreamSource = function (s) { return ruta(s) ? directa(this, s) : fuente.call(this, s); };
  const toda = (c, s) => { const m = ruta(s); return m?.todo ? directa(c, s, Array.from({ length: m.n }, (_, k) => k)) : null; }, cuantas = (s) => ruta(s)?.n || 0;
  // Para grabar: la misma entrada con un tercio de segundo de reserva. Quien graba descuenta «reserva», y queda a tiempo.
  async function segura(c, s, plan) {
    const m = ruta(s), a = m && await abiertos.get(m.id); if (!a) return null; const { x, suelta } = await comparte(c, m.id, SEGURO), sale = c.createGain(), antes = x.faltas; let corte = null; const lados = m.todo && plan ? plan.map((p) => p.side) : null, quita = junta(c, x, m, sale, lados), para = alFinal(s, () => { corte = x.faltas; });
    return { nodo: sale, lados, reserva: Math.max(0, SEGURO - a.colchon), faltas: () => (corte ?? x.faltas) - antes, fin() { para(); quita(); sale.disconnect(); suelta(); } };
  }
  const codigo = (x) => { const l = [].concat(x && typeof x === 'object' && !Array.isArray(x) ? x.exact ?? x.ideal : x); return l.find((v) => typeof v === 'string' && v.startsWith(MIO)); };
  media.getUserMedia = async (c) => { const k = c && c.audio && typeof c.audio === 'object' && codigo(c.audio.deviceId); if (!k) return pide(c); const s = await abre(k); if (c.video) (await pide({ video: c.video })).getTracks().forEach((t) => s.addTrack(t)); return s; };
  // Se desconectó el aparato o falló su controlador: las entradas terminan, como con cualquier micrófono, y lo grabado queda.
  E.sonido.aviso(async (m) => { if (!m.caido && !m.corte) return; for (const p of [...abiertos.values()]) { const a = await p.catch(() => null); if (!a || (m.corte && a.toma !== m.corte)) continue; for (const u of [...a.usos]) { u.t.stop(); u.t.dispatchEvent(new Event('ended')); } } sabe = null; media.dispatchEvent(new Event('devicechange')); });
  // Si hay una entrada abierta o se está grabando, la aplicación no baja novedades ni se vuelve a abrir.
  const oidas = new Set(), da = media.getUserMedia; let dicho = false; media.getUserMedia = async (c) => { const s = await da(c); s.getAudioTracks().forEach((t) => oidas.add(t)); cuida(); return s; };
  function cuida() { for (const t of oidas) if (t.readyState === 'ended') oidas.delete(t); const si = oidas.size > 0 || !!root.Studio936TrackRecorder?.isRecordingActive?.(); if (si !== dicho) E.novedades?.entradas(dicho = si); } setInterval(cuida, 1000);
  root.Studio936Entradas = { segura, toda, cuantas, informe: () => [...vivas].map(({ seguro, canales, tasa, faltas, entraron, tarde, minimo, saltos, deriva }) => ({ seguro, canales, tasa, faltas, entraron, tarde, minimo, saltos, deriva })), estado: async () => Promise.all([...abiertos.values()].map(async (p) => { const a = await p; return { id: a.id, canales: a.canales, tasa: a.tasa, colchon: a.colchon, retraso: a.retraso, deriva: a.deriva || 0, faltas: a.faltas, usos: a.usos.size }; })) };
})(window);
