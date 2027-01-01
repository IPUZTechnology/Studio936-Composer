// Lo que sale del equipo al escenario: el audio en un MP3 liviano, la portada y la letra con sus tiempos.
import { M } from './piezas.jsx';
import { plan } from '../../karaoke/src/archivos.mjs';
import { fromKaraoke, fromSong } from './letra.mjs';
import { file } from './canales.js';
import { API, device } from './escena.jsx';

const LIGHT = 12 * 1024 * 1024, RATE = 44100;
export const wordsOf = (x) => { const k = x.kind === 'karaokes' ? x.item : x.kind === 'audios' ? M.karaokeOf(x.item) : null, l = k ? fromKaraoke(k.lines) : x.kind === 'compositions' ? fromSong(x.item.project, x.parts) : []; return l.map((r) => ({ p: r.words.map((w) => [w.t, w.a, w.b]), ...(r.whole ? { w: 1 } : {}) })); };
export const hasSound = (x) => x.kind === 'karaokes' || !!x.audio;
// Un MP3 o un M4A liviano se sube tal cual; lo demás se vuelve MP3.
async function light(blob) { if (blob.size > LIGHT) return false; const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer()), t = String.fromCharCode(...b); return t.startsWith('ID3') || (b[0] === 255 && (b[1] & 0xe6) === 0xe2) || t.slice(4, 8) === 'ftyp'; }
async function read(blob) { const C = window.OfflineAudioContext || window.webkitOfflineAudioContext; let b; try { b = await new C(2, 1, RATE).decodeAudioData(await blob.arrayBuffer()); } catch (_) { throw { says: 'No pude leer el audio de esta canción.' }; } if (b.duration > 15 * 60) throw { says: 'Esa canción pasa de 15 minutos. Sube una más corta.' }; return b; }
export async function soundOf(x, tell) {
  let blobs;
  if (x.kind === 'karaokes') { const s = x.item.stems, p = plan(s.map((q) => q.role)), mix = p.rest >= 0 ? p.rest : s.findIndex((q) => q.role === 'mezcla'); blobs = await Promise.all((mix >= 0 ? [mix] : p.use).map((i) => file(x.id + '/' + i))); }
  else { const url = x.audio && await M.audioUrl(x.audio.id); blobs = [url && await (await fetch(url)).blob()]; }
  if (blobs.some((b) => !b)) throw { says: 'El audio de esta canción no está en este equipo.' };
  if (blobs.length === 1 && await light(blobs[0])) return blobs[0];
  let L = null, R = null; for (const [i, b] of blobs.entries()) { tell('Preparando el audio', i / blobs.length * .3); const a = await read(b), l = a.getChannelData(0), r = a.numberOfChannels > 1 ? a.getChannelData(1) : l; if (!L) { L = new Float32Array(l); R = new Float32Array(r); } else { if (l.length > L.length) { const g = (o) => { const n = new Float32Array(l.length); n.set(o); return n; }; L = g(L); R = g(R); } for (let k = 0; k < l.length; k++) { L[k] += l[k]; R[k] += r[k]; } } }
  return new Promise((ok, bad) => { const w = new Worker(new URL('libreria/mp3-trabajo.js?v=2', document.baseURI)), end = () => w.terminate(); w.onmessage = ({ data }) => { if (data.part !== undefined) return tell('Preparando el audio', .3 + data.part * .7); end(); data.mp3 ? ok(new Blob(data.mp3, { type: 'audio/mpeg' })) : bad({ says: 'No pude preparar el audio.' }); }; w.onerror = () => { end(); bad({ says: 'No pude preparar el audio.' }); }; w.postMessage({ L, R, rate: RATE }, [L.buffer, R.buffer]); });
}
// La foto que puso la persona, en un tamaño que se ve bien en grande. Null: se dibuja sola.
export async function faceOf(x) {
  if (!x.face || x.face.far || x.face.video) return null; const i = new Image(); i.src = x.face.url; try { await i.decode(); } catch (_) { return null; }
  const k = Math.min(1, 1000 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return new Promise((ok) => { try { c.toBlob(ok, 'image/jpeg', .86); } catch (_) { ok(null); } });
}
// Con XHR, porque fetch no dice cuánto va subiendo.
export const send = (id, blob, tell) => new Promise((ok, bad) => { const q = new XMLHttpRequest(); q.open('PUT', API + '/' + id + '/audio?yo=' + device()); q.withCredentials = true; q.upload.onprogress = (e) => e.lengthComputable && tell('Subiendo', e.loaded / e.total); q.onload = () => { let d = {}; try { d = JSON.parse(q.responseText); } catch (_) {} q.status === 200 ? ok() : bad({ code: d.error }); }; q.onerror = () => bad({ code: 'red' }); q.send(blob); });
