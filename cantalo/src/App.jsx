// Cántalo — la pantalla, en React. Todo el acomodo es con flexbox (cantalo.css).
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { act, store, read, seVe, INSTRUMENTS as I, VISUAL as V, IDEAS } from './sesion.js';

const Btn = ({ on, children, ...p }) => <button type="button" className={on ? 'on' : undefined} aria-pressed={on} {...p}>{children}</button>;

// Muestra el movimiento al instante, pero solo avisa al soltar: cada cambio rehace las notas.
function Commit({ value, onCommit, ...p }) {
  const [v, set] = useState(value), ref = useRef(null), done = useRef(onCommit); done.current = onCommit;
  useEffect(() => set(value), [value]);
  useEffect(() => { const el = ref.current, f = () => { done.current(+el.value); set(read().S && el.type === 'number' ? seVe(read().S.bpm) : +el.value); }; el.addEventListener('change', f); return () => el.removeEventListener('change', f); }, []);
  return <input ref={ref} value={v} onChange={(e) => set(e.target.value)} {...p} />;
}
const Slide = ({ label, low, high, value, ...p }) => <label className="ct-slide"><b>{label}</b><span>{low}</span><Commit type="range" min="0" max="100" value={value} {...p} /><span>{high}</span></label>;

const G = { atras: 'M15 5l-7 7 7 7', abre: 'M6 9l6 6 6-6', sube: 'M6 15l6-6 6 6', mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3', cable: 'M4 12h5M9 8v8h4a4 4 0 0 0 0-8zM17 12h3', midi: 'M3 6h18v12H3zM9 6v7M15 6v7M9 13v5M15 13v5', archivo: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', trae: 'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z', play: 'M7 4v16l13-8z', para: 'M6 6h12v12H6z', menos: 'M5 12h14', mas: 'M5 12h14M12 5v14', borra: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', vuelve: 'M9 14l-5-5 5-5M4 9h9a6 6 0 0 1 0 12h-3', ok: 'M5 13l5 5L20 7', pent: 'M3 6h18M3 10h18M3 14h18M3 18h18', cinta: 'M3 8h7M12 13h5M8 18h9', esc: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', ajusta: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5v6M9 13v6', idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.800V15h7v-1.200A6 6 0 0 0 12 3z', onda: 'M3 12h3l3-7 5 14 3-7h4', capas: 'M12 4l9 5-9 5-9-5zM3 14l9 5 9-5', letra: 'M4 6h16M4 11h16M4 16h9', bucle: 'M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4', abajo: 'M4 4h16v16H4zM4 13h16', fones: 'M4 15v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z' };
const Ico = ({ n, fill }) => <svg viewBox="0 0 24 24" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={G[n]} /></svg>;
// El dibujo de cada instrumento es el mismo de todo el estudio (js/iconos.js).
const ART = { saxo: 'saxo', violin: 'violin', electrica: 'guitarra', acustica: 'acustica', espanola: 'acustica', bajo: 'bajo', piano: 'piano', bateria: 'bateria', bateriaRock: 'bateria', rhodes: 'teclado', sinte: 'teclado', colchon: 'pads' };
function Art({ id, big }) { const r = useRef(null); useLayoutEffect(() => { const a = window.Studio936Iconos?.art(ART[id] || id, big); r.current.replaceChildren(...(a ? [a] : [])); }, [id, big]); return <span className="ct-ico" ref={r} aria-hidden="true" />; }
const Seg = ({ list, on, set, label, off, id }) => <div className="ct-seg" id={id} role="group" aria-label={label}>{list.filter(Boolean).map(([k, t, ic, name]) => <button type="button" key={k} data-k={k} aria-pressed={on === k} aria-label={name || t} title={t ? undefined : name} disabled={off} onClick={() => set(k)}>{ic && <Ico n={ic} />}{t}</button>)}</div>;
const Check = ({ on, set, ic, children, ...p }) => <button type="button" className="ct-check" role="switch" aria-checked={!!on} onClick={set} {...p}><i aria-hidden="true" />{ic && <Ico n={ic} />}{children}</button>;
const Pill = ({ k, v, art, open, ...p }) => <button type="button" className="ct-pill" aria-expanded={open} {...p}>{art && <Art id={art} />}<span>{k && <small>{k}</small>}<b>{v}</b></span><Ico n={open ? 'sube' : 'abre'} /></button>;

