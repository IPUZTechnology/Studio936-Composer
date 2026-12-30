// Bateristas reales: 1.133 ritmos y remates tocados por personas, para buscar, oír y poner desde el panel de batería (js/tambores.js).
// Fuente: Groove MIDI Dataset (Google LLC, CC BY 4.0: se puede vender dando el crédito). Se arma con herramientas/bateristas.js.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, R = node ? require('./ritmos.js') : root.Studio936Ritmos;
  const GROUPS = [['rock', 'Rock'], ['punk', 'Punk'], ['pop', 'Pop'], ['funk', 'Funk'], ['soul', 'Soul'], ['hiphop', 'Hip hop'], ['jazz', 'Jazz'], ['blues', 'Blues'], ['gospel', 'Gospel'], ['country', 'Country'], ['reggae', 'Reggae'], ['orleans', 'Nueva Orleans'], ['latino', 'Brasil y latino'], ['afro', 'Afrocubano y africano'], ['baile', 'Baile'], ['otros', 'Otros']], GNAME = Object.fromEntries(GROUPS);
  // El género de aquí que más se parece al estilo de la canción.
  const NEAR = { rock: 'rock', metal: 'rock', ballad: 'pop', pop: 'pop', worship: 'pop', funk: 'funk', rnb: 'soul', blues: 'blues', jazz: 'jazz', bossa: 'latino', salsa: 'afro', latin: 'latino', cumbia: 'latino', bolero: 'latino', reggae: 'reggae', afro: 'afro', afrobeats: 'afro', trap: 'hiphop', house: 'baile', techno: 'baile', electro: 'baile', dembow: 'latino' };
  const KIT = { rock: 'rock', punk: 'rock', jazz: 'soft', country: 'studio' }, LETTER = { c: 'crash', r: 'ride', o: 'hatOpen', h: 'hatClosed', t: 'tomHigh', m: 'tomMid', f: 'tomLow', s: 'snare', a: 'aro', k: 'kick' }, A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const TAG = { r: 'ride', o: 'hi-hat abierto', t: 'toms', a: 'aro', s: 'atresillado' }, POWER = ['Suave', 'Media', 'Fuerte'];
  const plain = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function decode(code) {
    const hits = {}, lag = {}; code.split('|').forEach((l) => { const id = LETTER[l[0]]; for (let i = 1; i + 2 < l.length; i += 3) { const s = A.indexOf(l[i]), d = (A.indexOf(l[i + 2]) - 32) / 32; (hits[id] = hits[id] || {})[s] = Math.round(A.indexOf(l[i + 1]) / 63 * 100) / 100; if (d) (lag[id] = lag[id] || {})[s] = Math.round(d * 1000) / 1000; } }); return { hits, lag };
  }
  function read(rows) {
    return rows.map((x, i) => { const [group, sub, bpm, who, fill, power, tags, bars, from, codes] = x, more = [...tags].map((t) => TAG[t]).filter(Boolean), name = sub || GNAME[group]; return { i, group, name, label: sub || !more[0] ? name : name + (tags[0] === 's' ? ' ' : ' con ') + more[0], rest: sub ? more : more.slice(1), bpm, who, fill: !!fill, power, tags: more, bars, from, codes, text: plain([GNAME[group], name, 'baterista ' + who, POWER[power], ...more, fill ? 'redoble remate' : 'ritmo', bpm].join(' ')) }; });
  }
  const title = (x) => x.name + ' · ' + x.bpm + ' · baterista ' + x.who;
  const groove = (x, k, kit) => R.clean({ ...decode(x.codes[k || 0]), bars: x.bars, kit: kit || KIT[x.group] || 'studio', name: title(x) }), tail = (x) => R.cleanTail({ ...decode(x.codes[0]), bars: x.bars, from: x.from, name: title(x) });
  // Lo pedido, y primero lo que va a un tempo parecido al de la canción.
  function find(list, q, tempo) {
    const w = plain(q.text || '').split(/\s+/).filter(Boolean), gap = (x) => Math.abs(Math.log(x.bpm / tempo));
    return list.filter((x) => x.fill === !!q.fill && (!q.group || x.group === q.group) && (q.power == null || x.power === q.power) && (!q.speed || (q.speed === 'mia' ? gap(x) < .13 : q.speed === 'lenta' ? x.bpm < 90 : q.speed === 'media' ? x.bpm >= 90 && x.bpm < 120 : x.bpm >= 120)) && w.every((t) => x.text.includes(t))).sort((a, b) => gap(a) - gap(b) || a.i - b.i);
  }
  const API = { GROUPS, NEAR, decode, read, title, groove, tail, find };
  if (node) { module.exports = API; return; }

  let all = null; const load = async () => all || (all = read(await fetch('js/baterias/bateristas.json?v=1').then((r) => { if (!r.ok) throw new Error('no'); return r.json(); })));
  const el = (tag, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t != null) e.textContent = t; if (tag === 'button') e.type = 'button'; return e; };
  const CSS = `
.bt{display:flex;flex-direction:column;gap:12px;flex:1 1 380px;min-height:300px;padding:14px 16px;border-radius:16px;background:rgba(255,255,255,.04);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.s936tb.is-lib .tb-mid{display:none}.bt h3{margin:0;font-size:19px;font-weight:800;color:#fff}.bt-top{display:flex;align-items:center;flex-wrap:wrap;gap:10px 12px;flex:none}.bt-top .end{margin-left:auto}
.s936tb .bt input{min-height:40px;width:230px;padding:0 12px;border:0;border-radius:10px;background:rgba(0,0,0,.4);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);color:#fff;font:inherit;font-weight:500}.s936tb .bt input::placeholder{color:#8fa6a2}.s936tb .bt input:focus{outline:2px solid #26e8e0}
.bt-groups{display:flex;gap:6px;flex:none;flex-wrap:wrap}.s936tb .bt-groups button{min-height:34px;padding:0 12px;border-radius:17px;font-size:13px;background:rgba(255,255,255,.05);box-shadow:none;color:#b9d3cf}.s936tb .bt-groups button[aria-pressed=true]{background:#26e8e0;color:#04211f;font-weight:800}.bt-groups small{margin-left:6px;font-size:12px;font-weight:600;opacity:.72}
.bt .tb-seg{max-width:100%;overflow-x:auto;scrollbar-width:none}.bt .tb-seg button{flex:none}.bt-list{display:flex;flex-wrap:wrap;align-content:flex-start;align-items:flex-start;gap:10px;flex:1 1 0;min-height:150px;overflow-y:auto;scrollbar-width:thin;padding:3px}
.bt-card{position:relative;flex:1 1 232px;max-width:340px;display:flex;flex-direction:column;border-radius:13px;background:#0e1719;box-shadow:inset 0 0 0 1px rgba(255,255,255,.09)}.bt-card:hover{background:#142225}.bt-card.is-on{background:#0f3233;box-shadow:inset 0 0 0 2px #26e8e0}
.s936tb .bt-card>button:first-child{display:flex;flex-direction:column;gap:8px;align-items:stretch;padding:11px 13px;background:none;box-shadow:none;text-align:left;white-space:normal;border-radius:13px;min-height:0}
.bt-name{display:flex;align-items:baseline;gap:8px;font-size:15px;font-weight:700;color:#fff}.bt-name b{margin-left:auto;font-size:14px;color:#7df5ec;font-weight:800;white-space:nowrap}.bt-info{font-size:12.500px;font-weight:500;color:#a3bab6}.bt-card svg{display:block;width:100%;height:46px}.bt-card.is-on svg{filter:brightness(1.2)}
.s936tb .bt-card>.bt-next{align-self:stretch;margin:0 10px 10px;min-height:36px;font-size:13px}.bt-more{flex:1 1 100%;display:flex;justify-content:center;padding:6px}.bt-none{flex:1 1 100%;padding:26px;text-align:center;color:#a9bcb8;font-weight:500}
.bt-foot{flex:none;font-size:12px;font-weight:500;color:#8aa39f}.bt-foot a{color:#8fe9e1}
.s936tb .tb-real{display:flex;align-items:center;gap:11px;flex:none;min-height:54px;padding:7px 13px;text-align:left;white-space:normal;background:linear-gradient(100deg,#0f4746,#12302f);box-shadow:inset 0 0 0 1px rgba(38,232,224,.5)}.s936tb .tb-real:hover{background:linear-gradient(100deg,#15605e,#173f3e)}.tb-real svg{flex:none}.tb-real span{display:flex;flex-direction:column;gap:3px;color:#fff;font-weight:800}.tb-real small{font-size:12.500px;font-weight:500;color:#a9d6d1}
@media (max-width:1300px),(max-height:900px){.bt{flex:none}.bt-list{flex:none;max-height:310px}}
@media (max-width:860px){.bt-list{max-height:56vh}.s936tb .bt input{width:100%}.bt-groups{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.bt-groups button{flex:none}.bt-top .end{margin-left:0}.bt-card{max-width:none}}`;
  // El dibujo de un compás: platos, toms, redoblante y bombo. Más alto, más fuerte.
  const ROWS = [['#ffd166', ['crash', 'ride', 'hatOpen', 'hatClosed']], ['#b79bff', ['tomHigh', 'tomMid', 'tomLow']], ['#ff9d7a', ['snare', 'aro']], ['#26e8e0', ['kick']]];
  function art(x, k) {
    const h = decode(x.codes[k || 0]).hits, n = Math.min(32, x.bars * 16), w = 256 / n; let o = ''; for (let b = 0; b < n / 4; b += 2) o += '<rect x="' + b * 4 * w + '" y="0" width="' + 4 * w + '" height="46" fill="#ffffff0a"/>';
    ROWS.forEach(([c, ids], r) => { let d = ''; for (let s = 0; s < n; s++) { const v = Math.max(0, ...ids.map((id) => h[id] && h[id][s] || 0)); if (v) { const t = 2.5 + 7 * v; d += 'M' + (s * w + 1).toFixed(1) + ' ' + (r * 11.500 + 10.500 - t).toFixed(1) + 'h' + (w - 2).toFixed(1) + 'v' + t.toFixed(1) + 'h-' + (w - 2).toFixed(1) + 'z'; } } if (d) o += '<path fill="' + c + '" d="' + d + '"/>'; }); return '<svg viewBox="0 0 256 46" preserveAspectRatio="none" aria-hidden="true">' + o + '</svg>';
  }
  let q = { fill: false, group: null, speed: '', power: null, text: '' }, shown = 48, on = null; // lo buscado se recuerda mientras la página esté abierta
  // o: { box, before, seg, bpm, style, pattern(), beat(pattern, dicho), tail(t, dicho), close() }
  async function open(o) {
    if (!document.getElementById('s936btCss')) { const s = el('style'); s.id = 's936btCss'; s.textContent = CSS; document.head.append(s); }
    const box = el('section', 'bt'); box.setAttribute('aria-label', 'Bateristas reales'); const back = el('button', 'tb-back', '← Volver · Batería'), top = el('div', 'bt-top'), two = el('div', 'bt-top'), groups = el('div', 'bt-groups'), list = el('div', 'bt-list'), foot = el('p', 'bt-foot'), find1 = el('input'), count = el('span', 'tb-say end');
    const close = () => { box.remove(); o.box.classList.remove('is-lib'); o.close(); }; back.onclick = close; find1.type = 'search'; find1.placeholder = 'Buscar: samba, ride, toms…'; find1.maxLength = 60; find1.setAttribute('aria-label', 'Buscar un ritmo'); find1.value = q.text; count.setAttribute('role', 'status');
    foot.style.margin = 0; foot.append('Tocados por bateristas reales. Fuente: '); const a = (t, u) => { const e = el('a', '', t); e.href = u; e.target = '_blank'; e.rel = 'noopener'; return e; }; foot.append(a('Groove MIDI Dataset', 'https://magenta.tensorflow.org/datasets/groove'), ', de Google LLC, licencia ', a('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/deed.es'), '. Pasados a la cuadrícula del estudio.');
    top.append(back, el('h3', '', 'Bateristas reales'), count); box.append(top, two, groups, list, foot); o.box.insertBefore(box, o.before); o.box.classList.add('is-lib'); list.append(el('p', 'bt-none', 'Trayendo los ritmos…')); back.focus({ preventScroll: true });
    let data; try { data = await load(); } catch (_) { if (box.isConnected) list.replaceChildren(el('p', 'bt-none', 'No pude traer los ritmos. Revisa el internet y vuelve a abrir la biblioteca.')); return close; } if (!box.isConnected) return close;
    if (q.group === null) q.group = NEAR[o.style] && data.some((x) => x.group === NEAR[o.style]) ? NEAR[o.style] : '';
    const again = (more) => { q = { ...q, ...more }; shown = 48; draw(); list.scrollTop = 0; }, tempo = o.bpm();
    find1.oninput = () => again({ text: find1.value });
    function pick(x, k) {
      on = [x.i, k]; if (x.fill) o.tail(tail(x), 'Remate de baterista: cierra la parte, después de tu ritmo.'); else o.beat(groove(x, k), title(x) + '. Va a tu tempo, ' + Math.round(tempo) + '. Suena en bucle: escoge otro, o vuelve y afínalo.');
      list.querySelectorAll('.bt-card').forEach((c) => paint(c)); }
    function paint(c) { const x = data[c.dataset.i], hot = !!on && on[0] === x.i, b = c.firstChild; c.classList.toggle('is-on', hot); b.setAttribute('aria-pressed', String(hot)); c.querySelector('.bt-next')?.remove(); const k = hot ? on[1] : 0; if (c.dataset.k !== String(k)) { c.dataset.k = k; b.lastChild.outerHTML = art(x, k); }
      if (hot && x.codes.length > 1) { const n = el('button', 'bt-next', 'Otro pedazo de esta toma · ' + (k + 1) + ' de ' + x.codes.length); n.onclick = () => { pick(x, (k + 1) % x.codes.length); c.querySelector('.bt-next').focus(); }; c.append(n); } }
    function card(x) { const c = el('div', 'bt-card'), b = el('button'), n = el('span', 'bt-name', x.label), i = el('span', 'bt-info', ['Baterista ' + x.who, POWER[x.power].toLowerCase(), ...x.rest].join(' · ')); c.dataset.i = x.i; c.dataset.k = 0; n.append(el('b', '', x.bpm)); b.append(n, i); b.insertAdjacentHTML('beforeend', art(x, 0)); b.setAttribute('aria-label', (x.fill ? 'Remate ' : 'Ritmo ') + title(x)); b.onclick = () => pick(x, on && on[0] === x.i ? on[1] : 0); c.append(b); paint(c); return c; }
    function draw() {
      const typing = document.activeElement === find1; two.replaceChildren(o.seg('Qué buscas', [[false, 'Ritmos'], [true, 'Remates']], q.fill, (v) => again({ fill: v })), o.seg('Velocidad', [['', 'Todas'], ['mia', 'Como mi canción (' + Math.round(tempo) + ')'], ['lenta', 'Lenta'], ['media', 'Media'], ['rapida', 'Rápida']], q.speed, (v) => again({ speed: v })), o.seg('Fuerza', [[null, 'Toda fuerza'], [0, 'Suave'], [1, 'Media'], [2, 'Fuerte']], q.power, (v) => again({ power: v })), find1); if (typing) find1.focus();
      const pool = find(data, { ...q, group: '' }, tempo), per = {}; pool.forEach((x) => { per[x.group] = (per[x.group] || 0) + 1; }); const chip = (id, t, n) => { const b = el('button', '', t); b.append(el('small', '', n)); b.setAttribute('aria-pressed', String((q.group || '') === id)); b.onclick = () => again({ group: id }); return b; };
      groups.replaceChildren(chip('', 'Todos', pool.length), ...GROUPS.filter(([id]) => per[id] || q.group === id).map(([id, t]) => chip(id, t, per[id] || 0)));
      const got = find(data, q, tempo); count.textContent = got.length.toLocaleString('es') + (q.fill ? (got.length === 1 ? ' remate' : ' remates') : got.length === 1 ? ' ritmo' : ' ritmos') + ', primero los de un tempo parecido al tuyo'; list.replaceChildren(...got.slice(0, shown).map(card));
      if (!got.length) list.append(el('p', 'bt-none', 'No hay ninguno así. Quita un filtro o busca otra palabra.')); if (got.length > shown) { const m = el('div', 'bt-more'), b = el('button', '', 'Ver más (' + (got.length - shown).toLocaleString('es') + ')'); b.onclick = () => { const at = shown; shown += 48; m.replaceWith(...got.slice(at, shown).map(card)); if (got.length > shown) { b.textContent = 'Ver más (' + (got.length - shown).toLocaleString('es') + ')'; m.replaceChildren(b); list.append(m); } }; m.append(b); list.append(m); }
    }
    draw(); return close;
  }
  root.Studio936Bateristas = { ...API, open, load };
})(typeof window !== 'undefined' ? window : globalThis);
