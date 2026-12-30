#!/bin/sh
# sh armar.sh <carpeta de salida> — la propuesta de Cántalo. Se carga encima de la aplicación real: sus colores y sus dibujos.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT" && export NODE_PATH="$PWD/../../libreria/node_modules"
"$NODE_PATH/.bin/esbuild" Cantalo.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/cantalo.js" --log-level=warning
