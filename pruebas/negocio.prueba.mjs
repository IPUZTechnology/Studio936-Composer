// Las cuentas del negocio, hechas a mano: node pruebas/negocio.prueba.mjs
import assert from 'node:assert/strict';
import { business } from '../libreria/src/negocio.mjs';
const plans = { musico: { price: 12, credits: 300, minutes: 120, songs: 0 }, pro: { price: 24, credits: 1000, minutes: 600, songs: 0 } };
const d = { free: 500, musico: 40, pro: 12, use: 1, gift: 0, gb: 0, fee: 0, fee0: 0, invested: 1200, months: 12, fixed: [{ v: 300 }] }, near = (a, b) => assert.ok(Math.abs(a - b) < .01, a + ' no es ' + b);
let r = business(d, plans);
near(r.M.left, 12 - 3 - .06156); near(r.P.left, 24 - 10 - .3078); near(r.leave, 40 * 8.93844 + 12 * 13.6922); near(r.out, r.leave - 400);
// En el equilibrio se deja de perder, y con un cliente menos se pierde.
assert.ok(r.even * r.mix >= r.need && (r.even - 1) * r.mix < r.need);
// Lo máximo que se regala deja la cuenta justo en cero o apenas arriba; uno más la pasa a rojo.
r = business({ ...d, gb: .5 }, plans); assert.ok(business({ ...d, gb: .5, free: r.maxFree }, plans).out >= 0 && business({ ...d, gb: .5, free: r.maxFree + 1 }, plans).out < 0);
assert.ok(business({ ...d, gb: .5, gift: r.maxGift }, plans).out >= 0 && business({ ...d, gb: .5, gift: r.maxGift + 1 }, plans).out < 0);
// Sin clientes no alcanza para regalar; con diez canciones separadas el Pro pierde.
r = business({ ...d, musico: 0, pro: 0 }, plans); assert.equal(r.maxFree, 0); assert.equal(r.payback, Infinity);
r = business(d, { ...plans, pro: { ...plans.pro, songs: 10 } }); near(r.P.left, -.3078);
assert.equal(business({ ...d, musico: 0 }, { ...plans, pro: { ...plans.pro, songs: 10 } }).even, Infinity);
// «Hoy»: manda lo que de verdad entró y se gastó, no lo que se calcula por cliente.
r = business(d, plans, { income: 36, pays: 2, clients: 1.5 }); near(r.income, 36); near(r.leave, 34.5); near(r.out, 34.5 - 400);
near(business({ ...d, fee: 5, fee0: .3 }, plans, { income: 36, pays: 2, clients: 0 }).leave, 36 - 1.8 - .6);
console.log('TODO BIEN');
