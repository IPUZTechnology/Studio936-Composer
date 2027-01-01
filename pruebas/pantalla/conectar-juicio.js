module.exports = (r, ok) => {
  ok('el botón abre la ventana y dice si no ve la tarjeta', r.button === 'Conectar' && r.none === true, [r.button, r.none]);
  ok('al enchufar, sigue sola', r.found === true, r.found);
  ok('cada barra oye su entrada', r.onlyVoice.join() === 'Te oigo,Esperando' && r.both.join() === 'Te oigo,Te oigo' && r.lanes.join() === 'voz,guitarra', [r.onlyVoice, r.both, r.lanes]);
  ok('si no oye los golpes, lo dice y deja repetir', r.deaf === true, r.deaf);
  ok('mide los 90 ms del equipo', r.ready === true && Math.abs(r.late - .09) < .002, [r.late, r.text]);
  ok('el botón queda con el nombre y ● dice los dos canales', r.named === 'Flow 8' && r.target === 'Voz y Guitarra', [r.named, r.target]);
  ok('un ● graba los dos canales a la vez', r.live.join() === 'guitarra,voz' && r.takes.length === 2 && r.starts === 1, [r.live, r.takes, r.starts]);
  ok('cada canal trae solo su sonido', r.takes.every(([l, ch, n]) => ch === 1 && Math.abs(n - (l === 'voz' ? 441 : 882)) < 4), r.takes);
  ok('se suelta el cable, avisa, y al volver sigue igual', r.again === true && r.lost === true && r.back === true, [r.again, r.lost, r.back]);
  ok('con el micrófono del computador queda una sola entrada', r.solo[0] === true && r.solo[1] === 1 && /Sin medir/.test(r.plain) && r.single === 'Voz', [r.solo, r.plain, r.single]);
};
