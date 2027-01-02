# BITÁCORA — Studio 936 Composer
## Rumbo a lanzamiento (meta: 3 meses)

**Última actualización:** 31 diciembre 2026. Una sesión nueva empieza por `CLAUDE.md` y sigue con «Traspaso para otra cuenta», aquí abajo. Lo vigente es «Lo que sigue», aquí abajo, y las secciones de diciembre 2026; el plan de septiembre que viene después es historia.

## Traspaso para otra cuenta (31 dic 2026)

Para seguir desde otra cuenta de Claude hay que darle acceso a dos repositorios: `Studio936-Composer` y `studio936-composer-api`. Con leer `CLAUDE.md` y esta sección se puede arrancar.

**Dónde estamos.** Lo publicado está en `refactor/js-modules`; cada sección dice si la suya ya salió. En el servidor, `main` está publicada y la rama `claude/planes` tiene, sin terminar, la activación de planes al pagar: el Owner dijo que se retoma cuando se vaya a vender.

**En camino, en este orden**
1. **Instrumentos de «Letra y melodía»** (pedido del Owner, 31 dic): publicado (31 dic); falta su oído. Sección «Con qué suena la melodía».
2. **«Empezar una canción»**: publicada (1 ene 2027, con el sí del Owner), con la guía al día. Falta su oído, sobre todo salsa, cumbia y bolero. Está en su sección.
3. **Tiple**: construido con cuerdas de acero nuestras (golpe y solista), publicado el 1 ene 2027. Sección «El tiple, en el estudio». Falta uno grabado de verdad: «Tiple: qué falta».

## Todo el estudio, probado junto (1 ene 2027)
Pedido de Rafael: que todo quede bien hecho. Se recorrió lo publicado como un cliente nuevo, sin cuenta, del video de entrada a «Enviar a revisión», en portátil (1366), iPad acostado y parado, y celular. Todo abre sin errores. Se corrigieron siete detalles de pantalla; el sonido no se tocó:
- **Encabezado en iPad acostado:** el tempo se salía del borde.
- **Practicar en iPad acostado:** el botón de ajustes tapaba el logo.
- **Mi voz en portátil:** la barra se montaba. Ahora baja a dos filas.
- **Cántalo:** los nombres largos de los instrumentos se pisaban.
- **Caja de ritmos en portátil:** las perillas tapaban «Repetir solo»; el nombre va al lado de cada una. En iPad, los botones del lado ya no se salen.
- **Librería en celular:** «Empezar una canción» tapaba «Volver».
- **Cabina:** con más de cuatro músicos los nombres se montaban, y en celular las partes salían cortadas.
- **Prueba nueva:** `pruebas/pantalla/recorrido.pantalla.js` hace ese recorrido en los cuatro tamaños y avisa si algo se sale, se corta o se monta. Correrla antes de publicar cualquier pantalla. En Safari: `QUE=detalles node pruebas/pantalla/safari.js`.
- **Clases de la Librería:** todas las áreas comparten una sola hoja de estilo; cada área nueva usa su propio prefijo. Negocio y Mi nube chocaron por usar los dos `n-`.
- **`node_modules` fuera de git:** estaban subidas las carpetas de instalación de tres aplicaciones (291 archivos que la página no usa). Se sacaron, y `.gitignore` ya las deja por fuera en todas.
- Sin probar: iPad y celular de verdad, y micrófono real.

## La banda que no sonaba (1 ene 2027, publicada con el sí del Owner)
Rafael empezó con un ritmo, cantó con Cántalo y la banda no sonó; el silencio de los canales a veces no hacía nada. En su captura la Voz estaba en solo 🎧.
- **Causa:** el solo de un canal calla a todos los demás, también a la banda, y nada lo decía. Además, silenciar un canal en solo no hacía nada, y el solo se guardaba con la canción.
- **Silencio y solo, iguales en todos los canales:** la bocina dice si el canal se oye o no, por lo que sea, y tocarla siempre hace lo contrario. Callado por el solo de otro, sale en amarillo y punteado. Un solo código (`mixButtons`) para Chart, melodía y canales.
- **El solo no se guarda** (`getMix` y `setMix` lo quitan): una canción siempre abre con todo sonando.
- **La Orquesta** dice por qué no suena la banda, con un botón «Oír la banda». Dejó de ser una columna de arriba abajo: es una tarjeta abajo a la derecha, una línea por músico; en celular, desde abajo.
- **Prueba:** `pruebas/pantalla/banda-suena.pantalla.js` mide el sonido que sale, no solo los botones.
- Sin probar: el oído de Rafael, su computador y un iPad de verdad.

## Tres detalles más de pantalla (1 ene 2027, en borrador)
- **Practicar:** con un instrumento de nombre largo, como «Guitarra española», los ajustes tapaban el nombre del artista en pantallas de 1230 a 1440. Ahora la fila nunca pasa a la izquierda de su columna.
- **Cabina:** los puestos vacíos («Invitar un bajo») quedaban debajo de un músico. Ahora cada puesto busca lugar según lo que mide la sala. Si no caben los tres, se esconde el último hasta que se mueva un músico.
- **Librería en portátil bajito:** la barra cabe completa, con la tarjeta de la cuenta entera.
- `recorrido.pantalla.js` ahora vigila los tres.
- **La voz en el segundo equipo:** sale idéntica, muestra por muestra. La diferencia de 0,02 dB era de la prueba `nube-estudio`: en un equipo ocupado medía antes de que la voz terminara de limpiarse. Ahora espera más.

## Un instrumento en su propio canal, con su papel (1 ene 2027, publicado con el sí de Rafael)
Pedido de Rafael: en los canales no podía agregar un tiple, y al escoger un instrumento no se entendía si era el que acompaña, la voz principal o la segunda. Lo quiere para componer: poner un solo donde la canción lo pida.
- **Por qué se perdía:** el «+» solo ofrecía canales para grabar. Nada que tocara el estudio, y sin tiple.
- **En los canales:** «+», «Agregar instrumento». Se escoge cualquiera del estudio, qué va a tocar y dónde entra. Cada parte puede tener otro papel o quedar callada, y se apagan compases sueltos. Tiene volumen, silencio, solo, pedales y deshacer, como los demás.
- **Los papeles:** «Acordes», «Melodía», «Segunda voz» y «Mis notas», que se tocan en el teclado de siempre, o en el mástil si es un tiple (`js/teclado-guia.js`), y quedan en su canal, no en la melodía. También se puede partir de la melodía o de la segunda voz y cambiarlas.
- **En Practicar:** los mismos tres papeles en lugar de «Acompaño» y «Soy el líder». En «Segunda voz» la guía lleva la melodía. Sin melodía escrita, lo explica y ofrece tocarla, cantarla o escribirla.
- **La segunda voz** (`js/papeles.js`): una tercera por debajo, en la escala de la canción; en las notas largas y en los golpes busca una nota del acorde, así que a veces es cuarta o sexta. No usa inteligencia artificial.
- **El diseño** (pedido de Rafael: «más diseño bonito ahí, porque hay decisiones que tomar»): pasos numerados. Cada papel es una tarjeta con su color, el dibujo de las notas de verdad de la canción y un ▶ que lo toca con ese instrumento. Las partes son la canción de izquierda a derecha, con sus colores y lo que suena adentro. Para «Mis notas» se escoge por dónde entran: pantalla o mástil, teclado MIDI, o cantando o por cable. «Qué toca» tiene la misma cara, y los canales usan los mismos colores. Todo en `escoger/src/papel.jsx`; los datos, en `look` y `taste` de `js/papeles.js`.
- **Dónde se guarda:** la ficha de cada uno (`musico`, `musico2`…) va en la mezcla (`canales.mix`) y sus notas, con las de la melodía, en la llave `parte~canal`. Viaja con la canción, y al mover o duplicar una parte se va con ella.
- **Sale en todo:** en la canción, en cada canal por separado, en el MIDI y en la cabina del Estudio como un canal más. Donde la persona graba en ese canal se oye su grabación y el estudio calla.
- **Cuenta con `js/compas.js`:** sirve igual en bambuco y pasillo.
- **Pruebas:** `pruebas/papeles.prueba.js`, `pruebas/pantalla/papeles.pantalla.js` y `papeles-practica.pantalla.js`.
- Sin probar: el oído de Rafael, un teclado MIDI de verdad y un iPad de verdad. El violín, el saxo y los demás de una sola nota, en «Acordes», sostienen una nota por acorde.

## Lo que sigue (30 dic 2026)

**Esperan el sí del Owner**
- **El icono del iPad en blanco** (1 ene): arreglado y publicado con su sí. Falta que el Owner lo abra en su iPad. Sección «El icono en blanco».
- **Registrar la canción** (pedido del Owner, 1 ene): publicada el 1 ene para Colombia. Faltan los otros países, el abogado y el oído del Owner en el MP3. Sección «Registrar la canción».
- **Energía: bombeo, subidas y cambios dibujados** (1 ene): publicada con su sí. Falta su oído. Sección «Energía».
- **Sintetizador y arpegiador** (1 ene): publicado con su sí, en el mismo pedido. Los 16 sonidos le gustaron. Sección «Sintetizador».
- **Loops que se ajustan solos** (1 ene): publicados con su sí, en el mismo pedido. Las bases le gustaron. Con esto quedan hechos los cinco puntos de la electrónica. Sección «Loops».
- **Afro house y tambores africanos** (1 ene): publicados con su sí. Sección «Afro house».
- **Pasillo lento y fiestero** (1 ene): publicados con el sí del Owner. Falta su oído. Sección con ese nombre.
- **Bambuco y pasillo** (1 ene): publicados, con el estudio contando en 6/8 y 3/4. Falta su oído. Sección «Bambuco y pasillo».
- **Reguetón, norteña y despecho** (1 ene): publicados con su sí. Falta su oído. Sección «Reguetón, norteña y despecho».
- **«Empezar una canción»**: publicada (1 ene 2027). Falta el oído del Owner.
- **Cuentas y permisos**: publicada (30 dic) y funcionando: el Owner cargó `STUDIO_OWNERS` y mostró la pantalla con sus cuentas.
- **Vender Studio 9:36** (página y precios aprobados, 30 dic): falta su sí para construir la activación del plan al pagar, verificar correos y recuperar la contraseña. Sección «Vender el estudio».
- **«Separar canales» no salía** (30 dic): era la cuenta, que no estaba en `STUDIO_AI_ACCOUNTS`; el Owner dijo que ya la puso. Falta que confirme que separó su canción.
- **«Separar canales» decía «Algo salió mal»** (30 dic, corregido y publicado): error nuestro, no del archivo. Al cambiar el permiso, `js/separar.js` siguió llamando a una función que ya no existía, y fallaba con cualquier canción. La prueba de pantalla ahora separa hasta el final.
- **Todos los formatos de audio y video** (pedido del Owner, 30 dic): publicado (30 dic); falta probar un M4A y un MP4 de iPhone. La misma lista en Librería, Karaoke, Traer archivo, Cántalo, bienvenida, Caja y sala de producción. Suenan: WAV (16, 24 y 32), MP3, OGG, OPUS (nota de voz), FLAC, WEBM, MKV y MP4. WMA, AVI, AIFF y videos sin sonido: la Librería avisa y no los guarda mudos. Prueba: `pruebas/pantalla/formatos.pantalla.js`.
- **Caja de ritmos, sonidos de los 70 y los 80 y videos MP4**: publicada (30 dic); falta el oído del Owner y probar un MP4 de iPhone. Sección «Caja de ritmos».
- **La batería puesta no sigue un cambio de velocidad** (pregunta del Owner, 30 dic): el audio queda a la velocidad con la que se puso y hay que volver a ponerla. Se puede rehacer sola, porque su ritmo está guardado. Tampoco se mueven con la clave los pads de bajo, la kalimba ni el balafón.
- **Bandas de los 70 y los 80 en Estilo** (disco, synthpop, boogie): hoy hay sonidos y ritmos, pero la banda automática no tiene esos estilos.
- **Cajón, bongó y electrónica**: publicada (30 dic) junto con «Bateristas reales»; falta el oído del Owner. Sección «Cajón, bongó y electrónica».
- **Sala de producción (Mezclar y Masterizar)**: publicada (30 dic); falta que el Owner la oiga. Sección «Sala de producción». El tercer paso, Publicar, espera al distribuidor.
- **Entrada en video**: publicada con el video del Owner (30 dic); falta verla en un iPhone y un iPad de verdad. Sección «Entrada en video».
- **Un puerto del Flow 8 para cada canal** (idea del Owner, 30 dic): hoy se escoge el aparato, no el puerto. Falta ver con el Flow 8 conectado si el navegador entrega los puertos separados.
- **Publicar en tiendas por medio de un distribuidor con API** (en vez de una carta de propuesta). El Owner quiere intermediarios que cobren comisión, sin cuota fija. Falta confirmar con cada uno su porcentaje, si pagan a Colombia y si aceptan música hecha con IA. Too Lost (30 dic, leído por buscador; su portal no deja entrar a programas): OAuth 2.0 con autorización de la persona, base `api.toolost.com/v1`, permisos `read:catalog`, `read:earnings` y `write:releases`, audio WAV, FLAC o MP3. **Decidido por el Owner (30 dic): una sola cuenta de Studio 9:36** publica por todos los artistas; el estudio revisa, recibe, descuenta su comisión y le paga a cada uno. Falta que el distribuidor lo confirme por escrito. No se publica nada de verdad hasta tener ese acuerdo. **Precio de la API (documentación, 30 dic):** gratis hasta 5.000 llamadas al mes (60 por minuto; al llegar al tope se bloquea), 99 USD con 250.000 y 999 USD con 3.000.000. Ambiente de pruebas gratis y sin medir en `api-sandbox.toolost.com/v1`, con sus propias credenciales. Falta la lista de operaciones y leer el «API Agreement».
- **Autotune en vivo** en la consola y en la entrada del micrófono, guiado por la clave. Pequeño retraso; se mide con el Flow 8.
- **Bateristas reales**: publicada (30 dic); falta el oído del Owner. Sección «Bateristas reales».
- Bandola colombiana. (El tiple, el bambuco en 6/8 y el pasillo en 3/4 ya están construidos.)
- **Estudio final** (pedido del Owner, 31 dic): publicado el 31 de diciembre con su sí. Falta: su oído con voces reales, cuenta y clave de RoEx, cobros, y decidir si cada persona aprueba desde su propia cuenta. Sección «Estudio final».
- **La cabina del Estudio** (pedido del Owner, 31 dic): publicada con su mesa de edición (PR 84). Falta el oído del Owner con voces reales y probarla en su iPad con una canción larga. Sección «La cabina del Estudio».

- **Identidad del artista** (pedido del Owner, 31 dic): publicada con su sí (PR 90 y PR 3 del servidor). Falta que la pruebe en su iPad, con el dedo y una foto del carrete. El logo 9:36 fijo y grande, el nombre a su tamaño y el icono «Perla» (1 ene), publicados con su sí (PR 110). Sección «Identidad del artista».
- **Trabajar sin internet** (pedido del Owner, 1 ene): publicado con su sí (PR 93). Falta probarlo en su iPad, su Mac y su Windows en modo avión. Ahí mismo está la propuesta de aplicación de computador, sin aprobar. Sección «Trabajar sin internet».
- **Calíope, la ayudante del estudio** (pedido del Owner, 31 dic): primera parte publicada con el sí del Owner (canales, por texto). La voz y la cabina, también (1 ene); falta su oído para las voces. Falta probar sus consejos con la IA real y que el Owner corrija su cuaderno de oficio. Sección «Calíope».
- **Grabar los canales sin comprimir y a tiempo** (pedido del Owner, 1 ene): publicado con su sí (PR 94). Falta su oído y probarlo con el Flow 8 y su iPad. Sección «El ● de los canales».
- **«Conectar mi equipo»** (1 ene): publicada con el sí del Owner (PR 97). Falta que la pruebe con su Flow 8. Sección «Conectar mi equipo».

- **Confirmar el correo y recuperar la contraseña** (pedido del Owner, 31 dic): publicado con su sí (PR 96 y PR 7 del servidor), apagado. Falta un dominio propio, la cuenta de Resend y sus claves. Sección «Confirmar el correo y recuperar la contraseña».

- **Crear un instrumento** (pedido del Owner, 1 ene): propuesta y maqueta, sin construir. Espera su sí y una pasada de bajo. Sección «Crear un instrumento».

**Lo prueba el Owner**
- El nuevo Cántalo con su micrófono y la letra automática (cuenta e internet).
- Su voz con micrófono, Flow 8 y audífonos: grabar, limpiar y afinar.
- Teclado MIDI, pedales, batería electrónica y el retraso real de su equipo; iPad.
- Oído: acordeón, tiple, trompetas, ritmos nuevos y Cántalo en el Looper.
- Revisar «Despertar de un Sueño» en su Librería y cantarla. Decidir si se quedan los solos.
- Cargar en Cloudflare las claves de IA y `STUDIO_STAGE_ADMINS`.

**Antes de vender**
- Cambiar el motor de separar canales por uno con licencia comercial.
- Términos y privacidad: puestos y apagados; falta el abogado y los datos de la empresa. Guardar el sí y borrar una cuenta: publicado el 1 ene 2027 con el sí del dueño; el sí se pide cuando se prendan los textos. Sección «Términos y privacidad».
- Prender los correos de las cuentas (ya construidos), planes y pagos; dominio propio.
- Karaokes, audios, álbumes y el trabajo del Estudio en la nube: publicado con su sí (1 ene 2027). Falta probarlo con sus canciones y en su iPad. Sección «Mi nube».

**Más adelante**
- Corrido tumbado, vallenato, porro, merengue y bachata; gaita, millo, guacharaca y tres grabados de verdad.
- Conexión MCP, archivos .kar, sección «Descubrir» del Escenario.

---

**Fuentes usadas para armar esta bitácora:**
- `HANDOFF_Sesion_VistaContinua_Cambio371_430.md` (subido al proyecto)
- Todo lo trabajado en la sesión actual (Cambios 431→444)

**Fuentes que FALTAN integrar** (mencionadas en las instrucciones del proyecto, no cargadas todavía):
- `README_Studio936_Composer_MASTER_Cambio50.md`
- `HANDOFF_Studio936_Composer_Cambio50.md`
- `REPO_CLEANUP_PLAN_Cambio50.md`
- `CHANGELOG_RESUMEN_CAMBIOS_01_50.md`

> Apenas subas esos documentos, reviso si cambian algo de esta bitácora (prioridades, alcance, o algo que ya esté resuelto y yo no sepa) y la actualizo.

---

## 0. Ruta del proyecto (actualizar esto cada vez que se cierra un bloque)

**Avance general estimado: ~20%** (promedio ponderado — Compose pesa menos en el total ahora que El Estudio se sumó a la meta de lanzamiento).

| Etapa | Avance | Nota |
|---|---|---|
| Compose (interfaz + práctica real) | 85% | Interfaz de Chart/Lyric/instrumentos madura (Cambios 371-444). Práctica/karaoke ya es audio real. Falta: Volumen/Mute/Solo del grabador rápido por sección. |
| Limpieza de repo (Bloque 0) | 0% | En pausa — no bloquea nada, se retoma cuando haya tiempo |
| Motor de audio compartido | 0% | Base técnica para todo lo que sigue |
| El Estudio (pantalla nueva, DAW) | 0% | Recibe la canción de Compose, también canciones propias subidas |
| Tijera + MIDI real (dentro del Estudio) | 0% | Se mudó acá desde el grabador rápido de Compose |
| IA: desacople de stems + generador de instrumentos/voces | 0% | Vía Replicate (pago por uso), decidido en esta sesión |
| Pulido y lanzamiento | — | Meta final |



Lanzar Studio 936 Composer en **3 meses**, con un nivel de pulido y de funciones reales (no cosméticas) que lo distinga como herramienta única en el mercado: compositor + Real Book + grabador + editor de audio + motor de voicings de jazz, todo en el navegador.

**Criterio de "listo para lanzar"**: ningún control visible en la interfaz debe ser decorativo. Si un botón existe, tiene que hacer lo que dice.

---

## 2. Diagnóstico honesto del estado actual

La interfaz mejoró mucho esta sesión (431→444): las tres barras (Chart, Lyric, instrumentos) quedaron visualmente unificadas, el panel colapsa, el ancho de grabación es real, la regla de compases es real. Pero hay una diferencia importante entre **"se ve terminado"** y **"funciona de verdad"**. Lista de lo que hoy es solo visual, encontrado durante esta sesión revisando el código real:

| Control | ¿Toca audio real? | Dónde vive |
|---|---|---|
| Volumen de instrumentos | ❌ No | `suite-pro-track-recorder.js` |
| Mute de instrumentos | ❌ No | `suite-pro-track-recorder.js` |
| Solo de instrumentos | ❌ No | `suite-pro-track-recorder.js` |
| Balance L/R de instrumentos | ❌ No | `suite-pro-track-recorder.js` |
| Volumen/Mute/Solo de Chart | ✅ Sí | `suite-pro-chart-v260-cambio100.js` |
| Volumen/Mute/Solo de Lyric | ❌ No (canal sin audio propio) | `suite-pro-chart-v260-cambio100.js` |
| Canal MIDI (Ch 1-16) | ❌ No conectado a nada real | `suite-pro-track-recorder.js` |
| "Convertir letra a sonido" | ❌ Placeholder | `suite-pro-chart-v260-cambio100.js` |
| "Crear sonido en pentagrama" | ❌ Placeholder | `suite-pro-chart-v260-cambio100.js` |
| "Detectar instrumento" | ❌ Placeholder, sin diseñar | `suite-pro-chart-v260-cambio100.js` |
| Seek de audio (arrastrar barra de progreso) | ❌ Solo mueve la vista | `suite-pro-chart-v260-cambio100.js` |

La causa raíz de casi toda esta lista es la misma: **no existe un motor de reproducción simultánea de las pistas grabadas** (Web Audio API con nodos de ganancia por canal). Hoy solo existe reproducción individual ("▶ Escuchar" de a una toma por vez). Por eso el plan empieza ahí — es la pieza que desbloquea a todas las demás.

### 2.1 Repo — el "desmadre" real, con números

Val confirmó algo importante: **el repo público está sirviendo `main`**, la versión vieja "v25 Song Structure Builder" — el trabajo real vive en `refactor/js-modules`. Cloné esa rama y comparé contra lo que `index.html` realmente carga:

| Medición | Resultado |
|---|---|
| Archivos `.js` en `js/` | 227 |
| Archivos `.js` REALMENTE cargados por `index.html` | 46 |
| Archivos `.js` muertos (nunca se ejecutan) | **182** |
| Peso del código muerto | **24.3 MB de 27.1 MB totales del js/ (92%)** |
| Copias duplicadas en la RAÍZ del repo (`suite-pro-chart-v260-cambio100.js`, `suite-pro-track-recorder.js`) | 2 archivos, **distintos** a los reales de `js/` — nunca se cargan, pero sí pueden confundir si alguien edita el equivocado |
| Carpetas con una copia completa duplicada de la app (`legacy/`, `docs/`) | 2 |
| READMEs/HANDOFFs/PLANes sueltos en la raíz | 7 archivos + 1 con emoji en el nombre |
| Fecha del README maestro (`README_Studio936_Composer.md`) | **5 de junio de 2026** — desactualizado, no incluye nada de los Cambios 371-444 |

**Causa raíz (según Val):** cada Cambio de la refactorización se guardó como archivo NUEVO versionado (`v201`, `v202`... `v260`) en vez de sobrescribir el anterior — probablemente como respaldo mientras se refactorizaba. Nunca se volvió a borrar lo superado.

**Riesgo real de limpiar:** ya pasó una vez (Cambio 93, ver `COMMIT_Cambio93_LIMPIEZA.md` en el repo) que consolidar CSS rompió el menú lateral y hubo que revertir. La lección no es "no limpiar" — es limpiar por etapas, empezando por lo que es **imposible que rompa nada** porque ni siquiera se ejecuta hoy (los 182 archivos muertos), y dejar para el final lo que sí es delicado (CSS duplicado dentro de archivos VIVOS).


---

## 3. Matriz de prioridad

| Prioridad | Criterio |
|---|---|
| 🔴 Alta | Bloquea otras piezas, o es un control visible que hoy miente sobre lo que hace |
| 🟡 Media | Mejora real de producto, no bloquea nada más |
| 🟢 Baja | Pulido, limpieza, o funciones nuevas sin pedido explícito todavía |

---

## 4. Plan semana a semana (12 semanas ≈ 3 meses)

### Bloque 0 — Limpieza de repo, fase segura (semana 1, EN PARALELO, no bloquea nada) 🔴 Alta

**Qué:** Sacar del medio los 182 archivos JS muertos (92% del peso de `js/`), las 2 copias duplicadas en la raíz, y ordenar los documentos sueltos — TODO esto sin tocar ni un archivo que esté realmente en uso.

**Cómo:**
1. Archivar (mover, NO borrar todavía — regla del proyecto de no eliminar sin confirmar) los 182 `.js` no referenciados por `index.html` a una carpeta separada, p. ej. `js/_archivo_historico/`.
2. Mover los 2 duplicados de la raíz (`suite-pro-chart-v260-cambio100.js`, `suite-pro-track-recorder.js` sueltos, distintos a los de `js/`) a esa misma carpeta de archivo — hoy son una trampa real si alguien edita el equivocado por error.
3. Confirmar con el patrón de siempre (`fetch` + `cache:'no-store'` + prueba manual completa) que el sitio funciona EXACTO igual después — tiene que dar igual, porque nada de esto se ejecutaba.
4. Dejar 2 semanas de margen viéndolo funcionar bien antes de borrar definitivamente (no archivar para siempre).
5. `legacy/` y `docs/studio936_composer_ Modular.html` (copias completas de la app vieja) — confirmar con Val si hace falta conservar alguna antes de mover.
6. Actualizar `README_Studio936_Composer.md` (desactualizado desde el 5 de junio) con lo que pasó en Cambios 371-444 — fusionarlo con el handoff que ya tenemos.

**Tiempo estimado:** 2-3 días de trabajo real, dentro de la semana 1 (no ocupa la semana completa — corre en paralelo al Bloque 1).
**Depende de:** nada. **No bloquea** el Bloque 1 (motor de audio) — son independientes.
**Riesgo:** muy bajo — son archivos que hoy no se ejecutan, así que moverlos no puede cambiar el comportamiento de la app.

**Nota sobre cómo ejecutarlo:** Val hace todos los cambios de Git manualmente por la interfaz web de GitHub — mover/archivar 182 archivos uno por uno ahí es poco práctico. Hay que decidir juntos el método antes de arrancar (ver pregunta al final de este mensaje).

---

### Bloque 1 — Motor de audio real (semanas 1-3) 🔴 Alta

**Qué:** Construir el motor de reproducción simultánea de pistas grabadas (Web Audio API: `AudioContext`, un `GainNode` + `StereoPannerNode` por canal, sincronización de arranque entre tomas).

**Cómo:**
- Semana 1: decodificar los blobs guardados (`decodeAudioData`) y armar el grafo de audio (source → panner → gain → destination) por cada take activo de la sección visible.
- Semana 2: conectar Volumen/Mute/Solo/Balance de instrumentos a los nodos reales (hoy solo cambian opacidad/CSS). Implementar la lógica de Solo real que pediste ("que toque solo el instrumento y bloquee los otros").
- Semana 3: sincronización de arranque entre pistas (todas las tomas de una sección deben empezar exactamente juntas) + pruebas con canciones reales de varias pistas.

**Tiempo estimado:** 3 semanas.
**Depende de:** nada — es la base.
**Desbloquea:** Solo real, tijera (bloque 2), MIDI real (bloque 3).

---

### Bloque 2 — Editor de audio "tijera" (semanas 4-6) 🔴 Alta

**Qué:** El pendiente más grande y más viejo del proyecto (mencionado ya en el handoff de Cambios 371-430). Recorte, movimiento y pegado de tomas grabadas dentro del mismo canal, con forma de onda real.

**Cómo:**
- Semana 4: dibujar la forma de onda real en canvas (ya tenemos `decodeAudioData` del bloque 1) reemplazando la franja de color decorativa.
- Semana 5: gesto de corte (tijera/split) — decidir el modelo de datos (offsets sobre el mismo blob vs. blobs separados) y guardar el punto de corte.
- Semana 6: mover/arrastrar clips dentro del canal, alineado a la regla de compases real (ya existe desde el Cambio 434), + menú Cut/Copy/Delete/Rename/Loop/Split/Settings al estilo GarageBand que ya mostraste como referencia.

**Tiempo estimado:** 3 semanas.
**Depende de:** Bloque 1 (necesita el motor de audio real para reproducir los clips editados).

---

### Bloque 3 — Conexión MIDI real (semanas 7-8) 🟡 Media

**Qué:** Conectar el motor MIDI que YA EXISTE y funciona (`suite-pro-midi.js`, captura real de teclado MIDI vía Web MIDI API) con el canal "MIDI" del grabador de pistas, que hoy graba con el micrófono como cualquier otro canal.

**Cómo:**
- Semana 7: decidir qué guarda un "take" de MIDI (eventos de notas para resintetizar vs. audio ya renderizado al grabar) — esto cambia cómo se ve y se reproduce después. Documentar la decisión antes de programar (regla del proyecto: investigar antes de codear).
- Semana 8: conectar la captura (`captureEvents`, ya existe) al sistema de tomas de `track-recorder.js`.

**Tiempo estimado:** 2 semanas.
**Depende de:** Bloque 1.

---

### Bloque 4 — Lyric → sonido (semanas 9-10) 🟡 Media

**Qué:** Conectar "Convertir letra a sonido" y "Crear sonido en pentagrama" con el pentagrama de pitch/melodía que YA EXISTE en el editor de letra de `structure.js` (`current.pitches`, Cambios 53/59/64) pero que ninguna vista del Chart lee todavía — el dato está huérfano.

**Cómo:**
- Semana 9: leer `current.pitches` desde el Chart y confirmar con vos el formato de datos disponible.
- Semana 10: conectar la reproducción real (usando el motor del Bloque 1).

**Tiempo estimado:** 2 semanas.
**Depende de:** Bloque 1.

---

### Bloque 5 — Cierre de pendientes chicos (semana 11) 🟡 Media / 🟢 Baja

**Qué:**
- Seek real de audio al arrastrar la barra de progreso (🟡 media — hoy solo mueve la vista).
- "Detectar instrumento" — diseñar qué hace realmente (🟢 baja, función nueva sin especificar todavía).
- Vista Bloques — replicar ahí la barra mini de sesión que ya existe en Vista Continua (🟢 baja, mencionado en el handoff como pendiente si algún día se pide).

**Tiempo estimado:** 1 semana.
**Depende de:** Bloque 1 para el seek.

---

### Bloque 6 — Limpieza y pulido final pre-lanzamiento (semana 12) 🟡 Media

**Qué:**
- Fase 0 CSS cleanup — consolidar selectores duplicados de Cambios históricos en los archivos activos (ojo: un intento anterior en el Cambio 93 rompió el menú lateral y se revirtió — hacerlo con cuidado, de a poco, con pruebas después de cada paso).
- Limpieza de repo — archivar o borrar Cambios 1-49 una vez verificado que no se usan (según las reglas del proyecto).
- Revisión visual fina general — pasada completa comparando todo contra las referencias de GarageBand, con vos mirando en vivo.
- Pruebas de extremo a extremo de todo lo construido en los bloques 1-5.

**Tiempo estimado:** 1 semana.
**Depende de:** todo lo anterior.

---

## 5. Resumen de tiempos

| Bloque | Semanas | Prioridad |
|---|---|---|
| 0. Limpieza de repo (fase segura) | 1 (en paralelo) | 🔴 Alta |
| 1. Motor de audio real | 1-3 | 🔴 Alta |
| 2. Editor tijera | 4-6 | 🔴 Alta |
| 3. MIDI real | 7-8 | 🟡 Media |
| 4. Lyric → sonido | 9-10 | 🟡 Media |
| 5. Pendientes chicos | 11 | 🟡/🟢 |
| 6. Limpieza CSS delicada + borrado definitivo del archivo del Bloque 0 | 12 | 🟡 Media |

**Total: 12 semanas (~3 meses), calendario ajustado, sin semanas de colchón.** Si alguna semana se extiende (es común en el Bloque 2, el más grande e incierto), lo más fácil de mover sin afectar la fecha de lanzamiento es el Bloque 5 (pendientes chicos) — se puede correr a después del lanzamiento sin bloquear nada.

---

## 6. Cómo se usa esta bitácora de acá en adelante

- Cada semana, antes de empezar, revisamos juntos qué Cambios corresponden a esa semana.
- Cada Cambio sigue el formato ya establecido (qué resuelve, qué archivos toca, qué NO toca, prueba manual).
- Al cerrar cada bloque, actualizo esta bitácora con una sección "✅ Completado" debajo del bloque correspondiente, con los números de Cambio reales que lo resolvieron — así queda como registro histórico, no solo como plan.
- Si aparece trabajo no planeado (como pasó esta sesión con el rediseño de las barras), lo anotamos aparte en una sección "Fuera de plan" al final, para no perder de vista si el cronograma de 3 meses se está corriendo.

---

## Fuera de plan (agregado durante la sesión de hoy, no estaba en ningún plan previo)

- Rediseño completo de las 3 barras de control (Chart/Lyric/instrumentos) — Cambios 431 a 444.
- Riel de colapso estilo Apple/GarageBand — Cambio 436.
- Regla de compases con tiempo real — Cambio 434.
- Ancho real de grabación según duración+BPM — Cambio 434.

Esto no estaba en el handoff previo como prioridad, pero el resultado visual fue importante para que la app "se sienta profesional" — vale la pena tenerlo anotado para que la fecha de 3 meses considere que ya se usó tiempo de sesión en esto.

---

## Cierre de sesión de audio — diagnóstico de timbres y dirección de calidad sonora

**Fecha:** 30 agosto 2026  
**Contexto:** revisión del motor de audio y perfiles de instrumentos del proyecto antes de seguir con ajustes puntuales.

### Estado previo al inicio de la sesión
- El proyecto ya tiene un motor de audio funcional basado en WebAudio y perfiles por instrumento.
- La arquitectura de audio no estaba rota ni desactivada.
- El problema principal ya no era "no suena", sino definir qué timbres están realmente bien y cuáles quedan como pendientes para perfeccionamiento.

### Resumen de la sesión
Se revisó el estado real del sonido en los archivos principales:
- `js/audio-engine.js`
- `js/instruments.js`
- `js/webaudiofont-engine.js`

Se concluyó que:
- El motor base es sólido y funcional.
- Hay una base correcta de perfiles por instrumento, con filtros, ataque, decay y variaciones de timbre.
- Hay una capa de samples reales con WebAudioFont para varios instrumentos, aunque no todos están en el mismo nivel de madurez.
- La diferencia más relevante no es quitar instrumentos, sino diferenciar cuáles timbres ya están bien y cuáles requieren ajuste de timbre, mezcla o sample real.

### Qué está bien
Los timbres que presentan mejor identidad y cuerpo son, en orden de confort sonoro observado:
- Piano
- Bajo
- Violín
- Chelo
- Epiano

También se evaluó que la guitarra es usable pero menos convincente que el piano o las cuerdas, y que su nivel de naturalidad dependerá de brillo y mezcla.

### Qué queda como opcional o pendiente
Los instrumentos que requieren más cuidado o son más claramente artificiales en su sonido actual son:
- Ukelele
- Sax
- Synth
- Organ
- Trompeta, si se quiere un carácter más natural o menos brillante
- Guitarra, si se desea un timbre más orgánico y menos "plástico"

### Razón del cambio
La decisión no fue quitar instrumentos del sistema, porque el selector y la lógica del proyecto siguen siendo funcionales para:
- DAW
- práctica por instrumento
- edición y vista de estudio
- composición y flujo del editor

La decisión fue documental: mantener todo visible y dejar escrito qué timbres ya están bien y cuáles quedan pendientes de mejora de sonido, sin romper la interfaz ni la lógica del producto.

### Decisión de diseño adoptada
- No se quitan instrumentos del selector ni de la UI.
- Se documenta su estado real de calidad sonora.
- Los timbres mejor evaluados permanecen como base y preferencia.
- Los timbres más artificiales quedan como opcionales o pendientes de ajuste.
- Los refinamientos de timbre se harán en una fase posterior, cuando el producto esté estabilizado y la prioridad sea calidad sonora más que funcionalidad.

### Prioridades claras para seguir
**Alta prioridad**
- Mejorar timbres pendientes para que suenen más naturales
- Afinar brillo y cuerpo en guitarras, ukelele y sax
- Revisión de synth/organ como color, no como base

