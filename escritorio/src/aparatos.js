// Qué aparatos se ofrecen por entradas separadas. Los de una sola entrada, los micrófonos del computador y lo que solo «oye» los parlantes ya los da el navegador.
const ENVUELTO = /asio4all|fl studio|generic|realtek|voicemeeter|steinberg built|jack/i, NO = /monitor of|stereo mix|mezcla est|what u hear|loopback|micr[oó]|microphone|mic array|webcam|camera|c[aá]mara|headset|hands-?free|airpods|bluetooth/i;
const llano = (t) => t.toLowerCase().replace(/asio|driver|usb|audio|line|l[ií]nea|\(|\)|\d+- /g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
function escoge(lista) {
  const l = lista.filter((d) => d.canales >= 2 && !NO.test(d.nombre) && !(d.asio && ENVUELTO.test(d.nombre))), es = (a, b) => { const x = llano(a.nombre), y = llano(b.nombre); return x && y && (x.includes(y) || y.includes(x)); };
  // El mismo aparato puede salir dos veces en Windows, por ASIO y por Windows: queda el que da más canales y, si empatan, ASIO.
  const quedan = l.filter((d) => !l.some((o) => o !== d && o.asio !== d.asio && es(o, d) && (o.canales > d.canales || (o.canales === d.canales && o.asio))));
  const vistos = {}; return quedan.map((d) => { const k = (d.asio ? 'asio:' : 'so:') + d.nombre, n = vistos[k] = (vistos[k] || 0) + 1; return { ...d, id: k + (n > 1 ? '#' + n : '') }; });
}
module.exports = { escoge };
