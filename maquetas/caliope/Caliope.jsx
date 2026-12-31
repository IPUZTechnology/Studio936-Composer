// Propuesta de Calíope, la ayudante del estudio: se conversa con ella, te guía por la pantalla o toma el control. Segunda versión.
// Se puede tocar. Lo que suena es una lira hecha con cuentas (suena.js). No oye, no guarda y no habla con ninguna IA: las conversaciones están escritas.
// Las pantallas son fotos del estudio de verdad con cada paso hecho (y de la maqueta de la cabina). La canción y las medidas son inventadas.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { NUEVO, toca } from './suena.js';
import { Llegada } from './Llegada.jsx';
import './caliope.css';

const G = { play: 'M7 4v16l13-8z', pausa: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', para: 'M7 7h10v10H7z', ok: 'M5 13l5 5L20 7', vuelve: 'M9 14l-5-5 5-5M4 9h9a6 6 0 0 1 0 12h-3', mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', cierra: 'M6 6l12 12M18 6L6 18', envia: 'M12 19V5M6 11l6-6 6 6', voz: 'M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12', muda: 'M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5', charla: 'M4 5h16v11H10l-5 4v-4H4z', guia: 'M12 21s-7-6-7-11.500a7 7 0 0 1 14 0C19 15 12 21 12 21zM12 7.500a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z', mano: 'M5 3l14 8.500-6.200 1.300L9.500 19z' };
const I = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true" fill={/play|pausa|para|mano/.test(n) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.100" strokeLinecap="round" strokeLinejoin="round"><path d={G[n]} /></svg>;

