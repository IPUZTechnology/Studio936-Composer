// Los términos y la política de privacidad. Salen de lo que el estudio hace de verdad (este repositorio y studio936-composer-api).
// Si cambia qué se guarda, a quién se le manda o cuánto dura, se cambia aquí en el mismo pedido. {nombre}: un dato de datos.mjs.
// Un párrafo es un texto; una lista, { l: [...] }; una tabla, { t: [encabezado, ...filas] }.
export const TERMINOS = { id: 'terminos', n: 'Términos de uso', d: 'Las reglas para usar Studio 9:36: qué puedes esperar del estudio y qué espera el estudio de ti.', s: [
  { id: 'quienes', n: 'Quiénes somos', c: 'Este es el acuerdo entre tú y quien responde por el estudio.', p: [
    'Studio 9:36 es un estudio para componer, grabar, practicar y terminar canciones desde el navegador. Lo ofrece {nombre}, NIT {nit}, con dirección de notificaciones en {direccion}. Nos escribes a {correo} o nos llamas al {telefono}.',
    'Aceptas estos términos cuando marcas la casilla, al crear tu cuenta o la primera vez que entras después de que rigen. Guardamos la fecha y la versión que aceptaste. Si usas el estudio sin cuenta, también te aplican en lo que corresponda. El texto siempre está disponible en esta página y lo puedes imprimir o guardar.' ] },
  { id: 'cuenta', n: 'Tu cuenta', c: 'La cuenta es de un adulto, y la contraseña es solo tuya.', p: [
    'Para componer no necesitas cuenta. La necesitas para guardar en la nube, usar la inteligencia artificial, publicar en el Escenario, mandar canciones a revisión y comprar un plan.',
    'Para crear una cuenta debes ser mayor de 18 años. Un menor de edad usa el estudio con la cuenta que abre y cuida su mamá, su papá o quien lo represente, y esa persona responde por el uso.',
    'Da datos verdaderos, usa un correo tuyo y no compartas la contraseña. Si crees que alguien entró a tu cuenta, cambia la contraseña o escríbenos.' ] },
  { id: 'tuya', n: 'Tu música es tuya', c: 'No nos quedamos con ningún derecho sobre tus canciones, en ningún plan.', p: [
    'Lo que compones, escribes, cantas y grabas es tuyo o de quienes lo hicieron contigo. El estudio no es coautor, no cobra derechos de autor por lo que haces aquí y no usa tu música para entrenar inteligencia artificial.',
    'Solo nos das el permiso necesario para prestarte el servicio: guardar tus archivos, copiarlos para que no se pierdan, pasarlos de un equipo a otro, procesarlos cuando lo pides y mostrarlos a quien tú escojas. Ese permiso es gratis, no es exclusivo y termina cuando borras el contenido o cierras tu cuenta.',
    'Los instrumentos, ritmos y sonidos del estudio los puedes usar en tus canciones, también para venderlas. Lo que no puedes es sacarlos y repartirlos o venderlos sueltos, como una colección de sonidos. Algunos son de terceros y conservan su crédito y su licencia.' ] },
  { id: 'otros', n: 'Música de otras personas', c: 'Trae y publica solo lo que tienes permiso de usar.', p: [
    'Puedes traer audios, karaokes, videos y letras. Tú respondes por tener el permiso para usarlos. Ensayar en privado no te da permiso para publicar, vender o hacer una versión de la obra de otra persona.',
    'Si alguien canta, toca o escribe contigo, acuerden antes de publicar quién es autor de qué y cómo se reparten. El estudio guarda los créditos que escribas, pero no reemplaza ese acuerdo ni el registro de tu obra.',
    'Si ves en el Escenario una obra tuya publicada sin permiso, usa el botón de reportar o escribe a {correo}. Dinos cuál es la obra, el enlace y por qué es tuya. Revisamos cada aviso, podemos retirar la canción mientras tanto y le damos a quien la subió la oportunidad de responder.' ] },
  { id: 'uso', n: 'Lo que no se puede hacer', c: 'Nada ilegal, nada que dañe a otros ni al estudio.', p: [
    'Con el estudio no se puede:', { l: [
      'Publicar contenido que explote o sexualice a menores, amenace, incite a la violencia o viole la ley.',
      'Imitar la voz o la identidad de otra persona para engañar.',
      'Inflar reproducciones o aplausos, aquí o en las tiendas.',
      'Entrar a cuentas ajenas, saltarse los límites de un plan o sobrecargar el servicio a propósito.',
      'Revender el acceso al estudio sin un acuerdo escrito con nosotros.' ] },
    'Si pasa algo de esto, podemos retirar el contenido o suspender la cuenta. Te decimos el motivo y puedes responder, salvo que la ley nos obligue a callar o que haya un peligro inmediato.' ] },
  { id: 'ia', n: 'Inteligencia artificial', c: 'La IA propone y tú decides. Puede equivocarse.', p: [
    'Calíope, las melodías y los ritmos por pedido, la letra automática, separar canales y algunos másteres usan inteligencia artificial. Necesitan internet y dependen de tu plan y de que la función esté encendida.',
    'La IA se puede equivocar o proponer algo parecido a una obra que ya existe. Oye y revisa antes de publicar. Calíope no cambia tu canción sin tu sí, y lo que hace se puede deshacer.',
    'En muchos países la ley solo protege lo que crea una persona. Por eso, lo que haga la IA sin aporte tuyo puede no tener protección de derechos de autor. Al enviar una canción a revisión debes decir con verdad si usaste IA y en qué.' ] },
  { id: 'escenario', n: 'El Escenario', c: 'Tú escoges quién ve cada canción, y la puedes quitar cuando quieras.', p: [
    'Cada canción que subes puede ser solo para ti, para quien tenga el enlace o para todos. Las que son para todos pasan antes por una persona de nuestro equipo.',
    'Quien tenga un enlace lo puede compartir con otros. Si quitas la canción deja de estar en el Escenario, pero no podemos recoger las copias que alguien haya hecho por su cuenta.',
    'Nuestro equipo puede pedir cambios o no aprobar una canción, y te dice por qué. La aprobación no es una garantía de que la canción no viole derechos de otros.' ] },
  { id: 'tiendas', n: 'Tiendas y ganancias', c: 'Ves el reparto antes de aceptar, y el que aceptas no cambia para esa canción.', p: [
    'Si quieres, mandamos tu canción aprobada a las tiendas de música por medio de un distribuidor. Nos autorizas a entregarla y a cobrar en tu nombre lo que paguen. Sigues siendo el dueño.',
    'Antes de mandarla confirmas que tienes todos los derechos: la letra, la música, las voces, los músicos, los pedazos de otras obras y la portada. Si hay un menor de edad, también el permiso de quien lo representa.',
    'El porcentaje del estudio aparece en pantalla y lo aceptas canción por canción. Si después cambia, no toca las canciones que ya lo aceptaron. Se calcula sobre lo que el distribuidor nos entrega de verdad.',
    'En «Mis ganancias» ves lo que pagó cada tienda, la parte del estudio, la tuya y los pagos hechos. Te pagamos así: {pagos}. Las tiendas suelen pagar con meses de atraso. Te podemos pedir datos para el pago y descontar los impuestos que ordene la ley.',
    'Cada tienda decide si recibe una canción y cuándo la publica. No prometemos reproducciones ni ingresos. Si una tienda detecta reproducciones falsas o un reclamo de derechos, puede retener el dinero o retirar la canción.',
    'Puedes pedir que la retiremos cuando quieras. Las tiendas tardan en quitarla, y lo que se haya ganado hasta ese día te corresponde según el reparto.' ] },
  { id: 'planes', n: 'Planes, pagos y devoluciones', c: 'Sin permanencia. Tienes cinco días hábiles para arrepentirte.', p: [
    'Hay un plan gratis y planes pagados. Antes de pagar ves qué trae el plan, el precio total con impuestos, cada cuánto se cobra y si se renueva. El pago lo recibe nuestra plataforma de cobros; el estudio no ve ni guarda los datos de tu tarjeta.',
    'Los créditos de IA, los minutos de letra y las canciones para separar son para el mes y no se acumulan. Lo que ya pagaste no se reduce durante el tiempo que compraste.',
    'Puedes cancelar cuando quieras, sin multa. El plan sigue hasta el final del tiempo pagado y después tu cuenta pasa al plan gratis. Lo que ya está guardado no se borra por eso; si ocupa más espacio del que trae el plan gratis, no podrás subir más hasta liberar espacio.',
    'Derecho de retracto: si te arrepientes, escríbenos a {correo} dentro de los cinco días hábiles siguientes a la compra. Te devolvemos todo lo que pagaste, sin descuentos, en un máximo de quince días calendario, y el plan se cierra.',
    'Reversión del pago: si pagaste por internet y hubo fraude, no pediste la compra, no recibiste el servicio, o llegó defectuoso o distinto, puedes pedir que se reverse el pago. Avísanos a nosotros y a tu banco dentro de los cinco días hábiles siguientes a cuando lo supiste.',
    'Si cambiamos un precio, te avisamos antes y el nuevo vale desde tu siguiente compra o renovación.' ] },
  { id: 'guardar', n: 'Tus archivos y sus copias', c: 'Cuidamos lo que guardas, pero ten siempre una copia tuya.', p: [
    'Sin cuenta, tu música queda solo en el navegador de ese equipo. Si borras los datos del navegador o pierdes el equipo, se pierde. Con cuenta, tus canciones, grabaciones, karaokes, audios y el trabajo del Estudio suben solos a la nube. También los pedales guardados, los loops y los sonidos propios de la Caja de ritmos y del Sintetizador.',
    'Unas pocas cosas no suben: los archivos muy grandes que dejes solo en tu computador y algunos archivos terminados. «Mi nube» te muestra el espacio, lo que falta por subir y la papelera, que guarda 30 días lo que borras de ahí.',
    'El estudio no es tu único archivo. Descarga una copia de lo importante con «Exportar».' ] },
  { id: 'terceros', n: 'Servicios de otras empresas', c: 'YouTube, las radios y las tiendas tienen sus propias reglas.', p: [
    'Los videos de YouTube, las emisoras de radio y las tiendas de música son de otras empresas. Los ves u oyes bajo las condiciones de ellas, y pueden cambiar o dejar de funcionar sin que dependa de nosotros.' ] },
  { id: 'falla', n: 'Si algo falla', c: 'Respondemos por lo que nos toca, como manda la ley.', p: [
    'Trabajamos para que el estudio funcione bien y siempre, pero puede tener fallas, mantenimientos o interrupciones de internet. Si un servicio que pagaste no funciona como te lo ofrecimos, tienes derecho a que lo arreglemos o a que te devolvamos lo que corresponda.',
    'No respondemos por lo que no depende de nosotros: tu equipo, tu conexión, lo que decidan las tiendas o el uso que otros hagan de lo que compartes. Nada de lo que dice aquí quita los derechos que la ley te da como consumidor, ni nuestra responsabilidad cuando la tengamos.' ] },
  { id: 'cerrar', n: 'Cerrar tu cuenta', c: 'Te puedes ir cuando quieras y llevarte tu música.', p: [
    'Descarga primero lo que quieras conservar. Después entra a «Mi cuenta», en la Librería, y toca «Borrar mi cuenta». Te pedimos la contraseña y se borra enseguida, sin vuelta atrás. También lo puedes pedir a {correo} desde el correo de tu cuenta. La música que está en tus equipos no se toca.',
    'Si tienes canciones en las tiendas, primero se retiran, y te pagamos lo que tengas por cobrar. Si una tienda paga después algo que era tuyo, te buscamos en el correo que tenías para entregártelo.',
    'Borrar la cuenta termina tu plan, pero no cancela por sí solo un cobro automático: cancélalo primero. Lo que queda guardado, y por qué, está en la Política de privacidad.',
    'Si alguna vez cerramos el estudio, te avisamos con al menos 60 días para que descargues todo, y te devolvemos la parte de tu plan que no alcances a usar.' ] },
  { id: 'cambios', n: 'Cambios a estos términos', c: 'Te avisamos antes, y puedes decir que no.', p: [
    'Si cambiamos algo importante, te avisamos dentro del estudio o por correo con al menos 15 días y te mostramos qué cambió. Cuando rija, te pedimos el sí otra vez al entrar, y mientras lo piensas no sube nada nuevo a la nube. El cambio no afecta lo que ya pagaste ni el reparto que ya aceptaste. Si no estás de acuerdo, puedes cerrar tu cuenta y te devolvemos la parte del plan que no hayas usado.' ] },
  { id: 'reclamos', n: 'Reclamos y ley que aplica', c: 'Primero escríbenos. También puedes ir a la Superintendencia.', p: [
    'Escribe a {correo} y cuéntanos qué pasó. Te damos un número de radicado con fecha y hora, y una respuesta en máximo 15 días hábiles.',
    'Estos términos se rigen por la ley de Colombia. Si eres consumidor en otro país, conservas los derechos que tu ley no permite quitarte. La autoridad de protección al consumidor en Colombia es la Superintendencia de Industria y Comercio: [www.sic.gov.co](https://www.sic.gov.co).',
    'Estos términos rigen desde el {desde}.' ] }
] };

