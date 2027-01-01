// Pasar una canción al Estudio, y la sala donde están todas las que van en producción.
import { useMemo, useState } from 'react';
import * as E from './motor.js';
import { diseno, portada } from '../../libreria/src/portadas.mjs';
import { STAGES, stateOf } from './sala.js';
import { Art, Btn, I, M, Prog } from './piezas.jsx';
const lib = () => window.Studio936Library;
// La portada de la canción: la suya si la tiene, o la que le dibuja la Librería.
export function Cover({ song, title, author = '', className = 'cb-cover' }) {
  const L = lib(), it = song && L?.getCompositions?.().find((x) => x.id === song), face = song && L.motor?.face?.(song), url = face && !face.video ? face.url : it?.cover, svg = useMemo(() => (url ? '' : portada({ ...diseno(song || title, title, it?.art) }, { titulo: title, autor: it?.author || author })), [url, song, title]);
  return url ? <span className={className}><img src={url} alt={'Portada de ' + title} /></span> : <span className={className} role="img" aria-label={'Portada de ' + title} dangerouslySetInnerHTML={{ __html: svg }} />;
}
// La cinta de la canción: dos carretes que giran mientras pasa.
const Reel = ({ x, y, r, full }) => <g transform={`translate(${x} ${y})`}><circle r={full} fill="#3a241b" /><circle r={full - 3} fill="none" stroke="#5d3b2a" strokeWidth="1.500" />{[.86, .72].map((k) => <circle key={k} r={full * k} fill="none" stroke="#4d3023" />)}<g className="cb-spin"><circle r={r} fill="none" stroke="#cfd9dc" strokeWidth="5" />{[0, 120, 240].map((a) => <path key={a} transform={`rotate(${a})`} d={`M-13 -16L-24 ${-r + 1}A${r} ${r} 0 0 1 24 ${-r + 1}L13 -16A21 21 0 0 0 -13 -16z`} fill="#aebbc0" stroke="#e9f0f1" strokeWidth="1" />)}<circle r="17" fill="#e9f0f1" /><circle r="6" fill="#20282b" /></g></g>;
export const Tape = ({ on, title }) => <svg className={'cb-tape' + (on ? ' is-on' : '')} viewBox="0 0 560 330" role="img" aria-label={'La cinta de ' + title}>
  <defs><linearGradient id="cbface" x2="0" y2="1"><stop stopColor="#39464b" /><stop offset="1" stopColor="#1d2529" /></linearGradient><linearGradient id="cbwood" x2="1"><stop stopColor="#7a4a2c" /><stop offset=".5" stopColor="#9a6239" /><stop offset="1" stopColor="#6b3f25" /></linearGradient></defs>
  <rect x="4" y="8" width="552" height="316" rx="16" fill="url(#cbwood)" /><rect x="24" y="8" width="512" height="316" fill="url(#cbface)" /><path d="M24 9H536" stroke="#64757b" strokeWidth="2" />
  <path d="M62 190L236 268H324L498 190" fill="none" stroke="#6b4634" strokeWidth="4" /><Reel x={152} y={128} r={104} full={90} /><Reel x={408} y={128} r={104} full={52} />
  <rect x="214" y="248" width="132" height="52" rx="7" fill="#11181b" stroke="#53636a" />{[236, 280, 324].map((x) => <rect key={x} x={x - 9} y="258" width="18" height="24" rx="3" fill="#8d9ba0" />)}
  {[[52, '#ff5a4d'], [78, '#ffc857'], [104, '#49e58c']].map(([x, c]) => <circle key={x} cx={x} cy="290" r="7" fill={c} opacity={on || c === '#49e58c' ? 1 : .35} />)}{[430, 466, 502].map((x) => <g key={x}><circle cx={x} cy="284" r="14" fill="#0f1518" stroke="#64757b" /><path d={`M${x} 274v8`} stroke="#ffd7a1" strokeWidth="3" strokeLinecap="round" /></g>)}
</svg>;

export function Pass({ shut }) {
  const busy = M.phase === 'pasa', back = busy && M.bringing, title = M.home?.title || M.plan?.title || '', old = M.old, l = M.plan?.list || [], again = old && old.print !== M.home?.print;
  return <div className="cb-main cb-pass"><div className="cb-send" role="group" aria-label="Pasar al Estudio"><Tape on={busy} title={title} /><div className="cb-say">
    <h1>{back ? `Trayendo «${title}»` : busy ? 'Va para el Estudio' : again ? `«${title}» cambió en el DAW` : `Pasar «${title}» al Estudio`}</h1>
    <p>{back ? 'La trabajaste en otro equipo. Armo aquí su sonido con tus grabaciones, y tu mezcla queda como la dejaste.' : busy ? 'Paso cada canal por separado. Es rápido: no hay que esperar a que suene.' : again ? 'La del Estudio todavía es la de antes. Si pasas la versión nueva, llega el sonido nuevo y se conserva tu mezcla. Los vistos buenos se dan otra vez.' : l.length ? 'Se va una copia con todos sus canales. En el DAW puedes seguir componiendo, y la del Estudio no cambia.' : 'Esta canción todavía no tiene nada que pasar.'}</p>
    {l.length > 0 && !back && <div className="cb-chans">{l.map((k) => <span key={k.id}><Art id={k.sound} />{k.name}</span>)}</div>}{M.bad && <p className="pd-bad" role="alert">{M.bad}</p>}
    {busy ? <><Prog f={M.part} label="Avance" /><p role="status">{M.what}</p><div className="cb-acts"><Btn onClick={E.stopPass}>Cancelar</Btn></div></>
      : <div className="cb-acts"><Btn onClick={shut}>Seguir componiendo</Btn>{again ? <Btn onClick={() => (old.far ? E.lobby() : E.enter(old))}>{old.far ? 'Mis canciones' : 'Seguir con la de antes'}</Btn> : M.reels.length > 0 && <Btn onClick={E.lobby}>Mis canciones</Btn>}{l.length > 0 && <Btn main n="sigue" onClick={E.pass}>{again ? 'Pasar la versión nueva' : 'Pasar al Estudio'}</Btn>}</div>}</div></div></div>;
}

