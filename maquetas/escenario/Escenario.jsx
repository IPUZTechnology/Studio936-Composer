// Maqueta del Escenario: canciones y artistas inventados, sin guardar nada. window.Maqueta(vista) la abre: 'inicio', 'mio', 'publicar' o 'enlace'.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { diseno, portada } from '../../libreria/src/portadas.mjs';
import './escenario.css';

const SONGS = [
  { id: 'a', t: 'La luz de tu ventana', by: 'Marina Sol', g: 'Balada', art: { escena: 'aurora', colores: 'noche' }, claps: 248, plays: '1.930', yt: 1 },
  { id: 'b', t: 'Calle nueve', by: 'Los del Parque', g: 'Funk', art: { escena: 'ciudad' }, claps: 176, plays: '1.204' },
  { id: 'c', t: 'Tambor de río', by: 'Ana Cienaga', g: 'Cumbia', art: { escena: 'rio' }, claps: 151, plays: '988', look: 'Busca acordeón' },
  { id: 'd', t: 'Medianoche en Marte', by: 'DJ Cobre', g: 'Trance', art: { escena: 'planeta', colores: 'neon' }, claps: 132, plays: '902', yt: 1 },
  { id: 'e', t: 'Flor de papel', by: 'Trío Azahar', g: 'Bolero', art: { escena: 'flor' }, claps: 97, plays: '640' },
  { id: 'f', t: 'Carretera al sur', by: 'Nico Vega', g: 'Rock', art: { escena: 'ruta' }, claps: 88, plays: '571', look: 'Busca voz' },
  { id: 'g', t: 'Cordillera', by: 'Marina Sol', g: 'Folclor', art: { escena: 'cordillera' }, claps: 73, plays: '430' },
  { id: 'h', t: 'Marea alta', by: 'Salitre', g: 'Pop', art: { escena: 'mar' }, claps: 64, plays: '388' }
];
const MINE = [{ ...SONGS[4], id: 'm1', t: 'Amanecer contigo', by: 'Tu nombre', g: 'Balada', art: { escena: 'sol' }, claps: 34, plays: '212', who: 'Todos' }, { ...SONGS[1], id: 'm2', t: 'Barrio viejo', by: 'Tu nombre', g: 'Rock', claps: 12, plays: '58', who: 'Con enlace' }, { ...SONGS[6], id: 'm3', t: 'Camino al sur', by: 'Tu nombre', claps: 0, plays: '0', who: 'Solo yo' }];
const VIDEOS = [['Ensayo en casa, toma 2', 'lluvia'], ['Clase de armonía: segundas', 'olas'], ['En vivo, piano y voz', 'circo']];
const P = { play: 'M8 5.5v13l11-6.500z', clap: 'M12 20.500s-7.500-4.600-7.500-10a4.200 4.200 0 0 1 7.500-2.600 4.200 4.200 0 0 1 7.500 2.600c0 5.400-7.500 10-7.500 10z', share: 'M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6', full: 'M4 9V4h5M20 15v5h-5M4 4l6 6m10 10-6-6', check: 'M5 12.500l4.500 4.500L19 7.500', world: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.500 12h17M12 3.500c3 2.600 3 14.400 0 17-3-2.600-3-14.400 0-17z', link: 'M10 14a4 4 0 0 0 6 .4l2.500-2.500a4 4 0 0 0-5.700-5.700L11.500 7.500M14 10a4 4 0 0 0-6-.4l-2.500 2.500a4 4 0 0 0 5.700 5.700l1.300-1.300', lock: 'M6.500 11h11v8.500h-11zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', words: 'M4 7h16M4 12h11M4 17h14', pic: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17', x: 'M6 6l12 12M18 6 6 18' };
const I = ({ n }) => <svg className="l-ico" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
const Yt = () => <svg className="e-yt" viewBox="0 0 28 20" aria-label="YouTube"><rect width="28" height="20" rx="5.500" fill="#f03" /><path d="M11.500 5.800v8.400l7-4.200z" fill="#fff" /></svg>;
const Art = ({ s, live }) => <div className={'e-art l-keep' + (live ? ' vivo' : '')} dangerouslySetInnerHTML={{ __html: portada(diseno(s.id, s.t, s.art)) }} />;
const Face = ({ n, big }) => <span className={'e-face' + (big ? ' is-big' : '')} style={{ '--h': [...n].reduce((a, c) => a + c.charCodeAt(0) * 7, 0) % 360 }} aria-hidden="true">{n.replace(/^(Los|DJ) /, '')[0]}</span>;

