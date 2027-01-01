// Las sesiones largas de DJ en la aplicación de Windows y Mac: lo que se ve al grabar, al parar y en la Librería. Por detrás, sesiones.js.
import { useEffect, useRef, useState } from 'react';
import { M, see, Cover, Ico, Btn, Canvas, many, isNow, sings } from './piezas.jsx';
import * as Z from './sesiones.js';
const { T, size, long } = Z;

// La noche completa en una sola onda.
export function Night({ id, tint = '#26e8e0' }) {
  useEffect(() => { M.measure(id); }, [id]); const w = M.waveOf('audios', id);
  return <Canvas still className="ss-night" role="img" aria-label="La sesión completa" draw={(q, W, H) => { q.fillStyle = tint; for (let i = 0; i < W; i += 4) { const v = w ? w[Math.min(w.length - 1, Math.floor(i / W * w.length))] : 0, h = Math.max(3, v * H * .94); q.globalAlpha = w ? .5 + v * .5 : .3; q.beginPath(); q.roundRect(i, (H - h) / 2, 2.4, h, 1.2); q.fill(); } }} />;
}
// Arriba en la Consola, mientras graba.
export function Saving({ sec }) {
  useEffect(() => { const i = setInterval(Z.look, 20000); return () => clearInterval(i); }, []); const free = T.place?.libre, low = free != null && free < Z.weigh(900);
  return <span className={'ss-safe' + (low ? ' is-low' : '')} role="status"><Ico n="disco" /><span><strong>{low ? 'Queda poco disco' : 'Guardando en tu disco'}</strong><small>{size(Z.weigh(sec))}{free != null && ' · caben ' + Z.left(free) + ' más'}</small></span></span>;
}

const room = () => { const s = window.Studio936Respaldo?.state.space; return M.cloud().user && s ? { used: s.used, top: s.top, left: Math.max(0, s.top - s.used) } : null; };
// Al parar ya está guardada. Falta decir si sube algo. Cerrar sin escoger la deja solo en el computador.
export function Stopped() {
  const f = T.fresh, a = f && M.find('audios', f.id), ref = useRef(null), [name, setName] = useState(a?.title || ''), [to, set] = useState('aqui'), [busy, setBusy] = useState(false); useEffect(() => { ref.current?.focus(); }, []); if (!a) return null;
  const c = room(), full = a.disk.size, lite = Z.light(a.dur), user = M.cloud().user, can = { aqui: '', liviana: !user ? 'Entra a tu cuenta para subirla.' : c && lite > c.left ? 'No cabe: te quedan ' + size(c.left) + '.' : '', nube: !user ? 'Entra a tu cuenta para subirla.' : c && full > c.left ? 'No cabe: te quedan ' + size(c.left) + '.' : '' }, more = { aqui: 0, liviana: lite, nube: full }[to];
  const shut = () => { T.fresh = null; M.bump(); }, done = async () => { setBusy(true); const t = name.trim(); if (t && t !== a.title) await M.change('audios', a.id, { title: t }); await Z.send(a, to); shut(); };
  const ways = [['aqui', 'Solo en este computador', 'equipo', 'No gasta tu nube. Es la única copia.'], ['liviana', 'También una copia liviana', 'nube', 'MP3 de ' + size(lite) + ' en la nube. La original se queda aquí.'], ...(window.Studio936Respaldo?.choose ? [['nube', 'También la original', 'sube', size(full) + ' en la nube, con toda su calidad.']] : [])];
  return <div className="l-veil"><section ref={ref} tabIndex={-1} className="l-box is-wide ss-box" role="dialog" aria-modal="true" aria-label="Tu sesión ya está guardada" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') shut(); }}><div className="l-head"><h2>Tu sesión ya está guardada</h2><button type="button" className="l-dots" aria-label="Cerrar" onClick={shut}><Ico n="cerrar" /></button></div>
    {f.say && <p className="ss-say0" role="alert">{f.say}</p>}
    <div className="ss-take"><div className="ss-name"><input value={name} maxLength={90} aria-label="Nombre de la sesión" onChange={(e) => setName(e.target.value)} /><span>{long(a.dur)} · {size(full)} · original sin comprimir</span></div><Night id={a.id} /></div>
    <h3>¿Dónde la quieres?</h3><div className="ss-ways" role="radiogroup" aria-label="Dónde queda">{ways.map(([k, t, i, d]) => <button type="button" role="radio" key={k} aria-checked={to === k} disabled={!!can[k]} className={to === k ? 'is-on' : ''} onClick={() => set(k)}><Ico n={i} /><strong>{t}</strong><span>{can[k] || d}</span></button>)}</div>
    {c && <div className="ss-cloud"><div className="ss-bar" role="img" aria-label="Espacio de tu nube"><i style={{ flex: c.used + ' 0 0' }} /><u style={{ flex: more + ' 0 0' }} /><em style={{ flex: Math.max(0, c.left - more) + ' 0 0' }} /></div><p>Tu nube: usas {size(c.used)} de {size(c.top)}.{more ? <strong> Te quedarían {size(Math.max(1, c.left - more))}.</strong> : ' Esta sesión no gasta nada.'}</p></div>}
    <div className="l-end"><Btn n="carpeta" onClick={() => Z.go(() => Z.disco().muestra(a.disk.id))}>Ver en la carpeta</Btn><Btn main n="listo" disabled={busy} onClick={done}>Listo</Btn></div></section></div>;
}

