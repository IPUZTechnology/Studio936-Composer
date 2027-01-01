import './falso.js';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { M, KeyInk, useMotor } from '../../libreria/src/piezas.jsx';
import { Library } from '../../libreria/src/Libreria.jsx';
import { Dialog, Menu } from '../../libreria/src/Dialogos.jsx';
const WAY = { inicio: 'recent', menu: 'recent', revision: 'review', cuentas: 'accounts', reportes: 'reports', conexiones: 'links', gasto: 'spend', planes: 'plans' }, NAME = Object.fromEntries(Object.entries(WAY).filter(([k]) => k !== 'menu').map(([k, v]) => [v, k]));
const go = () => { const t = WAY[location.hash.slice(1)]; if (t && t !== M.tab) M.go(t); }; go(); addEventListener('hashchange', go);
function App() {
  useMotor(); const [albumId, album] = useState(null), [menu, setMenu] = useState(null), app = { albumId, album, menu: setMenu, big() {}, leave() {}, looper() {}, dj() {}, edit() {} };
  useEffect(() => { const h = NAME[M.tab]; if (h && (h !== 'inicio' || (location.hash && location.hash !== '#menu'))) history.replaceState(null, '', '#' + h); }, [M.tab]);
  return <><KeyInk /><div className="l-full"><Library app={app} /></div><Dialog app={app} />{menu && <Menu m={menu} shut={() => setMenu(null)} />}</>;
}
createRoot(document.getElementById('s936LibraryPanel')).render(<App />);
