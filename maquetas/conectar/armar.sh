#!/bin/sh
# sh armar.sh <carpeta de salida> — la propuesta de «Conectar mi equipo». index.html#buscar, #prueba, #medir, #listo, #suelto o #solo; con «,ipad» como en un iPad.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT/js" "$OUT/img/ico" && export NODE_PATH="$PWD/../../libreria/node_modules" && E="$NODE_PATH/.bin/esbuild"
"$E" Conectar.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --outfile="$OUT/conectar.js" --log-level=warning
cp ../../js/iconos.js "$OUT/js/" && cp ../../img/ico/*.svg "$OUT/img/ico/"
echo '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Conectar mi equipo</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="conectar.css"></head><body><div id="raiz"></div><script src="js/iconos.js"></script><script src="conectar.js"></script></body></html>' > "$OUT/index.html"
