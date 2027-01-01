// Calíope en la cabina, sin pantalla: contar la mezcla en palabras, mirarla por su cuenta y revisar cada cambio. Prueba: pruebas/caliope-cabina.prueba.mjs.
// c: { cabina: true, titulo, bpm, clave, lugar, espacio, acabado, fuerza, paso, parte, partes, canales: [{ id, nombre, clase, grabado, oyendo, volumen, mudo, lado, distancia, tono: [5], parejo, puede, arreglo, hallado }] }
export const ARREGLO = { ruido: 'noise', zumbido: 'hum', respiros: 'air', eses: 'ess', afinar: 'tune', tiempo: 'time' }, LUGARES = ['cabina', 'sala', 'teatro', 'iglesia'], ACABADOS = ['natural', 'calido', 'brillo', 'fuerza'], DEL_MASTER = ['acabado', 'fuerza'];
const RANGO = ['graves', 'cuerpo', 'medios', 'presencia', 'agudos'], copia = (x) => JSON.parse(JSON.stringify(x)), corto = (s, n = 40) => String(s || '').replace(/\s+/g, ' ').slice(0, n);
const halla = (h) => [h.ruido && 'ruido del cuarto', h.zumbido && 'zumbido de corriente', h.respiros && h.respiros + ' respiraciones', h.desafina && h.desafina + ' notas fuera de tono', h.eses && 'eses fuertes', h.tarde && 'va a destiempo', h.cortes && 'una toma saturada en ' + h.cortes].filter(Boolean).join(', ');

export function resumenCabina(c) {
  return [`<cabina>`, `Título: ${corto(c.titulo, 80)}. Velocidad: ${c.bpm}.${c.clave ? ' Clave: ' + c.clave + '.' : ''} Paso: ${c.paso === 'mezclar' ? 'mezcla' : c.paso === 'masterizar' ? 'máster' : 'entrega'}.`, `Partes: ${c.partes.map((p) => corto(p)).join(', ')}. ${c.parte ? `Está en una parte: «${corto(c.parte)}».` : 'Lo que se mueva vale para toda la canción.'}`,
    `Suena en: ${c.lugar}. Los demás le abren espacio a la voz: ${c.espacio ? 'si' : 'no'}. Máster: acabado ${c.acabado}, fuerza ${c.fuerza}.`,
    ...c.canales.slice(0, 24).map((k) => `- ${k.id} «${corto(k.nombre)}» (${k.clase}${k.grabado ? ', grabado' : ', lo toca el estudio'}): volumen ${k.volumen}${k.mudo ? ', en silencio' : ''}, lado ${k.lado}, distancia ${k.distancia}, tono ${RANGO.map((r, i) => `${r} ${k.tono[i]}`).join(' ')}, parejo ${k.parejo}.${k.nivel != null ? ` Nivel de la grabación ${k.nivel} LUFS.` : ''}${!k.grabado ? '' : k.oyendo ? ' Todavía lo estoy oyendo.' : ` Encontré: ${halla(k.hallado) || 'nada que arreglar'}. Se puede arreglar: ${k.puede.join(', ') || 'nada'}.${Object.entries(k.arreglo).some((x) => x[1]) ? ' Puesto hoy: ' + Object.entries(k.arreglo).filter((x) => x[1]).map((x) => x.join(' ')).join(', ') + '.' : ''}`}`), `</cabina>`].join('\n');
}