function Off({ m }) { const [sure, setSure] = useState(false); return <button type="button" className={'cb-x' + (sure ? ' is-sure' : '')} aria-label={(sure ? 'Sí, quitar «' : 'Quitar «') + m.title + '» del Estudio'} title="Quitar del Estudio. La canción sigue en tu Librería." onBlur={() => setSure(false)} onClick={() => (sure ? E.removeReel(m.id) : setSure(true))}>{sure ? '¿Quitar?' : <I n="quita" />}</button>; }
// Entrar a una canción. Si se trabajó en otro equipo, primero se trae su sonido: para eso se abre un momento en el DAW.
const go = (m, hide) => (!m.far ? E.enter(m) : hide(async () => { if (await E.prepare(m) !== false) E.rebuild(m); }));
function Song({ m, hide }) {
  const new2 = !m.far && E.changed(m), s = stateOf(m, E.relOf(m)), need = new2 ? 'Cambió en el DAW desde que la pasaste.' : s.need;
  return <div className="cb-song"><Cover song={m.song} title={m.title} author={m.author} /><div className="cb-what"><h3>{m.title}</h3><p className={new2 || s.warn ? 'is-warn' : s.good ? 'is-ok' : ''}>{need}</p></div>
    <ol aria-label="En qué va">{STAGES.map((t, i) => <li key={t} className={i < s.at ? 'is-done' : i === s.at ? 'is-now' : ''}><i />{t}</li>)}</ol>
    <Btn onClick={() => (new2 ? E.repass() : go(m, hide))}>{new2 ? 'Ver qué hacer' : s.go || 'Abrir'}</Btn><Off m={m} /></div>;
}
export function Lobby({ shut, hide }) {
  const [bring, setBring] = useState(false), first = M.reels.find((m) => m.id === M.landed && m.fresh) || M.reels.find((m) => m.fresh) || [...M.reels].sort((a, b) => (b.seen || b.at) - (a.seen || a.at))[0], rest = M.reels.filter((m) => m !== first), have = new Set(M.reels.map((m) => m.song)), more = (lib()?.getCompositions?.() || []).filter((c) => !have.has(c.id)).sort((a, b) => (b.updated || 0) - (a.updated || 0)), s = first && stateOf(first, E.relOf(first)), new1 = first && !first.far && E.changed(first);
  return <div className="cb-main cb-lobby"><div className="cb-top"><Btn n="atras" onClick={shut}>Volver al DAW</Btn><img src="docs/icon/teclas/studio.png" alt="" /><h1>Estudio</h1><Btn soft n={bring ? 'atras' : 'mas'} aria-expanded={bring} onClick={() => setBring(!bring)}>{bring ? 'Ver las del Estudio' : 'Traer otra canción'}</Btn></div>{M.bad && <p className="pd-bad" role="alert">{M.bad}</p>}
    <div className="cb-cols">{first && <section className="cb-got"><h2>{first.fresh ? 'Acaba de llegar' : 'Sigue con esta'}</h2><Tape title={first.title} /><div className="cb-row"><Cover song={first.song} title={first.title} author={first.author} /><div><h3>{first.title}</h3><p>{first.fresh && first.again ? 'Llegó la versión nueva. Tu mezcla sigue igual.' : new1 ? 'Cambió en el DAW desde que la pasaste.' : s.need}</p></div><Off m={first} /></div><Btn main n="sigue" onClick={() => (new1 ? E.repass() : go(first, hide))}>{new1 ? 'Ver qué hacer' : first.fresh && !first.far ? 'Entrar a la cabina' : s.go || 'Abrir'}</Btn></section>}
      <section className="cb-shelf"><h2>{bring ? 'Escoge una de tus composiciones' : 'Tus canciones en producción'}</h2>
        {bring ? more.length ? <div className="cb-list">{more.map((c) => <div className="cb-song" key={c.id}><Cover song={c.id} title={c.title} author={c.author} /><div className="cb-what"><h3>{c.title}</h3><p>{c.author || 'En Composiciones'}</p></div><Btn onClick={() => hide(async () => { await E.bringSong(c.id); return true; })}>Traer al Estudio</Btn></div>)}</div> : <p className="cb-none">Todas tus composiciones guardadas ya están aquí.</p>
          : rest.length ? <div className="cb-list">{rest.map((m) => <Song key={m.id} m={m} hide={hide} />)}</div> : <p className="cb-none">Aquí van quedando las canciones que pases desde el DAW, cada una con el paso en que va y lo que le falta.</p>}</section></div></div>;
}
