// La Orquesta: quién toca en la banda, con qué y qué tan duro. Sale del botón que la abre, como las ventanas de la fila de arriba, y se cierra al tocar afuera.
// Lo que muestra y lo que hace cada botón viene de js/orquesta.js (musicos).
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal, flushSync } from 'react-dom';
import { FAMILIES, inFamily } from './catalogo.mjs';
import { tr } from './ingles.mjs';
import { hush } from './oir.js';
import { Art, Sound, Svg } from './piezas.jsx';

const W = window, AKA = { organ: 'organo', synth: 'sinteAncho' }, DIBUJO = { perc: 'percusion', raspa: 'guacharaca', drums: 'bateria', efectos: 'pads', loops: 'pads', loopsRitmo: 'pads' };
const SUENA = 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 8.800q3.200 3.200 0 6.400M18 6q6 6 0 12', CALLA = 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.800 9.500l5 5M20.800 9.500l-5 5', OIDO = 'M4.500 16v-3.500a7.500 7.500 0 0 1 15 0V16M4.500 14.500h3v5h-1.500a1.500 1.500 0 0 1-1.500-1.500zM19.500 14.500h-3v5h1.500a1.500 1.500 0 0 0 1.500-1.500z';
// Los instrumentos que un músico de la banda sabe tocar, en las mismas familias, y al final los que creó la persona.
function familias(M, role) {
  const all = M.sonidos(role), can = new Set(all.map((x) => x.id)), fam = FAMILIES.map(([id, n, art, groups]) => [id, n, art, groups.map(([g, l]) => [g, l.map(([x, ...rest]) => [AKA[x] || x, ...rest]).filter(([x]) => can.has(x))]).filter(([, l]) => l.length)]).filter((f) => inFamily(f).length);
  return [...fam, ['mios', 'Tus sonidos', 'pads', [['Tus sonidos', all.filter((x) => x.mio).map((x) => [x.id, x.nombre, 'Creado por ti'])]]]];
}

