import { useEffect, useRef, useState } from 'react';
import { Cover, Ico, Key, Canvas, Inst } from './piezas.jsx';
import { SONGS, STEMS, BEATS, clock, energy } from './datos.js';
const TINT = { A: ['#26e8e0', '#0d7f86', '#d6fffb'], B: ['#ffab4a', '#a8521a', '#fff0d2'] }, PADS = ['#ff5f6d', '#ffc24b', '#5fd97a', '#7d8bff'];

export function Knob({ label, tint, init = 50 }) {
  const [v, set] = useState(init), a = -135 + v * 2.7, arc = (d) => { const r = (d - 90) * Math.PI / 180; return (24 + 19 * Math.cos(r)).toFixed(1) + ' ' + (24 + 19 * Math.sin(r)).toFixed(1); };
  const key = (e) => { const d = { ArrowUp: 4, ArrowRight: 4, ArrowDown: -4, ArrowLeft: -4 }[e.key]; if (d) { e.preventDefault(); set(Math.max(0, Math.min(100, v + d))); } };
  return <div className="knob"><svg viewBox="0 0 48 48" role="slider" tabIndex={0} aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} onKeyDown={key} onDoubleClick={() => set(50)} onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={(e) => { if (e.buttons) set((o) => Math.max(0, Math.min(100, o - e.movementY * .8))); }}>
    <path d={`M${arc(-135)}A19 19 0 1 1 ${arc(135)}`} className="trk" />{Math.abs(v - 50) > .5 && <path d={v > 50 ? `M${arc(0)}A19 19 0 0 1 ${arc(a)}` : `M${arc(a)}A19 19 0 0 1 ${arc(0)}`} className="val" stroke={tint} />}<circle cx="24" cy="24" r="14.500" className="cap" /><g transform={`rotate(${a} 24 24)`}><path d="M24 11v6" stroke={tint} strokeWidth="3" strokeLinecap="round" /></g></svg><span>{label}</span></div>;
}
// Cada plato lleva su propio reloj: la onda, el disco y los números salen de ahí.
function useDeck(first, start) {
  const [song, setSong] = useState(first), [on, setOn] = useState(true), [bpm, setBpm] = useState(first.bpm), [loop, setLoop] = useState(0), [off, setOff] = useState({}), [cues, setCues] = useState([8, 32, 64].map((b) => b * 60 / first.bpm)), at = useRef(start), hold = useRef(false), from = useRef(0);
  const live = useRef({}); live.current = { on, bpm, song, loop };
  useEffect(() => { let f, last = performance.now(); const go = (n) => { f = requestAnimationFrame(go); const d = Math.min(.1, (n - last) / 1000), L = live.current; last = n; if (L.on && !hold.current) { at.current += d * L.bpm / L.song.bpm; const len = L.loop * 240 / L.song.bpm; if (len && at.current > from.current + len) at.current -= len; if (at.current > L.song.dur) at.current = 0; } }; f = requestAnimationFrame(go); return () => cancelAnimationFrame(f); }, []);
  const load = (s) => { setSong(s); setBpm(s.bpm); setLoop(0); setOff({}); setCues([8, 32, 64].map((b) => b * 60 / s.bpm)); at.current = 0; setOn(false); };
  const ring = (n) => { const q = 240 / song.bpm; from.current = Math.floor(at.current / q) * q; setLoop(loop === n ? 0 : n); };
  return { song, on, setOn, bpm, setBpm, loop, ring, off, setOff, cues, setCues, at, hold, load };
}
const Strip = ({ d, tint }) => <Canvas className="strip" draw={(x, w, h) => { const S = 6.5, t0 = d.at.current - S / 2, q = 60 / d.song.bpm;
  if (d.loop) { x.fillStyle = tint[0] + '30'; const a = Math.floor(d.at.current / (q * 4 * d.loop)) * q * 4 * d.loop; x.fillRect((a - t0) / S * w, 0, d.loop * q * 4 / S * w, h); }
  for (let i = 0; i < w; i += 3) { const t = Math.floor((t0 + i / w * S) / S * w / 3) * 3 * S / w, e = energy(d.song, t), ok = (k) => !d.off[k]; [[ok('bajo') || ok('bateria') ? e[0] : .05, tint[1]], [ok('voz') || ok('guitarra') ? e[1] * .72 : .04, tint[0]], [ok('bateria') ? e[2] * .42 : .03, tint[2]]].forEach(([v, c]) => { x.fillStyle = c; const y = v * h * .9; x.fillRect(i, (h - y) / 2, 2, y); }); }
  for (let b = Math.ceil(t0 / q); b * q < t0 + S; b++) { const one = b % 4 === 0; x.fillStyle = one ? '#fff' : 'rgba(255,255,255,.35)'; const X = (b * q - t0) / S * w; x.globalAlpha = one ? .7 : 1; x.fillRect(X, 0, one ? 1.6 : 1, one ? h : 7); x.globalAlpha = 1; x.fillRect(X, h - 7, 1, 7); }
  d.cues.forEach((c, i) => { const X = (c - t0) / S * w; if (X > -20 && X < w) { x.fillStyle = PADS[i]; x.beginPath(); x.moveTo(X - 7, 0); x.lineTo(X + 7, 0); x.lineTo(X, 11); x.fill(); x.fillRect(X - 1, 0, 2, h); } }); }} />;
