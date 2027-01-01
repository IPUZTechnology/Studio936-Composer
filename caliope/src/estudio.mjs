// Las manos y los ojos de Calíope en el estudio de verdad: leer la canción, medir lo grabado, hallar cada botón, hacer un cambio y deshacerlo.
import { acorde, altura } from './cuentas.mjs';
import * as K from './consola.mjs';
const W = window, $ = (s) => document.querySelector(s), B = () => W.Studio936AppBridge, G = () => W.Studio936SuiteProChart?.guide, P = () => W.Studio936Pentagram, R = () => W.Studio936TrackRecorder, STORES = ['s936_chart_beats_v1', 's936_chart_rhythm_v1', 's936_chart_voicings_v1'];
const lista = (id) => [...($(id)?.options || [])].map((o) => [o.value, o.text]), redibuja = () => { dispatchEvent(new CustomEvent('studio936:section-chords-updated', { detail: { full: true } })); dispatchEvent(new CustomEvent('studio936:guide-changed', { detail: {} })); }, medidas = new Map();
// El tempo, como se ve en la pantalla: en 6/8 se cuenta la negra con puntillo.
const Co = () => W.Studio936Compas, tempo = () => { const v = Number(B().getBpm()) || 95; return Co() ? Co().vista(v) : v; };
export const grabando = () => !!R()?.isRecordingActive?.(), ingles = () => document.documentElement.lang === 'en', midis = (n) => { try { return G().midis(n) || []; } catch { return []; } };
export const calla = () => { K.calla(); try { W.Studio936SuiteProChart?.stopChartRhythmConsole?.({}); } catch { /* no sonaba */ } try { if (B().isMainPlaying()) B().stopPlayback(); } catch { /* no sonaba */ } };

const tramos = () => W.Studio936SuiteProChart.getSongSectionBoundaries().map((s) => ({ key: s.instanceKey, at: s.startSec, dur: s.endSec - s.startSec }));
const pistas = () => { try { return R().songLanes(tramos(), true).lanes; } catch { return []; } }, huella = (l) => l.id + ':' + l.hits.map((h) => [h.take.id, h.from.toFixed(2), h.dur.toFixed(2)]).join(',');
export const cabina = K.estado;
export function leer() {
  if (cabina() === 'lista') return K.leer();
  const filas = G().bars(), usados = {}, partes = P().parts().map((p) => {
    const f = filas.filter((b) => b.keys.includes(p.key)), n = (usados[p.label] = (usados[p.label] || 0) + 1);
    return { key: p.key, section: f[0]?.section || p.key.split('__')[0], nombre: n > 1 ? `${p.label} (${n})` : p.label, compases: p.bars, acordes: Array.from({ length: p.bars }, (_, i) => (f.find((b) => b.bar === i)?.chords || []).map((c) => ({ ...c }))), notas: P().getNotes(p.key).filter((x) => x.bar < p.bars).map((x) => ({ ...x })) };
  }), en = ingles(), cinta = pistas(), id = [...new Set([...R().lanesOfSong()])];
  const canal = (k, nombre) => { const s = R().getLaneStateExternal('', k), l = cinta.find((x) => x.id === k); return { id: k, nombre, volumen: Math.round((s.volume ?? .8) * 100), mudo: s.muted, grabado: !!l, medida: l ? medidas.get(huella(l)) : undefined }; };
  // La melodía guía lleva su silencio aparte (setGuide): solo se le lee y se le mueve el volumen.
  const guia = canal('guia', en ? 'Lyrics and melody' : 'Letra y melodía'); guia.mudo = !!R().guideMuted?.();
  const s = $('#styleSelect'), i = $('#instrumentSelect'), titulo = B().getTitle?.() || '';
  return { titulo, bpm: Math.round(tempo()), ...(Co()?.n() === 3 ? { compas: Co().ahora() } : {}), clave: $('#s936KeySelect')?.selectedOptions[0]?.text.replace(/^.*:\s*/, '') || 'C', estilo: s?.value || '', instrumento: i?.value || '', partes, canales: [canal('chart', en ? 'Chart chords' : 'Acordes del Chart'), guia, ...id.map((k) => canal(k, R().laneInfo(k).label))], estilos: lista('#styleSelect'), instrumentos: lista('#instrumentSelect').filter((o) => o[0] !== 'drums') };
}

