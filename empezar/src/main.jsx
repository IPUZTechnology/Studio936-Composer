// «Empezar una canción»: la pregunta después del video y la mesa para escoger con qué ritmo arrancar. Lo que arma y guarda la canción está en js/empezar.js.
import { createRoot } from 'react-dom/client';
import { useEffect, useReducer, useRef, useState } from 'react';
import { diseno, portada } from '../../libreria/src/portadas.mjs';
import { STYLES } from '../../escoger/src/catalogo.mjs';
import { hear, hush } from '../../escoger/src/oir.js';
import { PLANTILLAS, acordes, compasDe, forma, mueve, nombreTono, proyecto, renglones, seVe, tempoDe, topeDe } from './plantillas.mjs';

const D = { play: 'M7 4l13 8-13 8z', pausa: 'M7 4v16M17 4v16', canta: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', ritmo: 'M12 9c5 0 8-1.300 8-3s-3-3-8-3-8 1.300-8 3 3 3 8 3zM4 6v11c0 1.700 3 3 8 3s8-1.300 8-3V6M8 9v10.500M16 9v10.500', blanco: 'M6 3h9l4 4v14H6zM15 3v4h4M12.500 11v6M9.500 14h6', flecha: 'M5 12h14M13 6l6 6-6 6', volver: 'M15 6l-6 6 6 6' };
const Ico = ({ n, f }) => <svg className={'ico' + (f ? ' lleno' : '')} viewBox="0 0 24 24" aria-hidden="true"><path d={D[n]} /></svg>;
const TODOS = STYLES.flatMap(([g, l]) => l.map(([id, n]) => ({ id, n, g })));
const DIBUJOS = Object.fromEntries(TODOS.map(({ id }) => [id, portada({ escena: PLANTILLAS[id].arte[0], colores: PLANTILLAS[id].arte[1], semilla: 7 })]));
const Arte = ({ id }) => <span className="arte s936vi-keep" dangerouslySetInnerHTML={{ __html: DIBUJOS[id] }} />;
const color = (k) => window.Studio936Secciones?.color(k) || '#8fb3ac';
const Forma = ({ f, chica }) => <span className={'forma' + (chica ? ' chica' : '')} aria-hidden={chica || undefined}>{f.map(([k, n, b], i) => <span key={i} style={{ '--c': color(k), flexGrow: b }}>{!chica && <><b>{n}</b><small>{b}</small></>}</span>)}</span>;
// Con el dedo o el ratón puesto, sigue sumando solo.
function Paso({ t, v, a, min, max }) {
  const r = useRef(0), go = useRef(a); go.current = a; const stop = () => { clearTimeout(r.current); r.current = 0; }, start = (d) => (e) => { if (e.button) return; go.current(d); const again = () => { go.current(d); r.current = setTimeout(again, 90); }; stop(); r.current = setTimeout(again, 450); };
  useEffect(() => { const out = ['pointerup', 'pointercancel', 'blur']; out.forEach((e) => addEventListener(e, stop)); return () => { stop(); out.forEach((e) => removeEventListener(e, stop)); }; }, []);
  const b = (d, n, s, off) => <button type="button" aria-label={n + ' ' + t.toLowerCase()} disabled={off} onPointerDown={start(d)} onClick={(e) => { if (!e.detail) a(d); }} onContextMenu={(e) => e.preventDefault()}>{s}</button>;
  return <div className="paso" role="group" aria-label={t}><span>{t}</span>{b(-1, 'Bajar', '−', min)}<b aria-live="polite">{v}</b>{b(1, 'Subir', '+', max)}</div>;
}
const hace = (t) => { const m = Math.floor((Date.now() - t) / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24), s = (n, x) => 'Hace ' + n + ' ' + x + (n === 1 ? '' : 's'); return !t ? '' : m < 2 ? 'Hace un momento' : m < 60 ? s(m, 'minuto') : h < 24 ? s(h, 'hora') : d === 1 ? 'Ayer' : d < 31 ? s(d, 'día') : 'El ' + new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }); };

