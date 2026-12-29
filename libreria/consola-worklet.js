// Los platos de la consola de DJ y el ritmo, todos con el mismo reloj: por eso no se corren entre ellos.
// Usa el reproductor del karaoke (karaoke/motor-worklet.js, que se carga antes). Se prueba en pruebas/consola.prueba.mjs.
(function (root) {
  const FADE = 256, mod = (a, n) => ((a % n) + n) % n, near = (a, n) => { const m = mod(a, n); return m > n / 2 ? m - n : m; };
  class Deck extends root.S936Player {
    constructor() { super(); this.reach = 320; this.near = .3; this.beat = 0; this.one = 0; this.ring = null; this.hand = null; this.back = 0; this.gate = null; this.cut = 1; this.ghost = [new Float32Array(FADE), new Float32Array(FADE)]; this.left = 0; }
    // Todo salto se empalma: lo que sonaba se va mientras entra lo nuevo.
    seek(p) { if (this.on && this.len) { this.mix(Math.round(this.where()), FADE, this.ghost[0], this.ghost[1]); this.left = FADE; } super.seek(p); }
    set(speed, tone) { if (this.speed === speed && this.tone === tone) return; if (this.plainMode() || (speed === 1 && tone === 1)) return super.set(speed, tone); const at = this.where(); this.speed = speed; this.tone = tone; this.pos = at + (this.have - this.read) * speed / tone; }
    // Dónde va, en tiempos contados desde el primer «uno».
    beats() { return this.beat ? (this.place() - this.one) / this.beat : 0; }
    place() { return this.hand ? this.hand.at : this.where(); }
    // Saltar sin perder el pulso: cae en el punto, corrido lo mismo que iba corrido del tiempo.
    jump(p, keep) { const d = keep && this.on && this.beat ? near(this.where() - this.one, this.beat) : 0; if (this.ring && (p + d < this.ring[0] || p + d >= this.ring[1])) this.ring = null; this.seek(p + d); }
    loopBars(bars) { if (!bars || !this.beat) { this.ring = null; return; } const bar = this.beat * 4, from = this.ring ? this.ring[0] : Math.max(0, Math.floor((this.where() - this.one) / bar + .02) * bar + this.one), to = from + bars * bar; if (from >= this.len) return; this.ring = [from, Math.min(to, Math.max(from + bar / 4, this.len))]; }
    // Con la mano en el disco: persigue el dedo, para adelante y para atrás.
    grab() { this.hand = { at: this.where(), to: this.where(), v: this.on ? this.speed : 0 }; }
    drop() { const h = this.hand; if (!h) return; this.hand = null; const on = this.on; this.on = false; super.seek(h.at); this.on = on; }
    turn(L, R, next) {
      const n = L.length, h = this.hand, v0 = h.v, v1 = Math.max(-10, Math.min(10, next)); let end = h.at; for (let i = 0; i < n; i++) end += v0 + (v1 - v0) * i / n;
      const lo = Math.floor(Math.min(h.at, end)) - 2, size = Math.ceil(Math.abs(end - h.at)) + 6; if (!this.wide || this.wide[0].length < size) this.wide = [new Float32Array(size + 1024), new Float32Array(size + 1024)];
      const [a, b] = this.wide; this.mix(lo, size, a, b); let p = h.at; for (let i = 0; i < n; i++) { const q = Math.max(0, p - lo), k = Math.min(size - 2, Math.floor(q)), f = q - k; L[i] = a[k] * (1 - f) + a[k + 1] * f; R[i] = b[k] * (1 - f) + b[k + 1] * f; p += v0 + (v1 - v0) * i / n; } h.at = Math.max(0, Math.min(this.len, p)); h.v = v1;
    }
    // Al revés: mientras tanto la canción sigue andando por debajo y al soltar aparece donde iría.
    reverse(rate) { if (rate && !this.back) { this.slip = this.where(); this.hand = { at: this.slip, to: 0, v: this.speed }; } else if (!rate && this.back) { this.hand = null; this.seek(this.slip); } this.back = rate; }
    wrap(p) { return this.ring && p >= this.ring[1] ? this.ring[0] + mod(p - this.ring[0], this.ring[1] - this.ring[0]) : p; }
    // Un bloque. Devuelve true si la canción se acabó.
    block(L, R) {
      const n = L.length, h = this.hand; L.fill(0); R.fill(0); let end = false, from = 0;
      if (this.back && this.on) { for (const s of this.stems) s.g = s.to; this.turn(L, R, -this.back * this.speed); this.slip = this.wrap(this.slip + n * this.speed); if (this.slip >= this.len) end = true; }
      else if (h) { for (const s of this.stems) s.g += (s.to - s.g) * .12; this.turn(L, R, (h.to - h.at) / (sampleRateOf() * .035)); }
      else if (this.on) { // La vuelta se da en la muestra exacta, no al terminar el bloque: así el golpe del comienzo llega entero y a tiempo.
        const g = this.ring, r = g ? Math.max(0, Math.ceil((g[1] - this.where()) / this.speed)) : n; if (r >= n) end = this.fill(L, R) && !g;
        else { if (r) this.fill(L.subarray(0, r), R.subarray(0, r)); this.left = 0; this.seek(this.wrap(Math.max(g[1], this.where()))); from = r; end = this.fill(L.subarray(r), R.subarray(r)) && !this.ring; } }
      else if (!this.left) return false;
      if (this.left) { for (let i = from; i < n && this.left; i++, this.left--) { const k = FADE - this.left, g = this.left / FADE; L[i] += this.ghost[0][k] * g; R[i] += this.ghost[1][k] * g; } }
      if (this.gate || this.cut < 1) { const b = this.beat || 22050; let t = mod(this.place() - this.one, b * 4); for (let i = 0; i < n; i++) { const to = this.gate && mod(t, b * this.gate.size) / (b * this.gate.size) > .5 ? 1 - this.gate.deep : 1; this.cut += (to - this.cut) * .02; if (!this.gate && this.cut > .999) this.cut = 1; L[i] *= this.cut; R[i] *= this.cut; t += this.speed; } }
      if (end) { this.on = false; this.ring = null; this.back = 0; this.hand = null; super.seek(this.len); } return end;
    }
  }
  const sampleRateOf = () => (typeof sampleRate === 'undefined' ? 44100 : sampleRate);
  // Los tres juntos. follow: { quién: a quién sigue }. El que sigue lleva el tempo que le pusieron y aquí se le cuida el pulso.
  class Table {
    constructor() { this.d = [new Deck(), new Deck(), new Deck()]; this.follow = {}; }
    // Lleva un plato al mismo punto del compás que el otro.
    match(i, j) { const a = this.d[i], b = this.d[j]; if (!a.beat || !b.beat || !a.len) return; const full = a.ring ? a.ring[1] - a.ring[0] : a.len, span = i === 2 ? Math.max(4, Math.round(full / a.beat)) : 4, d = near(b.beats() - a.beats(), span); let p = a.where() + d * a.beat; if (i === 2) p = mod(p, full); else if (p < 0) p += a.beat * 4; a.seek(p); }
    care(i, j) {
      const a = this.d[i], b = this.d[j]; if (!a || !b || !a.on || !b.on || a.hand || b.hand || a.back || b.back || !a.beat || !b.beat) return; const e = near(b.beats() - a.beats(), 1) * a.beat, far = Math.abs(e);
      if (far < 40) return; if (far > 1800 || a.plainMode()) { if (far > 350) a.seek(a.where() + e); return; } a.pos += Math.max(-24, Math.min(24, e)) * .25;
    }
    block(outs) { for (const i in this.follow) this.care(+i, this.follow[i]); let end = null; outs.forEach((o, i) => { if (this.d[i].block(o[0], o[1])) (end = end || []).push(i); }); return end; }
    state() { return this.d.map((x) => ({ at: x.place(), v: x.hand && x.back ? -x.back * x.speed : x.hand ? x.hand.v : x.on ? x.speed : 0, on: x.on, ring: x.ring, len: x.len })); }
    tell(m) {
      const x = this.d[m.i]; if ('follow' in m) this.follow = m.follow; if (!x) return;
      if (m.load) { x.on = false; x.stems = []; x.len = 0; x.ring = x.hand = null; x.back = 0; x.left = 0; x.seek(0); } if (m.stem) x.add(m.stem);
      if (m.gains) m.gains.forEach((g, k) => { if (x.stems[k]) x.stems[k].to = g; }); if (m.grid) { x.beat = m.grid.beat; x.one = m.grid.one; } if (m.speed) x.set(m.speed, m.tone);
      if ('seek' in m) { x.back = 0; x.hand = null; x.ring = x.ring && m.seek >= x.ring[0] && m.seek < x.ring[1] ? x.ring : null; x.seek(m.seek); } if ('jump' in m) x.jump(m.jump, m.keep);
      if ('loop' in m) x.loopBars(m.loop); if ('match' in m) this.match(m.i, m.match); if ('on' in m) { if (m.on && !x.on) x.fade = 0; if (!m.on && x.on && !x.hand) { x.mix(Math.round(x.where()), FADE, x.ghost[0], x.ghost[1]); x.left = FADE; } x.on = m.on; }
      if (m.grab) { x.back = 0; x.grab(); } if (m.turn && x.hand) x.hand.to = Math.max(0, Math.min(x.len, x.hand.to + m.turn)); if (m.drop) x.drop(); if ('reverse' in m) x.reverse(m.reverse); if ('gate' in m) x.gate = m.gate;
    }
  }
  root.S936Table = Table; if (typeof registerProcessor === 'undefined') return;
  registerProcessor('s936-consola', class extends AudioWorkletProcessor {
    constructor() { super(); this.t = new Table(); this.n = 0; this.port.onmessage = ({ data: m }) => { for (const x of Array.isArray(m) ? m : [m]) this.t.tell(x); this.say(); }; }
    say(end) { this.port.postMessage({ d: this.t.state(), t: currentTime, end }); }
    process(_, outs) { const end = this.t.block(outs); if (end || ++this.n % 10 === 0) this.say(end); return true; }
  });
  // La cinta: guarda lo que sale de la consola, tal cual, para la mezcla grabada.
  registerProcessor('s936-cinta', class extends AudioWorkletProcessor {
    constructor() { super(); this.on = false; this.cut(); this.port.onmessage = ({ data: m }) => { if (m.on) { this.on = true; this.cut(); } else if (this.on) { this.on = false; this.send(true); } }; }
    cut() { this.b = new Int16Array(44100 * 2); this.k = 0; }
    send(last) { const b = this.b.slice(0, this.k); this.port.postMessage({ b, last }, [b.buffer]); this.cut(); }
    process([[L, R]]) { if (!this.on) return true; for (let i = 0; i < 128; i++) { this.b[this.k++] = Math.max(-1, Math.min(1, L ? L[i] : 0)) * 32767; this.b[this.k++] = Math.max(-1, Math.min(1, L ? (R || L)[i] : 0)) * 32767; if (this.k === this.b.length) this.send(); } return true; }
  });
})(globalThis);
