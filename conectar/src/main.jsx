// Conectar mi equipo: se enchufa, se prueba, se mide una vez y queda para todo el estudio.
// Lo que se deja aquí lo leen js/entrada.js (por dónde entra y a qué canal va cada entrada) y js/grabar.js (el retraso medido).
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { GAP, HITS, LEAD, measure, sweep, tape } from './medir.mjs';
import { noteName, ports, press, same } from './midi.mjs';

const W = window, E = () => W.Studio936Entrada, R = () => W.Studio936TrackRecorder, ctx = () => W.__studio936AudioCtx, DELAY = 's936_consola_retraso_v1', O = () => W.Studio936Salida;
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (_) { return {}; } }, say = (t) => R()?.say?.(t);
const touch = matchMedia('(pointer:coarse)').matches, BOX = !touch ? 'computador' : Math.min(screen.width, screen.height) < 600 ? 'teléfono' : /android/i.test(navigator.userAgent) ? 'equipo' : 'iPad', HAS_MIDI = !!navigator.requestMIDIAccess;
// Una tarjeta o una consola por cable. En la aplicación de computador las entradas vienen sueltas y por pareja: aquí se usa la pareja 1 y 2.
const real = (l) => l.filter((d) => !d.id.startsWith('s936:') || /1 y 2/.test(d.label) || !l.some((x) => x.group === d.group && /1 y 2/.test(x.label)));
const wired = (d) => d.order <= 1;
const LANES = ['voz', 'voz2', 'guitarra', 'guitarra2', 'bajo', 'piano', 'sintetizador', 'bateria', 'saxo', 'violin', 'otro'];
const label = (id) => R()?.laneInfo?.(id)?.label.trim() || id;
const measured = (name) => read(DELAY)[name] || null;

