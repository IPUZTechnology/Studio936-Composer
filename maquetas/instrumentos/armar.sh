#!/bin/sh
# sh armar.sh <carpeta de salida> — la propuesta de la ventana para escoger instrumento y estilo. Se inyecta en la pantalla real de práctica.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT" && export NODE_PATH="$PWD/../../libreria/node_modules" && E="$NODE_PATH/.bin/esbuild"
"$E" Escoger.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/escoger.js" --log-level=warning && cp escoger.css "$OUT/"
