// El concierto: la pantalla gigante, las luces, el público y la letra. Lo usan la Librería y la página que abre un enlace (escenario/).
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { diseno, portada } from './portadas.mjs';
import { lineAt } from './letra.mjs';
import { Letrero, Sello } from '../../identidad/src/marca.jsx';

export const API = 'https://studio936-escenario-api.ripuz.workers.dev/api/escenario';
const WHY = { sin_sesion: 'Tu sesión se cerró. Entra otra vez a tu cuenta.', titulo: 'Ponle un nombre a la canción.', permiso: 'Falta confirmar que la canción es tuya o que tienes permiso.', video: 'Ese enlace no es de un video de YouTube.', canal: 'Ese enlace no es de un canal de YouTube. Es como youtube.com/@tunombre.', nombre: 'Escribe tu nombre de artista.', no_esta: 'Esta canción ya no está en el escenario.', muy_grande: 'El audio pesa demasiado. Prueba con una canción más corta.', archivo: 'Ese archivo no es un audio.', muchas: 'Llegaste al tope de canciones en tu escenario. Quita una para subir otra.', sin_espacio: 'Tu escenario se llenó. Quita una canción para subir otra.', lleno: 'El escenario está lleno por ahora.', red: 'No pude conectarme. Revisa tu internet.' };
export const says = (e) => WHY[e?.code] || e?.says || 'Algo falló. Prueba otra vez.';
// Un número al azar de este equipo, para que un aplauso cuente una sola vez. No dice quién es la persona.
export const device = () => { const K = 's936_escenario_equipo'; try { let d = localStorage.getItem(K); if (!d) localStorage.setItem(K, d = crypto.randomUUID()); return d; } catch (_) { return device.d ||= crypto.randomUUID(); } };
export async function call(way, path, data) {
  let r, d; try { r = await fetch(API + path + (path.includes('?') ? '&' : '?') + 'yo=' + device(), { method: way, credentials: 'include', signal: AbortSignal.timeout(30000), ...(data === undefined ? {} : data instanceof Blob ? { body: data } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }) }); d = await r.json(); } catch (_) { throw { code: 'red' }; }
  if (!r.ok) throw { code: d?.error }; return d;
}
export const linesOf = (words) => (words || []).map((l) => { const w = l.p.map(([t, a, b]) => ({ t, a, b })); return { words: w, a: w[0].a, b: w[w.length - 1].b, whole: !!l.w }; });

// Lo que suena en el escenario: una sola canción a la vez.
const S = { song: null, status: 'idle', why: '', audio: null, an: null, ctx: null, n: 0, subs: new Set(), heard: new Set(), quiet: () => {} };
const tell = (x) => { Object.assign(S, x); S.n++; S.subs.forEach((f) => f()); };
function engine() {
  if (S.audio) return S.audio; const a = S.audio = new Audio(); a.crossOrigin = 'use-credentials'; a.preload = 'auto';
  a.addEventListener('playing', () => tell({ status: 'playing' })); a.addEventListener('waiting', () => S.status === 'playing' && tell({ status: 'loading' })); a.addEventListener('pause', () => S.status !== 'error' && S.song && tell({ status: 'paused' })); a.addEventListener('ended', () => { a.currentTime = 0; tell({ status: 'paused' }); });
  a.addEventListener('error', () => S.song && a.getAttribute('src') && tell({ status: 'error', why: 'No pude tocar esta canción. Revisa tu internet y prueba otra vez.' }));
  a.addEventListener('timeupdate', () => { if (a.currentTime > 5 && S.song && !S.heard.has(S.song.id)) hear(S.song); });
  try { const C = window.AudioContext || window.webkitAudioContext; S.ctx = new C(); S.an = S.ctx.createAnalyser(); S.an.fftSize = 1024; S.an.smoothingTimeConstant = .6; S.ctx.createMediaElementSource(a).connect(S.an).connect(S.ctx.destination); } catch (_) {} return a;
}
const hear = (song) => { S.heard.add(song.id); if (!song.local) call('POST', '/' + song.id + '/oida', {}).catch(() => {}); };
export const show = {
  get song() { return S.song; }, get status() { return S.status; }, get why() { return S.why; }, onQuiet(f) { S.quiet = f; },
  is: (s) => !!S.song && !!s && S.song.id === s.id, at: () => (S.audio && S.song && !S.song.video ? S.audio.currentTime : 0), dur: () => (S.audio?.duration > 0 && Number.isFinite(S.audio.duration) ? S.audio.duration : S.song?.dur || 0),
  play(song) {
    if (show.is(song) && S.status !== 'error') { if (song.see === 'video') return show.stop(); if (S.status === 'playing' || S.status === 'loading') return S.audio.pause(); S.quiet(); S.ctx?.resume(); return void S.audio.play().catch(() => {}); }
    S.quiet(); S.audio?.pause(); if (song.see === 'video') { S.audio?.removeAttribute('src'); hear(song); return tell({ song, status: 'playing', why: '' }); }
    const a = engine(); S.ctx?.resume(); tell({ song, status: 'loading', why: '' }); a.src = API + '/' + song.id + '/audio'; a.play().catch((e) => e?.name === 'NotAllowedError' && tell({ status: 'paused' }));
  },
  pause() { if (S.song?.see === 'video') show.stop(); else S.audio?.pause(); }, stop() { const a = S.audio; if (!S.song) return; tell({ song: null, status: 'idle', why: '' }); if (a) { a.pause(); a.removeAttribute('src'); } }, seek(t) { if (S.audio && S.song && !S.song.video) S.audio.currentTime = Math.max(0, Math.min(show.dur() - .2, t)); },
};
export const useShow = () => useSyncExternalStore((f) => { S.subs.add(f); return () => S.subs.delete(f); }, () => S.n);
let bins = null, top = .3;
function light(node) {
  if (!S.an || S.status !== 'playing') return; bins ||= new Uint8Array(S.an.frequencyBinCount); S.an.getByteFrequencyData(bins); const hz = S.ctx.sampleRate / S.an.fftSize, band = (f, t) => { let s = 0, n = 0; for (let i = Math.max(1, Math.round(f / hz)); i <= t / hz; i++) { s += bins[i]; n++; } return s / Math.max(1, n) / 255; }, b = band(40, 170);
  top = Math.max(top * .9992, b, .3); [['--bajo', Math.min(1, Math.max(0, b / top - .45) / .55)], ['--medio', Math.min(1, band(300, 2200) / top * 1.1)], ['--agudo', Math.min(1, band(3500, 11000) / top * 1.7)]].forEach(([k, v]) => node.style.setProperty(k, v.toFixed(3)));
}

