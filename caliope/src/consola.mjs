// Las manos de Calíope en la cabina de verdad (produccion/): leer la mezcla, hallar cada control, moverlo a la vista y devolverlo.
import { ARREGLO, DE_BANDA, DEL_MASTER } from './cabina.mjs';
import { family } from '../../produccion/src/mezcla.mjs';
import { needs } from '../../produccion/src/preparar.mjs';
const A = () => window.Studio936ProduccionApp, M = () => A().motor, E = () => A().E, $ = (s) => document.querySelector('.pd ' + s), ve = (e) => !!e && e.checkVisibility() && e.getBoundingClientRect().width > 0, hay = (s) => [...document.querySelectorAll('.pd ' + s)].find(ve) || null, dice = (s, x) => [...document.querySelectorAll('.pd ' + s)].find((e) => ve(e) && e.textContent.trim() === x) || null, espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const TONOS = ['Graves', 'Cuerpo', 'Medios', 'Presencia', 'Agudos'], PERILLA = { ruido: 'Ruido', zumbido: 'Zumbido', respiros: 'Respiraciones', eses: 'Eses', tiempo: 'A tiempo' }, CLAVES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'], LUGAR = { cabina: 'Cabina', sala: 'Sala', teatro: 'Teatro', iglesia: 'Iglesia' }, ACABADO = { natural: 'Natural', calido: 'Cálido', brillo: 'Brillante', fuerza: 'Con fuerza' }, LLEVA = ['volumen', 'lado', 'distancia', 'tono', 'parejo'];
/** '' si el Estudio está cerrado, 'espera' si no hay una canción abierta en la cabina, 'lista' si ya se puede mezclar. */
export const estado = () => (!A() || !document.querySelector('.pd') ? '' : M().view === 'cabina' && M().phase === 'lista' ? 'lista' : 'espera');

