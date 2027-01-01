// El mástil: un solo dibujo en píxeles medidos. Trastes, cuerdas, notas y zonas de toque salen de las mismas cuentas, así nada se corre en el iPad.
import { useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { INST, hace } from './musica.js';
export function useMide(por) {
  const ref = useRef(null), [m, set] = useState([0, 0]);
  useLayoutEffect(() => { const e = ref.current, ve = () => { const w = Math.floor(e.clientWidth), h = Math.floor(e.clientHeight); set((a) => (a[0] === w && a[1] === h ? a : [w, h])); }; ve(); const o = new ResizeObserver(ve); o.observe(e); return () => o.disconnect(); }, [por]);
  return [ref, m[0], m[1]];
}
export const enter = (fn) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
const azar = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const alto = (f) => 1 - 2 ** (-f / 12);
const MADERA = { guitar: ['#3d251b', '#25140e', '#120a07'], ukulele: ['#6e4229', '#4a2918', '#2b170d'], bass: ['#b98a55', '#a2733f', '#7d5429'], tiple: ['#54301f', '#371d12', '#1c0e08'] };
const cejilla = (v) => { const p = v.map((f, i) => [f, i]).filter(([f]) => f > 0); if (p.length < 2) return null; const lo = Math.min(...p.map(([f]) => f)), s = p.filter(([f]) => f === lo).map(([, i]) => i); return s.length > 1 && s[s.length - 1] - s[0] > 1 && !v.slice(s[0], s[s.length - 1] + 1).includes(0) && p.length > 3 ? [lo, s[0], s[s.length - 1]] : null; };

// Cuántos trastes caben, con lo medido: se sabe antes de dibujar, así al cambiar de instrumento no hay un primer cuadro equivocado.
const partes = (W) => { const cab = W < 620 ? 88 : 124, cuerpo = W < 620 ? 0 : Math.round(Math.min(280, W * .19)); return [cab, cuerpo]; };
export const trastesQueCaben = (W) => { const [cab, cuerpo] = partes(W); return Math.max(5, Math.min(9, Math.round((W - cab - cuerpo) / 118))); };
export function Mastil({ inst, W, H, v, c, start, span, poner, puntear, api }) {
  const I = INST[inst], ref = useRef(null), n = I.abierta.length, id = useId(), url = (x) => `url(#${id}${x})`, cuerdas = useRef([]), brillo = useRef([]);
  const [cab, cuerpo] = partes(W), x1 = W - cab, x0 = cuerpo, largo = x1 - x0, mar = Math.max(18, H * .07), gap = (H - 2 * mar - 26) / (n - .2), y = (i) => mar + gap * (i + .4), abajo = mar + gap * (n - .2);
  const fx = (f) => x1 - largo * (alto(f) - alto(start)) / (alto(start + span) - alto(start)), mitad = (f) => (fx(f) + fx(f - 1)) / 2;
  const vetas = useMemo(() => { const r = azar(inst.length * 97 + 5); return Array.from({ length: 34 }, () => { const a = r(), l = r() * .5 + .3, x = r(); return [a, x, l, r() * 5 - 2.5, r()]; }); }, [inst]);
  // Vibrar: solo se mueve el trazo de esa cuerda.
  useImperativeHandle(api, () => ({ vibra(i) {
    const p = cuerdas.current[i], g = brillo.current[i]; if (!p) return; if (g?.animate) g.animate([{ opacity: .95 }, { opacity: 0 }], { duration: 1100, easing: 'ease-out' });
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; const f = v[i] || 0, a = f > start && f <= start + span ? mitad(f) - 14 : f > start + span ? x0 : W - 4, t0 = performance.now(), Y = y(i), k = p.dataset.k = Math.random();
    const va = (t) => { if (!p.isConnected || +p.dataset.k !== k) return; const s = (t - t0) / 1000, m = Math.min(7, gap * .13) * Math.exp(-3.1 * s) * Math.sin(s * 95), fin = s > 1.5; [[p, 0], ...[...p.parentNode.querySelectorAll('[data-dy]')].map((q) => [q, +q.dataset.dy])].forEach(([q, dy]) => q.setAttribute('d', fin ? `M0 ${Y + dy}H${W}` : `M0 ${Y + dy}Q${a / 2} ${Y + dy + m * 2} ${a} ${Y + dy}H${W}`)); if (fin) return; requestAnimationFrame(va); }; requestAnimationFrame(va);
  } }));
  const ult = useRef(null), pasa = (e) => { const Y = e.clientY - ref.current.getBoundingClientRect().top, a = ult.current; ult.current = Y; for (let i = 0; i < n; i++) if (a == null ? Math.abs(Y - y(i)) < gap / 2 : (a - y(i)) * (Y - y(i)) < 0) puntear(i); };
  const cu = Math.min(cuerpo * .5, H * .2), caja = `M-9 -9H${cuerpo - cu}Q${cuerpo} 0 ${cuerpo} ${cu}V${H - cu}Q${cuerpo} ${H} ${cuerpo - cu} ${H + 9}H-9Z`;
  const bar = cejilla(v), R = Math.min(25, gap * .43, largo / span * .4), M = MADERA[inst], trastes = Array.from({ length: span }, (_, i) => start + i + 1), grueso = (i) => (inst === 'ukulele' ? [2.4, 3.2, 2.8, 2.3][i] : inst === 'tiple' ? [4.4, 3.7, 3.1, 1.8][i] : inst === 'bass' ? 7.5 - i * 1.2 : [5.4, 4.5, 3.7, 3.1, 2.6, 2.2][i]);
  const de = inst === 'tiple' ? 'Orden' : 'Cuerda', trio = inst === 'tiple' ? Math.max(5, Math.min(9, gap * .15)) : 0; // el tiple: la gruesa en el centro y una delgada a cada lado
  const punto = (i, X, f) => { const h = hace(I.abierta[i] + f, c); return <g key={'p' + i} className={'dedo k-' + h.k} transform={`translate(${X} ${y(i)})`}><circle ref={(e) => { brillo.current[i] = e; }} className="halo" r={R * 1.55} opacity="0" /><circle r={R} className="bola" /><ellipse cx={-R * .2} cy={-R * .45} rx={R * .55} ry={R * .28} fill="#fff" opacity=".35" /><text y={R * .34} fontSize={R * .95}>{h.nota}</text></g>; };
  return <svg ref={ref} data-inst={inst} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={'Mástil: ' + I.n}>
    <defs>
      <linearGradient id={id + 'm'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={M[0]} /><stop offset=".5" stopColor={M[1]} /><stop offset="1" stopColor={M[2]} /></linearGradient>
      <linearGradient id={id + 'fr'}><stop offset="0" stopColor="#6e7476" /><stop offset=".35" stopColor="#f7f8f6" /><stop offset=".6" stopColor="#b9bfc0" /><stop offset="1" stopColor="#4d5355" /></linearGradient>
      <linearGradient id={id + 'hue'}><stop offset="0" stopColor="#cfc3a2" /><stop offset=".4" stopColor="#fffbee" /><stop offset="1" stopColor="#b8a981" /></linearGradient>
      <linearGradient id={id + 'ent'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".7" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".65" /></linearGradient>
      <linearGradient id={id + 'tapa'} x1="0" y1="0" x2="1" y2="1">{(inst === 'guitar' ? ['#e3b274', '#c08443'] : inst === 'tiple' ? ['#efcf98', '#cf9a58'] : inst === 'ukulele' ? ['#b56f38', '#7e4520'] : ['#8c2f1f', '#3a100b']).map((k, i) => <stop key={k} offset={i} stopColor={k} />)}</linearGradient>
      <radialGradient id={id + 'hoyo'}><stop offset="0" stopColor="#050303" /><stop offset=".85" stopColor="#170c07" /><stop offset="1" stopColor="#2e1a0f" /></radialGradient>
      <radialGradient id={id + 'nacar'} cx=".35" cy=".3"><stop offset="0" stopColor="#fff" /><stop offset=".6" stopColor="#d5e4e0" /><stop offset="1" stopColor="#9fb4b4" /></radialGradient>
      <clipPath id={id + 'cc'}><path d={caja} /></clipPath><linearGradient id={id + 'somb'}><stop offset="0" stopColor="#1a0d05" stopOpacity=".5" /><stop offset=".35" stopColor="#1a0d05" stopOpacity="0" /><stop offset=".86" stopColor="#1a0d05" stopOpacity="0" /><stop offset="1" stopColor="#1a0d05" stopOpacity=".45" /></linearGradient>
    </defs>
    {cuerpo > 0 && <g clipPath={url('cc')}><rect width={cuerpo} height={H} fill={url('tapa')} />{vetas.slice(0, 22).map(([a, , , , o], i) => <path key={i} d={`M0 ${a * H}H${cuerpo}`} stroke="#5b2f10" strokeOpacity={.06 + o * .14} />)}
      {inst === 'bass' ? [.2, .62].map((k) => <g key={k} transform={`translate(${cuerpo * k} ${mar})`}><rect width={cuerpo * .2} height={abajo - mar} rx="8" fill="#0c0c0d" stroke="#3b3b3d" />{[0, 1, 2, 3].map((i) => <circle key={i} cx={cuerpo * .1} cy={y(i) - mar} r="6" fill="#a9b0b2" />)}</g>)
        : (() => { const X = cuerpo * .5, Y = (mar + abajo) / 2, r = Math.min(cuerpo * .37, H * .36); return <g><circle cx={X} cy={Y} r={r + 15} fill="none" stroke="#1c4a48" strokeWidth="9" /><circle cx={X} cy={Y} r={r + 15} fill="none" stroke="#ffe3ae" strokeWidth="7" strokeDasharray="3 5" /><circle cx={X} cy={Y} r={r + 7} fill="none" stroke="#2a140a" strokeWidth="3" /><circle cx={X} cy={Y} r={r + 22} fill="none" stroke="#2a140a" strokeWidth="2.5" /><circle cx={X} cy={Y} r={r} fill={url('hoyo')} /></g>; })()}<rect width={cuerpo} height={H} fill={url('somb')} /><path d={caja} fill="none" stroke={inst === 'bass' ? '#1b0907' : '#f0ddb4'} strokeWidth="7" /><path d={caja} fill="none" stroke="#2a140a" strokeWidth="3" /></g>}
    <rect x={x0} y={mar + 7} width={W - x0} height={abajo - mar} rx="8" fill="#000" opacity=".45" />
    <rect x={x0} y={mar} width={largo} height={abajo - mar} fill={url('m')} />
    {vetas.map(([a, x, l, d, o], i) => { const Y = mar + 4 + a * (abajo - mar - 8), X = x0 + x * largo * .7, Z = Math.min(x1, X + l * largo); return <path key={i} d={`M${X} ${Y}Q${(X + Z) / 2} ${Math.max(mar + 2, Math.min(abajo - 2, Y + d * 2))} ${Z} ${Y}`} fill="none" stroke={i % 3 ? '#000' : '#d79a6a'} strokeOpacity={i % 3 ? .15 + o * .25 : .05 + o * .1} strokeWidth={1 + o * 1.5} />; })}
    <path d={`M${x0} ${mar + 1}H${x1}`} stroke="#fff" strokeOpacity=".25" strokeWidth="2" />
    {trastes.filter((f) => I.marcas.includes(f)).flatMap((f) => (inst === 'bass' ? [<rect key={f} x={mitad(f) - 11} y={mar + gap * .75} width="22" height={abajo - mar - gap * 1.5} rx="3" fill={url('nacar')} opacity=".85" />] : (f === 12 ? [1, n - 3] : [n / 2 - 1]).map((k) => <circle key={f + '-' + k} cx={mitad(f)} cy={y(k) + gap / 2} r={Math.min(9, gap * .17)} fill={url('nacar')} opacity=".9" />)))}
    {trastes.map((f) => <rect key={f} x={fx(f) - 2.5} y={mar} width="5" height={abajo - mar} rx="1.5" fill={url('fr')} />)}
    <path d={`M${x1} ${mar - 6}H${W - 16}Q${W} ${mar - 6} ${W} ${mar + 10}V${abajo - 10}Q${W} ${abajo + 6} ${W - 16} ${abajo + 6}H${x1}Z`} fill="#141c1f" stroke="#33434a" />
    {start === 0 ? <rect x={x1 - 5} y={mar - 3} width="12" height={abajo - mar + 6} rx="3" fill={url('hue')} /> : <rect x={x1 - 2.5} y={mar} width="5" height={abajo - mar} fill={url('fr')} />}
    {bar && bar[0] > start && bar[0] <= start + span && <rect className="ceja" x={mitad(bar[0]) - R * .62} y={y(bar[1]) - R * .9} width={R * 1.24} height={y(bar[2]) - y(bar[1]) + R * 1.8} rx={R * .62} />}
    {v.map((f, i) => <g key={i} opacity={f == null ? .4 : 1}>{trio > 0 && [-trio, trio].map((dy) => <g key={dy}><path d={`M0 ${y(i) + dy + 3}H${x1}`} stroke="#000" strokeOpacity=".4" strokeWidth="1.6" /><path data-dy={dy} d={`M0 ${y(i) + dy}H${W}`} fill="none" stroke="#f1f3f1" strokeWidth="1.7" /></g>)}<path d={`M0 ${y(i) + 5}H${x1}`} stroke="#000" strokeOpacity=".45" strokeWidth={grueso(i)} /><path ref={(e) => { cuerdas.current[i] = e; }} d={`M0 ${y(i)}H${W}`} fill="none" stroke={i < I.entorchadas ? '#c9ae7f' : '#e9ecec'} strokeWidth={grueso(i)} />{i < I.entorchadas && <path d={`M0 ${y(i)}H${x1}`} stroke="#5d4522" strokeWidth={grueso(i)} strokeDasharray="1.2 2" strokeOpacity=".7" />}</g>)}
    {v.map((f, i) => (f > start && f <= start + span ? punto(i, mitad(f), f) : null))}
    {trastes.map((f) => <text key={f} className={'num' + (I.marcas.includes(f) ? ' si' : '')} x={mitad(f)} y={abajo + 24}>{f}</text>)}
    {v.map((f, i) => { const X = x1 + cab * .32, Z = x1 + cab * .76, r = Math.min(20, gap * .4, cab * .19), h = hace(I.abierta[i], c); return <g key={i}>
      <g className={'aire' + (f === 0 ? ' k-' + h.k : '')} role="button" tabIndex="0" aria-pressed={f === 0} aria-label={`${de} ${n - i} al aire`} data-guia={`aire-${n - i}`} onClick={() => poner(i, f === 0 ? null : 0)} onKeyDown={enter(() => poner(i, f === 0 ? null : 0))}><rect x={x1 + 6} y={y(i) - gap / 2} width={cab * .48} height={gap} fill="transparent" />{f === 0 && <circle ref={(e) => { brillo.current[i] = e; }} className="halo" cx={X} cy={y(i)} r={r * 1.5} opacity="0" />}<circle className="bola" cx={X} cy={y(i)} r={r} /><text x={X} y={y(i) + r * .34} fontSize={r * .95}>{h.nota}</text></g>
      <g className="muda" role="button" tabIndex="0" aria-pressed={f == null} aria-label={`Callar ${de.toLowerCase()} ${n - i}`} data-guia={`callar-${n - i}`} onClick={() => poner(i, null)} onKeyDown={enter(() => poner(i, null))}><rect x={x1 + cab * .54} y={y(i) - gap / 2} width={cab * .44} height={gap} fill="transparent" /><circle cx={Z} cy={y(i)} r={r} /><path d={`M${Z - r * .35} ${y(i) - r * .35}l${r * .7} ${r * .7}m0 ${-r * .7}l${-r * .7} ${r * .7}`} /></g></g>; })}
    {v.map((_, i) => trastes.map((f) => <rect key={i + '-' + f} className="toque" role="button" tabIndex="-1" aria-label={`${de} ${n - i}, traste ${f}`} aria-pressed={v[i] === f} data-guia={`cuerda-${n - i}-traste-${f}`} x={fx(f)} y={y(i) - gap / 2} width={Math.max(1, fx(f - 1) - fx(f))} height={gap} onClick={() => poner(i, v[i] === f ? null : f)} />))}
    {cuerpo > 0 && <rect className="rasgueo" role="img" aria-label="Pasa el dedo por las cuerdas" data-guia="rasguear" width={cuerpo} height={H} fill="transparent" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); ult.current = null; pasa(e); }} onPointerMove={(e) => { if (ult.current != null) pasa(e); }} onPointerUp={() => { ult.current = null; }} onPointerCancel={() => { ult.current = null; }} />}
  </svg>;
}
// El mástil entero, chiquito: se arrastra el marco para escoger desde qué traste se ve.
export function Riel({ inst, v, c, start, span, mover }) {
  const I = INST[inst], [ref, W] = useMide(), H = 44, tot = I.trastes, max = tot - span, x = (f) => W * (1 - f / tot), g = (H - 10) / I.abierta.length, va = (e) => { const f = (1 - (e.clientX - ref.current.getBoundingClientRect().left) / W) * tot; mover(Math.max(0, Math.min(max, Math.round(f - span / 2)))); };
  return <div className="riel"><button className="b paso" aria-label="Hacia los trastes altos" data-guia="traste-mas" disabled={start >= max} onClick={() => mover(start + 1)}><Flecha /></button>
    <div className="tira" ref={ref} role="slider" tabIndex="0" aria-label="Traste inicial" data-guia="traste-inicial" aria-valuemin="0" aria-valuemax={max} aria-valuenow={start} onKeyDown={(e) => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); mover(Math.max(0, Math.min(max, start + d))); } }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); va(e); }} onPointerMove={(e) => { if (e.buttons) va(e); }}>
      {W > 0 && <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><rect y="3" width={W} height={H - 6} rx="5" fill={MADERA[inst][1]} />{Array.from({ length: tot }, (_, i) => <path key={i} d={`M${x(i + 1)} 3V${H - 3}`} stroke="#c9d1d2" strokeOpacity=".4" />)}{I.marcas.map((f) => <circle key={f} cx={x(f - .5)} cy={H / 2} r="3" fill="#dfe9e6" opacity=".6" />)}
        <rect x={x(start + span)} y="1.5" width={x(start) - x(start + span)} height={H - 3} rx="7" className="marco" />
        {v.map((f, i) => (f > 0 ? <circle key={i} className={'k-' + hace(I.abierta[i] + f, c).k} cx={x(f - .5)} cy={5 + g * (i + .5)} r="3.6" fill="var(--k)" /> : null))}</svg>}
    </div><button className="b paso" aria-label="Hacia la cejuela" data-guia="traste-menos" disabled={start <= 0} onClick={() => mover(start - 1)}><Flecha d /></button></div>;
}
export const Flecha = ({ d }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} /></svg>;
// El dibujo de cada forma, con sus notas de verdad.
export function Mini({ inst, v, c, w = 132 }) {
  const I = INST[inst], n = I.abierta.length, H = 70, p = v.filter((f) => f > 0), hi = Math.max(0, ...p), s = hi > 4 ? Math.min(...p) - 1 : 0, sp = Math.max(4, hi - s), a = 14, z = w - 18, f = (k) => z - (z - a) * (k - s) / sp, g = (H - 12) / (n - 1), y = (i) => 6 + g * i;
  return <svg className="mini" width={w} height={H + 18} viewBox={`0 0 ${w} ${H + 18}`} aria-hidden="true"><rect x={a} y="1" width={z - a} height={H - 2} rx="3" fill="#2b1a12" />{Array.from({ length: sp + 1 }, (_, k) => <path key={k} d={`M${f(s + k)} 1V${H - 1}`} stroke={k || s ? '#8d8073' : '#fff6dc'} strokeWidth={k || s ? 1.2 : 4} />)}
    {v.map((q, i) => <g key={i}>{(inst === 'tiple' ? [-3, 0, 3] : [0]).map((d) => <path key={d} d={`M${a} ${y(i) + d}H${z}`} stroke="#e8dcc8" strokeOpacity={q == null ? .25 : d ? .45 : .7} strokeWidth={d ? .8 : 1.3} />)}{q == null ? <path d={`M${z + 7} ${y(i) - 3}l6 6m0-6l-6 6`} stroke="#93a5a9" strokeWidth="1.6" /> : <circle className={'k-' + hace(I.abierta[i] + q, c).k} cx={q ? f(q - .5) : z + 10} cy={y(i)} r={q ? 5 : 3.6} fill={q ? 'var(--k)' : 'none'} stroke="var(--k)" strokeWidth="1.8" />}</g>)}
    <text x={f(s + .5)} y={H + 14} className="num">{s + 1}</text></svg>;
}
