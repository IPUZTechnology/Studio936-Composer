// La entrada de Calíope, dibujada en un solo lienzo. pinta(t) recibe los segundos desde que empieza; la misma escena sirve para las cuatro figuras.
import { BASE, CUERDAS, F, FINO, HOMBRO, LIRA } from './figura.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, sale = (x) => 1 - (1 - cl(x)) ** 3;
const NS = 'http://www.w3.org/2000/svg', largo = (d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); return p; };
const P = Object.fromEntries(Object.entries(F).map(([k, d]) => [k, new Path2D(d)])), L = LIRA.map((d) => new Path2D(d)), B = new Path2D(BASE), FF = FINO.map((d) => new Path2D(d));
export const FORMA = 3.6; // cuándo termina de aparecer
// Los rasgueos: cuándo pasa la mano. El sonido sigue estos mismos tiempos.
export const RASGA = [3.9, 6.7, 9.5, 12.3], VUELTA = 11.2;
const rasgueo = (t) => { if (t < RASGA[0] - .4) return -1; const u = (t - RASGA[0]) % 2.8; return u < 0 ? -1 : u; };
let azar = 7; const R = () => { azar = (azar * 16807) % 2147483647; return azar / 2147483647; };

function brillo(c, r = 16) { const e = document.createElement('canvas'); e.width = e.height = r * 2; const g = e.getContext('2d'), k = g.createRadialGradient(r, r, 0, r, r, r); k.addColorStop(0, `rgba(${c},1)`); k.addColorStop(.18, `rgba(${c},.7)`); k.addColorStop(.45, `rgba(${c},.16)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(0, 0, r * 2, r * 2); return e; }

export function escena(canvas, figura, quieta) {
  const c = canvas.getContext('2d'), S = { oro: brillo('255,205,120'), marfil: brillo('255,240,212'), agua: brillo('90,235,228') }; let W = 1, H = 1, k = 1, ox = 0, oy = 0, polvo = null, salta = 1, lento = 0, antes = 0; azar = 7;
  const mide = () => { const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; const w = Math.round(W * d), h = Math.round(H * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } c.setTransform(d, 0, 0, d, 0, 0); k = Math.min(H / 830, W / 620); ox = W / 2 - 300 * k; oy = H - 790 * k; };
  const motas = Array.from({ length: 70 }, () => [R(), R(), .3 + R() * .7, R() * 6.3]), chispas = Array.from({ length: 150 }, () => [R() * 6.3, .3 + R(), R(), R()]);
  // Puntos sobre el contorno y dentro de la figura, cada uno con su parte: el brazo rasguea, las cuerdas vibran, el velo ondea.
  function puntos() {
    const out = [], add = (x, y, parte, z = 1, i = 0) => { const a = R() * 6.3, far = 500 + R() * 700; out.push({ x, y, parte, z, i, r: R(), de: [x + Math.cos(a) * far + 300, y + 260 + Math.sin(a) * far], w: R() * 6.3, col: parte === 'cuerda' ? S.agua : R() < .45 ? S.marfil : S.oro }); };
    const linea = (d, parte, paso, z) => { const p = largo(d), n = p.getTotalLength(); for (let s = 0; s < n; s += paso) { const q = p.getPointAtLength(s); if (q.y < 790) add(q.x + (R() - .5) * 2.4, q.y + (R() - .5) * 2.4, parte, z); } };
    const fijo = figura !== 'lira'; if (fijo) { linea(F.cuerpo, 'cuerpo', 2.6, 1.1); linea(F.pelo, 'cuerpo', 2.6, 1.1); linea(F.brazo, 'brazo', 2.5, 1.15); FINO.forEach((d) => linea(d, 'cuerpo', 6, .7));
      const o = document.createElement('canvas').getContext('2d'); let n = 0; while (n < 520) { const x = 50 + R() * 300, y = 105 + R() * 690; if (o.isPointInPath(P.cuerpo, x, y) || o.isPointInPath(P.pelo, x, y)) { add(x, y, 'cuerpo', .5); n++; } }
      for (let i = 0; i < 420; i++) add(R(), R(), 'velo', .4 + R() * .45, i % 7); }
    LIRA.forEach((d) => linea(d, 'lira', 3, 1.15)); linea(BASE, 'lira', 3, 1); CUERDAS.forEach(([x, y, x2, y2], i) => { for (let q = 0; q < 1; q += .016) add(x + (x2 - x) * q, y + (y2 - y) * q, 'cuerda', .75, i); });
    return out;
  }
  const vib = (i, t) => { const u = rasgueo(t) - i * .11; return u < 0 ? 0 : Math.exp(-u * 1.7) * 7 * Math.sin(u * (46 + i * 9)); };
  const giro = (t) => { const u = rasgueo(t); return (u < 0 ? 0 : (u < .55 ? Math.sin(u / .55 * Math.PI) * -.075 : 0)) + Math.sin(t * 1.1) * .012; };
  // El velo sale del peinado y de los hombros, y se va con el viento.
  const velo = (i, u, t) => { const f = t * 1.05 + i * .16 - u * 4.6, a = Math.sin(f) * 46 * u + Math.sin(f * 1.9 + 1) * 15 * u; return [122 - u * (228 - i * 9) + a * .35, 196 + i * 4 + u * u * (150 + i * 9) + u * (i - 3) * 13 * (1 + .5 * Math.sin(f + 2)) + a]; };
  const cinta = (i, t) => { c.beginPath(); for (let u = 0; u <= 1.001; u += .05) { const [x, y] = velo(i, u, t); u ? c.lineTo(x, y) : c.moveTo(x, y); } };
  const conBrazo = (t, f) => { c.save(); c.translate(...HOMBRO); c.rotate(giro(t)); c.translate(-HOMBRO[0], -HOMBRO[1]); f(); c.restore(); };
  function lira(t, col, w, a = 1, cuerda = col) {
    c.save(); c.globalAlpha *= a; c.lineCap = 'round'; c.strokeStyle = c.fillStyle = col; c.lineWidth = w; L.forEach((p) => c.stroke(p)); c.fill(B); c.strokeStyle = cuerda; c.lineWidth = Math.max(1.6, w * .32);
    CUERDAS.forEach(([x, y, x2, y2], i) => { const v = vib(i, t); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + v * 2, (y + y2) / 2, x2, y2); c.stroke(); if (Math.abs(v) > .4) { c.globalAlpha *= .45; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 - v * 2, (y + y2) / 2, x2, y2); c.stroke(); c.globalAlpha /= .45; } }); c.restore();
  }
  function luces(t) {
    // Los reflectores se abren desde arriba y buscan el centro; en el piso queda un charco de luz.
    const on = ease((t - .3) / 1.1), base = H * .93; c.globalCompositeOperation = 'lighter';
    [[-.42, .9, '255,214,150'], [.42, 1.15, '255,226,180'], [-.16, .7, '110,226,222'], [.18, .8, '255,205,130']].forEach(([x, w, col], i) => { const busca = (1 - ease((t - .5) / 1.8)) * (i % 2 ? -1 : 1) * W * .45 + Math.sin(t * .35 + i * 2) * W * .018, x0 = W / 2 + x * W, x1 = W / 2 + x * W * .1 + busca, an = Math.min(W * .3, H * .3) * w, g = c.createLinearGradient(x0, -20, x1, base);
      g.addColorStop(0, `rgba(${col},${.3 * on * (i === 2 ? .6 : 1)})`); g.addColorStop(.5, `rgba(${col},${.08 * on})`); g.addColorStop(.88, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(x0 - 8, -20); c.lineTo(x0 + 8, -20); c.lineTo(x1 + an, base); c.lineTo(x1 - an, base); c.fill(); });
    c.save(); c.translate(W / 2, H * .97); c.scale(1, .16); const r = Math.min(W * .62, H * .75), g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(255,222,165,${.5 * on})`); g.addColorStop(.5, `rgba(255,190,110,${.16 * on})`); g.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
    for (const [x, y, z, w] of motas) { const yy = ((y - t * .012 * z) % 1 + 1) % 1, s = 5 + z * 9; c.globalAlpha = on * z * (.25 + .25 * Math.sin(t * 1.3 + w)); c.drawImage(S.oro, x * W + Math.sin(t * .4 + w) * 14 - s / 2, yy * H - s / 2, s, s); } c.globalAlpha = 1;
  }
  function destello(t) {
    const u = t - FORMA; if (u < 0 || u > 2.2) return; const x = ox + 402 * k, y = oy + 500 * k, a = (1 - u / 2.2) ** 2; c.globalCompositeOperation = 'lighter'; const r = (80 + sale(u / 1.1) * 520) * k, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,236,196,${a * .75})`); g.addColorStop(.35, `rgba(255,205,120,${a * .22})`); g.addColorStop(1, 'rgba(255,205,120,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    for (const [w, v, z, q] of chispas) { const d = sale(u / 2.2) * v * 460 * k, s = (6 + z * 15) * k; c.globalAlpha = a * (.4 + .6 * Math.abs(Math.sin(u * 9 + q * 6))); c.drawImage(q > .75 ? S.agua : S.marfil, x + Math.cos(w) * d - s / 2, y + Math.sin(w) * d * .9 + u * u * 34 * k - s / 2, s, s); } c.globalAlpha = 1;
  }
  // Cada rasgueo suelta notas de luz que suben.
  function notas(t) { const u = rasgueo(t); if (u < 0) return; c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const [w, v, z, q] = chispas[i], b = u - i * .025; if (b < 0) continue; const s = (7 + z * 13) * k; c.globalAlpha = cl(1 - b / 2.5) * .95; c.drawImage(i % 3 ? S.marfil : S.agua, ox + (372 + z * 66 + Math.sin(b * 2.2 + w) * 26 + b * 34 * (v - .5)) * k - s / 2, oy + (470 + q * 80 - b * (90 + v * 110)) * k - s / 2, s, s); } c.globalAlpha = 1; }
  const dentro = (f) => { c.save(); c.globalCompositeOperation = 'source-over'; c.translate(ox, oy); c.scale(k, k); f(); c.restore(); };

  const dibuja = {
    lira(t) { dentro(() => { const u = sale((t - 1) / 2.4), s = 1.22; c.translate(300, 400); c.scale(s, s); c.translate(-402, -512 + (1 - u) * 60); c.globalCompositeOperation = 'lighter'; lira(t, '#ffd48a', 26, u * .1); lira(t, '#ffd48a', 14, u * .16); lira(t, '#ffe7b8', 6.500, u, '#fff'); }); },
    sombra(t) { dentro(() => {
      const u = sale((t - .8) / 2.6), y = 372 + (1 - u) * 420, r = 296, g = c.createRadialGradient(330, y - 20, 20, 310, y, r), halo = c.createRadialGradient(310, y, r * .9, 310, y, r * 1.55); halo.addColorStop(0, `rgba(255,206,130,${.42 * u})`); halo.addColorStop(1, 'rgba(255,206,130,0)'); c.globalCompositeOperation = 'lighter'; c.fillStyle = halo; c.fillRect(-300, y - 520, 1220, 1040); c.globalCompositeOperation = 'source-over';
      g.addColorStop(0, '#fff4d9'); g.addColorStop(.6, '#ffdf9f'); g.addColorStop(1, '#eeb263'); c.globalAlpha = cl((t - .8) / .7); c.fillStyle = g; c.beginPath(); c.arc(310, y, r, 0, 7); c.fill();
      const a = ease((t - 2) / 1.5); c.globalAlpha = a; c.translate((1 - a) * -70, 0); c.lineCap = 'round'; for (let i = 0; i < 7; i++) { cinta(i, t); c.strokeStyle = `rgba(16,11,8,${.8 - i * .07})`; c.lineWidth = 7 - i * .7; c.stroke(); }
      const f = c.createLinearGradient(0, 560, 0, 800); f.addColorStop(0, '#100b08'); f.addColorStop(1, '#0a0705'); lira(t, '#100b08', 9); c.fillStyle = f; c.fill(P.cuerpo); c.fill(P.pelo); c.strokeStyle = 'rgba(255,214,140,.75)'; c.lineWidth = 1.800; FF.forEach((p) => c.stroke(p)); conBrazo(t, () => { c.fill(P.brazo); c.lineWidth = 2.200; c.stroke(P.brazo); }); }); },
    trazo(t) { dentro(() => {
      const g = c.createLinearGradient(0, 520, 0, 795); g.addColorStop(0, '#ffe7b8'); g.addColorStop(1, 'rgba(255,205,120,0)'); c.lineCap = c.lineJoin = 'round';
      const va = (p, w, u, n = 2600) => { if (u <= 0) return; c.setLineDash(u < 1 ? [n * ease(u), n] : []); [[w * 4.5, .1], [w * 2.2, .2], [w, 1]].forEach(([l, a]) => { c.globalAlpha = a; c.lineWidth = l; c.stroke(p); }); c.setLineDash([]); c.globalAlpha = 1; };
      for (let i = 0; i < 7; i++) { cinta(i, t); c.strokeStyle = i % 3 === 1 ? 'rgba(90,235,228,.5)' : 'rgba(255,214,140,.55)'; c.lineWidth = 1.600; c.globalAlpha = ease((t - 2.200) / 1.4); c.stroke(); } c.globalAlpha = 1;
      const tapa = (p) => { c.globalAlpha = .82 * ease((t - 1.6) / 1.4); c.fillStyle = '#0b0a0c'; c.fill(p); c.globalAlpha = 1; }; lira(t, '#ffd48a', 15, .15 * ease((t - 2.400) / 1)); lira(t, '#ffe7b8', 5, ease((t - 2.200) / 1.2), '#fff'); c.strokeStyle = g; tapa(P.cuerpo); va(P.cuerpo, 3.600, (t - .9) / 2.5); tapa(P.pelo); va(P.pelo, 3.200, (t - 1.2) / 2.1, 900); FF.forEach((p) => va(p, 1.800, (t - 2.200) / 1.3, 300)); conBrazo(t, () => { tapa(P.brazo); c.strokeStyle = '#ffe7b8'; va(P.brazo, 3.600, (t - 1.7) / 1.8, 1100); }); }); },
    polvo(t) {
      polvo ||= puntos(); dentro(() => { c.globalAlpha = .72 * ease((t - 2.200) / 1.4); c.fillStyle = '#0b0908'; c.fill(P.cuerpo); c.fill(P.pelo); conBrazo(t, () => c.fill(P.brazo)); c.globalCompositeOperation = 'lighter'; const a = ease((t - 2.600) / 1.2); lira(t, '#ffd48a', 14, .13 * a); lira(t, '#ffe2ab', 3, .5 * a, '#9ff3ee'); });
      c.globalCompositeOperation = 'lighter'; const an = giro(t), ca = Math.cos(an), sa = Math.sin(an);
      // Si el equipo se queda corto, se dibuja uno de cada dos o tres puntos: mejor menos polvo que verlo a saltos.
      for (let n = 0; n < polvo.length; n += salta) { const p = polvo[n];
        let { x, y } = p; if (p.parte === 'velo') { const u = (p.r + t * .055 * (.6 + p.z)) % 1; [x, y] = velo(p.i, u, t); x += Math.sin(p.w + t) * 9 * u; y += (p.y - .5) * 34 * u; p.a = (1 - u) * Math.min(1, u * 8); } else if (p.parte === 'brazo') { const X = x - HOMBRO[0], Y = y - HOMBRO[1]; x = HOMBRO[0] + X * ca - Y * sa; y = HOMBRO[1] + X * sa + Y * ca; } else if (p.parte === 'cuerda') { const q = (y - 396) / 250; x += vib(p.i, t) * Math.sin(Math.PI * q) * 1.5; }
        // Llega en remolino, de abajo hacia arriba.
        const u = ease((t - .7 - (1 - cl(y / 800)) * .9 - p.r * .5) / 1.6); if (u <= 0) continue; if (u < 1) { const w = (1 - u) * 2.6, dx = (p.de[0] - x) * (1 - u), dy = (p.de[1] - y) * (1 - u); x += dx * Math.cos(w) - dy * Math.sin(w); y += dx * Math.sin(w) + dy * Math.cos(w); }
        x += Math.sin(t * 1.5 + p.w) * .9; y += Math.cos(t * 1.3 + p.w) * .9; const titila = .62 + .38 * Math.sin(t * (1.4 + p.r * 2) + p.w), fin = y > 640 ? cl(1 - (y - 640) / 170) : 1, s = (8.5 + p.r * 9) * p.z * Math.max(k, .5) * (u < 1 ? 1.25 : 1); c.globalAlpha = cl(1.15 * titila * p.z * fin * (p.a ?? 1) * Math.min(1, u * 3)); c.drawImage(p.col, ox + x * k - s / 2, oy + y * k - s / 2, s, s);
      } c.globalAlpha = 1; },
  };
  return { pinta(t) { const ya = performance.now(), dt = ya - antes; antes = ya; if (t > 1 && dt < 200) { lento = lento * .95 + dt * .05; if (lento > 25 && salta < 3) { salta++; lento = 0; } } mide(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); if (quieta) t = 5.6; luces(t); dibuja[figura](t); notas(t); destello(t); c.globalCompositeOperation = 'source-over'; } };
}
