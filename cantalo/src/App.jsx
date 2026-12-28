// Cántalo — la pantalla, en React. Todo el acomodo es con flexbox (cantalo.css).
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { act, store, read, INSTRUMENTS as I, VISUAL as V, ICON, IDEAS } from './sesion.js';

const Btn = ({ on, children, ...p }) => <button type="button" className={on ? 'on' : undefined} aria-pressed={on} {...p}>{children}</button>;

// Muestra el movimiento al instante, pero solo avisa al soltar: cada cambio rehace las notas.
function Commit({ value, onCommit, ...p }) {
  const [v, set] = useState(value), ref = useRef(null), done = useRef(onCommit); done.current = onCommit;
  useEffect(() => set(value), [value]);
  useEffect(() => { const el = ref.current, f = () => { done.current(+el.value); set(read().S && el.type === 'number' ? read().S.bpm : +el.value); }; el.addEventListener('change', f); return () => el.removeEventListener('change', f); }, []);
  return <input ref={ref} value={v} onChange={(e) => set(e.target.value)} {...p} />;
}
const Slide = ({ label, low, high, ...p }) => <label className="slide">{label}<Commit type="range" min="0" max="100" {...p} /><span><small>{low}</small><small>{high}</small></span></label>;

function Header({ m }) {
  const { S, ui } = m, f = S.found, name = (r, minor, flat) => (flat ? V.ESb : V.ES)[r] + (minor ? ' menor' : ' mayor');
  return <header>
    {m.inHome && <button type="button" id="back" onClick={act.back}>← Volver al estudio</button>}
    <img src="logo.png" alt="Studio 9:36" width="58" height="57" />
    <h1>Cántalo</h1>
    {m.inHome && <button type="button" id="dock" onClick={act.dock}>{ui.abajo ? 'Pantalla completa' : 'Abajo, con mis canales'}</button>}
    <div className="song">
      <label className="fld">Tempo <span className="step"><button type="button" id="slower" aria-label="Más lento" onClick={() => act.tempo(S.bpm - 2)}>−</button><Commit id="bpm" type="number" min="40" max="220" inputMode="numeric" value={S.bpm} onCommit={act.tempo} /><button type="button" id="faster" aria-label="Más rápido" onClick={() => act.tempo(S.bpm + 2)}>+</button></span></label>
      <label className="fld">Tonalidad <select id="key" value={S.key} onChange={(e) => act.key(e.target.value)}>
        <option value="auto">{'Automática' + (f ? ': ' + name(f.root, f.minor, V.flats(f)) : '')}</option><option value="libre">Libre, sin ajustar a escala</option>
        {Array.from({ length: 12 }, (_, r) => [<option key={r + 'M'} value={r + '.M'}>{name(r, false)}</option>, <option key={r + 'm'} value={r + '.m'}>{name(r, true)}</option>])}
      </select></label>
      <label className="check"><input type="checkbox" id="phones" checked={ui.phones} onChange={() => act.toggle('phones')} /> Uso audífonos</label>
    </div>
  </header>;
}

const Instruments = ({ m }) => <nav id="insts" aria-label="Instrumento del canal">
  {Object.entries(I).map(([id, i]) => <Btn key={id} data-i={id} on={id === m.t.inst} disabled={m.rec} style={{ '--k': i.color }} onClick={() => act.inst(id)}>
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[id]} /></svg>{i.nombre}
  </Btn>)}
</nav>;

function Stage({ m }) {
  const cv = useRef(null), { ui } = m, counting = ui.count != null;
  useEffect(() => {
    act.canvas(cv.current); const ro = new ResizeObserver(act.redraw); ro.observe(cv.current);
    if (document.fonts) document.fonts.load('60px "Noto Music"', '𝄞♯').then(act.redraw, () => {});
    return () => { ro.disconnect(); act.canvas(null); };
  }, []);
  return <section id="stage" className={m.rec ? 'live' : undefined} aria-label="Lo que cantas">
    <div className="bar">
      <div id="now"><b id="nname">{ui.name}</b><span id="nsub">{ui.sub}</span>{ui.tune != null && <i id="tune"><em style={{ marginLeft: ui.tune + '%' }} /></i>}</div>
      <div id="views" role="group" aria-label="Forma de verlo">{[['staff', 'Pentagrama'], ['ribbon', 'Cinta de notas'], ['scene', 'Escenario']].map(([v, n]) => <Btn key={v} data-v={v} on={m.view === v} onClick={() => act.view(v)}>{n}</Btn>)}</div>
    </div>
    {counting && <div id="count">{ui.count}</div>}
    <canvas id="cv" ref={cv} hidden={counting} tabIndex={0} onPointerDown={act.down} onPointerMove={act.move} onPointerUp={act.up} onPointerCancel={act.up} onDoubleClick={act.add_note} onKeyDown={act.keys} aria-label="Notas de la melodía. Arrastra una nota para moverla y su final para alargarla. Doble clic en un espacio vacío para agregar una. Flechas izquierda y derecha para elegir, arriba y abajo para cambiarla." />
  </section>;
}

