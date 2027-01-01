// «Conectar mi equipo» con un Flow 8 de mentira: dos entradas distintas, y lo que sale por los audífonos vuelve a entrar 90 ms tarde.
// Lo usan conectar.pantalla.js (Chromium) y conectar-safari.js (WebKit).
module.exports = async () => {
  const S = (t) => new Promise((r) => setTimeout(r, t)), $ = (q) => document.querySelector(q), out = {}, T = Studio936TrackRecorder, X = Studio936SuiteProChart, c = window.__studio936AudioCtx, foto = window.__foto || (async () => {});
  const press = async (t) => { for (let i = 0; i < 80; i++) { const b = [...document.querySelectorAll('.s936cn button')].find((q) => q.textContent.trim() === t && !q.disabled); if (b) { b.click(); return S(250); } await S(50); } throw new Error('no está «' + t + '»: ' + ($('.cn-do')?.textContent || 'cerrado')); };
  const see = async (t, n = 200) => { for (let i = 0; i < n; i++) { if ($('.cn-do')?.textContent.includes(t)) return true; await S(50); } return $('.cn-do')?.textContent || false; };
  const sec = (l) => l.map(([name, bars]) => ({ name, bars }));
  // Verso largo: en un equipo lento la grabación no alcanza a pasar al Coro, que la partiría en dos.
  Studio936AppBridge.loadProject({ title: 'Luna de enero', author: 'Lucía Mar', bpm: 120, sections: { verse1: sec([['Am7', 4], ['D7', 4]]), chorus: sec([['Dm9', 1], ['G13', 1]]) }, arrangement: [['verse1', 'Verso 1', 8], ['chorus', 'Coro', 2]].map(([section, label, bars]) => ({ section, label, bars })) });
  await S(900); Studio936Practica.close?.(); await S(400); await c.resume(); ['s936_equipo_v1', 's936_entrada_v1', 's936_consola_retraso_v1'].forEach((k) => localStorage.removeItem(k));
  // El aparato
  const FLOW = { kind: 'audioinput', deviceId: 'flow', label: 'Line (FLOW 8)', groupId: 'f' }, OWN = { kind: 'audioinput', deviceId: 'own', label: 'Micrófono integrado', groupId: 'o' }, media = window.__media = navigator.mediaDevices, LATE = .09;
  let plugged = [OWN], track = null; const two = c.createChannelMerger(2), one = c.createGain(), voice = c.createGain(), guitar = c.createGain(), loop = c.createDelay(1), back = c.createGain(); loop.delayTime.value = LATE; back.gain.value = .25; loop.connect(back); back.connect(one); voice.connect(one); one.connect(two, 0, 0); guitar.connect(two, 0, 1);
  const tone = (f, to, vol) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = vol; o.connect(g); g.connect(to); o.start(); return () => { o.stop(); g.disconnect(); }; };
  const own = AudioNode.prototype.connect; let looping = false; AudioNode.prototype.connect = function (to, ...a) { if (looping && to === c.destination) own.call(this, loop); return own.call(this, to, ...a); };
  media.enumerateDevices = async () => plugged; const change = (l) => { plugged = l; media.dispatchEvent(new Event('devicechange')); };
  media.getUserMedia = async ({ audio }) => { const id = audio.deviceId?.exact || plugged[0].deviceId, d = plugged.find((q) => q.deviceId === id); if (!d) throw Object.assign(new Error('no'), { name: 'NotFoundError' }); const t = track = Object.assign(new EventTarget(), { label: d.label, onended: null, stop() { q.active = false; }, getSettings: () => ({ latency: 0, deviceId: id, groupId: d.groupId, channelCount: id === 'flow' ? 2 : 1 }) }), q = { active: true, id, getTracks: () => [t], getAudioTracks: () => [t] }; return q; };
  c.createMediaStreamSource = (s) => { const g = c.createGain(); own.call(s.id === 'flow' ? two : one, g); return g; };
  // 1. El botón abre la ventana, y al enchufar sigue sola
  out.button = $('.s936-ch-gear')?.textContent; $('.s936-ch-gear').click(); await see('Enchufa tu equipo'); await foto('1-enchufar'); await press('Ya lo conecté'); out.none = await see('Todavía no veo ninguna tarjeta', 20); change([OWN, FLOW]); out.found = await see('Canta y toca', 60);
  // 2. Cada barra oye lo suyo
  const v = tone(220, voice, .3); await S(700); const say = () => [...document.querySelectorAll('.cn-input em')].map((e) => e.textContent); out.onlyVoice = say(); const g2 = tone(330, guitar, .3); await S(700); out.both = say(); out.lanes = [...document.querySelectorAll('.cn-input select')].map((e) => e.value); await foto('2-probar'); v(); g2();
  // 3. La medida
  await press('Suena bien'); await see('Acerca un audífono'); await foto('3-medir'); await press('Medir'); out.deaf = await see('No oí los golpes', 260); looping = true; await press('Medir otra vez'); out.ready = await see('Tu equipo está listo', 260); looping = false; out.late = JSON.parse(localStorage.s936_consola_retraso_v1 || '{}')['Flow 8']?.late; out.text = $('.cn-say p').textContent; await foto('4-listo');
  await press('Ir a grabar'); out.named = $('.s936-ch-gear')?.textContent; out.target = T.recordTarget();
  // 4. Un solo ●: dos canales, cada uno con lo suyo y a tiempo
  const red = $('#mainRecBtn'), a = tone(441, voice, .3), b = tone(882, guitar, .2); red.click(); for (let i = 0; i < 60 && !T.isRecordingActive(); i++) await S(50); await S(1700); out.live = [...document.querySelectorAll('.is-recording-live')].map((e) => e.closest('.s936tr-lanerow')?.dataset.instrument).sort(); await foto('5-grabando'); red.click(); for (let i = 0; i < 80 && red.classList.contains('is-recording'); i++) await S(50); await S(500); a(); b(); await foto('6-dos-canales');
  const takes = Object.values(JSON.parse(localStorage.s936_section_tracks_v1 || '{}')).flat(), pitch = async (t) => { const x = (await T.getTakeBuffer(t)), d = x.getChannelData(0), m = x.sampleRate; let n = 0; for (let i = m * .5 + 1; i < m * 1.5; i++) if (d[i - 1 | 0] < 0 && d[i | 0] >= 0) n++; return [t.instrument, x.numberOfChannels, n]; }; out.takes = []; for (const t of takes) out.takes.push(await pitch(t)); out.starts = new Set(takes.map((t) => t.startSec)).size;
  // 5. Se suelta el cable con la ventana abierta y vuelve
  $('.s936-ch-gear').click(); out.again = await see('Tu equipo está listo', 40); change([OWN]); out.lost = await see('No veo', 40); await foto('7-suelto'); change([OWN, FLOW]); out.back = await see('Tu equipo está listo', 60);
  // 6. Solo el micrófono del computador: una entrada, y vuelve a grabar en un canal
  change([OWN]); await see('No veo', 40); await press('Seguir sin él'); out.solo = [await see('Canta algo', 60), document.querySelectorAll('.cn-input').length]; await foto('8-solo'); await press('Suena bien'); await press('Ahora no'); out.plain = $('.cn-say p').textContent; await press('Ir a grabar'); out.single = T.recordTarget();
  AudioNode.prototype.connect = own; return out;
};
