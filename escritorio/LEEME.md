# Studio 9:36 para Windows y Mac

El mismo estudio de la página, en una ventana propia. `herramientas/armar.js` copia la página a `web/`; nada se escribe dos veces.

- **Abrir:** `npm install` y `npm run abrir`.
- **Empacar:** `npm run windows` (un `.exe`) y `npm run mac` (un `.zip` por cada tipo de Mac). Quedan en `salida/`, que no va en git.
  - Desde Linux, el de Windows necesita Wine de 32 y 64 bits, y una pantalla (`xvfb-run`). Si Wine se cae con «free(): invalid pointer», es por el ambiente: se corre con `env -i`.
  - Desde Linux, los de Mac necesitan `rcodesign` (`cargo install apple-codesign`; ruta en `RCODESIGN`) para el sello local. Un Mac con chip de Apple no abre nada sin sello.
- **Probar:** `node pruebas/reloj.prueba.js`, `node pruebas/piezas.prueba.js`, y con pantalla: `. pruebas/tarjeta.sh && xvfb-run -a -s "-screen 0 1600x1000x24" node pruebas/escritorio.prueba.js` (y `cuenta.prueba.js`). `ASAR=ruta/app.asar` prueba lo ya empacado.

  - Cada cambio aquí se prueba también en un Windows y un Mac de GitHub (`.github/workflows/escritorio.yml`, `pruebas/instalada.prueba.js`). Deja fotos y registros, nunca instaladores.

## Cómo está hecho
- `src/principal.js`: la ventana, el menú, los archivos y la cuenta. `src/puente.js`: lo único que la página puede pedirle al equipo.
- `src/sonido.js`: lee la tarjeta con todos sus canales, en un proceso aparte. `src/aparatos.js`: cuáles se ofrecen.
- `src/pagina/entradas.js`: las da como si fueran micrófonos («FLOW 8 · Entrada 3»), así que el resto del estudio no cambia. `reloj-worklet.js`: empareja el reloj de la tarjeta con el de los parlantes.
- `src/pagina/carpeta.js` y `src/carpeta-disco.js`: una copia `.s936` de cada canción en `Documentos/Studio 9-36`.

- `src/sesiones-disco.js` y `src/pagina/disco.js`: las sesiones largas de la Consola, escritas en el disco mientras suenan. Pruebas: `node pruebas/sesiones.prueba.js` y `xvfb-run -a -s "-screen 0 1600x1000x24" node pruebas/sesion-consola.prueba.js`.

## Antes de vender
- Firma: cuenta de Apple (Mac), y firma propia o tienda de Microsoft (Windows). Sin ella sale un aviso al instalar.
- ASIO: el lector lo trae; para venderlo hay que firmar el acuerdo gratuito de Steinberg.
- Actualizaciones: todavía no se actualiza sola. Cada versión se instala encima y conserva las canciones.

## Repartirla (solo con el sí del dueño)
La gente la baja en Librería, «Para tu computador» (`libreria/src/Bajar.jsx`; versión y enlaces en `libreria/src/instaladores.mjs`). Orden, para que el botón nunca lleve a un archivo que no está:
1. Empacar con lo último publicado. Si cambia la versión, subirla en `package.json` y en `instaladores.mjs` a la vez (`pruebas/bajar.prueba.mjs` lo exige).
2. En GitHub, Releases, «Draft a new release», con la marca `escritorio-v<versión>`: arrastrar los tres archivos de `salida/` sin cambiarles el nombre, y publicar.
3. Abrir los tres enlaces. Solo entonces, publicar el estudio.
