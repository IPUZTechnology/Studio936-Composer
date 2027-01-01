// La pantalla donde se hacen los acordes. El instrumento de verdad en el centro; la teoría, los mapas y el guardado son los del Chart.
// Regla de la casa: solo un instrumento a la vez. Cada pieza lleva su propia llave (dibujo-, riel-): si dos hermanos la repiten, React deja el instrumento viejo montado. Desde qué traste se ve se calcula antes de pintar.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ACC, GRUPOS, INST, ROOTS, decir, formas, formula, libreria, lindo, llave, mod, nom, nombra, parte, raiz, suena, usa } from './musica.js';
import { calla, prepara, toca } from './suena.js';
import { Mastil, Mini, Riel, trastesQueCaben, useMide } from './Mastil.jsx';
import { Notas } from './Notas.jsx';
import { MiniPiano, RielTeclas, Teclado, octavasQueCaben } from './Teclado.jsx';

const Ico = ({ d, lleno }) => <svg width="20" height="20" viewBox="0 0 24 24" fill={lleno ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={lleno ? 0 : 2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const I = { play: 'M7 4.5v15l12-7.5z', para: 'M6 6h12v12H6z', acorde: 'M5 6h14M5 12h14M5 18h14', arp: 'M4 18h4v-5h4V9h4V5h4', ok: 'M5 12.5l5 5L19.500 7', no: 'M6 6l12 12M18 6L6 18', libro: 'M4 5h6v14H4zM10 5h4v14h-4zM15.500 6l3.500-1 3 13.500-3.500 1z' };
const inicio = (inst, v, span) => {
  if (inst === 'piano') { if (!v.length) return Math.min(1, 4 - span); const o = Math.floor((Math.min(...v) - 36) / 12), a = Math.floor((Math.max(...v) - 37) / 12); return Math.max(0, Math.min(4 - span, a - o < span ? Math.min(o, 1) : o)); }
  const p = v.filter((f) => f > 0), hi = Math.max(0, ...p); return hi > span ? Math.max(0, Math.min(INST[inst].trastes - span, Math.min(...p) - 1)) : 0;
};
const vacio = (inst) => (inst === 'piano' ? [] : INST[inst].abierta.map(() => null));
const forma = (inst, c, i = 0) => { const F = formas(inst, c), f = Math.min(Math.max(0, i), F.length - 1); return { v: F[f]?.v || vacio(inst), forma: f, ancla: F[f]?.v }; };
const id = (e) => e.section + '|' + e.bar + '|' + e.beat;
// Toda la canción, parte por parte: así se pasa del verso al coro sin salir y se aplica todo junto.
const lee = (api, at) => { const P = api.parts(); if (!P.some((p) => p.section === at.section)) P.unshift({ section: at.section, label: 'Acordes', color: '#8FB3AC' }); return P.flatMap((p) => api.rows(p.section, p.section === at.section ? at : { bar: -1, beat: 0 }).filter((e) => e.bar >= 0).map((e) => ({ ...e, section: p.section, parte: p.label, color: p.color }))); };
const CIERRAN = ['composeToggleBtn', 'studioToggleBtn', 'tableroBtn', 'mainRecBtn', 'supraconsoleBtn', 'pianoZoomBtn', 'libraryBtn'];
const igual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const invalida = (r, a) => (a === '#' && 'EB'.includes(r)) || (a === 'b' && 'CF'.includes(r));

function Pantalla({ o, salir }) {
  const [E, setE] = useState(() => lee(o.api, o)), [cual, setCual] = useState(() => o.section + '|' + o.bar + '|' + o.beat), k = Math.max(0, E.findIndex((e) => id(e) === cual)), setK = (j) => setCual(id(E[j])), L = E.map((_, j) => j).filter((j) => E[j].section === E[k].section), partes = [...new Map(E.map((e) => [e.section, e])).values()];
  const [inst, setInst] = useState(o.inst), [hojas, setHojas] = useState(() => o.hojas || (o.name && o.name !== E[k].name || o.voicing ? { [cual]: { c: parte(o.name), maps: o.voicing ? { [llave(o.inst) + '|' + o.name]: { v: o.voicing, forma: -1, ancla: o.voicing } } : {} } } : {}));
  const [movido, setMovido] = useState(null), [lib, setLib] = useState(false), [suenaK, setSuenaK] = useState(-1), api = useRef(null), dlg = useRef(null), guardados = useRef(new Map());
  const [caja, W, H] = useMide(inst), [mesa, ancho] = useMide(inst), chico = ancho > 600 ? Math.max(92, Math.min(132, Math.floor(ancho / 6) - 26)) : 132, piano = inst === 'piano';
  // El acorde es uno solo; cada instrumento tiene su propia digitación para ese acorde. Lo que se cambia queda pendiente hasta «Aplicar».
  const acorde = (j) => hojas[id(E[j])]?.c || parte(E[j].name);
  const mapa = (j, i = inst) => {
    const c = acorde(j), n = nom(c), m = hojas[id(E[j])]?.maps[llave(i) + '|' + n]; if (m) return m; const g = llave(i) + '|' + id(E[j]) + '|' + n;
    if (!guardados.current.has(g)) { const v = n === E[j].name && o.api.saved(E[j].section, E[j].bar, E[j].beat, i, n); guardados.current.set(g, v ? { v, forma: formas(i, c).findIndex((f) => igual(f.v, v)), ancla: v } : forma(i, c)); }
    return guardados.current.get(g);
  };
  const c = acorde(k), hoja = mapa(k), { v } = hoja, F = formas(inst, c), tocado = (j) => !!hojas[id(E[j])] && (nom(acorde(j)) !== E[j].name || Object.keys(hojas[id(E[j])].maps).some((x) => x.endsWith('|' + nom(acorde(j)))));
  const porGuardar = E.map((_, j) => j).filter((j) => tocado(j) || (j === k && !E[j].name));
  const span = piano ? octavasQueCaben(W) : trastesQueCaben(W), vista = [llave(inst), cual, (hoja.ancla || v).join('.')].join('|'), tope = (piano ? 4 : INST[inst].trastes) - span, start = Math.max(0, Math.min(tope, movido?.vista === vista ? movido.start : inicio(inst, hoja.ancla || v, span))), mover = (s) => setMovido({ vista, start: s });

  useLayoutEffect(() => { const antes = document.activeElement; dlg.current.focus({ preventScroll: true }); return () => { calla(); if (antes?.isConnected) antes.focus?.({ preventScroll: true }); }; }, []);
  // El estudio queda a la vista: la pantalla empieza donde terminan los mandos, aunque cambien de alto.
  useLayoutEffect(() => {
    const H = document.querySelector('body>header'), D = document.documentElement, mide = () => D.style.setProperty('--s936ac-top', Math.max(0, Math.round(H?.getBoundingClientRect().bottom || 0)) + 'px'); D.classList.add('s936ac-abierto'); mide();
    const R = new ResizeObserver(mide); if (H) R.observe(H); addEventListener('resize', mide); return () => { R.disconnect(); removeEventListener('resize', mide); D.classList.remove('s936ac-abierto'); };
  }, []);
  useEffect(() => { o.api.point(E[k].section, E[k].bar); }, [cual]);
  // Los mandos de arriba siguen vivos. La canción calla lo que suene aquí y va prendiendo su acorde; el instrumento y la parte se siguen; lo que abre otra vista cierra esta, sin perder los cambios.
  useEffect(() => {
    const canta = () => { calla(); setSuenaK(-1); }, para = () => setSuenaK(-1), paso = ({ detail: d }) => { if (d.bar == null) return; let a = -1; E.forEach((e, j) => { if (e.section === d.section && e.bar === d.bar && e.beat <= (d.beat || 0)) a = j; }); setSuenaK(a); };
    const cambio = (e) => { if (e.target.id === 'instrumentSelect') { const i = o.api.instrument(e.target.value); if (INST[i]) cambia(i); } else if (e.target.id === 'sectionSelect' && !o.api.playing()) aParte(e.target.value); }, sale = (e) => { if (CIERRAN.some((x) => e.target.closest?.('#' + x))) deja(); };
    const l = [[window, 'studio936:chart-practice-start', canta], [window, 'studio936:chart-practice-stop', para], [window, 'studio936:chart-practice-step', paso], [document, 'change', cambio], [document, 'click', sale, true]]; l.forEach(([t, n, f, c]) => t.addEventListener(n, f, c)); return () => l.forEach(([t, n, f, c]) => t.removeEventListener(n, f, c));
  });
  // Si Calíope, la clave u otra parte del estudio cambia la canción con esto abierto, se vuelve a leer. Lo pendiente se conserva y cambia de tono con ella.
  useEffect(() => {
    const otra = () => {
      const n = lee(o.api, E[k]), T = window.Studio936Tono, sube = []; guardados.current.clear(); E.forEach((e) => { const y = n.find((x) => id(x) === id(e)); if (e.name && y?.name) sube.push(mod(raiz(parte(y.name)) - raiz(parte(e.name)))); });
      const mueve = sube.filter(Boolean), s = mueve.length * 2 > sube.length && new Set(mueve).size === 1 ? mueve[0] : 0; if (s && T) { const bemol = n.some((e) => /^[A-G]b/.test(e.name)); setHojas((h) => Object.fromEntries(Object.entries(h).map(([x, v]) => [x, { c: parte(T.shiftName(nom(v.c), s, bemol)), maps: {} }]))); } setE(n);
    };
    addEventListener('studio936:section-chords-updated', otra); return () => removeEventListener('studio936:section-chords-updated', otra);
  });
  const teclas = (e) => {
    if (e.target === dlg.current && [' ', 'ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return; // sin nada escogido, las teclas siguen siendo las del estudio
    e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); cancelar(); }
  };
  useLayoutEffect(() => { const f = dlg.current.querySelector('.linea'), b = f.children[L.indexOf(k) + 1]; const B = b.getBoundingClientRect(), M = f.getBoundingClientRect(); if (B.right > M.right) f.scrollLeft += B.right - M.right + 4; else if (B.left < M.left + 56) f.scrollLeft += B.left - M.left - 56; }, [cual]);
  const vibra = (vv) => (i, m) => { if (piano) api.current?.vibra(0, m); else { const s = vv.map((f, j) => (f == null ? -1 : j)).filter((j) => j >= 0); api.current?.vibra(s[i], m); } };
  // La afinación del tiple es la misma de Practicar: cambiarla aquí la cambia en todo el estudio. Lo hecho a mano con la otra vuelve al devolverse.
  const [, otraAfina] = useState(0), afina = (t) => { calla(); setSuenaK(-1); setMovido(null); window.Studio936Tiple.tune(t); };
  useEffect(() => { const f = () => otraAfina((x) => x + 1); addEventListener('s936-tiple', f); return () => removeEventListener('s936-tiple', f); }, []);
  const suenaYa = (vv = v, arp) => { calla(); setSuenaK(-1); const S = suena(inst, vv); if (!S.length) return; const paso = arp ? 30 / o.api.bpm() : piano ? 0 : .032; toca(inst, S.map((m, i) => [m, i * paso, arp ? .95 : .85]), vibra(vv)); };
  const una = (m, i) => toca(inst, [[m, 0, 1]], () => api.current?.vibra(i, m));
  const pon = (cc, m) => setHojas((a) => ({ ...a, [cual]: { c: cc, maps: { ...a[cual]?.maps, [llave(inst) + '|' + nom(cc)]: m } } }));
  const escoge = (cc, i = Math.max(0, hoja.forma)) => { const m = forma(inst, cc, i); pon(cc, m); setMovido(null); suenaYa(m.v); };
  const aMano = (vv, m, i) => { const S = suena(inst, vv); pon((S.length && nombra(S, c)) || c, { v: vv, forma: -1, ancla: hoja.ancla || v }); if (movido?.vista !== vista) setMovido(null); if (m != null) una(m, i); };
  const ponerCuerda = (i, f) => aMano(v.map((x, j) => (j === i ? f : x)), f == null ? null : INST[inst].abierta[i] + f, i);
  const ponerTecla = (m) => { const on = v.includes(m); aMano(on ? v.filter((x) => x !== m) : [...v, m].sort((a, b) => a - b), on ? null : m, 0); };
  const oirParte = () => {
    const iba = suenaK >= 0; calla(); setSuenaK(-1); if (iba && !o.api.playing()) return; o.api.hush(); const beat = 60 / o.api.bpm(), notas = [], de = []; let t = 0;
    L.forEach((j) => { const e = E[j], S = E[j].name || tocado(j) ? suena(inst, mapa(j).v) : []; S.forEach((m, i) => { notas.push([m, t + i * (piano ? 0 : .032), .8, e.beats * beat * .98]); de.push([j, i]); }); t += e.beats * beat; });
    if (notas.length) toca(inst, notas, (n, m) => { const [j, i] = de[n]; if (!i) setSuenaK(j); if (j === k) vibra(v)(i, m); }, 2, () => setSuenaK(-1));
  };
  const cambia = (i) => { if (i === inst) return; calla(); setSuenaK(-1); setLib(false); setMovido(null); setInst(i); };
  const aParte = (s) => { const j = E.findIndex((e) => e.section === s); if (j < 0 || s === E[k].section) return; calla(); setSuenaK(-1); setLib(false); setK(j); };
  const nota = (r) => escoge({ ...c, r, a: invalida(r, c.a) ? '' : c.a });
  const deja = () => salir(E.some((_, j) => tocado(j)) ? { ...o, section: E[k].section, bar: E[k].bar, beat: E[k].beat, inst, hojas, name: '', voicing: null } : null), cancelar = () => (lib ? setLib(false) : deja());
  const guarda = (i, m) => (i === 'piano' ? { midis: m.v, source: 'acordes' } : { frets: [...m.v].reverse(), startFret: Math.max(0, inicio(i, m.v, 6)), source: 'acordes' });
  const aplicar = () => salir(null, porGuardar.map((j) => {
    const n = nom(acorde(j)), maps = {}; Object.keys(INST).forEach((i) => { const m = hojas[id(E[j])]?.maps[llave(i) + '|' + n] || (i === inst && j === k && mapa(j)); if (m && m.v.some((x) => x != null)) maps[i] = guarda(i, m); });
    return { section: E[j].section, bar: E[j].bar, beat: E[j].beat, name: n, was: E[j].name, mode: j === k && o.mode && E[j].section === o.section && E[j].bar === o.bar && E[j].beat === o.beat ? o.mode : E[j].mode, maps };
  }));
  const donde = (e) => `compás ${e.bar + 1}${e.beat ? `, tiempo ${e.beat + 1}` : ''}`, n = nom(c), presta = F[hoja.forma]?.presta, porTocar = Object.keys(INST);
  return <div ref={dlg} className="s936ac" role="region" aria-label="Acordes" tabIndex={-1} onKeyDown={teclas}><div className="ac" onPointerDownCapture={() => prepara(inst)}>
    <div className="cabeza"><div className="cual"><h1>Compás {E[k].bar + 1}</h1><p>{partes.length > 1 ? `Tiempo ${E[k].beat + 1}` : E[k].beat ? `${E[k].parte}, tiempo ${E[k].beat + 1}` : E[k].parte}</p></div>
      {partes.length > 1 && <div className="partes" role="group" aria-label="Partes de la canción">{partes.map((p) => <button type="button" key={p.section} style={{ '--c': p.color }} aria-pressed={p.section === E[k].section} data-guia={'parte-' + p.section} onClick={() => aParte(p.section)}>{p.parte}{E.some((e, j) => e.section === p.section && tocado(j)) && <i />}</button>)}</div>}
      <div className="linea" role="group" aria-label="Acordes de esta parte"><button type="button" className="b" data-guia="oir-parte" onClick={oirParte} aria-label={suenaK >= 0 ? 'Parar' : 'Oír la parte'}><Ico d={suenaK >= 0 ? I.para : I.play} lleno /></button>{L.map((j) => { const e = E[j], x = e.name || tocado(j) || j === k ? lindo(nom(acorde(j))) : '+'; return <button type="button" key={id(e)} style={{ flexGrow: e.beats / 4 }} className={'comp' + (suenaK === j ? ' suena' : '') + (x === '+' ? ' hueco' : '')} aria-pressed={j === k} aria-label={`${x === '+' ? 'Poner acorde' : x}, ${donde(e)}${tocado(j) ? ', con cambios' : ''}`} data-guia={'compas-' + L.indexOf(j)} onClick={() => { calla(); setSuenaK(-1); setK(j); setLib(false); }}>{x}{tocado(j) && <i />}</button>; })}</div>
      <div className="seg inst" role="group" aria-label="Instrumento">{porTocar.map((i) => <button type="button" key={i} aria-pressed={i === inst} data-guia={'instrumento-' + i} onClick={() => cambia(i)}>{INST[i].n}</button>)}</div></div>
    <div className="cuerpo"><div className="izq">
      <div className="escena"><div className="arriba"><div className="nombre" aria-live="polite"><h2>{c.r}{c.a && <em>{lindo(c.a)}</em>}<sup>{lindo(c.q)}</sup></h2><p>{decir(c)}{hoja.forma < 0 && v.some((x) => x != null) ? ', con tu forma' : ''}</p></div>
        <ul className="formula" aria-label="Notas del acorde">{formula(c).map((f) => <li key={f.pc} className={'k-' + f.k}><b>{f.nota}</b><span>{f.n}</span></li>)}</ul></div>
        <div key={'dibujo-' + inst} className={piano ? 'mastil' : 'mastil de-caja'} ref={caja}>{W > 0 && H > 60 && (piano ? <Teclado {...{ W, H, v, c, start, span, poner: ponerTecla, api }} /> : <Mastil {...{ inst, W, H, v, c, start, span, poner: ponerCuerda, puntear: (i) => { if (v[i] != null) una(INST[inst].abierta[i] + v[i], i); }, api }} />)}</div>
        {piano ? <RielTeclas key="riel-piano" {...{ v, c, start, span, mover }} /> : <Riel key={'riel-' + inst} {...{ inst, v, c, start, span, mover }} />}
      </div>
      <div className="mesa"><div key={inst} ref={mesa} className={inst === 'guitar' ? 'formas' : 'formas ancha'} role="group" aria-label="Formas del acorde">{F.map((f, i) => <button type="button" key={i} className={f.presta ? 'forma presta' : 'forma'} aria-pressed={i === hoja.forma} data-guia={'forma-' + i} onClick={() => escoge(c, i)}>{piano ? <MiniPiano v={f.v} c={c} /> : <Mini inst={inst} v={f.v} c={c} w={chico} />}<strong>{f.t}</strong></button>)}
        {!F.length && <p className="aclara">{lindo(n)} todavía no tiene una forma lista en {INST[inst].n.toLowerCase()}. Toca el dibujo y hazla a tu gusto.</p>}
        {inst === 'guitar' && <button type="button" className="forma mas" data-guia="libreria" aria-expanded={lib} onClick={() => setLib(true)}><span className="pila"><Ico d={I.libro} /></span><strong>Librería</strong></button>}
        {inst === 'tiple' && <div className="forma afina" role="group" aria-label="Afinación del tiple">{Object.entries(window.Studio936Tiple.TUNINGS).map(([t, x]) => <button type="button" key={t} aria-pressed={t === window.Studio936Tiple.tuning()} data-guia={'afinacion-' + t} onClick={() => afina(t)}>{x.name}</button>)}<strong>Afinación</strong></div>}</div>
        {presta && <p className="aclara">{lindo(n)} todavía no tiene forma {F[hoja.forma].t}. Se muestra la cejilla.</p>}</div>
      {lib && <Libreria c={c} v={v} cerrar={() => setLib(false)} usar={(x) => { pon(x.c, { v: x.v, forma: -1, ancla: x.v }); setMovido(null); setLib(false); suenaYa(x.v); }} />}
    </div>
    <div className="rack">
      <div className="unit"><h3>Nota</h3><div className="teclas siete">{ROOTS.map((r) => <button type="button" key={r} aria-pressed={r === c.r} data-guia={'nota-' + r} onClick={() => nota(r)}>{r}</button>)}</div><div className="teclas">{ACC.map((a) => <button type="button" key={a} aria-pressed={a === c.a} disabled={invalida(c.r, a)} data-guia={'alteracion-' + (a || 'natural')} onClick={() => escoge({ ...c, a })}>{{ b: '♭ Bemol', '': '♮ Natural', '#': '♯ Sostenido' }[a]}</button>)}</div></div>
      <div className="unit crece"><h3>Calidad</h3>{GRUPOS.map(([g, qs]) => <div className="grupo" key={g}><span>{g}</span><div className="teclas">{qs.map(([q, t]) => <button type="button" key={q} aria-pressed={q === c.q} data-guia={'calidad-' + (q || 'mayor')} onClick={() => escoge({ ...c, q })}>{t}</button>)}{Array.from({ length: 4 - qs.length }, (_, i) => <i key={i} />)}</div></div>)}</div>
      <div className="cierre"><div className="dupla"><button type="button" className="b" data-guia="oir-acorde" onClick={() => suenaYa()}><Ico d={I.acorde} />Acorde</button><button type="button" className="b" data-guia="oir-arpegio" onClick={() => suenaYa(v, true)}><Ico d={I.arp} />Arpegio</button></div>
        <div className="dupla"><button type="button" className="b" data-guia="cancelar" onClick={cancelar}><Ico d={I.no} />Cancelar</button><button type="button" className="b fuerte" data-guia="aplicar" onClick={aplicar}><Ico d={I.ok} />{porGuardar.length > 1 ? `Aplicar ${porGuardar.length}` : 'Aplicar'}</button></div></div>
    </div></div>
  </div></div>;
}

const FILTROS = [['Voz de arriba', 'entrada', ['Por I', 'Por III', 'Por V', 'Por VII']], ['Apertura', 'drop', ['Cerrada', 'Drop 2', 'Drop 3', 'Drop 2 y 4']], ['Cuerdas', 'orden', ['Primer (1-4)', 'Segundo (2-5)', 'Tercer (3-6)']]];
function Libreria({ c, v, cerrar, usar }) {
  const [todas, setTodas] = useState(false), [sel, setSel] = useState([]), caja = useRef(null), L = libreria(c, todas).filter((x) => FILTROS.every(([, k, o]) => { const s = o.filter((y) => sel.includes(y)); return !s.length || s.includes(x[k]); }));
  useEffect(() => { const antes = document.activeElement; caja.current.focus(); return () => { if (antes?.isConnected) antes.focus(); }; }, []);
  return <div className="lib" role="region" aria-label="Librería de acordes" tabIndex={-1} ref={caja}><div className="tope"><h2>Librería</h2><div className="seg">{[[false, 'Solo ' + lindo(nom(c))], [true, 'Todo en ' + lindo(c.r + c.a)]].map(([x, t]) => <button type="button" key={t} aria-pressed={todas === x} onClick={() => setTodas(x)}>{t}</button>)}</div><button type="button" className="b" onClick={cerrar}><Ico d={I.no} />Cerrar</button></div>
    <div className="filtros">{FILTROS.map(([t, , o]) => <div key={t}><span>{t}</span><div className="seg">{o.map((x) => <button type="button" key={x} aria-pressed={sel.includes(x)} onClick={() => setSel((s) => (s.includes(x) ? s.filter((y) => y !== x) : [...s, x]))}>{x}</button>)}</div></div>)}</div>
    <div className="mapas">{L.map((x, i) => <button type="button" key={i} className="forma" aria-pressed={x.c.q === c.q && igual(x.v, v)} onClick={() => usar(x)}><Mini inst="guitar" v={x.v} c={x.c} w={164} /><strong>{lindo(nom(x.c))}</strong><small>{[x.entrada, x.drop].filter(Boolean).join(', ') || x.orden}</small></button>)}{!L.length && <p>{sel.length ? 'No hay formas con esos filtros. Quita uno.' : `Todavía no hay formas de ${lindo(nom(c))} aquí. Mira «Todo en ${lindo(c.r + c.a)}».`}</p>}</div></div>;
}

// Al cerrar queda un aviso corto en el estudio, con la manera de devolverse.
function Raiz({ manda }) {
  const [o, setO] = useState(null), [aviso, setAviso] = useState(null); manda.abre = (x) => { usa(x.api); setAviso(null); setO({ ...x, id: Math.random() }); };
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(null), 9000); return () => clearTimeout(t); }, [aviso]);
  const salir = (otra, cambios) => {
    setO(null); if (otra) return setAviso({ t: 'La canción quedó como estaba.', b: 'Seguir con mis cambios', f: () => manda.abre(otra) }); if (!cambios?.length) return;
    const [antes, ...more] = [...new Set(cambios.map((c) => c.section))].map((s) => o.api.save(s, cambios.filter((c) => c.section === s))); if (more.length) antes.more = more; o.done?.(antes); setAviso({ t: cambios.length > 1 ? `${cambios.length} acordes quedaron en la canción.` : `${lindo(cambios[0].name)} quedó en la canción.`, b: 'Deshacer', f: () => { o.api.restore(antes); o.done?.(null); setAviso(null); } });
  };
  return <>{o && <Pantalla key={o.id} o={o} salir={salir} />}{aviso && <div className="s936ac-aviso" role="status"><span>{aviso.t}</span><button type="button" onClick={aviso.f}>{aviso.b}</button></div>}</>;
}
let manda = null;
// El mástil suelto, para otra pantalla: devuelve { enciende(m, sí), quitar() }.
const mastil = (caja, o) => { const r = createRoot(caja), manda = {}; caja.classList.add('s936ac-notas'); r.render(<Notas {...o} manda={manda} />); return { enciende: (m, si) => manda.enciende?.(m, si), quitar: () => r.unmount() }; };
window.Studio936AcordesApp = { mastil, open(o) { if (!manda) { manda = {}; const box = document.createElement('div'); box.id = 's936Acordes'; document.body.append(box); createRoot(box).render(<Raiz manda={manda} />); } const w = () => (manda.abre ? manda.abre(o) : setTimeout(w, 10)); w(); } };
