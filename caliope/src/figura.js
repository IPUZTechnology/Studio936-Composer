// La figura de Calíope: dibujo original, sin modelo ni persona real. Una mujer de hoy, con el pelo largo y suelto, que canta y toca su lira.
// Lienzo de 600 × 800; mira a la derecha. La cabeza se inclina desde el cuello: de ahí para abajo nada se mueve.
const gira = (x, y, g = 9) => { const k = Math.max(0, Math.min(1, (345 - y) / 70)) * g * Math.PI / 180, X = x - 196, Y = y - 320; return [196 + X * Math.cos(k) - Y * Math.sin(k), 320 + X * Math.sin(k) + Y * Math.cos(k)]; };
const inclina = (d) => { let x = null; return d.replace(/-?\d+(\.\d+)?/g, (n) => { if (x === null) { x = +n; return ''; } const p = gira(x, +n); x = null; return p.map((v) => v.toFixed(1)).join(' '); }).replace(/ {2,}/g, ' '); };
const cara = 'M206 118C240 116 262 136 266 162C267 173 265 181 269 189C274 199 282 207 284 213C285 218 279 220 274 221C277 225 281 228 280 232C278 234 274 235 271 235C275 237 279 241 277 246C274 250 269 251 269 257C271 266 265 276 252 279C240 281 230 279 222 279';
export const F = {
  cuerpo: inclina(cara + 'C219 298 221 316 228 330C246 340 268 354 280 380C290 408 288 446 284 478C282 500 288 520 294 540C278 546 268 548 262 549C278 610 300 680 308 800L212 800C210 740 204 690 196 640C188 690 176 740 168 800L74 800C78 720 90 640 118 552C112 550 106 548 100 544C108 516 112 494 110 466C106 432 108 398 130 374C150 356 166 346 168 320C168 300 160 284 150 262C136 226 140 178 160 148C172 128 188 119 206 118Z'),
  mano: 'M262 512C292 496 322 474 348 456C360 447 370 438 382 430C390 425 399 421 406 423C411 426 408 430 402 432C396 434 392 437 390 440C398 437 408 435 414 437C418 440 415 444 408 445C402 446 396 448 392 450C400 449 408 450 411 453C412 457 406 459 399 459C388 460 378 465 368 472C342 490 314 514 286 540Z',
  // La manga es suelta y queda abierta en el hombro: así el brazo sale del cuerpo sin costura.
  manga: 'M136 384C130 420 138 462 158 500C172 528 196 552 226 562C250 568 274 566 292 558C298 546 292 520 276 494C258 500 246 496 236 482C222 462 216 438 212 404',
};
// Lo que va en trazo fino: ojo cerrado, ceja, arete, el cuello en V de la blusa, sus pliegues, el ruedo y el pantalón.
export const FINO = [...['M234 187C240 193 249 193 255 188', 'M232 172C239 165 249 165 256 169', 'M206 226C199 232 199 243 206 247C213 243 213 232 206 226'].map(inclina), 'M226 328C228 356 238 384 256 404C262 388 258 360 244 340', 'M256 404C262 440 262 490 268 548', 'M100 544C160 562 232 562 294 540', 'M166 410C166 450 182 492 214 524', 'M196 520C222 540 252 546 288 540', 'M132 410C138 460 134 510 126 550', 'M146 560C138 650 124 730 118 800', 'M240 558C254 650 262 730 266 800'];
export const LIRA = ['M352 640C318 612 298 566 304 508C309 456 324 420 320 366', 'M452 640C500 610 518 556 508 498C500 452 486 420 492 362', 'M310 398L500 392'];
export const BASE = 'M340 636C352 668 380 684 402 684C426 684 452 668 464 636C430 650 374 650 340 636Z';
export const CUERDAS = [368, 391, 414, 437].map((x, i) => [x, 397 - i, x + (402 - x) * .12, 646]);
export const HOMBRO = [170, 392];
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
