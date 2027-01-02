// «Energía»: dónde sube y dónde pega la canción, cuánto bombea y qué se mueve. Las cuentas y el sonido están en js/energia.js y js/orquesta.js.
import { createRoot } from 'react-dom/client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RECETAS, BARRAS, PIEZAS, formas } from './dibujo.mjs';
const W = window, E = () => W.Studio936Energia, O = () => W.Studio936Orquesta, C = () => W.Studio936SuiteProChart?.mandos, color = (k) => W.Studio936Secciones?.color(k) || '#8fb3ac';
const I = { volver: 'M15 5l-7 7 7 7', tocar: 'M8 5v14l11-7z', parar: 'M7 6h10v12H7z', deshacer: 'M9 7L4 12l5 5M4 12h10a5 5 0 010 10', ajustar: 'M4 8h10M18 8h2M4 16h2M10 16h10M16 6v4M8 14v4', quitar: 'M6 6l12 12M18 6L6 18', club: 'M4 15a8 8 0 0116 0M12 15l4-5' };
const Ico = ({ n, lleno }) => <svg className={'ico' + (lleno ? ' lleno' : '')} viewBox="0 0 24 24" aria-hidden="true"><path d={I[n]} /></svg>;
const Opciones = ({ de, hay, pon, nombre }) => <div className="opciones" role="group" aria-label={nombre}>{de.map(([k, t, off]) => <button key={String(k)} disabled={off} aria-pressed={hay === k} onClick={() => pon(k)}>{t}</button>)}</div>;
const Perilla = ({ t, d, v, pon, max = 1, step = .01, dice }) => <label className="perilla"><span><b>{t}</b><i>{dice ? dice(v) : Math.round(v * 100) + ' %'}</i></span><input type="range" min="0" max={max} step={step} value={v} onChange={(e) => pon(Number(e.target.value))} style={{ '--v': v / max * 100 + '%' }} /><small>{d}</small></label>;

// La canción entera dibujada como energía: los dientes son el bombeo; la rampa, la subida; el vacío, el silencio antes del golpe.
function Cancion({ partes, m, sel, escoge, donde }) {
  const box = useRef(), raya = useRef(), total = partes.reduce((a, p) => a + p.bars, 0);
  useEffect(() => {
    const cv = box.current, paint = () => {
      const r = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w) return; cv.width = w * r; cv.height = h * r; const g = cv.getContext('2d'); g.scale(r, r);
      BARRAS(partes, m, E(), O().energy, Math.floor(w / 4)).forEach(([v, k, sube], i) => { const c = color(partes[k].key), y = Math.max(2, v * (h - 14)); g.fillStyle = c; g.globalAlpha = (partes[k].key === sel ? 1 : .5) * (sube ? 1 : .9); g.beginPath(); g.roundRect(i * 4, (h - y) / 2, 2.6, y, 1.3); g.fill(); });
    }; paint(); const o = new ResizeObserver(paint); o.observe(cv); return () => o.disconnect();
  }, [partes, m, sel]);
  useEffect(() => { let f; const go = () => { if (raya.current) raya.current.style.left = Math.min(100, donde() / total * 100) + '%'; f = requestAnimationFrame(go); }; go(); return () => cancelAnimationFrame(f); }, [total]);
  return <section className="cancion" aria-label="La canción">
    <div className="onda"><canvas ref={box} aria-hidden="true" /><i className="raya" ref={raya} /><div className="zonas">{partes.map((p) => <button key={p.key} style={{ flexGrow: p.bars, '--c': color(p.key) }} aria-pressed={p.key === sel} aria-label={p.label + (m.golpes?.[p.key] ? ', aquí pega' : '')} onClick={() => escoge(p.key)}>{m.golpes?.[p.key] && <em>Aquí pega</em>}<span><b>{p.label}</b><small>{p.bars}<u> compases</u></small></span></button>)}</div></div>
  </section>;
}

