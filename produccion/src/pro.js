// El motor profesional, por nuestro servidor (/api/motor): la clave del proveedor nunca pasa por aquí.
// Primero una muestra gratis de 30 segundos. La completa cuesta, y solo se pide con un clic aparte.
const API = 'https://studio936-escenario-api.ripuz.workers.dev/api/motor', TOP = 95 * 1024 * 1024, EVERY = 4000, TRIES = 90;
// phase: '' | 'mira' | 'arma' | 'sube' | 'espera' | 'completa'. ready: si el dueño ya lo conectó. pay: si esta persona puede pedir la completa.
export const state = { phase: '', ready: null, pay: false, why: '', part: 0 };
const put = (o, tell) => { Object.assign(state, o); tell(); }, nap = (t) => new Promise((r) => setTimeout(r, t));
async function call(way, path, as) { let r; try { r = await fetch(API + path, { method: way, credentials: 'include', signal: AbortSignal.timeout(120000) }); } catch (_) { throw { code: 'red' }; } if (!r.ok) { let d = {}; try { d = await r.json(); } catch (_) {} throw { code: d.error || 'interno' }; } return as === 'audio' ? r.arrayBuffer() : r.json(); }
const send = (path, blob, part) => new Promise((ok, no) => { const q = new XMLHttpRequest(); q.open('POST', API + path); q.withCredentials = true; q.setRequestHeader('Content-Type', 'audio/wav'); q.upload.onprogress = (e) => e.lengthComputable && part(e.loaded / e.total); q.onerror = () => no({ code: 'red' }); q.onload = () => { let d = {}; try { d = JSON.parse(q.responseText); } catch (_) {} q.status === 200 ? ok(d) : no({ code: d.error || 'interno' }); }; q.send(blob); });

export async function look(tell) {
  if (state.phase) return; put({ phase: 'mira', why: '' }, tell); try { const d = await call('GET', ''); put({ phase: '', ready: !!d.ready, pay: !!d.pay, why: d.ready ? '' : 'sin_motor' }, tell); } catch (e) { put({ phase: '', ready: false, why: e.code === 'no_esta' ? 'sin_motor' : e.code }, tell); }
}
// El género del proveedor más cercano al de la canción.
export const styleOf = (s) => { s = String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const l = [['METAL', /metal/], ['HIPHOP_GRIME', /hip.?hop|rap|trap|regg?a?eton|urban|dembow/], ['REGGAE_DUB', /reggae|dub|ska/], ['ELECTRONIC', /electr|house|techno|dance|edm/], ['ORCHESTRAL', /orques|clasic|sinfon/], ['ROCK_INDIE', /rock|indie|punk/], ['ACOUSTIC', /acust|balada|bolero|folk|bambuco|pasillo|trova|vals/], ['POP', /pop|salsa|cumbia|norten|despecho|corrido|ranchera|merengue|vallenato|bachata|tumbado|tropical/]].find((x) => x[1].test(s)); return l ? l[0] : 'OTHER'; };
const loudOf = (much) => (much < 34 ? 'LOW' : much < 75 ? 'MEDIUM' : 'HIGH');
export async function sample(wav, { at, style, much }, tell) {
  if (state.phase) return null; put({ phase: 'arma', why: '', part: 0 }, tell);
  try {
    const blob = await wav(); if (blob.size > TOP) throw { code: 'muy_grande' }; put({ phase: 'sube' }, tell); const { id } = await send(`/muestra?inicio=${at.toFixed(2)}&estilo=${styleOf(style)}&fuerza=${loudOf(much)}`, blob, (p) => put({ part: p }, tell)); put({ phase: 'espera' }, tell);
    for (let i = 0; i < TRIES; i++) { await nap(i ? EVERY : 1500); const d = await call('GET', '/' + id); if (d.state === 'mal') throw { code: 'motor' }; if (d.state === 'lista') { const audio = await call('GET', '/' + id + '/muestra', 'audio'); put({ phase: '' }, tell); return { id, at: d.at, audio }; } } throw { code: 'demora' };
  } catch (e) { put({ phase: '', why: e.code || 'interno' }, tell); return null; }
}
export async function whole(id, tell) {
  if (state.phase) return null; put({ phase: 'completa', why: '' }, tell);
  try { for (let i = 0; i < TRIES; i++) { const d = await call('POST', '/' + id + '/completa'); if (d.state === 'lista') { const a = await call('GET', '/' + id + '/completa', 'audio'); put({ phase: '' }, tell); return a; } await nap(EVERY); } throw { code: 'demora' }; } catch (e) { put({ phase: '', why: e.code || 'interno' }, tell); return null; }
}
export const WHY = {
  sin_sesion: 'Entra a tu cuenta para usar el motor profesional.', sin_motor: 'El motor profesional todavía no está conectado. Mientras tanto, el de Studio 9:36 deja tu canción lista.', red: 'No hay conexión con el motor profesional. Revisa el internet y prueba otra vez.', muy_grande: 'La canción es muy larga para el motor profesional.', limite: 'Ya usaste las muestras de hoy. Mañana puedes pedir más.', tope: 'Se llegó al tope de másteres profesionales de este mes.',
  cobros: 'Oír la muestra es gratis. Comprar la versión completa se abre cuando el estudio active los cobros.', saldo: 'El motor profesional se quedó sin saldo. Avísale al dueño del estudio.', motor: 'El motor profesional no pudo con esta mezcla. No se cobró nada.', demora: 'El motor profesional se está demorando mucho. Prueba más tarde.', cambio: 'Cambiaste la canción mientras se hacía la muestra. Pide otra.', mala: 'Llegó un archivo que no se puede oír. Prueba otra vez.', interno: 'Algo falló. Prueba otra vez.'
};
