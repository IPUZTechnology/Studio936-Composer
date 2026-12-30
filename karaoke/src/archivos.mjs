// Qué trae cada archivo: qué instrumento es, el nombre de la canción, el tono y la velocidad. Y abrir un .zip.
// rol: [nombre, dibujo del estudio, cómo lo llaman Moises y los demás]. El orden importa: primero lo más preciso.
export const ROLES = {
  musica: ['La música', 'teclado', /no[\s_-]?vocals?|instrumental|accompaniment|minus[\s_-]?one|sin[\s_-]?voz|pista[\s_-]?karaoke/],
  coros: ['Coros', 'voz', /back(ing|ground)?[\s_-]?(vocals?|vox)|\bcoros\b|choir|harmon(y|ies)/],
  voz: ['Voz', 'voz', /(lead[\s_-]?)?(vocals?|vox)\b|\bvoz\b|\bvoice\b|\bvoces\b/],
  lider: ['Guitarra líder', 'guitarra', /(lead|solo)[\s_-]?(electric[\s_-]?)?guitars?|guitarra[\s_-]?(l[ií]der|solista)/],
  ritmica: ['Guitarra rítmica', 'guitarra', /rhythm[\s_-]?(electric[\s_-]?)?guitars?|guitarra[\s_-]?r[ií]tmica/],
  acustica: ['Guitarra acústica', 'acustica', /acoustic([\s_-]?guitars?)?|guitarra[\s_-]?ac[uú]stica/],
  electrica: ['Guitarra eléctrica', 'guitarra', /electric[\s_-]?guitars?|guitarra[\s_-]?el[eé]ctrica/],
  guitarra: ['Guitarra', 'guitarra', /guitars?\b|guitarras?\b/],
  bajo: ['Bajo', 'bajo', /\bbass\b|\bbajo\b|contrabajo/],
  bateria: ['Batería', 'bateria', /\bdrums?\b|bater[ií]a|percussion|percusi[oó]n|\bkick\b|\bsnare\b|\btoms?\b|hi[\s_-]?hat|cymbals?/],
  piano: ['Piano', 'piano', /\bpiano\b/],
  teclas: ['Teclas y Rhodes', 'teclado', /rhodes|\bkeys\b|keyboards?|tecla(s|do)\b|\borgan\b|[oó]rgano|synth|sinte/],
  metales: ['Trompetas y metales', 'trompeta', /\bbrass\b|trumpets?|trompetas?|\bmetales\b|trombon/],
  vientos: ['Vientos', 'saxo', /\bwinds?\b|\bsax|flutes?|flauta|\bvientos\b/],
  chelo: ['Chelo', 'cello', /\bcello|\bchelo/],
  violin: ['Violín', 'violin', /viol[ií]n/],
  cuerdas: ['Cuerdas', 'cuerdas', /\bstrings?\b|\bcuerdas\b/],
  otros: ['Lo demás', 'pads', /\bothers?\b|\botros?\b|\bresto\b/],
  mezcla: ['La canción', 'teclado', null],
};
const spaced = (name) => name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/_/g, ' ');
// El nombre de la canción va primero y el instrumento después: manda lo que esté más a la derecha.
export function roleOf(name) { const s = spaced(name).toLowerCase(); let best = null; for (const [id, r] of Object.entries(ROLES)) { if (!r[2]) continue; const all = [...s.matchAll(new RegExp(r[2].source, 'g'))], m = all[all.length - 1]; if (m && (!best || m.index + m[0].length > best.end || (m.index + m[0].length === best.end && m[0].length > best.size))) best = { id, end: m.index + m[0].length, size: m[0].length }; } return best ? best.id : 'mezcla'; }
export function infoOf(name) {
  const s = spaced(name), bpm = /(\d{2,3})\s?bpm/i.exec(s), key = /\b([A-G])\s?(#|♯|b(?![a-z])|♭|sharp|flat)?[\s-]?(major|minor)\b/i.exec(s), cuts = [bpm && bpm.index, key && key.index].filter((x) => x !== null && x !== undefined); let t = cuts.length ? s.slice(0, Math.min(...cuts)) : s;
  const role = roleOf(name); if (role !== 'mezcla') { const all = [...t.toLowerCase().matchAll(new RegExp(ROLES[role][2].source, 'g'))], m = all[all.length - 1]; if (m && m.index > 0) t = t.slice(0, m.index); }
  return { title: t.replace(/^\d+\s*[-.]\s*/, '').replace(/[\s_([-]+$/, '').replace(/\s+/g, ' ').trim(), bpm: bpm ? Number(bpm[1]) : null, key: key ? { pc: { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[key[1].toUpperCase()] + (/^(#|♯|sharp)$/i.test(key[2] || '') ? 1 : key[2] ? -1 : 0) + 12, minor: /minor/i.test(key[3]) } : null };
}
const NOTES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
export const keyName = (k, tone) => (k ? NOTES[(((k.pc + tone) % 12) + 12) % 12] + (k.minor ? ' menor' : ' mayor') : '');
// Varios canales y además la canción completa: la completa sobra, o sirve para sacar lo que falta.
export function plan(roles) { if (roles.length < 2) return { use: roles.map((_, i) => i), rest: -1 }; const mix = roles.indexOf('mezcla'), use = roles.map((_, i) => i).filter((i) => roles[i] !== 'mezcla'); if (mix < 0 || !use.length) return { use: use.length ? use : [mix], rest: -1 }; return { use, rest: roles.some((r) => r === 'otros' || r === 'musica') ? -1 : mix }; }

// Lo que el MP3 trae escrito adentro (ID3): nombre, artista y portada. Nunca falla: si no hay nada, vuelve vacío.
export async function tags(blob) {
  const out = {}; try {
    const h = new Uint8Array(await blob.slice(0, 10).arrayBuffer()), ver = h[3], safe = (b, i) => (b[i] & 127) << 21 | (b[i + 1] & 127) << 14 | (b[i + 2] & 127) << 7 | (b[i + 3] & 127); if (String.fromCharCode(h[0], h[1], h[2]) !== 'ID3' || ver < 3 || ver > 4) return out;
    const b = new Uint8Array(await blob.slice(10, 10 + Math.min(safe(h, 6), 12e6)).arrayBuffer()), v = new DataView(b.buffer), text = (enc, a) => new TextDecoder(['iso-8859-1', 'utf-16', 'utf-16be', 'utf-8'][enc] || 'utf-8').decode(a).split('\0')[0].trim(); let p = h[5] & 64 ? (ver === 4 ? safe(b, 0) : v.getUint32(0) + 4) : 0;
    while (p + 10 < b.length && b[p]) {
      const id = String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]), size = ver === 4 ? safe(b, p + 4) : v.getUint32(p + 4), d = b.subarray(p + 10, p + 10 + size); if (!size || p + 10 + size > b.length) break; p += 10 + size;
      if (id === 'TIT2') out.title = text(d[0], d.subarray(1)); if (id === 'TPE1') out.artist = text(d[0], d.subarray(1));
      if (id === 'APIC' && !out.cover) { let i = 1; while (d[i]) i++; const mime = new TextDecoder().decode(d.subarray(1, i)); i += 2; if (d[0] === 1 || d[0] === 2) { while (i < d.length && (d[i] || d[i + 1])) i += 2; i += 2; } else { while (d[i]) i++; i++; } if (d.length - i > 100) out.cover = new Blob([d.slice(i)], { type: /\//.test(mime) ? mime : 'image/jpeg' }); }
    }
  } catch (_) {} return out;
}
export const isAudio = (name) => /\.(mp3|wav|m4a|aac|aiff?|og[ga]|opus|flac|mp4|m4v|mov|web[ma]|mkv|3gp|avi|caf|amr|wma)$/i.test(name) && !/(^|\/)(\._|__MACOSX)/.test(name);
export async function unzip(blob) {
  const b = new Uint8Array(await blob.arrayBuffer()), v = new DataView(b.buffer), out = []; let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  let p = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); if (p === 0xffffffff || n > 200) throw new Error('zip');
  for (; n > 0; n--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('zip'); const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!isAudio(name)) continue; const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.subarray(s, s + size); if (how !== 0 && how !== 8) throw new Error('zip');
    const data = how ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : new Blob([raw]); out.push(new File([data], name.split('/').pop()));
  }
  return out;
}