/** Mide lo grabado que no se haya medido: nivel, pico, saturación y zumbido. Cede el paso entre canal y canal. */
let cuentas = null; const traeCuentas = () => cuentas || (cuentas = W.PrepararCuentas ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/preparar-cuentas.js?v=1'; s.onload = ok; s.onerror = () => { cuentas = null; no(new Error('red')); }; document.head.append(s); }));
export async function medir() {
  if (cabina()) return; const faltan = pistas().filter((l) => !medidas.has(huella(l))).slice(0, 12); if (!faltan.length) return; await traeCuentas(); const K = W.PrepararCuentas;
  for (const l of faltan) { try {
    let suma = 0, n = 0, pico = 0, cortes = 0, zumbido = false, queda = 24; for (const h of l.hits) {
      if (queda < .5) break; const b = await R().getTakeBuffer(h.take); if (!b) continue; const r = b.sampleRate, a = Math.round(h.from * r), z = Math.min(b.length, a + Math.round(Math.min(h.dur, queda) * r)); if (z - a < r * .2) continue; queda -= (z - a) / r;
      const ch = Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, c) => b.getChannelData(c).subarray(a, z)); for (const x of ch) for (let i = 0; i < x.length; i += 240) { let s = 0; const e = Math.min(x.length, i + 240); for (let j = i; j < e; j++) { const v = Math.abs(x[j]); if (v > pico) pico = v; s += v * v; } if (s / (e - i) > 1e-7) { suma += s; n += e - i; } }
      cortes += K.clipped(ch, r).length; await new Promise((ok) => setTimeout(ok)); if (!zumbido) zumbido = !!K.hum(ch, r); await new Promise((ok) => setTimeout(ok));
    } if (n) medidas.set(huella(l), { nivel: Math.round(10 * Math.log10(suma / n)), pico: +(20 * Math.log10(pico || 1e-6)).toFixed(1), cortes, zumbido });
  } catch { /* esa toma no se pudo abrir: queda sin medir y así se le dice a la IA */ } }
}