**Media prioridad**
- Ajustes de mezcla y EQ por timbre
- Matizar tono y ataque para instrumentos con brillo excesivo
- Revisar trompeta y guitarra para quitar artificialidad

**Baja prioridad**
- Mejoras cosméticas o de UX sobre instrumentos no críticos
- Ajustes de detalle no esenciales para lanzamiento

### Siguiente sesión
La siguiente sesión debe arrancar revisando este cierre de audio y continuando con:
- clasificación documental del estado real de cada instrumento
- registro de prioridades de timbre
- seguimiento de ajustes para los pendientes
- cerrar una ruta clara de mejora sin tocar la interfaz del selector

**Conclusión:** este análisis cierra correctamente como diagnóstico técnico y deja la base de decisión para la siguiente fase de refinamiento del sonido, sin romper la funcionalidad del proyecto.
----
Sesión — Cambios 453 a 474 (instrumentos nuevos, mixer, pads de ritmo, 11 géneros electrónicos)
Fecha: 2-3 septiembre 2026 Contexto: Val trajo un ZIP local con una auditoría de sonido hecha con otra IA (diagnóstico de rutas de audio duplicadas). Se rescató lo bueno, se descartó lo que tenía regresiones sin probar, y a partir de ahí la sesión se extendió mucho más: instrumentos nuevos, rediseño del Mixer, sistema de pads de ritmo con 11 géneros electrónicos reales, y un intento de batería real que hubo que revertir.

Qué se rescató del ZIP local (y qué NO)
✅ Rescatado: BACKING_CHANNELS ampliado en el track-recorder (silenciar fondo al grabar también apaga órgano/sax/violín/trompeta/chelo/banjo).
❌ NO rescatado: el motor de audio reescrito (audio-engine.js nuevo) — rompía la app entera al cargar (app.js llama a AudioEngine.setup(), que esa reescritura ya no tenía). Era para "El Estudio" (motor multipista, todavía en 0%), no para el motor de práctica en vivo. Queda como base real para cuando arranque ese bloque, con su propio nombre de archivo.
❌ NO rescatado: el Mixer DJ nuevo (sound-mix-module.js + channel-mixer.js reescrito) — limitaba el sample real solo a guitarra/ukelele (regresión) y dejaba instrumentos nuevos silenciados por defecto sin forma obvia de reactivarlos.
Instrumentos nuevos (Cambios 454, 456)
Banjo — sample real confirmado (1050_GeneralUserGS_sf2_file, GM 105).
Ukelele — como WebAudioFont no tiene ukelele bajo ningún nombre en su catálogo (confirmado revisando categoría por categoría), se reemplazó el parche viejo (guitarra transpuesta +12, sonaba "a marimba") por el mismo sample de Banjo sin transponer. No es un ukelele real, pero suena mucho más limpio. Pendiente real: conseguir/convertir un soundfont de ukelele genuino (existe uno gratuito de HedSound).
Guitarra (cuerdas de metal) — sample real confirmado (0253_Acoustic_Guitar_sf2_file, GM 25).
Guitarra Eléctrica — deducido con la fórmula ya probada (GM 26, jazz/clean), sin confirmar con HTTP real todavía, cae al sintetizador si falla.
Bug encontrado y corregido (Cambios 457-460): agregar estos instrumentos nuevos expuso que hay 11 listas separadas en app.js que chequean literalmente 'guitar'/'ukulele'/'bass'/'lead' para decidir qué mostrar (piano vs. diapasón, qué digitación usar) — nunca centralizadas. Se corrigieron los 6 lugares que afectaban directamente el bug reportado (guitarras nuevas mostraban el piano, o una vista vieja de respaldo sin la digitación real). Las otras 5 quedaron documentadas en el código como deuda técnica, sin tocar.
Limitador maestro (Cambio 455-456)
Causa: connectOut() mandaba cada nota directo a audioCtx.destination, sin control compartido — un acorde de guitarra (varias cuerdas casi juntas) superaba el límite de 0 a 1 y el navegador recortaba la onda (clipping, sonaba distorsionado).
Solución: DynamicsCompressorNode compartido (window.__studio936MasterBus), por el que pasa todo el audio.
Ajuste fino: el umbral inicial aplastaba el piano/Rhodes (comprimía cualquier nota, no solo los acordes que se pasaban). Se subió el umbral para que solo entre cuando hace falta.
Mixer de Canales rediseñado (Cambio 461)
Estética de consola física: faders verticales, VU meter animado (basado en el volumen configurado, no análisis de audio real — está documentado en el código como limitación honesta), botones tipo hardware. Mismo "Bridge" de siempre con app.js, cero riesgo para el motor de audio.
Pads de Ritmo + 11 géneros electrónicos nuevos (Cambios 462-471)
Sistema de pads táctiles: tocás un pad, cambia el groove en vivo (usa Bridge.setStyle, agregado en el Cambio 462 — antes no existía la contraparte de getStyle()).
11 géneros nuevos, cada uno con patrón de batería real Y capa armónica propia (no son variaciones disfrazadas): Trance, Eurotrance, Electro (UK), House, Techno, Drum & Bass, Dubstep, Deep House, Afrobeats, Dembow — más un ajuste real a 3 de los 11 géneros viejos que estaban genéricos: Rock (antes acorde y bajo pegaban exacto, ahora strum real de guitarra rítmica), Cumbia (antes negras rectas casi idénticas a Rock, ahora la síncopa real del género), Bossa Nova (el acorde estaba espaciado uniforme cada 4 pasos — no es síncopa real, es contratiempo parejo; corregido con el patrón irregular real tipo Jobim/Gilberto).
Cada pad electrónico también cambia el instrumento a Synth automáticamente y ajusta el tempo al rango real del género (Cambio 465, 470) — antes el estilo y el instrumento eran independientes y todo sonaba "a piano con otro tempo" sin importar el ritmo elegido.
Limitación real y honesta, documentada en el código: el control de BPM tiene un techo de 160 — Drum & Bass real anda en 170-180, no se puede llegar al tempo real todavía.
Pad sostenido de fondo (Cambio 466): colchón de synth atmosférico real (sample "Pad 2 warm" confirmado) para los 3 primeros géneros electrónicos, tocando el mismo acorde largo y sostenido por debajo del bajo/arpegio — capa que le faltaba comparado con un acompañamiento tipo teclado Yamaha.
Rueda táctil / jog wheel (Cambio 464): dentro del panel de Pads, gira con el dedo o el mouse y dispara el patrón de batería real paso a paso, siguiendo el gesto — pensado para iPad.
🔴 Batería como instrumento — intentado y REVERTIDO (Cambios 472-474)
La batería como instrumento de práctica (a diferencia del groove automático, que siempre sonó bien con el sintetizador) nunca tuvo sample real — quedó deshabilitada a propósito desde una sesión anterior (Cambio 449) porque no se había encontrado el archivo correcto.
Se encontró evidencia sólida real (el mismo ejemplo oficial del repositorio de WebAudioFont) para kick/caja/hi-hat cerrado/hi-hat abierto, y se conectó también el módulo de toque manual (suite-pro-drum-composer.js), que tenía su PROPIO AudioContext aislado, nunca conectado al motor de samples.
Se rompió dos veces en el intento: primero un error de cálculo del nombre de variable real del archivo; después, un problema más de fondo — el motor de carga de samples usa una sola fila compartida y serializada (WebAudioFont no soporta pedidos en paralelo), y los 4 pedidos nuevos de batería competían por esa fila con los instrumentos que Val estaba tocando activamente (guitarra, etc.), dejándolos sonando con el sintetizador viejo mientras esperaban en la cola.
Decisión: revertir todo por completo (Cambios 472 y 473 deshechos) en vez de seguir parchando en caliente al final de una sesión ya muy larga. Queda pendiente como su propio Cambio futuro, dedicado, con un diseño de cola de carga que no compita con los instrumentos activos.
🔴 Hallazgo no documentado hasta hoy: fretboard.js es legacy VIVO, no muerto
A diferencia de los 182 archivos ya archivados en js/_archivo_historico/ (esos sí confirmados sin riesgo), js/fretboard.js es un sistema de diapasón viejo que index.html sigue cargando y usando activamente, en paralelo al sistema nuevo (js/suite-pro-string-surface.js, el mástil "SuperGuitarra 936"). Fue la causa real de que el bug de las guitarras nuevas apareciera — cuando el sistema nuevo no encuentra una digitación válida, no oculta nada, y el diagrama plano de fretboard.js se queda visible por debajo. No se tocó en esta sesión — migrarlo necesita su propio Cambio dedicado, mapeando primero qué partes de la app todavía dependen de él.

Consola de DJ con platos — alcance aclarado, no construido
Val pidió una consola tipo DJ con platos/discos para "scratchear" la canción completa. Se aclaró el alcance real: eso es un proyecto grande aparte (necesita renderizar la canción a un buffer fijo y que el mouse/dedo controle la posición de reproducción en tiempo real). Queda pendiente, sin empezar, como su propio bloque de trabajo futuro. Los pads de ritmo y la rueda táctil de hoy SÍ se construyeron y son una pieza más chica y ya resuelta de esa misma visión (dar sensación física de consola).

Todos los pendientes reales al cierre de esta sesión
Audio:

Batería como instrumento de práctica sin sample real (revertido hoy, ver arriba).
Consola de platos/discos para mezclar la canción completa (scratch real).
Ukelele sigue sin sample real propio (usa Banjo prestado).
Platillos, toms y percusión del groove automático siguen con sintetizador.
Limpieza/documentación:

fretboard.js sigue vivo, compitiendo con el sistema nuevo de mástil.
Los 2 duplicados trampa de la raíz del repo (suite-pro-chart-v260-cambio100.js, suite-pro-track-recorder.js sueltos) — pendiente borrar directo, sin archivar (un intento de archivarlos a mitad de esta sesión salió mal).
README maestro sigue fechado en junio, desactualizado.
5 de las 11 listas repetidas de "qué instrumento es de cuerdas" en app.js sin tocar (documentadas como deuda técnica en el código).
DJ / composición:

Plantilla de estructura DJ (16/32 compases con un clic) — hoy es manual.
Más géneros electrónicos si se quiere seguir ampliando.
Refinar Jazz/Pop con el mismo criterio aplicado a Rock/Cumbia/Bossa hoy.
Plan de lanzamiento (bitácora original, sin tocar toda esta sesión):

Bloque 1: motor de audio real multipista (base para que Volumen/Mute/Solo de instrumentos dejen de ser decorativos).
Bloque 2: editor tijera.

---

## Sesión — Vista Continua en vivo (grabación real) + "Voz": pentagrama real integrado al DAW
Fecha: 22 al 24 de septiembre 2026. Rama: `refactor/js-modules`. Esta sesión se trabajó por commits de git descriptivos (no con la numeración "Cambio N" de las sesiones anteriores) — cada punto de abajo tiene su commit real en el historial de la rama para volver a leer el detalle si hace falta.

### Parte 1 (22 sept) — Grabación en vivo y edición de audio real en Vista Continua
Serie de bugs reales encontrados y corregidos sobre el flujo de grabar directo en Vista Continua (no el grabador rápido de Compose, este es dentro del DAW):
- Panel de grabación al ras del borde izquierdo, péndulo que vibraba sin motivo, y un badge redundante ("Modo guitarra") que repetía el instrumento ya visible arriba — los tres quitados/corregidos.
- "Full Song" (reproducir la canción completa) se quedaba pegado en la primera sección y volvía a arrancar en vez de seguir — corregido.
- La grabación ahora puede cruzar de una sección a la siguiente sin parar y empalma sin huecos (antes había que parar y volver a grabar por sección).
- La barra de grabación en vivo se desbordaba visualmente a la sección siguiente ("efecto aguas del mar") — corregido.
- 4 problemas reales encontrados juntos en Vista Continua: mostraba "%" en vez de la nota real tocada, el péndulo no grababa desde donde se lo movía, y la tijera de edición quedaba inalcanzable — los 4 corregidos.
- Bug de raíz encontrado: grabar tapaba/secuestraba la reproducción normal de Vista Continua — esa era la causa real de que "el compás 12 se volviera loco" (un reporte de Val de una sesión previa que no se había podido reproducir hasta entonces).
- Las grabaciones de voz se clonaban entre secciones repetidas (Coro y Coro BIS compartían la misma toma sin querer) — corregido para que cada repetición sea independiente.
- Forma de onda real dibujada en el canal (en vivo mientras se graba, y guardada después) + edición de audio estilo GarageBand: clic derecho para el menú, recorte real de ambas puntas de la toma.
- La edición ya no abre ninguna ventana aparte — cortar/borrar actúa directo sobre el canal, en el lugar.
- Grabar de nuevo sobre el mismo canal ya no lo dejaba invisible — cada toma quedó como su propia entidad, ubicada exactamente donde se grabó.
- Canción nueva ya no inventaba 76 compases vacíos de la nada — el editor de Estructura pasó a ser el único lugar donde nacen las secciones (esta regla se terminó de completar recién en la Parte 3, ver "canción nueva con 1 sola sección Intro").
- Bug de "Play con Canción completa" que quedaba encerrado en el loop de una sola sección sin importar el selector — corregido.

### Parte 2 (23-24 sept) — "Voz": pentagrama real (notación musical tradicional), construido desde cero
Antes de esta sesión no existía notación musical real en Studio 936 — el pedido de Val fue traer un pentagrama de verdad (clave de sol, compases, figuras, notas reales) integrado a Vista Continua, calcado del prototipo HTML "Studio936 DAW - Master Edition" que trajo como referencia. Se construyó en 3 pasos:
1. **Pentagrama real** — notación tradicional dibujada con Canvas (nunca una librería externa), como un carril nuevo debajo de Chart y del karaoke en Vista Continua. Clic para poner/quitar una nota.
2. **Auto-Acordes** — calcula el acorde real a partir de las notas dibujadas en el pentagrama y lo escribe directo en el Chart (de ahí en más ese acorde se edita en Chart, como cualquier otro).
3. **Oído IA** — graba o sube un audio y, con Gemini, transcribe la canción ENTERA desde cero (secciones + acordes por compás + notas exactas cantadas/tocadas), a diferencia de Auto-Acordes que solo trabaja sobre una sección ya existente.

A partir de ahí, varias rondas de corrección guiadas por capturas de Val comparando contra el HTML de referencia:
- Alineación del pentagrama con el compás 1 real del Chart (antes quedaba corrido) + primera versión del editor grande de letra/pentagrama.
- Ícono SVG propio para el pentagrama (reemplazó un emoji que no combinaba), atajo directo al editor grande, y se retiró el carril "Lyric" viejo (ahora redundante con Voz).
- El editor grande se reconstruyó como réplica fiel del prototipo original — Val lo llama "el Editor / el cerebro" de la canción: panel de 4 acciones (Grabar con Oído IA / Subir Audio IA / Auto-Acordes / Analizar Vibe), columna "LETRA Y COMPASES", y el pentagrama con su propia cabecera (título, PLAY, figuras, imprimir/exportar/config IA).
- Header de Nombre de Canción / Autor / BPM agregado al editor grande — Val: "ahí es donde nace la canción, es la cabeza de todo" — conectado a los mismos datos reales del resto del DAW (no un campo suelto).
- Reordenamiento del layout: acciones + LETRA Y COMPASES apiladas a la izquierda (antes ocupaban todo el ancho arriba, dejando muy poco alto útil al pentagrama).
- LETRA Y COMPASES pasó a mostrar TODA la canción (no una sección a la vez), con alta, baja, reordenar y duplicar secciones reales — el mismo `draft.parts` que ya usan Auto-Acordes y Oído IA, así que cualquier cambio ahí se ve al toque en el Chart.
- El pentagrama se corrigió para comportarse como UN SOLO canal continuo (clave de sol dibujada una sola vez, no repetida por sección) — Val: "el canal es solo uno... cuando llegue la otra sección solo otra marca".
- Bug real corregido: el pentagrama quedaba en blanco en secciones más adelante en canciones largas (11+ secciones) — causa de raíz: `drawPentagram` leía el ancho/alto del canvas desde el DOM (`canvas.clientWidth/clientHeight`), que en secciones lejos del inicio de la página no habían terminado su layout todavía en el mismo frame — se eliminó esa dependencia por completo (el ancho/alto se pasa siempre explícito). De paso, el carril se renombró de "Pentagrama" a "Voz".
- La hoja del compositor (editor grande) pasó a mostrar TODAS las secciones apiladas como sistemas de partitura real, igual que el HTML de referencia — con alta/baja/duplicar/borrar/renombrar secciones reales.
- Estándar de 4 compases por línea (antes cada sección era una sola línea larga de corrido) + un solo botón de "⛶ Editor" global (antes se repetía en cada sección) + una canción nueva ahora abre directo el Composer para empezar a crear, en vez de un mensaje muerto.
- "🎸 Auto-Acordes" se sacó de flotar encima de cada pentagrama (tapaba el dibujo) y se unificó en el mismo panel flotante único "Voz" junto al botón de abrir el editor — y pasó a correr sobre TODA la canción de una vez, no una sección aislada.

### Parte 3 (24 sept, hoy) — Refinamientos del Editor grande, ya con la base anterior funcionando
Cuatro rondas más de ajuste fino, todas guiadas por capturas/voz de Val comparando el resultado en vivo:
- **Sin scroll lateral**: las filas de 4 compases usaban una escala fija que las hacía más anchas que el panel real, forzando scroll horizontal — ahora la escala se calcula al vuelo según el ancho real disponible, para que 4 compases llenen justo la ventana visible ("como una hoja de composición").
- **Canción nueva = 1 sola sección**: antes una canción nueva arrancaba con cero secciones (dejaba al usuario crear la primera a mano); ahora nace directo con una sola sección "Intro" de 4 compases — ni más secciones, ni más compases que eso. De paso se corrigió un bug relacionado en `normalizeArrangement()` que borraba cualquier arrangement sembrado para canciones nuevas.
- **Editor anclado sobre "los canales"**: dejó de ser una tarjeta centrada flotante — ahora se posiciona empezando justo después de la columna de controles de canal (sin taparla) y llega pegado al borde derecho de la ventana de Vista Continua.
- **Editor a todo el alto del DAW + animación**: el anclaje anterior dejaba el editor muy bajo/colapsado (alcanzaba para 1-2 filas); ahora usa casi todo el alto de la ventana, de punta a punta. Además entra deslizándose desde el borde derecho de la pantalla la primera vez que se abre (como un inspector de estilo workflow-maker, o una hoja de partitura que se despliega) y se desliza de vuelta al cerrar. Al cerrar también fuerza un último sync de Título/Autor/BPM y un refresco completo de Vista Continua.
- **Header repetido quitado de Vista Continua**: el nombre de la canción y "funk · 95 BPM · N comp. · CHART CAMBIO 105" se repetían ahí (el nombre real ya vive arriba, en el header principal del DAW) — se dejó de mostrar esa fila; el ícono "✎ Editar secciones" que vivía en la misma fila también se sacó de la vista (el código de ambos queda intacto en el archivo, sin usar, por si hace falta de nuevo).
- **Barra de Figura anclada a sus controles**: vivía flotando cerca de la barra superior del DAW, lejos de Vista Continua y tapando otros controles — ahora se re-ancla, pegada al propio header de Vista Continua (junto al selector de vista), cada vez que el Chart renderiza y en cada resize de ventana.
- **Selector Bloques/Continua con íconos**: el botón de texto "Vista: Continua/Bloques" se reemplazó por dos íconos (grilla = Bloques, líneas = Continua tipo DAW) en un mismo grupo, el activo resaltado.
- **Sincronización LETRA Y COMPASES ↔ pentagrama**: bug real encontrado — un clic directo en la partitura (poner/quitar una nota) redibujaba solo ese canvas, pero nunca refrescaba la grilla de texto de esa misma sección, que quedaba desincronizada hasta que otra acción forzara un refresco completo. Corregido: ahora cualquier nota puesta o quitada con clic directo en la partitura se refleja al instante en LETRA Y COMPASES.
- **Editor cubre el header completo de Vista Continua**: el anclaje inicial cubría desde el cuerpo de canales hacia abajo, pero dejaba el header (con el selector de vista + la barra de Figura recién reubicada) visible por encima — se veían dos pentagramas a la vez. Se subió el borde superior del editor hasta cubrir ese header también, sin dejar ningún resto visible arriba.

Todo lo de la Parte 3 se verificó con Playwright en cada paso (sin errores de consola) antes de darlo por cerrado.

### Pendiente real al cierre de esta sesión
- **"Péndulo loco rotado durante la reproducción"** — reportado por Val en una ronda anterior de esta misma sesión, no se pudo reproducir todavía con la información dada (no se tocó código de transporte/playhead). Sigue abierto, esperando más detalle (qué botón de play se usó, qué se ve exactamente que falla) antes de tocar ese código a ciegas.
- La numeración "Cambio N" de las sesiones anteriores no se usó en esta — si se quiere mantener un solo hilo numerado hacia adelante, falta decidir si esta sesión se re-numera hacia atrás o si conviven los dos esquemas (por commit descriptivo vs. por número).

---


## Panel de batería, segunda entrega: «Créala», «Mejórala» y con palabras (2026-12-28)
- **Créala** (`js/ritmos-idea.js`): hace una batería nueva con el estilo de la canción, la fuerza que pide la parte (verso suave, coro fuerte) y el bombo donde cambian los acordes. Otra pulsada, otra distinta. Funciona sin internet ni llave.
- **Toda la canción**: una para cada parte, que crece del verso al coro. Se oyen y se afinan cambiando de parte, y se ponen todas de una vez. Un solo Deshacer las quita.
- **Mejórala**: suma golpes suaves, respuesta del bombo, hi-hat abierto, redoble y platillo. No quita ni mueve lo de la persona, y dice qué sumó.
- **Con palabras**: «más suave, con conga y sin platillos» se entiende en el equipo. Lo que no se entiende se le pide a la IA solo si ya hay llave conectada; viajan el pedido escrito, el ritmo, el estilo, el tempo y el nombre de la parte. Sin llave, lo dice y da ejemplos.
- Prueba: `node pruebas/ritmos-idea.prueba.js`. Sin probar: al oído y con la IA real (se probó con una respuesta simulada).

