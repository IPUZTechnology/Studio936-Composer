// El mástil para escribir melodía en «Tocar la melodía» (js/teclado-guia.js), en lugar del piano. El dibujo es el mismo de los acordes; aquí solo se decide qué nota baja y cuál sube.
import { useEffect, useRef, useState } from 'react';
import { INST } from './musica.js';
import { Mastil, Riel, trastesParaNotas, useMide } from './Mastil.jsx';

// baja(m) y sube(m): la nota empieza y termina. desliza(): si arrastrar el dedo toca de corrido. manda.enciende(m, sí): alumbra lo que llega de otro teclado.
export function Notas({ inst, baja, sube, desliza, manda }) {
  const [caja, W, H] = useMide(), [start, setStart] = useState(0), [on, setOn] = useState({}), [, otra] = useState(0), dedos = useRef(new Map()), api = useRef(null);
  const A = INST[inst].abierta, span = trastesParaNotas(W, INST[inst].trastes), ini = Math.min(start, INST[inst].trastes - span);
  useEffect(() => { const f = () => otra((n) => n + 1); window.addEventListener('s936-tiple', f); return () => window.removeEventListener('s936-tiple', f); }, []);
  const pon = (i, m) => setOn((o) => ({ ...o, [i]: m })), quita = (m) => setOn((o) => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== m)));
  // De otro teclado: el orden más fino donde quepa, que es donde se puntea.
  manda.enciende = (m, si) => { if (!si) return quita(m); if ([...dedos.current.values()].some((d) => d.m === m)) return; for (let i = A.length - 1; i >= 0; i--) if (m >= A[i] && m - A[i] <= INST[inst].trastes) return pon(i, m); };
  const sitio = (e) => { const x = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-midi]'); return x && caja.current.contains(x) ? { m: +x.dataset.midi, i: +x.dataset.orden } : null; };
  const suelta = (e) => { const d = dedos.current.get(e.pointerId); if (!d) return; dedos.current.delete(e.pointerId); quita(d.m); sube(d.m); };
  const toca = (e, s) => { dedos.current.set(e.pointerId, s); pon(s.i, s.m); baja(s.m); api.current?.vibra(s.i); };
  useEffect(() => { window.addEventListener('pointerup', suelta); window.addEventListener('pointercancel', suelta); return () => { window.removeEventListener('pointerup', suelta); window.removeEventListener('pointercancel', suelta); }; });
  return <><div className="mastil" ref={caja} onPointerDown={(e) => { const s = sitio(e); if (!s) return; e.preventDefault(); toca(e, s); }} onPointerMove={(e) => { const d = dedos.current.get(e.pointerId); if (!d || !desliza()) return; const s = sitio(e); if (s && s.m !== d.m) { suelta(e); toca(e, s); } }}>
    {W > 0 && H > 60 && <Mastil notas {...{ inst, W, H, v: A.map((a, i) => (on[i] == null ? null : on[i] - a)), start: ini, span, api }} />}</div>
    {W > 0 && span < INST[inst].trastes && <Riel {...{ inst, v: A.map((a, i) => (on[i] == null ? null : on[i] - a)), start: ini, span, mover: setStart }} />}</>;
}
