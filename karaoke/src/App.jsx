// Karaoke desde MP3 — la pantalla, en React. Todo el acomodo es con flexbox (karaoke.css).
// La letra que se mueve es la misma del estudio (js/karaoke.js).
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { act, store, read, position, WHY } from './sesion.js';
import { BEAT, forStage, textOf } from './letra.mjs';
import { keyName } from './archivos.mjs';

const Btn = ({ on, className, children, ...p }) => <button type="button" className={[className, on ? 'on' : ''].filter(Boolean).join(' ') || undefined} aria-pressed={on} {...p}>{children}</button>;
const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const P = { play: 'M7 4.500v15l13-7.500z', pause: 'M6.500 5h4v14h-4zM13.500 5h4v14h-4z', prev: 'M6 5v14M19 5.500v13L9 12z', next: 'M18 5v14M5 5.500v13l10-6.500z', loop: 'M4 11V9a3 3 0 0 1 3-3h12m-3-3 3 3-3 3M20 13v2a3 3 0 0 1-3 3H5m3 3-3-3 3-3', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', back: 'M14 6l-6 6 6 6', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', split: 'M3 12h18M7 12c4 0 4-7 8-7h6M7 12c4 0 4 7 8 7h6', up: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4' };
const Ico = ({ n }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill={/play|pause/.test(n) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={P[n]} /></svg>;
// Los mismos dibujos de instrumentos del estudio.
function Art({ id }) { const r = useRef(null); useLayoutEffect(() => { const a = window.Studio936Iconos?.art(id); if (!a) return; if (a.style.background) a.style.background = a.style.background.replace('img/ico/', '../img/ico/'); r.current.replaceChildren(a); }, [id]); return <span className="art" ref={r} aria-hidden="true" />; }
const useFrame = (f, deps) => useEffect(() => { let id = 0; const go = () => { id = requestAnimationFrame(go); f(); }; go(); return () => cancelAnimationFrame(id); }, deps);

function Home({ m }) {
  const [over, set] = useState(false), pick = useRef(null);
  return <main className="home">
    <div className={'drop' + (over ? ' over' : '')} onDragOver={(e) => { e.preventDefault(); set(true); }} onDragLeave={() => set(false)} onDrop={(e) => { e.preventDefault(); set(false); act.bring([...e.dataTransfer.files]); }}>
      <Art id="voz" /><h1>Karaoke desde tu canción</h1><p>Trae un MP3 y sale la letra, palabra por palabra, con la música.</p>
      <button type="button" className="big" onClick={() => pick.current.click()}><Ico n="up" />Traer la canción</button><small>o suéltala aquí</small>
      <input ref={pick} type="file" multiple hidden accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.mov,.m4v,.aac,.flac,.ogg,.oga,.opus,.webm,.weba,.mkv,.3gp,.avi,.aif,.aiff,.caf,.amr,.wma,.zip" onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) act.bring(f); }} />
      <div className="two"><p><b>Con la canción completa</b>La letra corre sobre la grabación tal como es.</p><p><b>Con los canales separados</b>Selecciona todos los archivos a la vez: la voz, la guitarra, la batería… o su .zip. Así apagas la voz, o el instrumento que vas a tocar tú.</p></div>
      {m.hears && m.hears !== 'si' && <p className="note">{WHY[m.hears]}</p>}
      <small>Usa música tuya o que tengas permiso de usar. Queda guardada en este equipo y, si entras con tu cuenta, en tu nube privada.</small>
    </div>
  </main>;
}

// La letra en grande. Se mueve con el reloj del sonido, cuadro a cuadro.
function Stage({ m }) {
  const r = useRef(null), k = useRef(null), song = m.song;
  if (!k.current) k.current = window.Studio936Karaoke.create();
  useLayoutEffect(() => { r.current.append(k.current.box); const o = new ResizeObserver(() => k.current.resize()); o.observe(r.current); return () => o.disconnect(); }, []);
  useLayoutEffect(() => { k.current.set({ lines: forStage(song.lines), chords: [], total: m.dur / BEAT, loop: false, seconds: BEAT }); }, [song.lines, m.dur]);
  useFrame(() => k.current.show(position() / BEAT, read().on, BEAT * 1000 / (song.speed || 1)), [song.speed]);
  return <div className="stage" ref={r}>{!song.lines.length && !m.busy && <Empty m={m} />}</div>;
}
function Empty({ m }) { return <div className="empty"><h2>Todavía no tiene letra</h2>{m.hears === 'si' ? <button type="button" className="big" onClick={() => act.listen()}>Sacar la letra de la voz</button> : <p>{WHY[m.hears]}</p>}<button type="button" onClick={() => act.view('corregir')}>Pegar la letra</button></div>; }

function Line({ m, go = act.seek }) {
  const bar = useRef(null), dot = useRef(null), now = useRef(null), W = m.wave.length, down = useRef(false), at = (e) => { const b = bar.current.getBoundingClientRect(); go((e.clientX - b.left) / b.width * m.dur); };
  useFrame(() => { const t = position(), p = m.dur ? t / m.dur * 100 : 0; bar.current.style.setProperty('--p', p + '%'); const s = clock(t); if (now.current.textContent !== s) { now.current.textContent = s; bar.current.setAttribute('aria-valuenow', Math.round(t)); bar.current.setAttribute('aria-valuetext', s); } }, [m.dur]);
  const d = m.wave.map((v, i) => { const h = Math.max(1, v * 19); return 'M' + (i + .5) + ' ' + (20 - h) + 'V' + (20 + h); }).join('');
  return <div className="line"><span ref={now} className="t">0:00</span>
    <div ref={bar} className="wave" role="slider" tabIndex={0} aria-label="Por dónde va la canción" aria-valuemin={0} aria-valuemax={Math.round(m.dur)} aria-valuenow={0} onKeyDown={(e) => { const s = { ArrowLeft: -5, ArrowRight: 5 }[e.key]; if (s) { e.preventDefault(); e.stopPropagation(); go(position() + s); } }}
      onPointerDown={(e) => { down.current = true; e.currentTarget.setPointerCapture(e.pointerId); at(e); }} onPointerMove={(e) => down.current && at(e)} onPointerUp={() => { down.current = false; }} onPointerCancel={() => { down.current = false; }}>
      <svg viewBox={'0 0 ' + (W || 1) + ' 40'} preserveAspectRatio="none" aria-hidden="true"><path d={d} /></svg><svg className="sung" viewBox={'0 0 ' + (W || 1) + ' 40'} preserveAspectRatio="none" aria-hidden="true"><path d={d} /></svg><i ref={dot} />
    </div><span className="t">{clock(m.dur)}</span></div>;
}
function Transport({ m }) {
  return <div className="deck"><button type="button" aria-label="Frase anterior" title="Frase anterior" onClick={() => act.step(-1)}><Ico n="prev" /></button>
    <button type="button" id="play" className={m.on ? 'on' : ''} aria-label={m.on ? 'Pausa' : 'Tocar'} onClick={act.toggle}><Ico n={m.on ? 'pause' : 'play'} /></button>
    <button type="button" aria-label="Frase siguiente" title="Frase siguiente" onClick={() => act.step(1)}><Ico n="next" /></button><Line m={m} />
    <Btn on={m.loop >= 0} disabled={!m.song.lines.length} title="Repite la frase donde vas" onClick={() => act.loop()}><Ico n="loop" />Repetir frase</Btn></div>;
}
function Tune({ m }) {
  const { song } = m, iv = m.stems.findIndex((s) => s.role === 'voz'), v = iv < 0 ? null : song.vols[iv], level = !v ? 1 : v.off ? 0 : v.v, tone = song.tone || 0, move = tone ? (tone > 0 ? '+' : '−') + Math.abs(tone) : '';
  return <div className="tune">
    {iv >= 0 && m.stems.length > 1 && <div className="grp" role="group" aria-label="La voz original"><span>Voz</span><Btn on={level === 1} onClick={() => act.voice(1)}>Original</Btn><Btn on={level > 0 && level < 1} onClick={() => act.voice(.25)}>De guía</Btn><Btn on={level === 0} onClick={() => act.voice(0)}>Sin voz</Btn></div>}
    <div className="grp" role="group" aria-label="Tono"><span>Tono</span><button type="button" aria-label="Bajar medio tono" disabled={tone <= -6} onClick={() => act.tone(-1)}>−</button><button type="button" className="val" title={tone ? 'Volver al tono original' : undefined} onClick={() => act.tone(0)}><b>{song.key ? keyName(song.key, tone) : tone ? move : 'Original'}</b>{song.key && <small>{tone ? move : 'original'}</small>}</button><button type="button" aria-label="Subir medio tono" disabled={tone >= 6} onClick={() => act.tone(1)}>+</button></div>
    <div className="grp" role="group" aria-label="Velocidad"><span>Velocidad</span>{[.5, .75, .9, 1].map((s) => <Btn key={s} on={(song.speed || 1) === s} onClick={() => act.speed(s)}>{s * 100}%</Btn>)}</div>
  </div>;
}
// Con la canción completa no hay qué apagar: se dice por qué y se piden los canales ahí mismo.
function Channels({ m }) { const r = useRef(null), e = useRef(null), can = !!m.split && !!m.song.id;
  if (can && m.split.ask && m.split.cloud) return <div className="nochan"><p>Para separarla, la canción se envía por internet a un servicio de audio. No se publica, y se borra de allá cuando los canales quedan en este equipo. {m.split.left === 0 ? <b>Ya separaste todas las canciones de este mes.</b> : m.split.left ? <b>{m.split.left === 1 ? 'Te queda 1 canción este mes.' : 'Te quedan ' + m.split.left + ' canciones este mes.'}</b> : null}</p>{m.split.left !== 0 && <button type="button" className="big" disabled={!!m.busy} onClick={() => act.split(true)}><Ico n="split" />Enviarla y separar</button>}<button type="button" onClick={act.noEngine}>Ahora no</button></div>;
  if (can && m.split.ask) return <div className="nochan"><p>Falta el motor de prueba. Elige el archivo <b>motor-demucs.onnx</b> que te mandaron. Se hace una sola vez y queda en este equipo.</p><button type="button" className="big" disabled={!!m.busy} onClick={() => e.current.click()}><Ico n="up" />Elegir el motor</button><button type="button" onClick={act.noEngine}>Ahora no</button><input ref={e} type="file" hidden accept=".onnx" aria-label="El archivo del motor" onChange={(x) => { const f = x.target.files[0]; x.target.value = ''; if (f) act.engine(f); }} /></div>;
  return <div className="nochan"><p>{can ? m.split.cloud ? 'Esta es la canción completa. La puedo separar en sus canales, o traes los que ya tengas. La letra se conserva.' : 'Esta es la canción completa. La puedo separar aquí mismo, sin subirla a ninguna parte, o traes los canales que ya tengas. La letra se conserva.' : 'Esta es la canción completa, por eso no hay canales. Si tienes los de Moises, tráelos todos juntos: la letra se conserva.'}</p>{can && <button type="button" className="big" disabled={!!m.busy} title={m.split.cloud ? 'Voz, batería, bajo, guitarra y lo demás' : 'Voz, batería, bajo, guitarra, piano y lo demás. Motor de prueba: ' + (window.parent.Studio936Separar?.engine || '')} onClick={() => act.split()}><Ico n="split" />Separar canales</button>}<button type="button" disabled={!!m.busy} onClick={() => r.current.click()}><Ico n="up" />Traer los canales</button><input ref={r} type="file" multiple hidden accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.mov,.m4v,.aac,.flac,.ogg,.oga,.opus,.webm,.weba,.mkv,.3gp,.avi,.aif,.aiff,.caf,.amr,.wma,.zip" onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) act.bring(f, m.song); }} /></div>; }
// La voz principal ya tiene sus tres botones arriba; aquí van los instrumentos y los coros.
function Mixer({ m }) {
  if (m.stems.length < 2) return <Channels m={m} />; const iv = m.stems.findIndex((s) => s.role === 'voz');
  return <div className="mix" role="group" aria-label="Los canales">{m.stems.map((s, i) => { if (i === iv) return null; const v = m.song.vols[i] || { v: 1, off: false }, on = !v.off && v.v > 0; return <div key={i} className={'ch' + (on ? ' on' : '')}>
    <button type="button" className="who" aria-pressed={on} title={(on ? 'Apagar ' : 'Encender ') + s.label + '. Doble clic: solo este canal'} onClick={() => act.mute(i)} onDoubleClick={() => act.only(i)}><Art id={s.art} /><span>{s.label}</span></button>
    <input type="range" min="0" max="1" step="0.05" value={v.off ? 0 : v.v} aria-label={'Volumen: ' + s.label} onChange={(e) => act.vol(i, +e.target.value)} /></div>; })}</div>;
}

const TONGUES = [['', 'Descubrir solo'], ['es', 'Español'], ['en', 'Inglés'], ['pt', 'Portugués'], ['fr', 'Francés'], ['it', 'Italiano'], ['de', 'Alemán']];
function Row({ l, i, now, pick, picked }) {
  const [t, set] = useState(textOf(l)), r = useRef(null), was = textOf(l); useEffect(() => set(was), [was, l]); useEffect(() => { if (now && !document.activeElement?.closest?.('.rows')) r.current.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [now]);
  const key = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const k = t.slice(0, e.target.selectionStart).trim().split(/\s+/).filter(Boolean).length; if (t.trim() !== was) act.text(i, t); else if (k > 0 && k < l.words.length) act.cut(i, k); };
  return <li ref={r} className={(now ? 'now ' : '') + (picked ? 'picked' : '')}><div className="r1"><button type="button" className="hear" aria-label={'Oír desde: ' + was} onClick={() => { pick(); act.hearLine(i); }}><Ico n="play" />{clock(l.words[0].a)}</button><input value={t} aria-label={'Frase ' + (i + 1)} spellCheck="true" onFocus={pick} onChange={(e) => set(e.target.value)} onKeyDown={key} onBlur={() => act.text(i, t)} /></div>
    {picked && <div className="r2"><button type="button" onClick={() => act.here(i)} title="La frase empieza donde va sonando">Empieza aquí</button><button type="button" onClick={() => act.move(i, -.1)}>Antes</button><button type="button" onClick={() => act.move(i, .1)}>Después</button><button type="button" disabled={!i} onClick={() => act.join(i)}>Unir con la de arriba</button><button type="button" onClick={() => act.lose(i)}>Quitar</button><small>Enter en medio de la frase la parte en dos.</small></div>}</li>;
}
function Fix({ m }) {
  const [now, set] = useState(-1), [picked, pick] = useState(-1), [paste, open] = useState(!m.song.lines.length), [text, write] = useState(m.song.sheet || ''), lines = m.song.lines;
  useFrame(() => { const t = position() + .1; let n = -1; lines.forEach((l, i) => { if (l.words[0].a <= t) n = i; }); set(n); }, [lines]);
  return <main className="fix">
    <div className="tools"><Btn on={paste} onClick={() => open(!paste)}>Pegar la letra correcta</Btn><button type="button" disabled={!lines.length} title="Tocas una tecla cuando empieza cada frase" onClick={() => act.tapStart()}>Marcar a toque</button><button type="button" disabled={!m.undo.length} onClick={act.undo}>Deshacer</button><button type="button" onClick={act.add}>Agregar frase</button><button type="button" disabled={!lines.length} title="La letra con sus tiempos, para otros programas" onClick={act.export}>Bajar .lrc</button>
      <label>Volver a oírla en <select value={m.song.lang || ''} onChange={(e) => act.listen(e.target.value)} disabled={m.hears !== 'si'}>{TONGUES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label></div>
    {paste && <div className="paste"><textarea value={text} onChange={(e) => write(e.target.value)} placeholder="Pega aquí la letra, una frase por renglón" aria-label="La letra correcta" /><div><button type="button" className="big" disabled={!text.trim()} onClick={() => { if (act.paste(text)) open(false); }}>{m.song.heard.length ? 'Ponerle los tiempos' : 'Marcarla a toque'}</button><p>{m.song.heard.length ? 'Tus palabras quedan tal cual. Los tiempos salen de la voz.' : 'Suena la canción y tocas la barra espaciadora cuando empieza cada frase.'}</p></div></div>}
    <ol className="rows">{lines.map((l, i) => <Row key={i + '_' + l.words[0].a} l={l} i={i} now={i === now} picked={i === picked} pick={() => pick(i)} />)}</ol>
  </main>;
}
function Tap({ m }) {
  const { rows, marks } = m.tap, k = marks.length;
  return <div className="tap" role="dialog" aria-label="Marcar a toque"><h2>{m.on ? 'La canción está sonando' : 'La canción está en pausa'}</h2><p className="how">Cuando oigas que empieza la frase grande, pulsa el botón amarillo. Si la voz tarda en entrar, adelanta tocando la onda.</p>
    <div className="deck"><button type="button" id="tplay" className={m.on ? 'on' : ''} aria-label={m.on ? 'Pausa' : 'Tocar'} onClick={act.toggle}><Ico n={m.on ? 'pause' : 'play'} /></button><Line m={m} go={act.tapSeek} /></div>
    <span>Frase {Math.min(k + 1, rows.length)} de {rows.length}</span><p className="was">{k ? rows[k - 1].join(' ') : ''}</p><p className="cur">{k < rows.length ? rows[k].join(' ') : 'Terminaste'}</p><p className="nx">{rows[k + 1]?.join(' ') || ''}</p>
    <button type="button" id="hit" onPointerDown={(e) => { e.preventDefault(); act.tap(); }}>{m.on ? 'Empieza ahora' : 'Tocar la canción'}<small>o la barra espaciadora</small></button><div><button type="button" disabled={!k} onClick={act.tapBack}>Repetir la última</button><button type="button" onClick={act.tapEnd}>{k ? 'Guardar hasta aquí' : 'Cancelar'}</button></div></div>;
}
const Busy = ({ b }) => <div className="busy" role="status"><b>{b.what}{b.soft ? (b.note ? ' · ' + b.note : '…') : b.quiet ? '…' : b.total > 1 ? ' · ' + b.done + ' de ' + b.total : '…'}</b><div><i style={{ width: Math.max(4, b.done / b.total * 100) + '%' }} /></div>{!b.quiet && <button type="button" onClick={act.cancel}>Cancelar</button>}</div>;

function App() {
  const m = useSyncExternalStore(store, read), s = m.song;
  useEffect(() => { act.start(); const key = (e) => { const x = read(); if (!x.song || e.ctrlKey || e.metaKey || e.altKey) return; const typing = e.target.closest?.('input:not([type=range]),textarea,select'); if (typing) return;
    if (e.key === ' ') { e.preventDefault(); if (e.repeat) return; if (x.tap) act.tap(); else act.toggle(); } else if (!x.tap && e.target.type !== 'range' && e.key === 'ArrowLeft') act.step(-1); else if (!x.tap && e.target.type !== 'range' && e.key === 'ArrowRight') act.step(1); else if (e.key === 'Escape') { if (x.tap) act.tapEnd(); else if (x.solo) act.solo(); } };
    // El espacio siempre es tocar o parar, aunque el último clic haya sido en otro botón.
    const up = (e) => { if (e.key === ' ' && read().song && !e.target.closest?.('input,textarea,select')) e.preventDefault(); }; addEventListener('keydown', key); addEventListener('keyup', up); return () => { removeEventListener('keydown', key); removeEventListener('keyup', up); }; }, []);
  return <div className={'app' + (m.solo ? ' solo' : '')}>
    <header><div className="side">{m.view === 'inicio' ? <button type="button" onClick={act.leave}><Ico n="back" />Volver al estudio</button> : m.view === 'corregir' ? <button type="button" onClick={() => act.view('cantar')}><Ico n="back" />Volver al karaoke</button> : <button type="button" onClick={act.library}><Ico n="back" />Tus karaokes</button>}</div>
      {!s && m.count > 0 && <div className="end"><button type="button" onClick={act.library}>Tus karaokes ({m.count})</button></div>}
      {s && <input className="name" key={s.id} defaultValue={s.title} aria-label="Nombre de la canción" onBlur={(e) => act.title(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />}
      {s && <div className="end">{m.view === 'cantar' && <><button type="button" onClick={() => act.view('corregir')}>Corregir la letra</button><button type="button" disabled={!!m.busy} title="Nace una canción nueva con cada instrumento en su canal" onClick={act.daw}>Abrir en el DAW</button><button type="button" onClick={act.solo}><Ico n="full" />Pantalla completa</button></>}</div>}</header>
    {m.view === 'inicio' && <Home m={m} />}{s && m.view === 'cantar' && <Stage m={m} />}{s && m.view === 'corregir' && <Fix m={m} />}
    <div className="over-it">{m.says && <p className={'says' + (m.bad ? ' bad' : '')} role={m.bad ? 'alert' : 'status'}>{m.says}</p>}{m.busy && <Busy b={m.busy} />}</div>
    {s && m.view !== 'inicio' && <footer><Transport m={m} />{m.view === 'cantar' && <><Tune m={m} /><Mixer m={m} /></>}</footer>}{m.solo && <button type="button" className="exit" onClick={act.solo}>Salir</button>}{m.tap && <Tap m={m} />}
  </div>;
}
createRoot(document.getElementById('root')).render(<App />);