function Deck({ m }) {
  const { ui } = m, pick = (e) => { const f = e.target.files[0]; e.target.value = ''; act.file(f); };
  return <section id="deck">
    <button type="button" id="rec" className={m.rec ? 'on' : undefined} onClick={act.record}><i /><span>{m.rec ? 'Terminar' : 'Grabar'}</span></button>
    <button type="button" id="play" disabled={m.rec} onClick={act.play}>{ui.loading ? 'Cargando…' : m.playing ? 'Parar' : 'Escuchar'}</button>
    <label className="check"><input type="checkbox" id="loop" checked={ui.loop} onChange={() => act.toggle('loop')} /> Repetir</label>
    <div className="from" role="group" aria-label="De dónde viene el sonido">{[['boca', 'Con la boca'], ['cable', 'Instrumento o Flow 8'], ['midi', 'Teclado MIDI']].map(([s, n]) => <Btn key={s} data-s={s} on={m.src === s} onClick={() => act.source(s)}>{n}</Btn>)}</div>
    {m.src === 'cable' && <label className="fld">Entrada <select id="dev" value={m.dev} onChange={(e) => act.device(e.target.value)}><option value="">Predeterminada</option>{ui.devices.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select></label>}
    <label className="up">Subir audio<input type="file" id="file" accept="audio/*" onChange={pick} /></label>
  </section>;
}

function ToLane({ m }) {
  const { ui, song, t } = m, l = m.lanes.find((k) => k.id === ui.lane);
  // Desde el panel de batería no se escoge canal ni compás: los golpes vuelven al panel y allá se afinan.
  if (ui.panel && m.c.golpes) return <section id="to">
    <b id="stitle">{song.title}</b><span className="fld">Hazla con la boca y llévala a la cuadrícula para afinarla.</span>
    <button type="button" id="deliver" disabled={!t.notes.length || !!t.demo || m.rec} onClick={act.deliver}>Llevar al panel de batería</button>
  </section>;
  return <section id="to">
    <b id="stitle">{song.title}</b>
    <label className="fld">Sección <select id="ssec" value={ui.sec} onChange={(e) => act.section(e.target.value)}>{song.sections.map((p) => <option key={p.key} value={p.key}>{p.label} ({p.bars} compases)</option>)}</select></label>
    <label className="fld">Canal <select id="slane" value={ui.lane} onChange={(e) => act.lane(e.target.value)}>{m.lanes.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
    {m.section && <label className="fld">Desde el compás <select id="sat" value={Math.floor(ui.at)} onChange={(e) => act.at(+e.target.value)}>{Array.from({ length: m.section.bars }, (_, i) => <option key={i} value={i}>{i + 1}</option>)}</select></label>}
    <button type="button" id="deliver" disabled={!m.section || !t.notes.length || !!t.demo || m.rec || ui.delivering} onClick={act.deliver}>{ui.delivering ? 'Preparando…' : l && l.id === 'guia' ? (ui.sure ? 'Sí, reemplazar la melodía' : 'Escribir en la melodía') : (m.inLane ? 'Actualizar el canal ' : 'Poner en el canal ') + (l ? l.label : '')}</button>
    {m.inLane && <button type="button" id="undeliver" disabled={m.rec || ui.delivering} onClick={act.undeliver}>Quitar del canal</button>}
  </section>;
}

function Shape({ m }) {
  const { t, ui } = m, [want, setWant] = useState(''), note = t.notes[m.sel], drums = !!m.c.golpes;
  return <section id="shape">
    <div className="col">
      <h2>Arreglo</h2>
      <Slide label="¿Cuánto lo corrijo?" low="Como lo canté" high="Perfecto" id="amount" step="5" value={t.amount} disabled={!t.raw} onCommit={act.amount} />
      {!drums && <Slide label="Separar notas repetidas" low="Ligadas" high="Muy separadas" id="split" step="10" value={t.split} disabled={!m.hasTake} onCommit={act.split} />}
      {!drums && <div className="row"><button type="button" id="odown" disabled={!t.raw} onClick={() => act.octave(-12)}>Bajar una octava</button><button type="button" id="oup" disabled={!t.raw} onClick={() => act.octave(12)}>Subir una octava</button></div>}
      {m.hasTake && <div className="row" id="sound" role="group" aria-label="Qué suena"><Btn data-o="inst" on={t.sound === 'inst'} onClick={() => act.sound('inst')}>Suena el instrumento</Btn><Btn data-o="real" on={t.sound === 'real'} onClick={() => act.sound('real')}>Suena mi grabación</Btn></div>}
      <p id="fix">{t.fix}</p>
    </div>
    <div className="col">
      <h2>¿Con qué idea?</h2>
      <div className="row" id="ideas">{Object.entries(IDEAS).filter(([id]) => !drums || ['normal', 'suave', 'eco'].includes(id)).map(([id, n]) => <Btn key={id} data-d={id} on={id === t.idea} disabled={!t.raw || m.rec} onClick={() => act.idea(id)}>{n}</Btn>)}</div>
      {ui.helper && <form id="ask" onSubmit={(e) => { e.preventDefault(); if (want.trim()) act.ask(want.trim()); }}><label htmlFor="want">Dile tu idea al auxiliar</label><div className="row"><input id="want" maxLength={240} placeholder="Más triste, como una balada" value={want} onChange={(e) => setWant(e.target.value)} /><button disabled={ui.thinking}>{ui.thinking ? 'Pensando…' : 'Hacerlo'}</button></div></form>}
      <h2>Nota elegida</h2>
      <div className="row" id="edit">{[['up', 'Subir'], ['down', 'Bajar'], ['long', 'Alargar'], ['short', 'Acortar'], ['del', 'Borrar']].map(([e, n]) => <button type="button" key={e} data-e={e} disabled={!note} onClick={() => act.edit(e)}>{n}</button>)}<button type="button" id="undo" disabled={!m.canUndo} onClick={act.undo}>Deshacer</button></div>
      {m.c.sinte && <div id="tone"><h2>Moldea el sonido</h2>{[['brillo', 'Brillo', 'Oscuro', 'Brillante'], ['ataque', 'Entrada', 'De golpe', 'Suave'], ['mueve', 'Movimiento', 'Quieto', 'Ondulado']].map(([k, n, a, b]) => <Slide key={k} id={k} label={n} low={a} high={b} value={t.tone[k]} onCommit={(v) => act.tone(k, v)} />)}</div>}
    </div>
  </section>;
}

const Voice = ({ m }) => <section id="studio">
  <h2>Con tu melodía</h2>
  <div className="row"><button type="button" id="bring" disabled={!m.section || !m.section.notes || !!m.c.golpes} onClick={act.bring}>Traer la melodía</button><button type="button" id="send" disabled={!m.section || !!m.c.golpes} onClick={act.send}>{m.ui.sure ? 'Sí, reemplazarla en ' + m.section.label : 'Escribir esta idea en la guía'}</button>{m.canUnsend && <button type="button" id="unsend" onClick={act.unsend}>Deshacer en la guía</button>}</div>
  <p id="snote">{m.ui.note}</p>
</section>;

function Track({ k, i, m }) {
  const cv = useRef(null), n = I[k.inst].nombre;
  useEffect(() => { V.mini(cv.current, k.notes, I[k.inst].color, m.length); }, [k.notes, k.inst, m.length, m.canUndo, m.S]);
  return <div className={'tr' + (i === m.S.cur ? ' sel' : '')} style={{ '--c': I[k.inst].color }}>
    <button type="button" className="nm" onClick={() => act.track(i, 'sel')}>{n}{k.demo ? ' (ejemplo)' : ''}</button><canvas ref={cv} aria-hidden="true" />
    <button type="button" className={'sq' + (k.mute ? ' on' : '')} aria-pressed={k.mute} aria-label={'Silenciar ' + n} onClick={() => act.track(i, 'mute')}>M</button>
    <button type="button" className={'sq' + (k.solo ? ' on' : '')} aria-pressed={k.solo} aria-label={'Solo ' + n} onClick={() => act.track(i, 'solo')}>S</button>
    <input type="range" min="0" max="100" value={k.vol} aria-label={'Volumen ' + n} onChange={(e) => act.volume(i, +e.target.value)} />
    <button type="button" disabled={m.rec} aria-label={'Quitar canal ' + n} onClick={() => act.track(i, 'del')}>Quitar</button>
  </div>;
}

function App() {
  useSyncExternalStore(store.subscribe, store.snapshot);
  const m = read(); useEffect(() => { document.documentElement.style.setProperty('--c', m.c.color); }, [m.c.color]);
  useEffect(() => { document.documentElement.classList.toggle('abajo', m.ui.abajo); act.redraw(); }, [m.ui.abajo]);
  return <>
    <Header m={m} />
    <Instruments m={m} />
    <main>
      <div id="work"><Stage m={m} /><p id="say" role="status">{m.ui.say}</p><Deck m={m} />{m.inHome && <ToLane m={m} />}</div>
      <aside>
        <Shape m={m} />{m.inHome && <Voice m={m} />}
        <section id="mix"><h2>Canales de Cántalo</h2><div id="tracks">{m.S.tracks.map((k, i) => <Track key={k.id} k={k} i={i} m={m} />)}</div><button type="button" id="add" disabled={m.rec} onClick={act.add}>+ Canal</button></section>
        <footer>Sonidos: <a href="https://github.com/nbrosowsky/tonejs-instruments">tonejs-instruments</a>, licencia CC BY 3.0. Guitarras: Meta Open Sound y Karoryfer, dominio público. Batería: Virtuosity Drums (Versilian Studios y Karoryfer), dominio público. Batería rock: MuldjordKit de Lars Muldjord, CC BY 4.0, mezcla y golpes elegidos por Studio 936; si publicas una canción con ella, pon en los créditos «Drum samples provided by DrumGizmo.org».</footer>
      </aside>
    </main>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