// Su cara es una lira. Las cuerdas se mueven cuando oye o cuando habla.
function Lira({ on }) {
  const [t, set] = useState(0);
  useEffect(() => { if (!on || matchMedia('(prefers-reduced-motion:reduce)').matches) return; let id; const f = (x) => { set(x / 1000); id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [on]);
  return <svg className={'lira' + (on ? ' on' : '')} viewBox="0 0 64 64" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 49C6 40 9 22 17 17c5-3 7-7 4-11M43 49c15-9 12-27 4-32-5-3-7-7-4-11M14 17h36M20 48c3-3 21-3 24 0 1 6-4 11-12 11s-13-5-12-11z" stroke="#fff7e6" strokeWidth="3.200" />
    {[23, 27.500, 32, 36.500, 41].map((x, i) => { const b = on ? Math.sin(t * (9 + i * 2.300) + i * 1.700) * (3.200 + 1.200 * Math.sin(t * 2.100 + i)) : 0; return <path key={x} d={`M${x} 18Q${x + b} 32 ${x} 46`} stroke="#54d3ff" strokeWidth="2" />; })}</svg>;
}

// ── Las conversaciones ── Cada lugar va en % de la pantalla: [izquierda, arriba, ancho, alto].
// guia: [foto, lugar, título, qué hacer]. hace: [foto, lugar, paso del plan que va haciendo]. La última foto es el resultado.
const A = { c1: [19.8, 31, 21.4, 7], c3: [64.5, 31, 21.4, 7], c4: [86.900, 31, 12.600, 7], nota: [58.2, 25.2, 4.100, 3.600], cal: [66.5, 40.200, 8.700, 3.600], ok: [58.2, 61, 20.6, 4.200], hoy: [85.9, 40.6, 3.8, 8.6], ta: [74.4, 40.6, 4, 8.6], gp: [18.3, 73.2, 15.9, 20.3], pre: [89, 52.2, 4.500, 8.2], tempo: [71.5, 19.1, 16, 5.500], vel: [94.200, 2.200, 4.100, 4.400] };
const TALK = {
  coro: { antes: 'g-0', queda: 'g-7', suena: [{}, { acordes: NUEVO, sube: 5 }], curva: true, lugar: 'Contigo en el Coro',
    chat: [['yo', 'El coro no levanta. ¿Qué le harías?'], ['ella', 'Arranca con los mismos acordes del verso, y su nota más alta también es la misma. El oído no siente que llegó algo nuevo.'], ['yo', '¿Y cómo se arregla?'], ['ella', 'Yo abriría en Cmaj7 y subiría «hoy» hasta Sol, para que quede por encima de todo el verso. ¿Cómo seguimos?']],
    guia: [['g-0', A.c1, 'Toca el primer acorde', 'Es el Am7 del Coro. Se abre el editor.'], ['g-1', A.nota, 'Escoge la nota C', 'C es Do. Está arriba, en «Nota».'], ['g-2', A.cal, 'Ahora «Maj7»', 'Está en «Calidad». Es lo que lo hace sonar abierto.'], ['g-3', A.ok, 'Toca «Aplicar»', 'Antes lo puedes oír con «Acorde».'], ['g-4', null, 'Ya abre distinto', 'Tu Coro empieza en Cmaj7. ¿Seguimos con los otros cambios?']],
    pide: 'Voy a cambiar tres acordes y una nota, solo en el Coro. No toco tus grabaciones.', plan: ['Am7 pasa a Cmaj7', 'Gmaj7 pasa a Bm7', 'Cierra en Em7', '«hoy» sube a Sol'],
    hace: [['g-0', A.c1, 0], ['g-1', A.nota, 0], ['g-2', A.cal, 0], ['g-3', A.ok, 0], ['g-4', A.c3, 1], ['g-5', A.c4, 2], ['g-6', A.hoy, 3], ['g-7', A.hoy, 4]] },
  letra: { antes: 'g-0', queda: 'l-2', suena: [{}, {}], curva: true, lugar: 'Contigo en la letra',
    chat: [['yo', '¿Cómo ves la letra del coro?'], ['ella', '«Canta conmigo» invita, y se canta fácil: la sílaba fuerte, «mi», cae en el primer tiempo. Eso no lo tocaría.'], ['ella', '«Hasta hoy» sí lo pensaría: invitas a alguien y ahí mismo se acaba. Con «hasta el sol» queda una imagen, y cabe en las mismas notas.'], ['ella', 'Es tu letra. Si «hoy» dice algo que yo no sé, déjala. ¿Cómo seguimos?']],
    guia: [['g-0', A.ta, 'Dos toques en la nota de «ta»', 'Escribe «ta el» y acepta.'], ['l-1', A.hoy, 'Dos toques en la de «hoy»', 'Escribe «sol» y acepta.'], ['l-2', null, 'Ya dice «hasta el sol»', 'Cántala dos veces antes de decidir.']],
    pide: 'Voy a cambiar dos sílabas del Coro. La melodía queda igual.', plan: ['«ta» pasa a «ta el»', '«hoy» pasa a «sol»'], hace: [['g-0', A.ta, 0], ['l-1', A.hoy, 1], ['l-2', A.hoy, 2]] },
  produccion: { antes: 'g-0', queda: 'p-1', suena: [{}, { bpm: 88 }], curva: true, lugar: 'Contigo en la producción',
    chat: [['yo', 'Siento que va muy rápido, se me acaba el aire.'], ['ella', 'Está en 95. En «Canta conmigo hasta hoy» no hay ni un silencio, y por eso no alcanzas a respirar.'], ['ella', 'La probaría en 88: cada frase gana casi un segundo y el funk se siente más pesado. ¿Cómo seguimos?']],
    guia: [['g-0', A.vel, 'Toca el número', 'Escribe 88 y listo.'], ['p-1', null, 'Quedó en 88', 'Cántala otra vez y me cuentas.']],
    pide: 'Voy a bajar la velocidad de 95 a 88. Tus grabaciones quedan guardadas como están.', plan: ['Velocidad a 88'], hace: [['g-0', A.vel, 0], ['p-1', A.vel, 1]] },
  cabina: { antes: 'c-00', queda: 'c-11', suena: [{ fondo: .34, canto: .2 }, { fondo: .13, canto: .42 }], lugar: 'Contigo en la cabina',
    chat: [['yo', 'La voz se me pierde en el coro.'], ['ella', 'Lo medí: la guitarra y el piano ocupan el mismo lugar de tu voz, entre 1 y 4 kHz. Si solo subo la voz, se aprieta todo.'], ['ella', 'Mejor abrirle campo: bajo un poco esos dos y le doy presencia a la voz. ¿Cómo seguimos?']],
    guia: [['c-00', A.gp, 'Baja la guitarra y el piano', 'La guitarra a 50 y el piano a 44. Estás en «Coro», así que los versos no cambian.'], ['c-10', A.pre, 'Sube «Presencia»', 'Hasta 80. Las palabras se entienden mejor.'], ['c-11', null, 'La voz ya tiene campo', 'Óyelo completo. Tu oído decide.']],
    pide: 'Voy a mover dos volúmenes y una perilla, solo en el Coro.', plan: ['Guitarra a 50 y piano a 44', 'Presencia de la voz a 80'], hace: [['c-00', A.gp, 0], ['c-10', A.pre, 1], ['c-11', A.pre, 2]] },
  celular: { antes: 'm-00', queda: 'm-10', suena: [{}, { bpm: 88 }], lugar: 'Contigo en la canción',
    chat: [['yo', 'Está muy rápida, se me acaba el aire.'], ['ella', 'Bajémosla de 95 a 88: respiras entre frase y frase y no pierde el baile. ¿Cómo seguimos?']],
    guia: [['m-00', A.tempo, 'Toca el número', 'Escribe 88 y listo.'], ['m-10', null, 'Quedó en 88', 'Cántala otra vez y me cuentas.']],
    pide: 'Voy a bajar la velocidad de 95 a 88.', plan: ['Velocidad a 88'], hace: [['m-00', A.tempo, 0], ['m-10', A.tempo, 1]] }
};
// Sus cuatro oficios. Son las cuatro cuerdas de la llegada.
const ASK = { coro: 'Música', letra: 'Letra', cabina: 'Sonido', produccion: 'Producción' };
const MODES = [['charla', 'Conversar', 'charla'], ['guia', 'Guíame', 'guia'], ['control', 'Hazlo tú', 'mano']];
const B = ({ n, main, children, ...p }) => <button type="button" className={'b' + (main ? ' main' : '')} {...p}>{n && <I n={n} />}{children}</button>;
const Pair = ({ hear, set }) => <div className="hear" role="group" aria-label="Comparar">{[['antes', 'Como estaba'], ['queda', 'Como queda']].map(([k, n]) => <button type="button" key={k} aria-pressed={hear === k} onClick={() => set(hear === k ? '' : k)}><I n={hear === k ? 'pausa' : 'play'} />{n}</button>)}</div>;

// s.mode; s.paso: en qué paso va la guía o el control (-1: todavía no le han dicho que sí); s.stop: en pausa.
function Work({ T, s, put, ir }) {
  const last = s.mode === 'guia' ? T.guia.length - 1 : T.hace.length - 1, end = s.paso >= last;
  if (s.mode === 'charla') return <div className="next"><Pair hear={s.hear} set={(hear) => put({ hear })} /><div className="acts"><B n="guia" onClick={() => ir('guia')}>Guíame</B><B main n="mano" onClick={() => ir('control')}>Hazlo tú</B></div></div>;
  if (s.mode === 'guia') return <section className="card"><h3>{end ? 'Listo, lo hiciste tú' : last > 1 ? `Paso ${s.paso + 1} de ${last}` : 'Un solo paso'}</h3>{!end && <p>Toca donde está la luz. Yo voy viendo y te sigo.</p>}
    <ol>{T.guia.slice(0, last).map(([, , n, d], i) => <li key={n} className={i < s.paso ? 'ya' : i === s.paso ? 'va' : ''}><button type="button" onClick={() => put({ paso: i })} aria-current={i === s.paso ? 'step' : undefined}><b>{i < s.paso ? <I n="ok" /> : i + 1}</b><span><strong>{n}</strong>{i === s.paso && <small>{d}</small>}</span></button></li>)}</ol>
    {end ? <><p>{T.guia[last][3]}</p><div className="acts"><B onClick={() => put({ paso: 0 })}>Repetir</B><B main n="mano" onClick={() => ir('control')}>Sigue tú</B></div></> : <div className="acts"><B disabled={!s.paso} onClick={() => put({ paso: s.paso - 1 })}>Atrás</B><B onClick={() => put({ paso: s.paso + 1 })}>Haz este paso</B></div>}</section>;
  const done = s.paso < 0 ? -1 : T.hace[s.paso][2];
  return <section className="card"><h3>{s.paso < 0 ? '¿Me dejas hacerlo?' : end ? 'Listo, quedó hecho' : s.stop ? 'En pausa' : 'Mira lo que voy haciendo'}</h3>{s.paso < 0 && <p>{T.pide}</p>}
    <ol className="plan">{T.plan.map((n, i) => <li key={n} className={i < done ? 'ya' : i === done && !end ? 'va' : ''}><b>{i < done ? <I n="ok" /> : i + 1}</b><strong>{n}</strong></li>)}</ol>
    {s.paso < 0 ? <div className="acts"><B onClick={() => ir('charla')}>Ahora no</B><B main onClick={() => put({ paso: 0, stop: false })}>Sí, hazlo</B></div>
      : end ? <><Pair hear={s.hear} set={(hear) => put({ hear })} /><div className="acts"><B n="vuelve" onClick={() => ir('charla')}>Deshacer todo</B><B main onClick={() => ir('charla', true)}>Me gusta</B></div></>
        : <div className="acts"><B n={s.stop ? 'play' : 'pausa'} onClick={() => put({ stop: !s.stop })}>{s.stop ? 'Seguir' : 'Pausar'}</B><B n="para" onClick={() => ir('charla')}>Parar</B></div>}</section>;
}

function Panel({ v, T, s, put, ir, close, abre }) {
  const [oye, setOye] = useState(false), [habla, setHabla] = useState(true), [txt, setTxt] = useState(''), box = useRef(null);
  useEffect(() => { const e = box.current; if (e) e.scrollTop = e.scrollHeight; }, [s.mode, s.paso, s.more.length, oye]);
  const send = (e) => { e.preventDefault(); if (!txt.trim()) return; put({ more: [...s.more, txt.trim()] }); setTxt(''); };
  return <aside className={'panel m-' + s.mode} aria-label="Calíope"><header><Lira on={oye || !!s.hear} /><div><h2>Calíope</h2><p>{oye ? 'Te está oyendo' : T.lugar}</p></div>
    <button type="button" className="round" aria-pressed={habla} aria-label={habla ? 'Me responde con voz. Tocar para que solo escriba' : 'Solo escribe. Tocar para que responda con voz'} title={habla ? 'Responde con voz' : 'Solo escribe'} onClick={() => setHabla(!habla)}><I n={habla ? 'voz' : 'muda'} /></button><button type="button" className="round" aria-label="Guardar a Calíope" onClick={close}><I n="cierra" /></button></header>
    <div className="mode" role="group" aria-label="Cómo me ayuda">{MODES.map(([k, n, ic]) => <button type="button" key={k} aria-pressed={s.mode === k} onClick={() => ir(k)}><I n={ic} />{n}</button>)}</div>
    <div className="talk" ref={box}><div className="chat">{T.chat.map(([w, x]) => <p className={w} key={x}>{x}</p>)}</div>{s.ok ? <p className="ella">Qué bueno. Quedó en tu canción, y lo puedes deshacer cuando quieras.</p> : <Work T={T} s={s} put={put} ir={ir} />}
      {s.more.map((x, i) => <div className="chat" key={i}><p className="yo">{x}</p><p className="ella">En esta maqueta solo tengo escrita la conversación de arriba.</p></div>)}</div>
    <footer>{!(v === 'celular' && innerWidth >= 700) && s.mode === 'charla' && !oye && <div className="ask" role="group" aria-label="De qué hablamos">{Object.entries(ASK).map(([k, n]) => <button type="button" key={k} aria-pressed={k === v || (v === 'celular' && k === 'produccion')} onClick={() => abre(k)}>{n}</button>)}</div>}{oye ? <div className="oye"><Lira on /><p>Habla tranquilo, te oigo…</p><B onClick={() => setOye(false)}>Terminar</B></div>
      : <form onSubmit={send}><input value={txt} onChange={(e) => setTxt(e.target.value)} aria-label="Escríbele a Calíope" placeholder="Háblale o escríbele" />{txt ? <button className="round main" aria-label="Enviar"><I n="envia" /></button> : <button type="button" className="round main" aria-label="Hablarle" onClick={() => setOye(true)}><I n="mic" /></button>}</form>}</footer></aside>;
}

// La melodía dibujada sobre sus propias notas mientras suena. Medidas en la foto de 2166 × 1476.
const NOTAS = [[446, 634], [567, 628], [687, 622], [927, 628], [1107, 634], [1407, 640], [1647, 628], [1887, 628]];
function Curva({ nota, alta }) {
  const pts = NOTAS.map(([x, y], i) => [x, alta && i === 7 ? 610 : y]), d = pts.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = pts[i - 1], m = (a + x) / 2; return `C${m} ${b} ${m} ${y} ${x} ${y}`; });
  return <svg className="curva" viewBox="0 0 2166 1476" aria-hidden="true">{pts.map(([x, y], i) => i <= nota && <g key={i} className={i === nota ? 'va' : ''}>{i > 0 && <path pathLength="1" d={`M${pts[i - 1]}${d[i]}`} />}<circle cx={x} cy={y} r="13" /></g>)}</svg>;
}