function Entrada({ S, ir, go, busy, bad }) {
  const x = S.last(), cara = x?.item && (window.Studio936Library.motor.face(x.item.id)?.url || x.item.cover), [roto, romper] = useState(''), [ask, setAsk] = useState(S.asks());
  const puertas = [['ritmo', 'Con un ritmo', 'Escoge un estilo y arranca con la banda', () => ir('ritmo')], ['canta', 'Cantando', 'Canta la idea y el estudio la escribe', () => go(() => S.sing(proyecto))], ['blanco', 'En blanco', 'Una hoja limpia, a tu manera', () => go(() => S.blank(proyecto))]];
  return <div className="entrada"><img className="fondo" src="img/entrada/fin.jpg" alt="" /><div className="cab"><img src="img/entrada/logo.png" alt="Studio 9:36" /><button type="button" className="claro" onClick={S.leave}>{S.inLibrary() ? 'Volver a la Librería' : 'Entrar al estudio'}<Ico n="flecha" /></button></div>
    <div className="centro"><h1 tabIndex={-1}>¿Qué hacemos hoy?</h1>{bad && <p className="mal" role="alert">{bad}</p>}<div className="filas">
      {x && <button type="button" className="sigue" disabled={busy} onClick={() => go(() => S.resume(x))}>{cara && cara !== roto ? <span className="arte"><img src={cara} alt="" onError={() => romper(cara)} /></span> : <span className="arte s936vi-keep" dangerouslySetInnerHTML={{ __html: portada(diseno(x.item?.id, x.title, x.item?.art)) }} />}<span className="dice"><small>Sigue donde ibas</small><b>{x.title}</b>{x.parts.length > 0 && <Forma chica f={x.parts} />}<small>{x.item ? hace(x.item.updated) : 'Todavía no está en tu Librería'}</small></span><i className="redondo"><Ico n="play" f /></i></button>}
      <div className={'puertas' + (x ? '' : ' sola')}>{puertas.map(([k, n, d, f]) => <button type="button" key={k} disabled={busy} onClick={f}><i className="redondo"><Ico n={k} /></i><b>{n}</b><small>{d}</small></button>)}</div></div>
      <label className="siempre"><input type="checkbox" checked={ask} onChange={(e) => { setAsk(e.target.checked); S.setAsks(e.target.checked); }} />Preguntarme cada vez que entro</label></div></div>;
}

function Mesa({ S, volver, go, busy, bad, con }) {
  const [g, setG] = useState(''), [id, setId] = useState(PLANTILLAS[con] ? con : 'salsa'), [solo, setSolo] = useState(false), [semi, setSemi] = useState(0), [bpm, setBpm] = useState(0), [name, setName] = useState(''), [on, setOn] = useState([null]), [mute, setMute] = useState(''), wait = useRef(0), look = useRef(null);
  const p = PLANTILLAS[id], n = TODOS.find((x) => x.id === id).n, base = tempoDe(id), tempo = bpm || base;
  const sound = (x, o) => { setMute(''); if (S.quiet() === false) return setMute('Termina de grabar y después oyes los ritmos.'); const a = acordes(x, 'a', o.semi), b = acordes(x, p2(x), o.semi); hear('estilo', x, (...e) => setOn(e), setMute, { bpm: o.tempo, solo: o.solo, full: 4, chords: [...a.slice(0, 4), ...b.slice(0, 4)] }); };
  const p2 = (x) => (PLANTILLAS[x].b ? 'b' : 'a'), pick = (x) => { if (x === id) return; hush(); clearTimeout(wait.current); setId(x); setBpm(0); setSemi(0); };
  // Si está sonando y se cambia el tono, el tempo o lo que trae, vuelve a sonar con lo nuevo.
  const change = (o) => { const now = { semi, tempo, solo, ...o }; if (o.semi != null) setSemi(o.semi); if (o.tempo) setBpm(o.tempo); if (o.solo != null) setSolo(o.solo); if (on[0] === id || wait.current) { hush(); clearTimeout(wait.current); wait.current = setTimeout(() => { wait.current = 0; sound(id, now); }, 350); } };
  const listen = (x) => { clearTimeout(wait.current); wait.current = 0; if (on[0] === x) return hush(); const same = x === id; if (!same) pick(x); sound(x, same ? { semi, tempo, solo } : { semi: 0, tempo: tempoDe(x), solo }); };
  useEffect(() => () => { clearTimeout(wait.current); hush(); }, []);
  const start = () => { clearTimeout(wait.current); hush(); go(() => S.start(proyecto, { id, title: name.trim(), bpm: tempo, semi, solo })); };
  return <div className="mesa"><div className="cab"><button type="button" className="volver" onClick={volver}><Ico n="volver" />Volver</button><h1 tabIndex={-1}>Empezar con un ritmo</h1></div>
    <div className="cuerpo"><div className="centro"><div className="filtros" role="group" aria-label="Estilos">{['', ...STYLES.map((s) => s[0])].map((x) => <button type="button" key={x} aria-pressed={g === x} onClick={() => setG(x)}>{x || 'Todos'}</button>)}</div>
      <div className="ritmos">{TODOS.filter((x) => !g || x.g === g).map((x) => { const live = on[0] === x.id; return <div key={x.id} data-ritmo={x.id} className={'ritmo' + (x.id === id ? ' is-on' : '')}><button type="button" className="tapa" aria-pressed={x.id === id} onClick={() => pick(x.id)}><Arte id={x.id} /><b>{x.n}</b><small>{live && on[1] === 'carga' ? 'Cargando…' : (compasDe(x.id).n === 4 ? '' : compasDe(x.id).id + ' · ') + seVe(x.id, tempoDe(x.id)) + ' de tempo'}</small></button><button type="button" className={'oye' + (live ? ' is-live' : '')} aria-label={(live ? 'Parar ' : 'Oír ') + x.n} onClick={() => listen(x.id)}><Ico n={live ? 'pausa' : 'play'} f={!live} /></button></div>; })}</div></div>
      <div className="lado" role="group" aria-label={n}><div className="muestra" ref={look}><Arte id={id} /><div><h2>{n}</h2><p>{p.dice}</p></div></div>
        <div className="armada"><h3>Así viene armada</h3><Forma f={forma(id)} />{solo ? <p className="sin">Sin acordes: suenan la batería y la percusión, y los acordes los pones tú.</p> : renglones(id, semi).map(([t, l]) => <div className="renglon" key={t}><span>{t}</span><p>{l.map((c, i) => <b key={i}>{c}</b>)}</p></div>)}</div>
        <div className="modos dos" role="group" aria-label="Qué trae"><button type="button" aria-pressed={!solo} onClick={() => solo && change({ solo: false })}>Ritmo y acordes</button><button type="button" aria-pressed={solo} onClick={() => !solo && change({ solo: true })}>Solo el ritmo</button></div>
        <label className="campo"><span>Nombre</span><input type="text" maxLength={120} value={name} placeholder="Ponle nombre, o después" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !busy) start(); }} /></label>
        <Paso t="Tono" v={nombreTono(id, semi)} a={(d) => change({ semi: semi + d > 6 ? -5 : semi + d < -5 ? 6 : semi + d })} /><Paso t="Tempo" v={seVe(id, tempo)} min={tempo <= topeDe(id)[0]} max={tempo >= topeDe(id)[1]} a={(d) => { const t = mueve(id, tempo, d); if (t !== tempo) change({ tempo: t }); }} />
        <div className="pie"><button type="button" className="ajustar" onClick={() => look.current.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' })}><span><b>{n}</b> · {solo ? 'Solo ritmo' : nombreTono(id, semi)} · {seVe(id, tempo)}</span><u>Ajustar</u></button>{(bad || mute) && <p className="mal" role="alert">{bad || mute}</p>}<button type="button" className="empieza" disabled={busy} onClick={start}>{busy ? 'Armando la canción…' : 'Empezar la canción'}<Ico n="flecha" /></button><small className="nota">Queda en tus Composiciones desde ya. La canción que tenías abierta también se guarda.</small></div></div></div></div>;
}

