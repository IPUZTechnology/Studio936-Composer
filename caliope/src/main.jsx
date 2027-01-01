// Calíope, la ayudante del estudio: siempre está ahí. Conversa, señala dónde tocar o hace los cambios, siempre con permiso y con vuelta atrás.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LLAMAN, T } from './textos.mjs';
import { miradas, pedido, revisar, tramo, caminos } from './cuentas.mjs';
import * as E from './estudio.mjs';
import { dicho, orden } from './cabina.mjs';
import { toca } from './suena.js';
import * as V from './voz.js';
import { Llegada, Sello } from './Llegada.jsx';

const G = { play: 'M7 4v16l13-8z', pausa: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', para: 'M7 7h10v10H7z', ok: 'M5 13l5 5L20 7', vuelve: 'M9 14l-5-5 5-5M4 9h9a6 6 0 0 1 0 12h-3', cierra: 'M6 6l12 12M18 6L6 18', envia: 'M12 19V5M6 11l6-6 6 6', charla: 'M4 5h16v11H10l-5 4v-4H4z', guia: 'M12 21s-7-6-7-11.500a7 7 0 0 1 14 0C19 15 12 21 12 21zM12 7.500a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z', micro: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4', voz: 'M4 9h4l5-4v14l-5-4H4zM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12', calla: 'M4 9h4l5-4v14l-5-4H4zM17 9.500l5 5M22 9.500l-5 5', control: 'M5 3l14 8.500-6.200 1.300L9.500 19z' };
const I = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true" fill={/play|pausa|para|control/.test(n) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d={G[n]} /></svg>;
const B = ({ n, main, children, ...p }) => <button type="button" className={'b' + (main ? ' prin' : '')} {...p}>{n && <I n={n} />}{children}</button>, espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Su símbolo. Las cuerdas se mueven cuando piensa o cuando suena.
const Lira = ({ on }) => <Sello clase={'lira' + (on ? ' on' : '')} />;

// Comparar: la lira toca los compases del cambio, como estaban y como quedan.
function Par({ t, par }) {
  const [oye, setOye] = useState(''), [nota, setNota] = useState(-1);
  useEffect(() => { setNota(-1); if (!oye) return; E.calla(); return toca(par[oye], setNota, () => setOye('')); }, [oye]);
  const v = par[oye || 'despues'], ms = [...par.antes.notas, ...par.despues.notas].map((n) => n.midi), lo = Math.min(...ms), hi = Math.max(...ms), pt = v.notas.map((n) => [6 + n.b / v.tiempos * 88, 34 - (hi > lo ? (n.midi - lo) / (hi - lo) : .5) * 26]);
  return <div className="par"><small>{par.parte}, {par.de}–{par.hasta}. {t.lira}</small>{pt.length > 1 && <svg className="curva" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d={'M' + pt.map((p) => p.join(' ')).join('L')} />{pt.map((p, i) => <path key={i} className={'punto' + (i === nota ? ' va' : i < nota ? ' ya' : '')} d={`M${p[0]} ${p[1]}h.01`} />)}</svg>}
    <div className="hear" role="group" aria-label={t.comparar}>{[['antes', t.estaba], ['despues', t.queda]].map(([k, n]) => <button type="button" key={k} aria-pressed={oye === k} onClick={() => setOye(oye === k ? '' : k)}><I n={oye === k ? 'pausa' : 'play'} />{n}</button>)}</div></div>;
}

