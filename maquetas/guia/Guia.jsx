// La propuesta de la guía de usuario: barra de temas, buscador, tarjetas con capturas reales y cada paso señalado sobre la pantalla.
import { createRoot } from 'react-dom/client';
import { useState, useRef, useEffect } from 'react';
const D = { ico: { x: 'M6 6l12 12M18 6L6 18', lupa: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', flecha: 'M5 12h14M13 6l6 6-6 6', abajo: 'M6 9l6 6 6-6', casa: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', crea: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', toca: 'M7 4l13 8-13 8z', termina: 'M12 3v12M7 8l5-5 5 5M4 15v5h16v-5', conecta: 'M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v3', duda: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1.200-1 2M12 18h.01' } };
const Ico = ({ n }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d={D.ico[n]} /></svg>;
const TEMAS = [
  ['empieza', 'Empieza aquí', 'casa', [['estudio', 'Conoce el estudio', 'Qué hace cada botón de arriba.', 'componer'], ['primera', 'Tu primera canción', 'De una idea cantada a una canción guardada.', 'cantalo']]],
  ['crea', 'Crea', 'crea', [['cantalo', 'Cántalo', 'Canta una melodía y escúchala con otro instrumento.', 'cantalo'], ['componer', 'Componer con canales', 'Acordes, letra e instrumentos, uno debajo del otro.', 'componer'], ['bateria', 'Batería', 'Ritmos listos, bateristas reales o hazla con la boca.', 'bateria'], ['caja', 'Caja de ritmos', 'Dieciséis pads con cajas de los 70, los 80 y de hoy.', 'caja'], ['looper', 'Looper', 'Graba una vuelta, súmale otra y arma la canción.', 'looper'], ['voz', 'Graba y afina tu voz', 'Canta con la letra al frente y corrige nota por nota.', 'afinar']]],
  ['toca', 'Toca', 'toca', [['practica', 'Practicar con la banda', 'Tu instrumento, la letra y una banda que te sigue.', 'practica'], ['karaoke', 'Karaoke', 'Sube un audio, sepáralo por canales y canta.', 'karaoke'], ['consola', 'Consola DJ', 'Mezcla dos canciones y toca en vivo.', 'consola']]],
  ['termina', 'Termina y muestra', 'termina', [['libreria', 'Librería', 'Dónde quedan tus canciones, audios y álbumes.', 'libreria'], ['producir', 'Producir', 'Acomoda cada instrumento y saca el máster.', 'producir'], ['publicar', 'Enviar a revisión', 'Lo que pide una canción antes de salir.', 'publicar'], ['escenario', 'Escenario', 'Tu página para que otros te oigan.', 'escenario']]],
  ['conecta', 'Conecta tus equipos', 'conecta', [['flow', 'Micrófono, teclado y FLOW 8', 'Qué cable va en qué puerto.', 'estudio'], ['ipad', 'Usarlo en el iPad', 'Pon el ícono en el inicio y trabaja sin internet.', 'voz']]],
];
const TODOS = TEMAS.flatMap(([g, t, , l]) => l.map(([id, n, d, img]) => ({ id, n, d, img, g: t, k: g })));
const DUDAS = ['No suena nada', '¿Dónde quedó mi canción?', 'El micrófono no aparece', 'Cambiar de tono una canción', 'Traer un audio de GarageBand', 'Repetir solo unos compases'];
// Dónde va cada paso sobre la captura, en % de la pantalla: x, y, ancho, alto.
const PASOS = [
  ['Escoge tu instrumento', 'Toca el nombre y se abre la ventana con todos. La pantalla cambia sola: teclas para el piano, diapasón para la guitarra.', [27.1, 16.4, 10.200, 4.200]],
  ['Di si acompañas o eres el líder', '«Acompaño» te muestra los acordes. «Soy el líder» te muestra la melodía, nota por nota.', [37.6, 16.4, 11, 4.200]],
  ['Ponle un estilo a la banda', 'La misma canción en funk, bolero, salsa o jazz. La banda cambia de instrumentos.', [48.700, 16.4, 9.700, 4.200]],
  ['Escoge qué parte tocar', 'Toca un coro o un verso para quedarte ahí. «Toda la canción» vuelve a tocarla entera.', [28.300, 22.900, 66.800, 5.400]],
  ['Dale play y sigue las notas', 'Lo que suena está encendido. En amarillo sale lo que viene.', [4.900, 44.500, 90.300, 54.200]],
];
function Barra({ ver, ir }) {
  const [abierto, set] = useState(ver === 'inicio' ? {} : { [TODOS.find((t) => t.id === ver).k]: true }); 
  return <nav className="barra" aria-label="Temas de la guía">
    <button className={'tema is-inicio' + (ver === 'inicio' ? ' is-on' : '')} onClick={() => ir('inicio')}><Ico n="casa" /><span>Inicio de la guía</span></button>
    {TEMAS.map(([g, t, i, l]) => { const on = abierto[g] ?? ver === 'inicio'; return <div className="grupo" key={g}>
      <button className="tema" aria-expanded={on} onClick={() => set({ ...abierto, [g]: !on })}><Ico n={g === 'empieza' ? 'flecha' : i} /><span>{t}</span><Ico n="abajo" /></button>
      {on && <div className="hijos">{l.map(([id, n]) => <button key={id} className={ver === id ? 'is-on' : ''} aria-current={ver === id ? 'page' : undefined} onClick={() => ir(id)}>{n}</button>)}</div>}</div>; })}
  </nav>;
}
const Tarjeta = ({ t, ir }) => <button className="tarjeta" onClick={() => ir(t.id)}><img src={'img/' + t.img + '.jpg'} alt="" className={t.img === 'estudio' ? 'is-consola' : ''} /><span><b>{t.n}</b><small>{t.d}</small></span></button>;
const Inicio = ({ ir }) => <>
  <section className="portada"><img src="img/estudio.jpg" alt="" /><div><h1>¿Qué quieres hacer hoy?</h1><p>Cada tema te muestra la pantalla real y te señala dónde tocar.</p><button className="go" onClick={() => ir('primera')}>Hacer mi primera canción<Ico n="flecha" /></button></div></section>
  {TEMAS.slice(1).map(([g, t, , l]) => <section className="bloque" key={g}><h2>{t}</h2><div className={'tarjetas n' + l.length}>{l.map(([id, n, d, img]) => <Tarjeta key={id} t={{ id, n, d, img }} ir={ir} />)}</div></section>)}
  <section className="bloque"><h2>Respuestas rápidas</h2><div className="dudas">{DUDAS.map((d) => <button key={d}>{d}<Ico n="flecha" /></button>)}</div></section>
</>;
function Tema({ t, ir }) {
  const [paso, set] = useState(0), i = TODOS.findIndex((x) => x.id === t.id), sig = TODOS[i + 1], real = t.id === 'practica', [x, y, w, h] = PASOS[paso][2];
  return <article>
    <header className="titulo"><div><p className="ruta">{t.g}</p><h1>{t.n}</h1><p>{t.d}</p></div><button className="go">Abrir la práctica<Ico n="flecha" /></button></header>
    <div className="paso-a-paso">
      <figure><img src={'img/' + t.img + '.jpg'} alt={'La pantalla de ' + t.n} />{real && <><i className="luz" style={{ left: x + '%', top: y + '%', width: w + '%', height: h + '%' }}><b>{paso + 1}</b></i></>}</figure>
      <ol>{PASOS.map(([n, d], k) => <li key={n}><button aria-pressed={k === paso} onClick={() => set(k)}><b>{k + 1}</b><span><strong>{n}</strong>{k === paso && <small>{d}</small>}</span></button></li>)}</ol>
    </div>
    <div className="abajo">
      <section><h2>Para estudiar una parte difícil</h2><p>Abre «Compases», marca dónde empieza y dónde termina, y baja la velocidad a 75 % o 50 %. Con play se repite solo ese pedazo, en el mismo tono.</p></section>
      <section><h2>Si la banda tapa tu instrumento</h2><p>En «Oír» apaga lo que no necesites. Lo que apagas aquí no cambia la canción guardada.</p></section>
      {sig && <button className="sigue" onClick={() => ir(sig.id)}><img src={'img/' + sig.img + '.jpg'} alt="" /><span><small>Sigue con</small><b>{sig.n}</b></span><Ico n="flecha" /></button>}
    </div>
  </article>;
}
function Guia() {
  const [ver, set] = useState(location.hash.slice(1) || 'inicio'), [q, busca] = useState(''), main = useRef(null), ir = (v) => { set(v); busca(''); }; useEffect(() => { main.current.scrollTop = 0; }, [ver, q]);
  const plano = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), hay = q.trim() ? TODOS.filter((t) => plano(t.n + ' ' + t.d + ' ' + t.g).includes(plano(q.trim()))) : null, t = TODOS.find((x) => x.id === ver);
  return <div className="guia" role="dialog" aria-label="Guía de Studio 9:36">
    <header className="arriba"><button className="marca" onClick={() => ir('inicio')}><img src="img/logo.png" alt="Studio 9:36" /><span>Guía</span></button><label className="buscar"><Ico n="lupa" /><input value={q} onChange={(e) => busca(e.target.value)} placeholder="Busca: grabar, tono, FLOW 8…" aria-label="Buscar en la guía" /></label><button className="cerrar">Volver al estudio<Ico n="x" /></button></header>
    <div className="cuerpo"><Barra key={ver} ver={ver} ir={ir} /><main ref={main}>{hay ? <section className="bloque"><h2>{hay.length ? 'Encontré ' + hay.length : 'No encontré ese tema. Prueba con otra palabra.'}</h2><div className="tarjetas n3">{hay.map((x) => <Tarjeta key={x.id} t={x} ir={ir} />)}</div></section> : t ? <Tema key={t.id} t={t} ir={ir} /> : <Inicio ir={ir} />}</main></div>
  </div>;
}
createRoot(document.getElementById('raiz')).render(<Guia />);