function Subida({ partes, m, sel, cambia, oir, electro }) {
  const [mas, setMas] = useState(false), [junto, setJunto] = useState(false), i = partes.findIndex((p) => p.key === sel), P = partes[i], antes = partes[i - 1], g = m.golpes?.[sel];
  if (!antes) return <div className="vacio"><h2>¿Dónde quieres que pegue?</h2><p>Toca arriba la parte donde cae el golpe, casi siempre el coro. «{P.label}» es la primera y no tiene de dónde subir.</p></div>;
  const pon = (x) => cambia({ ...m, golpes: { ...m.golpes, [sel]: { ...g, ...x } } }), quita = () => { const q = { ...m.golpes }; delete q[sel]; cambia({ ...m, golpes: q }); };
  const largos = [...new Set([1, 2, 4, 8, 16].filter((n) => n <= antes.bars).concat(antes.bars <= 16 ? antes.bars : []))].sort((a, b) => a - b).slice(-4);
  return <div className="subida">
    <div className="titulo"><div><h2>{g ? <>Pega en «{P.label}»</> : <>Haz que pegue en «{P.label}»</>}</h2><p>{g ? <>Sube durante {Math.min(g.largo, antes.bars)} {Math.min(g.largo, antes.bars) === 1 ? 'compás' : 'compases'} al final de «{antes.label}».{junto && ' También puse el bombeo fuerte y la batería de club: se cambian en «Bombeo».'}</> : <>Escoge cómo. El estudio arma la subida en «{antes.label}» y la caída.</>}</p></div>{g && <div className="fila"><button className="boton" onClick={quita}><Ico n="quitar" />Quitar</button><button className="boton" aria-expanded={mas} onClick={() => setMas(!mas)}><Ico n="ajustar" />Ajustar</button><button className="boton fuerte" onClick={() => oir(sel)}><Ico n="tocar" lleno />Oír el momento</button></div>}</div>
    <div className="cartas">{RECETAS.map(([k, t, d]) => <button key={k} className="carta" aria-pressed={g?.receta === k} onClick={() => { const solo = electro && !E().alive(m); if (solo) setJunto(true); cambia({ ...m, ...(solo ? { club: 1, bombeo: { ...E().BOMBEOS.fuerte, quien: { ...E().QUIEN }, sigue: 'bombo' } } : {}), golpes: { ...m.golpes, [sel]: { ...E().nuevo(k, antes.bars), ...(g ? { largo: g.largo } : {}) } } }); oir(sel); }}><svg viewBox="0 0 200 64" preserveAspectRatio="none" aria-hidden="true">{formas(E().RECETAS[k]).map(([x, h, c], j) => <rect key={j} x={x} y={32 - h / 2} width="2.600" height={h} rx="1.300" className={c} />)}</svg><b>{t}</b><small>{d}</small></button>)}</div>
    {g && <div className="largo"><b>Cuánto sube</b><Opciones nombre="Cuánto sube" de={largos.map((n) => [n, n + (n === 1 ? ' compás' : ' compases')])} hay={Math.min(g.largo, antes.bars)} pon={(largo) => pon({ largo })} /></div>}
    {g && mas && <div className="perillas">{PIEZAS.map(([k, t, d]) => <Perilla key={k} t={t} d={d} v={g[k]} pon={(v) => pon({ [k]: v })} />)}<Perilla t="Silencio antes del golpe" d="Todo se calla y quedan los ecos" max={16} step={4} v={g.silencio} dice={(v) => (v ? v / 4 + (v === 4 ? ' tiempo' : ' tiempos') : 'Sin silencio')} pon={(silencio) => pon({ silencio })} /><Perilla t="El bombo se va" d="En qué punto de la subida se calla" max={1} step={.25} v={g.bombo} dice={(v) => (v >= 1 ? 'No se va' : v ? Math.round(v * 100) + ' % de la subida' : 'Desde el comienzo')} pon={(bombo) => pon({ bombo })} /></div>}
  </div>;
}

