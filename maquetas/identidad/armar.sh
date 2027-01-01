#!/bin/sh
# sh armar.sh <carpeta de salida> — la propuesta de la identidad del artista. Se pone encima del estudio de verdad con IdentidadMaqueta.poner(…); ver fotos.js.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT" && export NODE_PATH="$PWD/../../libreria/node_modules"
"$NODE_PATH/.bin/esbuild" Identidad.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/identidad.js" --log-level=warning && cp identidad.css "$OUT/"
