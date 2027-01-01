// La letra que viene: la línea que se canta al centro y las que siguen acercándose, con cada acorde sobre su palabra.
// Aquí solo se decide qué se ve en cada instante y se mueve con suavidad. Lo usan la entrada (js/practica.js) y el karaoke desde MP3 (karaoke/).
(function (root) {
  'use strict';
  const N = () => root.Studio936Compas?.n?.() || 4; // negras por compás: cuatro, o tres en el bambuco y el pasillo
  // De las líneas de la canción [{at, words:[{at,text,join}]}] a palabras sueltas con su principio y su final, en tiempos.
  // Una frase escrita sin tiempos se reparte por palabras en el espacio que tiene.
  function prepare(lines, total, partEnd) {
    return lines.map((l, k) => {
      const until = Math.max(l.at + 1, Math.min(lines[k + 1]?.at ?? total, partEnd ? partEnd(l.at) : total)), words = [];
      l.words.forEach((w, i) => {
        const bits = String(w.text).split(/\s+/).filter(Boolean), limit = Math.max(w.at + .5, l.words[i + 1]?.at ?? until), each = Math.min((limit - w.at) * (bits.length > 1 ? .9 : 1) / bits.length, bits.length > 1 ? 1.25 : 2);
        bits.forEach((t, b) => words.push({ at: w.at + b * each, end: w.at + (b + 1) * each, text: t, join: !!w.join && b === bits.length - 1 }));
      });
      return { at: words[0]?.at ?? l.at, end: words[words.length - 1]?.end ?? l.at + 1, words };
    }).filter((l) => l.words.length);
  }
  // Cuándo sube cada línea al centro: dos tiempos antes de cantarla; si viene de un silencio largo, cuatro.
  const enter = (lines, k) => k ? Math.max(lines[k - 1].end - .25, lines[k].at - (lines[k].at - lines[k - 1].end > 6 ? 4 : 2)) : lines[0].at - 4;
  // En el instante t: la línea del centro y si es un momento sin letra (entonces mandan los acordes).
  function moment(lines, t) {
    let n = 0; for (let k = 1; k < lines.length; k++) if (t >= enter(lines, k)) n = k;
    if (!lines.length) return { n: 0, bare: true, next: -1 };
    if (t < enter(lines, 0)) return { n: 0, bare: true, next: 0 };
    const more = n + 1 < lines.length; if (t > lines[n].end + 2 && (!more || enter(lines, n + 1) - t > 1.5)) return { n, bare: true, next: more ? n + 1 : -1 };
    return { n, bare: false, next: n };
  }
  // Qué acorde va sobre cada palabra. El primero de la línea se repite aunque venga de atrás.
  function above(line, until, chords) {
    const out = line.words.map(() => null);
    chords.forEach((c, k) => { const end = chords[k + 1]?.at ?? Infinity; if (!c.name || end <= line.at || c.at >= until) return; let x = 0; line.words.forEach((w, i) => { if (w.at <= c.at + .01) x = i; });
      if (!out[x]) out[x] = { name: c.name, at: c.at, end }; else if (out[x].names ? !out[x].names.includes(c.name) : out[x].name !== c.name) { const names = (out[x].names || [out[x].name]).concat(c.name).slice(0, 3); out[x] = { ...out[x], names, name: names.join(' · '), end }; } });
    return out;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { prepare, enter, moment, above }; return; }

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const CSS = `
.s936ka{position:relative;display:flex;flex:1 1 0;flex-direction:column;min-height:120px;width:100%;max-width:1680px;align-self:center;container-type:size;overflow:hidden;font-family:Inter,system-ui,sans-serif}
.s936ka>div{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:opacity .7s ease;--L:clamp(26px,min(23cqh,6.4cqw),104px)}
.s936ka-lines{gap:calc(var(--L)*.2)}
.s936ka .is-away{opacity:0;pointer-events:none}
.s936ka-wait{display:flex;gap:10px;height:8px;flex:none;opacity:0;transition:opacity .5s}.s936ka-wait.is-on{opacity:1}
.s936ka-wait i{width:8px;height:8px;border-radius:50%;background:#26e8e0;transition:opacity .35s,transform .35s}.s936ka-wait i.is-gone{opacity:.15;transform:scale(.5)}
.s936ka-line{display:flex;flex:none;justify-content:center;max-width:100%;font-weight:800;line-height:1.1;letter-spacing:-.012em;will-change:transform,opacity;font-size:calc(var(--L)*var(--f,1))}
.s936ka-line.n1{font-size:calc(var(--L)*.57*var(--f,1));font-weight:750}.s936ka-line.n2{font-size:calc(var(--L)*.42*var(--f,1));font-weight:700}
.s936ka-in{display:flex;flex-wrap:nowrap;justify-content:center;align-items:flex-end;transition:opacity .8s ease}
.is-wide>.s936ka-in{flex-wrap:wrap}
.n0>.s936ka-in{opacity:1}.n1>.s936ka-in{opacity:calc(.6 + .3*var(--ap,0));transform:scale(calc(1 + .07*var(--ap,0)))}.n2>.s936ka-in{opacity:.42}
.s936ka-w{display:flex;flex-direction:column;align-items:flex-start;margin-right:.27em;white-space:nowrap}.s936ka-w.is-join,.s936ka-w:last-child{margin-right:0}
.s936ka-w em{display:block;height:1.4em;font:800 .43em/1.3 Inter,system-ui,sans-serif;letter-spacing:0;color:#58b8ab;transform-origin:0 100%;transition:color .45s,opacity .45s;padding-right:.6em}
.s936ka-w.is-join em{width:0;padding:0;overflow:visible}
.no-chords .s936ka-w em,.is-secs .s936ka-w em,.is-secs :is(.s936ka-ch,.s936ka-beats){display:none}.is-secs .s936ka-soon{flex-direction:column;align-items:center;gap:calc(var(--L)*.22);font-size:calc(var(--L)*.72);color:#eefaf8}.is-secs .s936ka-soon small{font-size:max(15px,.34em)}
.n0 .s936ka-w em.is-past{opacity:.45}.n0 .s936ka-w em.is-now{color:#26e8e0;opacity:1}.s936ka-w em.is-next{color:#ffc857!important;transform:scale(calc(1 + .14*var(--ca,0)))}
.s936ka-w b{font:inherit;color:#dfecea;padding:0 .02em .09em}
.n0 .s936ka-w b{color:#fff}
.n0 .s936ka-w b.is-sung{color:#26e8e0}
.n0 .s936ka-w b.is-on{color:transparent;background:linear-gradient(90deg,#26e8e0 calc(var(--p)*118% - 18%),#fff calc(var(--p)*118%));-webkit-background-clip:text;background-clip:text}
.s936ka-out{position:absolute!important;margin:0;max-width:none!important;pointer-events:none}
.s936ka-bare{gap:calc(var(--L)*.26)}
.s936ka-ch{position:relative;display:flex;align-items:flex-end;justify-content:center;gap:calc(var(--L)*.6);min-height:calc(var(--L)*1.3)}
.s936ka-ch b{font-weight:800;line-height:1;white-space:nowrap;will-change:transform,opacity}
.s936ka-ch .n0{font-size:calc(var(--L)*1.24);color:#26e8e0}.s936ka-ch .n1{font-size:calc(var(--L)*.7);color:#ffc857}.s936ka-ch .n2{font-size:calc(var(--L)*.5);color:#6d7f7c}
.s936ka-beats{display:flex;gap:12px}.s936ka-beats i{width:calc(var(--L)*.62);height:8px;border-radius:5px;background:rgba(255,255,255,.12);transition:background .25s}.s936ka-beats i.is-on{background:#26e8e0}
.s936ka-soon{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:center;gap:4px 16px;min-height:calc(var(--L)*.6);font-size:calc(var(--L)*.44);font-weight:700;color:#b9cbc8;text-align:center}.s936ka-soon small{font-size:max(14px,.5em);font-weight:600;color:#86a09c}
@media (prefers-reduced-motion:reduce){.s936ka-in,.s936ka-w em{transform:none!important}}`;
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, SOFT = 'cubic-bezier(.35,.02,.12,1)';

  // Mueve lo que cambia de lugar o de tamaño desde donde estaba hasta donde queda, sin saltos.
  function glide(host, boxes, time, change) {
    const seen = new Map(); [...host.children].forEach((n) => { if (n.dataset.k) seen.set(n.dataset.k, { n, r: n.getBoundingClientRect(), o: getComputedStyle(n).opacity }); }); const base = host.getBoundingClientRect();
    change(); if (calm() || !time || !base.width) return;
    const stay = new Set(boxes());
    seen.forEach(({ n, r, o }) => { if (stay.has(n) || !r.width) return; // la que ya se cantó se aleja hacia arriba
      Object.assign(n.style, { left: r.left - base.left + 'px', top: r.top - base.top + 'px', width: r.width + 'px' }); n.classList.add('s936ka-out'); n.removeAttribute('data-k'); host.append(n);
      const a = n.animate([{ transform: 'none', opacity: o }, { transform: 'translateY(' + -r.height * .7 + 'px) scale(1.05)', opacity: 0 }], { duration: time * .8, easing: SOFT, fill: 'forwards' }); a.onfinish = a.oncancel = () => n.remove(); });
    stay.forEach((n) => { const was = seen.get(n.dataset.k), r = n.getBoundingClientRect(); n.getAnimations().forEach((a) => a.cancel());
      const from = was && was.r.height ? { transform: `translate(${was.r.left + was.r.width / 2 - r.left - r.width / 2}px,${was.r.top + was.r.height / 2 - r.top - r.height / 2}px) scale(${was.r.height / r.height})`, opacity: was.o } : { transform: `translateY(${r.height * .9}px) scale(.6)`, opacity: 0 };
      n.animate([from, { transform: 'none', opacity: 1 }], { duration: time, easing: SOFT }); });
  }

  function create() {
    if (!document.getElementById('s936ka-css')) { const s = el('style'); s.id = 's936ka-css'; s.textContent = CSS; document.head.append(s); }
    const box = el('div', 's936ka'), lines = el('div', 's936ka-lines'), bare = el('div', 's936ka-bare is-away'), wait = el('div', 's936ka-wait'), ch = el('div', 's936ka-ch'), beats = el('div', 's936ka-beats'), soon = el('div', 's936ka-soon');
    for (let i = 0; i < 4; i++) wait.append(el('i')); const pulse = () => { while (beats.childElementCount > N()) beats.lastChild.remove(); while (beats.childElementCount < N()) beats.append(el('i')); }; pulse(); bare.append(ch, beats, soon); lines.append(wait); box.append(lines, bare);
    let D = { lines: [], chords: [], total: 0, loop: false }, nodes = new Map(), shown = '', named = '', lap = 0, last = -1, width = 0;
    const span = (l) => l.words;
    // Las que se ven: la del centro y dos más; al repetir, después de la última vuelve la primera.
    const item = (n) => { const len = D.lines.length; if (!len || (n >= len && !D.loop)) return null; const turn = Math.floor(n / len); return { l: D.lines[n % len], i: n % len, key: (lap + turn) + '_' + (n % len), off: turn * D.total }; };
    function draw(it) {
      const p = el('div', 's936ka-line'), inn = el('div', 's936ka-in'), next = D.lines[it.i + 1]?.at ?? D.total, over = above(it.l, next, D.chords); p.dataset.k = it.key; p.style.setProperty('--f', it.l.f || 1); p.classList.toggle('is-wide', !!it.l.wide);
      span(it.l).forEach((w, x) => { const u = el('span', 's936ka-w' + (w.join ? ' is-join' : '')), c = el('em', '', over[x] ? over[x].name : ''), b = el('b', '', w.text); if (over[x]) { c.dataset.at = over[x].at; c.dataset.end = over[x].end; } u.append(c, b); inn.append(u); }); p.append(inn); return p;
    }
    // Una frase larga se achica hasta caber; si es muy larga, va en dos renglones.
    function fit() { const w = box.clientWidth; if (!w || w === width) return; width = w; const probe = el('div', 's936ka-line'), size = 100; probe.style.cssText = 'position:absolute;visibility:hidden;width:max-content;max-width:none;font-size:100px'; box.append(probe); const L = Math.max(26, Math.min(.23 * box.clientHeight, .064 * w, 104));
      D.lines.forEach((l) => { const d = draw({ l, i: 0, key: 'x' }); probe.replaceChildren(...d.childNodes); const need = probe.offsetWidth * L / size, have = w * .97; l.f = Math.min(1, have / need); l.wide = l.f < .62; if (l.wide) l.f = Math.min(.74, Math.max(.4, 1.8 * have / need)); }); probe.remove(); }
    // seconds: cuánto dura un tiempo cuando la canción es una grabación y no tiene compases ni acordes.
    function set(data) { D = data; pulse(); box.classList.toggle('is-secs', !!D.seconds); nodes = new Map(); shown = named = ''; lap = 0; last = -1; width = 0; [...lines.children].forEach((n) => n !== wait && n.remove()); ch.replaceChildren(); fit(); }
    // t: por dónde va, en tiempos. on: sonando. beat: cuánto dura un tiempo, en milisegundos.
    function show(t, on, beat, step) {
      if (on && last >= 0 && t < last - 1) lap++; last = t; fit(); const m = moment(D.lines, t), time = on ? Math.max(480, Math.min(1100, beat * 1.5)) : 420, i = m.bare && m.next >= 0 ? m.next : m.n;
      lines.classList.toggle('is-away', m.bare); bare.classList.toggle('is-away', !m.bare);
      const its = [0, 1, 2].map((k) => item(i + k)).filter(Boolean), id = its.map((x) => x.key).join();
      if (id !== shown) { shown = id; const now = []; glide(lines, () => now, m.bare ? 0 : time, () => { const keep = new Map(); its.forEach((it, k) => { const n = nodes.get(it.key) || draw(it); n.classList.remove('n0', 'n1', 'n2'); n.classList.add('n' + k); keep.set(it.key, n); now.push(n); }); nodes.forEach((n, k) => { if (!keep.has(k) && m.bare) n.remove(); }); nodes = keep; lines.append(...now); }); }
      // La palabra que se canta se va llenando; el acorde de ahora y el que sigue.
      const it = its[0], n0 = it && nodes.get(it.key); if (n0) {
        n0.querySelectorAll('b').forEach((b, x) => { const w = it.l.words[x], p = on || D.seconds ? (t - w.at) / Math.max(.2, w.end - w.at) : -1; b.className = p >= 1 ? 'is-sung' : p > 0 ? 'is-on' : ''; if (p > 0 && p < 1) b.style.setProperty('--p', p.toFixed(3)); });
        const nx = its[1]; if (nx) lines.style.setProperty('--ap', on ? Math.max(0, Math.min(1, 1 - (nx.l.at + nx.off - 2 - t) / 8)).toFixed(3) : 0);
        const left = it.l.at + it.off - t, dots = on && left > 0 && left <= 4.2; wait.classList.toggle('is-on', dots); if (dots) [...wait.children].forEach((d, x) => d.classList.toggle('is-gone', 4 - x > Math.ceil(left)));
      }
      let c = 0; D.chords.forEach((x, k) => { if (x.at <= t + .001) c = k; }); const rest = [0, 1, 2].map((k) => D.chords[c + k] || (D.loop && D.chords.length > 1 ? D.chords[(c + k) % D.chords.length] : null)), next = rest[1], ca = next ? Math.max(0, Math.min(1, 1 - ((next.at > t ? next.at : next.at + D.total) - t) / 3)) : 0;
      box.style.setProperty('--ca', on ? ca.toFixed(3) : 0); let first = true;
      its.forEach((x) => nodes.get(x.key).querySelectorAll('em[data-at]').forEach((e) => { const a = Number(e.dataset.at) + x.off, z = Number(e.dataset.end) + x.off, now = t >= a && t < z, soon = !now && a > t && first; if (soon) first = false; e.className = now && x === it ? 'is-now' : soon ? 'is-next' : z <= t ? 'is-past' : ''; }));
      if (m.bare) {
        const k = lap + '_' + c; if (k !== named) { named = k; const now = []; glide(ch, () => now, time * .8, () => { rest.forEach((x, y) => { if (!x || (y && x === rest[0])) return; const key = 'c' + (D.chords.indexOf(x) + (c + y >= D.chords.length ? D.chords.length : 0)) + '_' + (lap + (c + y >= D.chords.length ? 1 : 0)); const n = [...ch.children].find((q) => q.dataset.k === key) || el('b', '', x.name || 'Silencio'); n.dataset.k = key; n.className = 'n' + y; now.push(n); }); ch.append(...now); }); }
        [...beats.children].forEach((d, x) => d.classList.toggle('is-on', on && step && x <= step.beat));
        const w = m.next >= 0 ? D.lines[m.next] : D.loop && D.lines.length ? D.lines[0] : null, left = w ? (w.at > t ? w.at : w.at + D.total) - t : 0, bars = Math.ceil(left / N() - .01), secs = Math.ceil(left * (D.seconds || 0)), say = !D.lines.length ? '' : w && D.seconds ? (secs > 2 ? 'La letra entra en ' + secs + ' segundos' : 'Ya entra la letra') : w ? (bars > 1 ? 'La letra entra en ' + bars + ' compases' : 'Ya entra la letra') : '', phrase = w ? w.words.map((q) => q.text + (q.join ? '' : ' ')).join('').trim() : '';
        const id2 = say + phrase; if (soon.dataset.id !== id2) { soon.dataset.id = id2; soon.replaceChildren(...(say ? [el('small', '', say), el('span', '', phrase)] : D.lines.length || D.seconds ? [] : [el('small', '', 'Esta parte no tiene letra. Escríbela en «Letra y melodía», en el Chart.')])); }
      } else named = '';
    }
    return { box, set, show, resize: () => { width = 0; shown = ''; nodes.forEach((n) => n.remove()); nodes = new Map(); } };
  }
  root.Studio936Karaoke = { create, prepare };
})(typeof window !== 'undefined' ? window : globalThis);
