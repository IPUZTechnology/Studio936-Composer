// Propuesta: la pantalla donde se hacen los acordes. Todo lo que hace la de hoy, con el instrumento de verdad en el centro.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ACC, GRUPOS, INST, ROOTS, decir, formas, formula, hace, libreria, lindo, nombra, parte, suena } from './musica.js';
import { calla, prepara, toca } from './suena.js';
import { Mastil, Mini, Riel, useMide } from './Mastil.jsx';
import { MiniPiano, RielTeclas, Teclado } from './Teclado.jsx';

// Canción inventada para la muestra: [acorde, compases].
const CANCION = [['Am7', 1], ['D7', 1], ['Gmaj7', 2], ['Fmaj7', 1], ['Bm7', 1], ['E7', 1], ['Am7', 1]], BPM = 95;
const Ico = ({ d, lleno }) => <svg width="20" height="20" viewBox="0 0 24 24" fill={lleno ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={lleno ? 0 : 2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const I = { play: 'M7 4.5v15l12-7.5z', para: 'M6 6h12v12H6z', acorde: 'M5 6h14M5 12h14M5 18h14', arp: 'M4 18h4v-5h4V9h4V5h4', ok: 'M5 12.5l5 5L19.500 7', no: 'M6 6l12 12M18 6L6 18', libro: 'M4 5h6v14H4zM10 5h4v14h-4zM15.500 6l3.500-1 3 13.500-3.500 1z' };
const inicio = (inst, v, span) => { if (inst === 'piano') { const o = Math.floor((Math.min(...v) - 36) / 12), a = Math.floor((Math.max(...v) - 37) / 12); return Math.max(0, Math.min(4 - span, a - o < span ? Math.min(o, Math.max(0, 1)) : o)); } const p = v.filter((f) => f > 0), hi = Math.max(0, ...p); return hi > span ? Math.max(0, Math.min(INST[inst].trastes - span, Math.min(...p) - 1)) : 0; };
const nuevo = (inst, c, forma = 0) => { const F = formas(inst, c); return { c, forma: Math.min(forma, F.length - 1), v: F[Math.min(forma, F.length - 1)].v }; };
const deHash = () => { const h = location.hash.slice(1).split('-'); return INST[h[0]] ? h[0] : 'guitar'; };
const clave = (inst, k) => inst + k;

function App() {
  const [inst, setInst] = useState(deHash), [k, setK] = useState(0), [hojas, setHojas] = useState({}), [guardado, setGuardado] = useState({}), [span, setSpan] = useState(0), [start, setStart] = useState(0), [lib, setLib] = useState(false), [parteSuena, setParte] = useState(-1), [aviso, setAviso] = useState(''), api = useRef(null), [mesa, ancho] = useMide(), chico = ancho > 600 ? Math.max(92, Math.min(132, Math.floor(ancho / 6) - 26)) : 132;
  // Cada compás guarda su acorde por instrumento. Lo que se cambia queda pendiente hasta «Aplicar».
  const base = (j, i = inst) => hojas[clave(i, j)] || guardado[clave(i, j)] || nuevo(i, hojas['c' + j] || guardado['c' + j] || parte(CANCION[j][0]));
  const hoja = base(k), { c, v, forma } = hoja, n = c.r + c.a + c.q, F = formas(inst, c), cambios = Object.keys(hojas).filter((x) => x[0] === 'c').length, piano = inst === 'piano';
  const pon = (h, ver = true, mueve = true) => { setHojas((a) => ({ ...a, [clave(inst, k)]: h, ['c' + k]: h.c })); if (mueve && span) setStart(inicio(inst, h.v, span)); if (ver) suenaYa(h.v); };
  const vibra = (vv) => (i, m) => { if (piano) api.current?.vibra(0, m); else { const s = vv.map((f, j) => (f == null ? -1 : j)).filter((j) => j >= 0); api.current?.vibra(s[i], m); } };
  const suenaYa = (vv = v, arp) => { calla(); setParte(-1); const paso = arp ? 30 / BPM : piano ? 0 : .032; toca(inst, suena(inst, vv).map((m, i) => [m, i * paso, arp ? .95 : .85]), vibra(piano ? [...vv].sort((a, b) => a - b) : vv)); };
  const una = (m, i) => toca(inst, [[m, 0, 1]], () => api.current?.vibra(i, m));
  useEffect(() => { if (span) setStart(inicio(inst, v, span)); }, [span, inst, k]);
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 3200); return () => clearTimeout(t); }, [aviso]);
  const cancelar = () => { if (lib) return setLib(false); calla(); setParte(-1); setHojas({}); setAviso(cambios ? 'Cancelado. La canción quedó como estaba.' : 'Cerrar vuelve al estudio, sin cambiar nada.'); };
  useEffect(() => { const f = (e) => { if (e.key === 'Escape') cancelar(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); });
  const calidad = (q) => pon(nuevo(inst, { ...c, q }, forma < 0 ? 0 : forma)), nota = (r) => { const a = (c.a === '#' && 'EB'.includes(r)) || (c.a === 'b' && 'CF'.includes(r)) ? '' : c.a; pon(nuevo(inst, { ...c, r, a }, forma < 0 ? 0 : forma)); };
  const aMano = (vv, m, i) => { const S = suena(inst, vv), cc = (S.length && nombra(S, c)) || c; pon({ c: cc, v: vv, forma: -1 }, false, false); if (m != null) una(m, i); };
  const ponerCuerda = (i, f) => { const vv = v.map((x, j) => (j === i ? f : x)); aMano(vv, f == null ? null : INST[inst].abierta[i] + f, i); }, ponerTecla = (m) => { const on = v.includes(m); aMano(on ? v.filter((x) => x !== m) : [...v, m].sort((a, b) => a - b), on ? null : m, 0); };
  const oirParte = () => { calla(); if (parteSuena >= 0) return setParte(-1); prepara(inst).then(() => { let t = 0; CANCION.forEach(([, bars], j) => { const h = base(j), S = suena(inst, h.v), at = t; toca(inst, S.map((m, i) => [m, at + i * (piano ? 0 : .032), .8]), (i) => { if (!i) setParte(j); if (j === k) vibra(h.v)(i, S[i]); }, bars * 2.4); t += bars * 240 / BPM; }); toca(inst, [[60, t, .0001]], () => setParte(-1), .05); }); };
  const cambia = (i) => { calla(); setParte(-1); setLib(false); setInst(i); setSpan(0); history.replaceState(null, '', '#' + i); };
  const presta = F[forma]?.presta;
  return <div className="ac" onPointerDownCapture={() => prepara(inst)}>
    <header><div className="cual"><h1>Acorde</h1><p>Verso 1, compás {CANCION.slice(0, k).reduce((a, [, b]) => a + b, 1)}</p></div>
      <div className="linea" role="group" aria-label="Acordes de esta parte"><button className="b" data-guia="oir-parte" onClick={oirParte} aria-label={parteSuena >= 0 ? 'Parar' : 'Oír la parte'}><Ico d={parteSuena >= 0 ? I.para : I.play} lleno /></button>{CANCION.map(([x, bars], j) => { const h = base(j).c; return <button key={j} style={{ flexGrow: bars }} className={'comp' + (parteSuena === j ? ' suena' : '')} aria-pressed={j === k} data-guia={'compas-' + j} onClick={() => { setK(j); setLib(false); }}>{lindo(h.r + h.a + h.q)}{hojas['c' + j] && <i aria-label="con cambios" />}</button>; })}</div>
      <div className="seg inst" role="group" aria-label="Instrumento">{Object.entries(INST).map(([i, x]) => <button key={i} aria-pressed={i === inst} data-guia={'instrumento-' + i} onClick={() => cambia(i)}>{x.n}</button>)}</div></header>
    <main><section className="izq">
      <div className="escena"><div className="arriba"><div className="nombre" aria-live="polite"><h2>{c.r}{c.a && <em>{lindo(c.a)}</em>}<sup>{lindo(c.q)}</sup></h2><p>{decir(c)}{forma < 0 ? ', hecho a mano' : ''}</p></div>
        <ul className="formula" aria-label="Notas del acorde">{formula(c).map((f) => <li key={f.pc} className={'k-' + f.k}><b>{f.nota}</b><span>{f.n}</span></li>)}</ul></div>
        {piano ? <Teclado key="dibujo-piano" {...{ v, c, start, span: span || 3, onSpan: setSpan, poner: ponerTecla, api }} /> : <Mastil key={'dibujo-' + inst} {...{ inst, v, c, start, span: span || 6, onSpan: setSpan, poner: ponerCuerda, puntear: (i) => { if (v[i] != null) una(INST[inst].abierta[i] + v[i], i); }, api }} />}
        {piano ? <RielTeclas key="riel-piano" {...{ v, c, start, span: span || 3, mover: setStart }} /> : <Riel key={'riel-' + inst} {...{ inst, v, c, start, span: span || 6, mover: setStart }} />}
      </div>
      <div className="mesa"><div ref={mesa} className={inst === 'guitar' ? 'formas' : 'formas ancha'} role="group" aria-label="Formas del acorde">{F.map((f, i) => <button key={i} className={f.presta ? 'forma presta' : 'forma'} aria-pressed={i === forma} data-guia={'forma-' + i} onClick={() => pon({ c, v: f.v, forma: i })}>{piano ? <MiniPiano v={f.v} c={c} /> : <Mini inst={inst} v={f.v} c={c} w={chico} />}<strong>{f.t}</strong></button>)}
        {inst === 'guitar' && <button className="forma mas" data-guia="libreria" aria-expanded={lib} onClick={() => setLib(true)}><span className="pila"><Ico d={I.libro} /></span><strong>Librería</strong></button>}</div>
        {presta && <p className="ojo">{lindo(n)} todavía no tiene forma {F[forma].t}. Se muestra la cejilla.</p>}</div>
      {lib && <Libreria c={c} v={v} cerrar={() => setLib(false)} usar={(x) => { pon({ c: x.c, v: x.v, forma: -1 }); setLib(false); }} />}
    </section>
    <aside className="rack">
      <div className="unit"><h3>Nota</h3><div className="teclas siete">{ROOTS.map((r) => <button key={r} aria-pressed={r === c.r} data-guia={'nota-' + r} onClick={() => nota(r)}>{r}</button>)}</div><div className="teclas">{ACC.map((a) => <button key={a} aria-pressed={a === c.a} disabled={(a === '#' && 'EB'.includes(c.r)) || (a === 'b' && 'CF'.includes(c.r))} data-guia={'alteracion-' + (a || 'natural')} onClick={() => pon(nuevo(inst, { ...c, a }, Math.max(0, forma)))}>{{ b: '♭ Bemol', '': '♮ Natural', '#': '♯ Sostenido' }[a]}</button>)}</div></div>
      <div className="unit crece"><h3>Calidad</h3>{GRUPOS.map(([g, qs]) => <div className="grupo" key={g}><span>{g}</span><div className="teclas">{qs.map(([q, t]) => <button key={q} aria-pressed={q === c.q} data-guia={'calidad-' + (q || 'mayor')} onClick={() => calidad(q)}>{t}</button>)}{Array.from({ length: 4 - qs.length }, (_, i) => <i key={i} />)}</div></div>)}</div>
      <div className="cierre"><div className="par"><button className="b" data-guia="oir-acorde" onClick={() => suenaYa()}><Ico d={I.acorde} />Acorde</button><button className="b" data-guia="oir-arpegio" onClick={() => suenaYa(v, true)}><Ico d={I.arp} />Arpegio</button></div>
        <div className="par"><button className="b" data-guia="cancelar" onClick={cancelar}><Ico d={I.no} />Cancelar</button><button className="b main" data-guia="aplicar" onClick={() => { setGuardado((a) => ({ ...a, ...hojas })); setHojas({}); setAviso(cambios > 1 ? cambios + ' acordes quedaron en la canción.' : lindo(n) + ' quedó en la canción.'); }}><Ico d={I.ok} />{cambios > 1 ? `Aplicar ${cambios}` : 'Aplicar'}</button></div></div>
    </aside></main>
    {aviso && <div className="toast" role="status">{aviso}</div>}
  </div>;
}