export function conCabina(c, x) {
  const d = copia(c), k = d.canales.find((y) => y.id === x.parte), a = x.accion, v = x.valor;
  if (a === 'espacio') d.espacio = v === 'si'; else if (a === 'lugar') d.lugar = v; else if (a === 'acabado') d.acabado = v; else if (a === 'fuerza') d.fuerza = v; else if (a === 'silencio') k.mudo = v === 'si'; else if (a === 'tono') k.tono[x.nota - 1] = v; else if (a in ARREGLO) k.arreglo[a] = v; else k[a] = v;
  return d;
}
/** Revisa lo que propuso la IA contra la mezcla de verdad. Igual que revisar(), pero con los controles de la cabina. */
export function revisarCabina(lista, c, t) {
  let d = c, malos = 0; const plan = [];
  for (const y of (Array.isArray(lista) ? lista : []).slice(0, 6)) { const x = uno(y, d); if (!x) { malos++; continue; } if (x === 'igual') continue; x.linea = t.linea[x.accion](x); plan.push(x); d = conCabina(d, x); } return { plan, malos, queda: d };
}
function uno(y, c) {
  const a = y?.accion, s = String(y?.valor ?? '').trim(), n = s === '' ? NaN : Math.round(Number(s)), k = c.canales.find((z) => z.id === y?.parte), si = /^s[ií]$/i.test(s) ? 'si' : /^no$/i.test(s) ? 'no' : '', b = { cab: true, accion: a }, sale = (antes, valor, x = {}) => (antes === valor ? 'igual' : { ...b, ...x, antes, valor }), cabe = (lo, hi) => n >= lo && n <= hi;
  if (a === 'espacio') return si && c.canales.some((z) => z.clase === 'voz') ? sale(c.espacio ? 'si' : 'no', si) : null; if (a === 'lugar') return LUGARES.includes(s) ? sale(c.lugar, s) : null; if (a === 'acabado') return ACABADOS.includes(s) ? sale(c.acabado, s) : null; if (a === 'fuerza') return cabe(0, 100) ? sale(c.fuerza, n) : null;
  if (!k) return null; const de = { parte: k.id, nombre: k.nombre, pieza: c.pieza || '' };
  if (a === 'silencio') return si ? sale(k.mudo ? 'si' : 'no', si, de) : null; if (a === 'lado') return cabe(-100, 100) ? sale(k.lado, n, de) : null; if (['volumen', 'distancia', 'parejo'].includes(a)) return cabe(0, 100) ? sale(k[a], n, de) : null;
  if (a === 'tono') { const i = Number(y.nota); return cabe(0, 100) && i >= 1 && i <= 5 ? sale(k.tono[i - 1], n, { ...de, nota: i }) : null; }
  if (Object.hasOwn(ARREGLO, a)) return cabe(0, 100) && k.grabado && k.puede.includes(a) ? sale(k.arreglo[a] || 0, n, { ...de, pieza: undefined }) : null; return null;
}

/** Lo que nota sola en la cabina, sin IA: una cosa cierta de cada paso. */
export function miradasCabina(c, t) {
  const m = t.miraCabina, r = (x, fuerte) => ({ t: x[0], q: x[1], fuerte: !!fuerte }), suena = c.canales.filter((k) => !k.mudo), g = c.canales.filter((k) => k.grabado), voz = g.find((k) => k.clase === 'voz'), oye = g.some((k) => k.oyendo), sucio = g.filter((k) => !k.oyendo && ['ruido', 'zumbido', 'respiros', 'eses', 'tiempo'].some((x) => k.pide.includes(x) && !k.arreglo[x])), roto = g.find((k) => k.hallado.cortes), libre = (k) => !['voz', 'bajo', 'bateria', 'perc'].includes(k.clase), junto = suena.filter(libre).flatMap((a, i, l) => l.slice(i + 1).map((b) => [a, b])).find(([a, b]) => Math.abs(a.lado - b.lado) < 15 && Math.abs(a.distancia - b.distancia) < 20), out = {};
  out.limpiar = !g.length ? r(m.sinGrabar) : oye ? r(m.oyendo) : roto ? r(m.cortes(roto.nombre, roto.hallado.cortes), true) : sucio.length ? r(m.sucio(sucio.map((k) => k.nombre)), true) : r(m.limpio);
  out.mezclar = junto ? r(m.junto(junto[0].nombre, junto[1].nombre), true) : r(m.mezcla(suena.length));
  out.voz = !voz ? r(m.sinVoz) : voz.oyendo ? r(m.oyendo) : voz.hallado.desafina && voz.pide.includes('afinar') && !voz.arreglo.afinar ? r(m.desafina(voz.nombre, voz.hallado.desafina), true) : voz.mudo ? r(m.vozMuda) : r(m.voz(voz.nombre));
  out.master = r(m.master(t.acabados[c.acabado], c.fuerza)); return out;
}

