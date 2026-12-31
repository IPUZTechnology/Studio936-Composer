import { renderToStaticMarkup } from 'react-dom/server';
import { Venta } from './Venta.jsx';
console.log('<!DOCTYPE html>\n<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Studio 9:36 · Canta tu idea y sal con la canción</title><meta name="description" content="Compón, graba y toca en vivo desde el navegador. Empieza con tu voz y sal con la canción completa."><link rel="stylesheet" href="estilo.css"></head><body>' + renderToStaticMarkup(<Venta />) + '</body></html>');