## Panel de batería, primera entrega (2026-12-28)
- El tercer botón del canal Batería abre el panel (`js/tambores.js`). Se empieza **con la boca** (el mismo Cántalo: sus golpes vuelven al panel), con un **ritmo listo** (18 géneros, 52 ritmos, `js/ritmos.js`) o **tocando** los tambores con el dedo, el teclado del computador o uno MIDI.
- Se afina en una cuadrícula: una fila por tambor, tres fuerzas, 1, 2 o 4 compases, vaivén, redoble al final y platillo al empezar. Se cambia de batería (acústica, rock, suave, electrónica) sin perder el ritmo. Percusión: conga, tumba, bongó, campana, claves, maraca, güiro, pandereta y palmas.
- Se oye sola o con la canción, y se pone en esa parte, en las parecidas o en toda la canción. Queda como una toma normal, con su ritmo adentro (`take.drums`) para volver a abrirla, y con el original de la boca. Deshacer la quita de una vez.
- Donde hay una batería del panel, la automática se calla: al tocar y al exportar. En práctica lenta vuelve la automática, porque lo grabado no suena lento.
- Práctica: el tono dice su nombre (F# +1), no solo cuántos medios tonos se movió.
- Pruebas: `node pruebas/ritmos.prueba.js`. Sin probar: al oído, iPad físico, teclado MIDI real, boca real dentro del panel.

## Un solo grabar, un solo play y cinco botones por canal (2026-12-28)
- **Se graba solo desde el botón rojo de arriba**, en el canal escogido y desde donde está la línea. La pantalla de la consola dice en qué canal va a entrar. Salieron el grabar del canal y el del menú.
- **Se oye solo desde el play de arriba.** Para oír un canal solo: sus audífonos y play.
- **Cinco botones por canal, contando ⋮**, del ancho del volumen, cada canal con lo suyo. Voz: silencio, solo, efectos, por dónde entra. Instrumentos: silencio, solo, cantarlo, efectos. Letra y melodía: silencio, solo, cantarla o tocarla, con qué suena. Chart: silencio, solo, orquesta, acordes sugeridos.
- **Efectos en todos los canales grabados** (`js/pedales.js`, tablero «otro»), y un pedal nuevo, **Tono**: graves, medios y agudos, de −12 a +12 dB.
- Pedidos del Owner por hacer: **autotune** («Afinar», de Natural a Robot, en la clave de la canción) y **editar nota por nota** el MIDI de un canal.

## Pedales para guitarras y voces (2026-12-28)
- **Una pedalera por canal** (`js/pedales.js`), en Guitarra y en cada Voz: se abre desde ⋮ (el Owner pidió no cargar el canal con otro botón); una luz en ⋮ avisa que hay pedales puestos. Guitarra: wah, compresor, saturación, chorus, trémolo, eco y reverb. Voz: limpiar graves, compresor, chorus, eco y reverb.
- **Sonidos listos:** Limpia, **Funk, Funk wah** (pedido del Owner), Balada, Blues, Rock y Cañón; Natural, Cálida, Íntima, Grande y Cañón. **«Guardar el mío»** guarda los propios en este equipo (aún no en la nube).
- Eco y trémolo van por figuras y siguen el tempo de la canción. La toma original no cambia: el efecto se pone al tocar y al exportar (canción y canales, con la cola del eco completa). Los pedales puestos se guardan con la canción.
- No se oyen mientras se graba: solo al reproducir. Los pedales reales del Owner entran por el Flow 8 y se graban con su efecto.
- Pendiente: la guitarra de los músicos (Orquesta), otros instrumentos, looper aparte. Por probar de oído.

## Tempo gemelo, teclas a color, hoja para imprimir y por dónde entra el sonido (2026-12-28)
- **Teclas con sus colores originales** (piano de madera, consola de cobre, etc.): `docs/icon/teclas/`. Se quitó el botón viejo del micrófono; lo útil que tenía (callar los músicos, copia en carpeta) pasó a la ventana de grabar.
- **El tempo es la pieza gemela de la botonera:** misma altura y una pantallita con la visual puesta, el idioma y la ayuda (`js/mandos.js`). La ayuda no abría en la versión publicada (nadie conectaba el botón): corregido.
- **La hoja para imprimir**, dentro de Exportar (`js/hoja.js`): letra con acordes o partitura de la melodía; imprime en blanco con cualquier visual y sirve para PDF.
- **Por dónde entra el sonido** (`js/entrada.js`): la primera toma pregunta (Flow 8 primero, o el micrófono), muestra el nivel y lo recuerda; vuelve a preguntar si el aparato se desconecta. Se cambia en ⋮. Los pedales del Owner entran por el Flow 8 y quedan grabados con su efecto.
- Por probar con aparatos reales: Flow 8 y pedales. Sigue: efectos por canal (guitarras y voces), primero con vista previa.

## El micrófono se suelta al terminar de grabar (2026-12-28)

- El Owner reportó que el estudio le dañaba el sonido del computador. Se encontró que el grabador de canales y el de la suite abrían el micrófono y no lo soltaban hasta cerrar la página, y lo pedían con cancelación de eco, que en muchos equipos pasa todo el sonido a calidad de llamada.
- Ahora se abre para la toma, sin procesar, y se suelta al parar. Grabando con parlantes, la música puede colarse en la toma: hay que usar audífonos, mejor de cable.
- Por confirmar con el Owner si era la causa de lo que oyó: al abrir, el estudio no toca el micrófono ni cambia la salida.

## Exportar la canción, y las teclas que se descuadraban (2026-12-28)

- `js/exportar.js` (botón «Exportar» en el Chart, «Exportar canción» en Guardar / compartir): la canción completa en WAV de 24 bits, cada canal por separado en un ZIP (todos del mismo largo y desde el compás 1), el MIDI de todos los músicos con letra y partes, y el proyecto en un archivo `.s936` con las grabaciones y sus originales. El proyecto se abre desde ahí o con 📂 en la Librería, y entra siempre como canción nueva.
- El audio se arma sin que suene, con los mismos motores y la misma mezcla; lo apagado no sale. La canción pasa por el limitador de la aplicación; los canales salen limpios.
- Las teclas se encogían unos 700 ms después de abrir, porque un estilo viejo (`v25ux-clean`) les ganaba a las de la grabadora. Ahora todas miden lo mismo en cualquier ancho y no cambian. El piano grande recibió su tecla y su sello.
- **Ojo con las pruebas:** la canción de prueba `isNewSong` hace fallar `app.js` a la mitad y esconde ese modo. Para probar la pantalla hay que usar una canción normal.
- Pendiente de probar con oídos y equipos reales: el WAV, el MIDI en GarageBand, y exportar una canción larga en el iPad (memoria).

## Grabadora «936 Studio», partes siempre a la vista y tres visuales nuevas (2026-12-28)

- `js/mandos.js`: la barra principal es una grabadora digital: teclas de vidrio todas iguales, el dibujo siempre dentro de la tecla, y una pantalla con carretes que giran, la parte, el compás y el tiempo. Al señalar una tecla, la pantalla dice qué hace. Está en todo el estudio; ⏮ inicio, ⏪ atrás y ⏩ adelante (un compás) salen en el Chart. Sostenido, corre; al soltar sigue sonando si venía sonando. Teclado: ← → Inicio y barra espaciadora. Mientras se graba no se puede saltar.
- El cuerpo de la grabadora y del tempo es luz y sombra sobre el fondo: toma solo el color de cada visual. El Play es verde azulado como los demás; sonando queda hundido, encendido y en pausa.
- Las figuras diseñadas para el estudio son las mismas, pasadas a luz de vidrio (`docs/icon/vidrio/`). Las originales siguen en `docs/icon/`.
- Una sola posición para toda la canción (`Studio936SuiteProChart.mandos`): la usan el ▶ general, el ▶ de cada canal, el micrófono y las dos vistas. El ▶ de un canal suena solo él desde la línea (o desde su grabación más próxima) y el Play grande para todo.
- La fila de partes y el cambio de vista ya no quedan tapados: dentro del Chart solo se mueve la hoja.
- La línea no tiembla: se clava al punto entero que de verdad corrió la hoja, y la columna de canales va en el mismo cuadro.
- Visuales nuevas: Océano, Cielo y Desierto (`js/visuales.js`).
- En pantallas angostas el encabezado se recoge dentro del Chart; antes en el celular no quedaba espacio para la canción.
- Sin probar: al oído, en un iPad o celular reales.

## Librería segura: nada se queda sin guardar (2026-12-28)

- `js/nube.js` decide qué sube, qué baja y qué se conserva; `suite-pro-library.js` lo usa. De cada canción se recuerda la huella que quedó igual aquí y en la nube.
- Lo hecho sin sesión o sin internet sube solo al entrar o al volver la conexión. Renombrar, duplicar, mover de álbum y borrar también llegan a la nube.
- Si una canción cambió en dos equipos, quedan las dos («versión de este equipo»). Antes de subir un guardado se mira la nube. Si dos equipos guardan casi en el mismo instante (menos de 5 segundos), todavía gana el último: eso se cierra con un cambio en el servidor.
- Lo borrado en otro equipo se conserva aquí, marcado, y no revive solo. Lo que es de otra cuenta en el mismo navegador no se sube a la propia.
- Dos copias en el equipo: la rápida (localStorage) y una grande (IndexedDB). Si la rápida se llena, manda la grande. Si no cabe en ninguna, avisa.
- Pantalla: línea de estado arriba de Composiciones y marca por canción (en la nube o solo en este equipo).
- Se quitaron del repositorio dos archivos de herramientas (15 MB) que se habían subido por error.
- Sigue solo en el navegador: álbumes, carátulas, audios importados y lo publicado en Escenario. Necesita cambios en el servidor (`studio936-composer-api`).

## Practicar para cantar y acompañarse, y mapas revisados (2026-12-28)

- La letra va arriba y grande, con cada acorde encima de la palabra donde entra. Debajo, el acorde de ahora con el que sigue más pequeño (sin texto), y el instrumento completo. Se quitó el mapa pequeño repetido.
- Las partes usan el mismo diseño de color del Chart (`Studio936Secciones.choose`), con ancho según los compases y el avance de la canción. Controles agrupados; en el iPad caben en una sola fila.
- Un mapa guardado que es de otro acorde ya no se usa ni en el Chart ni en Practicar ni al sonar (`fits`, `savedMap`): sale el normal de ese acorde. No se borra. Los colores puestos sobre el acorde completo se respetan.
- Revisión de todos los mapas de la aplicación en los 12 tonos (17 clases de acorde): guitarra y ukelele, bien. Bajo: salía con las cuerdas al contrario; corregido. Piano: aumentados, disminuidos 7 y m7b5 llevaban la quinta equivocada; corregidos.
- Arreglado: al cambiar de parte en Practicar, a veces no volvía la letra.

## La Clave mueve toda la canción (2026-12-28)

- La «Clave» de arriba (`js/tono.js`) cambia de una vez los acordes de la canción y los del Chart, los mapas con sus inversiones, la melodía, los solos y las líneas de bajo. Antes solo movía una copia de los acordes, fallaba con «Canción completa» y olvidaba la clave al recargar.
- Muestra la clave real (Am, Bm…): la oye en los acordes y la melodía, y desde que se cambia queda guardada con la canción (`clave`).
- Los mapas se corren por el diapasón. Los de cuerdas al aire no se pueden correr: se apartan (`mapasAparte`), se usa la posición normal y vuelven solos al regresar a un tono donde caben.
- El audio grabado no cambia de tono: el aviso dice qué canales se quedaron en el tono anterior. La batería no cuenta. Trae «Deshacer».
- Pendiente encontrado (de antes): en el menú principal, con «Canción completa» elegida, al pasar a otra sección se borra la frase de solo de la Intro.

## Una sola Práctica, en el botón del Chart (2026-12-28)

- El botón del Chart (arriba) abre el Chart y, con el Chart abierto, abre Practicar. «← Volver» regresa al Chart. Se quitaron los botones «Practicar» sueltos. Si en el Chart se ve una sola parte, se practica esa. Con la batería sigue saliendo su superficie de golpes (y ya no queda vacía si el Chart se abrió con otro instrumento).
- Se unieron las dos prácticas: el instrumento completo (piano de 4 octavas o diapasón) se ilumina con el acorde de ahora, muestra en borde el que sigue y, en las teclas, en amarillo la nota que se canta; debajo, la letra tipo karaoke. Las teclas y los trastes también se tocan. En «Qué ver» se puede volver al acorde de cerca.
- Estilo y tono (−6 a +6) solo para practicar: se cambian en el motor (`practice.tone`, `practice.style`) y la canción no se toca. Las digitaciones guardadas se corren con el tono; con cuerdas al aire se usa la del acorde nuevo. En otro tono, de lo grabado solo suena la batería.
- **El mapa es el del Chart, exacto** (`mapVoicing`): el puesto a mano en ese tiempo (inversiones y posiciones), si no el de la lista con la que se dibujó el Chart, si no el calculado. Vale mientras dura el acorde. Es lo que se ve en Practicar y lo que suena; antes la inversión solo sonaba en el primer tiempo. El mismo acorde en otra posición ahora sí cambia el mapa.
- Los mapas chicos del ukelele y el bajo ya dicen sus cuerdas (salían las de la guitarra).
- Pendiente encontrado: la «Clave» de arriba no mueve los acordes puestos por tiempo en el Chart ni la melodía, y falla con «Canción completa».
- Ideas del dueño: traer un MP3 y separar sus instrumentos en canales; pedales por canal; editor de notas; director musical con IA.

## Vista por secciones sin repetidos (2026-12-28)

- Un solo control por bloque: cerrado, los dibujos de lo que suena ahí; abierto, los canales con su nombre y un «+» debajo. Antes salían los íconos arriba, el «+» al lado y otra vez los canales. Bloque vacío: solo el «+».
- Los íconos son los mismos dibujos de los canales. Sale tenue lo que está puesto sin grabar o cuyo sonido no está en este equipo.
- Una grabación sin sonido en este equipo ya no se pinta como bloque lleno: lo dice con palabras.
- El título de la parte dice sus compases; se quitó el número de acordes, que salía mal (no contaba los puestos por tiempo).

## Cajón, bongó y electrónica (2026-12-30) — publicada

Pedido del Owner: cajón peruano con bulerías y flamenco, más bongó en salsa y bolero, y mejor música electrónica.

- **Cajón y palmas:** cinco sonidos grabados (grave, seco, suave, palma seca y palma sorda). En el panel de batería sale un cajón dibujado que se toca con el dedo, el mouse, las teclas Z X C V B o un teclado MIDI.
- **Ritmos nuevos:** Flamenco (rumba, tangos, bulería, remate), Afroperú (festejo, landó), Bachata, Merengue, Chachachá; Salsa «Bongó»; Bolero «Bongó» y «Repicado»; Hip hop, Drill, Amapiano, UK garage, Synthwave y Hardstyle. En total 104 ritmos nuestros (antes 71).
- **Dos baterías electrónicas:** Urbana (bombo largo: trap, reguetón, drill, dubstep, electro) y Club (bombo con pegada: house, techno, trance). La «Electrónica» de antes sigue igual.
- **Límite:** el estudio solo cuenta en 4/4. La bulería cabe con sus doce tiempos en un compás a tresillos, pero los acordes siguen contando en cuatro. Un compás de doce de verdad (y el 3/4 y 6/8 de pasillo y bambuco) es otra obra.
- **Arreglos:** el botón «Bateristas reales» se desbordaba y la fila de baterías se salía en el celular.
- **Pruebas:** `ritmos`, `ritmos-idea`, `pantalla/cajon`. Falta el oído del Owner.

## Bateristas reales (2026-12-30) — publicada

Pedida por el Owner: buscar baterías ya tocadas y ponerlas. Se abre en el panel de batería, encima de «Ritmos listos».

- **Qué trae:** 487 ritmos y 646 remates (redobles) tocados por 10 bateristas. Se filtran por género, velocidad, fuerza y palabra; primero salen los de un tempo parecido al de la canción. Cada tarjeta dibuja platos, toms, redoblante y bombo. Un toque lo oye en bucle, al tempo de la canción; «Otro pedazo» trae otros compases de la misma toma.
- **Remate:** se suma al ritmo que haya y suena al final de la parte («De baterista», en la barra). Escoger Sin redoble, Corto o Largo lo quita.
- **Se siente tocado:** cada golpe guarda su fuerza y su demora (`lag`, en pasos). Si la toma entera iba corrida, se centra para que caiga con la banda. En la cuadrícula se edita igual; un golpe puesto a mano va sin demora.
- **Fuente:** Groove MIDI Dataset v1.0.0, Google LLC, CC BY 4.0. El crédito está al pie de la biblioteca y en `js/baterias/CREDITOS.md`; no se quita. Quedan por fuera 12 tomas que no van en 4/4, 4 casi vacías y una repetida. Redobles más rápidos que la cuadrícula se simplifican.
- **Por dentro:** `herramientas/bateristas.js` arma `js/baterias/bateristas.json` (0,5 MB, se baja al abrir la biblioteca); `js/bateristas.js` la muestra; `js/ritmos.js` entiende `lag` y `tail`.
- **Pruebas:** `pruebas/bateristas.prueba.js` y `pruebas/pantalla/bateristas.pantalla.js`. Falta oírla con oído de músico.

## Entrada en video (2026-12-30) — publicado

El Owner hizo el video en Google Flow (4 segundos, un estudio frente al mar) y escribió cómo se porta. El video no trae texto: el logo y «Composer Station» los pone la aplicación encima.

- **Cuándo sale:** completa la primera vez del día (unos 6 segundos), después una de 2 segundos con la última imagen y el logo. Una vez por pestaña: abrir otra canción recarga la página y no la repite. «Saltar», Escape, Enter o espacio la cierran.
- **Si algo falla:** si el video no carga o tarda más de 3 segundos, se entra directo. Con «reducir movimiento», solo el logo quieto.
- **Ajustes** (menú de visuales, «Entrada en video»): apagarla, sin sonido (de fábrica), el sonido del video o «Mi música», con el segundo en que empieza. La canción se queda en el equipo (IndexedDB `s936_bienvenida`) y pide confirmar que se puede usar.
- **Archivos:** `js/bienvenida.js` (va de primero en la página) e `img/entrada/`, cada video en WebM y MP4 con menos de 4 MB. El de celular es un recorte vertical del mismo video. El ajuste se llama `studio936_entrada`, sin `s936_`, porque «Canción nueva» borra lo que empieza así.
- **Marca del piano:** en la imagen fija que mandó el Owner se lee la marca; por eso no se usa. En el video no se alcanza a leer.
- **Pruebas:** `pruebas/bienvenida.prueba.js` y `pruebas/pantalla/bienvenida.pantalla.js`. Las demás pruebas de pantalla la saltan (`correr.js`).

## Sala de producción: mezclar y masterizar (2026-12-30) — publicado

Aprobada en la maqueta (`maquetas/produccion/`). Se entra con «Producir», al lado de «Exportar».

- **Mezclar:** cada canal es un dibujo en una sala. A los lados es el paneo; cerca o lejos, el ambiente. Cada uno tiene volumen, tono de tres puntos y «Volumen parejo»; en la voz, «Los demás le abren espacio». La primera vez llega con una mezcla hecha, y «Deshacer» vuelve a como sonaba en el estudio.
- **Masterizar:** cuatro caracteres, todos a −14 LUFS y pico real de −1 dB. Compara mezcla, máster y una canción de referencia al mismo volumen. Avisa si en mono se pierde o si quedó muy apretada. «Otros equipos» es una idea aproximada y no cambia el archivo. Descarga WAV de 24 bits.
- **Por dentro:** `js/exportar.js` (`stems`) arma cada canal al centro y sin su volumen; `produccion/src/motor.js` los suena con la misma mesa en vivo y para el archivo; `js/master-cuentas.js` mide y masteriza en un trabajador (`js/master-trabajo.js`); `produccion/src/mezcla.mjs` decide la primera mezcla. Se guarda con la canción (`produccion`, en `js/song-voz.js`). La referencia no se guarda ni sale del equipo.
- **Pruebas:** `pruebas/master.prueba.js`, `pruebas/mezcla.prueba.mjs`, `pruebas/pantalla/estudio.pantalla.js` (mide el archivo descargado) y `produccion-tamanos.pantalla.js`. Falta oírla con oído de músico, y probarla en un iPad de verdad con una canción larga: cada canal ocupa memoria.

## Cántalo nuevo: se canta una vez y salen tres cosas (2026-12-30) — publicado

- **Dos momentos.** Primero se canta (instrumento grande, un botón rojo, de dónde viene el sonido). Después se arregla (pentagrama grande, una herramienta a la vez, una sola barra abajo). Lo de arriba (tempo, tonalidad, dónde queda) se abre solo al tocarlo.
- **Tres cosas en la canción**, con su casilla: el instrumento en su canal, la voz en un canal de voz (afinada, con su original; se sigue en «Afinar mi voz») y la letra con su melodía en «Letra y melodía». La melodía que ya estaba escrita no se cambia sin preguntar. «Quitar» devuelve todo como estaba. Actualizar no repite nada.
- **La voz sigue la partitura:** cada nota manda sobre el pedazo de voz del que salió. Si se mueve una nota, la voz se afina a esa.
- **La letra** sale con la misma IA del karaoke (hace falta cuenta con ese permiso e internet; solo viaja el audio cantado). Sin eso, se escribe a mano y cada sílaba va a su nota. Se corrige toda en «Letra» o por sílaba en la nota.
- Archivos: `cantalo/src/letra-notas.mjs` (letra y notas, cuentas puras), `cantalo/src/voz.js` (afinar y oír), `sesion.js`, `App.jsx`, `js/suite-pro-cantalo.js` (`deliverVoice`, `canHear`, `hear`).
- Pruebas: `cantalo/pruebas/letra-notas.prueba.mjs` y `pruebas/pantalla/cantalo.pantalla.js` (con una voz falsa y el servicio de letra imitado). **No probado:** el servicio real de letra, ni un micrófono, Flow 8 o MIDI de verdad.

## Canales parejos y barra de notas (2026-12-28)

- De lo global a lo fino (regla del dueño): el tempo está solo arriba, los compases en cada parte y abajo los canales. Se quitó el tempo repetido junto a ⏮.
- Barra de notas: vive en la cabecera del Chart con el mismo porte que las partes, notas dibujadas, nombre y duración de la escogida, y deshacer. Las corcheas, tresillos y semicorcheas sueltas ahora se dibujan con su corchete (antes se veían como negras).
- Todos los canales llevan lo mismo y en la misma columna: ▶ escuchar, solo, silencio, lo propio del canal (Orquesta en Chart, Cántalo en instrumentos, Grabar en Voz) y ⋮; debajo, su volumen. En el ⋮ de los instrumentos: grabar aquí, traer archivo, pegar, L/R.
- El Chart es un canal de verdad (`chart` en la mezcla): volumen, lado, solo y silencio reales, respeta el solo de los demás y se guarda con la canción. Antes su volumen solo apagaba o prendía, y su solo no callaba los canales grabados.
- La tarjeta con el dibujo también sale en Letra y melodía.
- Ideas: editor de notas por canal (lo tocado o traído por MIDI queda hoy como audio) y director musical con IA.

## Dibujos nítidos y mapa de la canción (2026-12-28)

- Íconos en vector (`img/ico/*.svg`, reemplazan `img/instrumentos.webp`): nítidos a cualquier tamaño. Regla del dueño: los canales llevan el instrumento solo; el Chart, al artista que lo toca; Voz, a una persona cantando. Saxo, trompeta, acordeón, banjo y ukelele aún no tienen artista: en el Chart sale el instrumento.
- La fila de partes (`js/secciones.js`) ahora es el mapa de la canción: color por tipo, compases y ancho según el largo. Desde ahí se edita, mueve, quita (clic derecho, mantener presionado o «⋮»), se ordena arrastrando y se agrega con «+». Se quitó la cajita ☰ «Secciones de la canción» del Chart.
- Se quitó el sello «BRIDGE CAMBIO 96». El botón de Grabar tiene su propio ícono.

## Una parte a la vez, visuales y detalles (2026-12-28)

- Filtro de partes único (`js/secciones.js`): fila de botones en el Chart (lineal y bloques) y en el editor de la canción. Un toque deja sola una parte, otro suma; «Todas» las devuelve. Se guarda por canción, no toca la estructura, y ▶ toca lo que se ve. Practicar siempre ve la canción completa.
- «Coro» y «Coro BIS» se filtran, editan y borran por separado (antes contaban como la misma).
- Visuales de todo el estudio (`js/visuales.js`, botón ◐ abajo a la derecha): Oscura, Suave, Clara y Alto contraste. Pianos, mástiles, fotos e íconos conservan sus colores. Se guarda en el equipo.
- Íconos (`js/iconos.js`, `img/instrumentos.webp`): cada canal lleva el dibujo de su instrumento, en línea fina y sin fondo; el del Chart cambia con el instrumento escogido. Seis salen de los dibujos del dueño (piano, guitarra, bajo, violín, chelo, cuerdas); los demás están trazados en el mismo estilo. Con el mouse encima sale en grande.
- Barras de desplazamiento finas en todo el estudio.
- En el editor, la barra suelta de Figura se esconde (el editor trae la suya y le tapaba la ✕).
- Pruebas: `pruebas/secciones.prueba.js`.

## Práctica: un solo panel abierto a la vez (31 dic 2026, publicada)

- «Ver», «Oír» y «Compases» quedaban abiertos juntos, uno encima del otro. Ahora abrir uno recoge el que estaba, y cada uno se suelta con su propio botón. El instrumento y el estilo también cierran «Ver» y «Oír».
- Lo que se marcó para repetir no se pierde al recoger «Compases».
- Prueba: `pruebas/pantalla/un-panel.pantalla.js`.

## Guía de usuario nueva (31 dic 2026, publicada)

- **Pedido del Owner:** que se vea como la de Autopilot, con fotografías reales y una barra. Maqueta aprobada: `maquetas/guia/`.
- **Qué es:** el botón «Ayuda» abre `guia/` (React). Barra con 17 temas en cinco grupos, buscador sin tildes, tarjetas con pantallas reales y respuestas rápidas. Cada tema oscurece la pantalla y alumbra el botón que hay que tocar, paso a paso, y un botón lleva a esa parte del estudio. En el celular la foto se acerca al botón. Textos en español e inglés.
- **Fotos:** las saca solas `herramientas/guia-fotos.js [escena…]` abriendo el estudio con una canción inventada («Luna de enero»), y mide dónde está cada botón (`guia/src/marcas.json`). Si una pantalla cambia, se corre su escena, se compila la guía y se sube el `V` de `js/guia.js` y de `guia/src/main.jsx`.
- **Falta:** las fotos son de la pantalla en español también para el inglés, porque Cántalo, la Librería, la Consola y los demás solo existen en español; el texto en inglés traduce cada botón.
- **Salió la ayuda vieja** (versión 25): `js/help.js`, su ventana en `index.html` y los parches en `app.js` e `i18n.js`. Sigue en el historial, en el commit `d3ab636`.
- **Dos arreglos pequeños que aparecieron al tomar las fotos:** en la Caja de ritmos, «Repetir solo» se montaba sobre las perillas en pantallas bajas; en Cántalo, un letrero se montaba sobre su barra.
- Pruebas: `pruebas/guia.prueba.mjs` y `pruebas/pantalla/guia.pantalla.js`.
- Tema nuevo, «Empezar una canción» (31 dic), con dos fotos; van dieciocho.

### El manual al día (1 ene 2027, publicado con el sí del Owner)

- **Pedido del Owner:** «Importante que el manual se vaya actualizando, ¿no?». El manual es esta guía.
- **Cinco temas nuevos**, van veintitrés: «Tu nombre de artista», «Calíope, tu ayudante», «Una banda que te sigue», «Mi nube» y «Conectar mi equipo». Tres respuestas rápidas nuevas: cambio de computador, contraseña olvidada y grabación atrasada.
- **Corregido lo que ya no era cierto:** decía que los audios quedan solo en el equipo (ya suben a Mi nube) y nombraba mal el aviso de «Listo para usar sin internet». «En el iPad y sin internet» dice ahora qué funciona sin conexión. «Enviar a revisión» muestra en qué va la canción y «Mis ganancias».
- **Fotos:** todas tomadas de nuevo, con el encabezado del artista, Calíope y «Conectar».
- **Lo apagado no se promete:** conversar con Calíope depende de que esté encendida y del permiso de la cuenta; «Mis ganancias» está vacía por ahora; «Olvidé mi contraseña» solo si aparece; las tiendas todavía no. El menú de los dueños no sale.
- **Para que siga al día:** la regla está en `CLAUDE.md`, y `pruebas/guia.prueba.mjs` falla si una aplicación nueva no tiene tema o si la guía nombra un botón que ya no existe con ese texto. No detecta un paso que cambió de orden ni una foto vieja: eso lo mira quien hace el cambio.
- **Calíope** aprende de la guía: su cuaderno del servidor se armó otra vez. Se publica primero el estudio y después el servidor, para que no mande a un tema que todavía no existe.
- **Al prender algo** (Calíope, correos, tiendas, separar canales), corregir su texto en la guía.
- **Visto al tomar las fotos, y corregido en el PR 104:** en Practicar, a 1366 px de ancho y con un instrumento de nombre largo («Guitarra española»), su botón tapa el nombre del artista. En la cabina, con una sola guitarra, su dibujo tapa el letrero «Invitar un bajo».
- **Pruebas:** `guia.prueba.mjs` y `guia.pantalla.js` (los veintitrés temas y a dónde lleva cada uno; computador, iPad y celular, en Chromium). **Sin probar:** iPad y celular de verdad.

## La pantalla de acordes (31 dic 2026, publicada el 1 ene 2027)

- **Pedido del Owner:** «¿cómo mejorarías esa pantalla de donde hacemos los acordes de guitarra, de piano o de ukelele? Tienes lo que necesitamos todo, pero podrías mejorar el diseño, que quede guau». La de hoy es `showBeatPop` en `js/suite-pro-chart-v260-cambio100.js`.
- **Maqueta:** `maquetas/acordes/` (`armar.sh`; `#piano`, `#ukulele`, `#bass`). De la familia de la cabina: ocupa la pantalla, con el instrumento en el centro (madera, trastes de medida real, cuerdas que vibran) y nota, calidad, oír y aplicar a la derecha.
- **Se queda todo lo de hoy:** 7 notas, 3 alteraciones, 17 calidades, las 5 formas y la Librería, poner notas a mano y que cambie el nombre, al aire y callar por cuerda, traste inicial, Acorde, Arpegio, Aplicar y Cancelar. Las cuerdas van como están (grave arriba, cejuela a la derecha). Los mapas de `datos.json` se sacaron del Chart de verdad. Sale solo el botón «Correr autotest» de la Librería, que era para nosotros.
- **Nuevo:** cada nota lleva el color de lo que hace (raíz, tercera, quinta, séptima, color); cada forma muestra su dibujo; se pasa el dedo por la boca y rasguea; suena siempre con el instrumento que se ve (la de antes usaba el sonido escogido arriba en el estudio); arriba, los acordes de la parte, para oírla y pasar de uno a otro, y todo queda pendiente hasta «Aplicar»; inversiones y más octavas en el piano; otras alturas en el ukelele (`js/mapas-acordes.js`); y el instrumento se cambia ahí mismo.
- **Fallas de la pantalla de antes, corregidas en la nueva:**
  - La Librería muestra casi siempre el mismo dibujo con otro nombre: 50 filas por acorde y solo de 7 a 16 dibujos distintos en Do y Do sostenido. «Por I» y «Por III» pueden dar el mismo mapa. La maqueta los muestra una vez y lee entrada, drop y cuerdas del dibujo mismo.
  - Una cuerda callada puede verse también «al aire», porque `Number(null)` da 0 (se ve en el bajo, Am7).
- **Para el iPad:** el instrumento es un solo dibujo en píxeles medidos; puntos, cuerdas y zonas de toque salen de la misma cuenta. Medido en Chromium a 1864, 1194, 834 y 390: cada punto cae en su cuerda y su traste. Cada botón lleva `data-guia`, para que Calíope lo pueda señalar.
- **Construida con el sí del Owner:** «Me gusta mucho. No se te olvide el React y el flex. Y que cuando yo cambie de un instrumento a otro no quede montada una figura sobre la otra. Eso es muy importante. Y qué bueno que tenga toda la teoría musical que yo había puesto».
  - **Dónde:** aplicación React `acordes/`, su puerta `js/pantalla-acordes.js` y el puente `chordMaker` del Chart. Reemplaza a `showBeatPop` y a la ventana vieja de la Librería, que salieron del Chart con sus estilos (más de mil líneas). Se abre desde las dos vistas del Chart y desde «Melodía y acordes».
  - **La figura montada:** pasaba en la maqueta. El dibujo grande y el mástil chiquito tenían la misma llave de React, y el instrumento viejo se quedaba debajo del nuevo. Ahora cada pieza lleva la suya, y lo que suena del anterior se calla. Corregido también en la maqueta.
  - **La teoría es la del Chart:** la pantalla no tiene copia, le pregunta a él. Los 17 tipos en las 17 notas dan los mismos mapas que antes. Un nombre que no está en los botones (Cmaj9) se guarda tal cual.
  - **Al aplicar:** cada instrumento guarda su digitación. Si cambió el acorde, se quita la del acorde anterior en los otros instrumentos. El compás siguiente conserva el suyo. Queda un aviso con «Deshacer»; al cancelar, uno con «Seguir con mis cambios».
  - **Pruebas:** `pruebas/pantalla/acordes.pantalla.js` (1864, 1194, 834 y 390) y, en el motor de Safari, `QUE=acordes node pruebas/pantalla/safari.js`. La guía de usuario ya muestra la pantalla nueva.
- **Unida con Calíope (1 ene 2027):** Calíope señalaba los botones del editor viejo; ahora señala los de esta pantalla por su `data-guia`, hasta «Aplicar». Su franja y su panel quedan al lado y se pueden usar con los acordes abiertos. Si ella cambia la canción, la pantalla la vuelve a leer. En pantallas angostas su botón flotante se esconde mientras tanto, para no tapar «Aplicar». El acomodo depende del espacio que queda, no del tamaño del navegador (`@container`).
- **Sí del Owner para publicar** el 1 de enero de 2027. **Sin probar:** iPad y celular de verdad, y su oído. En el celular acostado hay que bajar para ver todo el mástil.

### Dentro del estudio (1 ene 2027, publicado con el sí del Owner)
Pedido del Owner después de usarla: «fantástico como te quedó. Lo único es que cuando le doy clic, él me tapa todo el aplicativo». El diseño es el mismo; lo que cambia es dónde vive.
- **Los mandos quedan a la vista y vivos.** La pantalla empieza donde termina el encabezado (`--s936ac-top`, medido con ResizeObserver) y deja de atrapar el teclado. ▶ toca la canción desde el acorde abierto (`chordMaker.point`) y en la fila se prende el que va sonando. Si se oye la parte aquí, la canción para, y al revés: nunca dos músicas.
- **Las partes, sin salir.** La fila de colores pasa de Verso a Coro. Los cambios se guardan por parte, compás y tiempo, así que «Aplicar» los deja todos juntos y «Deshacer» los devuelve todos. Las partes repetidas comparten acordes y salen una sola vez.
- **Lo de arriba se sigue.** Cambiar el instrumento, la parte o la clave se ve de una; lo pendiente cambia de tono con la clave. Grabar, Componer, Studio, Practicar, consola, piano y Librería cierran los acordes, con «Seguir con mis cambios» si había algo pendiente.
- **Donde falta alto** se recoge lo que no sirve para hacer acordes y vuelve al cerrar: acostado (menos de 860 de alto), el título y los menús de la canción; parado y en celular quedan solo los mandos.
- **Prueba:** `pruebas/pantalla/acordes-dentro.pantalla.js`, en seis tamaños. **Sin probar:** iPad y celular de verdad, y la aplicación de Windows instalada (se probó su tamaño de ventana).
- **Con el tiple:** la canción suena con él y los acordes abiertos. Ya tiene su dibujo: «El mástil del tiple».

## Con qué suena la melodía (31 dic 2026, publicada)

- El canal «Letra y melodía» tenía su propia lista, corta, con «Acordeón» repetido y sin la gaita macho. Ahora usa la misma de la práctica (`escoger/src/catalogo.mjs`): un instrumento nuevo aparece en los dos lados.
- Se escoge en una ventana React: las siete familias con su dibujo a la izquierda y sus instrumentos a la derecha, cada uno con su botón para oírlo. Es la misma desde la fila, el editor grande y el teclado: `Studio936Escoger.sound(botón, { title, now, pick, halt })`.
- El botón de la fila muestra el dibujo del instrumento escogido.
- **Prueba:** `pruebas/pantalla/suena.pantalla.js`. **Falta:** el oído del Owner.
- **Idea, sin aprobar:** la misma ventana para el instrumento y el estilo de arriba, y para el «+» de agregar canal, que todavía son listas del navegador o dibujitos pequeños.

## Empezar una canción (1 ene 2027, publicada)

- Maqueta aprobada: `maquetas/empezar/`. Después del video sale «¿Qué hacemos hoy?», una vez por pestaña: seguir la última canción, o empezar con un ritmo, cantando o en blanco. Se apaga con «Preguntarme cada vez que entro». En Librería → Composiciones, el botón principal es «Empezar una canción» y abre lo mismo; también el de «Nueva canción» de Componer (salió `openNewSongModal`).
- **Con un ritmo:** los 24 estilos (eran 22), para oírlos antes con sus propios acordes. Se cambian el nombre, el tono y el tempo, y si está sonando se oye el cambio. **Cantando** deja un verso de 8 compases y abre Cántalo. **En blanco**, una hoja limpia.
- **Formas, acordes y tonos:** `empezar/src/plantillas.mjs`, estilo por estilo. Salsa en La menor con montuno; cumbia en Re menor con gaitas, de tónica y dominante; bolero en Do mayor con el cuarto grado menor en el coro. Los tempos salen de `libreria/src/banda.mjs`; el estudio no pasa de 160, así que el drum and bass llega hasta ahí. **Los juzga el Owner con su oído.**
- **Nace en Composiciones:** `js/empezar.js` guarda primero la abierta, sin preguntar (`beforeNewSong(nombre, true)`; solo pregunta si no se pudo guardar), agrega la nueva y la abre. La canción de muestra sin tocar no se guarda ni cuenta como «Sigue donde ibas» (`isSample`).
- **Cambiar el nombre no la duplica:** el proyecto lleva el número de su canción (`cancionId`) y `openItem` la reconoce por él. Una copia hecha con «Duplicar» recibe el suyo.
- **«Solo el ritmo»:** la marca `ritmo` viaja con la canción (`js/orquesta.js`). Donde no hay acorde suenan la batería y la percusión; al poner un acorde entra la banda. También sale al exportar. Las canciones de antes sin acordes siguen en silencio.
- **El autor** de una canción nueva es el nombre de la identidad del artista (`identidad/`) y, si no hay, el de la cuenta. Nunca un nombre fijo.
- **Por dentro:** React en `empezar/`, puerta en `js/empezar.js`; se baja mientras corre el video.
- **Pruebas:** `pruebas/empezar.prueba.mjs`, `pruebas/pantalla/empezar.pantalla.js` y `empezar-tamanos.pantalla.js` (computador, iPad de lado y parado, celular), y `empezar-safari.js` en el motor de Safari.
- **Sin probar:** al oído, iPhone y iPad de verdad, y cantar con un micrófono real.

## Reguetón, norteña y despecho (1 ene 2027, publicada con el sí del Owner)

- **Pedido del Owner:** sumar lo que más se vende: reguetón, norteña mexicana y despecho colombiano. Ahora son 24 estilos. Salen en «Empezar una canción», en Estilo, en la banda de la consola, en el panel de batería, en el Looper y en la Caja.
- **El reguetón ya estaba, escondido:** se llamaba «Dembow». Ahora dice «Reguetón» en todas partes (por dentro sigue siendo `dembow`, para no dañar canciones guardadas). Además, la canción tocaba una batería vieja, distinta de la que se oía al escogerlo: bombo en tres golpes y caja en dos. Ya suena igual en los dos lados, con la batería Urbana. **Cambia también en las canciones de dembow ya guardadas**, menos donde la persona escribió su propia batería.
- **Norteña** (Sol mayor, 112): contrabajo en cada tiempo, bajo sexto en medio, tarola y acordeón a dos voces que contesta al final de cada frase. El bajo sexto es la guitarra de acero: no hay uno grabado.
- **Despecho** (La menor, 120): bajo y guitarra derechos, requinto a dos voces, cuerdas y trompetas que contestan en el coro (`coro` y `dos` en `js/orquesta.js`). El requinto es la guitarra española.
- **Solo en 4/4:** los valses norteños y las rancheras en 3/4 no están. El estudio ya cuenta en tres (sección «Bambuco y pasillo»): para agregarlos falta su banda y su ritmo.
- `nivel` en `js/orquesta.js` sube a un músico que queda por debajo; se midió con la banda de la consola.
- La batería que se baja al exportar es la que suena (`drumKit`), no la que decía el estilo viejo.
- **Sin probar:** al oído. Acordes, tempos y melodías los juzga el Owner.
- **Ideas sin construir:** corrido tumbado, vallenato, bachata y merengue (estos dos ya tienen ritmo de batería, falta la banda).

## Estudio final (31 dic 2026, publicado)

- **Aprobado por el Owner:** el flujo componer → preparar → mezclar → masterizar → entregar → revisión → publicar, con «consolas de treble, de cambio de voces, de canales», y el motor profesional como conector: «el que quiera pagar, paga».
- **Una sola puerta:** el botón Studio. Salió «Producir». Se vuelve siempre al paso donde se iba.
- **Preparar** (`js/preparar-cuentas.js`, `js/preparar-trabajo.js`, `produccion/src/preparar.mjs`): oye cada grabación y dice qué encontró: ruido, zumbido, respiraciones, eses, notas fuera de tono, coros a destiempo y sonido saturado. «Arreglar todo» o perilla por perilla. Cambio de voz (grave, aguda, doblada, radio, robot) y coros con la misma voz. **La grabación nunca se toca:** se guarda cómo arreglarla y se rehace al abrir. Se limpia antes de los pedales (`stems` de `js/exportar.js` entrega la toma seca y cómo pasarla por ellos).
- **Mezclar:** tono de cinco puntos (antes tres; las mezclas viejas suenan igual), una mezcla distinta por parte y cuatro lugares. Lo de cada parte se guarda solo si cambia (`parts`).
- **Masterizar:** nuestro máster de siempre. Al lado, el motor profesional: pide permiso antes de enviar, trae 30 segundos y se compara a ciegas al mismo volumen. Habla con `/api/motor` del servidor (`src/motor.js`, publicado primero). Sin la clave dice que todavía no está conectado.
- **Entregar:** pruebas del archivo, versiones (instrumental, solo la voz, corta de 30 segundos), un .zip con los créditos y «Enviar a revisión». **Vistos buenos** (idea del Owner): grabación, mezcla, máster y dirección escriben su nombre y aprueban con un clic; si algo cambia después, se avisa. Se guardan con la canción, en un solo equipo.
- **Si la revisión pide un cambio:** en «Mis lanzamientos» salen «Arreglar la canción» y «Arreglar en el Estudio».
- **Pruebas:** `pruebas/preparar.prueba.js`, `pruebas/mezcla.prueba.mjs`, `pruebas/pantalla/estudio.pantalla.js` y `produccion-tamanos.pantalla.js` (1366, 1194, 834 y 390).
- **Sin probar:** el oído del Owner con voces reales (limpieza, cambio de voz y coros), iPad y celular reales, y RoEx de verdad.
- **Por decidir (Owner):** que cada persona apruebe desde su propia cuenta y que los créditos viajen con el lanzamiento. Hoy la revisión recibe solo el máster; los créditos van en la descarga.

### La propuesta (31 dic 2026)

- **Pedido del Owner:** revisar la opción «Estudio» y proponer la etapa final, entre los canales y la revisión.
- **Lo que hay hoy:** el botón Studio y «Producir» abren la misma sala de producción (Mezclar, Masterizar y «Enviar a revisión»), publicada el 30 y el 31 de diciembre. Se corrió su prueba de pantalla: abre, mezcla, saca el WAV de 24 bits a −14 LUFS y −1 dB. El Estudio de antes tenía baterías, mezclador, grabador y MIDI en un panel que ningún botón mostraba; salió en la limpieza y está en el commit `7e506a3`. No masterizaba.
- **Maqueta:** `maquetas/estudio-final/` (`armar.sh`). Crece sobre la sala de hoy, con cuatro pasos:
  1. **Preparar** (nuevo): el estudio dice qué encontró en cada canal y lo arregla. Junta «Limpiar» y «Afinar», que ya existen para la voz. Falta construir: oír todos los canales, quitar zumbido a instrumentos, emparejar coros y avisar de lo saturado.
  2. **Mezclar:** la sala de hoy, más la mezcla por partes y el lugar (cabina, sala, teatro, iglesia).
  3. **Masterizar:** el de hoy, más un motor profesional para escoger, y la comparación a ciegas.
  4. **Entregar** (nuevo): medidas, versiones (completa, instrumental, solo voz y corta) y el formulario de revisión que ya existe.
- **Una sola puerta:** se propone dejar el botón Studio y quitar «Producir», que hace lo mismo.
- **Motores que se pueden conectar** (leído en sus páginas el 31 dic, sin probar ninguno):
  - **RoEx Tonn:** máster 2,20 USD por canción, mezcla de canales 2,50, limpiar un canal 0,10. Bajan con paquetes grandes. La muestra de 30 segundos del máster es gratis. Sin mensualidad; los créditos vencen a los 12 meses. La clave la aprueban ellos. Sus condiciones dejan usar lo enviado para «mejorar» su servicio: preguntar por escrito si entrenan con las canciones.
  - **LANDR:** desde 2,50 USD por canción; hay que hablar con ventas.
  - **Dolby.io:** la dirección de su documentación de máster ya lleva a otro producto; no contar con él.
- **Por dentro, si se aprueba:** el motor se llama desde el servidor, con la clave en Cloudflare. La canción sale del equipo, así que se pide permiso antes. Nunca se cobra sin avisar.
- **Falta:** el sí del Owner, y su oído para saber si un motor de pago suena mejor que el nuestro.

## La cabina del Estudio (31 dic 2026, publicada con el sí del Owner)

- **Pedido del Owner**, después de probar el Estudio publicado: «Yo me imaginaba el estudio como otra cabina, donde yo ya después de que la he creado la paso y la recibo y ahí hago maravillas». Después pidió herramientas «absolutamente poderosas» de edición: «un productor graba demasiadas cosas, puede cortar, cambiar, fade». Aprobó la cabina y la mesa de edición sobre la maqueta (`maquetas/cabina/`).
- **Pasar:** el botón Studio pregunta y envía una copia con todos los canales y todas sus tomas. En el DAW se sigue componiendo. Si la canción cambia, el Estudio lo dice y ofrece pasar la versión nueva: llega el sonido nuevo, la mezcla se conserva y los vistos buenos se dan otra vez.
- **Sala («Mis canciones»):** todas las canciones que han llegado, con el paso en que va cada una y lo que le falta. «Traer otra canción» abre una de Composiciones. Quitar pide dos toques y no toca la canción del DAW.
- **Cabina:** ventana a los músicos (se arrastran), consola con un control por músico y mezcla por partes, y las máquinas del músico escogido: limpiador, afinador, tono, volumen parejo y cambio de voz. «Original» y «Con máquinas» cambian sin parar el sonido. Con pocos canales salen puestos para invitar un bajo o una batería, y «Es una voz» cuando el estudio no la reconoce. Reemplaza Preparar y Mezclar: los pasos son Cabina, Máster y Entrega.
- **Tomas y cortes:** en cada frase se toca la mejor toma y queda armada «La elegida». «Escoger lo mejor» pone la más afinada. Cada pedazo se parte, se mueve, se recorta, se duplica, se calla, se pone al revés, se funde, y cambia de volumen, tono y duración. «Cuadrar al ritmo» lleva a su tiempo lo que entró corrido. La línea amarilla es el volumen a lo largo de la canción; un punto nuevo solo cambia la parte que se está mirando. «Sumar una toma» trae otro canal del mismo instrumento como toma.
- **Nota por nota:** cada nota se arrastra, con su corrida, su vibrato y su volumen. «Afinar todo» lleva a su sitio las amarillas.
- **Nada se pierde:** las tomas y el original quedan guardados, «Como llegó» deja el canal como entró, y todo se puede deshacer.
- **Dónde está:** `produccion/src/` (`motor.js` lo que pasa, `sala.js` la copia en el equipo, `cinta.mjs` cuentas de la edición, `Sala.jsx`, `Cabina.jsx`, `Mesa.jsx`, `main.jsx` máster y entrega) y `js/editar-cuentas.js` (estirar, subir de tono y fundir).
- **Medido en el navegador de pruebas:** una canción de 4:28 con diez canales pasa en 24 segundos, abre en 12, se arregla en 12 y el máster toma 32. La base del navegador ocupó 417 MB con ella.
- **Pruebas:** `sala`, `cinta`, `editar`, `mezcla`, `preparar` y `afinar` en `pruebas/`; y de pantalla `vuelve` y `vuelve-pasa` (al volver no se rehace), `cabina`, `cabina-mas` (canción entera, invitar, juntar y quitar), `estudio` (máster, motor y entrega) y `produccion-tamanos` (1366, 1194, 834 y 390).
- **En iPad (31 dic, captura del Owner):** en el Estudio publicado los dibujos de los instrumentos salían corridos a la derecha. Safari acomoda mal los dibujos HTML metidos dentro de un SVG (`foreignObject`). La cabina ya no los usa. Al probarla en el motor de Safari salieron otras tres cosas, ya corregidas: los controles de volumen se veían todos a la misma altura (ahora los dibuja el estudio), las pantallitas de las máquinas salían pequeñas y en el iPad parado los botones se montaban. `pruebas/pantalla/safari.js` lo revisa todo en ese motor.
- **Volver abre enseguida (1 ene 2027, publicada con el sí del Owner).** Pregunta del Owner: por qué al ir del DAW al Estudio «siempre vuelve a cargar todo». Se soltaba la memoria a los tres minutos y al recargar, y no quedaba guardado nada de lo ya hecho. Ahora cada canal medido y arreglado, la mezcla, el máster y la muestra profesional quedan en el equipo junto a la copia, con una huella de qué los produjo: al volver solo se rehace lo que cambió. Salir a mitad del máster ya no lo reinicia. Al pasar otra vez la canción, lo grabado que no cambió conserva su arreglo; la banda sí se vuelve a medir, porque se arma de nuevo. Medido aquí con una canción de 4:30 y diez canales, recargando en Entrega: de 51 a 5,6 segundos. Ocupa unos 185 MB más por canción así; lo guardan las cuatro últimas que se trabajaron, y si no hay espacio se rehace como antes. **Al cambiar las cuentas de limpiar, afinar, mezclar o masterizar hay que subir `HECHO` en `motor.js`**, o sonaría lo viejo.
- **Aviso falso de «cambió en el DAW»:** el editor crea solo el borrador de la estructura, con fecha, y eso contaba como un cambio de la canción. Ya no cuenta si dice lo mismo que la canción (`plain` en `suite-pro-library.js`). Las copias ya guardadas se reconocen con la huella de antes.
- **Dos fallas de la ventana (1 ene 2027, publicada).** Con batería y bajo invitados, «Grabar una voz» quedaba montado entre los dos: ahora un puesto vacío busca un lugar libre. El medidor de la batería se apagaba entre golpe y golpe: ahora baja despacio. Prueba: `cabina-banda`.
- **La banda oye la grabación (1 ene 2027, construida y publicada con el sí del Owner).** Trajo un audio suyo a una canción vieja y los músicos invitados tocaron el Chart viejo, porque `invite` solo leía el Chart.
  - **Cómo oye:** `js/pulso.js` saca la velocidad, cada tiempo (aunque la persona se acelere o se frene), dónde cae el «uno», si va de a cuatro o de a tres, y los acordes. Corre aparte, en `js/oido-trabajo.js`. Si no hay un pulso claro, o si ya se grabó con el metrónomo de la canción, la banda sigue el Chart como antes.
  - **En la cabina:** al tocar al invitado salen «Cómo te sigue» (Mi grabación o El Chart, compás y «Correr el uno»), «Velocidad del ritmo», «Fuerza» y «Quitar». Qué siguen, la velocidad y el compás son de los dos músicos; la fuerza, de cada uno. Cambiarlo no toca la mezcla y queda guardado.
  - **Traer archivo:** escucha el audio y cuenta a cuánto va, dónde empieza y qué toca. Si no es de la canción abierta, lo principal es «Hacer una canción nueva», con su título, velocidad y acordes. También ofrece separar la voz y los instrumentos; si en ese equipo no se puede, dice qué falta.
  - **Límites:** el DAW cuenta a una sola velocidad: si la grabación se mueve, sus compases no caen exactos (la banda invitada sí la sigue). Un invitado que sigue la grabación calla donde ella termina. Separar usa el motor de Demucs, que es solo para investigar: hay que cambiarlo antes de vender.
  - **Sin probar:** con grabaciones reales (las pruebas usan una guitarra de mentira), el separador de verdad en este camino, y el oído del Owner. Pruebas: `pulso`, `cabina-sigue`, `traer-escucha` y `safari.js`.
- **Sin probar:** con voces reales y el oído del Owner, en un iPad o celular de verdad con una canción larga (memoria y espacio), y el motor profesional real.
- **Límites:** la copia vive en ese equipo y no sube a la nube. Las tomas nuevas se graban en el DAW y llegan con la versión nueva; no se graba dentro de la cabina. En el celular los pedazos cortos no muestran las bolitas de fundido: se usan las perillas.

## Calíope, la ayudante del estudio (31 dic 2026, primera parte publicada con el sí del Owner)

- **Pedido del Owner:** un agente que acompañe siempre al compositor, al cantante y al productor; experto en sonido y en Studio 9:36; se le escribe o se le habla; «yo le subiría, le cambiaría esto». Debe poder sugerir y hacer cambios en la configuración si se le da el OK. El nombre es suyo. Antes solo estaba anotado como «copiloto», sin nada construido.
- **Después de la primera maqueta** pidió cambiarla: que converse por texto y voz, que lleve de la mano señalando dónde tocar (como la guía de usuario, que le gustó mucho), que se pueda dejar en modo chat o que tome el control. Es «ingeniero de sonido, músico, poeta y productor musical». Su usuario es bueno en música y malo en tecnología. Su vara: que no sea «otro chat más». Dio libertad de diseño: «sorpréndeme con diseño, inteligencia, elegancia y arte».
- **Maqueta, segunda versión:** `maquetas/caliope/` (`armar.sh`). Llega como una lira del tamaño de la pantalla (`Llegada.jsx`) con cuatro cuerdas, una por oficio: Música, Letra, Sonido y Producción. Cada cuerda dice qué encontró, suena y abre su conversación.
- **Tres maneras de ayudar:** Conversar; Guíame (una luz sobre el botón de verdad, un paso a la vez); Hazlo tú (pide el sí, hace los pasos a la vista, y se puede pausar, parar o deshacer todo; si alguien toca el estudio, se detiene). Nunca borra grabaciones, publica ni gasta.
- **Comparar suena:** «Como estaba» y «Como queda» tocan el Coro con una lira hecha con cuentas (`suena.js`, sin grabaciones de nadie), y la melodía se dibuja sobre sus notas. Afinación medida: menos de 2 centésimas de semitono en siete notas.
- **Dónde vive:** una franja a la derecha con su lira y el micrófono; al abrirla el estudio se corre. En el celular va abajo y la pantalla se acerca a lo que señala. Guardada dice una sola idea, y nunca mientras se graba. El marfil es solo de ella.
- **Cómo se prepara** (el Owner preguntó cómo se entrena): no se entrena un modelo; en cada respuesta recibe el cuaderno del estudio (guía y acciones), un cuaderno de oficio por estilo que corrige el Owner, y los datos de la canción. Un examen de unos 40 casos mide si aconseja bien, y se repite cuando cambia el cuaderno o el modelo. El borrador está en un documento privado del Owner.
- **El Owner dijo que sí a construirla (31 dic)**, empezando por los canales y por texto; después la voz y la cabina. Publicar necesita otro sí.
- **Su cara (31 dic, escogida por el Owner):** una ilustración que hizo el Owner con Gemini (Nano Banana): pelo cobrizo y lira de cristal, por ser la más limpia. Antes se probaron siluetas dibujadas con código y no le gustaron. Está en `caliope/caliope.webp` y `caliope/caliope-cara.webp` (el botón pequeño); para cambiarla basta el archivo y las medidas de `caliope/src/retrato.js`. El nombre Calíope es fijo, el cliente no lo cambia.
- **Su llegada:** el polvo de estrellas se junta y es ella; un aro de oro se dibuja alrededor, titilan sus estrellas, y las cuerdas brillan y vibran cuando suenan (`caliope/src/escena.js`). Página para verla sola: `maquetas/caliope-figura/armar.sh`.
- **Permiso de la imagen (revisado el 31 dic):** las condiciones de Google (vigentes desde el 30 de julio de 2026, https://policies.google.com/terms) dicen que Google no reclama la propiedad de lo generado, y no traen una cláusula que prohíba venderlo. Piden no hacer pasar lo hecho con IA por hecho a mano. No es un concepto legal: antes de registrarla como marca conviene preguntarle a un abogado.
- **Qué puede ver y oír:** acordes, melodía, letra, partes, tempo, clave y mezcla. La IA no oye audio: el estudio mide (ruido, afinación, volumen, tono; `js/preparar-cuentas.js`) y ella lee las medidas.
- **Cómo aprende el estudio:** lee la guía de usuario (`guia/src/temas.mjs`) y una lista cerrada de acciones sobre lo que ya existe (`Studio936AppBridge`: `setBPM`, `setKey`, `applyEditorChord`, `setChannelVolume`…). Al actualizar la guía, aprende sola.
- **Costo (precios del 31 dic; las cantidades son estimadas, sin medir):** unos 2 centavos de dólar por respuesta con Claude Sonnet 5.6, y cerca de 0,1 con Haiku 5.5 para órdenes sencillas. Una sesión de 30 respuestas, unos 0,60 USD con Sonnet. Oír a la persona, casi nada (Whisper, 0,0005 USD por minuto); que conteste con voz de Cloudflare, cerca de 1 centavo más por respuesta. El tope de hoy de todo el estudio, 10 USD al mes, alcanza para unas 500 respuestas: hay que subirlo antes de vender.
- **Orden propuesto:** 1) texto, consejos y cambios con permiso en los canales; 2) la cabina y el máster; 3) voz de ida y vuelta.
- **Primera parte, publicada (31 dic):** `caliope/` (React) con su cargador `js/caliope.js`, y en el servidor `src/caliope.js` y `src/cuaderno-estudio.js`. Franja a la derecha, llegada, conversación por texto, y las tres maneras: Conversar, Guíame y Hazlo tú. Puede cambiar acordes, notas, palabras, velocidad, clave, volumen, silencio, estilo e instrumento; nada más. El estudio revisa cada idea antes de mostrarla y quita la que no cabe en la canción.
- **Permiso y deshacer:** nada cambia sin «Sí, hazlo». Si alguien toca el estudio, espera. «Parar» deja lo hecho y ofrece deshacerlo; al deshacer respeta lo que la persona cambió después. Mientras se graba no se abre.
- **Privacidad:** a la IA le llega la canción (acordes, notas, letra, medidas), no el autor ni la cuenta.
- **El cuaderno del estudio** se arma de la guía de usuario: `node herramientas/caliope-cuaderno.mjs` después de cambiar `guia/src/temas.mjs`.
- **Pruebas:** `pruebas/caliope.prueba.mjs` (cuentas) y `pruebas/pantalla/caliope.pantalla.js` (llega, conversa, guía hasta aplicar tocando de verdad, hace, para y deshace, en 1864, 1366, 1194, 834 y 390, español e inglés). La IA de esa prueba es de mentira.
- **Primera prueba del Owner (31 dic, arreglo publicado el 1 de enero de 2027 con su sí):** pidió ayuda con una estrofa y contestó «Todavía no estoy encendida para tu cuenta». Ese aviso salía igual si faltaba la clave en Cloudflare (`STUDIO_ANTHROPIC_API_KEY`) o el permiso de la cuenta (`STUDIO_OWNERS`). Ahora dice cuál de las dos es, y los caminos que ofrece tienen que ver con lo pedido: para letra, poner la letra sobre las notas.
- **Falta:** su corrección del cuaderno de oficio, el examen con la IA real, y después la voz y la cabina. **Sin probar:** respuestas de la IA real y si aconseja bien, un iPad de verdad, y cómo suena la lira (lo juzga su oído).

