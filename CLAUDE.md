# Studio 936 Composer — léeme primero

Esta guía es la memoria del proyecto. Una sesión nueva, de cualquier cuenta de Claude, arranca aquí y sigue donde vamos.
**El repositorio es público:** aquí no se escriben claves, correos, letras privadas ni canciones de otros.

## Qué es
Un estudio para componer en el navegador: se canta o se toca una idea y queda en instrumentos, con acordes, letra y melodía. Tiene canales de grabación (el DAW), práctica con karaoke, Cántalo (cantar y que suene un instrumento), Looper, consola de DJ en vivo, Librería y Escenario. Al dueño le importa que se vea y suene excelente: se va a vender.

- Página: https://ipuztechnology.github.io/Studio936-Composer/ (GitHub Pages; publica sola la rama `refactor/js-modules`).
- Servidor: repositorio `studio936-composer-api` (Cloudflare Worker; publica sola la rama `main`). Lleva las cuentas, el Escenario y la IA.
- Hermano mayor: `bitrix-convertalk-ai-middleware` (Convertalk Autopilot). Es otro proyecto, con sus reglas en su `AGENTS.md`; no se toca desde aquí.

## Cómo trabaja el dueño
- Habla en español y muchas veces dicta: «DAO» es DAW, «chat» es Chart, «boss» es voz, «Reflex» es React y flex. Se le responde en español sencillo, corto, y con una sola pregunta al final solo si la decisión es suya.
- **Nada se construye sin su sí, y publicar siempre necesita otro sí**, después de mostrarle capturas de pantalla completa (nunca recortes).
- **React y flex siempre.** Botones del mismo tamaño, sin controles repetidos, cada cosa con su botón preciso. «Que sea wow.» «Esto no es un player, es un composer.» De lo global a lo fácil.
- Lo que alguien graba nunca se pierde: el original queda guardado y todo se puede deshacer.
- Decirle con claridad qué no se pudo probar. Claude no oye: el oído es el del dueño.

## Dónde está cada cosa
- `BITACORA_Studio936_Rumbo_Lanzamiento.md`: todo lo hecho, con fecha y por qué. Lo reciente está al final, y la lista «Lo que sigue» manda.
- `js/`: el estudio. Canales `suite-pro-track-recorder.js` (graba con `grabar.js`, sin comprimir), acordes y reproducción `suite-pro-chart-*.js`, el Estudio (sala, cabina con mesa de edición, máster y entrega) en `produccion/`, práctica `practica.js`, grabar la voz `mi-voz.js`, limpiar y afinar `afinar.js` (cuentas en `limpiar-cuentas.js` y `afinar-cuentas.js`), tambores, Librería, pedales. `respaldo.js` sube a la nube lo que no son composiciones (sección «Mi nube» de la bitácora); un dato nuevo que la persona no pueda rehacer se agrega ahí.
- `js/compas.js`: en cuánto cuenta la canción (4/4, 3/4 o 6/8). Lo manda el estilo; quien necesite tiempos o pasos por compás pregunta ahí y no escribe un 4 o un 16 a mano.
- `cantalo/`, `karaoke/`, `libreria/`, `produccion/`, `caja/`, `escoger/`, `guia/`, `acordes/`, `caliope/`, `identidad/`, `empezar/`, `conectar/`, `energia/`, `sintetizador/`, `loops/`, `registrar/`, `legal/`: aplicaciones en React. En cada una: `npm install` y `npm run build`; el `app.js` compilado sí va en git.
- `sw.js` y `herramientas/sin-internet.js`: que abra sin internet. Correr esa herramienta al agregar o cambiar archivos, sonidos o imágenes (arma `aplicacion.json` y `sonidos.json`). Con `SIN_RED=1` delante, las pruebas de pantalla corren sin internet.
- `legal/`: términos y privacidad. Los textos dicen lo que el estudio hace de verdad: si cambia qué se guarda, cuánto dura o a qué empresa se le manda algo, se cambia `legal/src/textos.mjs` en el mismo pedido. Si el cambio es de fondo, sube `VERSION` en `legal/src/datos.mjs`: a todas las cuentas se les pide el sí otra vez. Una tabla nueva con datos de personas se agrega a `src/cuenta.js` del servidor, para que se borre con la cuenta.
- `maquetas/`: propuestas de pantalla. Los demás documentos viejos (HANDOFF, PLAN, COMMIT) son historia.

## Cómo se trabaja
1. Rama propia `claude/...` a partir de `refactor/js-modules`.
2. Al cambiar un archivo de `js/` o `css/`, subir su `?v=` en `index.html`; si no, el navegador muestra lo viejo.
3. Pruebas: `for f in pruebas/*.prueba.*js cantalo/pruebas/*.js; do node "$f" || echo "FALLA $f"; done`. `publicado.prueba.js` exige que los archivos nuevos ya estén en git.
4. Pruebas de pantalla: `node pruebas/pantalla/<nombre>.pantalla.js`. Abren el estudio en Chromium con una voz falsa que canta. Necesitan Playwright y el servidor clonado al lado (o `API=/ruta/studio936-composer-api`). Las fotos quedan en `pruebas/pantalla/fotos/` y no van en git.
5. Cada cambio: su prueba, su sección en la bitácora y capturas para el dueño.
6. **El manual va en el mismo cambio** (regla del dueño, 1 ene 2027: «importante que el manual se vaya actualizando»). El manual es la guía del botón «Ayuda». Si cambia algo que la persona ve o usa:
   - Textos en español e inglés: `guia/src/temas.mjs`. Lo que esté apagado o sin clave no se promete: se dice. Lo de los dueños no va.
   - Fotos: `node herramientas/guia-fotos.js <escena>`, y mirarlas. Después `npm run build` en `guia/` y subir la versión en `js/guia.js`, `guia/src/main.jsx` e `index.html`.
   - Calíope lee el manual: `node herramientas/caliope-cuaderno.mjs` y llevar ese archivo al servidor.
   - `node pruebas/guia.prueba.mjs` falla si una aplicación nueva no tiene tema, o si el manual nombra un botón que ya no dice eso.
7. Publicar, solo con su sí: la rama ya probada se sube a `refactor/js-modules` sin forzar, y se espera a que GitHub Actions diga que terminó bien.

## Lo que nunca va en el repositorio
- Claves y secretos: el dueño los carga en Cloudflare.
- El motor de separar canales (`*.onnx` de Demucs): su licencia es solo para investigar. Hay que cambiarlo antes de vender.
- Canciones, letras o grabaciones con derechos de otros. Las pruebas usan letra inventada.
- Todo sonido o código de terceros lleva su crédito y una licencia que permita vender. El crédito va en `guia/src/creditos.mjs` («Créditos y licencias», en la guía), no en las pantallas de trabajo; si obliga a nombrarlo en la canción, también en `CREDIT` de `js/exportar.js`.
