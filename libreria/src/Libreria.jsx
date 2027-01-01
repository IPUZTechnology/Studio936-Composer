// La Librería: el menú, el inicio, cada sección, los álbumes y la barra de lo que suena.
import { useEffect, useState } from 'react';
import { M, KINDS, see, seeAlbum, isNow, sings, many, clock, color, bath, useColors, Cover, Sleeve, Ico, Btn, Key, Play, Wave, Clock, Volume, Screen } from './piezas.jsx';
import { Cuentas } from './Cuentas.jsx';
import { Sesiones, Halves, menuOf as sessionMenu } from './Sesiones.jsx';
import { disco, own, list as sessions } from './sesiones.js';
import { MiNube } from './MiNube.jsx';
import { Bajar, INSTALADA, TITULO } from './Bajar.jsx';
import { APLICACION, Aplicacion } from './Novedades.jsx';
import { Escenario } from './Escenario.jsx';
import { Nine, Owners, OWN, FIND, lookOwners } from './Duenos.jsx';
import { Releases, Review, openSend, closeSend, sending } from './Revision.jsx';
const MENU = [['recent', 'Inicio', 'inicio'], ['compositions', 'Composiciones', 'comp'], ['albums', 'Álbumes', 'album'], ['audios', 'Audios', 'audio'], ...(disco() ? [['sessions', 'Sesiones', 'disco']] : []), ['karaokes', 'Karaokes', 'kara'], ['youtube', 'Rockola', 'rock'], ['radio', 'Radio', 'radio'], ['genres', 'Escenario', 'esc'], ['releases', 'Mis lanzamientos', 'sube'], ['cloud', 'Mi nube', 'nube'], ...(INSTALADA && !APLICACION ? [] : [['app', APLICACION ? 'Esta aplicación' : TITULO, 'equipo']])];
const plain = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const listOf = (kind) => (kind === 'karaokes' ? M.karaokes || [] : kind === 'audios' ? M.store.audios.filter((a) => !a.made && !own(a)) : M.store[kind] || []).map((i) => see(kind, i));
const newest = (l) => [...l].sort((a, b) => b.when - a.when);
const found = (x) => { const q = plain(M.query).trim(); return !q || q.split(/\s+/).every((w) => plain([x.title, x.sub, x.item.genre, ...(x.item.playlists || []), x.album?.name, x.item.tags].join(' ')).includes(w)); };

