// La entrada de Calíope: el polvo de estrellas se junta y es ella, tocando la lira. Todo va en un solo lienzo; pinta(t) recibe los segundos desde que empieza.
// zona(W, H) dice dónde se para: [centro, piso, ancho libre]. pulsa(i) hace sonar a la vista una de sus cuatro cuerdas.
import { BASE, CUERDAS, F, FINO, HOMBRO, LIRA, MECHONES, masa, mechon } from './figura.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, sale = (x) => 1 - (1 - cl(x)) ** 3;
const NS = 'http://www.w3.org/2000/svg', largo = (d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); return p; };
const P = Object.fromEntries(Object.entries(F).map(([k, d]) => [k, new Path2D(d)])), L = LIRA.map((d) => new Path2D(d)), B = new Path2D(BASE);
export const FORMA = 3.6; // cuándo termina de aparecer
// Los rasgueos: cuándo pasa la mano. El sonido sigue estos mismos tiempos.
export const RASGA = [3.9, 6.7, 9.5, 12.3];
const rasgueo = (t) => { if (t < RASGA[0] - .4) return -1; const u = (t - RASGA[0]) % 2.8; return u < 0 ? -1 : u; };
let azar = 7; const R = () => { azar = (azar * 16807) % 2147483647; return azar / 2147483647; };

