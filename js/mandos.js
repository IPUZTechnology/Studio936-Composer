// La barra principal es una grabadora digital del color del tema: teclas de vidrio iluminado, todas iguales,
// y una pantalla con los carretes, la parte y el tiempo. Trae ⏮ inicio, ⏪ atrás y ⏩ adelante, que mueven la
// misma línea que usan el ▶ general, el de cada canal y el micrófono (suite-pro-chart…: mandos).
// Teclado: ← y → un compás, Inicio al principio, barra espaciadora tocar o parar.
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), api = () => window.Studio936SuiteProChart?.mandos, rec = () => window.Studio936TrackRecorder;
  const css = document.createElement('style');
  css.textContent = `
/* Todas las teclas miden lo mismo (--k). El «#s936deck» no existe: le da más peso a estas reglas que a las viejas de .btn, que encogían las teclas. */
/* El cuerpo es luz y sombra sobre el color que haya detrás: por eso siempre es del tema. */
html{--pletina:repeating-linear-gradient(90deg,rgba(255,255,255,.022) 0 1px,transparent 1px 3px),linear-gradient(180deg,rgba(255,255,255,.15),rgba(255,255,255,.05) 45%,rgba(255,255,255,.02));
  --pletina-borde:inset 0 1px 0 rgba(255,255,255,.24),inset 0 0 0 1px rgba(255,255,255,.09),0 5px 14px rgba(0,0,0,.34)}
/* Estas tres se dan vuelta enteras: la luz de arriba se pinta al revés. */
html:is([data-visual=clara],[data-visual=cielo],[data-visual=desierto]){--pletina:repeating-linear-gradient(90deg,rgba(255,255,255,.03) 0 1px,transparent 1px 3px),linear-gradient(180deg,rgba(0,0,0,.75),rgba(0,0,0,.1) 48%,rgba(255,255,255,.1));
  --pletina-borde:inset 0 1px 0 #000,inset 0 0 0 1px rgba(255,255,255,.13),0 5px 14px rgba(255,255,255,.16)}
body:is(#s936deck,*) header .transport:is(#s936deck,.s936deck){position:relative;display:flex!important;flex-wrap:nowrap!important;align-items:flex-start!important;justify-content:flex-start!important;justify-self:center;gap:4px!important;width:auto!important;max-width:100%;--k:clamp(42px,calc((100vw - 560px)/13.700),64px);height:calc(var(--k) + 42px);margin:0!important;padding:8px 14px 0!important;border-radius:20px;background:var(--pletina);box-shadow:var(--pletina-borde)}
:is(#s936deck,.s936deck)>*{flex-shrink:0!important}
:is(#s936deck,.s936deck)>button{position:relative!important;display:block!important;width:var(--k)!important;min-width:var(--k)!important;max-width:none!important;height:var(--k)!important;min-height:0!important;margin:0;padding:0!important;border:0!important;border-radius:16px!important;background:none!important;box-shadow:none!important;transform:none!important;filter:none!important;animation:none!important;transition:none!important;touch-action:manipulation;-webkit-touch-callout:none;user-select:none}
:is(#s936deck,.s936deck)>#playBtn{padding:0!important}
:is(#s936deck,.s936deck)>#playBtn::before{display:none!important}
body:not(.s936-chart-stage) :is(#s936deck,.s936deck)>.s936mando{display:none!important}
:is(#s936deck,.s936deck)>:is(#s936ToStart,#supraconsoleBtn){margin-left:13px!important}
:is(#s936deck,.s936deck)>:is(#s936ToStart,#supraconsoleBtn)::after{content:'';position:absolute;left:-9px;top:8px;bottom:8px;width:1px;background:rgba(255,255,255,.17);box-shadow:-1px 0 0 rgba(0,0,0,.45)}
:is(#s936deck,.s936deck) svg.s936key{pointer-events:none;display:block;width:100%;height:100%;overflow:visible;margin:0;transition:none;border:0;background:none}
:is(#s936deck,.s936deck) .cap{transition:transform .09s ease-out}
:is(#s936deck,.s936deck) .glow{opacity:.35;transition:opacity .15s}
:is(#s936deck,.s936deck) :is(.lit,.halo){opacity:0;transition:opacity .15s}
:is(#s936deck,.s936deck)>button:hover .glow{opacity:.95}
:is(#s936deck,.s936deck)>button:is(:active,.is-down) .glow{opacity:1}
:is(#s936deck,.s936deck)>button:is(:active,.is-down) .cap{transform:translateY(4px)}
:is(#s936deck,.s936deck)>button:disabled{opacity:.35!important;cursor:default}
:is(#s936deck,.s936deck)>button:focus-visible{outline:2px solid #26e8e0!important;outline-offset:0}
/* El hueco de la botonera. */
:is(#s936deck,.s936deck)::before{content:'';position:absolute;left:9px;right:9px;top:5px;height:calc(var(--k) + 5px);border-radius:16px;background:rgba(0,0,0,.2);box-shadow:inset 0 2px 5px rgba(0,0,0,.45),inset 0 -1px 0 rgba(255,255,255,.08);pointer-events:none}
/* Las figuras del estudio, en luz, grabadas dentro del vidrio de su tecla. */
:is(#s936deck,.s936deck)>button>img.s936luz{position:absolute!important;left:50%;top:44.5%;width:auto!important;height:calc(var(--k)*.6)!important;max-width:calc(var(--k)*.7)!important;object-fit:contain;transform:translate(-50%,-50%);transition:transform .09s ease-out;filter:drop-shadow(0 0 4px rgba(38,232,224,.3))!important;pointer-events:none}
:is(#s936deck,.s936deck)>#studioToggleBtn>img.s936luz{height:calc(var(--k)*.54)!important}
:is(#s936deck,.s936deck)>button:active>img.s936luz{transform:translate(-50%,calc(-50% + 4px))}
/* Encendida: la función abierta, el Play sonando (hundido y en pausa) y Grabar grabando. */
:is(#s936deck,.s936deck)>button:is(.active,.btn-stop,.btn-song-active,.is-recording) :is(.lit,.halo,.glow){opacity:1}
:is(#s936deck,.s936deck)>button.active>img.s936luz{filter:brightness(.22)!important}
#s936Loop.active .ico{stroke:#04282b;fill:none}
#playBtn .stop{display:none}
#playBtn:is(.btn-stop,.btn-song-active) .cap{transform:translateY(4px)}
#playBtn:is(.btn-stop,.btn-song-active) .stop{display:inline}
#playBtn:is(.btn-stop,.btn-song-active) .go{display:none}
#playBtn:is(.btn-stop,.btn-song-active) .ico{fill:#04282b;stroke:#04282b}
:is(#s936deck,.s936deck)>#mainRecBtn.is-recording .halo{animation:s936rec 1.1s ease-in-out infinite}
@keyframes s936rec{50%{opacity:.25}}
/* La pantalla: qué suena, dónde va y qué hace cada tecla. */
.s936lcd{position:absolute;left:14px;right:14px;bottom:8px;display:flex;align-items:center;gap:10px;height:21px;padding:0 9px;border-radius:7px;background:linear-gradient(180deg,rgba(2,14,17,.9),rgba(5,34,38,.84));box-shadow:inset 0 1px 3px rgba(0,0,0,.9),inset 0 0 0 1px rgba(38,232,224,.22);font:700 11px/1 Inter,system-ui,sans-serif;letter-spacing:.04em;color:#7df5ee;pointer-events:none;white-space:nowrap}
.s936lcd>span{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:7px}
.s936lcd b{font:inherit;font-size:9px;letter-spacing:.24em}
.s936lcd>.s936lcd-mid{flex:1.700 1 0;display:block;overflow:hidden;text-overflow:ellipsis;text-align:center;line-height:1.500;text-shadow:0 0 7px rgba(38,232,224,.4)}
.s936lcd-mid i{font-style:normal}.s936lcd-mid em{font-style:normal;color:#ffa79f;margin-left:12px;text-shadow:0 0 7px rgba(255,81,72,.5)}.s936lcd-mid em::before{content:'';display:inline-block;width:7px;height:7px;margin-right:5px;border-radius:50%;background:#ff5148;box-shadow:0 0 6px #ff5148}
.s936lcd>.s936lcd-time{justify-content:flex-end;font-variant-numeric:tabular-nums}
.s936lcd svg{flex:none;width:32px;height:14px}
.s936lcd .reel{animation:s936reel 4s linear infinite paused}
html.s936-rolling .s936lcd .reel{animation-play-state:running}
:is(#s936deck,.s936deck):has(.is-down) .s936lcd .reel{animation-duration:.5s;animation-play-state:running}
:is(#s936deck,.s936deck):has(#s936Back.is-down) .s936lcd .reel{animation-direction:reverse}
@keyframes s936reel{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.s936lcd .reel,.s936deck .halo{animation:none!important}}
/* La grabadora en todo el centro, con la canción debajo; el logo y el tempo a los lados. */
@media (min-width:1051px){
  body:is(#s936deck,*) header{display:grid!important;grid-template-columns:minmax(150px,1fr) auto minmax(max-content,1fr)!important;grid-template-rows:auto auto!important;grid-template-areas:none!important}
  body:is(#s936deck,*) header .brand{grid-area:1/1/3/2!important}
  body:is(#s936deck,*) header .transport{grid-area:1/2/2/3!important}
  body:is(#s936deck,*) header .tempo-zone{grid-area:1/3/2/4!important}
  body:is(#s936deck,*) header .song-center{grid-area:2/2/3/3!important;width:0;min-width:max(100%,min(620px,calc(100vw - 510px)));align-items:center}
  body:is(#s936deck,*) header .song-row{width:100%;justify-content:center;flex-wrap:nowrap!important}
  body:is(#s936deck,*) header .song-row select{flex:1 1 0;min-width:0!important;width:auto!important}
  body:is(#s936deck,*) header .tempo-zone{justify-self:end}
}
@media (min-width:1051px) and (max-width:1300px){body:is(#s936deck,*) header .transport:is(#s936deck,.s936deck){gap:0!important;padding:8px 10px 0!important}.s936lcd{left:10px;right:10px}}
/* El tempo es la pieza gemela de la botonera: mismo cuerpo, misma altura y su pantallita, con el tema, el idioma y la ayuda. */
body:is(#s936deck,*) header .tempo-zone{display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:space-between!important;gap:5px!important;width:auto!important;margin:0!important;padding:7px 12px 8px!important;border-radius:20px;background:var(--pletina);box-shadow:var(--pletina-borde)}
body:is(#s936deck,*) header .tempo-zone .bpm-line{flex:1 1 auto;display:flex!important;align-items:center!important;justify-content:space-between!important;padding:0!important;background:none;box-shadow:none}
.s936util{flex:none;display:flex;align-items:stretch;height:28px;border-radius:8px;background:linear-gradient(180deg,rgba(2,14,17,.9),rgba(5,34,38,.84));box-shadow:inset 0 1px 3px rgba(0,0,0,.9),inset 0 0 0 1px rgba(38,232,224,.22)}
body:is(#s936deck,*) .s936util>button{position:relative!important;inset:auto!important;z-index:auto!important;flex:none;display:flex!important;align-items:center;justify-content:center;gap:7px;width:auto!important;min-width:0!important;height:28px!important;min-height:0!important;margin:0!important;padding:0 11px!important;border:0!important;border-radius:8px!important;background:none!important;color:#7df5ee!important;font:700 12px/1 Inter,system-ui,sans-serif!important;letter-spacing:.03em!important;text-transform:none!important;box-shadow:none!important;transform:none!important;white-space:nowrap;cursor:pointer}
body:is(#s936deck,*) .s936util>button::before{content:'';position:absolute;inset:-5px 0 -8px} /* se toca fácil aunque la pantallita sea delgada */
body:is(#s936deck,*) .s936util>button+button{border-left:1px solid rgba(38,232,224,.2)!important;border-radius:0!important}body:is(#s936deck,*) .s936util>button:last-child{border-radius:0 8px 8px 0!important}
body:is(#s936deck,*) header .bpm-line .preset-btn{display:flex!important;align-items:center;justify-content:center;flex:none;width:34px!important;min-width:0!important;height:26px!important;min-height:0!important;padding:0!important;border-radius:9px!important;font:700 11px/1 Inter,system-ui,sans-serif!important;letter-spacing:0!important}
body:is(#s936deck,*) .s936util>button:hover{color:#fff!important;background:rgba(38,232,224,.14)!important}body:is(#s936deck,*) .s936util>button:focus-visible{outline:2px solid #26e8e0!important;outline-offset:-2px}
body:is(#s936deck,*) .s936util>#s936viBtn{order:0;flex:1 1 auto;justify-content:flex-start}
body:is(#s936deck,*) .s936util>#langBtn{order:1}body:is(#s936deck,*) .s936util>#helpBtn{order:2}
.s936util>#s936viBtn .s936vi-ico{display:none}.s936util>#s936viBtn .s936vi-now{display:flex;align-items:center;gap:7px}
.s936util .s936vi-now i{width:15px;height:15px;border-radius:50%;border:1px solid rgba(125,245,238,.7);box-sizing:border-box}
.s936util .s936lang{display:flex;gap:7px}.s936util .s936lang b{font:inherit;opacity:.72}.s936util .s936lang b.is-on{opacity:1;color:#fff;box-shadow:0 2px 0 #26e8e0}
@media (min-width:1051px){body:is(#s936deck,*) header .tempo-zone{align-self:stretch!important}}
#metroBtn>img.s936luz{filter:none}
/* En pantallas angostas, dentro del Chart, el encabezado se recoge para dejarle el espacio a la canción. */
@media (max-width:1050px){
  body.s936-chart-stage{display:flex!important;flex-direction:column!important;height:100vh!important;height:100dvh!important;min-height:0!important;overflow:hidden!important}
  body.s936-chart-stage > header{flex:none}
  body.s936-chart-stage > main{flex:1 1 0!important}
  body.s936-chart-stage:is(#s936deck,*) header{display:flex!important;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 14px!important;padding:8px 10px!important}
  body.s936-chart-stage:is(#s936deck,*) header .brand{display:none!important}
  body.s936-chart-stage:is(#s936deck,*) header .song-center{flex:1 1 100%;min-width:0;display:flex;flex-direction:column;gap:6px}
  body.s936-chart-stage:is(#s936deck,*) header .song-title-input{width:100%!important;max-width:none!important;text-align:center;margin:0!important;padding:2px 0!important}
  body.s936-chart-stage:is(#s936deck,*) header .song-row{display:flex!important;flex-wrap:nowrap!important;gap:6px!important;overflow-x:auto;scrollbar-width:none;margin:0!important}
  body.s936-chart-stage:is(#s936deck,*) header .song-row select{flex:1 0 128px!important;width:auto!important;min-width:0!important}
  body:is(#s936deck,*) header .transport:is(#s936deck,.s936deck){--k:clamp(50px,calc((100vw - 120px)/13.100),64px)}
  body.s936-chart-stage:is(#s936deck,*) header .transport:is(#s936deck,.s936deck){flex:0 1 auto}
  body.s936-chart-stage:is(#s936deck,*) header .tempo-zone{width:auto!important}
}
/* Celular acostado: solo la pletina y la canción. */
@media (max-width:1050px) and (max-height:500px){body.s936-chart-stage:is(#s936deck,*) header .song-center,body.s936-chart-stage:is(#s936deck,*) header .tempo-zone.tempo-zone{display:none!important}}
/* Las partes y el cambio de vista van primero; las figuras bajan a su renglón. */
@media (max-width:900px){
  body.s936-chart-stage .s936-ch-head{flex-wrap:wrap!important;row-gap:6px!important}
  body.s936-chart-stage .s936-ch-head .s936sc{flex:1 1 0!important}
  body.s936-chart-stage .s936-ch-head .s936-ch-inst-wrap{flex:none!important;margin-left:auto!important}
  body.s936-chart-stage .s936-ch-head .s936pg-toolbar{order:2;max-width:100%;overflow-x:auto;scrollbar-width:none}
}
/* Celular: primero los mandos; lo demás, corriendo la barra. */
@media (max-width:760px){
  body:is(#s936deck,*) header .transport:is(#s936deck,.s936deck){--k:60px;overflow-x:auto!important;height:auto;padding:8px 10px 6px!important}
  :is(#s936deck,.s936deck)>.s936lcd,.s936deck::before{display:none}
  body.s936-chart-stage :is(#s936deck,.s936deck)>:is(.s936mando,#playBtn,#mainRecBtn){order:-1}
  body.s936-chart-stage :is(#s936deck,.s936deck)>#s936ToStart{margin-left:0!important}
  body.s936-chart-stage :is(#s936deck,.s936deck)>#s936ToStart::after{display:none}
}`;
  document.head.append(css);

  // Una tecla de vidrio con aro de luz. `icon` va grabado adentro; las figuras del estudio son su propia imagen.
  const HUES = { luz: ['#0b5a60', '#1fd6d0', '#8ffaf3', '#26e8e0', '#12474c', '#0a1c21', '#d2fffc', '#2ce0d6'], rec: ['#6a0f1a', '#ff5a52', '#ffc2bb', '#ff6a60', '#4c1218', '#210a0e', '#ffd9d4', '#ff4b43'] };
  function put(id, icon, hue) {
    const btn = $(id); if (!btn) return null; const h = HUES[hue || 'luz'], g = (n) => `url(#${id}-${n})`;
    btn.insertAdjacentHTML('afterbegin', `<svg class="s936key" viewBox="0 0 60 60" aria-hidden="true"><defs>
<linearGradient id="${id}-s" x1="0" x2="1"><stop offset="0" stop-color="${h[0]}"/><stop offset=".5" stop-color="${h[1]}"/><stop offset="1" stop-color="${h[0]}"/></linearGradient>
<radialGradient id="${id}-g" cx=".5" cy="1" r="1"><stop offset="0" stop-color="${h[4]}"/><stop offset=".6" stop-color="${h[5]}"/><stop offset="1" stop-color="#05090c"/></radialGradient>
<radialGradient id="${id}-l" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="${h[6]}"/><stop offset="1" stop-color="${h[7]}"/></radialGradient>
<radialGradient id="${id}-h"><stop offset=".5" stop-color="${h[3]}" stop-opacity=".6"/><stop offset="1" stop-color="${h[3]}" stop-opacity="0"/></radialGradient></defs>
<ellipse class="halo" cx="30" cy="31" rx="42" ry="39" fill="${g('h')}"/><rect x="2.500" y="9" width="55" height="49.500" rx="16.500" fill="#05080a" opacity=".6"/>
<rect class="glow" x="3" y="9" width="54" height="49" rx="16" fill="none" stroke="${h[3]}" stroke-width="1.400"/><rect x="4" y="10" width="52" height="47" rx="14.500" fill="${g('s')}"/>
<g class="cap"><rect x="4" y="3.500" width="52" height="46.500" rx="14.500" fill="${h[2]}"/><rect x="5.200" y="4.700" width="49.600" height="44.100" rx="13.300" fill="${g('g')}"/><rect class="lit" x="5.200" y="4.700" width="49.600" height="44.100" rx="13.300" fill="${g('l')}"/>
<path d="M8 17v-1.500A8.500 8.500 0 0 1 16.500 7h27A8.500 8.500 0 0 1 52 15.500V17C40 21.500 20 21.500 8 17z" fill="#fff" opacity=".09"/>
${icon ? `<g class="ico" transform="translate(30 26.700) scale(1.150)" fill="#d8fffc" stroke="#d8fffc" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round">${icon}</g>` : ''}</g></svg>`);
    return btn;
  }
  put('s936ToStart', '<path d="M-6.500 -7v14" stroke-width="2.600"/><path d="M7.500 -7v14l-10.500 -7z"/>');
  put('s936Back', '<path d="M-1 -7v14l-10 -7zM10.500 -7v14l-10 -7z"/>');
  put('s936Next', '<path d="M1 -7v14l10 -7zM-10.500 -7v14l10 -7z"/>');
  put('s936Loop', '<path fill="none" stroke-width="2.200" d="M-9 -.500v-2a4 4 0 0 1 4 -4H7.500M4.500 -10l3.500 3.500l-3.500 3.500M9 .500v2a4 4 0 0 1 -4 4H-7.500M-4.500 10l-3.500 -3.500l3.500 -3.500"/>');
  put('playBtn', '<path class="go" d="M-5.500 -8.500v17l14 -8.500z"/><path class="stop" d="M-6.500 -7.500h4v15h-4zM2.500 -7.500h4v15h-4z"/>');
  $('mainRecBtn')?.querySelector('.rec-ico')?.remove(); put('mainRecBtn', '<circle r="7.500" fill="#ff5148" stroke="#ffd0ca" stroke-width="1.200"/>', 'rec');
  // Las figuras diseñadas para el estudio, las mismas, con sus propios colores (docs/icon/teclas).
  const light = (id, file) => { const img = $(id)?.querySelector('img'); if (img) { img.src = 'docs/icon/teclas/' + file + '.png'; img.className = 's936luz'; } };
  Object.entries({ composeToggleBtn: 'componer', studioToggleBtn: 'studio', tableroBtn: 'chart', supraconsoleBtn: 'consola', libraryBtn: 'libreria' }).forEach(([id, f]) => { put(id); light(id, f); });
  light('metroBtn', 'metronomo');
  // El piano grande lo agrega app.js después: recibe su tecla y su sello apenas llega.
  const piano = () => { if ($('pianoZoomBtn') && !$('pianoZoomBtn').querySelector('.s936key')) { put('pianoZoomBtn'); light('pianoZoomBtn', 'piano'); } };
  new MutationObserver(piano).observe(document.querySelector('.s936deck'), { childList: true }); piano();

  // Visuales, idioma y ayuda se juntan arriba; el de idioma y el de visuales llegan después.
  const util = document.createElement('div'); util.className = 's936util'; document.querySelector('header .tempo-zone')?.append(util);
  // El idioma muestra los dos y prende el que está en uso; el texto del botón (a cuál pasa) lo sigue escribiendo i18n.js.
  const langs = document.createElement('span'); langs.className = 's936lang'; langs.setAttribute('aria-hidden', 'true'); ['ES', 'EN'].forEach((x) => { const t = document.createElement('b'); t.textContent = x; langs.append(t); });
  function words() {
    const l = $('langBtn'), h = $('helpBtn'), en = document.documentElement.lang === 'en';
    if (l && !l.contains(langs)) l.replaceChildren(langs);
    [...langs.children].forEach((t) => t.classList.toggle('is-on', (t.textContent === 'EN') === en));
    window.Studio936Visuales?.show();
    l?.setAttribute('aria-label', en ? 'Cambiar a español' : 'Switch to English');
    const say = en ? '? Help' : '? Ayuda'; if (h && h.textContent !== say) { h.textContent = say; h.setAttribute('aria-label', en ? 'Help' : 'Ayuda'); }
  }
  const seen = new WeakSet();
  const gather = () => { ['s936viBtn', 'langBtn', 'helpBtn'].forEach((id) => {
    const b = $(id); if (!b || !util.isConnected || b.closest('.s936pr')) return;
    if (b.parentNode !== util) util.append(b);
    if (seen.has(b)) return; seen.add(b); b.removeAttribute('data-tip'); // el nombre ya se lee
    if (id === 'helpBtn' && !b.onclick) window.Studio936Help?.bindHelp({ els: { helpBtn: b, closeHelpBtn: $('closeHelpBtn'), helpModal: $('helpModal') } }); // está después de app.js en la página: nadie lo conectaba
    if (id !== 's936viBtn') new MutationObserver(words).observe(b, { childList: true });
  }); words(); };
  gather(); addEventListener('load', gather); document.addEventListener('DOMContentLoaded', gather); setTimeout(gather, 1500);

  // La pantalla. Al señalar una tecla dice qué hace; si no, por dónde va la canción.
  const reel = (x) => `<g transform="translate(${x} 13)"><circle r="10.500" fill="none" stroke="#5fe9e1" stroke-width="2"/><g class="reel" fill="#5fe9e1"><circle r="3"/>${[0, 120, 240].map((a) => `<path d="M-1.800 -8.500h3.600v7h-3.600z" transform="rotate(${a})"/>`).join('')}</g></g>`;
  const lcd = document.createElement('div'), deck = document.querySelector('.s936deck'), min = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  lcd.className = 's936lcd'; lcd.setAttribute('aria-hidden', 'true');
  lcd.innerHTML = `<span><svg viewBox="0 0 60 26">${reel(13)}${reel(47)}<path d="M13 24.500h34" stroke="#5fe9e1" stroke-width="1.500"/></svg><b>936 STUDIO</b></span><span class="s936lcd-mid"><i></i><em></em></span><span class="s936lcd-time"></span>`;
  deck?.append(lcd); const mid = lcd.querySelector('.s936lcd-mid i'), into = lcd.querySelector('.s936lcd-mid em'), clock = lcd.querySelector('.s936lcd-time');
  let over = null;
  function screen() {
    // En qué canal entra lo que se grabe: el que está escogido.
    const layer = window.Studio936Capas?.into() || '', lane = layer ? layer[0].toUpperCase() + layer.slice(1) : api()?.active() ? rec()?.recordTarget?.() || '' : '', red = $('mainRecBtn'), say = layer ? 'Grabar una ' + layer : lane ? 'Grabar en ' + lane : 'Grabar';
    if (red && red.dataset.tip !== say) { red.dataset.tip = say; red.setAttribute('aria-label', say); } if (into.textContent !== lane) into.textContent = lane; into.hidden = !lane || !!over;
    const at = api()?.active() ? api().place() : null, text = over?.dataset.tip || (at ? at.label + ' · compás ' + at.bar : ''), time = at ? min(at.sec) + ' / ' + min(at.total) : ($('bpmDisplay')?.textContent || '') + ' BPM';
    if (mid.textContent !== text) mid.textContent = text; if (clock.textContent !== time) clock.textContent = time;
  }
  deck?.addEventListener('pointerover', (e) => { over = e.pointerType === 'touch' ? null : e.target.closest('button'); screen(); });
  deck?.addEventListener('pointerleave', () => { over = null; screen(); });
  deck?.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { over = e.target; screen(); } });
  deck?.addEventListener('focusout', () => { over = null; screen(); });
  setInterval(() => { if (!document.hidden) screen(); }, 200); screen();
  // Los carretes giran mientras suena, venga el play de donde venga.
  const roll = () => document.documentElement.classList.toggle('s936-rolling', !!api()?.playing());
  ['start', 'stop'].forEach((k) => window.addEventListener('studio936:chart-practice-' + k, () => setTimeout(roll, 0)));

  // Un toque: un compás. Sostenido: corre en silencio y, al soltar, sigue sonando si venía sonando.
  function hold(btn, way) {
    if (!btn) return; let wait = 0, run = 0, resume = false, alone = null;
    const end = () => { clearTimeout(wait); btn.classList.remove('is-down'); if (run) { clearInterval(run); const P = window.Studio936Practica; if (resume && (P?.isOpen() ? P.resume() : api().play(null, { loop: !alone && (P?.loop() ?? true), marked: !alone, sourceLabel: 'Canción completa' })) && alone) rec()?.listen(alone); } wait = 0; setTimeout(() => { run = 0; }, 0); };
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
  const lock = (on) => ['s936ToStart', 's936Back', 's936Next', 's936Loop'].forEach((id) => { const b = $(id); if (b) b.disabled = !!on; });
  window.Studio936RecordHub?.onChange?.(lock);

  const BUSY = '.s936tk,.s936pg-big-backdrop,.s936-ch-pop,#s936LibraryPanelOverlay.is-open,[role=dialog]';
  const shown = (n) => n.getClientRects().length > 0;
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !api()?.active()) return;
    if (e.target.closest?.('input,textarea,select,[contenteditable=true],[role=menu],[role=radiogroup]' + (e.key === ' ' ? ',button,a' : '')) || [...document.querySelectorAll(BUSY)].some(shown)) return;
    const run = { ArrowLeft: () => api().nudge(-1), ArrowRight: () => api().nudge(1), Home: () => api().to(0), ' ': () => { if (!e.repeat) $('playBtn')?.click(); } }[e.key];
    if (run) { e.preventDefault(); run(); }
  });
})();
