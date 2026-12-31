#!/bin/sh
# sh armar.sh <carpeta de salida> — la propuesta de la revisión antes de publicar. Abre index.html, index.html#enviar o index.html#mias.
cd "$(dirname "$0")" && OUT="${1:?carpeta de salida}" && mkdir -p "$OUT/docs" && export NODE_PATH="$PWD/../../libreria/node_modules" && E="$NODE_PATH/.bin/esbuild"
"$E" Revision.jsx --bundle --jsx=automatic --charset=utf8 --target=es2022 --define:process.env.NODE_ENV='"production"' --banner:js='window.Studio936Library={motor:{store:{audios:[],albums:[]},getAlbum:()=>null,face:()=>null,thumb:()=>"",levels:()=>({bajo:0,medio:0,agudo:0}),volume:60,status:"idle"}};' --outfile="$OUT/revision.js" --log-level=warning
"$E" revision.css --charset=utf8 --target=chrome111 --outfile="$OUT/revision.css" --log-level=warning
cp ../../libreria/libreria.css "$OUT/" && cp ../../docs/Studio_936_logo.png "$OUT/docs/"
echo '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Revisión</title><link rel="stylesheet" href="libreria.css"><link rel="stylesheet" href="revision.css"><body style="margin:0"><div id="s936LibraryPanelOverlay" class="is-open"><div id="s936LibraryPanel"></div></div><script src="revision.js"></script>' > "$OUT/index.html"