// ── Hacer y deshacer ── Cada cambio devuelve cómo volver atrás. Solo deshace si lo que hay sigue siendo lo suyo: lo que la persona tocó después se respeta.
const guardado = (section) => JSON.stringify(STORES.map((k) => { try { return (JSON.parse(localStorage.getItem(k) || '{}') || {})[section]; } catch { return null; } })), primero = (c) => { const x = G().bars().find((b) => b.section === c.section && b.bar === c.compas - 1)?.chords[0]; return x?.beat === 0 ? x.name : ''; };
const nota = (key, antes, cambia) => { const l = P().getNotes(key).slice(), i = l.findIndex(antes); if (i < 0) return false; l[i] = { ...l[i], ...cambia }; P().setNotes(key, l); redibuja(); return l[i]; };
const volumen = (id, v) => { const e = $(`.s936tr-vol[data-vol="${CSS.escape(id)}"]`); if (e) { e.value = v / 100; e.dispatchEvent(new Event('input', { bubbles: true })); } else R().setLaneVolume('', id, v / 100); }, volumenDe = (id) => Math.round((R().getLaneStateExternal('', id).volume ?? .8) * 100);
const COL = ':is(.s936tr-lane-col,.s936-lane-col,.s936pg-lane-col)', mudoDe = (id) => (id === 'guia' ? !!R().guideMuted?.() : R().getLaneStateExternal('', id).muted), bocina = (id) => $(`.s936tr-vol[data-vol="${CSS.escape(id)}"]`)?.closest(COL)?.querySelector('.s936tr-lanebtn-lg');
const calla_ = (id, si) => { if (mudoDe(id) === si) return; const b = bocina(id); if (b) b.click(); else R().setLaneMute('', id, si); };
export function ya(c) {
  if (c.cab) return K.ya(c);
  if (c.accion === 'acorde') return acorde(primero(c))?.nombre === c.valor; if (c.accion === 'nota' || c.accion === 'silaba') { const n = P().getNotes(c.key).find((x) => x.bar === c.donde.bar && Math.abs(x.beat - c.donde.beat) < .01); return !!n && (c.accion === 'nota' ? n.midi === altura(c.valor) : (n.syllable || '') === c.valor); }
  if (c.accion === 'velocidad') return Math.abs(tempo() - c.valor) < .5; if (c.accion === 'clave') { const s = $('#s936KeySelect'); return s.selectedIndex === indice(c.valor); } if (c.accion === 'volumen') return volumenDe(c.parte) === c.valor; if (c.accion === 'silencio') return mudoDe(c.parte) === (c.valor === 'si'); if (c.accion === 'estilo') return $('#styleSelect').value === c.valor; return $('#instrumentSelect').value === c.valor;
}
const indice = (k) => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[k[0]] + (k[1] === '#' ? 1 : k[1] === 'b' ? 11 : 0)) % 12;
/** Pone dónde está cada nota: así la encuentra aunque la lista cambie de orden. */
export const ubica = (plan) => plan.map((c) => (c.cab ? c : c.accion === 'nota' || c.accion === 'silaba' ? (() => { const n = P().getNotes(c.key)[c.nota - 1]; return { ...c, donde: { bar: n.bar, beat: n.beat, midi: n.midi, duration: n.duration } }; })() : c));
/** Devuelve cómo deshacerlo (o una promesa de eso, en la cabina). */
export function hacer(c) {
  if (c.cab) return K.hacer(c);
  if (ya(c)) return () => true; const aqui = (n) => n.bar === c.donde.bar && Math.abs(n.beat - c.donde.beat) < .01;
  if (c.accion === 'acorde') { const antes = G().set(c.section, c.compas - 1, 0, c.valor, null), puesto = guardado(c.section); redibuja(); return () => { if (!ya(c)) return false; if (guardado(c.section) === puesto) G().restore(antes); else G().set(c.section, c.compas - 1, 0, c.antes, null); redibuja(); return true; }; }
  if (c.accion === 'nota') { const m = altura(c.valor); if (!nota(c.key, aqui, { midi: m })) throw new Error('nota'); return () => !!nota(c.key, (n) => aqui(n) && n.midi === m, { midi: c.antes }); }
  if (c.accion === 'silaba') { if (!nota(c.key, aqui, { syllable: c.valor })) throw new Error('nota'); return () => !!nota(c.key, (n) => aqui(n) && n.syllable === c.valor, { syllable: c.antes }); }
  const de = { velocidad: tempo, clave: () => $('#s936KeySelect').selectedIndex, volumen: () => volumenDe(c.parte), silencio: () => mudoDe(c.parte), estilo: () => $('#styleSelect').value, instrumento: () => $('#instrumentSelect').value }[c.accion](), pon = { velocidad: (v) => B().setBPM(Co() ? Co().real(v) : v), clave: (v) => { W.Studio936Tono.change(v); setTimeout(() => W.Studio936Tono.close?.()); }, volumen: (v) => volumen(c.parte, v), silencio: (v) => calla_(c.parte, v), estilo: (v) => B().setStyle(v), instrumento: (v) => B().setInstrument(v) }[c.accion];
  pon(c.accion === 'clave' ? indice(c.valor) : c.accion === 'silencio' ? c.valor === 'si' : c.valor); if (!ya(c)) throw new Error(c.accion); return () => { if (!ya(c)) return false; pon(de); return true; };
}

