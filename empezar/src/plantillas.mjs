// Con qué arranca cada estilo: su forma, sus acordes, su tono y su tempo. Aquí no hay pantalla ni sonido: se prueba en pruebas/empezar.prueba.mjs.
// Un compás por acorde, separados con «|». «x2» repite el renglón. Los tempos salen de la banda de la consola (libreria/src/banda.mjs), sin pasar de 160, que es el tope del estudio.
// En la salsa un compás del estudio son los dos de la clave: por eso va a 92 y cada acorde dura uno.
import { bpmFor } from '../../libreria/src/banda.mjs';
// El tempo va en negras por minuto. Cuánto se puede mover lo dice el compás del estilo (js/compas.js).
const CUATRO = { id: '4/4', n: 4, pulso: 4 }, C = () => globalThis.Studio936Compas;
export const compasDe = (id) => C()?.de(id) || CUATRO, topeDe = (id) => C()?.topes(compasDe(id)) || [60, 160];
// Lo que se muestra: en 6/8 se cuenta la negra con puntillo, como la cuenta el músico.
export const seVe = (id, bpm) => Math.round(bpm * 4 / compasDe(id).pulso);
const cabe = (id, v) => { const [a, b] = topeDe(id); return Math.max(a, Math.min(b, v)); };
export const mueve = (id, bpm, d) => cabe(id, (seVe(id, bpm) + d) * compasDe(id).pulso / 4);
export const tempoDe = (id) => cabe(id, bpmFor(id));

// Formas: [llave de la parte, nombre, compases, qué acordes lleva]. La llave dice qué tanto toca la banda: coros y solos van completos; los versos dejan sitio para cantar.
const FORMAS = {
  cancion: [['intro', 'Intro', 4, 'intro'], ['verse', 'Verso', 8, 'a'], ['prechorus', 'Pre-coro', 4, 'pre'], ['chorus', 'Coro', 8, 'b'], ['verse2', 'Verso 2', 8, 'a'], ['chorus2', 'Coro 2', 8, 'b'], ['bridge', 'Puente', 4, 'c'], ['chorus3', 'Coro final', 8, 'b']],
  son: [['intro', 'Intro', 4, 'intro'], ['verse', 'Verso', 8, 'a'], ['chorus', 'Coro', 8, 'b'], ['verse2', 'Verso 2', 8, 'a'], ['solo', 'Montuno', 8, 'c'], ['chorus2', 'Coro final', 8, 'b'], ['outro', 'Cierre', 4, 'fin']],
  tema: [['intro', 'Intro', 4, 'intro'], ['verse', 'Tema A', 8, 'a'], ['verse2', 'Tema A2', 8, 'a'], ['bridge', 'Tema B', 8, 'b'], ['solo', 'Solo', 8, 'a'], ['verse3', 'Tema final', 8, 'fin']],
  blues: [['intro', 'Intro', 4, 'intro'], ['verse', 'Vuelta 1', 12, 'a'], ['verse2', 'Vuelta 2', 12, 'a'], ['solo', 'Solo', 12, 'a'], ['verse3', 'Vuelta final', 12, 'fin']],
  pista: [['intro', 'Entrada', 8, 'intro'], ['prechorus', 'Subida', 4, 'pre'], ['chorus', 'Golpe', 8, 'a'], ['bridge', 'Respiro', 8, 'b'], ['prechorus2', 'Subida 2', 4, 'pre'], ['chorus2', 'Golpe 2', 8, 'a'], ['outro', 'Salida', 4, 'fin']],
};
FORMAS.gaitas = FORMAS.son.map((p) => (p[0] === 'solo' ? ['solo', 'Gaitas', 8, 'c'] : p));
FORMAS.andina = [['intro', 'Introducción', 4, 'intro'], ['verse', 'Primera parte', 8, 'a'], ['chorus', 'Segunda parte', 8, 'b'], ['solo', 'Interludio', 8, 'c'], ['verse2', 'Primera parte 2', 8, 'a'], ['chorus2', 'Final', 8, 'b']];
FORMAS.norte = FORMAS.son.map((p) => (p[0] === 'solo' ? ['solo', 'Acordeón', 8, 'c'] : p));
// Con acordeón y con dos guitarras. El corrido tumbado va en compases de tres, cortos: por eso sus partes llevan el doble.
FORMAS.vallenato = FORMAS.son.map((p) => (p[0] === 'solo' ? ['solo', 'Acordeón', 8, 'c'] : p));
FORMAS.bachata = FORMAS.son.map((p) => (p[0] === 'solo' ? ['solo', 'Mambo', 8, 'c'] : p));
FORMAS.tumbado = [['intro', 'Intro', 8, 'intro'], ['verse', 'Verso', 16, 'a'], ['chorus', 'Coro', 16, 'b'], ['solo', 'Requinto', 8, 'intro'], ['verse2', 'Verso 2', 16, 'a'], ['chorus2', 'Coro final', 16, 'b'], ['outro', 'Cierre', 8, 'fin']];
FORMAS.popular = FORMAS.son.map((p) => (p[0] === 'solo' ? ['solo', 'Requinto', 8, 'c'] : p));

