// El símbolo de Calíope, el que va en el estudio: su llegada de verdad (caliope/src), con una canción inventada. Aquí las cuerdas suenan, pero no abren nada.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { T } from '../../caliope/src/textos.mjs';
import { Llegada, Sello } from '../../caliope/src/Llegada.jsx';
import '../../caliope/src/caliope.css';
const t = T(false), m = t.mira, mira = { musica: { t: m.mismo('Coro', 'Verso 1', 'Am7')[0] }, letra: { t: m.letra[0] }, sonido: { t: m.sinGrabar[0] }, produccion: { t: m.pocos(95, '0:50')[0] } };
function App() {
  const [vez, setVez] = useState(0), otra = () => setVez((v) => v + 1);
  return <div className="cal">{vez ? <Llegada key={vez} t={t} titulo="Luna de enero" mira={mira} abre={otra} pregunta={otra} cerrar={() => setVez(0)} envia="↑" /> : <main className="telon"><i className="cara"><Sello /></i><h1>Calíope</h1><button type="button" className="b prin" onClick={otra}>Que salga a escena</button><small>Arriba, como se ve en el botón pequeño.</small></main>}</div>;
}
createRoot(document.getElementById('raiz')).render(<App />);
