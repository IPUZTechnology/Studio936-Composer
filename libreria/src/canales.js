// Los karaokes también suenan en la Librería, con todos sus canales a la vez y el volumen de cada instrumento.
// Usa el mismo reproductor y lee lo mismo que guardó el karaoke (karaoke/).
import { RATE, split, curve, leftover } from '../../karaoke/src/canales.mjs';
import { plan } from '../../karaoke/src/archivos.mjs';

let base = null; const open = () => base || (base = new Promise((ok, no) => { const r = indexedDB.open('s936_karaoke', 1); r.onupgradeneeded = () => { r.result.createObjectStore('songs', { keyPath: 'id' }); r.result.createObjectStore('audio'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
export const file = async (key) => { const t = (await open()).transaction('audio', 'readonly'), q = t.objectStore('audio').get(key); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }); };

export function reproductor() {
  let ctx = null, node = null, out = null, analyser = null, last = { at: 0, t: 0, on: false }, dur = 0, loaded = null, order = [], playing = false, sleep = 0, say = () => {};
  async function engine() {
    if (ctx) return; const c = new AudioContext({ sampleRate: RATE, latencyHint: 'playback' }); await c.audioWorklet.addModule('karaoke/motor-worklet.js?v=1');
    node = new AudioWorkletNode(c, 's936-karaoke', { numberOfInputs: 0, outputChannelCount: [2] }); analyser = c.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = .72; out = c.createGain(); node.connect(analyser); analyser.connect(out); out.connect(c.destination); ctx = c;
    node.port.onmessage = ({ data: d }) => { last = d; if (d.end) { playing = false; rest(); say('end'); } };
  }
  const rest = () => { clearTimeout(sleep); sleep = setTimeout(() => { if (!playing) ctx?.suspend(); }, 3000); };
  const me = {
    on(f) { say = f; }, get analyser() { return analyser; },
    // song: el karaoke guardado. alive(): si ya se pidió otra cosa, se deja.
    async load(song, alive) {
      await engine(); if (loaded === song.id) { me.seek(0); return { wave: me.wave, dur }; }
      me.unload(); const p = plan(song.stems.map((s) => s.role)), stems = []; let mix = null, wave = null; order = [...p.use, ...(p.rest >= 0 ? [p.rest] : [])]; dur = song.dur;
      for (const i of order) {
        const blob = await file(song.id + '/' + i); if (!alive()) throw { gone: true }; if (!blob) throw { says: 'El audio de este karaoke ya no está en este equipo.' };
        const ch = split(await ctx.decodeAudioData(await blob.arrayBuffer())); if (!alive()) throw { gone: true }; if (i === p.rest) mix = ch; else stems.push(ch);
      }
      if (mix) { const r = leftover(mix, stems); if (r) stems.push(r); else order.pop(); }
      const HOP = song.dur / 400, sums = stems.map((c) => curve(c, RATE, HOP)); wave = Array.from({ length: 400 }, (_, k) => Math.hypot(...sums.map((s) => s[k] || 0))); const top = Math.max(...wave, 1e-6); me.wave = wave.map((x) => Math.round(x / top * 100) / 100);
      stems.forEach((ch) => node.port.postMessage({ stem: ch }, ch.map((c) => c.buffer))); loaded = song.id; last = { at: 0, t: 0, on: false }; return { wave: me.wave, dur };
    },
    unload() { if (!node) return; loaded = null; playing = false; node.port.postMessage({ on: false }); node.port.postMessage({ load: true }); last = { at: 0, t: 0, on: false }; rest(); },
    async play() { if (!loaded) return; clearTimeout(sleep); await ctx.resume(); playing = true; node.port.postMessage({ on: true }); say('playing'); },
    pause() { if (!playing) return; playing = false; node.port.postMessage({ on: false }); rest(); say('paused'); },
    at: () => (last.on && ctx ? Math.max(0, Math.min(dur, last.at + Math.max(0, ctx.currentTime - last.t - (ctx.outputLatency || 0)))) : last.at),
    seek(t) { if (!node) return; last = { ...last, at: t, t: ctx.currentTime }; node.port.postMessage({ seek: Math.round(t * RATE) }); },
    gains(all) { node?.port.postMessage({ gains: order.map((i) => all[i]), speed: 1, tone: 1 }); }, volume(v) { if (out) out.gain.value = v * v; },
  };
  return me;
}
