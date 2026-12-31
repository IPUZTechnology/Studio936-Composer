// Propuesta del Estudio final: Preparar, Mezclar, Masterizar y Entregar. Crece sobre la sala que ya existe (produccion/).
// Se puede tocar, pero no suena, no guarda y no envía. La canción, los hallazgos y las medidas son inventados.
import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { diseno, portada } from '../../libreria/src/portadas.mjs';
import { Art, BAND, Check, G, I, Room, Seg, Slide, Tone, wave } from '../produccion/Produccion.jsx';
import './estudio.css';

Object.assign(G, { mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4', lapiz: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', ojo: 'M12 4L2.500 20h19zM12 10v5M12 17.500v.1' });
const PARTS = [['Intro', 8], ['Verso 1', 22], ['Coro', 18], ['Verso 2', 20], ['Coro final', 32]];
const num = (x) => (x < 0 ? '−' : x > 0 ? '+' : '') + Math.abs(x).toFixed(1).replace('.', ',');

// ── 1. Preparar ── what: qué se encontró. marks: dónde, de 0 a 1. again: no se arregla, se vuelve a grabar.
const FOUND = [
  { id: 'voz', what: 'Ruido del cuarto, 14 respiraciones fuertes y 9 notas fuera de tono', marks: [.12, .2, .27, .39, .52, .6, .71, .83, .9], fix: ['noise', 'air', 'tune'] },
  { id: 'voz2', what: 'Entran un poco tarde en el coro final', marks: [.69, .78, .88], fix: ['noise', 'time'] },
  { id: 'guitarra', what: 'Zumbido de corriente entre frases', marks: [.05, .31, .5, .68], fix: ['noise'] },
  { id: 'piano', what: 'Está limpio', marks: [], fix: [] }, { id: 'bajo', what: 'Está limpio', marks: [], fix: [] }, { id: 'bateria', what: 'Está limpia', marks: [], fix: [] },
  { id: 'violin', what: 'Se saturó en el coro final', marks: [.8, .86], fix: [], again: 'Coro final' }
].map((x) => ({ ...BAND.find((b) => b.id === x.id), ...x }));
const seed = (id) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973 + 11;
function Mini({ k, done, big }) {
  const n = big ? 90 : 150, w = useMemo(() => wave(n, seed(k.id)), [k.id, n]);
  return <svg className={'ef-mini' + (big ? ' is-big' : '')} viewBox={`0 0 ${n * 6} 60`} preserveAspectRatio="none" aria-hidden="true">{w.map((v, i) => { const bad = !done && k.marks.some((m) => Math.abs(m - i / n) < .011), h = Math.max(3, v * 56 * (done || !k.marks.length ? 1 : .94)); return <rect key={i} x={i * 6 + 1} y={30 - h / 2} width="4" height={h} fill={bad ? '#ffc857' : k.c} opacity={bad ? 1 : .62} />; })}</svg>;
}
function Prepare({ fixed, setFixed }) {
  const [sel, pick] = useState('voz'), [ear, setEar] = useState('antes'), [v, setV] = useState({ noise: 60, air: 45, tune: 25, time: 70 }), k = FOUND.find((x) => x.id === sel), done = !!fixed[sel], todo = FOUND.filter((x) => x.fix.length && !fixed[x.id]).length;
  const fix = (ids, on) => { setFixed((f) => ({ ...f, ...Object.fromEntries(ids.map((i) => [i, on])) })); setEar(on ? 'despues' : 'antes'); };
  const KNOB = { noise: ['Quitar ruido', 'Poco', 'Todo'], air: ['Respiraciones', 'Dejarlas', 'Casi sin ellas'], tune: ['Afinar', 'Natural', 'Robot'], time: ['Emparejar con la voz', 'Suelto', 'Exacto'] };
  return <div className="pd-row is-grow"><div className="pd-card is-stage"><div className="pd-head"><div><h2>Deja limpia cada grabación</h2><p role="status">{todo ? `Oí tus ${FOUND.length} canales: ${todo} se pueden arreglar y uno conviene volver a grabarlo.` : 'Lo que se podía arreglar ya está. El violín del coro final conviene volver a grabarlo.'}</p></div><button type="button" className="pd-b is-soft" disabled={!todo} onClick={() => fix(FOUND.filter((x) => x.fix.length).map((x) => x.id), true)}><I n="magia" />Arreglar todo</button></div>
    <div className="ef-list">{FOUND.map((x) => { const ok = !!fixed[x.id], st = ok ? 'Arreglado' : x.again ? 'Volver a grabar' : x.fix.length ? 'Por arreglar' : 'Listo'; return <button type="button" key={x.id} className={'ef-lane' + (x.id === sel ? ' is-on' : '')} style={{ '--k': x.c }} aria-pressed={x.id === sel} onClick={() => { pick(x.id); setEar(fixed[x.id] ? 'despues' : 'antes'); }}><Art id={x.id} /><span className="ef-what"><strong>{x.name}</strong><small>{ok ? 'Quedó limpio. El original sigue guardado.' : x.what}</small></span><Mini k={x} done={ok} /><span className={'ef-tag' + (ok || !(x.fix.length || x.again) ? ' is-ok' : '')}><I n={ok || !(x.fix.length || x.again) ? 'ok' : 'ojo'} />{st}</span></button>; })}</div></div>
    <div className="pd-card is-side" style={{ '--k': k.c }}><div className="pd-name"><Art id={k.id} /><h3>{k.name}</h3></div><Mini k={k} done={done && ear === 'despues'} big />
      {k.fix.length > 0 && <>{done && <Seg label="Qué escucho" on={ear} set={setEar} list={[['antes', 'Original'], ['despues', 'Arreglada']]} />}{k.fix.map((f) => <Slide key={f} label={KNOB[f][0]} low={KNOB[f][1]} high={KNOB[f][2]} value={v[f]} set={(n) => setV({ ...v, [f]: n })} />)}
        <div className="ef-acts">{done ? <button type="button" className="pd-b" onClick={() => fix([sel], false)}><I n="vuelve" />Volver al original</button> : <button type="button" className="pd-b is-soft" onClick={() => fix([sel], true)}><I n="magia" />Arreglar {k.name.toLowerCase()}</button>}{k.fix.includes('tune') && <button type="button" className="pd-b"><I n="lapiz" />Nota por nota</button>}</div></>}
      {k.again && <><p>El sonido entró tan fuerte que se cortó. Lo que se corta al grabar no vuelve completo: suena mejor una toma nueva.</p><button type="button" className="pd-b is-soft"><I n="mic" />Volver a grabar el {k.again.toLowerCase()}</button></>}
      {!k.fix.length && !k.again && <p>Este canal no necesita nada. Sigue con otro.</p>}</div></div>;
}

