// node pruebas/publicado.prueba.js — todo archivo que la aplicación pide está en el repositorio: si git lo ignora, en la página no existe.
const assert = require('assert'), fs = require('fs'), path = require('path'), { execSync } = require('child_process'), root = path.join(__dirname, '..');
const have = new Set(execSync('git ls-files --cached', { cwd: root, encoding: 'utf8' }).split('\n')), need = new Map(), add = (from, to) => need.set(path.normalize(to.split('?')[0]), from);
for (const m of fs.readFileSync(root + '/index.html', 'utf8').matchAll(/(?:src|href)="((?!https?:|data:|#|mailto:)[^"]+\.\w+(?:\?[^"]*)?)"/g)) add('index.html', m[1]);
for (const f of fs.readdirSync(root + '/js').filter((x) => x.endsWith('.js'))) { const t = fs.readFileSync(root + '/js/' + f, 'utf8'); for (const m of t.matchAll(/new Worker\('([^']+)'/g)) add(f, m[1]); for (const m of t.matchAll(/(?:from|import) '(\.[^']+)'|new URL\('(\.\.[^']+\.\w+)'/g)) add(f, 'js/' + (m[1] || m[2])); }
for (const m of fs.readFileSync(root + '/sw.js', 'utf8').matchAll(/HERE \+ '([^']+\.\w+)'/g)) add('sw.js', m[1]);
const lost = [...need].filter(([f]) => !have.has(f)); assert(need.size > 40); assert.deepStrictEqual(lost, [], 'faltan en git'); console.log('TODO BIEN');