// El público, de espaldas: cabezas y manos arriba.
const Crowd = () => <svg className="e-crowd" viewBox="0 0 1240 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{[[58, 20, 9, 62, '#10161f'], [40, 31, 12, 88, '#04060a']].map(([n, gap, r, top, c], row) => <g key={row} fill={c} stroke={c}>{Array.from({ length: n + 4 }, (_, i) => { const x = i * gap - 20 + (i * 37 % 11), y = top + (i * 53 % 19), k = r + (i * 29 % 4), up = (i + row * 2) % 6; return <g key={i} strokeWidth="0"><ellipse cx={x} cy={y} rx={k * .86} ry={k * 1.08} /><path d={`M${x - k * 2.1} 160V${y + k * 2.6}q0-${k * 1.3} ${k * 1.5}-${k * 1.5}h${k * 1.2}q${k * 1.5} ${k * .2} ${k * 1.5} ${k * 1.5}V160z`} />{(up === 1 || up === 4) && <path d={`M${x + k * 1.5} ${y + k * 2}q${k * 1.1}-${k * 1.6} ${k * (up === 1 ? .5 : 1)}-${k * 4.2}`} fill="none" strokeWidth={k * .56} strokeLinecap="round" />}{up === 1 && <path d={`M${x - k * 1.5} ${y + k * 2}q${-k * 1.1}-${k * 1.6} ${-k * .5}-${k * 3.9}`} fill="none" strokeWidth={k * .56} strokeLinecap="round" />}</g>; })}</g>)}</svg>;
function Stage({ s, words = ['Vuelvo a la luz', 'de tu ventana'], next, children }) {
  return <section className="e-stage" aria-label={'En escena: ' + s.t}><div className="e-back"><Art s={s} /></div>
    <div className="e-show"><div className="e-side is-l"><Art s={s} /></div><div className="e-led"><Art s={s} live /><div className="e-sing"><p><b>{words[0]}</b></p><p className="is-next">{words[1]}</p></div></div><div className="e-side is-r"><Art s={s} /></div></div>
    <div className="e-floor"><Art s={s} /></div>{[-34, -20, -7, 7, 20, 34].map((a, i) => <i key={a} className="e-beam" style={{ '--a': a + 'deg', '--x': 50 + a * 1.05 + '%', '--c': i % 2 ? '#ff9ad8' : '#7ff4ff' }} />)}<Crowd />
    <div className="e-low"><div className="e-who"><Face n={s.by} big /><div><h1>{s.t}</h1><p>{s.by} · {s.g}</p></div></div>{next && <ol className="e-next" aria-label="Siguen en escena">{next.map((x) => <li key={x.id} className={x.id === s.id ? 'is-on' : ''}><button type="button" aria-label={x.t}><Art s={x} /></button></li>)}</ol>}<div className="e-do">{children || <><button type="button" className="l-btn is-main"><I n="play" />Escuchar</button><button type="button" className="l-btn"><I n="clap" />{s.claps}</button><button type="button" className="l-btn"><I n="share" />Compartir</button><button type="button" className="l-btn is-ico" aria-label="Pantalla completa"><I n="full" /></button></>}</div></div>
    </section>;
}
const Song = ({ s, own }) => <article className="e-song"><button type="button" className="e-pic" aria-label={'Escuchar ' + s.t}><Art s={s} />{s.yt && <Yt />}<span className="e-go"><I n="play" /></span></button><h3>{s.t}</h3><div className="e-line">{!own && <Face n={s.by} />}<span>{own ? s.who : s.by}</span><i /><I n="clap" /><span>{s.claps}</span></div>{s.look && <em>{s.look}</em>}</article>;
const Tabs = ({ on, go }) => <nav className="e-tabs">{[['inicio', 'Descubrir'], ['mio', 'Mi escenario']].map(([k, t]) => <button type="button" key={k} className={on === k ? 'is-on' : ''} onClick={() => go(k)}>{t}</button>)}</nav>;

const Home = ({ go }) => <><Tabs on="inicio" go={go} /><Stage s={SONGS[0]} next={SONGS.slice(0, 5)} />
  <section className="e-row"><div className="e-h"><h2>Suben esta semana</h2><button type="button" className="l-link">Ver todas</button></div><div className="e-songs">{SONGS.slice(1, 7).map((s) => <Song key={s.id} s={s} />)}</div></section>
  <section className="e-row"><div className="e-h"><h2>Buscan músicos</h2><button type="button" className="l-link">Ver todas</button></div><div className="e-songs">{[SONGS[2], SONGS[5]].map((s) => <Song key={s.id} s={s} />)}</div></section></>;
