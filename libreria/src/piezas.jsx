// Las piezas de la Librería: portadas vivas, la funda con su disco, las teclas y los dibujos. Todo el acomodo es con flexbox (estilo.css).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { diseno, paleta, portada } from './portadas.mjs';
import { keyName, plan } from '../../karaoke/src/archivos.mjs';

export const M = window.Studio936Library.motor;
const channels = (k) => { const p = plan(k.stems.map((s) => s.role)); return p.use.length + (p.rest >= 0); };
export const useMotor = () => useSyncExternalStore(M.subscribe, M.version);
export const useFrame = (f, deps) => useEffect(() => { let id = 0; const go = () => { id = requestAnimationFrame(go); f(); }; go(); return () => cancelAnimationFrame(id); }, deps);
export const clock = (t) => { const s = Math.max(0, Math.floor(t || 0)); return (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); };
export const many = (n, one, more) => n + ' ' + (n === 1 ? one : more);
export const sings = () => M.status === 'playing';
export const isNow = (x) => !!M.now && M.now.kind === x.kind && M.now.id === x.id;

export const KINDS = { compositions: ['Composiciones', 'Composición', 'comp'], audios: ['Audios', 'Audio', 'audio'], karaokes: ['Karaokes', 'Karaoke', 'kara'], youtube: ['Rockola', 'Video', 'rock'], radio: ['Radio', 'Radio', 'radio'] };
const NOTES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
// Todo lo que la pantalla necesita saber de una cosa, sea canción, audio, karaoke, video o radio.
export function see(kind, item) {
  const title = item.title || item.name || 'Sin nombre', p = (kind === 'compositions' && item.project) || {}, x = { kind, id: item.id, item, title, album: M.getAlbum(item.albumId), when: item.updated || item.used || item.addedAt || 0 };
  const audio = kind === 'compositions' ? M.store.audios.find((a) => a.id === item.previewAudioId) : kind === 'audios' ? item : null;
  x.sub = kind === 'karaokes' ? [item.artist, item.stems.length > 1 && channels(item) + ' canales', item.lines?.length ? '' : 'Sin letra'].filter(Boolean).join(' · ') : kind === 'youtube' ? 'YouTube' : kind === 'radio' ? item.country || 'En vivo' : item.author || ''; x.audio = audio; x.dur = (audio && audio.dur) || (kind === 'karaokes' && item.dur) || 0; x.bpm = Math.round(Number(p.bpm || item.bpm) || 0);
  x.key = p.clave && Number.isFinite(p.clave.root) ? NOTES[p.clave.root % 12] + (p.clave.minor ? ' menor' : ' mayor') : item.key && kind !== 'compositions' ? keyName(item.key, 0) : '';
  x.parts = audio && audio.parts && audio.made === item.id ? audio.parts : null;
  const own = M.face(item.id), album = !own && x.album && M.face(x.album.id); x.face = own || album || (item.cover && kind !== 'radio' ? { url: item.cover } : null) || (kind === 'youtube' && M.thumb(item.url) ? { url: M.thumb(item.url), far: true } : null) || (x.album && x.album.cover ? { url: x.album.cover } : null);
  x.logo = kind === 'radio' && /^https:/.test(item.favicon || '') ? item.favicon : ''; x.draw = diseno(item.id, title, item.art); return x;
}
export const seeAlbum = (a) => ({ kind: 'album', id: a.id, item: a, title: a.name, sub: '', face: M.face(a.id) || (a.cover ? { url: a.cover } : null), draw: diseno(a.id, a.name, a.art) });
export const color = (key) => window.Studio936Secciones?.color?.(key) || '#8FB3AC';