const Insts = ({ m }) => <div className="ct-insts" id="insts" role="group" aria-label="Instrumento">{Object.entries(I).map(([id, i]) => <button type="button" key={id} data-i={id} aria-pressed={id === m.t.inst} disabled={m.rec} style={{ '--k': i.color }} onClick={() => act.inst(id)}><Art id={id} /><b>{i.nombre}</b></button>)}</div>;

function Top({ m, made }) {
  const { S, ui } = m, f = S.found, name = (r, minor, flat) => (flat ? V.ESb : V.ES)[r] + (minor ? ' menor' : ' mayor'), auto = f ? name(f.root, f.minor, V.flats(f)) : 'Automática', key = S.key === 'auto' ? auto : S.key === 'libre' ? 'Libre' : name(+S.key.split('.')[0], S.key.endsWith('m')), P = (k) => ({ open: ui.open === k, onClick: () => act.open(k), disabled: m.rec, id: 'p-' + k });
  return <>
    <div className="ct-top">
      {m.inHome ? <button type="button" id="back" className="ct-b" onClick={act.back}><Ico n="atras" />Volver al estudio</button> : null}
      <h1>Cántalo</h1>{made && <Pill art={m.t.inst} v={m.c.nombre} aria-label={'Instrumento: ' + m.c.nombre + '. Cambiar'} {...P('inst')} />}
      <div className="ct-end">
        <Pill k="Tempo" v={seVe(S.bpm)} {...P('tempo')} /><Pill k="Tonalidad" v={key} {...P('tono')} />
        {m.inHome && !ui.panel && m.section && <Pill k="Dónde queda" v={m.section.label + ' · compás ' + (Math.floor(ui.at) + 1)} {...P('lugar')} />}
        {m.inHome && <button type="button" id="dock" className="ct-b is-sq" aria-pressed={ui.abajo} aria-label={ui.abajo ? 'Pantalla completa' : 'Abajo, con mis canales a la vista'} title={ui.abajo ? 'Pantalla completa' : 'Abajo, con mis canales a la vista'} onClick={act.dock}><Ico n="abajo" /></button>}
      </div>
    </div>
    {ui.open && <div className="ct-open">
      {ui.open === 'inst' && <Insts m={m} />}
      {ui.open === 'tempo' && <><b>Tempo</b><div className="ct-step"><button type="button" id="slower" aria-label="Más lento" onClick={() => act.tempo(seVe(S.bpm) - 2)}><Ico n="menos" /></button><Commit id="bpm" aria-label="Tempo" type="number" min="40" max="220" inputMode="numeric" value={seVe(S.bpm)} onCommit={act.tempo} /><button type="button" id="faster" aria-label="Más rápido" onClick={() => act.tempo(seVe(S.bpm) + 2)}><Ico n="mas" /></button></div>{m.inHome && m.song.bpm !== S.bpm && <button type="button" className="ct-b" onClick={() => act.tempo(seVe(m.song.bpm))}>Volver al de la canción: {seVe(m.song.bpm)}</button>}</>}
      {ui.open === 'tono' && <><b>Tonalidad</b><select id="key" aria-label="Tonalidad" value={S.key} onChange={(e) => act.key(e.target.value)}><option value="auto">{'Automática' + (f ? ': ' + auto : '')}</option><option value="libre">Libre, sin ajustar a escala</option>{Array.from({ length: 12 }, (_, r) => [<option key={r + 'M'} value={r + '.M'}>{name(r, false)}</option>, <option key={r + 'm'} value={r + '.m'}>{name(r, true)}</option>])}</select><span>La oigo de lo que cantas. Si no es, escógela tú.</span></>}
      {ui.open === 'lugar' && m.section && <><label>Sección <select id="ssec" value={ui.sec} onChange={(e) => act.section(e.target.value)}>{m.song.sections.map((p) => <option key={p.key} value={p.key}>{p.label} ({p.bars} compases)</option>)}</select></label><label>Desde el compás <select id="sat" value={Math.floor(ui.at)} onChange={(e) => act.at(+e.target.value)}>{Array.from({ length: m.section.bars }, (_, i) => <option key={i} value={i}>{i + 1}</option>)}</select></label><label>Canal <select id="slane" value={ui.lane} onChange={(e) => act.lane(e.target.value)}>{m.lanes.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label></>}
    </div>}
  </>;
}

function Sing({ m }) {
  const { ui, c } = m, file = useRef(null), drums = !!c.golpes, mouth = m.src === 'boca', pick = (e) => { const f = e.target.files[0]; e.target.value = ''; act.file(f); }, tune = m.inHome && m.section && m.section.notes > 0 && !drums;
  return <div className="ct-sing">
    <div className="ct-hero"><div className="ct-art"><Art id={m.t.inst} big /></div><div className="ct-call">
      <h2>{m.src !== 'boca' ? 'Toca tu idea' : drums ? 'Hazla con la boca' : 'Canta tu idea'}</h2>
      <p>{drums ? (mouth ? '«Pum» es el bombo, «ka» el redoblante y «ts» el platillo.' : 'Cada golpe queda en su pieza.') : 'Sale con ' + c.art + ', ' + (m.src === 'midi' ? 'a tiempo.' : 'afinada y a tiempo.')}</p>
      <div className="ct-recrow"><button type="button" id="rec" className="ct-rec" aria-label="Grabar" onClick={act.record}><i /></button><div className="ct-hint"><b>Pulsa y espera cuatro golpes</b><p id="say" role="status">{ui.say}</p></div></div>
      <div className="ct-from"><Seg id="src" label="De dónde viene el sonido" on={m.src} set={(k) => (k === 'archivo' ? file.current.click() : k === 'trae' ? act.bring() : act.source(k))} list={[['boca', 'Con la boca', 'mic'], ['cable', 'Flow 8 o cable', 'cable'], ['midi', 'Teclado MIDI', 'midi'], ['archivo', 'Un audio', 'archivo'], tune && ['trae', 'Mi melodía', 'trae', 'Traer la melodía de ' + m.section.label]]} /><input ref={file} type="file" id="file" accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.mov,.m4v,.aac,.flac,.ogg,.oga,.opus,.webm,.weba,.mkv,.3gp,.avi,.aif,.aiff,.caf,.amr,.wma" hidden onChange={pick} />
        {m.src === 'cable' && <select id="dev" aria-label="Entrada" value={m.dev} onChange={(e) => act.device(e.target.value)}><option value="">Entrada predeterminada</option>{ui.devices.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>}</div>
      <div className="ct-from">{m.inHome && mouth && !drums && <Check id="words" ic="letra" on={ui.words} set={() => act.toggle('words')}>Escribir también la letra</Check>}<Check id="phones" ic="fones" on={ui.phones} set={() => act.toggle('phones')}>Uso audífonos: que suene lo demás</Check>
        {m.t.demo ? <button type="button" className="ct-b" id="example" onClick={act.play}><Ico n={m.playing ? 'para' : 'play'} fill />{ui.loading ? 'Cargando…' : m.playing ? 'Parar' : 'Oír un ejemplo'}</button> : m.t.notes.length > 0 && <button type="button" className="ct-b" onClick={() => act.step('arregla')}>Volver a lo que canté</button>}</div>
    </div></div>
    <Insts m={m} />
  </div>;
}

function Stage({ m }) {
  const cv = useRef(null), { ui } = m, counting = ui.count != null, note = !m.rec && m.t.notes[m.sel], drums = !!m.c.golpes;
  useEffect(() => {
    act.canvas(cv.current); const ro = new ResizeObserver(act.redraw); ro.observe(cv.current);
    if (document.fonts) document.fonts.load('60px "Noto Music"', '𝄞♯').then(act.redraw, () => {});
    return () => { ro.disconnect(); act.canvas(null); };
  }, []);
  return <div id="stage" className={'ct-stage' + (m.rec ? ' is-live' : '')}>
    <div className="ct-float">
      {note ? <div className="ct-note" role="group" aria-label="Nota elegida"><b>{ui.name}</b>{!drums && <Syllable key={m.sel} value={note.syl || ''} />}{[['down', 'Bajar', 'abre'], ['up', 'Subir', 'sube'], 0, ['short', 'Acortar', 'menos'], ['long', 'Alargar', 'mas'], 0, ['del', 'Borrar', 'borra']].map((x, i) => (x ? <button type="button" key={x[0]} data-e={x[0]} aria-label={x[1]} title={x[1]} onClick={() => act.edit(x[0])}><Ico n={x[2]} /></button> : <em key={i} />))}</div>
        : <div className="ct-now"><b id="nname">{ui.name}</b><span id="nsub">{ui.sub}</span>{ui.tune != null && <i id="tune"><em style={{ marginLeft: ui.tune + '%' }} /></i>}</div>}
      {!m.rec && <p id="say" role="status">{ui.say}</p>}
      <Seg id="views" label="Cómo verlo" on={m.view} set={act.view} list={[['staff', '', 'pent', 'Pentagrama'], ['ribbon', '', 'cinta', 'Cinta de notas'], ['scene', '', 'esc', 'Escenario']]} />
    </div>
    {counting && <div id="count">{ui.count}</div>}
    <canvas id="cv" ref={cv} hidden={counting} tabIndex={0} onPointerDown={act.down} onPointerMove={act.move} onPointerUp={act.up} onPointerCancel={act.up} onDoubleClick={act.add_note} onKeyDown={act.keys} aria-label="Notas de la melodía. Arrastra una nota para moverla y su final para alargarla. Doble clic en un espacio vacío para agregar una. Flechas izquierda y derecha para elegir, arriba y abajo para cambiarla." />
  </div>;
}
// Se guarda al salir o con Enter. Al cambiar de nota se vuelve a armar (key).
function Text({ value, save, ...p }) { const [v, set] = useState(value); useEffect(() => set(value), [value]); return <input value={v} onChange={(e) => set(e.target.value)} onBlur={() => save(v)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); e.stopPropagation(); }} {...p} />; }
const Syllable = ({ value }) => <Text id="syl" value={value} save={act.syllable} maxLength={24} placeholder="Sílaba" aria-label="Sílaba de esta nota" />;

