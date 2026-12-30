// Maqueta del Looper: se puede tocar, pero no suena ni guarda nada. window.Maqueta(vista) la abre: 'lleno', 'vacio' o 'cancion'.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Art, Btn, Canvas, Ico } from '../../libreria/src/piezas.jsx';
import './looper.css';

const BPM = 95, BARS = 4, LAP = BARS * 4 * 60 / BPM, N = 192;
// Un dibujo creíble para cada instrumento: dónde golpea y cuánto dura.
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const shape = (seed, hits, fall, floor) => { const r = rnd(seed), a = new Float32Array(N).fill(floor); hits.forEach(([at, v]) => { const i = Math.round(at / 16 * N); for (let k = 0; k < N / 3; k++) a[(i + k) % N] = Math.max(a[(i + k) % N], v * Math.exp(-k / fall)); }); return a.map((x) => Math.min(1, x * (.72 + r() * .4))); };
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).filter(Boolean);
const TRACKS = [
  { id: 'bateria', name: 'Batería', by: 'Tambores del estudio', c: '#ff7d6b', laps: 2, vol: .8, w: shape(11, each(32, (i) => [i / 2, i % 8 === 0 ? 1 : i % 8 === 4 ? .9 : .38]), 3, .04) },
  { id: 'bajo', name: 'Bajo', by: 'Flow 8 · entrada 2', c: '#ffc24b', laps: 1, vol: .74, w: shape(23, [[0, .9], [1.5, .6], [2, .8], [4, .9], [6, .7], [7, .6], [8, .9], [9.5, .6], [10, .8], [12, .9], [14, .7], [15, .8]], 10, .05) },
  { id: 'guitarra', name: 'Guitarra', by: 'Flow 8 · entrada 1', c: '#26e8e0', laps: 3, vol: .66, w: shape(37, each(16, (i) => [i + (i % 2 ? .5 : 0), i % 4 ? .55 : .85]), 7, .08) },
  { id: 'teclado', name: 'Rhodes', by: 'Teclado MIDI', c: '#a88bff', laps: 1, vol: .58, w: shape(53, [[0, .8], [4, .75], [8, .8], [12, .7], [14, .5]], 26, .06) },
  { id: 'voz', name: 'Voz', by: 'Micrófono', c: '#ff8fc4', laps: 0, vol: .8, w: shape(71, [[0, .7], [1, .6], [2, .8], [3.5, .5], [5, .7], [6, .9], [9, .7], [10, .6], [11, .8], [13, .7]], 9, .05) }
];
const SCENES = [['Verso', ['bateria', 'bajo']], ['Coro', ['bateria', 'bajo', 'guitarra', 'teclado', 'voz']], ['Puente', ['guitarra', 'teclado']]];
const TURNS = [['reves', 'Al revés'], ['media', 'Mitad'], ['doble', 'Doble']];
const now = () => (window.__fase ?? performance.now() / 1000 / LAP) % 1;

