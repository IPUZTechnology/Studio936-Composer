// El reproductor en grande: la portada viva con su disco, la letra que corre, el volumen de cada instrumento y la canción por partes.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { M, KINDS, see, isNow, sings, clock, color, bath, useColors, useFrame, Cover, Sleeve, Ico, Btn, Key, Play, Wave, Clock, Canvas, Volume, Art, Screen } from './piezas.jsx';
import { menuOf } from './Libreria.jsx';
import { ROLES, plan } from '../../karaoke/src/archivos.mjs';

const clean = (t) => String(t || '').replace(/\[[^\]\n]{1,12}\]/g, '').split('\n').map((l) => l.trim());
// La letra de una composición, parte por parte. Si ya tiene su audio, cada parte sabe cuándo suena.
export function songText(x) {
  const p = x.item.project; if (x.kind !== 'compositions' || !p) return []; const L = p.lyrics || {}, arr = p.estructura?.parts?.length ? p.estructura.parts : p.arrangement || [], of = (...ks) => { for (const k of ks) if (typeof L[k] === 'string' && L[k].trim()) return clean(L[k]).filter(Boolean); return []; };
  const list = x.parts ? x.parts.map((s, i) => ({ label: s.label, key: s.key, at: s.at, dur: s.dur, lines: of(s.key, arr[i]?.section, String(s.key).replace(/[-_]\d+$/, '')) })) : arr.map((s) => ({ label: s.label || s.section, key: s.section, lines: of(s.section, s.id) }));
  return list.some((s) => s.lines.length) ? list : [];
}
// Palabra por palabra: la que va sonando se enciende y la frase se queda en el centro.
function Karaoke({ lines }) {
  const box = useRef(null), [p, set] = useState({ i: -1, w: -1 });
  useFrame(() => { const t = M.at() + .05; let i = -1; for (let k = 0; k < lines.length; k++) if (lines[k].words[0].a <= t + .35) i = k; else break; let w = -1; if (i >= 0) lines[i].words.forEach((x, k) => { if (x.a <= t) w = k; }); setIf(set, i, w); }, [lines]);
  useLayoutEffect(() => { const b = box.current, n = b.children[0].children[Math.max(0, p.i)]; if (n) b.children[0].style.transform = `translateY(${b.clientHeight * .4 - n.offsetTop - n.offsetHeight / 2}px)`; }, [p.i, lines]);
  return <div className="l-sing" ref={box}><div>{lines.map((l, i) => <p key={i} className={i === p.i ? 'is-now' : i < p.i ? 'is-past' : ''} onClick={() => M.seek(Math.max(0, l.words[0].a - .1))}>{l.words.map((w, k) => <span key={k} className={i < p.i || (i === p.i && k <= p.w) ? 'is-said' : ''}>{w.t} </span>)}</p>)}</div></div>;
}
const setIf = (set, i, w) => set((o) => (o.i === i && o.w === w ? o : { i, w }));
function usePart(parts) { const [i, set] = useState(-1); useFrame(() => { if (!parts || parts[0]?.at === undefined) return; const t = M.at(), k = parts.findIndex((s) => t >= s.at && t < s.at + s.dur); set((o) => (o === k ? o : k)); }, [parts]); return i; }
function Words({ list }) {
  const box = useRef(null), i = usePart(list); useEffect(() => { const n = box.current.children[i]; if (n) box.current.scrollTo({ top: n.offsetTop - 30, behavior: 'smooth' }); }, [i]);
  return <div className="l-words" ref={box}>{list.map((s, k) => <section key={k} className={i === k ? 'is-now' : ''}><h3 style={{ color: color(s.key) }}>{s.label}</h3>{s.lines.length ? s.lines.map((l, q) => <p key={q}>{l}</p>) : <p className="is-soft">Instrumental</p>}</section>)}</div>;
}
function Mix({ song }) {
  const p = plan(song.stems.map((s) => s.role)), all = [...p.use, ...(p.rest >= 0 ? [p.rest] : [])], mix = M.mixOf(song), open = all.filter((i) => !mix[i].off), solo = (i) => { const only = open.length === 1 && open[0] === i; all.forEach((k) => M.setMix(k, { off: only ? false : k !== i })); };
  return <div className="l-mix">{all.map((i) => { const s = song.stems[i], r = ROLES[s.role], name = i === p.rest ? 'Lo demás' : s.label || r[0], m = mix[i]; return <div key={i} className={m.off ? 'is-off' : ''}><button type="button" aria-pressed={!m.off} aria-label={(m.off ? 'Encender ' : 'Apagar ') + name} onClick={() => M.setMix(i, { off: !m.off })}><Art id={s.art || r[1] || 'voz'} /><span>{name}</span></button><input type="range" min="0" max="1.4" step="any" value={m.off ? 0 : m.v} style={{ '--v': (m.off ? 0 : m.v / 1.4 * 100) + '%' }} aria-label={'Volumen de ' + name} onChange={(e) => M.setMix(i, { v: +e.target.value, off: false })} />{all.length > 1 && <button type="button" className="l-solo" aria-pressed={open.length === 1 && open[0] === i} aria-label={'Solo ' + name} onClick={() => solo(i)}>Solo</button>}</div>; })}</div>;
}
function Next({ app }) {
  const q = M.queue; return q.length ? <div className="l-next">{q.map((n) => { const it = M.find(n.kind, n.id); if (!it) return null; const x = see(n.kind, it); return <div key={n.kind + n.id}><Cover x={x} /><button type="button" className="l-name" onClick={() => { M.enqueue(n.kind, n.id); M.play(n.kind, n.id); }}><strong>{x.title}</strong><span>{x.sub || KINDS[x.kind][1]}</span></button><button type="button" className="l-dots" aria-label={'Quitar de la cola: ' + x.title} onClick={() => M.enqueue(n.kind, n.id)}><Ico n="cerrar" /></button></div>; })}</div> : <p className="l-none">La cola está vacía. En los tres puntos de cualquier canción está «Que suene después».</p>;
}
// El halo de luz alrededor de la portada, con las frecuencias que de verdad están sonando.
const halo = (k) => (q, w, h, n) => {
  const l = M.levels(), on = sings(), R = Math.min(w, h) / 2, N = 120, r = R * .8; q.translate(w / 2, h / 2);
  for (let i = 0; i < N; i++) { const m = Math.abs(i - N / 2) / (N / 2), b = l.bins ? l.bins[Math.min(l.bins.length - 1, Math.round(2 + (m ** 1.9) * 260))] / 255 : 0, v = l.real || !on ? b * b * 1.15 : .16 + .1 * Math.sin(n / 900 + i * .21), a = i / N * Math.PI * 2 + Math.PI / 2; q.save(); q.rotate(a); q.globalAlpha = .28 + .72 * Math.min(1, v * 1.6); q.fillStyle = m < .5 ? k[2] : k[3]; q.beginPath(); q.roundRect(r, -2, 4 + v * R * .22, 4, 2); q.fill(); q.restore(); }
};
function Back({ x }) {
  const p = x.item.project || {}, parts = x.parts || p.estructura?.parts || p.arrangement || [];
  return <div className="l-credits"><strong>{x.title}</strong><em>{x.sub}</em>{x.kind === 'karaokes' && <p>{x.item.stems.map((s) => s.label || ROLES[s.role][0]).join(', ')}</p>}{parts.length > 0 && <ol>{parts.slice(0, 16).map((s, i) => <li key={i}><span>{s.label || s.section}</span><b>{s.dur ? clock(s.dur) : s.bars ? s.bars + ' compases' : ''}</b></li>)}</ol>}<small>{[x.album?.name, x.item.genre, x.when && new Date(x.when).getFullYear(), 'Hecho en 9:36 Studio'].filter(Boolean).join(' · ')}</small></div>;
}
export function Player({ app }) { return M.now ? <PlayerOf key={M.now.kind + M.now.id} x={see(M.now.kind, M.find(M.now.kind, M.now.id) || {})} app={app} /> : null; }
function PlayerOf({ x, app }) {
  const k = useColors(x), words = x.kind === 'karaokes' ? x.item.lines || [] : [], text = songText(x), video = x.kind === 'youtube', live = x.kind === 'radio', tabs = [(words.length || text.length) && ['letra', 'Letra'], x.kind === 'karaokes' && x.item.stems.length > 1 && ['mezcla', 'Instrumentos'], ['cola', 'Sigue' + (M.queue.length ? ' · ' + M.queue.length : '')]].filter(Boolean), [pick, setPick] = useState(tabs[0][0]), tab = tabs.some((t) => t[0] === pick) ? pick : tabs[0][0], [flip, setFlip] = useState(false), acts = menuOf(x, app).filter((m) => ['kara', 'daw', 'dj', 'paleta', 'esc'].includes(m[0])), part = usePart(x.parts), old = x.kind === 'compositions' && M.soundOld(x.item);
  return <div className={'l-player' + (sings() ? ' is-on' : '')} style={bath(k)} data-kind={x.kind}><div className="l-wash" />
    <div className="l-top"><button type="button" className="l-back" onClick={() => app.big(false)}><Ico n="volver" />Volver · Librería</button><i className="l-gap" /><div className="l-go">{acts.map(([n, t, f]) => <Btn key={n} n={n} data-tip={app.tight ? t : undefined} aria-label={t} onClick={f}>{t}</Btn>)}</div></div>
    <div className="l-scene">{video ? <Screen x={x} className="is-big" /> : <div className="l-round"><Canvas className="l-halo" draw={halo(k)} /><Sleeve x={x} live arm={!live} flip={flip} back={live ? null : <Back x={x} />} /></div>}
      <div className="l-info"><h1>{x.title}</h1><p className="l-meta">{x.sub}</p>
        <p className="l-facts">{x.key && <span>Clave <b>{x.key}</b></span>}{x.bpm > 0 && <span>Tempo <b>{x.bpm}</b></span>}{x.album && <span>Álbum <b>{x.album.name}</b></span>}{!live && !video && <button type="button" className="l-link" onClick={() => setFlip(!flip)}><Ico n="voltear" />{flip ? 'Ver la portada' : 'Ver los créditos'}</button>}</p>
        {old && <p className="l-old">Cambiaste la canción después de hacer este audio. <button type="button" className="l-link" onClick={() => M.makeSound(x.id)}>Hacerlo de nuevo</button></p>}{M.why && <p className="l-old" role="alert">{M.why}</p>}
        {tabs.length > 1 && <div className="l-tabs" role="tablist">{tabs.map(([n, t]) => <button type="button" key={n} role="tab" aria-selected={tab === n} className={tab === n ? 'is-on' : ''} onClick={() => setPick(n)}>{t}</button>)}</div>}
        {tab === 'letra' ? (words.length ? <Karaoke lines={words} /> : <Words list={text} />) : tab === 'mezcla' ? <Mix song={x.item} /> : (tabs.length > 1 || M.queue.length > 0) && <Next app={app} />}</div></div>
    <div className="l-foot">{x.parts && x.parts.length > 1 && <div className="l-parts is-named">{x.parts.map((s, i) => <button type="button" key={i} className={part === i ? 'is-now' : ''} style={{ flexGrow: s.dur, '--p': color(s.key) }} onClick={() => M.seek(s.at + .02)}>{s.label}</button>)}</div>}
      {live ? <div className="l-line is-live"><b />{M.status === 'loading' ? 'Conectando…' : 'En vivo'}</div> : <div className="l-line"><Clock /><Wave wave={M.waveOf(x.kind, x.id)} tint={k[2]} /><Clock total /></div>}
      <div className="l-deck"><span className="l-side0" /><div className="l-keys"><Key icon="inicio" label="Anterior" size={52} onClick={() => M.step(-1)} />{!live && <Key icon="atras" label="10 segundos atrás" size={52} onClick={() => M.seek(M.at() - 10)} />}<Play size={74} />{!live && <Key icon="sigue" label="10 segundos adelante" size={52} onClick={() => M.seek(M.at() + 10)} />}<Key icon="fin" label="Siguiente" size={52} onClick={() => M.step(1)} />{!live && <Key icon="otra" on={M.again} label="Repetir" size={52} onClick={() => M.setAgain(!M.again)} />}</div><Volume /></div></div>
  </div>;
}

