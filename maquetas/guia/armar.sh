#!/bin/sh
# sh armar.sh <carpeta de salida> — la propuesta de la guía de usuario.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT/img" && export NODE_PATH="$PWD/../../libreria/node_modules" && E="$NODE_PATH/.bin/esbuild"
"$E" Guia.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/guia.js" --log-level=warning && cp guia.css "$OUT/" && cp img/* ../../img/entrada/logo.png "$OUT/img/"
echo '<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guía de Studio 9:36</title><link rel="stylesheet" href="guia.css"><div id="raiz"></div><script src="guia.js"></script></html>' > "$OUT/index.html"
