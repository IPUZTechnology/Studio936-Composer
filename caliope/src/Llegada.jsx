// La llegada: Calíope sale a escena hecha de polvo de estrellas. Sus cuatro cuerdas son sus oficios: cada una dice lo que notó en la canción y abre la conversación.
import { useEffect, useRef, useState } from 'react';
import { calla } from './estudio.mjs';
import { escena, RASGA } from './escena.js';
import { CARA } from './retrato.js';
import { toque } from './suena.js';
const SON = { musica: [48, 55, 64, 67], letra: [50, 57, 66, 69], sonido: [55, 62, 71, 74], produccion: [60, 67, 76, 79] }, ENTRA = [[48, 55, 59, 64, 67, 74, 79], [45, 52, 60, 64, 67, 72, 76], [41, 53, 57, 60, 64, 69, 76], [43, 50, 59, 62, 67, 74, 79]], OFICIOS = Object.keys(SON);
const quieta = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// Dónde se para: a la izquierda, o arriba cuando la pantalla es angosta.
const zona = (W, H) => (W < 700 ? [W / 2, H * .19, Math.min(W * .34, H * .152), H * .36] : W < 1000 && H > W ? [W / 2, H * .25, Math.min(W * .36, H * .2), H * .5] : [W * .27, H * .53, Math.min(W * .21, H * .4), H]);

/** Su cara en pequeño. */
export const Sello = ({ clase = 'sello' }) => <img className={clase} src={CARA} alt="" draggable={false} />;

export function Llegada({ t, titulo, mira, abre, pregunta, cerrar, envia, hablar, micro }) {
  const [on, setOn] = useState(-1), [txt, setTxt] = useState(''), [sale, setSale] = useState(false), caja = useRef(null), lienzo = useRef(null), S = useRef(null), W = useRef(0);
  useEffect(() => { caja.current.focus({ preventScroll: true }); calla(); const q = quieta(), t0 = performance.now(), T = []; let id; S.current = escena(lienzo.current, zona, q);
    const f = () => { if (!document.hidden) S.current.pinta((performance.now() - t0) / 1000); if (!q) id = requestAnimationFrame(f); }; f(); const re = () => { if (q) f(); }; addEventListener('resize', re); S.current.lista.then(re);
    if (!q) RASGA.forEach((r, i) => T.push(setTimeout(() => { if (!document.hidden) toque(ENTRA[i], .075, .22); }, r * 1000))); return () => { cancelAnimationFrame(id); T.forEach(clearTimeout); clearTimeout(W.current); removeEventListener('resize', re); }; }, []);
  const toca = (i) => { if (sale) return; setOn(i); S.current.pulsa(i); toque(SON[OFICIOS[i]]); setSale(true); W.current = setTimeout(() => abre(OFICIOS[i]), quieta() ? 0 : 700); };
  return <section ref={caja} tabIndex={-1} role="dialog" aria-modal="true" className={'llega' + (sale ? ' sale' : '')} aria-label="Calíope" onKeyDown={(e) => { if (e.key === 'Escape') cerrar(); if (e.key === 'Tab') { const l = [...caja.current.querySelectorAll('button:not(:disabled),input')], i = l.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } } }}>
    <canvas ref={lienzo} aria-hidden="true" /><div className="dicho"><div className="cab"><b className="firma">{t.teDice}</b><h1>{t.hola(new Date().getHours())}.</h1><p>{t.estuve(titulo)}</p></div>
      <div className="cuerdas">{OFICIOS.map((k, i) => <button type="button" key={k} className={'cuerda' + (on === i ? ' on' : '')} onPointerEnter={(e) => { if (e.pointerType === 'mouse') S.current.pulsa(i); }} onClick={() => toca(i)}><strong>{t.oficios[k]}</strong><span>{mira[k].t}</span></button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); if (txt.trim() && !sale) pregunta(txt.trim()); }}><input value={txt} onChange={(e) => setTxt(e.target.value)} aria-label={t.escribe} placeholder={t.busca} maxLength={2000} enterKeyHint="send" />{txt.trim() ? <button type="submit" className="round prin" aria-label={t.enviar}>{envia}</button> : <button type="button" className="round prin" aria-label={t.hablar} title={t.hablar} onClick={hablar}>{micro}</button>}</form>
      <button type="button" className="solo" onClick={cerrar}>{t.seguir}</button></div></section>;
}
