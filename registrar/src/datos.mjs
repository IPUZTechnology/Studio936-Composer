// Lo que se sabe de la canción para registrarla en Colombia: quién la hizo, el formulario y los papeles. Sin pantalla; se prueba en pruebas/registrar.prueba.mjs.
// Las reglas salen de la página de la Dirección Nacional de Derecho de Autor (bitácora, «Registrar la canción»). Nunca se pide ni se guarda la cédula ni el certificado.
import { nombres, obra, papel } from './hoja.mjs';
import { limpio, raras } from './letras.mjs';

export const OFICIAL = 'https://registroenlinea.gov.co/portal.aspx', REQUISITOS = 'https://www.derechodeautor.gov.co/es/registro-de-obras-musicales', TOPE = 12;
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n), num = (v) => Math.max(0, Math.min(100, Math.round(Number(v)) || 0));
/** Reparte 100 en partes iguales; lo que sobra, a los primeros. */
export const iguales = (l) => l.map((a, i) => ({ ...a, p: Math.floor(100 / l.length) + (i < 100 % l.length ? 1 : 0) }));
/** Lo guardado con la canción, o lo que se sabe de ella si es la primera vez. */
export function arranca(saved, song) {
  const s = saved && typeof saved === 'object' ? saved : {}, letra = song.words.length > 0, l = (Array.isArray(s.autores) ? s.autores : []).slice(0, TOPE).map((a) => ({ n: txt(a?.n, 90), l: letra && !!a?.l, m: !!a?.m, p: num(a?.p) }));
  return { autores: l.length ? l : [{ n: txt(song.author, 90), l: letra, m: true, p: 100 }], aMano: !!s.aMano, salio: ['Inédita', 'Publicada'].includes(s.salio) ? s.salio : '', anio: /^\d{4}$/.test(s.anio) ? String(s.anio) : String(song.year), ia: ['no', 'parte', 'casi'].includes(s.ia) ? s.ia : '', iaQue: txt(s.iaQue, 300), numero: txt(s.numero, 40), fecha: /^\d{4}-\d\d-\d\d$/.test(s.fecha) ? s.fecha : '' };
}
export const guarda = (d) => ({ v: 1, ...d, autores: d.autores.map((a) => ({ ...a, n: a.n.trim() })) });
/** Lo primero que falta para armar el paquete, o nada. */
export function falta(d, song, hoy = new Date().getFullYear()) {
  const A = d.autores, letra = song.words.length > 0;
  if (!song.title.trim() || !limpio(song.title).trim()) return 'La canción no tiene nombre. Pónselo en el Composer.';
  if (!song.parts.some((p) => p.notes.length)) return 'Falta la melodía. Sin ella no hay partitura, y Colombia la pide.';
  if (A.some((a) => !a.n.trim())) return 'Escribe el nombre completo de cada autor.'; if (A.some((a) => !a.l && !a.m)) return 'Marca qué hizo cada autor: la letra, la música o las dos.';
  if (letra && !A.some((a) => a.l)) return 'Marca quién hizo la letra.'; if (!A.some((a) => a.m)) return 'Marca quién hizo la música.'; if (A.reduce((s, a) => s + a.p, 0) !== 100) return 'Las partes de los autores deben sumar 100.';
  const r = raras([song.title, ...A.map((a) => a.n), ...song.words.flatMap((w) => w.lines)].join('')); if (r.length) return 'La hoja no puede escribir estas letras: ' + r.slice(0, 5).join(' ') + '. Cámbialas por letras latinas.';
  if (!d.salio) return 'Di si la canción ya se publicó.'; if (!/^\d{4}$/.test(d.anio) || +d.anio < 1900 || +d.anio > hoy) return 'Revisa el año en que la terminaste.';
  if (!d.ia) return 'Di si usaste IA.'; if (d.ia !== 'no' && !d.iaQue.trim()) return 'Cuenta qué hizo la IA.'; return '';
}
/** Lo que pide el formulario de obra musical, en el orden del formulario. */
export const campos = (d, song) => [['Título de la obra', song.title.trim()], ...d.autores.map((a) => ['Autor de ' + [a.l && 'la letra', a.m && 'la música'].filter(Boolean).join(' y '), a.n.trim()]), ['Clase de obra', d.autores.length > 1 ? 'En colaboración' : 'Individual'], ['¿Se ha publicado?', d.salio], ['Año de creación', d.anio], ['Género y ritmo', song.style], ['Aporte de la IA', d.ia === 'no' ? 'No se usó inteligencia artificial' : d.iaQue.trim()]];
/** El nombre del archivo: todo en mayúsculas, con su extensión, y sin tildes para que ninguna página lo rechace. */
export const archivo = (title, ext) => (limpio(title).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).trim() || 'CANCION') + '.' + ext;

