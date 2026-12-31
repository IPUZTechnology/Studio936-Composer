// Las cuatro figuras de Calíope, para escoger: entran a un escenario, tocan y se ve cómo quedarían en el botón. Maqueta: no guarda nada.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { toque } from '../caliope/suena.js';
import { BASE, CUERDAS, F, FINO, LIRA } from './figura.js';
import { escena, FORMA, RASGA } from './escena.js';
import './figura.css';

const TODAS = [['polvo', 'Polvo de estrellas', 'El polvo de luz se junta y es ella'], ['sombra', 'La sombra', 'Su silueta frente a una luna'], ['trazo', 'Hilo de oro', 'Se dibuja sola, en una línea'], ['lira', 'Solo la lira', 'La que ya viste']];
const quieta = matchMedia('(prefers-reduced-motion:reduce)').matches, ACORDES = [[48, 55, 59, 64, 67, 74, 79], [45, 52, 60, 64, 67, 72, 76], [41, 53, 57, 60, 64, 69, 76], [43, 50, 59, 62, 67, 74, 79]];

// En pequeño, sin detalles que se pierdan.
function Sello({ f }) {
  const oro = '#ffe7b8', luna = f === 'sombra', tinta = luna ? '#120c08' : oro, lineas = f === 'trazo', pinta = lineas ? { fill: '#141c1f', stroke: oro, strokeWidth: 13, strokeLinejoin: 'round' } : { fill: luna ? tinta : '#ffd691' };
  if (f === 'lira') return <svg className="sello" viewBox="262 314 280 390" aria-hidden="true"><g fill="none" stroke={oro} strokeWidth="17" strokeLinecap="round">{LIRA.map((d) => <path key={d} d={d} />)}<path d={BASE} fill={oro} /></g><g stroke="#54d3ff" strokeWidth="9">{CUERDAS.map(([a, b, x, y]) => <path key={a} d={`M${a} ${b}L${x} ${y}`} />)}</g></svg>;
  return <svg className="sello" viewBox="40 84 500 616" aria-hidden="true">{luna && <circle cx="290" cy="392" r="306" fill="#ffd691" />}
    <g><path d={F.cuerpo} {...pinta} /><path d={F.pelo} {...pinta} fill={lineas ? '#141c1f' : f === 'polvo' ? '#fff3d6' : tinta} /></g>
    <g fill="none" stroke={luna ? tinta : lineas ? oro : '#fff3d6'} strokeWidth="19" strokeLinecap="round">{LIRA.map((d) => <path key={d} d={d} />)}<path d={BASE} fill={luna ? tinta : oro} /></g><g stroke={luna ? tinta : '#54d3ff'} strokeWidth="8">{CUERDAS.map(([a, b, x, y]) => <path key={a} d={`M${a} ${b}L${x} ${y}`} />)}</g>
    <path d={F.brazo} {...pinta} stroke={lineas ? oro : luna ? '#ffd691' : '#141c1f'} strokeWidth={lineas ? 13 : 9} /></svg>;
}

function Teatro({ f, vez, suena }) {
  const el = useRef(null), [ya, setYa] = useState(false);
  useEffect(() => { setYa(false); const E = escena(el.current, f, quieta), fijo = new URLSearchParams(location.search).get('t'), t0 = performance.now(), T = []; let id, vivo = true;
    const paso = () => { if (!vivo) return; const t = fijo ? +fijo : (performance.now() - t0) / 1000; if (!document.hidden) E.pinta(t); if (!quieta && !fijo) id = requestAnimationFrame(paso); }; paso();
    if (quieta || fijo) setYa(true); else T.push(setTimeout(() => setYa(true), FORMA * 1000)); const re = () => { if (quieta || fijo) E.pinta(+fijo || 6); }; addEventListener('resize', re);
    if (suena) { T.push(setTimeout(() => toque([36, 43, 48], .5, .16), 500)); RASGA.forEach((r, i) => T.push(setTimeout(() => toque(ACORDES[i], .075, .26), r * 1000))); }
    return () => { vivo = false; cancelAnimationFrame(id); T.forEach(clearTimeout); removeEventListener('resize', re); }; }, [f, vez]);
  return <div className="teatro"><canvas ref={el} role="img" aria-label={'Calíope entra al escenario: ' + TODAS.find((x) => x[0] === f)[1]} /><h1 className={ya ? 'ya' : ''}>Calíope</h1></div>;
}

function App() {
  const ini = location.hash.slice(1), [f, setF] = useState(TODAS.some((x) => x[0] === ini) ? ini : ''), [vez, setVez] = useState(0), ve = (k) => { setF(k); setVez(vez + 1); };
  return <main className="figuras">{f ? <Teatro f={f} vez={vez} suena={vez > 0} /> : <div className="teatro telon"><h1 className="ya">Calíope</h1><button type="button" className="entra" onClick={() => ve('polvo')}>Que salga a escena</button></div>}
    <nav aria-label="Escoger la figura">{TODAS.map(([k, n, d]) => <button type="button" key={k} aria-pressed={f === k} onClick={() => ve(k)}><i><Sello f={k} /></i><span><b>{n}</b><small>{d}</small></span></button>)}</nav></main>;
}
createRoot(document.getElementById('raiz')).render(<App />);