const Mine = ({ go }) => <><Tabs on="mio" go={go} /><div className="e-me"><div className="e-cover"><Art s={{ id: 'yo', t: 'x', art: { escena: 'cordillera' } }} live /></div><Face n="Tu nombre" big /><div className="e-name"><h1>Tu nombre</h1><p>Funk, baladas y piano · 3 canciones · 270 escuchas · 46 aplausos</p></div><button type="button" className="l-btn"><I n="share" />Compartir mi escenario</button></div>
  <section className="e-row"><div className="e-h"><h2>Mis canciones</h2></div><div className="e-songs">{MINE.map((s) => <Song key={s.id} s={s} own />)}<button type="button" className="e-new" onClick={() => go('publicar')}><b>+</b>Subir otra canción</button></div></section>
  <section className="e-row"><div className="e-h"><h2><Yt />Mi canal de YouTube</h2><span className="e-ok"><I n="check" />Conectado</span></div><div className="e-songs is-wide">{VIDEOS.map(([t, e]) => <Song key={t} s={{ id: t, t, art: { escena: e }, yt: 1, claps: '', who: 'De tu canal' }} own />)}</div></section></>;

function Pub({ go }) {
  const [pick, setPick] = useState(0), [see, setSee] = useState('letra'), [who, setWho] = useState('todos'), s = MINE[pick];
  const Opt = ({ v, set, k, n, t, d }) => <button type="button" role="radio" aria-checked={v === k} className={'e-opt' + (v === k ? ' is-on' : '')} onClick={() => set(k)}>{n === 'yt' ? <Yt /> : <I n={n} />}<span><b>{t}</b><small>{d}</small></span></button>;
  return <div className="e-veil"><div className="e-pub" role="dialog" aria-label="Subir al escenario"><div className="e-form"><div className="e-h"><h2>Subir al escenario</h2><button type="button" className="l-dots" aria-label="Cerrar" onClick={() => go('mio')}><I n="x" /></button></div>
    <h3><i>1</i>Tu canción</h3><div className="e-pick" role="radiogroup" aria-label="Tu canción">{MINE.map((m, i) => <button type="button" role="radio" aria-checked={i === pick} key={m.id} className={i === pick ? 'is-on' : ''} onClick={() => setPick(i)}><Art s={m} /><span>{m.t}</span></button>)}</div>
    <h3><i>2</i>Qué se ve mientras suena</h3><div className="e-opts" role="radiogroup" aria-label="Qué se ve"><Opt v={see} set={setSee} k="letra" n="words" t="La letra" d="Como un karaoke" /><Opt v={see} set={setSee} k="yt" n="yt" t="Tu video" d="El de YouTube" /><Opt v={see} set={setSee} k="pic" n="pic" t="La portada" d="Se mueve con la música" /></div>
    <h3><i>3</i>Quién la puede oír</h3><div className="e-opts" role="radiogroup" aria-label="Quién la oye"><Opt v={who} set={setWho} k="todos" n="world" t="Todos" d="Sale en Descubrir" /><Opt v={who} set={setWho} k="link" n="link" t="Con el enlace" d="A quien se lo mandes" /><Opt v={who} set={setWho} k="yo" n="lock" t="Solo yo" d="Para probar" /></div>
    <label className="e-own"><input type="checkbox" defaultChecked />La canción es mía o tengo permiso para mostrarla</label></div>
    <div className="e-prev"><Stage s={s} words={['Suena la tarde', 'en mi piano viejo']}><span /></Stage><p>Así la van a ver. La historia, los créditos y si buscas músicos se agregan después, si quieres.</p><button type="button" className="l-btn is-main">Subir al escenario</button></div></div></div>;
}
const Link = () => <div className="e-solo"><Stage s={MINE[0]} words={['Suena la tarde', 'en mi piano viejo']} ><button type="button" className="l-btn is-main"><I n="play" />Escuchar</button><button type="button" className="l-btn"><I n="clap" />34</button><button type="button" className="l-btn"><I n="share" />Compartir</button><button type="button" className="l-btn"><Yt />Su canal</button></Stage><a className="e-made">Hecho en Studio 9:36 · <b>Crea la tuya</b></a></div>;

function App({ view }) { const [v, go] = useState(view); return <div className="e-app">{v === 'enlace' ? <Link /> : v === 'inicio' ? <Home go={go} /> : <><Mine go={go} />{v === 'publicar' && <Pub go={go} />}</>}</div>; }
let root = null; window.Maqueta = (view) => { const box = document.querySelector('.l-stage'), d = document.createElement('div'); root?.unmount(); document.querySelector('.e-host')?.remove(); d.className = 'e-host'; box.style.display = 'none'; box.after(d); root = createRoot(d); flushSync(() => root.render(<App key={view} view={view} />)); };