const P = { play: 'M8 5.500v13l11-6.500z', pausa: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', clap: 'M12 20.500s-7.500-4.600-7.500-10a4.200 4.200 0 0 1 7.500-2.600 4.200 4.200 0 0 1 7.500 2.600c0 5.400-7.500 10-7.500 10z', share: 'M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6', full: 'M4 9V4h5M20 15v5h-5M4 4l6 6m10 10-6-6', small: 'M10 4v6H4M14 20v-6h6M10 10 4 4m10 10 6 6', world: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.500 12h17M12 3.500c3 2.600 3 14.400 0 17-3-2.600-3-14.400 0-17z', link: 'M10 14a4 4 0 0 0 6 .4l2.500-2.500a4 4 0 0 0-5.700-5.700L11.500 7.500M14 10a4 4 0 0 0-6-.4l-2.500 2.500a4 4 0 0 0 5.700 5.700l1.300-1.300', lock: 'M6.500 11h11v8.500h-11zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', words: 'M4 7h16M4 12h11M4 17h14', pic: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17', flag: 'M6 21V4h11l-2.500 4L17 12H6' };
export const Sign = ({ n }) => <svg className={'l-ico' + (n === 'play' || n === 'pausa' ? ' is-full' : '')} viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;
export const Yt = () => <svg className="e-yt l-keep" viewBox="0 0 28 20" role="img" aria-label="YouTube"><rect width="28" height="20" rx="5.500" fill="#f03" /><path d="M11.500 5.800v8.400l7-4.200z" fill="#fff" /></svg>;
/** El nombre de una persona en su página: con la identidad que escogió, o con su inicial. */
export const Name = ({ p }) => <div className="e-id">{!p.look ? <><Face n={p.name} big /><h1>{p.name}</h1></> : p.look.form === 'sello' ? <><span className="e-seal"><Sello a={{ ...p.look, name: p.name }} /></span><h1>{p.name}</h1></> : <h1 className="e-sign" aria-label={p.name}><Letrero a={{ ...p.look, name: p.name }} al="izq" /></h1>}</div>;
export const artOf = (p, songs) => ({ id: p.id, title: p.name, art: (p.look?.form === 'portada' && p.look.art) || songs[0]?.art });
export const Face = ({ n = '', big }) => <span className={'e-face l-keep' + (big ? ' is-big' : '')} style={{ '--h': [...n].reduce((a, c) => a + c.charCodeAt(0) * 7, 0) % 360 }} aria-hidden="true">{(n.replace(/^(los|las|el|la|dj|the)\s+/i, '')[0] || '9').toUpperCase()}</span>;
const urlOf = (s) => s.face || (s.cover ? API + '/' + s.id + '/portada?v=' + s.cover : s.video ? 'https://i.ytimg.com/vi/' + s.video + '/hqdefault.jpg' : ''), drawn = (s) => portada({ ...diseno(s.id, s.title, s.art), ...(s.art?.semilla ? { semilla: s.art.semilla } : {}) });
export function Art({ s, live }) {
  const [bad, setBad] = useState(''), url = urlOf(s), a = s.art, svg = useMemo(() => (url && url !== bad ? '' : drawn(s)), [url, bad, s.id, s.title, a?.escena, a?.colores]);
  return <span className={'e-art' + (live ? ' vivo' : '')}>{svg ? <span dangerouslySetInnerHTML={{ __html: svg }} /> : <img src={url} alt="" draggable="false" crossOrigin={s.cover && !s.face ? 'use-credentials' : undefined} onError={() => setBad(url)} />}</span>;
}
// El brillo de la portada en el fondo y en el piso: se encoge a unos pocos puntos y se estira. Así queda suave sin difuminar en cada cuadro, que traba el computador.
function Glow({ s }) {
  const ref = useRef(null), url = urlOf(s), key = [s.id, s.title, s.art?.escena, s.art?.colores, url].join();
  useEffect(() => { let on = true; const i = new Image(), paint = () => { const c = ref.current; if (!on || !c) return; const t = document.createElement('canvas'), x = t.getContext('2d'), y = c.getContext('2d'); t.width = t.height = 9; x.imageSmoothingQuality = y.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 9, 9); y.drawImage(t, 0, 0, c.width, c.height); }, draw = () => { i.removeAttribute('crossorigin'); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(drawn(s).replace('<svg ', '<svg width="300" height="300" ' + (/^<svg[^>]*xmlns=/.test(drawn(s)) ? '' : 'xmlns="http://www.w3.org/2000/svg" '))); };
    i.onload = paint; i.onerror = () => { i.onerror = null; draw(); }; if (url) { if (s.cover && !s.face) i.crossOrigin = 'use-credentials'; i.src = url; } else draw(); return () => { on = false; }; }, [key]);
  return <canvas ref={ref} className="e-glow" width="90" height="90" aria-hidden="true" />;
}
// El público, de espaldas: cabezas y manos arriba.
const PEOPLE = [[62, 20, 9, 62, '#10161f'], [44, 31, 12, 88, '#04060a']].map(([n, gap, r, high, c], row) => <g key={row} fill={c} stroke={c}>{Array.from({ length: n }, (_, i) => { const x = i * gap - 20 + (i * 37 % 11), y = high + (i * 53 % 19), k = r + (i * 29 % 4), up = (i + row * 2) % 6, arm = (d, h) => <path d={`M${x + d * k * 1.5} ${y + k * 2}q${d * k * 1.1}-${k * 1.6} ${d * k * (up === 1 ? .5 : 1)}-${k * h}`} fill="none" strokeWidth={k * .56} strokeLinecap="round" />; return <g key={i} strokeWidth="0" className={up === 1 || up === 4 ? 'e-jump' : undefined} style={{ '--n': (i * 7 % 5) / 5 }}><ellipse cx={x} cy={y} rx={k * .86} ry={k * 1.08} /><path d={`M${x - k * 2.1} 170V${y + k * 2.6}q0-${k * 1.3} ${k * 1.5}-${k * 1.5}h${k * 1.2}q${k * 1.5} ${k * .2} ${k * 1.5} ${k * 1.5}V170z`} />{(up === 1 || up === 4) && arm(1, 4.2)}{up === 1 && arm(-1, 3.9)}</g>; })}</g>);
const Crowd = () => <svg className="e-crowd" viewBox="0 0 1240 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">{PEOPLE}</svg>;

