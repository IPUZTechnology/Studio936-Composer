// La identidad del artista en el encabezado del estudio. La cuenta guarda una, y cada canción puede llevar otra.
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BASE, enBlanco, esMia, ficha, junta, ligera, vista } from './datos.mjs';
import { Dibujo } from './marca.jsx';
import { Ventana } from './ventana.jsx';
import { LETRAS, fuente } from './letrero.mjs';
import { imagen } from './imagen.mjs';
const W = window, KEY = 'studio936_identidad_v1', API = 'https://studio936-escenario-api.ripuz.workers.dev/api/escenario/mio/identidad'; // la llave no empieza por s936_: «Canción nueva» borra todas esas
const lee = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.de ? d : { ultimo: '', de: {} }; } catch (_) { return { ultimo: '', de: {} }; } };
let caja = lee(), n = 0, abierta = false, subiendo = false; const oyen = new Set(), avisa = () => { n++; oyen.forEach((f) => f()); };
const guarda = () => { try { localStorage.setItem(KEY, JSON.stringify(caja)); return true; } catch (_) { return false; } };
const puente = () => W.Studio936AppBridge, lib = () => W.Studio936Library, usuario = () => lib()?.getCurrentUser?.() || null, rec = () => caja.de[caja.ultimo] || null, dice = (t) => W.Studio936TrackRecorder?.say?.(t);
export const en = () => document.documentElement.lang === 'en', T = (es, ing) => (en() ? ing : es);
const ahora = () => vista({ autor: puente()?.getAuthor?.() || '', propia: puente()?.getIdentity?.(), rec: rec(), usuario: usuario()?.name });
async function pide(way, d) { const r = await fetch(API, { method: way, credentials: 'include', signal: AbortSignal.timeout(20000), ...(d ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) } : {}) }); if (!r.ok) throw Object.assign(new Error('nube'), { status: r.status }); return r.json(); }
async function nube() {
  const id = usuario()?.id; if (!id || subiendo) return; subiendo = true;
  try {
    const alla = await pide('GET'); if (usuario()?.id !== id) return; let r = junta(caja.de[id], alla); caja.de[id] = r; guarda(); avisa();
    while (r.sube && r.look) { const mando = r, s = await pide('PUT', { name: r.name, look: r.look }); if (caja.de[id] === mando) caja.de[id] = { ...mando, name: s.name, look: s.look, at: s.at, sube: false }; r = caja.de[id]; guarda(); avisa(); } // si la cambió mientras subía, sube la nueva
  } catch (_) { /* queda aquí y se vuelve a intentar */ } finally { subiendo = false; }
}
let quien = null; function cuenta() { const u = usuario()?.id || ''; if (u === quien) return; quien = u; if (u && u !== caja.ultimo) { if (caja.ultimo === '' && caja.de[''] && !caja.de[u]) { caja.de[u] = { ...caja.de[''], sube: false }; delete caja.de['']; } caja.ultimo = u; guarda(); } avisa(); if (u) nube(); }
/** Las canciones de la persona pasan a llamarse con su nombre nuevo, sin cambiar de orden en la Librería. */
async function atodas(name, era) { const L = lib(), u = usuario()?.name, l = (L?.getCompositions?.() || []).filter((c) => c.author !== name && esMia(c.author, era, u)); for (const c of l) { const t = c.updated; await L.motor.change('compositions', c.id, { author: name }); c.updated = t; } if (l.length) L.motor.saved(); return l.length; }
async function guardar(a, todas) {
  const { name: crudo, de, ...look } = a, name = crudo.trim().replace(/\s+/g, ' '), P = puente(); let cuantas = 0;
  if (todas) { const era = rec(), antes = { ...caja.de }; caja.de = { ...caja.de, [caja.ultimo]: ficha(era, name, look, Date.now()) }; if (!guarda()) { caja.de = antes; throw new Error('lleno'); } P.setIdentity(null); P.setAuthor(name); cuantas = await atodas(name, era || { name: '' }); nube(); }
  else { P.setAuthor(name); P.setIdentity(ligera(look)); }
  avisa(); dice(todas ? T(cuantas ? `Listo: quedó en esta y en ${cuantas} ${cuantas === 1 ? 'canción más' : 'canciones más'}.` : 'Listo: quedó guardada.', 'Done: your identity is saved.') : T('Listo: solo en esta canción.', 'Done: only in this song.'));
}
function abrir() { if (W.Studio936TrackRecorder?.isRecordingActive?.()) return dice(T('Termina de grabar y después cambia tu identidad.', 'Finish recording, then change your identity.')); abierta = true; avisa(); }
function App() {
  useSyncExternalStore((f) => { oyen.add(f); return () => oyen.delete(f); }, () => n); const [fila, setFila] = useState(() => matchMedia('(max-width:1050px)').matches), boton = useRef(null);
  useEffect(() => { const m = matchMedia('(max-width:1050px)'), f = () => setFila(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const a = ahora(), vacia = !a.name, b = vacia ? { ...a, name: T('Tu nombre artístico', 'Your artist name'), type: 'firma' } : a, cab = document.querySelector('body>header'); useEffect(() => { cab.dataset.identidad = a.form; }, [a.form]);
  useEffect(() => { if (a.de === 'cuenta' && enBlanco(puente()?.getAuthor?.())) puente().setAuthor(a.name); }); // la partitura y los créditos leen el nombre de la canción
  const marca = <button type="button" ref={boton} className={`id-marca is-${b.form}${fila ? ' is-fila' : ''}${vacia ? ' is-vacia' : ''}`} style={{ '--c': b.color }} onClick={abrir} title={T('Cambiar tu identidad', 'Change your identity')} aria-label={vacia ? T('Pon tu nombre artístico', 'Set your artist name') : `${b.name}. ${T('Cambiar tu identidad', 'Change your identity')}`}><Dibujo a={b} fila={fila} /></button>;
  const cerrar = () => { abierta = false; avisa(); setTimeout(() => boton.current?.focus(), 0); };
  return <>{createPortal(marca, document.getElementById(fila ? 's936IdentidadFila' : 's936Identidad'))}{abierta && createPortal(<Ventana de={a} T={T} en={en()} todas={a.de === 'cuenta' || a.de === 'nadie'} conCuenta={!!usuario()} imagen={imagen} cerrar={cerrar} guardar={async (x, t) => { await guardar(x, t); cerrar(); }} />, document.body)}</>;
}
const sitio = document.createElement('div'); sitio.hidden = true; document.body.append(sitio); createRoot(sitio).render(<App />);
W.addEventListener('studio936:song-identity', avisa); W.addEventListener('online', nube); W.addEventListener('storage', (e) => { if (e.key === KEY) { caja = lee(); avisa(); } }); new MutationObserver(avisa).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
lib()?.motor?.subscribe?.(cuenta); cuenta();
W.Studio936Identidad = { open: abrir, refresh: nube, get: ahora, name: () => ahora().name, people: () => { const a = ahora(); return a.who === 'banda' ? a.people : []; }, font: (px) => { const a = ahora(); return rec()?.look || a.de === 'cancion' ? fuente(LETRAS[a.type], px) : ''; }, fresh: () => (rec()?.look ? rec().name : '') };
