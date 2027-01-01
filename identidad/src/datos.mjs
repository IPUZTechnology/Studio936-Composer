// Qué identidad se ve: la propia de la canción, la de la cuenta o solo el nombre que trae. Sin pantalla, para poder probarlo.
export const COLORES = [['#00e5c3', 'Turquesa', 'Turquoise'], ['#f4c56a', 'Dorado', 'Gold'], ['#ff7d5c', 'Coral', 'Coral'], ['#ff6fa8', 'Rosa', 'Pink'], ['#a99bff', 'Violeta', 'Violet'], ['#dfe9ea', 'Plata', 'Silver']];
/** Mientras nadie escoja, el nombre sale en cursiva y de un solo color, como siempre estuvo. */
export const BASE = { who: 'solista', form: 'letrero', type: 'firma', color: COLORES[0][0], art: null, people: [], logo: '', photo: '' };
const BLANCO = ['', 'Autor no definido', 'Undefined author', 'Rafael Ipuz']; // el último era el nombre de muestra con el que nacían todas las canciones
const igual = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
export const enBlanco = (autor) => BLANCO.some((b) => igual(b, autor));
/** ¿Esta canción es de quien tiene la cuenta? Sin nombre, con el de su cuenta o con uno que usó antes. */
export const esMia = (autor, rec, usuario) => enBlanco(autor) || (!!usuario && igual(autor, usuario)) || (!!rec && (igual(autor, rec.name) || (rec.antes || []).some((n) => igual(n, autor))));
export function vista({ autor, propia, rec, usuario }) {
  if (propia) return { ...BASE, ...propia, name: enBlanco(autor) ? rec?.name || usuario || '' : autor, de: 'cancion' };
  if (rec?.look && esMia(autor, rec, usuario)) return { ...BASE, ...rec.look, name: rec.name, de: 'cuenta' };
  return { ...BASE, name: enBlanco(autor) && autor !== 'Rafael Ipuz' ? rec?.name || usuario || '' : autor, de: esMia(autor, rec, usuario) ? 'nadie' : 'otro' };
}
/** La ficha nueva de la cuenta. Guarda los nombres de antes, para reconocer sus canciones. */
export const ficha = (rec, name, look, at) => ({ name, look, at, sube: true, antes: [...new Set([...(rec?.antes || []), rec?.name].filter((n) => n && !igual(n, name)))].slice(-12) });
/** Lo que dice el servidor contra lo de este equipo: gana lo de aquí si todavía no ha subido. */
export function junta(aqui, alla) { if (aqui?.sube) return aqui; if (!alla?.look) return aqui?.look ? { ...aqui, sube: true } : { ...(aqui || {}), name: alla?.name || aqui?.name || '', look: null }; return { ...ficha(aqui, alla.name, alla.look, alla.at), sube: false }; }
/** Solo viaja la imagen de la forma escogida en lo que se guarda dentro de una canción: pesa menos. */
export const ligera = (l) => ({ ...l, logo: l.form === 'sello' ? l.logo : '', photo: l.form === 'portada' ? l.photo : '' });
