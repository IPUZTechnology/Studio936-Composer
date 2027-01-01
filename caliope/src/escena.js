// La entrada de Calíope: el polvo de estrellas se junta y es ella, con su lira. Todo va en un solo lienzo; pinta(t) recibe los segundos desde que empieza.
// zona(W, H) dice dónde va: [centro x, centro y, radio, alto de la guirnalda]. pulsa(i) hace brillar a la vista las cuerdas de un oficio.
import { ARO, BRILLOS, CENTRO, CUERDAS, LADO, MANO, RETRATO, TRAMOS } from './retrato.js';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, sale = (x) => 1 - (1 - cl(x)) ** 3;
export const FORMA = 3.4; // cuándo termina de aparecer
// Los rasgueos: cuándo suenan sus cuerdas. El sonido sigue estos mismos tiempos.
export const RASGA = [3.9, 6.7, 9.5, 12.3];
const rasgueo = (t) => { if (t < RASGA[0] - .4) return -1; const u = (t - RASGA[0]) % 2.8; return u < 0 ? -1 : u; };
let azar = 7; const R = () => { azar = (azar * 16807) % 2147483647; return azar / 2147483647; };
// El retrato se pide desde que abre el estudio, para que la llegada no espere.
const foto = new Image(); foto.src = RETRATO;
// Safari la da por cargada antes de poderla dibujar: se espera a que esté lista, y si aun así sale en blanco se vuelve a intentar.
let lista = false; const pronta = foto.decode().catch(() => {}).then(() => { lista = true; });

