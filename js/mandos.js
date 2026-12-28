// Mandos principales: ⏮ inicio, ⏪ atrás y ⏩ adelante, al lado del ▶. Mueven la misma línea que
// usan el ▶ general, el de cada canal y el micrófono (suite-pro-chart…: mandos).
// Se ven como una pletina: cuerpo de grabadora antigua y discos de vidrio iluminado, como el Play,
// con los carretes de la cinta adentro. Giran cuando suena, y rápido cuando se devuelve o adelanta.
// Teclado: ← y → un compás, Inicio al principio, barra espaciadora tocar o parar.
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), api = () => window.Studio936SuiteProChart?.mandos, rec = () => window.Studio936TrackRecorder;
  const css = document.createElement('style');
  css.textContent = `
.s936deck{display:contents}
.s936deck>*{flex-shrink:0!important}
.s936mando{display:none!important}
body.s936-chart-stage .s936deck{position:relative;display:flex;align-items:center;gap:2px;height:78px;padding:0 14px 0 12px;border-radius:20px;
  background:repeating-linear-gradient(90deg,rgba(255,255,255,.022) 0 1px,transparent 1px 3px),linear-gradient(180deg,#262b33 0%,#151920 46%,#0d1015 100%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.2),inset 0 -1px 0 rgba(0,0,0,.7),inset 0 0 0 1px rgba(255,255,255,.07),0 6px 16px rgba(0,0,0,.38)}
.s936deck-name{display:none}
body.s936-chart-stage .s936deck-name{display:block;position:absolute;left:19px;bottom:6px;font:700 9px/1 Inter,system-ui,sans-serif;letter-spacing:.3em;color:#9db4b3;text-shadow:0 -1px 0 #000;pointer-events:none;white-space:nowrap}
body.s936-chart-stage .s936deck .s936mando{display:flex!important;align-items:center;justify-content:center;width:58px!important;min-width:58px!important;height:52px!important;margin:-9px 0 0;padding:0!important;border:0!important;border-radius:16px!important;background:none!important;box-shadow:none!important;transform:none!important;touch-action:manipulation;-webkit-touch-callout:none;user-select:none}
body.s936-chart-stage .s936deck #playBtn{margin:-2px 0 0!important;padding:0!important;gap:0!important;width:104px!important;min-width:104px!important;display:flex!important;align-items:center;justify-content:center}
body.s936-chart-stage .s936deck #playBtn img{flex:none;max-width:none!important}
body.s936-chart-stage .s936deck #playBtn::before{inset:6px 16px;filter:blur(12px)}
body.s936-chart-stage .s936deck #mainRecBtn{margin-top:-6px}
.s936mando svg{width:58px;height:46px;overflow:visible}
.s936mando .cap{transition:transform .09s ease-out}
.s936mando .glow{opacity:.5;transition:opacity .15s}
.s936mando:hover .glow{opacity:.95}
.s936mando:active .cap,.s936mando.is-down .cap{transform:translateY(3.500px)}
.s936mando:active .glow,.s936mando.is-down .glow{opacity:1}
.s936mando:disabled{opacity:.35!important;cursor:default}
.s936mando:focus-visible{outline:2px solid #26e8e0;outline-offset:-2px}
.s936mando .reel{animation:s936reel 5s linear infinite paused}
html.s936-rolling .s936mando .reel{animation-play-state:running}
.s936mando.is-down .reel{animation-duration:.55s;animation-play-state:running!important}
#s936Back.is-down .reel{animation-direction:reverse}
@keyframes s936reel{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.s936mando .reel{animation:none}}
/* En pantallas angostas, dentro del Chart, el encabezado se recoge para dejarle el espacio a la canción. */
@media (max-width:1050px){
  body.s936-chart-stage{display:flex!important;flex-direction:column!important;height:100vh!important;height:100dvh!important;min-height:0!important;overflow:hidden!important}
  body.s936-chart-stage > header{flex:none}
  body.s936-chart-stage > main{flex:1 1 0!important}
  body.s936-chart-stage header{display:flex!important;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 14px!important;padding:8px 10px!important}
  body.s936-chart-stage header .brand{display:none!important}
  body.s936-chart-stage header .song-center{flex:1 1 100%;min-width:0;display:flex;flex-direction:column;gap:6px}
  body.s936-chart-stage header .song-title-input{width:100%!important;max-width:none!important;text-align:center;margin:0!important;padding:2px 0!important}
  body.s936-chart-stage header .song-row{display:flex!important;flex-wrap:nowrap!important;gap:6px!important;overflow-x:auto;scrollbar-width:none;margin:0!important}
  body.s936-chart-stage header .song-row select{flex:1 0 128px!important;width:auto!important;min-width:0!important}
  body.s936-chart-stage header .transport{flex:0 1 auto;width:auto!important;max-width:100%}
  body.s936-chart-stage header .transport .btn{width:auto}
  body.s936-chart-stage header .tempo-zone{width:auto!important}
}
/* Celular acostado: solo la pletina y la canción. */
@media (max-width:1050px) and (max-height:500px){body.s936-chart-stage header .song-center,body.s936-chart-stage header .tempo-zone{display:none!important}}
/* Las partes y el cambio de vista van primero; las figuras bajan a su renglón. */
@media (max-width:900px){
  body.s936-chart-stage .s936-ch-head{flex-wrap:wrap!important;row-gap:6px!important}
  body.s936-chart-stage .s936-ch-head .s936sc{flex:1 1 0!important}
  body.s936-chart-stage .s936-ch-head .s936-ch-inst-wrap{flex:none!important;margin-left:auto!important}
  body.s936-chart-stage .s936-ch-head .s936pg-toolbar{order:2;max-width:100%;overflow-x:auto;scrollbar-width:none}
}
@media (max-width:760px){
  body.s936-chart-stage header .s936deck{order:-1;padding:0 6px;gap:0}
  body.s936-chart-stage header .s936deck .s936mando{width:50px!important;min-width:50px!important}
  body.s936-chart-stage header .s936mando svg{width:50px}
  body.s936-chart-stage header .s936deck #playBtn{width:92px!important;min-width:92px!important}
}`;
  document.head.append(css);

  // Un disco de vidrio con aro de luz, visto en la misma perspectiva del Play.
  const spoke = [0, 60, 120, 180, 240, 300].map((a) => `<path d="M-2.600 -23.500h5.200l-1 5.500h-3.200z" transform="rotate(${a})"/>`).join('');
  const disc = (id, icon, reel) => `<svg viewBox="0 0 64 50" aria-hidden="true"><defs>
<linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#0d6f74"/><stop offset=".5" stop-color="#1fd6d0"/><stop offset="1" stop-color="#0b5a60"/></linearGradient>
<radialGradient id="${id}g" cx=".5" cy=".9" r=".9"><stop offset="0" stop-color="#12474c"/><stop offset=".6" stop-color="#0a1c21"/><stop offset="1" stop-color="#05090c"/></radialGradient></defs>
<ellipse cx="32" cy="33" rx="30.500" ry="16" fill="#05080a"/><ellipse cx="32" cy="32" rx="30" ry="15.500" fill="none" stroke="#3a4a50" stroke-width="1"/>
<ellipse class="glow" cx="32" cy="32.500" rx="28.500" ry="14.500" fill="none" stroke="#26e8e0" stroke-width="1.600"/>
<g class="cap"><path d="M6 22v6.500a26 14.500 0 0 0 52 0V22z" fill="url(#${id}s)"/><ellipse cx="32" cy="22" rx="26" ry="15" fill="#8ffaf3"/><ellipse cx="32" cy="22" rx="24.300" ry="13.600" fill="url(#${id}g)"/>
${reel ? `<g transform="translate(32 22) scale(1 .56)"><g class="reel" fill="#4fd6d0" opacity=".75">${spoke}</g></g>` : '<ellipse cx="32" cy="22" rx="20.500" ry="11.200" fill="none" stroke="#4fd6d0" stroke-width=".9" opacity=".45"/>'}
<path d="M11.500 17.500a21.500 11 0 0 1 41 0a30 13 0 0 0-41 0z" fill="#fff" opacity=".13"/>
<g transform="translate(32 22) scale(.92 .74)" fill="#d8fffc" stroke="#d8fffc" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round">${icon}</g></g></svg>`;
  const ICON = { s936ToStart: ['<path d="M-7 -7.500v15" stroke-width="3"/><path d="M8 -7.500v15l-11 -7.500z"/>'], s936Back: ['<path d="M-1 -7v14l-10 -7zM10.500 -7v14l-10 -7z"/>', 1], s936Next: ['<path d="M1 -7v14l10 -7zM-10.500 -7v14l10 -7z"/>', 1] };
  Object.entries(ICON).forEach(([id, [icon, reel]]) => { const b = $(id); if (b) b.innerHTML = disc(id, icon, reel); });
  const name = document.createElement('span'); name.className = 's936deck-name'; name.setAttribute('aria-hidden', 'true'); name.textContent = '936 STUDIO';
  document.querySelector('.s936deck')?.append(name);
  // Los carretes giran mientras suena, venga el play de donde venga.
  const roll = () => document.documentElement.classList.toggle('s936-rolling', !!api()?.playing());
  ['start', 'stop'].forEach((k) => window.addEventListener('studio936:chart-practice-' + k, () => setTimeout(roll, 0)));

  // Un toque: un compás. Sostenido: corre en silencio y, al soltar, sigue sonando si venía sonando.
  function hold(btn, way) {
    if (!btn) return; let wait = 0, run = 0, resume = false, alone = null;
    const end = () => { clearTimeout(wait); btn.classList.remove('is-down'); if (run) { clearInterval(run); if (resume && api().play(null, { loop: !alone, sourceLabel: 'Canción completa' }) && alone) rec()?.listen(alone); } wait = 0; setTimeout(() => { run = 0; }, 0); };
    btn.addEventListener('pointerdown', (e) => {
      if (e.button || btn.disabled) return;
      wait = setTimeout(() => { btn.classList.add('is-down'); resume = api().wholeSong(); alone = rec()?.listening(); if (api().playing()) api().stop(); api().nudge(way); run = setInterval(() => api().nudge(way), 130); }, 380);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => btn.addEventListener(t, () => { if (wait) end(); }));
    btn.addEventListener('click', () => { if (!run) api()?.nudge(way); });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  hold($('s936Back'), -1); hold($('s936Next'), 1);
  $('s936ToStart')?.addEventListener('click', () => api()?.to(0));

  // Mientras se graba no se puede saltar: la toma quedaría corrida.
  const lock = (on) => ['s936ToStart', 's936Back', 's936Next'].forEach((id) => { const b = $(id); if (b) b.disabled = !!on; });
  window.Studio936RecordHub?.onChange?.(lock);

  const BUSY = '.s936pr,.s936tk,.s936pg-big-backdrop,.s936-ch-pop,#s936LibraryPanelOverlay.is-open,[role=dialog]';
  const shown = (n) => n.getClientRects().length > 0;
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !api()?.active()) return;
    if (e.target.closest?.('input,textarea,select,[contenteditable=true],[role=menu],[role=radiogroup]' + (e.key === ' ' ? ',button,a' : '')) || [...document.querySelectorAll(BUSY)].some(shown)) return;
    const run = { ArrowLeft: () => api().nudge(-1), ArrowRight: () => api().nudge(1), Home: () => api().to(0), ' ': () => { if (!e.repeat) $('playBtn')?.click(); } }[e.key];
    if (run) { e.preventDefault(); run(); }
  });
})();