// Los canales, en el mismo orden de la consola: así se halla cada uno aunque dos se llamen igual.
const banda = () => { const gone = new Set(Object.values(M().st.joins || {}).flat()); return [...M().song.tracks].sort((a, b) => !!b.lane - !!a.lane).filter((t) => !gone.has(t.id)); };
export function leer() {
  const m = M(), e = E(), s = m.song, veces = {}, i = s.ids.indexOf(m.piece), NOMBRE = Object.fromEntries(Object.entries(ARREGLO).map((x) => x.reverse()));
  const canales = banda().map((t) => {
    const n0 = veces[t.name] = (veces[t.name] || 0) + 1;
    const k = e.at(t.id), f = t.found && !t.found.bad ? t.found : null, clase = family(t.sound, t.id), voz = clase === 'voz', fix = m.st.fix[t.id]?.on ? m.st.fix[t.id] : {}, n = f ? needs(f) : {};
    const puede = !t.lane || !f ? [] : [f.noise != null && 'ruido', f.hum && 'zumbido', voz && 'respiros', voz && 'eses', voz && 'afinar', f.late?.length && 'tiempo'].filter(Boolean), corte = f?.clip?.length ? [...new Set(f.clip.map((c) => s.spans.find((p) => c.a >= p.at && c.a < p.at + p.dur)?.label).filter(Boolean))].slice(0, 2).join(' y ') || 'la grabación' : '';
    return { id: t.id, nombre: t.name + (n0 > 1 ? ` (${n0})` : ''), clase, grabado: !!t.lane, oyendo: !!t.lane && !t.found, nivel: t.lane && Number.isFinite(t.lufs) ? Math.round(t.lufs) : null, volumen: Math.round(k.vol), mudo: !!k.mute, lado: Math.round(k.p * 100), distancia: Math.round(k.d * 100), tono: k.eq.map(Math.round), parejo: Math.round(k.force), puede, pide: Object.keys(n).map((x) => NOMBRE[x]), arreglo: Object.fromEntries(Object.entries(ARREGLO).map(([x, y]) => [x, Math.round(fix[y] || 0)])),
      ...(t.guest ? { invitado: true, inst: toco(t), toca: t.plays?.force || 'partes' } : {}), entra: e.soundsIn(t.id), hallado: f ? { ruido: !!n.noise, zumbido: !!n.hum, respiros: n.air ? f.breaths.length : 0, desafina: n.tune ? f.off.length : 0, eses: !!n.ess, tarde: !!n.time, cortes: corte } : {} };
  });
  return { cabina: true, titulo: m.reel?.title || s.title || '', bpm: Math.round(window.Studio936Compas?.vista(s.bpm) ?? s.bpm), clave: s.key ? CLAVES[s.key.root % 12] + (s.key.minor ? ' menor' : ' mayor') : '', paso: m.step, pieza: m.piece || '', parte: i >= 0 ? s.spans[i].label : '', partes: s.spans.map((p) => p.label), lugar: m.st.place, espacio: m.st.open, acabado: m.st.style, fuerza: Math.round(m.st.much), canales, banda: bandaDe(e) };
}
const rolDe = (id) => id.slice(6), toco = (t) => t.plays?.inst || E().roster().find((c) => c.on === t.id)?.inst || '';
function bandaDe(e) {
  const estilos = e.styles().map(([id, nombre]) => ({ id, nombre, musicos: e.roster(id).map((c) => ({ rol: c.role, nombre: c.name, inst: c.inst })) })), ocupado = Object.fromEntries(e.roster().filter((c) => c.taken).map((c) => [c.role, c.taken]));
  return { estilo: e.bandStyle(), estilos, ocupado, instrumentos: Object.fromEntries(['bajo', 'acomp', 'adorno', 'colchon'].map((r) => [r, e.choices(r)])) };
}
// Los invitados: cada cosa se hace aprendiendo otra vez la canción, así que tarda un poco y necesita la canción abierta en el DAW.
const invitado = (c) => E().track(c.parte);
const esBanda = (c) => DE_BANDA.includes(c.accion), valeBanda = (c) => { const t = c.parte && invitado(c); return { estilo: () => E().bandStyle(), invitar: () => (t ? c.valor : null), despedir: () => (t ? '' : 'si'), toca: () => t?.plays?.force, instrumento: () => t && toco(t), entra: () => (t ? String(E().soundsIn(c.parte)) : '') }[c.accion](); };
const hechaBanda = (c) => valeBanda(c) === (c.accion === 'entra' ? String(c.en) : c.valor), foto = (id) => JSON.stringify([invitado({ parte: id })?.plays, M().st.tracks[id]]);
async function hacerBanda(c) {
  const e = E(), id = c.parte, quieto = async () => { for (let i = 0; i < 600 && M().inviting; i++) await espera(200); }, enCasa = async () => { if (!await A().home()) throw new Error('daw'); await quieto(); }; await quieto();
  const vuelve = (f) => async () => { if (estado() !== 'lista') return false; await quieto(); return hechaBanda(c) ? f() : false; }, falla = () => { if (!hechaBanda(c)) throw new Error(c.accion); };
  if (c.accion === 'entra') { const de = e.soundsIn(id), st = M().st, antes = { tracks: st.tracks[id], parts: M().song.ids.map((p) => [p, st.parts[p]?.[id]]) }; e.onlyIn(id, c.en); falla(); return vuelve(async () => { e.onlyIn(id, de); const s = M().st, parts = { ...s.parts }; for (const [p, v] of antes.parts) { const o = { ...parts[p] }; if (v) o[id] = { ...o[id], mute: v.mute }; if (o[id] && o[id].mute === undefined) delete o[id].mute; if (o[id] && !Object.keys(o[id]).length) delete o[id]; if (Object.keys(o).length) parts[p] = o; } e.change({ tracks: { ...s.tracks, [id]: { ...s.tracks[id], mute: antes.tracks.mute } }, parts }); return true; }); }
  if (c.accion === 'despedir') { const ido = await e.dismiss(id); falla(); return vuelve(() => e.comeBack(ido)); }
  if (c.accion === 'estilo') { const de = e.bandStyle(), suyos = e.guests().map((t) => [t.id, t.plays?.inst]); if (suyos.length) await enCasa(); await e.setStyle(c.valor); falla(); return vuelve(async () => { if (e.guests().length && !await A().home()) return false; await e.setStyle(de); for (const [t, inst] of suyos) if (inst && e.track(t)) await e.replay(t, { inst }); return true; }); }
  await enCasa(); if (c.accion === 'invitar') { await e.invite(c.rol, c.valor ? { inst: c.valor } : {}); if (!invitado(c)) throw new Error('invitar'); const como = foto(id); return vuelve(async () => (foto(id) === como ? !!await e.dismiss(id) : false)); }
  const k = c.accion === 'toca' ? 'force' : 'inst', de = invitado(c).plays?.[k] || (k === 'force' ? 'partes' : ''); await e.replay(id, { [k]: c.valor }); falla(); return vuelve(async () => (await A().home()) && e.replay(id, { [k]: de }));
}

