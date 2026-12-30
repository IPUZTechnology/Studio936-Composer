#!/bin/sh
# sh armar.sh <carpeta de salida> — la maqueta del Looper. Se carga encima de la aplicación real: sus colores, sus íconos y sus letras.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT" && export NODE_PATH="$PWD/../../libreria/node_modules"
"$NODE_PATH/.bin/esbuild" Looper.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/looper.js" --log-level=warning