### Su voz y la cabina (1 ene 2027, publicada con el sí del Owner)

- **Hablarle:** el botón del micrófono está donde va «Enviar» cuando no hay nada escrito. Ella nota cuándo la persona terminó de hablar, aunque haya ruido en el cuarto. Graba con `js/grabar.js`, el mismo de los canales; el audio se vuelve texto y no se guarda. Con ella escuchando basta decir «sí», «no», «guíame» o «deshazlo».
- **Que conteste con voz:** si le hablan, contesta hablando; si le escriben, contesta por escrito y queda el botón «Oírla». Tres voces (Clara, Serena, Cálida) y Callada. Los acordes se dicen con su nombre: «La menor siete». Si la voz del servidor falla, usa la del equipo.
- **En la cabina** mira lo que ya midió el Estudio y habla de limpiar, voz, mezclar y máster. Señala los controles de verdad con la luz, o los mueve despacio y sonando después del sí. «Como estaba» y «Como queda» comparan con las grabaciones de la persona. Deshace lo suyo y respeta lo que la persona movió después. Dos canales con el mismo nombre no se confunden.
- **Dónde está:** `caliope/src/cabina.mjs` (las cuentas), `consola.mjs` (los controles), `voz.js` (oír y hablar). El servidor va en la rama `claude/caliope-voz` de `studio936-composer-api`.
- **Cuánto cuesta:** hablar suma 1 o 2 créditos por respuesta, y oír gasta minutos de letra. No necesita otra clave: usa la IA de Cloudflare. Se prende y se apaga con Calíope en el menú de los dueños; la voz sale aparte en el gasto.
- **Fallas encontradas y arregladas:** en Safari y en el iPad su cara no aparecía al llegar (esta ya estaba publicada). En la cabina, el nombre largo de un músico tapaba al vecino y no se dejaba arrastrar.
- **Pruebas:** `pruebas/caliope-cabina.prueba.mjs`; `pruebas/pantalla/caliope-cabina.pantalla.js` en 1864, 1194 y 390; `QUE=caliope node pruebas/pantalla/safari.js` en WebKit.
- **Sin probar:** cómo suenan las voces (las juzga el Owner), las respuestas de la IA real, y el micrófono en un iPad y un celular de verdad. La IA, el oído y la voz de las pruebas son de mentira.
- **Orden al publicar:** primero el servidor, después el estudio.

## Identidad del artista (31 dic 2026, publicada con el sí del Owner)

- **Pedido:** el nombre del artista se ve muy simple, y muchos ponen el de la banda, no el de una persona. El Owner vio la maqueta (`maquetas/identidad/`) y escogió: las tres formas, y cada artista escoge.
- **Qué hace:** Letrero (el nombre cuadrado como un afiche, hasta cuatro renglones), Sello (logo o iniciales) y Portada (foto o dibujo de fondo). Cinco letras, seis colores, solista o banda con integrantes. Se toca el nombre y se abre «Tu identidad». En pantallas de menos de 1051 px va al lado del nombre de la canción; antes ahí no se veía.
- **Dónde:** React en `identidad/` (encabezado y ventana). El dibujo es `identidad/src/marca.jsx` y lo usa también la Librería: si cambia, hay que armar las dos. Letras en `identidad/letras/`, con su licencia (SIL Open Font 1.1).
- **Qué nombre se ve** (`identidad/src/datos.mjs`): el propio de la canción; si no tiene, el de la cuenta cuando la canción es suya (sin autor, con el nombre de la cuenta o con uno que usó antes); si es de otro artista, el nombre que trae. «En todas mis canciones» les cambia el autor a las suyas en la Librería; las de otros no se tocan.
- **Dónde se guarda:** en el equipo con la llave `studio936_identidad_v1` (no empieza por `s936_` porque «Canción nueva» borra esas) y en la cuenta, `GET` y `PUT /api/escenario/mio/identidad`, columnas `look` y `look_at` de `stage_people`, que se crean solas. El nombre es el mismo de «Mis datos de artista». La propia de una canción va en `project.identidad`. Las imágenes se achican a menos de 130 KB.
- **También sale en** el Escenario, la hoja para imprimir y los créditos de la entrega (con los integrantes).
- **Al público no le llegan** el logo, la foto ni los integrantes: nadie los ha revisado. Para mostrarlos hay que pasarlos por la revisión.
- **Ya no sale «Rafael Ipuz»** a quien llega nuevo: la canción de muestra nace sin autor y el encabezado invita a poner el nombre.
- **Orden:** se publicó primero el servidor y después el estudio. Si el estudio sale antes, la identidad queda en el equipo y sube sola cuando el servidor la reciba.
- **Falta:** separar artista de quien escribió la canción; verla en un iPad y un celular de verdad.
- **Pruebas:** `pruebas/identidad.prueba.mjs`, `pruebas/pantalla/identidad.pantalla.js` y una en `pruebas/escenario.prueba.mjs` del servidor. En el motor de Safari, `pruebas/pantalla/identidad-safari.js` (1376, 1194, 834 y 447 px): letras, logo y foto, guardar, la ventana, el Escenario y la hoja; no salió ninguna falla que corregir.
- **Visto de paso, sin tocar:** en iPad acostado (1194 px) el cuadro del tempo queda cortado a la derecha por la barra de Calíope.

### El nombre a su tamaño y el logo entero (1 ene 2027, publicado con el sí del Owner: PR 110 y PR 16 del servidor)
- **Lo que vio el Owner:** «el nombre salió grandísimo y achicaron el icono de 936»; «desproporcionado y blanco, antes era diferente». Tenía razón: el letrero se estiraba hasta llenar el espacio, así que entre más corto el nombre, más grande; para hacerle campo el logo había bajado de 84 a 58 px; y la letra iba de blanco al color.
- **Ahora:** cada renglón del nombre mide a lo más 38 px de alto (30 al lado del título), con el tope `renglon` de `letrero()`. Un solo color, sin blanco; solo la Portada conserva la luz blanca, para leerse sobre la foto. Quien no ha escogido nada lo ve en cursiva turquesa, parecido a como era. Lo que cada uno ya escogió se respeta.
- **De paso:** «Composer Station» ya no queda apagado detrás de la foto de la Portada, porque la decoración salió de ahí.
- **El logo 9:36, fijo** (el Owner, 1 ene: «perdió protagonismo, debería ser inamovible»; «se ve oscuro»): es igual para todos y tiene la izquierda para él. Mide hasta 256 px de ancho; antes el dibujo medía unos 75. Ahora sale también en iPad parado y celular, donde no salía. Se volvió a trazar encima del original, con plata y cobre más claros: `docs/Studio_936_logo.svg` y, sin la palabra, `docs/Studio_936_marca_logo.svg` (celular). El nombre del archivo lleva `_logo` porque `visuales.js` lo busca así en los visuales claros. La palabra está trazada con Liberation Serif (licencia SIL Open Font).
- **La identidad del artista pasa a la derecha, debajo del tempo.** Ahí tiene su sitio en todos los tamaños y no toca el logo. Le gustó mucho la decoración, y esa se conserva igual.
- **En Safari** la fila de la canción era más ancha que su columna en iPad acostado, en Practicar, y se montaba en la identidad. La columna del centro ahora dice su ancho (`js/mandos.js`).
- **El icono de la aplicación:** el Owner escogió «Perla» (fondo claro, 9:36 oscuro y cobre). Lo arma `node herramientas/icono.js` en `docs/app`: página, iPad, Android, `icono.ico` para Windows e `icono-mac-1024.png` para Mac. Por debajo de 27 px va sin las cuerdas, para que se lea en la barra de tareas.
- **Prueba:** `identidad.pantalla.js` mide un nombre corto en las cinco letras: alto del logo, tamaño y color.

## Trabajar sin internet (1 ene 2027, publicada con el sí del Owner)

- **Qué pasaba.** La lista de lo que se guarda estaba escrita a mano en `sw.js` y se quedó vieja. Sin internet se componía, se grababa, se mezclaba y se entregaba, pero los botones de arriba y los instrumentos salían sin dibujo, y no abrían la guía, el MP3 para publicar, cantar en el Looper ni pasar audio a notas.
- **Ahora la lista se arma sola.** `herramientas/sin-internet.js` hace `aplicacion.json` (el programa, 13 MB, se guarda siempre) y `sonidos.json` (lo pesado, 75 MB, lo guarda la aplicación instalada). Una carpeta nueva con `app.js` entra sola. `pruebas/sin-internet.prueba.js` avisa si algo que pide el código no está guardado.
- **Siempre una misma versión.** Cada vez que la aplicación instalada abre con internet, pone al día el programa completo; antes podía mezclar partes nuevas y viejas.
- **Las grabaciones suben aunque se corte.** Si el internet se iba después de subir la canción y antes de subir la grabación, la Librería decía «Todo está en la nube» y no volvía a intentarlo. Ya cuenta esa grabación como pendiente y la sube sola. Si el servidor no contesta al abrir, se vuelve a preguntar cada minuto.
- **Qué necesita internet siempre:** la cuenta, la IA, separar canales (el permiso lo da el servidor), YouTube, la radio, el Escenario y enviar a revisión. La entrada en video tampoco se guarda: sin internet se salta.
- **Si el equipo borra los datos:** las canciones y las grabaciones de los canales vuelven con la cuenta. Karaokes, audios, álbumes y el trabajo del Estudio solo viven en el equipo. La aplicación pide al equipo que no los borre, pero eso no es un respaldo.
- **Pruebas:** `pruebas/pantalla/sin-internet.pantalla.js` (con el servidor apagado, y la vuelta de la red), `sin-internet-safari.js` (motor de Safari) y las demás con `SIN_RED=1`. **Sin probar:** un iPad, un Mac y un Windows de verdad, instalados y en modo avión.

**Propuesta, sin aprobar: una aplicación de verdad**

- **Qué gana:** todas las entradas de la tarjeta a la vez (el Flow 8 manda 10; el navegador suele dar 2), menos retraso, archivos en una carpeta del disco, y en Mac, MIDI y escoger la salida, que Safari no tiene.
- **Con qué:** el mismo estudio de hoy adentro. Windows y Mac con Electron, que lleva el motor de Chrome y se comporta igual en los dos; Tauri pesa menos, pero en Mac usa el motor de Safari, sin MIDI. El sonido lo hace un módulo propio (ASIO o WASAPI en Windows, Core Audio en Mac). El iPad es otra aplicación, con Capacitor y un módulo de sonido en Swift.
- **Cuesta:** Apple, 99 USD al año, firma Mac y iPad. Microsoft Store no cobra inscripción a personas y firma gratis los paquetes MSIX; para venderla desde la página propia, un certificado de 150 a 300 USD al año. En el iPad, lo que se venda dentro de la aplicación pasa por el cobro de Apple, y Apple rechaza las que son solo una página empacada.
- **Cuándo:** primero publicar esto y arreglar la grabación de los canales; después Windows y Mac juntos; el iPad al final.

## Crear un instrumento (1 ene 2027, propuesta sin construir)

- **Pedido del Owner:** instrumentos propios, hechos con grabaciones de verdad, para poder venderlos. Hoy no tiene tiple ni percusión: tiene bajo, guitarras eléctricas, teclados, MIDI y un sonido de acordeón para comparar.
- **Por dónde empezar: el bajo.** El nuestro (`js/guitarras/bajo-1.mp3`) tiene una sola fuerza, son solo 28 notas y va por cable al Flow 8. La guitarra eléctrica ya tiene tres fuerzas y dos tomas por nota; la suya sumaría carácter propio.
- **Qué grabar:** por cuerda, al aire y trastes 2, 4, 6, 8, 10 y 12, 4 segundos por nota; tres fuerzas y dos tomas de cada una, en WAV de 24 bits. Primero una sola pasada de prueba.
- **Maqueta:** `maquetas/mi-instrumento/` (`sh armar.sh <carpeta>`). Grabar guiado por el mástil, Revisar, Tocar y Guardar; y «Forma de tocar», para los MIDI. Al guardar pregunta de dónde salió el sonido: lo de un programa o una canción queda solo para esa persona.
- **Ensayo del corte:** `node ensayo.mjs bajo` y `electrica`. Arma una grabación larga con nuestras propias notas, con ruido, chirridos, una nota equivocada y una ahogada, y la corta sola. En seis ensayos de cada uno encontró todas (28 y 42), apartó la equivocada y avisó la ahogada. La afinación se fue, como mucho, 5 centésimas en el bajo y 11 en la guitarra. **Es un ensayo con notas nuestras: falta con una grabación real.**
- **Colecciones para lo que él no puede grabar** (leídas el 1 ene 2027): VCSL y la percusión de FreePats son dominio público. Biblocascante tiene tiple y bandola en CC BY-ND (no deja modificar): pedir permiso. Tribe Instruments (Colombia) vende caja vallenata, guacharaca, tambores y gaitas: haría falta una licencia para incluirlos. La base ACMUS de música andina es CC BY, pero no dice que traiga notas sueltas.
- **Decidido por el Owner (1 ene):** primero su bajo; la pantalla se construye después. Falta su primera pasada. Sus grabaciones no van a este repositorio sin preguntarle.

## Tiple: qué falta (31 dic 2026)

- El Owner ya mandó tres canciones con tiple. Sirven para saber cómo debe sonar, pero no para armar el instrumento: el tiple está mezclado con batería, bajo y otro tiple, y las grabaciones tienen dueño, así que no se pueden vender dentro del estudio.
- Lo que hace falta es un tiple tocado nota por nota, sin nada más sonando y con permiso. Se puede grabar con un celular bueno o por el Flow 8, en un cuarto callado, en unos 20 minutos:
  1. Cada uno de los cuatro órdenes al aire y en los trastes 2, 4, 5, 7, 9 y 12, dejando apagar la nota sola (unos 4 segundos). Una pasada suave y una fuerte.
  2. Los armónicos del traste 12, y del 7 y el 5 si salen limpios.
  3. Tres rasgueos lentos hacia abajo y tres hacia arriba con las cuerdas al aire, y el golpe apagado («aplatillado»).
  4. Todo en WAV, sin efectos, y al comienzo decir con qué afinación está.
