// Propuesta de «Conectar mi equipo»: se enchufa, se prueba, se mide una vez y queda para todo el estudio.
// Se puede tocar, pero no abre el micrófono, no suena y no guarda. Los aparatos y las medidas son inventados.
// index.html#buscar · #prueba · #medir · #listo · #suelto · #solo, y «,ipad» para verlo como en un iPad (#listo,ipad).
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './conectar.css';

const P = { ok: 'M5 12.500l4.500 4.500L19 7.500', cierra: 'M6 6l12 12M18 6L6 18', va: 'M5 12h14M13 6l6 6-6 6', otra: 'M20 12a8 8 0 1 1-2.500-5.800M20 4v5h-5', ojo: 'M12 8v5M12 16.500v.01M12 3l9.500 17h-19z', mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', teclas: 'M3 6h18v12H3zM9 6v7M15 6v7M9 13v5M15 13v5', pedal: 'M5 20h14l-2-14H7zM9 10h6' };
const I = ({ n }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
const Art = ({ k }) => <span className="art" aria-hidden="true" ref={(e) => { if (e && !e.firstChild) e.append(window.Studio936Iconos.art(k)); }} />;
const Btn = ({ n, main, children, ...p }) => <button type="button" className={'b' + (main ? ' main' : '')} {...p}>{n && <I n={n} />}<span>{children}</span></button>;

// ── Los aparatos, dibujados ──
const Mixer = () => <svg viewBox="0 0 220 150" role="img" aria-label="Consola Flow 8"><rect x="8" y="14" width="204" height="126" rx="14" fill="#20282c" stroke="#56666d" strokeWidth="2" />
  {[0, 1, 2, 3, 4, 5, 6].map((i) => <g key={i} transform={`translate(${26 + i * 24} 0)`}><circle cx="6" cy="34" r="7" fill="#11181b" stroke="#7c8f96" strokeWidth="1.500" /><circle cx="6" cy="34" r="2.500" fill={i < 2 ? '#26e8e0' : '#55656b'} /><path d="M6 56v66" stroke="#0c1113" strokeWidth="5" strokeLinecap="round" /><rect x="-2" y={[74, 84, 102, 104, 103, 104, 90][i]} width="16" height="11" rx="3" fill={i < 2 ? '#26e8e0' : '#a9b8bc'} /></g>)}<circle cx="199" cy="24" r="3" fill="#5dff9b" /></svg>;
const Phones = () => <svg viewBox="0 0 220 150" role="img" aria-label="Audífonos"><path d="M50 100V86a60 60 0 0 1 120 0v14" fill="none" stroke="#a9b8bc" strokeWidth="11" strokeLinecap="round" /><rect x="32" y="82" width="34" height="54" rx="15" fill="#20282c" stroke="#7c8f96" strokeWidth="2.500" /><rect x="154" y="82" width="34" height="54" rx="15" fill="#20282c" stroke="#7c8f96" strokeWidth="2.500" /><path d="M58 92v34M162 92v34" stroke="#26e8e0" strokeWidth="5" strokeLinecap="round" /></svg>;
const Laptop = () => <svg viewBox="0 0 220 150" role="img" aria-label="Micrófono del computador"><rect x="42" y="18" width="136" height="92" rx="9" fill="#20282c" stroke="#7c8f96" strokeWidth="2.500" /><rect x="52" y="28" width="116" height="72" rx="3" fill="#0f3b3c" /><path d="M20 122h180l-10 12H30z" fill="#a9b8bc" /><circle cx="110" cy="23" r="2" fill="#5dff9b" /><path d="M66 64h8l6-18 9 38 9-30 8 18 7-12 7 4h34" fill="none" stroke="#26e8e0" strokeWidth="3" strokeLinejoin="round" /></svg>;

// Barras de mentira: se mueven solo cuando «suena»
function useLevel(on, seed) { const [v, set] = useState(0); useEffect(() => { if (!on) { set(0); return; } let t = seed; const go = () => { t += .35; set(.45 + .3 * Math.sin(t) * Math.cos(t * .6) + .1 * Math.sin(t * 3)); }, k = setInterval(go, 90); go(); return () => clearInterval(k); }, [on]); return v; }
const Bar = ({ v }) => <span className="bar" aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} className={i / 28 < v ? (i > 22 ? 'hi' : 'on') : ''} />)}</span>;
const WHO = ['Voz', 'Guitarra', 'Bajo', 'Teclado', 'Nada'];
function Input({ n, who, pick, on }) { const v = useLevel(on && who !== 'Nada', n * 2); return <div className="input"><b className="num">{n}</b><label><span className="sr">Entrada {n}</span><select value={who} onChange={(e) => pick(e.target.value)}>{WHO.map((w) => <option key={w}>{w}</option>)}</select></label><Bar v={v} /><em className={v > .05 ? 'yes' : ''}>{who === 'Nada' ? 'Sin usar' : v > .05 ? 'Te oigo' : 'Esperando'}</em></div>; }

