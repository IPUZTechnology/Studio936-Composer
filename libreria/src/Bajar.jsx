// Para tu computador: bajar la aplicación de Windows o Mac. Como todavía no tiene firma, el sistema pregunta antes de abrirla: aquí se ve cada aviso antes de que salga.
import { useEffect, useState } from 'react';
import { Ico, Btn } from './piezas.jsx';
import { ARCHIVO, VERSION, equipoDe } from './instaladores.mjs';

export const INSTALADA = !!window.Studio936Escritorio;
const AQUI = equipoDe(navigator.userAgent, navigator.maxTouchPoints);
export const TITULO = AQUI === 'tableta' ? 'Poner en inicio' : 'Para tu computador';
const GANAS = [['sinred', 'Abre sin internet', 'Con todos los sonidos adentro.'], ['canales', 'Graba varias entradas', 'A la vez, cada una en su canal.'], ['carpeta', 'Canciones en tu disco', 'Una copia en Documentos, «Studio 9-36».']];
const D = { sinred: 'M4 5h16v11H4zM9 20h6M12 16v4M9 10.500l2 2 4-4', canales: 'M5 4v16M12 4v16M19 4v16M3 9h4M10 15h4M17 7h4', carpeta: 'M3 6h7l2 3h9v10H3z' };
// Los avisos, dibujados como salen. El número dice qué tocar primero.
const Toca = ({ n, children }) => <b className="bj-toca">{n && <i>{n}</i>}{children}</b>;
const Baja = ({ f }) => <div className="bj-vent is-nav"><div className="bj-barra"><i /><i /><i /></div><div className="bj-desc"><Ico n="baja" /><span><strong>{f}</strong><small>No se suele descargar</small></span></div><Toca>Conservar</Toca></div>;
const Protegio = () => <div className="bj-vent is-azul"><strong>Windows protegió su PC</strong><p>Microsoft Defender SmartScreen impidió el inicio de una aplicación desconocida.</p><Toca n="1">Más información</Toca><Toca n="2">Ejecutar de todas formas</Toca></div>;
const NoAbrio = () => <div className="bj-vent is-mac"><Ico n="equipo" /><strong>«Studio 9-36» no se abrió</strong><p>Apple no pudo verificar que no tenga software malicioso.</p><Toca>Listo</Toca><u>Trasladar a la Papelera</u></div>;
const Igual = () => <div className="bj-vent is-ajustes"><small>Privacidad y seguridad</small><p>Se bloqueó «Studio 9-36» para proteger la Mac.</p><Toca>Abrir igualmente</Toca></div>;
const Lista = () => <div className="bj-vent is-lista"><img src="docs/Studio_936_logo.png" alt="" /><Ico n="listo" /></div>;
const PASOS = {
  win: [['Bájala', 'Si el navegador dice que no se suele descargar, abre sus tres puntos y escoge «Conservar».', <Baja f={ARCHIVO.win.f} />], ['Ábrela y dale permiso', 'Toca «Más información» y después «Ejecutar de todas formas».', <Protegio />], ['Listo', 'Se instala y se abre sola. Cuando grabes, deja que use el micrófono.', <Lista />]],
  mac: [['Bájala', 'Abre el .zip y lleva Studio 9-36 a Aplicaciones.', <div className="bj-vent is-nav"><div className="bj-barra"><i /><i /><i /></div><div className="bj-desc"><img src="docs/Studio_936_logo.png" alt="" /><span><strong>Studio 9-36</strong><small>Llévala a Aplicaciones</small></span></div></div>], ['Ábrela una vez', 'Sale este aviso. Toca «Listo», no la papelera.', <NoAbrio />], ['Dale permiso', 'En Configuración del Sistema, «Privacidad y seguridad», baja y toca «Abrir igualmente». Pide tu clave.', <Igual />], ['Listo', 'Desde ahí abre con doble clic. Cuando grabes, deja que use el micrófono.', <Lista />]]
};
const SALIDA = {
  win: ['¿No sale «Ejecutar de todas formas»?', 'Tu Windows 11 tiene prendido el Control Inteligente de Aplicaciones, que solo acepta programas con firma. No lo apagues por esto: abre esta página en Chrome o Edge y usa el botón de instalar, junto a la dirección. También queda como aplicación y trabaja sin internet, con dos entradas.'],
  mac: ['¿No sale «Abrir igualmente»?', 'Ábrela otra vez y vuelve enseguida: el botón solo se queda un rato. Si el Mac es de una empresa, puede estar cerrado. En ese caso, abre esta página en Safari y escoge Archivo, «Agregar al Dock»: también trabaja sin internet, con dos entradas.']
};