export const PRIVACIDAD = { id: 'privacidad', n: 'Política de privacidad', d: 'Qué datos tuyos usa Studio 9:36, para qué, con quién los comparte y cómo mandas tú sobre ellos.', s: [
  { id: 'responsable', n: 'Quién responde por tus datos', c: 'Una sola dirección para todo lo de tus datos.', p: [
    'El responsable es {nombre}, NIT {nit}, con dirección en {direccion}. Las consultas y los reclamos sobre datos personales los atiende la persona encargada de atención y datos en {correo} y en el teléfono {telefono}.',
    'Esta política sigue la Ley 1581 de 2012 de Colombia y sus decretos reglamentarios.' ] },
  { id: 'datos', n: 'Qué datos usamos y para qué', c: 'Lo necesario para que el estudio funcione. No vendemos datos ni ponemos publicidad.', p: [
    { t: [['Qué', 'Para qué'],
      ['Nombre, correo y contraseña. La contraseña se guarda transformada: nadie la puede leer', 'Abrir tu cuenta, reconocerte y ayudarte a recuperarla'],
      ['Sesiones: dirección de internet, navegador y hora en que entraste', 'Mantenerte adentro y cuidar tu cuenta'],
      ['Tus canciones, letras, grabaciones, karaokes, audios y proyectos', 'Guardarlos y que los abras en otro equipo'],
      ['Si preparas el registro de una canción: nombre de cada autor, qué hizo, su parte, si usaste IA, y el número y la fecha del registro. La cédula no la pedimos', 'Armar los papeles para la oficina de derecho de autor. Quedan con la canción'],
      ['Nombre artístico, foto, logo, integrantes y canal de YouTube, si los pones', 'Mostrar tu identidad en el estudio y en tu página'],
      ['Canciones que envías a revisión: autores, músicos, letra, si hay IA y si participa un menor', 'Oírlas, responderte y mandarlas a las tiendas si lo pides'],
      ['Uso de la IA: qué función, cuánto y cuándo. No guardamos lo que escribiste ni el audio', 'Contar tus créditos y controlar el gasto'],
      ['Lo que aceptaste: qué texto, qué versión y cuándo', 'Probar tu autorización, como pide la ley'],
      ['Plan y pagos: correo de quien paga, valor, fecha y recibo. Nunca la tarjeta', 'Activar tu plan y llevar las cuentas'],
      ['Ganancias: canciones, tiendas, reparto aceptado y pagos', 'Pagarte y mostrarte las cuentas'],
      ['Visitas al Escenario: un código del navegador y una huella de la dirección de internet, que no muestra la dirección', 'Contar aplausos y reproducciones y recibir reportes sin trampas'] ] },
    'Si más adelante queremos usar tus datos para algo distinto, te pedimos permiso otra vez.' ] },
  { id: 'voz', n: 'Tu voz', c: 'Es para tu canción. No la usamos para identificarte ni para imitarte.', p: [
    'El estudio usa el micrófono solo cuando tú grabas, mides tu equipo, le hablas a Calíope o activas una función que oye lo que tocas, y solo si el navegador te pidió permiso.',
    'Tu voz es un dato personal. La usamos para grabarla, limpiarla, afinarla, pasarla a notas o a texto y guardarla. No hacemos con ella una huella para reconocerte ni una copia artificial de tu voz. No estás obligado a grabarla: puedes componer con instrumentos, teclado o archivos.' ] },
  { id: 'equipo', n: 'Lo que queda en tu equipo y lo que sube', c: 'Sin cuenta, tu música no sube. Con cuenta, sube sola.', p: [
    'Sin cuenta, lo que haces queda en el navegador de tu equipo.',
    'Cuando entras con tu cuenta, suben solos a tu nube privada tus canciones, las grabaciones de los canales, los karaokes, los audios, los álbumes, las portadas, los enlaces guardados, los pedales guardados, los loops, los sonidos propios de la Caja de ritmos y del Sintetizador, y el trabajo del Estudio. También sube lo que ya estaba en ese equipo antes de entrar. Si no quieres que algo suba, no entres con tu cuenta en ese equipo.',
    'Tu nube es privada: ninguna otra cuenta la ve. Quienes administran el servidor podrían técnicamente llegar a los archivos, pero solo lo hacen si nos pides ayuda, para arreglar una falla o si una autoridad lo ordena conforme a la ley.' ] },
  { id: 'ia', n: 'Cuando usas inteligencia artificial', c: 'Sale solo lo que hace falta, y solo cuando tú la usas.', p: [
    { l: [
      'Calíope: recibe lo que le escribes y un resumen de la canción abierta: título, acordes, notas, letra, canales y medidas de sonido. No recibe tus grabaciones, tu nombre ni tu correo, salvo que tú los escribas.',
      'Hablarle a Calíope y la letra automática: el audio se convierte en texto y no se guarda.',
      'Melodías y ritmos por pedido: recibe tu pedido y los datos musicales que hacen falta.',
      'Separar canales y el máster profesional: recibe el audio de la canción, sin tu nombre ni el título. Antes de separar te pedimos permiso cada vez, y al terminar pedimos borrar esa copia.' ] },
    'Nosotros no entrenamos inteligencia artificial con tu música, tu voz ni tus letras. Si pones tu propia clave de Gemini, esa clave queda en tu navegador y lo que pidas va directo a Google, con sus reglas.' ] },
  { id: 'quienes', n: 'Con quién trabajamos', c: 'Empresas que nos ayudan a prestar el servicio. Cada una recibe solo lo suyo.', p: [
    { t: [['Empresa', 'Qué hace y qué recibe'],
      ['Cloudflare (Estados Unidos)', 'Guarda las cuentas, la música y los archivos. Pasa la voz a texto y le da voz a Calíope'],
      ['GitHub (Estados Unidos)', 'Entrega la página y algunos sonidos. Ve tu dirección de internet, como cualquier página que abres'],
      ['Anthropic (Estados Unidos)', 'Piensa las respuestas de Calíope y crea melodías y ritmos. Recibe el pedido y lo borra, por regla general, en 30 días'],
      ['OpenAI (Estados Unidos)', 'Respaldo para melodías y ritmos. Recibe el pedido y lo puede conservar hasta 30 días para prevenir abusos'],
      ['Music AI, de Moises (Estados Unidos)', 'Separa canales. Recibe el audio sin tu nombre'],
      ['RoEx (Reino Unido)', 'Hace el máster profesional. Recibe la mezcla sin tu nombre'],
      ['Resend (Estados Unidos)', 'Manda los códigos de la cuenta. Recibe tu correo'],
      ['Convertalk Autopilot', 'Cobra los planes. Recibe tus datos de compra y nos avisa que pagaste'],
      ['Too Lost (Estados Unidos)', 'Lleva tu canción a las tiendas si lo pides. Recibe el audio, la portada, la letra y los nombres del artista y los autores'],
      ['Google y YouTube (Estados Unidos)', 'Entregan un tipo de letra y los videos. Ven tu dirección de internet y, con los videos, usan sus propias reglas'],
      ['Radio Browser y las emisoras (varios países)', 'Buscan y transmiten radio. Ven tu dirección de internet y lo que buscas'] ] },
    'Algunos de estos servicios solo se usan cuando la función está encendida y tú la pides. También entregamos datos si una autoridad competente lo ordena conforme a la ley. No vendemos ni alquilamos tus datos.' ] },
  { id: 'publico', n: 'Lo que otros pueden ver', c: 'Solo lo que tú publicas.', p: [
    'En el Escenario se ven tu nombre artístico, tu frase, el estilo de tu nombre, tu canal y las canciones que escojas mostrar, con su historia, letra, portada y autores. Tu correo, tu foto, tu logo y los integrantes de la banda no se muestran.',
    'Nuestro equipo ve tu nombre, tu correo, tu plan, cuánto usas la IA, tus pagos y las canciones que envías a revisión.' ] },
  { id: 'fuera', n: 'Datos fuera de Colombia', c: 'Parte de tus datos se guarda o procesa en otros países.', p: [
    'Las empresas de la lista están sobre todo en Estados Unidos y en el Reino Unido, países que la Superintendencia de Industria y Comercio reconoce con un nivel adecuado de protección. Cuando trabajan por encargo nuestro, lo hacen bajo condiciones que protegen tus datos. Al aceptar esta política autorizas ese envío para las finalidades que explicamos aquí.' ] },
  { id: 'menores', n: 'Menores de edad', c: 'Las cuentas las abre un adulto.', p: [
    'No abrimos cuentas a menores de 18 años. Si un menor canta o compone, su mamá, su papá o quien lo represente abre la cuenta, autoriza el uso de sus datos después de oír su opinión, y nos puede pedir borrarlos en cualquier momento. Siempre se respeta el interés superior del menor.',
    'Si supiste que un menor abrió una cuenta sin permiso, escríbenos a {correo} y la cerramos.' ] },
  { id: 'tiempo', n: 'Cuánto tiempo los guardamos', c: 'Mientras tengas la cuenta. Lo que borras, se borra.', p: [
    { t: [['Qué', 'Hasta cuándo'],
      ['Tu cuenta y tu música', 'Mientras tengas la cuenta o hasta que la borres'],
      ['Una composición que borras', 'Sale de la nube en la siguiente conexión. Sus grabaciones, cuando ninguna otra canción las usa, pasan 30 días en la papelera de «Mi nube» y se borran'],
      ['Karaokes, audios y trabajo del Estudio que borras', '30 días en la papelera de «Mi nube». También la puedes vaciar antes'],
      ['Audio que se pasa a texto', 'No lo guardamos'],
      ['Máster profesional', 'Lo puedes bajar durante 30 días. Después se borra cuando pides otra muestra o cierras la cuenta'],
      ['Canciones del Escenario y de revisión', 'Hasta que las quites. Las que están en las tiendas, hasta que se retiren'],
      ['Pagos, ganancias y reparto aceptado', 'El tiempo que ordenen las normas de contabilidad y de impuestos'],
      ['La constancia de lo que aceptaste: versión y fecha', 'Mientras tengas la cuenta y, después, el tiempo en que pueda haber un reclamo'] ] },
    'Cuando borras tu cuenta, tus datos y tu música se borran enseguida de nuestros servidores. Quedan los pagos, las ganancias, el reparto aceptado, la constancia de lo que aceptaste y una huella de tu correo que no muestra cuál es. Lo que costó tu uso de la IA queda sin tu nombre.',
    'Solo si alguna canción tuya estuvo en las tiendas guardamos además tu nombre y tu correo, porque las tiendas pagan con meses de atraso y ese dinero es tuyo.' ] },
  { id: 'derechos', n: 'Tus derechos', c: 'Los datos son tuyos y puedes cambiar de opinión.', p: [
    'Puedes, gratis:', { l: [
      'Conocer, actualizar y corregir tus datos.',
      'Pedir prueba de la autorización que nos diste.',
      'Saber cómo los hemos usado.',
      'Pedir que los borremos o quitarnos el permiso, salvo lo que la ley o un contrato vigente nos obligue a conservar.',
      'Quejarte ante la Superintendencia de Industria y Comercio, después de habernos hecho la consulta o el reclamo: [www.sic.gov.co](https://www.sic.gov.co).' ] } ] },
  { id: 'como', n: 'Cómo usar tus derechos', c: 'Un correo basta. Te respondemos en los plazos de la ley.', p: [
    'Para borrar todo, usa «Borrar mi cuenta» en la ventana «Mi cuenta». La fecha en que aceptaste también sale ahí. Para lo demás, escribe a {correo} desde el correo de tu cuenta. Dinos qué necesitas y, si es un reclamo, qué pasó. Si escribe otra persona por ti, debe mostrar que la autorizaste.',
    { l: [
      'Consultas: respondemos en máximo 10 días hábiles. Si no alcanzamos, te decimos por qué y respondemos en máximo 5 días hábiles más.',
      'Reclamos, para corregir, borrar o quitar el permiso: respondemos en máximo 15 días hábiles. Si no alcanzamos, te decimos por qué y respondemos en máximo 8 días hábiles más.',
      'Si a tu reclamo le falta algo, te lo pedimos dentro de los 5 días siguientes. Si en dos meses no lo completas, entendemos que lo dejaste.' ] } ] },
  { id: 'seguridad', n: 'Cómo los cuidamos', c: 'Conexión cifrada, contraseñas protegidas y accesos limitados.', p: [
    'Todo viaja cifrado. La contraseña se guarda protegida, hay límites contra quien intente adivinarla, y solo el equipo autorizado entra a la administración. Ningún sistema es perfecto: si pasa algo que ponga en riesgo tus datos, avisamos a la autoridad y te avisamos a ti.' ] },
  { id: 'galletas', n: 'Cookies y memoria del navegador', c: 'Solo las que hacen funcionar el estudio. No te seguimos por internet.', p: [
    'Usamos una cookie para que tu sesión siga abierta. En la memoria del navegador quedan tu música, tus ajustes y los archivos para trabajar sin internet. No usamos cookies de publicidad ni herramientas que midan tu comportamiento. Los videos de YouTube pueden poner las suyas.' ] },
  { id: 'cambios', n: 'Cambios y vigencia', c: 'Si cambia algo importante, te avisamos antes.', p: [
    'Si cambiamos para qué usamos tus datos o quién responde por ellos, te avisamos antes y te pedimos permiso de nuevo cuando la ley lo exija.',
    'Esta política rige desde el {desde}. Las bases de datos se conservan mientras el estudio preste el servicio y por el tiempo que explicamos arriba.' ] }
] };
export const TEXTOS = [TERMINOS, PRIVACIDAD];
