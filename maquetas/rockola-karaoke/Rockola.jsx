// Propuesta: karaoke en la Rockola. Se puede tocar, pero no guarda nada ni abre YouTube: el video es un dibujo nuestro.
// Canciones y letra inventadas. index.html#lista · #letra · #marcar · #cantar · #grande · #sigue
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { M, Cover, Ico, Btn, Key, KeyInk, Play, Wave, Clock, Volume, clock, color, bath, useMotor, useFrame } from '../../libreria/src/piezas.jsx';
import { diseno, paleta } from '../../libreria/src/portadas.mjs';
import { BEAT, forStage, sheet, tapped } from '../../karaoke/src/letra.mjs';
import '../../libreria/src/estilo.css';
import './rockola.css';

const TEXT = `Se encendió la ventana del puerto\ny la noche empezó a caminar\ntraigo un verso guardado en la mano\ny no sé si lo voy a soltar\nSi me llamas, yo vuelvo cantando\nsi te callas, también volveré\nque en la orilla quedó mi guitarra\ny en tu puerta la voz que dejé\nYa se duermen los barcos de a uno\nya la calle se viste de azul\ny en el último faro encendido\nla que canta a lo lejos eres tú\nSi me llamas, yo vuelvo cantando\nsi te callas, también volveré`;
const ROWS = sheet(TEXT), START = [14, 18.2, 22.6, 26.8, 32, 36.2, 40.5, 44.8, 56, 60.2, 64.4, 68.8, 74, 78.2];
const LINES = ROWS.map((r, i) => tapped(r, START[i], START[i + 1]));
const song = (id, title, dur, ok, escena, colores) => { const x = { kind: 'youtube', id, title, sub: 'YouTube', dur, ok, item: {} }; x.draw = { ...diseno(id, title, { escena, colores }) }; return x; };
const LIST = [song('a', 'La ventana del puerto', 212, false, 'mar', 'oceano'), song('b', 'Café de las seis', 187, true, 'ciudad', 'cafe'), song('c', 'Carretera sin prisa', 234, true, 'ruta', 'atardecer'), song('d', 'Baila conmigo, Rosario', 198, true, 'flor', 'cereza'), song('e', 'Cordillera adentro', 241, true, 'cordillera', 'selva'), song('f', 'Luces de diciembre', 205, true, 'lluvia', 'uva')];
M.now = { kind: 'youtube', id: 'a' };
const MENU = [['Inicio', 'inicio'], ['Composiciones', 'comp', 12], ['Álbumes', 'album', 2], ['Audios', 'audio', 8], ['Karaokes', 'kara', 5], ['Rockola', 'rock', 9], ['Radio', 'radio', 3], ['Escenario', 'esc'], ['Mis lanzamientos', 'sube'], ['Mi nube', 'nube']];

// El cuadro del video. En el estudio es el reproductor oficial de YouTube: nada va encima y siempre se ve.
const Video = ({ x }) => <div className="yk-video l-keep"><Cover x={x} live /><span className="yk-demo">Aquí va el video de YouTube</span></div>;
const Side = () => <nav className="l-side" aria-label="Librería"><div className="l-brand"><img src="logo.svg" alt="Studio 9:36" /><span>Librería</span></div>{MENU.map(([t, i, n]) => <button type="button" key={t} aria-label={t} className={t === 'Rockola' ? 'is-on' : ''}><Ico n={i} /><span>{t}</span>{n && <b>{n}</b>}</button>)}<button type="button" className="l-desk" aria-label="Consola DJ"><Ico n="dj" /><span>Consola DJ</span></button><button type="button" className="l-desk" aria-label="Looper"><Ico n="lazo" /><span>Looper</span></button><button type="button" className="l-cloud" aria-label="Mi cuenta"><Ico n="nube" /><span><strong>Mi cuenta</strong>Todo guardado</span></button></nav>;

