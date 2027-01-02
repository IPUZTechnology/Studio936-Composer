// La guía de usuario: barra de temas, buscador, tarjetas con pantallas reales y cada paso señalado sobre su botón. Los textos están en temas.mjs; las fotos y los lugares los saca herramientas/guia-fotos.js.
import { createRoot } from 'react-dom/client';
import { useState, useRef, useEffect, useMemo } from 'react';
import { GRUPOS, TEMAS, DUDAS } from './temas.mjs';
import { CREDITOS } from './creditos.mjs';
import MARCAS from './marcas.json';
const V = '?v=27', foto = (n) => 'guia/fotos/' + n + '.webp' + V;
const D = { x: 'M6 6l12 12M18 6L6 18', lupa: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', flecha: 'M5 12h14M13 6l6 6-6 6', abajo: 'M6 9l6 6 6-6', casa: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', temas: 'M4 7h16M4 12h16M4 17h10', empieza: 'M5 12h14M13 6l6 6-6 6', crea: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', toca: 'M7 4l13 8-13 8z', termina: 'M12 3v12M7 8l5-5 5 5M4 15v5h16v-5', creditos: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', conecta: 'M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3' };
const Ico = ({ n }) => <svg className="g-ico" viewBox="0 0 24 24" aria-hidden="true"><path d={D[n]} /></svg>;
const T = {
  es: { guia: 'Guía', guiaDe: 'Guía de Studio 9:36', temas: 'Temas', volver: 'Volver al estudio', busca: 'Busca: grabar, tono, FLOW 8…', buscaEn: 'Buscar en la guía', borrar: 'Borrar la búsqueda', inicio: 'Inicio de la guía', hoy: '¿Qué quieres hacer hoy?', cada: 'Cada tema te muestra la pantalla real y te señala dónde tocar.', primera: 'Hacer mi primera canción', dudas: 'Respuestas rápidas', nada: 'No encontré ese tema. Prueba con otra palabra.', hay: (n) => (n === 1 ? 'Encontré 1 tema' : 'Encontré ' + n + ' temas'), sigue: 'Sigue con', tema: 'Ver el tema', de: 'La pantalla de ', paso: 'Paso ', toca: 'Toca la foto para ver el paso que sigue', creditos: 'Créditos y licencias', creditosDe: 'De quién son los sonidos y los programas que usa el estudio, y cuáles hay que nombrar.', copia: 'Copiar', copiado: 'Copiado', amano: 'Cópialo a mano', propios: 'Lo demás lo hicimos aquí', propiosDe: 'Los sintetizadores, las baterías «Electrónica», «Urbana» y «Club», los tambores africanos, las cajas de ritmos y los loops. Son para tu música y no piden crédito.' },
  en: { guia: 'Guide', guiaDe: 'Studio 9:36 guide', temas: 'Topics', volver: 'Back to the studio', busca: 'Search: record, key, FLOW 8…', buscaEn: 'Search the guide', borrar: 'Clear the search', inicio: 'Guide home', hoy: 'What do you want to do today?', cada: 'Each topic shows you the real screen and points to where to press. The screens are in Spanish; the text tells you what each label means.', primera: 'Make my first song', dudas: 'Quick answers', nada: 'I could not find that. Try another word.', hay: (n) => (n === 1 ? 'Found 1 topic' : 'Found ' + n + ' topics'), sigue: 'Continue with', tema: 'See the topic', de: 'The screen of ', paso: 'Step ', toca: 'Press the picture to see the next step', creditos: 'Credits and licenses', creditosDe: 'Who made the sounds and software in the studio, and which ones must be named.', copia: 'Copy', copiado: 'Copied', amano: 'Copy it by hand', propios: 'We made the rest here', propiosDe: 'The synthesizers, the «Electrónica», «Urbana» and «Club» drum kits, the African drums, the drum machines and the loops. They are for your music and need no credit.' },
};
const plano = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const grupo = (id, l) => { const g = GRUPOS.find((x) => x[0] === id); return l === 'en' ? g[2] : g[1]; };
const W = window, clave = () => W.Studio936Pentagram?.parts?.()[0]?.key;
// A dónde lleva el botón de cada tema.
const IR = {
  canales: () => W.Studio936Practica?.close(), practica: () => W.Studio936Practica?.open(), producir: () => W.Studio936Produccion?.open(),
  voz: async () => { const P = W.Studio936Practica; if (!P) return; P.open(); const see = (s) => [...document.querySelectorAll(s)]; for (let i = 0; i < 20 && !see('.s936pr-pill').length; i++) await new Promise((r) => setTimeout(r, 100)); const pill = see('.s936pr-pill')[0]; if (pill?.getAttribute('aria-expanded') !== 'true') pill?.click(); see('.s936pr-tile').find((b) => /voz|voice/i.test(b.textContent))?.click(); if (pill?.getAttribute('aria-expanded') === 'true') pill.click(); },
  artista: () => W.Studio936Identidad?.open(), registrar: () => W.Studio936Registrar?.open(), caliope: () => W.Studio936Caliope?.open(), equipo: () => W.Studio936Conectar?.open(),
  empezar: () => W.Studio936Empezar?.open(),
  bateria: () => W.Studio936Tambores?.open({ key: clave(), stay: true }), caja: () => W.Studio936Caja?.open({ key: clave() }), energia: () => W.Studio936Energia?.open(), sintetizador: () => W.Studio936Sintetizador?.open(), loops: () => W.Studio936Loops?.open(), cantalo: () => W.Studio936Cantalo?.open({ lane: 'saxo', key: clave() }),
  looper: () => W.Studio936Library?.open({ looper: {} }), consola: () => W.Studio936Library?.open({ desk: true }),
  ...Object.fromEntries(Object.entries({ libreria: 'recent', karaokes: 'karaokes', lanzamientos: 'releases', escenario: 'genres', nube: 'cloud' }).map(([k, tab]) => [k, () => W.Studio936Library?.open({ tab })])),
};
let api = null;
function Barra({ l, ver, ir }) {
  const mio = TEMAS.find((t) => t.id === ver)?.g, [abierto, set] = useState({});
  useEffect(() => { if (mio) set((a) => ({ ...a, [mio]: true })); }, [mio]);
  return <nav className="g-barra" aria-label={T[l].temas}>
    <button type="button" className={'g-grupo' + (ver ? '' : ' is-on')} aria-current={ver ? undefined : 'page'} onClick={() => ir('')}><Ico n="casa" /><span>{T[l].inicio}</span></button>
    {GRUPOS.map(([g]) => { const on = abierto[g] ?? !mio; return <div key={g}>
      <button type="button" className="g-grupo" aria-expanded={on} onClick={() => set({ ...abierto, [g]: !on })}><Ico n={g} /><span>{grupo(g, l)}</span><Ico n="abajo" /></button>
      {on && <div className="g-hijos">{TEMAS.filter((t) => t.g === g).map((t) => <button type="button" key={t.id} className={ver === t.id ? 'is-on' : ''} aria-current={ver === t.id ? 'page' : undefined} onClick={() => ir(t.id)}>{t[l].n}</button>)}</div>}</div>; })}
    <button type="button" className={'g-grupo g-legal' + (ver === 'creditos' ? ' is-on' : '')} aria-current={ver === 'creditos' ? 'page' : undefined} onClick={() => ir('creditos')}><Ico n="creditos" /><span>{T[l].creditos}</span></button>
  </nav>;
}
const Tarjeta = ({ t, l, ir }) => <button type="button" className="g-tarjeta" onClick={() => ir(t.id)}><img src={foto(t.foto)} alt="" loading="lazy" /><span><b>{t[l].n}</b><small>{t[l].d}</small></span></button>;
function Dudas({ l, ir, list = DUDAS }) {
  const [on, set] = useState(-1);
  return <div className="g-dudas">{list.map((d, i) => <div key={d.es[0]} className={on === i ? 'is-on' : ''}><button type="button" aria-expanded={on === i} onClick={() => set(on === i ? -1 : i)}>{d[l][0]}<Ico n="abajo" /></button>{on === i && <p>{d[l][1]} <button type="button" className="g-liga" onClick={() => ir(d.ver)}>{T[l].tema}</button></p>}</div>)}</div>;
}
const Inicio = ({ l, ir }) => <>
  <section className="g-portada s936vi-keep"><img src={foto('sala')} alt="" /><div><h1>{T[l].hoy}</h1><p>{T[l].cada}</p><button type="button" className="g-go" onClick={() => ir('primera')}>{T[l].primera}<Ico n="flecha" /></button></div></section>
  {GRUPOS.slice(1).map(([g]) => { const list = TEMAS.filter((t) => t.g === g); return <section className="g-bloque" key={g}><h2>{grupo(g, l)}</h2><div className={'g-tarjetas n' + (list.length === 7 ? 4 : list.length)}>{list.map((t) => <Tarjeta key={t.id} t={t} l={l} ir={ir} />)}</div></section>; })}
  <section className="g-bloque"><h2>{T[l].dudas}</h2><Dudas l={l} ir={ir} /></section>
  <button type="button" className="g-liga g-pie" onClick={() => ir('creditos')}>{T[l].creditos}</button>
