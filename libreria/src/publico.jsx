// La página que abre un enlace del Escenario: ?c= una canción, ?a= el escenario de una persona. No pide cuenta.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Stage, Song, Hear, Clap, Share, Face, Yt, Sign, Art, call, says, show, useVideos, asSong, channelUrl } from './escena.jsx';

const Q = new URLSearchParams(location.search), here = (q) => new URL('./?' + q, location.href.split('?')[0]).href;
const Made = () => <a className="e-made" href="../">Hecho en Studio 9:36 · <b>Crea la tuya</b></a>;
function Report({ s }) {
  const [on, set] = useState(false), [note, setNote] = useState(''), [said, say] = useState('');
  if (said) return <p className="e-note" role="status">{said}</p>; if (!on) return <button type="button" className="l-link is-soft" onClick={() => set(true)}><Sign n="flag" />Reportar esta canción</button>;
  return <form className="e-report" onSubmit={async (e) => { e.preventDefault(); try { await call('POST', '/' + s.id + '/reporte', { note }); say('Gracias. La vamos a revisar.'); } catch (x) { say(says(x)); } }}><label className="l-field"><span>Qué pasa con esta canción</span><textarea rows="3" required maxLength={500} autoFocus value={note} placeholder="Por ejemplo: es mía y no di permiso" onChange={(e) => setNote(e.target.value)} /></label><div className="l-go"><button type="submit" className="l-btn is-main">Enviar</button><button type="button" className="l-btn" onClick={() => set(false)}>Cancelar</button></div></form>;
}
const Songs = ({ list, put }) => <div className="e-songs">{list.map((s) => <Song key={s.id} s={s} onPlay={put} sub={<span>{s.genre}</span>} />)}</div>;
function Videos({ person, put }) { const v = useVideos(person); return v?.length ? <section className="e-row"><div className="e-h"><h2><Yt />En YouTube</h2><a className="l-link" href={channelUrl(person.channel)} target="_blank" rel="noopener noreferrer">Ver el canal</a></div><div className="e-songs is-wide">{v.map((x) => <Song key={x.id} s={asSong(x, person)} onPlay={put} />)}</div></section> : null; }

function App() {
  const [song, setSong] = useState(null), [who, setWho] = useState(null), [bad, setBad] = useState(''), c = Q.get('c'), a = Q.get('a');
  useEffect(() => { (async () => { try { if (!c && !a) throw { code: 'no_esta' }; const s = c && (await call('GET', '/' + encodeURIComponent(c))).song; if (s) setSong(s); const id = s ? s.artist : a; if (id) { const w = await call('GET', '/artista/' + encodeURIComponent(id)).catch((e) => { if (!s) throw e; }); if (w) setWho(w); } document.title = (s ? s.title + ' · ' + (s.author || s.artistName) : 'Escenario') + ' · Studio 9:36'; } catch (e) { setBad(!c && a && e.code === 'no_esta' ? 'Este escenario ya no existe.' : says(e)); } })(); }, []);
  useEffect(() => { if (!song && who) document.title = who.person.name + ' · Studio 9:36'; }, [who]);
  if (bad) return <main className="e-lost"><h1>{bad}</h1><p>Puede que la persona la haya quitado o cambiado de enlace.</p><a className="l-btn is-main" href="../">Ir a Studio 9:36</a></main>; if (!song && !who) return <main className="e-lost"><p role="status">Encendiendo las luces…</p></main>;
  const put = (s) => { setSong(s); if (!show.is(s)) scrollTo({ top: 0, behavior: 'smooth' }); show.play(s); if (!s.local) history.replaceState(null, '', here('c=' + s.id)); }, rest = (who?.songs || []).filter((s) => s.id !== song?.id), p = who?.person;
  return <main className="e-page">{song ? <div className="e-solo"><Stage s={song}><Hear s={song} />{!song.local && <><Clap s={song} /><Share url={here('c=' + song.id)} title={song.title} /></>}</Stage><Made /></div> : <div className="e-me l-keep"><div className="e-cover"><Art s={{ id: p.id, title: p.name, art: who.songs[0]?.art }} /></div><Face n={p.name} big /><div className="e-name"><h1>{p.name}</h1><p>{p.about}</p></div><div className="e-do"><Share url={here('a=' + p.id)} title={p.name + ' en Studio 9:36'} /></div><Made /></div>}
    <div className="e-below">{song && (song.story || song.looks) && <section className="e-row"><h2>La historia</h2>{song.looks && <em className="e-looks">Busca {song.looks.replace(/^busc\S*\s+/i, '')}</em>}{song.story && <p className="e-story">{song.story}</p>}</section>}
      {rest.length > 0 && <section className="e-row"><div className="e-h"><h2>{song ? 'Más de ' + p.name : 'Canciones'}</h2>{song && <a className="l-link" href={here('a=' + p.id)}>Ver su escenario</a>}</div><Songs list={rest} put={put} /></section>}{!song && !rest.length && <p className="e-note">Todavía no hay canciones aquí.</p>}
      {p?.channel && <Videos person={p} put={put} />}{song && !song.local && !song.mine && <Report s={song} key={song.id} />}</div></main>;
}
createRoot(document.getElementById('s936LibraryPanel')).render(<App />);
