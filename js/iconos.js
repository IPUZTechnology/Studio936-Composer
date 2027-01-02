// El dibujo de cada instrumento, en línea fina y sin fondo, para que tome el color de cualquier visual.
// Los canales llevan el instrumento solo; el Chart, al artista que lo toca, porque ahí está la banda. En Voz hay alguien cantando.
// img/ico/*.svg: vectores sacados de los dibujos del dueño del estudio («-c» es la versión de cerca, para pequeño). El resto se dibuja aquí.
(function (root) {
  'use strict';
  const HOME = new URL('../', document.currentScript.src).href; // también se usa desde cantalo/
  const FILES = ['a-cuerdas', 'a-cello', 'a-piano', 'a-guitarra', 'a-violin', 'a-bajo', 'a-teclado', 'a-bateria', 'voz', 'piano', 'guitarra', 'violin', 'bajo'];
  const ARTIST = { cuerdas: 'a-cuerdas', cello: 'a-cello', piano: 'a-piano', guitarra: 'a-guitarra', acustica: 'a-guitarra', violin: 'a-violin', bajo: 'a-bajo', teclado: 'a-teclado', pads: 'a-teclado', bateria: 'a-bateria' };
  const KIND = {
    epiano: 'teclado', rhodes: 'teclado', organ: 'teclado', synth: 'teclado', pluck: 'teclado', colchon: 'teclado', tecladomidi: 'teclado', sintetizador: 'teclado', stab: 'pads', setelectronico: 'pads', rhodes70: 'teclado', rhodesFase: 'teclado', clavi: 'teclado', cuerdas70: 'teclado', metales80: 'teclado', cristal80: 'teclado', campanas80: 'teclado', colchon80: 'teclado', lider80: 'teclado', bajo70: 'bajo', bajo80: 'bajo',
    guitar: 'acustica', guitarSteel: 'acustica', guitarElectric: 'guitarra', lead: 'guitarra', bass: 'bajo', contrabajo: 'bajo', tuba: 'trompeta', bajoSub: 'bajo', bajoAcido: 'bajo', bajoReese: 'bajo', bajoWobble: 'bajo',
    drums: 'bateria', sax: 'saxo', trumpet: 'trompeta', metales: 'trompeta', sordina: 'trompeta', sordinaRecta: 'trompeta', trombones: 'trompeta', tres: 'acustica', tipleSolo: 'tiple', gaita: 'gaita', gaitaMacho: 'gaita', millo: 'gaita', percusion: 'congas', organo: 'teclado', sinteAncho: 'teclado'
  };
  const rep = (l, f) => l.map(f).join(''), P = (d) => '<path d="' + d + '"/>', C = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>', E = (x, y, a, b) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '"/>', R = (x, y, w, h, r) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r || 0) + '"/>';
  // Cuerda pulsada: el cuerpo cambia, el mástil es el mismo. [blanco, azul]
  const plucked = (body, inside, pegs, top) => ['<g transform="rotate(38 50 46)">' + body + P('M47.2 45V' + top + 'M52.800 45V' + top + 'M46.500 ' + top + 'L45.500 ' + (top - 13) + 'Q50 ' + (top - 16) + ' 54.500 ' + (top - 13) + 'L53.500 ' + top + 'z') + '</g>',
    '<g transform="rotate(38 50 46)">' + inside + rep(pegs === 3 ? [3, 6.500, 10] : [4, 9], (y) => C(42.800, top - y, 1.300) + C(57.200, top - y, 1.300)) + rep([48.300, 49.500, 50.600, 51.700], (x) => P('M' + x + ' ' + (top - 2) + 'V70')) + rep([4, 8, 12, 16, 20], (y) => P('M47.200 ' + (top + y) + 'H52.800')) + '</g>'];
  const DRAW = {
    bateria: [C(50, 62, 19) + P('M29 35v11q9 5 18 0V35M53 35v11q9 5 18 0V35M72 56v20q9.500 5 19 0V56M9 55v8q9.500 5 19 0v-8') + E(38, 35, 9, 3) + E(62, 35, 9, 3) + E(81.500, 56, 9.500, 3.200) + E(18.500, 55, 9.500, 3.200) + '<g transform="rotate(-9 17 24)">' + E(17, 24, 14, 2.600) + '</g><g transform="rotate(9 83 20)">' + E(83, 20, 14, 2.600) + '</g>',
      C(50, 62, 15.500) + C(50, 62, 4) + P('M17 24V52M83 20V52M18.500 66V80M18.500 72L11 82M18.500 72L26 82M75 78V84M88 78V84M38 48V44M36 76L31 83M64 76L69 83M12 58v6M18.500 59v6M25 58v6M75 60v18M81.500 61v18M88 60v18M34 39v8M42 39v8M58 39v8M66 39v8M50 43V38')],
    congas: [E(33, 24, 16, 4.500) + P('M17 24C12 44 13 64 22 86H44C53 64 54 44 49 24') + E(70, 34, 14, 4) + P('M56 34C52 50 53 68 61 86H79C87 68 88 50 84 34'), P('M16 31Q33 40 50 31M55 40Q70 48 85 40M22 34V46M33 36V49M44 34V46M61 43V53M70 44.500V55M79 43V53M19 78Q33 83 47 78M58 79Q70 83 82 79')],
    teclado: [P('M10 34H90L95 62H5z M5 62v7H95v-7') + P('M24 69L74 86M76 69L26 86'), P('M7.500 48H92.500') + rep([13, 19, 25, 75, 81, 87], (x) => C(x, 41, 1.900)) + R(38, 37, 24, 7.500, 1.200) + P('M41 42l3-3 3 3 3-3 3 3 3-3 3 3') + rep([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], (i) => P('M' + (7.500 + i * 6.070).toFixed(1) + ' 48L' + (5 + i * 6.430).toFixed(1) + ' 62')) + rep([1, 2, 4, 5, 6, 8, 9, 11, 12, 13], (i) => P('M' + (6.300 + i * 6.070).toFixed(1) + ' 48l-.300 8h2.600l.100-8'))],
    pads: [R(21, 12, 58, 66, 6), rep([0, 1, 2, 3], (r) => rep([0, 1, 2, 3], (c) => R(27 + c * 12, 32 + r * 11, 9.500, 8.500, 1.600))) + R(27, 18, 22, 8.500, 1.400) + C(57.500, 22, 3) + C(69, 22, 3) + P('M57.500 22v-3M69 22l2-2.200')],
    acustica: plucked(P('M50 43C41 41 35 46 35.500 53C36 58 38.500 60 36 65C31 72 32 88 50 88C68 88 69 72 64 65C61.500 60 64 58 64.500 53C65 46 59 41 50 43z'), C(50, 59, 5.500) + C(50, 59, 4.300) + P('M43 75H57M44 77.500H56'), 3, 12),
    // El tiple: más cintura que la guitarra, boca chica y doce clavijas, seis por lado.
    tiple: plucked(P('M50 44C41.500 41.500 36.500 46 37 52.500C37.300 57 40.500 59 38 63.500C32 70 33 86.500 50 86.500C67 86.500 68 70 62 63.500C59.500 59 62.700 57 63 52.500C63.500 46 58.500 41.500 50 44z'), C(50, 58.500, 4) + P('M43 74H57M44 76.500H56') + rep([0, 1, 2], (i) => C(42.800, 10.800 - i * 3.200, 1) + C(57.200, 10.800 - i * 3.200, 1)), 3, 17),
    ukulele: plucked(P('M50 47C43 45.500 38.500 49 39 55C39.300 59 41 60.500 39 64.500C35.500 70 37 82 50 82C63 82 64.500 70 61 64.500C59 60.500 60.700 59 61 55C61.500 49 57 45.500 50 47z'), C(50, 60, 4) + P('M45 72H55M45 74H55'), 2, 22),
    banjo: plucked(C(50, 66, 19.500), C(50, 66, 16.500) + P('M45 74H55') + rep([0, 45, 90, 135, 180, 225, 270, 315], (a) => '<g transform="rotate(' + (a + 22) + ' 50 66)">' + P('M50 46.500v3') + '</g>'), 2, 12),
    saxo: [P('M27 17L36 12.500Q41 10.500 44 14L46 18M27.800 19.500L36.500 16Q40 15 41.500 18.500M46 18L55 62C57 71 67 71 68 62L69 45Q69.500 37 61.500 32M41.500 18.500L46.500 64C49 84 73 85 76.500 64L79 45Q80 36 86.500 30M27 17l.800 2.500') + '<g transform="rotate(-5 74 31)">' + E(74, 31, 12.800, 3.400) + '</g>', C(47.700, 32, 2.200) + C(49, 39, 2.300) + C(50.300, 46, 2.500) + C(51.500, 53.500, 2.700) + C(61, 73.500, 3) + C(72.500, 60, 2.600) + P('M52 26L57.500 52M43 19.500l4-1.200M56 58l12-1M73 52l5 .500M44.500 27l-3 1.500M46 42l-3 1.500M70 45h8')],
    trompeta: [P('M8 40v5M8 42.500H66Q82 42 91 29V56Q82 43.500 66 43.300M30 42.500Q22 43 22 51.500T30 60.500H64Q72 60 72 51.500T64 44M30 45.300Q25 46 25 51.500T30 57.700H64Q69 57 69 51.500T64 46') + E(91, 42.500, 2.600, 13.500), rep([39, 47, 55], (x) => R(x - 2.800, 34, 5.600, 31, 1.200) + P('M' + x + ' 34V28M' + (x - 2.500) + ' 28h5M' + (x - 2.800) + ' 38h5.600M' + (x - 2.800) + ' 61h5.600')) + P('M31 60.500v5q3 3 6 0M61 42.500v-3.500q2.500-2.500 5 0v3.500')],
    gaita: ['<g transform="rotate(38 50 46)">' + P('M45.500 14Q50 10 54.500 14L56 26H44zM46.500 26V88Q50 90.500 53.500 88V26M50 12V3') + '</g>', '<g transform="rotate(38 50 46)">' + rep([46, 54, 62, 70, 78], (y) => C(50, y, 1.700)) + P('M46.500 30H53.500M46.500 84H53.500') + '</g>'],
    acordeon: [P('M10 22L27 18V78L10 74zM73 18L90 22V74L73 78z') + P(rep([0, 1, 2, 3, 4, 5, 6], (i) => (i ? 'L' : 'M') + (27 + i * 7.670).toFixed(1) + ' ' + (i % 2 ? 23 : 19))) + P(rep([0, 1, 2, 3, 4, 5, 6], (i) => (i ? 'L' : 'M') + (27 + i * 7.670).toFixed(1) + ' ' + (i % 2 ? 73 : 77))), rep([1, 2, 3, 4, 5], (i) => P('M' + (27 + i * 7.670).toFixed(1) + ' ' + (i % 2 ? 23 : 19) + 'V' + (i % 2 ? 73 : 77))) + rep([29, 35, 41, 47, 53, 59, 65], (y) => P('M10 ' + y + 'h9')) + P('M19 22V74') + rep([30, 38, 46, 54, 62], (y) => C(79, y, 1.500) + C(84.500, y + 1, 1.500))],
    // La guacharaca: el tubo de metal con sus huecos y, al lado, el trinche de alambres.
    guacharaca: ['<g transform="rotate(18 40 48)">' + E(38, 16, 12, 4) + P('M26 16V80Q38 87 50 80V16') + '</g><g transform="rotate(-38 72 52)">' + P('M69 62h7v24q-3.500 3-7 0zM66 62h13M67 62V38M70.700 62V36M74.300 62V36M78 62V38') + '</g>', '<g transform="rotate(18 40 48)">' + rep([27, 35, 43, 51, 59, 67, 75], (y) => C(33, y, 1.500) + C(39, y + 3.500, 1.500) + C(45, y, 1.500)) + '</g>'],
    letra: [P('M34 57V25L66 19V51M34 32L66 26') + E(28.500, 58, 6.500, 4.800) + E(60.500, 52, 6.500, 4.800) + P('M12 78H34M42 78H58M66 78H88M22 87H48M56 87H78'), rep([26, 35, 44, 53, 62], (y) => P('M8 ' + y + 'H92'))],
    otro: [P('M36 66V24L72 16V58M36 33L72 25') + E(29, 67, 7.500, 5.500) + E(65, 59, 7.500, 5.500), P('M36 28.500L72 20.500') + E(29, 67, 4.500, 3) + E(65, 59, 4.500, 3)]
  };
  const WAVE = P('M3 88Q13 84 23 89T50 96.500 77 89Q87 84 97 88') + '<g opacity=".6">' + P('M3 90.500Q13 87 23 89.500T50 93.500 77 89.500Q87 87 97 90.500') + '</g>';
  const NEAR = { saxo: '15 5 82 82', acustica: '9 2 86 86', tiple: '9 0 88 88', ukulele: '18 8 74 74', banjo: '12 1 84 84', pads: '10 5 80 80', otro: '12 5 76 76', bateria: '1 6 98 98', acordeon: '2 0 96 96' };
  const kind = (id) => { const k = KIND[id] || KIND[String(id).replace(/\d+$/, '')] || String(id).replace(/\d+$/, ''); return FILES.includes(k) || DRAW[k] || ARTIST[k] ? k : 'otro'; };
  // De cerca para los canales; completo (big) para la tarjeta que sale al pasar por encima.
  function art(id, big) {
    let k = FILES.includes(id) ? id : kind(id); if (!FILES.includes(k) && !DRAW[k]) k = ARTIST[k];
    const s = document.createElement('span'); s.className = 's936ic' + (big ? ' is-big' : ''); s.dataset.art = k; s.setAttribute('aria-hidden', 'true');
    if (FILES.includes(k)) s.style.background = 'url("' + HOME + 'img/ico/' + k + (big ? '' : '-c') + '.svg") center/contain no-repeat';
    else s.innerHTML = '<svg viewBox="' + (big ? '0 0 100 100' : (NEAR[k] || '3 1 94 94')) + '" width="100%" height="100%" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff" stroke-width="' + (big ? 1.2 : 2.100) + '">' + DRAW[k][0] + '</g><g stroke="#60d8f5" stroke-width="' + (big ? 0.850 : 1.500) + '">' + DRAW[k][1] + (big ? WAVE : '') + '</g></svg>';
    return s;
  }
  // La tarjeta: el dibujo completo, en grande, al lado del ícono.
  let card = null, due = 0; const hide = () => { clearTimeout(due); card?.remove(); card = null; };
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return; const box = e.target.closest?.('.s936tr-laneicon,.s936-ch-mini-sesion-channel-icon.is-chart,.s936pg-lane-icon,.s936tr-lanepicker button[data-art]'), id = box?.dataset.art || box?.querySelector('.s936ic')?.dataset.art, next = !!card; hide(); if (!id) return;
    due = setTimeout(() => {
      if (!box.isConnected) return; const at = box.getBoundingClientRect(), t = document.createElement('div'), sel = document.getElementById('instrumentSelect'); t.textContent = box.classList.contains('is-chart') ? sel?.selectedOptions[0]?.textContent.trim() || '' : box.dataset.name || '';
      card = document.createElement('div'); card.className = 's936ic-card'; card.setAttribute('aria-hidden', 'true'); card.append(art(id, true), t);
      const col = box.closest('.s936tr-lanelabel,.s936tr-laneadd,.s936pg-labelspacer,.s936-ch-cont-headerspacer,.s936-ch-mini-sesion-bar')?.getBoundingClientRect(); card.style.left = Math.min(innerWidth - 260, col && col.right < innerWidth / 2 ? col.right + 10 : at.right + 230) + 'px'; // al lado de los botones, sin taparlos
      card.style.top = Math.max(8, Math.min(innerHeight - 268, at.top - 60)) + 'px'; document.body.append(card);
    }, next ? 60 : box.dataset.art ? 150 : 350); // entre un instrumento y otro del menú +, casi al instante
  });
  for (const n of ['pointerdown', 'wheel', 'blur']) addEventListener(n, hide, { capture: true, passive: true });
  // El del Chart sigue al instrumento escogido arriba.
  const main = () => document.getElementById('instrumentSelect')?.value || 'piano';
  function chart(box) { const k = kind(main()); box.replaceChildren(art(ARTIST[k] || k)); }
  document.addEventListener('change', (e) => { if (e.target.id === 'instrumentSelect') document.querySelectorAll('.s936-ch-mini-sesion-channel-icon.is-chart').forEach(chart); });
  const css = document.createElement('style'); css.textContent = '.s936ic{display:flex;width:100%;height:100%;pointer-events:none;filter:drop-shadow(0 0 1.500px rgba(96,216,245,.55))} .s936ic.is-big{width:210px;height:210px;filter:drop-shadow(0 0 4px rgba(96,216,245,.35))} .s936ic-card{position:fixed;z-index:100002;display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 14px 14px;border-radius:26px;border:1px solid rgba(45,220,170,.7);background:#0b1013;color:#e8f4f2;font:600 14px/1.2 Inter,system-ui,sans-serif;pointer-events:none;box-shadow:0 18px 50px rgba(0,0,0,.5);animation:s936ic .16s ease-out} @keyframes s936ic{from{opacity:0;transform:translateX(-6px)}} @media (prefers-reduced-motion:reduce){.s936ic-card{animation:none}}'; document.head.append(css);
  root.Studio936Iconos = { art, chart, kind, all: FILES.concat(Object.keys(DRAW)) };
  // Se traen con calma al abrir: así salen al instante y quedan guardados para trabajar sin internet.
  const warm = () => FILES.forEach((f) => { new Image().src = HOME + 'img/ico/' + f + '-c.svg'; new Image().src = HOME + 'img/ico/' + f + '.svg'; });
  addEventListener('load', () => (root.requestIdleCallback ? requestIdleCallback(warm, { timeout: 4000 }) : setTimeout(warm, 1500)));
})(window);
