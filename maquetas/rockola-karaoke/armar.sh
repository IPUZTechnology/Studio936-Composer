#!/bin/sh
# sh armar.sh <carpeta de salida> — la propuesta del karaoke en la Rockola. index.html#lista, #letra, #marcar, #cantar, #grande o #sigue.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT" && export NODE_PATH="$PWD/../../libreria/node_modules" && E="$NODE_PATH/.bin/esbuild"
"$E" Rockola.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --external:*.woff2 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/rockola.js" --log-level=warning
cp motor.js ../../js/karaoke.js "$OUT/" && cp ../../docs/Studio_936_logo.svg "$OUT/logo.svg"
echo '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Karaoke en la Rockola</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="rockola.css"></head><body><div id="raiz"></div><script src="motor.js"></script><script src="karaoke.js"></script><script src="rockola.js"></script></body></html>' > "$OUT/index.html"
