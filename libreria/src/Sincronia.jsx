// El aviso de arriba: si todo está a salvo, qué falta por subir o qué hay sin guardar. Va en la pantallita de los mandos, junto al idioma y la ayuda.
// Quien sabe es js/suite-pro-library.js (sync); aquí solo se muestra. Lo que se ve es corto; completo, al pasar por encima y para quien usa lector de pantalla.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { M, useMotor } from './piezas.jsx';

const CLOUD = 'M7 18a4.500 4.500 0 0 1-.6-8.960A6 6 0 0 1 18 10.500a3.800 3.800 0 0 1-.5 7.500z', IN = { salvo: 'M9 13.500l2.200 2.200 4-4.200', sube: 'M12 16.500v-5m-2.300 2.300L12 11.500l2.300 2.300', graba: 'M12 12.200a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z', lejos: 'M5 4l14 16', cuenta: 'M5 4l14 16', guardar: 'M12 11v3m0 2.200v.1', falta: 'M12 11v3m0 2.200v.1', escoge: 'M12 11v3m0 2.200v.1', mal: 'M12 11v3m0 2.200v.1' };
export function Sync() {
  useMotor(); const [at, setAt] = useState(null);
  useEffect(() => { const find = () => { const n = document.querySelector('.s936util'); if (n) setAt(n); else setTimeout(find, 400); }; find(); }, []);
  if (!at) return null; const s = M.sync(), save = s.kind === 'guardar';
  const go = () => { if (save) { window.Studio936AppBridge?.saveLocal?.(); M.fresh(); } else if (s.kind === 'cuenta') { window.Studio936Library.open({ tab: 'cloud' }); M.ask({ type: 'account' }); } else window.Studio936Library.open({ tab: 'cloud' }); };
  return createPortal(<button type="button" id="s936Sync" className={'is-' + s.kind} title={s.long} aria-label={s.text + '. ' + s.long} onClick={go}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={CLOUD} /><path className="in" d={IN[s.kind]} /></svg><span>{s.text}</span></button>, at);
}
