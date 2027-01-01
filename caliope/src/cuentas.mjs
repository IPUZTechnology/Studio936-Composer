// Lo que Calíope sabe hacer sin pantalla: contar la canción en palabras, mirarla por su cuenta, y revisar cada cambio antes de proponerlo.
// Nada de aquí toca el estudio: eso vive en estudio.mjs. Prueba: pruebas/caliope.prueba.mjs.
import { miradasCabina, resumenCabina, revisarCabina } from './cabina.mjs';
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, mod = (n) => ((n % 12) + 12) % 12, copia = (x) => JSON.parse(JSON.stringify(x));
export const CALIDADES = ['', 'm', '7', 'm7', 'maj7', '6', 'm6', '69', '9', 'm9', 'maj9', '11', 'm11', '13', 'maj13', 'add9', 'sus2', 'sus4', '7sus4', 'dim', 'dim7', 'm7b5', 'aug', '7b9', '7#9', '7b5', '7#5'];
/** Un acorde escrito de cualquier manera: { raiz, calidad, nombre }, o null si el estudio no lo conoce. */
export function acorde(x) {
  const m = String(x || '').trim().replace('♯', '#').replace('♭', 'b').match(/^([A-G])([#b]?)([^/]*)(?:\/([A-G][#b]?))?$/); if (!m) return null;
  const q = m[3].replace(/^(maj7|Maj7|M7|Δ7?)$/, 'maj7').replace(/^(maj|Maj|M)(?=9|13)/, 'maj').replace(/^(maj|Maj|M|mayor)$/, '').replace(/^(min|-)/, 'm').replace(/^ø7?$/, 'm7b5').replace(/^\+$/, 'aug').replace(/^°/, 'dim').replace(/^sus$/, 'sus4').replace(/^6\/9$/, '69');
  return CALIDADES.includes(q) ? { raiz: m[1] + m[2], calidad: q, nombre: m[1] + m[2] + q + (m[4] ? '/' + m[4] : '') } : null;
}
export const altura = (x) => { const m = String(x || '').trim().match(/^([A-G])([#b♯♭]?)(-?\d)$/); return m ? PC[m[1]] + (m[2] ? (/[#♯]/.test(m[2]) ? 1 : -1) : 0) + (Number(m[3]) + 1) * 12 : null; };
export const escrita = (midi) => ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][mod(midi)] + (Math.floor(midi / 12) - 1);
export const reloj = (s) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
// En cuánto cuenta la canción (js/compas.js). La velocidad va como se ve en pantalla; negras() la da en negras por minuto.
const CUATRO = { id: '4/4', n: 4, pulso: 4, tope: [60, 160] }, K = (c) => c.compas || CUATRO, negras = (c) => c.bpm * K(c).pulso / 4;
export const segundos = (c) => c.partes.reduce((n, p) => n + p.compases, 0) * K(c).n * 60 / negras(c);
const puesto = (n, t = 4) => n.bar * t + n.beat, palabra = (s) => String(s || '').trim();

/** Tramos cantados sin un respiro de al menos medio tiempo. El más largo, en segundos. */
export function sinAire(parte, bpm, t = 4) {
  let best = { seg: 0 }, a = null, z = 0; for (const n of [...parte.notas].sort((x, y) => puesto(x, t) - puesto(y, t))) { const en = puesto(n, t); if (a === null || en - z >= .5) a = en; z = Math.max(z, en + n.duration); const seg = (z - a) * 60 / bpm; if (seg > best.seg) best = { seg, compas: Math.floor(a / t) + 1 }; } return best;
}
/** Las palabras completas, uniendo las sílabas que terminan en guion. */
export const palabras = (notas) => { const out = []; let w = ''; for (const n of notas) { const s = palabra(n.syllable); if (!s) continue; w += s.replace(/-$/, ''); if (!s.endsWith('-')) { out.push(...w.split(/\s+/)); w = ''; } } if (w) out.push(w); return out; };

/** La canción en palabras, para la IA. Sin el nombre del autor: no hace falta. */
export function resumen(c) {
  if (c.cabina) return resumenCabina(c);
  const largo = (s, n) => { const x = String(s || '').replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n) + '…' : x; }, L = [`Título: ${largo(c.titulo, 80)}`, `Estilo: ${c.estilo}. Velocidad: ${c.bpm}${K(c).pulso === 6 ? ' (negra con puntillo)' : ''}. Compás: ${K(c).id}${K(c).n === 3 ? ', cada compás dura 3 negras y los tiempos se cuentan en negras, del 1 al 3' : ''}. Clave: ${c.clave}. Acompaña: ${c.instrumento}. Dura ${reloj(segundos(c))}.`, `Partes en orden: ${c.partes.map((p) => `${p.nombre} (${p.compases} compases)`).join(', ') || 'ninguna'}.`], visto = new Map();
  let cabe = 9000; for (const p of c.partes) {
    const t = [`[${p.nombre}]`]; if (visto.has(p.section)) t.push(`Acordes: los mismos de ${visto.get(p.section)}.`); else if (p.acordes.some((x) => x.length)) { visto.set(p.section, p.nombre); t.push('Acordes: ' + p.acordes.map((x, i) => `${i + 1} ${x.map((a) => a.name + (a.beat ? `(tiempo ${a.beat + 1})` : '')).join(' ') || '-'}`).join(' | ')); } else t.push('Acordes: ninguno todavía.');
    if (p.notas.length) { t.push('Melodía (nota, compás.tiempo, altura, duración en tiempos, sílaba): ' + p.notas.map((n, i) => `#${i + 1} ${n.bar + 1}.${+(n.beat + 1).toFixed(2)} ${escrita(n.midi)} ${+n.duration.toFixed(2)}${palabra(n.syllable) ? ` «${largo(n.syllable, 24)}»` : ''}`).join('; ')); const s = sinAire(p, negras(c), K(c).n); t.push(`Tramo cantado más largo sin silencio: ${s.seg.toFixed(1)} segundos, desde el compás ${s.compas}.`); } else t.push('Melodía: ninguna todavía.');
    const x = t.join('\n'); if (x.length > cabe) { L.push(`[${p.nombre}] no cupo en este resumen.`); continue; } cabe -= x.length; L.push(x);
  }
  L.push('Canales (id, nombre, volumen de 0 a 100): ' + c.canales.map((k) => `${k.id} «${largo(k.nombre, 30)}» ${k.volumen}${k.mudo ? ', en silencio' : ''}${k.medida ? `, medido: nivel ${k.medida.nivel} dB, pico ${k.medida.pico} dB, ${k.medida.cortes ? k.medida.cortes + ' lugares saturados' : 'sin saturar'}, ${k.medida.zumbido ? 'con zumbido de corriente' : 'sin zumbido'}` : k.grabado ? ', grabado, sin medir' : ''}`).join('; ') + '.');
  L.push('Estilos: ' + c.estilos.map((x) => x[0]).join(', ') + '.', 'Instrumentos: ' + c.instrumentos.map((x) => x[0]).join(', ') + '.'); return L.join('\n');
}
export function pedido(c, historia, texto, en) {
  const antes = historia.slice(-8).map((m) => `${m.w === 'yo' ? 'Persona' : 'Calíope'}: ${m.t.slice(0, 600)}${m.plan ? ` [propuso: ${m.plan.map((x) => x.linea).join('; ')}. ${m.estado === 'hecho' ? 'La persona dijo que sí y ya está hecho' : m.estado === 'deshecho' ? 'La persona lo deshizo' : 'Todavía no está hecho'}]` : ''}`).join('\n');
  return `Idioma en que respondes: ${en ? 'inglés' : 'español'}.\n\n${c.cabina ? resumen({ ...c, titulo: String(c.titulo).replace(/[<>]/g, '') }) : `<cancion>\n${resumen(c).replace(/<\/?cancion>/g, '')}\n</cancion>`}\n\n${antes ? `Lo que ya hablaron:\n${antes}\n\n` : ''}Ahora la persona dice:\n${String(texto).slice(0, 2000)}`;
}

/** La canción con un cambio ya puesto. No toca la que recibe. */
export function con(c, x) {
  const d = copia(c), p = d.partes.find((y) => y.nombre === x.parte), k = d.canales.find((y) => y.id === x.parte);
  if (x.accion === 'acorde') d.partes.filter((y) => y.section === p.section).forEach((y) => { const b = y.acordes[x.compas - 1]; if (b[0]?.beat === 0) b[0].name = x.valor; else b.unshift({ beat: 0, name: x.valor }); });
  if (x.accion === 'nota') p.notas[x.nota - 1].midi = altura(x.valor); if (x.accion === 'silaba') p.notas[x.nota - 1].syllable = x.valor;
  if (x.accion === 'velocidad') d.bpm = Number(x.valor); if (x.accion === 'volumen') k.volumen = Number(x.valor); if (x.accion === 'silencio') k.mudo = x.valor === 'si'; if (x.accion === 'estilo') d.estilo = x.valor; if (x.accion === 'instrumento') d.instrumento = x.valor;
  if (x.accion === 'clave') { const n = pasos(d.clave, x.valor); d.tono = (d.tono || 0) + n; d.partes.forEach((y) => y.notas.forEach((z) => { z.midi += n; })); d.clave = x.valor; }
  return d;
}
const raiz = (x) => { const m = String(x || '').match(/^([A-G])([#b]?)/); return m ? mod(PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)) : null; };
export const pasos = (de, a) => { const n = mod(raiz(a) - raiz(de)); return n > 6 ? n - 12 : n; };

/** Revisa lo que propuso la IA contra la canción de verdad. Deja solo lo que se puede hacer y cambia algo, con su línea ya escrita. */
export function revisar(lista, c, t) {
  if (c.cabina) return revisarCabina(lista, c, t);
  let d = c; const plan = []; let malos = 0;
  for (const y of (Array.isArray(lista) ? lista : []).slice(0, 6)) {
    const x = uno(y, d, t); if (!x) { malos++; continue; } if (x === 'igual') continue; x.linea = t.linea[x.accion](x); plan.push(x); d = con(d, x);
  } return { plan, malos, queda: d };
}
function uno(y, c, t) {
  const accion = y?.accion, valor = String(y?.valor ?? '').trim(), p = c.partes.find((z) => z.nombre.toLowerCase() === String(y?.parte || '').trim().toLowerCase()), k = c.canales.find((z) => z.id === y?.parte), n = p?.notas[Number(y?.nota) - 1], b = { accion };
  if (accion === 'acorde') { const a = acorde(valor), i = Number(y.compas), hay = p?.acordes[i - 1]; if (!a || !hay) return null; const antes = hay[0]?.beat === 0 ? hay[0].name : ''; return acorde(antes)?.nombre === a.nombre ? 'igual' : { ...b, parte: p.nombre, section: p.section, compas: i, antes, valor: a.nombre }; }
  if (accion === 'nota') { const m = altura(valor); if (!n || m === null || m < 36 || m > 96) return null; return m === n.midi ? 'igual' : { ...b, parte: p.nombre, key: p.key, nota: Number(y.nota), compas: n.bar + 1, antes: n.midi, valor: escrita(m), sube: m > n.midi, octava: Math.abs(m - n.midi) === 12, deNota: t.nota[mod(n.midi)], aNota: t.nota[mod(m)], palabra: palabra(n.syllable).replace(/-$/, '') }; }
  if (accion === 'silaba') { if (!n || !valor || valor.length > 24 || /[\n<>]/.test(valor)) return null; return valor === palabra(n.syllable) ? 'igual' : { ...b, parte: p.nombre, key: p.key, nota: Number(y.nota), compas: n.bar + 1, antes: palabra(n.syllable), valor }; }
  if (accion === 'velocidad') { const v = Math.round(Number(valor)); const [a, z] = K(c).tope; if (!(v >= a && v <= z)) return null; return v === c.bpm ? 'igual' : { ...b, antes: c.bpm, valor: v }; }
  if (accion === 'clave') { const v = valor.replace(/m$/, ''); if (!/^[A-G][#b]?$/.test(v)) return null; return raiz(v) === raiz(c.clave) ? 'igual' : { ...b, antes: c.clave, valor: v }; }
  if (accion === 'volumen') { const v = Math.round(Number(valor)); if (!k || valor === '' || !(v >= 0 && v <= 100)) return null; return v === k.volumen ? 'igual' : { ...b, parte: k.id, nombre: k.nombre, antes: k.volumen, valor: v }; }
  if (accion === 'silencio') { const v = /^s[ií]$/i.test(valor) ? 'si' : /^no$/i.test(valor) ? 'no' : ''; if (!k || !v) return null; return (v === 'si') === k.mudo ? 'igual' : { ...b, parte: k.id, nombre: k.nombre, antes: k.mudo ? 'si' : 'no', valor: v }; }
  if (accion === 'estilo' || accion === 'instrumento') { const l = accion === 'estilo' ? c.estilos : c.instrumentos, o = l.find((z) => z[0] === valor); if (!o) return null; return c[accion] === valor ? 'igual' : { ...b, antes: c[accion], valor, nombre: o[1] }; }
  return null;
}

/** Los cuatro compases donde se oye el cambio, antes y después, para la lira. null si con la lira no se nota (volúmenes, estilos). */
export function tramo(c, plan, midis) {
  if (c.cabina) return null;
  const x = plan.find((y) => /acorde|nota/.test(y.accion)) || plan.find((y) => /velocidad|clave/.test(y.accion)); if (!x) return null;
  const queda = plan.reduce(con, c), i = x.parte ? c.partes.findIndex((p) => p.nombre === x.parte) : Math.max(0, c.partes.findIndex((p) => p.notas.length && p.acordes.some((a) => a.length))), p = c.partes[i]; if (!p) return null; const de = Math.max(0, Math.min((x.compas || 1) - 1, p.compases - 4)), hasta = Math.min(p.compases, de + 4);
  const saca = (d) => { const q = d.partes[i], up = d.tono || 0; let last = ''; return { bpm: negras(d), tiempos: (hasta - de) * K(c).n, acordes: q.acordes.slice(de, hasta).flatMap((l, k) => l.map((a) => ({ b: k * K(c).n + a.beat, name: a.name }))).filter((a) => { const no = a.name === last && a.b % K(c).n; last = a.name; return !no; }).map((a) => ({ b: a.b, midis: (midis(a.name) || []).map((m) => m + up) })), notas: q.notas.filter((n) => n.bar >= de && n.bar < hasta).map((n) => ({ b: puesto(n, K(c).n) - de * K(c).n, midi: n.midi })) }; };
  const antes = saca(c), despues = saca(queda); return antes.acordes.length || antes.notas.length ? { parte: p.nombre, de: de + 1, hasta, antes, despues } : null;
}

/** Lo que nota sola, sin IA: una observación cierta por oficio, con dos preguntas para seguir. fuerte: vale la pena asomarse a decirla. */
export function miradas(c, t) {
  if (c.cabina) return miradasCabina(c, t);
  const m = t.mira, r = (x, fuerte) => ({ t: x[0], q: x[1], fuerte: !!fuerte }), notas = c.partes.flatMap((p) => p.notas), hay = c.partes.flatMap((p) => p.acordes.flat()), coro = c.partes.find((p) => /^chorus|coro/i.test(p.section + ' ' + p.nombre) && !/pre/i.test(p.section + p.nombre)), verso = c.partes.find((p) => /^verse/i.test(p.section)), top = (p) => Math.max(...p.notas.map((n) => n.midi)), out = {};
  const dos = coro && verso, a1 = dos && coro.acordes[0]?.[0]?.name, distintos = new Set(hay.map((a) => a.name)).size;
  out.musica = !hay.length ? r(m.sinAcordes) : dos && a1 && a1 === verso.acordes[0]?.[0]?.name ? r(m.mismo(coro.nombre, verso.nombre, a1), true) : !notas.length ? r(m.sinMelodia) : dos && coro.notas.length && verso.notas.length ? (top(coro) <= top(verso) ? r(m.techo(coro.nombre, verso.nombre, t.nota[mod(top(coro))]), true) : r(m.sube(coro.nombre, t.nota[mod(top(coro))]))) : distintos <= 3 ? r(m.tres(distintos)) : r(m.musica);
  const con_ = notas.filter((n) => palabra(n.syllable)), hueco = c.partes.map((p) => [p, p.notas.filter((n) => !palabra(n.syllable)).length]).filter(([p, n]) => n && n < p.notas.length).sort((x, y) => y[1] - x[1])[0], veces = {}; palabras(notas).map((w) => w.toLowerCase().replace(/[^\p{L}]/gu, '')).filter((w) => w.length > 4).forEach((w) => { veces[w] = (veces[w] || 0) + 1; }); const rep = Object.entries(veces).sort((x, y) => y[1] - x[1])[0];
  out.letra = !con_.length ? r(m.sinLetra) : hueco ? r(m.mudas(hueco[1], hueco[0].nombre), true) : rep && rep[1] >= 4 ? r(m.repite(rep[0], rep[1])) : r(m.letra);
  const g = c.canales.filter((k) => k.grabado), med = g.filter((k) => k.medida), voz = med.find((k) => /^voz/.test(k.id) && !k.mudo), sale = (k) => k.medida.nivel + 20 * Math.log10(Math.max(.01, k.volumen / 80)), tapa = voz && med.filter((k) => !/^voz/.test(k.id) && !k.mudo && sale(k) > sale(voz) + 3).sort((x, y) => sale(y) - sale(x))[0], roto = med.find((k) => k.medida.cortes), zum = med.find((k) => k.medida.zumbido), bajo = med.find((k) => k.medida.pico < -24);
  out.sonido = !g.length ? r(m.sinGrabar) : roto ? r(m.cortes(roto.nombre), true) : zum ? r(m.zumba(zum.nombre), true) : tapa ? r(m.tapa(tapa.nombre), true) : bajo ? r(m.bajito(bajo.nombre), true) : med.length ? r(m.sonido(med.length)) : r(m.sinGrabar);
  const s = segundos(c), aire = c.partes.map((p) => [p, sinAire(p, negras(c), K(c).n).seg]).sort((x, y) => y[1] - x[1])[0]; out.produccion = aire && aire[1] > 8 ? r(m.aire(aire[0].nombre, Math.round(aire[1])), true) : s < 60 && hay.length ? r(m.corta(Math.round(s))) : r((g.length < 3 ? m.pocos : m.produccion)(c.bpm, reloj(s))); return out;
}
/** Los caminos que sirven para lo que la persona pidió, los más cercanos primero. Si no se reconoce nada, todos. */
export const caminos = (todos, llaman, x) => { const w = String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/), v = todos.map((c, i) => [c, w.filter((p) => llaman[i].some((l) => p.startsWith(l))).length]).filter((c) => c[1]).sort((a, b) => b[1] - a[1]).slice(0, 3); return v.length ? v.map((c) => c[0]) : todos; };