// ── Estado de afuera: el botón y el pedal ──
let open = false, near = false, n = 0; const ears = new Set(), bump = () => { n++; ears.forEach((f) => f()); };
async function look() { const g = E()?.gear(), was = near; near = !!g && (await E().list()).some((d) => d.id === g.id || (d.label && d.label === g.label)); if (near !== was) bump(); paint(); }
function paint() { document.querySelectorAll('.s936-ch-gear').forEach(dress); }
function dress(b) { const g = E()?.gear(), on = !!g && near, t = on ? g.name : 'Conectar'; b.classList.toggle('is-on', on); b.querySelector('span').textContent = t.length > 18 ? t.slice(0, 17) + '…' : t; b.title = on ? `Tu equipo: ${g.name}. Cambiar, probar o medir` : 'Conectar mi equipo: tarjeta de sonido, micrófono, teclado o pedal'; b.setAttribute('aria-label', on ? 'Mi equipo: ' + g.name : 'Conectar mi equipo'); }
function button() { const b = document.createElement('button'); b.type = 'button'; b.className = 's936-ch-export s936-ch-gear'; b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/></svg><span></span>'; dress(b); b.onclick = show; return b; }
function show() { if (R()?.isRecordingActive?.()) return say('Termina de grabar y después conecta tu equipo.'); W.Studio936SuiteProChart?.mandos?.stop?.(); ctx()?.resume?.(); open = true; bump(); }

let access = null, taught = null, heard = null; // heard: lo que oye la ventana mientras está abierta
const onMidi = (e) => { const p = press(e.data); if (!p) return; if (heard) return heard(p); if (!same(p, taught)) return; const b = document.getElementById('mainRecBtn'), r = b?.getBoundingClientRect(); if (r?.width && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) b.click(); }; // solo si ● está a la vista: con otra ventana encima, el pedal es de ella
async function midi() { if (!HAS_MIDI) return null; access = access || await navigator.requestMIDIAccess(); const hook = () => { access.inputs.forEach((i) => { i.removeEventListener('midimessage', onMidi); i.addEventListener('midimessage', onMidi); }); bump(); }; access.onstatechange = hook; hook(); return access; }

// ── Dibujos ──
const P = { ok: 'M5 12.500l4.500 4.500L19 7.500', cierra: 'M6 6l12 12M18 6L6 18', va: 'M5 12h14M13 6l6 6-6 6', otra: 'M20 12a8 8 0 1 1-2.500-5.800M20 4v5h-5', ojo: 'M12 8v5M12 16.500v.01M12 3l9.500 17h-19z', mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3', teclas: 'M3 6h18v12H3zM9 6v7M15 6v7M9 13v5M15 13v5', pedal: 'M5 20h14l-2-14H7zM9 10h6', bafle: 'M6 3h12v18H6zM12 17.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 7v.01', audifonos: 'M4 18v-5a8 8 0 0 1 16 0v5M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z', consola: 'M4 4h16v16H4zM9 7v10M15 7v10M7.500 10h3M13.500 14h3', computador: 'M4 5h16v11H4zM2 20h20', reloj: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' };
const I = ({ n: k }) => <svg className="cn-ic" viewBox="0 0 24 24" aria-hidden="true"><path d={P[k]} /></svg>;
const Art = ({ k }) => { const r = useRef(null); useEffect(() => { const a = W.Studio936Iconos?.art(k); if (a) r.current.replaceChildren(a); }, [k]); return <span className="cn-art" aria-hidden="true" ref={r} />; };
const Btn = ({ n: k, main, children, ...p }) => <button type="button" className={'cn-b' + (main ? ' is-main' : '')} {...p}>{k && <I n={k} />}<span>{children}</span></button>;
const Mixer = () => <svg viewBox="0 0 220 150" aria-hidden="true"><rect x="8" y="14" width="204" height="126" rx="14" fill="#20282c" stroke="#56666d" strokeWidth="2" />{[0, 1, 2, 3, 4, 5, 6].map((i) => <g key={i} transform={`translate(${26 + i * 24} 0)`}><circle cx="6" cy="34" r="7" fill="#11181b" stroke="#7c8f96" strokeWidth="1.500" /><circle cx="6" cy="34" r="2.500" fill={i < 2 ? '#26e8e0' : '#55656b'} /><path d="M6 56v66" stroke="#0c1113" strokeWidth="5" strokeLinecap="round" /><rect x="-2" y={[74, 84, 102, 104, 103, 104, 90][i]} width="16" height="11" rx="3" fill={i < 2 ? '#26e8e0' : '#a9b8bc'} /></g>)}<circle cx="199" cy="24" r="3" fill="#5dff9b" /></svg>;
const Card = () => <svg viewBox="0 0 220 150" aria-hidden="true"><rect x="14" y="38" width="192" height="78" rx="12" fill="#20282c" stroke="#56666d" strokeWidth="2" />{[46, 92].map((x) => <g key={x}><circle cx={x} cy="77" r="17" fill="#11181b" stroke="#7c8f96" strokeWidth="2" /><circle cx={x} cy="77" r="6" fill="#26e8e0" /></g>)}<circle cx="146" cy="77" r="21" fill="#a9b8bc" /><path d="M146 77V60" stroke="#11181b" strokeWidth="4" strokeLinecap="round" /><circle cx="186" cy="77" r="8" fill="#11181b" stroke="#7c8f96" strokeWidth="2" /><circle cx="186" cy="52" r="3" fill="#5dff9b" /></svg>;
const Phones = () => <svg viewBox="0 0 220 150" aria-hidden="true"><path d="M50 100V86a60 60 0 0 1 120 0v14" fill="none" stroke="#a9b8bc" strokeWidth="11" strokeLinecap="round" /><rect x="32" y="82" width="34" height="54" rx="15" fill="#20282c" stroke="#7c8f96" strokeWidth="2.500" /><rect x="154" y="82" width="34" height="54" rx="15" fill="#20282c" stroke="#7c8f96" strokeWidth="2.500" /><path d="M58 92v34M162 92v34" stroke="#26e8e0" strokeWidth="5" strokeLinecap="round" /></svg>;
const Bafle = () => <svg viewBox="0 0 220 150" aria-hidden="true"><rect x="66" y="8" width="88" height="134" rx="13" fill="#20282c" stroke="#7c8f96" strokeWidth="2.500" /><circle cx="110" cy="38" r="13" fill="#11181b" stroke="#a9b8bc" strokeWidth="3" /><circle cx="110" cy="38" r="4" fill="#26e8e0" /><circle cx="110" cy="96" r="31" fill="#11181b" stroke="#a9b8bc" strokeWidth="4" /><circle cx="110" cy="96" r="11" fill="#26e8e0" /><path d="M48 62a44 44 0 0 0 0 54M32 50a68 68 0 0 0 0 78M172 62a44 44 0 0 1 0 54M188 50a68 68 0 0 1 0 78" fill="none" stroke="#26e8e0" strokeWidth="4" strokeLinecap="round" opacity=".7" /></svg>;
const Own = () => <svg viewBox="0 0 220 150" aria-hidden="true">{touch ? <><rect x="62" y="12" width="96" height="126" rx="13" fill="#20282c" stroke="#7c8f96" strokeWidth="2.500" /><rect x="71" y="24" width="78" height="102" rx="4" fill="#0f3b3c" /><path d="M78 76h8l6-18 9 38 9-30 8 18 7-8h17" fill="none" stroke="#26e8e0" strokeWidth="3" strokeLinejoin="round" /></> : <><rect x="42" y="18" width="136" height="92" rx="9" fill="#20282c" stroke="#7c8f96" strokeWidth="2.500" /><rect x="52" y="28" width="116" height="72" rx="3" fill="#0f3b3c" /><path d="M20 122h180l-10 12H30z" fill="#a9b8bc" /><path d="M66 64h8l6-18 9 38 9-30 8 18 7-12 7 4h34" fill="none" stroke="#26e8e0" strokeWidth="3" strokeLinejoin="round" /></>}</svg>;

// ── Una entrada, con su barra de verdad ──
const LOUD = { no: ['Esperando', ''], si: ['Te oigo', 'yes'], tope: ['Muy fuerte', 'hot'] };
function Input({ i, node, who, pick, taken, lone, stereo }) {
  const bar = useRef(null), [is, setIs] = useState('no');
  useEffect(() => { if (!node) return; const c = ctx(), a = c.createAnalyser(), x = new Float32Array(a.fftSize = 2048); node.connect(a, i); let raf = 0, top = 0, last = -9, hot = -9, now = 'no'; const cells = [...bar.current.children];
    const go = () => { raf = requestAnimationFrame(go); a.getFloatTimeDomainData(x); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); top = Math.max(p, top * .93); const t = performance.now() / 1000, k = top < .001 ? 0 : Math.max(0, Math.round((20 * Math.log10(top) + 54) / 54 * cells.length)); if (k > cells.length * .28) last = t; if (p > .97) hot = t; cells.forEach((e, j) => { e.className = j < k ? (j >= cells.length - 4 ? 'hi' : 'on') : ''; }); const s = t - hot < 1.5 ? 'tope' : t - last < 1.2 ? 'si' : 'no'; if (s !== now) setIs(now = s); };
    go(); return () => { cancelAnimationFrame(raf); try { node.disconnect(a, i); } catch (_) {} }; }, [node, i]);
  const off = stereo && i === 1, [t, cls] = off ? ['Con la 1', ''] : !who ? ['Sin usar', ''] : LOUD[is];
  return <div className={'cn-input' + (who || off ? '' : ' is-off')}><b className="cn-num">{i + 1}</b><select aria-label={'Qué hay en la entrada ' + (i + 1)} value={off ? 'estereo' : who} disabled={off} onChange={(e) => pick(e.target.value)}>{LANES.map((l) => <option key={l} value={l} disabled={l === taken}>{label(l)}</option>)}{!lone && (i === 0 || off) && <option value="estereo">Estéreo: 1 y 2 juntas</option>}{!lone && <option value="">Nada</option>}</select><span className="cn-bar" aria-hidden="true" ref={bar}>{Array.from({ length: 28 }, (_, k) => <i key={k} />)}</span><em className={cls} aria-live="polite">{t}</em></div>;
}