// Los colores de la canción, para bañar la pantalla: los de su dibujo o los de su foto.
const photo = new Map();
export function useColors(x) {
  const base = paleta(x.draw), url = x.face && !x.face.far && !x.face.video ? x.face.url : '', [, wake] = useState(0);
  useEffect(() => {
    if (!url || photo.has(url)) return; const i = new Image(); i.onload = () => { try {
      const c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 12; q.drawImage(i, 0, 0, 12, 12); const d = q.getImageData(0, 0, 12, 12).data, all = []; for (let k = 0; k < d.length; k += 4) { const [r, g, b] = [d[k], d[k + 1], d[k + 2]], hi = Math.max(r, g, b), lo = Math.min(r, g, b); all.push({ c: `rgb(${r},${g},${b})`, l: (hi + lo) / 2, s: hi - lo }); }
      const by = [...all].sort((a, b) => a.l - b.l), live = [...all].sort((a, b) => b.s - a.s); photo.set(url, [by[8].c, live[4].c, by[all.length - 10].c, live[30].c]); wake((n) => n + 1); } catch (_) { photo.set(url, null); } }; i.src = url;
  }, [url]);
  return photo.get(url) || base;
}
export const bath = (k) => ({ '--a': k[0], '--b': k[1], '--c': k[2], '--d': k[3] });

// La portada: la foto o el video que puso la persona, o su dibujo. live: se mueve con el sonido de verdad.
export function Cover({ x: given, live, text, className = '' }) {
  const [bad, setBad] = useState(''), x = given.face && given.face.url === bad ? { ...given, face: null } : given;
  const ref = useRef(null), svg = useMemo(() => (x.face ? '' : portada(x.draw, text ? { titulo: x.title, autor: x.sub } : null)), [!!x.face, x.draw.escena, x.draw.colores, x.draw.semilla, text && x.title, text && x.sub]), on = live && sings();
  useEffect(() => { const s = ref.current.style; if (!on) { ['--bajo', '--medio', '--agudo'].forEach((n) => s.removeProperty(n)); return; } let id = 0; const go = () => { id = requestAnimationFrame(go); const l = M.levels(); s.setProperty('--bajo', l.bajo.toFixed(3)); s.setProperty('--medio', l.medio.toFixed(3)); s.setProperty('--agudo', l.agudo.toFixed(3)); }; go(); return () => cancelAnimationFrame(id); }, [on]);
  return <span ref={ref} className={'l-cov l-keep ' + (on ? 'vivo ' : '') + className} role="img" aria-label={'Portada de ' + x.title}>
    {x.face ? x.face.video ? <video src={x.face.url} muted loop playsInline autoPlay /> : <img src={x.face.url} alt="" draggable="false" loading="lazy" onError={() => setBad(x.face.url)} /> : <span className="l-draw" dangerouslySetInnerHTML={{ __html: svg }} />}
    {x.logo && <img className="l-logo" src={x.logo} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()} />}
  </span>;
}
// La portada con su disco: sale de la funda, gira cuando suena y la aguja avanza con la canción.
export function Sleeve({ x, live, arm, back, flip, className = '' }) {
  const ref = useRef(null), on = live && sings(), out = live && M.status !== 'idle';
  useFrame(() => { if (!arm || !ref.current) return; const d = M.dur(); ref.current.style.setProperty('--va', d ? Math.min(1, M.at() / d) : 0); }, [arm]);
  return <div ref={ref} className={'l-sleeve ' + (out ? 'is-out ' : '') + (on ? 'is-on ' : '') + className}>
    <div className="l-disc l-keep"><div className="l-vinyl"><Cover x={x} /></div><i className="l-shine" /></div>
    {arm && <svg className="l-arm l-keep" viewBox="0 0 120 300" aria-hidden="true"><circle cx="88" cy="34" r="25" fill="#1b2226" stroke="#56666c" strokeWidth="2" /><circle cx="88" cy="34" r="11" fill="#cfdadd" /><path d="M88 34 80 190 48 248" fill="none" stroke="#dfe8ea" strokeWidth="6.500" strokeLinecap="round" strokeLinejoin="round" /><path d="m56 236-19 31 13 8 19-31z" fill="#eef5f6" stroke="#6a7b80" /></svg>}
    <div className={'l-flip' + (flip ? ' is-back' : '')}><Cover x={x} live={live} className="l-front" />{back && <div className="l-back" aria-hidden={!flip}>{back}</div>}</div>
  </div>;
}