// ── 2. Mezclar ── La sala de hoy, y dos cosas nuevas: el lugar, y la mezcla que cambia por partes.
function Mix() {
  const [bands, setBands] = useState({ 0: BAND }), [part, setPart] = useState(0), [sel, pick] = useState('voz'), [clear, setClear] = useState(true), [place, setPlace] = useState('sala');
  const own = (p) => !!bands[p], band = bands[part] || bands[0], move = (id, o) => setBands((b) => ({ ...b, [part]: (b[part] || b[0]).map((k) => (k.id === id ? { ...k, ...o } : k)) })), k = band.find((q) => q.id === sel), base = bands[0].find((q) => q.id === sel), diff = (k.vol - base.vol) / 5;
  useEffect(() => { setBands((b) => ({ ...b, 3: BAND.map((q) => (q.id === 'voz' ? { ...q, vol: 90 } : q.id === 'voz2' ? { ...q, vol: 60, d: .55 } : q)) })); }, []);
  const say = part === 0 ? 'Arrastra cada instrumento: a los lados, cerca o lejos.' : own(part) ? `Lo que muevas aquí solo cambia en «${PARTS[part - 1][0]}».` : `«${PARTS[part - 1][0]}» suena como el resto. Mueve algo para cambiarlo solo ahí.`;
  return <><div className="pd-row is-grow"><div className="pd-card is-stage"><div className="pd-head"><div><h2>Arma el sonido en la sala</h2><p role="status">{say}</p></div><button type="button" className="pd-b is-soft" onClick={() => setBands({ 0: BAND })}><I n="magia" />Hazme la primera mezcla</button></div>
    <div className="ef-parts" role="group" aria-label="Qué parte mezclo"><button type="button" aria-pressed={part === 0} onClick={() => setPart(0)}>Toda la canción</button>{PARTS.map(([t], i) => <button type="button" key={t} aria-pressed={part === i + 1} onClick={() => setPart(i + 1)}>{t}{own(i + 1) && <i title="Tiene su propia mezcla" />}</button>)}</div><Room band={band} sel={sel} pick={pick} move={move} /></div>
    <div className="pd-card is-side" style={{ '--k': k.c }}><div className="pd-name"><Art id={k.id} /><h3>{k.name}</h3></div>
      <div className="pd-block"><b>Tono</b><Tone k={k} set={(eq) => move(sel, { eq })} /><div className="pd-three"><small>Graves</small><small>Medios</small><small>Agudos</small></div></div><Slide label="Volumen parejo" low="Natural" high="Firme" value={k.force} set={(force) => move(sel, { force })} />
      <div className="pd-block"><b>El lugar donde suena la banda</b><div className="ef-seg4"><Seg label="Lugar" on={place} set={setPlace} list={[['cabina', 'Cabina'], ['sala', 'Sala'], ['teatro', 'Teatro'], ['iglesia', 'Iglesia']]} /></div></div>
      {sel === 'voz' && <Check on={clear} set={() => setClear(!clear)}>Los demás le abren espacio</Check>}{part > 0 && Math.abs(diff) > .05 && <p className="ef-diff">{k.name} en «{PARTS[part - 1][0]}»: {num(diff)} dB</p>}</div></div>
    <div className="pd-strips" role="group" aria-label="Volumen de cada canal">{band.map((q) => <div key={q.id} className={'pd-strip' + (q.id === sel ? ' is-on' : '')} style={{ '--k': q.c }}><button type="button" className="nm" onClick={() => pick(q.id)}><Art id={q.id} />{q.name}</button><div className="pd-live" aria-hidden="true"><i style={{ width: (q.mute ? 0 : q.vol * .86) + '%' }} /></div><div className="pd-line"><input type="range" min="0" max="100" value={q.vol} aria-label={'Volumen de ' + q.name} onChange={(e) => move(q.id, { vol: +e.target.value })} /><button type="button" aria-pressed={q.mute} aria-label={'Silenciar ' + q.name} title="Silenciar" onClick={() => move(q.id, { mute: !q.mute })}>M</button><button type="button" aria-pressed={q.solo} aria-label={'Oír solo ' + q.name} title="Oír solo este" onClick={() => move(q.id, { solo: !q.solo })}>S</button></div></div>)}</div></>;
}

