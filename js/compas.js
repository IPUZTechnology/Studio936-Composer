// En cuánto cuenta la canción: 4/4, 3/4 o 6/8. Lo manda el estilo: una canción de bambuco cuenta en 6/8, una de pasillo en 3/4 y todas las demás en 4/4, como siempre.
// Por dentro todo se mide en negras: un compás de 4/4 son cuatro; uno de 3/4 o de 6/8, tres (doce semicorcheas). Lo que cambia entre 3/4 y 6/8 es dónde cae el pulso.
// Aquí no hay pantalla ni sonido: se prueba en pruebas/compas.prueba.js.
(function (root) {
  'use strict';
  // n: negras por compás. pasos: semicorcheas. pulso: semicorcheas de cada pulso. tope: el tempo, contado en pulsos.
  const TIPOS = {
    '4/4': { id: '4/4', n: 4, pasos: 16, pulso: 4, tope: [60, 160], cuenta: 'Uno, dos, tres, cuatro' },
    '3/4': { id: '3/4', n: 3, pasos: 12, pulso: 4, tope: [60, 220], cuenta: 'Uno, dos, tres' },
    '6/8': { id: '6/8', n: 3, pasos: 12, pulso: 6, tope: [60, 160], cuenta: 'Uno, dos, tres, cuatro, cinco, seis' }
  };
  const ESTILO = { bambuco: '6/8', pasillo: '3/4', pasillolento: '3/4', merenguev: '6/8', tumbado: '3/4' };
  const de = (style) => TIPOS[ESTILO[style]] || TIPOS['4/4'];
  const ahora = () => { let s = ''; try { s = root.Studio936AppBridge?.getStyle?.() || ''; } catch (_) {} return de(s); };
  // El tempo se guarda en negras por minuto. En 6/8 se muestra como lo cuenta el músico: la negra con puntillo.
  const vista = (bpm, c = ahora()) => bpm * 4 / c.pulso, real = (v, c = ahora()) => v * c.pulso / 4;
  const topes = (c = ahora()) => c.tope.map((v) => real(v, c));
  const cabe = (bpm, c = ahora()) => { const [a, b] = topes(c); return Math.max(a, Math.min(b, Number(bpm) || real(95, c))); };
  const segundos = (bpm, c = ahora()) => c.n * 60 / bpm;
  // El metrónomo. En una semicorchea: 2 si es el primer tiempo, 1 si es otro, 0 si no suena. El paso puede venir corrido, de toda la canción.
  const clic = (paso, c = ahora()) => { const s = ((paso % c.pasos) + c.pasos) % c.pasos; return !s ? 2 : s % c.pulso ? 0 : 1; };
  // Un compás de conteo antes de grabar: [{ en: negras desde que empieza, fuerte }]. En 6/8 se cuentan las seis corcheas.
  const conteo = (c = ahora()) => { const paso = c.pulso === 6 ? .5 : 1; return Array.from({ length: c.n / paso }, (_, i) => ({ en: i * paso, fuerte: !i, medio: c.pulso === 6 && i === 3 })); };
  // Los estilos que se pueden tocar sobre una canción sin descuadrarla: los que cuentan igual.
  const iguales = (a, b) => de(a).id === de(b).id;
  // Las cuadrículas de la pantalla (repeat(var(--tiempos, 4), 1fr)) siguen a la canción.
  const pintar = () => { try { root.document.documentElement.style.setProperty('--tiempos', ahora().n); } catch (_) {} };
  const API = { TIPOS, ESTILO, de, ahora, n: () => ahora().n, pasos: () => ahora().pasos, lista: () => Array.from({ length: ahora().n }, (_, i) => i), vista, real, redondo: (bpm, c) => Math.round(vista(bpm, c)), topes, cabe, segundos, clic, conteo, iguales, pintar };
  root.Studio936Compas = API; if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