const I = {
  carpeta: 'M3 6h6l2 3h10v10H3zM3 9h8', disco: 'M4 5h16v14H4zM4 14h16M16 16.500h.01M12.500 16.500h.01',
  baja: 'M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4',
  escudo: 'M12 3l7 3v5c0 4.500-3 8-7 10-4-2-7-5.500-7-10V6zM9 12l2.200 2.200L15.200 10',
  inicio: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', comp: 'M5 20c1-6 5-13 15-16-1 8-7 12-12 13M5 20l4-6', album: 'M4 4h13v16H4zM17 7a7 7 0 0 1 0 10M10.500 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', audio: 'M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4', kara: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M8 21h8', rock: 'M5 21V10a7 7 0 0 1 14 0v11zM5 14h14M9 14v7M15 14v7M9 9a3 3 0 0 1 6 0', radio: 'M4 9h16v11H4zM8 9l9-5M8 14.500a2 2 0 1 0 0 .1M13 13h4M13 16h4', esc: 'M12 3l2.600 5.600 6 .700-4.500 4.100 1.300 6L12 16.300 6.600 19.400l1.300-6L3.400 9.300l6-.700z',
  lazo: 'M4 11V9.500A3.500 3.500 0 0 1 7.500 6H19M16 3l3 3-3 3M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H5M8 21l-3-3 3-3',
  dj: 'M8 7a5 5 0 1 0 0 10A5 5 0 0 0 8 7zM8 12h.01M17 4v16M21 4v16M15 9h4M19 15h4',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', mas: 'M12 5v14M5 12h14', daw: 'M3 6h11M3 12h18M3 18h8M17 4v4M8 10v4M14 16v4', vol: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', mudo: 'M4 9v6h4l5 4V5L8 9zM16.500 9.500l5 5M21.500 9.500l-5 5', volver: 'M15 5l-7 7 7 7', abrir: 'M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7', lista: 'M4 6h16M4 12h16M4 18h16', cuadros: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', separar: 'M3 12h18M7 12c4 0 4-7 8-7h6M7 12c4 0 4 7 8 7h6', puntos: 'M5 12h.01M12 12h.01M19 12h.01', nube: 'M7 18a4 4 0 0 1 0-8 6 6 0 0 1 11 1 3.500 3.500 0 0 1 0 7z', equipo: 'M4 5h16v11H4zM9 20h6M12 16v4', listo: 'M5 12l5 5 9-10',
  retirar: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.700 5.700l12.600 12.600', cerrar: 'M6 6l12 12M18 6 6 18', editar: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', paleta: 'M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.300-2.500-1-1.500 0-3 1.700-3H18a3 3 0 0 0 3-3C21 7 17 3 12 3zM7.500 11h.01M10 7h.01M15 7.500h.01', cola: 'M4 6h12M4 11h12M4 16h7M15 14v6l5-3z', copia: 'M8 8h12v12H8zM4 16V4h12', basura: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', filtro: 'M4 5h16l-6 8v6l-4-2v-4z', sube: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4', persona: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 4-6 8-6s8 2 8 6', letra: 'M4 6h16M7 11h10M5 16h14M9 21h6', voltear: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5', arriba: 'M12 19V5M6 11l6-6 6 6', abajo: 'M12 5v14M6 13l6 6 6-6', fuera: 'M9 5H5v14h14v-4M13 4h7v7M20 4l-9 9', foto: 'M4 7h4l2-3h4l2 3h4v12H4zM12 9.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z', dado: 'M5 5h14v14H5zM9 9h.01M15 15h.01M15 9h.01M9 15h.01M12 12h.01'
};
export const Ico = ({ n }) => <svg className="l-ico" viewBox="0 0 24 24" aria-hidden="true"><path d={I[n]} /></svg>;
export const Btn = ({ n, children, main, className = '', ...p }) => <button type="button" className={'l-btn ' + (main ? 'is-main ' : '') + className} {...p}>{n && <Ico n={n} />}{children && <span>{children}</span>}</button>;

