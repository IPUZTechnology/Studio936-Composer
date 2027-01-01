// Propuesta: las sesiones largas de DJ en la aplicación de Windows y Mac. Datos de ejemplo; no graba ni guarda nada.
import { useEffect, useState } from 'react';
import { M, Cover, Ico, Btn, Canvas } from '../../libreria/src/piezas.jsx';

import { COLORES } from '../../libreria/src/portadas.mjs';
const GB = 2 ** 30, WAV = 44100 * 4, MP3 = 24000, FREE = 212 * GB, CLOUD = { used: 3.2 * GB, top: 10 * GB };
const size = (b) => (b >= GB ? (b / GB).toLocaleString('es', { maximumFractionDigits: 1 }) + ' GB' : Math.round(b / 2 ** 20) + ' MB');
export const long = (s) => Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const fits = Math.floor(FREE / WAV / 3600), SET = 2 * 3600 + 47 * 60 + 12;
const LIST = [
  { id: 's1', title: 'Terraza, viernes', when: 'Hoy, 1:12 a. m.', dur: SET, at: 'aqui', draw: 2 },
  { id: 's2', title: 'Ensayo del sábado', when: '27 de diciembre', dur: 5310, at: 'liviana', draw: 5 },
  { id: 's3', title: 'Cierre de año', when: '20 de diciembre', dur: 14058, at: 'nube', draw: 9 },
  { id: 's4', title: 'Patio, primera parte', when: '13 de diciembre', dur: 7425, at: 'lejos', draw: 12 }];
const AT = { aqui: ['Solo en este computador', 'equipo', 'Sin copia en la nube'], liviana: ['Copia liviana en la nube', 'nube', 'La original, en este computador'], nube: ['Original en la nube', 'nube', 'Y en este computador'], lejos: ['Conecta el disco «Música»', 'carpeta', 'La sesión está en ese disco'] };
const art = (x) => ({ title: x.title, sub: '', draw: { escena: ['ciudad', 'lluvia', 'mar', 'ruta'][x.draw % 4], colores: Object.keys(COLORES)[x.draw % 5], semilla: x.draw * 77 } });

// Toda la noche en una sola onda.
function Night({ seed = 3, tint = '#26e8e0' }) {
  return <Canvas still className="ss-night" role="img" aria-label="La sesión completa" draw={(q, w, h) => { let r = seed * 7919; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; let song = .7; for (let i = 0; i < w; i += 4) { if (rnd() < .035) song = .35 + rnd() * .6; const v = Math.max(3, h * song * (.6 + rnd() * .4)); q.fillStyle = tint; q.globalAlpha = .45 + song * .55; q.beginPath(); q.roundRect(i, (h - v) / 2, 2.4, v, 1.2); q.fill(); } }} />;
}

