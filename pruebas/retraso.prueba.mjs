// node pruebas/retraso.prueba.mjs — medir cuánto tarda el sonido en salir y volver a entrar.
import { compare } from '../libreria/src/retraso.mjs';
let bad = 0; const ok = (n, c, x = '') => { console.log((c ? 'BIEN  ' : 'FALLA ') + n + '  ' + x); if (!c) bad++; }, R = 44100, n = Math.round(.03 * R), x = new Float32Array(n);
for (let i = 0; i < n; i++) { const t = i / R; x[i] = .7 * Math.sin(2 * Math.PI * (900 * t + 70000 * t * t)) * Math.sin(Math.PI * i / n) ** 2; }
const make = (late, noise, loud) => { const a = new Int16Array(R * 11), b = new Int16Array(R * 11); for (let i = 0; i < b.length; i++) b[i] = (Math.random() - .5) * noise * 65536; for (let k = 0; k < 8; k++) { const p = 13000 + k * 26460; for (let i = 0; i < n; i++) { a[2 * (p + i)] = x[i] * 32767; b[2 * (p + late + i)] += x[i] * loud * 32767; if (late + 900 < 20000) b[2 * (p + late + 900 + i)] += x[i] * loud * 12000; } } return [a, b, x]; };
for (const [late, noise, loud] of [[441, 0, .5], [5512, .02, .1], [15000, .01, .05], [2000, .1, .15]]) { const r = compare(...make(late, noise, loud)); ok('retraso de ' + late + ' muestras', r != null && Math.abs(r - late) <= 3, r); }
ok('sin golpes en el micrófono, no inventa', compare(...make(3000, .05, 0)) === null); console.log(bad ? 'FALLAS ' + bad : 'TODO BIEN'); process.exit(bad ? 1 : 0);
