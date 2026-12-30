// Visuales: cómo se ve todo el estudio. Oscura (la de siempre), Océano, Suave, Cielo, Desierto, Clara y Alto contraste. Se guarda en este equipo.
// La clara da vuelta a los tonos de toda la página y conserva los colores; fotos, íconos y teclas de piano se quedan como son.
(function () {
  'use strict';
  const KEY = 's936_visual_v1', LIST = [['oscura', 'Oscura', '#0a0c10', '#00ffcc', '#e8f4f2'], ['oceano', 'Océano', 'linear-gradient(160deg,#0a2f4d,#06485a)', '#00ffcc', '#e8f4f2'], ['suave', 'Suave', '#23292f', '#5ccdb6', '#d3dcda'], ['cielo', 'Cielo', 'linear-gradient(180deg,#b9dcf7,#eaf5fd)', '#00856b', '#17201e'], ['desierto', 'Desierto', 'linear-gradient(180deg,#f6c9a4,#fbeed9)', '#00856b', '#17201e'], ['clara', 'Clara', '#f5f7f6', '#00856b', '#17201e'], ['contraste', 'Alto contraste', '#000000', '#00ffcc', '#ffffff']];
  const css = document.createElement('style'), KEEP = 'img:not(.s936luz),video,#piano,.s936-ch-piano-mini,.s936-ch-fret-mini,.s936vi-keep,.l-keep,.s936tr-clipbox,.s936bl-clip,iframe:not([title="Cántalo"])';
  css.textContent = `
html[data-visual=suave]{filter:brightness(1.12) contrast(.8) saturate(.86);background:#1b2024}
html:is([data-visual=clara],[data-visual=cielo],[data-visual=desierto]){filter:invert(.955) hue-rotate(180deg);background:#fff}
html:is([data-visual=clara],[data-visual=cielo],[data-visual=desierto]) :is(${KEEP}){filter:invert(1) hue-rotate(180deg)}
html:is([data-visual=clara],[data-visual=cielo],[data-visual=desierto]) :is(${KEEP}) :is(${KEEP}){filter:none}
html:is([data-visual=clara],[data-visual=cielo],[data-visual=desierto]) img[src*="_logo"]{filter:none!important}
html:is([data-visual=clara],[data-visual=cielo],[data-visual=desierto]) .s936-ch-fret-mini{background-color:#20150e!important}
/* El color se suma a toda la página (los negros lo toman, los blancos quedan). En las claras va al revés, porque la página ya está dada vuelta. */
html:is([data-visual=oceano],[data-visual=cielo],[data-visual=desierto])::after{content:'';position:fixed;inset:0;z-index:2147483647;pointer-events:none;mix-blend-mode:screen;background:var(--s936-tinte)}
html[data-visual=oceano]{background:#06283f;--s936-tinte:linear-gradient(160deg,#07304f 0%,#053a55 45%,#04505c 100%)}
html[data-visual=cielo]{--s936-tinte:linear-gradient(180deg,#002c4d 0%,#001c33 45%,#00101f 100%)}
html[data-visual=desierto]{--s936-tinte:linear-gradient(180deg,#4a2a00 0%,#362100 45%,#221600 100%)}
html[data-visual=contraste]{filter:brightness(1.22);background:#000}
html[data-visual=contraste] :is(button,select,input,textarea){border-color:rgba(255,255,255,.62)!important}
html[data-visual=contraste] :is(.is-on,.is-active){border-color:#00ffcc!important}
html[data-visual=suave] dialog{filter:brightness(1.12) contrast(.8) saturate(.86)}
html:is([data-visual=clara],[data-visual=cielo],[data-visual=desierto]) dialog{filter:invert(.955) hue-rotate(180deg)}
html[data-visual=contraste] dialog{filter:brightness(1.22)}
#s936viBtn{position:fixed;right:112px;bottom:14px;z-index:100000;display:flex;align-items:center;justify-content:center;width:34px;height:34px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:#14191c;color:#cfe0dc;cursor:pointer}
#s936viBtn .s936vi-now{display:none}
#s936viBtn:hover{background:#20282c}
#s936viBtn:focus-visible,.s936vi button:focus-visible{outline:2px solid #00ffcc;outline-offset:2px}
.s936vi{position:fixed;right:20px;bottom:72px;z-index:100001;display:flex;flex-direction:column;gap:4px;width:220px;padding:10px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:#11171a;box-shadow:0 14px 40px rgba(0,0,0,.45);font:600 14px/1.2 Inter,system-ui,sans-serif}
.s936vi button{display:flex;align-items:center;gap:12px;min-height:46px;padding:0 10px;border:0;border-radius:10px;background:none;color:#e8f4f2;font:inherit;text-align:left;cursor:pointer}
.s936vi button:hover{background:rgba(255,255,255,.07)}
.s936vi button[aria-checked=true]{background:rgba(0,255,204,.13);color:#7dffe0}
.s936vi i{display:flex;align-items:center;justify-content:center;gap:4px;width:44px;height:30px;border-radius:7px;border:1px solid rgba(128,128,128,.5)}
.s936vi i b{width:9px;height:9px;border-radius:50%}.s936vi i u{width:14px;height:3px;border-radius:2px}`;
  document.head.append(css);
  const get = () => { try { return localStorage.getItem(KEY) || 'oscura'; } catch (_) { return 'oscura'; } };
  function set(v) { const ok = LIST.some((l) => l[0] === v) ? v : 'oscura'; if (ok === 'oscura') document.documentElement.removeAttribute('data-visual'); else document.documentElement.dataset.visual = ok; try { localStorage.setItem(KEY, ok); } catch (_) {} show(); }
  let btn = null, menu = null;
  const EN = { oscura: 'Dark', oceano: 'Ocean', suave: 'Soft', cielo: 'Sky', desierto: 'Desert', clara: 'Light', contraste: 'High contrast' }, name = (l) => (document.documentElement.lang === 'en' ? EN[l[0]] : l[1]);
  // El botón dice qué visual está puesta (dentro de la pantallita del tempo).
  const show = () => { if (!btn) return; const l = LIST.find((x) => x[0] === get()) || LIST[0]; btn.querySelector('.s936vi-now i').style.background = 'linear-gradient(90deg,transparent 50%,' + l[3] + ' 50%),' + l[2]; btn.querySelector('.s936vi-now span').textContent = name(l); };
  set(get());
  function close(back) { if (!menu) return; menu.remove(); menu = null; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', away, true); if (back) btn.focus(); }
  const away = (e) => { if (!menu.contains(e.target) && !btn.contains(e.target)) close(); };
  function open() {
    menu = document.createElement('div'); menu.className = 's936vi'; menu.setAttribute('role', 'radiogroup'); menu.setAttribute('aria-label', 'Visuales del estudio');
    LIST.forEach(([id, label, bg, a, t]) => { const b = document.createElement('button'), i = document.createElement('i'), c = document.createElement('b'), u = document.createElement('u'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(get() === id)); i.className = 's936vi-keep'; i.style.background = bg; c.style.background = a; u.style.background = t; i.append(c, u); b.append(i, name([id, label])); b.onclick = () => { set(id); menu.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); }; menu.append(b); });
    if (window.Studio936Bienvenida) { const b = document.createElement('button'), i = document.createElement('i'); b.type = 'button'; i.className = 's936vi-keep'; i.style.background = 'center/cover url("img/entrada/fin.jpg")'; b.append(i, document.documentElement.lang === 'en' ? 'Opening video' : 'Entrada en video'); b.onclick = () => { close(); window.Studio936Bienvenida.settings(); }; menu.append(b); }
    menu.addEventListener('keydown', (e) => { const l = [...menu.children], n = l.indexOf(document.activeElement); if (e.key === 'Escape') close(true); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') l[(n + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); else return; e.preventDefault(); e.stopPropagation(); });
    document.body.append(menu); { const r = btn.getBoundingClientRect(), low = r.bottom + 8 + menu.offsetHeight > innerHeight; menu.style.right = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, innerWidth - r.right)) + 'px'; menu.style.top = low ? 'auto' : r.bottom + 8 + 'px'; menu.style.bottom = low ? '8px' : 'auto'; } btn.setAttribute('aria-expanded', 'true'); document.addEventListener('pointerdown', away, true); (menu.querySelector('[aria-checked=true]') || menu.firstChild).focus();
  }
  btn = document.createElement('button'); btn.type = 'button'; btn.id = 's936viBtn'; btn.title = 'Visuales: oscura, océano, suave, cielo, desierto, clara o alto contraste'; btn.setAttribute('aria-label', 'Visuales'); btn.setAttribute('aria-expanded', 'false'); btn.innerHTML = '<svg class="s936vi-ico" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="7.500" fill="none" stroke="currentColor" stroke-width="1.500"/><path d="M10 2.500a7.500 7.500 0 0 1 0 15z" fill="currentColor"/></svg><span class="s936vi-now"><i class="s936vi-keep"></i><span></span></span>'; btn.onclick = () => (menu ? close() : open());
  document.body.append(btn); show(); window.Studio936Visuales = { get, set, show };
})();