// El disco: cada instrumento es un anillo con su sonido. La línea de arriba es lo que suena ahora.
function Disc({ list, sel, pick, empty }) {
  const draw = (q, w, h) => {
    const p = now(), cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 24, hole = R * .34, gap = (R - hole) / Math.max(5, list.length), T = Math.PI * 2; q.lineCap = 'round';
    const g = q.createRadialGradient(cx, cy, hole, cx, cy, R + 20); g.addColorStop(0, '#101a1f'); g.addColorStop(1, '#070b0e'); q.fillStyle = g; q.beginPath(); q.arc(cx, cy, R + 8, 0, T); q.fill(); q.strokeStyle = 'rgba(255,255,255,.12)'; q.lineWidth = 1.5; q.stroke();
    for (let b = 0; b < BARS * 4; b++) { const a = (b / (BARS * 4) - p) * T - Math.PI / 2, big = b % 4 === 0, r0 = big ? hole + 4 : R + 1; q.strokeStyle = big ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.26)'; q.lineWidth = big ? 1.5 : 2; q.beginPath(); q.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); q.lineTo(cx + Math.cos(a) * (R + 7), cy + Math.sin(a) * (R + 7)); q.stroke(); if (big) { q.fillStyle = Math.floor(p * BARS) === b / 4 ? '#fff' : '#a6b7bd'; q.font = '700 15px Inter,system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(b / 4 + 1, cx + Math.cos(a) * (R + 17), cy + Math.sin(a) * (R + 17)); } }
    list.forEach((t, k) => {
      const mid = R - gap * (k + .5), amp = gap * .43, live = t.state === 'graba' || t.state === 'suma', off = t.state === 'calla'; if (t.id === sel) { q.fillStyle = t.c + '17'; q.beginPath(); q.arc(cx, cy, mid + gap / 2, 0, T); q.arc(cx, cy, mid - gap / 2, 0, T, true); q.fill(); }
      q.strokeStyle = 'rgba(255,255,255,.1)'; q.lineWidth = 1; q.beginPath(); q.arc(cx, cy, mid, 0, T); q.stroke(); if (t.state === 'vacia') return; q.lineWidth = Math.max(2, mid * T / N * .58);
      for (let i = 0; i < N; i++) { const f = i / N; if (t.state === 'graba' && f > p) break; const d = (p - f + 1) % 1, near = off ? 0 : Math.max(0, 1 - d * 7), v = Math.max(.05, t.w[t.turn === 'reves' ? N - 1 - i : i]) * amp * (1 + near * .22), a = (f - p) * T - Math.PI / 2, x = Math.cos(a), y = Math.sin(a); q.strokeStyle = t.state === 'graba' ? '#ff5148' : t.c; q.globalAlpha = off ? .2 : .5 + near * .5; q.beginPath(); q.moveTo(cx + x * (mid - v), cy + y * (mid - v)); q.lineTo(cx + x * (mid + v), cy + y * (mid + v)); q.stroke(); } q.globalAlpha = 1;
      if (live) { q.strokeStyle = '#ff5148'; q.lineWidth = 2; q.beginPath(); q.arc(cx, cy, mid + gap / 2 - 1, 0, T); q.stroke(); }
    });
    const n = q.createLinearGradient(0, cy - R, 0, cy - hole); n.addColorStop(0, '#fff'); n.addColorStop(1, '#26e8e0'); q.strokeStyle = n; q.lineWidth = 3; q.shadowColor = '#26e8e0'; q.shadowBlur = 16; q.beginPath(); q.moveTo(cx, cy - R - 6); q.lineTo(cx, cy - hole - 3); q.stroke(); q.shadowBlur = 0;
  };
  const click = (e) => { const b = e.currentTarget.getBoundingClientRect(), r = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2), R = Math.min(b.width, b.height) / 2 - 24, hole = R * .34, k = Math.floor((R - r) / ((R - hole) / Math.max(5, list.length))); if (list[k]) pick(list[k].id); };
  return <Canvas className="lo-disc" draw={draw} onClick={click} role="img" aria-label="Las pistas dando la vuelta" />;
}
function Count({ rec, empty }) {
  const [b, set] = useState(0); useEffect(() => { const id = setInterval(() => set(Math.floor(now() * BARS * 4)), 40); return () => clearInterval(id); }, []);
  if (empty) return <div className="lo-count is-empty"><b>1</b><span>La primera vuelta marca el tempo y el largo</span></div>;
  return <div className={'lo-count' + (rec ? ' is-rec' : '')}><b>{Math.floor(b / 4) + 1}</b><span>{rec ? 'Grabando' : 'de ' + BARS + ' compases'}</span><i>{[0, 1, 2, 3].map((x) => <em key={x} className={b % 4 === x ? 'is-on' : ''} />)}</i></div>;
}
const SAY = { graba: 'Grabando', suma: 'Sumando encima', suena: 'Sonando', calla: 'Callada', vacia: '' };
function Card({ t, on, pick, mute, vol }) {
  const draw = (q, w, h) => { const p = now(), n = 96, s = w / n; for (let i = 0; i < n; i++) { const f = i / n; if (t.state === 'graba' && f > p) break; const v = Math.max(1.5, t.w[Math.floor((t.turn === 'reves' ? 1 - f : f) * (N - 1))] * h * .92); q.fillStyle = t.state === 'graba' ? '#ff5148' : t.c; q.globalAlpha = t.state === 'calla' ? .25 : f <= p ? 1 : .42; q.beginPath(); q.roundRect(i * s, (h - v) / 2, Math.max(1.5, s - 2), v, 2); q.fill(); } q.globalAlpha = 1; q.fillStyle = '#fff'; q.fillRect(p * w - 1, 0, 2, h); };
  const has = t.state !== 'vacia';
  return <div className={'lo-card is-' + t.state + (on ? ' is-on' : '')} style={{ '--c': t.c }}>
    <button type="button" className="lo-who" aria-pressed={on} onClick={pick}><Art id={t.id} /><span><b>{t.name}</b><small>{t.by}</small></span><em>{SAY[t.state]}{t.turn ? ' · ' + TURNS.find((x) => x[0] === t.turn)[1].toLowerCase() : ''}</em></button>
    {has ? <Canvas className="lo-wave" draw={draw} aria-hidden="true" /> : <p>{on ? 'Pisa Grabar y toca' : 'Vacía'}</p>}
    <div className="lo-row"><button type="button" className="lo-mute" disabled={!has} aria-pressed={t.state === 'calla'} aria-label={(t.state === 'calla' ? 'Volver a oír ' : 'Callar ') + t.name} onClick={mute}><Ico n={t.state === 'calla' ? 'mudo' : 'vol'} /></button><input type="range" min="0" max="100" value={t.vol * 100} style={{ '--v': t.vol * 100 + '%' }} aria-label={'Volumen: ' + t.name} onChange={(e) => vol(e.target.value / 100)} /><span>{t.laps ? t.laps + (t.laps === 1 ? ' capa' : ' capas') : ''}</span></div>
  </div>;
}
const Pedal = ({ k, tint, icon, title, sub, on, big, ...p }) => <button type="button" className={'lo-pedal' + (on ? ' is-on' : '') + (big ? ' is-big' : '')} style={{ '--c': tint }} {...p}><i /><span className="lo-face">{icon}<b>{title}</b><small>{sub}</small></span><kbd>{k}</kbd></button>;
const Dot = ({ sq }) => <svg viewBox="0 0 40 40" aria-hidden="true">{sq === 'mas' ? <path d="M20 7v26M7 20h26" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /> : sq === 'para' ? <rect x="9" y="9" width="22" height="22" rx="4" fill="currentColor" /> : sq === 'play' ? <path d="M12 7v26l21-13z" fill="currentColor" /> : sq === 'atras' ? <path d="M15 9 7 17l8 8M8 17h16a8 8 0 0 1 0 16h-6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /> : sq === 'otra' ? <path d="M9 20h20M21 11l9 9-9 9" fill="none" stroke="currentColor" strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" /> : <circle cx="20" cy="20" r="13" fill="currentColor" />}</svg>;