function Tools({ m }) {
  const { t, ui } = m, [tab, setTab] = useState('corregir'), [want, setWant] = useState(''), drums = !!m.c.golpes, hears = ui.lyric === 'oye';
  const tabs = [['corregir', 'Corregir', 'ajusta'], !drums && ['letra', 'Letra', 'letra'], m.hasVoice && ['voz', 'Mi voz', 'mic'], ['estilo', 'Estilo', 'idea'], m.c.sinte && ['sonido', 'Sonido', 'onda'], ['capas', 'Capas', 'capas']], on = tabs.some((x) => x && x[0] === tab) ? tab : 'corregir';
  return <div className="ct-tools"><Seg id="tools" label="Arreglar" on={on} set={setTab} list={tabs} /><div className="ct-draw">
    {on === 'corregir' && <><Slide label={drums ? 'Tiempo' : 'Afinación y tiempo'} low="Como lo canté" high="Perfecto" id="amount" step="5" value={t.amount} disabled={!t.raw} onCommit={act.amount} />{!drums && <><Slide label="Notas repetidas" low="Ligadas" high="Separadas" id="split" step="10" value={t.split} disabled={!m.hasTake} onCommit={act.split} /><div className="ct-oct"><b>Octava</b><button type="button" id="odown" className="ct-b is-sq" aria-label="Bajar una octava" disabled={!t.raw} onClick={() => act.octave(-12)}><Ico n="menos" /></button><button type="button" id="oup" className="ct-b is-sq" aria-label="Subir una octava" disabled={!t.raw} onClick={() => act.octave(12)}><Ico n="mas" /></button></div></>}</>}
    {on === 'letra' && <><Text id="lyrics" className="ct-in" value={m.lyrics} save={act.lyric} maxLength={1200} disabled={hears || !t.raw} placeholder={hears ? 'Oyendo lo que cantaste…' : 'Escribe la letra: cada sílaba va a su nota'} aria-label="La letra de lo que canté" />{ui.lyricSay && <span className="ct-tip">{ui.lyricSay}</span>}{m.inHome && m.hasVoice && <button type="button" id="hear" className="ct-b" disabled={hears} onClick={act.hearWords}><Ico n="mic" />{hears ? 'Oyendo…' : m.lyrics ? 'Oírla otra vez' : 'Sacarla de mi voz'}</button>}</>}
    {on === 'voz' && <><Seg id="tuned" label="Mi voz" on={t.voz.tuned ? 'si' : 'no'} set={(k) => act.voice({ tuned: k === 'si' })} list={[['no', 'Como la canté'], ['si', 'Afinada']]} />{t.voz.tuned && <Slide label="Se nota" low="Natural" high="Robot" id="robot" step="5" value={Math.round(t.voz.robot * 100)} onCommit={(v) => act.voice({ robot: v / 100 })} />}<Check id="clean" on={t.voz.clean} set={() => act.voice({ clean: !t.voz.clean })}>Limpiar ruido y respiraciones</Check><span className="ct-tip">{ui.tuning ? 'Afinando tu voz…' : 'Tu voz sigue las notas de arriba: si mueves una, se afina a esa.'}</span></>}
    {on === 'estilo' && <><Seg id="ideas" label="Estilo" on={t.idea} set={act.idea} off={!t.raw} list={Object.entries(IDEAS).filter(([id]) => !drums || ['normal', 'suave', 'eco'].includes(id))} />{ui.helper && <form id="ask" className="ct-ask" onSubmit={(e) => { e.preventDefault(); if (want.trim()) act.ask(want.trim()); }}><input id="want" className="ct-in" maxLength={240} placeholder="O dilo: más triste, como una balada" aria-label="Dile tu idea al auxiliar" value={want} onChange={(e) => setWant(e.target.value)} /><button className="ct-b" disabled={ui.thinking}>{ui.thinking ? 'Pensando…' : 'Hacerlo'}</button></form>}</>}
    {on === 'sonido' && [['brillo', 'Brillo', 'Oscuro', 'Brillante'], ['ataque', 'Entrada', 'De golpe', 'Suave'], ['mueve', 'Movimiento', 'Quieto', 'Ondulado']].map(([k, n, a, b]) => <Slide key={k} id={k} label={n} low={a} high={b} value={t.tone[k]} onCommit={(v) => act.tone(k, v)} />)}
    {on === 'capas' && <div className="ct-layers">{m.S.tracks.map((k, i) => { const n = I[k.inst].nombre; return <div key={k.id} className={'ct-layer' + (i === m.S.cur ? ' is-on' : '')} style={{ '--k': I[k.inst].color }}><button type="button" className="nm" onClick={() => act.track(i, 'sel')}><Art id={k.inst} />{n}</button><button type="button" aria-pressed={k.mute} aria-label={'Silenciar ' + n} title="Silenciar" onClick={() => act.track(i, 'mute')}>M</button><button type="button" aria-pressed={k.solo} aria-label={'Solo ' + n} title="Oír solo este" onClick={() => act.track(i, 'solo')}>S</button><input type="range" min="0" max="100" value={k.vol} aria-label={'Volumen ' + n} onChange={(e) => act.volume(i, +e.target.value)} /><button type="button" aria-label={'Quitar ' + n} title="Quitar" onClick={() => act.track(i, 'del')}><Ico n="borra" /></button></div>; })}<button type="button" id="add" className="ct-b" onClick={act.add}><Ico n="mas" />Otra capa</button></div>}
  </div></div>;
}