/** Las hojas del paquete: { id: { file, title, pages } }. Con un solo autor no hay acuerdo ni autorización. */
export function hojas(d, song) {
  const t = song.title.trim(), letra = song.words.length > 0, A = d.autores.map((a) => ({ ...a, n: a.n.trim() })), hizo = (a) => 'Hizo ' + [a.l && 'la letra', a.m && 'la música'].filter(Boolean).join(' y '), out = {}, put = (id, file, title, pages) => { out[id] = { file, title, pages }; };
  put('obra', archivo(t, 'PDF'), t, obra({ ...song, year: d.anio }, A));
  put('datos', 'DATOS PARA EL FORMULARIO.PDF', 'Datos para el formulario', papel(t, [['titulo', 'Datos para el formulario'], ['p', 'Para registrar la obra musical en la Dirección Nacional de Derecho de Autor de Colombia.'], ['sub', 'La obra'], ...campos(d, song).map(([a, b]) => ['dato', a, b]), ['sub', 'Ten a mano'], ['p', '• El número de cédula de cada autor. Se escribe en la página oficial.'], ['p', '• El archivo ' + archivo(t, 'PDF') + ', para adjuntarlo en el último paso.'], ...(A.length > 1 ? [['p', '• La autorización firmada, si haces el trámite por otra persona.']] : []), ['p', '• El título debe quedar escrito igual en el formulario y en la partitura.'], ['nota', 'Página oficial: registroenlinea.gov.co. El registro es gratis.']]));
  if (A.length < 2) return out;
  put('acuerdo', 'ACUERDO ENTRE AUTORES.PDF', 'Acuerdo entre autores', papel(t, [['titulo', 'Acuerdo entre autores'], ['p', `Las personas que firman son los autores de la obra musical «${t}», ${letra ? 'con letra' : 'sin letra'}, terminada en ${d.anio}. Están de acuerdo en quién hizo cada parte y en cómo se reparte lo que produzca la obra.`], ['sub', 'Quién hizo qué'], ...A.map((a) => ['dato', a.n, `${hizo(a)}. Le toca el ${a.p} %`]), ['p', 'Este reparto es sobre la composición. No incluye la grabación ni lo que cobren por cantarla o tocarla.'], ['p', 'Cualquier cambio a este acuerdo se hace por escrito y lo firman todos.'], ['sub', 'Firmas'], ['p', 'Ciudad y fecha: ____________________________________________'], ...A.map((a) => ['firma', a.n, 'Cédula']), ['nota', 'Este es un modelo sencillo. Antes de firmarlo, es mejor que lo revise un abogado.']]));
  put('permiso', 'AUTORIZACION.PDF', 'Autorización', papel(t, [['titulo', 'Autorización para registrar la obra'], ['p', 'Señores'], ['p', 'Dirección Nacional de Derecho de Autor, Colombia'], ['p', `Quienes firmamos somos autores de la obra musical «${t}», ${letra ? `con letra de ${nombres(A, 'l')} y música de ${nombres(A, 'm')}` : 'sin letra, con música de ' + nombres(A, 'm')}.`], ['p', 'Autorizamos a la persona que escribimos aquí para que pida el registro de esta obra a nombre de todos sus autores y reciba las respuestas de la oficina:'], ['firma', 'Nombre de la persona autorizada', 'Cédula'], ['p', 'Esta autorización es solo para el registro de esta obra. No le da derechos sobre ella.'], ['sub', 'Firmas de los autores'], ['p', 'Ciudad y fecha: ____________________________________________'], ...A.map((a) => ['firma', a.n, 'Cédula']), ['nota', 'Este es un modelo sencillo. Antes de firmarlo, es mejor que lo revise un abogado.']]));
  return out;
}