const FILTROS = [['Voz de arriba', 'entrada', ['Por I', 'Por III', 'Por V', 'Por VII']], ['Apertura', 'drop', ['Cerrada', 'Drop 2', 'Drop 3', 'Drop 2 y 4']], ['Cuerdas', 'orden', ['Primer (1-4)', 'Segundo (2-5)', 'Tercer (3-6)']]];
function Libreria({ c, v, cerrar, usar }) {
  const [todas, setTodas] = useState(false), [sel, setSel] = useState([]), L = libreria(c, todas).filter((x) => FILTROS.every(([, k, o]) => { const s = o.filter((y) => sel.includes(y)); return !s.length || s.includes(x[k]); }));
  return <div className="lib" role="dialog" aria-label="Librería de acordes"><div className="cab"><h2>Librería</h2><div className="seg">{[[false, 'Solo ' + lindo(c.r + c.a + c.q)], [true, 'Todo en ' + lindo(c.r + c.a)]].map(([x, t]) => <button key={t} aria-pressed={todas === x} onClick={() => setTodas(x)}>{t}</button>)}</div><button className="b" onClick={cerrar}><Ico d={I.no} />Cerrar</button></div>
    <div className="filtros">{FILTROS.map(([t, , o]) => <div key={t}><span>{t}</span><div className="seg">{o.map((x) => <button key={x} aria-pressed={sel.includes(x)} onClick={() => setSel((s) => (s.includes(x) ? s.filter((y) => y !== x) : [...s, x]))}>{x}</button>)}</div></div>)}</div>
    <div className="mapas">{L.map((x, i) => <button key={i} className="forma" aria-pressed={x.c.q === c.q && x.v.join() === v.join()} onClick={() => usar(x)}><Mini inst="guitar" v={x.v} c={x.c} w={164} /><strong>{lindo(x.c.r + x.c.a + x.c.q)}</strong><small>{[x.entrada, x.drop].filter(Boolean).join(', ') || x.orden}</small></button>)}{!L.length && <p>No hay formas con esos filtros. Quita uno.</p>}</div></div>;
}
createRoot(document.getElementById('raiz')).render(<App />);
