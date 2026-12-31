// La llegada: Calíope sale a escena hecha de polvo de estrellas. Sus cuatro cuerdas son sus oficios: cada una dice lo que notó en la canción y abre la conversación.
import { useEffect, useRef, useState } from 'react';
import { calla } from './estudio.mjs';
import { escena, RASGA } from './escena.js';
import { BASE, CUERDAS, F, LIRA, masa } from './figura.js';
import { toque } from './suena.js';
const SON = { musica: [48, 55, 64, 67], letra: [50, 57, 66, 69], sonido: [55, 62, 71, 74], produccion: [60, 67, 76, 79] }, ENTRA = [[48, 55, 59, 64, 67, 74, 79], [45, 52, 60, 64, 67, 72, 76], [41, 53, 57, 60, 64, 69, 76], [43, 50, 59, 62, 67, 74, 79]], OFICIOS = Object.keys(SON), PELO = masa(0);
const quieta = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// Dónde se para: a la izquierda, o arriba cuando la pantalla es angosta.
const zona = (W, H) => (W < 700 || (W < 1000 && H > W) ? [W / 2, H * (W < 700 ? .36 : .46), W] : [W * .27, H, W * .5]);

/** Su silueta en pequeño, sin detalles que se pierdan. */
export const Sello = () => <svg className="sello" viewBox="40 84 500 616" aria-hidden="true"><path d={F.cuerpo} fill="#ffe2b0" />{PELO.map((d) => <path key={d} d={d} fill="#d99a55" />)}<g fill="none" stroke="#fff3d6" strokeWidth="19" strokeLinecap="round">{LIRA.map((d) => <path key={d} d={d} />)}<path d={BASE} fill="#ffe7b8" /></g><g stroke="#54d3ff" strokeWidth="8">{CUERDAS.map(([a, b, x, y]) => <path key={a} d={`M${a} ${b}L${x} ${y}`} />)}</g><path d={F.mano} fill="#ffe2b0" /><path d={F.manga} fill="#ffe2b0" stroke="#0c1113" strokeWidth="9" /></svg>;

export function Llegada({ t, titulo, mira, abre, pregunta, cerrar, envia }) {
  const [on, setOn] = useState(-1), [txt, setTxt] = useState(''), [sale, setSale] = useState(false), caja = useRef(null), lienzo = useRef(null), S = useRef(null), W = useRef(0);
  useEffect(() => { caja.current.focus({ preventScroll: true }); calla(); const q = quieta(), t0 = performance.now(), T = []; let id; S.current = escena(lienzo.current, zona, q);
    const f = () => { if (!document.hidden) S.current.pinta((performance.now() - t0) / 1000); if (!q) id = requestAnimationFrame(f); }; f(); const re = () => { if (q) f(); }; addEventListener('resize', re);
    if (!q) RASGA.forEach((r, i) => T.push(setTimeout(() => { if (!document.hidden) toque(ENTRA[i], .075, .22); }, r * 1000))); return () => { cancelAnimationFrame(id); T.forEach(clearTimeout); clearTimeout(W.current); removeEventListener('resize', re); }; }, []);
  const toca = (i) => { if (sale) return; setOn(i); S.current.pulsa(i); toque(SON[OFICIOS[i]]); setSale(true); W.current = setTimeout(() => abre(OFICIOS[i]), quieta() ? 0 : 700); };
  return <section ref={caja} tabIndex={-1} role="dialog" aria-modal="true" className={'llega' + (sale ? ' sale' : '')} aria-label="Calíope" onKeyDown={(e) => { if (e.key === 'Escape') cerrar(); if (e.key === 'Tab') { const l = [...caja.current.querySelectorAll('button:not(:disabled),input')], i = l.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } } }}>
    <canvas ref={lienzo} aria-hidden="true" /><div className="dicho"><header><h1>{t.hola(new Date().getHours())}.</h1><p>{t.estuve(titulo)}</p></header>
      <div className="cuerdas">{OFICIOS.map((k, i) => <button type="button" key={k} className={'cuerda' + (on === i ? ' on' : '')} onPointerEnter={(e) => { if (e.pointerType === 'mouse') S.current.pulsa(i); }} onClick={() => toca(i)}><strong>{t.oficios[k]}</strong><span>{mira[k].t}</span></button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); if (txt.trim() && !sale) pregunta(txt.trim()); }}><input value={txt} onChange={(e) => setTxt(e.target.value)} aria-label={t.escribe} placeholder={t.busca} maxLength={2000} enterKeyHint="send" /><button type="submit" className="round main" disabled={!txt.trim()} aria-label={t.enviar}>{envia}</button></form>
      <button type="button" className="solo" onClick={cerrar}>{t.seguir}</button></div></section>;
}