const STEPS = [['buscar', 'Enchufar'], ['prueba', 'Probar'], ['medir', 'Medir'], ['listo', 'Listo']];
const USES = ['Canales del DAW', 'Práctica', 'Cántalo', 'Looper', 'Consola en vivo'];

function App() {
  const first = decodeURIComponent(location.hash.slice(1)).split(','), phone = innerWidth < 640, ipad = phone || first.includes('ipad'), box = phone ? 'teléfono' : ipad ? 'iPad' : 'computador';
  const [at, go] = useState(first[0] || 'buscar'), [in1, set1] = useState('Voz'), [in2, set2] = useState('Guitarra'), [beat, tick] = useState(first[0] === 'medir' ? 2 : 0), [solo, setSolo] = useState(first[0] === 'solo');
  const still = first.includes('quieto'), busy = at === 'medir' && beat > 0;
  useEffect(() => { if (!busy || still) return; const t = setTimeout(() => (beat >= 4 ? go('listo') : tick(beat + 1)), 600); return () => clearTimeout(t); }, [beat, busy]);
  const found = at !== 'buscar' && at !== 'suelto', lost = at === 'suelto', real = at === 'solo' ? 'prueba' : at, [guess, setGuess] = useState(false), step = STEPS.findIndex(([k]) => k === (lost ? 'buscar' : real));
  const name = solo ? 'Micrófono del ' + box : 'Flow 8', ms = solo ? 62 : 38, singing = real === 'prueba' || at === 'listo';
  const restart = () => { tick(0); go('buscar'); setSolo(false); };
  return <div className="cn">
    <header><div><h1>Conectar mi equipo</h1><p>Se hace una vez. Después enchufas y grabas.</p></div>
      <ol className="steps" aria-label="Pasos">{STEPS.map(([k, t], i) => <li key={k} className={i < step || at === 'listo' ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}><i>{i < step || at === 'listo' ? <I n="ok" /> : i + 1}</i>{t}</li>)}</ol>
      <button type="button" className="b x" aria-label="Cerrar"><I n="cierra" /></button></header>

    <section className={'path' + (found ? ' is-found' : '') + (lost ? ' is-lost' : '') + (singing ? ' is-live' : '')} aria-label="Por dónde pasa el sonido">
      <figure><div className="draw duo"><Art k="voz" />{!solo && <Art k="guitarra" />}</div><figcaption><b>Lo que tocas</b><span>{solo ? 'Tu voz, al aire' : found ? [in1, in2].filter((w) => w !== 'Nada').join(' y ').replace(/ y ./, (t) => t.toLowerCase()) || 'Nada todavía' : 'Voz, guitarra, bajo, teclado'}</span></figcaption></figure>
      <i className="wire" />
      <figure className="gear"><div className="draw">{solo ? <Laptop /> : <Mixer />}</div><figcaption><b>{found ? name : lost ? 'Flow 8' : 'Tu equipo'}</b><span>{found ? <><I n="ok" />Conectado</> : lost ? <><I n="ojo" />Se soltó el cable</> : 'Tarjeta de sonido o consola'}</span></figcaption></figure>
      <i className="wire" />
      <figure><div className="draw"><Phones /></div><figcaption><b>Lo que oyes</b><span>{solo ? 'Audífonos del ' + box : found ? 'Audífonos del ' + name : 'Audífonos o parlantes'}</span></figcaption></figure>
    </section>

    <section className="do" aria-live="polite">
      {real === 'buscar' && <><div className="say"><h2>Enchufa tu equipo por USB</h2><p>Apenas lo conectes, lo reconozco. Conecta ahí mismo tus audífonos.</p></div><div className="acts"><Btn main n="va" onClick={() => go('prueba')}>Ya lo conecté</Btn><Btn n="mic" onClick={() => { setSolo(true); set2('Nada'); go('prueba'); }}>Solo este {box}</Btn></div></>}
      {real === 'prueba' && <><div className="say"><h2>{solo ? 'Canta algo' : 'Canta y toca'}</h2><p>{solo ? 'Si la barra se mueve, te oigo. Usa audífonos para que la música no se meta en tu voz.' : 'Di qué hay en cada entrada. Cada una graba en su propio canal.'}</p></div>
        <div className="inputs"><Input n={1} who={in1} pick={set1} on />{!solo && <Input n={2} who={in2} pick={set2} on />}</div><div className="acts"><Btn main n="va" onClick={() => { tick(0); go('medir'); }}>Suena bien</Btn><Btn n="otra" onClick={restart}>Usar otro equipo</Btn></div></>}
      {at === 'medir' && <><div className="say"><h2>{busy ? 'Oyendo los golpes' : 'Acerca un audífono al micrófono'}</h2><p>{busy ? 'No hagas ruido. Son dos segundos.' : 'Doy cuatro golpes y mido cuánto tarda tu equipo. Así tu voz cae a tiempo con la música.'}</p></div>
        <div className="beats" role="img" aria-label={`${beat} de 4 golpes`}>{[1, 2, 3, 4].map((i) => <i key={i} className={i < beat ? 'was' : i === beat ? 'now' : ''} />)}</div><div className="acts"><Btn main n="va" disabled={busy} onClick={() => { setGuess(false); tick(1); }}>{busy ? 'Midiendo' : 'Medir'}</Btn><Btn onClick={() => { setGuess(true); go('listo'); }}>Ahora no</Btn></div></>}
      {at === 'listo' && <><div className="say"><h2>Listo. Ya puedes cantar</h2><p>{guess ? 'Corrijo el retraso con lo que dice el navegador. Si tu voz cae tarde, mide cuando quieras.' : `Tu equipo tarda ${ms} milésimas. Studio 9:36 las corrige solo en todo lo que grabes.`}</p><ul className="uses" aria-label="Sirve en">{USES.map((u) => <li key={u}><I n="ok" />{u}</li>)}</ul></div>
        <div className="acts"><Btn main n="mic">Cantar ahora</Btn><Btn n="otra" onClick={restart}>Usar otro equipo</Btn></div></>}
      {lost && <><div className="say"><h2>Se soltó el cable del Flow 8</h2><p>Lo que alcanzaste a grabar está guardado. Vuelve a enchufarlo y sigo con las mismas entradas y la misma medida.</p></div><div className="acts"><Btn main n="otra" onClick={() => go('listo')}>Ya lo enchufé</Btn><Btn n="mic" onClick={() => { setSolo(true); set2('Nada'); go('prueba'); }}>Seguir sin él</Btn></div></>}
    </section>

    <section className="extra" aria-label="Teclado y pedal">
      {ipad ? <p><I n="teclas" /><span><b>Teclado y pedal</b>En el {phone ? 'iPhone' : box} el navegador no recibe MIDI. Conecta el teclado con su cable de audio a una entrada.</span></p>
        : <><p className={found ? 'is-on' : ''}><I n="teclas" /><span><b>Teclado</b>{found ? 'Conectado por MIDI. Toca una tecla y suena.' : 'Enchúfalo por USB y aparece aquí.'}</span></p><p className={found && !solo ? 'is-on' : ''}><I n="pedal" /><span><b>Pedal</b>{found && !solo ? 'Conectado. Pisa: graba y para.' : 'Enchúfalo por USB y aparece aquí.'}</span></p></>}
    </section>
  </div>;
}
createRoot(document.getElementById('raiz')).render(<App />);