// ── ¿Por dónde suena? ── Tres notas por la salida puesta: izquierda, derecha y las dos.
function chime() { const c = ctx(), t = c.currentTime + .08, all = c.createGain(); all.gain.value = .22; all.connect(c.destination); [[392, 0, -1], [523.25, .45, 1], [392, .9, 0], [523.25, .9, 0], [659.25, .9, 0]].forEach(([f, at, side]) => { const g = c.createGain(), p = c.createStereoPanner(), end = t + at + (side ? .9 : 1.8); p.pan.value = side; g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(side ? .8 : .45, t + at + .01); g.gain.exponentialRampToValueAtTime(.001, end); g.connect(p); p.connect(all); [[1, 1], [2, .28], [3, .1]].forEach(([k, v]) => { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = f * k; q.gain.value = v; o.connect(q); q.connect(g); o.start(t + at); o.stop(end); }); }); setTimeout(() => all.disconnect(), 3200); return () => { all.gain.setTargetAtTime(0, c.currentTime, .02); }; }
const SYS = touch ? 'tu ' + BOX : 'tu computador', WIN = /windows/i.test(navigator.userAgent) ? 'Windows' : /mac/i.test(navigator.userAgent) && !touch ? 'tu Mac' : SYS;
// Cómo se dice por dónde va el sonido ahora
const outSays = () => { const o = O(), s = o?.saved(), st = o?.state(), n = s && (s.name || s.label); return !s || !o.can ? 'Por la salida de ' + SYS : st === 'puesta' ? n : st === 'permiso' ? `Falta el permiso para «${n}»` : `No veo «${n}»: va por ${SYS}`; };
function Salidas({ back }) {
  const o = O(), [l, setL] = useState(null), [sys, setSys] = useState(''), [no, setNo] = useState(''), [busy, setBusy] = useState(false), stop = useRef(null), head = useRef(null), s = o.saved(), st = o.state(), sure = st === 'puesta' ? s : null;
  const see = async () => { const x = await o.list(); setL(x); setSys(await o.usual()); return x; };
  const allow = async () => { setNo(''); setBusy(true); try { const x = await o.ask(); await see(); if (!x.length) setNo(`No veo ninguna salida aparte de la de ${SYS}.`); } catch (e) { setNo(e?.name === 'NotAllowedError' ? 'El navegador no dio el permiso. Dáselo con el ícono al lado de la dirección y prueba otra vez.' : `Para mostrar las salidas, el navegador pide que haya un micrófono conectado, y no encuentra ninguno. Por ahora escógela en ${WIN}.`); } finally { setBusy(false); } };
  const hear = () => { stop.current?.(); ctx().resume?.(); stop.current = chime(); };
  const pick = async (d) => { setNo(''); setBusy(true); const r = await o.choose(d); setBusy(false); if (d && r !== 'puesta') return setNo(`No pude sonar por «${d.name}». Revisa que esté prendido y conectado.`); hear(); };
  useEffect(() => { head.current?.focus(); if (o.can) see(); const M = navigator.mediaDevices; M?.addEventListener?.('devicechange', see); return () => { M?.removeEventListener?.('devicechange', see); stop.current?.(); }; }, []);
  const mine = sure && l?.find((d) => d.id === sure.id || d.label === sure.label), cards = l?.length ? [{ id: '', name: `La que use ${SYS}`, text: sys ? 'Ahora: ' + sys : 'Cambia sola cuando la cambies allá', art: 'computador' }, ...l] : [];
  return <><div className="cn-say"><h2 tabIndex={-1} ref={head}>¿Por dónde suena?</h2>{no ? <p className="cn-no" role="alert">{no}</p> : !o.can ? <p>{touch ? 'En este aparato la salida se escoge en el sistema: conecta tu bafle o tus audífonos y todo el estudio suena por ahí.' : `Este navegador no deja escogerla desde aquí. Cámbiala en ${WIN}, o abre el estudio en Chrome o Edge.`}</p> : !l ? <p>Buscando…</p> : !l.length ? <p>Para mostrarte tus salidas, el navegador pide permiso de micrófono. Es solo para verlas: no grabo nada.</p> : st === 'falta' ? <p className="cn-no" role="alert">{`No veo «${s.name}». Mientras vuelve, suena por ${SYS}.`}</p> : <p>{`Toca una y la oyes: izquierda, derecha y las dos. ¿Falta tu bafle? Conéctalo primero en ${WIN} y aparece aquí solo.`}</p>}</div>
    {cards.length > 0 && <div className="cn-pick" role="group" aria-label="Salidas de sonido">{cards.map((d) => { const on = d.id ? d === mine : !mine; return <button type="button" key={d.id} className={'cn-dev' + (on ? ' is-on' : '')} aria-pressed={on} disabled={busy} onClick={() => pick(d.id ? d : null)}><I n={d.art} /><span><b>{d.name}</b>{d.text}</span>{on && <I n="ok" />}</button>; })}</div>}
    <div className="cn-acts">{o.can && l && !l.length ? <Btn main n="va" disabled={busy} onClick={allow}>Ver mis salidas</Btn> : <Btn main n="ok" disabled={busy} onClick={back}>Listo</Btn>}{o.can && l && !l.length ? <Btn disabled={busy} onClick={back}>Volver</Btn> : <Btn n="bafle" disabled={busy} onClick={hear}>Oír una prueba</Btn>}</div></>;
}

