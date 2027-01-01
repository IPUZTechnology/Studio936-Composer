// Grabar lo que entra, sin comprimir: WAV de 24 bits, muestra por muestra y en el reloj de audio de la canción.
// Lo usa el ● de los canales (js/suite-pro-track-recorder.js). El sonido se va pasando a disco por pedazos, para que una canción larga no llene la memoria del iPad.
// Primero las cuentas (se prueban en pruebas/grabar.prueba.js) y después el micrófono.
(function (root) {
  'use strict';
  const BLOCK = 2; // segundos que se juntan antes de soltarlos de la memoria y dejarlos en el disco (js/rescate.js)

  // ── Muestras ──
  function pack(x) { // Float32 a 24 bits
    const out = new Uint8Array(x.length * 3); for (let i = 0, p = 0; i < x.length; i++) { const v = Math.max(-8388608, Math.min(8388607, Math.round(x[i] * 8388607))); out[p++] = v & 255; out[p++] = (v >> 8) & 255; out[p++] = (v >> 16) & 255; } return out;
  }
  function weave(l, r) { const out = new Uint8Array(l.length * 2); for (let i = 0, p = 0; i < l.length; i += 3) { out[p++] = l[i]; out[p++] = l[i + 1]; out[p++] = l[i + 2]; out[p++] = r[i]; out[p++] = r[i + 1]; out[p++] = r[i + 2]; } return out; }
  function head(frames, chans, rate) {
    const size = frames * chans * 3, b = new Uint8Array(44), v = new DataView(b.buffer), t = (at, s) => { for (let i = 0; i < 4; i++) b[at + i] = s.charCodeAt(i); };
    t(0, 'RIFF'); v.setUint32(4, 36 + size + (size & 1), true); t(8, 'WAVE'); t(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, chans, true); v.setUint32(24, rate, true); v.setUint32(28, rate * chans * 3, true); v.setUint16(32, chans * 3, true); v.setUint16(34, 24, true); t(36, 'data'); v.setUint32(40, size, true); return b;
  }
  // Un pedazo de la grabación, en segundos. Se corta en la muestra exacta y sin volver a leer el sonido.
  // Siempre un número par de muestras: WebKit (probado en Linux) abre vacío un WAV de 24 bits con bytes impares. La que sobra no suena: cada clip dura lo suyo.
  function wav(tape, from, to) {
    const { rate, chans, frames, pcm } = tape, a = Math.max(0, Math.min(frames, Math.round(from * rate))), end = Math.max(a, Math.min(frames, Math.round(to * rate))), z = (end - a) % 2 ? end + (end < frames ? 1 : -1) : end, w = chans * 3;
    return new Blob([head(z - a, chans, rate), pcm.slice(a * w, z * w)], { type: 'audio/wav' });
  }
  // Qué lados guardar. Un micrófono llega igual por los dos, o solo por el lado de su entrada: queda al centro y no en una oreja.
  // e: [energía izquierda, energía derecha]; same: los dos lados son iguales.
  function sides(e, same) { if (same) return 'l'; const [l, r] = e; return l < r * 1e-4 ? 'r' : r < l * 1e-4 ? 'l' : 'lr'; }

  // ── El tiempo ──
  // Uno toca con lo que oye: lo que se oye sale tarde, y lo que se toca entra tarde. Cuánto hay que correr la grabación, en segundos.
  // out: lo que dice el navegador que tarda la salida; into: la entrada; gauge: lo medido en este equipo con esa entrada { late, out }; nudge: lo que la persona ajustó, en ms. Con medida, solo cuenta lo que ajustó después de medir (gauge.nudge).
  const lateness = ({ out, into, gauge, nudge }) => Math.max(0, Math.min(.5, gauge ? gauge.late + (out - gauge.out) + (gauge.nudge == null ? 0 : ((Number(nudge) || 0) - gauge.nudge) / 1000) : Math.min(.25, (out || 0) + (into || 0)) + (Number(nudge) || 0) / 1000));
  // Reparte la grabación en las partes de la canción. marks: [{ key, label, from, to }]; song: dónde empieza a contar; skip: lo que se oyó antes de ese punto; dur: todo lo grabado.
  // Devuelve [{ key, label, song, from, to, skip }]: from y to, qué parte de la grabación; skip, lo que queda escondido al comienzo.
  function share(marks, song, skip, dur) {
    const end = song + dur - skip, gap = .05, hit = marks.filter((m) => m.to > song + gap && m.from < end - gap); if (!hit.length) return [{ key: null, song, from: 0, to: dur, skip }];
    return hit.map((m, i) => { const at = i ? m.from : Math.max(m.from, song), from = i ? skip + at - song : 0; return { key: m.key, label: m.label, song: at, from, to: i === hit.length - 1 ? dur : skip + m.to - song, skip: i ? 0 : skip + at - song }; });
  }
  // Las vueltas de una grabación: cada vez que la canción arrancó o volvió a empezar, lo que sigue va en otro lugar.
  // tape: { t0, dur, late, marks: [{ ctx, song }] }; line: dónde está la línea, para lo que se graba sin música.
  // Devuelve [{ song, from, to, skip, over }]: over, los segundos de la canción que se volvieron a grabar después.
  function laps({ t0, dur, late, marks }, line) {
    const at = marks.map((m) => m.ctx + late - t0), out = []; if (!marks.length || at[0] > dur - .1) return [{ song: line, from: 0, to: dur, skip: 0, over: [] }];
    marks.forEach((m, i) => { const to = i < marks.length - 1 ? Math.min(dur, at[i + 1]) : dur, wait = i ? 0 : Math.max(0, at[0]), hide = wait > .5; // el retraso se corta; una espera larga antes de ▶ se guarda escondida
      const from = hide ? 0 : Math.max(0, at[i]), lap = { song: m.song + Math.max(0, -at[i]), from, to, skip: hide ? wait : 0, over: [] }; if (to - from - lap.skip > .15 || (i === marks.length - 1 && !out.length)) out.push(lap); });
    out.forEach((a, i) => { a.over = out.slice(i + 1).map((b) => [b.song, b.song + b.to - b.from - b.skip]); }); return out;
  }
  // Lo que queda de un tramo después de quitarle otros.
  const minus = (one, others) => others.reduce((l, [a, z]) => l.flatMap(([x, y]) => [[x, Math.min(y, a)], [Math.max(x, z), y]].filter(([p, q]) => q - p > .02)), [one]);
  if (typeof module !== 'undefined' && module.exports) { module.exports = { pack, weave, head, wav, sides, lateness, share, laps, minus }; return; }

  // ── El micrófono ──
  // Si el equipo se atora, el navegador se salta pedacitos sin avisar: se dejan en silencio, para que todo lo que sigue no quede corrido.
  const TAP = `registerProcessor('s936-grabar',class extends AudioWorkletProcessor{
constructor(o){super();this.n=0;this.hueco=0;this.c=Array.from({length:o.processorOptions.n},()=>new Float32Array(4096));this.port.onmessage=()=>{this.send();this.port.postMessage({end:true,gaps:this.hueco});this.off=true}}
send(){if(this.n){const c=this.c.map(x=>x.slice(0,this.n));this.port.postMessage({t:this.t,c},c.map(x=>x.buffer));this.n=0}}
one(i){if(!this.n)this.t=this.at/sampleRate;this.c.forEach((c,k)=>{const x=i&&(i[k]||(this.c.length===2&&i[0]));if(x)c.set(x,this.n);else c.fill(0,this.n,this.n+128)});this.n+=128;this.at+=128;if(this.n===4096)this.send()}
process(i){if(this.off)return false;if(this.at===undefined)this.at=currentFrame;if(this.at<currentFrame)this.hueco++;while(this.at<currentFrame)this.one();this.one(i[0]);return true}})`;
  let ready = null;
  function load(ctx) { if (!ready) { const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })); ready = ctx.audioWorklet.addModule(url).catch((e) => { ready = null; throw e; }); } return ready; }
  // Empieza a grabar. Devuelve { end(pick) }, que entrega { t0, rate, chans, frames, dur, peak, pcm }.
  // pick: nada, todo lo que entró; un número, solo esa entrada; 'dos', además tapes: [{ pcm, peak, chans: 1 }], una por entrada.
  // plan: [{ lane, side }], si cada entrada va a su canal. Con la tarjeta completa (aplicación de Windows y Mac) pueden ser más de dos.
  async function start(ctx, stream, plan) {
    await load(ctx); if (ctx.state !== 'running') await ctx.resume();
    // En la aplicación de Windows y Mac, la tarjeta entrega con una reserva para que nunca falte sonido: ese comienzo no cuenta y al final se espera lo mismo.
    const safe = await root.Studio936Entradas?.segura?.(ctx, stream, plan).catch(() => null), spare = safe ? safe.reserva : 0, from = safe?.lados || [0, 1], N = from.length;
    const src = safe ? safe.nodo : ctx.createMediaStreamSource(stream), tap = new AudioWorkletNode(ctx, 's936-grabar', { numberOfOutputs: 1, channelCount: N, channelCountMode: 'explicit', channelInterpretation: safe?.lados ? 'discrete' : 'speakers', processorOptions: { n: N } }), hush = ctx.createGain(), rate = ctx.sampleRate;
    const B = from.map(() => []), energy = from.map(() => 0), tops = from.map(() => 0); let t0 = null, near = from.map(() => []), n = 0, frames = 0, peak = 0, same = N > 1, done = null, gaps = 0, skip = Math.round(spare * rate);
    const join = (l) => { const x = new Float32Array(n); let p = 0; l.forEach((c) => { x.set(c, p); p += c.length; }); return x; };
    const flush = () => { if (!n) return; const bits = near.map((l) => pack(join(l))); bits.forEach((x, k) => B[k].push(new Blob([x]))); api.keep?.({ sides: bits.map((x) => x.buffer), frames: n, t0, tops: [...tops], energy: [...energy], same }); frames += n; near = from.map(() => []); n = 0; };
    tap.port.onmessage = ({ data: d }) => {
      if (d.end) { gaps = d.gaps; done?.(); return; } if (t0 === null) t0 = d.t;
      if (skip) { const k = Math.min(skip, d.c[0].length); skip -= k; d.c = d.c.map((x) => x.subarray(k)); if (!d.c[0].length) return; }
      d.c.forEach((c, k) => { let top = tops[k], e = 0; for (let i = 0; i < c.length; i++) { const x = c[i], p = Math.abs(x); if (p > top) top = p; e += x * x; } tops[k] = top; energy[k] += e; if (k && same) for (let i = 0; i < c.length; i++) if (Math.abs(c[i] - d.c[0][i]) > 1e-6) { same = false; break; } near[k].push(c); });
      n += d.c[0].length; if (n >= BLOCK * rate) flush();
    };
    hush.gain.value = 0; src.connect(tap); tap.connect(hush); hush.connect(ctx.destination);
    // keep(pedazo): lo pone js/rescate.js, para ir dejando en el disco lo que entra. flush: que lo último quede ya.
    const api = { keep: null, from, flush: () => flush(), async end(pick) {
      if (spare) await new Promise((ok) => setTimeout(ok, spare * 1000 + 30)); await new Promise((ok) => { done = ok; tap.port.postMessage(0); setTimeout(ok, 600); }); tap.port.onmessage = null; [src, tap, hush].forEach((x) => { try { x.disconnect(); } catch (_) {} }); gaps += safe?.faltas() || 0; safe?.fin(); flush();
      peak = Math.max(...tops); const one = from.indexOf(pick) >= 0, way = one || N < 2 ? 'l' : sides(energy, same), tapes = []; from.forEach((s, k) => { tapes[s] = { pcm: new Blob(B[k]), peak: tops[k], chans: 1 }; }); const [L, R] = B, parts = one ? B[from.indexOf(pick)] : way === 'r' ? R : L; if (pick !== 'dos' && way === 'lr') for (let i = 0; i < L.length; i++) { const [l, r] = await Promise.all([L[i].arrayBuffer(), R[i].arrayBuffer()]); parts[i] = new Blob([weave(new Uint8Array(l), new Uint8Array(r))]); }
      return { t0: t0 ?? ctx.currentTime, rate, chans: way === 'lr' && pick !== 'dos' ? 2 : 1, frames, dur: frames / rate, peak: one ? tops[from.indexOf(pick)] : peak, gaps, pcm: new Blob(parts), same, tapes: pick === 'dos' ? tapes : null };
    } }; return api;
  }
  // El retraso de este equipo. Si se midió en la Consola con esta entrada, se usa esa medida.
  function late(ctx, stream) {
    const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_) { return {}; } }, name = root.Studio936Entrada?.name(stream) || '', gauge = read('s936_consola_retraso_v1')[name];
    return lateness({ gauge, out: gauge ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : ctx.outputLatency || ctx.baseLatency || 0, into: Number(stream.getAudioTracks()[0]?.getSettings?.().latency) || 0, nudge: read('s936_capas_gusto_v1').late });
  }
  // Lo mismo sin el ajuste de la persona, para quien lo suma aparte (Mi voz, Tus capas, Looper).
  const base = (ctx, stream) => late(ctx, stream) - (Number((() => { try { return JSON.parse(localStorage.getItem('s936_capas_gusto_v1')).late; } catch (_) { return 0; } })()) || 0) / 1000;
  // La nube recibe hasta 25 MB por toma. Una más grande viaja en FLAC de 24 bits, idéntica (exact). Si ni así cabe (más de unos 5 minutos de una voz sin parar),
  // va esta copia de 16 bits para no esperar, y la original completa sube por pedazos con «Mi nube» (js/respaldo.js).
  async function light(blob) {
    const v = new DataView(await blob.slice(0, 44).arrayBuffer()); if (v.getUint32(0) !== 0x52494646 || v.getUint16(34, true) !== 24) return blob;
    const { flac } = await import(new URL('js/separar-flac.js', document.baseURI).href), chans = v.getUint16(22, true), rate = v.getUint32(24, true), w = chans * 3, total = Math.floor(v.getUint32(40, true) / w), file = flac(rate, total), step = rate * 2;
    for (let i = 0; i < total; i += step) {
      const d = new DataView(await blob.slice(44 + i * w, 44 + Math.min(total, i + step) * w).arrayBuffer()), n = d.byteLength / w, l = new Int16Array(n), r = chans > 1 ? new Int16Array(n) : l, at = (p) => Math.min(32767, Math.round(((d.getInt8(p + 2) << 16) | d.getUint16(p, true)) / 256));
      for (let k = 0; k < n; k++) { l[k] = at(k * w); if (chans > 1) r[k] = at(k * w + 3); } file.add(l, r); await new Promise((ok) => setTimeout(ok, 0));
    }
    return file.end();
  }
  // La misma grabación de 24 bits en FLAC: idéntica, muestra por muestra, y pesa menos. Null si no es un WAV de 24 bits.
  async function exact(blob) {
    const v = new DataView(await blob.slice(0, 44).arrayBuffer()); if (v.byteLength < 44 || v.getUint32(0) !== 0x52494646 || v.getUint16(34, true) !== 24) return null;
    const { flac } = await import(new URL('js/separar-flac.js', document.baseURI).href), chans = v.getUint16(22, true), rate = v.getUint32(24, true), w = chans * 3, total = Math.floor(v.getUint32(40, true) / w); if (chans > 2 || total >= 2 ** 32) return null; const file = flac(rate, total, { bits: 24, chans }), step = rate;
    for (let i = 0; i < total; i += step) {
      const d = new DataView(await blob.slice(44 + i * w, 44 + Math.min(total, i + step) * w).arrayBuffer()), n = d.byteLength / w, l = new Int32Array(n), r = chans > 1 ? new Int32Array(n) : l, at = (p) => (d.getInt8(p + 2) << 16) | d.getUint16(p, true);
      for (let k = 0; k < n; k++) { l[k] = at(k * w); if (chans > 1) r[k] = at(k * w + 3); } file.add(l, r); await new Promise((ok) => setTimeout(ok, 0));
    }
    return file.end();
  }
  root.Studio936Grabar = { exact, weave, sides, start, late, base, wav, share, laps, minus, light };
})(typeof window !== 'undefined' ? window : globalThis);