function Song({ close, list }) {
  const [parts, set] = useState([['Verso', 8], ['Coro', 8], ['Verso', 8], ['Puente', 4], ['Coro', 8]]), of = (n) => SCENES.find((s) => s[0] === n)[1], total = parts.reduce((n, p) => n + p[1], 0);
  return <div className="lo-back" onClick={(e) => e.target === e.currentTarget && close()}><div className="lo-song" role="dialog" aria-label="Hacer la canción"><div className="lo-head"><div><h2>Hacer la canción</h2><p>Pon tus escenas en orden. Cada una llega como una sección, con sus canales.</p></div><button type="button" className="lo-x" aria-label="Cerrar" onClick={close}><Ico n="cerrar" /></button></div>
    <div className="lo-line">{parts.map(([n, b], i) => <div key={i} className="lo-part" style={{ flexGrow: b }}><b>{n}</b><small>{b} compases</small><div>{list.map((t) => <i key={t.id} style={{ '--c': t.c }} className={of(n).includes(t.id) ? 'is-on' : ''} />)}</div></div>)}</div>
    <div className="lo-names">{list.map((t) => <span key={t.id} style={{ '--c': t.c }}><i />{t.name}</span>)}</div>
    <div className="lo-adds"><span>Agregar</span>{SCENES.map(([n]) => <Btn key={n} n="mas" onClick={() => set([...parts, [n, n === 'Puente' ? 4 : 8]])}>{n}</Btn>)}<Btn onClick={() => set(parts.slice(0, -1))} disabled={!parts.length}>Quitar la última</Btn></div>
    <footer><span>{total} compases · {Math.floor(total * 240 / BPM / 60)}:{String(Math.round(total * 240 / BPM % 60)).padStart(2, '0')}</span><Btn onClick={close}>Llevar a la consola</Btn><Btn main n="daw" onClick={close}>Crear la canción</Btn></footer></div></div>;
}
function App({ view }) {
  const empty0 = view === 'vacio', [ts, setTs] = useState(() => TRACKS.map((t) => ({ ...t, laps: empty0 ? 0 : t.laps, state: empty0 ? 'vacia' : t.id === 'voz' ? 'graba' : 'suena' }))), [sel, pick] = useState(empty0 ? 'guitarra' : 'voz'), [run, setRun] = useState(!empty0), [scene, setScene] = useState(empty0 ? '' : 'Coro'), [song, setSong] = useState(view === 'cancion'), [start, setStart] = useState('libre');
  const up = (id, f) => setTs((l) => l.map((t) => (t.id === id ? { ...t, ...f(t) } : t))), t = ts.find((x) => x.id === sel), empty = ts.every((x) => x.state === 'vacia'), rec = ts.some((x) => x.state === 'graba' || x.state === 'suma');
  const hit = () => { setRun(true); up(sel, (x) => ({ vacia: { state: 'graba' }, graba: { state: 'suena', laps: 1 }, suma: { state: 'suena', laps: x.laps + 1 } }[x.state] || { state: 'suma' })); };
  const main = { vacia: ['Grabar', t.name + ', primera vuelta'], graba: ['Cerrar la vuelta', t.name + ' queda sonando'], suma: ['Dejar la capa', t.name + ' sigue sonando'] }[t.state] || ['Sumar encima', 'Otra capa de ' + t.name];
  const play = (n) => { setScene(n); const on = SCENES.find((s) => s[0] === n)[1]; setTs((l) => l.map((x) => (x.state === 'suena' || x.state === 'calla' ? { ...x, state: on.includes(x.id) ? 'suena' : 'calla' } : x))); };
  const card = (x) => <Card key={x.id} t={x} on={x.id === sel} pick={() => pick(x.id)} mute={() => up(x.id, () => ({ state: x.state === 'calla' ? 'suena' : 'calla' }))} vol={(v) => up(x.id, () => ({ vol: v }))} />;
  return <div className={'lo' + (empty ? ' is-empty' : '')}>
    <div className="lo-top"><button type="button" className="lo-volver"><Ico n="volver" />Volver · Práctica</button><h1>Looper</h1><div className="lo-set"><span><b>{empty ? '—' : BPM}</b>tempo</span><span><b>{empty ? '—' : BARS}</b>compases</span><button type="button" aria-pressed="true"><i />Claqueta</button></div><div className="lo-in"><span><i className="is-on" />Flow 8</span><span><i className="is-on" />Teclado MIDI</span><span><i className="is-on" />Pedal</span></div><Btn n="daw" main disabled={empty} onClick={() => setSong(true)}>Hacer la canción</Btn></div>
    <div className="lo-mid"><div className="lo-col">{ts.slice(0, 3).map(card)}</div><div className="lo-hero"><Disc list={ts} sel={sel} pick={pick} /><Count rec={rec} empty={empty} /></div><div className="lo-col">{ts.slice(3).map(card)}<button type="button" className="lo-add"><Ico n="mas" /><b>Otra pista</b><small>Escoge el instrumento</small></button></div></div>
    <div className="lo-floor">
      <Pedal big k="Espacio" tint="#ff5148" on={rec} icon={<Dot sq={t.state === 'suena' || t.state === 'calla' ? 'mas' : ''} />} title={main[0]} sub={main[1]} onClick={hit} />
      <Pedal k="S" tint="#26e8e0" on={run && !empty} icon={<Dot sq={run ? 'para' : 'play'} />} title={run ? 'Parar' : 'Tocar'} sub="Todas las pistas" disabled={empty} onClick={() => setRun(!run)} />
      <Pedal k="Z" tint="#ffc24b" icon={<Dot sq="atras" />} title="Deshacer" sub={'Última capa de ' + t.name} disabled={!t.laps && t.state === 'vacia'} onClick={() => up(sel, (x) => (x.laps > 1 ? { laps: x.laps - 1, state: 'suena' } : { laps: 0, state: 'vacia' }))} />
      <Pedal k="→" tint="#a88bff" icon={<Dot sq="otra" />} title="Siguiente pista" sub={'Sigue ' + ts[(ts.indexOf(t) + 1) % ts.length].name} onClick={() => pick(ts[(ts.indexOf(t) + 1) % ts.length].id)} />
      <div className="lo-side">{empty ? <><h3>Cómo empezar</h3><div className="lo-pads">{[['libre', 'Libre', 'Tú marcas el tiempo'], ['clic', 'Con claqueta', 'Escoges el tempo'], ['mia', 'Con mi canción', 'Su tempo y sus acordes']].map(([k, n, s]) => <button key={k} type="button" aria-pressed={start === k} onClick={() => setStart(k)}><b>{n}</b><small>{s}</small></button>)}</div></>
        : <><h3>Escenas</h3><div className="lo-pads">{SCENES.map(([n], i) => <button key={n} type="button" aria-pressed={scene === n} onClick={() => play(n)}><b>{n}</b><small>{i + 1}</small></button>)}<button type="button" className="is-new" aria-label="Guardar esta escena"><Ico n="mas" /></button></div></>}
        {!empty && <><h3>Efecto de vuelta · {t.name}</h3><div className="lo-pads is-low">{TURNS.map(([k, n]) => <button key={k} type="button" disabled={t.state === 'graba'} aria-pressed={t.turn === k} onClick={() => up(sel, (x) => ({ turn: x.turn === k ? '' : k }))}><b>{n}</b></button>)}</div></>}</div>
    </div>{song && <Song close={() => setSong(false)} list={ts} />}
  </div>;
}
let root = null; window.Maqueta = (view) => { const p = document.getElementById('s936LibraryPanel'), d = document.createElement('div'); root?.unmount(); document.querySelector('.lo-host')?.remove(); d.className = 'lo-host'; p.append(d); root = createRoot(d); flushSync(() => root.render(<App key={view} view={view} />)); };