// ── Dónde está cada cosa ── Cada lugar es una función que devuelve su rectángulo en la pantalla, o null si no se ve.
const BOTON = { componer: '#composeToggleBtn', estudio: '#studioToggleBtn', practicar: '#tableroBtn', inicio: '#s936ToStart', tocar: '#playBtn', grabar: '#mainRecBtn', consola: '#supraconsoleBtn', piano: '#pianoZoomBtn', libreria: '#libraryBtn', velocidad: '#bpmSlider', metronomo: '#metroBtn', clave: '.es-sel.is-clave', estilo: '.es-sel.is-estilo', instrumento: '.es-sel.is-instrumento', agregar_parte: '.s936sc-add', figuras: '.s936pg-figbtn', deshacer_nota: '[aria-label="Deshacer la última nota"]', exportar: '.s936-ch-export', orquesta: ':is(.s936tr-lane-col,.s936-lane-col,.s936pg-lane-col) [aria-label^="Orquesta"]', sugeridos: ':is(.s936tr-lane-col,.s936-lane-col,.s936pg-lane-col) [aria-label^="Acordes sugeridos"]', cantar_melodia: ':is(.s936tr-lane-col,.s936-lane-col,.s936pg-lane-col) [aria-label^="Cantarla"]', agregar_canal: '.s936tr-laneaddbtn', ayuda: '#helpBtn' };
const ve = (e) => !!e && e.checkVisibility() && e.getBoundingClientRect().width > 0, uno = (s) => [...document.querySelectorAll(s)].find(ve) || null, caja = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
export const boton = (id) => ({ el: () => (K.BOTON[id] ? K.BOTON[id]() : uno(BOTON[id])) });
const lienzo = (c) => [...document.querySelectorAll('canvas.s936pg-canvas')].find((k) => ve(k) && k._place?.key === c.key && c.donde.bar >= k._place.from && c.donde.bar < k._place.from + k._place.bars), enNota = (c, midi) => ({ el: () => lienzo(c), rect: () => { const k = lienzo(c), s = k && P().spot(k, c.key, c.donde.bar, c.donde.beat, midi); if (!s) return null; const r = caja(k), e = r.w / k.offsetWidth || 1; return { x: r.x + s.x * e - 19, y: r.y + s.y * e - 15, w: 38, h: 30 }; } });
export function lugar(c) {
  if (c.cab) return K.lugar(c);
  if (c.accion === 'acorde') return { el: () => uno(`[data-guide="${CSS.escape(c.section + '/' + (c.compas - 1))}"]`) }; if (c.accion === 'nota') return enNota(c, c.donde.midi); if (c.accion === 'silaba') return enNota(c, c.donde.midi);
  if (c.accion === 'volumen') return { el: () => uno(`.s936tr-vol[data-vol="${CSS.escape(c.parte)}"]`) }; if (c.accion === 'silencio') return { el: () => bocina(c.parte) }; return boton(c.accion);
}
export const donde = (l) => { if (l.rect) return l.rect(); const e = l.el(); return ve(e) ? caja(e) : null; };
/** Corre la vista hasta que el lugar quede al centro. Solo mueve lo que ya se corre: nunca la página. */
export function acerca(l) {
  const e = l.el(), r = donde(l); if (!e || !r) return; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p), q = p.getBoundingClientRect(), x = /auto|scroll/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 2, y = /auto|scroll/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 2; if (!x && !y) continue; const c = donde(l); if (!c) return;
    if (x && (c.x < q.left + 260 && c.x + c.w > q.left && p.scrollLeft > 0 || c.x < q.left || c.x + c.w > q.right - 40 || c.x + c.w > innerWidth - 40)) p.scrollLeft += c.x + c.w / 2 - (q.left + q.width * .55); if (y && (c.y < q.top || c.y + c.h > Math.min(q.bottom, innerHeight))) p.scrollTop += c.y + c.h / 2 - (q.top + q.height / 2); }
}
/** Los cambios de la canción se ven en los canales: si está practicando o en la cabina, se vuelve a ellos. cab: son de la cabina. */
export async function alosCanales(cab) { if (cab) return; if (cabina()) { K.BOTON.volver()?.click(); await new Promise((ok) => setTimeout(ok, 400)); } const Q = W.Studio936Practica; if (Q?.isOpen?.()) { Q.close(); await new Promise((ok) => setTimeout(ok, 700)); } }