function Bombeo({ m, cambia, musicos, electro }) {
  const [mas, setMas] = useState(false), b = m.bombeo, B = E().BOMBEOS, cual = !b ? '' : b.f < .02 ? 'nada' : Object.keys(B).find((k) => Math.abs(B[k].f - b.f) < .02 && Math.abs(B[k].largo - b.largo) < .02) || 'mio', base = b || { f: 0, largo: .6, quien: { ...E().QUIEN }, sigue: 'bombo' }, pon = (x) => cambia({ ...m, bombeo: { ...base, ...x } });
  const d = useMemo(() => { const f = b ? base.f : electro ? .6 : 0, c = [[0, 1], ...E().curva({ f, largo: base.largo }, 1)], alto = Math.max(...c.map((x) => x[1])); let out = ''; for (let k = 0; k < 4; k++) c.forEach(([x, y], i) => { out += (k || i ? 'L' : 'M') + ((k + x) * 150).toFixed(1) + ' ' + (150 - y / alto * 128).toFixed(1); }); return out + 'L600 22'; }, [b, electro]);
  return <div className="bombeo">
    <div className="titulo"><div><h2>La banda respira con el bombo</h2><p>{b ? 'Cada vez que pega el bombo, los demás se agachan y vuelven.' : electro ? 'Ahora suena el empuje suave que trae este ritmo. Escoge uno y el bajo también se agacha.' : 'Este ritmo no lo trae. Puedes ponérselo.'}</p></div><button className="boton" aria-expanded={mas} onClick={() => setMas(!mas)}><Ico n="ajustar" />Ajustar</button></div>
    <div className="dos"><div className="niveles" role="group" aria-label="Cuánto bombea">{[['nada', 'Sin bombeo', 'Todo parejo'], ['suave', 'Suave', 'Se siente, no se nota'], ['fuerte', 'Fuerte', 'House y trance de discoteca'], ['extremo', 'Extremo', 'La banda desaparece en cada golpe']].map(([k, t, x]) => <button key={k} className="nivel" aria-pressed={cual === k} onClick={() => pon(k === 'nada' ? { f: 0 } : B[k])}><b>{t}</b><small>{x}</small></button>)}</div>
      <div className="curva"><svg viewBox="0 0 600 170" preserveAspectRatio="none" aria-hidden="true">{[0, 1, 2, 3].map((k) => <rect key={k} x={k * 150} y="0" width="5" height="170" rx="2" className="bombo" />)}<path d={d + 'V170H0Z'} className="llena" /><path d={d} className="linea" /></svg><small>Cada barra es un golpe del bombo</small></div></div>
    <div className="fila junta"><b>Quién se agacha</b>{musicos.filter(([r]) => r in E().QUIEN).map(([r, n]) => <button key={r} className="ficha" aria-pressed={!!base.quien[r] && (!!b || electro && r !== 'bajo')} onClick={() => pon({ quien: { ...base.quien, [r]: base.quien[r] && b ? 0 : 1 }, ...(b ? {} : B.suave) })}>{n}</button>)}</div>
    <div className="fila junta"><b>Batería</b><Opciones nombre="Batería" de={[[0, 'La del ritmo'], [1, 'De club']]} hay={m.club ? 1 : 0} pon={(k) => { const n = { ...m }; if (k) n.club = 1; else delete n.club; cambia(n); }} /></div>
    {mas && <div className="perillas"><Perilla t="Fuerza" d="Cuánto se agachan" v={base.f} pon={(f) => pon({ f })} /><Perilla t="Cuánto tardan en volver" d="Corto golpea, largo respira" v={base.largo} pon={(largo) => pon({ largo })} /><div className="perilla"><span><b>A quién siguen</b></span><Opciones nombre="A quién siguen" de={[['bombo', 'Al bombo'], ['tiempos', 'A cada tiempo']]} hay={base.sigue} pon={(sigue) => pon({ sigue })} /><small>A cada tiempo, aunque el bombo no suene</small></div></div>}
  </div>;
}