const SON = ['Verso', 'Coro'], TEMA = ['Tema A', 'Tema B'], PISTA = ['Golpe', 'Respiro'], PARTES = ['Primera parte', 'Segunda parte'];
// Cada uno: portada [escena, colores], tono [altura, 1 si es menor], para qué sirve, forma, cómo se llaman los dos renglones que se muestran, y los acordes.
export const PLANTILLAS = {
  // ── Latinos ──
  // Verso que baja por quintas hasta el mi séptima, coro andaluz y montuno de tres acordes.
  salsa: { arte: ['lluvia', 'fuego'], tono: [9, 1], dice: 'Piano en tumbao, metales y coro que responde', forma: 'son', ver: SON, intro: 'Am | Dm | E7 | Am', a: 'Am | Dm | G7 | C | F | Bm7b5 | E7 | E7', b: 'Am | G | F | E7 x2', c: 'Am | Dm | E7 | Am x2', fin: 'Am | Dm | E7 | Am' },
  // Tónica y dominante, como se toca con gaitas; el coro sube al cuarto grado.
  cumbia: { arte: ['rio', 'menta'], tono: [2, 1], dice: 'Tambores, gaita y acordeón', forma: 'gaitas', ver: SON, intro: 'Dm | Dm | A7 | Dm', a: 'Dm | A7 | A7 | Dm x2', b: 'Gm | Dm | A7 | Dm x2', c: 'Dm | Dm | A7 | A7 | A7 | A7 | Dm | Dm', fin: 'Gm | Dm | A7 | Dm' },
  // Los tres vallenatos. El paseo, en mayor y con el coro en el cuarto grado; el merengue, en menor; el son, de dos acordes y sin afán.
  vallenato: { arte: ['sol', 'atardecer'], tono: [10, 0], dice: 'Acordeón, caja y guacharaca: el vallenato más cantado', forma: 'vallenato', ver: SON, intro: 'Eb | Bb | F7 | Bb', a: 'Bb | Bb | F7 | F7 | F7 | F7 | Bb | Bb7', b: 'Eb | Eb | Bb | Gm | Cm | F7 | Bb | Bb', c: 'Bb | F7 | F7 | Bb | Eb | Bb | F7 | Bb', fin: 'Eb | Bb | F7 | Bb' },
  merenguev: { arte: ['rio', 'atardecer'], tono: [7, 1], dice: 'En 6/8: el vallenato que galopa, distinto del dominicano', forma: 'vallenato', ver: SON, intro: 'Cm | Gm | D7 | Gm', a: 'Gm | Gm | D7 | D7 | Cm | D7 | Gm | Gm', b: 'Bb | F7 | F7 | Bb | Cm | Gm | D7 | Gm', c: 'Gm | D7 | D7 | Gm | Cm | Gm | D7 | Gm', fin: 'Cm | Gm | D7 | Gm' },
  sonv: { arte: ['rio', 'cafe'], tono: [5, 0], dice: 'Vallenato despacio: la caja carga y el acordeón canta', forma: 'vallenato', ver: SON, intro: 'F | C7 | C7 | F', a: 'F | F | C7 | C7 | C7 | C7 | F | F', b: 'Bb | F | C7 | F x2', c: 'F | C7 | C7 | F | Bb | F | C7 | F', fin: 'Bb | F | C7 | F' },
  // El tema B abre en el cuarto grado y pasa a menor (fa, fa menor), que es el suspiro del bolero.
  bolero: { arte: ['mar', 'oceano'], tono: [0, 0], dice: 'Lento, con guitarra, cuerdas y trompeta con sordina', forma: 'tema', ver: TEMA, intro: 'Cmaj7 | Am7 | Dm7 | G7', a: 'Cmaj7 | Am7 | Dm7 | G7 | Em7 | A7 | Dm7 | G7', b: 'Fmaj7 | Fm6 | Em7 | A7 | Dm7 | Fm6 | C | G7', fin: 'Cmaj7 | Am7 | Dm7 | G7 | Em7 | A7 | Dm7 G7 | C6' },
  // Menor con dominante, y un coro que sale al relativo mayor antes de volver a sufrir.
  bachata: { arte: ['guitarra', 'neon'], tono: [4, 1], dice: 'Requinto que no para, bongó, güira y bajo', forma: 'bachata', ver: SON, intro: 'Em | C | D | B7', a: 'Em | C | D | G | Am | Em | C | B7', b: 'Am | D7 | G | C | Am | B7 | Em | Em', c: 'Em | Am | D | G | C | Am | B7 | Em', fin: 'Am | Em | B7 | Em' },
  bossa: { arte: ['cordillera', 'atardecer'], tono: [5, 0], dice: 'Guitarra suave y acordes de jazz', forma: 'tema', ver: TEMA, intro: 'Gm7 | C7 | Fmaj7 | D7', a: 'Fmaj7 | D7 | Gm7 | C7 | Am7 | D7 | Gm7 | C7', b: 'Bbmaj7 | Bbm6 | Am7 | D7 | Gm7 | Bbm6 | Fmaj7 | C7', fin: 'Fmaj7 | D7 | Gm7 | C7 | Am7 | D7 | Gm7 C7 | Fmaj7' },
  reggae: { arte: ['sol', 'selva'], tono: [7, 0], dice: 'Bajo grande y guitarra a contratiempo', forma: 'cancion', ver: SON, intro: 'G | C | G | D', a: 'G | C | G | D x2', pre: 'Am | C | D | D', b: 'Em | C | G | D x2', c: 'Am | Bm | C | D' },
  dembow: { arte: ['ciudad', 'neon'], tono: [9, 1], dice: 'Ritmo de reguetón, para rapear o cantar', forma: 'cancion', ver: SON, intro: 'Am | F | C | G', a: 'Am | F | C | G x2', pre: 'Dm | Dm | Em | Em', b: 'F | G | Em | Am x2', c: 'Dm | Am | F | E7' },
  // De tónica y dominante, cuatro compases en cada una, como los corridos; el coro abre en el cuarto grado.
  nortena: { arte: ['ruta', 'atardecer'], tono: [7, 0], dice: 'Acordeón, bajo sexto y contrabajo, para corridos', forma: 'norte', ver: SON, intro: 'C | G | D7 | G', a: 'G | G | G | D7 | D7 | D7 | D7 | G', b: 'C | C | G | G | D7 | D7 | G | G', c: 'G | G | D7 | D7 | D7 | D7 | G | G', fin: 'C | G | D7 | G' },
  // Dos compases de tres por acorde. El verso da vueltas sin cerrar; el coro cae en la dominante.
  tumbado: { arte: ['ruta', 'noche'], tono: [4, 1], dice: 'En 3/4, sin batería: requinto, guitarra, tololoche y trombones', forma: 'tumbado', ver: SON, intro: 'C | C | D | D | Em | Em | B7 | B7', a: 'Em | Em | D | D | C | C | G | G | Am | Am | Em | Em | D | D | B7 | B7', b: 'C | C | D | D | G | G | Em | Em | C | C | D | D | B7 | B7 | Em | Em', fin: 'C | C | B7 | B7 | Em | Em | Em | Em' },
  // El verso sufre en menor; el coro pasa por el relativo mayor y vuelve a caer.
  despecho: { arte: ['guitarra', 'cereza'], tono: [9, 1], dice: 'Popular colombiana: requinto, trompetas y cuerdas', forma: 'popular', ver: SON, intro: 'Dm | Am | E7 | Am', a: 'Am | Am | Dm | Dm | E7 | E7 | Am | Am', b: 'Dm | G7 | C | F | Dm | Am | E7 | Am', c: 'Dm | Am | E7 | Am x2', fin: 'Dm | Am | E7 | Am' },
  // Los dos andinos: la primera parte en menor y la segunda se abre al relativo mayor antes de volver.
  bambuco: { arte: ['cordillera', 'selva'], tono: [9, 1], dice: 'En 6/8: tiple de golpe, guitarra y un bajo que entra después del primer golpe', forma: 'andina', ver: PARTES, intro: 'Dm | Am | E7 | Am', a: 'Am | Dm | E7 | Am | Dm | G7 | C | E7', b: 'C | G7 | G7 | C | Dm | Am | E7 | Am', c: 'Dm | Am | E7 | Am x2' },
  pasillolento: { arte: ['mar', 'atardecer'], tono: [9, 1], dice: 'En 3/4, para cantar: tiple y guitarra que responden largo', forma: 'andina', ver: PARTES, intro: 'Dm | Am | E7 | Am', a: 'Am | Am | Dm | Dm | G7 | G7 | C | E7', b: 'F | C | G7 | C | Dm | Am | E7 | Am', c: 'Dm | Am | E7 | Am x2' },
  pasillo: { arte: ['guitarra', 'oro'], tono: [4, 1], dice: 'En 3/4 y rápido: tiple parejo y el bajo en el primer tiempo', forma: 'andina', ver: PARTES, intro: 'Am | Em | B7 | Em', a: 'Em | Em | B7 | B7 | Am | B7 | Em | Em', b: 'G | D7 | D7 | G | Am | Em | B7 | Em', c: 'Am | Em | B7 | Em x2' },
  // ── Con banda ──
  pop: { arte: ['flor', 'cereza'], tono: [0, 0], dice: 'Claro y moderno, con un coro que se pega', forma: 'cancion', ver: SON, intro: 'C | G | Am | F', a: 'C | G | Am | F x2', pre: 'Dm | F | G | G', b: 'F | G | Am | C | F | G | C | C', c: 'Am | Em | F | G' },
  rock: { arte: ['guitarra', 'fuego'], tono: [4, 1], dice: 'Guitarras al frente y coro grande', forma: 'cancion', ver: SON, intro: 'Em | G | D | C', a: 'Em | G | D | C x2', pre: 'Am | C | D | D', b: 'G | D | Em | C x2', c: 'C | D | Em | Em' },
  // El puente apoya en el fa: ese medio tono es el color oscuro del metal.
  metal: { arte: ['cordillera', 'noche'], tono: [4, 1], dice: 'Doble bombo y guitarra pesada', forma: 'cancion', ver: SON, intro: 'Em | Em | C | D', a: 'Em | Em | C | D x2', pre: 'C | C | D | B7', b: 'Em | C | G | D x2', c: 'Em | F | Em | F' },
  funk: { arte: ['bateria', 'oro'], tono: [9, 1], dice: 'Bajo que camina y guitarra cortada', forma: 'tema', ver: TEMA, intro: 'Am7 | D9 | Am7 | D9', a: 'Am7 | D9 x4', b: 'Fmaj7 | G | Am7 | Am7 | Fmaj7 | G | E7 | E7', fin: 'Am7 | D9 | Am7 | D9 | Am7 | D9 | Am7 | Am7' },
  ballad: { arte: ['piano', 'uva'], tono: [7, 0], dice: 'Piano y voz que crecen de a poco', forma: 'cancion', ver: SON, intro: 'G | D | Em | C', a: 'G | Bm7 | Em7 | C | G | D | C | D', pre: 'Am7 | C | D | D', b: 'C | D | Bm7 | Em7 | C | D | G | G', c: 'Em7 | Bm7 | C | D' },
  // Los doce compases de siempre, con el cuarto grado temprano. El final se queda en casa.
  blues: { arte: ['ruta', 'cafe'], tono: [9, 0], dice: 'Doce compases, para hablar y tocar', forma: 'blues', ver: ['Vuelta', 'Final'], intro: 'E7 | D7 | A7 | E7', a: 'A7 | D7 | A7 | A7 | D7 | D7 | A7 | A7 | E7 | D7 | A7 | E7', fin: 'A7 | D7 | A7 | A7 | D7 | D7 | A7 | A7 | E7 | D7 | A7 | A7' },
  jazz: { arte: ['cello', 'cafe'], tono: [10, 0], dice: 'Contrabajo, escobillas y piano', forma: 'tema', ver: TEMA, intro: 'Dm7 | G7 | Cm7 | F7', a: 'Cm7 | F7 | Bbmaj7 | G7 | Cm7 | F7 | Bbmaj7 | Bbmaj7', b: 'D7 | D7 | G7 | G7 | C7 | C7 | F7 | F7', fin: 'Cm7 | F7 | Bbmaj7 | G7 | Cm7 | F7 | Bbmaj7 | Bbmaj7' },
  // ── Electrónicos ── La subida se queda colgada del acorde que pide volver; la salida termina en casa.
  house: { arte: ['lluvia', 'neon'], tono: [9, 1], dice: 'Bombo a cada tiempo y piano de club', forma: 'pista', ver: PISTA, intro: 'Am | F | C | G x2', pre: 'F | F | G | G', a: 'Am | F | C | G x2', b: 'Am | Em | F | G x2', fin: 'Am | F | G | Am' },
  deephouse: { arte: ['mar', 'noche'], tono: [2, 1], dice: 'Cálido, con acordes largos', forma: 'pista', ver: PISTA, intro: 'Dm9 | Am9 | Bbmaj7 | Am9 x2', pre: 'Gm9 | Gm9 | Am7 | Am7', a: 'Dm9 | Am9 | Bbmaj7 | Am9 x2', b: 'Dm9 | Gm9 | Bbmaj7 | C x2', fin: 'Dm9 | Am9 | Bbmaj7 | Dm9' },
  techno: { arte: ['planeta', 'noche'], tono: [9, 1], dice: 'Oscuro, repetido, para la pista', forma: 'pista', ver: PISTA, intro: 'Am x8', pre: 'F | F | G | G', a: 'Am | Am | Am | G x2', b: 'Am | F | Am | G x2', fin: 'Am x4' },
  trance: { arte: ['aurora', 'hielo'], tono: [9, 1], dice: 'Notas con eco y subida larga', forma: 'pista', ver: PISTA, intro: 'Am | F | C | G x2', pre: 'F | F | G | G', a: 'Am | F | C | G x2', b: 'F | G | Am | Em x2', fin: 'Am | F | G | Am' },
  eurotrance: { arte: ['planeta', 'uva'], tono: [5, 1], dice: 'Melodía grande y bajo que rebota', forma: 'pista', ver: PISTA, intro: 'Fm | Db | Ab | Eb x2', pre: 'Db | Db | Eb | Eb', a: 'Fm | Db | Ab | Eb x2', b: 'Db | Eb | Fm | Fm x2', fin: 'Fm | Db | Eb | Fm' },
  electro: { arte: ['ciudad', 'oceano'], tono: [4, 1], dice: 'Sintes rotos y golpe seco', forma: 'pista', ver: PISTA, intro: 'Em | Em | C | D x2', pre: 'C | C | D | D', a: 'Em | C | G | D x2', b: 'Em | Em | C | D x2', fin: 'Em | C | D | Em' },
  dnb: { arte: ['olas', 'menta'], tono: [4, 1], dice: 'Batería rápida y bajo profundo', forma: 'pista', ver: PISTA, intro: 'Em | G | C | D x2', pre: 'Am | Am | B7 | B7', a: 'Em | C | Am | B7 x2', b: 'Em | G | C | D x2', fin: 'Em | C | B7 | Em' },
  dubstep: { arte: ['olas', 'neon'], tono: [5, 1], dice: 'Medio tiempo y bajo que ondula', forma: 'pista', ver: PISTA, intro: 'Fm | Fm | Db | C x2', pre: 'Db | Db | C7 | C7', a: 'Fm | Db | Eb | Fm x2', b: 'Fm | Fm | Db | C x2', fin: 'Fm | Db | Eb | Fm' },
  afrohouse: { arte: ['sol', 'noche'], tono: [9, 1], dice: 'Yembé y dundunes sobre el bombo', forma: 'pista', ver: PISTA, intro: 'Am9 | Am9 | Dm9 | Em7 x2', pre: 'Fmaj7 | Fmaj7 | Em7 | Em7', a: 'Am9 | Am9 | Dm9 | Em7 x2', b: 'Fmaj7 | G | Am9 | Em7 x2', fin: 'Am9 | Dm9 | Em7 | Am9' },
  afrobeats: { arte: ['sol', 'fuego'], tono: [2, 1], dice: 'Percusión suelta, para bailar suave', forma: 'cancion', ver: SON, intro: 'Dm | Bb | F | C', a: 'Dm | Bb | F | C x2', pre: 'Gm | Gm | Am | Am', b: 'Bb | C | Dm | F x2', c: 'Gm | Bb | C | C' },
};

