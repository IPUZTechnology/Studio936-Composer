#!/bin/sh
# sh armar.sh <carpeta de salida> — la maqueta del Escenario. Se carga encima de la aplicación real: su menú, su barra y sus portadas.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT" && export NODE_PATH="$PWD/../../karaoke/node_modules"
"$NODE_PATH/.bin/esbuild" Escenario.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/escenario.js" --log-level=warning
