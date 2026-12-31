// El piano: mismas reglas que el mástil, un solo dibujo en píxeles medidos.
import { useEffect, useImperativeHandle, useRef } from 'react';
import { hace, mod } from './musica.js';
import { Flecha, enter, useMide } from './Mastil.jsx';
const B = [0, 2, 4, 5, 7, 9, 11], N = [1, 3, null, 6, 8, 10, null];
export const LO = 36, OCT = 4; // de Do 2 a Do 6
export function Teclado({ v, c, start, span, onSpan, poner, api }) {
  const [ref, W, H] = useMide(), caben = W < 560 ? 1 : W < 980 ? 2 : 3, brillo = useRef({}); useEffect(() => { if (W) onSpan(caben); }, [caben, W]);
  useImperativeHandle(api, () => ({ vibra(_, m) { const e = brillo.current[m]; if (e?.animate) e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1200, easing: 'ease-out' }); } }));
  const total = span * 7 + 1, w = W / total, top = Math.max(34, H * .16), alto = H - top - 10, wn = w * .6, an = alto * .62, de = LO + start * 12, tapa = Math.min(H * .06, 14);
  const blancas = Array.from({ length: total }, (_, i) => ({ m: de + 12 * Math.floor(i / 7) + B[i % 7], x: i * w })), negras = Array.from({ length: total - 1 }, (_, i) => (N[i % 7] == null ? null : { m: de + 12 * Math.floor(i / 7) + N[i % 7], x: (i + 1) * w - wn / 2 })).filter(Boolean);
  const letra = (m, h, x, y, r) => <g className={'nota k-' + h.k} transform={`translate(${x} ${y})`}><circle ref={(e) => { brillo.current[m] = e; }} className="halo" r={r * 1.6} opacity="0" /><circle className="bola" r={r} /><text y={r * .34} fontSize={r * .95}>{h.nota}</text></g>;
  return <div className="mastil" ref={ref}>{W > 0 && H > 60 && <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Teclado">
    <defs><linearGradient id="bl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b9c2c2" /><stop offset=".12" stopColor="#f1f3ef" /><stop offset=".93" stopColor="#fffef9" /><stop offset="1" stopColor="#c9cfcd" /></linearGradient><linearGradient id="ne" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#07090a" /><stop offset=".86" stopColor="#30383c" /><stop offset=".9" stopColor="#596469" /><stop offset="1" stopColor="#101516" /></linearGradient><linearGradient id="laca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b3236" /><stop offset=".45" stopColor="#0a0d0e" /><stop offset="1" stopColor="#000" /></linearGradient><linearGradient id="haz" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
    <rect width={W} height={H} rx="14" fill="url(#laca)" /><text className="marca" x={W / 2} y={top * .56}>Studio 9:36</text><rect y={top - 7} width={W} height="7" fill="#8e1f28" /><rect y={top - 2} width={W} height="4" fill="#3b0a10" />
    {blancas.map(({ m, x }) => { const on = v.includes(m), h = hace(m, c), r = Math.min(24, w * .36); return <g key={m} className={'tecla k-' + h.k} role="button" tabIndex="0" aria-pressed={on} aria-label={'Tecla ' + h.nota + ' ' + (Math.floor(m / 12) - 1)} data-guia={'tecla-' + m} onClick={() => poner(m)} onKeyDown={enter(() => poner(m))}>
      <rect x={x + 1} y={top + (on ? 4 : 0)} width={w - 2} height={alto} rx="5" fill="url(#bl)" />{on && <><rect x={x + 1} y={top + 4} width={w - 2} height={alto} rx="5" fill="var(--k)" opacity=".38" /><path d={`M${x + 1} ${top + 2}h${w - 2}v9h${2 - w}z`} opacity=".35" />{letra(m, h, x + w / 2, top + alto - r - 14, r)}</>}{!on && mod(m) === 0 && <text className="do" x={x + w / 2} y={top + alto - 14}>{'Do ' + (m / 12 - 1)}</text>}</g>; })}
    {negras.map(({ m, x }) => { const on = v.includes(m), h = hace(m, c), r = Math.min(20, wn * .42); return <g key={m} className={'tecla k-' + h.k} role="button" tabIndex="0" aria-pressed={on} aria-label={'Tecla negra ' + h.nota} data-guia={'tecla-' + m} onClick={() => poner(m)} onKeyDown={enter(() => poner(m))}>
      <rect x={x + 5} y={top} width={wn} height={an + 6} rx="5" fill="#000" opacity=".35" /><rect x={x} y={top - 1} width={wn} height={an + (on ? 4 : 0)} rx="4" fill="url(#ne)" /><rect x={x + wn * .14} y={top} width={wn * .72} height={an * (on ? .9 : .86)} rx="3" fill="#fff" opacity=".07" />{on && <><rect x={x} y={top - 1} width={wn} height={an + 4} rx="4" fill="var(--k)" opacity=".5" />{letra(m, h, x + wn / 2, top + an - r - 12, r)}</>}</g>; })}
    <rect y={top} width={W} height={tapa} fill="#000" opacity=".28" pointerEvents="none" />
  </svg>}</div>;
}
export function RielTeclas({ v, c, start, span, mover }) {
  const [ref, W] = useMide(), H = 44, w = W / (OCT * 7), max = OCT - span, va = (e) => mover(Math.max(0, Math.min(max, Math.round((e.clientX - ref.current.getBoundingClientRect().left) / W * OCT - span / 2))));
  return <div className="riel"><button className="b paso" aria-label="Más grave" data-guia="octava-menos" disabled={start <= 0} onClick={() => mover(start - 1)}><Flecha /></button><div className="tira" ref={ref} role="slider" tabIndex="0" aria-label="Octava" aria-valuemin="0" aria-valuemax={max} aria-valuenow={start} onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); mover(Math.max(0, Math.min(max, start + d))); } }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); va(e); }} onPointerMove={(e) => { if (e.buttons) va(e); }}>
    {W > 0 && <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><MiniTeclas w={w} H={H} n={OCT * 7} lo={LO} v={v} c={c} /><rect x={start * 7 * w + 1.5} y="1.5" width={span * 7 * w - 3} height={H - 3} rx="7" className="marco" /></svg>}
  </div><button className="b paso" aria-label="Más aguda" data-guia="octava-mas" disabled={start >= max} onClick={() => mover(start + 1)}><Flecha d /></button></div>;
}
function MiniTeclas({ w, H, n, lo, v, c }) {
  const t = (i) => lo + 12 * Math.floor(i / 7), k = (m) => (v.includes(m) ? 'k-' + hace(m, c).k : '');
  return <>{Array.from({ length: n }, (_, i) => { const m = t(i) + B[i % 7]; return <rect key={m} className={k(m)} x={i * w + .5} y="3" width={w - 1} height={H - 6} rx="2" fill={k(m) ? 'var(--k)' : '#dfe5e3'} />; })}{Array.from({ length: n }, (_, i) => { if (N[i % 7] == null) return null; const m = t(i) + N[i % 7]; return <rect key={m} className={k(m)} x={(i + .7) * w} y="3" width={w * .6} height={H * .55} rx="1.5" fill={k(m) ? 'var(--k)' : '#11181b'} stroke="#11181b" strokeWidth="1" />; })}</>;
}
export function MiniPiano({ v, c, w = 170 }) { return <svg className="mini" width={w} height="70" viewBox={`0 0 ${w} 70`} aria-hidden="true"><MiniTeclas w={w / 14} H={70} n={14} lo={48} v={v} c={c} /></svg>; }