- **Tres videos de referencia del Owner** (1 ene 2027, solo para estudiar; no se suben ni se usa su sonido): se ve el tiple solo, pero tocan unos cuatro golpes por segundo y casi nunca queda una nota sola sonando; no sirven para recortar notas. Los tres repiten en grupos de tres (tipo 6/8 o 3/4): para que el tiple suene a bambuco y pasillo, el estudio tiene que contar en tres. Lo que más suena son rasgueos: conviene grabarlos, no armarlos nota por nota.
- **Cómo es el tiple** (explicado por el Owner, 1 ene 2027): 12 cuerdas en cuatro órdenes de tres, como las cuatro primeras de la guitarra. **La principal, confirmada por el Owner: Re La Fa Do** de la delgada a la gruesa (Do Fa La Re de grave a aguda); el bordón más grave de su video del golpe es justo Do. La otra, un tono arriba: Re Sol Si Mi, como la guitarra. En los tres órdenes de arriba la cuerda del medio va una octava abajo; las tres del primero van iguales ([Wikipedia](https://en.wikipedia.org/wiki/Tiple)).
- **Al grabar:** cada nota se toca con las tres cuerdas del orden juntas, no cuerda por cuerda. Basta una de las dos afinaciones; la otra queda a un tono.
- **Muestras armadas** (1 ene 2027, fuera del repositorio): cuatro órdenes de tres con nuestras cuerdas de acero. La primera le pareció «muy parecida». Pidió dos maneras de tocar: **golpe**, con las 12 cuerdas casi juntas y distinguiendo delgadas y gruesa (tres versiones, falta que escoja), y **solista**, punteo en la escala con notas solas, dúos y tríadas. Escogió el golpe 3. Al solista con octavas muy al frente le oyó arpa llanera: medido contra sus videos, le sobraban agudos (unos 10 dB entre 1 y 4 kHz) y le faltaba bordón; se corrigió en otras dos versiones, con uña y madera al atacar. Falta que las oiga. **El golpe correcto** (video del Owner, solo referencia): 3/4 a unas 156 negras; la mano baja, sube, baja, sube y baja, y en la sexta corchea sube sin tocar; fuerte en 1 y 3, bordón al frente, cuerdas menos pegadas que en el golpe 3. Hay dos versiones con esas medidas. **Bambuco** (1 ene): al Owner le sonaba más a tiple el primer golpe, pero con disonancias. Causa: cada acorde seguía 120 ms encima del siguiente, a solo 7 dB; además el golpe apagado usaba siempre las mismas tres notas y las tres cuerdas de un orden quedaban algo separadas. Corregido en dos versiones, una con el color de siempre y otra acercada a un bambuco de festival que mandó como referencia (directo, brillante entre 1 y 4 kHz). **Al construirlo: un orden que se vuelve a tocar apaga lo que traía.** No es un tiple grabado.
- Cuando haya un tiple grabado, reemplaza al armado en `herramientas/tiple.py` y lo demás queda igual.

## El tiple, en el estudio (1 ene 2027, publicado)
Sí del Owner para construirlo («constrúyelo, lo mejor del tiple») y para publicarlo («vamos con el tiple»).

- **Dos maneras de tocar**, en Típicos: «Tiple, golpe» (sonido de Bambuco 2) y «Tiple, solista» (el que midió más cerca de sus videos). Se escogen en la práctica, en los canales, en la banda y en la cabina.
- **Afinación**, debajo de los de cuerda: Re La Fa Do (principal) o Mi Si Sol Re. Se recuerda en ese equipo; no viaja con la canción.
- **Cómo suena** (`herramientas/tiple.py`): cada nota es un orden de tres cuerdas de `acero-*`, afinadas a menos de dos centésimas, con uña y madera. Golpe en tres fuerzas y solista en dos. En el mapa, la nota más 100 es el primer orden (tres delgadas iguales). Son 3 MB más.
- **Cómo toca** (`js/tiple.js`): arma el acorde en sus cuatro órdenes, cerca de la cejuela y sin notas de fuera. El solista pica las tres de arriba.
- **Sin disonancias:** un acorde nuevo apaga todo el anterior, y una nota suelta apaga solo su orden; el bordón sigue debajo de la melodía.
- **Medido con el motor del estudio** contra las muestras aprobadas: caída, brillo y bordón a 1 o 2 dB (solista, medios 4 dB arriba). Prueba: `pruebas/tiple.prueba.js`; pantalla: `pruebas/pantalla/tiple.pantalla.js`.
- **Falta:** su oído y un tiple grabado de verdad.

## El mástil del tiple (1 ene 2027, publicado con el sí del Owner)
Sigue del «constrúyelo, lo mejor del tiple»: que no muestre el piano.

- **Dónde:** el Chart, la pantalla de acordes («Tiple», entre Ukelele y Bajo) y Practicar, también con tablatura. Sirve igual para golpe y solista.
- **Cómo se ve:** cuatro órdenes de tres cuerdas, con el bordón al centro; el primero lleva tres iguales. La nota escrita es la del bordón.
- **Afinación:** la escogida en `js/tiple.js`, la misma en todo el estudio. También se cambia en la pantalla de acordes, junto a las formas. Una forma guardada lleva su afinación (`tuning`): con la otra no se usa, y vuelve cuando vuelva ella. Solo cabe una por acorde: si se guarda otra, reemplaza a la anterior.
- **Suena lo que se ve:** el Chart le avisa al tiple qué forma está dibujada (`keep`), y el tiple toca esa. El solista toca sus tres notas de arriba.
- **Formas:** como pidió el Owner («los acordes son todos iguales a la guitarra en las 4 primeras cuerdas»), la primera forma de los mayores, menores, 7, m7 y maj7 es la figura de guitarra (`FIGURAS` en `js/tiple.js`). Por re es la misma figura y suena un tono abajo: para oír Do se pisa Re, y el Owner lo dejó así: se muestra lo que suena con la banda. Donde la guitarra deja la raíz en la quinta o la sexta cuerda va la figura móvil que sí la trae. Los demás acordes y las otras posiciones se calculan (`js/mapas-acordes.js`).
- **Cuello:** más delgado que el de la guitarra, oscuro y con filo claro.
- **Escribir melodía:** con un tiple escogido arriba o para la melodía, «Tocar la melodía» muestra su mástil en lugar del piano, con el nombre de cada nota; «En el tiple» y «En el piano» lo cambian. Es el mismo dibujo de la pantalla de acordes (`acordes/src/Notas.jsx`), por `Studio936PantallaAcordes.mastil(caja, …)`. Si nadie ha escogido con qué suena la melodía, la primera nota la deja en «Tiple, solista» sin prender el canal.
- **Pruebas:** `pruebas/tiple.prueba.js` (120 acordes en cada afinación), `pruebas/pantalla/tiple-mastil.pantalla.js` y `tiple-melodia.pantalla.js`.
- **Falta:** que un tiplista revise las digitaciones calculadas y probarlo en un iPad y un celular de verdad.

## El tiple que sonaba a platos (1 ene 2027, publicado con el sí del Owner)
El Owner lo probó publicado: en Rock a 95 le sonó «como una cantidad de platos», y el solista en Cumbia, «muy raro». También dijo: «el tiple puede tocar cualquier cosa, hasta rock».

- **Causa:** el tiple acompañaba con el patrón de la guitarra. La banda cortaba cada golpe (0,25 s en Rock) y metía golpes fantasma entre medio: dieciséis ataques por compás. Con doce cuerdas solo quedaba la uña. En Cumbia el cuerpo caía 22 dB entre golpes; en Bambuco 2, que le gustó, 6 dB.
- **Arreglo:** el tiple tiene su propia mano (`hand`, en `js/tiple.js`) para rock, estilos rectos, lentos, contratiempo (cumbia y norteña), síncopa (salsa, bossa, reguetón, funk), swing y reggae. De dos a siete golpes por compás, con acentos, y cada uno suena hasta el siguiente. Vale si lo toca la persona o la banda.
- **El solista, cuando acompaña,** ya no rasguea: lleva el bordón y contesta con una o dos notas.
- **Sin la orquesta** tampoco hace de bajo ni corta los acordes (`ring`).
- Un estilo con su propio `golpe` (bambuco, pasillo) manda sobre esta mano.
- **Límite del Owner:** no agregar más patrones de golpe; con el instrumento, cada quien los construye.
- **Prueba:** `pruebas/tiple.prueba.js`, en todos los estilos. **Falta:** su oído, estilo por estilo.

## Energía: bombeo, subidas y cambios dibujados (1 ene 2027, publicada con el sí del Owner)
Pedido del Owner: que la música electrónica sea «mejor que cualquiera», con los cinco puntos que faltaban. Dijo que sí a construirlos por partes. Esta es la primera: el bombeo, dibujar cambios en el tiempo y las subidas. **Publicar necesita su sí, después de oírla.**

- **Qué había:** en lo electrónico los acordes ya se empujaban en cada tiempo, siempre igual y sin el bajo. Las canciones que no usen «Energía» siguen sonando como antes.
- **Pantalla «Energía»** (`energia/`, React), en el botón de arriba de los canales: la canción entera dibujada, con «Antes» y «Ahora», y deshacer.
  - **Subida y caída:** se toca la parte donde pega y se escoge Club, Festival, Oscuro o Suave. En un ritmo electrónico, la primera vez también pone bombeo fuerte y batería de club, y lo dice.
  - **Bombeo:** sigue al bombo de verdad (o a cada tiempo), con el bajo, y se escoge quién se agacha. La batería puede ser «De club», con platillos y palma más adelante.
  - **Dibujar:** filtro, volumen, eco y espacio, de todos o de un músico, parte por parte.
- **Por dentro:** las cuentas y los sonidos están en `js/energia.js`; `js/orquesta.js` los aplica paso a paso (`move`), con una cadena por músico (`rich`). `drumsAt` en `app.js` dice qué piezas tocan sin que suenen. Se guarda en `orquesta.energia` y viaja con la canción. Todos los sonidos son fabricados por nosotros.
- **Sale en todo:** en vivo, al exportar, en el Estudio como el canal «Subidas y golpes» y, en el MIDI, el redoble.
- **Pruebas:** `pruebas/energia.prueba.js`; de pantalla, `energia` (1864, 1194 y 390) y `energia-sonido`, que mide el audio: el colchón baja unos 10 dB con cada bombo y en el silencio la batería desaparece.
- **Límites:** no mueve las grabaciones de la persona; una batería grabada sigue sonando en la subida. Los invitados de la cabina no la usan. Calíope todavía no la maneja.
- **Sin probar:** el oído del Owner, y un iPad o un celular de verdad.
- **Lo que sigue:** el sintetizador con perillas, el arpegiador y, al final, los loops que se ajustan al tempo y al tono.

## Limpieza del motor de ritmos (2026-12-31, publicada)

- **Pedido del Owner:** revisar cómo está ensamblado el motor y quitar lo duplicado. Aprobó empezar.
- **Paso 1, hecho:** salsa, cumbia y bolero se escriben una sola vez, en `js/ritmos.js` (`MANOS`). De ahí leen la banda, la consola, «Escoger» y el panel de batería. La banda toca exactamente lo mismo que antes (19.712 pasos comparados, cero diferencias). En el panel y el Looper cambian «Cumbia · Normal» y «Revuelo» (ahora de cuatro compases, con las frases nuevas del alegre) y «Salsa · Normal» y «Montuno».
- Se quitaron dos archivos que nadie cargaba: `js/suite-pro-structure-v403.js` y `js/suite-pro-mainhome-v1-cambio98.js`. Siguen en el historial.
- **Pasos 2 y 3, hechos el mismo día** (Owner: «haga el mejor análisis y adelante con la limpieza, limpiarlo todo»). El panel viejo «Suite Pro» se cargaba completo, pero ningún botón lo mostraba. Salieron 14 archivos: `suite-pro-` `practice`, `drums`, `mixer`, `recorder`, `midi`, `supraconsole`, `groove-pads`, `channel-mixer`, `editor`, `drum-composer`, `bass-line`, `lead-line`, `sequencer-core` y `editor-piano`; y las funciones muertas de `app.js`, `suite-pro.js`, Chart, Estructura, Componer y Librería. Lo que se carga al abrir baja de 3,30 a 2,68 MB (un 19 % menos).
- **Botón Studio:** no hacía nada visible. Ahora abre la sala de producción (`Studio936Produccion.open`).
- **Se queda, con su razón:** `suite-pro-drum-patterns.js` (todavía da la batería automática de bossa y los electrónicos, y lo usan canciones guardadas), `suite-pro-string-surface.js` y `suite-pro-drum-surface.js` (dibujan los instrumentos), Estructura y Componer (agregan, mueven y quitan partes, y guardan las plantillas).
- **Dónde está lo quitado:** todo sigue en el historial, en el commit `7e506a3`.

### Ideas buenas que quedaron a medias (para retomar, no borrar)

- **Empezar con una plantilla:** seis plantillas (Studio Pop, Worship Rise, Funk Light, Rock Anthem, Latin Coro, Jazz Color) con forma, acordes, ritmo y velocidad, y la ventana «Nueva canción» que las aplica. Están en `js/suite-pro-compose-v66-cambio50.js` (`TEMPLATES`, `openNewSongModal`) y hoy ningún botón llega a ellas.
- **Inspiración:** títulos, primera línea, gancho del coro y acordes por estado de ánimo (`INSPIRE`, en el mismo archivo).
- **Del panel viejo, en el historial:** Acordes con IA, Escalas, Teoría, Transponer y el Mapa Maestro imprimible.

## Los tambores de la cumbia (2026-12-31, publicada)

- **Pedido del Owner:** que los tambores suenen mejor. La gaita y el millo le gustaron.
- **Qué fallaba:** cada tambor tenía una sola fuerza (el golpe suave y el fuerte eran el mismo), la tambora no resonaba y el alegre repetía el mismo compás.
- **Ahora:** tres fuerzas por tambor y varias tomas de cada una; tambora con parche, maceta y cola; palo sobre madera; guacharaca hecha con rayas de un güiro grabado; alegre con golpes tapados y frases de cuatro compases, distintas en verso y coro. Cada tambor va en su lado, y con un retraso pequeño, como la mano.
- Los golpes siguen siendo **adaptados** (VCSL, CC0), no grabados en Colombia. Se rehacen con `herramientas/latinos.py … percusion`. Cambian también en el panel de batería y en la consola. Pieza nueva del panel: «Alegre tapado».
- **Casa Tambora** (https://casatambora.com): planea alegre, tambora, llamador, gaita, millo, tiple y bandola para 2027. Su licencia normal (borrador del 20 de octubre de 2026) no deja usarlos en instrumentos virtuales ni librerías. Hace falta una licencia especial por escrito; el Owner tiene el correo listo.

## Instrumentos y estilos bien clasificados, y la cumbia (2026-12-30, publicada)

- **Pedido del Owner:** los instrumentos estaban mal clasificados (el ukelele solo, el tres cubano en guitarras) y las listas eran las del sistema. Aprobó la maqueta («se ven súper las ventanas»).
- **Ventanas:** `escoger/` (React y flex). La clasificación vive en un solo archivo, `escoger/src/catalogo.mjs`. Familias: Piano, Guitarra, Bajo, Típicos, Cuerdas, Vientos, Sintes, Batería y Voz. Estilo: latinos, con banda y electrónicos.
- **Oír antes de escoger:** cada instrumento toca una frase corta y cada estilo lo toca la banda, sin cambiar la canción.
- **Contrabajo:** ya se puede escoger (faltaba en `#instrumentSelect`). **Tiple:** dice «Pronto»; falta grabar uno real.
- **Cumbia, tres errores nuestros:** el millo nunca entraba; en los versos la gaita sonaba un compás de cada cuatro; y quien escogía millo o gaita oía acordes rasgueados. Ahora la gaita hembra canta cuatro compases y el millo contesta, marca la gaita macho, y si escoges una de ellas esa lleva la melodía. La melodía es la de la muestra que el Owner aprobó. Vale también para la consola y para exportar.
- **Acorde fantasma:** al cambiar de acorde, el que salía se dibujaba en la esquina izquierda. Corregido en `js/karaoke.js`.
- **Falta (Owner):** que los tambores suenen mejor. Hoy son adaptados de conga y bombo. Se necesitan golpes reales de alegre, llamador, tambora, guacharaca y maracón, con permiso del músico, o una canción de referencia.
- Pruebas: `pruebas/escoger.prueba.mjs`, `pruebas/orquesta.prueba.js`, `pruebas/pantalla/escoger.pantalla.js`.

## Revisión y aprobación antes de publicar (2026-12-31, publicada)

**Requisitos definidos por el Owner:**

1. Ninguna canción se publica sin revisión y aprobación.
2. La canción siempre es del artista. El estudio lo representa ante el distribuidor.
3. La revisión puede aprobar, recomendar mejoras, pedir arreglos o responder que no va con nuestra línea.
4. El criterio es el artista: que sea bueno, que nos guste y que quiera compartir su música. No el género.
5. Se cuida el lenguaje y el impacto social, con atención especial al contenido para niños.
6. Debe poder trabajar con varios distribuidores.

**Revisado en el código:** hoy el Escenario muestra una canción sin que nadie la apruebe (solo se retira después, con reportes). El máster en WAV se descarga y no se guarda en la nube. La portada sube a 1.000 puntos como máximo. La huella SHA-256 existe para la voz grabada, no para el máster.

**Construido (31 dic, maqueta aprobada por el Owner; publicada con el sí del Owner, sin ningún distribuidor conectado):**

- **Servidor** (repo de la API, `src/revision.js`): lanzamientos con versiones, máster y portada privados, huella SHA-256 comprobada al subir, y la fila de revisión. Solo el dueño (`STUDIO_OWNERS`) revisa. Cambiar una canción ya respondida crea otra versión, que se revisa de nuevo.
- **Mis lanzamientos** (Librería): enviar, guardar en borrador, retirar, ver la respuesta con sus notas en el minuto exacto y enviar otra vez. Si no pone portada, sale la que dibuja el estudio.
- **Producción:** botón «Enviar a revisión» junto a «Descargar máster». Lleva el máster al formulario con la letra y la portada de la canción abierta.
- **Revisión** (solo el dueño): oír, leer la letra, poner notas en un punto, las cuatro preguntas, la clasificación sugerida (decide la persona), para quién es y el mensaje. «Respondidas» guarda cada respuesta.
- **Escenario:** lo que se sube para «Todos» sale cuando se aprueba. Mientras tanto suena con su enlace. **Las canciones que ya estaban para «Todos» también quedaron en revisión** y no salen en las listas hasta aprobarlas.
- **Sin probar:** subir un máster grande (unos 60 MB) al servidor real, y un iPhone real.
- **No construido, sin aprobar:** señalar letras delicadas con IA (E) y el reparto configurable (F).

**Pendiente, pregunta del Owner: ¿cómo sabe el artista cuánto gana y cuánto le llega?** Hoy no hay dónde verlo, y nadie puede predecirlo. Propuesta: el reparto a la vista antes de firmar, y después una parte «Mis ganancias» dentro de «Mis lanzamientos», por canción y por tienda (lo que pagaron, lo que se descontó y lo que le llega). Falta el porcentaje (decisión del Owner) y confirmar qué reportes entrega Too Lost.

**Maqueta (31 dic, aprobada):** `maquetas/revision/` (`armar.sh`), con tres pantallas: Revisión, Enviar a revisión y Mis lanzamientos. El criterio va a la vista como cuatro preguntas (¿es bueno?, ¿nos gusta?, ¿quiere compartir?, ¿cuida a quien oye?) y la persona clasifica: se publica, se publica con recomendaciones, por arreglar o no va con nosotros; y para quién es (todos, explícita o niños). Las preguntas ayudan a decidir, no deciden solas.

**Sin decidir:** las sugerencias A a F (estados, revisar primero al artista, historial por versión, declaración, letras dudosas, porcentajes) y si el Escenario también pide aprobación. No se conecta ningún distribuidor ni se programa sin el sí del Owner.

## Conectores para vender (2027-01-01, publicado; apagados hasta poner las claves)

- **Pedido del Owner:** «vamos a tener todos los conectores listos». El código queda hecho; cuentas, contratos y claves se ponen al final. El detalle está en la bitácora del servidor, misma sección.
- **Separar canales con licencia para vender** (Music AI, la empresa de Moises). `js/separar.js` tiene dos motores y el servidor dice cuál toca: con la clave puesta, en internet; sin ella, el de prueba en el equipo, igual que hoy.
- **Pide permiso cada vez**, porque la canción sale del equipo y gasta una del plan: dice a dónde va, que se borra de allá y cuántas quedan este mes. Hasta 9 minutos por canción. Los canales quedan guardados en el equipo, igual que siempre.
- **Cobros y tiendas:** solo servidor. La pantalla para mandar a las tiendas una canción aprobada y «Mis ganancias» tienen su propia sección.
- **Pruebas:** `pruebas/pantalla/separar-nube.pantalla.js` (con el servidor de verdad y un Music AI de mentira; 1864 y 390) y `separar.pantalla.js`, que sigue igual. **Sin probar:** Music AI de verdad, cómo suena, una canción larga en el iPad.

## El menú de los dueños (publicado el 2027-01-01)

- **Pedido del Owner:** juntar en la Librería, en un submenú como el de Google, las aprobaciones y todo lo que administran los dueños. Solo lo ven ellos. Las claves se ponen al final, cuando todo esté claro.
- **Propuesta:** un botón de nueve puntos arriba a la derecha de la Librería, con el número de lo que espera. Abre seis partes: Revisión y Cuentas (las pantallas de hoy, sin cambios; salen del menú de la izquierda), Reportes (hoy al final del Escenario), Conexiones, Gasto y Planes.
- **Conexiones:** cada servicio con su estado, su costo y su botón de prender. De las claves solo se ve si están puestas; su valor sigue en Cloudflare. Cobros (Autopilot) y tiendas salen como «Por construir».
- **Gasto:** el mes contra el tope, día por día, en qué y quién. El tope se cambiaría aquí; hoy son 10 dólares fijos en el código del servidor (`MONTH_CAP_MICRO`).
- **Planes:** créditos, minutos y canciones para separar, y cuánto queda si la persona lo usa todo: Músico US$8,94 y Pro US$13,69, antes de la comisión del cobro y los impuestos. Con 10 canciones separadas al mes (Music AI, 5 canales de 4 minutos), Pro pierde US$0,31.
- **Habría que construir en el servidor:** prender y apagar servicios, el tope, el aviso por correo, el resumen del gasto y los planes. Los reportes los ve hoy `STUDIO_STAGE_ADMINS`; pasarían a `STUDIO_OWNERS`.
- **Maqueta:** `maquetas/duenos/`. `node maquetas/duenos/armar.js <carpeta>` usa la Librería real y le hace los cambios al armarla; `libreria/` no se toca. Cifras y personas inventadas.

### Construido (2027-01-01, publicado)
Rafael dijo que sí a construirla y, el 2027-01-01, a publicarla. Salió primero el servidor (PR 4) y después el estudio (PR 89). Los conectores de venta subieron apagados, sin claves.
- `libreria/src/Duenos.jsx`: los nueve puntos y las pantallas Reportes, Conexiones, Gasto y Planes. Revisión y Cuentas son las de antes; salieron del menú de la izquierda. Los reportes ya no salen en el Escenario a los dueños.
- Todo lo decide el servidor (`/api/duenos`, `/api/tiendas` y `/api/cuentas` de `studio936-composer-api`). Las claves siguen en Cloudflare: la pantalla solo sabe si están puestas.
- Apagar un servicio vale de inmediato para todos. El estudio lo dice con sus palabras («está apagado por ahora») en la letra, el Karaoke, Cántalo y separar canales.
- Sin la clave de Music AI, los dueños y el equipo siguen separando en su equipo, solo para probar; ese interruptor también se puede apagar.
- Cuentas muestra el plan pagado de cada persona y deja dar separar canales a un cliente cuando exista el motor con licencia.
- Pruebas: `pruebas/pantalla/duenos.pantalla.js` y `pruebas/pantalla/safari-duenos.js` (motor de Safari).
- **Sin probar:** los servicios reales, la base real, conectar la cuenta de Too Lost y un iPad de verdad. Falta la pantalla para mandar una canción a tiendas.
- Orden al publicar: primero el servidor, después el estudio.

### Mandar a las tiendas y «Mis ganancias» (publicado el 2027-01-01)
Rafael vio las capturas y dijo que sí a publicarlo; lo ajusta cuando lo pruebe.
- **El camino:** el equipo aprueba en Revisión; el artista ve el reparto en «Mis lanzamientos» y lo acepta; el dueño manda la canción desde Revisión, en «Respondidas», con fecha, género, idioma y su confirmación. La barra del artista llega hasta «En tiendas», con los códigos UPC e ISRC.
- **El porcentaje del estudio no está decidido.** Se pone en los nueve puntos, «Ganancias». Mientras esté vacío, el artista ve lo mismo de hoy y nada sale de verdad. Lo que un artista ya aceptó no cambia si después se mueve la comisión.
- **«Mis ganancias»** (dentro de «Mis lanzamientos»): por cobrar, ganado y pagado; por canción y por tienda, cuánto pagó, la parte del estudio y lo suyo; por mes; y los pagos recibidos.
- **«Ganancias»** (dueños): se carga el CSV de la distribuidora. Como no se conoce el formato de Too Lost, la pantalla propone las columnas y el dueño las confirma, compara la suma y solo entonces guarda. Un mes escrito de forma dudosa (05/12/2026) no se adivina. El mismo archivo no entra dos veces y un reporte se puede deshacer si no se ha pagado ya.
- **Los pagos se hacen por fuera y se anotan aquí.** Del estudio no sale dinero, y no deja anotar más de lo que se debe.
- Una canción que ya está en las tiendas no se puede borrar: primero se retira.
- Archivos: `libreria/src/Tiendas.jsx`, `Ganancias.jsx`, `reporte.mjs`, `tiendas.css`; en el servidor, `src/ganancias.js` y `src/tiendas.js`. Pruebas: `pruebas/reporte.prueba.mjs` y `pruebas/pantalla/tiendas.pantalla.js`.
- **Sin probar:** Too Lost de verdad, un reporte suyo de verdad y un iPad de verdad. Retirar una canción: sección «Retirar una canción de las tiendas», al final. Faltan los impuestos y datos para pagarle a cada artista.

### Negocio (2027-01-01, la maqueta)
Rafael pidió ver ahí el modelo de negocio: cuánto se invierte, cuánto entra, dónde está el equilibrio y lo máximo que se puede regalar para hacer comunidad. El resto del panel sí tiene su sí para construirse; publicarlo necesita otro.
- «Planes» pasa a ser una vista de «Negocio», junto a «Hoy» (lo que pasó) y «Simular» (se mueven cuentas gratis, Músico, Pro, créditos de regalo, uso y comisión).
- Las cuentas están solas en `maquetas/duenos/negocio.mjs`, con su prueba `negocio.prueba.mjs`. Cada plan se mide con lo que cuesta atenderlo; los costos fijos y la cuota de la inversión se cubren una vez, entre todos. El método es el mismo de Autopilot, sin sus datos.
- Cada número dice si es real, supuesto o de ejemplo. Faltan los impuestos y el valor verdadero de lo invertido.
- El aviso por correo al 80 % del tope se cambia por un aviso en los nueve puntos: el servidor no manda correos.

#### Negocio, construido (2027-01-01, publicado)
- «Negocio» reemplaza a «Planes» en los nueve puntos y tiene cuatro vistas: Hoy, Simular, Planes y Pagos. Va en `libreria/src/Negocio.jsx`, con las cuentas en `negocio.mjs`.
- **Hoy** usa lo que el servidor cuenta en el mes: cuentas de cada plan, lo que entró en dólares y la IA que gastaron los dueños. Lo demás lo ponen ellos.
- **Simular** guarda los números que mueven. «Volver a empezar» borra los supuestos, pero no los costos ni la inversión.
- Cada número lleva su etiqueta: Real, Supuesto, De ustedes o Por poner. Los pagos en otra moneda se avisan y no se suman.
- **Pagos**: un pago que llegó con un correo sin cuenta sale primero, con «Asignar». También se cambia de cuenta, se cierra un plan y se vuelve a abrir. Devolver la plata se hace en Autopilot.
- Servidor: `/api/duenos/negocio` (leer y guardar). Salió primero (PR 8) y después el estudio (PR 98), con el sí de Rafael del 2027-01-01.
- Pruebas: `pruebas/negocio.prueba.mjs`, `duenos.pantalla.js` y `safari-duenos.js`, a 1864, 1194, 834 y 390.
- **Sin probar:** un pago real de Autopilot, un iPad de verdad. **Falta:** cuánto han invertido; ese campo empieza en cero.

## Vender el estudio (2026-12-30, página aprobada, sin publicar)

- **Decidido por el Owner:** se vende con Autopilot (su página, sus pagos y sus clientes). El estudio solo abre lo que el plan permite. No se hace otro sistema de ventas.
- **Planes y precios aprobados:** Gratis US$0 (todo el estudio, sin IA) · Músico US$12 al mes (300 créditos de IA, 120 minutos de letra) · Pro US$24 al mes (1.000 créditos, 600 minutos; separar canales «Muy pronto»). Pagando el año, 20 % menos.
- **La página:** React en `maquetas/venta/` (`Venta.jsx`, `venta.css`). `sh maquetas/venta/armar.sh <carpeta>` arma el .zip que se sube en Páginas Web de Autopilot › Importar páginas desde un .zip. Páginas Web quita los guiones y las etiquetas `dl`: por eso el precio del año va escrito y no con un botón.
- **Probada** con el código real de Autopilot (importar, limpiar y publicar): no pierde nada y cabe en 1864, 1366, 834 y 390. Sin probar: subirla en la cuenta del Owner.
- **No publicarla todavía:** «Escoger Músico» y «Escoger Pro» no cobran. Falta, en orden: activar el plan al pagar y que venza solo; verificar correos y recuperar la contraseña; dominio propio (GitHub Pages no es para vender un servicio); términos y privacidad; subir el tope de IA de todo el estudio (hoy 10 dólares al mes); una compra real de prueba.

## Términos y privacidad (1 ene 2027, publicados y apagados)

- **Pedido del Owner:** dejarlos listos para vender. Salen de leer los dos repositorios, no de una plantilla. **Un abogado los tiene que revisar antes de vender.**
- **Dónde:** `legal/` (React). Textos en `legal/src/textos.mjs`, datos de la empresa en `legal/src/datos.mjs`. Se abren encima del estudio (`js/legal.js`), sin perder lo que la persona escribe, y en su propia dirección, `legal/?ver=privacidad`, que se puede imprimir.
- **En la cuenta:** enlaces a los dos textos, y al crearla dos casillas sin marcar: términos (con mayoría de edad) y datos. Sin las dos no se crea.
- **Apagado:** mientras falte un dato o `revisado` no sea `true`, el estudio se ve igual que hoy y la página de afuera dice «Estamos preparando este texto». Para revisarlo: `?borrador` en la dirección del estudio. El Estatuto del Consumidor (art. 37) no deja tener espacios en blanco en un contrato así.
- **Para prenderlo:** llenar `datos.mjs`, poner `revisado: true`, compilar `legal/` y `libreria/`, subir sus versiones, correr `sin-internet.js` y contarlo en el manual.
- **Publicado apagado** el 1 ene 2027 con el sí del Owner («Muy bien», PR 106): está puesto y no se ve. En la página real, entrar y crear cuenta siguen igual.
- **Lo que la ley pide para cumplirlos (publicado el 1 ene 2027 con su sí; servidor `src/cuenta.js`):**
  - **La constancia:** qué texto, qué versión, la huella del texto y la fecha, que la pone el servidor (`legal_yes`). Cada aceptación es un renglón y no se cambia. La persona ve la fecha en «Mi cuenta».
  - **Las cuentas de antes:** cuando los textos se prendan, una cuenta que no ha dicho sí espera afuera: no sube ni baja nada, y el estudio lo avisa sin taparle el trabajo. Puede aceptar, decir «Ahora no» o borrar su cuenta. Si el servidor no contesta, entra como siempre y se pregunta después. Subir `VERSION` en `datos.mjs` lo pide otra vez a todos.
  - **Borrar la cuenta completa:** botón en «Mi cuenta», con la contraseña. Este sí se ve apenas se publique, aunque los textos sigan apagados. Borra la cuenta, la música, los archivos, el Escenario y lo de revisión. No deja si es de un dueño, si hay canciones en las tiendas o dinero por cobrar. Quedan los pagos, las ganancias, la constancia y una huella del correo; si alguna canción estuvo en las tiendas, también nombre y correo, y los dueños los ven en «Ganancias» para pagar lo que llegue tarde.
  - **En el equipo no se borra nada:** la música queda sin dueño y sube otra vez con la cuenta que entre después. Lo que solo está en la nube se avisa antes, con el camino para traerlo.
  - **No cubre:** cancelar un cobro automático en Autopilot (se avisa, no se cancela solo), las copias que tengan las empresas de afuera (se vencen solas según cada una), y que un dueño borre la cuenta de otra persona, por ejemplo la de un menor: hoy no hay botón para eso.
  - **Orden al publicar:** primero el servidor, después el estudio.
- **Normas leídas (1 ene 2027):** Ley 1581 de 2012, Decreto 1377 de 2013, Decreto 090 de 2018, Circulares SIC 005 de 2017 y 002 de 2024; Ley 1480 de 2011 con la Ley 2439 de 2024 y la sentencia C-192 de 2026; Ley 2489 de 2025 y Decreto 769 de 2026 (menores en internet). Hay un proyecto que cambia la Ley 1581 (282 de 2026, Cámara): mirar en qué quedó antes de publicar.
- **Solo en español**, también con el estudio en inglés. Falta traducirlo cuando el texto sea definitivo.
- **Pruebas:** `pruebas/legal.prueba.mjs` (también falla si el servidor le habla a una empresa que la política no nombra) `pruebas/pantalla/legal.pantalla.js` y `pruebas/pantalla/borrar-cuenta.pantalla.js` (con el servidor y Better Auth de verdad). En el motor de Safari: `pruebas/pantalla/safari-cuenta.js`. El borrado, en el motor de Cloudflare con varias cuentas y apagones: `pruebas/cloudflare-local.mjs` del servidor. **Sin probar:** borrar una cuenta real en Cloudflare, y un iPad y un celular de verdad.
- **Ojo con las cuentas en Safari:** el estudio y el servidor están en dominios distintos, y la sesión depende de una cookie «partitioned», que Safari acepta desde la versión 26.2 (notas de Apple). En un iPad más viejo la cuenta puede no quedarse abierta. Se arregla de fondo con un dominio propio para los dos.

## Confirmar el correo y recuperar la contraseña (1 ene 2027, publicada con el sí del Owner, apagada hasta tener la clave)

- **Qué pidió el Owner:** lo que falta para vender. Hoy cualquiera crea una cuenta con un correo ajeno, y quien olvida la contraseña pierde su cuenta.
- **Cómo queda.** Al crear la cuenta llega al correo un código de 6 números; se escribe ahí mismo y la persona queda adentro. «Olvidé mi contraseña» usa el mismo paso: código y contraseña nueva. Se escogió código y no enlace para no sacar a nadie de su canción ni de la aplicación del iPad.
- **Apagado hasta tener la clave.** Mientras tanto todo sigue como hoy, y «Olvidé mi contraseña» no se muestra.
- **Las cuentas que ya existen no quedan por fuera,** tampoco la del Owner: entran igual, su sesión sigue abierta, y en «Mi cuenta» pueden confirmar su correo cuando quieran.
- **Seguridad:** el código vence a los 15 minutos y aguanta tres errores; hay topes de intentos y de correos; el estudio nunca dice si un correo tiene cuenta; al cambiar la contraseña se cierran todas las sesiones y llega un aviso. El detalle está en la bitácora del servidor.
- **De paso:** los errores de la cuenta ahora salen en español, y la contraseña se puede ver al escribirla.
- **Servicio: Resend.** Gratis hasta 3.000 correos al mes y 100 al día; después US$20 al mes por 50.000. Es lo más barato para empezar y lo más simple de conectar.
- **Para prenderlo (el Owner), en este orden:** 1) tener un dominio propio; 2) abrir la cuenta en resend.com y confirmar ahí el dominio; 3) crear una clave que solo pueda enviar; 4) ponerla en Cloudflare como `STUDIO_RESEND_API_KEY`, y `STUDIO_MAIL_FROM` con «Studio 9:36 <cuentas@el-dominio>», las dos como Secret; 5) crear una cuenta de prueba con otro correo. Si se pone la clave sin confirmar el dominio, las cuentas nuevas no pueden entrar; las de antes sí.
- **En el menú de los dueños › Conexiones** sale «Correos de las cuentas»: qué falta, sus dos claves y «Probar la conexión», que no manda nada.
- **Dónde:** `libreria/src/Cuenta.jsx`, las cuentas en `js/suite-pro-library.js`, y en el servidor `src/puerta.js` y `src/correo.js`. Prueba de pantalla: `pruebas/pantalla/cuenta.pantalla.js`, contra el servidor real con un correo de mentira.
- **Sin probar:** un correo de verdad (si llega y si cae en no deseado), la base publicada, y que el iPad ofrezca el código solo.

## Cuentas y permisos (2026-12-30, publicada)

- **Dónde:** Librería, abajo, junto a la cuenta (no en el menú de la música). Solo la ve el dueño. React en `libreria/src/Cuentas.jsx` y `cuentas.css`.
- **Qué hace:** lista de cuentas con buscador y grupos (Dueño, Equipo, Cliente); prender y apagar IA para componer, letra automática y separar canales; créditos y minutos al mes por cuenta; agregar un correo que todavía no se ha registrado.
- **Quién decide:** el servidor, en una sola función (`accessOf`, `src/cuentas.js`). La pantalla solo muestra. Guardado en la tabla `ai_access`, que se crea sola.
- **Dueños:** secreto `STUDIO_OWNERS` en Cloudflare. Desde la pantalla nadie se nombra dueño. El correo tiene que estar registrado antes de ponerlo ahí.
- **Las cuentas de `STUDIO_AI_ACCOUNTS`** siguen valiendo mientras no se les cambie nada en la pantalla; lo guardado en la pantalla manda.
- **Separar canales no se le puede dar a un cliente** hasta tener un motor con licencia comercial: lo impiden la pantalla y el servidor. Hoy el navegador hace la separación, así que el permiso guarda la entrada, no el motor.
- **Límite conocido:** el registro no verifica correos. Un permiso que espera a alguien lo toma quien se registre primero con ese correo. Se cierra al prender los correos (sección «Confirmar el correo y recuperar la contraseña»).
- El tope de 10 dólares de IA al mes sigue siendo de todo el estudio, aunque a las cuentas se les den más créditos.
- **Pruebas:** `pruebas/cuentas.prueba.mjs` en el servidor y `pruebas/pantalla/cuentas.pantalla.js`, contra el código real del servidor. Sin probar: la base real de Cloudflare.

## Caja de ritmos (2026-12-30, publicada)

- **Dónde:** Batería → «Tambores | Caja de ritmos». React en `caja/` (`patron.mjs` cuentas, `motor.js` sonido, `main.jsx` pantalla); la abre `js/caja.js`. Lo que se hizo en la Caja y ya está en el canal se vuelve a abrir en la Caja (`drums.caja`).
- **Ocho cajas:** Urbana, Club, Setentera, Años 80, Lo-fi, Dura, Latina y África, de 14 sonidos cada una más dos pads libres. Las hace `herramientas/cajas.py`. La Latina reúsa las grabaciones CC0 del estudio; las demás son fabricadas (las palmas de África también son grabadas).
- **Cada pad:** tono, largo, filtro, fuerza, lugar, volumen, silenciar, oír solo y repetir (1/8, 1/16, 1/32, tresillo). **Sonidos propios:** con el micrófono, o un pedazo de un archivo de audio o video; se guardan en este navegador (`s936_caja`), no en la nube.
- **Ritmos A a D** encadenados, de 1 a 4 golpes por paso, grabar golpes con teclado, dedos o MIDI (notas 36 a 51).
- **Ritmos nuevos** (también en Tambores): disco, soul 70, boogie, synthpop, italo, rap 80, freestyle, new jack swing, afrobeat 70, highlife, soukous y djembé.
- **Once sonidos nuevos** en `js/sintes.js`: Rhodes de los 70 con trémolo, Rhodes con phaser, clavinete, cuerdas de máquina, metales, piano de cristal, campanas, colchón, sinte líder y dos bajos. Están en el selector, la práctica, la orquesta, el Looper y la consola.
- **MP4 y MOV:** ya se pueden escoger en Librería, Karaoke, Traer archivo, la bienvenida y la Caja. De un video la Librería guarda solo el sonido, si así ocupa menos. Separar canales sigue con tope de 15 minutos por archivo.
- **Pruebas:** `pruebas/caja.prueba.mjs`, `pruebas/pantalla/caja.pantalla.js`, `pruebas/pantalla/sintes-80.pantalla.js`. Sin probar: oído, controlador MIDI e iPad reales, y un MP4 de iPhone (el navegador de pruebas no lee AAC; se probó con otro sonido dentro del MP4).
- **Looper:** la batería de la Caja llega por el canal, al abrir el Looper desde la práctica. No hay botón directo.

## Traer archivo: audio y MIDI a los canales (2026-12-28)

- `js/traer.js`. Se abre en el «+» de los canales (vista lineal) y en el «+» de cada bloque. Varios archivos a la vez.
- Audio (WAV, MP3, M4A): entra tal cual, conserva su velocidad. MIDI: cada pista escoge canal y sonido de la aplicación, o se escribe en Letra y melodía; se acomoda a la velocidad de la canción.
- Se escoge la parte y el compás donde empieza; se reparte solo por las partes que siguen. Avisa si reemplaza algo, si no cabe o si el compás no es 4/4. Deshacer devuelve todo.
- Las tomas suben a la nube al guardar la canción, no antes.
- Un proyecto de GarageBand o Logic no se puede abrir: se exporta cada pista como audio.
- Arreglo: si la primera carga de los sonidos de afuera (violín, trompeta, saxo, chelo) fallaba, la fila quedaba trabada hasta recargar; ahora se vuelve a intentar.
- Pruebas: `pruebas/traer.prueba.js`.

## Melodía con la letra puesta, línea de tiempo y barra de canales (2026-12-28)

- Tocar la melodía con la letra a la vista (`js/letra.js`, `js/teclado-guia.js`): la letra de la parte va en sílabas y cada nota se lleva la que sigue, paso a paso o a tiempo. «Alargar» (una sílaba en varias notas), «Juntar» (dos sílabas en una nota), saltar tocando una sílaba, y copiar a la parte repetida (Coro → Coro BIS). Canción de prueba: «Despertar de un Sueño».
- El piano, Cántalo y Practicar encuentran las partes de una canción que nunca pasó por Estructura (antes salían vacías).
- La línea de tiempo se devolvía al inicio desde la segunda parte de la canción (medía dentro de cada parte y no en toda la hoja). Ahora muestra parte y compás, se pone con un toque en la regla o en un canal, no se pierde al redibujar ni al colapsar, y ▶ arranca donde está. ⏮ vuelve al inicio.
- La barra de canales se colapsa completa: Chart, Letra y melodía, y todos los instrumentos.
- Clave de sol de Bravura (Steinberg, SIL OFL 1.1) dibujada en SVG; el Chart lleva un acorde en su mapa.
- Pruebas: `pruebas/letra.prueba.js`.

## Bloques de 4 compases y Practicar a tu gusto (2026-12-28)

- Componer de a 4 compases en la vista por secciones (`js/bloques.js`): bajo cada bloque, una línea con los íconos de lo que suena ahí y un «+». Los instrumentos empiezan escondidos. Grabar cuenta 1-2-3-4, suena lo que ya hay y para sola; «Cantarlo» abre Cántalo en ese compás; ▶ y ↻ tocan solo el bloque; quitar trae «Deshacer».
- Son las mismas tomas de la vista lineal. Una toma larga se ve en cada bloque que cruza y sigue siendo una. Grabar otra vez reemplaza solo lo de ese instrumento en esos compases. Lo puesto y aún sin grabar va en `s936_bloques_v1` y viaja con la canción.
- La grabación del bloque se recorta con el reloj de audio y sin los filtros de llamada del navegador.
- El «%» se quitó (decisión de Val): un compás repetido muestra y suena con su acorde y su mapa, con la misma digitación del primero.
- Practicar: «Qué ver» y «Qué suena» reemplazan «Solo letra», «Solo instrumento» y «Suena conmigo». Se recuerdan y no cambian la mezcla de la canción.
- Pruebas: `pruebas/bloques.prueba.js`.

## Vista por secciones y Practicar (2026-12-28)

- La vista por secciones es ahora la hoja para leer, tocar y practicar: letra y melodía bajo cada renglón (`renderSheetLine`, en el pentagrama), acordes sugeridos, orquesta, menú de secciones, ▶ y ↻ por parte, canales plegados. La lineal queda para grabar y armar.
- «Practicar» (`js/practica.js`): solo tu instrumento y la letra. Acorde actual grande y el que sigue, letra por sílabas, conteo de un compás, repetición, velocidad 50 a 100 %, «Lo toco yo» (calla tu instrumento) y toda la canción o una parte. Usa el mismo motor del Chart (`Studio936SuiteProChart.practice`). La velocidad lenta no cambia la de la canción; las grabaciones de los canales no suenan más lentas, por eso se callan por debajo del 100 %.
- Coro y Coro 2 se tocan por separado: cada paso sabe su aparición (`instance`).
- Corregido: la regla y el péndulo usaban la velocidad del borrador (95) y no la de arriba. Ahora hay una sola (`getSongBpm`).
- La pantalla vieja de práctica (`suite-pro-practice.js`) sigue oculta y sin tocar: tenía su propio reloj y no conocía la melodía ni los mapas del Chart.
- Pruebas: `pruebas/practica.prueba.js`.

## Cántalo — prueba aparte (27 dic 2026, rama `claude/cantalo-prueba`)
Idea de Val: decir «quiero un saxo», cantarlo con la boca (o tocarlo) y que salga tocado por el saxo, con sus notas en el pentagrama. Se hizo como página aparte en `cantalo/`; **no se tocó ningún archivo de la app**.
- **Entradas:** boca, instrumento por cable o Flow 8 (sin los filtros de llamada del navegador), teclado MIDI con pedal y archivo de audio.
- **Sonidos:** saxo, violín, guitarras y bajo grabados (CC BY 3.0, crédito en `cantalo/sonidos/CREDITOS.md`); Rhodes, sintetizador y colchón fabricados por la app.
- **Arreglo:** control de «como lo canté» a «perfecto», ideas de un toque, auxiliar con texto (solo en la página publicada), edición de notas y canales.
- **Visuales:** pentagrama, cinta de notas y escenario.
- **Pruebas:** `node cantalo/pruebas/detector.prueba.js` (necesita ffmpeg). Falta probar con voz real, Flow 8 y teclado MIDI reales.
- **Límite:** por micrófono o cable reconoce una nota a la vez; los acordes solo entran por MIDI.
- **Sigue:** probarlo con Val y, si gusta, llevarlo a los canales del DAW.

### Cántalo dentro de los canales del DAW (27 dic 2026, misma rama)

- **Cómo se usa:** en Vista Continua, agregar un canal (+). En el canal vacío sale "o Cántalo"; si ya tiene tomas, está en ⋮. Se canta, se oye con el instrumento y "Poner en el canal" lo deja ahí.
- **Qué se reutiliza:** el resultado entra como una toma normal de `suite-pro-track-recorder.js` (`addRenderedTake`), así que hereda onda, volumen, mute, tijera, nube y reproducción. Nombre y tempo salen de `Studio936AppBridge`. El auxiliar usa la clave de Oído IA y solo envía las notas y el pedido escrito.
- **Canales nuevos:** Saxo, Violín y Bajo. Voz y Batería no llevan Cántalo.
- **Voz no cambia.** Solo se escribe en ella con "Poner este canal en Voz", que pide confirmar si ya tiene notas y se puede deshacer.
- **Límite conocido (ya existía):** sin sesión iniciada ni carpeta configurada, el audio de cualquier toma se pierde al cerrar la página.
- **Sin probar:** voz real, Flow 8, teclado MIDI real, respuesta real de Gemini, guardado en la nube.
- **Pantalla en React y flex (Owner, 27 dic 2026: "ojo react, flex todo el tiempo"):** fuentes en `cantalo/src/` (`sesion.js` = lógica, `App.jsx` = pantalla). El sitio no compila: después de tocar `src/`, correr `npm install && npm run build` dentro de `cantalo/` y subir `app.js`. El resto de Studio 936 sigue sin React.

### Acordes, letra y melodía sacados de los canales (29 dic 2026) — publicados

Pedido del Owner: al abrir un karaoke por canales, que el Chart traiga los acordes sugeridos y «Letra y melodía» traiga la letra y el pentagrama, en silencio.