// «Am | Dm G7 x2» → [['Am'], ['Dm', 'G7'], ['Am'], ['Dm', 'G7']]
export const compases = (t) => { const [, line, n] = t.match(/^(.*?)(?: x(\d+))?$/), one = line.split('|').map((b) => b.trim().split(/\s+/)); return Array.from({ length: Number(n) || 1 }, () => one).flat(); };
const T = () => globalThis.Studio936Tono, mod = (n) => ((n % 12) + 12) % 12;
const clave = (id, semi) => { const [root, minor] = PLANTILLAS[id].tono; return { root: mod(root + semi), minor: !!minor }; };
const ES = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
export const nombreTono = (id, semi, tono = T()) => { const k = clave(id, semi), n = tono.keyName(k).replace(/m$/, ''); return ES[n[0]] + (n[1] === '#' ? '♯' : n[1] === 'b' ? '♭' : '') + (k.minor ? ' menor' : ' mayor'); };
export const bonito = (n) => n.replace(/^([A-G])b/, '$1♭').replace(/^([A-G])#/, '$1♯').replace('m7b5', 'm7♭5');
// Los acordes de un renglón en el tono escogido. Sin moverlo quedan escritos como aquí.
export const acordes = (id, que, semi = 0, tono = T()) => { const flat = semi ? tono.flats(clave(id, semi)) : false; return compases(PLANTILLAS[id][que]).map((b) => b.map((n) => (semi ? tono.shiftName(n, semi, flat) : n))); };
export const forma = (id) => FORMAS[PLANTILLAS[id].forma];
// Los dos renglones que se muestran, sin repetir la vuelta: [[nombre, 'Am · Dm · E7 · Am'], …]
export const renglones = (id, semi, tono) => ['a', PLANTILLAS[id].b ? 'b' : 'fin'].map((q, i) => { const t = PLANTILLAS[id][q].replace(/ x\d+$/, ''), n = compases(t).length; return [PLANTILLAS[id].ver[i], acordes(id, q, semi, tono).slice(0, n).map((b) => b.map(bonito).join(' '))]; });

// Estilos donde el piano no va en el ritmo: si la persona tiene el piano, la canción nace con la guitarra. Si escogió otro instrumento, se respeta.
const TOCA = { vallenato: 'guitar', merenguev: 'guitar', sonv: 'guitar', bachata: 'guitar', tumbado: 'guitar' };

const USUAL = ['intro', 'verse', 'verse1', 'verse2', 'verse3', 'prechorus', 'chorus', 'interlude', 'solo', 'bridge', 'outro'];
// El proyecto, como lo guarda el estudio (igual que js/karaoke-daw.js). now: { instrument, viewMode, fretMode } de quien toca. Sin id: una hoja en blanco.
export function proyecto({ id, title, author = '', bpm, semi = 0, solo = false, partes, now = {}, tono = T() }) {
  const parts = (id ? forma(id).map(([section, label, bars, que]) => ({ section, label, bars, que })) : partes || [{ section: 'intro', label: 'Intro', bars: 4 }]), keys = [...new Set([...USUAL, ...parts.map((p) => p.section)])], line = parts.map(({ section, label, bars }) => ({ section, label, bars }));
  const suyo = (now.instrument || 'piano') === 'piano' && !solo ? TOCA[id] : null, style = id || 'pop', tempo = cabe(style, Math.round(bpm || (id ? tempoDe(id) : 95))), tiempos = [0, 1, 2, 3].slice(0, compasDe(style).n), beats = {}, rhythm = {};
  if (id && !solo) parts.forEach((p) => { const B = beats[p.section] = {}, R = rhythm[p.section] = {}; acordes(id, p.que, semi, tono).forEach((c, bar) => tiempos.forEach((t) => { const k = bar + '_' + t, n = t === 0 ? c[0] : t === 2 ? c[1] : ''; if (n) B[k] = n; R[k] = n ? 'hit' : 'hold'; })); });
  return { isNewSong: true, title, author, bpm: tempo, style, instrument: suyo || now.instrument || 'piano', viewMode: suyo ? 'fretboard' : now.viewMode || 'piano', ...(suyo ? { fretMode: 'guitar' } : now.fretMode ? { fretMode: now.fretMode } : {}), grooveVol: 7,
    sections: Object.fromEntries(keys.map((k) => [k, []])), lyrics: Object.fromEntries(keys.map((k) => [k, ''])), sectionSolos: {}, arrangement: line.map((x) => ({ id: 'a_' + x.section, ...x })), ...(id ? { clave: clave(id, semi) } : {}),
    chart: { version: 1, beats, rhythm, voicings: {}, heard: {} }, estructura: { meta: { title, style, bpm: tempo }, parts: line, clones: {}, notes: {} }, canales: { version: 1, takes: {}, lanes: {}, mix: {} }, ...(id && solo ? { orquesta: { ritmo: true } } : {}) };
}
