// La consola de DJ: dos platos, el mezclador, tus canciones, los ritmos y los efectos. Todo el acomodo es con flexbox (consola.css); el sonido, en mesa.js.
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { M, see, clock, Cover, Ico, Btn, Key, Canvas, Art, Volume, useFrame } from './piezas.jsx';
import { keyName } from '../../karaoke/src/archivos.mjs';
import { goes } from './onda.mjs';
import * as D from './mesa.js';
const { S } = D;

const TINT = { A: ['#26e8e0', '#0d7f86', '#d6fffb'], B: ['#ffab4a', '#a8521a', '#fff0d2'] }, PADS = ['#ff5f6d', '#ffc24b', '#5fd97a', '#7d8bff'], SIDES = ['A', 'B'];
const useDesk = () => useSyncExternalStore(D.subscribe, D.getVersion);
const keyOf = (x) => { const c = x.kind === 'compositions' && x.item.project?.clave; return c && Number.isFinite(c.root) ? { pc: c.root, minor: !!c.minor } : x.kind !== 'compositions' && x.item.key?.pc !== undefined ? x.item.key : null; };
const num = (v) => v.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Perilla: se arrastra hacia arriba o hacia abajo; doble toque, al centro.
function Knob({ id, label, tint, v, set }) {
  const from = useRef(null), a = -135 + v * 2.7, arc = (d) => { const r = (d - 90) * Math.PI / 180; return (24 + 19 * Math.cos(r)).toFixed(1) + ' ' + (24 + 19 * Math.sin(r)).toFixed(1); };
  const key = (e) => { const d = { ArrowUp: 4, ArrowRight: 4, ArrowDown: -4, ArrowLeft: -4 }[e.key]; if (d) { e.preventDefault(); set(v + d); } };
  return <div className="dj-knob" data-ctl={id}><svg viewBox="0 0 48 48" role="slider" tabIndex={0} aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} data-tip={label + '. Doble toque: al centro'} onKeyDown={key} onDoubleClick={() => set(50)} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = { y: e.clientY, x: e.clientX, v }; }} onPointerMove={(e) => { const f = from.current; if (f) set(Math.max(0, Math.min(100, f.v + (f.y - e.clientY + e.clientX - f.x) * .7))); }} onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}>
    <path d={`M${arc(-135)}A19 19 0 1 1 ${arc(135)}`} className="trk" />{Math.abs(v - 50) > .5 && <path d={v > 50 ? `M${arc(0)}A19 19 0 0 1 ${arc(a)}` : `M${arc(a)}A19 19 0 0 1 ${arc(0)}`} className="val" stroke={tint} />}<circle cx="24" cy="24" r="14.500" className="cap" /><g transform={`rotate(${a} 24 24)`}><path d="M24 11v6" stroke={tint} strokeWidth="3" strokeLinecap="round" /></g></svg><span aria-hidden="true">{label}</span></div>;
}
// Deslizador de mezclador, parado o acostado. Responde a varios dedos a la vez.
function Fader({ id, label, v, min = 0, max = 100, step = 1, set, flat, home, text, className = '' }) {
  const p = Math.max(0, Math.min(1, (v - min) / (max - min))), ref = useRef(null), off = useRef(null);
  const at = (e) => { const r = ref.current.getBoundingClientRect(), n = 11; return flat ? (e.clientX - r.left - n) / (r.width - 2 * n) : 1 - (e.clientY - r.top - n) / (r.height - 2 * n); };
  const key = (e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); set(v + d * step * 2); } };
  return <div ref={ref} className={'dj-fader ' + (flat ? 'is-flat ' : '') + className} data-ctl={id} role="slider" tabIndex={0} aria-label={label} aria-orientation={flat ? 'horizontal' : 'vertical'} aria-valuemin={min} aria-valuemax={max} aria-valuenow={Math.round(v * 10) / 10} aria-valuetext={text} style={{ '--p': p }} onKeyDown={key} onDoubleClick={() => home !== undefined && set(home)}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const q = at(e); off.current = Math.abs(q - p) < .12 ? q - p : 0; if (!off.current) set(min + Math.max(0, Math.min(1, q)) * (max - min)); }} onPointerMove={(e) => { if (off.current !== null) set(min + Math.max(0, Math.min(1, at(e) - off.current)) * (max - min)); }} onPointerUp={() => { off.current = null; }} onPointerCancel={() => { off.current = null; }}><i /><b /></div>;
}
// La mano en el disco: en el plato con el giro, en la onda de arriba corriéndola.
function useHand(side, move) {
  const on = useRef(false), seat = useRef(0), end = () => { if (on.current) { on.current = false; D.hand.drop(side); } };
  return { onPointerDown: async (e) => { if (S[side].status !== 'listo') return; e.currentTarget.setPointerCapture(e.pointerId); seat.current = move(e); on.current = true; await D.hand.grab(side); if (!on.current) D.hand.drop(side); }, onPointerMove: (e) => { if (!on.current) return; const now = move(e), g = now - seat.current; seat.current = now; D.hand.turn(side, move.sec(g, e)); }, onPointerUp: end, onPointerCancel: end };
}
const SHOW = 8;
function Strip({ side }) {
  const tint = TINT[side], slide = (e) => e.clientX; slide.sec = (g, e) => -g / e.currentTarget.clientWidth * SHOW * (1 + S[side].pct / 100);
  return <Canvas className="dj-strip" aria-label={'La onda del plato ' + side} role="img" {...useHand(side, slide)} draw={(x, w, h) => {
    const d = S[side]; if (!d.parts.length) { x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(0, h / 2 - 1, w, 2); return; }
    const W = SHOW * (1 + d.pct / 100), now = D.at(side), t0 = now - W / 2, X = (t) => (t - t0) / W * w, px = 3 * W / w, on = d.parts.filter((p) => p.on), r = D.ringOf(side); if (r) { x.fillStyle = tint[0] + '2e'; x.fillRect(X(r[0]), 0, X(r[1]) - X(r[0]), h); }
    const first = Math.floor(t0 / px), rows = [[], [], []]; for (let c = first; c * px < t0 + W; c++) { const a = Math.max(0, Math.floor(c * px * D.FPS)), b = Math.max(a + 1, Math.floor((c + 1) * px * D.FPS)); if (c * px < 0 || c * px > d.dur) continue; for (let j = 0; j < 3; j++) { let v = 0; for (const p of on) { let m = 0; for (let k = a; k < b; k++) m = Math.max(m, p.bands[j][k] || 0); v += m * m; } rows[j].push(X(c * px), Math.min(1, Math.sqrt(v) / 255 * d.trim * [1.05, 1.1, 1.25][j])); } }
    [tint[1], tint[0], tint[2]].forEach((c, j) => { x.fillStyle = c; const k = [.94, .72, .4][j]; for (let i = 0; i < rows[j].length; i += 2) { const y = Math.max(1.5, rows[j][i + 1] * h * k); x.fillRect(rows[j][i], (h - y) / 2, 2.1, y); } });
    if (d.grid) { const q = D.beatOf(side); for (let b = Math.ceil((t0 - d.grid.one) / q); d.grid.one + b * q < t0 + W; b++) { const t = d.grid.one + b * q; if (t < -.01 || t > d.dur) continue; const one = ((b % 4) + 4) % 4 === 0; x.fillStyle = one ? 'rgba(255,255,255,.72)' : 'rgba(255,255,255,.38)'; if (one) x.fillRect(X(t) - .8, 0, 1.6, h); else { x.fillRect(X(t), 0, 1, 8); x.fillRect(X(t), h - 8, 1, 8); } } }
    d.cues.forEach((c, i) => { if (c == null) return; const p = X(c); if (p < -20 || p > w + 20) return; x.fillStyle = PADS[i]; x.beginPath(); x.moveTo(p - 7, 0); x.lineTo(p + 7, 0); x.lineTo(p, 11); x.fill(); x.fillRect(p - 1, 0, 2, h); }); }} />;
}
// La canción completa: se toca para ir a cualquier parte.
function Whole({ side }) {
  const tint = TINT[side], go = (e) => { const r = e.currentTarget.getBoundingClientRect(); D.seek(side, (e.clientX - r.left) / r.width * S[side].dur); };
  return <Canvas still className="dj-whole" role="slider" tabIndex={0} aria-label={'Por dónde va el plato ' + side} aria-valuemin={0} aria-valuemax={Math.round(S[side].dur)} aria-valuenow={Math.round(D.at(side))} aria-valuetext={clock(D.at(side))} onPointerDown={go} onKeyDown={(e) => { const k = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (k) { e.preventDefault(); D.seek(side, D.at(side) + k); } }}
    draw={(x, w, h) => { const d = S[side]; if (!d.dur) return; const p = D.at(side) / d.dur * w, on = d.parts.filter((q) => q.on), n = d.dur * D.FPS; for (let i = 0; i < w; i += 3) { const k = Math.floor(i / w * n); let v = 0; for (const q of on) { let m = 0; for (let z = 0; z < 3; z++) { const u = k + Math.floor(z * 3 / w * n / 3); m = Math.max(m, q.bands[1][u] || 0, (q.bands[0][u] || 0) * .8); } v += m * m; } const y = Math.max(2, Math.min(1, Math.sqrt(v) / 255 * d.trim * 1.1) * h * .92); x.fillStyle = i < p ? tint[0] : 'rgba(255,255,255,.26)'; x.fillRect(i, (h - y) / 2, 2, y); }
      const r = D.ringOf(side); if (r) { x.fillStyle = tint[0] + '44'; x.fillRect(r[0] / d.dur * w, 0, Math.max(2, (r[1] - r[0]) / d.dur * w), h); } d.cues.forEach((c, i) => { if (c != null) { x.fillStyle = PADS[i]; x.fillRect(c / d.dur * w - 1, 0, 2.5, h); } }); x.fillStyle = '#fff'; x.fillRect(p - 1, 0, 2, h); }} />;
}
function Platter({ side, d }) {
  const ref = useRef(null), tint = TINT[side]; useFrame(() => { if (ref.current) ref.current.style.transform = `rotate(${(D.at(side) * 200) % 360}deg)`; }, [side]);
  const ang = (e) => { const r = e.currentTarget.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }; ang.sec = (g) => (g > 180 ? g - 360 : g < -180 ? g + 360 : g) / 200;
  return <div className={'dj-platter' + (d.on ? ' is-live' : '')} style={{ '--t': tint[0] }} aria-label={'Disco del plato ' + side} role="img" {...useHand(side, ang)}>
    <Canvas still className="dj-ring" draw={(x, w) => { const R = w / 2, e = S[side], p = e.dur ? D.at(side) / e.dur : 0, up = -Math.PI / 2; x.translate(R, R); x.lineWidth = 5; x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(0, 0, R - 5, 0, 7); x.stroke(); if (p > 0) { x.strokeStyle = tint[0]; x.beginPath(); x.arc(0, 0, R - 5, up, up + p * Math.PI * 2); x.stroke(); } e.cues.forEach((c, i) => { if (c == null) return; const a = up + c / e.dur * Math.PI * 2; x.fillStyle = PADS[i]; x.beginPath(); x.arc(Math.cos(a) * (R - 5), Math.sin(a) * (R - 5), 4.5, 0, 7); x.fill(); }); }} />
    <div className="dj-lp l-keep" ref={ref}>{d.song && <Cover x={d.song} />}<i /></div><div className="dj-shine" />
    {d.status !== 'listo' && <div className="dj-say" role="status">{d.status === 'vacio' ? 'Pon una canción en el plato ' + side : d.say}{d.status === 'cargando' && <em />}</div>}</div>;
}
// Borrar un punto: dejarlo oprimido, o clic derecho.
function Pad({ side, n, t }) {
  const hold = useRef(0), long = useRef(false), off = () => clearTimeout(hold.current), c = t == null;
  return <button type="button" className={'dj-pad' + (c ? ' is-empty' : '')} data-ctl={side + '.pad.' + n} style={{ '--p': PADS[n] }} data-tip={c ? 'Marcar aquí un punto' : 'Saltar. Oprimido: borrarlo'} aria-label={c ? 'Marcar el punto ' + (n + 1) : 'Saltar al punto ' + (n + 1) + ', en ' + clock(t)} onContextMenu={(e) => { e.preventDefault(); off(); if (!c) D.unpad(side, n); }}
    onPointerDown={() => { long.current = false; if (!c) hold.current = setTimeout(() => { long.current = true; D.unpad(side, n); }, 700); }} onPointerUp={off} onPointerLeave={off} onClick={() => { if (long.current) { long.current = false; return; } D.pad(side, n); }}>{c ? '+' : clock(t)}</button>;
}
// Cuando el pulso quedó mal contado, aquí se corrige.
function Pulse({ side, shut }) {
  const d = S[side], box = useRef(null), [taps, setTaps] = useState(0); useEffect(() => { const out = (e) => { if (!box.current?.contains(e.target) && !e.target.closest?.('.dj-tempo')) shut(); }; document.addEventListener('pointerdown', out, true); return () => document.removeEventListener('pointerdown', out, true); }, []);
  return <div className="dj-pop" ref={box} role="dialog" aria-label={'Tempo y pulso del plato ' + side}><strong>Tempo y pulso</strong><p>Las rayas blancas de la onda deben caer en los golpes, y la más larga en el uno.</p>
    <div><button type="button" onClick={() => D.grid(side, '/2')}>La mitad</button><button type="button" onClick={() => D.grid(side, 'x2')}>El doble</button><button type="button" onClick={() => setTaps(D.tap(side))}>{taps > 0 && taps < 4 ? 'Sigue: ' + taps : 'Marcarlo a mano'}</button></div>
    <div><button type="button" aria-label="Correr las rayas a la izquierda" onClick={() => D.grid(side, 'antes')}>‹ Correr</button><button type="button" onClick={() => D.grid(side, 'uno')}>El uno va aquí</button><button type="button" aria-label="Correr las rayas a la derecha" onClick={() => D.grid(side, 'despues')}>Correr ›</button></div>
    <label><input type="checkbox" checked={d.hold} onChange={() => D.holdKey(side)} /><span>Cambiar el tempo sin cambiar la clave</span></label></div>;
}
const LETTERS = { A: ['Q', 'W', 'E'], B: ['P', 'O', 'I'] };
function Deck({ side }) {
  useDesk(); const d = S[side], o = S[side === 'A' ? 'B' : 'A'], tint = TINT[side], [, tick] = useState(0), [pulse, setPulse] = useState(false), [over, setOver] = useState(false), ready = d.status === 'listo', L = LETTERS[side]; useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 250); return () => clearInterval(i); }, []); useEffect(() => { if (!ready) setPulse(false); }, [ready]);
  const k = d.song && keyOf(d.song), moved = d.hold ? 0 : Math.round(12 * Math.log2(1 + d.pct / 100)), wide = Math.abs(d.pct) <= 8.05 ? 8 : Math.abs(d.pct) <= 16 ? 16 : 50;
  return <section className={'dj-deck is-' + side + (over ? ' is-over' : '')} style={{ '--t': tint[0] }} aria-label={'Plato ' + side} onDragOver={(e) => { if ([...e.dataTransfer.types].includes('text/s936')) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }} onDrop={(e) => { const [kind, id] = e.dataTransfer.getData('text/s936').split('|'); setOver(false); if (!id) return; e.preventDefault(); e.stopPropagation(); D.load(side, see(kind, M.find(kind, id))); }}>
    <div className="dj-head"><b className="dj-tag">{side}</b><div className="dj-name"><strong>{d.song ? d.song.title : 'Plato ' + side}</strong><span>{!d.song ? 'Vacío' : ready ? [d.song.sub, 'faltan ' + clock(d.dur - D.at(side))].filter(Boolean).join(' · ') : d.say}</span></div>
      <button type="button" className="dj-num dj-tempo" disabled={!ready || !d.grid} aria-expanded={pulse} data-tip="Tempo y pulso" onClick={() => setPulse(!pulse)}><b>{d.grid ? num(D.bpmOf(side)) : '—'}</b><span>{!d.grid ? 'Tempo' : d.grid.weak ? 'Revisa el pulso' : 'Tempo ' + (Math.abs(d.pct) > .04 ? (d.pct > 0 ? '+' : '−') + num(Math.abs(d.pct)) + ' %' : 'original')}</span></button><div className="dj-num is-key"><b>{k ? keyName(k, moved) : '—'}</b><span>Clave</span></div></div>
    {pulse && <Pulse side={side} shut={() => setPulse(false)} />}<Whole side={side} />
    <div className="dj-mid"><div className="dj-pitch"><span>+{wide}</span><Fader id={side + '.tempo'} label={'Tempo del plato ' + side} v={d.pct} min={-wide} max={wide} step={.1} home={0} text={num(d.pct) + ' por ciento'} set={(v) => D.tempo(side, Math.abs(v) < .12 ? 0 : v)} /><span>−{wide}</span></div><Platter side={side} d={d} />
      <div className="dj-ctl"><div className="dj-keys"><button type="button" className="dj-cue" data-ctl={side + '.cue'} disabled={!ready} data-tip={(d.on ? 'Volver al punto de salida' : 'Marcar aquí la salida') + ' · tecla ' + L[1]} aria-label={(d.on ? 'Volver al punto de salida' : 'Marcar aquí la salida') + ', plato ' + side} onClick={() => D.cue(side)}>CUE</button><Key icon={d.on ? 'pausa' : 'play'} on={d.on} disabled={!ready} data-ctl={side + '.play'} label={(d.on ? 'Pausar' : 'Tocar') + ' el plato ' + side + ' · tecla ' + L[0]} size={74} onClick={() => D.toggle(side)} /></div>
        <button type="button" className={'dj-sync' + (d.sync ? ' is-on' : '')} data-ctl={side + '.sync'} disabled={!ready || !d.grid || !o.grid} aria-pressed={d.sync} data-tip={'Que vaya junto con el otro plato · tecla ' + L[2]} onClick={() => D.sync(side)}>{d.sync ? 'Tempo igualado' : 'Igualar tempo'}</button>
        <div className="dj-grp"><span>Repetir compases</span><div>{[1, 2, 4, 8].map((n) => <button type="button" key={n} data-ctl={side + '.loop.' + n} disabled={!ready || !d.grid} className={d.loop === n ? 'is-on' : ''} aria-pressed={d.loop === n} aria-label={'Repetir ' + n + (n === 1 ? ' compás' : ' compases')} onClick={() => D.loop(side, n)}>{n}</button>)}</div></div>
        <fieldset className="dj-grp" disabled={!ready}><span>Puntos para saltar</span><div>{d.cues.map((t, i) => <Pad key={i} side={side} n={i} t={t} />)}</div></fieldset></div></div>
    <div className="dj-stems">{d.parts.length > 1 ? d.parts.map((p) => <button type="button" key={p.id} data-ctl={side + '.part.' + p.id} className={p.on ? 'is-on' : ''} aria-pressed={p.on} onClick={() => D.part(side, p.id)}><Art id={D.PARTS[p.id][1]} /><span>{D.PARTS[p.id][0]}</span></button>) : <p>{d.status !== 'listo' ? 'Con un karaoke, aquí se apaga y se prende cada instrumento.' : 'Esta canción viene en una sola pista. Con sus canales separados aquí salen la voz, la batería y los demás.'}</p>}</div>
  </section>;
}
const Vu = ({ side, tint }) => <Canvas className="dj-vu" draw={(x, w, h) => { const l = D.level(side), n = 18, p = l > 0 ? Math.max(0, 1 + 20 * Math.log10(l) / 42) : 0; for (let i = 0; i < n; i++) { x.fillStyle = i / n < p ? (i > 16 ? '#ff5148' : i > 13 ? '#ffc24b' : tint) : 'rgba(255,255,255,.09)'; x.fillRect(0, h - (i + 1) * h / n + 1, w, h / n - 2); } }} />;
function Mixer() {
  useDesk(); return <section className="dj-mixer" aria-label="Mezclador"><div className="dj-chans">{SIDES.map((s) => <div key={s} className={'dj-chan is-' + s} role="group" aria-label={'Canal ' + s}>{[['alto', 'Agudos'], ['medio', 'Medios'], ['grave', 'Graves'], ['filtro', 'Filtro']].map(([k, t]) => <Knob key={k} id={s + '.' + k} label={t} tint={TINT[s][0]} v={S[s][k]} set={(v) => D.knob(s, k, v)} />)}<div className="dj-fad"><Vu side={s} tint={TINT[s][0]} /><Fader id={s + '.vol'} label={'Volumen del plato ' + s} v={S[s].vol} set={(v) => D.knob(s, 'vol', v)} /></div><b>{s}</b></div>)}</div><Cross /></section>;
}
const Cross = () => <div className="dj-cross"><span>A</span><Fader flat id="cross" label="Pasar del plato A al B" v={S.cross} home={50} set={D.cross} text={S.cross < 48 ? 'Más A' : S.cross > 52 ? 'Más B' : 'Los dos'} /><span>B</span></div>;