// ── 3. Masterizar ── El máster de la casa y el del motor profesional, comparados al mismo volumen, y a ciegas.
const WHO = { casa: 'Studio 9:36', pro: 'Motor profesional' };
function Master({ who, setWho }) {
  const [ear, setEar] = useState('casa'), [style, setStyle] = useState('calido'), [much, setMuch] = useState(55), [where, setWhere] = useState('sala'), [pro, setPro] = useState(false), [blind, setBlind] = useState(null), n = 260, a = useMemo(() => wave(n, 77), []), w = 1760, h = 300, bar = w / n;
  const proOn = ear === 'pro', top = (v, i) => Math.min(.96, .16 + v * (.86 + much / 700) + (proOn ? .05 * Math.sin(i * .7) - .02 : 0)), start = () => { setPro(true); const flip = Math.random() < .5; setBlind({ A: flip ? 'pro' : 'casa', B: flip ? 'casa' : 'pro', on: 'A', won: null }); };
  const choose = (x) => { setWho(blind[x]); setEar(blind[x]); setBlind({ ...blind, won: x }); };
  return <><div className="pd-card is-stage is-wave"><div className="pd-head"><div><h2>{blind && !blind.won ? '¿Cuál te gusta más?' : 'Que suene como un disco'}</h2><p role="status">{blind ? (blind.won ? `Escogiste ${WHO[blind[blind.won]]}.` : 'Una es la nuestra y la otra la del motor profesional. No te digo cuál hasta que escojas.') : 'Todas se oyen al mismo volumen, para comparar sin engaños.'}</p></div>
    {blind && !blind.won ? <div className="ef-blind"><Seg label="Qué escucho" on={blind.on} set={(on) => setBlind({ ...blind, on })} list={[['A', 'Versión A'], ['B', 'Versión B']]} /><button type="button" className="pd-b is-soft" onClick={() => choose(blind.on)}><I n="ok" />Me quedo con la {blind.on}</button></div>
      : <Seg label="Qué escucho" on={ear} set={setEar} list={[['mezcla', 'Mi mezcla'], ['casa', 'Studio 9:36'], ...(pro ? [['pro', 'Motor profesional']] : []), ['ref', 'Canción de referencia']]} />}</div>
    <svg className="pd-wave" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-label="La onda de la canción: antes y después de masterizar" role="img">{a.map((v, i) => { const m = top(v, i), x = i * bar + 1, done = i / n < .37; return <g key={i}><rect x={x} y={h / 2 - m * h / 2} width={bar - 2.200} height={m * h} rx="2" fill={done ? '#26e8e0' : '#1d6f6d'} /><rect x={x} y={h / 2 - v * .56 * h / 2} width={bar - 2.200} height={v * .56 * h} rx="2" fill={done ? '#0a4a49' : '#0c3837'} /></g>; })}<path d={`M${w * .37} 0V${h}`} stroke="#fff" strokeWidth="2.500" /></svg>
    <div className="pd-parts">{PARTS.map(([t, f]) => <button type="button" key={t} style={{ flex: f }}>{t}</button>)}</div></div>
    <div className="pd-row"><div className="pd-card is-third ef-who"><h3>Quién la masteriza</h3><div className="ef-two">{[['casa', 'sala', 'Incluido. Se hace en tu equipo.'], ['pro', 'chip', pro ? '30 segundos listos. Completa, con costo.' : 'Prueba 30 segundos gratis.']].map(([k, ic, t]) => <button type="button" key={k} aria-pressed={who === k} onClick={() => { setWho(k); setEar(k); if (k === 'pro') setPro(true); setBlind(null); }}><I n={ic} /><strong>{WHO[k]}</strong><small>{t}</small></button>)}</div><button type="button" className="pd-b" onClick={start}><I n="fono" />Comparar a ciegas</button></div>
      <div className="pd-card is-third"><h3>Carácter</h3><Seg label="Carácter" on={style} set={setStyle} list={[['natural', 'Natural'], ['calido', 'Cálido'], ['brillo', 'Brillante'], ['fuerza', 'Con fuerza']]} /><Slide label="Cuánto" low="Apenas" high="Mucho" value={much} set={setMuch} /></div>
      <div className="pd-card is-third"><h3>Pruébala en otros equipos</h3><div className="pd-places">{[['sala', 'Parlantes'], ['fono', 'Audífonos'], ['carro', 'Carro'], ['cel', 'Celular']].map(([k, t]) => <button type="button" key={k} aria-pressed={where === k} onClick={() => setWhere(k)}><I n={k} />{t}</button>)}</div><p>Es una idea de cómo sonaría. El archivo no cambia.</p></div></div></>;
}

