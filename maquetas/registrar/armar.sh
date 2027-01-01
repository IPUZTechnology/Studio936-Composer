#!/bin/sh
# sh armar.sh <carpeta de salida> — la propuesta de «Registrar la canción». index.html#datos, #paquete, #registro o #listo.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT" && export NODE_PATH="$PWD/../../libreria/node_modules" && E="$NODE_PATH/.bin/esbuild"
"$E" Registrar.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/registrar.js" --log-level=warning
cp ../../img/entrada/logo.png "$OUT/" && { printf 'window.CLEF='; grep -m1 '^  const CLEF = ' ../../js/suite-pro-pentagram.js | cut -d= -f2-; } > "$OUT/clave.js"
echo '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Registrar la canción</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="registrar.css"></head><body><div id="raiz"></div><script src="clave.js"></script><script src="registrar.js"></script></body></html>' > "$OUT/index.html"
