// Propuesta de Cántalo: tres momentos en la misma pantalla. Se puede tocar, pero no suena ni guarda. window.Maqueta('canta' | 'arregla').
import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import './cantalo.css';

const INST = [['saxo', 'Saxo', '#ffd84d'], ['violin', 'Violín', '#ff7a90'], ['guitarra', 'Eléctrica', '#26e8e0'], ['acustica', 'Acústica', '#ffae73'], ['acustica ', 'Española', '#ff9f9f'], ['bajo', 'Bajo', '#e27dff'], ['piano', 'Piano', '#f4f1e8'], ['bateria', 'Batería', '#ff8a5c'], ['bateria ', 'Batería rock', '#ff6b6b'], ['teclado', 'Rhodes', '#7ab8ff'], ['teclado ', 'Sintetizador', '#ff5fd2'], ['pads', 'Colchón', '#b9f27c']];
const Art = ({ id, big }) => <Draw id={id.trim()} key={id} big={big} />, STEP = ['Mi', 'Fa', 'Sol', 'La', 'Si', 'Do', 'Re'];
// El dibujo grande usa el trazo fino del estudio.
function Draw({ id, big }) { const r = useRef(null); useLayoutEffect(() => { const a = window.Studio936Iconos?.art(id, big); r.current.replaceChildren(...(a ? [a] : [])); }, [id, big]); return <span className="l-art" ref={r} aria-hidden="true" />; }
const G = { atras: 'M15 5l-7 7 7 7', abre: 'M6 9l6 6 6-6', mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3', cable: 'M4 12h5M9 8v8h4a4 4 0 0 0 0-8zM17 12h3', midi: 'M3 6h18v12H3zM9 6v7M15 6v7M9 13v5M15 13v5', archivo: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', play: 'M7 4v16l13-8z', sube: 'M6 15l6-6 6 6', menos: 'M5 12h14', mas: 'M5 12h14M12 5v14', borra: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', vuelve: 'M9 14l-5-5 5-5M4 9h9a6 6 0 0 1 0 12h-3', ok: 'M5 13l5 5L20 7', pent: 'M3 6h18M3 10h18M3 14h18M3 18h18', cinta: 'M3 8h7M12 13h5M8 18h9', esc: 'M4 20h16M6 20V9l6-5 6 5v11M10 20v-6h4v6', ajusta: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5v6M9 13v6', idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.800V15h7v-1.200A6 6 0 0 0 12 3z', onda: 'M3 12h3l3-7 5 14 3-7h4', capas: 'M12 4l9 5-9 5-9-5zM3 14l9 5 9-5' };
const I = ({ n, fill }) => <svg viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={G[n]} /></svg>;
const Pill = ({ k, v, art, ...p }) => <button type="button" className="ct-pill" {...p}>{art && <Art id={art} />}<span>{k && <small>{k}</small>}<b>{v}</b></span><I n="abre" /></button>;

// La melodía de muestra: [compás, tiempo, escalón desde Mi, duración].
const TUNE = [[0, 0, 4, 1], [0, 1, 6, 1], [0, 2, 8, 2], [1, 0, 7, 1.5], [1, 1.5, 6, .5], [1, 2, 5, 2], [2, 0, 3, 1], [2, 1, 5, 1], [2, 2, 6, 1], [2, 3, 4, 1], [3, 0, 5, 3], [4, 0, 8, 1], [4, 1, 7, 1], [4, 2, 6, 2], [5, 0, 5, 1], [5, 1, 4, 1], [5, 2, 2, 2], [6, 0, 3, 1.5], [6, 1.5, 4, .5], [6, 2, 5, 1], [6, 3, 6, 1], [7, 0, 4, 4]];
function Staff({ row, pick, onPick }) {
  const W = 1760, X0 = 112, bw = (W - X0) / 4, Y = (s) => 176 - s * 11;
  return <svg className="ct-staff" viewBox={`0 0 ${W} 250`} role="img" aria-label={`Compases ${row * 4 + 1} a ${row * 4 + 4}`}>
    {[0, 2, 4, 6, 8].map((s) => <line key={s} x1="8" x2={W - 4} y1={Y(s)} y2={Y(s)} stroke="rgba(219,233,230,.42)" strokeWidth="1.500" />)}
    <text x="14" y={Y(2)} fontFamily="'Noto Music',serif" fontSize="92" fill="#fff">𝄞</text>
    {[0, 1, 2, 3].map((b) => <g key={b}><line x1={X0 + b * bw} x2={X0 + b * bw} y1={Y(8)} y2={Y(0)} stroke="rgba(219,233,230,.3)" strokeWidth={b ? 1.500 : 0} /><text x={X0 + b * bw + 8} y="56" className="ct-num">{row * 4 + b + 1}</text></g>)}
    {TUNE.map((n, i) => ({ n, i })).filter(({ n }) => Math.floor(n[0] / 4) === row).map(({ n: [b, t, s, d], i }) => { const x = X0 + (b % 4) * bw + 40 + t / 4 * (bw - 40), y = Y(s), on = i === pick, c = on ? '#fff' : 'var(--c)', up = s < 4, len = d / 4 * (bw - 40) - 20; return <g key={i} onClick={() => onPick(i)} style={{ cursor: 'pointer' }}>
      <rect x={x - 13} y={y - 13} width={Math.max(26, len)} height="26" rx="13" fill="var(--c)" opacity={on ? .42 : .15} />{on && <rect x={x - 13} y={y - 13} width={Math.max(26, len)} height="26" rx="13" fill="none" stroke="#fff" strokeWidth="2" />}
      <ellipse cx={x} cy={y} rx="11" ry="8" transform={`rotate(-20 ${x} ${y})`} fill={d >= 2 ? '#0b1214' : c} stroke={c} strokeWidth="3" />{d < 4 && <line x1={up ? x + 10 : x - 10} x2={up ? x + 10 : x - 10} y1={y} y2={up ? y - 62 : y + 62} stroke={c} strokeWidth="3" />}{d % 1 === .5 && d > 1 && <circle cx={x + 20} cy={y - 5} r="3.500" fill={c} />}{d === .5 && <path d={up ? `M${x + 10} ${y - 62}q17 13 9 33` : `M${x - 10} ${y + 62}q17-13 9-33`} fill="none" stroke={c} strokeWidth="3" />}
    </g>; })}
  </svg>;
}
const Slide = ({ a, b, v, label }) => <label className="ct-slide"><b>{label}</b><span>{a}</span><input type="range" defaultValue={v} style={{ '--v': v + '%' }} onInput={(e) => e.target.style.setProperty('--v', e.target.value + '%')} /><span>{b}</span></label>;
const Seg = ({ list, on, set, label }) => <div className="ct-seg" role="group" aria-label={label}>{list.map(([id, t, ic]) => <button type="button" key={id} aria-pressed={on === id} aria-label={t || id} onClick={() => set(id)}>{ic && <I n={ic} />}{t}</button>)}</div>;

function App({ start }) {
  const [step, setStep] = useState(start), [inst, setInst] = useState('saxo'), [src, setSrc] = useState('boca'), [view, setView] = useState('Pentagrama'), [tool, setTool] = useState('corregir'), [idea, setIdea] = useState('tal'), [ab, setAb] = useState('inst'), [pick, setPick] = useState(2);
  const [, name, color] = INST.find(([id]) => id === inst), n = TUNE[pick], made = step === 'arregla';
  return <div className="ct" style={{ '--c': color }}>
    <div className="ct-top"><button type="button" className="ct-b"><I n="atras" />Volver al estudio</button><h1>Cántalo</h1>{made && <Pill art={inst} v={name} aria-label="Cambiar de instrumento" onClick={() => setStep('canta')} />}<div className="ct-end"><Pill k="Tempo" v="96" /><Pill k="Tonalidad" v="Re menor" /><Pill k="Dónde queda" v="Intro · compás 1" /></div></div>
    {!made ? <div className="ct-sing">
      <div className="ct-hero"><div className="ct-art"><Art id={inst} big /></div><div className="ct-call"><h2>Canta tu idea</h2><p>Sale con {name === 'Batería' ? 'una batería' : name.toLowerCase()}, afinada y a tiempo.</p>
        <div className="ct-recrow"><button type="button" className="ct-rec" aria-label="Grabar" onClick={() => setStep('arregla')}><i /></button><div className="ct-meter" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} className={i < 15 ? 'on' : ''} style={{ height: 12 + 26 * Math.abs(Math.sin(i * 1.7)) + 'px' }} />)}</div></div>
        <Seg label="De dónde viene" on={src} set={setSrc} list={[['boca', 'Con la boca', 'mic'], ['cable', 'Flow 8', 'cable'], ['midi', 'Teclado MIDI', 'midi'], ['archivo', 'Un audio', 'archivo']]} /></div></div>
      <div role="group" className="ct-insts" aria-label="Instrumento">{INST.map(([id, t, c]) => <button type="button" key={id} aria-pressed={id === inst} style={{ '--k': c }} onClick={() => setInst(id)}><Art id={id} /><b>{t}</b></button>)}</div>
    </div> : <div className="ct-fix">
      <div className="ct-stage"><div className="ct-float">{n && <div className="ct-note" role="group" aria-label="Nota elegida"><b>{STEP[n[2] % 7]}</b><button type="button" aria-label="Bajar"><I n="abre" /></button><button type="button" aria-label="Subir"><I n="sube" /></button><em /><button type="button" aria-label="Acortar"><I n="menos" /></button><button type="button" aria-label="Alargar"><I n="mas" /></button><em /><button type="button" aria-label="Borrar"><I n="borra" /></button></div>}<Seg label="Cómo verlo" on={view} set={setView} list={[['Pentagrama', '', 'pent'], ['Cinta de notas', '', 'cinta'], ['Escenario', '', 'esc']]} /></div><Staff row={0} pick={pick} onPick={setPick} /><Staff row={1} pick={pick} onPick={setPick} /></div>
      <div className="ct-tools"><Seg label="Arreglar" on={tool} set={setTool} list={[['corregir', 'Corregir', 'ajusta'], ['estilo', 'Estilo', 'idea'], ['sonido', 'Sonido', 'onda'], ['capas', 'Capas', 'capas']]} /><div className="ct-draw">
        {tool === 'corregir' && <><Slide label="Afinación y tiempo" a="Como lo canté" b="Perfecto" v={70} /><Slide label="Notas repetidas" a="Ligadas" b="Separadas" v={50} /><div className="ct-oct"><b>Octava</b><button type="button" className="ct-sq" aria-label="Bajar una octava"><I n="menos" /></button><button type="button" className="ct-sq" aria-label="Subir una octava"><I n="mas" /></button></div></>}
        {tool === 'estilo' && <><Seg label="Estilo" on={idea} set={setIdea} list={[['tal', 'Tal cual'], ['suave', 'Suave y ligado'], ['corto', 'Cortado'], ['dos', 'Segunda voz'], ['oct', 'Con octava'], ['eco', 'Con eco']]} /><div className="ct-ask"><input placeholder="O dilo: más triste, como una balada" aria-label="Dile tu idea al auxiliar" /><button type="button" className="ct-b">Hacerlo</button></div></>}
        {tool === 'sonido' && <><Slide label="Brillo" a="Oscuro" b="Brillante" v={50} /><Slide label="Entrada" a="De golpe" b="Suave" v={25} /><Slide label="Movimiento" a="Quieto" b="Ondulado" v={35} /></>}
        {tool === 'capas' && <><Pill art="saxo" v="Saxo" /><Pill art="piano" v="Piano" /><button type="button" className="ct-b"><I n="mas" />Otra capa</button></>}</div></div>
      <div className="ct-dock"><button type="button" className="ct-b is-rec" onClick={() => setStep('canta')}><i />Otra toma</button><button type="button" className="ct-b is-play"><I n="play" fill />Escuchar</button><Seg label="Qué suena" on={ab} set={setAb} list={[['voz', 'Mi voz'], ['inst', name]]} /><button type="button" className="ct-b"><I n="vuelve" />Deshacer</button><div className="ct-end"><Pill k="Canal" v="Saxo" art="saxo" /><button type="button" className="ct-b is-go"><I n="ok" />Poner en la canción</button></div></div>
    </div>}
  </div>;
}
let root = null; window.Maqueta = (v) => { root?.unmount(); let d = document.getElementById('maqueta-ct'); if (!d) { d = document.createElement('div'); d.id = 'maqueta-ct'; document.body.append(d); } root = createRoot(d); flushSync(() => root.render(<App start={v} />)); };
