#!/bin/sh
# sh armar.sh <carpeta de salida> — la propuesta de «Empezar una canción».
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT/img" && export NODE_PATH="$PWD/../../libreria/node_modules" && E="$NODE_PATH/.bin/esbuild"
"$E" Empezar.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/empezar.js" --log-level=warning && cp empezar.css "$OUT/" && cp ../../img/entrada/fin.jpg ../../img/entrada/logo.png "$OUT/img/" && mkdir -p "$OUT/img/ico" && cp ../../img/ico/a-*.svg "$OUT/img/ico/"
echo '<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Empezar una canción</title><link rel="stylesheet" href="empezar.css"><div id="raiz"></div><script src="empezar.js"></script></html>' > "$OUT/index.html"
