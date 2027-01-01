// node herramientas/caliope-cuaderno.mjs [ruta del servidor] — pasa la guía de usuario al cuaderno que lee Calíope (src/cuaderno-estudio.js del servidor).
// Correrlo cuando cambie guia/src/temas.mjs: así ella conoce los mismos botones que explica la guía.
import fs from 'node:fs'; import path from 'node:path'; import { TEMAS, DUDAS } from '../guia/src/temas.mjs';
const api = process.argv[2] || path.join(import.meta.dirname, '..', '..', 'studio936-composer-api');
const text = TEMAS.map((t) => `[${t.id}] ${t.es.n}. ${t.es.d}\n${t.es.pasos.map(([n, d], i) => `${i + 1}. ${n}: ${d}`).join('\n')}\n${t.es.notas.map(([n, d]) => `- ${n}: ${d}`).join('\n')}`).join('\n\n') + '\n\nPreguntas de siempre\n' + DUDAS.map((d) => `- ${d.es[0]}: ${d.es[1]} [${d.ver}]`).join('\n');
fs.writeFileSync(path.join(api, 'src/cuaderno-estudio.js'), '// Lo escribe herramientas/caliope-cuaderno.mjs, del repositorio del estudio, a partir de la guía de usuario. No se corrige a mano.\nexport const TEMAS = ' + JSON.stringify(TEMAS.map((t) => t.id)) + ';\nexport const ESTUDIO = ' + JSON.stringify(text) + ';\n'); console.log(text.length + ' letras');