export function Bajar() {
  const [os, setOs] = useState(AQUI === 'mac' ? 'mac' : 'win'), [chip, setChip] = useState('arm64'), [va, setVa] = useState(false), [red, setRed] = useState(navigator.onLine !== false), a = ARCHIVO[os === 'win' ? 'win' : chip];
  useEffect(() => { const f = () => setRed(navigator.onLine !== false); addEventListener('online', f); addEventListener('offline', f);
    // Chrome sabe qué procesador tiene el Mac; Safari no lo dice, y entonces escoge la persona.
    if (AQUI === 'mac') navigator.userAgentData?.getHighEntropyValues?.(['architecture']).then((x) => { if (x.architecture === 'x86') setChip('x64'); }).catch(() => {});
    return () => { removeEventListener('online', f); removeEventListener('offline', f); }; }, []);
  if (AQUI === 'tableta') return <section className="bj"><div className="bj-hero"><div className="bj-di"><h2>Ponlo en tu pantalla de inicio</h2><p>En el iPad y el celular se instala desde esta misma página, sin bajar nada. Abre como una aplicación y trabaja sin internet.</p></div></div>
    <div className="bj-pasos">{[['Toca Compartir', 'En Safari es el cuadro con la flecha hacia arriba. En Android, los tres puntos.'], ['Escoge «Agregar a inicio»', 'Queda con su ícono, junto a tus aplicaciones.'], ['Ábrelo con internet la primera vez', 'Espera el aviso «Listo para usar sin internet».']].map(([t, d], i) => <article key={t}><h3><i>{i + 1}</i>{t}</h3><p>{d}</p></article>)}</div><p className="bj-nota"><Ico n="equipo" /><span>La aplicación para Windows y Mac se baja desde el computador, en este mismo lugar.</span></p></section>;
  return <section className="bj">
    <div className="bj-hero"><div className="bj-di"><h2>Studio 9:36 en tu computador</h2><div className="bj-gana">{GANAS.map(([i, t, d]) => <div key={i}><svg className="l-ico" viewBox="0 0 24 24" aria-hidden="true"><path d={D[i]} /></svg><span><strong>{t}</strong>{d}</span></div>)}</div></div>
      <div className="bj-baja"><div className="q-tabs" role="group" aria-label="Tu computador">{[['win', 'Windows'], ['mac', 'Mac']].map(([k, t]) => <button type="button" key={k} aria-pressed={os === k} className={os === k ? 'is-on' : ''} onClick={() => { setOs(k); setVa(false); }}>{t}</button>)}</div>
        {os === 'mac' && <><div className="q-tabs" role="group" aria-label="Procesador de tu Mac">{[['arm64', 'Chip de Apple'], ['x64', 'Intel']].map(([k, t]) => <button type="button" key={k} aria-pressed={chip === k} className={chip === k ? 'is-on' : ''} onClick={() => { setChip(k); setVa(false); }}>{t}</button>)}</div><small>Míralo en el menú Apple, «Acerca de esta Mac». M1 en adelante es chip de Apple.</small></>}
        {red ? <a className="l-btn is-main" href={a.url} download onClick={() => setVa(true)}><Ico n="baja" /><span>Bajar para {os === 'win' ? 'Windows' : 'Mac'}</span></a> : <Btn main n="baja" disabled>Necesitas internet para bajarla</Btn>}
        <small>{va ? 'Bajando. Sigue los pasos de abajo.' : `${a.mb} MB · versión ${VERSION} · ${os === 'win' ? 'Windows 10 u 11' : 'macOS 13 o más nuevo'}`}</small></div></div>
    <div className="bj-por"><h2>Antes de abrirla, {os === 'win' ? 'Windows' : 'tu Mac'} te va a preguntar</h2><p>Pasa con todo programa nuevo que aún no tiene firma. El permiso se da una sola vez. Dáselo solo si la bajaste desde aquí.</p></div>
    <div className="bj-pasos">{PASOS[os].map(([t, d, v], i) => <article key={t}><div className="bj-cuadro" aria-hidden="true">{v}</div><h3><i>{i + 1}</i>{t}</h3><p>{d}</p></article>)}</div>
    <p className="bj-nota"><svg className="l-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500h.01" /></svg><span><strong>{SALIDA[os][0]}</strong> {SALIDA[os][1]}</span></p>
  </section>;
}