// La misma tecla de vidrio de la barra del DAW (js/mandos.js).
const K = { inicio: 'M-6.500-7v14M7.500-7v14l-10.500-7z', fin: 'M6.500-7v14M-7.500-7v14l10.500-7z', atras: 'M-1-7v14l-10-7zM10.500-7v14l-10-7z', play: 'M-5.500-8.500v17l14-8.500z', pausa: 'M-6.500-7.500h4v15h-4zM2.500-7.500h4v15h-4z', sigue: 'M1-7v14l10-7zM-10.500-7v14l10-7z', otra: 'M9-.500v2a4 4 0 0 1-4 4H-7.500M-4.500 10l-3.500-3.500 3.500-3.500M-9-.500v-2a4 4 0 0 1 4-4H7.500M4.500-10l3.500 3.500-3.500 3.500' };
const H = ['#0b5a60', '#1fd6d0', '#8ffaf3', '#26e8e0', '#12474c', '#0a1c21', '#d2fffc', '#2ce0d6'];
export const KeyInk = () => <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs><linearGradient id="lkS"><stop stopColor={H[0]} /><stop offset=".5" stopColor={H[1]} /><stop offset="1" stopColor={H[0]} /></linearGradient><radialGradient id="lkG" cx=".5" cy="1" r="1"><stop stopColor={H[4]} /><stop offset=".6" stopColor={H[5]} /><stop offset="1" stopColor="#05090c" /></radialGradient><radialGradient id="lkL" cx=".5" cy=".45" r=".7"><stop stopColor={H[6]} /><stop offset="1" stopColor={H[7]} /></radialGradient><radialGradient id="lkH"><stop offset=".5" stopColor={H[3]} stopOpacity=".6" /><stop offset="1" stopColor={H[3]} stopOpacity="0" /></radialGradient></defs></svg>;
export function Key({ icon, label, on, size = 60, ...p }) {
  const ink = on ? '#04282b' : '#d8fffc', line = icon === 'otra';
  return <button type="button" className={'l-key' + (on ? ' is-on' : '')} style={{ width: size, height: size }} aria-label={label} data-tip={label} aria-pressed={on === undefined ? undefined : !!on} {...p}><svg viewBox="0 0 60 60" aria-hidden="true">
    {on && <ellipse cx="30" cy="31" rx="42" ry="39" fill="url(#lkH)" />}<rect x="2.500" y="9" width="55" height="49.500" rx="16.500" fill="#05080a" opacity=".6" /><rect x="4" y="10" width="52" height="47" rx="14.500" fill="url(#lkS)" />
    <g className="l-cap"><rect x="4" y="3.500" width="52" height="46.500" rx="14.500" fill={H[2]} /><rect x="5.200" y="4.700" width="49.600" height="44.100" rx="13.300" fill={on ? 'url(#lkL)' : 'url(#lkG)'} /><path d="M8 17v-1.500A8.500 8.500 0 0 1 16.500 7h27A8.500 8.500 0 0 1 52 15.500V17C40 21.500 20 21.500 8 17z" fill="#fff" opacity=".09" /><path d={K[icon]} transform="translate(30 26.700) scale(1.150)" fill={line ? 'none' : ink} stroke={ink} strokeWidth={line ? 2.2 : 1.7} strokeLinejoin="round" strokeLinecap="round" /></g></svg></button>;
}
export const Play = ({ size }) => { const busy = M.status === 'loading', on = sings(); return <Key icon={on || busy ? 'pausa' : 'play'} on={on} label={busy ? 'Cargando' : on ? 'Pausa' : 'Tocar'} size={size} className={'l-key' + (on ? ' is-on' : '') + (busy ? ' is-busy' : '')} onClick={M.toggle} />; };