export function menuOf(x, app) {
  if (x.kind === 'audios' && own(x.item)) return sessionMenu(x, app); const { kind, id, item } = x, again = kind === 'karaokes', out = [];
  if (kind === 'compositions') out.push(['daw', 'Abrir en el estudio', () => app.edit(x)]);
  if (again) out.push(['kara', 'Cantar', () => M.singKaraoke(id)], ['daw', 'Abrir en el DAW', () => M.karaokeToDaw(id)], ['letra', 'Corregir la letra', () => M.singKaraoke(id, 'corregir')]);
  const sung = kind === 'audios' && M.karaokeOf(item); // lo que ya se hizo se abre; no se hace otra vez
  if (kind === 'audios') out.push(['daw', 'Abrir en el DAW', () => M.audioToDaw(id)], ['kara', sung ? 'Abrir su karaoke' : 'Hacer su karaoke', () => M.audioToKaraoke(id)]);
  if (((kind === 'audios' && !M.isSplit(sung)) || (again && item.stems.length === 1 && item.stems[0].role === 'mezcla'))) out.push(['separar', 'Separar canales', () => M.split(kind, id)]);
  if (again || x.audio) out.push(['dj', 'Llevar a la consola', () => app.dj(x)]);
  if (kind !== 'radio') out.push(['cola', M.queue.some((n) => n.kind === kind && n.id === id) ? 'Quitar de la cola' : 'Que suene después', () => M.enqueue(kind, id)]);
  if (kind === 'compositions') out.push(['audio', x.audio ? 'Cambiar su audio' : 'Ponerle audio', () => M.ask({ type: 'sound', id })]);
  if (kind === 'youtube') out.push(['fuera', 'Abrir en YouTube', () => window.open(item.url, '_blank', 'noopener')]);
  out.push(['editar', 'Nombre y datos', () => M.ask({ type: 'edit', kind, id })]);
  if (kind !== 'youtube') out.push(['paleta', 'Portada', () => M.ask({ type: 'cover', kind, id })]);
  if (['compositions', 'audios', 'karaokes'].includes(kind)) out.push(['esc', 'Subir al escenario', () => M.ask({ type: 'stage', kind, id })]);
  if (kind === 'compositions') out.push(['copia', 'Duplicar', () => M.duplicate(id)]);
  if (x.inAlbum) out.push(['cerrar', 'Sacar del álbum', () => M.toAlbum(kind, id, null)]);
  out.push(['basura', kind === 'compositions' ? 'Borrar' : 'Quitar', () => M.remove(kind, id), true]); return out;
}
// Las acciones que se usan más quedan a la mano sobre la portada; todas están en los tres puntos.
const QUICK = { compositions: ['daw', 'cola', 'paleta'], audios: ['separar', 'kara', 'dj'], karaokes: ['kara', 'daw', 'dj'], youtube: ['cola', 'fuera'], radio: ['paleta'] };
const Dots = ({ x, app }) => <button type="button" className="l-dots" aria-label={'Más opciones: ' + x.title} aria-haspopup="menu" onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); app.menu({ list: menuOf(x, app), right: r.right, top: r.bottom + 4, up: r.top - 4 }); }}><Ico n="puntos" /></button>;
const facts = (x) => [x.sub, x.key, x.bpm > 0 && x.bpm + ' bpm', x.dur > 0 && clock(x.dur)].filter(Boolean).join(' · ') || KINDS[x.kind][1];
const PLAY = 'M8 5v14l11-7z', PAUSE = 'M7 5h4v14H7zM13 5h4v14h-4z';