const plain = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// La lista no se vuelve a dibujar con cada perilla: solo cuando cambia algo suyo.
const Songs = memo(function Songs({ q, onA, onB, tempo, mk }) {
  const all = [...M.store.compositions.map((i) => see('compositions', i)), ...M.store.audios.filter((a) => !a.made).map((i) => see('audios', i)), ...(M.karaokes || []).map((i) => see('karaokes', i))].filter((x) => !q || plain(x.title + ' ' + x.sub).includes(plain(q))).sort((a, b) => b.when - a.when);
  const lead = mk && { bpm: tempo, key: mk.key }; const rows = all.map((x) => { const bpm = Math.round(D.known(x.id)?.bpm || x.bpm || 0), key = keyOf(x); return { x, bpm, key, ok: !!lead && x.id !== mk.id && goes({ bpm, key }, lead) }; });
  if (!rows.length) return <div className="dj-none"><p>{q ? 'Nada con ese nombre.' : 'Aquí salen tus canciones, tus audios y tus karaokes.'}</p>{!q && <Btn main n="mas" onClick={() => M.ask({ type: 'add', way: 'mp3' })}>Traer un MP3</Btn>}</div>;
  return <div className="dj-list" role="list">{rows.map(({ x, bpm, key, ok }) => { const can = x.kind === 'karaokes' || !!x.audio; return <div key={x.kind + x.id} role="listitem" className="dj-it" data-id={x.id} draggable={can} onDragStart={(e) => e.dataTransfer.setData('text/s936', x.kind + '|' + x.id)}><Cover x={x} /><div className="dj-t"><strong>{x.title}</strong><span>{[x.sub, x.kind === 'karaokes' && x.item.stems.length > 1 ? x.item.stems.length + ' canales' : ''].filter(Boolean).join(' · ')}</span></div>{ok && <em data-tip="Tempo y clave parecidos a lo que suena">Pega</em>}<span className="is-bpm">{bpm || '—'}</span><span className="is-key">{key ? keyName(key, 0) : '—'}</span><span className="is-dur">{x.dur ? clock(x.dur) : ''}</span>
    {can ? <><button type="button" className="is-a" aria-label={'Poner ' + x.title + ' en el plato A'} onClick={() => D.load('A', x)}>A</button><button type="button" className="is-b" aria-label={'Poner ' + x.title + ' en el plato B'} onClick={() => D.load('B', x)}>B</button></> : <button type="button" className="is-make" aria-label={'Ponerle audio a ' + x.title} onClick={() => M.ask({ type: 'sound', id: x.id })}>Ponerle audio</button>}</div>; })}</div>;
}, (a, b) => a.q === b.q && a.v === b.v && a.tempo === b.tempo && a.mk?.id === b.mk?.id);
function Beats() {
  const G = window.Studio936Ritmos.GENRES, now = S.beat, g = now && G.find((x) => x.id === now.id);
  return <div className="dj-beats"><div className="dj-genres">{G.map((b, i) => <button type="button" key={b.id} className={now?.id === b.id ? 'is-on' : ''} aria-pressed={now?.id === b.id} style={{ '--p': `hsl(${(i * 23 + 170) % 360} 75% 62%)` }} onClick={() => (now?.id === b.id ? D.beat(now.id, now.variant) : D.beat(b.id))}>{b.name}</button>)}</div>
    <div className="dj-beatrow">{g ? <div className="l-seg0">{g.variants.map((v) => <button type="button" key={v} className={now.variant === v ? 'is-on' : ''} aria-pressed={now.variant === v} onClick={() => now.variant !== v && D.beat(g.id, v)}>{v}</button>)}</div> : <p>Toca uno: entra a tiempo con lo que suena.</p>}<span>Volumen</span><Fader flat id="beatvol" label="Volumen del ritmo" v={S.beatVol} set={D.beatVol} /></div></div>;
}
function Bin({ v }) {
  useDesk(); const [tab, setTab] = useState('songs'), [q, setQ] = useState(''), L = SIDES.find((s) => S[s].on) || SIDES.find((s) => S[s].grid), d = L && S[L];
  return <section className="dj-bin" aria-label="Tu música"><div className="dj-tabs"><button type="button" aria-pressed={tab === 'songs'} className={tab === 'songs' ? 'is-on' : ''} onClick={() => setTab('songs')}>Canciones</button><button type="button" aria-pressed={tab === 'beats'} className={tab === 'beats' ? 'is-on' : ''} onClick={() => setTab('beats')}>Ritmos{S.beat ? ' · ' + S.beat.name : ''}</button>{tab === 'songs' && <><label className="l-find"><Ico n="buscar" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar en tu Librería" /></label><button type="button" className="dj-plus" data-tip="Traer un MP3" aria-label="Traer un MP3" onClick={() => M.ask({ type: 'add', way: 'mp3' })}><Ico n="mas" /></button></>}</div>
    {tab === 'songs' ? <Songs q={q} v={v + Object.values(S).map((x) => x?.status || '').join('')} tempo={d?.grid ? Math.round(D.bpmOf(L)) : 0} mk={d?.grid ? { id: d.song.id, key: keyOf(d.song) } : null} /> : <Beats />}</section>;
}
function Touch() {
  useDesk(); const held = useRef(false), where = (e) => { const r = e.currentTarget.getBoundingClientRect(), c = (v) => Math.max(0, Math.min(100, v)); return [c((e.clientX - r.left) / r.width * 100), c((e.clientY - r.top) / r.height * 100)]; }, [up, side] = D.FX[S.fx], end = () => { if (held.current) { held.current = false; D.touch.up(); } };
  const key = (e) => { const d = { ArrowRight: [5, 0], ArrowLeft: [-5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key], c = (v) => Math.max(0, Math.min(100, v)); if (d) { e.preventDefault(); D.touch.move(c(S.xy[0] + d[0]), c(S.xy[1] + d[1])); } };
  return <section className="dj-fx" aria-label="Efectos"><div className="dj-tabs">{Object.keys(D.FX).map((f) => <button type="button" key={f} className={S.fx === f ? 'is-on' : ''} aria-pressed={S.fx === f} onClick={() => D.setFx({ fx: f })}>{f}</button>)}</div>
    <div className={'dj-xy' + (S.fxOn ? ' is-on' : '')} role="application" tabIndex={0} aria-label={'Efecto ' + S.fx + ': toca y mueve'} onKeyDown={key} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); held.current = true; D.touch.down(...where(e)); }} onPointerMove={(e) => held.current && D.touch.move(...where(e))} onPointerUp={end} onPointerCancel={end}><div className="dj-dot" style={{ left: S.xy[0] + '%', top: S.xy[1] + '%' }} /><span className="is-up">{up}</span><span className="is-side">{side}</span>{!S.fxOn && <span className="is-tip">Toca y mueve</span>}</div>
    <div className="dj-to"><div className="l-seg0" role="group" aria-label="A qué se le pone">{['A', 'B', 'Todo'].map((t) => <button type="button" key={t} className={S.to === t ? 'is-on' : ''} aria-pressed={S.to === t} onClick={() => D.setFx({ to: t })}>{t === 'Todo' ? 'A todo' : 'Al ' + t}</button>)}</div><button type="button" className={'dj-stay' + (S.stay ? ' is-on' : '')} aria-pressed={S.stay} onClick={() => D.setFx({ stay: !S.stay })}>Dejar puesto</button></div></section>;
}
function Midi() {
  const [open, set] = useState(false), box = useRef(null), m = S.midi, n = m?.ports?.length || 0; useEffect(() => { if (!open || S.learn) return; const out = (e) => { if (!box.current?.contains(e.target)) set(false); }; document.addEventListener('pointerdown', out, true); return () => document.removeEventListener('pointerdown', out, true); }, [open, S.learn]);
  if (!navigator.requestMIDIAccess && matchMedia('(pointer:coarse)').matches) return null; // en el iPad los navegadores no reciben MIDI
  return <div className="dj-midi" ref={box}><button type="button" className="dj-chip" aria-expanded={open} aria-label={n ? 'MIDI: ' + m.ports.join(', ') : 'Conectar MIDI'} onClick={() => { set(!open); if (!m || !n) D.midi(); }}><b className={n ? 'is-on' : ''} /><span>{n ? m.ports[0] + (n > 1 ? ' y ' + (n - 1) + ' más' : '') : 'Conectar MIDI'}</span></button>
    {(open || S.learn) && <div className="dj-pop is-midi" role="dialog" aria-label="Controles MIDI"><strong>Teclado o controlador MIDI</strong>{!n ? <p>{m?.no || 'No veo ninguno. Conéctalo por USB y aparece aquí solo.'}</p> : <><p role="status">{S.learn ? (S.picked ? 'Ahora mueve o pulsa el de tu aparato.' : S.heard ? 'Listo, quedaron unidos. Toca otro de la pantalla.' : 'Toca en la pantalla el control que quieres mover desde tu aparato.') : 'Une las perillas y teclas de tu aparato con las de la consola.'}</p><div><button type="button" className={S.learn ? 'is-on' : ''} aria-pressed={S.learn} onClick={() => D.teach(!S.learn)}>{S.learn ? 'Terminar' : 'Unir controles'}</button>{D.learnedCount() > 0 && <button type="button" onClick={D.forget}>Olvidar los {D.learnedCount()}</button>}</div></>}</div>}</div>;
}
function Tape({ app }) {
  const [, tick] = useState(0); useEffect(() => { if (!S.rec) return; const i = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(i); }, [S.rec]); const can = S.rec || S.tape;
  const daw = async () => { const id = S.rec ? await D.record() : S.tape.id; if (id) { app.dj(null, true); M.audioToDaw(id); } };
  return <><button type="button" className="l-btn" disabled={!can || S.saving} data-tip={can ? 'Llevar la mezcla grabada a un canal del DAW' : 'Graba primero una mezcla'} aria-label="Mezcla al DAW" onClick={daw}><Ico n="daw" /><span>Mezcla al DAW</span></button><button type="button" className={'l-btn dj-rec' + (S.rec ? ' is-on' : '')} aria-pressed={!!S.rec} aria-label={S.rec ? 'Parar y guardar la mezcla' : 'Grabar mezcla'} data-tip={S.rec ? 'Parar y guardar en Audios' : 'Queda guardada en Audios'} disabled={S.saving} onClick={D.record}><b /><span>{S.saving ? 'Guardando' : S.rec ? 'Grabando ' + clock(D.recTime()) : 'Grabar mezcla'}</span></button></>;
}
const TABS = [['A', 'Plato A'], ['mezcla', 'Mezcla'], ['B', 'Plato B'], ['musica', 'Música'], ['efectos', 'Efectos']];
export function Console({ app }) {
  useDesk(); const [tab, setTab] = useState('musica'), root = useRef(null);
  useEffect(() => { M.hush(); M.studioQuiet(); D.midiIfAllowed(); return () => { D.leave(); }; }, []); useEffect(() => { D.loud(); }, [M.volume]); useEffect(() => { if (M.status === 'playing') M.hush(); }, [M.status]);
  useEffect(() => { if (S.A.status === 'cargando') setTab('A'); }, [S.A.status]); useEffect(() => { if (S.B.status === 'cargando') setTab('B'); }, [S.B.status]);
  // Mientras se unen controles, tocar uno lo escoge en vez de moverlo.
  useLayoutEffect(() => { const n = root.current, stop = (e) => { if (!S.learn) return; const c = e.target.closest?.('[data-ctl]'); if (!c) return; e.preventDefault(); e.stopPropagation(); if (e.type === 'pointerdown') D.pick(c.dataset.ctl); }; ['pointerdown', 'click'].forEach((t) => n.addEventListener(t, stop, true)); return () => ['pointerdown', 'click'].forEach((t) => n.removeEventListener(t, stop, true)); }, []);
  useLayoutEffect(() => { root.current.querySelectorAll('[data-ctl]').forEach((n) => { n.classList.toggle('is-picked', S.learn && n.dataset.ctl === S.picked); n.classList.toggle('is-tied', S.learn && D.learned(n.dataset.ctl)); }); });
  return <div className={'dj' + (S.learn ? ' is-learn' : '')} data-tab={tab} ref={root}><div className="dj-top"><button type="button" className="l-back" onClick={() => app.dj(null)}><Ico n="volver" />{app.fromStudio ? 'Volver · Estudio' : 'Volver · Librería'}</button><h1>Consola DJ</h1><i className="l-gap" /><Midi /><Volume /><Tape app={app} /></div>
    <div className="dj-strips"><Strip side="A" /><Strip side="B" /><i className="dj-needle" /></div>
    <div className="dj-pick" role="tablist">{TABS.map(([k, t]) => <button type="button" role="tab" key={k} aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{t}</button>)}</div>
    <div className="dj-desk"><Deck side="A" /><Mixer /><Deck side="B" /></div><div className="dj-low"><Bin v={M.version()} /><Touch /></div>
    <div className="dj-foot">{SIDES.map((s) => <Key key={s} icon={S[s].on ? 'pausa' : 'play'} on={S[s].on} disabled={S[s].status !== 'listo'} label={(S[s].on ? 'Pausar' : 'Tocar') + ' el plato ' + s} size={58} onClick={() => D.toggle(s)} />)}<Cross /></div></div>;
}
// Con el teclado del computador. Devuelve true si la tecla era de la consola.
export function deskKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return false; const k = e.key.toLowerCase(), i = '1234'.indexOf(k), j = '7890'.indexOf(k), d = { q: ['A', 'toggle'], w: ['A', 'cue'], e: ['A', 'sync'], p: ['B', 'toggle'], o: ['B', 'cue'], i: ['B', 'sync'] }[k];
  if (d) D[d[1]](d[0]); else if (i >= 0) D.pad('A', i); else if (j >= 0) D.pad('B', j); else if (k === ' ') { const s = SIDES.find((x) => S[x].on) || SIDES.find((x) => S[x].status === 'listo'); if (s) D.toggle(s); } else return false; return true;
}
export const busy = () => S.A.on || S.B.on || !!S.beat || !!S.rec, free = D.free, bring = (x) => D.load(D.freeSide(), x);
