// Oye las notas de un canal, aparte, para que la pantalla no se trabe. Entra { x, kind }: el canal en mono a 22050 y qué instrumento es.
// Salen { step } (0 a 1) y al final { notes: [{ a, b, midi, v }] } en segundos.
import * as ort from '../vendor/ort/ort.webgpu.min.mjs';
import './oido-notas.js?v=2';

const { read, RANGE, WIN, STEP, EDGE, FRAMES, KEYS } = globalThis.Studio936OidoNotas;
onmessage = async ({ data: d }) => {
  try {
    ort.env.wasm.wasmPaths = new URL('../vendor/ort/', import.meta.url).href; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1; ort.env.logLevel = 'error';
    const model = await fetch(new URL('../vendor/basic-pitch/nmp.onnx', import.meta.url)); if (!model.ok) throw new Error('sin modelo');
    const session = await ort.InferenceSession.create(new Uint8Array(await model.arrayBuffer()), { executionProviders: ['wasm'] }), pad = (WIN - STEP) / 2, count = Math.ceil((d.x.length + pad) / STEP), on = new Float32Array(count * FRAMES * KEYS), note = new Float32Array(on.length);
    for (let w = 0; w < count; w++) {
      const from = w * STEP - pad, x = new Float32Array(WIN); x.set(d.x.subarray(Math.max(0, from), Math.max(0, from + WIN)), Math.max(0, -from));
      // Donde el instrumento calla no hay nada que oír.
      let top = 0; for (let i = 0; i < WIN; i += 7) top = Math.max(top, Math.abs(x[i])); if (top < .004) continue;
      const r = await session.run({ 'serving_default_input_2:0': new ort.Tensor('float32', x, [1, WIN, 1]) }), cut = [EDGE * KEYS, (EDGE + FRAMES) * KEYS];
      on.set(r['StatefulPartitionedCall:2'].data.subarray(...cut), w * FRAMES * KEYS); note.set(r['StatefulPartitionedCall:1'].data.subarray(...cut), w * FRAMES * KEYS); Object.values(r).forEach((t) => t.dispose()); if (w % 4 === 0) postMessage({ step: w / count });
    }
    postMessage({ notes: read(on, note, RANGE[d.kind] || RANGE.piano) });
  } catch (e) { postMessage({ error: String(e?.message || e) }); }
};
