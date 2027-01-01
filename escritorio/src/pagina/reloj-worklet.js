// La tarjeta y los parlantes llevan relojes distintos: aunque digan lo mismo, uno va un poquito más rápido. Sin esto, una grabación larga se corre.
// Guarda unos milisegundos y lee a la velocidad justa para que ese colchón no crezca ni se acabe. La lectura es por «sinc» de 32 puntos: no opaca los agudos.
const PUNTOS = 32, FASES = 512, tabla = new Float32Array((FASES + 1) * PUNTOS);
for (let f = 0; f <= FASES; f++) { let s = 0; const a = f * PUNTOS; for (let i = 0; i < PUNTOS; i++) { const x = i - (PUNTOS / 2 - 1) - f / FASES, c = .96, v = Math.abs(x) < 1e-9 ? c : Math.sin(Math.PI * x * c) / (Math.PI * x), u = (x + PUNTOS / 2) / PUNTOS, w = u <= 0 || u >= 1 ? 0 : .35875 - .48829 * Math.cos(2 * Math.PI * u) + .14128 * Math.cos(4 * Math.PI * u) - .01168 * Math.cos(6 * Math.PI * u); tabla[a + i] = v * w; s += v * w; } for (let i = 0; i < PUNTOS; i++) tabla[a + i] /= s; }
class Reloj extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) {
    super(); this.n = o.canales; this.base = o.tasa / sampleRate; this.largo = 262144; this.fijo = !!o.seguro; this.anillo = Array.from({ length: this.n }, () => new Float32Array(this.largo)); this.w = 0; this.r = 0; this.anda = false; this.vivo = true;
    this.meta = o.seguro ? Math.ceil(o.seguro * o.tasa) : Math.max(Math.ceil(o.bloque * 1.5 + 128 * this.base + PUNTOS + o.tasa * .008), Math.min(o.tasa * .12, (o.aprendido || 0) * o.tasa)); this.media = null; this.suma = 0; this.faltas = 0; this.cuenta = 0;
    this.port.onmessage = ({ data: d, ports }) => { if (d.puerto) { this.puerto = ports[0]; this.puerto.onmessage = (e) => this.entra(e.data); } else if (d.fin) { this.vivo = false; this.puerto?.close(); } };
  }
  entra(x) { const ya = currentTime; if (this.ultima !== undefined) this.tarde = Math.max(this.tarde || 0, ya - this.ultima); this.ultima = ya; const n = this.n, L = x.length / n | 0, m = this.largo - 1; for (let c = 0; c < n; c++) { const a = this.anillo[c]; for (let i = 0, k = c, w = this.w; i < L; i++, k += n, w++) a[w & m] = x[k]; } this.w += L; }
  process(_, [sale]) {
    const N = sale[0].length, m = this.largo - 1; let hay = this.w - this.r; if (this.anda) this.minimo = Math.min(this.minimo ?? 1e9, hay); if (this.antes !== undefined && currentFrame !== this.antes) this.saltos = (this.saltos || 0) + 1; this.antes = currentFrame + N;
    if (!this.anda) { if (hay < this.meta) return this.vivo; this.r = this.w - this.meta; hay = this.meta; this.anda = true; this.media = hay; }
    if (hay > (this.fijo ? this.largo * .8 : this.meta * 3 + 4096)) { this.r = this.w - this.meta; hay = this.media = this.meta; this.faltas++; } // se trancó el equipo: se pone al día
    // Al grabar corrige más despacio (nunca más de 2,6 centésimas de semitono): prefiere esperar a que se note en el tono.
    const [k, q, tope] = this.fijo ? [.04, 4e-6, .0015] : [.12, 2e-5, .006]; this.media += (hay - this.media) * .004; const e = (this.media - this.meta) / sampleRate; this.suma = Math.max(-.004, Math.min(.004, this.suma + e * q)); const paso = this.base * (1 + Math.max(-tope, Math.min(tope, e * k + this.suma)));
    if (hay < N * paso + PUNTOS) { this.anda = false; this.faltas++; if (this.fijo) this.port.postMessage({ faltas: this.faltas }); else { this.meta = Math.min(this.meta * 1.5, 8192); this.port.postMessage({ faltas: this.faltas, colchon: this.meta / (sampleRate * this.base), aprende: this.meta / (sampleRate * this.base) }); } return this.vivo; }
    for (let i = 0; i < N; i++) { const p = Math.floor(this.r), f = (this.r - p) * FASES, j = f | 0, q = f - j, a = j * PUNTOS, b = a + PUNTOS, z = p - (PUNTOS / 2 - 1); for (let c = 0; c < sale.length; c++) { const y = this.anillo[c]; let s = 0; for (let k = 0; k < PUNTOS; k++) { const t = tabla[a + k]; s += y[(z + k) & m] * (t + (tabla[b + k] - t) * q); } sale[c][i] = s; } this.r += paso; }
    if (!(++this.cuenta & 511)) this.port.postMessage({ colchon: this.media / (sampleRate * this.base), deriva: paso / this.base - 1, faltas: this.faltas, entraron: this.w, tarde: this.tarde, minimo: this.minimo, saltos: this.saltos || 0 }); return this.vivo;
  }
}
registerProcessor('s936-reloj', Reloj);
