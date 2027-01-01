// La huella de un texto legal: el SHA-256 de lo que la persona tuvo enfrente, con los datos de la empresa ya puestos.
// El servidor la guarda con la fecha (src/cuenta.js). Como este repositorio guarda cada versión, con ella se sabe cuál texto fue.
import { TEXTOS } from './textos.mjs';
import { DATOS, VERSION } from './datos.mjs';
export async function constancia(textos = TEXTOS, datos = DATOS) {
  return Promise.all(textos.map(async (t) => ({ id: t.id, version: VERSION[t.id], huella: [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([t, datos]))))].map((x) => x.toString(16).padStart(2, '0')).join('') })));
}
