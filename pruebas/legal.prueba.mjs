// node pruebas/legal.prueba.mjs — los términos y la privacidad: completos, sin datos personales, y apagados mientras les falte algo.
import assert from 'node:assert'; import fs from 'node:fs'; import { TEXTOS } from '../legal/src/textos.mjs'; import { constancia } from '../legal/src/constancia.mjs'; import { DATOS, HUECOS, VERSION, faltan, listo, seVe } from '../legal/src/datos.mjs';
const todo = JSON.stringify(TEXTOS), lleno = Object.fromEntries(Object.keys(HUECOS).map((k) => [k, 'x']));
for (const t of TEXTOS) { assert.equal(new Set(t.s.map((s) => s.id)).size, t.s.length); for (const s of t.s) assert.ok(s.n && /[.?]$/.test(s.c) && s.p.length, t.id + ': ' + s.id); }
const usados = new Set([...todo.matchAll(/\{(\w+)\}/g)].map((m) => m[1])); assert.deepEqual([...usados].sort(), Object.keys(HUECOS).sort(), 'cada hueco se usa y cada uso tiene su hueco');
// La ley pide que un contrato así no tenga espacios en blanco: con uno solo, o sin el abogado, no se le muestra a nadie.
assert.equal(listo({ ...lleno, revisado: true }), true); assert.equal(listo({ ...lleno, revisado: false }), false); for (const k of Object.keys(HUECOS)) assert.equal(listo({ ...lleno, [k]: ' ', revisado: true }), false, k); assert.equal(seVe(), listo());
assert.ok(!/[\w.]+@[\w.]+/.test(todo), 'ningún correo escrito en el texto'); assert.ok(!/@(gmail|hotmail|outlook|yahoo|icloud)\./i.test(DATOS.correo), 'un correo del estudio, no uno personal');
// Cada empresa a la que el servidor le manda algo está nombrada en la política. Si se suma otra, se agrega aquí y allá.
const pol = JSON.stringify(TEXTOS[1]); for (const n of ['Cloudflare', 'GitHub', 'Anthropic', 'OpenAI', 'Music AI', 'RoEx', 'Resend', 'Autopilot', 'Too Lost', 'Google', 'YouTube', 'Radio Browser']) assert.ok(pol.includes(n), 'falta ' + n);
const api = process.env.API || new URL('../../studio936-composer-api', import.meta.url).pathname; if (fs.existsSync(api + '/src')) {
  const DE = { 'api.anthropic.com': 'Anthropic', 'api.openai.com': 'OpenAI', 'api.resend.com': 'Resend', 'tonn.roexaudio.com': 'RoEx', 'api.music.ai': 'Music AI', 'toolost.com': 'Too Lost', 'api.toolost.com': 'Too Lost', 'api-sandbox.toolost.com': 'Too Lost', 'www.youtube.com': 'YouTube' }, PROPIAS = ['ipuztechnology.github.io'];
  const fuera = new Set(fs.readdirSync(api + '/src').filter((f) => f.endsWith('.js')).flatMap((f) => [...fs.readFileSync(api + '/src/' + f, 'utf8').replace(/^\s*\/\/.*$/gm, '').matchAll(/["'`]https:\/\/([a-z0-9.-]+\.[a-z]+)/g)].map((m) => m[1])));
  for (const h of fuera) assert.ok(DE[h] || PROPIAS.includes(h), 'el servidor habla con «' + h + '» y la política de privacidad no lo dice');
}
// La constancia: cambia con una letra del texto o con un dato de la empresa, y cada texto lleva su versión.
const [t0, p0] = await constancia(), [t1] = await constancia([{ ...TEXTOS[0], n: 'Otro' }]), [t2] = await constancia(TEXTOS, lleno); assert.deepEqual([t0.id, p0.id, t0.version, p0.version], ['terminos', 'privacidad', VERSION.terminos, VERSION.privacidad]); assert.match(t0.huella, /^[a-f0-9]{64}$/); assert.equal(new Set([t0, p0, t1, t2].map((x) => x.huella)).size, 4);
assert.equal(faltan(lleno).length, 0); console.log('TODO BIEN');
