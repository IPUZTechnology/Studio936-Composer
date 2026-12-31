// Propuesta: revisión y aprobación antes de publicar. Tres pantallas (#revision, #enviar, #mias) con las piezas reales de la Librería.
// Los artistas, las canciones y los mensajes son inventados. Aquí nada se guarda ni se envía.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Ico, Btn, Cover, see, KINDS } from '../../libreria/src/piezas.jsx';

const song = (id, title, author, escena, colores) => ({ ...see('compositions', { id, title, author, art: { escena, colores } }), by: author });
const S = { faro: song('r1', 'Faro de sal', 'Marina Duarte', 'mar', 'oceano'), patio: song('r2', 'El patio de mi abuela', 'Los del Solar', 'flor', 'oro'), rio: song('r3', 'Río arriba', 'Tomás Arce', 'rio', 'menta'), nube: song('r4', 'La nube preguntona', 'Coro Semilla', 'aurora', 'uva'), calle: song('r5', 'Calle encendida', 'Marina Duarte', 'ciudad', 'neon'), ultimo: song('r6', 'Último bus', 'Marina Duarte', 'ruta', 'atardecer') };
const MENU = [['Inicio', 'inicio'], ['Composiciones', 'comp'], ['Álbumes', 'album'], ['Audios', 'audio'], ['Karaokes', 'kara'], ['Rockola', 'rock'], ['Radio', 'radio'], ['Escenario', 'esc'], ['Mis lanzamientos', 'sube']];
const Face = ({ n, big, c = '#8fa8ff' }) => <i className={'q-face' + (big ? ' is-big' : '')} style={{ '--c': c }} aria-hidden="true">{n[0]}</i>;
const Seg = ({ v, set, all, label }) => <div className="q-seg" role="group" aria-label={label}>{all.map((x) => <button type="button" key={x} aria-pressed={v === x} className={v === x ? 'is-on' : ''} onClick={() => set?.(x)}>{x}</button>)}</div>;
const Wave = ({ at = .36, note }) => <div className="v-wave" aria-hidden="true">{Array.from({ length: 150 }, (_, i) => { const p = i / 150, h = 16 + 84 * Math.abs(Math.sin(i * 1.7) * .5 + Math.sin(i * .43) * .5) * (p < .1 ? .35 : p > .62 && p < .7 ? .5 : 1); return <s key={i} className={p < at ? 'is-past' : ''} style={{ height: h + '%' }} />; })}{note && <b style={{ '--x': note }}><Ico n="editar" /></b>}</div>;

function Shell({ on, back = 'Estudio', team, find, children, add }) {
  return <div className="l-lib"><nav className="l-side" aria-label="Librería"><div className="l-brand"><img src="docs/Studio_936_logo.png" alt="Studio 9:36" /><span>Librería</span></div>
    {MENU.map(([t, i]) => <button type="button" key={t} className={on === t ? 'is-on' : ''}><Ico n={i} /><span>{t}</span></button>)}
    <button type="button" className="l-desk"><Ico n="dj" /><span>Consola DJ</span></button><button type="button" className="l-desk"><Ico n="lazo" /><span>Looper</span></button>
    {team && <button type="button" className={'l-owner' + (on === 'Revisión' ? ' is-on' : '')}><Ico n="listo" /><span>Revisión</span><b>4</b></button>}{team && <button type="button"><Ico n="escudo" /><span>Cuentas y permisos</span></button>}
    <button type="button" className="l-cloud"><Ico n="nube" /><span><strong>{team ? 'Rafael' : 'Marina Duarte'}</strong>Guardado en la nube</span></button></nav>
    <div className="l-body" role="main"><div className="l-top"><button type="button" className="l-back"><Ico n="volver" />Volver · {back}</button><label className="l-find"><Ico n="buscar" /><input placeholder={find} aria-label="Buscar" /></label>{add}</div><div className="l-scroll">{children}</div></div></div>;
}