// ── 4. Entregar ── La última escucha: medidas, versiones y qué recibe la revisión.
const OUT = [['full', 'Canción completa', '3:20', true], ['inst', 'Instrumental, sin voz', '3:20'], ['acap', 'Solo la voz', '3:20'], ['corta', 'Corta para redes', '0:30']];
function Deliver({ who, fixed }) {
  const [out, setOut] = useState({ full: true, inst: true }), left = FOUND.filter((x) => x.fix.length && !fixed[x.id]), art = useMemo(() => portada({ ...diseno('luna-clara', 'Luna clara'), escena: 'mar', colores: 'noche' }, { titulo: 'Luna clara', autor: 'Artista de ejemplo' }), []);
  const tests = [['Volumen de las tiendas', '−14,0 LUFS', 1], ['Pico máximo', '−1,0 dB', 1], ['Sin distorsión', 'El máster no la agrega', 1], ['Suena bien en un solo parlante', 'La voz no se pierde', 1], ['Comienzo y final', 'Sin silencios largos ni cortes', 1], ['Grabaciones limpias', left.length ? 'Falta arreglar: ' + left.map((x) => x.name.toLowerCase()).join(', ') : 'Todo arreglado', !left.length], ['Violín del coro final', 'Se saturó al grabar. Se puede enviar así.', 0]], care = tests.filter((x) => !x[2]).length, names = OUT.filter((x) => x[3] || out[x[0]]);
  return <div className="pd-row is-grow ef-end"><div className="pd-card is-cover"><div className="pd-pic" dangerouslySetInnerHTML={{ __html: art }} /><div><h2>Luna clara</h2><p>Artista de ejemplo · Máster de {WHO[who]}</p></div></div>
    <div className="pd-card is-stage"><div className="pd-head"><div><h2>{care ? 'Casi lista' : 'Lista para salir'}</h2><p>{care === 1 ? 'Hay una cosa por mirar. No impide enviarla.' : care ? `Hay ${care} cosas por mirar. No impiden enviarla.` : 'Pasó todas las pruebas.'}</p></div></div><div className="ef-tests">{tests.map(([t, v, ok]) => <div key={t} className={ok ? '' : 'is-care'}><I n={ok ? 'ok' : 'ojo'} /><strong>{t}</strong><span>{v}</span></div>)}</div></div>
    <div className="pd-card is-side"><h3>Versiones que se entregan</h3><div className="ef-out">{OUT.map(([k, t, l, must]) => <Check key={k} on={must || !!out[k]} set={() => !must && setOut({ ...out, [k]: !out[k] })}><span>{t}</span><small>{l}</small></Check>)}</div>
      <div className="pd-block"><b>Qué recibe la revisión</b><p>{names.length === 1 ? 'Un archivo' : names.length + ' archivos'} WAV de 24 bits, con la letra y la portada. En el formulario confirmas autores y uso de IA.</p></div></div></div>;
}

