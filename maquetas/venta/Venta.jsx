// La página de venta de Studio 9:36 (aprobada por el Owner, 30 dic 2026). Se sube a Páginas Web de Autopilot como .zip:
// sh armar.sh <carpeta>. Páginas Web no acepta guiones ni <dl>: todo es HTML y CSS, y los precios del año van escritos.
const ESTUDIO = 'https://ipuztechnology.github.io/Studio936-Composer/';
const Go = ({ children, line, href = ESTUDIO }) => <a href={href} className={'go' + (line ? ' is-line' : '')}>{children}</a>;
const Si = () => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>;
const Foto = ({ f, alt, ya }) => <img src={'img/' + f + '.jpg'} alt={alt} width="1864" height="984" loading={ya ? 'eager' : 'lazy'} />;
const PASOS = [
  ['Canta', 'La melodía que tienes en la cabeza sale con un saxo, una guitarra o un piano, afinada y escrita en partitura. La letra también queda.', 'canta', 'La pantalla de Cántalo lista para grabar la voz'],
  ['Arma la banda', 'Escoge el estilo y la banda te sigue con tus acordes. Toca la batería con la boca, con el teclado o escoge entre cientos de ritmos de bateristas reales.', 'bateria', 'La batería del estudio con sus ritmos listos'],
  ['Suena como un disco', 'Afina y limpia tu voz, pon cada instrumento en su lugar de la sala y saca el máster listo para las tiendas.', 'mezcla', 'La sala de producción con cada instrumento ubicado'],
];
const VIVO = [['consola', 'Consola DJ', 'Mezcla tus canciones con la banda del estudio tocando en vivo, a tiempo y en la misma clave.', 'La Consola DJ con dos platos y la letra en vivo'], ['looper', 'Looper', 'Graba una vuelta, súmale otra y conviértela en canción sin salir de ahí.', 'El Looper con una pista por instrumento'], ['practica', 'Práctica y karaoke', 'La letra, los acordes y dónde poner los dedos, en guitarra, piano, bajo y más.', 'La práctica con la letra, los acordes y el piano']];
const PLANES = [
  ['Gratis', 'Para componer y practicar', '0', 'para siempre', 'Sin tarjeta', 'Empezar gratis', ['El estudio completo: canales, banda e instrumentos', 'Práctica, karaoke, Looper y Consola DJ', 'Tus composiciones guardadas en la nube']],
  ['Músico', 'Para quien compone cada semana', '12', 'al mes', 'O US$9,60 al mes pagando el año', 'Escoger Músico', ['Todo lo del plan Gratis', 'Melodías y baterías con IA: 300 créditos al mes', 'Letra automática: 120 minutos al mes']],
  ['Pro', 'Para grabar y producir en serio', '24', 'al mes', 'O US$19,20 al mes pagando el año', 'Escoger Pro', ['Todo lo del plan Músico', 'IA con 1.000 créditos al mes', 'Letra automática: 600 minutos al mes', <>Separar una canción en canales <em>Muy pronto</em></>]],
];
const DUDAS = [['¿Tengo que instalar algo?', 'No. Se abre en el navegador del computador o del iPad.'], ['¿De quién son mis canciones?', 'Tuyas. Lo que compones y grabas es tuyo, también en el plan Gratis.'], ['¿Necesito saber música?', 'No. Puedes empezar cantando. Si ya tocas, tienes partitura, tablatura y acordes de jazz.'], ['¿Puedo conectar mis instrumentos?', 'Sí. Micrófono, guitarra, teclado MIDI y pedales, directo o por tu consola.'], ['¿Cómo se renueva?', 'Te avisamos antes de que se venza y renuevas con un clic. No se cobra solo.'], ['¿Qué pasa si no renuevo?', 'Vuelves al plan Gratis y tus canciones siguen ahí.']];

export const Venta = () => <main className="s936">
  <section className="hero"><nav><img src="img/logo.png" alt="Studio 9:36" width="894" height="602" /><div className="men"><a href="#como">Cómo funciona</a><a href="#vivo">En vivo</a><a href="#planes">Planes</a></div><div className="ent"><a href={ESTUDIO}>Entrar</a><Go line>Empezar gratis</Go></div></nav>
    <div className="lema"><h1>Cántala.<br />El estudio hace el resto.</h1><p>Compón, graba y toca en vivo desde el navegador. Empieza con tu voz y sal con la canción completa.</p><div className="bot"><Go>Empezar gratis</Go><Go line href="#como">Ver cómo funciona</Go></div></div></section>
  <section className="como" id="como"><h2>De una idea en la ducha a una canción terminada</h2>{PASOS.map(([t, d, f, a], i) => <div className={'paso' + (i % 2 ? ' is-par' : '')} key={t}><div className="txt"><h3>{t}</h3><p>{d}</p></div><Foto f={f} alt={a} /></div>)}</section>
  <section className="vivo" id="vivo"><div className="cab"><h2>Y cuando esté lista, tócala</h2><p>Para ensayar en la casa o para salir al escenario.</p></div>
    <figure className="gran"><Foto f={VIVO[0][0]} alt={VIVO[0][3]} /><figcaption><h3>{VIVO[0][1]}</h3><p>{VIVO[0][2]}</p></figcaption></figure><div className="dos">{VIVO.slice(1).map(([f, t, d, a]) => <figure key={f}><Foto f={f} alt={a} /><figcaption><h3>{t}</h3><p>{d}</p></figcaption></figure>)}</div></section>
  <section className="planes" id="planes"><h2>Empieza gratis.<br />Sube cuando la canción lo pida.</h2>
    <div className="tres">{PLANES.map(([n, d, p, c, a, b, l], i) => <article key={n} className={'plan' + (i === 1 ? ' is-top' : '')}><header><h3>{n}</h3><p>{d}</p></header><div className="val"><p className="pre"><b>US${p}</b><span>{c}</span></p><p className="ano">{a}</p></div><Go line={i !== 1} href={i ? '#planes' : ESTUDIO}>{b}</Go><ul>{l.map((x, k) => <li key={k}><Si /><span>{x}</span></li>)}</ul></article>)}</div>
    <p className="pago">Pagas con tarjeta, PSE o Nequi. Tu plan se activa apenas entra el pago.</p></section>
  <section className="dudas"><h2>Lo que todos preguntan</h2><div className="lis">{DUDAS.map(([q, a]) => <div className="dud" key={q}><h3>{q}</h3><p>{a}</p></div>)}</div></section>
  <section className="cierre"><h2>Tu próxima canción ya está en tu cabeza.</h2><Go>Empezar gratis</Go></section>
  <footer><img src="img/logo.png" alt="Studio 9:36" width="894" height="602" /><a href={ESTUDIO}>Abrir el estudio</a></footer>
</main>;