const canal = (c) => E().at(c.parte), vale = (c) => { const s = M().st; return { volumen: () => Math.round(canal(c).vol), silencio: () => (canal(c).mute ? 'si' : 'no'), lado: () => Math.round(canal(c).p * 100), distancia: () => Math.round(canal(c).d * 100), tono: () => Math.round(canal(c).eq[c.nota - 1]), parejo: () => Math.round(canal(c).force), espacio: () => (s.open ? 'si' : 'no'), lugar: () => s.place, acabado: () => s.style, fuerza: () => Math.round(s.much) }[c.accion]?.() ?? Math.round(s.fix[c.parte]?.on ? s.fix[c.parte][ARREGLO[c.accion]] || 0 : 0); };
const enSuParte = (c) => c.pieza === undefined || M().piece === c.pieza; export const ya = (c) => esBanda(c) ? estado() === 'lista' && hechaBanda(c) : estado() === 'lista' && enSuParte(c) && vale(c) === c.valor;
function pon(c, v) {
  const e = E(), id = c.parte, a = c.accion; if (a in ARREGLO) { const f = M().st.fix[id]; return e.setFix(id, f?.on ? { [ARREGLO[a]]: v } : { noise: 0, hum: 0, air: 0, ess: 0, tune: 0, time: 0, [ARREGLO[a]]: v }); }
  if (a === 'espacio') return e.change({ open: v === 'si' }); if (a === 'lugar') return e.change({ place: v }); if (a === 'acabado' || a === 'fuerza') { e.change(a === 'acabado' ? { style: v } : { much: v }); if (M().step === 'masterizar') e.make(); return; }
  e.move(id, a === 'volumen' ? { vol: v } : a === 'silencio' ? { mute: v === 'si' } : a === 'lado' ? { p: v / 100 } : a === 'distancia' ? { d: v / 100 } : a === 'parejo' ? { force: v } : { eq: canal(c).eq.map((o, i) => (i === c.nota - 1 ? v : o)) });
}
/** Abre la pantalla donde vive ese control: el paso, los músicos, la parte y el canal. No cambia nada de la mezcla. */
export async function prepara(c) {
  if (estado() !== 'lista') throw new Error('cabina'); const e = E(), paso = DEL_MASTER.includes(c.accion) ? 'masterizar' : 'mezclar'; if (M().step !== paso) { e.go(paso); await espera(350); } if (paso === 'masterizar') return;
  if (M().desk !== 'banda') { e.setDesk('banda'); await espera(150); } if (c.accion === 'estilo' || c.accion === 'invitar') { e.openInvite(true); return espera(200); } if (!enSuParte(c)) e.setPiece(c.pieza); if (c.parte && (M().sel !== c.parte || M().inv)) { e.pick(c.parte); await espera(120); }
}
/** Lo mueve despacio, como una mano, y devuelve cómo volver atrás. Solo vuelve si nadie lo tocó después. */
export async function hacer(c) {
  if (ya(c)) return async () => true; await prepara(c); if (esBanda(c)) return hacerBanda(c); const de = vale(c); E().mark(); E().done();
  if (LLEVA.includes(c.accion)) for (let i = 1; i < 12; i++) { pon(c, Math.round(de + (c.valor - de) * (1 - (1 - i / 12) ** 2))); await espera(36); }
  pon(c, c.valor); if (!ya(c)) throw new Error(c.accion); return async () => { if (estado() !== 'lista') return false; if (!enSuParte(c)) E().setPiece(c.pieza); if (!ya(c)) return false; E().mark(); E().done(); pon(c, de); return true; };
}