const STEPS = [['preparar', 'Preparar', 'Seguir a mezclar'], ['mezclar', 'Mezclar', 'Seguir a masterizar'], ['masterizar', 'Masterizar', 'Seguir a entregar'], ['entregar', 'Entregar', 'Enviar a revisión']], fromHash = () => Math.max(0, STEPS.findIndex((s) => '#' + s[0] === location.hash));
function App() {
  const [i, set] = useState(fromHash), [play, setPlay] = useState(false), [fixed, setFixed] = useState({}), [who, setWho] = useState('casa'), [sent, setSent] = useState(false), go = (n) => { setSent(false); set(n); try { history.replaceState(null, '', '#' + STEPS[n][0]); } catch (_) {} };
  useEffect(() => { const f = () => set(fromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return <div className="pd ef"><div className="pd-top"><button type="button" className="pd-b"><I n="atras" />Volver a la canción</button><img className="ef-logo" src="img/studio.png" alt="" /><h1>Estudio</h1><span className="pd-song">Luna clara</span><div className="pd-way" role="group" aria-label="Pasos">{STEPS.map(([k, t], n) => <button type="button" key={k} aria-current={n === i ? 'step' : undefined} className={n < i ? 'is-done' : ''} onClick={() => go(n)}><i>{n < i ? <I n="ok" /> : n + 1}</i>{t}</button>)}</div></div>
    {i === 0 ? <Prepare fixed={fixed} setFixed={setFixed} /> : i === 1 ? <Mix /> : i === 2 ? <Master who={who} setWho={setWho} /> : <Deliver who={who} fixed={fixed} />}
    <div className="pd-dock"><button type="button" className="pd-b is-play" onClick={() => setPlay(!play)}><I n={play ? 'pausa' : 'play'} fill />{play ? 'Pausar' : 'Escuchar'}</button><span className="pd-time">1:14 <small>/ 3:20</small></span><button type="button" className="pd-b is-sq" aria-label="Deshacer" title="Deshacer"><I n="vuelve" /></button><span className="ef-note">Maqueta: no suena ni guarda.</span>
      <div className="pd-end">{sent && <span className="pd-hint" role="status">Aquí se abre el formulario de revisión que ya tienes.</span>}{i === 3 && <button type="button" className="pd-b"><I n="baja" />Descargar todo</button>}<button type="button" className="pd-b is-go" onClick={() => (i < 3 ? go(i + 1) : setSent(true))}>{STEPS[i][2]}<I n="sigue" /></button></div></div></div>;
}
G.pausa = 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z';
createRoot(document.getElementById('raiz')).render(<App />);
