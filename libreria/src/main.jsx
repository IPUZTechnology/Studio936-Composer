// La Librería y el reproductor de 9:36 Studio, en React. Lo que pasa por detrás está en js/suite-pro-library.js.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { M, KeyInk, see, useMotor } from './piezas.jsx';
import { Library } from './Libreria.jsx';
import { Player, Mini } from './Reproductor.jsx';
import { Dialog, Menu } from './Dialogos.jsx';
import { diseno, portada } from './portadas.mjs';
import { infoOf, tags } from '../../karaoke/src/archivos.mjs';
import { reproductor } from './canales.js';
import { apart } from './mesa.js';
import { Console, deskKey, deskUp, busy, free, bring } from './Consola.jsx';
import { Looper, loopKey } from './Looper.jsx';
import { APLICACION, Novedad } from './Novedades.jsx';
import { Sync } from './Sincronia.jsx';
import { seVe, VERSION } from '../../legal/src/datos.mjs';
import { constancia } from '../../legal/src/constancia.mjs';

function App() {
  useMotor(); const [big, setBig] = useState(false), [albumId, album] = useState(null), [menu, setMenu] = useState(null), [over, setOver] = useState(false), [desk, setDesk] = useState(false), [loop, setLoop] = useState(null), shown = M.isOpen && !M.mini, isBig = big && !!M.now;
  const app = { isBig, tight: innerWidth <= 600, albumId, album, menu: setMenu, big: setBig, leave: () => window.Studio936Library.close(), fromStudio: desk === 'studio', loop, looper() { setMenu(null); setBig(false); setDesk(false); setLoop({}); }, leaveLoop() { const back = M.door?.looper; setLoop(null); if (back) window.Studio936Library.close(); }, dj(x, stay) { setMenu(null); setLoop(null); setBig(false); setDesk(!!x && (desk || true)); if (!x && desk === 'studio' && !stay) return window.Studio936Library.close(); if (x && x.kind) bring(x); }, async edit(x) { await M.openComposition(x.id); } };
  useEffect(() => { if (shown && M.door) { setMenu(null); setBig(false); if (M.door.looper) { setDesk(false); setLoop(M.door.looper); } else { setLoop(null); setDesk('studio'); } } }, [shown, M.door]);
  useEffect(() => { if (!shown) { setBig(false); setMenu(null); setDesk(false); setLoop(null); free(); } }, [shown]);
  useEffect(() => { if (!shown) return; const key = (e) => {
    if (document.querySelector('.t-legal[open],.ss-box')) return; // encima está el texto de los términos: las teclas son suyas
    if (document.querySelector('#s936KaraokeMp3:not([style*="none"])')) return; const typing = e.target.closest?.('input:not([type=range]),textarea,select');
    if (loop && !M.dialog) { const r = loopKey(e); if (r) { e.preventDefault(); e.stopPropagation(); if (r === 'leave') app.leaveLoop(); } return; }
    if (desk && !menu && !M.dialog && (e.key === 'Escape' ? !busy() : !typing)) { if (e.key === 'Escape') { e.stopPropagation(); return app.dj(null); } if (!(e.key === ' ' && e.target.closest?.('button')) && deskKey(e)) { e.preventDefault(); e.stopPropagation(); } return; }
    if (e.key === 'Escape') { e.stopPropagation(); if (menu) setMenu(null); else if (document.querySelector('.l-box.is-busy')) return; else if (M.dialog) M.shut(); else if (isBig) setBig(false); else if (desk) return; else if (albumId && M.tab === 'albums') album(null); else app.leave(); }
    else if (e.key === ' ' && !typing && !e.target.closest?.('button,[role=dialog]') && M.now) { e.preventDefault(); e.stopPropagation(); M.toggle(); } };
    document.addEventListener('keydown', key, true); document.addEventListener('keyup', deskUp, true); return () => { document.removeEventListener('keydown', key, true); document.removeEventListener('keyup', deskUp, true); }; }, [shown, isBig, menu, albumId, desk, loop]);
  if (!M.isOpen) return null;
  return <><KeyInk />{M.mini ? <Mini /> : <div className={'l-full' + (M.job ? ' is-working' : '')} onDragOver={(e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget)) setOver(false); }} onDrop={async (e) => { e.preventDefault(); setOver(false); if (loop) return; const got = await M.importFiles([...e.dataTransfer.files]); if (got.length) { if (desk) return bring(see('audios', got[0])); setBig(false); M.go('audios'); } }}>
    {(M.job || M.karaokeBusy) && <div className="l-job" role="status">{M.job ? 'Haciendo el audio de «' + (M.find('compositions', M.job.id)?.title || '') + '»' : M.karaokeBusy.text}<i><b style={{ width: Math.round(((M.job || M.karaokeBusy).part || 0) * 100) + '%' }} /></i></div>}{loop ? <Looper app={app} /> : desk ? <Console app={app} /> : isBig ? <Player app={app} /> : <Library app={app} />}{over && <div className="l-over">Suelta aquí tus audios</div>}</div>}{shown && <Dialog app={app} />}{menu && <Menu m={menu} shut={() => setMenu(null)} />}</>;
}
window.Studio936LibreriaApp = { apart, diseno, portada, tags, infoOf };
M.setStems(reproductor()); M.mount((n) => createRoot(n).render(<App />), seVe() ? { versions: VERSION, proof: constancia } : null);
if (APLICACION) { const n = document.createElement('div'); n.id = 's936Novedad'; document.body.append(n); createRoot(n).render(<Novedad />); }
const spot = document.createElement('div'); spot.hidden = true; document.body.append(spot); createRoot(spot).render(<Sync />);
