// La llegada: Calíope aparece como una lira del tamaño de la pantalla. Tiene cuatro cuerdas, una por oficio. Se tocan, suenan y abren la conversación.
import { useEffect, useRef, useState } from 'react';
import { toque } from './suena.js';

const CUERDAS = [
  { v: 'coro', n: 'Música', d: 'Tu Coro empieza igual que el verso.', w: 5, f: 2.1, son: [48, 55, 64, 67] },
  { v: 'letra', n: 'Letra', d: 'Hay una palabra que yo pensaría dos veces.', w: 3.800, f: 2.700, son: [50, 57, 66, 69] },
  { v: 'cabina', n: 'Sonido', d: 'La guitarra le está tapando la voz.', w: 2.800, f: 3.400, son: [55, 62, 71, 74] },
  { v: 'produccion', n: 'Producción', d: 'Va un poco rápida para lo que dice.', w: 2, f: 4.200, son: [60, 67, 76, 79] }];
const quieto = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

export function Llegada({ ir, cerrar, titulo, face }) {
  const [on, setOn] = useState(-1), [txt, setTxt] = useState(''), [sale, setSale] = useState(false), P = useRef([]), A = useRef([0, 0, 0, 0]), T = useRef(0);
  // Cada cuerda se mueve como una de verdad: quieta en las puntas, y se va apagando.
  useEffect(() => { let id, last = 0; const calm = quieto();
    const f = (ms) => { const t = ms / 1000, dt = Math.min(.05, t - last); last = t;
      CUERDAS.forEach((c, i) => { const a = (A.current[i] *= Math.exp(-dt * 1.500)), idle = calm ? 0 : 1.100 * Math.sin(t * .7 + i * 1.600); let d = 'M50 0';
        for (let k = 1; k <= 40; k++) { const y = k / 40, x = calm ? 0 : (a * Math.sin(t * c.f * 14) + idle) * Math.sin(Math.PI * y) + a * .35 * Math.sin(t * c.f * 28 + 1) * Math.sin(2 * Math.PI * y); d += `L${(50 + x).toFixed(2)} ${y * 1000}`; }
        P.current[i]?.forEach((p) => p?.setAttribute('d', d)); });
      id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => { cancelAnimationFrame(id); clearTimeout(T.current); }; }, []);
  const roza = (i) => { setOn(i); A.current[i] = Math.max(A.current[i], 7); };
  const abre = (i) => { if (sale) return; setOn(i); A.current[i] = 26; toque(CUERDAS[i].son); setSale(true); T.current = setTimeout(() => ir(CUERDAS[i].v), quieto() ? 0 : 1050); };
  const h = new Date().getHours(), hola = h < 5 || h >= 19 ? 'Buenas noches' : h < 12 ? 'Buenos días' : 'Buenas tardes';
  return <section className={'llega' + (sale ? ' sale' : '')} aria-label="Calíope">
    <header><h1>{hola}, Lucía.</h1><p aria-live="polite">{on < 0 ? `Estuve mirando «${titulo}». ¿Por dónde empezamos?` : CUERDAS[on].d}</p></header>
    <div className="arpa">
      <svg className="marco izq" viewBox="0 0 200 1000" preserveAspectRatio="none" aria-hidden="true"><path d="M196 985C70 940 2 760 26 560 46 400 150 330 138 180 132 104 84 60 36 74 6 84 6 128 38 132" /></svg>
      {CUERDAS.map((c, i) => <button type="button" key={c.v} className={'cuerda' + (on === i ? ' on' : '')} onPointerEnter={() => roza(i)} onFocus={() => roza(i)} onClick={() => abre(i)} aria-label={`${c.n}. ${c.d}`}>
        <i /><svg viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true">{['halo', 'hilo'].map((k, j) => <path key={k} className={k} strokeWidth={j ? c.w : c.w * 4} ref={(e) => { (P.current[i] ||= [])[j] = e; }} />)}</svg><span>{c.n}</span></button>)}
      <svg className="marco der" viewBox="0 0 200 1000" preserveAspectRatio="none" aria-hidden="true"><path d="M196 985C70 940 2 760 26 560 46 400 150 330 138 180 132 104 84 60 36 74 6 84 6 128 38 132" /></svg>
    </div>
    <form onSubmit={(e) => { e.preventDefault(); if (txt.trim()) abre(/letra|verso|palabra|rima/i.test(txt) ? 1 : /voz|suena|ruido|mezcla|volumen/i.test(txt) ? 2 : /r[aá]pid|lent|tempo|velocidad|aire/i.test(txt) ? 3 : 0); }}><input value={txt} onChange={(e) => setTxt(e.target.value)} aria-label="Escríbele a Calíope" placeholder="O cuéntame qué buscas" /><button type="submit" className="round main" aria-label={txt ? 'Enviar' : 'Hablarle'}>{face(txt ? 'envia' : 'mic')}</button></form>
    <button type="button" className="solo" onClick={cerrar}>Seguir componiendo</button>
  </section>;
}