function Dibujar({ partes, m, sel, cambia, musicos, donde }) {
  const [quien, setQuien] = useState('todos'), [que, setQue] = useState('filtro'), P = partes.find((p) => p.key === sel), id = quien + ':' + que, pts = m.lineas?.[sel]?.[id] || [], lienzo = useRef(), trazo = useRef(null), [vivo, setVivo] = useState(null), raya = useRef(), desde = partes.slice(0, partes.indexOf(P)).reduce((a, p) => a + p.bars, 0), descanso = E().QUE[que][1], hay = vivo || pts;
  const pon = (p) => { const l = { ...m.lineas, [sel]: { ...m.lineas?.[sel], [id]: p } }; if (!p.length) delete l[sel][id]; cambia({ ...m, lineas: l }); };
  const punto = (e) => { const r = lienzo.current.getBoundingClientRect(), n = P.bars * 16; return [Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * n) / 16, Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height))].map((v, i) => (i && v > .97 ? 1 : i && v < .03 ? 0 : v)); };
  // Lo que se pinta reemplaza lo que había en ese pedazo; lo demás queda.
  const sigue = (e) => { if (!trazo.current) return; const t = trazo.current, b = punto(e), a = t.last, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]); t.p = t.p.filter(([x]) => x < x0 || x > x1).concat(a[0] === b[0] ? [b] : [a, b]).sort((p, q) => p[0] - q[0]); t.last = b; setVivo(t.p); };
  const empieza = (e) => { e.currentTarget.setPointerCapture(e.pointerId); const p = punto(e), base = pts.length ? pts : [[0, descanso], [P.bars, descanso]]; trazo.current = { p: base, last: p }; sigue(e); }, suelta = () => { if (trazo.current) { const p = trazo.current.p; trazo.current = null; setVivo(null); pon(p.filter((x, i) => !i || i === p.length - 1 || Math.abs(x[1] - (p[i - 1][1] + (p[i + 1][1] - p[i - 1][1]) * (x[0] - p[i - 1][0]) / ((p[i + 1][0] - p[i - 1][0]) || 1))) > .004)); } };
  useEffect(() => { let f; const go = () => { const x = (donde() - desde) / P.bars; if (raya.current) { raya.current.style.left = x * 100 + '%'; raya.current.hidden = x < 0 || x > 1; } f = requestAnimationFrame(go); }; go(); return () => cancelAnimationFrame(f); }, [sel, desde]);
  const n = P.bars, figura = { subir: [[0, .15], [n, 1]], bajar: [[0, 1], [n, .15]], ola: Array.from({ length: n * 4 + 1 }, (_, i) => [i / 4, .6 - .4 * Math.cos(i / 4 * Math.PI)]) }, d = (hay.length ? [[0, hay[0][1]], ...hay, [n, hay[hay.length - 1][1]]] : [[0, descanso], [n, descanso]]).map(([x, y], i) => (i ? 'L' : 'M') + x / n * 1000 + ' ' + (1 - y) * 300).join('');
  const tiene = (q) => Object.keys(m.lineas?.[sel] || {}).some((k) => k.startsWith(q + ':')), LADO = { filtro: ['Abierto', 'Cerrado'], volumen: ['Todo', 'Callado'], eco: ['Mucho eco', 'Sin eco'], sala: ['Muy lejos', 'Cerca'] }[que];
  return <div className="dibujar">
    <div className="titulo"><div><h2>Dibuja cómo cambia «{P.label}»</h2><p>Pasa el dedo o el mouse por el cuadro. Lo que dibujas es lo que se oye.</p></div><Opciones nombre="Qué cambia" de={Object.entries(E().QUE).map(([k, [t]]) => [k, t])} hay={que} pon={setQue} /></div>
    <div className="fila junta">{[['todos', 'Todos'], ...musicos, ['drums', 'Batería']].map(([r, t]) => <button key={r} className={'ficha' + (tiene(r) ? ' tiene' : '')} aria-pressed={quien === r} onClick={() => setQuien(r)}>{t}</button>)}</div>
    <div className="lienzo" ref={lienzo} style={{ '--c': color(sel) }} role="img" aria-label={E().QUE[que][0] + ' de ' + P.label} onPointerDown={empieza} onPointerMove={sigue} onPointerUp={suelta} onPointerCancel={suelta}><svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">{Array.from({ length: n - 1 }, (_, i) => <line key={i} x1={(i + 1) / n * 1000} x2={(i + 1) / n * 1000} y1="0" y2="300" className="comp" />)}<path d={d + 'V300H0Z'} className={'llena' + (hay.length ? '' : ' floja')} /><path d={d} className={'linea' + (hay.length ? '' : ' floja')} /></svg><span className="arriba">{LADO[0]}</span><span className="abajo">{LADO[1]}</span><i className="raya" ref={raya} /></div>
    <div className="fila junta"><b>Hacerlo por mí</b>{[['subir', 'Subir'], ['bajar', 'Bajar'], ['ola', 'Ola']].map(([k, t]) => <button key={k} className="boton" onClick={() => pon(figura[k])}>{t}</button>)}<button className="boton" disabled={!pts.length} onClick={() => pon([])}><Ico n="quitar" />Borrar</button></div>
  </div>;
}