function brillo(c, r = 16) { const e = document.createElement('canvas'); e.width = e.height = r * 2; const g = e.getContext('2d'), k = g.createRadialGradient(r, r, 0, r, r, r); k.addColorStop(0, `rgba(${c},1)`); k.addColorStop(.18, `rgba(${c},.7)`); k.addColorStop(.45, `rgba(${c},.16)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(0, 0, r * 2, r * 2); return e; }

export function escena(canvas, zona, quieta) {
  const c = canvas.getContext('2d'), S = { oro: brillo('255,205,120'), marfil: brillo('255,240,212'), agua: brillo('90,235,228') }; let W = 1, H = 1, X = 0, Y = 0, k = 1, ox = 0, oy = 0, polvo = null, salta = 1, nitido = 2, fondo = null, lento = 0, antes = 0; azar = 7;
  const mide = () => { const r = canvas.getBoundingClientRect(), d = Math.min(nitido, devicePixelRatio || 1); W = r.width; H = r.height; const w = Math.round(W * d), h = Math.round(H * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; fondo = null; } c.setTransform(d, 0, 0, d, 0, 0); let ancho; [X, Y, ancho] = zona(W, H); k = Math.min(Y / 830, ancho / 520); ox = X - 290 * k; oy = Y - 790 * k; }; const golpe = [-9, -9, -9, -9]; let ahora = 0;
  const motas = Array.from({ length: 70 }, () => [R(), R(), .3 + R() * .7, R() * 6.3]), chispas = Array.from({ length: 150 }, () => [R() * 6.3, .3 + R(), R(), R()]);
  // Puntos sobre el contorno y dentro de la figura, cada uno con su parte: el brazo rasguea, las cuerdas vibran, el velo ondea.
  function puntos() {
    const out = [], tapa = masa(0).map((d) => new Path2D(d)), lz = document.createElement('canvas').getContext('2d'), add = (x, y, parte, z = 1, i = 0) => { const a = R() * 6.3, far = 500 + R() * 700; out.push({ x, y, parte, z, i, r: R(), de: [(parte === 'pelo' ? 180 : x) + Math.cos(a) * far + 300, (parte === 'pelo' ? 300 : y) + 260 + Math.sin(a) * far], w: R() * 6.3, col: parte === 'cuerda' ? S.agua : R() < (parte === 'pelo' ? .2 : .6) ? S.marfil : S.oro }); };
    const linea = (d, parte, paso, z) => { const p = largo(d), n = p.getTotalLength(); for (let s = 0; s < n; s += paso) { const q = p.getPointAtLength(s); if (q.y < 790 && !(parte === 'cuerpo' && tapa.some((m) => lz.isPointInPath(m, q.x, q.y)))) add(q.x + (R() - .5) * 2.4, q.y + (R() - .5) * 2.4, parte, z); } };
    { linea(F.cuerpo, 'cuerpo', 2.6, 1.1); linea(F.mano, 'brazo', 2.8, .95); linea(F.manga, 'brazo', 2.5, 1.1); FINO.forEach((d, i) => linea(d, 'cuerpo', i < 3 ? 3 : 6, i < 3 ? .8 : .6));
      const o = document.createElement('canvas').getContext('2d'); let n = 0; while (n < 300) { const x = 60 + R() * 250, y = 340 + R() * 450; if (o.isPointInPath(P.cuerpo, x, y)) { add(x, y, 'cuerpo', .45); n++; } }
      for (let i = 0; i < MECHONES; i++) for (let q = 0; q < 1; q += i % 5 ? .021 : .0125) add(q + R() * .01, R(), 'pelo', (i % 5 ? .5 : .95) * (.8 + R() * .4), i); }
    LIRA.forEach((d) => linea(d, 'lira', 3, 1.15)); linea(BASE, 'lira', 3, 1); CUERDAS.forEach(([x, y, x2, y2], i) => { for (let q = 0; q < 1; q += .016) add(x + (x2 - x) * q, y + (y2 - y) * q, 'cuerda', .75, i); });
    return out;
  }
  const vib = (i, t) => { const u = rasgueo(t) - i * .11, g = t - golpe[i]; return (u < 0 ? 0 : Math.exp(-u * 1.7) * 7 * Math.sin(u * (46 + i * 9))) + (g < 4 ? Math.exp(-g * 1.4) * 12 * Math.sin(g * (46 + i * 9)) : 0); };
  const giro = (t) => { const u = rasgueo(t); return (u < 0 ? 0 : (u < .55 ? Math.sin(u / .55 * Math.PI) * -.075 : 0)) + Math.sin(t * 1.1) * .012; };
  const conBrazo = (t, f) => { c.save(); c.translate(...HOMBRO); c.rotate(giro(t)); c.translate(-HOMBRO[0], -HOMBRO[1]); f(); c.restore(); };
  function lira(t, col, w, a = 1, cuerda = col) {
    c.save(); c.globalAlpha *= a; c.lineCap = 'round'; c.strokeStyle = c.fillStyle = col; c.lineWidth = w; L.forEach((p) => c.stroke(p)); c.fill(B); c.strokeStyle = cuerda; c.lineWidth = Math.max(1.6, w * .32);
    CUERDAS.forEach(([x, y, x2, y2], i) => { const v = vib(i, t); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + v * 2, (y + y2) / 2, x2, y2); c.stroke(); if (Math.abs(v) > .4) { c.globalAlpha *= .45; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 - v * 2, (y + y2) / 2, x2, y2); c.stroke(); c.globalAlpha /= .45; } }); c.restore();
  }
  // Su cuarto de noche: una ventana con la luna y la ciudad lejos, una guirnalda de bombillos y la luz de una lámpara.
  const ciudad = Array.from({ length: 46 }, () => [R(), R(), R(), R()]);
  function cuarto(t) {
    const on = ease((t - .1) / 1.6), vh = Math.min(Y * .62, W * .9), vw = vh * .74, x = X + vh * .02, y = Y * .1, px = (u, v) => [x + (u - .5) * vw, y + v * vh]; c.globalCompositeOperation = 'source-over'; c.globalAlpha = on;
    const g = c.createLinearGradient(0, y, 0, y + vh); g.addColorStop(0, '#101c33'); g.addColorStop(.7, '#1d2742'); g.addColorStop(1, '#3a2c3c'); c.fillStyle = g; c.beginPath(); c.roundRect(x - vw / 2, y, vw, vh, [vw / 2, vw / 2, 6, 6]); c.save(); c.fill(); c.clip(); c.globalCompositeOperation = 'lighter';
    const [lx, ly] = px(.76, .24), lr = vh * .062, h = c.createRadialGradient(lx, ly, 0, lx, ly, lr * 6); h.addColorStop(0, 'rgba(255,240,210,.55)'); h.addColorStop(.2, 'rgba(255,232,196,.2)'); h.addColorStop(1, 'rgba(255,232,196,0)'); c.fillStyle = h; c.fillRect(lx - lr * 6, ly - lr * 6, lr * 12, lr * 12); c.fillStyle = '#fff1d2'; c.beginPath(); c.arc(lx, ly, lr, 0, 7); c.fill();
    c.restore();
    c.globalAlpha = on * .5; c.strokeStyle = '#6d5a44'; c.lineWidth = Math.max(2, vh * .009); c.beginPath(); c.roundRect(x - vw / 2, y, vw, vh, [vw / 2, vw / 2, 6, 6]); c.moveTo(x, y); c.lineTo(x, y + vh); c.moveTo(x - vw / 2, y + vh * .52); c.lineTo(x + vw / 2, y + vh * .52); c.stroke(); c.globalAlpha = 1;
  }
  function lampara(on) {
    c.globalCompositeOperation = 'lighter';
    // La lámpara, abajo a un lado: tibia y baja.
    [[X - Y * .46, Y * .8, Y * .75, '255,176,92', .34], [X + Y * .1, Y * 1.02, Y * .8, '255,150,84', .3]].forEach(([x, y, r, col, a]) => { const g = c.createRadialGradient(x, y, 0, x, y, r), f = a * on; g.addColorStop(0, `rgba(${col},${f})`); g.addColorStop(.45, `rgba(${col},${f * .28})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); });
  }
  const luzCiudad = (t, on) => { const vh = Math.min(Y * .62, W * .9), vw = vh * .74, px = (u, v) => [X + vh * .02 + (u - .5) * vw * .9, Y * .1 + v * vh]; c.globalCompositeOperation = 'lighter'; for (const [a, b, z, w] of ciudad) { const [bx, by] = px(a, .74 + b * .22), s = (14 + z * 34) * vh / 560; c.globalAlpha = on * (.4 + .4 * z) * (.75 + .25 * Math.sin(t * (.5 + w) + w * 9)); c.drawImage(w > .75 ? S.agua : S.oro, bx - s / 2, by - s / 2, s, s); } c.globalAlpha = 1; };
  // La ventana y la lámpara se pintan una sola vez: después solo titila lo pequeño.
  function luces(t) {
    const on = ease((t - .3) / 1.4), quieto = t > 2; if (quieto && fondo) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(fondo, 0, 0); c.restore(); } else { cuarto(t); lampara(on); if (quieto) { fondo = document.createElement('canvas'); fondo.width = canvas.width; fondo.height = canvas.height; fondo.getContext('2d').drawImage(canvas, 0, 0); } } luzCiudad(t, on);
    // La guirnalda se prende bombillo por bombillo.
    const n = Math.max(9, Math.round(W / 74)), alto = (u) => Y * (.035 + .075 * Math.sin(Math.PI * ((u * 3) % 1))) + Math.sin(t * .6 + u * 9) * 2; c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(150,120,86,.5)'; c.lineWidth = 1.4; c.globalAlpha = on; c.beginPath(); for (let q = 0; q <= 90; q++) c.lineTo(q / 90 * W, alto(Math.min(.9999, q / 90))); c.stroke(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i <= n; i++) { const u = Math.min(.999, (i + .5) / (n + 1)), p = ease((t - .5 - i * .07) / .4), s = 44 * (.9 + .1 * Math.sin(t * 1.7 + i * 2.3)); c.globalAlpha = p * .9; c.drawImage(S.oro, u * W - s / 2, alto(u) + 5 - s / 2, s, s); c.drawImage(S.marfil, u * W - s / 5, alto(u) + 5 - s / 5, s / 2.5, s / 2.5); }
    for (const [x, y, z, w] of motas) { const yy = ((y - t * .012 * z) % 1 + 1) % 1, s = 5 + z * 9; c.globalAlpha = on * z * (.2 + .2 * Math.sin(t * 1.3 + w)); c.drawImage(S.oro, x * W + Math.sin(t * .4 + w) * 14 - s / 2, yy * H - s / 2, s, s); } c.globalAlpha = 1;
  }
  function destello(t) {
    const u = t - FORMA; if (u < 0 || u > 2.2) return; const x = ox + 402 * k, y = oy + 500 * k, a = (1 - u / 2.2) ** 2; c.globalCompositeOperation = 'lighter'; const r = (80 + sale(u / 1.1) * 520) * k, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,236,196,${a * .75})`); g.addColorStop(.35, `rgba(255,205,120,${a * .22})`); g.addColorStop(1, 'rgba(255,205,120,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    for (const [w, v, z, q] of chispas) { const d = sale(u / 2.2) * v * 460 * k, s = (6 + z * 15) * k; c.globalAlpha = a * (.4 + .6 * Math.abs(Math.sin(u * 9 + q * 6))); c.drawImage(q > .75 ? S.agua : S.marfil, x + Math.cos(w) * d - s / 2, y + Math.sin(w) * d * .9 + u * u * 34 * k - s / 2, s, s); } c.globalAlpha = 1;
  }
  // Cada rasgueo suelta notas de luz que suben.
  function notas(t) { const u = rasgueo(t); if (u < 0) return; c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const [w, v, z, q] = chispas[i], b = u - i * .025; if (b < 0) continue; const s = (7 + z * 13) * k; c.globalAlpha = cl(1 - b / 2.5) * .95; c.drawImage(i % 3 ? S.marfil : S.agua, ox + (372 + z * 66 + Math.sin(b * 2.2 + w) * 26 + b * 34 * (v - .5)) * k - s / 2, oy + (470 + q * 80 - b * (90 + v * 110)) * k - s / 2, s, s); } c.globalAlpha = 1; }
  const dentro = (f) => { c.save(); c.globalCompositeOperation = 'source-over'; c.translate(ox, oy); c.scale(k, k); f(); c.restore(); };

  function ella(t) {
    polvo ||= puntos(); dentro(() => { c.globalAlpha = .72 * ease((t - 2.200) / 1.4); const gc = c.createLinearGradient(0, 640, 0, 795); gc.addColorStop(0, '#0b0908'); gc.addColorStop(1, 'rgba(11,9,8,0)'); c.fillStyle = gc; c.fill(P.cuerpo); const gp = c.createLinearGradient(0, 380, 0, 560); gp.addColorStop(0, '#1c100a'); gp.addColorStop(1, 'rgba(28,16,10,0)'); c.fillStyle = gp; const [atras, delante] = masa(t).map((d) => new Path2D(d)); c.fill(atras); c.fill(delante); c.lineWidth = 1.3; const ap = c.globalAlpha; for (let i = 0; i < MECHONES; i += 2) { c.beginPath(); for (let u = 0; u <= 1.001; u += .025) c.lineTo(...mechon(i, u, t)); c.strokeStyle = i % 6 ? 'rgba(214,140,70,.5)' : 'rgba(255,214,150,.6)'; c.globalAlpha = ap * .8; c.stroke(); } c.globalAlpha = ap; c.fillStyle = '#0b0908'; conBrazo(t, () => { c.fill(P.mano); c.fill(P.manga); }); c.globalCompositeOperation = 'lighter'; const a = ease((t - 2.600) / 1.2); lira(t, '#ffd48a', 14, .13 * a); lira(t, '#ffe2ab', 3, .5 * a, '#9ff3ee'); });
    c.globalCompositeOperation = 'lighter'; const an = giro(t), ca = Math.cos(an), sa = Math.sin(an);
    // Si el equipo se queda corto, se dibuja uno de cada dos o tres puntos: mejor menos polvo que verlo a saltos.
    for (let n = 0; n < polvo.length; n += salta) { const p = polvo[n];
      let { x, y } = p; if (p.parte === 'pelo') { [x, y] = mechon(p.i, p.x, t); x += (p.y - .5) * 5; p.a = cl((1.03 - p.x) * 7) * cl(.18 + p.x * 8); } else if (p.parte === 'brazo') { const X = x - HOMBRO[0], Y = y - HOMBRO[1]; x = HOMBRO[0] + X * ca - Y * sa; y = HOMBRO[1] + X * sa + Y * ca; } else if (p.parte === 'cuerda') { const q = (y - 396) / 250; x += vib(p.i, t) * Math.sin(Math.PI * q) * 1.5; }
      // Llega en remolino, de abajo hacia arriba.
      const u = ease((t - .7 - (1 - cl((p.parte === 'pelo' ? p.x * 500 : y) / 800)) * .9 - p.r * .5) / 1.6); if (u <= 0) continue; if (u < 1) { const w = (1 - u) * 2.6, dx = (p.de[0] - x) * (1 - u), dy = (p.de[1] - y) * (1 - u); x += dx * Math.cos(w) - dy * Math.sin(w); y += dx * Math.sin(w) + dy * Math.cos(w); }
      x += Math.sin(t * 1.5 + p.w) * .9; y += Math.cos(t * 1.3 + p.w) * .9; const titila = .62 + .38 * Math.sin(t * (1.4 + p.r * 2) + p.w), fin = p.parte !== 'pelo' && y > 640 ? cl(1 - (y - 640) / 170) : 1, s = (8.5 + p.r * 9) * p.z * Math.max(k, .5) * (u < 1 ? 1.25 : 1); c.globalAlpha = cl(1.15 * titila * p.z * fin * (p.a ?? 1) * Math.min(1, u * 3)); c.drawImage(p.col, ox + x * k - s / 2, oy + y * k - s / 2, s, s);
    } c.globalAlpha = 1; }
  return { pinta(t) { const ya = performance.now(), dt = ya - antes; antes = ya; if (t > 1 && dt < 200) { lento = lento * .95 + dt * .05; if (lento > 25 && salta < 3) { if (nitido > 1.25) nitido = Math.min(nitido, devicePixelRatio || 1) > 1.5 ? 1.5 : 1.25; else salta++; lento = 0; } } mide(); if (W < 2 || H < 2) return; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); if (quieta) t = 5.6; ahora = t; luces(t); ella(t); notas(t); destello(t); c.globalCompositeOperation = 'source-over'; }, pulsa(i) { golpe[i] = ahora; } };
}