export function Canvas({ draw, still, ...rest }) {
  const ref = useRef(null), fn = useRef(draw); fn.current = draw;
  useEffect(() => { const c = ref.current, q = c.getContext('2d'); let f = 0, last = 0; const run = (n) => { f = requestAnimationFrame(run); const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); last = 0; } if (c.height !== Math.round(h * d)) { c.height = Math.round(h * d); last = 0; } if (still && last && n - last < 90) return; last = n; q.setTransform(d, 0, 0, d, 0, 0); q.clearRect(0, 0, w, h); fn.current(q, w, h, n); }; f = requestAnimationFrame(run); return () => cancelAnimationFrame(f); }, []);
  return <canvas ref={ref} {...rest} />;
}
// La canción completa, dibujada con su propio sonido. Se toca o se arrastra para ir a otro punto. Sin dibujo (video), una línea.
export function Wave({ tint = '#26e8e0', wave }) {
  const go = (e) => { const r = e.currentTarget.getBoundingClientRect(); M.seek((e.clientX - r.left) / r.width * M.dur()); };
  return <Canvas still className="l-wave" role="slider" tabIndex={0} aria-label="Por dónde va la canción" aria-valuemin={0} aria-valuemax={Math.round(M.dur())} aria-valuenow={Math.round(M.at())} aria-valuetext={clock(M.at())} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); go(e); }} onPointerMove={(e) => { if (e.buttons) go(e); }} onKeyDown={(e) => { const d = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); M.seek(M.at() + d); } }}
    draw={(q, w, h) => { const D = M.dur(), p = D ? M.at() / D * w : 0; if (!wave) { q.fillStyle = 'rgba(255,255,255,.24)'; q.beginPath(); q.roundRect(0, h / 2 - 2.5, w, 5, 2.5); q.fill(); q.fillStyle = tint; q.beginPath(); q.roundRect(0, h / 2 - 2.5, p, 5, 2.5); q.fill(); } else for (let i = 0; i < w; i += 4) { const v = Math.max(2.4, wave[Math.min(wave.length - 1, Math.floor(i / w * wave.length))] * h * .94); q.fillStyle = i < p ? tint : 'rgba(255,255,255,.28)'; q.beginPath(); q.roundRect(i, (h - v) / 2, 2.4, v, 1.2); q.fill(); } q.fillStyle = '#fff'; q.beginPath(); q.arc(Math.max(5, Math.min(w - 5, p)), h / 2, 5, 0, 7); q.fill(); }} />;
}
export function Clock({ total }) { const ref = useRef(null); useFrame(() => { const t = clock(total ? M.dur() : M.at()); if (ref.current.textContent !== t) ref.current.textContent = t; }, [total]); return <span ref={ref} className="l-time" />; }
export const Volume = () => <label className="l-vol" data-tip="Volumen"><Ico n={M.volume ? 'vol' : 'mudo'} /><input type="range" min="0" max="100" value={M.volume} style={{ '--v': M.volume + '%' }} aria-label="Volumen" onChange={(e) => M.setVolume(+e.target.value)} /></label>;
// El dibujo de cada instrumento, el mismo del estudio.
export function Art({ id }) { const r = useRef(null); useLayoutEffect(() => { const a = window.Studio936Iconos?.art(id); r.current.replaceChildren(...(a ? [a] : [])); }, [id]); return <span className="l-art" ref={r} aria-hidden="true" />; }
// El cuadro donde se pone el reproductor de YouTube.
export function Screen({ className = '', x }) { const r = useRef(null); useLayoutEffect(() => M.ytSpot(r.current), []); return <div ref={r} className={'l-tv l-keep ' + className}>{x && <Cover x={x} />}</div>; }
export const Field = ({ label, ...p }) => <label className="l-field"><span>{label}</span><input {...p} /></label>;
