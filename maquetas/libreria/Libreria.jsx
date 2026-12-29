import { useState } from 'react';
import { Cover, Ico, Key, Wave, Canvas, Inst } from './piezas.jsx';
import { SONGS, MENU, PARTS, STEMS, clock, energy } from './datos.js';

const DO = [['kara', 'Cantar'], ['daw', 'Abrir en el DAW'], ['consola', 'Llevar a la consola'], ['separar', 'Separar instrumentos']];
function Card({ song, now, playing, play, act }) {
  return <article className={'card' + (now ? ' is-now' : '')}>
    <div className="art"><Cover song={song} />
      <button className="big" aria-label={'Tocar ' + song.t} onClick={() => play(song)}><svg viewBox="0 0 24 24"><path d={now && playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z'} /></svg></button>
      {song.dur > 0 && song.bpm > 0 && <div className="acts">{DO.map(([n, t]) => <button key={n} data-tip={t} aria-label={t + ': ' + song.t} onClick={() => act(n, song)}><Ico n={n} /></button>)}</div>}
      {now && playing && <span className="eq" aria-label="Sonando"><i /><i /><i /></span>}</div>
    <h3>{song.t}</h3><p>{song.key ? <>{song.key} · {song.bpm} · {clock(song.dur)}</> : song.a}</p>
  </article>;
}
export function Library({ st, go }) {
  const [tab, setTab] = useState('inicio'), [q, setQ] = useState(''), [rows, setRows] = useState(false), { song, playing, play, act, at, seek } = st, hero = SONGS[0];
  const hit = (s) => !q || (s.t + ' ' + s.a).toLowerCase().includes(q.toLowerCase()), of = (k) => SONGS.filter((s) => s.kinds.includes(k) && hit(s)), card = (s) => <Card key={s.id} song={s} now={s.id === song.id} {...{ playing, play, act }} />;
  const row = (title, k, list) => list.length > 0 && <section className="row" key={title}><header><h2>{title}</h2>{tab === 'inicio' && k && <button className="link" onClick={() => setTab(k)}>Ver todo</button>}</header><div className={'cards' + (rows ? ' is-rows' : '')}>{list.map(card)}</div></section>;
  return <div className="lib">
    <nav className="side" aria-label="Librería"><button className="brand" onClick={() => go('lib')}><img src={st.logo} alt="Studio 9:36" /><span>Librería</span></button>
      {MENU.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setQ(''); }}><Ico n={k} /><span>{t}</span>{!['inicio', 'esc'].includes(k) && <b>{SONGS.filter((s) => s.kinds.includes(k)).length}</b>}</button>)}
      <button className="cloud"><Ico n="nube" /><span><strong>Guardado en tu cuenta</strong>8 canciones · todo al día</span></button></nav>
    <main className="body">
      <div className="top"><button className="back"><Ico n="volver" />Volver · Estudio</button><label className="find"><Ico n="buscar" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca canciones, audios, karaokes o radios" /></label>
        <div className="seg"><button className={rows ? '' : 'on'} aria-label="Tarjetas" onClick={() => setRows(false)}><Ico n="cuadros" /></button><button className={rows ? 'on' : ''} aria-label="Lista" onClick={() => setRows(true)}><Ico n="lista" /></button></div><button className="btn main"><Ico n="mas" />Subir canción</button></div>
      <div className="scroll">
        {tab === 'inicio' && !q && <section className="hero"><Cover song={hero} className="wash" />
          <div className="say"><p>Lo último que trabajaste</p><h1>{hero.t}</h1><p className="meta">{hero.a} · Clave de Sol · Tempo 95 · 5 instrumentos</p><div className="parts">{PARTS.map(([n, w, c], i) => <i key={i} style={{ flexGrow: w, background: c }} title={n} />)}</div><div className="go"><button className="btn main">Seguir componiendo</button><button className="btn" onClick={() => act('kara', hero)}><Ico n="kara" />Cantar</button><button className="btn" onClick={() => { st.pick(hero); go('player'); }}><Ico n="abrir" />Ver en grande</button></div></div>
          <div className="sleeve"><div className="disc"><Cover song={hero} /></div><Cover song={hero} /></div></section>}
        {q ? row('Resultados de «' + q + '»', '', SONGS.filter(hit)) : tab === 'inicio' ? [row('Tus canciones', 'comp', SONGS.slice(1, 8)), row('Para cantar', 'kara', of('kara')), row('Radios y listas', 'radio', [...of('radio'), ...of('rock')])] : tab === 'esc' ? row('Escenario', '', SONGS.slice(0, 3)) : row(MENU.find((m) => m[0] === tab)[1], '', of(tab))}
      </div>
    </main>
    <footer className="bar" style={{ '--c': song.c[1] }}><button className="what" onClick={() => go('player')} aria-label="Ver el reproductor en grande"><Cover song={song} /><span><strong>{song.t}</strong>{song.a}</span></button>
      <div className="keys"><Key icon="inicio" label="Anterior" size={46} onClick={() => st.jump(-1)} /><Key icon={playing ? 'pausa' : 'play'} on={playing} label={playing ? 'Pausa' : 'Tocar'} size={60} onClick={() => st.toggle()} /><Key icon="sigue" label="Siguiente" size={46} onClick={() => st.jump(1)} /></div>
      <div className="line"><span className="t">{clock(st.sec)}</span><Wave song={song} at={at} onSeek={seek} /><span className="t">{clock(song.dur)}</span></div>
      <div className="acts2">{DO.slice(0, 3).map(([n, t]) => <button key={n} data-tip={t} aria-label={t} onClick={() => act(n, song)}><Ico n={n} /><span>{['Cantar', 'DAW', 'Consola'][['kara', 'daw', 'consola'].indexOf(n)]}</span></button>)}</div>
      <label className="vol"><Ico n="vol" /><input type="range" defaultValue="78" aria-label="Volumen" /></label></footer>
  </div>;
}
export function Player({ st, go }) {
  const { song, playing, at, act } = st, [mix, setMix] = useState({ voz: 80, bateria: 85, bajo: 80, guitarra: 70, piano: 65 }), [off, setOff] = useState({});
  let bar = 0; const total = PARTS.reduce((n, p) => n + p[1], 0), pos = st.sec / (song.dur || 1) * total;
  return <div className="player" style={{ '--a': song.c[0], '--b': song.c[1], '--c': song.c[2] }}><Cover song={song} className="wash" />
    <header className="top"><button className="back" onClick={() => go('lib')}><Ico n="volver" />Volver · Librería</button><i /><div className="go">{DO.map(([n, t]) => <button key={n} className={'btn' + (n === 'separar' && song.stems ? ' done' : '')} onClick={() => act(n, song)}><Ico n={n === 'separar' && song.stems ? 'listo' : n} />{n === 'separar' && song.stems ? 'Instrumentos separados' : t}</button>)}</div></header>
    <div className="stage"><div className="round"><Canvas className="halo" draw={(x, w, h, n) => { const R = Math.min(w, h) / 2, r = R * .735, N = 132; x.translate(w / 2, h / 2); for (let i = 0; i < N; i++) { const m = Math.abs(i - N / 2) / (N / 2), e = energy(song, at.current - (1 - m) * .5), v = (playing ? 1 : .22) * ((1 - m) * e[0] + .8 * m * e[2] + .25 * e[1]) * (.55 + .45 * Math.sin(i * 1.7 + n / 260)); x.save(); x.rotate(i / N * Math.PI * 2 + Math.PI); x.fillStyle = m < .5 ? song.c[2] : song.c[1]; x.globalAlpha = .45 + .55 * v; x.beginPath(); x.roundRect(-2, r, 4, 3 + v * R * .25, 2); x.fill(); x.restore(); } x.setTransform(1, 0, 0, 1, 0, 0); }} /><div className={'vinyl' + (playing ? ' spin' : '')}><Cover song={song} /></div></div>
      <div className="info"><h1>{song.t}</h1><p className="meta">{song.a}</p><p className="facts">{song.key && <span>Clave <b>{song.key}</b></span>}{song.bpm > 0 && <span>Tempo <b>{song.bpm}</b></span>}<span>Duración <b>{clock(song.dur)}</b></span></p>
        {song.stems && <div className="mix">{STEMS.map(([k, t]) => <div key={k} className={off[k] ? 'off' : ''}><button aria-pressed={!off[k]} aria-label={(off[k] ? 'Encender ' : 'Callar ') + t} onClick={() => setOff({ ...off, [k]: !off[k] })}><Inst id={k} /><span>{t}</span></button><input type="range" value={off[k] ? 0 : mix[k]} aria-label={'Volumen de ' + t} onChange={(e) => { setMix({ ...mix, [k]: +e.target.value }); setOff({ ...off, [k]: false }); }} style={{ '--v': (off[k] ? 0 : mix[k]) + '%' }} /></div>)}</div>}</div></div>
    <footer><div className="parts named">{PARTS.map(([n, w, c], i) => { const from = bar; bar += w; const now = pos >= from && pos < bar; return <button key={i} className={now ? 'on' : ''} style={{ flexGrow: w, '--p': c }} onClick={() => st.seek(from / total * song.dur + .1)}>{n}</button>; })}</div>
      <div className="line"><Wave song={song} at={at} color={song.c[2]} onSeek={st.seek} /></div>
      <div className="deckline"><span className="t">{clock(st.sec)}</span><div className="keys"><Key icon="inicio" label="Al principio" size={56} onClick={() => st.seek(0)} /><Key icon="atras" label="Atrás" size={56} onClick={() => st.seek(Math.max(0, at.current - 5))} /><Key icon={playing ? 'pausa' : 'play'} on={playing} label={playing ? 'Pausa' : 'Tocar'} size={76} onClick={() => st.toggle()} /><Key icon="sigue" label="Adelante" size={56} onClick={() => st.seek(at.current + 5)} /><Key icon="otra" on={st.loop} label="Repetir" size={56} onClick={() => st.setLoop(!st.loop)} /></div><span className="t">{clock(song.dur)}</span></div></footer>
  </div>;
}
