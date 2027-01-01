// Los karaokes también suenan en la Librería, con todos sus canales a la vez y el volumen de cada instrumento.
// Usa el mismo reproductor y lee lo mismo que guardó el karaoke (karaoke/).
import { motor } from '../../karaoke/src/motor.mjs';

let base = null; const open = () => base || (base = new Promise((ok, no) => { const r = indexedDB.open('s936_karaoke', 1); r.onupgradeneeded = () => { r.result.createObjectStore('songs', { keyPath: 'id' }); r.result.createObjectStore('audio'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
export const file = async (key) => { const t = (await open()).transaction('audio', 'readonly'), q = t.objectStore('audio').get(key); const b = await new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }), i = key.lastIndexOf('/'), R = window.Studio936Respaldo; return b || (R?.isFar('karaoke', key.slice(0, i)) ? R.file('karaoke', key.slice(0, i), key.slice(i + 1)) : null); };

export function reproductor() {
  const S = motor(window); let order = [], cur = null, say = () => {}; const mine = () => cur && S.hear === hear && S.id === cur, hear = (d) => { if (d.end) say('end'); };
  const me = {
    on(f) { say = f; }, get analyser() { return S.analyser; },
    // song: el karaoke guardado. alive(): si ya se pidió otra cosa, se deja.
    async load(song, alive) {
      S.take(hear); cur = null; const files = S.id === song.id ? [] : await Promise.all(song.stems.map(async (s, i) => ({ role: s.role, blob: await file(song.id + '/' + i) }))); if (!alive()) throw { gone: true }; if (files.some((f) => !f.blob)) throw { says: 'El audio de este karaoke no está en este equipo. Si lo tienes en tu nube, revisa el internet.' };
      try { await S.load(song.id, files); } catch (e) { throw e.file ? { says: 'No pude abrir este karaoke.' } : e; } if (!alive() || S.hear !== hear) throw { gone: true }; cur = song.id; order = S.order; return { wave: S.wave, dur: S.dur };
    },
    unload() { cur = null; if (S.hear === hear) S.drop(); },
    async play() { if (!mine()) return; await S.play(true); say('playing'); },
    pause() { if (!mine() || !S.playing) return; S.play(false); say('paused'); },
    at: () => (mine() ? S.at(S.dur) : 0), seek(t) { if (mine()) S.seek(t); },
    gains(all) { if (mine()) S.node.port.postMessage({ gains: order.map((i) => all[i]), speed: 1, tone: 1 }); }, volume(v) { if (S.out && S.hear === hear) S.out.gain.value = v * v; },
  };
  return me;
}