</>;
function Copia({ x, l }) {
  const [say, set] = useState(''), ref = useRef(null), va = async () => { try { await navigator.clipboard.writeText(x); set('copiado'); } catch (_) { getSelection().selectAllChildren(ref.current); set('amano'); } };
  return <div className="g-copia"><span ref={ref}>{x}</span><button type="button" onClick={va}>{T[l][say || 'copia']}</button></div>;
}
const Fuera = ({ a, children }) => <a href={a} target="_blank" rel="noopener">{children}</a>;
const Creditos = ({ l }) => <article className="g-creditos">
  <div className="g-titulo"><div><h1>{T[l].creditos}</h1><p>{T[l].creditosDe}</p></div></div>
  {CREDITOS.map((g) => <section key={g.id} className={'is-' + g.id}><h2>{g[l][0]}</h2><p>{g[l][1]}</p><div className="g-obras">{g.l.map((x) => <div key={x.n}><b><Fuera a={x.url}>{x.n}</Fuera></b><span>{x[l]}</span><small>{x.de}. <Fuera a={x.lic[1]}>{x.lic[0]}</Fuera></small>{x.copia && <Copia x={x.copia} l={l} />}</div>)}</div></section>)}
  <section><h2>{T[l].propios}</h2><p>{T[l].propiosDe}</p></section>
