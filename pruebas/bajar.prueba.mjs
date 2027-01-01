// node pruebas/bajar.prueba.mjs — lo que se baja es la versión que se empaca, y cada equipo recibe lo suyo.
import assert from 'node:assert'; import fs from 'node:fs'; import { VERSION, ARCHIVO, equipoDe } from '../libreria/src/instaladores.mjs';
const lee = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
assert.equal(VERSION, JSON.parse(lee('escritorio/package.json')).version, 'sube la versión en libreria/src/instaladores.mjs y en escritorio/package.json a la vez');
assert.deepEqual(Object.values(ARCHIVO).map((a) => a.f), [`Studio-9-36-Windows-${VERSION}.exe`, `Studio-9-36-Mac-arm64-${VERSION}.zip`, `Studio-9-36-Mac-x64-${VERSION}.zip`]); for (const a of Object.values(ARCHIVO)) assert.ok(a.url.startsWith('https://github.com/IPUZTechnology/Studio936-Composer/releases/download/escritorio-v') && a.url.endsWith('/' + a.f));
const casco = JSON.parse(lee('escritorio/casco.json')); assert.equal(casco.version, VERSION, 'sube la versión también en escritorio/casco.json'); if (casco.windows) assert.equal(casco.windows.archivo, ARCHIVO.win.f);
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
assert.equal(equipoDe('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140', 10), 'win'); assert.equal(equipoDe(MAC, 0), 'mac'); assert.equal(equipoDe(MAC, 5), 'tableta', 'el iPad dice ser Mac'); assert.equal(equipoDe('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5), 'tableta'); assert.equal(equipoDe('Mozilla/5.0 (Linux; Android 15; Pixel)', 5), 'tableta'); assert.equal(equipoDe('Mozilla/5.0 (X11; Linux x86_64)'), 'otro');
console.log('TODO BIEN');
