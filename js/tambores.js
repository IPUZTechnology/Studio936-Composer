// El panel de batería: se empieza con la boca (Cántalo), con un ritmo listo o tocando los tambores, y se afina en la cuadrícula.
// Los ritmos y su lógica viven en js/ritmos.js; los golpes grabados, en js/bateria-real.js. Aquí están la pantalla, el reloj y ponerla en el canal.
(function () {
  'use strict';
  const NP = () => window.Studio936Compas?.pasos?.() || 16; // semicorcheas del compás de la canción: dieciséis, o doce en el bambuco y el pasillo
  const GR = () => window.Studio936Compas?.ahora?.().pulso || 4; // semicorcheas de cada tiempo: en 6/8 son dos grupos de seis
  const fit = (p) => (p && p.hits ? R.medida(R.clean(p), NP()) : R.medida(R.blank(p), NP()));
  const R = window.Studio936Ritmos, I = window.Studio936RitmosIdea, LANE = 'bateria', T = () => window.Studio936TrackRecorder, chart = () => window.Studio936SuiteProChart, B = () => window.Studio936Bateria, bridge = () => window.Studio936AppBridge || {}, ctx = () => window.__studio936AudioCtx;
  const NAME = Object.fromEntries(R.PIECES), KEYS = { KeyA: 'kick', KeyS: 'snare', KeyD: 'hatClosed', KeyF: 'hatOpen', KeyG: 'crash', KeyH: 'ride', KeyJ: 'tomHigh', KeyK: 'tomMid', KeyL: 'tomLow', KeyP: 'aro', KeyQ: 'conga', KeyW: 'tumba', KeyE: 'bongo', KeyR: 'cowbell', KeyT: 'claves', KeyY: 'shaker', KeyU: 'guiro', KeyI: 'tambourine', KeyO: 'clap', KeyZ: 'cajonGrave', KeyX: 'cajonAgudo', KeyC: 'cajonSuave', KeyV: 'palmaSeca', KeyB: 'palmaSorda' }, LETTER = Object.fromEntries(Object.entries(KEYS).map(([k, v]) => [v, k.slice(3)]));
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (tag === 'button') e.type = 'button'; return e; };
  const btn = (txt, title, fn, cls) => { const b = el('button', cls, txt); if (title) { b.title = title; b.setAttribute('aria-label', title); } b.onclick = () => fn(b); return b; };
  const copy = (p) => JSON.parse(JSON.stringify(p)), bpm = () => Number(chart()?.getCurrentChartBpm?.()) || Number(bridge().getBpm?.()) || 95;
  const parts = () => { try { return window.Studio936Pentagram.parts(); } catch (_) { return []; } };

  // ── El sonido ── La electrónica es la de la app; las demás, golpes grabados. La percusión siempre es la grabada.
  function hit(c, dest, id, vel, when, kit) {
    if (kit === 'electronic' && R.KIT.includes(id) && id !== 'aro') { bridge().onOtherAudio?.({ ctx: c, chart: dest, bus: dest, raw: true }, () => bridge().playDrum(id, vel, { kit }, when)); return true; }
    return !!B()?.hit(c, dest, id, { vel, when, kit: kit === 'electronic' ? 'studio' : kit, roomOut: dest });
  }
  const load = (kit, c = ctx()) => (c && B() ? Promise.all([B().loadKit(c, kit === 'electronic' ? 'studio' : kit), B().trae(c, R.AFRICA)]) : Promise.resolve());
  // El ritmo convertido en audio, del largo exacto de la parte. La consola de DJ lo pide a su tempo y en su propio audio.
  async function render(p, bars, tempo = bpm(), c = ctx()) {
    await load(p.kit, c); const step = 60 / tempo / 4, rate = c.sampleRate, off = new OfflineAudioContext(2, Math.round(bars * NP() * step * rate), rate), out = off.createGain(); out.connect(off.destination);
    R.expand(p, bars).forEach((h) => hit(off, out, h.id, h.vel, h.at * step, p.kit)); const b = await off.startRendering(); let top = 0;
    for (let k = 0; k < 2; k++) for (const v of b.getChannelData(k)) top = Math.max(top, Math.abs(v)); if (top < 1e-4) throw new Error('muda');
    if (top > .94) for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] *= .94 / top; } return b;
  }

  // ── Los dibujos ──
  const GRAD = `<defs><linearGradient id="tbShell" x1="0" x2="1"><stop offset="0" stop-color="#06292c"/><stop offset=".22" stop-color="#1d9d97"/><stop offset=".36" stop-color="#8ff5ea"/><stop offset=".5" stop-color="#17837f"/><stop offset="1" stop-color="#042022"/></linearGradient>
<linearGradient id="tbHoop" x1="0" x2="1"><stop offset="0" stop-color="#6b7679"/><stop offset=".3" stop-color="#fbffff"/><stop offset=".55" stop-color="#98a4a7"/><stop offset="1" stop-color="#4a5355"/></linearGradient>
<linearGradient id="tbSteel" x1="0" x2="1"><stop offset="0" stop-color="#525c5f"/><stop offset=".28" stop-color="#eef6f7"/><stop offset=".5" stop-color="#8d989b"/><stop offset=".8" stop-color="#c9d3d5"/><stop offset="1" stop-color="#3e4648"/></linearGradient>
<radialGradient id="tbHead" cx=".42" cy=".35" r=".8"><stop offset="0" stop-color="#fffdf6"/><stop offset=".7" stop-color="#e2ddd0"/><stop offset="1" stop-color="#aaa595"/></radialGradient>
<radialGradient id="tbFront" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#2b3437"/><stop offset=".6" stop-color="#101618"/><stop offset="1" stop-color="#050809"/></radialGradient>
<linearGradient id="tbBrass" x1="0" x2="1" y1="0" y2=".3"><stop offset="0" stop-color="#8a5c12"/><stop offset=".2" stop-color="#f1c65a"/><stop offset=".34" stop-color="#fff4c4"/><stop offset=".48" stop-color="#d79e34"/><stop offset=".7" stop-color="#f3cf6d"/><stop offset="1" stop-color="#7d500c"/></linearGradient></defs>`;
  const E = (x, y, rx, ry, more) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" ${more}/>`, L = (x1, y1, x2, y2, w) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="url(#tbHoop)" stroke-width="${w || 5}" stroke-linecap="round"/>`;
  const rod = (x, y1, y2, w) => `<rect x="${x - (w || 5) / 2}" y="${y1}" width="${w || 5}" height="${y2 - y1}" rx="2" fill="url(#tbHoop)"/>`;
  function drum(x, y, rx, h, fill) {
    const ry = rx * .27, lugs = [-.72, -.25, .25, .72].map((k) => `<rect x="${x + k * rx - 3}" y="${y + ry * Math.sqrt(1 - k * k) + h * .2}" width="6" height="${h * .55}" rx="3" fill="url(#tbHoop)" stroke="#00000055"/>`).join('');
    return `<path d="M${x - rx} ${y}v${h}a${rx} ${ry} 0 0 0 ${rx * 2} 0v${-h}z" fill="url(#${fill || 'tbShell'})"/>${lugs}<path d="M${x - rx} ${y + h}a${rx} ${ry} 0 0 0 ${rx * 2} 0" fill="none" stroke="url(#tbHoop)" stroke-width="7"/>${E(x, y, rx, ry, 'fill="url(#tbHead)" stroke="url(#tbHoop)" stroke-width="7"')}${E(x, y, rx * .52, ry * .52, 'fill="none" stroke="#00000014" stroke-width="2"')}`;
  }
  function plate(x, y, rx, tilt) {
    const ry = rx * .2; return `<g transform="rotate(${tilt || 0} ${x} ${y})">${E(x, y + 4, rx, ry, 'fill="#5a3a08"')}${E(x, y, rx, ry, 'fill="url(#tbBrass)"')}${[.84, .68, .52, .38].map((k) => E(x, y, rx * k, ry * k, 'fill="none" stroke="#7a4d0a55" stroke-width="1.300"')).join('')}${E(x, y - ry * .3, rx * .2, ry * .5, 'fill="url(#tbBrass)" stroke="#7a4d0a88"')}<circle cx="${x}" cy="${y - ry * .75}" r="4" fill="#dfe7e9"/></g>`;
  }
  // piece: lo que se toca. ring: el brillo que sale con el golpe.
  const piece = (id, art, x, y, rx, ry, lx, ly) => `<g class="tb-p${/^(tom|snare)/.test(id) ? ' tb-in' : ''}" data-hit="${id}" role="button" tabindex="0" aria-label="${NAME[id]}">${art}<ellipse class="tb-ring" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/><g class="tb-tag"><text x="${lx}" y="${ly}">${NAME[id]}</text><text class="tb-key" x="${lx}" y="${ly + 17}">${LETTER[id]}</text></g></g>`;
  const KITART = () => `<svg class="tb-kit s936vi-keep" viewBox="0 0 900 440" role="group" aria-label="Tambores">${GRAD}
<ellipse cx="450" cy="408" rx="410" ry="26" fill="#000" opacity=".45"/>
${rod(196, 78, 390)}${L(196, 372, 158, 404)}${L(196, 372, 234, 404)}${rod(722, 84, 390)}${L(722, 372, 684, 404)}${L(722, 372, 760, 404)}${rod(112, 196, 396)}${L(112, 380, 76, 406)}${L(112, 380, 148, 406)}${rod(268, 262, 388)}${L(268, 372, 232, 402)}${L(268, 372, 304, 402)}
${piece('crash', plate(196, 74, 112, -9), 196, 74, 118, 32, 196, 30)}${piece('ride', plate(722, 80, 128, 9), 722, 80, 134, 36, 722, 32)}
${rod(414, 138, 214, 8)}${rod(500, 138, 214, 8)}
${piece('kick', `<circle cx="456" cy="296" r="114" fill="url(#tbShell)"/><circle cx="456" cy="296" r="108" fill="none" stroke="url(#tbHoop)" stroke-width="9"/><circle cx="456" cy="296" r="101" fill="url(#tbFront)"/>${[30, 75, 120, 165, 210, 255, 300, 345].map((a) => `<rect x="450" y="178" width="12" height="20" rx="3" fill="url(#tbHoop)" stroke="#0006" transform="rotate(${a} 456 296)"/>`).join('')}<circle cx="456" cy="296" r="84" fill="none" stroke="#26e8e0" stroke-opacity=".35" stroke-width="1.500"/><text class="tb-logo" x="456" y="306">936</text><text class="tb-logo2" x="456" y="327">STUDIO</text>`, 456, 296, 112, 112, 456, 358)}
${piece('tomHigh', drum(394, 116, 64, 60), 394, 116, 68, 20, 394, 114)}${piece('tomMid', drum(522, 116, 70, 66), 522, 116, 74, 22, 522, 114)}
${rod(628, 262, 400)}${rod(790, 262, 400)}${piece('tomLow', drum(709, 244, 88, 124), 709, 244, 92, 26, 709, 242)}
${piece('snare', drum(268, 248, 84, 50, 'tbSteel'), 268, 248, 88, 26, 268, 246)}
${piece('hatClosed', plate(112, 206, 88) + plate(112, 194, 88), 112, 197, 94, 24, 112, 158)}</svg>`;
  // La percusión, en línea como los íconos de los canales.
  const ART = {
    conga: '<path d="M17 10q-6 17 2 34h10q8-17 2-34z"/><ellipse cx="24" cy="10" rx="7" ry="2.500"/><path d="M14.500 20q9.500 4 19 0"/>', tumba: '<path d="M14 9q-8 18 2 35h16q10-17 2-35z"/><ellipse cx="24" cy="9" rx="10" ry="3"/><path d="M11 20q13 5 26 0"/>',
    bongo: '<path d="M6 16l2 17q6 3 12 0l2-17M24 16l2 17q8 4 14 0l2-17"/><ellipse cx="14" cy="16" rx="8" ry="3"/><ellipse cx="33" cy="16" rx="9" ry="3.500"/>', cowbell: '<path d="M17 13h14l6 22H11z"/><ellipse cx="24" cy="35" rx="13" ry="4"/><path d="M20 13V8h8v5"/>',
    claves: '<path d="M8 32 34 10l4 5-26 22zM12 12l27 22-4 5L8 17z"/>', shaker: '<ellipse cx="17" cy="15" rx="9" ry="11" transform="rotate(-30 17 15)"/><path d="M23 24l13 18"/><path d="M13 11l1 2M18 9l1 2M20 16l1 2M14 18l1 2"/>',
    guiro: '<path d="M6 30q-2-8 7-11l22-8q8-1 7 6t-8 9L13 36q-6 1-7-6z"/><path d="M16 19l4 12M21 17l4 12M26 15l4 12M31 14l4 11"/>', tambourine: '<circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="11"/><path d="M22 5h4M22 43h4M5 22v4M43 22v4M10 9l3 3M35 36l3 3M38 9l-3 3M10 39l3-3" stroke-width="3"/>',
    clap: '<path d="M16 41 8 27l3-2 6 7-6-17 3-1 7 14-4-17 3-1 6 16 0-15h3l3 19-3 10zM35 12l3-4M38 18l5-2M33 6V2"/>', aro: '<ellipse cx="23" cy="24" rx="17" ry="7"/><path d="M6 24v10q17 10 34 0V24M12 19 43 8"/>', hatOpen: '<path d="M4 18q20-9 40 0-20 4-40 0zM4 27q20 9 40 0-20-4-40 0zM24 4v40"/>'
  };
  const VASO = (w, y) => `<path d="M${24 - w} ${y}q-3 16 4 26h${2 * w - 8}q7-10 4-26"/><ellipse cx="24" cy="${y}" rx="${w}" ry="3.500"/>`, HAND = '<path d="M34 3l-5 7M40 7l-7 5"/>', SHUT = '<path d="M17 5h14"/>', TIMB = (w) => `<path d="M${24 - w} 16v14q${w} 6 ${2 * w} 0V16"/><ellipse cx="24" cy="16" rx="${w}" ry="4.500"/><path d="M24 34v10M16 44h16M31 13 43 4"/>`, RASP = (n) => `<path d="M7 33 38 11l4 5L11 38z"/><path d="${[...Array(n)].map((_, i) => `M${13 + i * 5} ${29 - i * 3.500}l4 5`).join('')}"/>`;
  Object.assign(ART, { congaQuemado: VASO(8, 14) + HAND, congaTapada: VASO(8, 14) + SHUT, bongoBajo: '<path d="M10 17l3 18q11 5 22 0l3-18"/><ellipse cx="24" cy="17" rx="14" ry="5"/>', bongoTapado: ART.bongo + SHUT, timbal: TIMB(12), timbalBajo: TIMB(17), cascara: '<path d="M8 14v16q16 7 32 0V14"/><path d="M8 14q16 7 32 0M12 24 44 38"/>', campana: '<path d="M18 9h12l8 27H10z"/><ellipse cx="24" cy="36" rx="14" ry="4.500"/>', llamador: VASO(7, 18), alegre: VASO(10, 12), alegreQuemado: VASO(10, 14) + HAND, alegreTapado: VASO(10, 14) + SHUT, alegreBajo: VASO(10, 12) + '<path d="M24 20v10M20 26l4 5 4-5"/>', tambora: '<path d="M10 12v24M38 12v24"/><path d="M10 12h28M10 36h28M10 12l7 24 7-24 7 24 7-24"/>', tamboraPalo: '<path d="M10 16v20h28V16zM10 16l7 20 7-20 7 20 7-20M6 5l22 8"/>', guacharaca: RASP(5), guacharacaCorta: RASP(2), cajonGrave: '<path d="M12 6h24v36H12z"/><circle cx="24" cy="29" r="7"/>', cajonAgudo: '<path d="M12 6h24v36H12z"/><path d="M16 11h16M17 15l3 3M24 14v5M31 15l-3 3"/>', cajonSuave: '<path d="M12 6h24v36H12z"/><path d="M19 13v3M24 12v3M29 13v3"/>', palmaSeca: ART.clap, palmaSorda: ART.clap.replace('M35 12l3-4M38 18l5-2M33 6V2', '') + SHUT, maracon: '<ellipse cx="24" cy="16" rx="12" ry="13"/><path d="M24 29v16M19 13l1 2M25 10l1 2M28 18l1 2M21 21l1 2"/>' });
  // Los africanos: el yembé es una copa; los dundunes, barriles acostados de tres tamaños con su palo.
  const COPA = '<path d="M11 10q1 13 9 18l-4 15h16l-4-15q8-5 9-18"/><ellipse cx="24" cy="10" rx="13" ry="4"/><path d="M14 18l6 8M34 18l-6 8M24 15v11"/>', BARRIL = (r) => `<path d="M12 ${26 - r}h24M12 ${26 + r}h24"/><ellipse cx="12" cy="26" rx="${r * .45}" ry="${r}"/><path d="M36 ${26 - r}a${r * .45} ${r} 0 010 ${2 * r}M18 ${26 - r}l6 ${2 * r}M30 ${26 - r}l-6 ${2 * r}M2 8l9 13"/>`, CONOS = (k) => `<path d="M14 14l-8 22h14zM34 ${8 + k}l-6 ${16 - k}h12zM14 14q8-10 20 ${k - 6}"/>`;
  Object.assign(ART, { yembe: COPA, yembeBajo: COPA + '<path d="M40 24v12M36 32l4 5 4-5"/>', yembePalmada: COPA + HAND, dundun: BARRIL(15), sangban: BARRIL(11), kenkeni: BARRIL(8), hierro: '<path d="M15 10q9-5 18 0l3 27q-12 6-24 0zM24 8v31M4 44l12-9"/>', shekere: '<path d="M21 4h6v11q12 4 12 15 0 14-15 14T9 30q0-11 12-15z"/><path d="M11 24l26 13M37 24L11 37M15 19l18 24M33 19L15 43"/>', agogo: CONOS(0), agogoBajo: CONOS(4), hablador: '<path d="M10 8h28L27 24l11 16H10l11-16zM15 8l9 32M33 8l-9 32M24 8v32"/>' });
  Object.assign(ART, { cajaAbierto: VASO(9, 12), cajaQuemado: VASO(9, 14) + HAND, cajaFondo: VASO(9, 12) + '<path d="M24 20v10M20 26l4 5 4-5"/>', cajaCanto: VASO(9, 14) + SHUT });
  // El cajón, de frente: abajo el grave, arriba el golpe seco y en medio las yemas. Las palmas, a los lados.
  const CAJONART = () => { const tag = (id, x, y) => `<g class="tb-tag"><text x="${x}" y="${y}">${NAME[id]}</text><text class="tb-key" x="${x}" y="${y + 17}">${LETTER[id]}</text></g>`, zone = (id, d, x, y) => `<g class="tb-p" data-hit="${id}" role="button" tabindex="0" aria-label="${NAME[id]}"><path class="tb-zone" d="${d}"/>${tag(id, x, y)}</g>`,
      hand = (id, x) => `<g class="tb-p" data-hit="${id}" role="button" tabindex="0" aria-label="${NAME[id]}"><circle cx="${x}" cy="222" r="92" fill="url(#tbFrontC)" stroke="url(#tbHoopC)" stroke-width="5"/><g class="tb-hand" transform="translate(${x - 58} 146) scale(2.420)">${ART[id]}</g><ellipse class="tb-ring" cx="${x}" cy="222" rx="96" ry="96"/>${tag(id, x, 342)}</g>`, veta = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<path d="M${348 + i * 24} 62q${i % 2 ? 9 : -8} 90 ${i % 3 - 1} 170t${i % 2 ? -5 : 6} 160" fill="none" stroke="#5b2e0c" stroke-opacity="${.13 + (i % 3) * .06}" stroke-width="${1.2 + (i % 4) * .8}"/>`).join('');
    return `<svg class="tb-kit s936vi-keep" viewBox="0 0 900 440" role="group" aria-label="Cajón y palmas"><defs><radialGradient id="tbFrontC" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#2b3437"/><stop offset=".6" stop-color="#101618"/><stop offset="1" stop-color="#050809"/></radialGradient><linearGradient id="tbHoopC" x1="0" x2="1"><stop offset="0" stop-color="#6b7679"/><stop offset=".3" stop-color="#fbffff"/><stop offset=".55" stop-color="#98a4a7"/><stop offset="1" stop-color="#4a5355"/></linearGradient><linearGradient id="tbWood" x1="0" x2="1" y1="0" y2=".5"><stop offset="0" stop-color="#f0b768"/><stop offset=".4" stop-color="#d98f3f"/><stop offset="1" stop-color="#a9601f"/></linearGradient><linearGradient id="tbWoodSide" x1="0" x2="1"><stop offset="0" stop-color="#6d3a12"/><stop offset="1" stop-color="#36190a"/></linearGradient><linearGradient id="tbWoodTop" x1="0" x2="1"><stop offset="0" stop-color="#9c5a20"/><stop offset="1" stop-color="#c98039"/></linearGradient></defs>
<ellipse cx="462" cy="410" rx="230" ry="20" fill="#000" opacity=".5"/><path d="M566 54l44-26v352l-44 24z" fill="url(#tbWoodSide)"/><path d="M334 54l44-26h232l-44 26z" fill="url(#tbWoodTop)"/><rect x="334" y="54" width="232" height="350" rx="5" fill="url(#tbWood)"/>${veta}<rect x="334" y="54" width="232" height="350" rx="5" fill="none" stroke="#4a2508" stroke-width="3"/>
${[[344, 64], [450, 64], [556, 64], [344, 394], [450, 394], [556, 394], [344, 174], [556, 174], [344, 284], [556, 284]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.400" fill="url(#tbHoopC)" stroke="#0007"/>`).join('')}<text class="tb-burn" x="450" y="374">936</text>
${zone('cajonAgudo', 'M352 72h196v82H352z', 450, 110)}${zone('cajonSuave', 'M352 162h196v62H352z', 450, 190)}${zone('cajonGrave', 'M352 232h196v154H352z', 450, 290)}${hand('palmaSorda', 170)}${hand('palmaSeca', 740)}</svg>`; };
  const PADS = ['hatOpen', 'aro', ...R.PERC], CORE = ['crash', 'ride', 'hatOpen', 'hatClosed', 'tomHigh', 'tomMid', 'tomLow', 'snare', 'kick'];

  const CSS = `
.s936tb{position:fixed;inset:0;z-index:99990;display:flex;flex-direction:column;gap:12px;padding:max(12px,env(safe-area-inset-top)) 22px max(14px,env(safe-area-inset-bottom));overflow-y:auto;background:radial-gradient(1200px 520px at 38% 22%,#10292c 0,#0a1112 55%,#070a0b 100%);color:#e8f4f2;font:600 14px/1.25 Inter,system-ui,sans-serif}
.s936tb *{box-sizing:border-box}.s936tb :is(button,select){font:inherit;color:#d9e8e5;min-height:40px;padding:0 14px;border-radius:10px;border:0;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.13);cursor:pointer;white-space:nowrap}
.s936tb button:hover{background:rgba(255,255,255,.15)}.s936tb :is(button,select,[tabindex]):focus-visible{outline:2px solid #26e8e0;outline-offset:2px}.s936tb button:disabled{opacity:.4;cursor:default}.s936tb select option{background:#10181a;color:#e8f4f2}
.tb-row{display:flex;align-items:center;flex-wrap:wrap;gap:10px 14px;flex:none}.tb-row h2{margin:0;font-size:21px;font-weight:800;color:#fff;letter-spacing:0;text-transform:none}.tb-push{margin-left:auto}
.s936tb .tb-back{background:none;box-shadow:none;padding:0 8px 0 0;color:#9fd8d1}.tb-field{display:flex;align-items:center;gap:8px;color:#a9bcb8;font-weight:500}
.tb-seg{display:flex;gap:3px;padding:3px;border-radius:12px;background:rgba(0,0,0,.42);box-shadow:inset 0 1px 3px #000}.s936tb .tb-seg button{background:none;box-shadow:none;min-height:34px;padding:0 12px}.s936tb .tb-seg button:hover{background:rgba(255,255,255,.08)}.s936tb .tb-seg button[aria-pressed=true]{background:#26e8e0;color:#04211f;font-weight:800}
.s936tb .is-play{background:#1fae6b;color:#03150c;font-weight:800;min-width:124px}.s936tb .is-play:hover{background:#2cc67d}.s936tb .is-rec[aria-pressed=true]{background:#e2463e;color:#fff}.s936tb .is-put{background:#26e8e0;color:#04211f;font-weight:800;box-shadow:none}.s936tb .is-put:hover{background:#5df3ec}.s936tb .is-mouth{background:rgba(0,255,204,.13);box-shadow:inset 0 0 0 1px rgba(0,255,204,.45);color:#7dffe0;display:flex;align-items:center;gap:8px}
.tb-mid{display:flex;gap:18px;flex:1 1 380px;min-height:326px}.tb-stage{flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:8px}
.s936tb .tb-real{display:flex;align-items:center;gap:11px;flex:none;min-height:54px;padding:7px 13px;text-align:left;white-space:normal;background:linear-gradient(100deg,#0f4746,#12302f);box-shadow:inset 0 0 0 1px rgba(38,232,224,.5)}.s936tb .tb-real:hover{background:linear-gradient(100deg,#15605e,#173f3e)}.tb-real svg{flex:none}.tb-real span{display:flex;flex-direction:column;gap:3px;color:#fff;font-weight:800}.tb-real small{font-size:12.500px;font-weight:500;color:#a9d6d1}.tb-stage>.tb-kit[hidden]{display:none}.tb-zone{fill:#fff;fill-opacity:0;stroke:#fff;stroke-opacity:.16;stroke-width:1.500;stroke-dasharray:3 6}.tb-p.is-hit .tb-zone{fill-opacity:.22;stroke-opacity:.9}.tb-p:focus-visible .tb-zone{stroke:#7dfff4;stroke-opacity:1}.tb-hand{fill:none;stroke:#8ff5ea;stroke-width:1.500;stroke-linecap:round;stroke-linejoin:round}.tb-burn{font:900 40px Inter,system-ui,sans-serif;fill:#4a2508;fill-opacity:.62;text-anchor:middle;letter-spacing:-1px;pointer-events:none}
.tb-kit{flex:1 1 0;min-height:200px;width:100%;touch-action:none;user-select:none;-webkit-user-select:none}.tb-p{cursor:pointer;outline:none}.tb-ring{fill:none;stroke:#7dfff4;stroke-width:4;opacity:0;pointer-events:none}
.tb-p.is-hit .tb-ring{animation:tbring .32s ease-out}.tb-p:focus-visible .tb-ring{opacity:1}@keyframes tbring{0%{opacity:1;stroke-width:12}100%{opacity:0;stroke-width:2}}.tb-p.is-hit{filter:brightness(1.28)}
.tb-tag{pointer-events:none;text-anchor:middle}.tb-tag text{font:700 14px Inter,system-ui,sans-serif;fill:#dff3f0;paint-order:stroke;stroke:#071012;stroke-width:4px}.tb-in .tb-tag text{fill:#17383a;stroke:none}.tb-in .tb-tag .tb-key{fill:#0b7d77}.tb-tag .tb-key{font-size:12px;font-weight:600;fill:#7fd6cd}.tb-logo{font:900 46px Inter,system-ui,sans-serif;fill:#e9fffd;text-anchor:middle;letter-spacing:-2px}.tb-logo2{font:700 12px Inter,system-ui,sans-serif;fill:#26e8e0;text-anchor:middle;letter-spacing:5px}
@media (hover:none){.tb-key,.tb-pad small{display:none}}
.tb-pads{display:flex;gap:8px;flex:none;overflow-x:auto;scrollbar-width:none}.s936tb .tb-pad{flex:1 1 88px;min-width:88px;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 4px;min-height:78px;font-size:12px;border-radius:12px;background:#0e1719;touch-action:manipulation}.tb-pad svg{width:38px;height:38px;fill:none;stroke:#64ece2;stroke-width:1.700;stroke-linecap:round;stroke-linejoin:round}.tb-pad small{font-size:11px;color:#6fa9a2}.s936tb .tb-pad.is-hit{background:#145e5b;box-shadow:inset 0 0 0 2px #7dfff4}
.tb-pads:not(.is-latin) .is-lat,.tb-pads:not(.is-cajon) .is-caj,.tb-pads:not(.is-africa) .is-afr,.tb-pads.is-africa .tb-pad:not(.is-afr):not(.tb-swap),.tb-pads.is-latin .tb-pad:not(.is-lat):not(.tb-swap),.tb-pads.is-cajon .tb-pad:not(.is-caj):not(.tb-swap){display:none}.tb-swaps{flex:0 0 128px;display:flex;flex-direction:column;gap:5px}.s936tb .tb-pads .tb-swaps .tb-pad{flex:1 1 0;min-height:36px;min-width:0;padding:4px 6px;font-size:12px}.s936tb .tb-pads.is-latin>.tb-pad,.s936tb .tb-pads.is-africa>.tb-pad{flex-basis:66px;min-width:70px;font-size:11px;line-height:1.1;white-space:normal;text-align:center}.tb-side{overflow-y:auto;scrollbar-width:thin}.s936tb .tb-swap{white-space:normal;justify-content:center;font-weight:800;color:#ffd98a}.s936tb .tb-swap[aria-pressed=true]{background:#3a2e10;box-shadow:inset 0 0 0 1px #ffc857}
.tb-side{flex:0 0 360px;display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:16px;background:rgba(255,255,255,.045);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);min-height:0}.tb-side h3{margin:0;font-size:15px;color:#fff;letter-spacing:0;text-transform:none}
.s936tb .is-make{background:#ffc857;color:#2a1c00;font-weight:800;display:flex;align-items:center;gap:7px;box-shadow:none}.s936tb .is-make:hover{background:#ffd98a}.tb-side .tb-row{gap:8px}.s936tb .tb-side .tb-row button{padding:0 12px}.tb-side .tb-idea{flex-wrap:nowrap;gap:6px}.s936tb .tb-side .tb-idea button{flex:1 1 auto;justify-content:center;padding:0 8px;font-size:13.500px}.tb-ask{display:flex;flex:none;gap:8px;margin:0}.s936tb .tb-ask input{flex:1 1 0;min-width:0;min-height:40px;padding:0 12px;border:0;border-radius:10px;background:rgba(0,0,0,.4);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);color:#fff;font:inherit;font-weight:500}.s936tb .tb-ask input::placeholder{color:#8fa6a2}.s936tb .tb-ask input:focus{outline:2px solid #26e8e0}
.tb-list{display:flex;flex-direction:column;gap:4px;overflow-y:auto;flex:1 1 0;min-height:140px;scrollbar-width:thin}.tb-genre{display:flex;align-items:center;gap:4px;padding:3px 4px 3px 10px;border-radius:10px}.tb-genre:hover,.tb-genre.is-song{background:rgba(255,255,255,.05)}.tb-genre b{flex:0 0 86px;font-weight:700}.s936tb .tb-genre button{flex:1 1 auto;min-width:0;min-height:36px;padding:0 6px;font-size:13px;background:none;box-shadow:none;color:#a9c9c4}.s936tb .tb-genre button:hover{background:rgba(255,255,255,.1)}.s936tb .tb-genre button[aria-pressed=true]{background:#26e8e0;color:#04211f;font-weight:800}
.tb-say{color:#a9bcb8;font-weight:500;flex:1 1 200px;min-width:0}
.tb-grid{flex:none;display:flex;flex-direction:column;gap:3px;padding:10px 12px;border-radius:14px;background:rgba(0,0,0,.38);box-shadow:inset 0 0 0 1px rgba(255,255,255,.07);overflow-x:auto;touch-action:pan-y;user-select:none;-webkit-user-select:none;outline:none}
.tb-lane{display:flex;align-items:stretch;gap:3px;height:25px;min-width:max-content}.tb-lane>span:first-child{position:sticky;left:-12px;z-index:1;flex:0 0 118px;display:flex;align-items:center;font-size:13px;color:#bcd3cf;background:#080d0e;cursor:pointer;padding-left:4px}.tb-lane>span:first-child:hover{color:#fff}
.tb-c{flex:1 1 0;min-width:17px;border-radius:4px;background:#1a2426;display:flex;align-items:flex-end;overflow:hidden}.tb-c.b{background:#253335}.tb-c.m{margin-left:7px}.tb-c i{flex:1;border-radius:4px;background:#26e8e0;pointer-events:none}.tb-c.now{box-shadow:0 0 0 1px #ffe066}.tb-c.at{outline:2px solid #fff}.tb-lane.is-perc .tb-c i{background:#ffc857}.tb-c.off i{opacity:.3}
.tb-num{height:16px;font-size:11px;color:#7f9995}.tb-num .tb-c{background:none!important;overflow:visible;box-shadow:none;align-items:center}
.tb-menu{position:fixed;z-index:99995;display:flex;flex-direction:column;gap:4px;padding:8px;border-radius:14px;background:#121c1e;box-shadow:0 18px 50px #000c,inset 0 0 0 1px rgba(255,255,255,.15);min-width:250px}.s936tb .tb-menu button{text-align:left;background:none;box-shadow:none}.s936tb .tb-menu button:hover{background:rgba(38,232,224,.16)}
@media (max-width:1180px){.tb-side{flex-basis:366px}.tb-genre b{flex-basis:78px}.tb-side{overflow-y:auto;scrollbar-width:thin;gap:9px}.tb-side>*{flex:none}.tb-side h3:not(:last-of-type){display:none}.tb-list{flex:none;overflow:visible;min-height:0}.tb-tag text{font-size:19px}.tb-tag .tb-key{display:none}.tb-c{min-width:15px}.s936tb{padding-inline:14px}}
@media (max-width:860px){.tb-tag text{font-size:21px}.tb-mid{flex-direction:column;flex:none}.tb-kit{flex:none;height:auto;aspect-ratio:900/440}.tb-side{flex:none}.tb-side{overflow:visible}.tb-push{margin-left:0}.tb-lane{height:30px}.tb-c{min-width:22px}.tb-lane>span:first-child{flex-basis:96px}.s936tb div:has(>.tb-seg){max-width:100%}.tb-seg{max-width:100%;overflow-x:auto;scrollbar-width:none}.tb-seg button{flex:none}}
@media (prefers-reduced-motion:reduce){.tb-p.is-hit .tb-ring{animation:none;opacity:1}}`;

  let S = null; // { p, key, take, undo, box, ui, brush, song, rec, run, src }
  const DRAFT = 's936_tambores_v1', title = () => String(bridge().getTitle?.() || '');
  const part = () => S.parts.find((x) => x.key === S.key) || S.parts[0] || { key: '', label: 'esta parte', bars: 4 };
  const say = (t) => { if (S) S.ui.say.textContent = t; };
  // Una batería por parte (S.set): lo que se afina aquí queda en la parte que se está mirando. Deshacer devuelve las dos cosas.
  const snap = () => copy({ p: S.p, set: S.set, key: S.key });
  function keep() { if (S.set) S.set[S.key] = S.p; try { localStorage.setItem(DRAFT, JSON.stringify({ title: title(), p: S.p, set: S.set, key: S.key, genre: S.genre, src: S.src || null })); } catch (_) {} }
  function change(p, words) { S.undo.push(snap()); if (S.undo.length > 60) S.undo.shift(); S.p = p; keep(); draw(); if (words) say(words); }
  function undo() { const u = S.undo.pop(); if (!u) return; const p = S.p = u.p; S.set = u.set; if (u.key !== S.key) { stop(); S.key = u.key; } load(p.kit).catch(() => {}); keep(); draw(); say('Deshecho.'); }

  // ── Tocar ──
  function flash(id) { if (!S) return; S.box.querySelectorAll('[data-hit="' + id + '"]').forEach((n) => { n.classList.remove('is-hit'); void n.getBoundingClientRect(); n.classList.add('is-hit'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('is-hit'), 170); }); }
  function out() { const c = ctx(); if (!S) return window.Studio936AppBridge?.liveOut?.() || window.__studio936MasterBus || c.destination; if (S.out && S.out.context === c) return S.out; S.out = c.createGain(); S.out.gain.value = .85; S.out.connect(window.__studio936MasterBus || c.destination); return S.out; }
  // Un golpe a mano. Con «Grabar golpes» y sonando, también queda escrito donde cayó.
  function strike(id, vel) {
    const c = ctx(); if (!c || !S) return; c.resume(); vel = vel || .85; const now = c.currentTime; hit(c, out(), id, vel, now, S.p.kit); flash(id);
    const r = S.run; if (!S.rec || !r || now < r.t0 - .12) return; const n = S.p.bars * NP(), pos = (now - r.t0 - Math.min(.2, c.outputLatency || 0)) / r.step, s = R.nearest(S.p, pos); if (!S.pass) { S.undo.push(snap()); S.pass = true; }
    if (S.p.lag?.[id]) delete S.p.lag[id][s % n]; (S.p.hits[id] = S.p.hits[id] || {})[s % n] = Math.round(vel * 100) / 100; delete S.p.name; r.skip.add(id + ':' + Math.round(pos)); keep(); draw();
  }
  // El reloj: programa un poquito adelante y lee el ritmo de ahora, así lo que se cambia se oye enseguida.
  function clock(t0, first) {
    const c = ctx(), r = S.run = { t0, step: 60 / bpm() / 4, i: first || 0, skip: new Set(), marks: [] }; r.timer = setInterval(tick, 25); tick(); requestAnimationFrame(follow); paintPlay();
    function tick() {
      if (!S || S.run !== r) return; const total = part().bars * NP();
      while (r.t0 + r.i * r.step < c.currentTime + .13 + (S.p.lag || S.p.tail ? r.step * .8 : 0)) {
        const s = r.i % total, t = r.t0 + r.i * r.step; if (S.song && r.i >= r.end) break;
        R.at(S.p, s, part().bars).forEach((h) => { if (r.skip.delete(h.id + ':' + r.i)) return; hit(c, out(), h.id, h.vel, t + h.late * r.step, S.p.kit); r.marks.push([t + h.late * r.step, h.id]); });
        if (S.rec && !S.song && s % 4 === 0) click(t, s % NP() === 0); r.marks.push([t, null, s]); r.i++;
      }
    }
    function follow() { if (!S || S.run !== r) return; const now = c.currentTime - (c.outputLatency || 0); while (r.marks.length && r.marks[0][0] <= now) { const m = r.marks.shift(); if (m[1]) flash(m[1]); else cursor(m[2] % (S.p.bars * NP())); } requestAnimationFrame(follow); }
  }
  function click(t, strong) { const c = ctx(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = strong ? 1500 : 1000; g.gain.setValueAtTime(.13, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); o.connect(g); g.connect(window.__studio936MasterBus || c.destination); o.start(t); o.stop(t + .06); }
  function cursor(s) { S.box.querySelectorAll('.tb-c.now').forEach((n) => n.classList.remove('now')); if (s != null) S.box.querySelectorAll('.tb-c[data-s="' + s + '"]').forEach((n) => n.classList.add('now')); }
  async function play(from) {
    if (S.run) stop(); const c = ctx(), me = S; if (!c) return; c.resume(); try { await load(S.p.kit); } catch (_) { say('La batería no cargó. Revisa el internet y prueba otra vez.'); return; } if (S !== me || S.run) return;
    if (S.song) {
      // Con la canción: la toca el Chart, sin su batería ni la que ya esté en el canal, y este reloj se pega al suyo.
      const eng = chart()?.practice, P = part(), t = 60 / bpm() / 4 * P.bars * NP(); S.quiet = eng.quiet(); eng.quiet({ ...S.quiet, bateria: true }); T().skipLane(LANE); let began = 0; const on = () => { began = c.currentTime + .03; };
      addEventListener('studio936:chart-practice-start', on, { once: true }); const ok = eng.start(P.key, true); removeEventListener('studio936:chart-practice-start', on);
      if (ok && began) { clock(began); S.run.end = P.bars * NP(); S.run.loop = () => { const r = S && S.run; if (!r) return; clearInterval(r.timer); clock(c.currentTime + .03); S.run.end = P.bars * NP(); S.run.loop = r.loop; }; void t; addEventListener('studio936:chart-practice-loop', S.loop = () => S && S.run && S.run.loop && S.run.loop()); addEventListener('studio936:chart-practice-stop', S.ended = () => { if (S && S.run) stop(true); }); return; }
      stop(); say('Abre el Chart y ponle acordes a ' + P.label + ' para oírla con la canción.'); return;
    }
    if (S.rec) { const beat = 60 / bpm(), t0 = c.currentTime + .1; for (let i = 0; i < 4; i++) click(t0 + i * beat, !i); say('Uno, dos, tres, cuatro…'); clock(t0 + 4 * beat); setTimeout(() => { if (S === me && S.run && S.rec) say('Toca: cada golpe queda escrito. El ritmo da la vuelta y puedes sumar más.'); }, 4 * beat * 1000); return; }
    clock(c.currentTime + .06 - (from || 0) * 60 / bpm() / 4, from || 0);
  }
  function stop(quietly) {
    if (!S) return; if (S.run) clearInterval(S.run.timer); S.run = null; S.pass = false; if (S.loop) { removeEventListener('studio936:chart-practice-loop', S.loop); removeEventListener('studio936:chart-practice-stop', S.ended); S.loop = S.ended = null; }
    if (S.quiet) { const q = S.quiet; S.quiet = null; if (!quietly) chart()?.stopChartRhythmConsole?.({}); chart().practice.quiet({ tu: false, banda: false, bateria: false, ...q }); T().skipLane(null); } cursor(null); paintPlay();
  }
  function paintPlay() { const b = S.ui.play; b.textContent = S.run ? '■ Parar' : '▶ Escuchar'; S.ui.rec.setAttribute('aria-pressed', String(S.rec)); }

  // ── La pantalla ──
  const seg = (label, list, now, fn) => { const g = el('div', 'tb-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); list.forEach(([v, t, tip]) => { const b = btn(t, tip, () => fn(v)); b.setAttribute('aria-pressed', String(v === now)); g.append(b); }); return g; };
  function draw() {
    const { ui, p } = S, n = p.bars * NP(), P = part(); ui.pick.value = S.key; ui.make.lastChild.textContent = /^Creada/.test(p.name || '') ? 'Hacer otra' : 'Créala';
    ui.kit.replaceChildren(seg('Batería', R.KITS, p.kit, (v) => { const q = { ...copy(p), kit: v }; load(v).catch(() => {}); change(q, 'El mismo ritmo, con batería ' + R.KITS.find((k) => k[0] === v)[1].toLowerCase() + '.'); }));
    ui.bars.replaceChildren(seg('Compases', [[1, '1'], [2, '2'], [4, '4']], p.bars, (v) => change(R.resize(p, v), v > p.bars ? 'Ahora dura ' + v + ' compases: cambia el final para que no se repita igual.' : 'Quedó el comienzo.')));
    ui.swing.replaceChildren(seg('Vaivén', [['recto', 'Recto', 'Todo parejo'], ['swing', 'Swing', 'Las semicorcheas se mecen un poco'], ['shuffle', 'Shuffle', 'A tresillo, como el blues y el jazz']], p.swing, (v) => change({ ...copy(p), swing: v })));
    ui.fill.replaceChildren(seg('Redoble al final', [[0, 'Sin redoble'], [1, 'Corto'], [2, 'Largo'], ...(p.tail ? [[9, 'De baterista', p.tail.name]] : [])], p.tail ? 9 : p.fill, (v) => { if (v === 9) { play(Math.max(0, P.bars - p.tail.bars - 1) * NP()); return; } const q = { ...copy(p), fill: v }; delete q.tail; change(q, v ? 'El redoble suena al final de ' + P.label + ', antes de la parte que sigue.' : 'Sin redoble.'); if (v && !S.song && !S.rec) play(Math.max(0, P.bars - 1) * NP()); }));
    ui.crash.setAttribute('aria-pressed', String(p.crash)); ui.undo.disabled = !S.undo.length; ui.clear.disabled = ui.put.disabled = !R.count(p) && !p.tail;
    ui.brush.replaceChildren(seg('Fuerza del golpe', [[.42, 'Suave'], [.68, 'Normal'], [.94, 'Fuerte']], S.brush, (v) => { S.brush = v; draw(); }));
    ui.kit.querySelectorAll('button').forEach((b, i) => { b.title = ['Tambores de madera, grabados', 'Grande y con fuerza', 'Más bajita y redonda', 'La máquina de siempre', 'Bombo largo y profundo: trap, drill y reguetón', 'Bombo con pegada: house, techno y trance'][i]; });
    ui.list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.name === p.name)));
    // Al escoger un ritmo latino salen sus tambores.
    const latin = R.AFRICA.some((id) => p.hits[id]) ? 'africa' : R.CAJON.some((id) => p.hits[id]) ? 'cajon' : R.LATIN.some((id) => p.hits[id]) ? 'latin' : ''; if (S.latin !== latin && S.leaf) { S.latin = latin; S.leaf(latin); }
    const lanes = CORE.filter((id) => !latin || p.hits[id] || id === 'kick' && latin !== 'cajon').concat(['aro', ...R.PERC].filter((id) => p.hits[id])); lanes.sort((a, b) => R.PIECES.findIndex((x) => x[0] === a) - R.PIECES.findIndex((x) => x[0] === b)); S.lanes = lanes; if (S.cur) S.cur[0] = Math.min(S.cur[0], lanes.length - 1);
    const at = ui.grid.scrollLeft, num = el('div', 'tb-lane tb-num'); num.append(el('span')); for (let s = 0; s < n; s++) num.append(el('span', 'tb-c' + (s && s % NP() === 0 ? ' m' : ''), s % NP() % GR() === 0 ? (s % NP() === 0 && p.bars > 1 ? 'C' + (s / NP() + 1) : String(s % NP() / GR() + 1)) : ''));
    ui.grid.replaceChildren(num, ...lanes.map((id, l) => { const row = el('div', 'tb-lane' + (R.PERC.includes(id) ? ' is-perc' : '')), name = el('span', '', NAME[id]); name.dataset.play = id; row.append(name); for (let s = 0; s < n; s++) { const c = el('span', 'tb-c' + (Math.floor(s / GR()) % 2 ? '' : ' b') + (s && s % NP() === 0 ? ' m' : '') + (S.cur && S.cur[0] === l && S.cur[1] === s ? ' at' : '')), v = p.hits[id] && p.hits[id][s]; c.dataset.s = s; c.dataset.id = id; if (v) { const i = el('i'); i.style.height = Math.round(24 + 76 * v) + '%'; i.style.opacity = String(.5 + .5 * v); c.append(i); } row.append(c); } return row; })); ui.grid.scrollLeft = at;
  }
  // Un cuadrito: vacío, pone; con otra fuerza, la cambia; igual, quita. Al arrastrar se sigue haciendo lo mismo.
  function cell(id, s, mode) {
    const l = S.p.hits[id] || {}, v = l[s]; mode = mode || (!v ? 'pon' : Math.abs(v - S.brush) > .13 ? 'pon' : 'quita'); if (mode === 'quita' ? !v : v === S.brush) return mode;
    const p = copy(S.p); p.hits[id] = p.hits[id] || {}; if (p.lag?.[id]) delete p.lag[id][s]; if (mode === 'quita') { delete p.hits[id][s]; if (!Object.keys(p.hits[id]).length) delete p.hits[id]; } else p.hits[id][s] = S.brush; delete p.name; S.p = p; keep(); draw();
    if (mode === 'pon' && !S.run && ctx()) { ctx().resume(); hit(ctx(), out(), id, S.brush, ctx().currentTime, p.kit); flash(id); } return mode;
  }
  function menu(from, items) {
    document.querySelector('.tb-menu')?.remove(); const m = el('div', 'tb-menu'); m.setAttribute('role', 'menu'); items.forEach(([t, fn]) => { const b = btn(t, null, () => { m.remove(); fn(); }); b.setAttribute('role', 'menuitem'); m.append(b); }); S.box.append(m);
    const r = from.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + 'px'; m.style.top = Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8) + 'px'; m.querySelector('button').focus();
    setTimeout(() => S && S.box.addEventListener('pointerdown', function off(e) { if (!m.contains(e.target)) m.remove(); else S.box.addEventListener('pointerdown', off, { once: true }); }, { once: true }), 0);
  }
  const typeOf = (key) => key.replace(/__occ\d+$/, ''), family = (key) => typeOf(key).replace(/\d+$/, '');
  function where(b) {
    const P = part(), kin = S.parts.filter((x) => family(x.key) === family(P.key)), items = S.set ? [['La de cada parte, en toda la canción', () => put(S.parts, S.set)], ['Solo la de ' + P.label, () => put([P])]] : [['En ' + P.label, () => put([P])]]; if (S.set) { menu(b, items); return; }
    if (kin.length > 1) items.push(['En las ' + kin.length + ' partes como esta: ' + kin.map((x) => x.label).join(', '), () => put(kin)]); if (S.parts.length > kin.length) items.push(['En toda la canción', () => put(S.parts)]); menu(b, items);
  }
  async function put(list, set) {
    stop(); const p = copy(S.p), me = S, of = (x) => (set ? copy(set[x.key]) : p); S.ui.put.disabled = true; say('Poniendo la batería…');
    try {
      const made = {}, id = (x) => x.bars + JSON.stringify(of(x)); for (const x of list) made[id(x)] = made[id(x)] || await render(of(x), x.bars);
      await T().addDrums(list.map((x) => ({ key: x.key, bars: x.bars, buffer: made[id(x)], drums: of(x) })), p, p.name || 'Hecha en el panel', S.src); if (S !== me) return; close(); T().say?.('🥁 La batería quedó en ' + (list.length === 1 ? list[0].label : list.length + ' partes') + '. Ahí se calla la automática. Deshacer: Ctrl Z.');
    } catch (e) { console.warn('[Tambores]', e); if (S === me) { S.ui.put.disabled = false; say('No pude ponerla en el canal. Tu ritmo sigue aquí: prueba otra vez.'); } }
  }

  // ── «Créala» ── Con el estilo de la canción, la fuerza que pide la parte y el bombo donde cambian los acordes.
  function chordsOf(key) { let was = null; try { return chart().songExport.steps().filter((x) => x.instance === key && x.bar < 2 && x.chord && x.chord !== was && (was = x.chord)).map((x) => x.bar * NP() + x.beat * 4); } catch (_) { return []; } }
  const styleNow = () => S.genre || R.genreFor(chart()?.getCurrentChartStyle?.() || document.getElementById('styleSelect')?.value || ''), seedNow = () => Math.floor(Math.random() * 1e9);
  const about = (P) => ({ genre: styleNow(), energy: I.energyOf(P.key, P.label), chords: chordsOf(P.key) });
  const pulse = (e) => (e < .32 ? 'suave' : e < .62 ? 'media' : 'fuerte'), genreName = () => R.GENRES.find((g) => g.id === styleNow()).name;
  function make() {
    const P = part(), o = about(P); let p; for (let i = 0; i < 6; i++) { p = I.create({ ...o, seed: seedNow() }); if (JSON.stringify(p.hits) !== JSON.stringify(S.p.hits)) break; }
    S.src = null; change(p, genreName() + ' de fuerza ' + pulse(o.energy) + ', para ' + P.label + '. ¿No te gusta? Pulsa otra vez y hago otra distinta.'); sound();
  }
  // Una para cada parte: la misma idea crece del verso al coro. Las partes que se repiten llevan la misma.
  function makeAll() {
    if (!S.parts.length) { say('Tu canción todavía no tiene partes.'); return; } const seed = seedNow(), was = snap(), set = {}, kin = {};
    S.parts.forEach((P) => { const o = about(P), id = family(P.key) + o.energy + P.bars; set[P.key] = copy(kin[id] = kin[id] || I.create({ ...o, seed })); });
    S.undo.push(was); S.set = set; S.p = set[S.key]; S.src = null; keep(); load(S.p.kit).catch(() => {}); draw(); say('Hice una para cada parte: suave en los versos y con fuerza en los coros. Cambia de parte arriba para oírlas y afinarlas.'); sound();
  }
  function better() { const m = I.improve(S.p, seedNow()); if (!m.did.length && !R.count(S.p)) { say('Primero hazla con la boca, tócala o escoge un ritmo. Después te la mejoro.'); return; } change(m.pattern, 'Le sumé ' + (m.did.length ? m.did.join(', ') : 'un poco de vida a los golpes') + '. Lo tuyo sigue igual.'); sound(); }
  const sound = () => { if (S.rec) { S.rec = false; stop(); } if (!S.run) play(); };
  // Con palabras: lo que se entiende aquí se hace enseguida; lo demás se le pide a la IA, si la cuenta la tiene.
  async function askFor(text) {
    text = text.trim(); if (!text || S.busy) return; const P = part(), me = S, r = I.ask(S.p, text, { ...about(P), seed: seedNow() }), done = () => { S.ui.ask.value = ''; sound(); };
    if (!r.unknown.length && r.did.length) { change(r.pattern, 'Listo: ' + r.did.join(', ') + '.'); done(); return; }
    const fall = (why) => { if (r.did.length) { change(r.pattern, 'Hice esto: ' + r.did.join(', ') + '. No entendí «' + r.unknown.join(' ') + '». ' + why); done(); } else say('No entendí «' + text.slice(0, 60) + '». ' + why); };
    S.busy = true; S.ui.go.disabled = true; say('Pensando el ritmo…'); const was = JSON.stringify(S.p); let got = null, why = 'La IA no respondió; prueba otra vez.';
    if (!await window.Studio936IA.ready('bateria')) why = 'Prueba con «más suave», «con conga», «sin platillos» o «de salsa».'; else if (S === me)
    try { got = I.fromAI(await window.Studio936IA.ask('bateria', I.prompt(S.p, text, { style: genreName(), bpm: bpm(), part: P.label })), NP()); if (!got) why = 'La IA no devolvió un ritmo; dilo de otra forma.'; } catch (e) { if (e && e.says) why = e.says; else if (e && e.code === 'rate_limited') why = 'Tu llave de IA llegó a su límite por ahora.'; }
    if (S !== me) return; S.busy = false; S.ui.go.disabled = false; if (S.key !== P.key || JSON.stringify(S.p) !== was) { say('Cambiaste el ritmo mientras pensaba, así que no lo toqué. Pídelo otra vez.'); return; }
    if (got) { change(got.pattern, got.says ? 'IA: ' + got.says : 'Listo, con ayuda de la IA.'); done(); } else fall(why);
  }

  // ── Bateristas reales ── La biblioteca ocupa el sitio de los tambores (js/bateristas.js); la cuadrícula y el play siguen aquí.
  function library() {
    const me = S; window.Studio936Bateristas.open({ box: S.box, before: S.ui.bar, seg, bpm, style: styleNow(), close: () => { if (S === me) { S.lib = null; S.box.querySelector('.tb-real').focus({ preventScroll: true }); } },
      beat: (p, words) => { p.fill = S.p.fill; p.crash = S.p.crash; if (S.p.tail) p.tail = copy(S.p.tail); S.src = null; load(p.kit).catch(() => {}); change(p, words); if (S.rec) { S.rec = false; stop(); } play(); },
      tail: (t, words) => { change({ ...copy(S.p), tail: t }, R.count(S.p) ? words : 'Este es el remate solo. Escoge también un ritmo y lo oyes juntos.'); if (S.rec) { S.rec = false; stop(); } play(Math.max(0, part().bars - t.bars - (R.count(S.p) ? 1 : 0)) * NP()); } }).then((c) => { if (S === me && S.box.classList.contains('is-lib')) S.lib = c; });
  }

  // ── Con la boca ── Se hace en Cántalo, como siempre; lo que se entregue entra aquí, encima de lo que ya hay.
  function mouth() { stop(); window.Studio936Cantalo.open({ lane: LANE, key: part().key, bar: 0, panel: true }); }
  function receive(o) {
    const r = R.pour(S.p, o.notes || []); if (!r.added) { say('No reconocí golpes. Prueba con «pum», «ka» y «ts».'); return; } delete r.pattern.name;
    const me = S; if (o.original) T().keepOriginal(o.original).then((k) => { if (k && S === me) { S.src = k; keep(); } }, () => {});
    change(r.pattern, 'Entraron ' + r.added + ' golpes a la cuadrícula' + (r.left ? '; ' + r.left + ' quedaron por fuera, porque aquí caben cuatro compases' : '') + '. Ahora afínala: agrega, quita o cambia la fuerza.'); play();
  }

  let midi = null; const onMidi = (e) => { const [st, m, v] = e.data; if ((st & 240) === 144 && v && R.NOTE[m] && S && document.visibilityState === 'visible') strike(R.NOTE[m], Math.max(.2, v / 127)); };
  async function midiOn() { try { midi = midi || await navigator.requestMIDIAccess?.(); } catch (_) {} if (!midi || !S) return; const me = S, hook = () => { if (S !== me) return; midi.inputs.forEach((i) => { i.removeEventListener('midimessage', onMidi); i.addEventListener('midimessage', onMidi); }); }; midi.onstatechange = hook; hook(); if (midi.inputs.size) say('Tu teclado MIDI también toca los tambores.'); }
  function key(e) {
    if (!S || document.querySelector('#s936Cantalo')?.offsetWidth || e.ctrlKey && e.code !== 'KeyZ' || e.metaKey && e.code !== 'KeyZ' || e.altKey) return; const typing = e.target.closest?.('select,input'), eat = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey) && e.target !== S.ui.ask) { eat(); undo(); return; } if (e.key === 'Escape') { eat(); const m = document.querySelector('.tb-menu'); if (m) m.remove(); else if (S.lib) S.lib(); else close(); return; } if (typing) { e.stopPropagation(); return; }
    if (e.code === 'Space' && !e.target.closest('button')) { eat(); if (!e.repeat) S.run ? stop() : play(); return; }
    if (KEYS[e.code]) { eat(); if (!e.repeat) strike(KEYS[e.code]); return; }
    if (e.target.closest('.tb-p') && (e.key === 'Enter' || e.code === 'Space')) { eat(); strike(e.target.closest('.tb-p').dataset.hit); return; }
    if (e.target === S.ui.grid) { const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; S.cur = S.cur || [0, 0]; if (d) { eat(); S.cur = [Math.max(0, Math.min(S.lanes.length - 1, S.cur[0] + d[0])), Math.max(0, Math.min(S.p.bars * NP() - 1, S.cur[1] + d[1]))]; draw(); const [l, s] = S.cur; say(NAME[S.lanes[l]] + ', compás ' + (Math.floor(s / NP()) + 1) + ', tiempo ' + (Math.floor(s % NP() / GR()) + 1) + (S.p.hits[S.lanes[l]]?.[s] ? ': suena.' : ': vacío.')); } else if (e.key === 'Enter') { eat(); S.undo.push(snap()); cell(S.lanes[S.cur[0]], S.cur[1]); } return; }
    if (e.key !== 'Tab' && e.key !== 'Enter' && e.code !== 'Space') e.stopPropagation(); // los atajos del Chart no se cuelan por debajo
  }

  // o: { key (parte), take (una batería ya puesta, para seguirla) }
  function open(o) {
    if (S) { if (o && o.key) { S.key = o.key; draw(); } return; } o = o || {}; const boxed = o.take || T().drumTake?.(o.key);
    // Lo hecho en la Caja de ritmos se sigue en la Caja; si no baja (sin internet), al menos aquí está su ritmo.
    if (boxed?.drums?.caja && !o.stay && window.Studio936Caja) { window.Studio936Caja.open({ key: o.key, take: boxed }).then((ok) => { if (!ok) open({ ...o, stay: true }); }); return; } const list = parts(), was = document.activeElement; if (!document.getElementById('s936tbCss')) { const s = el('style'); s.id = 's936tbCss'; s.textContent = CSS; document.head.append(s); }
    let p = null, src = null, from = '', set = null, genre = null; const put0 = boxed; if (put0 && !put0.drums.caja) { p = fit(put0.drums); src = put0.original || null; from = 'Esta es la batería que tienes puesta. Cámbiala y vuelve a ponerla.'; }
    else try { const d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if (d && d.title === title() && R.count(R.clean(d.p))) { p = fit(d.p); src = d.src || null; genre = R.GENRES.some((g) => g.id === d.genre) ? d.genre : null; from = 'Aquí está el ritmo que dejaste empezado.'; if (d.set && list.length && list.every((x) => d.set[x.key])) { set = {}; list.forEach((x) => { set[x.key] = fit(d.set[x.key]); }); from = 'Aquí está la batería que dejaste empezada, una por parte.'; } } } catch (_) {}
    window.Studio936AppBridge?.stopPlayback?.(); chart()?.stopChartRhythmConsole?.({});
    const box = el('section', 's936tb'), ui = {}; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Batería');
    S = { p: p || fit({}), key: list.some((x) => x.key === o.key) ? o.key : list[0]?.key || '', parts: list, set, genre, undo: [], box, ui, brush: .68, song: false, rec: false, run: null, src, was };
    const top = el('div', 'tb-row'), pick = el('select'); pick.setAttribute('aria-label', 'Parte de la canción'); list.forEach((x) => pick.append(new Option(x.label + ' (' + x.bars + ' compases)', x.key))); pick.value = S.key; ui.pick = pick; pick.onchange = () => { const on = !!S.run; stop(); S.key = pick.value; if (S.set) { S.p = S.set[S.key]; load(S.p.kit).catch(() => {}); } draw(); if (S.set) say('Esta es la de ' + part().label + '.'); if (on) play(); };
    const field = (t, n) => { const l = el('label', 'tb-field', t); l.append(n); return l; }; ui.kit = el('div'); ui.play = btn('▶ Escuchar', null, () => (S.run ? stop() : play()), 'is-play'); ui.how = el('div');
    const how = () => ui.how.replaceChildren(seg('Qué se oye', [[false, 'Solo batería'], [true, 'Con la canción']], S.song, (v) => { const on = !!S.run; stop(); S.song = v; if (v) S.rec = false; how(); paintPlay(); if (on) play(); })); how();
    ui.mode = seg('Qué usas', [[false, 'Tambores'], [true, 'Caja de ritmos', 'Caja de ritmos: dieciséis pads con sonidos electrónicos, de los 70, de los 80 y los tuyos']], false, async (v) => { if (!v) return; const me = S, key = S.key; stop(); say('Abriendo la Caja de ritmos…'); if (await window.Studio936Caja.load().then(() => 1, () => 0)) { if (S !== me) return; close(); window.Studio936Caja.open({ key }); } else if (S === me) say('No pude abrir la Caja de ritmos. Revisa el internet y prueba otra vez.'); });
    ui.put = btn('Poner en el canal ▾', null, where, 'is-put'); top.append(btn('← Volver · Chart', null, close, 'tb-back'), el('h2', '', 'Batería'), ui.mode, field('Parte', pick), ui.kit, ui.how, ui.play, ui.put); ui.how.className = 'tb-push';
    const mid = el('div', 'tb-mid'), stage = el('div', 'tb-stage'), pads = el('div', 'tb-pads'), art = el('div'); art.innerHTML = KITART() + CAJONART(); const [kit, wood] = art.children; wood.setAttribute('hidden', '');
    const leaf = (v) => { pads.dataset.leaf = v; kit.toggleAttribute('hidden', v === 'cajon'); wood.toggleAttribute('hidden', v !== 'cajon'); pads.classList.toggle('is-latin', v === 'latin'); pads.classList.toggle('is-cajon', v === 'cajon'); pads.classList.toggle('is-africa', v === 'africa'); swap.setAttribute('aria-pressed', String(v === 'latin')); swap2.setAttribute('aria-pressed', String(v === 'cajon')); swap3.setAttribute('aria-pressed', String(v === 'africa')); pads.scrollLeft = 0; }, flip = (v) => leaf(pads.dataset.leaf === v ? '' : v), swap3 = btn('Tambores africanos', 'Ver yembé, dundunes, campana de hierro, shékere, agogó y tambor que habla', () => flip('africa'), 'tb-pad tb-swap'), swap2 = btn('Cajón y palmas', 'Ver el cajón y las palmas', () => flip('cajon'), 'tb-pad tb-swap'), swap = btn('Tambores latinos', 'Ver conga quemada, bongó, timbal, alegre, llamador, tambora y guacharaca', () => flip('latin'), 'tb-pad tb-swap'), swaps = el('div', 'tb-swaps'); swaps.append(swap, swap3, swap2); pads.append(swaps); S.leaf = leaf;
    PADS.forEach((id) => { const b = el('button', 'tb-pad' + (R.LATIN.includes(id) ? ' is-lat' : R.CAJON.includes(id) ? ' is-caj' : R.AFRICA.includes(id) ? ' is-afr' : '')); b.dataset.hit = id; b.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true">' + ART[id] + '</svg>'; b.append(el('span', '', NAME[id]), el('small', '', LETTER[id])); b.setAttribute('aria-label', NAME[id]); pads.append(b); });
    // Se toca al bajar el dedo, no al soltarlo, y con varios dedos a la vez. Más al centro, más fuerte.
    stage.addEventListener('pointerdown', (e) => { const n = e.target.closest('[data-hit]'); if (!n || e.button) return; if (n.tagName !== 'BUTTON') e.preventDefault(); strike(n.dataset.hit, e.pointerType === 'mouse' ? .85 : e.pressure > 0 && e.pressure !== .5 ? .45 + .55 * e.pressure : .85); });
    pads.addEventListener('keydown', (e) => { const n = e.target.closest('[data-hit]'); if (n && (e.key === 'Enter' || e.code === 'Space') && !e.repeat) strike(n.dataset.hit); }); stage.append(kit, wood, pads);
    const side = el('aside', 'tb-side'), start = el('div', 'tb-row'), m = btn('', 'Hazla con la boca en Cántalo: «pum» bombo, «ka» redoblante, «ts» platillo', mouth, 'is-mouth'); m.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/></svg>'; m.append('Con la boca');
    ui.rec = btn('● Grabar golpes', 'Suena el ritmo con un clic y lo que toques queda escrito', () => { S.rec = !S.rec; if (S.rec) { if (S.song) { S.song = false; how(); } play(); } else { stop(); say('Listo. Afina lo que tocaste en la cuadrícula.'); } paintPlay(); }, 'is-rec'); start.append(m, ui.rec);
    const idea = el('div', 'tb-row tb-idea'), form = el('form', 'tb-ask'); ui.make = btn('', 'Hace una batería nueva para esta parte, con el estilo de tu canción', make, 'is-make'); ui.make.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M10 3l1.900 5.600L17.500 10.500l-5.600 1.900L10 18l-1.900-5.600L2.500 10.500l5.600-1.900zM18.500 14l.9 2.600 2.600.9-2.600.9-.9 2.600-.9-2.600-2.600-.9 2.600-.9z"/></svg><span></span>';
    idea.append(ui.make, btn('Toda la canción', 'Hace una para cada parte: suave en los versos y con fuerza en los coros', makeAll), btn('Mejórala', 'Le suma detalles a lo que tienes, sin quitar nada', better));
    ui.ask = el('input'); ui.ask.placeholder = 'Más suave, con conga…'; ui.ask.maxLength = 200; ui.ask.setAttribute('aria-label', 'Dile cómo la quieres'); ui.go = el('button', '', 'Hacerlo'); ui.go.type = 'submit'; form.append(ui.ask, ui.go); form.onsubmit = (e) => { e.preventDefault(); askFor(ui.ask.value); };
    const real = btn('', 'Bateristas reales: buscar ritmos y remates tocados por personas', library, 'tb-real'); real.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#7df5ec" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="13" rx="8" ry="3"/><path d="M4 13v5c0 1.700 3.600 3 8 3s8-1.300 8-3v-5M10 11 3 3M14 11l7-8"/></svg><span>Bateristas reales<small>487 ritmos y 646 remates para escoger</small></span>';
    if (NP() !== 16) real.style.display = 'none'; // los bateristas grabaron en 4/4
    ui.list = el('div', 'tb-list'); const mine = R.genreFor(chart()?.getCurrentChartStyle?.() || document.getElementById('styleSelect')?.value || ''); [...R.GENRES].sort((a, b) => (b.id === mine) - (a.id === mine)).forEach((g) => { const r = el('div', 'tb-genre' + (g.id === mine ? ' is-song' : '')); r.append(el('b', '', g.name)); g.variants.forEach((v) => { const b = btn(v, g.name + ', ' + v.toLowerCase(), () => { const q = R.medida(R.preset(g.id, v), NP()); S.genre = g.id; q.fill = S.p.fill; q.crash = S.p.crash; if (S.p.tail) q.tail = copy(S.p.tail); S.src = null; change(q, q.name + '. ' + (g.id === 'flamenco' && q.swing === 'shuffle' ? 'Los doce tiempos de la bulería caben en un compás. Va mejor entre 60 y 85 de tempo.' : 'Suena en bucle: escoge otro o cámbialo a tu gusto.')); if (S.rec) { S.rec = false; stop(); } if (!S.run || S.run) play(); }); b.dataset.name = g.name + ' · ' + v; r.append(b); }); ui.list.append(r); });
    side.append(el('h3', '', 'Hazla tú'), start, el('h3', '', 'Que la haga el estudio'), idea, form, el('h3', '', 'Ritmos listos'), real, ui.list); mid.append(stage, side);
    const bar = ui.bar = el('div', 'tb-row'); ui.bars = el('div'); ui.swing = el('div'); ui.fill = el('div'); ui.brush = el('div'); ui.say = el('span', 'tb-say'); ui.say.setAttribute('role', 'status'); ui.crash = btn('Platillo al empezar', 'Un crash en el primer golpe de la parte', () => change({ ...copy(S.p), crash: !S.p.crash })); ui.crash.className = ''; const cr = el('div', 'tb-seg'); cr.append(ui.crash);
    ui.undo = btn('Deshacer', null, undo); ui.clear = btn('Vaciar', null, () => { stop(); S.src = null; change(fit({ kit: S.p.kit }), 'Vacía. Deshacer la trae de vuelta.'); }); bar.append(field('Compases', ui.bars), field('Fuerza', ui.brush), ui.swing, ui.fill, cr, ui.say, ui.undo, ui.clear);
    ui.grid = el('div', 'tb-grid'); ui.grid.tabIndex = 0; ui.grid.setAttribute('role', 'application'); ui.grid.setAttribute('aria-label', 'Cuadrícula: flechas para moverse, Enter para poner o quitar un golpe'); let paintMode = null, last = '';
    ui.grid.addEventListener('pointerdown', (e) => { const n = e.target.closest('[data-play]'); if (n) { strike(n.dataset.play); return; } const c = e.target.closest('[data-id]'); if (!c || e.button) return; S.cur = null; S.undo.push(snap()); last = c.dataset.id + c.dataset.s; paintMode = cell(c.dataset.id, +c.dataset.s); });
    ui.grid.addEventListener('pointermove', (e) => { if (!paintMode || !e.buttons) return; const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.tb-grid [data-id]'); if (c && c.dataset.id + c.dataset.s !== last) { last = c.dataset.id + c.dataset.s; cell(c.dataset.id, +c.dataset.s, paintMode); } });
    S.up = () => { paintMode = null; }; addEventListener('pointerup', S.up); addEventListener('pointercancel', S.up);
    box.append(top, mid, bar, ui.grid); document.body.append(box); addEventListener('keydown', key, true); draw(); paintPlay(); say(from || 'Toca los tambores, hazla con la boca o escoge un ritmo.'); if (S.set) { S.p = S.set[S.key]; draw(); } ui.play.focus({ preventScroll: true }); if (ctx()) load(S.p.kit).catch(() => {}); midiOn();
  }
  function close() { if (!S) return; stop(); const was = S; removeEventListener('keydown', key, true); removeEventListener('pointerup', was.up); removeEventListener('pointercancel', was.up); midi?.inputs.forEach((i) => i.removeEventListener('midimessage', onMidi)); was.box.remove(); try { was.out?.disconnect(); } catch (_) {} S = null; was.was?.isConnected && was.was.focus({ preventScroll: true }); }
  // La misma batería, suelta, para tocarla en la entrada (js/practica.js).
  function kit() {
    if (!document.getElementById('s936tbCss')) { const s = el('style'); s.id = 's936tbCss'; s.textContent = CSS; document.head.append(s); }
    const box = el('div'); box.innerHTML = KITART(); const k = box.firstElementChild, play = (n) => { const c = ctx(), id = n?.dataset.hit; if (!c || !id) return; c.resume(); hit(c, out(), id, .85, c.currentTime, window.Studio936AppBridge?.drumKit?.() || 'studio'); n.classList.remove('is-hit'); void n.getBoundingClientRect(); n.classList.add('is-hit'); setTimeout(() => n.classList.remove('is-hit'), 170); };
    k.querySelectorAll('.tb-key').forEach((n) => n.remove()); k.addEventListener('pointerdown', (e) => { const n = e.target.closest('[data-hit]'); if (n) { e.preventDefault(); play(n); } }); k.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); play(e.target.closest('[data-hit]')); } }); return k;
  }
  window.Studio936Tambores = { hit, load, kit, open, close, isOpen: () => !!S, receive, render, pattern: () => S && copy(S.p) };
})();
