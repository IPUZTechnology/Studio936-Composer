// La figura de Calíope: dibujo original, sin modelo ni persona real. Una mujer de hoy, con el pelo largo y suelto, que canta y toca su lira.
// Lienzo de 600 × 800; mira a la derecha. La cabeza se inclina desde el cuello: de ahí para abajo nada se mueve.
const gira = (x, y, g = 9) => { const k = Math.max(0, Math.min(1, (345 - y) / 70)) * g * Math.PI / 180, X = x - 196, Y = y - 320; return [196 + X * Math.cos(k) - Y * Math.sin(k), 320 + X * Math.sin(k) + Y * Math.cos(k)]; };
const inclina = (d) => { let x = null; return d.replace(/-?\d+(\.\d+)?/g, (n) => { if (x === null) { x = +n; return ''; } const p = gira(x, +n); x = null; return p.map((v) => v.toFixed(1)).join(' '); }).replace(/ {2,}/g, ' '); };
const cara = 'M206 118C240 116 262 136 266 162C267 173 265 181 269 189C274 199 282 207 284 213C285 218 279 220 274 221C277 225 281 228 280 232C278 234 274 235 271 235C275 237 279 241 277 246C274 250 269 251 269 257C271 266 265 276 252 279C240 281 230 279 222 279';
export const F = {
  cuerpo: inclina(cara + 'C219 298 221 320 232 336C250 348 274 360 286 386C298 412 290 442 276 466C264 488 260 504 264 522C274 552 292 580 298 620C304 680 306 740 310 800L212 800C210 740 204 690 196 640C188 690 176 740 168 800L76 800C80 730 82 670 92 616C98 580 116 552 120 520C124 490 112 468 106 440C102 412 112 388 136 372C154 360 166 346 168 320C168 300 160 284 150 262C136 226 140 178 160 148C172 128 188 119 206 118Z'),
  brazo: 'M152 388C140 414 148 458 169 497C184 526 203 549 222 553C242 556 268 534 296 510C322 488 346 472 366 462C376 458 388 456 398 450C404 446 402 441 396 441C388 441 380 444 374 444C384 438 396 432 402 426C406 421 401 417 395 420C384 425 374 430 366 432C372 425 378 418 380 412C381 407 375 406 371 411C360 424 346 438 330 448C300 464 262 485 239 497C226 478 216 446 212 414C207 386 166 366 152 388Z',
};
// Lo que va en trazo fino: ojo cerrado, ceja, arete, el escote, el tirante, la cintura y los pliegues.
export const FINO = [...['M234 187C240 193 249 193 255 188', 'M232 172C239 165 249 165 256 169', 'M206 226C199 232 199 243 206 247C213 243 213 232 206 226'].map(inclina), 'M150 366C150 390 150 398 146 410', 'M112 414C168 432 236 424 292 398', 'M121 514C166 526 218 526 264 516', 'M118 532C166 545 222 545 268 534', 'M150 546C140 640 126 720 118 800', 'M240 546C254 640 262 720 266 800'];
export const LIRA = ['M352 640C318 612 298 566 304 508C309 456 324 420 320 366', 'M452 640C500 610 518 556 508 498C500 452 486 420 492 362', 'M310 398L500 392'];
export const BASE = 'M340 636C352 668 380 684 402 684C426 684 452 668 464 636C430 650 374 650 340 636Z';
export const CUERDAS = [368, 391, 414, 437].map((x, i) => [x, 397 - i, x + (402 - x) * .12, 646]);
export const HOMBRO = [180, 404];
// El pelo: mechones entre dos guías (la de afuera y la de adentro), y unos que caen por delante del hombro.
const AFUERA = [[258, 138], [226, 104], [174, 98], [130, 138], [112, 220], [112, 306], [78, 408], [64, 520]], ADENTRO = [[264, 152], [240, 140], [216, 166], [202, 222], [190, 286], [166, 366], [166, 458], [130, 566]], FRENTE = [[262, 150], [244, 148], [226, 180], [212, 236], [204, 300], [222, 366], [212, 436], [232, 512]];
const G = [AFUERA, ADENTRO, FRENTE].map((l) => l.map(([x, y]) => gira(x, y))), curva = (l, u) => { const n = l.length - 1, f = Math.min(n - 1e-6, u * n), i = Math.floor(f), t = f - i, p = (k) => l[Math.max(0, Math.min(n, k))], [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; return [0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
export const MECHONES = 46, DELANTE = 34;
/** Punto u (0 raíz, 1 punta) del mechón i en el segundo t. La punta se mueve más que la raíz. */
export function mechon(i, u, t) {
  const v = Math.max(0, u - .24) / .76, w = Math.sin(t * .9 - u * 4.6 + i * .06), onda = Math.sin(u * 14.5 - 2.2 - t * .35 + i * .05) * 20 * Math.min(1, v * 2.4); if (i >= DELANTE) { const [x, y] = curva(G[2], u), k = (i - DELANTE) / (MECHONES - DELANTE - 1) - .5; return [x + k * (8 + 40 * v) + onda * .75 + w * 8 * v, y + k * 18 * u + w * 4 * v]; }
  const k = i / (DELANTE - 1), a = curva(G[0], u), b = curva(G[1], u), m = k + Math.sin(i * 2.4) * .045 * v; return [a[0] + (b[0] - a[0]) * m + onda - (1 - k) * 30 * (.6 + .4 * w) * v * v + w * 14 * v, a[1] + (b[1] - a[1]) * m + (w * 9 + Math.cos(i * 1.7) * 24) * v * v];
}
const borde = (i, t, al) => Array.from({ length: 33 }, (_, k) => mechon(i, al ? 1 - k / 32 : k / 32, t)), traza = (l) => l.map((p, i) => (i ? 'L' : 'M') + p.map((v) => v.toFixed(1)).join(' ')).join('');
/** La masa del pelo, para taparle el fondo: la de atrás y la que cae por delante. */
export const masa = (t) => [traza([...borde(0, t), ...borde(DELANTE - 1, t, true)]) + 'Z', traza([...borde(DELANTE, t), ...borde(MECHONES - 1, t, true)]) + 'Z'];