</article>;
function Tema({ t, l, ir, salir }) {
  const c = t[l], [paso, set] = useState(0), sig = TEMAS[TEMAS.indexOf(t) + 1], [cual, marca] = t.ver[paso], [x, y, w, h] = MARCAS[cual][marca], fotos = [...new Set(t.ver.map((v) => v[0]))];
  const centro = (a, n) => Math.max(0, Math.min(100, ((a + n / 2) * 2 - 50))) + '%';
  return <article className="g-tema">
    <div className="g-titulo"><div><p className="g-ruta">{grupo(t.g, l)}</p><h1>{c.n}</h1><p>{c.d}</p></div><button type="button" className="g-go" onClick={() => salir(t.abrir)}>{c.abre}<Ico n="flecha" /></button></div>
    <div className="g-pasos">
      <figure className="s936vi-keep"><button type="button" title={T[l].toca} aria-label={T[l].toca} onClick={() => set((paso + 1) % c.pasos.length)}><span className="g-foto" style={{ '--x': centro(x, w), '--y': centro(y, h) }}>
        {fotos.map((f) => <img key={f} src={foto(f)} className={f === cual ? 'is-on' : ''} alt={f === cual ? T[l].de + c.n : ''} />)}
        <i className={'g-luz' + (y < 5 ? ' is-top' : '') + (x < 2.500 ? ' is-left' : '')} style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%' }}><b>{paso + 1}</b></i></span></button></figure>
      <ol>{c.pasos.map(([n, d], k) => <li key={n}><button type="button" aria-expanded={k === paso} onClick={() => set(k)}><b>{k + 1}</b><span><strong>{n}</strong>{k === paso && <small>{d}</small>}</span></button></li>)}</ol>
    </div>
    <div className="g-abajo">{c.notas.map(([n, d]) => <section key={n}><h2>{n}</h2><p>{d}</p></section>)}
      {sig && <button type="button" className="g-sigue" onClick={() => ir(sig.id)}><img src={foto(sig.foto)} alt="" /><span><small>{T[l].sigue}</small><b>{sig[l].n}</b></span><Ico n="flecha" /></button>}
    </div>
  </article>;
}
function Guia() {
  const [st, set] = useState({ on: false, l: 'es' }), [ver, setVer] = useState(''), [q, busca] = useState(''), [menu, setMenu] = useState(false), dlg = useRef(null), main = useRef(null), { l } = st, t = TEMAS.find((x) => x.id === ver);
  api = { open(tema) { set({ on: true, l: document.documentElement.lang === 'en' ? 'en' : 'es' }); if (tema !== undefined) setVer(tema); busca(''); setMenu(false); } };
  const shut = () => set((s) => ({ ...s, on: false })), ir = (v) => { setVer(v); busca(''); setMenu(false); if (main.current) main.current.scrollTop = 0; }, salir = (a) => { dlg.current.close(); shut(); IR[a]?.(); };
  useEffect(() => { const d = dlg.current; if (st.on && d && !d.open) { d.showModal(); main.current.focus({ preventScroll: true }); } else if (!st.on && d?.open) d.close(); }, [st.on]);
  const texto = (x, v) => plano(JSON.stringify(v) + (x.busca || '')), p = plano(q.trim()).split(/\s+/).filter(Boolean);
  const [hay, dudas] = useMemo(() => { if (!p.length) return [null, []]; const buscar = (all) => { const peso = (x) => (all(plano(x[l].n)) ? 0 : all(plano(x[l].d + ' ' + x[l].busca)) ? 1 : 2); return [TEMAS.filter((x) => all(texto(x, x[l]))).sort((a, b) => peso(a) - peso(b)), DUDAS.filter((d) => all(plano(d[l].join(' '))))]; }, r = buscar((s) => p.every((w) => s.includes(w))); return r[0].length || r[1].length ? r : buscar((s) => p.some((w) => w.length > 2 && s.includes(w))); }, [q, l]);
  if (!st.on) return null;
  return <dialog ref={dlg} className="g-guia" lang={l} aria-label={T[l].guiaDe} onCancel={(e) => { e.preventDefault(); if (menu) setMenu(false); else if (q) busca(''); else shut(); }} onKeyDown={(e) => e.stopPropagation()}>
    <div className="g-arriba"><button type="button" className="g-marca" onClick={() => ir('')}><i role="img" aria-label="Studio 9:36" /><span>{T[l].guia}</span></button>
      <button type="button" className="g-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><Ico n="temas" />{T[l].temas}</button>
      <label className="g-buscar"><Ico n="lupa" /><input type="text" value={q} onChange={(e) => busca(e.target.value)} placeholder={T[l].busca} aria-label={T[l].buscaEn} />{q && <button type="button" aria-label={T[l].borrar} onClick={() => busca('')}><Ico n="x" /></button>}</label>
      <button type="button" className="g-cerrar" onClick={shut}><span>{T[l].volver}</span><Ico n="x" /></button></div>
    <div className={'g-cuerpo' + (menu ? ' is-menu' : '')}><Barra l={l} ver={ver} ir={ir} /><div className="g-main" role="main" tabIndex={-1} ref={main}>{hay ? <><section className="g-bloque"><h2 role="status">{hay.length || dudas.length ? T[l].hay(hay.length) : T[l].nada}</h2><div className="g-tarjetas n3">{hay.map((x) => <Tarjeta key={x.id} t={x} l={l} ir={ir} />)}</div></section>{dudas.length > 0 && <section className="g-bloque"><h2>{T[l].dudas}</h2><Dudas key={q} l={l} ir={ir} list={dudas} /></section>}</> : ver === 'creditos' ? <Creditos l={l} /> : t ? <Tema key={t.id} t={t} l={l} ir={ir} salir={salir} /> : <Inicio l={l} ir={ir} />}</div></div>
  </dialog>;
}
let root = null;
window.Studio936GuiaApp = { open(tema) { if (!root) { const box = document.createElement('div'); box.id = 's936Guia'; document.body.append(box); root = createRoot(box); root.render(<Guia />); const w = () => (api ? api.open(tema) : setTimeout(w, 10)); return w(); } api.open(tema); } };