const STEPS = [['buscar', 'Enchufar'], ['prueba', 'Probar'], ['medir', 'Medir'], ['listo', 'Listo']], USES = ['Canales del DAW', 'Práctica', 'Cántalo', 'Looper', 'Consola en vivo'];
const WHY = (e) => e?.name === 'NotAllowedError' ? 'El navegador no tiene permiso para oír. Dáselo con el ícono al lado de la dirección y prueba otra vez.' : 'No pude abrir esa entrada. Revisa que esté conectada y que otro programa no la esté usando.';

function Ventana({ close }) {
  useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => n);
  const old = E().gear(), [at, setAt] = useState('abre'), [all, setAll] = useState([]), [dev, setDev] = useState(null), [into, setInto] = useState(old?.in || ['voz', 'guitarra']), [two, setTwo] = useState(false), [node, setNode] = useState(null), [no, setNo] = useState(''), [busy, setBusy] = useState(false), [hit, setHit] = useState(-1), [keys, setKeys] = useState(''), [learn, setLearn] = useState(false), [pedal, setPedal] = useState(old?.pedal || null), [out, setOut] = useState(false), outBtn = useRef(null);
  const box = useRef(null), live = useRef({ stream: null, src: null }), turn = useRef(0), step = useRef(at); step.current = at; const devRef = useRef(dev); devRef.current = dev;
  const drop = () => { const l = live.current; turn.current++; try { l.src?.disconnect(); } catch (_) {} l.stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); live.current = { stream: null, src: null }; setNode(null); };
  const list = async () => { const l = real(await E().list()).filter((d) => d.label); setAll(l); return l; };
  async function hear(d, next) { // abre la entrada, mira si trae una o dos y deja las barras corriendo
    drop(); const mine = turn.current; setNo(''); setBusy(true);
    try {
      const s = await E().hear(d?.id || '', true); if (mine !== turn.current) { s.getTracks().forEach((t) => t.stop()); return; }
      const t = s.getAudioTracks()[0], set = t.getSettings?.() || {}, l = await list(); if (mine !== turn.current) { s.getTracks().forEach((q) => q.stop()); return; }
      const it = l.find((x) => x.id === set.deviceId) || l.find((x) => x.label === t.label) || l.find((x) => set.groupId && x.group === set.groupId) || d || { id: '', label: t.label, name: E().name(s), order: 2 };
      await ctx().resume(); const src = ctx().createMediaStreamSource(s), cut = ctx().createChannelSplitter(2); src.connect(cut); live.current = { stream: s, src }; t.onended = gone;
      const pair = (set.channelCount || 1) > 1 && wired(it); setTwo(pair); if (!pair) setInto(([a]) => [a && a !== 'estereo' ? a : 'voz', '']); else if (it.label !== old?.label) setInto(([a, b]) => [a || 'voz', a === 'estereo' ? '' : b || (a === 'guitarra' ? 'voz' : 'guitarra')]);
      setDev(it); setNode(cut); setAt(next || 'prueba');
    } catch (e) { console.warn('[Conectar]', e); if (mine === turn.current) { setNo(WHY(e)); setAt((w) => (w === 'abre' ? 'buscar' : w)); } } finally { if (mine === turn.current) setBusy(false); }
  }
  const gone = () => { drop(); setHit(-1); setAt('suelto'); look(); };
  // «Ya lo conecté»: pide el permiso si falta y toma la tarjeta; si no ve ninguna, lo dice.
  async function find() { let l = await list(); if (!l.length) { setBusy(true); try { (await E().hear('')).getTracks().forEach((t) => t.stop()); } catch (e) { setNo(WHY(e)); return setBusy(false); } setBusy(false); l = await list(); } const w = l.filter(wired); if (w.length === 1) return hear(w[0]); if (w.length) return setAt('cual'); setNo('Todavía no veo ninguna tarjeta. Revisa que el cable esté bien puesto y que el equipo esté prendido.'); }
  const solo = async () => { const l = await list(), m = l.find((d) => d.order === 2); hear(m || null); };
  useEffect(() => { const d = box.current; d.showModal(); d.focus();
    (async () => { const l = await list(), g = old && l.find((x) => x.id === old.id || x.label === old.label); if (g) { setDev(g); setAt('listo'); } else if (old && l.length && wired(old.order == null ? { order: 1 } : old)) { setDev(old); setAt('suelto'); } else setAt('buscar'); })();
    const plug = async () => { const had = step.current, l = await list(); look(); if (had === 'suelto') { const g = E().gear(), w = l.find((x) => x.label === (devRef.current?.label || g?.label)); if (w) back(w); } else if (had === 'buscar' && l.filter(wired).length === 1) hear(l.find(wired)); else if (['prueba', 'medir', 'listo'].includes(had) && devRef.current?.label && l.length && !l.some((x) => x.label === devRef.current.label)) gone(); };
    const M = navigator.mediaDevices; M?.addEventListener?.('devicechange', plug); navigator.permissions?.query?.({ name: 'midi' }).then((p) => p.state === 'granted' && midi(), () => {});
    return () => { M?.removeEventListener?.('devicechange', plug); drop(); heard = null; }; }, []);
  const back = (w) => { const g = E().gear(); if (g && g.label === w.label) { setDev(w); E().keep(w, { in: g.in }); look(); setAt('listo'); } else hear(w); };
  const learnRef = useRef(false); learnRef.current = learn; useEffect(() => { heard = (p) => { if (learnRef.current) { setLearn(false); setPedal(p); save({ pedal: p }); taught = p; say('Pedal listo: al pisarlo, graba y para.'); } else if (p.kind === 'nota') setKeys('Oí ' + noteName(p.n) + '. Tu teclado está entrando.'); }; return () => { heard = null; }; }, []);
  function save(more) { try { localStorage.setItem('s936_equipo_v1', JSON.stringify({ ...E().gear(), ...more })); } catch (_) {} }
  const good = () => { E().keep(dev, { in: into, order: dev.order }); look(); setNo(''); setHit(-1); setAt('medir'); };
  async function gauge() {
    const c = ctx(), s = live.current.stream; if (!s) return hear(dev, 'medir'); const mine = turn.current; setNo(''); setBusy(true); let g = null;
    try {
      const rec = await W.Studio936Grabar.start(c, s), x = sweep(c.sampleRate), b = c.createBuffer(1, x.length, c.sampleRate), first = c.currentTime + LEAD; b.copyToChannel(x, 0); g = c.createGain(); g.connect(c.destination); const starts = Array.from({ length: HITS }, (_, k) => first + k * GAP); starts.forEach((t) => { const q = c.createBufferSource(); q.buffer = b; q.connect(g); q.start(t); });
      for (let k = 0; k < HITS; k++) { await new Promise((ok) => setTimeout(ok, Math.max(0, (starts[k] - c.currentTime) * 1000))); if (mine !== turn.current) break; setHit(k); }
      await new Promise((ok) => setTimeout(ok, 800)); const got = await rec.end('dos'); if (mine !== turn.current) return;
      const late = measure({ rate: got.rate, t0: got.t0, starts, tapes: await Promise.all(got.tapes.sort((p, q) => q.peak - p.peak).map(async (t) => tape(await t.pcm.arrayBuffer()))) });
      if (late == null) { setNo(got.peak < .01 ? 'No oí los golpes. Sube el volumen de los audífonos y acércalos más al micrófono.' : 'No los oí claros. Acerca más el audífono y busca un momento sin ruido.'); return; }
      localStorage.setItem(DELAY, JSON.stringify({ ...read(DELAY), [dev.name]: { late, out: (c.outputLatency || 0) + (c.baseLatency || 0), nudge: Number(read('s936_capas_gusto_v1').late) || 0 } })); drop(); setAt('listo');
    } catch (e) { console.warn('[Conectar] medir', e); setNo('No pude medir. Prueba otra vez.'); } finally { g?.disconnect(); setHit(-1); if (mine === turn.current || step.current === 'listo') setBusy(false); }
  }
  const sing = () => { const l = into.find((x) => x && x !== 'estereo'); drop(); close(); if (l && R()?.lanesOfSong?.().includes(l)) R().selectLane(l); say('Listo. Prende ● y graba.'); };
  const again = () => { drop(); setNo(''); setBusy(false); setAt(all.length > 1 ? 'cual' : 'buscar'); };
  const leave = () => { drop(); close(); };

  const found = ['prueba', 'medir', 'listo'].includes(at) && dev, lost = at === 'suelto', own = dev && !wired(dev) && !lost, m = dev && measured(dev.name), ms = m && Math.round(m.late * 1000), now = STEPS.findIndex(([k]) => k === (['cual', 'suelto', 'abre'].includes(at) ? 'buscar' : at));
  const used = into.filter((x) => x && x !== 'estereo'), heardBy = O()?.can && O().state() === 'puesta' ? O().saved() : null, outArt = heardBy && O().about(heardBy.label).art, arts = [...new Set((used.length ? used : ['voz', 'guitarra']).map((x) => x.replace(/\d/, '')))], name = dev?.name || '', list2 = HAS_MIDI && access ? ports(access) : null;
  return createPortal(<dialog className="s936cn" ref={box} tabIndex={-1} aria-label="Conectar mi equipo" onCancel={(e) => { e.preventDefault(); leave(); }} onKeyDown={(e) => e.stopPropagation()}><div className="cn">
    <div className="cn-head"><div><h1>Conectar mi equipo</h1><p>Se hace una vez. Después enchufas y grabas.</p></div>
      <ol className="cn-steps" aria-label="Pasos">{STEPS.map(([k, t], i) => { const done = i < now || at === 'listo'; return <li key={k} className={done ? 'done' : i === now ? 'now' : ''} aria-current={i === now ? 'step' : undefined}><i>{done ? <I n="ok" /> : i + 1}</i>{t}</li>; })}</ol>
      <button type="button" className="cn-b x" aria-label="Cerrar" onClick={leave}><I n="cierra" /></button></div>
    <section className={'cn-path' + (found ? ' is-found' : '') + (lost ? ' is-lost' : '') + (at === 'prueba' || at === 'listo' ? ' is-live' : '')} aria-label="Por dónde pasa el sonido">
      <figure><div className="cn-draw duo">{arts.slice(0, 2).map((k) => <Art key={k} k={k} />)}</div><figcaption><b>Lo que tocas</b><span>{found ? used.map((x, i) => (i ? label(x).toLowerCase() : label(x))).join(' y ') || (into.includes('estereo') ? 'Entradas 1 y 2 juntas' : 'Nada todavía') : 'Voz, guitarra, bajo, teclado'}</span></figcaption></figure><i className="cn-wire" />
      <figure className="gear"><div className="cn-draw">{own ? <Own /> : /flow/i.test(name) || !dev ? <Mixer /> : <Card />}</div><figcaption><b>{dev && at !== 'buscar' && at !== 'cual' ? (own ? `Micrófono del ${BOX}` : name) : 'Tu equipo'}</b><span>{found ? <><I n="ok" />Conectado</> : lost ? <><I n="ojo" />Desconectado</> : 'Tarjeta de sonido o consola'}</span></figcaption></figure><i className="cn-wire" />
      <figure className={heardBy ? 'is-out' : ''}><div className="cn-draw">{outArt === 'bafle' ? <Bafle /> : outArt === 'computador' ? <Own /> : <Phones />}</div><figcaption><b>Lo que oyes</b><span>{heardBy ? (outArt === 'consola' ? 'Por ' : '') + (heardBy.name || heardBy.label) : found && !own ? 'Audífonos en ' + name : 'Con audífonos'}</span></figcaption></figure>
    </section>
    <section className="cn-do">
      {out ? <Salidas back={() => { setOut(false); setTimeout(() => outBtn.current?.focus(), 0); }} /> : <>
      {at === 'abre' && <div className="cn-say"><h2>Buscando tu equipo…</h2></div>}
      {at === 'buscar' && <><div className="cn-say"><h2>Enchufa tu equipo por USB</h2><p>{no ? <span className="cn-no" role="alert">{no}</span> : 'Conecta ahí mismo tus audífonos. La primera vez, el navegador te pide permiso para oír.'}</p></div><div className="cn-acts"><Btn main n="va" disabled={busy} onClick={find}>Ya lo conecté</Btn><Btn n="mic" disabled={busy} onClick={solo}>Solo este {BOX}</Btn></div></>}
      {at === 'cual' && <><div className="cn-say"><h2>¿Por dónde entra tu sonido?</h2>{no && <p className="cn-no" role="alert">{no}</p>}</div><div className="cn-pick">{all.map((d) => <button type="button" key={d.id} className="cn-dev" disabled={busy} onClick={() => hear(d)}><I n={wired(d) ? 'va' : 'mic'} /><span><b>{d.name}</b>{d.text}</span></button>)}</div></>}
      {at === 'prueba' && <><div className="cn-say"><h2>{two ? 'Canta y toca' : 'Canta algo'}</h2><p>{no ? <span className="cn-no" role="alert">{no}</span> : two ? 'Di qué hay en cada entrada. Cada una graba en su propio canal.' : 'Si la barra se mueve, te oigo. Usa audífonos para que la música no se meta en tu voz.'}</p></div>
        <div className="cn-inputs">{(two ? [0, 1] : [0]).map((i) => <Input key={i} i={i} node={node} who={into[i]} taken={into[1 - i]} lone={!two} stereo={into[0] === 'estereo'} pick={(v) => setInto(v === 'estereo' ? ['estereo', ''] : i ? [into[0], v] : [v, into[1]])} />)}</div>
        <div className="cn-acts"><Btn main n="va" disabled={!into.some(Boolean)} onClick={good}>Suena bien</Btn><Btn n="otra" onClick={again}>Usar otro equipo</Btn></div></>}
      {at === 'medir' && <><div className="cn-say"><h2>{hit >= 0 ? 'Oyendo los golpes' : 'Acerca un audífono al micrófono'}</h2><p>{no ? <span className="cn-no" role="alert">{no}</span> : hit >= 0 ? 'No hagas ruido. Son cinco segundos.' : 'Suenan ocho golpes cortos y mido cuánto tarda tu equipo. Así lo que grabes cae a tiempo con la música.'}</p></div>
        <div className="cn-beats" role="img" aria-label={`${hit + 1} de ${HITS} golpes`}>{Array.from({ length: HITS }, (_, i) => <i key={i} className={i < hit ? 'was' : i === hit ? 'now' : ''} />)}</div>
        <div className="cn-acts"><Btn main n="reloj" disabled={busy} onClick={gauge}>{busy ? 'Midiendo' : no ? 'Medir otra vez' : 'Medir'}</Btn><Btn disabled={busy} onClick={() => { drop(); setNo(''); setAt('listo'); }}>Ahora no</Btn></div></>}
      {at === 'listo' && <><div className="cn-say"><h2>Tu equipo está listo</h2><p>{m ? `Tarda ${ms} ${ms === 1 ? 'milésima' : 'milésimas'}. Studio 9:36 las corrige en todo lo que grabes.` : 'Sin medir todavía: corrijo el retraso con lo que dice el navegador. Mídelo para que quede exacto.'}</p><ul className="cn-uses" aria-label="Sirve en">{USES.map((u) => <li key={u}><I n="ok" />{u}</li>)}</ul></div>
        <div className="cn-acts"><Btn main n="mic" onClick={sing}>Ir a grabar</Btn><Btn n="reloj" onClick={() => { setNo(''); hear(dev, 'medir'); }}>{m ? 'Medir otra vez' : 'Medir'}</Btn><Btn n="otra" onClick={() => hear(dev)}>Cambiar o probar</Btn></div></>}
      {lost && <><div className="cn-say"><h2>No veo {name ? '«' + name + '»' : 'tu equipo'}</h2><p>{no ? <span className="cn-no" role="alert">{no}</span> : 'Vuelve a enchufarlo y sigo con las mismas entradas y la misma medida. Lo que ya grabaste está guardado.'}</p></div><div className="cn-acts"><Btn main n="otra" disabled={busy} onClick={async () => { const w = (await list()).find((x) => x.label === dev?.label); if (w) back(w); else setNo('Todavía no lo veo. Revisa el cable y que esté prendido.'); }}>Ya lo enchufé</Btn><Btn n="mic" disabled={busy} onClick={solo}>Seguir sin él</Btn></div></>}</>}
    </section>
    <section className="cn-extra" aria-label="Salida, teclado y pedal">
      {O() && <p className={heardBy ? 'is-on' : ''}><I n={outArt || 'bafle'} /><span><b>¿Por dónde suena?</b>{outSays()}</span><button type="button" className="cn-b" ref={outBtn} disabled={out || hit >= 0} onClick={() => setOut(true)}>Escoger</button></p>}
      {!HAS_MIDI ? <p><I n="teclas" /><span><b>Teclado y pedal</b>Este navegador no recibe MIDI. {touch ? 'Conecta el teclado con su cable de audio a una entrada.' : 'Usa Chrome o Edge, o conecta el teclado con su cable de audio.'}</span></p> : <>
        <p className={list2?.length ? 'is-on' : ''}><I n="teclas" /><span><b>{list2?.length ? list2[0] : 'Teclado'}</b>{!list2 ? 'Enchúfalo por USB y búscalo aquí.' : list2.length ? keys || 'Conectado. Toca una tecla para probarlo.' : 'No veo ninguno. Enchúfalo por USB y aparece solo.'}</span>{!list2 && <button type="button" className="cn-b" onClick={() => midi().catch(() => say('Falta el permiso para el teclado USB.'))}>Buscar</button>}</p>
        <p className={pedal ? 'is-on' : ''}><I n="pedal" /><span><b>Pedal</b>{learn ? 'Písalo una vez…' : pedal ? 'Al pisarlo, graba y para.' : 'Enséñame tu pedal MIDI para grabar y parar con el pie.'}</span><button type="button" className="cn-b" onClick={() => midi().then(() => setLearn(!learn), () => say('Falta el permiso para el pedal.'))}>{learn ? 'Cancelar' : pedal ? 'Cambiar' : 'Enseñar'}</button></p></>}
    </section></div></dialog>, document.body);
}
function App() { useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => n); return open ? <Ventana close={() => { open = false; bump(); look(); setTimeout(() => document.querySelector('.s936-ch-gear')?.focus(), 0); }} /> : null; }

const site = document.createElement('div'); site.hidden = true; document.body.append(site); createRoot(site).render(<App />);
W.Studio936Conectar = { open: show, button };
look(); navigator.mediaDevices?.addEventListener?.('devicechange', look);
taught = E()?.gear()?.pedal || null; if (taught && HAS_MIDI) navigator.permissions?.query?.({ name: 'midi' }).then((p) => p.state === 'granted' && midi(), () => {});
// La salida: si se suelta o vuelve, se dice; la música sigue por donde se pueda.
const tell = (now, was) => { bump(); const n = O().saved()?.name; if (now === was || open || !n) return; if (now === 'falta') say(`No veo «${n}»: el sonido sale por ${SYS}.`); else if (now === 'permiso') say(`Para oír por «${n}», toca «Conectar» y dale permiso al navegador.`); else if (now === 'puesta' && was === 'falta') say(`Volvió «${n}»: el sonido sale otra vez por ahí.`); };
if (O()?.can) { O().on(tell); tell(O().state(), 'equipo'); }
W.dispatchEvent(new Event('studio936:conectar'));
