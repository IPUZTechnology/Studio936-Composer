#!/bin/sh
# sh maquetas/caliope-figura/armar.sh <carpeta> — arma la página del símbolo para verla en el navegador.
set -e; cd "$(dirname "$0")/../.."; mkdir -p "$1"
NODE_PATH=caliope/node_modules caliope/node_modules/.bin/esbuild maquetas/caliope-figura/Simbolo.jsx --bundle --minify --jsx=automatic --charset=utf8 --external:*.woff2 --define:process.env.NODE_ENV='"production"' --outfile="$1/figura.js"
cp caliope/bodoni-moda-italic.woff2 caliope/caliope.webp caliope/caliope-cara.webp "$1/"
cat > "$1/index.html" <<'H'
<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Calíope: su símbolo</title><link rel="stylesheet" href="figura.css"><style>html,body{height:100%;margin:0;background:#0c0a0d}.telon{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px}.telon .cara{width:96px!important;height:96px!important}.telon .sello{width:76px!important;height:84px!important}.telon .b{flex:none!important;padding:0 32px!important;border-radius:28px!important}.telon small{font-size:15px;color:#b9b3a4}</style></head><body><div id="raiz"></div><script src="figura.js"></script></body></html>
H