function Card({ x, list, app, mark, one }) {
  const now = isNow(x), on = now && sings(), tools = menuOf(x, app).filter((m) => QUICK[x.kind].includes(m[0])), busy = M.karaokeBusy?.id === x.id ? M.karaokeBusy : M.job?.id === x.id ? { text: 'Haciendo el audio', part: M.job.part } : null;
  return <article className={'l-card' + (now ? ' is-now' : '')} data-kind={x.kind} data-id={x.id} data-karaoke={x.kind === 'karaokes' ? x.id : undefined}>
    <div className="l-art0"><span className="l-peek l-keep" aria-hidden="true"><Cover x={x} /></span><Cover x={x} live={now} />
      <button type="button" className="l-big" aria-label={(on ? 'Pausar ' : 'Tocar ') + x.title} onClick={() => M.play(x.kind, x.id, list)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={on ? PAUSE : PLAY} /></svg></button>
      <div className="l-acts">{tools.map(([n, t, f]) => <button type="button" key={n} data-tip={t} aria-label={t + ': ' + x.title} onClick={f}><Ico n={n} /></button>)}</div>
      {on && <span className="l-eq" aria-label="Sonando"><i /><i /><i /></span>}
      {busy && <div className="l-busy" role="status">{busy.text}<i><b style={{ width: Math.round((busy.part || 0) * 100) + '%' }} /></i></div>}</div>
    <div className="l-under"><button type="button" className="l-name" onClick={() => (now ? app.big(true) : M.play(x.kind, x.id, list))}><strong>{x.title}</strong><span>{M.view === 'list' && !one ? facts(x) : [x.sub, x.key || (x.dur > 0 && clock(x.dur))].filter(Boolean).join(' · ') || KINDS[x.kind][1]}</span></button>{mark && <span className="l-mark" data-tip={mark} role="img" aria-label={mark}><Ico n="equipo" /></span>}<Dots x={x} app={app} /></div>
  </article>;
}
export function Cards({ list, app, one, rows, marks }) { const all = list.map((x) => ({ kind: x.kind, id: x.id })); return <div className={'l-cards' + (rows ? ' is-rows' : '') + (one ? ' is-one' : '')}>{list.map((x) => <Card key={x.kind + x.id} x={x} list={all} app={app} one={one} mark={marks && marks(x)} />)}</div>; }
const Row = ({ title, more, children }) => <section className="l-row"><div className="l-head"><h2>{title}</h2>{more && <button type="button" className="l-link" onClick={more}>Ver todo</button>}</div>{children}</section>;
const Album = ({ a, app }) => { const x = seeAlbum(a), n = M.albumSongs(a.id).length, work = M.store.activeAlbumId === a.id; return <article className="l-card is-album" data-album={a.id}><div className="l-art0"><span className="l-peek l-keep" aria-hidden="true"><Cover x={x} /></span><Cover x={x} text /><button type="button" className="l-open" aria-label={'Abrir el álbum ' + a.name} onClick={() => app.album(a.id)} /></div><div className="l-under"><button type="button" className="l-name" onClick={() => app.album(a.id)}><strong>{a.name}</strong><span>{many(n, 'canción', 'canciones')}{work ? ' · Trabajando aquí' : ''}</span></button></div></article>; };

function Hero({ x, app }) {
  const k = useColors(x), parts = x.item.project?.estructura?.parts || x.item.project?.arrangement || [];
  return <section className="l-hero" style={bath(k)}><div className="l-wash" /><div className="l-say"><p>Lo último que trabajaste</p><h1>{x.title}</h1><p className="l-meta">{facts(x)}</p>
    {parts.length > 1 && <div className="l-parts" aria-hidden="true">{parts.map((p, i) => <i key={i} style={{ flexGrow: Number(p.bars) || 1, background: color(p.section) }} data-tip={p.label || p.section} />)}</div>}
    <div className="l-go"><Btn main n="daw" onClick={() => app.edit(x)}>Seguir componiendo</Btn><Btn n={isNow(x) && sings() ? 'abrir' : 'audio'} onClick={() => (isNow(x) && sings() ? app.big(true) : M.play(x.kind, x.id, [x]))}>{isNow(x) && sings() ? 'Ver en grande' : 'Escuchar'}</Btn></div></div>
    <Sleeve x={x} live={isNow(x)} className="l-herodisc" /></section>;
}
function Home({ app, marks }) {
  const songs = newest(listOf('compositions')), sing = newest(listOf('karaokes')), rest = newest([...songs.slice(1), ...listOf('audios')]).slice(0, 14), air = newest([...listOf('youtube'), ...listOf('radio')]), albums = M.store.albums;
  return <><Halves />{songs[0] ? <Hero x={songs[0]} app={app} /> : <section className="l-hero is-new"><div className="l-wash" /><div className="l-say"><h1>Aquí va a vivir tu música</h1><p className="l-meta">Tus canciones, tus audios, tus karaokes y las radios que te gustan, cada una con su portada.</p><div className="l-go"><Btn main n="mas" onClick={() => M.ask({ type: 'add' })}>Traer música</Btn><Btn n="daw" onClick={start}>Empezar una canción</Btn></div></div></section>}
    {rest.length > 0 && <Row title="Tu música" more={() => M.go('compositions')}><Cards one list={rest} app={app} marks={marks} /></Row>}
    {albums.length > 0 && <Row title="Tus álbumes" more={() => M.go('albums')}><div className="l-cards is-one">{albums.slice(0, 7).map((a) => <Album key={a.id} a={a} app={app} />)}</div></Row>}
    {sing.length > 0 && <Row title="Para cantar" more={() => M.go('karaokes')}><Cards one list={sing.slice(0, 14)} app={app} /></Row>}
    {air.length > 0 && <Row title="Videos y radios"><Cards one list={air.slice(0, 14)} app={app} /></Row>}</>;
}
const start = () => window.Studio936Empezar.open(); // con un ritmo, cantando o en blanco (empezar/)
const EMPTY = {
  compositions: ['Todavía no hay canciones guardadas', 'Empieza una con un ritmo, cantando o en blanco. Queda aquí desde el comienzo, con su portada.', 'Empezar una canción', 'empezar'], audios: ['Aún no hay audios', 'Trae tus MP3: quedan guardados en este equipo, con su portada y su artista.', 'Traer un MP3', 'mp3'],
  karaokes: ['Aún no hay karaokes', 'De un MP3 sale la letra, palabra por palabra, para cantar encima.', 'Traer un karaoke', 'kara'], youtube: ['Tu rockola está vacía', 'Pega el enlace de un video de YouTube y queda aquí para ponerlo cuando quieras.', 'Agregar un video', 'youtube'], radio: ['Aún no hay radios', 'Busca una emisora por su nombre, su país o su género.', 'Buscar una radio', 'radio'],
};
const Empty = ({ of: [t, d, b, way] }) => <div className="l-empty"><h2>{t}</h2><p>{d}</p>{b && <Btn main n="mas" onClick={() => (way === 'empezar' ? start() : way === 'kara' ? window.Studio936KaraokeMp3.open({ bring: true }) : M.ask({ type: 'add', way }))}>{b}</Btn>}</div>;
const SORT = { nuevo: 'Lo más nuevo', nombre: 'Por nombre', artista: 'Por artista' };
function Section({ kind, app, marks }) {
  const [tag, setTag] = useState(''), [sort, setSort] = useState('nuevo'), all = listOf(kind), tags = [...new Map(all.flatMap((x) => [x.item.genre, ...(x.item.playlists || [])]).filter(Boolean).map((t) => [plain(t).trim(), t.trim()])).values()].sort((a, b) => a.localeCompare(b)), pick = tags.includes(tag) ? tag : '';
  const list = newest(all.filter((x) => found(x) && (!pick || [x.item.genre, ...(x.item.playlists || [])].some((t) => t && plain(t).trim() === plain(pick))))); if (sort !== 'nuevo') list.sort((a, b) => (sort === 'nombre' ? a.title.localeCompare(b.title) : (a.sub || '~').localeCompare(b.sub || '~')));
  if (!all.length) return <Empty of={EMPTY[kind]} />;
  return <section className="l-row"><div className="l-head"><h2>{KINDS[kind][0]}</h2><div className="l-chips" role="group" aria-label="Filtrar">{tags.length > 0 && ['', ...tags].map((t) => <button type="button" key={t} aria-pressed={pick === t} className={pick === t ? 'is-on' : ''} onClick={() => setTag(t)}>{t || 'Todas'}</button>)}</div>
    <select className="l-select" value={sort} aria-label="Orden" onChange={(e) => setSort(e.target.value)}>{Object.entries(SORT).filter(([k]) => k !== 'artista' || !['youtube', 'radio'].includes(kind)).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
    {list.length ? <Cards list={list} app={app} rows={M.view === 'list'} marks={marks} /> : <p className="l-none">Nada con ese nombre.</p>}</section>;
}
function AlbumPage({ a, app }) {
  const x = seeAlbum(a), k = useColors(x), list = M.albumSongs(a.id).map((s) => ({ ...see(s.kind, s.item), inAlbum: true })), all = list.map((s) => ({ kind: s.kind, id: s.id })), can = list.filter((s) => M.ready(s)), work = M.store.activeAlbumId === a.id, playing = list.some(isNow), total = list.reduce((n, s) => n + s.dur, 0);
  return <><section className="l-hero is-album" style={bath(k)}><div className="l-wash" /><div className={'l-sleeve l-albumart' + (playing ? ' is-out' : '') + (playing && sings() ? ' is-on' : '')}><div className="l-disc l-keep"><div className="l-vinyl"><Cover x={x} /></div><i className="l-shine" /></div><div className="l-flip"><Cover x={x} live={playing} text className="l-front" /></div></div>
    <div className="l-say"><p>Álbum</p><h1>{a.name}</h1><p className="l-meta">{[many(list.length, 'canción', 'canciones'), total > 0 && clock(total)].filter(Boolean).join(' · ')}</p>
      <div className="l-go"><Btn main n="audio" disabled={!list.length} onClick={() => { const s = can[0] || list[0]; if (playing) M.toggle(); else M.play(s.kind, s.id, all); }}>{playing && sings() ? 'Pausar' : 'Tocar todo'}</Btn><Btn n="mas" onClick={() => M.ask({ type: 'pick', id: a.id })}>Poner canciones</Btn><Btn n="paleta" onClick={() => M.ask({ type: 'cover', kind: 'album', id: a.id })}>Portada</Btn><Btn n="editar" onClick={() => M.ask({ type: 'album', id: a.id })}>Nombre</Btn><Btn n="basura" aria-label="Borrar el álbum" data-tip="Borrar el álbum" onClick={async () => { if (await M.deleteAlbum(a.id)) app.album(null); }} /></div>
      <label className="l-check"><input type="checkbox" checked={work} onChange={() => M.workAlbum(work ? null : a.id)} /><span>Las canciones nuevas que haga en el estudio van a este álbum</span></label></div></section>
    {list.length ? <ol className="l-tracks">{list.map((s, i) => <li key={s.id} className={isNow(s) ? 'is-now' : ''}><span className="l-n">{i + 1}</span><Cover x={s} live={isNow(s)} /><button type="button" className="l-name" aria-label={'Tocar ' + s.title} onClick={() => M.play(s.kind, s.id, all)}><strong>{s.title}</strong><span>{facts(s)}</span></button>
      <button type="button" className="l-dots" aria-label={'Subir ' + s.title} disabled={!i} onClick={() => M.moveInAlbum(a.id, s.id, -1)}><Ico n="arriba" /></button><button type="button" className="l-dots" aria-label={'Bajar ' + s.title} disabled={i === list.length - 1} onClick={() => M.moveInAlbum(a.id, s.id, 1)}><Ico n="abajo" /></button><Dots x={s} app={app} /></li>)}</ol> : <div className="l-empty"><h2>Este álbum está esperando sus canciones</h2><p>Ponle las tuyas y ordénalas como quieras que suenen.</p></div>}</>;
}
function Albums({ app }) {
  const list = M.store.albums.filter((a) => plain(a.name).includes(plain(M.query)));
  if (!M.store.albums.length) return <div className="l-empty"><h2>Junta tus canciones en un álbum</h2><p>Con su portada, sus canciones en orden y todo seguido, como un lanzamiento.</p><Btn main n="mas" onClick={() => M.ask({ type: 'album' })}>Crear un álbum</Btn></div>;
  return <section className="l-row"><div className="l-head"><h2>Álbumes</h2><Btn n="mas" onClick={() => M.ask({ type: 'album' })}>Crear un álbum</Btn></div><div className="l-cards">{list.map((a) => <Album key={a.id} a={a} app={app} />)}</div></section>;
}
// Escenario se dibuja en el motor (js/suite-pro-library.js); aquí se le da su cuadro.
function Bar({ app }) {
  if (!M.now) return null; const x = see(M.now.kind, M.find(M.now.kind, M.now.id) || {}); return <BarOf x={x} app={app} />;
}
function BarOf({ x, app }) {
  const k = useColors(x), acts = menuOf(x, app).filter((m) => ['kara', 'daw', 'dj'].includes(m[0])), live = x.kind === 'radio';
  return <div className="l-bar" role="region" aria-label="Sonando" style={bath(k)}><button type="button" className="l-what" aria-label="Ver el reproductor en grande" onClick={() => app.big(true)}><Cover x={x} live /><span><strong>{x.title}</strong><i>{M.status === 'error' ? M.why : M.status === 'loading' ? 'Cargando…' : x.sub || KINDS[x.kind][1]}</i></span></button>
    <div className="l-keys"><Key icon="inicio" label="Anterior" size={46} onClick={() => M.step(-1)} /><Play size={60} /><Key icon="fin" label="Siguiente" size={46} onClick={() => M.step(1)} /></div>
    {live ? <div className="l-line is-live"><b />En vivo</div> : <div className="l-line"><Clock /><Wave wave={M.waveOf(x.kind, x.id)} /><Clock total /></div>}
    <div className="l-acts2">{acts.map(([n, t, f]) => <button type="button" key={n} data-tip={t} aria-label={t} onClick={f}><Ico n={n} /><span>{{ kara: 'Cantar', daw: 'Estudio', dj: 'Consola' }[n]}</span></button>)}<button type="button" data-tip="Ver en grande" aria-label="Ver en grande" onClick={() => app.big(true)}><Ico n="abrir" /><span>Grande</span></button></div><Volume /></div>;
}

export function Library({ app }) {
  const { query } = M, tab = (OWN.includes(M.tab) && !M.owner) || (M.tab === 'app' && INSTALADA && !APLICACION) || (M.tab === 'sessions' && !disco()) ? 'recent' : M.tab, form = tab === 'releases' && sending(), album = tab === 'albums' && M.getAlbum(app.albumId), cloud = M.cloud(), soon = { audios: 'audio', karaokes: 'karaoke' }, marks = (x) => (!cloud.user ? '' : x.kind === 'compositions' ? (cloud.state(x.item) === 'aqui' ? 'Todavía no está en la nube' : '') : soon[x.kind] && ['aqui', 'lleno', 'falla'].includes(window.Studio936Respaldo.mark(soon[x.kind], x.id)) ? 'Todavía no está en la nube' : ''), cards = ['compositions', 'audios', 'karaokes', 'youtube', 'radio'].includes(tab), hits = tab === 'recent' && query ? Object.keys(KINDS).flatMap((k) => listOf(k).filter(found)) : null;
  const n = (k) => (k === 'sessions' ? sessions().length : k === 'albums' ? M.store.albums.length : listOf(k).length), tv = M.now?.kind === 'youtube' && see('youtube', M.find('youtube', M.now.id) || {});
  useEffect(() => { if (M.owner) lookOwners(); }, [M.owner]);
  return <div className={'l-lib' + (M.now ? ' has-bar' : '')}>
    <nav className="l-side" aria-label="Librería"><div className="l-brand"><img src="docs/Studio_936_logo.svg" alt="Studio 9:36" /><span>Librería</span></div>
      {MENU.map(([k, t, i]) => <button type="button" key={k} aria-current={tab === k ? 'page' : undefined} aria-label={t} className={tab === k ? 'is-on' : ''} onClick={() => { app.album(null); closeSend(); M.go(k); }}><Ico n={i} /><span>{t}</span>{!['recent', 'genres', 'releases', 'cloud', 'app'].includes(k) && n(k) > 0 && <b>{n(k)}</b>}</button>)}
      <button type="button" className="l-desk" aria-label="Consola DJ" onClick={() => app.dj({})}><Ico n="dj" /><span>Consola DJ</span></button>
      <button type="button" className="l-desk" aria-label="Looper" onClick={() => app.looper()}><Ico n="lazo" /><span>Looper</span></button>
      <button type="button" className="l-cloud" aria-label="Mi cuenta" onClick={() => M.ask({ type: 'account' })}><Ico n={cloud.user ? (cloud.kind === 'aqui' ? 'equipo' : 'nube') : 'persona'} /><span><strong>{(cloud.user || cloud.waiting)?.name || (cloud.user ? 'Mi cuenta' : 'Entrar a mi cuenta')}</strong>{cloud.text}</span></button></nav>
    <div className="l-body" role="main"><div className="l-top"><button type="button" className="l-back" onClick={() => (album ? app.album(null) : form ? closeSend() : OWN.includes(tab) ? M.go('recent') : app.leave())}><Ico n="volver" />{album ? 'Volver · Álbumes' : form ? 'Volver · Mis lanzamientos' : OWN.includes(tab) ? 'Volver · Librería' : 'Volver · Estudio'}</button>
      {tab === 'app' || (OWN.includes(tab) && !FIND.includes(tab)) ? <span className="d-sep" /> : <label className="l-find"><Ico n="buscar" /><input value={query} onChange={(e) => { app.album(null); if (form) closeSend(); M.search(e.target.value); }} placeholder={tab === 'accounts' ? 'Busca por nombre o correo' : tab === 'review' ? 'Busca por canción o artista' : tab === 'releases' ? 'Busca en tus lanzamientos' : tab === 'cloud' ? 'Busca en tu nube' : tab === 'recent' ? 'Busca en toda tu música' : 'Busca aquí'} aria-label="Buscar" />{query && <button type="button" aria-label="Borrar la búsqueda" onClick={() => M.search('')}><Ico n="cerrar" /></button>}</label>}
      {cards && <div className="l-seg" role="group" aria-label="Cómo se ven"><button type="button" aria-label="Tarjetas" aria-pressed={M.view === 'grid'} className={M.view === 'grid' ? 'is-on' : ''} onClick={() => M.setView('grid')}><Ico n="cuadros" /></button><button type="button" aria-label="Lista" aria-pressed={M.view === 'list'} className={M.view === 'list' ? 'is-on' : ''} onClick={() => M.setView('list')}><Ico n="lista" /></button></div>}
      {tab === 'accounts' ? <Btn main n="mas" className="l-add" onClick={() => M.ask({ type: 'newAccount' })}>Agregar cuenta</Btn> : tab === 'genres' ? <Btn main n="mas" className="l-add" onClick={() => M.ask({ type: 'stage' })}>Subir al escenario</Btn> : (OWN.includes(tab) || tab === 'cloud' || tab === 'sessions' || tab === 'app' || form) ? null : tab === 'releases' ? <Btn main n="mas" className="l-add" onClick={() => openSend()}>Enviar una canción</Btn> : tab === 'compositions' ? <Btn main n="mas" className="l-add" onClick={start}>Empezar una canción</Btn> : <Btn main n="mas" className="l-add" onClick={() => M.ask({ type: 'add', way: { audios: 'mp3', karaokes: 'kara', youtube: 'youtube', radio: 'radio' }[tab] })}>Traer música</Btn>}{M.owner && <Nine go={(k) => { app.album(null); closeSend(); M.go(k); }} />}</div>
      {tab === 'youtube' && tv && !app.isBig && <div className="l-rock"><Screen x={tv} /><div className="l-say"><p>En la rockola</p><h1>{tv.title}</h1>{M.why && <p className="l-meta">{M.why}</p>}</div></div>}
      <div className="l-scroll" key={tab + (album ? album.id : '')}>{hits ? (hits.length ? <Row title={'Resultados de «' + query + '»'}><Cards list={hits} app={app} /></Row> : <p className="l-none">No encontré nada con «{query}».</p>) : tab === 'recent' ? <Home app={app} marks={marks} /> : album ? <AlbumPage a={album} app={app} /> : tab === 'albums' ? <Albums app={app} /> : tab === 'accounts' ? <Cuentas /> : tab === 'sessions' ? <Sesiones app={app} query={query} /> : tab === 'cloud' ? <MiNube /> : tab === 'app' ? (APLICACION ? <Aplicacion /> : <Bajar />) : tab === 'review' ? <Review /> : OWN.includes(tab) ? <Owners tab={tab} /> : tab === 'releases' ? <Releases app={app} /> : tab === 'genres' ? <Escenario app={app} /> : <Section key={tab} kind={tab} app={app} marks={marks} />}</div></div>
    <Bar app={app} />{tv && tab !== 'youtube' && !app.isBig && <Screen className="is-float" x={tv} />}
  </div>;
}