- **Acordes:** oye guitarra, bajo, piano y lo demás (la voz y la batería no) y pone uno por compás, o dos si cambia a la mitad, con su mapa. Salen punteados, con ✓ al lado. El aviso «N sugeridos» abre la lista: primero los dudosos, con otras opciones para cada uno, y «Están bien todos».
- **Lo que la persona corrige no se toca nunca** (Owner: «deben conservar los que yo corrijo»). Un acorde es sugerido solo mientras siga igual a como se oyó. Si se cambia, se borra, se acepta o se le pone mapa o ritmo, es de la persona, aunque se vuelvan a oír los canales. Tiene su prueba.
- **Letra y pentagrama:** cada sílaba con la nota que se canta. Usa la letra del karaoke; si no tiene, quedan las notas sin letra.
- **En silencio:** Chart y Letra y melodía entran apagados para no sonar encima de la grabación.
- **Canciones ya abiertas:** ⋮ del Chart → «Oír mis canales y sugerir acordes». Se puede deshacer.
- **Por dentro:** todo en el equipo, sin IA ni costo. `js/oido-acordes.js` y `js/oido-melodia.js` hacen las cuentas en segundo plano (`js/oido-trabajo.js`); `js/oido.js` las une a la canción. Se guardan con la canción en `chart.heard`. Prueba: `pruebas/oido.prueba.js`.
- **Medido:** en «Despertar de un sueño» (acordes exactos conocidos) la raíz sale bien en el 94 % y el color en el 83 %. La melodía de voces rasgadas o dobladas trae notas por corregir.
- **Corregido de paso:** en las notas unidas del pentagrama solo se escribía la primera sílaba; ahora va cada una bajo su nota.
- **Mini reproductor:** delgado, debajo de la barra del tempo y de su mismo ancho. Se arrastra a otro lado y, si se suelta cerca, vuelve a su sitio. En iPad vertical y celular la barra de arriba le hace espacio. Un video de YouTube no cabe ahí: sigue flotando.
- **Sigue (decidido):** separar los canales con Demucs solo para la cuenta del Owner, para probar; el motor se podrá cambiar por uno pago al vender.
- **Averiguado, sin construir (29 dic 2026):** la separación puede correr dentro del navegador, sin servidor ni costo por canción. Permisos: el autor de Demucs dice que sus modelos entrenados son solo para fines científicos, y que el de guitarra y piano probablemente es de uso no comercial; no cubre vendérselo a academias. El autor de SCNet confirmó licencia MIT para sus modelos (voz, batería, bajo y lo demás; sin guitarra aparte), pero se entrenaron con MUSDB18, que es para uso educativo, y no ha aclarado el uso comercial. Antes de vender: abogado o motor pago. El Owner eligió Demucs para probar e investigar; el de vender se busca después.
- **Publicado (29 dic 2026): «Separar canales».** El Owner lo probó en su computador: unos 5 minutos por canción y suena muy bien. Sale en los tres puntos de un audio y de un karaoke de canción completa, y en la pantalla del karaoke, solo en las cuentas con IA del estudio. Separa en el navegador (tarjeta gráfica si hay; si no, el procesador), sin subir la canción ni costo. Da batería, bajo, voz, guitarra y piano, y «Lo demás» es la resta; un instrumento que no suena no trae canal. Después saca la letra de la voz ya limpia y de ahí se abre en el DAW. El archivo del motor (motor-demucs.onnx) no está en el sitio: se trae una vez y queda en el equipo. Archivos: `js/separar.js` (aquí se cambia de motor), `js/separar-trabajo.js`, `js/separar-flac.js`, `vendor/ort`. Prueba: `pruebas/separar.prueba.mjs`. **Antes de dar IA a clientes:** cambiar el motor o ponerle su propio permiso, porque hoy usa el mismo de la letra.
- **Publicado (29 dic 2026), pedido por el Owner:** 1) Una canción que nació de un karaoke o de un audio suena en la Librería sin preguntar: usa la grabación original (o sus canales juntos). Sirve para las que ya estaban. Si se le graba algo encima antes de tocarla, sí pregunta; si se cambia un canal después, avisa que el audio es viejo. 2) Tocar y cantar comparten un solo reproductor (`karaoke/src/motor.mjs`): antes cada pantalla leía la canción completa otra vez. Medido con 6 canales de 6:28: pasar a cantar de 5,3 s a 0,35 s, volver a tocar de 5,4 s a inmediato, y la pantalla ya no se congela al abrir.
- **Construido (29 dic 2026), pedido por el Owner, publicado:** la tecla de la consola, al lado del Record, abre la Consola DJ nueva (la misma de la Librería) y «Volver» o Escape devuelven al estudio. La consola vieja («Supraconsola») ya no se alcanza desde la pantalla: su otra entrada, Studio › Mixer, está en un panel oculto.
- **Construido (29 dic 2026), pedido por el Owner, publicado: lo que ya está hecho se abre, no se rehace.** «Abrir en el DAW» abre la canción que ya nació de ese karaoke o audio (la última trabajada); si no hay, la crea. Un audio que ya tiene karaoke dice «Abrir su karaoke»; si ya tiene canales, no sale «Separar canales» y al DAW va con ellos. El karaoke separado dice cuántos canales tiene. Solo se pregunta por guardar cuando hay cambios sin guardar. La lista de karaokes se actualiza al cerrar la pantalla de cantar. Si el equipo no suelta el sonido en 4 segundos, el reproductor pide uno nuevo y sigue; si tampoco, lo dice (antes se quedaba en «Cargando…»). Corregida también una causa comprobada: al cerrar «Cantar» mientras abría, la pantalla ya cerrada le quitaba el sonido a la Librería.
- **Construido (29 dic 2026), pedido por el Owner, publicado:** 1) Composer (la pluma, a la izquierda) muestra los canales y la clave de sol la práctica; cada tecla se enciende cuando es su pantalla. Antes Composer abría un panel viejo que está oculto y no se veía nada. La tecla Studio 936 sigue abriendo ese panel oculto: falta decidir si se retira. 2) Para saber si la canción abierta está guardada se compara su música con la guardada (`isSaved`); cambiar de instrumento o de vista no cuenta.
- **Construido (29 dic 2026), pedido por el Owner, publicado: Repetir compases.** Una sola marca (`js/repetir.js`) para las tres vistas y las capas: en la hoja por secciones, con el circulito de cada compás («Repetir desde aquí / hasta aquí / solo este»); en la lineal, arrastrando sobre la regla; en la práctica, tocando los compases numerados. Se recuerda mientras la pestaña esté abierta. Antes, «Loop In / Loop Out» guardaba la marca pero el ▶ grande no la leía; se quitó ese sistema.
- **Decidido por el Owner y construido y publicado (29 dic 2026): sin botón Repetir arriba.** «Esto no es un player, es un composer»: se repite un pedazo para aprenderlo, no la canción entera. Con comienzo y final marcados, el ▶ toca ese pedazo en loop; sin marca, la canción llega al final y para. De paso: el letrero del ▶ ya no se queda en «Parar Canción» después de parar.
- **Visto, sin tocar:** al abrir la hoja por secciones, la clave de arriba puede cambiar sola (en la canción de prueba, de G a Am).

### Consola de DJ (29 dic 2026) — publicada

Aprobada en la maqueta (`maquetas/libreria/Consola.jsx`) y construida dentro de la Librería. Se entra por «Consola DJ» en el menú, o con «Llevar a la consola» en cualquier canción con audio.

- **Dos platos** con su carátula girando, la onda por graves, medios y agudos, y la canción completa para ir a cualquier parte. El disco se agarra con el dedo o el ratón y suena para los dos lados.
- **Tempo:** busca solo el pulso de cada canción; «Igualar tempo» pone los dos platos juntos y los mantiene. Si contó mal, se corrige tocando el número del tempo, y queda guardado.
- **Repetir** 1, 2, 4 u 8 compases y **cuatro puntos para saltar** por canción, siempre a tiempo.
- **Los karaokes traen sus canales:** se apaga y se prende la voz, la batería, el bajo, la guitarra y lo demás en cada plato. Un MP3 suelto entra en una sola pista: la separación automática sigue pendiente de decidir el motor pago.
- **Mezclador:** agudos, medios, graves, filtro, volumen y paso de A a B. Las canciones entran con un volumen parecido.
- **Ritmos:** los mismos de la batería del estudio, a tiempo con lo que suena. **Efectos** con el dedo: filtro, eco, reverb, distorsión, reversa y corte; a un plato o a todo.
- **Grabar mezcla** la guarda en Audios (hasta una hora) y **Mezcla al DAW** la abre en un canal con su tempo. Cualquier MP3 también se puede abrir ya en el DAW.
- **MIDI:** «Unir controles» junta una perilla o tecla del aparato con una de la pantalla. También hay teclas del computador (Q, W, E y 1 a 4; P, O, I y 7 a 0).
- **Por dentro:** los dos platos y el ritmo salen de un solo reloj (`libreria/consola-worklet.js`); `mesa.js` conecta y `Consola.jsx` muestra. Prueba: `pruebas/consola.prueba.mjs` (igualadas, se separan menos de 3 ms en 30 s).
- **Falta probar en aparatos de verdad:** iPad y un controlador MIDI real (aquí se probó con uno simulado). **Idea, sin decidir:** oír un plato en audífonos antes de soltarlo; necesita una segunda salida de sonido.
- **De paso:** se quitó un archivo ajeno de 6,7 MB (`fonttools…whl`) que había entrado por error en la publicación anterior.

### Librería nueva y reproductor (29 dic 2026) — publicados

Aprobada la maqueta (`maquetas/libreria/`), se construyó la Librería de verdad. La consola de DJ de la maqueta va después, con su propio sí.

- **Pantalla nueva** en React y flex (`libreria/`, se compila con `npm run build`). El motor sigue en `js/suite-pro-library.js`: mismo guardado, misma nube, misma cuenta. Lo que ya había guardado se abre igual.
- **Portadas vivas:** 16 dibujos animados × 12 colores, hechos por el programa (`libreria/src/portadas.mjs`). Cada canción tiene la suya; se cambia, o se pone foto o video propio.
- **Reproductor** chico, de barra y en grande: la pantalla se baña con los colores de la canción, letra en vivo en los karaokes, un volumen por instrumento, cola, créditos y las secciones de la canción sobre la onda.
- **Una composición ya se puede escuchar en la Librería:** «Escuchar» le hace su audio con el estudio, o se le pone un MP3 propio.
- **Los MP3 quedan guardados en el equipo** (`s936_library_media`). Antes solo quedaba el nombre y se perdían al cerrar; los viejos piden su archivo una vez.
- **Álbumes** con canciones numeradas que se ordenan. Buscar mira en toda la música a la vez.
- **Si el estudio empieza a sonar, la Librería se calla,** y al revés.
- Sirve con los temas del estudio: el fondo y los botones cambian, las portadas conservan sus colores.
- **De paso:** Escape en los filtros de Escenario ya no cierra la Librería, y la práctica ya no se cae con un acorde sin dibujo en guitarra.
- **Límite conocido:** hacer el audio de una canción completa tarda; en el equipo de prueba, más de un minuto para una de 4:30. Muestra el avance. Los audios, las portadas propias y los karaokes viven solo en ese equipo, no en la nube. (Ya no: desde el 1 ene 2027 suben con la cuenta. Sección «Mi nube».)
- **Pruebas:** `pruebas/portadas.prueba.mjs`.

### Karaokes en la Librería y en el DAW (29 dic 2026)

- **Librería → «Karaokes»**: tarjeta con portada, artista y buscador. Clic: abre el reproductor para cantar. «Abrir en el DAW»: canción nueva. En los tres puntos: corregir la letra, nombre/artista/portada, quitar. La lista vive solo aquí; el reproductor vuelve a ella.
- El nombre, el artista y la portada se leen del MP3 cuando los trae.
- **Abrir en el DAW** (`js/karaoke-daw.js`): pregunta si guarda la canción abierta y crea otra con cada instrumento en su canal, su clave, su tempo y la letra por partes.
- **Tempo fino**: Moises da un número entero; se afina con los golpes de la batería (la canción de prueba decía 143 y era 142,56: al final se corría más de un segundo). El primer tiempo cae en el compás. En canciones de a tres (6/8, 3/4) se cambia el tempo para que los compases del DAW cuadren con los de la canción.
- **Varios canales del mismo instrumento** (guitarra, guitarra2…), con nombre propio.
- **Un solo audio por canal** (`take.audio`): las secciones usan pedazos del mismo archivo. La unión entre dos pedazos seguidos suena sin corte, también al partir una toma y al exportar.
- Pendiente: karaokes en la cuenta para abrirlos en el iPad (con límite por plan). El audio de los canales queda en este equipo. La letra no trae notas, así que «Letra y melodía» queda vacío.
- Pruebas: `node pruebas/karaoke-daw.prueba.js`.

### Karaoke desde MP3 (29 dic 2026)

- Botón **Karaoke desde MP3** en la entrada. Se trae una canción (MP3, WAV, M4A) o sus canales separados, sueltos o en .zip. Es aparte de la canción que se compone: no la toca.
- La app es `karaoke/` (React + flex; `npm run build` deja `app.js`), se abre con `js/karaoke-mp3.js` y usa la misma letra animada de la entrada (`js/karaoke.js`).
- Reconoce cada canal por el nombre del archivo: voz, coros, guitarra (líder, rítmica, acústica, eléctrica), bajo, batería, piano, teclas y Rhodes, trompetas y metales, vientos, chelo, violín, cuerdas. También el tono y el nombre. Con la voz y la canción completa, saca la música por resta.
- Voz original, de guía o sin voz; volumen por instrumento; tono (con su nombre) y velocidad, cada uno sin alterar el otro; repetir frase; pantalla completa. Todos los canales salen de un solo reloj (`motor-worklet.js`).
- Letra: `POST /api/ai/letra` del servidor (Whisper en Cloudflare Workers AI) devuelve cada palabra con su tiempo. Se corrige frase por frase, o se pega la letra buena y toma esos tiempos. Sin cuenta o sin internet, se pega y se marca a toque.
- El servidor no guarda el audio. La canción y su letra quedan solo en el equipo (IndexedDB), no en la nube.
- Después de la primera prueba del dueño: al marcar a toque se ve que la canción suena, con su onda para adelantar hasta la voz; y a una canción completa se le pueden traer sus canales sin perder la letra.
- No separa instrumentos: los canales se traen de Moises u otro. El motor propio queda para después.
- Prueba: `node pruebas/karaoke-mp3.prueba.mjs`. Sin probar: el servidor real, una voz en español, iPad físico.

### Tus capas: grabar encima del loop (29 dic 2026)

- En la entrada, con Repetir prendido y una o varias secciones escogidas, ● graba una **capa** (`js/capas.js`): cuenta o espera la próxima vuelta, graba una vuelta, para sola y queda sonando. «Seguir sumando» graba una capa en cada vuelta; las vueltas calladas no quedan.
- Graba lo que se toca en pantalla o en el teclado conectado (sin pasar por el micrófono), o lo que entra por micrófono, cable o Flow 8. Corrige el retraso del equipo; si aún queda corrido, − y + lo ajustan de a 10 ms.
- Cada capa tiene volumen, silencio, quitar y Deshacer. Se guardan en el equipo y viajan con la canción en ese equipo; el audio de las capas no sube a la nube hasta que pasan a los canales.
- «Pasar a los canales» las deja en su instrumento, encima de lo que ya había; cada voz va a su propio canal. A otra velocidad u otro tono quedan en gris y no suenan.
- Prueba: `node pruebas/capas.prueba.js`. Sin probar: con micrófono, Flow 8 y teclado de verdad.

### Dibujo grande al agregar un instrumento y karaoke por frases (29 dic 2026)

- En el menú **+** de los canales, al pasar por un instrumento sale su dibujo grande con el nombre, el mismo del canal (`js/iconos.js`). 📂 no lleva dibujo.
- El karaoke y la hoja para imprimir parten la letra por sus propios renglones, no cada dos compases: una frase que sigue en el compás siguiente se ve entera (`score` en `js/practica.js`). Si las notas no están atadas a la letra, queda el corte de antes.
- **«Despertar de un Sueño» en limpio:** se armó desde el PDF del Owner como proyecto `.s936` (letra, acordes, mapas de guitarra, batería, bajo, piano y una melodía guía propuesta). No está en este repositorio, que es público. Del Owner son las notas y la letra; los solos del PDF fueron sugerencia de una IA (Owner, 29 dic 2026) y su ritmo exacto no está escrito: van para oírlos y decidir.
- **Sin probar:** cómo suena de oído.

### La base de IA del estudio (29 dic 2026)

- **Una sola puerta** (Owner: «podemos usar la IA y nos alimentamos de una IA… las mismas que usamos en Autopilot»): el servidor atiende `/api/ai` (`src/ai.js` en el repositorio del servidor) y el estudio la usa con `js/ia.js`. Hoy la usan las baterías pedidas con palabras y el auxiliar de Cántalo.
- **Igual que Autopilot:** el modelo económico de Claude por defecto, el fuerte para lo difícil (melodías) y OpenAI de respaldo.
- **Primero solo para las cuentas del dueño:** 500 créditos al mes (1 crédito cubre hasta 1 centavo de dólar), 10 pedidos por minuto y tope de 10 dólares al mes para todo el estudio. Si la IA falla, no cuesta créditos. Se ve en Librería → Mi cuenta.
- Sin sesión o sin plan, todo sigue como antes: la ayuda sin IA y, si la persona la puso, su clave de Gemini. «Subir una canción y sacar letra y secciones» sigue con Gemini, porque necesita oír audio.
- **Secretos en Cloudflare (los carga el Owner):** `STUDIO_ANTHROPIC_API_KEY`, `STUDIO_OPENAI_API_KEY` y `STUDIO_AI_ACCOUNTS`.
- De paso se cerró la entrada de prueba `POST /api/songs`, que aceptaba canciones sin sesión.
- **Sin probar:** respuestas reales de las IA (faltan las claves).
- **Sigue:** separar un MP3 en sus instrumentos y sacar el karaoke de la voz; después, el copiloto y la venta de planes.

### La entrada: tocar y cantar (29 dic 2026)

- Al llegar, el estudio abre en la entrada (`js/practica.js`, `js/karaoke.js`): la letra viene acercándose suave, palabra por palabra, con cada acorde encima, y debajo el instrumento grande. El botón del Chart va y vuelve entre la entrada y el Chart, que queda montado debajo. Se quitó la práctica que tapaba toda la pantalla.
- Mandan los botones maestros de arriba. Nuevo **Repetir**: prendido, tocar una o varias secciones seguidas las repite; apagado, tocar una sección va hasta ella. Antes el Chart siempre repetía.
- Una sola velocidad, la del metrónomo: 50%, 75% y 100%. Practicar lento o en otro tono no cambia la canción; «Dejar así» sí la pasa al tono nuevo.
- Los instrumentos se recogen al tocar (o quedan siempre abiertos o recogidos). Batería usa el dibujo del panel de tambores y Voz muestra letra y partitura.
- «Ver y oír» es una subbarra: qué se ve, y qué suena con su volumen, solo para practicar.
- Parada la canción, el instrumento se toca libre (pantalla o teclado conectado) y dice qué acorde es.
- Los textos «Intro instrumental…» son notas para el músico y ya no salen como letra: ahí mandan los acordes.
- Corregido: Escape quitaba el Chart; al oír un canal solo se colaba el primer tiempo de los demás; cuatro micrófonos viejos abrían en modo llamada.
- Prueba: `node pruebas/karaoke.prueba.js`. Sin probar: al oído, teclado MIDI de verdad, iPad físico.

### Mejoras en Voz (27 dic 2026)

- La primera nota ya no queda encima de la clave ni del 4/4; el clic usa el mismo corrimiento y el compás 2 sigue cuadrado con el Chart.
- Una sola barra de Voz (Editor, Auto-Acordes, llave, Grabar, Subir), al lado de Figura. Ya no tapa el tempo ni la llave. Se oculta con el editor grande abierto, que trae los mismos botones, salvo si se está grabando.
- PLAY del editor grande agenda las notas en el reloj de audio: no se corre del ritmo, respeta la duración real y para al cerrar el editor.
- El pentagrama dibuja cada nota en su altura real (el Do 4 en la rayita de abajo; antes salía una octava más arriba), con ♯, ♮ y sus rayitas. Voces muy graves: clave con 8 debajo. Las notas guardadas no cambian, solo dónde se dibujan.
- Barra de secciones: al mover, duplicar o quitar una sección repetida, cada una se lleva su melodía, letra, canales y mezcla (antes pasaban a otra aparición). Vale en Voz y en Arreglo de la Canción (`snapshotStructure` / `commitStructure`). Quitar en Voz tiene «Deshacer»; lo quitado queda apartado (`…__quitada_…`), no se borra.
- Arreglo de la Canción vuelve a leer lo que cambió Voz, para no pisarlo.
- La lista de compases muestra el número real (antes 6 decía «2»). La letra se escribe de corrido con Tab y «de-un» reparte una sílaba por nota.
- La melodía, la letra y las secciones de Voz van dentro de la canción (`js/song-voz.js`): Librería, nube, JSON y snapshots. Al abrir otra canción se pone la suya, y si no trae, Voz queda limpia. Antes de abrir o crear otra, si hay melodía sin guardar, pregunta.

### Cabecera de los canales (propuesta, 27 dic 2026)

- Misma cabecera en Chart, Voz e instrumentos: ícono grande, nombre y volumen corto arriba, botones abajo.
- Los controles de Voz (Editor, Auto-Acordes, Grabar, Subir, llave) viven en el canal Voz; ya no hay barra flotante.
- Cántalo y Escuchar salen del menú ⋮ y quedan como botones del canal, siempre en el mismo lugar. En ⋮ quedan L/R y Borrar pista.
- La letra se puede escribir muy rápido sin perder sílabas.

### Grabaciones de los canales con la canción (27 dic 2026)

- El audio de cada toma queda guardado en el navegador (IndexedDB `studio936_pistas_audio`); antes se perdía al cerrar la página.
- La canción guarda la lista de tomas, canales y mezcla (`canales`, en `js/song-voz.js`). Al guardar con sesión, las tomas que faltan suben a la nube y la canción anota dónde quedaron: se abre en otro equipo.
- Borrar una toma no borra su audio hasta guardar, y solo si ninguna otra canción de la Librería la usa.
- La sesión se reconoce al cargar la página (antes, solo al abrir la Librería, y lo guardado antes no subía a la nube).
- Límites: 25 MB por toma en la nube; el JSON bajado lleva la lista de tomas, no el audio.

### Cántalo como entrada principal y edición de canales (27 dic 2026)

- Canales: sin barra de volumen en la cabecera (está en el clic derecho y en ⋮), Cántalo es un micrófono con destello, y hay canal Sintetizador. Mute, solo y volumen valen para toda la canción.
- Pedazos: cada uno guarda el compás donde empieza (`bar`). Mover, partir, recortar, cortar, copiar, pegar, duplicar y deshacer, con imán y entre secciones y canales. Al dar Play suena cada pedazo donde se ve, en todas las secciones (antes solo la primera).
- Batería con la boca: `Detector.drums` separa bombo, redoblante y platillo. Los golpes se fabrican en `motor.js`; no son grabaciones.
- Pantalla de lado a lado, 8 compases a la vista y botón para dejar Cántalo abajo con los canales arriba. Las notas se arrastran en el pentagrama y en la cinta; doble clic agrega.
- Lo grabado desde un canal queda puesto en él y la siguiente grabación va a continuación.
- Original: lo cantado o tocado se guarda sin cambios con su fecha y su huella SHA-256 (`take.original`), va a la nube con la canción y se baja desde el menú del pedazo. Es un respaldo, no un registro legal. Con teclado MIDI no hay audio original. La fecha es la del equipo.
- Sin probar: voz real, Flow 8, teclado MIDI físico, iPad físico.

### Guitarras reales (27 dic 2026)

- Tres guitarras grabadas, de dominio público: acústica de metal, española y eléctrica (`js/guitarras/`, créditos ahí). Una grabación cada dos semitonos o menos (cada tres en la eléctrica), con tres fuerzas; las notas repetidas alternan la toma y la afinación va corregida.
- `js/guitarras-reales.js` las toca en los acordes de la app (guitarra, cuerdas y eléctrica) y en Cántalo, que suma «Guitarra española». Se descargan solo al usarlas (3 a 4,5 MB cada una). Si no cargan, los acordes siguen con el sonido anterior.
- `herramientas/guitarras.py` rehace los archivos desde las grabaciones originales.
- Las tomas ya puestas en los canales no cambian: hay que actualizarlas desde Cántalo.

### Batería real y columna de canales (27 dic 2026)

- Batería grabada (`js/baterias/`, créditos ahí): acústica (dominio público, por defecto), rock y percusión latina (conga, tumba, bongó, campana, claves, maraca, güiro, pandereta, palmas). Hasta cuatro fuerzas y tomas que se alternan; el platillo cerrado calla al abierto.
- La batería rock obliga a dar crédito en la canción publicada: «Drum samples provided by DrumGizmo.org». La app lo avisa en Cántalo y en el editor de batería.
- `js/bateria-real.js` la toca en el Play de la canción, el editor de batería, el módulo Drums y Cántalo. Carga aparte de los demás instrumentos (la falla de los Cambios 472-474). Si no carga, suena la de antes. La «Electrónica» y los géneros electrónicos de Drums siguen con el sintetizador.
- Pesa 0,6 a 1,4 MB por archivo. La acústica y la percusión bajan al primer toque; la rock, solo al usarla. Se rehace con `herramientas/baterias.py`.
- La columna de canales pasa de 320 a 248 px (sin hueco antes de la canción) y Voz usa los mismos botones que los demás. Las dos voces se llaman «Voz · partitura» y «Voz · grabada».
- Sin probar: cómo suena al oído (solo se midió), iPad físico.

### Instalable en el iPad y sin internet (27 dic 2026)

- `manifest.webmanifest`, `docs/app/` (ícono 9:36) y `sw.js`: desde Safari, Compartir → «Agregar a pantalla de inicio». Con internet siempre manda lo último publicado; sin internet abre lo guardado.
- Instalada, `js/instalar.js` guarda los sonidos (unos 25 MB) la primera vez. Si se agrega o cambia un sonido: `node herramientas/sin-internet.js` (rehace `sonidos.json`).
- Sin internet no funcionan: la cuenta y la nube, la IA, YouTube y la radio.
- En el iPad la aplicación instalada y Safari guardan aparte: las canciones se pasan con la cuenta (Librería).
- Instalarla **no** la vuelve privada: el enlace y el repositorio siguen siendo públicos.

### La orquesta, sonidos electrónicos y tocar la melodía (27 dic 2026)

- `js/orquesta.js`: una banda para cada uno de los 21 ritmos (bajo, acompañante, adornos, fondo y percusión), en el Chart y en la pantalla principal. Tu instrumento toca tus mapas; el bajo camina hacia el acorde que viene; el coro suena más lleno que el verso. Botón 🎻 en la fila Chart: cambiar, bajar, apagar u oír solo a cada músico, o volver a «Solo mi instrumento». Se guarda con la canción.
- `js/sintes.js`: 14 instrumentos fabricados en el equipo (bajos electrónicos, sintetizador ancho, notas con eco, colchón, cuerdas, metales, acordeón, Rhodes…) y batería electrónica para los ritmos electrónicos. Cuerdas, metales y acordeón son sintetizados, no grabados.
- La fila «Melodía guía» ahora se llama **Letra y melodía**. `js/teclado-guia.js`: se toca en un teclado real y queda escrita en la partitura. Entra por USB (MIDI) o por sonido (Flow 8), paso a paso o a tiempo con metrónomo. Por sonido, una nota a la vez. El piano de la barra es el mismo de la aplicación (`#piano`), que se trae y al cerrar vuelve a su lugar. Es para cuando no hay teclado (iPad): con uno conectado se esconde, y tiene su botón.
- La melodía suena con el instrumento de su fila; el de arriba es el de los acordes. El editor grande ya muestra y cambia el de la melodía.
- Prueba: `node pruebas/orquesta.prueba.js`. Falta probar con un teclado y un Flow 8 de verdad.

### Piano y bajo grabados (27 dic 2026)

- El piano (tres fuerzas) y el bajo eléctrico tocado con los dedos son grabaciones reales de Meta Open Sound (dominio público), en el Chart, la Melodía guía y Cántalo. Se rehacen con `herramientas/guitarras.py --base`.
- Los acordes del ukelele sonaban una octava más arriba de lo real: corregido.
- Revisión de la orquesta (sin construir): el acompañamiento toca bajo, arpegio y acordes con **un solo instrumento**, el elegido arriba, más la batería.

### Mapas completos y ukelele grabado (27 dic 2026)

- Faltaban mapas de guitarra para m9, maj9, add9, dim, aug, sus2, m6, 7♭9 y otros, y casi todos los de ukelele. `js/mapas-acordes.js` busca posiciones que quepan en una mano y solo acepta las que tienen las notas del acorde. El catálogo de siempre manda; esto llena lo que no estaba y da más alturas para elegir.
- El ukelele del catálogo se dibujaba con las cuerdas al revés: corregido. C6 de guitarra tenía notas de Cmaj7: corregido.
- El ukelele sonaba con un **banjo** (la librería vieja no traía ukelele). Ahora es un ukelele grabado, de FreePats (dominio público).
- Prueba: `node pruebas/mapas.prueba.js`.

### Melodía guía, acordes sugeridos y varias voces (27 dic 2026)

- La fila «Voz · partitura» se llama **Melodía guía**. Suena con el instrumento que se elija (piano, guitarra, saxo…), con volumen, solo y L/R propios que se guardan con la canción. Empieza en silencio en el Play de la canción; ▶ la toca sola.
- Su micrófono abre Cántalo, que saca las notas en el equipo, sin IA ni llave. Se quitó la grabadora con Gemini; la IA queda solo para subir una canción entera y sacar letra y secciones.
- Acordes sugeridos (`js/acordes-guia.js`): el Chart muestra en punteado el acorde que propone la melodía en los compases vacíos y en los que chocan. Nada cambia sin un clic. Las tensiones del jazz (9, 13, ♭9, m7♭5…) cuentan como correctas. Cada sugerencia trae colores, los mapas verificados del motor Entrada + Drop a distintas alturas y paso directo al Chord Maker. Reemplaza a «Auto-Acordes», que pisaba todos los acordes.
- Los acordes de relleno del Chart (cuando la sección no tiene propios) no cuentan como escritos: si no encajan, también se sugiere.
- Falla corregida: lo ajustado en el Chord Maker (acordes, ritmo y digitación) no se guardaba con la canción y podía verse en otra. Ahora va en `chart` (`js/song-voz.js`). Las canciones guardadas antes lo suman la próxima vez que se guarden.
- El Chord Maker muestra la digitación guardada aunque esté en trastes altos. Con «Guitarra (cuerdas)» y «Guitarra Eléctrica» el Chart abre el mástil (antes abría un piano).
- Voces: Voz, Voz 2, Voz 3…, cada una con su mezcla y su nombre.
- Prueba: `node pruebas/acordes.prueba.js`. Sin probar: al oído, voz real, iPad físico, cuenta real en la nube.

### Ver y Oír, tablatura y punteo (29 dic 2026)

- **Ver** y **Oír** son dos botones junto al instrumento; cada uno abre su ventanita. Se quitaron «Ver y oír» de arriba, «Barra: …» y «La nota que se canta» (Owner).
- **Oír** separa la banda del estudio (turquesa) de la grabación (naranja). Cada lado se apaga completo con un toque y recuerda lo que tenía. Si suenan las dos baterías, avisa y deja quedarse con la grabada.
- **Tablatura** (`js/tablatura.js`): la melodía de la voz en guitarra, bajo y ukelele, alineada con la partitura. **Punteo de la voz:** el instrumento enciende la melodía nota por nota; la guitarra lead abre así.
- **La batería grabada mueve el dibujo** (`js/oido-bateria.js`): el estudio escucha el canal. Medido con baterías del propio estudio: bombo 94%, platillos 90%, redoblante 88% (con 20% de golpes de más), toms 62%. No distingue ride ni hi-hat abierto: los muestra en el hi-hat.

### El instrumento escogido muestra lo suyo (29 dic 2026)

- Owner: «si yo tomo la voz, debería haber la voz; si tomo la guitarra líder, la guitarra líder, tanto en partitura como en tablatura». La guitarra, el bajo y el piano muestran lo que tocan en su canal grabado; el ukelele y los que no tienen canal, la voz.
- Con dos guitarras grabadas, la líder toma la que se llame líder, solo o lead (o la segunda) y las demás, la base.
- El oído es **Basic Pitch** de Spotify (Apache 2.0, `vendor/basic-pitch`, 230 KB): se puede vender. Corre en el navegador (`js/oido-notas-trabajo.js`), una vez por canal; queda guardado en el equipo.
- `js/oido-notas.js` limpia ecos y pone cada nota en su compás; `js/partitura.js` la escribe en su clave (guitarra en sol con 8, bajo en fa, piano a dos pentagramas); `js/tablatura.js` (`hands`) busca la posición de la mano.
- Medido con guitarras, bajo y piano de notas conocidas: halla el 84% y el 95% de lo que escribe es correcto; en arpegios y punteos, casi todo. En acordes rasgueados se le escapan notas dobladas. No se ha medido con distorsión.
- Pendiente: corregir a mano una nota de la guitarra.
- Arreglo (29 dic): la página decía «No pude oír este canal» porque el modelo quedó fuera del repositorio (`.gitignore` excluye `*.onnx`). Ya entra, y `pruebas/publicado.prueba.js` revisa que todo archivo que la aplicación pide esté en el repositorio. Todo instrumento grabado abre en lo que toca, directo en el mástil, y el aviso trae «Intentar otra vez».

### Las canciones nuevas entran por la Librería (29 dic 2026)

- Owner: en la Práctica no se suben canciones; se empieza por los audios y de ahí se convierte. Se quitó «Karaoke desde MP3» de la Práctica. Se entra por Librería → Audios (o Karaokes).
- «Abrir en el DAW» de la canción que ya está abierta va directo a ella: no pregunta, no la vuelve a cargar y conserva los cambios sin guardar. Solo pregunta si la abierta es otra y tiene cambios.
- Cambiar de canción ya no pregunta: si la abierta está en la Librería, sus cambios se guardan solos y sale «Guardé los cambios de…» con **Deshacer** (12 segundos). Solo se pregunta por una canción que nunca se ha guardado.
- **Error corregido (pérdida de trabajo):** «Nueva canción» del menú y abrir un JSON dejaban marcada como abierta la canción anterior; al guardar, la nueva reemplazaba a la vieja en la Librería. Ahora la nueva se guarda aparte.
- Cantar lee lo guardado; la espera dice «Abriendo tu karaoke guardado…» en vez de «Abriendo batería · 0 de 5».
- Los avisos se apilan: ninguno tapa a otro.

### Salsa, cumbia y bolero de verdad (30 dic 2026)

- Owner (músico y bailarín de salsa y cumbia): los latinos sonaban «muy maluquitos». Causa: el estudio ponía una batería de rock (bombo, redoblante y platillo) debajo de las congas, y la clave iba a mitad de velocidad.
- **Sin batería de rock** en los tres: la percusión la lleva la orquesta. Si está apagada, suena la misma percusión. Lo que alguien escribió en su batería se respeta.
- **Salsa:** clave 2-3; bongó y cáscara en el verso, campanas en el coro, abanico del timbal cada cuatro compases, montuno en octavas que se adelanta al acorde, moña de trombones y trompetas. **Tres cubano** para el tumbao.
- **Cumbia:** gaita hembra y macho, millo, llamador, alegre, tambora, guacharaca y maracón. **Acordeón vallenato:** un Hohner de botones grabado (reemplaza al sintético).
- **Bolero y jazz:** trompeta con sordina.
- Funk, rock, pop, balada, jazz, blues y reggae: la batería automática usa ahora los ritmos de `js/ritmos.js`, suave en la intro, más fuerte en el coro y con redoble cada cuatro compases.
- Panel de batería: «Tambores latinos», 17 golpes nuevos; salsa, cumbia y bolero rehechos.
- Sonidos de dominio público; se rehacen con `herramientas/latinos.py`. Gaitas, millo, guacharaca, timbal y tres son aproximaciones: faltan grabaciones reales.
- Pidió después: heavy metal; mejores pop, rock y funk; electrónica mejor; en la consola, escoger un ritmo de la banda y ver la letra del karaoke para cantar como DJ.

### Consola en vivo — publicada (30 dic 2026)