// En la cabina se compara con las grabaciones de verdad, sonando.
function Mezcla({ t, f, sale, guarda }) {
  const [k, setK] = useState('despues'), va = useRef('despues'), pon = (x) => { if (va.current === x) return E.tocaCabina(true); if (!f(x)) return sale(); va.current = x; setK(x); E.tocaCabina(true); };
  useEffect(() => { const vuelve = () => { if (va.current === 'antes') { f('despues'); va.current = 'despues'; setK('despues'); } }; guarda.current = vuelve; return () => { vuelve(); guarda.current = null; }; }, []);
  return <div className="par"><small>{t.mezcla}</small><div className="hear" role="group" aria-label={t.comparar}>{[['antes', t.estaba], ['despues', t.queda]].map(([x, n]) => <button type="button" key={x} aria-pressed={k === x} onClick={() => pon(x)}><I n="play" />{n}</button>)}</div></div>;
}
// Las barras se mueven con la voz de la persona.
const Oido = ({ t, nivel, listo, deja, entiende }) => { const b = useRef(null); useEffect(() => { let id, v = Array(24).fill(0), n = 0; const f = () => { if (++n % 3 === 0) { v = [...v.slice(1), nivel.current]; b.current?.childNodes.forEach((e, i) => { e.style.height = 8 + v[i] * 92 + '%'; }); } id = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(id); }, []);
  return <div className="oido" role="status"><strong>{entiende ? t.entiendo : t.oigo}</strong>{!entiende && <><div className="ondas" ref={b} aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} />)}</div><small>{t.oigoNota}</small></>}<div className="acts"><B onClick={deja}>{t.dejar}</B>{!entiende && <B main n="ok" onClick={listo}>{t.listo}</B>}</div></div>; };

const Plan = ({ plan, va = -1, fin }) => <ol className="plan">{plan.map((c, i) => <li key={i} className={fin || i < va ? 'ya' : i === va ? 'va' : ''}><b>{fin || i < va ? <I n="ok" /> : i + 1}</b><strong>{c.linea}</strong></li>)}</ol>;