// Chico, sobre el estudio: sigue sonando mientras se trabaja. Su sitio es debajo de la barra del tempo, del mismo ancho.
// Se arrastra a donde se quiera y, si se suelta cerca de su sitio, vuelve a quedar en él. Un video no cabe ahí: flota.
const HIGH = 46, home = () => document.querySelector('.tempo-zone');
export function Mini() {
  const ref = useRef(null), drag = useRef(null), [free, setFree] = useState(() => { try { return JSON.parse(localStorage.getItem('s936_library_mini_v2') || 'null'); } catch (_) { return null; } }), [spot, setSpot] = useState(null);
  const x = M.now && see(M.now.kind, M.find(M.now.kind, M.now.id) || {}), video = x?.kind === 'youtube', dock = !!x && !video && !free;
  useLayoutEffect(() => {
    const t = home(), head = t?.closest('header'); if (!x || video || !head) { setSpot(null); return; }
    // En pantallas angostas debajo del tempo no hay espacio: la barra de arriba se lo hace, para no tapar los canales.
    const look = () => { const z = t.getBoundingClientRect(), pad = parseFloat(head.style.paddingBottom) || 0, room = head.getBoundingClientRect().bottom - pad - z.bottom; const need = dock && room < HIGH + 14 ? HIGH + 14 : 0; if (need !== pad) head.style.setProperty('padding-bottom', need ? need + 'px' : '', need ? 'important' : ''); setSpot((o) => { const n = { left: z.left, top: z.bottom + 7, width: z.width }; return o && o.left === n.left && o.top === n.top && o.width === n.width ? o : n; }); };
    look(); const w = new ResizeObserver(look); w.observe(head); w.observe(t); addEventListener('resize', look); addEventListener('scroll', look, true);
    return () => { w.disconnect(); removeEventListener('resize', look); removeEventListener('scroll', look, true); head.style.removeProperty('padding-bottom'); };
  }, [!!x, video, dock]);
  if (!x) return null; const keep = (p) => { const r = ref.current; return { x: Math.max(6, Math.min(innerWidth - r.offsetWidth - 6, p.x)), y: Math.max(6, Math.min(innerHeight - r.offsetHeight - 6, p.y)) }; };
  const near = (p) => !video && spot && Math.abs(p.x - spot.left) < 60 && Math.abs(p.y - spot.top) < 40, save = (p) => { setFree(p); try { if (p) localStorage.setItem('s936_library_mini_v2', JSON.stringify(p)); else localStorage.removeItem('s936_library_mini_v2'); } catch (_) {} };
  const style = free ? { left: Math.max(6, Math.min(free.x, innerWidth - 200)), top: Math.max(6, Math.min(free.y, innerHeight - 60)), width: video ? undefined : spot?.width } : dock && spot ? spot : { right: 20, bottom: 72 };
  return <MiniOf {...{ x, video, style, refs: ref }} down={(e) => { if (e.target.closest('button,input,canvas')) return; const r = ref.current.getBoundingClientRect(); drag.current = { x: e.clientX - r.left, y: e.clientY - r.top, a: e.clientX, b: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
    move={(e) => { const d = drag.current; if (!d || (!d.go && Math.hypot(e.clientX - d.a, e.clientY - d.b) < 5)) return; d.go = true; setFree(keep({ x: e.clientX - d.x, y: e.clientY - d.y })); }} up={() => { const d = drag.current; drag.current = null; if (d?.go) save(free && near(free) ? null : free); }} />;
}
function MiniOf({ x, video, style, refs, down, move, up }) {
  const k = useColors(x), bar = useRef(null), back = () => window.Studio936Library.open(), live = x.kind === 'radio';
  useFrame(() => { if (bar.current) bar.current.style.scale = (M.dur() ? Math.min(1, M.at() / M.dur()) : 0) + ' 1'; }, []);
  const name = <strong data-tip={x.title}>{x.title}</strong>, tools = <>{video && <button type="button" className="l-dots" aria-label="Volver a la Librería" data-tip="Volver a la Librería" onClick={back}><Ico n="abrir" /></button>}<button type="button" className="l-dots" aria-label="Quitar la música" data-tip="Quitar la música" onClick={() => window.Studio936Library.close()}><Ico n="cerrar" /></button></>;
  const keys = <><Key icon="inicio" label="Anterior" size={30} onClick={() => M.step(-1)} /><Play size={36} /><Key icon="fin" label="Siguiente" size={30} onClick={() => M.step(1)} /></>;
  return <div ref={refs} className={'l-mini' + (video ? ' is-video' : '')} style={{ ...bath(k), ...style }} role="region" aria-label="Sonando" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><div className="l-wash" />
    {video ? <><Screen x={x} /><div className="l-mrow">{name}{keys}{tools}</div></> : <><button type="button" className="l-mart" aria-label="Volver a la Librería" data-tip="Volver a la Librería" onClick={back}><Cover x={x} /></button>{live && <i className="l-mlive" role="img" aria-label="En vivo" data-tip="En vivo" />}{name}<div className="l-mkeys">{keys}</div>{tools}{!live && <span className="l-mgo" ref={bar} />}</>}</div>;
}
