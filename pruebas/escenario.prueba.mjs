// El Escenario: el audio se vuelve MP3, y la página del enlace puede hablar solo con lo suyo. Lo del servidor se prueba en studio936-composer-api.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const R = new URL('../', import.meta.url), read = (p) => fs.readFileSync(new URL(p, R), 'utf8');

test('la canción sale en MP3 y dice cuánto va', () => {
  const said = [], w = { postMessage: (m) => said.push(m), Int16Array, Int32Array, Uint8Array, Float32Array, Float64Array, ArrayBuffer, Math }; w.self = w; vm.runInNewContext(read('libreria/mp3-trabajo.js'), w);
  const n = 44100 * 9, L = Float32Array.from({ length: n }, (_, i) => Math.sin(i / 20) * 1.6), R2 = L.slice(); w.onmessage({ data: { L, R: R2, rate: 44100 } });
  const out = said.at(-1).mp3; assert.ok(out, JSON.stringify(said.at(-1))); const size = out.reduce((s, b) => s + b.length, 0); assert.equal(out[0][0], 255); assert.ok(size > 200000 && size < 235000, String(size)); assert.ok(said.some((m) => m.part > 0 && m.part < 1));
});
test('la página del enlace solo habla con la nube del estudio y YouTube, y no usa claves', () => {
  const h = read('escenario/index.html'), csp = /Content-Security-Policy" content="([^"]+)"/.exec(h)[1], hosts = [...new Set([...csp.matchAll(/https:\/\/([\w.-]+)/g)].map((m) => m[1]))].sort();
  assert.deepEqual(hosts, ['fonts.googleapis.com', 'fonts.gstatic.com', 'i.ytimg.com', 'studio936-escenario-api.ripuz.workers.dev', 'www.youtube-nocookie.com']); assert.match(csp, /script-src 'self';/); assert.ok(!/unsafe-eval/.test(csp));
  assert.equal(/libreria\.css\?v=(\d+)/.exec(h)[1], /libreria\.css\?v=(\d+)/.exec(read('index.html'))[1]); assert.ok(fs.existsSync(new URL('escenario/portada.jpg', R)));
});
test('la licencia del MP3 va con el archivo', () => { assert.match(read('libreria/mp3-trabajo.js'), /LGPL-3\.0/); assert.match(read('libreria/lamejs-LICENSE.txt'), /GNU LESSER GENERAL PUBLIC LICENSE/); });