// 1. El equipo: oír, leer y clasificar.
const QUEUE = [[S.faro, 'Hoy', ''], [S.patio, 'Ayer', 'Segunda vez'], [S.nube, 'Hace 2 días', 'Para niños'], [S.rio, 'Hace 3 días', 'Artista nuevo']];
const LINES = [['Se fue la tarde detrás del muelle', 0], ['y en tu ventana quedó la luz', 0], ['Yo soy el faro que no se duerme', 1], ['el que te espera cuando no estás', 2]];
const CLASS = [['Se publica', 'listo', 'Está lista así'], ['Se publica, con recomendaciones', 'letra', 'Sale, y le damos ideas'], ['Por arreglar', 'editar', 'Todavía no sale'], ['No va con nosotros', 'cerrar', 'Se le explica por qué']];
// El criterio del estudio (requisitos 4 y 5 del Owner). El género no cuenta.
const ASK = [['¿Es bueno?', 'Canta, toca o escribe con verdad', 0], ['¿Nos gusta?', 'La volveríamos a oír', 0], ['¿Quiere compartir?', 'Con ganas de mostrar su música', 0], ['¿Cuida a quien oye?', 'Lenguaje, impacto y niños', 0]];
const Ask = ({ q }) => { const [v, set] = useState(q[2]); return <div><span><strong>{q[0]}</strong><small>{q[1]}</small></span><div className="q-seg" role="group" aria-label={q[0]}>{['Sí', 'A medias', 'No'].map((t, i) => <button type="button" key={t} aria-pressed={v === i} className={v === i ? 'is-on' : ''} onClick={() => set(i)}>{t}</button>)}</div></div>; };
function Review() {
  const [k, set] = useState(1), [who, setWho] = useState('Para todos');
  return <Shell on="Revisión" team find="Busca por canción o artista"><div className="v-page"><section className="v-queue"><div className="q-head"><h2>Revisión</h2></div><Seg label="Cuáles ver" v="Por revisar" all={['Por revisar', 'Respondidas']} />
    {QUEUE.map(([x, t, tag], i) => <button type="button" key={x.id} className={'v-item' + (i ? '' : ' is-on')}><Cover x={x} /><span><strong>{x.title}</strong><small>{x.by}</small><small>{t}{tag && <em>{tag}</em>}</small></span></button>)}</section>
    <section className="v-hear"><div className="v-song"><Cover x={S.faro} /><div><h1>{S.faro.title}</h1><p>{S.faro.by}</p><small>Versión 1 · Balada · 3:42 · Máster WAV de 24 bits</small></div></div>
      <div className="v-play"><button type="button" className="v-go" aria-label="Pausa"><i /><i /></button><span className="l-time">1:20</span><Wave note=".49" /><span className="l-time">3:42</span></div>
      <div className="v-words">{LINES.map(([t, s]) => <p key={t} className={s === 1 ? 'is-now' : s ? '' : 'is-past'}>{t}</p>)}</div>
      <div className="v-note"><Ico n="editar" /><span><b>1:49</b>La voz queda un poco tapada por el piano en este coro.</span><Btn n="mas">Nota en 1:20</Btn></div>
      <div className="v-crit"><b>Nuestro criterio</b><div>{ASK.map((q) => <Ask key={q[0]} q={q} />)}</div></div></section>
    <aside className="q-side v-side" aria-label="Clasificar"><div className="q-id"><Face n="Marina" c="#ff8fc4" /><div><h3>Marina Duarte</h3><small>Aprobada · 1 canción publicada</small></div><button type="button" className="l-link">Conocerla</button></div>
      <div className="q-f"><b>Lo que declaró</b><div className="v-facts">{[['Letra y música', 'Marina Duarte'], ['Intérpretes', 'Marina Duarte, Tomás Arce'], ['Uso de IA', 'La batería'], ['Muestras o canciones de otros', 'Ninguna'], ['Participa un menor', 'No']].map(([a, b]) => <p key={a}><span>{a}</span><strong>{b}</strong></p>)}</div></div>
      <div className="q-f"><b>Clasificación</b><div className="v-class" role="radiogroup" aria-label="Clasificación">{CLASS.map(([t, i, d], n) => <button type="button" role="radio" aria-checked={k === n} key={t} data-n={n} className={k === n ? 'is-on' : ''} onClick={() => set(n)}><Ico n={i} /><span><strong>{t}</strong><small>{d}</small></span></button>)}</div></div>
      <div className="q-f"><b>Para quién es</b><Seg label="Para quién es" v={who} set={setWho} all={['Para todos', 'Explícita', 'Para niños']} /></div>
      <label className="l-field v-msg"><span>Mensaje para Marina</span><textarea rows="3" defaultValue="Nos encantó tu voz y la letra. Para la próxima, baja un poco el piano en el coro." /></label>
      <Btn main n="sube">Aprobar y responder</Btn></aside></div></Shell>;
}

