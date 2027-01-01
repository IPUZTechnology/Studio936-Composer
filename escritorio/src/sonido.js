// Lee la tarjeta de sonido con todos sus canales. Corre en su propio proceso y manda cada bloque directo al reloj de la página.
const path = require('path'), { escoge } = require('./aparatos.js'), EMPACADO = path.join(process.resourcesPath || '', 'sonido/audify.node');
const { RtAudio } = require('fs').existsSync(EMPACADO) ? require(EMPACADO) : require('audify'), A = { MACOSX_CORE: 1, LINUX_PULSE: 4, WINDOWS_ASIO: 6, WINDOWS_WASAPI: 7 }, F = { RTAUDIO_FLOAT32: 16 };
const MIO = process.parentPort, APIS = { win32: [A.WINDOWS_ASIO, A.WINDOWS_WASAPI], darwin: [A.MACOSX_CORE], linux: [A.LINUX_PULSE] }[process.platform] || [], BLOQUE = 256;
// Sin RTAUDIO_MINIMIZE_LATENCY: en Mac y en ASIO cambia BLOQUE por el mínimo del aparato (15 muestras en BlackHole) y se pierde sonido.
// La tarjeta va primero que los demás programas.
try { const os = require('os'); os.setPriority(0, os.constants.priority.PRIORITY_HIGH); } catch (_) {}
const motores = new Map(), abiertas = new Map(); let turno = 0;
const motor = (api) => { if (!motores.has(api)) motores.set(api, new RtAudio(api)); return motores.get(api); };
function aparatos() {
  const l = []; for (const api of APIS) { try { for (const d of motor(api).getDevices()) if (d.inputChannels > 0) l.push({ api, asio: api === A.WINDOWS_ASIO, num: d.id, nombre: d.name.replace(/^[^:]{2,30}: /, process.platform === 'darwin' ? '' : '$&').trim(), canales: d.inputChannels, tasas: d.sampleRates, tasa: d.preferredSampleRate }); } catch (e) { console.warn('[Sonido]', api, e.message); } }
  return escoge(l);
}
function abre(id, tasa, puerto) {
  // Un aparato se abre una sola vez; quien llega después recibe los mismos bloques, y así todas las entradas quedan alineadas.
  let t = [...abiertas.values()].find((x) => x.id === id);
  if (!t) {
    const d = aparatos().find((x) => x.id === id); if (!d) return { mal: 'no-esta' }; const r = d.tasas.includes(tasa) ? tasa : d.tasa || d.tasas.at(-1) || 48000, m = new RtAudio(d.api); t = { toma: ++turno, id, m, canales: d.canales, tasa: r, puertos: [], ultimo: Date.now() + 2000, mudo: 0 };
    const bloque = m.openStream(null, { deviceId: d.num, nChannels: d.canales, firstChannel: 0 }, F.RTAUDIO_FLOAT32, r, BLOQUE, 'Studio 9:36', (b) => { t.ultimo = Date.now(); t.mudo = 0; const x = new Float32Array(b.byteLength / 4); Buffer.from(x.buffer).set(b); for (const p of t.puertos) p.postMessage(x); }, null, 0, (tipo, msg) => { if (tipo > 1) { MIO.postMessage({ corte: t.toma, msg }); cierra(t.toma); } });
    t.bloque = bloque || BLOQUE; m.start(); let lat = 0; try { lat = m.getStreamLatency(); } catch (_) {} t.retraso = Math.max(lat, t.bloque) / r; abiertas.set(t.toma, t);
  }
  t.puertos.push(puerto); puerto.on('close', () => { t.puertos = t.puertos.filter((p) => p !== puerto); if (!t.puertos.length) cierra(t.toma); }); puerto.start(); return { toma: t.toma, canales: t.canales, tasa: t.tasa, bloque: t.bloque, retraso: t.retraso };
}
function cierra(toma) { const t = abiertas.get(toma); if (!t) return; abiertas.delete(toma); try { t.m.stop(); } catch (_) {} try { t.m.closeStream(); } catch (_) {} t.puertos.forEach((p) => { try { p.close(); } catch (_) {} }); }
// Con algunos controladores, al soltar el cable nadie avisa: simplemente dejan de llegar bloques.
setInterval(() => { for (const t of [...abiertas.values()]) if (Date.now() - t.ultimo > 1500 && ++t.mudo > 2) { MIO.postMessage({ corte: t.toma, msg: 'sin señal' }); cierra(t.toma); } }, 500);
MIO.on('message', ({ data: d, ports }) => { let r = {}; try { if (d.que === 'lista') r.aparatos = aparatos().map(({ id, nombre, canales, tasa, asio }) => ({ id, nombre, canales, tasa, asio })); else if (d.que === 'abre') r = abre(d.id, d.tasa, ports[0]); else if (d.que === 'cierra') cierra(d.toma); else if (d.que === 'cierra-todo') [...abiertas.keys()].forEach(cierra); } catch (e) { console.warn('[Sonido]', e.message); r = { mal: e.message || 'error' }; } MIO.postMessage({ ...r, n: d.n }); });