// Lo que se ve sobre el estudio: la luz de la guía con su letrero, o la mano de Calíope trabajando.
function Screen({ T, s, put, ir, nota, chico }) {
  const run = s.mode === 'control' && s.paso >= 0, busy = run && s.paso < T.hace.length - 1, g = s.mode === 'guia' ? T.guia[s.paso] : null, h = run ? T.hace[s.paso] : null;
  const img = s.hear ? T[s.hear] : g ? g[0] : h ? h[0] : s.ok ? T.queda : T.antes, L = g?.[1], right = L && L[0] + L[2] / 2 > 60, up = L && L[1] > 66;
  // En el celular la foto es la del computador: se acerca sola a lo que ella señala.
  const F = L || (busy && h[1]), zoom = chico && F ? { transform: 'scale(2.300)', transformOrigin: `${F[0] + F[2] / 2}% ${F[1] + F[3] / 2}%` } : undefined;
  return <main className={'screen' + (busy ? ' busy' : '') + (chico ? ' chico' : '')}><div className="shot" style={zoom}>{[...new Set([T.antes, T.queda, ...T.guia.map((x) => x[0]), ...T.hace.map((x) => x[0])])].map((n) => <img key={n} src={`img/${n}.webp`} className={n === img ? 'on' : ''} alt={n === img ? 'El estudio con la canción Luna de enero' : ''} />)}
    {T.curva && s.hear && <Curva nota={nota} alta={T.suena[1].sube && s.hear === 'queda'} />}
    {L && <><button type="button" className="luz" aria-label={g[2]} style={{ left: L[0] + '%', top: L[1] + '%', width: L[2] + '%', height: L[3] + '%' }} onClick={() => put({ paso: s.paso + 1 })}><b>{s.paso + 1}</b></button>
      <div className={'dice' + (up ? ' up' : '')} style={{ ...(right ? { right: 100 - L[0] - L[2] + '%' } : { left: L[0] + '%' }), ...(up ? { bottom: 100 - L[1] + '%' } : { top: L[1] + L[3] + '%' }) }}><Lira /><span><strong>{g[2]}</strong><small>{g[3]}</small></span></div></>}
    {busy && <div className={'cursor' + (s.stop ? ' quieto' : '') + (h[1][0] > 70 ? ' der' : '')} key="cursor" style={{ left: h[1][0] + h[1][2] / 2 + '%', top: h[1][1] + h[1][3] / 2 + '%' }}><i key={s.paso} /><I n="mano" /><span>Calíope</span></div>}</div>
    {busy && <div className="aviso" role="status"><Lira on={!s.stop} /><span>{s.stop ? 'Calíope espera' : 'Calíope tiene el control'}</span><button type="button" onClick={() => ir('charla')}>Parar</button></div>}</main>;
}