// 2. El artista: enviar a revisión.
const Tick = ({ ok, children }) => <li className={ok ? 'is-ok' : ''}><Ico n={ok ? 'listo' : 'puntos'} />{children}</li>;
const Field = ({ l, v }) => <label className="l-field"><span>{l}</span><input defaultValue={v} /></label>;
function Send() {
  return <Shell on="Mis lanzamientos" back="Mis lanzamientos" find="Busca en tus lanzamientos"><div className="v-send"><div className="v-form"><div className="q-head"><h2>Enviar a revisión</h2><p>La oímos completa y te respondemos aquí. La canción siempre es tuya.</p></div>
    <section><h3><i>1</i>Tu canción</h3><div className="v-got"><Cover x={S.faro} /><span><strong>{S.faro.title}</strong><small>Máster de hoy, 5:12 p. m. · 3:42 · WAV de 24 bits</small></span><Btn n="audio">Oír</Btn><Btn>Cambiar</Btn></div></section>
    <section><h3><i>2</i>Quién la hizo</h3><div className="v-row"><Field l="Letra" v="Marina Duarte" /><Field l="Música" v="Marina Duarte" /><Field l="Intérpretes" v="Marina Duarte, Tomás Arce" /></div></section>
    <section><h3><i>3</i>Cuéntanos de la canción</h3><div className="v-asks">{[['¿Usa partes de otra canción?', ['No', 'Sí, con permiso'], 'No'], ['¿Usaste IA?', ['No', 'En una parte', 'En casi todo'], 'En una parte'], ['¿Tiene lenguaje explícito?', ['No', 'Sí'], 'No'], ['¿Es para niños?', ['No', 'Sí'], 'No'], ['¿Participa un menor de edad?', ['No', 'Sí'], 'No']].map(([t, all, v]) => <div key={t}><span>{t}</span><Seg label={t} v={v} all={all} /></div>)}</div><Field l="¿En qué parte usaste IA?" v="El ritmo de la batería. La voz, la letra y el piano son míos." /></section>
    <label className="v-own"><input type="checkbox" defaultChecked /><span>La canción es mía y autorizo a Studio 9:36 a representarme para publicarla.<small>Si la aprobamos, firmas el acuerdo antes de que salga.</small></span></label></div>
    <aside className="q-side v-look"><Cover x={S.faro} text /><ul><Tick ok>Máster listo para las tiendas</Tick><Tick ok>Letra completa</Tick><Tick ok>Autores e intérpretes</Tick><Tick>Si puedes, sube una portada más grande</Tick></ul><Btn n="foto">Cambiar la portada</Btn><Btn main n="sube">Enviar a revisión</Btn><small>Si después cambias el audio, la letra o la portada, la revisamos otra vez.</small></aside></div></Shell>;
}

// 3. El artista: en qué va cada una y qué le dijeron.
const Way = ({ at }) => <ol className="v-way">{['Enviada', 'Revisada', 'En camino', 'En tiendas'].map((t, i) => <li key={t} className={i < at ? 'is-ok' : i === at ? 'is-now' : ''}><i>{i < at && <Ico n="listo" />}</i>{t}</li>)}</ol>;
const Mine = ({ x, tag, n, at, when, say, children }) => <article className="v-mine"><Cover x={x} /><div><header><h3>{x.title}</h3><em data-n={n}>{tag}</em><small>{when}</small></header><Way at={at} />{say && <blockquote><b>Studio 9:36</b>{say}</blockquote>}</div>{children && <footer>{children}</footer>}</article>;
function Releases() {
  return <Shell on="Mis lanzamientos" find="Busca en tus lanzamientos" add={<Btn main n="mas" className="l-add">Enviar una canción</Btn>}><div className="q-head"><h2>Mis lanzamientos</h2><p>En qué va cada canción y qué te respondimos.</p></div><div className="v-mines">
    <Mine x={S.calle} tag="Por arreglar" n="2" at={1} when="Respondida hoy" say="Tiene mucha fuerza y queremos sacarla. En el segundo verso hay una frase que puede herir a alguien; mira la nota en 0:58. Cuéntanos si la quieres cambiar."><Btn main n="editar">Ver la nota y arreglar</Btn><Btn n="sube">Enviar otra vez</Btn></Mine>
    <Mine x={S.faro} tag="Aprobada, con recomendaciones" n="1" at={2} when="Respondida ayer" say="Nos encantó tu voz y la letra. Para la próxima, baja un poco el piano en el coro."><Btn main n="letra">Firmar el acuerdo</Btn></Mine>
    <Mine x={S.ultimo} tag="En tiendas" n="0" at={4} when="Desde el 12 de diciembre"><Btn n="fuera">Ver dónde suena</Btn></Mine></div></Shell>;
}
const V = { enviar: Send, mias: Releases }[location.hash.slice(1)] || Review; createRoot(document.getElementById('s936LibraryPanel')).render(<V />);
