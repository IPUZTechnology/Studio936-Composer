#!/bin/sh
# sh armar.sh <carpeta de salida> — arma studio936-pagina-de-venta.zip para Páginas Web de Autopilot (Crear › Importar .zip).
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT/pagina/img" && export NODE_PATH="$PWD/../../libreria/node_modules"
E="$NODE_PATH/.bin/esbuild"
"$E" pagina.jsx --bundle --jsx=automatic --charset=utf8 --platform=node --define:process.env.NODE_ENV='"production"' --outfile="$OUT/pagina.cjs" --log-level=warning && node "$OUT/pagina.cjs" > "$OUT/pagina/index.html"
"$E" venta.css --charset=utf8 --target=chrome100 --outfile="$OUT/pagina/estilo.css" --log-level=warning
cp img/*.jpg ../../img/entrada/inicio.jpg ../../img/entrada/fin.jpg ../../img/entrada/logo.png "$OUT/pagina/img/"
cd "$OUT/pagina" && python3 -c "import shutil; shutil.make_archive('../studio936-pagina-de-venta', 'zip', '.')"