function Sala() {
  const [m, setM] = useState(() => O().energia.get()), [atras, setAtras] = useState([]), [ver, setVer] = useState('subida'), [suena, setSuena] = useState(false), [antes, setAntes] = useState(false), [banda, setBanda] = useState(() => O().on()), tope = useRef(null), cab = useRef();
  const partes = useMemo(() => (W.Studio936Pentagram?.parts() || []).map(({ key, label, bars }) => ({ key, label, bars })), []), A = W.Studio936AppBridge, estilo = A.getStyle?.(), electro = !!O().BANDS[estilo]?.e, nombre = (id) => [...O().KEYS, ...O().BASSES].find((k) => k[0] === id)?.[2];
  const primero = partes.find((p, i) => i && /^chorus|^solo/.test(p.key)) || partes[1] || partes[0], [sel, setSel] = useState(() => Object.keys(m.golpes || {})[0] || primero?.key), donde = () => C()?.bars?.() || 0;
  const musicos = useMemo(() => { const c = O().castNow(); return O().ROLES.filter(([r]) => r !== 'drums' && r !== 'efectos' && c[r]).map(([r, t]) => [r, r === 'perc' ? 'Percusión' : r === 'tu' ? A.getInstrumentLabel?.() || nombre(c.tu) || t : nombre(c[r]) || t]); }, [banda]);
  const pone = (v) => { O().energia.set(v); setM(O().energia.get()); if (antes) { O().energia.antes(false); setAntes(false); } }, cambia = (v) => { setAtras((l) => [...l.slice(-60), m]); pone(v); };
  const para = () => { tope.current = null; C()?.stop(); setSuena(false); }, toca = (at, hasta) => { tope.current = hasta ?? null; C()?.play(at); setSuena(true); };
  // «Oír el momento»: desde un compás antes de la subida hasta cuatro después del golpe.
  const oir = (key) => { const i = partes.findIndex((p) => p.key === key), at = partes.slice(0, i).reduce((a, p) => a + p.bars, 0), g = O().energia.get().golpes?.[key]; toca(Math.max(0, at - Math.min(g?.largo || 4, partes[i - 1]?.bars || 4) - 1), at + Math.min(4, partes[i].bars)); };
  useEffect(() => { cab.current?.focus(); const t = setInterval(() => { const on = !!C()?.playing(); if (on && tope.current != null && donde() >= tope.current) return para(); setSuena(on); }, 90); return () => { clearInterval(t); C()?.stop(); O().energia.antes(false); }; }, []);
  if (!partes.length) return <div className="en"><div className="vacio"><h1 tabIndex="-1" ref={cab}>Energía</h1><p>Esta canción todavía no tiene partes.</p><button className="boton fuerte" onClick={() => E().close()}>Volver a los canales</button></div></div>;
  return <div className="en">
    <div className="cab"><button className="volver" onClick={() => E().close()}><Ico n="volver" />Canales</button><h1 tabIndex="-1" ref={cab}>Energía</h1><span className="cual"><b>{A.getTitle?.()}</b><small>{W.Studio936Rhythms?.[estilo]?.label || estilo}, {A.getBpm?.()}</small></span>
      <div className="mando"><Opciones nombre="Comparar" de={[[true, 'Antes'], [false, 'Ahora']]} hay={antes} pon={(v) => { const at = donde(), on = suena; O().energia.antes(v); setAntes(v); if (on) C()?.play(at); }} /><button className="boton" disabled={!atras.length} onClick={() => { const l = [...atras]; pone(l.pop()); setAtras(l); }}><Ico n="deshacer" />Deshacer</button><button className="redondo" aria-label={suena ? 'Parar' : 'Tocar la canción'} onClick={() => (suena ? para() : toca())}><Ico n={suena ? 'parar' : 'tocar'} lleno /></button></div></div>
    {!banda && <div className="aviso" role="status"><span>La banda está apagada y esto la mueve a ella. Tus grabaciones no cambian.</span><button className="boton fuerte" onClick={() => { const d = O().dump(); delete d.off; O().put(d); setBanda(O().on()); }}>Prender la banda</button></div>}
    <Cancion {...{ partes, m: antes ? {} : m, sel, escoge: setSel, donde }} />
    <div className="vistas" role="group" aria-label="Qué mover">{[['subida', 'Subida y caída'], ['bombeo', 'Bombeo'], ['dibujar', 'Dibujar']].map(([k, t]) => <button key={k} aria-pressed={ver === k} onClick={() => setVer(k)}>{t}</button>)}</div>
    <div className="mesa" key={ver}>{ver === 'subida' ? <Subida {...{ partes, m, sel, cambia, oir, electro }} /> : ver === 'bombeo' ? <Bombeo {...{ m, cambia, musicos, electro }} /> : <Dibujar {...{ partes, m, sel, cambia, musicos, donde }} />}</div>
  </div>;
}
let raiz = null, caja = null;
const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); E().close(); } };
const suelta = (e) => { if (e.target === document.body) tecla(e); }; // el botón que se tocó ya no está: la tecla le llega a la página
window.Studio936EnergiaApp = { open() { caja = document.createElement('div'); caja.className = 'en-caja'; caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', 'Energía'); caja.addEventListener('keydown', tecla); document.addEventListener('keydown', suelta); document.body.append(caja); raiz = createRoot(caja); raiz.render(<Sala />); }, close() { raiz?.unmount(); caja?.remove(); document.removeEventListener('keydown', suelta); raiz = caja = null; } };