function Dock({ m }) {
  const { ui, t } = m, lane = m.lanes.find((k) => k.id === ui.lane), toPanel = ui.panel && m.c.golpes, can = m.can || {}, sings = m.hasVoice, items = !toPanel && m.inHome ? [can.inst && ['inst', t.sound === 'real' && !sings ? 'Mi grabación' : m.c.nombre], can.voz && ['voz', 'Mi voz'], can.letra && ['letra', m.letterName]].filter(Boolean) : [];
  return <div className="ct-dock">
    <button type="button" id="again" className="ct-b is-rec" onClick={act.record}><i />Otra toma</button>
    <button type="button" id="play" className="ct-b is-play" onClick={act.play}><Ico n={m.playing ? 'para' : 'play'} fill />{ui.loading ? 'Cargando…' : m.playing ? 'Parar' : 'Escuchar'}</button>
    <button type="button" id="loop" className="ct-b is-sq" aria-pressed={ui.loop} aria-label="Repetir" title="Repetir" onClick={() => act.toggle('loop')}><Ico n="bucle" /></button>
    {m.hasTake && !m.c.golpes && <Seg id="sound" label="Qué suena" on={t.sound} set={act.sound} list={[['real', sings ? 'Mi voz' : 'Mi grabación'], ['inst', m.c.nombre], sings && ['both', 'Los dos']]} />}
    <button type="button" id="undo" className="ct-b is-sq" disabled={!m.canUndo} aria-label="Deshacer" title="Deshacer" onClick={act.undo}><Ico n="vuelve" /></button>
    {m.inHome && <div className="ct-end">
      {items.length > 1 && <div className="ct-put" role="group" aria-label="Qué pongo en la canción">{items.map(([k, n]) => <Check key={k} id={'put-' + k} on={ui.put[k]} set={() => act.put(k)}>{n}</Check>)}</div>}
      {m.inLane && !toPanel && <button type="button" id="undeliver" className="ct-b is-sq" disabled={ui.delivering} aria-label="Quitar de la canción" title="Quitar de la canción" onClick={act.undeliver}><Ico n="borra" /></button>}
      <button type="button" id="deliver" className="ct-b is-go" disabled={(!m.section && !toPanel) || !!t.demo || ui.delivering} title={lane && can.inst ? 'El instrumento va al canal ' + lane.label : undefined} onClick={() => act.deliver()}><Ico n="ok" />{toPanel ? 'Llevar al panel de batería' : ui.delivering ? 'Preparando…' : ui.sure ? 'Sí, cambiar la melodía' : m.inLane ? 'Actualizar la canción' : 'Poner en la canción'}</button>
    </div>}
  </div>;
}

