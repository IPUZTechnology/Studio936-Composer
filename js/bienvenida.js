// La entrada del estudio: un video corto, el logo encima y se abre la aplicación. Reglas del Owner (30 dic 2026):
// en silencio, se puede saltar, completa una vez al día y después dos segundos, y si el video falla o tarda más de 3 segundos se entra directo.
// Va de primera en la página, para que nada se vea antes. Sale una vez por pestaña: abrir otra canción recarga la página y no debe repetirla.
(function (root) {
  'use strict';
  const KEY = 'studio936_entrada', HERE = 'img/entrada/'; // sin «s936_» al principio: «Canción nueva» borra todo lo que empieza así
  const DAY = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  function clean(p) { p = p && typeof p === 'object' ? p : {}; const s = ['no', 'original', 'mia'].includes(p.sound) ? p.sound : 'no'; return { sound: s, from: Math.max(0, Math.min(3600, Number(p.from) || 0)), name: String(p.name || '').slice(0, 120), off: p.off === true, day: String(p.day || '') }; }
  // nada, quieto (solo el logo), corta o completa.
  const kind = (p, seen, still, today) => (seen || p.off ? 'nada' : still ? 'quieto' : p.day === today ? 'corta' : 'completa');
  if (typeof module !== 'undefined' && module.exports) { module.exports = { clean, kind, DAY }; return; }

  const prefs = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch (_) { return clean(); } }, keep = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...prefs(), ...o })); } catch (_) {} };
  const el = (tag, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t != null) e.textContent = t; return e; };
  const button = (t, fn, cls) => { const b = el('button', cls, t); b.type = 'button'; b.onclick = fn; return b; };
  // La canción de la persona se queda en este equipo.
  const store = (mode, fn) => new Promise((ok, no) => { const r = indexedDB.open('s936_bienvenida', 1); r.onupgradeneeded = () => r.result.createObjectStore('musica'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction('musica', mode), q = fn(t.objectStore('musica')); t.oncomplete = () => { r.result.close(); ok(q.result); }; t.onerror = t.onabort = () => { r.result.close(); no(t.error); }; }; });
  const song = () => store('readonly', (s) => s.get('mia')).catch(() => null);

  const css = el('style'); css.textContent = `
.s936in{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:#040303;opacity:1;transition:opacity .9s ease;filter:none!important;color:#fff;outline:none}
.s936in:not([open]){display:none}.s936in::backdrop{background:none}.s936in.is-out{opacity:0;pointer-events:none}
.s936in>:is(video,.fondo){position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .7s ease;filter:none!important}
.s936in>.fondo{background:center/cover no-repeat}.s936in.is-on>:is(video,.fondo){opacity:1}
.s936in.is-on>:is(video,.fondo){animation:s936in-go 6.500s linear both}@keyframes s936in-go{to{transform:scale(1.050)}}
.s936in::after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse var(--w,37%) 47% at 50% 51%,rgba(8,4,8,.74),rgba(8,4,8,.62) 42%,rgba(8,4,8,.2) 84%,rgba(8,4,8,.14));opacity:0;transition:opacity 1.500s ease}.s936in.is-logo::after{opacity:1}@media (orientation:portrait){.s936in{--w:95%}}
.s936in>.marca{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:20px;width:min(470px,68vw);opacity:0;transform:scale(.94);filter:blur(14px) drop-shadow(0 0 0 transparent)!important;transition:opacity 1.200s ease,transform 1.800s cubic-bezier(.2,.7,.2,1),filter 1.300s ease}
.s936in.is-logo>.marca{opacity:1;transform:none;filter:blur(0) drop-shadow(0 6px 34px rgba(255,196,140,.34))!important}
.s936in>.marca img{width:100%;height:auto;filter:brightness(1.42) contrast(1.050) drop-shadow(0 2px 5px rgba(0,0,0,.6))!important}.s936in>.marca span{padding-left:.42em;color:#7df5dc;font:700 clamp(12px,1.300vw,17px)/1 Inter,system-ui,sans-serif;letter-spacing:.42em;text-transform:uppercase;white-space:nowrap}
.s936in-b{position:absolute;z-index:2;right:max(22px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));display:flex;gap:9px}
.s936in-b button{display:flex;align-items:center;justify-content:center;gap:9px;min-height:44px;padding:0 18px;border:1px solid rgba(255,255,255,.28);border-radius:23px;background:rgba(10,8,8,.46);backdrop-filter:blur(9px);color:#fff;font:600 14px/1 Inter,system-ui,sans-serif;cursor:pointer}
.s936in-b button:hover{background:rgba(10,8,8,.75)}.s936in-b button:focus-visible{outline:2px solid #fff;outline-offset:2px}.s936in-b button[hidden]{display:none}
.s936in.is-still>*,.s936in.is-still::after{animation:none!important;transition:none!important}
.s936in-set{width:min(470px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:0;border:1px solid rgba(255,255,255,.14);border-radius:18px;background:#0e1416;color:#e8f4f2;font:500 15px/1.4 Inter,system-ui,sans-serif}
.s936in-set::backdrop{background:rgba(0,0,0,.6)}.s936in-set>div,.s936in-mine{display:flex;flex-direction:column;gap:12px}.s936in-set>div{gap:16px;padding:20px}
.s936in-set h2{margin:0;font-size:20px;color:#fff}.s936in-set p{margin:0;color:#a9bcb8}.s936in-set .bad{color:#ffb4a8}.s936in-set fieldset{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;border:0}.s936in-set legend{padding:0 0 8px;color:#fff;font-weight:700}
.s936in-set label{display:flex;align-items:center;gap:12px;min-height:46px;cursor:pointer}.s936in-set fieldset>label{padding:0 14px;border-radius:12px;background:#151d20}.s936in-set fieldset>label:has(:checked){background:#12292b;box-shadow:inset 0 0 0 1.500px #26e8e0}
.s936in-set input:is([type=radio],[type=checkbox]){flex:none;width:19px;height:19px;margin:0;accent-color:#26e8e0}.s936in-set input[type=range]{flex:1;min-width:0;accent-color:#26e8e0}
.s936in-mine{padding:14px;border-radius:12px;background:#151d20}.s936in-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.s936in-row .end{margin-left:auto}.s936in-row span{overflow-wrap:anywhere}
.s936in-set button{min-height:44px;padding:0 16px;border:1px solid rgba(255,255,255,.14);border-radius:11px;background:#182023;color:#e8f4f2;font:inherit;cursor:pointer}.s936in-set button:hover{background:#212b2f}.s936in-set button.pri{background:#26e8e0;border-color:#26e8e0;color:#04211f;font-weight:700}.s936in-set :is(button,input):focus-visible{outline:2px solid #26e8e0;outline-offset:2px}`;

  let box = null;
  async function show(how, again) {
    if (box) return; if (!css.isConnected) document.head.append(css); const p = prefs(), me = box = el('dialog', 's936in'), mark = el('div', 'marca'), logo = el('img'), row = el('div', 's936in-b'), tall = innerHeight > innerWidth, times = [], later = (f, ms) => times.push(setTimeout(f, ms)); let v = null, music = null, over = false, fading = 0;
    me.setAttribute('aria-label', 'Studio 9:36'); logo.src = HERE + 'logo.png'; logo.alt = 'Studio 9:36'; mark.append(logo, el('span', '', 'Composer Station')); const voice = () => music || (v && !v.muted ? v : null);
    const end = (ms) => {
      if (over) return; over = true; times.forEach(clearTimeout); me.classList.add('is-out'); const a = voice(), from = a ? a.volume : 0, t0 = performance.now(), low = () => { const k = Math.min(1, (performance.now() - t0) / ms); if (a) a.volume = from * (1 - k) * (1 - k); if (k < 1) fading = requestAnimationFrame(low); }; low();
      me.style.transitionDuration = ms + 'ms'; setTimeout(() => { cancelAnimationFrame(fading); if (music) { music.pause(); URL.revokeObjectURL(music.src); } if (v) { v.pause(); v.removeAttribute('src'); v.replaceChildren(); v.load(); } me.close(); me.remove(); box = null; }, ms + 30);
    };
    const skip = button('Saltar', () => end(320)), loud = button('', () => sound(true)); loud.hidden = true; loud.setAttribute('aria-label', 'Prender el sonido'); loud.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/></svg>Prender el sonido'; row.append(loud, skip);
    // El navegador puede no dejar sonar sin un clic: entonces sigue en silencio y sale el parlante.
    async function sound() { try { if (p.sound === 'mia') { if (!music) return; await music.play(); } else if (v) { v.muted = false; await v.play(); } loud.hidden = true; if (over) { music?.pause(); } } catch (_) { if (over) return; loud.hidden = false; if (v && p.sound === 'original') { v.muted = true; v.play().catch(() => {}); } } }
    me.addEventListener('cancel', (e) => { e.preventDefault(); end(320); }); me.addEventListener('keydown', (e) => { e.stopPropagation(); if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) { e.preventDefault(); end(320); } });
    if (how === 'completa') {
      v = el('video'); v.muted = v.defaultMuted = v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true; v.setAttribute('aria-hidden', 'true'); v.poster = HERE + 'inicio.jpg';
      const f = tall ? 'celular' : 'entrada'; for (const [ext, type] of [['webm', 'video/webm; codecs="vp9,opus"'], ['mp4', 'video/mp4']]) { const s = el('source'); s.src = HERE + f + '.' + ext; s.type = type; v.append(s); } v.lastChild.addEventListener('error', () => end(250)); me.append(v);
    } else { const f = el('div', 'fondo'); f.style.backgroundImage = 'url("' + HERE + 'fin.jpg")'; if (tall) f.style.backgroundPosition = '38% 50%'; me.append(f); if (how === 'quieto') me.classList.add('is-still'); }
    me.append(mark, row); document.body.append(me); me.showModal(); me.tabIndex = -1; me.focus({ preventScroll: true });
    if (how !== 'completa') { requestAnimationFrame(() => me.classList.add('is-on', 'is-logo')); later(() => end(how === 'quieto' ? 1 : 600), how === 'quieto' ? 1200 : 1500); return; }
    let on = false; v.addEventListener('playing', () => { if (on || over) return; on = true; if (!again) keep({ day: DAY(new Date()) }); later(() => me.classList.add('is-logo'), 1300); if (p.sound !== 'no') sound(); }); v.addEventListener('ended', () => later(() => end(900), 1300));
    v.addEventListener('loadeddata', () => me.classList.add('is-on'), { once: true }); later(() => { if (!on) end(250); }, 3000); later(() => end(500), 9000); v.play().catch(() => {});
    if (p.sound === 'mia') { const b = await song(); if (b && !over) { music = new Audio(URL.createObjectURL(b)); music.currentTime = p.from; if (on) sound(); } }
  }

  // ── Cómo se quiere la entrada ── Se abre desde el menú de visuales.
  function settings() {
    if (!css.isConnected) document.head.append(css); const d = el('dialog', 's936in-set'), inn = el('div'); d.setAttribute('aria-label', 'Entrada del estudio'); let try1 = null, bad = '', ask = null, len = 0;
    const hush = () => { if (try1) { try1.pause(); URL.revokeObjectURL(try1.src); try1 = null; } }, clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    const draw = () => {
      const p = prefs(), f = el('fieldset'), r = el('div', 's936in-row'), was = document.activeElement?.dataset?.k; f.append(el('legend', '', 'Sonido'));
      for (const [k, t] of [['no', 'Sin sonido'], ['original', 'El sonido del video'], ['mia', 'Mi música']]) { const l = el('label'), i = el('input'); i.type = 'radio'; i.name = 's936in'; i.dataset.k = k; i.checked = p.sound === k; i.onchange = () => { hush(); keep({ sound: k }); draw(); }; l.append(i, t); f.append(l); }
      const show1 = el('label'), c = el('input'); c.type = 'checkbox'; c.dataset.k = 'on'; c.checked = !p.off; c.onchange = () => keep({ off: !c.checked }); show1.append(c, 'Mostrar la entrada al abrir el estudio'); inn.replaceChildren(el('h2', '', 'Entrada del estudio'), show1, f);
      if (p.sound === 'mia') {
        const m = el('div', 's936in-mine'), file = el('input'); file.type = 'file'; file.accept = 'audio/*,video/*,.mp3,.wav,.m4a,.mp4,.mov,.m4v,.aac,.flac,.ogg,.oga,.opus,.webm,.weba,.mkv,.3gp,.avi,.aif,.aiff,.caf,.amr,.wma'; file.hidden = true; file.onchange = () => { const x = file.files[0]; if (!x) return; bad = ''; if (x.size > 6e7) bad = 'Ese archivo es muy grande. Prueba con un MP3 o un M4A de menos de 60 MB.'; else ask = x; draw(); };
        const line = el('div', 's936in-row'); line.append(el('span', '', ask ? ask.name : p.name || 'Todavía no has escogido una canción.')); const b = button(p.name || ask ? 'Cambiar' : 'Escoger canción', () => file.click(), 'end'); b.dataset.k = 'file'; line.append(b, file); m.append(line);
        if (ask) { const l = el('label'), i = el('input'); i.type = 'checkbox'; i.dataset.k = 'mine'; i.onchange = async () => { if (!i.checked) return; const x = ask, a = new Audio(URL.createObjectURL(x)), good = await new Promise((ok) => { a.onloadedmetadata = () => ok(true); a.onerror = () => ok(false); setTimeout(() => ok(false), 6000); }); URL.revokeObjectURL(a.src); ask = null; if (!good) bad = 'No pude leer ese archivo. Prueba con un MP3, un WAV o un M4A.'; else try { await store('readwrite', (s) => s.put(x, 'mia')); hush(); keep({ name: x.name, from: 0 }); } catch (_) { bad = 'No pude guardar la canción en este equipo. Puede que falte espacio.'; } draw(); }; l.append(i, 'Es mía, o tengo permiso para usarla'); m.append(l); }
        else if (p.name) { const l = el('label'), i = el('input'), o = el('span', '', clock(p.from)); l.append('Empieza en'); i.type = 'range'; i.dataset.k = 'from'; i.min = 0; i.max = Math.max(1, Math.floor((len || 180) - 6)); i.step = 1; i.value = p.from; i.setAttribute('aria-label', 'Segundo en que empieza'); i.oninput = () => { o.textContent = clock(+i.value); keep({ from: +i.value }); }; i.onchange = async () => { hush(); const s = await song(); if (!s || !d.open) return; const a = try1 = new Audio(URL.createObjectURL(s)); a.currentTime = +i.value; a.play().catch(() => {}); setTimeout(() => { if (try1 === a) hush(); }, 5000); }; l.append(i, o); m.append(l, el('p', '', 'Al soltar la barra oyes cinco segundos desde ahí.')); if (!len) song().then((s) => { if (!s) return; const a = new Audio(URL.createObjectURL(s)); a.onloadedmetadata = () => { len = a.duration; i.max = Math.max(1, Math.floor(len - 6)); i.value = p.from; URL.revokeObjectURL(a.src); }; }); }
        if (bad) { const e = el('p', 'bad', bad); e.setAttribute('role', 'alert'); m.append(e); } m.append(el('p', '', 'La canción se queda en este equipo; no se sube a ninguna parte.')); inn.append(m);
      }
      r.append(button('Ver la entrada', () => { d.close(); show('completa', true); }), button('Listo', () => d.close(), 'pri end')); inn.append(r); if (was) inn.querySelector('[data-k="' + was + '"]')?.focus();
    };
    d.addEventListener('close', () => { hush(); d.remove(); }); d.addEventListener('keydown', (e) => e.stopPropagation()); d.append(inn); document.body.append(d); draw(); d.showModal();
  }

  let seen = true; try { seen = !!sessionStorage.getItem('s936_entro'); sessionStorage.setItem('s936_entro', '1'); } catch (_) {}
  root.Studio936Bienvenida = { show, settings, prefs, first: !seen }; // first: recién se entra; después del video sale js/empezar.js
  const how = kind(prefs(), seen, matchMedia('(prefers-reduced-motion: reduce)').matches, DAY(new Date())); if (how !== 'nada') show(how);
})(typeof window !== 'undefined' ? window : globalThis);
