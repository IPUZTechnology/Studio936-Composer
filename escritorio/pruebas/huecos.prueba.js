const { propios } = require('./huecos.js'), a = []; let x = 7, s = 9; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
while (x < 190) a.push(+(x += .3 + azar() * 7).toFixed(2)); const toma = a.filter((v) => v > 20).map((v) => +((v - 17.3) * 1.0012).toFixed(2));
const p = (n, v) => { console.log(v ? 'BIEN ' : 'FALLA', n); if (!v) process.exitCode = 1; };
p('los del aparato no cuentan', !propios(toma, a).length); p('uno nuestro se nota', propios([...toma, 55.55].sort((m, n) => m - n), a).length === 1);
p('sin huecos en el aparato, todos son nuestros', propios([3, 9], []).length === 2); p('sin huecos', !propios([], a).length);
p('veinte nuestros no se esconden', propios([...toma, ...Array.from({ length: 20 }, (_, i) => 4.37 + i * 8.13)].sort((m, n) => m - n), a).length >= 15);