// Guardada también va mirando. Dice una sola cosa, y nunca mientras se graba.
const IDEA = { coro: 'Le di una mirada a tu Coro. Tengo una idea para que levante.', produccion: 'Va un poco rápida para lo que dice. ¿La probamos más lenta?', letra: 'Hay una palabra del Coro que yo pensaría dos veces.', cabina: 'La voz se está escondiendo en el Coro. ¿La sacamos?', celular: 'Esa frase quedó sin aire. ¿La miramos?' };
const VIEWS = { conversar: ['coro', 'charla'], guia: ['coro', 'guia'], control: ['coro', 'control'], letra: ['letra', 'charla'], produccion: ['produccion', 'charla'], cabina: ['cabina', 'charla'], celular: ['celular', 'charla'] };
const here = () => { const [v, c] = location.hash.slice(1).split('-'); return [...(VIEWS[v] || VIEWS[innerWidth < 700 ? 'celular' : 'conversar']), c === 'cerrada', !VIEWS[v]]; };
const fresh = (mode, more = []) => ({ mode, more, paso: mode === 'control' ? -1 : 0, hear: '', stop: false, ok: false });
function App() {
  const [[v, mode0, shut0, llega], setV] = useState(here), [shut, setShut] = useState(shut0), [calla, setCalla] = useState(false), [s, set] = useState(() => fresh(mode0)), T = TALK[v], put = (x) => set((o) => ({ ...o, ...x })), ir = (m, ok) => set((o) => ({ ...fresh(m, o.more), ok: !!ok }));
  useEffect(() => { const f = () => { const n = here(); setV(n); setShut(n[2]); setCalla(false); set(fresh(n[1])); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  // Comparar suena de verdad: la lira toca el Coro como estaba o como queda.
  const [nota, setNota] = useState(-1); useEffect(() => { setNota(-1); if (!s.hear) return; return toca(T.suena[s.hear === 'queda' ? 1 : 0], setNota, () => put({ hear: '' })); }, [s.hear, v]);
  const chico = v !== 'celular' && innerWidth < 700, abre = (k) => { const n = '#' + (k === 'coro' ? 'conversar' : k === 'produccion' && innerWidth < 700 ? 'celular' : k); if (location.hash === n) dispatchEvent(new Event('hashchange')); else location.hash = n; };
  // Tomar el control: avanza solo hasta terminar. Si tocan el estudio, lo suelta y espera.
  const going = s.mode === 'control' && s.paso >= 0 && s.paso < T.hace.length - 1 && !s.stop; useEffect(() => { if (!going) return; const t = setTimeout(() => put({ paso: s.paso + 1 }), 1500); return () => clearTimeout(t); }, [going, s.paso]);
  if (llega) return <div className="cal inicio"><img className="fondo" src={`img/${innerWidth < 700 ? 'm-00' : 'a-sola'}.webp`} alt="" /><Llegada ir={abre} titulo="Luna de enero" face={(n) => <I n={n} />} cerrar={() => { location.hash = innerWidth < 700 ? 'celular-cerrada' : 'conversar-cerrada'; }} /></div>;
  return <div className={'cal ' + v + (shut ? ' shut' : '')} onPointerDownCapture={(e) => { if (going && e.target.closest('.shot')) put({ stop: true }); }}>
    {shut ? <main className="screen"><div className="shot"><img className="on" src={`img/${v === 'coro' || v === 'letra' ? 'a-sola' : v === 'cabina' ? 'c-sola' : v === 'celular' ? 'm-00' : 'a-sola'}.webp`} alt="El estudio" /></div>{!calla && <div className="idea"><span>{IDEA[v]}</span><div className="acts"><B onClick={() => setCalla(true)}>Ahora no</B><B main onClick={() => setShut(false)}>Cuéntame</B></div></div>}</main> : <Screen T={T} s={s} put={put} ir={ir} nota={nota} chico={chico} />}
    {shut ? <nav className="rail"><button type="button" className="call" onClick={() => { location.hash = 'llegada'; }}><Lira /><span>Calíope</span></button><button type="button" className="round main" aria-label="Hablarle a Calíope" onClick={() => setShut(false)}><I n="mic" /></button></nav>
      : <Panel key={v} v={v} T={T} s={s} put={put} ir={ir} abre={abre} close={() => setShut(true)} />}</div>;
}
createRoot(document.getElementById('raiz')).render(<App />);