function App() {
  useSyncExternalStore(store.subscribe, store.snapshot);
  const m = read(), made = m.ui.step === 'arregla' && !m.rec && m.t.notes.length > 0; useEffect(() => { document.documentElement.style.setProperty('--c', m.c.color); }, [m.c.color]);
  useEffect(() => { document.documentElement.classList.toggle('abajo', m.ui.abajo); act.redraw(); }, [m.ui.abajo]);
  return <div className="ct">
    <Top m={m} made={made} />
    {made || m.rec ? <Stage m={m} /> : <Sing m={m} />}
    {m.rec && <div className="ct-dock is-rec"><button type="button" id="rec" className="ct-b is-stop" onClick={act.record}><i />Terminar</button><p id="say" role="status">{m.ui.say}</p></div>}
    {made && <><Tools m={m} /><Dock m={m} /></>}
    {!made && !m.rec && <p className="ct-foot">Sonidos: <a href="https://github.com/nbrosowsky/tonejs-instruments">tonejs-instruments</a>, licencia CC BY 3.0. Guitarras: Meta Open Sound y Karoryfer, dominio público. Batería: Virtuosity Drums (Versilian Studios y Karoryfer), dominio público. Batería rock: MuldjordKit de Lars Muldjord, CC BY 4.0, mezcla y golpes elegidos por Studio 936; si publicas una canción con ella, pon en los créditos «Drum samples provided by DrumGizmo.org».</p>}
  </div>;
}
createRoot(document.getElementById('root')).render(<App />);
