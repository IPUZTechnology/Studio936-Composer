class Grabador extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.n = 0; }
  process(inputs) {
    const c = inputs[0][0];
    if (c) for (let i = 0; i < c.length; i++) {
      this.b[this.n++] = c[i];
      if (this.n === 1024) { this.port.postMessage({ x: this.b.slice(), end: currentTime + (i + 1) / sampleRate }); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('grabador', Grabador);