// La letra: la frase que va, encendiéndose palabra por palabra, y la que sigue.
function Sing({ lines, on }) {
  const box = useRef(null), [i, set] = useState(0);
  useEffect(() => { if (!on) { set(0); return; } let id = 0; const go = () => { id = requestAnimationFrame(go); const t = show.at() + .05, k = lineAt(lines, t), l = lines[k], next = !l || l.a - t > 5 ? -1 - k : k; set(next); if (next >= 0 && !l.whole) box.current?.querySelectorAll('b').forEach((n, w) => { const x = l.words[w]; if (x) n.style.setProperty('--f', Math.max(0, Math.min(1, (t - x.a) / Math.max(.05, x.b - x.a))) * 100 + '%'); }); }; go(); return () => cancelAnimationFrame(id); }, [lines, on]);
  const l = lines[i], n = lines[i + 1], long = (x) => ({ '--n': Math.max(16, x.words.reduce((s, w) => s + w.t.length + 1, 0)) }); if (!l) return null;
  return <div className="e-sing" key={i} ref={box} aria-live="off"><p style={long(l)} className={l.whole ? 'is-whole' : ''}>{l.words.map((w, k) => <span key={k}><b>{w.t}</b> </span>)}</p>{n && <p className="is-next" style={long(n)}>{n.words.map((w) => w.t).join(' ')}</p>}</div>;
}
// La letra completa se pide solo cuando la canción sale a escena.
export function useWhole(s) {
  const [got, set] = useState(null), need = s && !s.local && s.see === 'letra' && !s.words; useEffect(() => { if (!need) return; let on = true; call('GET', '/' + s.id).then((d) => on && set(d.song), () => {}); return () => { on = false; }; }, [need, s?.id, s?.at]);
  return need && got?.id === s.id ? { ...s, words: got.words } : s;
}
// En un equipo que no da abasto, las luces y el público se quedan quietos; la música y la letra siguen.
let slow = false;
const BEAMS = [-34, -20, -7, 7, 20, 34];
export function Stage({ s: given, children, next, onPick, still, className = '' }) {
  useShow(); const s = useWhole(given), ref = useRef(null), mine = !still && show.is(s), on = mine && show.status === 'playing', video = s.see === 'video', lines = useMemo(() => (s.see === 'letra' ? linesOf(s.words) : []), [s.words, s.see]), [full, setFull] = useState(false), [calm, setCalm] = useState(slow);
  useEffect(() => { if (!on || video) return; let id = 0, k = 0, from = 0; const n = ref.current, go = (t) => { id = requestAnimationFrame(go); light(n); if (t && !calm && !document.hidden) { from ||= t; if (++k > 20 && t - from > 3000) { if (k / (t - from) * 1000 < 24) setCalm(slow = true); k = from = 0; } } }; go(); return () => { cancelAnimationFrame(id); ['--bajo', '--medio', '--agudo'].forEach((k) => n.style.removeProperty(k)); }; }, [on, video]);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement && document.fullscreenElement === ref.current); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  // Donde el equipo no deja pantalla completa (iPhone), la escena llena la ventana.
  const grow = () => { if (full) { if (document.fullscreenElement) document.exitFullscreen(); setFull(false); } else (ref.current.requestFullscreen ? ref.current.requestFullscreen() : Promise.reject()).catch(() => setFull(true)); };
  return <section ref={ref} className={'e-stage l-keep' + (on ? ' vivo' : '') + (video && mine ? ' is-video' : '') + (full ? ' is-full' : '') + (calm ? ' is-calm' : '') + ' ' + className} aria-label={'En escena: ' + s.title} onKeyDown={(e) => { if (e.key === 'Escape' && full) { e.stopPropagation(); setFull(false); } }}>
    <div className="e-back"><Glow s={s} /></div>
    <div className="e-show"><div className="e-side is-l"><Art s={s} /></div><div className="e-led">{video && mine ? <iframe src={'https://www.youtube-nocookie.com/embed/' + s.video + '?autoplay=1&playsinline=1&rel=0'} title={s.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" /> : <><Art s={s} live={on} />{lines.length > 0 && <Sing lines={lines} on={mine && show.status !== 'idle'} />}</>}</div><div className="e-side is-r"><Art s={s} /></div></div>
    <div className="e-floor"><Glow s={s} /></div>{BEAMS.map((a, i) => <i key={a} className="e-beam" style={{ '--a': a + 'deg', '--x': 50 + a * 1.05 + '%', '--c': i % 2 ? '#ff9ad8' : '#7ff4ff' }} />)}<Crowd />
    <div className="e-low">{mine && !video && show.dur() > 0 && <Line />}<div className="e-who"><Face n={s.artistName || s.author} big /><div><h1>{s.title}</h1><p>{[s.author || s.artistName, s.genre].filter(Boolean).join(' · ')}</p>{mine && show.why && <p role="alert">{show.why}</p>}</div></div>
      {next?.length > 1 && <ol className="e-next" aria-label="En escena">{next.map((x) => <li key={x.id} className={x.id === s.id ? 'is-on' : ''}><button type="button" aria-label={'Poner en escena: ' + x.title} data-tip={x.title} onClick={() => onPick(x)}><Art s={x} /></button></li>)}</ol>}
      <div className="e-do">{children}{!still && <button type="button" className="l-btn is-ico" aria-label={full ? 'Salir de pantalla completa' : 'Pantalla completa'} data-tip={full ? 'Salir de pantalla completa' : 'Pantalla completa'} onClick={grow}><Sign n={full ? 'small' : 'full'} /></button>}</div></div></section>;
}
// Por dónde va: se toca o se arrastra.
function Line() {
  const ref = useRef(null); useEffect(() => { let id = 0; const go = () => { id = requestAnimationFrame(go); const i = ref.current; if (!i || i.matches(':active')) return; const d = show.dur(), t = show.at(); i.max = d; i.value = t; i.style.setProperty('--v', (d ? t / d * 100 : 0) + '%'); }; go(); return () => cancelAnimationFrame(id); }, []);
  return <input ref={ref} className="e-time" type="range" min="0" max="1" step="any" defaultValue="0" aria-label="Por dónde va la canción" onInput={(e) => { e.target.style.setProperty('--v', e.target.value / e.target.max * 100 + '%'); show.seek(+e.target.value); }} />;
}
export function Hear({ s }) { useShow(); const on = show.is(s) && ['playing', 'loading'].includes(show.status), video = s.see === 'video'; return <button type="button" className="l-btn is-main" onClick={() => show.play(s)}><Sign n={on ? 'pausa' : 'play'} /><span>{on ? (show.status === 'loading' ? 'Cargando…' : video ? 'Quitar el video' : 'Pausar') : video ? 'Ver el video' : 'Escuchar'}</span></button>; }
export function Clap({ s }) {
  const [c, set] = useState(null), v = c?.id === s.id ? c : { on: s.clapped, n: s.claps };
  const go = async () => { const on = !v.on; set({ id: s.id, on, n: Math.max(0, v.n + (on ? 1 : -1)) }); try { const d = await call('POST', '/' + s.id + '/aplauso', { on }); s.claps = d.claps; s.clapped = on; set({ id: s.id, on, n: d.claps }); } catch (_) { set({ id: s.id, on: !on, n: v.n }); } };
  return <button type="button" className={'l-btn e-clap' + (v.on ? ' is-on' : '')} aria-pressed={!!v.on} aria-label={(v.on ? 'Quitar mi aplauso' : 'Aplaudir') + ' · ' + v.n} data-tip={v.on ? 'Quitar mi aplauso' : 'Aplaudir'} onClick={go}><Sign n="clap" /><span>{v.n}</span></button>;
}
export function Share({ url, title, children = 'Compartir' }) {
  const [said, say] = useState(''); useEffect(() => { if (!said) return; const t = setTimeout(() => say(''), 2500); return () => clearTimeout(t); }, [said]);
  const go = async () => { if (navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ title, url }); } catch (e) { if (e?.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); say('Enlace copiado'); } catch (_) { prompt('Copia el enlace:', url); } };
  return <button type="button" className={'l-btn e-share' + (said ? ' is-said' : '')} aria-label={typeof children === 'string' && !said ? children : undefined} onClick={go}><Sign n={said ? 'link' : 'share'} /><span role="status">{said || children}</span></button>;
}
export function Song({ s, onPlay, sub, more, tag }) {
  useShow(); const on = show.is(s) && show.status === 'playing';
  return <article className={'e-song' + (show.is(s) ? ' is-now' : '')} data-song={s.id}><button type="button" className="e-pic l-keep" aria-label={(on ? 'Pausar ' : 'Escuchar ') + s.title} onClick={() => onPlay(s)}><Art s={s} live={on} />{s.see === 'video' && <Yt />}<span className="e-go"><Sign n={on ? 'pausa' : 'play'} /></span></button><div className="e-tit"><h3>{s.title}</h3>{more}</div><div className="e-line">{sub}{s.claps !== undefined && <><i /><Sign n="clap" /><span>{s.claps}</span></>}</div>{(tag || s.looks) && <em>{tag || 'Busca ' + s.looks.replace(/^busc\S*\s+/i, '')}</em>}</article>;
}
// Un video del canal, puesto en escena como una canción más.
export const asSong = (v, person) => ({ id: 'yt-' + v.id, local: true, title: v.title || 'Video', author: person.name, artistName: person.name, genre: 'YouTube', see: 'video', video: v.id });
export function useVideos(person) { const [v, set] = useState(null), k = person?.id + '|' + person?.channel; useEffect(() => { set(null); if (!person?.channel) return; let on = true; call('GET', '/artista/' + person.id + '/videos').then((d) => on && set(d.videos), () => on && set([])); return () => { on = false; }; }, [k]); return v; }
export const channelUrl = (c) => 'https://www.youtube.com/' + (c[0] === '@' ? encodeURI(c) : 'channel/' + c);