// La luz: sigue al botón de verdad aunque la pantalla se mueva, y se cumple cuando la persona lo toca.
function useLugar(l) {
  const [r, set] = useState(null); useEffect(() => { if (!l) { set(null); return; } let id, last = ''; const f = () => { let c = null; try { c = E.donde(l); } catch { c = null; } const k = c ? [c.x, c.y, c.w, c.h].map(Math.round).join() : ''; if (k !== last) { last = k; set(c); } id = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(id); }, [l]); return r;
}
function Luz({ paso, i, r }) {
  const abajo = r && r.y + r.h < innerHeight - 150, der = r && r.x + r.w / 2 > innerWidth * .6; if (!r) return null;
  return <><div className="luz" style={{ left: r.x - 6, top: r.y - 6, width: r.w + 12, height: r.h + 12 }}><b>{i + 1}</b></div><div className="dice" style={{ ...(der ? { right: Math.max(10, innerWidth - r.x - r.w) } : { left: Math.max(10, r.x) }), ...(abajo ? { top: r.y + r.h + 20 } : { bottom: innerHeight - r.y + 20 }) }}><Lira /><span><strong>{paso.n}</strong><small>{paso.d}</small></span></div></>;
}

const PREF = 's936_caliope_modo', VOZ = 's936_caliope_voz', lee = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } }; let serie = 0;
function App() {
  const [en, setEn] = useState(E.ingles), t = T(en), [open, setOpen] = useState(false), [llega, setLlega] = useState(null), [modo, setModo] = useState(() => (/^(charla|guia|control)$/.test(lee(PREF, '')) ? lee(PREF) : 'charla')), [msgs, setMsgs] = useState([]), [piensa, setPiensa] = useState(0), [run, setRun] = useState(null), [idea, setIdea] = useState(null), [ofi, setOfi] = useState('musica'), [txt, setTxt] = useState('');
  const [cab, setCab] = useState(''), [mic, setMic] = useState(''), [voz, setVoz] = useState(() => (/^(clara|serena|calida|callada)$/.test(lee(VOZ, '')) ? lee(VOZ) : 'clara')), [sv, setSv] = useState(false), [dice, setDice] = useState(0), oido = useRef(null), nivel = useRef(0), turno = useRef(0), cmp = useRef(null), Cmp = useRef({}), OF = cab === 'lista' ? t.oficiosCabina : t.oficios;
  const M = useRef([]), U = useRef({}), quieta = useRef(0), box = useRef(null), entra = useRef(null), viva = useRef(null), llamo = useRef(null); M.current = msgs; viva.current = run;
  const di = (m) => { const x = { id: ++serie, w: 'ella', ...m }; setMsgs((l) => [...l, x]); return x.id; }, edita = (id, x) => setMsgs((l) => l.map((m) => (m.id === id ? { ...m, ...x } : m)));
  const elige = (k) => { setModo(k); try { localStorage.setItem(PREF, k); } catch { /* sin espacio */ } };

  // Su lugar en la pantalla: el estudio le hace campo en vez de quedar tapado.
  useEffect(() => { const c = document.documentElement.classList; c.add('s936cal'); return () => c.remove('s936cal'); }, []);
  useEffect(() => { document.documentElement.classList.toggle('s936cal-abierta', open); dispatchEvent(new Event('resize')); }, [open]);
  useEffect(() => { const o = new MutationObserver(() => setEn(E.ingles())); o.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); return () => o.disconnect(); }, []);
  // La cabina es otra pantalla encima del estudio: ella pasa a estar ahí, con lo que ve ahí.
  useEffect(() => { const f = () => setCab(E.cabina()), id = setInterval(f, 400); f(); return () => clearInterval(id); }, []);
  useEffect(() => { document.documentElement.classList.toggle('s936cal-estudio', !!cab); setIdea(null); setMsgs((l) => l.filter((m) => !m.paso)); setOfi(cab === 'lista' ? 'limpiar' : 'musica'); dispatchEvent(new Event('resize')); }, [cab]);
  useEffect(() => { const e = box.current; if (e) e.scrollTop = e.scrollHeight; }, [msgs.length, piensa, open, run?.paso, run?.tipo]);

  const llama = () => { setIdea(null); if (E.grabando()) return window.Studio936TrackRecorder.say?.(t.graba); if (cab && !open) { setOpen(true); if (cab !== 'lista') return di({ t: t.espera1, paso: true }); const m = miradas(E.leer(), t), k = Object.keys(m).find((x) => m[x].fuerte) || 'limpiar'; if (M.current.at(-1)?.plan?.[0].cab) return; return mira(k); } if (msgs.length || open) { setOpen(true); return setTimeout(() => entra.current?.focus(), 60); } const c = E.leer(); setLlega({ c, m: miradas(c, t) }); E.medir().then(() => setLlega((x) => { if (!x) return x; const d = E.leer(); return { c: d, m: miradas(d, t) }; })).catch(() => {}); };
  const guarda = () => { suelta(); dejaOido(); V.calla(); setOpen(false); setTimeout(() => llamo.current?.focus(), 60); };
  const mira = (k) => { setOfi(k); setLlega(null); setOpen(true); const m = miradas(E.leer(), t)[k], u = M.current.at(-1); if (u?.t !== m.t) di({ t: m.t, q: m.q, oficio: k }); };
  useEffect(() => { window.Studio936CaliopeApp = { open: llama, ask: (x) => { setOpen(true); pregunta(x); } }; });

  // ── Hablar ── Ella contesta en voz alta cuando le hablan. Lo escrito se contesta escrito.
  const dejaOido = () => { turno.current++; oido.current?.deja(); oido.current = null; setMic(''); }, calla = () => { V.calla(); setDice(0); };
  const dilo = async (x, id, v = voz) => { if (v === 'callada' || E.grabando()) return; setDice(id); const con = await V.di(dicho(x, en).slice(0, 690), en, v, () => setDice((d) => (d === id ? 0 : d))); if (con === 'equipo' && !lee('s936_caliope_equipo', '')) { try { localStorage.setItem('s936_caliope_equipo', '1'); } catch { /* sin espacio */ } di({ t: t.vozEquipo }); } };
  const ponVoz = (v) => { setVoz(v); try { localStorage.setItem(VOZ, v); } catch { /* sin espacio */ } calla(); if (v !== 'callada') dilo(t.saludo, -1, v); };
  const hablar = async () => {
    if (E.grabando()) return di({ t: t.graba }); if (oido.current || mic || quieta.current) return; cmp.current?.(); suelta(); calla(); E.calla(); setLlega(null); setOpen(true); const n = ++turno.current; nivel.current = 0; setMic('abre');
    const s = await E.oyeListo(); if (turno.current !== n) return; if (s) { setMic(''); return s.ready && s.tasks.includes('caliope') ? di({ t: t.sinOido }) : falla({ code: s.reason === 'sin_sesion' || s.reason === 'sin_plan' || s.reason === 'red' ? s.reason : 'sin_clave', owner: s.owner, says: '' }, ''); }
    const malo = (x) => { if (turno.current !== n) return; oido.current = null; setMic(''); di({ t: x }); };
    try {
      const o = await V.oye({ nivel: (v) => { nivel.current = v; }, falla: () => malo(t.noOi), fin: async (a) => { if (turno.current !== n) return; oido.current = null; if (!a) return malo(t.noOi); setMic('entiende'); let x = ''; try { x = await E.entender(a); } catch (e) { return malo(e?.code === 'red' ? decir(e) : t.sinOido); } if (turno.current !== n) return; if (!/\p{L}/u.test(x)) return malo(t.noOi); setMic(''); pregunta(x, true); } });
      if (turno.current !== n) return o.deja(); oido.current = o; setMic('oye');
    } catch { malo(t.sinMicro); }
  };

  // ── Conversar ──
  const falla = (e, x) => { const c = e?.code; return di({ t: c === 'sin_sesion' ? t.sinSesion : c === 'sin_plan' ? t.sinPlan : c === 'sin_clave' ? (e.owner ? t.sinClaveDueno : t.sinClave) : decir(e), falla: c === 'sin_sesion' ? 'entrar' : /sin_|tope/.test(c || '') ? 'camino' : 'otra', x }); };
  // «Sí, hazlo», «guíame», «deshazlo»: valen para lo último que propuso, que está a la vista.
  const obedece = (x, hablado) => { const o = orden(x), m = M.current.findLast((y) => y.w === 'ella'); if (!o || !m?.plan) return false; if (o === 'deshacer' ? !U.current[m.id]?.length : m.estado !== 'propuesto') return false; di({ w: 'yo', t: x }); if (o === 'si') haz(m, hablado); else if (o === 'guia') guia(m.id, m.plan); else if (o === 'deshacer') deshaz(m); else setRun(null); return true; };
  const pregunta = async (x, hablado) => {
    x = String(x || '').trim(); if (!x || quieta.current) return; cmp.current?.(); calla(); if (obedece(x, hablado)) return setTxt(''); suelta(); const n = quieta.current = ++serie, antes = M.current; setLlega(null); setOpen(true); setTxt(''); di({ w: 'yo', t: x }); setPiensa(n);
    try {
      await E.medir().catch(() => {}); const c = E.leer(), d = await E.preguntar(pedido(c, antes, x, en)); if (quieta.current !== n) return; const hoy = E.leer(), v = revisar(d.cambios, hoy, t), plan = E.ubica(v.plan), luces = (Array.isArray(d.senala) ? d.senala : []).filter((s) => t.botones[s?.boton]).slice(0, 4), par = plan.length ? tramo(hoy, plan, E.midis) : null;
      if (!c.cabina && t.oficios[d.oficio]) setOfi(d.oficio); const id = di({ t: String(d.texto || '').trim() || t.nadaMas, plan: plan.length ? plan : null, par, luces: !plan.length && luces.length ? luces : null, tema: d.tema || '', estado: 'propuesto', resta: v.malos ? t.descarte : '' });
      if (plan.length && modo === 'control') setRun({ tipo: 'permiso', id }); if (hablado) dilo((String(d.texto || '').trim() || t.nadaMas) + (plan.length && modo !== 'guia' ? ' ' + t.loHago : ''), id); if (modo === 'guia' && (plan.length || luces.length)) guia(id, plan.length ? plan : null, luces);
    } catch (e) { if (quieta.current !== n) return; falla(e, x); } finally { if (quieta.current === n) { quieta.current = 0; setPiensa(0); } }
  };
  const decir = (e) => { const s = e?.says; return !en && s && s !== 'red' ? s : e?.code === 'red' ? (en ? 'I could not connect. Check your internet.' : 'No pude conectarme. Revisa tu internet.') : en ? ({ sin_creditos: 'You have used this month’s AI credits.', despacio: 'Too fast for me. Wait a minute and ask again.' }[e?.code] || 'I could not answer. It cost you nothing; try again.') : 'No pude responder. No te costó créditos; prueba otra vez.'; };
  const noEspero = () => { quieta.current = 0; setPiensa(0); };

  // ── Guiar ── Los pasos salen del cambio (o de los botones que ella nombró). La persona toca; ella solo mira.
  const guia = async (id, plan, luces) => {
    if (E.grabando()) return di({ t: t.graba }); cmp.current?.(); suelta(); const enCab = !!plan?.[0].cab; if (enCab && E.cabina() !== 'lista') return di({ t: t.otraSala }); if (plan) await E.alosCanales(enCab); const pasos = plan ? plan.filter((c) => !E.ya(c)).flatMap((c) => E.pasosDe(c, t)) : luces.map((s) => ({ ...E.boton(s.boton), n: t.botones[s.boton], d: s.haz })); if (!pasos.length) return di({ t: t.yaEsta }); if (pasos[0]) E.acerca(pasos[0]); setRun({ tipo: 'guia', id, pasos, paso: 0, plan });
  };
  const paso = run?.tipo === 'guia' ? run.pasos[run.paso] : null, sitio = run?.tipo === 'control' ? run.sitio : paso, r = useLugar(sitio || null);
  const mueve = (d) => setRun((x) => { if (x?.tipo !== 'guia') return x; const n = x.paso + d; if (n >= x.pasos.length) { if (x.plan) edita(x.id, { estado: 'tuyo' }); return null; } if (n >= 0) setTimeout(() => E.acerca(x.pasos[n]), 60); return n < 0 ? x : { ...x, paso: n }; });
  useEffect(() => {
    if (!paso) return; paso.antes?.(); let hecho = false; const listo = () => { if (hecho) return; hecho = true; setTimeout(() => mueve(1), 320); }, toco = (e) => { if (paso.listo) return; const el = paso.el(); if (el && (el.contains(e.target) || (el.tagName === 'SELECT' && e.target === el))) listo(); };
    const ve = setInterval(() => { try { if (paso.listo?.()) listo(); else if (paso.fuera?.()) { hecho = true; setRun((x) => (x?.tipo === 'guia' ? { ...x, paso: Math.max(0, x.pasos.slice(0, x.paso + 1).findLastIndex((p) => !p.fuera)) } : x)); } } catch { /* la pantalla está cambiando */ } }, 250); document.addEventListener('click', toco, true); document.addEventListener('change', toco, true); return () => { clearInterval(ve); document.removeEventListener('click', toco, true); document.removeEventListener('change', toco, true); };
  }, [paso]);

  // ── Tomar el control ── Un cambio a la vez y a la vista. Si la persona toca el estudio, espera.
  const suelta = () => { const x = viva.current; if (x?.tipo === 'control') x.ctl.stop = true; viva.current = null; setRun(null); };
  const haz = async (m, hablado) => {
    const enCab = !!m.plan[0].cab; if (E.grabando()) return di({ t: t.graba }); if (enCab && E.cabina() !== 'lista') return di({ t: t.otraSala }); cmp.current?.(); suelta(); const antes = enCab ? E.retrato() : null; if (enCab) E.tocaCabina(true); else E.calla(); const ctl = { stop: false, quieto: false }, atras = U.current[m.id] = [], pon = (x) => setRun((o) => (o?.ctl === ctl ? { ...o, ...x } : o)); viva.current = { tipo: 'control', ctl }; setRun({ tipo: 'control', id: m.id, ctl, paso: 0, plan: m.plan, sitio: null }); await E.alosCanales(enCab);
    const pausa = async (ms) => { await espera(ms); while (ctl.quieto && !ctl.stop) await espera(120); return ctl.stop; }; let fallo = false;
    for (let i = 0; i < m.plan.length && !ctl.stop; i++) { const c = m.plan[i], l = E.lugar(c); try { await E.prepara(c); } catch { fallo = true; break; } E.acerca(l); pon({ paso: i, sitio: l, toque: false }); if (await pausa(850)) break; if (E.grabando()) { ctl.stop = true; break; } pon({ toque: true }); if (await pausa(180)) break; try { atras.push(await E.hacer(c)); } catch { fallo = true; break; } if (await pausa(620)) { ctl.stop = true; break; } }
    if (enCab && atras.length && E.medible(m.plan) && E.cabina() === 'lista') Cmp.current[m.id] = E.comparar(antes, m.plan); if (hablado && atras.length === m.plan.length) dilo(t.hecho + '.', m.id);
    edita(m.id, { estado: atras.length === m.plan.length ? 'hecho' : atras.length ? 'medio' : 'propuesto' }); if (atras.length < m.plan.length) di({ t: t.paré(atras.length) + (fallo ? ' ' + t.descarte : '') }); setRun((o) => (o?.ctl === ctl ? null : o));
  };
  const deshaz = async (m) => { if (E.grabando()) return di({ t: t.graba }); cmp.current?.(); delete Cmp.current[m.id]; if (!m.plan[0].cab) E.calla(); const bien = [], l = [...(U.current[m.id] || [])].reverse(); U.current[m.id] = []; for (const f of l) bien.push(await f()); edita(m.id, { estado: 'deshecho' }); if (bien.includes(false)) di({ t: t.noDeshizo }); };
  useEffect(() => { const ctl = run?.tipo === 'control' ? run.ctl : null; if (!ctl) return; const f = (e) => { if (!e.isTrusted || e.target.closest?.('.cal')) return; ctl.quieto = true; setRun((o) => (o?.ctl === ctl ? { ...o, quieto: true } : o)); }, k = (e) => { if (e.key === 'Escape') ctl.stop = true; }; document.addEventListener('pointerdown', f, true); document.addEventListener('keydown', k, true); return () => { document.removeEventListener('pointerdown', f, true); document.removeEventListener('keydown', k, true); }; }, [run?.ctl]);
  const sigueYa = () => { const c = run.ctl; c.quieto = !c.quieto; setRun((o) => ({ ...o, quieto: c.quieto })); };

  // Guardada también va mirando: se asoma una sola vez por canción, con algo cierto, y nunca mientras suena o se graba.
  useEffect(() => { if (open || llega || idea) return; const id = setInterval(() => { try { if (document.hidden || E.grabando() || E.suena() || cab === 'espera' || window.Studio936Practica?.isOpen?.() || document.querySelector('dialog[open],.s936in')) return; const c = E.leer(), k = 's936_caliope_vio:' + (c.cabina ? 'cabina:' : '') + c.titulo; if (sessionStorage.getItem(k)) return; const x = Object.entries(miradas(c, t)).find(([k2, m]) => m.fuerte && k2 !== 'limpiar'); if (!x) return; sessionStorage.setItem(k, '1'); setIdea({ k: x[0], t: x[1].t }); } catch { /* el estudio está cambiando */ } }, window.__s936CalEspera || 45000); return () => clearInterval(id); }, [open, llega, idea, t, cab]);

  const tapado = r && open && (() => { const p = document.querySelector('.cal .panel')?.getBoundingClientRect(); return p && r.x + r.w > p.left - 10 && r.x < p.right + 10 && r.y + r.h > p.top - 10 && r.y < p.bottom + 10; })(), [lado, setLado] = useState(false); useEffect(() => { if (tapado) setLado((x) => !x); }, [!!tapado, run?.paso]); useEffect(() => { if (!run) setLado(false); }, [!run]);
  const ult = piensa ? -1 : msgs.findLast((m) => m.w === 'ella')?.id; // lo último que dijo ella
  const enCurso = run && run.tipo !== 'permiso', envia = (e) => { e.preventDefault(); pregunta(txt); };
  const pie = (m) => {
    if (enCurso || m.id !== ult && !(m.plan && m.estado !== 'propuesto')) return null;
    if (m.plan) { if (m.estado === 'deshecho') return <small className="nota">{t.deshecho}</small>; if (m.estado === 'tuyo') return <small className="nota">{t.tuyo}</small>;
      if (m.estado === 'hecho' || m.estado === 'medio') return U.current[m.id]?.length ? <div className="acts"><B n="vuelve" onClick={() => deshaz(m)}>{t.deshacer}</B>{m.estado === 'hecho' && m.id === ult && <B main onClick={() => di({ t: t.bien })}>{t.gusta}</B>}</div> : null;
      if (run?.tipo === 'permiso') return <><p className="ojo">{t.nadaMas} {[...new Set(m.plan.map((c) => t.aviso[c.accion]).filter(Boolean))].join(' ')}</p><div className="acts"><B onClick={() => setRun(null)}>{t.ahoraNo}</B><B main onClick={() => haz(m)}>{t.si}</B></div></>;
      return <div className="acts"><B n="guia" onClick={() => guia(m.id, m.plan)}>{t.guiame}</B><B main n="control" onClick={() => setRun({ tipo: 'permiso', id: m.id })}>{t.hazlo}</B></div>; }
    return <>{m.luces && <div className="acts"><B main n="guia" onClick={() => guia(m.id, null, m.luces)}>{t.guiame}</B>{m.tema && <B onClick={() => E.abreGuia(m.tema)}>{t.verGuia}</B>}</div>}{m.q && <div className="pide">{m.q.map((x) => <button type="button" key={x} onClick={() => pregunta(x)}>{x}</button>)}</div>}{m.falla === 'entrar' && <div className="acts"><B main onClick={E.entrar}>{t.entrar}</B></div>}{m.falla === 'otra' && <div className="acts"><B n="vuelve" onClick={() => pregunta(m.x)}>{t.otraVez}</B></div>}{m.falla && m.falla !== 'otra' && <Camino x={m.x} />}</>;
  };
  const Camino = ({ x }) => <div className="pide" role="group" aria-label={t.rutas}>{(cab === 'lista' ? t.caminoCabina : caminos(t.camino, LLAMAN, x)).map(([n, l]) => <button type="button" key={n} onClick={() => { const luces = l.map(([boton, haz_]) => ({ boton, haz: haz_ })); E.alosCanales(!!cab).then(() => guia(di({ t: n + '. ' + t.bajo }), null, luces)); }}>{n}</button>)}</div>;
  const vaMsg = enCurso && msgs.find((m) => m.id === run.id);

  return <div className={'cal s936vi-keep' + (open ? ' abierta' : '') + (enCurso ? ' curso' : '') + (lado ? ' lado' : '') + (cab ? ' estudio' : '')} lang={en ? 'en' : 'es'}>
    {!open && <nav className="rail" aria-label="Calíope"><button type="button" ref={llamo} className="call" aria-label={t.llamar} onClick={llama}><i className="cara"><Sello /></i><span>Calíope</span></button></nav>}
    {idea && !open && !llega && <div className="idea" role="status"><b className="firma"><Lira />{t.teDice}</b><span>{idea.t}</span><div className="acts"><B onClick={() => setIdea(null)}>{t.ahoraNo}</B><B main onClick={() => { setIdea(null); mira(idea.k); }}>{t.cuentame}</B></div></div>}
    {open && <aside className="panel" aria-label="Calíope" onKeyDown={(e) => { if (e.key === 'Escape' && !enCurso) guarda(); }}><div className="cab"><i className={'cara' + (piensa || dice ? ' on' : '')}><Sello /></i><div><h2>Calíope</h2><p>{t.modoDice[modo]}</p></div><button type="button" className="round" aria-label={t.suVoz} title={t.suVoz} aria-expanded={sv} onClick={() => setSv(!sv)}><I n={voz === 'callada' ? 'calla' : 'voz'} /></button><button type="button" className="round" aria-label={t.guardar} title={t.guardar} onClick={guarda}><I n="cierra" /></button></div>
      {enCurso ? <div className="talk"><section className="card" aria-live="polite"><h3>{run.tipo === 'control' ? (run.quieto ? t.pausa : t.haciendo) : t.paso(run.paso + 1, run.pasos.length)}</h3>
        {run.tipo === 'control' ? <><Plan plan={run.plan} va={run.paso} /><div className="acts"><B n={run.quieto ? 'play' : 'pausa'} onClick={sigueYa}>{run.quieto ? t.sigue : t.pausar}</B><B n="para" onClick={() => { run.ctl.stop = true; run.ctl.quieto = false; }}>{t.parar}</B></div></>
          : <><p>{!r ? t.noVeo : paso.lleva ? t.llevalo : t.luz}</p><ol>{run.pasos.map((p, i) => <li key={i} className={i < run.paso ? 'ya' : i === run.paso ? 'va' : ''} aria-current={i === run.paso ? 'step' : undefined}><b>{i < run.paso ? <I n="ok" /> : i + 1}</b><span><strong>{p.n}</strong>{i === run.paso && <small>{p.d}</small>}</span></li>)}</ol><div className="acts"><B onClick={() => setRun(null)}>{t.salir}</B>{!paso.listo && <B onClick={() => mueve(1)}>{t.saltar}</B>}{vaMsg?.plan && <B n="control" onClick={() => { setRun({ tipo: 'permiso', id: run.id }); }}>{t.hazlo}</B>}</div></>}</section></div>
        : <>{sv && <div className="suvoz"><div className="hear" role="group" aria-label={t.suVoz}>{Object.entries(t.voces).map(([k, n]) => <button type="button" key={k} aria-pressed={voz === k} onClick={() => ponVoz(k)}>{n}</button>)}</div><small className="nota">{t.vozDice[voz === 'callada' ? 'callada' : 'clara']}</small></div>}<div className="mode" role="group" aria-label={t.como}>{Object.entries(t.modos).map(([k, n]) => <button type="button" key={k} aria-pressed={modo === k} onClick={() => elige(k)}><I n={k} />{n}</button>)}</div>
          <div className="talk" ref={box} aria-live="polite">{msgs.map((m) => <div className={'msg ' + m.w} key={m.id}><p className={m.w}>{m.t}</p>{m.w === 'ella' && m.id === ult && (voz !== 'callada' || dice === m.id) && !mic && !m.falla && <button type="button" className="oirla" onClick={() => (dice === m.id ? calla() : dilo(m.t, m.id))}><I n={dice === m.id ? 'para' : 'voz'} />{dice === m.id ? t.callarla : t.oirla}</button>}{m.plan && <section className="card"><h3>{run?.tipo === 'permiso' && run.id === m.id ? t.permiso : m.estado === 'hecho' ? t.hecho : t.propone}</h3><Plan plan={m.plan} fin={m.estado === 'hecho' || m.estado === 'tuyo'} />{m.par && m.estado !== 'deshecho' && <Par t={t} par={m.par} />}{Cmp.current[m.id] && (m.estado === 'hecho' || m.estado === 'medio') && m.id === ult && !enCurso && <Mezcla t={t} f={Cmp.current[m.id]} guarda={cmp} sale={() => { delete Cmp.current[m.id]; di({ t: t.movido }); }} />}{m.resta && <small className="nota">{m.resta}</small>}{pie(m)}</section>}{!m.plan && pie(m)}</div>)}
            {!msgs.length && !piensa && !mic && <p className="ella">{t.vacia}</p>}{modo === 'guia' && !piensa && !msgs.at(-1)?.plan && !msgs.at(-1)?.luces && !msgs.at(-1)?.falla && <div className="msg"><small className="nota">{t.rutas}</small><Camino /></div>}
            {!!piensa && <div className="piensa"><Lira on /><span>{t.piensa}</span><button type="button" onClick={noEspero}>{t.noEspero}</button></div>}</div>
          <footer><div className="ask" role="group" aria-label={t.deQue}>{Object.entries(OF).map(([k, n]) => <button type="button" key={k} aria-pressed={k === ofi} disabled={!!piensa} onClick={() => mira(k)}>{n}</button>)}</div>{mic === 'oye' || mic === 'entiende' ? <Oido t={t} nivel={nivel} entiende={mic === 'entiende'} listo={() => oido.current?.listo()} deja={dejaOido} /> : <form onSubmit={envia}><textarea ref={entra} rows={1} value={txt} maxLength={2000} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) envia(e); }} aria-label={t.escribe} placeholder={t.escribe} enterKeyHint="send" />{txt.trim() ? <button className="round prin" aria-label={t.enviar} disabled={!!piensa}><I n="envia" /></button> : <button type="button" className="round prin" aria-label={t.hablar} title={t.hablar} disabled={!!piensa || !!mic} onClick={hablar}><I n="micro" /></button>}</form>}</footer></>}</aside>}
    {paso && <Luz paso={paso} i={run.paso} r={r} />}
    {run?.tipo === 'control' && <><i className="borde" />{r && <div className={'cursor' + (r.x > innerWidth * .7 ? ' der' : '')} style={{ left: r.x + r.w / 2, top: r.y + r.h / 2 }}>{run.toque && <i key={run.paso} />}<I n="control" /><span>Calíope</span></div>}<div className="aviso" role="status"><Lira on={!run.quieto} /><span>{run.quieto ? t.espera : t.control}</span><button type="button" onClick={() => { run.ctl.stop = true; run.ctl.quieto = false; }}>{t.parar}</button></div></>}
    {llega && <Llegada t={t} titulo={llega.c.titulo} mira={llega.m} abre={mira} pregunta={pregunta} envia={<I n="envia" />} hablar={hablar} micro={<I n="micro" />} cerrar={() => { setLlega(null); setTimeout(() => llamo.current?.focus(), 60); }} />}
  </div>;
}
const raiz = document.createElement('div'); raiz.id = 's936Caliope'; document.body.append(raiz); createRoot(raiz).render(<App />);
