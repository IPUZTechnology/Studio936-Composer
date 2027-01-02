// Un motor de mentira: el reloj corre y el «video» es un dibujo nuestro. No se conecta a YouTube.
(() => {
  const subs = new Set(); let v = 0, from = 0, base = 0; const bump = () => { v++; subs.forEach((f) => f()); };
  const M = window.M0 = { now: null, status: 'paused', volume: 80, store: { audios: [], albums: [] }, long: 212, subscribe: (f) => (subs.add(f), () => subs.delete(f)), version: () => v, bump,
    at: () => Math.min(M.long, base + (M.status === 'playing' ? (performance.now() - from) / 1000 : 0)), dur: () => M.long, seek(t) { base = Math.max(0, Math.min(M.long, t)); from = performance.now(); bump(); },
    toggle() { const on = M.status === 'playing'; if (on) base = M.at(); from = performance.now(); M.status = on ? 'paused' : 'playing'; bump(); }, setVolume(n) { M.volume = n; bump(); },
    levels: () => { const t = performance.now() / 300; return { bajo: .5 + .4 * Math.sin(t), medio: .4, agudo: .3 }; }, getAlbum: () => null, face: () => null, thumb: () => '', ytSpot: () => () => {} };
  window.Studio936Library = { motor: M };
})();
