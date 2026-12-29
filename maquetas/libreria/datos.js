// Canciones de muestra para la maqueta. Solo «Despertar de un Sueño» es real.
export const STEMS = [['voz', 'Voz'], ['bateria', 'Batería'], ['bajo', 'Bajo'], ['guitarra', 'Guitarra'], ['piano', 'Piano']];
const s = (id, t, a, key, bpm, dur, scene, c, kinds, stems = true) => ({ id, t, a, key, bpm, dur, scene, c, kinds, stems });
export const SONGS = [
  s('sueno', 'Despertar de un Sueño', 'Rafael Ipuz', 'Sol', 95, 214, 'sol', ['#1b1450', '#e4506e', '#ffc36a'], ['comp', 'kara']),
  s('luna', 'Luna de sal', 'Rafael Ipuz', 'La m', 84, 251, 'mar', ['#03182b', '#0e6e90', '#cdf4ff'], ['comp', 'kara']),
  s('cafe', 'Café a medianoche', 'Rafael Ipuz', 'Re m', 102, 198, 'guitarra', ['#1d0d0a', '#a8431d', '#ffd08a'], ['comp', 'audio'], false),
  s('sur', 'Carretera al sur', 'Rafael Ipuz', 'Mi', 124, 232, 'ruta', ['#2a0f58', '#ff6238', '#ffd66e'], ['audio', 'kara']),
  s('circo', 'Marcha del circo triste', 'Rafael Ipuz', 'Do m', 110, 176, 'circo', ['#35081c', '#cf2740', '#ffe2b4'], ['comp', 'audio']),
  s('neon', 'Neón', 'Rafael Ipuz', 'Fa m', 124, 263, 'ciudad', ['#0a0526', '#7430f5', '#35efff'], ['audio', 'kara']),
  s('rio', 'Río abajo', 'Rafael Ipuz', 'Sol', 92, 205, 'rio', ['#03231e', '#0d9a78', '#d9ffb4'], ['comp', 'kara']),
  s('tren', 'La última estación', 'Rafael Ipuz', 'Si m', 76, 287, 'piano', ['#0d1836', '#3a68d2', '#f6ead2'], ['comp', 'kara']),
  s('ensayo', 'Ensayo del jueves', 'Lista de YouTube', '', 0, 1840, 'bateria', ['#161616', '#c4452e', '#ffcf9e'], ['rock'], false),
  s('solos', 'Solos que me gustan', 'Lista de YouTube', '', 0, 2610, 'cello', ['#1c0f2e', '#8b3fb4', '#ffc7ea'], ['rock'], false),
  s('jazz', 'Jazz de noche', 'Emisora', '', 0, 0, 'mar', ['#0b0f2b', '#4b4fc4', '#ffd9a0'], ['radio'], false),
  s('salsa', 'Salsa brava', 'Emisora', '', 0, 0, 'sol', ['#3b0a12', '#f0512f', '#ffe27a'], ['radio'], false)
];
export const PARTS = [['Intro', 4, '#5dcaa5'], ['Verso 1', 8, '#afa9ec'], ['Coro', 8, '#f0997b'], ['Verso 2', 8, '#afa9ec'], ['Coro 2', 8, '#f0997b'], ['Puente', 4, '#7bc3e8'], ['Final', 4, '#c99ce0']];
export const MENU = [['inicio', 'Inicio'], ['comp', 'Composiciones'], ['audio', 'Audios'], ['kara', 'Karaokes'], ['rock', 'Rockola'], ['radio', 'Radio'], ['esc', 'Escenario']];
export const BEATS = ['Funk', 'Rock', 'House', 'Techno', 'Trance', 'Drum & Bass', 'Dubstep', 'Deep House', 'Afrobeats', 'Dembow', 'Reggae', 'Cumbia', 'Salsa', 'Bossa Nova', 'Jazz', 'Blues'];
export const clock = (n) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
// Una onda creíble y siempre igual para la misma canción. t en segundos → [graves, medios, agudos]
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
export function energy(song, t) {
  if (t < 0 || t > (song.dur || 200)) return [0, 0, 0];
  const b = t * (song.bpm || 100) / 60, f = b % 1, k = Math.exp(-f * 5), sn = Math.floor(b) % 2 ? Math.exp(-f * 7) : 0, h = Math.exp(-((b * 2) % 1) * 6), sec = Math.floor(b / 32), full = .45 + .55 * hash(sec + song.id.length * 7 + song.bpm), n = hash(Math.floor(t * 90) + song.bpm);
  return [full * (.14 + .86 * k) * (.82 + .18 * n), full * (.12 + .3 * n + .62 * sn), (.06 + .62 * h * full) * (.6 + .4 * n)];
}
