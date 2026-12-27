// Cántalo — visuales: pentagrama, cinta de notas y escenario.
(function (root) {
  'use strict';
  const ES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
  const ESb = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  const SH = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]];
  const FL = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
  const flats = (k) => !!k && [5, 10, 3, 8, 1].includes(k.minor ? (k.root + 3) % 12 : k.root);
  const pc = (m) => ((Math.round(m) % 12) + 12) % 12;
  const name = (m, k) => (flats(k) ? ESb : ES)[pc(m)] + ' ' + (Math.floor(Math.round(m) / 12) - 1);
  const calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sparks = [], lastOn = '';

  function fit(cv) {
    const r = Math.min(2, root.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h };
  }
  const mix = (hex, a) => hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
  const rr = (g, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

  // La línea de la voz: se dibuja encima de las notas para ver qué se corrigió.
  function voice(g, s, X, Y, col) {
    const pts = s.trace; if (!pts || !pts.length) return;
    const line = () => { g.beginPath(); let open = false, prev = 0; for (const p of pts) { if (!p[1]) { open = false; continue; } const x = X(p[0]); if (x < s.left || x > s.w + 5) { open = false; continue; } const y = Y(p[1]); if (open && Math.abs(p[1] - prev) < 4) g.lineTo(x, y); else g.moveTo(x, y); open = true; prev = p[1]; } g.stroke(); };
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = mix(col, .16); g.lineWidth = 9; line();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.6; line();
  }
  function grid(g, s, X, top, bot) {
    for (let b = Math.ceil(s.from); b <= s.from + s.span; b++) {
      const x = X(b), bar = b % 4 === 0; g.strokeStyle = bar ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.07)'; g.lineWidth = bar ? 1.4 : 1;
      if (x < s.left) continue; g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke();
      if (bar) { g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '13px Inter,sans-serif'; g.textAlign = 'left'; g.fillText(b / 4 + 1, x + 4, s.num || bot + 18); }
    }
  }
  function head(g, s, X, top, bot) {
    if (s.pos == null) return; const x = X(s.pos); if (x < s.left || x > s.w) return;
    g.strokeStyle = s.rec ? '#ff3e3e' : '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke();
  }

  function staff(cv, s) {
    const { g, w, h } = fit(cv); s.w = w; s.left = 84; s.hits = [];
    const bass = s.inst.clave === 'fa', key = s.key, map = flats(key) ? FL : SH, up = s.inst.lectura;
    const base = bass ? 2 * 7 + 4 : 4 * 7 + 2;                       // línea de abajo: Sol2 o Mi4
    const st = (m) => { m += up; const [d, a] = map[((m % 12) + 12) % 12]; return [d + 7 * (Math.floor(m / 12) - 1), a]; };
    const stf = (m) => { const lo = Math.floor(m), f = m - lo; const a = st(lo), b = st(lo + 1); return (a[0] + a[1] / 2) * (1 - f) + (b[0] + b[1] / 2) * f; };
    let lo = base - 2, hi = base + 10; s.notes.forEach((q) => { const v = st(q.midi)[0]; lo = Math.min(lo, v - 1); hi = Math.max(hi, v + 1); });
    (s.trace || []).forEach((p) => { if (p[1]) { const v = stf(p[1]); lo = Math.min(lo, v); hi = Math.max(hi, v); } });
    hi = Math.min(hi, base + 22); lo = Math.max(lo, base - 16);
    const T = 104, B = h - (w < 640 ? 84 : 26), step = Math.min(14, (B - T) / (hi - lo + 2)), mid = (T + B) / 2 + ((hi + lo) / 2 - base) * step;
    const Yv = (v) => mid - (v - base) * step, X = (b) => s.left + 26 + (b - s.from) / s.span * (w - s.left - 44);
    const t = Yv(base + 8), b = Yv(base);
    const wash = g.createLinearGradient(0, t - 60, 0, b + 60); wash.addColorStop(0, mix(s.inst.color, 0)); wash.addColorStop(.5, mix(s.inst.color, .1)); wash.addColorStop(1, mix(s.inst.color, 0)); g.fillStyle = wash; g.fillRect(0, t - 60, w, b - t + 120);
    s.num = t - 10; grid(g, s, (q) => X(q) - 17, t, b);
    g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) { const y = Yv(base + i * 2); g.beginPath(); g.moveTo(14, y); g.lineTo(w - 14, y); g.stroke(); }
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.font = step * 7.6 + 'px "Noto Music",serif'; g.fillText(bass ? '𝄢' : '𝄞', 20, bass ? Yv(base + 6) + step * 2.1 : Yv(base + 2) + step * .3);
    if (up) { g.font = '600 13px Inter,sans-serif'; g.fillText('8', 42, b + step * 3.6 + 8); }
    voice(g, s, X, (m) => Yv(stf(m)), s.inst.color);
    s.notes.forEach((q, i) => {
      const [v, a] = st(q.midi), x = X(q.beat), y = Yv(v), x2 = X(q.beat + q.dur); if (x < s.left - 6 || x > w) return;
      const on = s.pos != null && s.pos >= q.beat && s.pos < q.beat + q.dur, sel = i === s.sel, r = step * 1.08, col = s.inst.color;
      g.fillStyle = mix(col, on ? .6 : .24); rr(g, x, y - step * .42, Math.max(6, x2 - x - 3), step * .84, 5); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 1.2;
      for (let k = base - 2; k >= v; k -= 2) { g.beginPath(); g.moveTo(x - r - 5, Yv(k)); g.lineTo(x + r + 5, Yv(k)); g.stroke(); }
      for (let k = base + 10; k <= v; k += 2) { g.beginPath(); g.moveTo(x - r - 5, Yv(k)); g.lineTo(x + r + 5, Yv(k)); g.stroke(); }
      if (on) { const gl = g.createRadialGradient(x, y, 2, x, y, 42); gl.addColorStop(0, mix(col, .75)); gl.addColorStop(1, mix(col, 0)); g.fillStyle = gl; g.fillRect(x - 42, y - 42, 84, 84); }
      const c = sel ? '#fff' : col, open = q.dur >= 1.75; g.fillStyle = g.strokeStyle = c;
      g.save(); g.translate(x, y); g.rotate(-.35); g.beginPath(); g.ellipse(0, 0, r * 1.18, r * .84, 0, 0, 7); if (open) { g.lineWidth = 2.6; g.stroke(); } else g.fill(); g.restore();
      if (q.dur < 3.5) {
        const dn = v >= base + 4 ? 1 : -1, sx = x - dn * r * 1.05, ey = y + dn * step * 6.4; g.lineWidth = 1.8; g.beginPath(); g.moveTo(sx, y); g.lineTo(sx, ey); g.stroke();
        for (let k = 0, n = q.dur < .32 ? 2 : q.dur < .8 ? 1 : 0; k < n; k++) { const fy = ey - dn * k * step * 1.7; g.lineWidth = 2.4; g.beginPath(); g.moveTo(sx, fy); g.quadraticCurveTo(sx + 11, fy - dn * step * 1.4, sx + 8, fy - dn * step * 3.4); g.stroke(); }
      }
      if (a) { g.font = step * 2.6 + 'px "Noto Music",Inter,sans-serif'; g.textAlign = 'right'; g.fillText(a > 0 ? '♯' : '♭', x - r - 5, y + step * .9); }
      if (sel) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; rr(g, x - r - 7, y - r - 7, r * 2 + 14, r * 2 + 14, 9); g.stroke(); }
      s.hits.push([x - 14, y - 22, Math.max(28, x2 - x + 14), 44, i]);
    });
    head(g, s, X, t - 26, b + 26);
  }

  function ribbon(cv, s) {
    const { g, w, h } = fit(cv); s.w = w; s.left = 62; s.hits = [];
    const all = s.notes.map((q) => q.midi).concat((s.trace || []).filter((p) => p[1]).map((p) => p[1]));
    let lo = Math.floor(Math.min(...all, 999)), hi = Math.ceil(Math.max(...all, -1)); if (hi < 0) { lo = 55; hi = 67; }
    const c = (lo + hi) / 2, half = Math.max(7, (hi - lo) / 2 + 2); lo = Math.floor(c - half); hi = Math.ceil(c + half);
    const T = 106, B = h - (w < 640 ? 88 : 34), rh = (B - T) / (hi - lo + 1), Y = (m) => B - (m - lo + .5) * rh, X = (b) => s.left + 8 + (b - s.from) / s.span * (w - s.left - 24);
    for (let m = lo; m <= hi; m++) {
      const blk = [1, 3, 6, 8, 10].includes(pc(m)), y = Y(m) - rh / 2, on = s.liveMidi && Math.round(s.liveMidi) === m || s.pos != null && s.notes.some((q) => q.midi === m && s.pos >= q.beat && s.pos < q.beat + q.dur);
      g.fillStyle = blk ? '#0b0d0d' : '#131716'; g.fillRect(s.left, y, w, rh - 1);
      if (on) { g.fillStyle = mix(s.inst.color, .13); g.fillRect(s.left, y, w, rh - 1); }
      g.fillStyle = on ? s.inst.color : blk ? '#1c1c1c' : '#ececec'; rr(g, 6, y, blk ? 36 : 52, rh - 1.5, 3); g.fill();
      if (pc(m) === 0 && rh > 9) { g.fillStyle = '#111'; g.font = '600 12px Inter,sans-serif'; g.textAlign = 'right'; g.fillText('Do' + (m / 12 - 1), 55, y + rh / 2 + 4); }
    }
    grid(g, s, X, T, B);
    s.notes.forEach((q, i) => {
      const x = X(q.beat), x2 = X(q.beat + q.dur), y = Y(q.midi + (q.cents || 0) / 100); if (x2 < s.left || x > w) return;
      const on = s.pos != null && s.pos >= q.beat && s.pos < q.beat + q.dur, hh = Math.max(7, Math.min(30, rh * 1.05) * (.6 + .4 * q.vel)), xx = Math.max(s.left, x);
      if (on) { g.fillStyle = mix(s.inst.color, .25); rr(g, xx - 6, y - hh / 2 - 6, x2 - xx + 9, hh + 12, 14); g.fill(); }
      const f = g.createLinearGradient(xx, 0, x2, 0); f.addColorStop(0, s.inst.color); f.addColorStop(1, mix(s.inst.color, .55)); g.fillStyle = f; rr(g, xx, y - hh / 2, Math.max(6, x2 - xx - 3), hh, 9); g.fill();
      if (i === s.sel) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
      if (x2 - x > 44 && hh > 15) { g.fillStyle = '#0b0b0b'; g.font = '600 13px Inter,sans-serif'; g.textAlign = 'left'; g.fillText(name(q.midi, s.key).split(' ')[0], xx + 8, y + 5); }
      s.hits.push([x, y - 22, Math.max(24, x2 - x), 44, i]);
    });
    voice(g, s, X, Y, s.inst.color); head(g, s, X, T, B);
  }

  function scene(cv, s) {
    const { g, w, h } = fit(cv); s.hits = []; const small = w < 640, cx = w / 2, cy = (h - (small ? 70 : 0)) / 2 + (small ? 26 : 14), R = Math.min(w * .4, (h - (small ? 150 : 90)) / 2);
    const act = []; s.tracks.forEach((t) => t.notes.forEach((q, i) => { if (s.pos != null && s.pos >= q.beat && s.pos < q.beat + q.dur && !s.rec) act.push({ m: q.midi, c: t.color, v: q.vel, id: t.id + ':' + i, age: s.pos - q.beat }); }));
    if (s.liveMidi) act.push({ m: s.liveMidi, c: s.inst.color, v: Math.min(1, .3 + s.level * 5), id: 'v', age: 1 });
    const col = act.length ? act[act.length - 1].c : s.inst.color, bg = g.createRadialGradient(cx, cy, R * .1, cx, cy, Math.max(w, h) * .62); bg.addColorStop(0, mix(col, act.length ? .26 : .12)); bg.addColorStop(1, mix(col, 0)); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const P = (m, r) => { const a = (m % 12) / 12 * Math.PI * 2 - Math.PI / 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const rad = (m) => R * (.42 + .4 * Math.max(0, Math.min(1, (m - 28) / 64)));
    // La melodía como constelación: cada nota en su lugar del círculo, más afuera mientras más aguda.
    s.tracks.forEach((t) => { if (!t.notes.length) return; g.strokeStyle = mix(t.color, .3); g.lineWidth = 1.3; g.beginPath(); t.notes.forEach((q, i) => { const p = P(q.midi, rad(q.midi)); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); t.notes.forEach((q) => { const p = P(q.midi, rad(q.midi)); g.fillStyle = mix(t.color, .75); g.beginPath(); g.arc(p[0], p[1], 2.5 + q.vel * 3, 0, 7); g.fill(); }); });
    if (s.rec && s.trace) { g.strokeStyle = mix(s.inst.color, .8); g.lineWidth = 2.4; g.beginPath(); let o = 0; s.trace.slice(-160).forEach((p) => { if (!p[1]) { o = 0; return; } const q = P(p[1], rad(p[1])); o ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); o = 1; }); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R * .9, 0, 7); g.stroke();
    const nm = flats(s.key) ? ESb : ES; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) { const p = P(i, R * 1.03), a = act.find((k) => pc(k.m) === i); g.fillStyle = a ? a.c : 'rgba(255,255,255,.6)'; g.font = (a ? '800 22px' : '500 14px') + ' Inter,sans-serif'; g.fillText(nm[i], p[0], p[1]); }
    g.textBaseline = 'alphabetic';
    // Corona con el sonido real que está saliendo.
    const wave = s.wave; if (wave) { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); const n = 220; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, fade = Math.sin(Math.PI * i / n), r = R * .27 + wave[(i % n) * 2] * R * 1.5 * fade; const x = cx + Math.cos(a - Math.PI / 2) * r, y = cy + Math.sin(a - Math.PI / 2) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.fillStyle = mix(col, .16); g.fill(); g.stroke(); }
    act.forEach((k) => { const p = P(k.m, rad(k.m)), r = 16 + 22 * k.v, gl = g.createRadialGradient(p[0], p[1], 1, p[0], p[1], r * 2); gl.addColorStop(0, '#fff'); gl.addColorStop(.18, k.c); gl.addColorStop(1, mix(k.c, 0)); g.fillStyle = gl; g.beginPath(); g.arc(p[0], p[1], r * 2, 0, 7); g.fill(); });
    if (!calm) {
      const ids = act.map((k) => k.id).join(); if (ids !== lastOn) { act.forEach((k) => { if (!lastOn.split(',').includes(k.id)) { const p = P(k.m, rad(k.m)); for (let i = 0; i < 14; i++) { const a = Math.random() * 7, v = .6 + Math.random() * 2.4; sparks.push({ x: p[0], y: p[1], dx: Math.cos(a) * v, dy: Math.sin(a) * v, l: 1, c: k.c }); } } }); lastOn = ids; }
      sparks = sparks.filter((q) => (q.l -= .022) > 0).slice(-240); sparks.forEach((q) => { q.x += q.dx; q.y += q.dy; g.fillStyle = mix(q.c, q.l * .8); g.beginPath(); g.arc(q.x, q.y, 1 + 2 * q.l, 0, 7); g.fill(); });
    }
  }

  function mini(cv, notes, color, len) {
    const { g, w, h } = fit(cv); if (!notes.length) { g.fillStyle = '#a6aaa9'; g.font = '13px Inter,sans-serif'; g.fillText('Vacío: listo para grabar', 12, h / 2 + 5); return; }
    const lo = Math.min(...notes.map((q) => q.midi)), hi = Math.max(...notes.map((q) => q.midi)), k = (h - 16) / Math.max(5, hi - lo); g.fillStyle = color;
    notes.forEach((q) => { rr(g, 6 + q.beat / len * (w - 12), h - 10 - (q.midi - lo) * k, Math.max(3, q.dur / len * (w - 12) - 1.5), 5, 2); g.fill(); });
  }
  root.CantaloVisual = { staff, ribbon, scene, mini, name, ES, ESb, flats, busy: () => sparks.length > 0 };
})(window);