// ── Oír como estaba y como queda ── Con las grabaciones de verdad. Lo que se arregló se oye con «Original»: las dos versiones suenan a la vez.
const PARTE = ['tracks', 'parts', 'open', 'place'], saca = () => Object.fromEntries(PARTE.map((k) => [k, M().st[k]])), igual = (f) => PARTE.every((k) => M().st[k] === f[k]);
export const retrato = () => (estado() === 'lista' ? saca() : null);
/** pon('antes' | 'despues'): falso si la persona ya movió algo por su cuenta, y entonces no se toca nada. */
export function comparar(antes, plan) {
  const despues = saca(), limpio = plan.find((c) => c.accion in ARREGLO)?.parte; let va = despues;
  return (k) => { if (estado() !== 'lista' || !igual(va)) return false; va = k === 'antes' ? antes : despues; E().change({ ...va }); if (limpio) E().setRaw(k === 'antes' ? limpio : null); return true; };
}
export const suena = () => estado() && M().playing, toca = (si) => { if (estado() === 'lista' && M().playing !== si) E().toggle(); }, sigueTocando = () => toca(true), calla = () => { if (estado() && M()?.playing) E().halt(); };
export const medible = (plan) => plan.every((c) => c.cab && !DEL_MASTER.includes(c.accion) && !esBanda(c));