// Arriba en la Consola: el mismo botón de grabar, con lo que va quedando a salvo.
export function Tape() {
  const [t, set] = useState(SET); useEffect(() => { const i = setInterval(() => set((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  return <><span className="ss-safe" role="status"><Ico n="disco" /><span><strong>Guardando en tu disco</strong><small>{size(t * WAV)} · caben {fits} horas más</small></span></span><button type="button" className="l-btn dj-rec is-on" aria-pressed="true"><b /><span>Grabando {long(t)}</span></button></>;
}

// Al parar: ya quedó en el disco. Solo falta decir si sube algo.
export function Stopped() {
  const [to, set] = useState(window.__sube || 'aqui'), x = LIST[0], full = x.dur * WAV, light = x.dur * MP3, more = { aqui: 0, liviana: light, nube: full }[to], left = CLOUD.top - CLOUD.used - more;
  const W = [['aqui', 'Solo en este computador', 'equipo', 'No gasta tu nube. Es la única copia.'], ['liviana', 'También una copia liviana', 'nube', 'MP3 de ' + size(light) + ' en la nube. La original se queda aquí.'], ['nube', 'También la original', 'sube', size(full) + ' en la nube, con toda su calidad.']];
  return <div className="l-veil"><section className="l-box is-wide ss-box" role="dialog" aria-modal="true" aria-label="Tu sesión ya está guardada"><div className="l-head"><h2>Tu sesión ya está guardada</h2><button type="button" className="l-dots" aria-label="Cerrar"><Ico n="cerrar" /></button></div>
    <div className="ss-take"><div className="ss-name"><input defaultValue={x.title} aria-label="Nombre de la sesión" /><span>{long(x.dur)} · {size(full)} · original sin comprimir</span></div><Night /></div>
    <h3>¿Dónde la quieres?</h3>
    <div className="ss-ways" role="radiogroup" aria-label="Dónde queda">{W.map(([k, t, i, d]) => <button type="button" role="radio" key={k} aria-checked={to === k} className={to === k ? 'is-on' : ''} onClick={() => set(k)}><Ico n={i} /><strong>{t}</strong><span>{d}</span></button>)}</div>
    <div className="ss-cloud"><div className="ss-bar" role="img" aria-label="Espacio de tu nube"><i style={{ flex: CLOUD.used + ' 0 0' }} /><u style={{ flex: more + ' 0 0' }} /><em style={{ flex: left + ' 0 0' }} /></div><p>Tu nube: usas {size(CLOUD.used)} de {size(CLOUD.top)}.{more ? <strong> Te quedarían {size(left)}.</strong> : ' Esta sesión no gasta nada.'}</p></div>
    <div className="l-end"><Btn n="carpeta">Ver en la carpeta</Btn><Btn main n="listo">Listo</Btn></div></section></div>;
}

// La sección de la Librería.
function Row({ x }) {
  const [t, i, d] = AT[x.at], off = x.at === 'lejos';
  return <div className={'ss-row' + (off ? ' is-off' : '')}><Cover x={art(x)} /><div className="ss-who"><strong>{x.title}</strong><small>{x.when}</small></div><Night seed={x.draw} tint={off ? '#7d8d93' : '#26e8e0'} /><div className="ss-num"><strong>{long(x.dur)}</strong><small>{size(x.dur * WAV)}</small></div>
    <span className={'ss-at is-' + x.at}><Ico n={i} /><span><strong>{t}</strong><small>{d}</small></span></span><Btn n="audio" disabled={off}>Escuchar</Btn><button type="button" className="l-dots" aria-label={'Más opciones: ' + x.title}><Ico n="puntos" /></button></div>;
}
export function Sesiones() {
  const back = window.__ses === 'luz', list = back ? LIST.slice(1) : LIST;
  return <section className="ss-page">
    {back && <div className="ss-back" role="status"><i className="ss-big"><Ico n="disco" /></i><div className="ss-say"><h2>Recuperamos tu sesión: 2:14:37</h2><p>El computador se apagó mientras grababas. Pueden faltar los últimos segundos; lo demás está completo.</p></div><Btn n="audio">Oír el final</Btn><Btn main n="listo">Guardarla</Btn></div>}
    <div className="ss-place"><i className="ss-big"><Ico n="carpeta" /></i><div className="ss-say"><h2>{window.__carpeta || 'Documentos › Studio 9-36 › Sesiones'}</h2><p>Quedan {size(FREE)} libres: caben {fits} horas. Si escoges una carpeta de Google Drive u OneDrive, ese programa la sube a tu propio espacio.</p></div><div className="ss-two"><Btn n="abrir">Abrir la carpeta</Btn><Btn n="carpeta">Cambiar de carpeta</Btn></div></div>
    <div className="l-head"><h2>Sesiones</h2><small>{list.length} sesiones · {size(list.reduce((n, x) => n + (x.at === 'lejos' ? 0 : x.dur * WAV), 0))} en tu disco · se oyen sin internet</small></div>
    <div className="ss-list">{list.map((x) => <Row key={x.id} x={x} />)}</div></section>;
}