// La que quedó a medias porque se cerró el programa o se fue la luz.
function Half({ h }) {
  const [busy, setBusy] = useState(false), [on, setOn] = useState(false), ear = useRef(null); useEffect(() => () => ear.current?.pause(), []);
  const hear = () => { if (on) { ear.current.pause(); return setOn(false); } M.hush(); const p = ear.current = new Audio(Z.disco().url(h.id)); p.volume = M.volume / 100; p.onloadedmetadata = () => { p.currentTime = Math.max(0, h.dur - 20); p.play().catch(() => setOn(false)); }; p.onended = p.onerror = () => setOn(false); setOn(true); };
  return <div className="ss-back" role="status"><i className="ss-big"><Ico n="disco" /></i><div className="ss-say"><h2>Recuperamos tu sesión: {long(h.dur)}</h2><p>El programa se cerró mientras grababas, {new Date(h.desde).toLocaleString('es', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}. Pueden faltar los últimos segundos.</p></div>
    <div className="ss-two"><Btn n="audio" onClick={hear}>{on ? 'Parar' : 'Oír el final'}</Btn><Btn main n="listo" disabled={busy} onClick={async () => { ear.current?.pause(); setBusy(true); await Z.go(() => Z.keep(h.id, Z.nameFor(new Date(h.desde)))); setBusy(false); }}>{busy ? 'Guardando…' : 'Guardarla'}</Btn></div></div>;
}
export const Halves = () => T.half.map((h) => <Half key={h.id} h={h} />);

export function menuOf(x, app) {
  const a = x.item, gone = Z.disco().falta(a.disk.id), small = a.dur <= Z.LARGA, out = []; if (!gone) out.push(['carpeta', 'Ver en la carpeta', () => Z.go(() => Z.disco().muestra(a.disk.id))]);
  if (!gone && small) out.push(['daw', 'Abrir en el DAW', () => M.audioToDaw(a.id)], ['dj', 'Llevar a la consola', () => app.dj(x)]);
  if (!gone && !(a.light && M.find('audios', a.light))) out.push(['nube', 'Hacer una copia liviana', () => Z.lighten(a)]);
  if (!gone && window.Studio936Respaldo?.choose) { const up = window.Studio936Respaldo.choice('audio', a.id) === 'nube'; out.push(up ? ['equipo', 'Dejar la original solo aquí', () => Z.send(a, 'aqui')] : ['sube', 'Subir la original a la nube', () => Z.send(a, 'nube')]); }
  out.push(['editar', 'Nombre y datos', () => M.ask({ type: 'edit', kind: 'audios', id: a.id })], ['paleta', 'Portada', () => M.ask({ type: 'cover', kind: 'audios', id: a.id })], ['basura', 'Quitar', () => M.remove('audios', a.id), true]); return out;
}
function Row({ x, app, all }) {
  const a = x.item, [kind, t, d, i] = T.job?.id === a.id ? ['sube', 'Haciendo la copia liviana', Math.round(T.job.part * 100) + ' %', 'sube'] : Z.where(a), off = kind === 'lejos', on = isNow(x) && sings();
  return <div className={'ss-row' + (off ? ' is-off' : '')} data-id={a.id}><Cover x={x} live={isNow(x)} /><div className="ss-who"><strong>{x.title}</strong><small>{new Date(a.addedAt).toLocaleString('es', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</small></div><Night id={a.id} tint={off ? '#7d8d93' : '#26e8e0'} /><div className="ss-num"><strong>{long(a.dur)}</strong><small>{size(a.disk.size)}</small></div>
    <span className={'ss-at is-' + kind}><Ico n={i} /><span><strong>{t}</strong><small>{d}</small></span></span><Btn n="audio" disabled={off} onClick={() => (isNow(x) ? M.toggle() : M.play('audios', a.id, all))}>{on ? 'Pausar' : 'Escuchar'}</Btn>
    <button type="button" className="l-dots" aria-label={'Más opciones: ' + x.title} aria-haspopup="menu" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); app.menu({ list: menuOf(x, app), right: r.right, top: r.bottom + 4, up: r.top - 4 }); }}><Ico n="puntos" /></button></div>;
}
export function Sesiones({ app, query }) {
  useEffect(() => { Z.look(); }, []); const q = (query || '').trim().toLowerCase(), list = Z.list().filter((a) => !q || a.title.toLowerCase().includes(q)).map((a) => see('audios', a)), all = list.map((x) => ({ kind: 'audios', id: x.id })), p = T.place, here = list.filter((x) => !Z.disco().falta(x.item.disk.id));
  return <section className="ss-page"><Halves />
    <div className="ss-place"><i className="ss-big"><Ico n="carpeta" /></i><div className="ss-say"><h2>{p ? p.carpeta.split(/[\\/]/).filter(Boolean).join(' › ') : 'Tus sesiones'}</h2><p>{p?.libre != null && <>Quedan {size(p.libre)} libres: caben {Z.left(p.libre)}. </>}Si escoges una carpeta de Google Drive u OneDrive, ese programa la sube a tu propio espacio.</p></div>
      <div className="ss-two"><Btn n="abrir" onClick={() => Z.go(() => Z.disco().muestra())}>Abrir la carpeta</Btn><Btn n="carpeta" title="Las próximas sesiones quedan ahí. Las de antes se quedan donde están." onClick={() => Z.go(async () => { await Z.disco().cambia(); await Z.look(); })}>Cambiar de carpeta</Btn></div></div>
    {T.bad && <p className="l-bad" role="alert">{T.bad}</p>}
    {list.length ? <><div className="l-head"><h2>Sesiones</h2><small>{many(list.length, 'sesión', 'sesiones')} · {size(here.reduce((n, x) => n + x.item.disk.size, 0))} en tu disco · se oyen sin internet</small></div><div className="ss-list">{list.map((x) => <Row key={x.id} x={x} app={app} all={all} />)}</div></> : q ? <p className="l-none">Nada con ese nombre.</p> : <div className="l-empty"><h2>Todavía no hay sesiones</h2><p>Lo que grabes en la Consola DJ queda aquí y en tu disco, sin límite de una hora.</p><Btn main n="dj" onClick={() => app.dj({})}>Abrir la Consola DJ</Btn></div>}</section>;
}
