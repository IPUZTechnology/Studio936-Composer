// node herramientas/icono.js — el icono de la aplicación («Perla», escogido por el Owner el 1 ene 2027), en todos los tamaños, en docs/app.
// Por debajo de 27 px van sin las cuerdas y más grande, para que se lea en la barra de tareas. Necesita Playwright.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), OUT = path.join(__dirname, '../docs/app');
// El 9:36, trazado encima del logo original, en un cuadro de 1500 × 1332.
const marca = (c)=>`<g stroke-linejoin="round">
<path fill="${c.caja}" d="M842 462C900 560 980 612 1090 640C1180 662 1260 672 1300 706L1300 742H738C800 670 846 590 842 462Z"/>
${c.chico?'':[[450,222,694],[502,236,690],[554,262,650],[604,350,560]].map(([x,a,b])=>`<path fill="${c.cuerda}" d="M${x} ${a}l28 14V${b}h-28Z"/>`).join('')}
<path fill="${c.cinta}" d="M432 838C220 838 52 660 52 440C52 210 230 38 450 38C620 38 750 110 830 250C905 385 985 490 1110 525C1220 548 1300 565 1360 640C1432 735 1446 850 1438 905L1422 968L1400 930C1400 820 1372 735 1300 680C1240 632 1140 632 1040 585C930 530 880 440 820 350C750 240 640 182 470 182C310 182 198 290 198 440C198 590 310 706 440 706C470 706 500 702 524 694Z"/>
<path fill="${c.palo}" d="M562 230C720 250 812 350 808 490C804 600 770 690 706 782L352 1290Q344 1300 330 1300H178Q160 1300 170 1284L606 640C650 570 668 520 666 450C664 350 630 280 562 230Z"/>
<circle fill="${c.punto}" cx="588" cy="1060" r="46"/>
<path fill="none" stroke="${c.tres}" stroke-width="80" stroke-linejoin="miter" d="M${c.corto?735:700} 802H938L812 998H826A131 131 0 1 1 700 1168"/>
<circle fill="none" stroke="${c.seis}" stroke-width="80" cx="1208" cy="1114" r="147"/><path fill="${c.seis}" d="M1196 762H1284L1160 952L1062 1100L1040 1040Q1046 1010 1070 970Z"/></g>`;
const PERLA = { caja: '#c98d78', cuerda: '#c98d78', cinta: 'url(#c)', palo: '#15323a', punto: '#00b39a', tres: '#15323a', seis: '#15323a' };
/** borde: cuánto aire queda afuera; r: qué tan redondas van las esquinas; zoom: cuánto ocupa el 9:36. */
const icono = ({ px, r = .22, zoom = .82, borde = 0 }) => { const chico = px < 27, s = 1000 * (chico || px <= 32 ? .9 : zoom) / 1390, x = (1000 - 1390 * s) / 2 - 50 * s, y = (1000 - 1265 * s) / 2 - 36 * s, k = 1 - 2 * borde;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="${px}" height="${px}" style="display:block"><defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfe9ec"/></linearGradient><linearGradient id="c" x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stop-color="#15323a"/><stop offset="1" stop-color="#b87560"/></linearGradient></defs><g transform="translate(${1000 * borde} ${1000 * borde}) scale(${k})"><rect width="1000" height="1000" rx="${1000 * r}" fill="url(#f)"/>${r ? `<rect x="6" y="6" width="988" height="988" rx="${1000 * r - 6}" fill="none" stroke="#15323a" stroke-opacity=".16" stroke-width="12"/>` : ''}<g transform="translate(${x} ${y}) scale(${s})">${marca({ ...PERLA, chico })}</g></g></svg>`; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  const png = async (o) => { await p.setViewportSize({ width: o.px, height: o.px }); await p.setContent(`<body style="margin:0;background:transparent">${icono(o)}</body>`); return p.screenshot({ omitBackground: true }); };
  const pon = async (n, o) => fs.writeFileSync(path.join(OUT, n), await png(o));
  await pon('icono-32.png', { px: 32 }); await pon('icono-192.png', { px: 192 }); await pon('icono-512.png', { px: 512 });
  await pon('icono-180.png', { px: 180, r: 0, zoom: .76 }); await pon('icono-lleno-512.png', { px: 512, r: 0, zoom: .6 }); // iPad y Android recortan las esquinas ellos mismos
  await pon('icono-mac-1024.png', { px: 1024, borde: .098 }); // el margen que pide Apple
  const T = [16, 20, 24, 32, 40, 48, 64, 128, 256], I = []; for (const px of T) I.push(await png({ px }));
  const h = Buffer.alloc(6 + 16 * T.length); h.writeUInt16LE(1, 2); h.writeUInt16LE(T.length, 4); let at = h.length;
  T.forEach((px, i) => { const o = 6 + 16 * i; h[o] = h[o + 1] = px % 256; h.writeUInt16LE(1, o + 4); h.writeUInt16LE(32, o + 6); h.writeUInt32LE(I[i].length, o + 8); h.writeUInt32LE(at, o + 12); at += I[i].length; });
  fs.writeFileSync(path.join(OUT, 'icono.ico'), Buffer.concat([h, ...I])); await b.close(); console.log(fs.readdirSync(OUT).join(' '));
})();
