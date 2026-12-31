// Propuesta de Calíope, la ayudante del estudio. Se puede tocar, pero no suena, no guarda y no habla con ninguna IA: la conversación está escrita.
// Las pantallas de atrás son fotos del estudio de verdad (y de la maqueta de la cabina) con esos mismos cambios hechos. La canción y las medidas son inventadas.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './caliope.css';

const G = { play: 'M7 4v16l13-8z', pausa: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', ok: 'M5 13l5 5L20 7', vuelve: 'M9 14l-5-5 5-5M4 9h9a6 6 0 0 1 0 12h-3', mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', cierra: 'M6 6l12 12M18 6L6 18', envia: 'M12 19V5M6 11l6-6 6 6', a: 'M5 12h14M13 6l6 6-6 6', escribe: 'M4 7h16v10H4zM8 14h8M7.500 10.500h.1M12 10.500h.1M16.500 10.500h.1' };
const I = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true" fill={/play|pausa/.test(n) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round"><path d={G[n]} /></svg>;

// Su cara es una lira. Las cuerdas se mueven cuando oye o cuando habla.
function Lira({ on }) {
  const [t, set] = useState(0);
  useEffect(() => { if (!on || matchMedia('(prefers-reduced-motion:reduce)').matches) return; let id; const f = (x) => { set(x / 1000); id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [on]);
  return <svg className={'lira' + (on ? ' on' : '')} viewBox="0 0 64 64" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 49C6 40 9 22 17 17c5-3 7-7 4-11M43 49c15-9 12-27 4-32-5-3-7-7-4-11" stroke="#fff7e6" strokeWidth="3.200" /><path d="M14 17h36" stroke="#fff7e6" strokeWidth="3.200" /><path d="M20 48c3-3 21-3 24 0 1 6-4 11-12 11s-13-5-12-11z" stroke="#fff7e6" strokeWidth="3.200" />
    {[23, 27.500, 32, 36.500, 41].map((x, i) => { const b = on ? Math.sin(t * (9 + i * 2.300) + i * 1.700) * (3.200 + 1.200 * Math.sin(t * 2.100 + i)) : 0; return <path key={x} d={`M${x} 18Q${x + b} 32 ${x} 46`} stroke="#54d3ff" strokeWidth="2" />; })}</svg>;
}

// ── Las tres conversaciones ── marks: dónde se ve cada cambio, en % de la pantalla.
const TALK = {
  canales: { shot: 'a', at: 'Mirando el Coro', ask: 'El coro no levanta. ¿Qué le harías?', title: 'Dos cambios en el Coro', done: 'Listo, ya está en tu canción.',
    says: ['Arranca con los mismos acordes del verso, y su nota más alta también es la misma. Por eso el oído no siente que llegó algo nuevo.', 'Yo le cambiaría el comienzo y le subiría el final:'],
    items: [{ n: 'Acordes nuevos', was: ['Am7', 'D7', 'Gmaj7'], now: ['Cmaj7', 'D7', 'Bm7', 'Em7'], why: 'Abre en Do y no descansa hasta el final.', mark: [19.4, 30.6, 80.2, 7.7] }, { n: '«hoy» más arriba', was: ['Re'], now: ['Sol'], why: 'Queda por encima de todo el verso.', mark: [85.9, 38.6, 3.8, 10.2] }] },
  cabina: { shot: 'c', at: 'Oyendo el Coro', ask: 'La voz se me pierde en el coro.', title: 'Dos ajustes, solo en el Coro', done: 'Listo. En los versos no toqué nada.',
    says: ['Lo medí. En el coro, la guitarra y el piano suenan más duro que la voz y ocupan su mismo lugar, entre 1 y 4 kHz.', 'Si subo la voz, se aprieta todo. Mejor abrirle campo:'],
    items: [{ n: 'Guitarra y piano, más atrás', was: ['62', '58'], now: ['50', '44'], why: 'La voz gana sin subir el total.', mark: [18.3, 73.2, 15.9, 20.3] }, { n: 'Más presencia en la voz', was: ['60'], now: ['80'], why: 'Se entienden mejor las palabras.', mark: [89, 52.2, 4.500, 8.2] }] },
  celular: { shot: 'm', at: 'Te oigo', ask: 'Está muy rápida, se me acaba el aire.', title: 'Velocidad de la canción', done: 'Listo, quedó en 88.', says: ['Bajemos un poco. En 88 respiras entre frase y frase, y no pierde el baile.'], items: [{ n: 'Tempo', was: ['95'], now: ['88'], mark: [71.5, 19.1, 16, 5.500] }] }
};
const Chips = ({ list, now }) => <span className={'chips' + (now ? ' now' : '')}>{list.map((x, i) => <b key={i}>{x}</b>)}</span>;

function Card({ T, s, set }) {
  const { on, hear, done } = s, some = on.some(Boolean);
  if (done) return <div className="done" role="status"><span className="tick"><I n="ok" /></span><p>{T.done}</p><button type="button" className="b" onClick={() => set({ ...s, done: false, hear: '' })}><I n="vuelve" />Deshacer</button></div>;
  return <section className="card" aria-label={T.title}><h3>{T.title}</h3>
    {T.items.map((q, i) => <button type="button" className="item" key={q.n} role="checkbox" aria-checked={on[i]} disabled={T.items.length < 2} onClick={() => set({ ...s, on: on.map((v, j) => (j === i ? !v : v)) })}>{T.items.length > 1 && <i className="box">{on[i] && <I n="ok" />}</i>}<span className="body"><strong>{q.n}</strong><span className="flow"><Chips list={q.was} /><I n="a" /><Chips list={q.now} now /></span>{q.why && <small>{q.why}</small>}</span></button>)}
    <div className="hear" role="group" aria-label="Oír antes de decidir">{[['antes', 'Como está'], ['nuevo', 'Con el cambio']].map(([k, n]) => <button type="button" key={k} aria-pressed={hear === k} disabled={k === 'nuevo' && !some} onClick={() => set({ ...s, hear: hear === k ? '' : k })}><I n={hear === k ? 'pausa' : 'play'} />{n}</button>)}</div>
    <div className="acts"><button type="button" className="b" onClick={() => set({ ...s, on: on.map(() => false), hear: '' })}>Dejarlo así</button><button type="button" className="b main" disabled={!some} onClick={() => set({ ...s, done: true, hear: '' })}>Sí, hazlo</button></div></section>;
}

function Panel({ v, s, set, close }) {
  const T = TALK[v], [mode, setMode] = useState('pide'), [mic, setMic] = useState(false), [txt, setTxt] = useState(''), [more, setMore] = useState([]), end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [more, s.done]);
  const send = (e) => { e.preventDefault(); if (!txt.trim()) return; setMore([...more, txt.trim()]); setTxt(''); };
  return <aside className="panel" aria-label="Calíope"><header><Lira on={mic || !!s.hear} /><div><h2>Calíope</h2><p>{mic ? 'Te oigo' : T.at}</p></div><button type="button" className="round" aria-label="Guardar a Calíope" onClick={close}><I n="cierra" /></button></header>
    <div className="talk"><p className="me">{T.ask}</p>{T.says.map((x) => <p className="her" key={x}>{x}</p>)}
      {mode === 'pide' ? <Card T={T} s={s} set={set} /> : <div className="card"><h3>{T.title}</h3>{T.items.map((q) => <div className="item" key={q.n}><span className="body"><strong>{q.n}</strong><span className="flow"><Chips list={q.was} /><I n="a" /><Chips list={q.now} now /></span></span></div>)}<small>Hazlo tú cuando quieras. Te muestro dónde queda cada cosa.</small></div>}
      {more.map((x, i) => <div className="pair" key={i}><p className="me">{x}</p><p className="her">En esta maqueta solo tengo escrita la conversación de arriba.</p></div>)}<div ref={end} /></div>
    <footer><div className="mode" role="group" aria-label="Qué puede hacer">{[['pide', 'Hace si le digo sí'], ['aconseja', 'Solo aconseja']].map(([k, n]) => <button type="button" key={k} aria-pressed={mode === k} onClick={() => { setMode(k); set({ ...s, done: false, hear: '' }); }}>{n}</button>)}</div>
      <form onSubmit={send}><input value={txt} onChange={(e) => setTxt(e.target.value)} aria-label="Escríbele a Calíope" placeholder={mic ? 'Habla, te estoy oyendo…' : 'Pregúntale o pídele algo'} />{txt ? <button className="round main" aria-label="Enviar"><I n="envia" /></button> : <button type="button" className="round main" aria-pressed={mic} aria-label="Hablarle" onClick={() => setMic(!mic)}><I n="mic" /></button>}</form></footer></aside>;
}

// En el celular, hablando: la canción arriba y Calíope abajo.
function Voz({ s, set, close }) {
  const T = TALK.celular;
  return <aside className="panel voz" aria-label="Calíope"><header><Lira on={!s.done} /><div><h2>Calíope</h2><p>{s.done ? 'Cuando quieras' : T.at}</p></div><button type="button" className="round" aria-label="Guardar a Calíope" onClick={close}><I n="cierra" /></button></header>
    <div className="talk"><p className="me">{T.ask}</p>{T.says.map((x) => <p className="her" key={x}>{x}</p>)}<Card T={T} s={s} set={set} />{!s.done && <p className="hint">También puedes decirle «sí» o «déjala».</p>}</div></aside>;
}

function Screen({ T, s, name }) {
  const now = s.done || s.hear === 'nuevo', bit = (i) => (now && s.on[i] ? 1 : 0), src = `img/${T.shot}-${bit(0)}${T.items.length > 1 ? bit(1) : 0}.webp`;
  return <main className="screen"><div className="shot"><img src={src} alt={name} />{!s.done && s.hear !== 'antes' && T.items.map((q, i) => s.on[i] && <span key={q.n} className="mark" style={{ left: q.mark[0] + '%', top: q.mark[1] + '%', width: q.mark[2] + '%', height: q.mark[3] + '%' }} />)}</div></main>;
}

const VIEWS = ['canales', 'cabina', 'celular'], small = () => innerWidth < 700, here = () => { const [v, c] = location.hash.slice(1).split('-'); return [VIEWS.includes(v) ? v : small() ? 'celular' : 'canales', c === 'cerrada']; };
function App() {
  const [[v, shut], go] = useState(here), fresh = (k) => ({ on: TALK[k].items.map(() => true), hear: '', done: false }), [all, setAll] = useState(() => Object.fromEntries(VIEWS.map((k) => [k, fresh(k)])));
  useEffect(() => { const f = () => go(here()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const to = (k, c) => { location.hash = k + (c ? '-cerrada' : ''); }, s = all[v], set = (x) => setAll({ ...all, [v]: x }), T = TALK[v];
  return <div className={'cal ' + v + (shut ? ' shut' : '')}>
    {shut ? <main className="screen"><div className="shot"><img src={`img/${T.shot}-${v === 'celular' ? '00' : 'sola'}.webp`} alt="El estudio" /></div></main> : <Screen T={T} s={s} name="El estudio con la canción Luna de enero" />}
    {shut ? <nav className="rail"><button type="button" className="call" onClick={() => to(v)}><Lira /><span>Calíope</span></button><button type="button" className="round main" aria-label="Hablarle a Calíope" onClick={() => to(v)}><I n="mic" /></button></nav>
      : v === 'celular' ? <Voz s={s} set={set} close={() => to(v, true)} /> : <Panel key={v} v={v} s={s} set={set} close={() => to(v, true)} />}</div>;
}
createRoot(document.getElementById('raiz')).render(<App />);
