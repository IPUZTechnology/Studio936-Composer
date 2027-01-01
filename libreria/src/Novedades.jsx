// Solo dentro de la aplicación de Windows o Mac: se actualiza sola, y aquí lo dice. El aviso no sale mientras se graba o suena algo.
import { useEffect, useState } from 'react';
import { Ico, Btn } from './piezas.jsx';

const N = window.Studio936Escritorio?.novedades; export const APLICACION = !!N;
let E = { fase: 'nada' }; const oyen = new Set(), pon = (x) => { E = x; oyen.forEach((f) => f(x)); };
if (N) { N.aviso(pon); N.estado().then(pon); }
const useEstado = () => { const [x, set] = useState(E); useEffect(() => { oyen.add(set); set(E); return () => oyen.delete(set); }, []); return x; };
const dia = (f) => (f ? new Date(f).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : ''), PAGINA = 'https://ipuztechnology.github.io/Studio936-Composer/';
const lista = (x) => !!x.lista || !!(x.nuevo && !x.nuevo.mano), aMano = (x) => !lista(x) && !!x.nuevo?.mano;
const Abrir = ({ x }) => <Btn main disabled={x.ocupado} onClick={async () => { const r = await N.reabre(); if (r.ocupado) pon({ ...E, ocupado: true }); }}>{x.ocupado ? 'Espera a que termines' : 'Abrir de nuevo'}</Btn>;
const Bajarla = () => <a className="l-btn is-main" href={PAGINA} target="_blank" rel="noopener noreferrer"><Ico n="baja" /><span>Ir a bajarla</span></a>;

function dice(x) {
  if (x.fase === 'baja') return ['Bajando lo nuevo', x.espera ? 'En pausa mientras grabas o escuchas. Sigue sola al terminar.' : 'Puedes seguir trabajando. Nada cambia hasta que la abras otra vez.'];
  if (x.fase === 'busca') return ['Buscando novedades', 'Un momento.'];
  if (lista(x)) return ['Lo nuevo ya está aquí', 'Entra solo la próxima vez que abras Studio 9:36. Tus canciones quedan igual.'];
  if (aMano(x)) return ['Hay una versión nueva de la aplicación', 'Esta se instala a mano: bájala y ábrela. Queda encima de la que tienes, con tus canciones.'];
  return { sinred: ['No hay internet', 'Trabaja tranquilo. Cuando vuelva, lo nuevo baja solo.'], falla: ['No pude buscar ahora', 'Vuelvo a intentarlo más tarde. Nada cambió.'], nocabe: ['No cabe en tu disco', 'Libera un poco de espacio para recibir lo nuevo.'], volvio: ['Volví a la versión anterior', 'La nueva no abrió bien. Todo sigue como estaba.'] }[x.fase] || ['Tienes lo último', 'Cuando salga algo nuevo, baja solo mientras trabajas.'];
}
const PASOS = [['baja', 'Baja mientras trabajas', 'Solo lo que cambió. Si estás grabando, espera.'], ['escudo', 'Se comprueba', 'Si llega incompleto, no se usa y vuelve a bajar.'], ['listo', 'Entra al abrir', 'Nunca a mitad de una toma. Si no abre bien, vuelve la de antes.']];
export function Aplicacion() {
  const x = useEstado(), [t, d] = dice(x), va = x.fase === 'busca' || x.fase === 'baja';
  useEffect(() => { N.busca(); const i = setInterval(() => N.estado().then(pon), 3000); return () => clearInterval(i); }, []);
  return <section className="bj"><div className="bj-hero"><div className="bj-di" role="status"><h2>{t}</h2><p>{d}</p>{x.fase === 'baja' && <div className="nv-va" role="progressbar" aria-label="Bajando" aria-valuenow={Math.round((x.parte || 0) * 100)}><b style={{ width: Math.round((x.parte || 0) * 100) + '%' }} /></div>}</div>
    <div className="bj-baja">{!va && lista(x) ? <Abrir x={x} /> : !va && aMano(x) ? <Bajarla /> : <Btn main n="buscar" disabled={va} onClick={() => N.busca()}>Buscar novedades</Btn>}<small>Aplicación {x.casco}{x.estudio && <> · estudio del {dia(x.estudio)}</>}</small></div></div>
    <div className="bj-por"><h2>Cómo se actualiza</h2><p>No tienes que hacer nada. Si no hay internet, sigue con lo que tiene.</p></div>
    <div className="bj-pasos">{PASOS.map(([i, a, b]) => <article key={a}><Ico n={i} /><h3>{a}</h3><p>{b}</p></article>)}</div></section>;
}
// El aviso, abajo, sobre cualquier pantalla del estudio. Una vez por novedad.
const CLAVE = 's936_novedad_vista_v1';
export function Novedad() {
  const x = useEstado(), cual = x.lista || x.nuevo?.version || (x.estrena && 'puesta ' + x.estudio), [vista, setVista] = useState(() => localStorage.getItem(CLAVE)), [calma, setCalma] = useState(false), nueva = !!(x.lista || x.nuevo), sale = !!cual && (!nueva || x.fase === 'lista') && cual !== vista;
  useEffect(() => { if (!sale) return; const mira = () => N.estado().then((e) => { pon(e); setCalma(!e.ocupado && !document.querySelector('.s936in')); }); mira(); const i = setInterval(mira, 2000); return () => clearInterval(i); }, [sale]);
  useEffect(() => { if (!sale || !calma || nueva) return; const i = setTimeout(() => setVista(cual), 12000); return () => clearTimeout(i); }, [sale, calma, nueva]);
  if (!sale || !calma) return null; const [t, d] = nueva ? dice(x) : ['Studio 9:36 quedó al día', 'Ya estás usando lo nuevo. Tus canciones siguen igual.'], ya = () => { try { localStorage.setItem(CLAVE, cual); } catch (_) {} setVista(cual); };
  return <aside className="nv-aviso" role="status"><img src="docs/app/icono-192.png" alt="" /><div><strong>{t}</strong><p>{d}</p><div className="nv-que"><button type="button" className="l-btn" onClick={ya}>Entendido</button>{lista(x) ? <Abrir x={x} /> : aMano(x) && <Bajarla />}</div></div></aside>;
}