function brillo(c, r = 16) { const e = document.createElement('canvas'); e.width = e.height = r * 2; const g = e.getContext('2d'), k = g.createRadialGradient(r, r, 0, r, r, r); k.addColorStop(0, `rgba(${c},1)`); k.addColorStop(.18, `rgba(${c},.7)`); k.addColorStop(.45, `rgba(${c},.16)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(0, 0, r * 2, r * 2); return e; }

// El retrato con el borde desvanecido, para que se funda con la noche. Se arma una vez.
let suave = null;
function retrato() {
  if (suave || !lista || !foto.naturalWidth) return suave;
  const s = document.createElement('canvas'); s.width = s.height = LADO; const g = s.getContext('2d'); g.drawImage(foto, 0, 0, LADO, LADO); if (!g.getImageData(LADO / 2, LADO / 2, 1, 1).data[3]) return null; g.globalCompositeOperation = 'destination-in';
  const m = g.createRadialGradient(CENTRO[0], CENTRO[1], ARO * 1.03, CENTRO[0], CENTRO[1], ARO * 1.22); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, LADO, LADO); return suave = s;
}

export function escena(canvas, zona, quieta) {
  const c = canvas.getContext('2d'), S = { oro: brillo('255,205,120'), marfil: brillo('255,240,212'), agua: brillo('120,225,240') }; let W = 1, H = 1, X = 0, Y = 0, k = 1, ox = 0, oy = 0, G = 1, polvo = null, salta = 1, nitido = 2, lento = 0, antes = 0, tarde = 0; azar = 7;
  const mide = () => { const r = canvas.getBoundingClientRect(), d = Math.min(nitido, devicePixelRatio || 1); W = r.width; H = r.height; const w = Math.round(W * d), h = Math.round(H * d); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } c.setTransform(d, 0, 0, d, 0, 0); let radio; [X, Y, radio, G] = zona(W, H); k = radio / ARO; ox = X - CENTRO[0] * k; oy = Y - CENTRO[1] * k; };
  const golpe = [-9, -9, -9, -9]; let ahora = 0; const mano = new Path2D(); mano.rect(0, 0, LADO, LADO); mano.addPath(new Path2D(MANO));
  const motas = Array.from({ length: 70 }, () => [R(), R(), .3 + R() * .7, R() * 6.3]), chispas = Array.from({ length: 150 }, () => [R() * 6.3, .3 + R(), R(), R()]);
  // Cada mota de polvo sabe a qué punto del retrato va y de qué color es ahí: por eso, al juntarse, es ella.
  function puntos(img) {
    const n = 128, e = document.createElement('canvas'); e.width = e.height = n; const g = e.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n); let d; try { d = g.getImageData(0, 0, n, n).data; } catch { return []; }
    const out = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, luz = Math.max(d[i], d[i + 1], d[i + 2]); if (d[i + 3] < 200 || luz < 62 || R() > .3 + luz / 420) continue; const a = R() * 6.3, far = 500 + R() * 900, px = (x + R()) * LADO / n, py = (y + R()) * LADO / n; out.push({ x: px, y: py, r: R(), col: `rgb(${Math.min(255, d[i] * 1.15)},${Math.min(255, d[i + 1] * 1.1)},${Math.min(255, d[i + 2] * 1.05)})`, brilla: R() < .1, de: [px + Math.cos(a) * far, py + Math.sin(a) * far + 200] }); } return out;
  }
  const dentro = (f) => { c.save(); c.translate(ox, oy); c.scale(k, k); f(); c.restore(); };
  function luces(t) {
    const on = ease((t - .3) / 1.4); c.globalCompositeOperation = 'lighter';
    { const r = ARO * k * 1.75, g = c.createRadialGradient(X, Y, r * .3, X, Y, r), f = .17 * ease((t - 1.6) / 2) * (1 + .1 * Math.sin(t * .9)); g.addColorStop(0, `rgba(255,176,92,${f})`); g.addColorStop(.6, `rgba(214,130,70,${f * .3})`); g.addColorStop(1, 'rgba(255,160,84,0)'); c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2); }
    // La guirnalda se prende bombillo por bombillo.
    const n = Math.max(9, Math.round(W / 74)), alto = (u) => G * (.035 + .075 * Math.sin(Math.PI * ((u * 3) % 1))) + Math.sin(t * .6 + u * 9) * 2; c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(150,120,86,.5)'; c.lineWidth = 1.4; c.globalAlpha = on; c.beginPath(); for (let q = 0; q <= 90; q++) c.lineTo(q / 90 * W, alto(Math.min(.9999, q / 90))); c.stroke(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i <= n; i++) { const u = Math.min(.999, (i + .5) / (n + 1)), p = ease((t - .5 - i * .07) / .4), s = 44 * (.9 + .1 * Math.sin(t * 1.7 + i * 2.3)); c.globalAlpha = p * .9; c.drawImage(S.oro, u * W - s / 2, alto(u) + 5 - s / 2, s, s); c.drawImage(S.marfil, u * W - s / 5, alto(u) + 5 - s / 5, s / 2.5, s / 2.5); }
    for (const [x, y, z, w] of motas) { const yy = ((y - t * .012 * z) % 1 + 1) % 1, s = 5 + z * 9; c.globalAlpha = on * z * (.2 + .2 * Math.sin(t * 1.3 + w)); c.drawImage(S.oro, x * W + Math.sin(t * .4 + w) * 14 - s / 2, yy * H - s / 2, s, s); } c.globalAlpha = 1;
  }
  // El aro: una línea de oro que se dibuja sola. El pelo y la lira le pasan por delante.
  function aro(t) {
    const u = ease((t - 1.8) / 1.5); if (u <= 0) return; dentro(() => { c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      for (const [w, a] of [[16, .07], [6, .16], [2.2, .95]]) { c.lineWidth = w; c.strokeStyle = `rgba(255,214,146,${a})`; for (const [d, h] of TRAMOS) { c.beginPath(); c.arc(CENTRO[0], CENTRO[1], ARO, d * Math.PI / 180, (d + (h - d) * u) * Math.PI / 180); c.stroke(); } } });
    // Una luz que lo recorre despacio.
    const g = (t * 16) % 360, tr = TRAMOS.find(([d, h]) => g > d && g < h); if (tr) { const a = g * Math.PI / 180, s = 78 * Math.max(k, .6) * Math.min(1, (g - tr[0]) / 9, (tr[1] - g) / 9); c.globalAlpha = u; c.drawImage(S.marfil, ox + (CENTRO[0] + Math.cos(a) * ARO) * k - s / 2, oy + (CENTRO[1] + Math.sin(a) * ARO) * k - s / 2, s, s); c.globalAlpha = 1; }
  }
  function ella(t) {
    const img = retrato(); if (!img) { tarde = Math.max(0, t - .5); return; }
    const u0 = t - tarde; polvo ||= puntos(img); const ve = polvo.length ? ease((u0 - 2.1) / 1.4) : ease((u0 - .8) / 1.6);
    if (ve > 0) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = ve; c.drawImage(img, ox, oy, LADO * k, LADO * k); c.globalAlpha = 1; }
    if (u0 < 4.2 && !quieta) { c.globalCompositeOperation = ve > .3 ? 'lighter' : 'source-over'; const z = Math.max(1.5, 7.6 * k);
      // Si el equipo se queda corto, se dibuja uno de cada dos o tres puntos: mejor menos polvo que verlo a saltos.
      for (let n = 0; n < polvo.length; n += salta) { const p = polvo[n], u = ease((u0 - .4 - (1 - p.y / LADO) * .7 - p.r * .5) / 1.5); if (u <= 0) continue; const w = (1 - u) * 2.4, dx = (p.de[0] - p.x) * (1 - u), dy = (p.de[1] - p.y) * (1 - u), x = ox + (p.x + dx * Math.cos(w) - dy * Math.sin(w)) * k, y = oy + (p.y + dx * Math.sin(w) + dy * Math.cos(w)) * k, a = Math.min(1, u * 2.5) * (1 - ease((u0 - 2.5) / 1.5)); if (a <= .01) continue; c.globalAlpha = a * (ve > .3 ? .4 : .95); c.fillStyle = p.col; const q = z * (.3 + .7 * u * u); if (u < .97) { c.beginPath(); c.arc(x, y, q * .6, 0, 7); c.fill(); } else c.fillRect(x - q / 2, y - q / 2, q, q); if (p.brilla) { const s = 24 * Math.max(k, .5); c.globalAlpha = a * .8; c.drawImage(S.marfil, x - s / 2, y - s / 2, s, s); } } c.globalAlpha = 1; }
    if (ve > .5) vida(t, ease((u0 - 3) / .8));
  }
  // Lo vivo sobre el dibujo: titilan sus estrellas y las cuerdas brillan y vibran cuando suenan, por detrás de la mano.
  function vida(t, on) {
    c.globalCompositeOperation = 'lighter'; BRILLOS.forEach(([x, y, z], i) => { const b = Math.max(0, Math.sin(t * (.8 + (i % 5) * .23) + i * 2.1)) ** 3, s = (20 + 28 * b) * z * Math.max(k, .45); c.globalAlpha = on * (.15 + .85 * b); const px = ox + x * k, py = oy + y * k; c.drawImage(S.marfil, px - s / 2, py - s / 2, s, s); if (z >= .9 && b > .2) { c.fillStyle = '#fff3d8'; const l = s * .6 * b, g = Math.max(.7, 1.4 * k); c.fillRect(px - l, py - g / 2, l * 2, g); c.fillRect(px - g / 2, py - l, g, l * 2); } }); c.globalAlpha = 1;
    dentro(() => { c.clip(mano, 'evenodd'); c.lineCap = 'round'; const u = rasgueo(t);
      CUERDAS.forEach(([x, y, x2, y2], i) => { const v = u - i * .07, g = t - golpe[Math.min(3, i >> 1)], f = Math.max(v < 0 ? 0 : Math.exp(-v * 1.6), g < 4 ? Math.exp(-g * 1.3) : 0) * on; if (f < .02) return; const des = f * 9 * Math.sin(t * (52 + i * 6)), pinta = (d, w, a) => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + d, (y + y2) / 2, x2, y2); c.lineWidth = w; c.strokeStyle = `rgba(${i % 3 ? '255,222,150' : '150,235,255'},${a * f})`; c.stroke(); }; pinta(des, 12, .2); pinta(des, 5, .45); pinta(des, 2.2, 1); pinta(-des, 1.6, .5); }); });
  }
  function destello(t) {
    const u = t - tarde - FORMA; if (u < 0 || u > 2.2) return; const x = ox + 700 * k, y = oy + 640 * k, a = (1 - u / 2.2) ** 2; c.globalCompositeOperation = 'lighter'; const r = (60 + sale(u / 1.1) * 420) * k, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,236,196,${a * .5})`); g.addColorStop(.35, `rgba(255,205,120,${a * .16})`); g.addColorStop(1, 'rgba(255,205,120,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    for (const [w, v, z, q] of chispas) { const d = sale(u / 2.2) * v * 560 * k, s = (7 + z * 17) * Math.max(k, .5); c.globalAlpha = a * (.4 + .6 * Math.abs(Math.sin(u * 9 + q * 6))); c.drawImage(q > .75 ? S.agua : S.marfil, x + Math.cos(w) * d - s / 2, y + Math.sin(w) * d * .9 + u * u * 34 * k - s / 2, s, s); } c.globalAlpha = 1;
  }
  // Cada acorde suelta polvo de luz que sube desde la lira.
  function notas(t) { const u = rasgueo(t); if (u < 0) return; c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const [w, v, z, q] = chispas[i], b = u - i * .025; if (b < 0) continue; const s = (9 + z * 15) * Math.max(k, .5); c.globalAlpha = cl(1 - b / 2.5) * .95; c.drawImage(i % 3 ? S.marfil : S.agua, ox + (690 + z * 130 + Math.sin(b * 2.2 + w) * 30 + b * 60 * (v - .35)) * k - s / 2, oy + (520 + q * 180 - b * (90 + v * 130)) * k - s / 2, s, s); } c.globalAlpha = 1; }
  return { pinta(t) { const ya = performance.now(), dt = ya - antes; antes = ya; if (t > 1 && dt < 200) { lento = lento * .95 + dt * .05; if (lento > 25 && salta < 3) { if (nitido > 1.25) nitido = Math.min(nitido, devicePixelRatio || 1) > 1.5 ? 1.5 : 1.25; else salta++; lento = 0; } } mide(); if (W < 2 || H < 2) return; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); if (quieta) { t = 5.6; tarde = 0; } ahora = t; luces(t); ella(t); aro(t - tarde); notas(t); destello(t); c.globalCompositeOperation = 'source-over'; }, pulsa(i) { golpe[i] = ahora; }, lista: pronta };
}