// ── Dónde está cada cosa ──
const tira = (c, s) => document.querySelectorAll('.pd .cb-strip:not(.is-free)')[banda().findIndex((t) => t.id === c.parte)]?.querySelector(s) || null, maquina = (n) => [...document.querySelectorAll('.pd .cb-unit')].find((u) => u.querySelector('strong')?.textContent === n), musico = (c) => document.querySelectorAll('.pd .cb-who:not(.is-seat)')[banda().map((t) => [t.id, E().at(t.id).d]).sort((a, b) => b[1] - a[1]).findIndex((x) => x[0] === c.parte)]; // los de atrás se dibujan primero
export const BOTON = { escuchar: () => hay('.cb-play .pd-b') || hay('.pd-dock .pd-b'), musicos: () => dice('.cb-views button', 'Músicos'), tomas: () => dice('.cb-views button', 'Tomas y cortes'), notas: () => dice('.cb-views button', 'Nota por nota'), deshacer: () => hay('[aria-label="Deshacer"]'), maquinas: () => hay('.cb-rack'), maestro: () => hay('.cb-way button:nth-child(2)'), entrega: () => hay('.cb-way button:nth-child(3)'), mis_canciones: () => dice('.cb-top .pd-b', 'Mis canciones'), volver: () => dice('.cb-top .pd-b', 'Volver al DAW'), invitar: () => hay('.is-seat.is-banda') || hay('.is-more') || hay('.is-crew') };
const FUERZA = { partes: 'Por partes', suave: 'Suave', normal: 'Normal', fuerte: 'Fuerte' };
export function lugar(c) {
  return { el: { estilo: () => hay('.is-style'), invitar: () => hay(`.is-crew [aria-label="Invitar ${c.silla}"]`) || hay('.is-crew .is-mates'), despedir: () => hay('.is-out .pd-b'), toca: () => dice('[aria-label="Fuerza"] button', FUERZA[c.valor]), instrumento: () => hay('.is-what'), entra: () => hay('.cb-parts'), volumen: () => tira(c, '.cb-fader'), silencio: () => tira(c, '.cb-ms button'), lado: () => musico(c)?.querySelector('.cb-pic'), distancia: () => musico(c)?.querySelector('.cb-pic'), tono: () => maquina('Tono')?.querySelector(`[aria-label="${TONOS[c.nota - 1]}"]`), parejo: () => maquina('Volumen parejo')?.querySelector('[role=slider]'), afinar: () => maquina('Afinador')?.querySelector('[role=slider]'), espacio: () => hay('.cb-key'), lugar: () => dice('.cb-place button', LUGAR[c.valor]), acabado: () => dice('[aria-label="Carácter"] button', ACABADO[c.valor]), fuerza: () => hay('input[aria-label="Cuánto"]') }[c.accion] || (() => maquina('Limpiador')?.querySelector(`[aria-label="${PERILLA[c.accion]}"]`)) };
}
// A dónde hay que llevar al músico: el punto del cuarto donde queda.
const destino = (c) => ({ lleva: true, antes: () => E().pick(c.parte), el: () => musico(c), rect: () => { const s = hay('.cb-glass')?.getBoundingClientRect(); if (!s) return null; const k = canal(c), p = c.accion === 'lado' ? c.valor / 100 : k.p, d = c.accion === 'distancia' ? c.valor / 100 : k.d; return { x: s.left + s.width * (.5 + p * .4) - 46, y: s.bottom - s.height * (.11 + d * .5) - 46, w: 92, h: 92 }; } });
/** El mismo cambio, hecho por la persona. */
export function pasosDe(c, t) {
  const g = t.guiaCabina, [n, d] = (g[c.accion] || g.arreglo)(c), cerca = { lado: 12, distancia: 12 }[c.accion] || 4, num = typeof c.valor === 'number', fin = { ...(c.accion === 'lado' || c.accion === 'distancia' ? destino(c) : lugar(c)), n, d, listo: () => enSuParte(c) && (num ? Math.abs(vale(c) - c.valor) <= cerca : ya(c)) }, s = [];
  if (esBanda(c)) return pasosBanda(c, g, s);
  if (DEL_MASTER.includes(c.accion)) s.push({ el: BOTON.maestro, n: g.maestro[0], d: g.maestro[1], listo: () => M().step === 'masterizar' }); else if (M().step !== 'mezclar') s.push({ el: () => hay('.cb-way button:nth-child(1)'), n: g.cabina[0], d: g.cabina[1], listo: () => M().step === 'mezclar' });
  if (c.parte && !['volumen', 'silencio', 'lado', 'distancia'].includes(c.accion)) s.push({ el: () => tira(c, '.cb-tag'), n: g.canal(c)[0], d: g.canal(c)[1], listo: () => M().sel === c.parte }); return [...s, fin];
}
function pasosBanda(c, g, s) {
  const paso = (el, [n, d], listo) => s.push({ el, n, d, listo }), toca = () => { paso(() => tira(c, '.cb-tag'), g.canal({ nombre: c.silla || c.nombre }), () => M().sel === c.parte && !M().inv); }, fin = () => paso(lugar(c).el, g[c.accion](c), () => (c.accion === 'invitar' ? !!invitado(c) : ya(c)));
  if (M().step !== 'mezclar') paso(() => hay('.cb-way button:nth-child(1)'), g.cabina, () => M().step === 'mezclar'); if (M().desk !== 'banda') paso(BOTON.musicos, g.musicos, () => M().desk === 'banda');
  if (c.accion === 'estilo' || c.accion === 'invitar') { paso(BOTON.invitar, g.invita, () => M().inv || ya(c)); fin(); if (c.valor && c.accion === 'invitar') { toca(); paso(() => hay('.is-what'), g.instrumento({ nuevo: c.nombre }), () => toco(invitado(c)) === c.valor); } return s; }
  if (c.accion === 'entra') { const ids = M().song.ids, hoy = E().soundsIn(c.parte); M().song.spans.forEach((x, i) => { if (hoy.includes(i) === c.en.includes(i)) return; paso(() => document.querySelectorAll('.pd .cb-parts button')[i], g.parte(x.label), () => M().piece === ids[i]); paso(() => tira(c, '.cb-ms button'), g.silencio({ ...c, valor: c.en.includes(i) ? 'no' : 'si' }), () => E().soundsIn(c.parte).includes(i) === c.en.includes(i)); }); return s; }
  toca(); fin(); return s;
}
