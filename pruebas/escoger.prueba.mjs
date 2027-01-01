// node pruebas/escoger.prueba.mjs — la clasificación: cada instrumento y cada estilo del estudio está, una sola vez, y todos tienen qué tocar para oírse.
import fs from 'fs';
import { FAMILIES, STYLES, inFamily, familyOf, phrase, barsFor } from '../escoger/src/catalogo.mjs';
import { EN, IGUAL } from '../escoger/src/ingles.mjs';
import { bpmFor, nameOf } from '../libreria/src/banda.mjs';
let bad = 0; const ok = (n, c, x) => { console.log((c ? 'BIEN  ' : 'FALLA ') + n + (c || x == null ? '' : '  ' + x)); if (!c) bad++; };
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), options = (id) => { const i = html.indexOf('<select id="' + id + '"'); return [...html.slice(i, html.indexOf('</select>', i)).matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]); };
const all = FAMILIES.flatMap(inFamily).map((x) => x[0]), opts = options('instrumentSelect').filter((x) => x !== 'drums'), styles = STYLES.flatMap((g) => g[1]).map((x) => x[0]);
ok('están todos los instrumentos', opts.every((x) => all.includes(x)), opts.filter((x) => !all.includes(x))); ok('ninguno sobra: todos se pueden escoger', all.every((x) => opts.includes(x)), all.filter((x) => !opts.includes(x))); ok('ninguno repetido', new Set(all).size === all.length);
ok('ukelele, tres, banjo, acordeón, gaitas y millo son típicos', ['ukulele', 'tres', 'banjo', 'acordeon', 'gaita', 'gaitaMacho', 'millo'].every((x) => familyOf(x)[0] === 'tipicos')); ok('el contrabajo está con los bajos', familyOf('contrabajo')[0] === 'bass'); ok('el tiple, con sus dos maneras', ['tiple', 'tipleSolo'].every((x) => familyOf(x)?.[0] === 'tipicos'));
const st = options('styleSelect'); ok('están todos los estilos, una vez', st.length === styles.length && st.every((x) => styles.includes(x)), st.filter((x) => !styles.includes(x))); ok('la banda sabe tocarlos', styles.every((x) => nameOf(x) !== x || bpmFor(x) !== 110), styles.filter((x) => nameOf(x) === x));
ok('cada uno tiene su frase, corta y en su altura', all.every((x) => { const l = phrase(x); return l.length > 3 && l.every((n) => n.midi > 27 && n.midi < 97 && n.dur > 0 && n.vel > 0 && n.at + n.dur < 4); })); ok('la cumbia se oye completa', barsFor('cumbia', 95) === 8 && barsFor('house', 124) === 4 && barsFor('bolero', 84) === 2);
const words = [...FAMILIES.flatMap(([, name, , groups]) => [name, ...groups.flatMap(([g, l]) => [g, ...l.flatMap((x) => x.slice(1, 3))])]), ...STYLES.flatMap(([g, l]) => [g, ...l.map((x) => x[1])])], dry = words.filter((x) => !EN[x] && !IGUAL.includes(x)); ok('todo se lee también en inglés (escoger/src/ingles.mjs)', !dry.length, dry);
ok('arriba en el Composer no quedan listas a la vista', /\.is-react>select\{display:none!important\}/.test(fs.readFileSync(new URL('../escoger/escoger.css', import.meta.url), 'utf8')) && fs.readFileSync(new URL('../caliope/src/estudio.mjs', import.meta.url), 'utf8').includes('.es-sel.is-estilo'));
console.log(bad ? 'FALLAS ' + bad : 'TODO BIEN'); process.exit(bad ? 1 : 0);