- Owner: cantar como DJ viendo el karaoke, tocar encima de una banda, encolar canciones separadas y grabar. «Una súper arma» para computador o iPad. Aprobó la maqueta (`maquetas/consola-en-vivo/`) y pidió además conectar su guitarra o su teclado ahí mismo.
- **Letra y micrófono** (`letra.mjs`, `Letra` en `Consola.jsx`): la letra del karaoke con sus acordes encima. La voz sale con eco o sala; empieza en «No oírme» para que no pite.
- **Banda en un plato** (`banda.mjs`): los 22 ritmos. Es un plato con una pista en silencio que lleva la cuenta, y por eso se iguala y se mezcla como los demás. Sigue los acordes y la clave de la canción del otro plato, o una de cuatro vueltas. Suave/Normal/Fuerte, Redoble, Corte, Subida, Final. Los acordes oídos quedan guardados por canción.
- **Tocar en vivo**: ocho sonidos, ocho teclas en la clave (Z a la coma), teclado MIDI, y guitarra o teclado por cable con los pedales del estudio.
- **Cola**: canciones con los canales que entran, o bandas. «Ya» entra igualada y en el uno; «Que mezcle solo» pasa en 4, 8 o 16 compases. En la maqueta decía «Entra en el coro»: se cambió por esos compases, porque un MP3 no dice dónde está el coro.
- **Grabación**: la mezcla va a Audios y, si hubo voz o instrumento, queda también un karaoke con la música, la voz y el instrumento separados; «Mezcla al DAW» abre esos canales.
- **Ritmos nuevos**: heavy metal (guitarra con distorsión, también en el estudio y al exportar) y baterías propias para trance, eurotrance, electro, deep house y dubstep.
- La reverberación de cada motor va ahora por salida (`bateria-real`, `guitarras-reales`, `sintes`), para que cada plato tenga la suya.
- Sin probar: micrófono, guitarra y retraso de la voz con equipo real; iPad real. Dos entradas a la vez por el mismo aparato (Flow 8) llegan mezcladas si el navegador no las separa.
- Pruebas: `pruebas/banda.prueba.mjs`.

### Pop, rock, funk y jazz rehechos, y retraso medido — publicado (30 dic 2026)

- Owner: el jazz le sonaba a música folclórica, y el funk, el pop y el rock no lo convencían. Eligió «Mejorar esos ritmos».
- **Jazz**: contrabajo de verdad (`js/guitarras/contrabajo-1.mp3`, VSCO 2 CE, CC0) caminando hacia el acorde que viene; el piano suma séptimas y novenas según las notas de la canción (`colored` en `js/orquesta.js`) y no acompaña dos compases seguidos igual; la trompeta entra por medio tono. El bolero usa el mismo contrabajo.
- **Funk**: el bajo va con el bombo, la guitarra rasca semicorcheas con acordes de tres notas, los metales contestan y el Rhodes sostiene.
- **Rock**: guitarra con distorsión moderada; apagada con la palma en el verso y abierta en el coro. La segunda guitarra hace arpegios limpios.
- **Pop**: rasgueo con acentos, bajo con el bombo y piano en arpegios.
- **Sincronización** (Owner: «es importante que se sincronice muy bien»): «Medir el retraso de mi equipo», junto al micrófono de la consola (`libreria/src/retraso.mjs`). Suenan ocho golpes y se mide cuánto tardan en volver; queda guardado por entrada y sirve también para el instrumento si entra por el mismo aparato. En la prueba, con 120 y 310 ms simulados, la voz queda a 0 ms de la música.
- Lo que se toca con el teclado MIDI o las teclas de la pantalla se graba con la mezcla: ahí no se puede correr después. Con audífonos de cable el retraso es mínimo; con Bluetooth, no.
- Sin probar: el Flow 8, el MIDI y el micrófono del Owner (queda para el 31 dic).
- Pruebas: `pruebas/orquesta.prueba.js`, `pruebas/retraso.prueba.mjs`.

### Escenario — publicado (30 dic 2026)

- **Pedido del Owner:** el sitio más bonito para mostrar la música, conectado con YouTube si la persona quiere. Maqueta aprobada: «Construir el Escenario».
- **Antes:** «Publicar» solo guardaba en ese navegador; compartir, comunidad y aplausos no eran de verdad. Ese código se quitó (`stagePosts` se conserva para poder subir lo que alguien preparó antes).
- **Pantallas** (`libreria/src/Escenario.jsx`): «Descubrir» (el concierto, con luces que siguen la música y la letra), «Mi escenario» (perfil, canciones, aplausos, canal de YouTube) y subir en tres pasos con vista previa. Se suben composiciones, audios y karaokes. El botón «Filtros» se cambió por los géneros a la vista, como en el resto de la Librería.
- **Página del enlace** (`escenario/`): `?c=` una canción, `?a=` una persona. Sin cuenta. Comparte la escena (`libreria/src/escena.jsx`).
- **Servidor** (`src/escenario.js` en studio936-composer-api): datos en D1, audio y portada en R2. Topes: 25 MB por audio, 60 canciones y 500 MB por persona, 8 GB en total. El correo nunca se muestra.
- **Descubrir está cerrado al público** (`STAGE_OPEN = "no"`): cada quien ve ahí solo lo suyo; páginas y enlaces sí funcionan. Con tres reportes desde conexiones distintas la canción se esconde. Para revisar reportes y retirar canciones, el Owner carga en Cloudflare el secreto `STUDIO_STAGE_ADMINS` con su correo.
- **MP3:** se hace en el equipo de la persona con lamejs (LGPL-3.0, archivo aparte y con su licencia).
- **Probado:** servidor (también en el Cloudflare local), subir, cambiar, bajar, karaoke, composición, cuenta a mitad de camino, reportar; 1920, iPad, celular y temas claros. **Sin probar aquí:** YouTube real, iPhone real y la subida contra la nube publicada.
- **Falta para abrirlo a todos:** condiciones de uso y quién revisa los reportes. Después: que WhatsApp muestre la portada de cada canción (hoy sale una imagen general; pide dominio propio) y subir videos al canal desde el estudio (permiso de Google).

### Limpiar mi voz — publicado (30 dic 2026)
- **Pedido del Owner:** quitar los ruidos de fondo y las respiraciones mal hechas.
- Está en la misma pantalla de Afinar, con dos pestañas: **Limpiar** y **Afinar**. Al terminar de grabar hay un botón para cada una; en los canales se entra por el diapasón. Primero se limpia y después se afina, sobre la misma voz.
- **Ruido de fondo:** aprende cómo suena el cuarto en las pausas y lo resta. Debajo de la voz resta menos, para no apagar el timbre. Si no hay una pausa callada, lo dice y no inventa.
- **Respiraciones:** las marca en lila y se dejan, se bajan o se quitan, todas o una por una. «Limpiar todo» las baja, no las quita: una voz sin respirar suena falsa. **Marcar un ruido** borra a mano un golpe o un chasquido.
- La voz se dibuja por fuerza: en ámbar queda lo que se quitó. «Como canté / Limpia» compara con la banda. Lo cantado sigue guardado como original.
- Al dejar una segunda toma en los mismos compases, ahora avisa que ya había una voz ahí y que las dos suenan a la vez.
- `js/limpiar-cuentas.js` (nuevo), `js/afinar.js`, `js/afinar-trabajo.js`, `js/mi-voz.js`. Pruebas: `pruebas/limpiar.prueba.js` y `pruebas/pantalla/limpiar.pantalla.js`. Con una voz real y ruido agregado: el fondo bajó unos 20 dB, 12 de 12 respiraciones encontradas y ninguna «s» confundida. **Límite:** no quita una banda o un metrónomo que se metió por el micrófono; para eso, audífonos. **Falta** el oído del Owner.

### Afinar mi voz — publicado (30 dic 2026)
- **Pedido del Owner:** ver la afinación, poder editarla y que el autotune la deje perfecta. Sin IA: la nota sale de la vibración de la onda.
- Se abre con **Afinar** al terminar de grabar la voz en la práctica, o con el botón del diapasón en cualquier canal de voz que ya tenga grabación (también las traídas o separadas de una canción). En ese canal, «por dónde entra tu voz» pasa al menú ⋮; en uno vacío sigue a la vista.
- La voz sale nota por nota encima de la melodía escrita. **Afinar todo** lleva cada nota a la melodía; si ahí no hay melodía, si es un adorno corto o si es una segunda voz, a la nota más cercana de la clave. Se puede escoger la guía.
- **Natural a Robot:** en Natural quedan el vibrato y los deslices; en Robot cada nota queda recta. Cada nota se puede subir, bajar, arrastrar o dejar como se cantó. «Como canté / Afinada» compara mientras suena la banda.
- Cambia la nota sin cambiar el timbre ni la duración, y las consonantes y respiros no se tocan. Corre en segundo plano, en el equipo de la persona.
- Lo cantado queda guardado como «original» de la toma, con fecha y huella; se puede reabrir, cambiar o volver a como se cantó, y Ctrl Z lo deshace.
- `js/afinar.js`, `js/afinar-cuentas.js`, `js/afinar-trabajo.js` (nuevos), `js/mi-voz.js`, `js/suite-pro-track-recorder.js` (`laneTakes`, `retune`). Prueba: `pruebas/afinar.prueba.js`. Medido con una voz real de práctica (Vocadito, CC BY 4.0; no está en el repositorio): de 13 a 28 notas en su sitio, de 28. **Falta** el oído del Owner y su voz.
- **Idea (pregunta del Owner):** autotune en vivo como efecto de la consola y de la entrada del micrófono, guiado por la clave.

### Grabar mi voz en la práctica — publicado (30 dic 2026)
- **Pedido del Owner:** al escoger «Voz» no se sabía dónde conectar el micrófono, y al grabar la letra se quedaba quieta.
- Al escoger Voz sale una barra: botón del micrófono (Flow 8 u otra entrada), la barrita de volumen, la nota que se canta y qué tan afinada va. El ● de arriba es el único que graba: cuenta cuatro y arrancan juntas la banda, la letra y la grabación. Se para con ●, con ▶ o sola al final.
- Graba la canción desde donde va la línea, o solo la parte o los compases marcados. Sobre la partitura queda pintado por dónde fue la voz: aguamarina afinada, amarillo alta o baja.
- Al parar: oírla con la banda, volumen, correrla de a 10 ms, porcentaje de afinación, Botar o Dejarla. Si se graba otra, se puede volver a la toma anterior. Queda en un canal de voz propio: nunca encima de la voz que traía la canción. Si ya había una mía en esos compases, se escoge entre cambiarla o dejar las dos. Si se sale sin decidir, se guarda sola.
- Con la canción lenta o en otro tono no graba: ofrece ponerla como es.
- **Con Voz escogida, ● ya no graba una capa:** las capas de voz se hacen en el Looper.
- **Arreglo del reloj:** el reloj del Chart redondeaba cada tiempo y en una canción larga la banda se corría frente a los canales grabados (en 100 compases a 95, unos 0,17 s). Ahora cada tiempo se cita contra el reloj de audio.
- `js/mi-voz.js` (nuevo), `js/practica.js`, `js/suite-pro-chart-v260-cambio100.js` (reloj), `js/suite-pro-pentagram.js` (`spot`), `js/mandos.js`. Prueba: `pruebas/mi-voz.prueba.js`. **Falta probar** con voz, Flow 8 y audífonos reales.
- **Ideas (batería, preguntas del Owner):** buscador de ritmos tocados por bateristas reales con Groove MIDI Dataset (1.150 grabaciones, 13,6 horas, licencia CC BY 4.0: se puede vender dando crédito a Google Magenta).

### Cántalo en el Looper — publicado (30 dic 2026)
- **Pedido del Owner:** hacer todos los instrumentos cantando, sin conectar nada. Cada pista vacía trae tres botones en su tarjeta: **Cantarlo**, **Tocarlo** y **Micrófono**. La primera vez que se escoge Cantarlo, todas las pistas quedan para cantarlas, menos la voz.
- Se canta una nota a la vez y la vuelta siguiente ya suena con el instrumento, desde el primer tiempo (se prepara un poco antes de cerrar). En «Libre», la primera vuelta tarda un momento, porque no se sabe cuándo va a cerrar. La batería se hace con la boca: pum, ts y ka.
- En los tres puntos: sonido (cambia lo ya cantado), ajuste (Como lo canté, Suave, Exacto), altura, una nota o un acorde (el de la canción en ese compás, o el que manda la nota) y oír la voz original, que siempre queda guardada.
- En el centro sale la nota que se está cantando, y en la tarjeta se ven las notas que entendió.
- `libreria/src/canta.mjs` (cuentas), `looper.js` («Cántalo»), `Looper.jsx` (`How`), `js/oido-canta.js` (usa el detector de Cántalo). Pruebas: `pruebas/canta-looper.prueba.mjs`.
- **Falta probar** con voz y micrófono reales. Con parlantes, el micrófono oye la banda: se recomienda usar audífonos.
- **Ideas:** tiple colombiano. El Owner mandó tres grabaciones de referencia (solo para estudiar el sonido, no se usan ni se suben): hay notas muy altas y armónicos. Para que suene igual: grabar un tiple real, con notas normales, armónicos y rasgueo.

### Soy el líder, trompetas de jazz y otros sonidos — publicado (30 dic 2026)
- **Acompaño / Soy el líder**, junto al instrumento de la práctica. Acompaño: los acordes, como siempre. Líder: se ve y **se oye** la melodía con ese instrumento, al frente; la banda baja. Guitarra Lead abre de líder. Si el instrumento está grabado, el líder es la grabación. Sin melodía escrita ni canal, el botón queda apagado y lo explica. Se quitó «Acordes / Punteo» de Ver: era lo mismo.
- Código: `forward()`, `lift()` y `papel()` en `js/practica.js`; `setFront()` en `js/suite-pro-track-recorder.js`.
- **Grabaciones reales nuevas (CC0):** trompeta de jazz, trompeta mute (sordina Harmon, ahora con dos fuerzas), trompeta mute años 20 (sordina recta), saxo tenor, violín, chelos y cuerdas. La guitarra lead sale de la eléctrica grabada, con amplificador. Se rehacen con `herramientas/latinos.py … solistas`.
- **Acordeón vallenato** (Owner: «se suena como si fuera de teclas»): más brillo y golpe de fuelle, y la banda lo toca con pitos de a dos, repique y adorno (`pitos()` en `js/orquesta.js`), no con acordes de piano. Falta su visto bueno de oído.
- **Ideas:** tiple y bandola (muestra de tiple hecha con cuerdas de acero, solo para oír); lo mejor es grabar uno real. Pasillo (3/4) y bambuco (6/8) necesitan que el estudio maneje esos compases: hoy es 4/4.

### Looper con tu canción — publicado (30 dic 2026)
- Dos puertas. Desde la Librería: Looper en blanco, propio, que se vuelve canción con sus canales. Desde la práctica: llega cargado con la parte marcada (o la parte donde va la línea; hasta 32 compases).
- A la izquierda «Tu canción»: hasta 6 canales, los grabados o la banda que se oye en la práctica, con volumen y silencio. Lo callado en la práctica llega callado. A la derecha «Lo que grabas encima»: tu instrumento, tu voz y las que se agreguen.
- Arriba se cambia de parte sin salir. Cada parte de cada canción guarda lo suyo aparte (`s936_looper_cancion_v1`). «Ponerlo en …» pasa solo lo grabado; «Crear la canción» lleva todo. Los canales entran en mono, a su tempo y tono originales.
- `js/exportar.js` (`piece()`), `js/practica.js` (`looper()`), `libreria/src/looper.js` (`bring()`), `Looper.jsx` (`SongCard`).

### Práctica: instrumento arriba y secciones que se deslizan — publicado (30 dic 2026)
- El instrumento sube a la barra de la canción, junto a Estilo y Clave. «Compases» pasa a la izquierda de las secciones, al lado de «Toda la canción», y se queda fijo (apagado si no hay nada escogido).
- Si no caben todas las secciones, la fila se desliza suave: flechas, rueda, dedo o arrastrando. Los bordes se desvanecen y la sección que suena se trae sola a la vista. Si caben, no sale nada.
- Ajuste (publicado): el botón del instrumento lleva el mismo fondo suave de Estilo y Clave, y el orden de abajo es «Compases», «Toda la canción» y las secciones, sin cortes.
- `js/practica.js` (`rail()`). En iPad parado y celular la fila va en su propia línea.

### Looper — publicado (30 dic 2026)
- **Pedido del Owner:** que «Tus capas» sea un looper de verdad, como el Grand Canyon y los que ya usa, para practicar, crear y pasar a canción. Maqueta aprobada: `maquetas/looper/`.
- **Dos entradas, un solo Looper:** en la práctica, la barra de antes se llama «Looper» y hay un botón «Looper» al lado de Oír; en la Librería, «Looper» debajo de «Consola DJ». Si hay una parte completa marcada, el Looper abre con ella y con las capas que ya tenga (a la velocidad y en el tono de la canción).
- **Cómo se graba:** Libre (la primera vuelta marca el tempo y el largo), Con claqueta, o Con mi canción (su tempo, sus compases y sus acordes en el centro del disco). Se pisa Grabar, la vuelta cierra sola y queda sonando; se suma encima las veces que se quiera. Se puede entrar en cualquier punto de la vuelta.
- **Pistas (hasta 8):** con instrumento o micrófono (Flow 8, entrada 1 o 2), con los tambores o los sonidos del estudio (pantalla o teclado MIDI), o con un ritmo ya hecho. Volumen, callar, deshacer la última capa, 1, 2 o 4 vueltas, y al revés, mitad o doble.
- **Escenas (hasta 6):** guardan qué pistas suenan y entran en el siguiente compás. «Hacer la canción» las pone en orden: crea una canción nueva con secciones y un canal por pista, la lleva mezclada a la consola, o la pone en la parte de la canción abierta.
- **Manos y pies:** dedo, teclado del computador (Espacio, S, Z, →, 1 a 6) o pedal MIDI, que se le enseña en «Conexiones». Ahí también se corre lo grabado si suena tarde (el mismo ajuste de la práctica).
- Todo queda guardado en el equipo como se dejó. Al cerrar se sueltan el micrófono y el MIDI.
- **Falta probar con aparatos reales:** el tiempo con el Flow 8, el teclado y el pedal. Un looper de pedal entra solo como sonido.
- Archivos: `libreria/src/looper.js` (motor), `vueltas.mjs` (cuentas), `Looper.jsx`, `looper.css`, `js/capas.js`, `js/practica.js`, `js/karaoke-daw.js`. Pruebas: `pruebas/looper.prueba.mjs`.

### Práctica más limpia — publicada (30 dic 2026)
- **Instrumento fijo:** con la letra a la vista, el diapasón, el piano y la batería quedan siempre del mismo tamaño y abajo. Al quitar partitura o tablatura, el espacio pasa a la letra. «Solo instrumento» sigue usando toda la pantalla.
- **Dos zonas en la barra:** «cómo practico» (instrumento, Ver y Oír en una sola pieza) y «qué parte toco» (toda la canción, secciones y Compases).
- **Compases para repetir:** salen al marcar una parte y se recogen al darle ▶ o al grabar. Queda el botón «Compases», que dice cuáles se repiten («Compás 2», «Compases 3 a 6») y los vuelve a abrir.
- **Tus capas:** ya no sale al repetir. Sale al prender ● y pregunta con qué se va a tocar («Con mi teclado MIDI», «Con mi guitarra o micrófono»). Si ya hay capas en esa parte, queda a la vista para callarlas, quitarlas o pasarlas a los canales.
- Archivos: `js/practica.js`, `js/capas.js`.

### El ● de los canales — publicado con el sí del Owner (1 ene 2027)
**Qué estaba mal.** El ● de los canales del DAW grababa comprimido (Opus, 128 kbps) y no corregía el retraso del equipo: lo grabado podía quedar tarde. Bloques, Mi voz, Looper y Consola ya lo hacían bien.
- **Sonido completo:** WAV de 24 bits, a la velocidad del equipo, muestra por muestra (`js/grabar.js`). Un micrófono en la entrada 1 o en la 2 queda al centro; un teclado estéreo queda estéreo.
- **A tiempo:** usa el retraso medido en la Consola con esa entrada; si no se ha medido, lo que dice el navegador más el ajuste de la persona.
- **● antes o después de ▶:** cae en su lugar. Si se prende antes, la espera queda escondida y se puede recuperar. Si la canción vuelve a empezar mientras graba, suena lo último y lo anterior sigue en la lista de tomas.
- **Una nota que cruza de parte** se oye sin hueco. Guardar ya no devuelve la canción que está sonando.
- **Nada se pierde:** si se suelta el cable, se guarda lo que alcanzó a entrar. Avisa si no hay espacio o si no llegó sonido. Las tomas viejas siguen igual.
- **Espacio:** una voz pesa unos 8,6 MB por minuto (antes, cerca de 1). Mientras graba, se suelta de la memoria cada 5 segundos. A la nube, una toma de más de 24 MB viaja en FLAC de 16 bits; la de 24 queda en el equipo.
- **Dos fallas de WebKit encontradas al probar:** abre vacío un WAV de 24 bits con bytes impares (ahora siempre salen pares), y no abría nuestro FLAC (faltaba la velocidad en cada bloque, `js/separar-flac.js`). Si el navegador no deja guardar archivos, se guarda su contenido.
- **Pruebas:** `pruebas/grabar.prueba.js`; `pruebas/pantalla/grabar.pantalla.js` (Chromium) y `grabar-safari.js` (WebKit en Linux): 0 ms de diferencia en cada golpe, con un micrófono simulado.
- **Sin probar:** Flow 8 u otro aparato real, un iPad de verdad, una toma larga en vivo (los seis minutos fueron con un archivo armado) y el oído del Owner.
- **Ya fallaba antes:** `grabar-voz-casos.pantalla.js`, caso «l» (1366×768): la barra de la práctica se sale 19 px. No se tocó.

**Maqueta «Conectar mi equipo».** Un solo lugar y cuatro pasos: enchufar, probar, medir y listo. El equipo y la medida sirven en todo el estudio. Dice qué pasa si se suelta el cable, y que en iPad y iPhone el navegador no recibe MIDI. «Cada entrada en su canal» todavía no existe en el DAW: hay que construirlo. El navegador entrega dos entradas, aunque el Flow 8 mande diez.

### Conectar mi equipo — publicada con el sí del Owner (1 ene 2027)
Botón «Conectar» en la barra de la canción, al lado de «Exportar». Con el equipo puesto, dice su nombre en verde.
- **Enchufar:** reconoce la tarjeta apenas aparece. Si no la ve, lo dice; si hay varias, pregunta cuál; también sirve solo el micrófono del aparato.
- **Probar:** una barra por entrada y qué hay en cada una (voz, guitarra, bajo…, «Estéreo: 1 y 2 juntas» o nada). Dice «Te oigo», «Esperando» o «Muy fuerte».
- **Medir:** ocho golpes cortos que vuelven por el micrófono. Es la cuenta de la Consola y se guarda en el mismo sitio. Si no los oye, explica qué hacer. Se puede dejar para después.
- **Listo:** el equipo y la medida sirven en los canales, los bloques, Mi voz, Tus capas, el Looper, la Consola y Cántalo. Lo que la persona ajuste a mano después de medir se suma.
- **Voz y guitarra a la vez:** un solo ● graba dos canales, cada uno con su entrada y a tiempo. La pantalla dice «Voz y Guitarra» y se ven crecer las dos ondas. Con otro canal escogido graba como siempre. Si a una entrada no le llega sonido, no crea una toma vacía y lo dice.
- **Se suelta el cable:** avisa y guarda lo que alcanzó a entrar; al volver sigue con las mismas entradas y la misma medida.
- **Teclado y pedal MIDI:** dice si el teclado entra (muestra la nota) y aprende el pedal pisándolo una vez; después graba y para en el DAW. Con otra ventana encima, el pedal no toca el ●. Safari no recibe MIDI y la pantalla lo dice.
- **Aplicación de computador:** si las entradas vienen sueltas (`s936:`), usa la pareja 1 y 2.
- **Archivos:** `conectar/` (React), `js/entrada.js`, `js/grabar.js`, `js/suite-pro-track-recorder.js`, `cantalo/motor.js`, `libreria/src/looper.js`. **Pruebas:** `pruebas/conectar.prueba.mjs`; `pruebas/pantalla/conectar.pantalla.js`, `conectar-medidas.pantalla.js` y `conectar-safari.js`, con un Flow 8 de mentira.
- **Por mejorar:** al dar ▶, cada parte del estudio lee el reloj por su cuenta. Con el computador muy cargado, una prueba salió una vez 8,7 ms corrida (`grabar.pantalla.js`, ● y después ▶); sola da 0 ms. Se arregla mandando el mismo instante a todos en `chart-practice-start`.
- **Sin probar:** ningún aparato real: que el Flow 8 entregue voz y guitarra separadas en las entradas 1 y 2, la medida con audífonos de verdad, un teclado, un pedal y un iPad.

### Mi nube — publicada con el sí del Owner (1 ene 2027)
**Por qué.** Solo subían las composiciones y las grabaciones de los canales. Karaokes, audios, álbumes, listas y el trabajo del Estudio se perdían si el equipo borraba sus datos.

**Qué sube:** lo que no se puede rehacer.
- Karaokes (letra, tiempos y canales), audios de la Librería, portadas propias, álbumes, listas de la Rockola y de la Radio, y el audio de los canales que nacieron de un karaoke o de un audio.
- **Del Estudio, el trabajo y no el sonido:** mezcla, cortes, notas, arreglos, vistos buenos y una copia de cómo era la canción al pasarla (unos 11 KB en la prueba; el sonido de una de 4:30 ocupa unos 400 MB). El otro equipo lo arma de nuevo con las grabaciones, que ya están en la nube.

**Qué no sube:** el sonido ya armado del Estudio y el máster pagado de RoEx. Lo que entonces tampoco subía (Caja, pedales, tomas largas completas) está en «Nada se pierde».

**Para que nada se pierda**
- Que algo falte en un equipo nunca lo borra de la nube. Solo se quita cuando la persona lo quita, y queda 30 días en la papelera.
- Dos equipos cambian cosas distintas: se juntan. Cambian lo mismo: quedan las dos, y una dice «(versión de este equipo)».
- Sin internet se sigue trabajando y sube solo al volver, desde donde iba. Mientras se graba, espera.
- Lo pesado se baja al tocarlo, o con «Traer todo». «Solo en la nube» (antes «Dejar en la nube») libera el equipo, solo si la copia ya está completa.
- Con datos del celular, los audios grandes esperan wifi si el equipo lo deja saber (Safari no lo dice).
- Cada cuenta ve solo lo suyo. Nada de aquí es público.

**Topes, aceptados por el Owner** el 1 ene 2027, igual que el que todo suba solo al entrar con la cuenta (`SPACE` en `src/nube.js` del servidor). Cloudflare R2 cobra US$0,0185 por GB al mes, los primeros 10 GB son gratis y bajar no cuesta (leído el 31 dic 2026).

| Plan | Tope puesto | Costo si lo llena |
|---|---|---|
| Gratis | 1 GB | 2 centavos al mes |
| Músico | 10 GB | 19 centavos al mes |
| Pro, equipo y dueños | 50 GB | 93 centavos al mes |

Freno para todo el estudio: 100 GB, menos de US$2 al mes. Hay que subirlo cuando haya más cuentas. Las grabaciones de los canales cuentan, pero nunca se rechazan. Si se llena, avisa y todo sigue en el equipo.

- **Pantalla:** Librería, «Mi nube»: qué está a salvo, cuánto ocupa, qué falta, traer y papelera.
- **Archivos:** `js/respaldo.js` (sube, baja y junta), `libreria/src/MiNube.jsx`, `nube.css`; `produccion/src/motor.js` y `sala.js` (armar lo que llegó). Servidor: `src/nube.js`.
- **Pruebas:** `pruebas/respaldo.prueba.js`; `pruebas/pantalla/nube.pantalla.js` y `nube-estudio.pantalla.js` (dos equipos contra el código del servidor); `safari-nube.js` (WebKit guardando en disco: se borran los datos y todo vuelve).
- **Límites:** la banda que se arma en otro equipo varía un poco, como ya varía cada vez que se arma. Una canción pasada al Estudio antes de esto, y cambiada después, hay que pasarla otra vez para seguirla en otro equipo; su mezcla no se pierde. Una ventana privada de Safari no guarda archivos: ahora la pantalla lo dice en vez de darlos por guardados.
- **Sin probar:** la cuenta real de Cloudflare, dos aparatos de verdad, un iPad, internet lento y canciones reales del Owner. El oído es el suyo.

### Retirar una canción de las tiendas — publicada con el sí del Owner (1 ene 2027)
- **El artista**, en «Mis lanzamientos»: una canción que está en las tiendas trae «Retirarla de las tiendas». Cuenta por qué, si quiere, y ve en qué va: pedida, saliendo y fuera, con la fecha. Mientras nadie la haya pedido a la distribuidora, se puede arrepentir.
- **Los dueños**, en «Revisión», «Por revisar»: sale «Retiros» con lo que hay que sacar y los pasos. También pueden retirar una canción ellos mismos, pero tienen que escribir el motivo, porque el artista lo lee. Las que ya salieron quedan en «Respondidas».
- **El retiro se hace a mano en la página de Too Lost.** Su ayuda explica cómo: «Releases», el círculo con una raya y confirmar; de 2 a 7 días hábiles según la tienda, y si a las dos semanas sigue, se escribe a su soporte (help.toolost.com, «How do I takedown a release», leído el 1 ene 2027). No se encontró que se pueda pedir desde otro programa: la librería conocida solo borra borradores. Por eso el dueño lo pide allá y lo marca aquí.
- **Lo que ya sonó se sigue pagando**, y la canción queda en el catálogo. Una vez fuera se puede borrar o enviar otra vez a revisión.
- Archivos: `libreria/src/Tiendas.jsx`, `Revision.jsx`, `tiendas.css`; en el servidor, `src/tiendas.js` y `src/toolost.js`. Prueba: `pruebas/pantalla/retirar.pantalla.js`. El manual lo cuenta en «Enviar a revisión».
- **Sin probar:** Too Lost de verdad y un iPad de verdad. El Owner no lo puede ensayar con una canción suya hasta que haya claves y contrato, porque solo se retira lo que de verdad salió.

### «Canción nueva» ya no borra lo de la persona — publicada con el sí del Owner (1 ene 2027)
- **El daño:** al hacer una canción nueva se borraba todo lo que el estudio guardaba en el navegador, menos la Librería. Se iban los pedales guardados, la medida de la tarjeta (Flow 8), la entrada elegida, los loops del Looper, los ajustes de la consola y la lista que protege las tomas del Estudio. Las canciones y las grabaciones no se borraban.
- **El arreglo:** solo se limpia lo de la canción, con una lista (`SONG_KEYS` en `js/song-voz.js`). Si alguien olvida anotar un dato nuevo, se queda; antes se perdía.
- **Prueba:** `pruebas/cancion-nueva.prueba.js`. Un dato nuevo del navegador tiene que anotarse: de la canción o de la persona. Comprobado también en Chromium con el estudio abierto.
- **Lo ya borrado no vuelve:** hay que medir la tarjeta otra vez y volver a guardar esos pedales.

### Nada se pierde — publicada con el sí del Owner (1 ene 2027)
**Por qué.** El Owner va a grabar en la aplicación de Windows y pidió que todo esté sincronizado: «tiene que ser perfecto, porque yo no puedo perder el trabajo». Se revisó y se encontraron cinco formas de perder algo. Están cerradas.

| Qué pasaba | Cómo queda |
|---|---|
| La toma vivía en memoria: si el programa moría grabando, se perdía entera | `js/rescate.js` escribe cada dos segundos lo que entra. Al abrir, vuelve a su canal; si la canción ya no está, queda en Audios |
| El navegador demora en pasar al disco lo de localStorage: al matarlo faltaban más de 7 segundos de trabajo | Un «diario» en IndexedDB, escrito de verdad. Al abrir, el estudio se pone al día con él |
| Una grabación solo subía al darle Guardar | La canción se guarda sola después de cada grabación, y sube |
| Dos equipos con la misma canción: el último pisaba al otro | El servidor responde `cambio` y quedan las dos versiones. Si aquí no se tocó, se actualiza sola |
| Borrar una toma la quitaba de la nube | Papelera de 30 días, también para las tomas. Recuperarla la deja en Audios |

**También**
- **La original completa en la nube.** Una toma de más de 24 MB va en FLAC de 24 bits, idéntica muestra por muestra (`exact` en `js/grabar.js`). Si ni así cabe, sube la copia liviana para sonar enseguida y la original por pedazos.
- **Ahora suben** los pedales guardados, los sonidos y juegos propios de la Caja, lo que hay en el Looper y las capas de la práctica.
- **El aviso de arriba** (`libreria/src/Sincronia.jsx`), siempre a la vista junto al idioma: «Sincronizado», «Subiendo», «3 por subir», «Sin internet», «Sin guardar» (tocarlo guarda), «Escoge», «Nube llena» o «Solo aquí» si no hay cuenta.
- **Lo que no cambió no se vuelve a subir**, y «Mi nube» lo dice.
- **Lo muy grande (200 MB o más) pregunta:** «Solo en este computador» o «También en la nube», con su peso y el espacio que queda. La elección es de cada equipo (`s936_nube_solo_aqui`). Lo que se queda aquí dice que no tiene copia.

**Cuánto pesa.** Un canal en calidad completa son unos 9 MB por minuto. Una canción de 4 minutos con 6 canales, unos 210 MB; en 50 GB caben unas 240.

**Probado**
- `pruebas/pantalla/rescate.pantalla.js`: programa muerto a los 7 segundos, vuelven 6,1.
- `sincronizar.pantalla.js` y `nube-todo.pantalla.js`: dos equipos contra el servidor completo, en memoria; sin internet, con cortes a mitad de una subida y guardando en el mismo instante. Una toma de 3 minutos llega idéntica, byte por byte.
- `safari-nube.js`: motor de Safari; abre el FLAC de 24 bits sin diferencia.
- La aplicación de escritorio (PR 99 unido en una copia), en Linux, con una tarjeta simulada de 10 entradas: tres canales a la vez sin internet, cerrada, muerta a mitad de una toma; al volver la red suben las nueve y suenan en otro equipo, cada una con lo suyo.

**Sin probar:** un Windows, un iPad y un Flow 8 de verdad, un corte de luz real, la nube real de Cloudflare y un internet lento. El Looper cambiado en dos equipos a la vez guarda los dos, pero el segundo queda aparte y todavía no tiene botón para abrirlo.

**Orden al publicar:** primero el servidor, después el estudio, y volver a empacar la aplicación.

## Bambuco y pasillo: el estudio cuenta en 6/8 y 3/4 (1 ene 2027, publicado con el sí del Owner)

**Pedido del Owner:** los dos ritmos, con el tiple, y a varios tempos (bambuco 90, 100 y 120; pasillo hasta 130 o 140). También que se vean junto a la cumbia: van en «Latinos», en Estilo y en «Empezar una canción». Se propuso un grupo «Colombianos» y el Owner prefirió dejarlos todos en «Latinos» (1 ene 2027).

- **El compás lo manda el estilo** (`js/compas.js`): bambuco en 6/8, pasillo en 3/4 y los demás en 4/4. No se guarda nada nuevo en la canción. Por dentro todo sigue en negras: los dos duran tres (doce semicorcheas) y solo cambia dónde cae el pulso. Quien necesite el compás pregunta ahí; nadie vuelve a escribir un 4 o un 16 a mano.
- **El tempo:** `project.bpm` siempre va en negras. En 6/8 se muestra la negra con puntillo, como la cuenta el músico: 100 en pantalla son 150 por dentro. Topes: 60 a 160 pulsos en el bambuco y 60 a 220 en el pasillo.
- **Lo que separa a los dos es el bajo.** En el bambuco calla el primer golpe y entra en la tercera y la quinta corchea; en el pasillo cae en el uno. Fuentes: el estudio de ACMUS en ISMIR 2020 (program.ismir2020.net, artículo 156), el método de bambuco de la Universidad del Valle y el trabajo sobre el pasillo de la UIS. El Owner recuerda un mismo patrón a distinto tempo: se le mandó el audio comparado para que decida.
- **La banda:** contrabajo, tiple de golpe, guitarra, tiple solista que contesta, y chucho, tambora y guacharaca, suaves. El golpe del bambuco es el de «Bambuco 2», que él aprobó, con el cuarto golpe apagado; el del pasillo es el que se midió en su video. El rasgueo está en `golpe`, dentro de cada estilo en `js/orquesta.js`.
- **Cuentan de a tres** los canales, la partitura, la tablatura, la letra, la práctica, el karaoke, la cuadrícula de tambores, la Caja, Cántalo, Calíope, el Estudio, la hoja y el MIDI. Un ritmo de cuatro que se ponga en una canción de tres se pasa a doce pasos (`medida` en `js/ritmos.js`).
- **No se mezclan compases:** el estilo de práctica, la banda invitada y el MIDI solo ofrecen estilos que cuentan igual. En Estilo los otros se ven y se oyen, y ofrecen empezar una canción nueva. Los bateristas reales y el Looper en grande se esconden en las canciones de tres, y la consola DJ no trae estas dos bandas, porque todo eso va en 4/4.
- **Límites:** en 6/8 un acorde solo puede entrar en una negra, no en la mitad exacta del compás. Si una canción de cuatro se pasa a bambuco, el cuarto tiempo se esconde: no se borra, y vuelve al volver a un estilo de cuatro.
- **Probado:** los golpes que tocan la banda y los ritmos en los estilos de cuatro son idénticos a los de antes, uno por uno; `pruebas/compas.prueba.js` y `pruebas/pantalla/compas.pantalla.js`. **Sin probar:** cómo suena (es el oído del Owner) y un iPad o un celular de verdad.