/** Una orden corta, dicha o escrita, sobre lo que ella acaba de proponer. Solo frases cortas y claras: lo demás es conversación. */
export function orden(x) {
  const w = String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, ' ').trim().replace(/\s+/g, ' ');
  if (/^(si |ok |bueno )?(ya )?(no|ahora no|todavia no|dejalo asi|not now|leave it)( gracias| caliope| thanks)?$/.test(w)) return 'no';
  if (/^(si|ok|dale|listo)?( )?(si|ok|okay|hazlo|hazlo tu|hagale|dale|claro|de una|yes|do it|go ahead|sure)( si| dale| hazlo| por favor| caliope| please| do it)?$/.test(w)) return 'si';
  if (/^(si )?(guiame|muestrame|ensename|guide me|show me)( por favor| caliope| please)?$/.test(w)) return 'guia';
  if (/^(deshazlo|deshaz( todo| eso)?|deshacer( todo)?|devuelvelo|dejalo como estaba|undo( it| that| all)?)( por favor| caliope| please)?$/.test(w)) return 'deshacer'; return '';
}

// Para decirlo en voz alta: los acordes y los signos se dicen como los diría un músico.
const ES = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' }, CAL = [['m7b5', ' menor siete, quinta bemol', ' minor seven flat five'], ['7b9', ' siete, novena bemol', ' seven flat nine'], ['7#9', ' siete, novena sostenida', ' seven sharp nine'], ['7sus4', ' siete, suspendido', ' seven sus four'], ['maj13', ' mayor trece', ' major thirteen'], ['maj9', ' mayor nueve', ' major nine'], ['maj7', ' mayor siete', ' major seven'], ['add9', ' con novena', ' add nine'], ['sus4', ' suspendido', ' sus four'], ['sus2', ' con segunda', ' sus two'], ['dim7', ' disminuido', ' diminished'], ['dim', ' disminuido', ' diminished'], ['aug', ' aumentado', ' augmented'], ['m11', ' menor once', ' minor eleven'], ['m9', ' menor nueve', ' minor nine'], ['m7', ' menor siete', ' minor seven'], ['m6', ' menor seis', ' minor six'], ['13', ' trece', ' thirteen'], ['11', ' once', ' eleven'], ['9', ' nueve', ' nine'], ['7', ' siete', ' seven'], ['6', ' seis', ' six'], ['m', ' menor', ' minor'], ['', '', '']];
const ACORDE = new RegExp('(^|[^\\p{L}\\p{N}#♯♭])([A-G])([#b♯♭]?)(' + CAL.map((x) => x[0]).filter(Boolean).join('|') + ')?(?:\\/([A-G])([#b♯♭]?))?(?![\\p{L}\\p{N}#♯♭])', 'gu');
export function dicho(x, en) {
  const nota = (l, s) => (en ? l : ES[l]) + (/[#♯]/.test(s) ? (en ? ' sharp' : ' sostenido') : s ? (en ? ' flat' : ' bemol') : '');
  return String(x || '').replace(ACORDE, (todo, antes, l, s, q = '', bl, bs, i, t) => { const solo = !s && !q && !bl; if (solo && (en ? l === 'A' : /[AE]/.test(l)) && /^\s+\p{L}/u.test(t.slice(i + todo.length))) return todo; return antes + nota(l, s) + (CAL.find((c) => c[0] === q)?.[en ? 2 : 1] || '') + (bl ? (en ? ' over ' : ' con bajo en ') + nota(bl, bs) : ''); })
    .replace(/(\p{L})[#♯]/gu, en ? '$1 sharp' : '$1 sostenido').replace(/♭/g, en ? ' flat' : ' bemol').replace(/(\d)\s*%/g, en ? '$1 percent' : '$1 por ciento').replace(/(\d)\s*dB\b/g, en ? '$1 decibels' : '$1 decibeles').replace(/[«»“”"*_#]/g, '').replace(/\s+/g, ' ').trim();
}
