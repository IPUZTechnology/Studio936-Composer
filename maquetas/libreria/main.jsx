import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import logo from '../../docs/icon/Logo2_studio936_ico.png';
import { SONGS } from './datos.js'; import { Library, Player } from './Libreria.jsx'; import { Console } from './Consola.jsx'; import './estilo.css';

function App() {
  const VIEWS = { libreria: 'lib', player: 'player', consola: 'consola' }, read = () => VIEWS[location.hash.slice(1)] || 'lib';
  const [view, setView] = useState(read), [song, setSong] = useState(SONGS[0]), [playing, setPlaying] = useState(true), [loop, setLoop] = useState(true), [sec, setSec] = useState(47), [note, setNote] = useState(''), [deckSong, setDeck] = useState('sur'), at = useRef(47), wait = useRef(0);
  useEffect(() => { const h = () => setView(read()); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  useEffect(() => { if (!playing) return; let last = performance.now(); const i = setInterval(() => { const n = performance.now(); at.current += (n - last) / 1000; last = n; if (song.dur && at.current >= song.dur) at.current = 0; setSec(at.current); }, 60); return () => clearInterval(i); }, [playing, song]);
  const go = (v) => { location.hash = Object.keys(VIEWS).find((k) => VIEWS[k] === v); setView(v); }, seek = (t) => { at.current = Math.min(t, song.dur || t); setSec(at.current); }, pick = (s) => { if (s.id !== song.id) { setSong(s); at.current = 0; setSec(0); } setPlaying(true); };
  const say = (t) => { setNote(t); clearTimeout(wait.current); wait.current = setTimeout(() => setNote(''), 3200); };
  const act = (n, s) => { if (n === 'consola') { setDeck(s.id); go('consola'); } else say(n === 'kara' ? `Aquí se abre el karaoke de «${s.t}».` : n === 'daw' ? `Aquí se abre «${s.t}» en el DAW, con cada instrumento en su canal.` : s.stems ? `«${s.t}» ya tiene sus instrumentos separados.` : `Aquí se separa «${s.t}» en voz, batería, bajo, guitarra y piano.`); };
  const st = { logo, song, playing, at, sec, loop, setLoop, seek, pick, act, deckSong, play: (s) => s.id === song.id ? setPlaying(!playing) : pick(s), toggle: () => setPlaying(!playing), jump: (d) => pick(SONGS[(SONGS.indexOf(song) + d + SONGS.length) % SONGS.length]) };
  const V = { lib: Library, player: Player, consola: Console }[view];
  return <><V st={st} go={go} />{note && <div className="note" role="status">{note}</div>}</>;
}
createRoot(document.getElementById('app')).render(<App />);