function Platter({ d, tint }) {
  const ref = useRef(null), last = useRef(0), was = useRef(0);
  useEffect(() => { let f; const go = () => { f = requestAnimationFrame(go); if (ref.current) ref.current.style.transform = `rotate(${d.at.current * 200 % 360}deg)`; }; go(); return () => cancelAnimationFrame(f); }, []);
  const ang = (e) => { const r = e.currentTarget.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }, drop = () => { d.hold.current = false; };
  return <div className={'platter' + (d.on ? ' live' : '')} style={{ '--t': tint[0] }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); d.hold.current = true; last.current = ang(e); }} onPointerMove={(e) => { if (!d.hold.current) return; let g = ang(e) - last.current; last.current += g; if (g > 180) g -= 360; if (g < -180) g += 360; d.at.current = Math.max(0, d.at.current + g / 200); }} onPointerUp={drop} onPointerCancel={drop}>
    <Canvas still className="ring" draw={(x, w, h) => { const R = w / 2, p = d.at.current / d.song.dur; x.translate(R, R); x.lineWidth = 5; x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(0, 0, R - 4, 0, 7); x.stroke(); x.strokeStyle = tint[0]; x.beginPath(); x.arc(0, 0, R - 4, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); x.stroke(); d.cues.forEach((c, i) => { const a = -Math.PI / 2 + c / d.song.dur * Math.PI * 2; x.fillStyle = PADS[i]; x.beginPath(); x.arc(Math.cos(a) * (R - 4), Math.sin(a) * (R - 4), 4.500, 0, 7); x.fill(); }); x.setTransform(1, 0, 0, 1, 0, 0); }} />
    <div className="lp" ref={ref}><Cover song={d.song} /><i /></div><div className="shine" /></div>;
}
function Deck({ d, other, side }) {
  const tint = TINT[side], [, tick] = useState(0); useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(i); }, []);
  const synced = Math.abs(d.bpm - other.bpm) < .05, pct = (d.bpm / d.song.bpm - 1) * 100;
  return <section className={'deck ' + side} style={{ '--t': tint[0] }} aria-label={'Plato ' + side}>
    <header><b className="tag">{side}</b><div className="name"><strong>{d.song.t}</strong><span>{d.song.a} · faltan {clock(d.song.dur - d.at.current)}</span></div><div className="num"><b>{d.bpm.toFixed(1)}</b><span>Tempo {pct ? (pct > 0 ? '+' : '') + pct.toFixed(1) + ' %' : 'original'}</span></div><div className="num"><b>{d.song.key}</b><span>Clave</span></div></header>
    <div className="mid"><div className="pitch"><span>+8</span><input type="range" min="-8" max="8" step=".1" value={pct} aria-label={'Tempo del plato ' + side} onChange={(e) => d.setBpm(d.song.bpm * (1 + e.target.value / 100))} /><span>−8</span></div><Platter d={d} tint={tint} />
      <div className="ctl"><div className="keys"><Key text="CUE" label="Volver al punto" size={58} onClick={() => { d.at.current = d.cues[0] || 0; }} /><Key icon={d.on ? 'pausa' : 'play'} on={d.on} label={(d.on ? 'Pausar' : 'Tocar') + ' plato ' + side} size={74} onClick={() => d.setOn(!d.on)} /></div>
        <button className={'sync' + (synced ? ' on' : '')} aria-pressed={synced} onClick={() => { d.setBpm(other.bpm); const q = 60 / d.song.bpm, p = (other.at.current * other.song.bpm / 60) % 4; d.at.current = (Math.floor(d.at.current / (4 * q)) * 4 + p) * q; }}>{synced ? 'Tempo igualado' : 'Igualar tempo'}</button>
        <div className="grp"><span>Repetir compases</span><div>{[1, 2, 4, 8].map((n) => <button key={n} className={d.loop === n ? 'on' : ''} aria-pressed={d.loop === n} onClick={() => d.ring(n)}>{n}</button>)}</div></div>
        <div className="grp"><span>Puntos para saltar</span><div>{PADS.map((c, i) => <button key={c} className={'pad' + (d.cues[i] == null ? ' empty' : '')} style={{ '--p': c }} aria-label={d.cues[i] == null ? 'Marcar punto ' + (i + 1) : 'Saltar al punto ' + (i + 1)} onClick={() => { if (d.cues[i] == null) { const n = [...d.cues]; n[i] = d.at.current; d.setCues(n); } else d.at.current = d.cues[i]; }}>{d.cues[i] == null ? '+' : clock(d.cues[i])}</button>)}</div></div></div></div>
    <div className="stems">{STEMS.map(([k, t]) => <button key={k} className={d.off[k] ? '' : 'on'} aria-pressed={!d.off[k]} onClick={() => d.setOff({ ...d.off, [k]: !d.off[k] })}><Inst id={k} /><span>{t}</span></button>)}</div>
  </section>;
}
function Channel({ d, side, gain }) {
  const [v, set] = useState(82), tint = TINT[side][0];
  return <div className="chan">{['Agudos', 'Medios', 'Graves', 'Filtro'].map((t, i) => <Knob key={t} label={t} tint={tint} init={[56, 50, side === 'A' ? 62 : 22, side === 'A' ? 50 : 38][i]} />)}<div className="fad"><Canvas className="vu" draw={(x, w, h) => { const e = d.on ? energy(d.song, d.at.current) : [0, 0], L = (e[0] * .8 + e[1] * .5 + .12) * v / 82 * gain, N = 18; for (let i = 0; i < N; i++) { x.fillStyle = i / N < L ? (i > 15 ? '#ff5148' : i > 12 ? '#ffc24b' : tint) : 'rgba(255,255,255,.09)'; x.fillRect(0, h - (i + 1) * h / N + 1, w, h / N - 2); } }} /><input type="range" value={v} onChange={(e) => set(+e.target.value)} aria-label={'Volumen del plato ' + side} /></div><b>{side}</b></div>;
}
const FX = ['Filtro', 'Eco', 'Reverb', 'Distorsión', 'Reversa', 'Corte'];
function Touch() {
  const [fx, setFx] = useState('Eco'), [p, set] = useState([64, 36]), move = (e) => { const r = e.currentTarget.getBoundingClientRect(); set([Math.max(3, Math.min(97, (e.clientX - r.left) / r.width * 100)), Math.max(6, Math.min(94, (e.clientY - r.top) / r.height * 100))]); };
  return <section className="fx"><div className="tabs">{FX.map((f) => <button key={f} className={fx === f ? 'on' : ''} aria-pressed={fx === f} onClick={() => setFx(f)}>{f}</button>)}</div><div className="xy" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={(e) => e.buttons && move(e)} style={{ '--x': p[0] + '%', '--y': p[1] + '%' }}><i className="v" /><i className="h" /><i className="dot" /><span className="q">Cantidad</span><span className="w">Velocidad</span></div></section>;
}
export function Console({ st, go }) {
  const pick = SONGS.find((s) => s.id === st.deckSong) || SONGS[3], A = useDeck(pick.bpm ? pick : SONGS[3], 40.3), B = useDeck(SONGS[5], 40.3 + 11 * 240 / 124), [x, setX] = useState(38), [tab, setTab] = useState('songs'), [rec, setRec] = useState(false), [beat, setBeat] = useState('House'), [q, setQ] = useState('');
  useEffect(() => { B.setOff({ voz: true }); }, []);
  return <div className="dj"><header className="top"><button className="back" onClick={() => go('lib')}><Ico n="volver" />Volver · Librería</button><h1>Consola DJ</h1><i /><span className="midi"><b />Teclado MIDI conectado</span><button className="btn"><Ico n="daw" />Mezcla al DAW</button><button className={'btn rec' + (rec ? ' on' : '')} aria-pressed={rec} onClick={() => setRec(!rec)}><b />{rec ? 'Grabando la mezcla' : 'Grabar mezcla'}</button></header>
    <div className="strips"><Strip d={A} tint={TINT.A} /><Strip d={B} tint={TINT.B} /><i className="needle" /></div>
    <div className="desk"><Deck d={A} other={B} side="A" /><section className="mixer" aria-label="Mezclador"><div className="chans"><Channel d={A} side="A" gain={Math.min(1, 2 - x / 50)} /><Channel d={B} side="B" gain={Math.min(1, x / 50)} /></div><label className="cross"><span>A</span><input type="range" value={x} onChange={(e) => setX(+e.target.value)} aria-label="Pasar de A a B" /><span>B</span></label></section><Deck d={B} other={A} side="B" /></div>
    <div className="low"><section className="bin"><div className="tabs"><button className={tab === 'songs' ? 'on' : ''} onClick={() => setTab('songs')}>Canciones</button><button className={tab === 'beats' ? 'on' : ''} onClick={() => setTab('beats')}>Ritmos</button>{tab === 'songs' && <label className="find"><Ico n="buscar" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en tu Librería" /></label>}</div>
      {tab === 'songs' ? <div className="list">{SONGS.filter((s) => s.bpm && s.t.toLowerCase().includes(q.toLowerCase())).map((s) => <div key={s.id} className="it"><Cover song={s} /><strong>{s.t}</strong><span>{s.bpm}</span><span>{s.key}</span><span className="dur">{clock(s.dur)}</span><button className="a" aria-label={'Poner ' + s.t + ' en el plato A'} onClick={() => A.load(s)}>A</button><button className="b" aria-label={'Poner ' + s.t + ' en el plato B'} onClick={() => B.load(s)}>B</button></div>)}</div>
        : <div className="beats">{BEATS.map((b, i) => <button key={b} className={beat === b ? 'on' : ''} aria-pressed={beat === b} style={{ '--p': `hsl(${i * 23 + 170} 75% 62%)` }} onClick={() => setBeat(beat === b ? '' : b)}>{b}</button>)}</div>}</section><Touch /></div>
  </div>;
}
