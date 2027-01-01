// Propuesta de «Crear un instrumento»: se graba nota por nota, el estudio corta y afina, se toca y queda guardado. Y «Forma de tocar»: para qué sirve un MIDI tocado a mano.
// La cinta, los cortes y la afinación salen de un ensayo de verdad (ensayo.mjs); lo que suena son el bajo y la eléctrica que ya tiene el estudio. No graba ni guarda.
// index.html#grabar · #revisar · #tocar · #guardar · #toque, y «,electrica» para la guitarra.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import bajo from './bajo.json';
import electrica from './electrica.json';
import './mi-instrumento.css';

const KIND = {
  bajo: { name: 'Bajo eléctrico', art: 'bajo', voz: 'bajo', open: [28, 33, 38, 43], data: bajo, who: ['la más gruesa', 'la segunda', 'la tercera', 'la más delgada'] },
  electrica: { name: 'Guitarra eléctrica', art: 'guitarra', voz: 'electrica', open: [40, 45, 50, 55, 59, 64], data: electrica, who: ['la más gruesa', 'la quinta', 'la cuarta', 'la tercera', 'la segunda', 'la más delgada'] },
};
const NOTE = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'], say = (m) => NOTE[m % 12], fret = (f) => (f ? 'traste ' + f : 'al aire');
const P = { ok: 'M5 12.500l4.500 4.500L19 7.500', cierra: 'M6 6l12 12M18 6L6 18', va: 'M5 12h14M13 6l6 6-6 6', otra: 'M20 12a8 8 0 1 1-2.500-5.800M20 4v5h-5', mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', pausa: 'M8 5v14M16 5v14', oir: 'M7 4.500v15l12-7.500z', traer: 'M12 15V4M7 9l5-5 5 5M4 16v4h16v-4', ojo: 'M12 8v5M12 16.500v.01M12 3l9.500 17h-19z' };
const I = ({ n }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
const Art = ({ k }) => <span className="art" key={k} aria-hidden="true" ref={(e) => { if (e && !e.firstChild) e.append(window.Studio936Iconos.art(k)); }} />;
const Btn = ({ n, main, children, ...p }) => <button type="button" className={'b' + (main ? ' main' : '')} {...p}>{n && <I n={n} />}<span>{children}</span></button>;
const Pick = ({ label, all, now, set }) => <div className="pick" role="group" aria-label={label}>{all.map(([k, t]) => <button type="button" key={k} aria-pressed={k === now} onClick={() => set(k)}>{t}</button>)}</div>;

// ── Suena con lo que ya hay en js/guitarras/ ──
let C, out; const wait = new Set();
const hush = () => { wait.forEach(clearTimeout); wait.clear(); };
async function sound(voz, list, tell) { // list: [{ midi, at, vel, dur }]
  hush(); if (!C) { C = new AudioContext(); out = C.createDynamicsCompressor(); out.connect(C.destination); } C.resume(); const G = window.Studio936Guitarras; await G.load(C, voz, true).catch(() => G.load(C, voz)); hush();
  list.forEach((q, i) => wait.add(setTimeout(() => { G.play(C, out, voz, { midi: q.midi, vel: q.vel, dur: q.dur, when: C.currentTime + .02 }); tell?.(i); }, q.at * 1000)));
}

// ── El mástil: se llena mientras tocas, se revisa y se toca ──
const WIDE = Array.from({ length: 13 }, (_, f) => (f ? 2 ** (-f / 24) : .62));
function Neck({ k, look, press, live }) {
  const box = useRef(null), go = k.data.notes.findIndex((n) => /now|bad/.test(look(n.s, n.f)));
  useEffect(() => { const b = box.current, f = b.querySelector('.now, .sel'); if (f) b.scrollTo({ left: f.offsetLeft - b.clientWidth / 2, behavior: 'smooth' }); }, [go, k]); // en el celular, la nota que toca queda a la vista
  return <div className="neckbox" ref={box}><div className={'neck' + (live ? ' is-live' : '')} style={{ '--n': k.open.length }}>
    <div className="nums" aria-hidden="true">{WIDE.map((w, f) => <i key={f} style={{ flexGrow: w }}>{f || 'Aire'}</i>)}</div>
    <div className="wood"><div className="inlay" aria-hidden="true">{WIDE.map((w, f) => <i key={f} style={{ flexGrow: w }} className={[3, 5, 7, 9].includes(f) ? 'one' : f === 12 ? 'two' : ''} />)}</div>
      {k.open.map((o, s) => <div className="string" key={s} style={{ '--w': (5.5 - s * (3.6 / (k.open.length - 1))) + 'px' }}>{WIDE.map((w, f) => { const st = look(s, f); return <button type="button" key={f} style={{ flexGrow: w }} className={'fret ' + st} disabled={!press || (!live && !st)} onClick={() => press(s, f)} aria-label={`${say(o + f)}, cuerda ${k.open.length - s}, ${fret(f)}`}>{(st || live) && <b>{st === 'todo' ? '' : say(o + f)}</b>}</button>; })}</div>).reverse()}</div>
  </div></div>;
}

// ── La cinta entera, con cada nota cortada ──
function Tape({ d, sel, set }) {
  const W = d.wave.length, top = Math.max(...d.wave), path = (a, b) => { let up = '', down = ''; for (let i = a; i < b; i++) { const h = 46 * d.wave[i] / top + .6; up += `L${i} ${50 - h}`; down = `L${i} ${50 + h}` + down; } return 'M' + (up + down).slice(1) + 'Z'; };
  const cuts = useMemo(() => d.notes.map((n) => { const a = Math.round(n.at / d.step); return { a, b: Math.round((n.at + n.len) / d.step), p: path(a, Math.round((n.at + n.len) / d.step)) }; }), [d]), all = useMemo(() => path(0, W), [d]);
  return <svg className="tape" viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" role="img" aria-label="La grabación, cortada nota por nota"><path d={all} fill="#55656b" />{cuts.map((c, i) => <g key={i} className={(d.notes[i].short ? 'bad' : '') + (i === sel ? ' sel' : '')} onClick={() => set(i)}><rect x={c.a - 2} width={c.b - c.a + 4} height="100" /><path d={c.p} /></g>)}</svg>;
}

// ── Forma de tocar: un tumbao de bajo inventado. off: milésimas antes (−) o después (+) del tiempo ──
const BPM = 176, CH = [['La m', 33], ['Re m', 38], ['Mi 7', 40], ['La m', 33]], HAND = [[1.5, 14, .62], [3, -9, .95], [1.5, 19, .55], [3, -4, .9], [1.5, 11, .66], [3, -12, 1], [1.5, 22, .58], [3, -6, .88]];
const RIFF = HAND.map(([b, off, vel], i) => { const bar = i >> 1, next = CH[(bar + 1) % 4][1], five = CH[bar][1] + 7; return { beat: bar * 4 + b, off, vel, midi: b === 3 ? next : five > 43 ? five - 12 : five, len: b === 3 ? 2.3 : 1.3 }; });
function Hand() {
  const [how, setHow] = useState('mano'), [on, setOn] = useState(-1), hand = how === 'mano', low = 28, rows = 16;
  const go = (w) => { const s = 60 / BPM, m = w === 'mano', list = [0, 1].flatMap((r) => RIFF.map((q) => ({ midi: q.midi, at: (q.beat + r * 16) * s + (m ? q.off / 1000 : 0) + .03, vel: m ? q.vel : .75, dur: q.len * s }))); sound('bajo', list, (i) => { setOn(i % 8); if (i === list.length - 1) wait.add(setTimeout(() => setOn(-1), 700)); }); };
  return <><section className="stage roll"><div className="bars">{CH.map(([n], i) => <div key={i}><b>{n}</b></div>)}</div>
    <svg viewBox="0 0 1600 320" preserveAspectRatio="none" role="img" aria-label="Lo que tocaste, nota por nota">{Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${i * 100} 0V320`} className={i % 4 ? 'g' : 'g bar'} />)}{RIFF.map((q, i) => { const x = q.beat * 100 + (hand ? q.off * BPM / 600 * 2 : 0), y = 300 - (q.midi - low) * (280 / rows); return <rect key={i} x={x} y={y - 13} width={Math.min(q.len * 100, 1600 - x) - 8} height="26" rx="5" className={on === i ? 'on' : ''} style={{ fillOpacity: hand ? .25 + q.vel * .75 : .8 }} />; })}</svg></section>
    <section className="do"><div className="say"><h2>Esto es lo que trae tu MIDI</h2><p>Entre más fuerte tocaste, más brillante se ve la nota. Las que no caen justo en la raya son tu mano: unas se adelantan y otras se atrasan.</p></div>
      <Pick label="Cómo oírlo" all={[['mano', 'Como la tocaste'], ['recta', 'Cuadrada']]} now={how} set={(w) => { setHow(w); go(w); }} />
      <div className="acts"><Btn main n="oir" onClick={() => go(how)}>Oír</Btn><Btn n="ok">Dársela al bajista</Btn></div></section></>;
}

const STEPS = [['grabar', 'Grabar'], ['revisar', 'Revisar'], ['tocar', 'Tocar'], ['guardar', 'Guardar']], FORCE = [['suave', 'Suave', .3], ['normal', 'Normal', .6], ['fuerte', 'Fuerte', .95]];
function App() {
  const first = decodeURIComponent(location.hash.slice(1)).split(','), [kind, setKind] = useState(first.includes('electrica') ? 'electrica' : 'bajo'), [at, go] = useState(first[0] || 'grabar'), k = KIND[kind], d = k.data, bad = d.notes.findIndex((n) => n.short);
  const [n, setN] = useState(12), [rec, setRec] = useState(false), [sel, setSel] = useState(bad), [fixed, setFixed] = useState(false), [force, setForce] = useState('normal'), [hit, setHit] = useState(''), [from, setFrom] = useState('yo'), [saved, setSaved] = useState(false), still = first.includes('quieto');
  const name = useRef('Mi bajo'), total = d.notes.length, now = d.notes[Math.min(n, total - 1)], end = n >= total, hand = at === 'toque', step = STEPS.findIndex(([s]) => s === at);
  useEffect(() => { if (!rec || still) return; if (end) { setRec(false); return; } const t = setTimeout(() => setN(n + 1), 900); return () => clearTimeout(t); }, [rec, n]);
  const change = (v) => { setKind(v); setSel(KIND[v].data.notes.findIndex((q) => q.short)); setFixed(false); setN(0); setRec(false); name.current = v === 'bajo' ? 'Mi bajo' : 'Mi guitarra'; }, move = (s) => { hush(); setRec(false); setHit(''); go(s); };
  const index = (s, f) => d.notes.findIndex((q) => q.s === s && q.f === f), vel = FORCE.find(([f]) => f === force)[2];
  const look = (s, f) => { const i = index(s, f); if (at === 'grabar') return i < 0 ? '' : i < n ? 'done' : i === n ? 'now' : 'todo'; if (at === 'revisar') return i < 0 ? '' : (d.notes[i].short && !fixed ? 'bad' : 'done') + (i === sel ? ' sel' : ''); return hit === s + '-' + f ? 'done hit' : ''; };
  const hear = (q) => sound(k.voz, [{ midi: q.midi, at: 0, vel: .6, dur: 3 }]);
  const play = (s, f) => { setHit(s + '-' + f); sound(k.voz, [{ midi: k.open[s] + f, at: 0, vel, dur: 2.6 }]); };
  const riff = () => { const r = kind === 'bajo' ? [[1, 0], [2, 2], [2, 5], [3, 2], [3, 5], [3, 2], [2, 5], [2, 2], [1, 0]] : [[1, 0], [2, 2], [3, 2], [4, 1], [5, 0], [4, 1], [3, 2], [2, 2], [1, 0]]; sound(k.voz, r.map(([s, f], i) => ({ midi: k.open[s] + f, at: i * .26, vel, dur: i === r.length - 1 ? 2 : .5 })), (i) => setHit(r[i].join('-'))); };
  const q = d.notes[sel], cents = q && Math.abs(q.off);
  return <div className="mi">
    <header><div className="title"><h1>Crear un instrumento</h1><Pick label="Qué traes" all={[['grabar', 'Sonido'], ['toque', 'Forma de tocar']]} now={hand ? 'toque' : 'grabar'} set={move} /></div>
      {!hand && <ol className="steps" aria-label="Pasos">{STEPS.map(([s, t], i) => <li key={s} className={i < step || saved ? 'done' : i === step ? 'now' : ''}><button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => move(s)}><i>{i < step || saved ? <I n="ok" /> : i + 1}</i>{t}</button></li>)}</ol>}
      <button type="button" className="b x" aria-label="Cerrar"><I n="cierra" /></button></header>

    {hand ? <Hand /> : <><section className="stage">
      <div className="what"><Art k={k.art} /><Pick label="Instrumento" all={Object.entries(KIND).map(([id, v]) => [id, v.name])} now={kind} set={change} /><p>{at === 'grabar' ? <><b>{Math.min(n, total)}</b> de {total} notas</> : at === 'revisar' ? <><b>{total - (fixed ? 0 : 1)}</b> listas{!fixed && <>, <b className="warn">1</b> por repetir</>}</> : <><b>{total}</b> notas, tocable en los 12 trastes</>}</p></div>
      <Neck k={k} look={look} live={at === 'tocar' || at === 'guardar'} press={at === 'grabar' ? null : at === 'revisar' ? (s, f) => { const i = index(s, f); setSel(i); hear(d.notes[i]); } : play} />
      {at === 'revisar' && <Tape d={d} sel={sel} set={(i) => { setSel(i); hear(d.notes[i]); }} />}
    </section>

    <section className="do" aria-live="polite">
      {at === 'grabar' && <><div className="say">{end ? <h2>Pasada completa</h2> : <h2>Toca {say(now.midi)}: cuerda {k.open.length - now.s}, {fret(now.f)}</h2>}<p>{end ? 'Ya la puedo cortar y afinar.' : rec ? 'Déjala sonar y apágala. Apenas la oigo bien, paso a la siguiente.' : 'Ponle la misma fuerza a todas. Si te equivocas, repítela: me quedo con la última.'}</p></div>
        <div className="passes"><span>Pasada</span>{FORCE.map(([f, t]) => <div key={f} className={f === 'normal' ? 'now' : ''}><b>{t}</b><i><em style={{ flexGrow: f === 'normal' ? n : 0 }} /><em style={{ flexGrow: total - (f === 'normal' ? n : 0) }} /></i></div>)}</div>
        <div className="acts">{end ? <Btn main n="va" onClick={() => move('revisar')}>Cortar y afinar</Btn> : <Btn main n={rec ? 'pausa' : 'mic'} onClick={() => setRec(!rec)}>{rec ? 'Pausa' : 'Grabar'}</Btn>}<Btn n="traer" onClick={() => move('revisar')}>Ya lo tengo grabado</Btn></div></>}
      {at === 'revisar' && <><div className="say"><h2>{q.short && !fixed ? `Repite este ${say(q.midi)}: se apagó muy pronto` : `${say(q.midi)}, cuerda ${k.open.length - q.s}, ${fret(q.f)}`}</h2><p>{q.short && !fixed ? `Cuerda ${k.open.length - q.s}, ${fret(q.f)}. Duró ${String(q.len).replace('.', ',')} segundos. Si no la repites, la cubro con la nota vecina.` : cents < 3 ? 'Ya estaba afinada.' : `Estaba ${cents} centésimas ${q.off > 0 ? 'alta' : 'baja'}. Ya la corregí; tu grabación original queda guardada.`}</p></div>
        <div className="acts"><Btn main={!(q.short && !fixed)} n="va" onClick={() => move('tocar')}>Tocarlo</Btn><Btn main={q.short && !fixed} n="otra" onClick={() => { if (q.short) setFixed(true); hear(q); }}>Repetir esta nota</Btn></div></>}
      {at === 'tocar' && <><div className="say"><h2>Ya es un instrumento. Tócalo</h2><p>Toca el mástil, tu teclado MIDI, o pídele una frase. Las notas que no grabaste salen de la más cercana.</p></div>
        <Pick label="Fuerza" all={FORCE} now={force} set={setForce} /><div className="acts"><Btn main n="va" onClick={() => move('guardar')}>Me gusta</Btn><Btn n="oir" onClick={riff}>Oír una frase</Btn></div></>}
      {at === 'guardar' && (saved ? <><div className="say"><h2>{name.current} ya está en tu estudio</h2><p>Sale en Canales, en Letra y melodía, en la banda y en la consola.{from === 'otro' ? ' Es solo para ti.' : ''}</p></div><div className="acts"><Btn main n="oir" onClick={riff}>Oír una frase</Btn><Btn n="otra" onClick={() => { setSaved(false); move('grabar'); }}>Crear otro</Btn></div></>
        : <><div className="say"><label className="name"><span>Nombre</span><input defaultValue={name.current} key={kind} onChange={(e) => { name.current = e.target.value; }} /></label></div>
          <fieldset><legend>¿De dónde salió el sonido?</legend>{[['yo', 'Lo toqué yo', 'Lo puedes compartir y vender.'], ['permiso', 'Otro músico, con permiso', 'Te pido el permiso por escrito.'], ['otro', 'De un programa o una canción', 'Queda solo para ti.']].map(([v, t, s]) => <label key={v}><input type="radio" name="de" checked={from === v} onChange={() => setFrom(v)} /><span><b>{t}</b>{s}</span></label>)}</fieldset>
          <div className="acts"><Btn main n="ok" onClick={() => setSaved(true)}>Guardar</Btn><Btn n="oir" onClick={riff}>Oír una frase</Btn></div></>)}
    </section></>}
  </div>;
}
createRoot(document.getElementById('raiz')).render(<App />);