function Lista({ go }) {
  const [list, set] = useState(LIST), [tag, setTag] = useState('Noche de karaoke'), k = paleta(list[0].draw), ready = list.filter((x) => x.ok).length, move = (i, d) => set((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  return <div className="l-lib"><Side /><div className="l-body" role="main"><div className="l-top"><button type="button" className="l-back"><Ico n="volver" />Volver · Estudio</button><label className="l-find"><Ico n="buscar" /><input placeholder="Busca aquí" aria-label="Buscar" /></label><Btn main n="mas" className="l-add">Agregar video</Btn></div>
    <div className="l-scroll"><div className="yk-lists l-chips" role="group" aria-label="Tus listas">{['Todos los videos', 'Noche de karaoke', 'Para ensayar'].map((t) => <button type="button" key={t} aria-pressed={t === tag} className={t === tag ? 'is-on' : ''} onClick={() => setTag(t)}>{t}</button>)}<button type="button"><Ico n="mas" />Lista nueva</button></div>
      <section className="l-hero yk-hero" style={bath(k)}><div className="l-wash" /><div className="yk-four" aria-hidden="true">{list.slice(0, 4).map((x) => <Cover key={x.id} x={x} />)}</div><div className="l-say"><p>Lista para cantar</p><h1>Noche de karaoke</h1><p className="l-meta">{list.length} videos · {clock(list.reduce((n, x) => n + x.dur, 0))} · {ready} con letra</p><div className="l-go"><Btn main n="kara" onClick={() => go('cantar')}>Cantar la lista</Btn><Btn n="editar">Nombre</Btn></div></div></section>
      <ol className="l-tracks yk-tracks">{list.map((x, i) => <li key={x.id}><span className="l-n">{i + 1}</span><span className="yk-thumb"><Cover x={x} /></span><button type="button" className="l-name" aria-label={'Cantar ' + x.title} onClick={() => go(x.ok ? 'cantar' : 'letra')}><strong>{x.title}</strong><span>{clock(x.dur)}</span></button>
        {x.ok ? <span className="yk-ok"><Ico n="listo" /><span>Con letra</span></span> : <Btn n="letra" onClick={() => go('letra')}>Poner la letra</Btn>}
        <button type="button" className="l-dots yk-ord" aria-label={'Subir ' + x.title} disabled={!i} onClick={() => move(i, -1)}><Ico n="arriba" /></button><button type="button" className="l-dots yk-ord" aria-label={'Bajar ' + x.title} disabled={i === list.length - 1} onClick={() => move(i, 1)}><Ico n="abajo" /></button><button type="button" className="l-dots" aria-label={'Más opciones: ' + x.title}><Ico n="puntos" /></button></li>)}</ol></div></div></div>;
}

const Frame = ({ x, back, label, right, children, foot, cls = '' }) => <div className={'l-player yk-full ' + cls} style={bath(paleta(x.draw))}><div className="l-wash" /><div className="l-top"><button type="button" className="l-back" onClick={back}><Ico n="volver" />{label}</button><span className="l-gap" />{right}</div>{children}{foot}</div>;
const Steps = ({ n }) => <ol className="yk-steps">{['Pega la letra', 'Marca las frases'].map((t, i) => <li key={t} className={i === n ? 'is-on' : ''} aria-current={i === n ? 'step' : undefined}><b>{i < n ? <Ico n="listo" /> : i + 1}</b>{t}</li>)}</ol>;

function Letra({ go }) {
  const [t, set] = useState(TEXT), n = sheet(t).length, x = LIST[0];
  return <Frame x={x} label="Volver · Rockola" back={() => go('lista')} right={<Steps n={0} />}><div className="yk-work"><div className="yk-left"><Video x={x} /><h2>{x.title}</h2><p className="yk-soft">La letra se pone una sola vez. Queda guardada con el video.</p></div>
    <div className="yk-card"><label className="yk-paste"><span>Una frase por renglón</span><textarea value={t} spellCheck="false" onChange={(e) => set(e.target.value)} placeholder="Pega aquí la letra" /></label><div className="yk-end"><span>{n} {n === 1 ? 'frase' : 'frases'}</span><Btn main disabled={!n} onClick={() => go('marcar')}>Marcar las frases</Btn></div></div></div></Frame>;
}

function Marcar({ go }) {
  const [marks, set] = useState(() => START.slice(0, 5)), k = marks.length, x = LIST[0], on = M.status === 'playing', say = (i) => ROWS[i]?.join(' ') || '', hit = () => { if (k >= ROWS.length) return go('cantar'); if (M.status !== 'playing') return M.toggle(); set((m) => [...m, M.at()]); };
  const ref = useRef(hit); ref.current = hit; useEffect(() => { const f = (e) => { if (e.key !== ' ') return; e.preventDefault(); if (!e.repeat) ref.current(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  const back = () => { set((m) => m.slice(0, -1)); M.seek((marks[k - 1] || 0) - 3); };
  return <Frame x={x} label="Volver a la letra" back={() => go('letra')} right={<Steps n={1} />}><div className="yk-work"><div className="yk-left"><Video x={x} /><div className="yk-line"><Play size={56} /><Clock /><Wave /><Clock total /></div></div>
    <div className="yk-card yk-tap"><div className="yk-count"><span>Frase {Math.min(k + 1, ROWS.length)} de {ROWS.length}</span><i><b style={{ width: k / ROWS.length * 100 + '%' }} /></i></div>
      <div className="yk-now"><p className="is-was">{say(k - 1)}</p><p className="is-cur">{k < ROWS.length ? say(k) : 'Terminaste'}</p><p className="is-nx">{say(k + 1)}</p></div>
      <button type="button" className="yk-hit" onPointerDown={(e) => { e.preventDefault(); hit(); }}><strong>{k >= ROWS.length ? 'Cantar' : on ? 'Empieza ahora' : 'Tocar el video'}</strong><span>Toca cuando empiece la frase grande<em>, o usa la barra espaciadora</em></span></button>
      <div className="yk-end"><Btn disabled={!k} n="voltear" onClick={back}>Repetir la última</Btn><Btn disabled={!k} onClick={() => go('cantar')}>Guardar y salir</Btn></div></div></div></Frame>;
}

// La letra en grande es la misma del estudio (js/karaoke.js).
function Words() {
  const r = useRef(null), k = useRef(null); if (!k.current) k.current = window.Studio936Karaoke.create();
  useLayoutEffect(() => { r.current.append(k.current.box); k.current.set({ lines: forStage(LINES), chords: [], total: M.dur() / BEAT, loop: false, seconds: BEAT }); const o = new ResizeObserver(() => k.current.resize()); o.observe(r.current); return () => o.disconnect(); }, []);
  useFrame(() => k.current.show((M.at() - M.late) / BEAT, M.status === 'playing', BEAT * 1000), []); return <div className="yk-words" ref={r} />;
}
M.late = 0;
function Cantar({ go, big, end }) {
  const [late, setLate] = useState(0), i = 0, x = LIST[i], nx = LIST[i + 1], shift = (d) => { const v = Math.round((late + d) * 10) / 10; M.late = v; setLate(v); };
  const step = (d) => { const t = M.at() - late, all = LINES.map((l) => l.words[0].a), n = all.findLastIndex((a) => a <= t + .3); M.seek(Math.max(0, (all[Math.max(0, Math.min(all.length - 1, n + d))] || 0) + late - .3)); };
  const q = <div className="yk-queue" role="group" aria-label="Lo que sigue"><span>Sigue</span>{LIST.slice(1, 4).map((s) => <button type="button" key={s.id} aria-label={'Cantar ahora: ' + s.title}><span className="yk-thumb"><Cover x={s} /></span><strong>{s.title}</strong></button>)}</div>;
  return <Frame x={x} cls={big ? 'is-big-words' : ''} label="Volver · Rockola" back={() => go('lista')} right={<><div className="yk-see" role="group" aria-label="Qué se ve más grande"><button type="button" aria-pressed={!big} className={big ? '' : 'is-on'} onClick={() => go('cantar')}>Video grande</button><button type="button" aria-pressed={!!big} className={big ? 'is-on' : ''} onClick={() => go('grande')}>Letra grande</button></div><Btn n="abrir">Pantalla completa</Btn></>}
    foot={<div className="yk-foot"><div className="yk-line"><Clock /><Wave /><Clock total /></div><div className="yk-deck"><div className="yk-sync" role="group" aria-label="Ajustar la letra al video"><button type="button" onClick={() => shift(-.2)}>Antes</button><span>{late ? (late > 0 ? '+' : '−') + Math.abs(late).toFixed(1).replace('.', ',') + ' s' : 'Letra a tiempo'}</span><button type="button" onClick={() => shift(.2)}>Después</button></div><div className="l-keys"><Key icon="atras" label="Frase anterior" size={50} onClick={() => step(-1)} /><Play size={70} /><Key icon="sigue" label="Frase siguiente" size={50} onClick={() => step(1)} /></div><Volume /></div></div>}>
    <div className="yk-show"><div className="yk-left"><Video x={x} /><div className="yk-title"><h2>{x.title}</h2><span>1 de {LIST.length}</span></div>{!big && !end && q}</div>
      {end ? <div className="yk-next"><p>Ahora sigue</p><span className="yk-thumb"><Cover x={nx} /></span><h1>{nx.title}</h1><p>Empieza en 5 segundos</p><div className="l-go"><Btn main n="kara">Cantar ya</Btn><Btn>Esperar</Btn><Btn n="voltear" onClick={() => go('cantar')}>Repetir</Btn></div></div> : <Words />}</div></Frame>;
}
function App() {
  const of = () => location.hash.slice(1).split('@')[0] || 'lista', [at, set] = useState(of); useMotor();
  useEffect(() => { const f = () => set(of()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []); const go = (k) => { if (k === 'cantar') LIST[0].ok = true; location.hash = k; };
  return <div id="s936LibraryPanelOverlay" className="is-open"><div id="s936LibraryPanel"><KeyInk />{at === 'letra' ? <Letra go={go} /> : at === 'marcar' ? <Marcar go={go} /> : at === 'lista' ? <Lista go={go} /> : <Cantar key="c" go={go} big={at === 'grande'} end={at === 'sigue'} />}</div></div>;
}
const t0 = +location.hash.split('@')[1]; if (t0) M.seek(t0);
createRoot(document.getElementById('raiz')).render(<App />);