## Pasillo lento y pasillo fiestero (1 ene 2027, publicados con el sí del Owner)

**Pedido del Owner:** el bambuco le pareció más despacio que el pasillo, y pidió los dos pasillos, que se puedan acelerar y sigan sonando bien.

- **Qué pasaba:** el pasillo nacía a 130 y cada compás duraba 1,38 s; el bambuco, a 100, dura 1,2 s. Por eso el pasillo se sentía más lento.
- **Pasillo lento** (`pasillolento`, 86): para cantar. Bajo en el uno y otra vez en el tres, tiple y guitarra que responden largo en el dos y en el tres, melodía de notas largas y casi sin percusión.
- **Pasillo fiestero** (`pasillo`, el mismo de antes): ahora nace a 150. Las canciones que ya lo usaban conservan su tempo. Llega a 220; los topes salen de `js/compas.js` en todas las pantallas.
- **El bambuco no se tocó.** El Owner lo oyó publicado, con el tiple: «suena muy bien». Queda una idea, solo en audio: ligar la última corchea de la melodía con el compás que llega (síncopa caudal).
- **El tempo del bambuco:** los diez bambucos medidos por ACMUS (program.ismir2020.net, artículo 156) van de 89 a 142 en negras con puntillo. El de aquí nace a 100. La comparación que mandó el Owner dice 95 a 125.
- **El letrero «Cuenta en…»** salió de la lista de Estilo porque confundía. Queda solo en el aviso cuando la canción cuenta distinto, y en «Empezar una canción».
- **Ojo:** el nombre interno de un estilo va en minúsculas; el Chart lo busca así y con una mayúscula toca la banda de pop, sin avisar. Lo cuida `pruebas/compas.prueba.js`.
- **Probado:** a 130, 150 y 180 el tiple da sus cinco golpes y el bajo cae en el uno; los estilos de cuatro siguen idénticos. **Sin probar:** cómo suena, que es el oído del Owner, y un iPad o un celular de verdad.

## Calíope arma la banda con los músicos del estudio (1 ene 2027, publicada con el sí del Owner)

**Pedido.** Que Calíope, conversando, cree instrumentos que sigan la canción. Escogió hacerlo primero con los músicos del estudio; la IA de pago queda para cuando la oiga.

**Qué cambió en la cabina**
- Un solo puesto, «Invitar músicos», en vez de bajo y batería. Con más de cuatro canales ese botón pasa a la consola, y cuando ya están todos dice «Cambiar la banda».
- El panel trae el estilo de la banda y los músicos de ese estilo: invitar, quitar o «Invitar a todos». Funciona sin Calíope y sin su clave.
- El estilo es uno para todos los invitados y no cambia la canción. En él no cuenta la batería escrita a mano.
- Cada invitado tiene «Qué toca», para darle otro instrumento. Nunca llegan dos iguales ni el mismo que ya grabó la persona (`hire` y `roster` en `js/orquesta.js`).
- El que no tiene papel en un estilo, o de a tres, descansa callado y vuelve al cambiar. De a tres tocan batería, bajo, acompañante y fondo.
- Con coro, cada uno crece y baja con las partes. Sin coro, los adornos entran fuertes: en suave casi no tocaban.

**Qué hace Calíope.** Seis acciones nuevas, siempre con permiso y con «Deshacer todo»: `estilo`, `invitar`, `despedir`, `toca` (fuerza), `instrumento` y `entra` (en qué partes suena). El estudio revisa cada una contra lo que hay de verdad (`caliope/src/cabina.mjs`). En la cabina acepta hasta ocho cambios por respuesta. Si solo hay grabaciones, ella misma ofrece invitar músicos.

**Dónde.** `invite`, `crew` y `three` en `js/exportar.js`; `invite`, `setStyle`, `replay`, `dismiss` y `comeBack` en `produccion/src/motor.js`; `Crew` en `Cabina.jsx`; `hacerBanda` en `caliope/src/consola.mjs`. En la nube viajan el estilo y el instrumento de cada invitado, dentro de `plays`.

**Probado.** `pruebas/pantalla/banda-completa.pantalla.js` (`ES=salsa` o `nortena`, `ANCHO` y `ALTO` para iPad y celular), con una guitarra de prueba que se acelera y se frena, y la IA respondiendo de mentira.

**Sin probar:** el oído del Owner, una grabación suya, las respuestas de la IA de verdad (falta `STUDIO_ANTHROPIC_API_KEY`) y un iPad o un celular físicos.

**Orden al publicar:** primero el servidor, después el estudio.

**IA que crea el sonido, para después.** Aiode (beta) oye la pista y agrega instrumentos; falta su permiso por escrito, oírla y saber si trae estilos latinos. Suno solo abre su conexión a socios escogidos.

## Afro house y tambores africanos (1 ene 2027, publicados con su sí)

**Pedido.** «Me hiciste acordar de ritmos africanos de tambores, ojalá uno en electrónicos» (dictado; así se leyó).

**Qué hace**
- Estilo nuevo, **Afro house**, en «Electrónicos», a 120: también en Empezar, en la consola de DJ y en la Caja de ritmos.
- Once sonidos de tambor: yembé (grave, abierto y palmada), dundún, sangbán, kenkení, campana de hierro, shékere, agogó alto y bajo, y tambor que habla. Los fabrica `herramientas/africa.py`, sin grabaciones de nadie, con tres fuerzas y dos tomas.
- En la Batería, botón «Tambores africanos» y el ritmo listo «Afro house». El ritmo «Yembé», que sonaba con congas, ahora usa estos tambores.
- Cuatro loops: Yembé en rueda, Los tres dundunes, Campana y shékere, y Agogó de a tres. Quedan 45.

**De dónde sale el ritmo.** Del acompañamiento del Djolé (transcripción en bobmiller.yolasite.com): yembé «grave, tono tono, palmada palmada», kenkení a contratiempo, sangbán en el dos y el cuatro. La campana es el patrón de 16 pulsos de «Bell pattern» (Wikipedia). El bombo a cada tiempo, el shékere entre bombos y los grupos de a tres contra el cuatro, de Native Instruments y Samplesound. El dundún se movió para dejarle el uno al bombo: es una adaptación de pista, no el ritmo tradicional tal cual.

**Dónde.** `MANOS.afrohouse` en `js/ritmos.js`, la banda en `js/orquesta.js`, `AFRICA` y `trae` en `js/bateria-real.js` (el archivo pesa 0,5 MB y solo se baja cuando algo lo toca).

**Era un error:** el maracón salía con el cajón en la Batería, por una lista corrida en un puesto. Ya sale con los latinos.

**Probado.** `pruebas/pantalla/africa.pantalla.js` (1864, 1194 y 390): en vivo, en el audio exportado, en la Batería y en los loops.

**Sin probar:** el oído del Owner, y el de alguien que toque yembé; iPad y celular físicos; Safari.

## Loops que se ajustan solos (1 ene 2027, publicados con el sí del Owner)

**Pedido.** El punto 4 de la electrónica: loops que se ajusten solos al tempo y al tono de la canción.

**Qué hace**
- Botón «Loops», entre «Sintetizador» y «Energía».
- 41 loops propios: 16 de ritmo, 8 bajos, 7 de acordes, 6 melodías y 4 de ambiente. No son audio: son golpes y notas que tocan nuestra batería y nuestro sintetizador. Por eso siguen la velocidad y cada acorde, no pesan y no tienen problema de licencia.
- Se oyen con ▶ (solos, o encima de la canción si va sonando), se ponen con + y se escoge en qué partes suenan. Un bajo hace descansar al bajo de la banda; se puede cambiar.
- «Traer mi loop», o arrastrarlo: el estudio le mide la velocidad, dónde empieza, si es ritmo o lleva notas, y el tono. Después lo estira y lo sube o lo baja por el camino más corto. Si duda, lo dice. Todo se corrige a mano.
- El archivo de la persona no cambia nunca: lo ajustado se calcula al tocar. Queda en «Mis loops» para otras canciones, y sube a la nube (clase `loop`).
- Energía los mueve: los de notas bombean, los de ritmo se callan en la subida.

**Cómo reconoce.** Si el nombre del archivo dice la velocidad o el tono, se lee de ahí. Si no, mira primero si los golpes caen en la cuadrícula del largo (`cierra`): si caen, está bien cortado y la velocidad sale exacta del largo. Si no, se oye de corrido. Los ritmos se estiran sin tocar el ataque de cada golpe (`corre`); los de notas, con las cuentas de la mesa de edición.

**Dónde.** `js/loops.js` (cuentas, los 41 y su sonido), los papeles `loops` y `loopsRitmo` en `js/orquesta.js`, la pantalla en `loops/`. `herramientas/loops-parejos.js` empareja el volumen: correrlo al agregar uno. Viajan en `orquesta.loops`, y el audio va dentro del proyecto `.s936`.

**Era un error:** los sonidos guardados del Sintetizador no subían a la nube, porque la clase `sinte` faltaba en el orden de subida de `js/respaldo.js`. Corregido antes de publicar.

**Probado.** `pruebas/loops.prueba.js` y `pruebas/pantalla/loops.pantalla.js` (1864, 1194 y 390). También se volvieron a traer los 41 propios como si fueran archivos ajenos: la velocidad salió bien en 40, y si era ritmo o notas, en 38. El tono falla más, sobre todo en bajos sin tercera: por eso está a la vista para cambiarlo.

**Hasta dónde llega.** 12 por canción, de 0,4 a 90 segundos, solo en canciones de a cuatro (en bambuco y pasillo no suenan, y la pantalla lo dice) y con la banda prendida. Un loop de audio no va en el MIDI. Calíope todavía no los maneja.

**Sin probar:** el oído del Owner, loops de verdad grabados por otros, iPad y celular físicos, Safari y Firefox.

**Orden al publicar:** primero el servidor, que debe conocer la clase `loop`; después el estudio.

## Sintetizador y arpegiador (1 ene 2027, publicado con el sí del Owner)

**Pedido.** La segunda parte de la electrónica: poder crear sonidos con perillas, y arpegios. «Mejor que cualquiera», sencillo a la vista y lo avanzado aparte.

**Qué hace**
- Botón «Sintetizador» junto a «Energía», y «Crear un sonido…» en cada músico de la Orquesta.
- Se escoge el músico (bajo, acompañante, adornos, fondo o tu instrumento) y salen sus sonidos: 16 de partida, hechos aquí, y «Sorpréndeme».
- Ocho perillas a la vista. «Ajustar» abre todas: dos ondas, grave, metal, aire, filtro, volumen, movimiento a tiempo con la canción, resbalar y efectos.
- El dibujo es la nota de verdad. Cada cambio se mide en silencio y se empareja el volumen con el de los sonidos de siempre (`parejo`).
- Arpegiador por músico, con cualquier instrumento: hacia dónde, velocidad (con tresillos), octavas, largo y un dibujo de 16 notas.
- «Guardar» lo deja en «Mis sonidos» para todas las canciones, y sube a la nube (clase `sinte`).

**Dónde.** Cuentas y sonido en `js/sintetizador.js`; `js/sintes.js` le pasa los sonidos que no conoce; `arps`, `enlista` y `sintes` en `js/orquesta.js`; la pantalla en `sintetizador/`. Viaja con la canción en `orquesta.sonidos` y `orquesta.styles[estilo][músico].arp`. Solo viajan los sonidos que se usan.

**Probado.** `pruebas/sintetizador.prueba.js` y `pruebas/pantalla/sintetizador.pantalla.js` (1864, 1194 y 390): perillas, deshacer, guardar, teclado, canción guardada y vuelta a abrir, y cada sonido en el audio exportado.

**Hasta dónde llega.** La melodía y los invitados de la cabina no usan estos sonidos. Al mover una perilla cambia la nota que sigue, no la que está sonando. Calíope todavía no lo maneja.

**Sin probar:** el oído del Owner, un teclado MIDI de verdad, un iPad o un celular físicos (muchas voces juntas pueden exigirle a un equipo viejo), y Safari.

**Orden al publicar:** primero el servidor, que debe conocer la clase `sinte`; después el estudio.

## La fila de arriba del Composer, como en Practicar (1 ene 2027, publicada con el sí del Owner)

**Pedido.** «Los filtros de arriba de instrumentos y de ritmos no están como en el player, están en HTML puro». Y el logo 9:36, «un poquito más pequeño y más centrado».

**Qué cambió**
- Estilo, Instrumento, Parte y Clave son cuatro botones iguales, con las ventanas de Practicar (`escoger/`). Estilo e Instrumento se oyen con ▶ antes de escogerlos; también la batería, con el estilo de la canción. Si la canción está sonando se para, y grabando no se deja.
- **Parte** muestra solo las partes de esta canción, con su nombre, su color, sus compases y cuántas veces sale. La lista vieja traía doce fijas («Verso 4», «Puente») aunque la canción no las tuviera. No repite los botones de colores de abajo: esos escogen qué se ve, y al tocar suena una vez; «Parte» deja una sola repitiéndose.
- **Clave** son las doce, en mayor o menor según la canción, con el mismo «Deshacer» de siempre.
- En el celular caben los cuatro en una fila, sin correrla.
- Las ventanas se leen en inglés (`escoger/src/ingles.mjs`). Un estilo o instrumento nuevo lleva ahí su traducción: la prueba avisa.
- **Era un error:** Practicar decía «F original» en una canción en Fm, y «A#» donde el Composer dice «Bb». Ahora los dos leen el nombre del mismo sitio.
- En pantallas medianas, al cambiar el tono en Practicar, el nombre del artista quedaba encima de «Dejar así» y no se podía tocar. Ahora se esconde mientras salen esos dos botones.
- **Logo:** mide 222 de ancho en un monitor de 1920 (antes 256) y 128 en el iPad acostado (antes 150), centrado entre el borde y los mandos. Igual en Composer y Practicar. En iPad parado y celular sigue como estaba.

**Dónde.** `escoger/src/arriba.jsx` (la fila), `escoger/src/piezas.jsx` (las ventanas, antes en `main.jsx`). Las cuatro listas de `index.html` siguen ahí, sin verse: guardan lo escogido y el resto del estudio las usa igual. Si `escoger/app.js` no carga, se ven ellas. El logo, en `identidad/src/encabezado.css`. Calíope señala los botones nuevos.

**Probado.** `pruebas/pantalla/arriba.pantalla.js` en cinco tamaños (`VP=ancho,alto` corre uno).

**Otras listas del navegador que quedan** (sin tocar, esperan decisión del Owner): agregar una parte (+), traer archivo, teclado, tambores y caja de ritmos; en el Estudio, el estilo de la banda y «Qué toca»; en la Librería, el orden y los formularios; Consola DJ, Looper, Conectar, Cántalo y karaoke.

## La Orquesta sale de su botón (1 ene 2027, publicada con el sí del Owner)

**Pedido.** La Orquesta salía abajo a la derecha, lejos del botón. «Debería de salir como arriba, porque eso es momentáneo».

**Qué cambió**
- Sale del botón que se tocó, con su puntita, y se cierra al tocar afuera, con Esc o con otro toque en el botón. Debajo del botón si cabe; si no, al lado de los mandos del canal. En el celular, abajo y a todo el ancho. Igual desde «Elegir músicos…» en Practicar.
- Las listas del navegador de adentro son ahora la ventana de instrumentos, con ▶. Cada músico muestra solo lo que sabe tocar. «Tus sonidos» guarda los creados y abre el sintetizador.
- **Con la canción sonando, ▶ prueba el sonido dentro de ella,** en el puesto de ese músico; al parar vuelve el de antes y nada se guarda. Si la canción está quieta, o a ese músico no se le oye, suena una frase sola. Exportar nunca usa lo que se está probando.
- «Volver a la banda de…» sale solo cuando hay algo cambiado.

**Dónde.** `escoger/src/banda.jsx` (la ventana) y `musicos` en `js/orquesta.js` (lo que muestra y lo que hace). `Sound`, en `piezas.jsx`, recibe `listen`, `head` y `extra`.

**Probado.** `pruebas/pantalla/orquesta.pantalla.js` en cinco tamaños. Sin probar: iPad y celular de verdad, y el oído del Owner.

## Registrar la canción (1 ene 2027, publicada para Colombia)
- **Pedido del Owner:** al terminar una canción, armar un paquete para que cada quien la registre en la oficina de derecho de autor de su país, empezando por Colombia.
- **API:** no encontramos ninguna para mandar registros a la oficina de Colombia, ni a las de México, España y Argentina. La de Estados Unidos dice que planea una, sin fecha. Por eso: paquete listo y enlace a la página oficial. Safe Creative sí ofrece API, pero es un registro privado, no el del Estado.
- **Colombia (DNDA), leído en su página:** gratis, en registroenlinea.gov.co, de 6 a. m. a 11 p. m. La obra musical pide **un solo PDF** con la partitura, o la partitura y la letra, y el nombre del archivo todo en mayúsculas. El título tiene que ser igual en el formulario y en la hoja, o la devuelven. Solo letra va como obra literaria inédita; solo audio, como fonograma. Cada autor va con su cédula. Una página dice 15 días hábiles y otra 30. Un extranjero no puede hacerlo en línea a su nombre.
- **IA:** el formulario de obra musical de agosto de 2026 pide declarar cuál fue el aporte de la herramienta. Lo que la IA hace sola no se registra.
- **Su sí:** «Sí, empezando por Colombia» (1 ene). Los otros países vienen después. Publicada el mismo día con su «Sí, publícala».
- **Cómo es:** en Exportar, «Registrar la canción». Tres pasos: los datos (quién hizo la letra y la música, con su parte), el paquete y el registro, con los datos para copiar y el enlace a la página oficial. Al final se guarda el número.
- **El paquete:** la partitura con la letra en un PDF, el MP3 y los datos del formulario. Con dos autores o más, también el acuerdo y la autorización.
- **Dónde está:** `registrar/` (React) y su puerta `js/registrar.js`. `partitura.mjs` convierte la melodía en figuras, con silencios, ligaduras, tresillos y armadura; `hoja.mjs` acomoda las páginas; `pdf.mjs` las escribe sin la ventana de imprimir. Lo que se ve en pantalla y el PDF salen del mismo dibujo. Los signos son de Bravura (SIL OFL 1.1, se puede vender con ella).
- **Qué se guarda:** `project.registro`, con la canción. La copia de una canción no se lleva el número ni la fecha. Quedó dicho en la política de privacidad (`legal/`), sin subir `VERSION`, porque todavía no está prendida.
- **Límites de la partitura:** llega hasta semicorcheas y tresillos de corchea; lo más corto se redondea. De una parte que se repite sale la primera vuelta. Una parte sin melodía sale en silencio, y la pantalla lo avisa.
- **Sin probar:** el registro en línea por dentro (pide cuenta), un iPad y un celular de verdad, y el oído del Owner en el MP3.
- **Pruebas:** `pruebas/registrar.prueba.mjs` y `pruebas/pantalla/registrar.pantalla.js`.
- **No se pide ni se guarda** la cédula ni el certificado, que puede traerla.
- **Para un abogado:** el acuerdo entre autores, la autorización para hacer el trámite por otro, cómo declarar lo que hacen la IA y la banda automática, y si «Publicada» incluye el Escenario.
- **Maqueta:** `maquetas/registrar/` (`sh armar.sh <carpeta>`; `#datos`, `#paquete`, `#registro`, `#listo`). Nombres, letra y melodía inventados.

## El icono en blanco (1 ene 2027, publicado con el sí del Owner)
- **Qué pasó:** al Owner, en su iPad, el icono de la pantalla de inicio le abría en blanco. En el mismo iPad, desde el enlace, el estudio abría bien.
- **Descartado:** en el motor de Safari, pasar de lo publicado el 31 de diciembre (`f1b79a5`, `58191fe`) a lo de hoy abre sin errores, y el código no usa nada más nuevo que 2020 (menos el motor de separar canales, que no se carga al abrir).
- **La falla encontrada:** `sw.js` no entregaba ningún archivo de internet hasta terminar de guardarlo en la copia del equipo. Si ese depósito se traba, o está lleno y sin copia, la página queda en blanco aunque haya internet. Con la red colgada tardaba 12 segundos en abrir. El icono guarda mucho más que una pestaña (unos 96 MB) y su depósito es aparte: por eso puede fallar el icono y no el enlace.
- **Qué falta confirmar:** la falla se reprodujo trabando el depósito a propósito, no en el iPad del Owner. Calza con lo que vio, pero no se sabe qué trabó el suyo.
- **Ahora:** lo de internet se entrega de una vez y se guarda por detrás; leer la copia tiene un límite de 2,5 segundos; un depósito dañado no impide instalar la versión nueva. Si se abre con la copia, todo sale de la copia, sin mezclar versiones ni esperar archivo por archivo (de 12 a 6 segundos).
- **Nunca en blanco:** si falta una parte del programa, `index.html` muestra «El estudio no terminó de abrir» con el botón «Actualizar». Ese botón suelta solo la copia del programa (`s936-app-`) y vuelve a traerla; las canciones y las grabaciones viven en otro lado y no se tocan. Sin internet no suelta nada. Sin red y sin copia, el aviso lo da `sw.js` a los 20 segundos.
- **Un icono ya trabado** recibe el arreglo solo: puede quedar en blanco una vez más y abre a la siguiente, sin quitar el icono.
- **Pruebas:** `pruebas/pantalla/icono-safari.js`; con `ANTES=1` corre contra el `sw.js` anterior y queda en blanco. También `sin-internet-safari.js`. **Sin probar:** el iPad del Owner.

## Segunda revisión completa (1 ene 2027, publicada con el sí del Owner)
Todo lo que entró el 1 de enero, probado junto, con énfasis en lo que se cruza.

**Corregido, de lo más grave a lo menos**
- **La mezcla empezaba de cero.** Una canción sin guardar se pasaba al Estudio y después se grababa algo más: al grabar, ahora se guarda sola y recibe su número, y el Estudio la tomaba por otra canción. Quedaban dos copias y la nueva sin la mezcla. Ahora la canción lleva anotada cuál es su copia (`copia`, dentro de `produccion`).
- **La última nota se cortaba.** Lo grabado después del último compás se guardaba, pero no se oía, no salía al exportar y no pasaba al Estudio. Ahora suena hasta 3 segundos más (`REST`) y, si seguía, se apaga en el último (`FADE`). Se ve en el canal y se recorta arrastrando el borde. Entre una parte y otra no había corte: los pedazos se pegan, medido.
- **En el celular no se veían las partes** en los canales: los botones nuevos no les dejaban espacio, y en el iPad parado tapaban algunas. Ahora tienen su renglón.
- **Practicar, con otra clave puesta:** la firma del artista caía encima de «Dejar así» en pantallas de 1701 a 2060 píxeles.
- **El Looper en grande** seguía a la vista si se abría un bambuco o un pasillo con Practicar abierto. Cuenta de a cuatro.
- **Esc no cerraba** el sintetizador después de escoger un sonido. Igual quedó en Loops y Energía.
- El «+» de agregar canal medía 20 píxeles y su lista podía salir por debajo de la pantalla. En Practicar, el nombre del instrumento salía cortado en su ficha.

**Lo que se cruzó y está bien.** Pasillo, bambuco y house con Energía, sintetizador, tres instrumentos en su canal, segunda voz y una voz grabada: cada canal por separado, el largo de la canción, el compás del MIDI y de la partitura del registro, guardar y volver a abrir. Los loops en tres no suenan y la pantalla lo dice. Dos canciones hechas con la versión de la noche anterior abren sin perder nada y suenan igual; los músicos varían un poco, como siempre. Silencio, solo y oír un canal: lo mismo al oír que al exportar.

**Una decisión.** Si se acorta la última parte de una canción, lo que se había grabado ahí también sigue hasta 3 segundos.

**Para el oído del Owner.** La batería del pasillo lento («Suave» y «Normal») sale unos 10 decibeles por debajo de la del bolero. Es lo que se aprobó; si le parece poca, se sube.

**Sin probar.** Un iPad, un celular y un Flow 8 de verdad, y lo que pide claves.

**Pruebas.** `final-suena.pantalla.js` y `instrumentos-solo.pantalla.js`, nuevas. Cuatro viejas se pusieron al día: `arriba`, `escoger`, `sin-internet` y `cajon`.

## Dos percusiones que casi no se oían (1 ene 2027, publicada con el sí del Owner)
Salió de la segunda revisión. El Owner recibió los audios de antes y después y dijo que se publicara.
- **Pasillo lento:** los mismos golpes, más firmes (`MANOS.pasillolento` y «Suave» en `ritmos.js`), y `percVol` 1.7 en `orquesta.js`, como el bolero. Dentro de la banda sube unos 11 decibeles en el verso y 10 en el coro; queda apenas por debajo de la del bolero. Sola, en el panel de tambores, sube entre 5 y 6.
- **House:** el sacudidor de la banda (`percVol` 3.2) sube 10 decibeles. El bombo y los platos no cambian.
- El resto de la banda no se tocó. `cajon.pantalla.js` vuelve a pedirle al pasillo lento lo mismo que a los demás.

## Vallenato, bachata y corrido tumbado, y un afrobeats mejor (2 ene 2027, construido, SIN publicar)
El Owner dijo que sí a vallenato, bachata y corrido tumbado. Del vallenato nombró los cuatro aires (puya, paseo, merengue y son) y dejó escoger: van paseo, merengue y son. La puya no se hizo. También pidió los africanos «de buena calidad»: el afrobeats ya existía y se mejoró. La puya la pidió después, para cuando el paseo esté bien. Son treinta y tres estilos, todos los nuevos en «Latinos».

| Estilo | Por dentro | Cuenta | Tempo | Qué lo hace |
|---|---|---|---|---|
| Paseo vallenato | `vallenato` | 4/4 | 140 | bajo con adornos, con silencio en el 3; guacharaca sin parar, abajo y arriba; guitarra con pulgar y rasgueo; acordeón de pitos que responde |
| Merengue vallenato | `merenguev` | 6/8 | 118 | bajo en corcheas 1, 2, 3 y 5; guacharaca con acento en la 1 y la 3; la caja fondea en la 1 y contesta en la 3 y la 5 |
| Son vallenato | `sonv` | 4/4 | 108 | bajo de negra con puntillo, corchea y dos negras; la caja fondea después del 2 y los quemados contestan |
| Bachata | `bachata` | 4/4 | 126 | requinto punteado también en el verso, segunda a contratiempo, bongó derecho y majao en el coro |
| Corrido tumbado | `tumbado` | 3/4 | 148 | requinto a dos voces, contrabajo, trombones en el coro y cajón suave; casi sin percusión |

- **La caja vallenata no existía** en el estudio. `js/baterias/vallenata.mp3` se fabrica con `herramientas/vallenata.py` a partir del alegre que ya había (CC0). Cuatro golpes: abierto, quemado, fondo y canto. No es la grabación de una caja de verdad.
- **Afrobeats:** batería «Club», bombo en el 1 y después del 3, shekere, yembé y tambor hablador con medida. En la banda la percusión sube unos 8 decibeles y todo el conjunto 2. **Las canciones que ya estaban en afrobeats también cambian.**
- `sigue: 1` en `orquesta.js`: el adorno toca también debajo del verso. Lo usa la bachata.
- **Fuentes.** Paseo, merengue y son: trabajos de grado de la USFQ, la Pedagógica Nacional, la UIS y la Reformada. De ahí salen el bajo, el tempo, la guacharaca y los acentos. Los golpes de la caja salen de las partituras de dos trabajos de la Universidad Pedagógica Nacional: el paseo (canteo, fondeo, dos quemados, canteo, dos quemados y silencio), y el merengue y el son, que siguen la transcripción de Egberto Bermúdez. El merengue está escrito de a dos y aquí se llevó a 6/8. El remate y los golpes abiertos del coro son nuestros. Bachata: las lecciones de Rocksmith. Corrido tumbado: notas de género, tempo y compás. Afrobeats: guía de producción. Ningún acorde ni melodía sale de una canción.

**Segunda vuelta, con el oído del Owner (2 ene).** Dijo: la percusión del vallenato, muy mal (faltan la guacharaca y la caja con su parche de lámina de radiografía); un vallenato con piano suena mal; en la bachata no se oye el punteo; al corrido le falta la banda, con la tuba de vez en cuando. El bajo del vallenato y los tempos, bien.
- **Acordeón:** mandó una grabación para aprender. Está en las notas de la bemol mayor, casi siempre a una voz, en notas de 0,1 a 0,3 segundos, con la fundamental muy por encima de los armónicos. El acordeón del estudio se ajustó a eso (`latinos.py acordeon`) y sus frases del paseo van en semicorcheas. La grabación solo se midió: no está aquí. **El acordeón es uno solo, así que también cambia en la norteña y donde la persona lo haya puesto.**
- **Guacharaca nueva**, raya por raya, larga y dos cortas. Suena también en la cumbia y en la bachata. **Caja nueva**, medida en tres videos que mandó el Owner (un tutorial, un chandé y una presentación en vivo). Fondeo en 154 Hz, seco; abierto en 365 y 434; canteo en 530 y 748, con brillo entre 1300 y 2300 y cola de dos décimas; quemado ancho y corto. Los videos solo se midieron: no hay audio de ellos aquí.
- **Redobles y descargas:** el Owner pidió el «trrr» y los bajos seguidos, en la batería y no en la caja. Van en `descarga` (`orquesta.js`), cada ocho compases y al final de la intro: redoble con tom antes del coro, descarga de bombos dentro del coro. La `r` son dos golpes por semicorchea. Solo en los tres vallenatos.
- **Sin piano:** si la persona tiene el piano, estos cinco estilos nacen con la guitarra (`TOCA` en `plantillas.mjs`). Si tenía otro instrumento, se respeta.
- **Bachata:** el requinto pasa a la guitarra de acero, se deja sonar (`suena`) y sube; el bongó baja.
- **Corrido tumbado:** metales cortos que pican (`marca`, y `marcaVerso` cuando alguien canta) y una **tuba** grabada, de uso libre (VSCO 2, CC0), que contesta en el coro. La tuba queda también entre los bajos.

**Tercera vuelta (2 ene).** El Owner dijo que el vallenato seguía muy mal: oía un acordeón de teclas, «tipo piano», y pidió pitos, guacharaca limpia «uno arriba, uno abajo», y el bajo de sus videos. La guitarra, «absolutamente importante». Lo que fallaba:
- **El acordeón tocaba siempre a dos notas** y con armónicos parejos: eso es lo de teclas. Ahora pica una nota a la vez y vuelve a una de apoyo (`pitos: 1`; a dos voces solo las largas). El pito se ajustó a las medidas de su grabación: armónicos unos 23 dB abajo, realce alrededor de 2750 Hz y tres lengüetas a -14, +2 y +17 centésimas. En el verso contesta al final de los compases 2 y 4. También cambia en la norteña.
- **La guitarra tocaba bloques secos a contratiempo**, como un piano. Ahora el pulgar lleva el bordón y la mano rasguea abajo y arriba (`golpe`, con un sexto dato: la cuerda sola). Falta el ritmo de guitarra que ofreció el Owner.
- **Guacharaca:** pasada corta, cortada en seco, unas 160 rayas por segundo y centro en 3500 Hz (medido en su video de caña). Abajo en el tiempo; arriba y abajo en las dos últimas semicorcheas, como en su video de la metálica. También cambia en la cumbia y la bachata.
- **Bajo del paseo:** cuatro compases que se turnan en el verso y otros cuatro en el coro (`bajoCoro`), con subidas a la tercera y la quinta altas. Los golpes y el silencio del 3 salen de medir sus videos; las notas las pone cada acorde.
- **Mezcla:** `vol` en cada estilo dice cuánto va cada músico. Acordeón y bajo suben, guitarras bajan. Paseo a 130: sus videos van entre 127 y 130.

Sus cinco videos solo se midieron: no hay audio de ellos aquí. De lo que se explica hablando no se usó nada, porque Claude no oye.

**Cuarta vuelta (2 ene), solo el acordeón.** El Owner: «mejoró mucho», pero suena chillón y le faltan los pitos de bajo de la mano izquierda, a veces en octavas, «muy suavecito». Se agregó `zurda` en `orquesta.js`: bordón, octava y quinta, cada uno con su octava, solo mientras la derecha frasea; en los tres vallenatos. En su grabación casi no hay bajos de la izquierda, así que el dibujo es nuestro. Al pito se le bajó un poco el realce de 2750 Hz y lo que va de 3600 para arriba (también cambia en la norteña).

**La guitarra del paseo es la del Owner (2 ene).** Grabó unos tres compases en do, en un canal del estudio, a unos 143. Se midió golpe por golpe: la raíz con su octava, larga, en el 1; la quinta en la corchea 4; la tercera en el 3; un rasgueo corto en la corchea 6; un toque apagado en el 4 y la quinta en la última corchea. Es el `golpe` del paseo; `cuerda` acepta 'R', '5' y '3', que buscan esas notas en cada acorde. La segunda guitarra calla en el verso y rasguea en el coro (`golpeCoro`). El paseo vuelve a 140, porque él lo toca a esa velocidad. Su grabación no está aquí. El merengue y el son siguen con la guitarra de la tercera vuelta.

**Quinta vuelta (2 ene).** El Owner: el paseo va muy bien y la guitarra al 95 %, pero suena algo como un platillo o timbal, el bajo del acordeón parece una tuba y la acústica brilla mucho.
- **El golpe raro:** era el canteo de la caja, dos veces por compás, con una cola metálica en 2250 Hz. Ahora es el armónico del borde, «¡tum!», en 530 y 748, sin esa cola. También salió la campana del coro del paseo.
- **Pitos de bajo:** las muestras graves del acordeón se dejan con todos sus armónicos (antes se les quitaban y quedaba casi una sola onda). Van de la2 para arriba y más cortos. El soplo del fuelle que traía la grabación se quitó de entre los armónicos: el Owner no lo quiere en estudio.
- **Guitarra:** `tono` en cada estilo quita brillo a un músico; en el paseo, 4 decibeles de 2200 Hz para arriba. Con la guitarra eléctrica, el mismo golpe va sin rasgar y sin el toque apagado.

**Sexta vuelta (2 ene): la guacharaca.** El Owner: las guitarras y la caja, bien; la raspa parece un grillo, y la de verdad es un tubo de metal con huecos salidos y un trinche de alambres. Tenía razón: era casi una sola nota en 3500 Hz con un pulso parejo. Ahora son nueve alambres que saltan cada uno a su aire, con el peso de cada banda ajustado a su video de la metálica (solo medido). Cambia también en la cumbia, la bachata y los otros vallenatos. 

**La guacharaca es otro músico (2 ene).** El Owner: «si quiero bajarle a la guacharaca, se daña la caja». En `orquesta.js` nace el músico `raspa` («Raspa» en la Orquesta), para los cinco ritmos que la llevan: los tres vallenatos, la cumbia y la bachata. Tiene su volumen, su silencio y su solo, sale en su propio canal al exportar (audio y MIDI), se invita aparte en el Estudio y tiene su fila en la consola. Una canción de antes con la percusión bajada o callada trae la raspa igual, hasta que se toque una de las dos. El redoble y los bajos seguidos siguen en «Percusión». El redoble subió unos 2 decibeles; los bajos, casi nada, porque en el coro ya se notan. Pendiente, pedido por él: cada instrumento del vallenato suelto, para ponerlo en su canal y escribirlo.

**Medido.** Cada banda completa queda entre -18 y -19,6 decibeles, como la cumbia y la salsa; el afrobeats, en -16,7. Ningún sonido faltó.

**Sin probar.** Cómo suena: lo dice el oído del Owner, sobre todo la caja. Un iPad y un celular de verdad, y Safari.

**Ojo al unir.** El reguetón (PR 132) y los bongós (PR 133) tocan los mismos archivos. La bachata usa las piezas `bongo`, `bongoBajo` y `bongoTapado`, así que toma las grabaciones nuevas al unirse; falta agregar los estilos nuevos al libro de `js/bongos.js`.

**Pruebas.** `vallenato.pantalla.js`, nueva. Se pusieron al día `empezar`, `banda` y `compas`.
