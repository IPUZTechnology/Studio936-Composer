// El reproductor del karaoke: todos los canales salen de un solo reloj, así que nunca se corren entre ellos.
// Más despacio sin que baje el tono, y otro tono sin que cambie la velocidad. A velocidad y tono originales no toca el sonido.
(function (root) {
  const N = 2048, H = 1024, S = 512, WIN = new Float32Array(N); for (let i = 0; i < N; i++) WIN[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N);
  class Player {
    constructor() { this.stems = []; this.len = 0; this.pos = 0; this.speed = 1; this.tone = 1; this.loop = null; this.on = false; this.fade = 0; this.reach = S; this.near = 0; this.clear(); }
    add(ch) { this.stems.push({ ch, g: 1, to: 1 }); this.len = Math.max(this.len, ch[0].length); }
    clear() { this.out = [new Float32Array(H * 8), new Float32Array(H * 8)]; this.have = 0; this.read = 0; this.tail = [new Float32Array(H), new Float32Array(H)]; this.prev = -1; this.fade = 0; }
    seek(p) { this.pos = Math.max(0, Math.min(this.len, p)); this.clear(); }
    set(speed, tone) { if (speed === this.speed && tone === this.tone) return; const at = this.where(); this.speed = speed; this.tone = tone; this.seek(at); }
    plainMode() { return this.speed === 1 && this.tone === 1; }
    where() { return this.plainMode() ? this.pos : Math.max(0, Math.min(this.len, this.pos - (this.have - this.read) * this.speed / this.tone)); }
    // Suma de los canales, cada uno a su volumen, desde la muestra p.
    mix(p, n, L, R) { L.fill(0, 0, n); R.fill(0, 0, n); for (const s of this.stems) { const g = s.g / 32768; if (g < 1e-6) continue; const a = s.ch[0], b = s.ch[1] || a, z = Math.min(n, a.length - p); for (let i = Math.max(0, -p); i < z; i++) { L[i] += a[p + i] * g; R[i] += b[p + i] * g; } } }
    // Un grano más: se busca cerca de donde toca el pedazo que mejor empalma con lo que ya salió.
    // reach: cuánto se puede correr un pedazo; near: cuánto se prefiere el lugar exacto (la consola de DJ, para no perder el pulso).
    grain() {
      const S = this.reach, T = this.tmp || (this.tmp = [new Float32Array(N + 2 * S), new Float32Array(N + 2 * S), new Float32Array(H), new Float32Array(H)]), base = Math.round(this.pos); let d = 0; this.mix(base - S, N + 2 * S, T[0], T[1]);
      if (this.prev >= 0) {
        this.mix(this.prev + H, H, T[2], T[3]); const score = (o, step) => { let x = 0, e = 1e-9; for (let i = 0; i < H; i += step) { const c = T[0][o + i] + T[1][o + i]; x += c * (T[2][i] + T[3][i]); e += c * c; } return x / Math.sqrt(e) * (x > 0 ? 1 - this.near * Math.abs(o - S) / S : 1); };
        let at = S, best = score(S, 6); for (let o = 0; o <= 2 * S; o += 6) { const v = score(o, 6); if (v > best) { best = v; at = o; } } best = score(at, 3); let fine = at; for (let o = Math.max(0, at - 6); o <= Math.min(2 * S, at + 6); o++) { const v = score(o, 3); if (v > best) { best = v; fine = o; } } d = fine - S;
      }
      const used = Math.floor(this.read); if (used) { for (const o of this.out) o.copyWithin(0, used, this.have); this.have -= used; this.read -= used; }
      for (let c = 0; c < 2; c++) { const src = T[c], o = this.out[c], t = this.tail[c], q = S + d; for (let i = 0; i < H; i++) { o[this.have + i] = t[i] + src[q + i] * (this.prev < 0 ? 1 : WIN[i]); t[i] = src[q + H + i] * WIN[H + i]; } }
      this.have += H; this.prev = base + d; this.pos += H * this.speed / this.tone;
    }
    // Llena un bloque. Devuelve true cuando la canción se acaba.
    fill(L, R) {
      const n = L.length; for (const s of this.stems) { s.g += (s.to - s.g) * .12; if (Math.abs(s.to - s.g) < 1e-4) s.g = s.to; }
      if (this.loop && this.where() >= this.loop[1]) this.seek(this.loop[0]);
      if (this.plainMode()) { this.pos = Math.round(this.pos); this.mix(this.pos, n, L, R); this.pos += n; }
      else for (let i = 0; i < n; i++) { while (this.have - this.read < 3) this.grain(); const k = Math.floor(this.read), f = this.read - k; L[i] = this.out[0][k] * (1 - f) + this.out[0][k + 1] * f; R[i] = this.out[1][k] * (1 - f) + this.out[1][k + 1] * f; this.read += this.tone; }
      if (this.fade < 1) for (let i = 0; i < n && this.fade < 1; i++) { this.fade = Math.min(1, this.fade + 1 / 220); L[i] *= this.fade; R[i] *= this.fade; }
      for (let i = 0; i < n; i++) { L[i] = Math.max(-1, Math.min(1, L[i])); R[i] = Math.max(-1, Math.min(1, R[i])); } return this.where() >= this.len;
    }
  }
  root.S936Player = Player; if (typeof registerProcessor === 'undefined') return;
  registerProcessor('s936-karaoke', class extends AudioWorkletProcessor {
    constructor() {
      super(); this.p = new Player(); this.n = 0; this.out = 0;
      this.port.onmessage = ({ data: m }) => { const p = this.p; if (m.load) { p.stems = []; p.len = 0; p.seek(0); p.on = false; p.loop = null; } if (m.stem) p.add(m.stem); if (m.gains) m.gains.forEach((g, i) => { if (p.stems[i]) p.stems[i].to = g; }); if (m.speed) p.set(m.speed, m.tone); if ('loop' in m) p.loop = m.loop; if ('seek' in m) p.seek(m.seek); if ('on' in m) { if (m.on && !p.on) p.fade = 0; p.on = m.on; } this.say(); };
    }
    say(end) { this.port.postMessage({ at: this.p.where() / sampleRate, t: currentTime, on: this.p.on, end: !!end }); }
    process(_, [[L, R]]) { if (!this.p.on || !L) return true; const end = this.p.fill(L, R || new Float32Array(L.length)); if (end) { this.p.on = false; this.p.seek(0); this.say(true); } else if (++this.n % 12 === 0) this.say(); return true; }
  });
})(globalThis);