function App({ S, ver }) {
  const [at, set] = useState(ver.split(':')[0]), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), [, wake] = useReducer((x) => x + 1, 0), box = useRef(null), live = useRef(true);
  useEffect(() => { live.current = true; const off = window.Studio936Library?.motor.subscribe(wake); return () => { live.current = false; off?.(); hush(); }; }, []);
  useEffect(() => { setBad(''); box.current.scrollTop = 0; box.current.querySelector('h1').focus({ preventScroll: true }); }, [at]);
  const go = async (f) => { if (busy) return; setBusy(true); setBad(''); try { await f(); } catch (e) { console.warn('[Empezar]', e); if (live.current) setBad(e.says || 'No pude abrir la canción. Prueba otra vez.'); } if (live.current) setBusy(false); };
  // Las teclas del estudio (espacio, flechas) no suenan por debajo, y Tab no se sale de aquí.
  const key = (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); if (busy) return; if (at === 'ritmo') set(''); else S.leave(); } if (e.key === 'Tab') { const l = [...box.current.querySelectorAll('button:not(:disabled),input')].filter((n) => n.offsetParent), a = l[0], z = l[l.length - 1], here = document.activeElement; if (e.shiftKey ? here === a || !l.includes(here) : here === z) { e.preventDefault(); (e.shiftKey ? z : a).focus(); } } };
  useEffect(() => { const n = box.current; n.addEventListener('keydown', key); return () => n.removeEventListener('keydown', key); });
  const x = { S, go, busy, bad }; return <div className="em" ref={box} role="dialog" aria-modal="true" aria-label="Empezar una canción">{at === 'ritmo' ? <Mesa {...x} con={ver.split(':')[1]} volver={() => set('')} /> : <Entrada {...x} ir={set} />}</div>;
}
let root = null, host = null;
window.Studio936EmpezarApp = { open(S, ver = '') { this.close(); host = document.createElement('div'); document.body.append(host); root = createRoot(host); root.render(<App S={S} ver={ver} />); }, close() { if (!root) return; const r = root, h = host; root = host = null; hush(); setTimeout(() => { r.unmount(); h.remove(); }); } };