function Banda({ from, M, close, api }) {
  const box = useRef(null), at = useRef({}), [, again] = useReducer((n) => n + 1, 0), [pos, setPos] = useState(null), [who, setWho] = useState(''), open = useRef(''), v = M.ver(); api.pinta = again; open.current = who;
  const row = v.filas.find((r) => r.role === who);
  useLayoutEffect(() => {
    // Debajo del botón; si no cabe, al lado de los mandos del canal; si tampoco, encima. En el teléfono, abajo y a todo el ancho.
    const place = () => {
      const b = box.current, f = from(); if (!b) return; if (innerWidth < 760) return setPos({}); const w = b.offsetWidth, h = b.offsetHeight; if (!f) return setPos((p) => p || { left: (innerWidth - w) / 2, top: Math.max(14, (innerHeight - h) / 2) });
      const a = f.getBoundingClientRect(), side = (f.closest('.s936tr-lane-col,.s936-lane-col,.s936pg-lane-col')?.getBoundingClientRect() || a).right + 14, c = a.left + a.width / 2, left = Math.max(16, Math.min(innerWidth - w - 16, c - w / 2)), p = Math.max(24, Math.min(w - 24, c - left)) + 'px';
      if (a.bottom + 11 + h <= innerHeight - 14) return setPos({ left, top: a.bottom + 11, '--p': p, side: 'down' });
      if (side + w <= innerWidth - 16) { const top = Math.max(14, Math.min(innerHeight - h - 14, a.top + a.height / 2 - h / 2)); return setPos({ left: side, top, '--p': Math.max(24, Math.min(h - 24, a.top + a.height / 2 - top)) + 'px', side: 'right' }); }
      if (a.top - 11 - h >= 14) return setPos({ left, top: a.top - 11 - h, '--p': p, side: 'up' });
      setPos({ left, top: Math.max(14, innerHeight - h - 14) });
    };
    place(); const o = new ResizeObserver(place); o.observe(box.current); addEventListener('resize', place); addEventListener('scroll', place, true); return () => { o.disconnect(); removeEventListener('resize', place); removeEventListener('scroll', place, true); };
  }, []);
  useEffect(() => {
    const n = box.current, key = (e) => { if (e.key !== 'Escape' || open.current) return; e.stopImmediatePropagation(); const f = from(); close(); f?.focus(); }, down = (e) => { if (!open.current && !n.contains(e.target) && !from()?.contains(e.target)) close(); }, stay = (e) => e.stopPropagation();
    addEventListener('keydown', key, true); addEventListener('pointerdown', down, true); n.addEventListener('keydown', stay); n.focus({ preventScroll: true });
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', down, true); n.removeEventListener('keydown', stay); hush(); };
  }, []);
  // ▶ con la canción sonando: se oye dentro de ella, en el puesto de ese músico, y al parar vuelve el de antes.
  const trying = useRef(''), drop = () => { trying.current = ''; M.suelta(); }, listen = async (id, tell) => { if (trying.current === id) { drop(); tell(null); return true; } if (!M.sePrueba(who)) { drop(); return false; } hush(); tell(id, 'carga'); trying.current = id; const ok = await M.tantea(who, id); if (trying.current !== id) { M.suelta(); return true; } if (!ok) { drop(); tell(null); return true; } tell(id, 'suena'); return true; };
  const shut = () => { const r = who; drop(); setWho(''); setTimeout(() => at.current[r]?.focus({ preventScroll: true })); }, halt = () => { if (W.Studio936TrackRecorder?.isRecordingActive?.() || W.Studio936RecordHub?.isRecording?.()) return false; const m = W.Studio936SuiteProChart?.mandos, b = W.Studio936AppBridge; if (m?.playing()) m.stop(); if (b?.isMainPlaying?.()) b.stopPlayback(); };
  const { side, ...style } = pos || { visibility: 'hidden' };
  return <><div className={'es-win es-banda' + (side ? ' is-' + side : ' is-suelta')} role="dialog" aria-label={tr('Orquesta')} tabIndex={-1} ref={box} style={style}>
    <div className="es-bcab"><h3>{tr('Orquesta')}</h3><span>{tr('Banda de')} {tr(v.banda)}</span></div>
    <div className="es-modo" role="group" aria-label={tr('Orquesta')}>{[['Banda completa', true], ['Solo mi instrumento', false]].map(([t, on]) => <button type="button" key={t} aria-pressed={v.live === on} onClick={() => M.modo(!on)}>{tr(t)}</button>)}</div>
    {v.callada && <div className="es-calla" role="status"><span>{tr('La banda no se oye')}: {v.callada}.</span><button type="button" onClick={() => M.oir()}>{tr('Oír la banda')}</button></div>}
    {v.live ? <div className="es-musicos">{v.filas.map((r) => { const t = tr(r.title), name = <span><small>{t}</small><strong title={tr(r.nombre)}>{tr(r.nombre)}</strong></span>; return <div className={'es-mus' + (r.mute ? ' is-off' : '')} key={r.role}><Art id={DIBUJO[r.role] || (r.role === 'tu' ? W.document.getElementById('instrumentSelect')?.value : r.id) || 'colchon'} />
      {r.cambia ? <button type="button" className="es-quien" ref={(n) => { at.current[r.role] = n; }} aria-label={tr('Sonido de') + ' ' + t + ': ' + tr(r.nombre)} aria-haspopup="dialog" aria-expanded={who === r.role} onClick={() => setWho(who === r.role ? '' : r.role)}>{name}<i aria-hidden="true">▾</i></button> : <div className="es-quien">{name}</div>}
      <input type="range" min="0" max={r.max} value={r.vol} aria-label={tr('Volumen de') + ' ' + t} style={{ '--v': (r.vol / r.max) * 100 + '%' }} onChange={(e) => M.volumen(r.role, +e.target.value)} />
      {r.role === 'drums' ? <i className="es-hueco" /> : <button type="button" className="es-bt is-solo" aria-pressed={r.solo} aria-label={tr('Oír solo') + ' ' + t} title={tr('Oír solo') + ' ' + t} onClick={() => M.solo(r.role)}><Svg d={OIDO} /></button>}
      <button type="button" className={'es-bt' + (r.mute ? ' is-mute' : '')} aria-label={tr(r.mute ? 'Activar' : 'Apagar') + ' ' + t} title={tr(r.mute ? 'Activar' : 'Apagar') + ' ' + t} onClick={() => M.calla(r.role)}><Svg d={r.mute ? CALLA : SUENA} /></button></div>; })}</div>
      : <p className="es-dice">{tr('Suena como antes: el instrumento que elegiste hace el bajo, los acordes y los adornos, con la batería.')}</p>}
    {v.live && v.cambiada && <button type="button" className="es-vuelve" onClick={() => M.vuelve()}>{tr('Volver a la banda de')} {tr(v.banda)}</button>}</div>
    {row && at.current[who] && createPortal(<Sound key={who} from={at.current[who]} title={tr('Sonido de') + ' ' + tr(row.title)} all={familias(M, who)} now={row.id} pick={(id) => M.pon(who, id)} close={shut} halt={halt} listen={listen}
      head={<>{M.sePrueba(who) && <span className="es-nota">{tr('La canción está sonando: con ▶ lo oyes dentro de ella.')}</span>}{row.ninguno && row.id && <button type="button" className="es-mas" onClick={() => { M.pon(who, ''); shut(); }}>{tr('Quitar el fondo')}</button>}</>}
      extra={{ mios: <>{!M.sonidos(who).some((x) => x.mio) && <span className="es-nota">{tr('Todavía no has creado ninguno.')}</span>}<button type="button" className="es-mas" onClick={() => M.crear(who)}>{tr('Crear un sonido…')}</button></> }} />, document.body)}</>;
}
// from(): el botón de donde sale. Devuelve { pinta, cierra }.
export function openBand(from, M, close) {
  const box = document.createElement('div'), root = createRoot(box), api = {}, f = from(); document.body.append(box); f?.setAttribute('aria-haspopup', 'dialog'); f?.setAttribute('aria-expanded', 'true'); flushSync(() => root.render(<Banda from={from} M={M} close={close} api={api} />));
  return { pinta: () => api.pinta(), cierra() { f?.setAttribute('aria-expanded', 'false'); setTimeout(() => { root.unmount(); box.remove(); }); } };
}
