// Las entradas de la tarjeta, una por una, para todo el estudio. El resto del programa no cambia: las pide como si fueran micrófonos distintos.
// «FLOW 8 · Entrada 3» → deviceId «s936:…|2+1» (empieza en el canal 2 y toma 1). Las de un mismo aparato se abren juntas y quedan alineadas.
(function (root) {
  'use strict';
  const media = navigator.mediaDevices; if (!media) return;
  if (root !== root.parent) { try { const de = root.parent.navigator.mediaDevices; if (root.parent.Studio936Escritorio) { media.getUserMedia = (c) => de.getUserMedia(c); media.enumerateDevices = () => de.enumerateDevices(); } } catch (_) {} return; }
  const E = root.Studio936Escritorio; if (!E) return;
  const pide = media.getUserMedia.bind(media), lista = media.enumerateDevices.bind(media), MIO = 's936:', abiertos = new Map(), esperan = new Map(); let sabe = null, ctx = null, toma = 0, listo = null;
  const aparatos = () => sabe && (abiertos.size || Date.now() - sabe.at < 5000) ? sabe.l : (sabe = { at: Date.now(), l: E.sonido.lista().then((r) => r.aparatos || []).catch(() => []) }).l;
  media.addEventListener('devicechange', () => { if (!abiertos.size) sabe = null; });
  function puertos(d) {
    const l = [], da = (a, n, t) => l.push({ kind: 'audioinput', deviceId: MIO + d.id + '|' + a + '+' + n, groupId: MIO + d.id, label: d.nombre.replace(/^(.*?) \((.+)\)$/, '$2') + ' · ' + t, toJSON() { return { kind: this.kind, deviceId: this.deviceId, groupId: this.groupId, label: this.label }; } });
    for (let c = 0; c < d.canales; c++) da(c, 1, 'Entrada ' + (c + 1)); for (let c = 0; c + 1 < d.canales; c += 2) da(c, 2, 'Entradas ' + (c + 1) + ' y ' + (c + 2)); return l;
  }
  media.enumerateDevices = async () => { const [a, b] = await Promise.all([lista(), aparatos()]); return [...a, ...b.flatMap(puertos)]; };
  addEventListener('message', (e) => { if (e.source !== root || !e.data || !e.data.s936puerto) return; const f = esperan.get(e.data.s936puerto); esperan.delete(e.data.s936puerto); f?.(e.ports[0]); });

  // Cuánto colchón necesita este equipo con esta tarjeta para que no haya huecos. Se aprende una vez; si sobra, se va bajando.
  const CLAVE = 's936_escritorio_colchon_v1', sabido = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (_) { return {}; } }, aprende = (id, v) => { try { localStorage.setItem(CLAVE, JSON.stringify({ ...sabido(), [id]: Math.round(v * 1e4) / 1e4 })); } catch (_) {} };
  const falla = (n, t) => { throw new DOMException(t, n); };
  async function aparato(id) {
    if (abiertos.has(id)) return abiertos.get(id);
    const p = (async () => {
      ctx = ctx || new AudioContext({ latencyHint: 'interactive' }); await ctx.resume(); await (listo = listo || ctx.audioWorklet.addModule('/_escritorio/reloj-worklet.js'));
      const n = ++toma, puerto = new Promise((ok) => esperan.set(n, ok)), r = await E.sonido.abre({ id, tasa: ctx.sampleRate, toma: n }); if (r.mal) { esperan.delete(n); falla(r.mal === 'permiso' ? 'NotAllowedError' : r.mal === 'no-esta' ? 'NotFoundError' : 'NotReadableError', String(r.mal)); }
      const nodo = new AudioWorkletNode(ctx, 's936-reloj', { numberOfInputs: 0, outputChannelCount: [r.canales], processorOptions: { ...r, aprendido: sabido()[id] || 0 } }), parte = ctx.createChannelSplitter(r.canales), a = { id, ...r, nodo, parte, usos: new Set(), colchon: Math.max((r.bloque * 1.5 + 128) / r.tasa + .008, Math.min(.12, sabido()[id] || 0)), faltas: 0, desde: Date.now() };
      nodo.port.onmessage = (e) => { Object.assign(a, e.data); if (e.data.aprende) aprende(id, e.data.aprende); }; nodo.connect(parte); const q = await puerto; nodo.port.postMessage({ puerto: true }, [q]); return a;
    })();
    abiertos.set(id, p); p.catch(() => abiertos.delete(id)); return p;
  }
  function suelta(a, u) { if (!a.usos.delete(u)) return; clearInterval(u.mira); u.sale.disconnect(); if (a.usos.size) return; if (!a.faltas && Date.now() - a.desde > 60000) aprende(a.id, (sabido()[a.id] || 0) * .9); abiertos.delete(a.id); a.nodo.port.postMessage({ fin: true }); a.nodo.disconnect(); E.sonido.cierra(a.toma); }
  async function abre(codigo) {
    const m = /^s936:(.+)\|(\d+)\+(\d+)$/.exec(codigo), d = m && (await aparatos()).find((x) => x.id === m[1]); if (!d || +m[2] + +m[3] > d.canales) falla('NotFoundError', 'Esa entrada no está conectada');
    const a = await aparato(d.id), desde = +m[2], n = +m[3], junta = ctx.createChannelMerger(n), sale = ctx.createMediaStreamDestination(); sale.channelCount = n; sale.channelCountMode = 'explicit'; sale.channelInterpretation = 'discrete';
    for (let c = 0; c < n; c++) a.parte.connect(junta, desde + c, c); junta.connect(sale); const t = sale.stream.getAudioTracks()[0], u = { t, sale: { disconnect() { for (let c = 0; c < n; c++) a.parte.disconnect(junta, desde + c, c); junta.disconnect(); } } }, info = puertos(d).find((x) => x.deviceId === codigo), para = t.stop.bind(t); a.usos.add(u);
    Object.defineProperty(t, 'label', { value: info.label }); t.getSettings = () => ({ deviceId: codigo, groupId: info.groupId, channelCount: n, sampleRate: ctx.sampleRate, latency: a.retraso + a.colchon, echoCancellation: false, noiseSuppression: false, autoGainControl: false });
    t.stop = () => { para(); suelta(a, u); }; u.mira = setInterval(() => { if (t.readyState === 'ended') suelta(a, u); }, 1000); return sale.stream;
  }
  const codigo = (x) => { const l = [].concat(x && typeof x === 'object' && !Array.isArray(x) ? x.exact ?? x.ideal : x); return l.find((v) => typeof v === 'string' && v.startsWith(MIO)); };
  media.getUserMedia = async (c) => { const k = c && c.audio && typeof c.audio === 'object' && codigo(c.audio.deviceId); if (!k) return pide(c); const s = await abre(k); if (c.video) (await pide({ video: c.video })).getTracks().forEach((t) => s.addTrack(t)); return s; };
  // Se desconectó el aparato o falló su controlador: las entradas terminan, como con cualquier micrófono, y lo grabado queda.
  E.sonido.aviso(async (m) => { if (!m.caido && !m.corte) return; for (const p of [...abiertos.values()]) { const a = await p.catch(() => null); if (!a || (m.corte && a.toma !== m.corte)) continue; for (const u of [...a.usos]) { u.t.stop(); u.t.dispatchEvent(new Event('ended')); } } sabe = null; media.dispatchEvent(new Event('devicechange')); });
  root.Studio936Entradas = { estado: async () => Promise.all([...abiertos.values()].map(async (p) => { const a = await p; return { id: a.id, canales: a.canales, tasa: a.tasa, colchon: a.colchon, retraso: a.retraso, deriva: a.deriva || 0, faltas: a.faltas, usos: a.usos.size }; })) };
})(window);