// ── La guía ── Convierte un cambio en pasos que hace la persona. listo: se cumplió; sin listo, basta con tocarlo.
const CAL = { '': 'Mayor', m: 'Menor', 7: '7', m7: 'm7', maj7: 'Maj7', m7b5: 'm7♭5', dim: 'Dim', dim7: 'Dim7', aug: 'Aug', sus4: 'Sus4', sus2: 'Sus2', 9: '9', m9: 'm9', 11: '11', 13: '13', add9: 'add9', 6: '6' }, FIG = { 4: 'Redonda', 3: 'Blanca con puntillo', 2: 'Blanca', 1.5: 'Negra con puntillo', 1: 'Negra', .5: 'Corchea', .25: 'Semicorchea' };
// La pantalla de acordes (acordes/): cada botón lleva su nombre en data-guia.
const pop = (n) => ({ el: () => uno(`.s936ac [data-guia="${n}"]`) }), abierto = () => ve($('.s936ac')), SIGNO = { '#': ['#', '♯ Sostenido'], b: ['b', '♭ Bemol'] };
export function pasosDe(c, t) {
  if (c.cab) return K.pasosDe(c, t);
  const g = t.guia, listo = () => ya(c), fin = (l, x) => [{ ...l, n: x[0], d: x[1], listo }];
  if (c.accion === 'acorde') { const a = acorde(c.valor), era = acorde(c.antes)?.raiz || '', s = [{ ...lugar(c), n: g.celda(c)[0], d: g.celda(c)[1], listo: abierto }], p = (l, x) => s.push({ ...l, n: x[0], d: x[1], fuera: () => !abierto() }); if (!(a.calidad in CAL) || c.valor.includes('/')) { p({ el: () => uno('.s936ac') }, g.elige(c.valor)); s[1].listo = listo; return s; } p(pop('nota-' + a.raiz[0]), g.raiz(a.raiz[0])); if (a.raiz[1] || era[1]) { const [i, x] = SIGNO[a.raiz[1]] || ['natural', '♮ Natural']; p(pop('alteracion-' + i), g.signo(x)); }; p(pop('calidad-' + (a.calidad || 'mayor')), g.calidad(CAL[a.calidad])); p(pop('aplicar'), g.aplicar); s.at(-1).listo = listo; return s; }
  if (c.accion === 'nota') { const f = FIG[c.donde.duration], s = f ? [{ el: () => uno(`.s936pg-figbtn[aria-label="${f}"]`), n: g.figura(f)[0], d: g.figura(f)[1] }] : []; return [...s, ...fin(enNota(c, altura(c.valor)), g.pon(c))]; }
  if (c.accion === 'velocidad') return [{ ...lugar(c), n: g.velocidad(c)[0], d: g.velocidad(c)[1], listo: () => Math.abs(B().getBpm() - c.valor) <= 2 }]; if (c.accion === 'volumen') return [{ ...lugar(c), n: g.volumen(c)[0], d: g.volumen(c)[1], listo: () => Math.abs(volumenDe(c.parte) - c.valor) <= 3 }]; return fin(lugar(c), g[c.accion](c));
}
export const entrar = () => W.Studio936Library?.open?.(), abreGuia = (t) => W.Studio936Guia?.open(t);
export const prepara = (c) => (c.cab ? K.prepara(c) : undefined), retrato = K.retrato, comparar = K.comparar, medible = K.medible, tocaCabina = K.toca, suena = () => K.suena() || !!B()?.isMainPlaying?.();
/** Lo que dijo la persona, en texto. */
export async function entender(audio) { const d = await W.Studio936IA.lyrics(audio, ingles() ? 'en' : 'es', 'charla'); return d.words.map((w) => w[0]).join(' ').trim(); }
export const oyeListo = async () => { const s = await W.Studio936IA.state(); return s.ready && s.tasks.includes('letra') && s.tasks.includes('caliope') ? '' : s; };
export async function preguntar(prompt) { const I = W.Studio936IA, s = await I.state(); if (!(s.ready && s.tasks.includes('caliope'))) throw { code: s.reason === 'red' ? 'red' : s.reason === 'sin_sesion' || s.reason === 'sin_plan' ? s.reason : 'sin_clave', owner: !!s.owner, says: s.reason === 'red' ? 'red' : '' }; return I.ask('caliope', prompt); }
