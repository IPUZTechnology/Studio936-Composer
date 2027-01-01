// Qué tiene que salir de grabar-caso.js, en cualquier navegador.
module.exports = (r, ok) => {
  const near = (a, b, e) => Math.abs(a - b) <= e, MS = 4; // milésimas de segundo que se perdonan
  ok('sonando: cada golpe cae en su tiempo', r.playing[0] >= 7 && r.playing[1] <= MS, r.playing);
  ok('WAV de 24 bits, una toma por parte', r.types.length >= 2 && r.types.every((t) => t[2] === 'audio/wav' && t[3] === 24 && t[4] === 1), r.types);
  ok('● y después ▶: a tiempo, y lo de antes queda escondido', r.before[0] >= 3 && r.before[1] <= MS && near(r.before[2], 0, .005) && r.before[3] > 1.2, r.before);
  ok('sin música: queda donde está la línea', r.alone[0] === 1 && near(r.alone[1], 2.3, .15) && r.alone[2] > 1, r.alone);
  ok('usa el retraso medido, y la entrada 2 queda al centro', r.gauge[0] >= 2 && r.gauge[1] <= MS && r.gauge[2][4] === 1, r.gauge);
  ok('al volver a arrancar mientras graba, todo sigue a tiempo y sin doblarse', r.again[0] >= 5 && r.again[1] <= MS && r.again[2] === r.again[0], r.again);
  ok('guardar no corta ni devuelve la canción que suena', r.cuts === 2 && r.still, [r.cuts, r.still]);
  ok('una nota que cruza de parte no tiene hueco', JSON.stringify(r.seam) === '[[false,true],[true,false]]' && r.pure < 1e-4 && r.loud, [r.seam, r.pure, r.loud]);
  ok('una toma vieja sigue sonando', r.old && r.old[1] > .5, r.old);
  ok('seis minutos caben en la nube sin comprimir con pérdida', r.cloud[1] < 25 && near(r.cloud[3], 360, .01) && r.cloud[4] < 2e-5 * 1.6, r.cloud);
};
