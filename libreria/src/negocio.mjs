// Las cuentas del negocio: cuánto deja cada cliente, el punto de equilibrio y cuánto se puede regalar. Todo en dólares al mes. No sabe de pantallas.
// Cada plan se mide solo con lo que él cuesta; los fijos y la cuota de la inversión se cubren una sola vez, entre todos.
export const COST = { credit: .01, minute: .000513, song: 1.4, gb: .0185 };
/** Un cliente de pago: lo que paga, lo que se va y lo que deja. use: cuánto de su plan usa, de 0 a 1. */
export function clientOf(p, d) { const fee = p.price * d.fee / 100 + (p.price ? d.fee0 : 0), serve = (p.credits * COST.credit + p.minutes * COST.minute + p.songs * COST.song) * d.use + d.gb * COST.gb; return { price: p.price, fee, serve, left: p.price - fee - serve }; }
/** real: lo que pasó este mes, { income, pays, clients }: lo que entró, en cuántos pagos, y la IA que usaron los clientes. Sin eso, todo se calcula. */
export function business(d, plans, real) {
  const M = clientOf(plans.musico, d), P = clientOf(plans.pro, d), G = { price: 0, fee: 0, serve: d.gb * COST.gb + d.gift * COST.credit * d.use }; G.left = -G.serve;
  const pays = d.musico + d.pro, quota = d.months > 0 ? d.invested / d.months : 0, fixed = d.fixed.reduce((a, f) => a + f.v, 0), income = real ? real.income : d.musico * M.price + d.pro * P.price, leave = real ? real.income - real.income * d.fee / 100 - real.pays * d.fee0 - real.clients : d.musico * M.left + d.pro * P.left, give = d.free * G.serve, out = leave - give - fixed - quota;
  // Sin clientes todavía, el equilibrio se cuenta con tres Músico por cada Pro.
  const mix = pays ? (d.musico * M.left + d.pro * P.left) / pays : (M.left * 3 + P.left) / 4, need = fixed + quota + give, even = need <= 0 ? 0 : mix > 0 ? Math.ceil(need / mix - 1e-9) : Infinity, spare = leave - fixed - quota;
  return { M, P, G, pays, quota, fixed, income, leave, give, out, mix, even, need,
    ai: d.musico * (M.serve - d.gb * COST.gb) + d.pro * (P.serve - d.gb * COST.gb) + d.free * d.gift * COST.credit * d.use, // lo que tendría que permitir el tope de IA
    maxFree: spare <= 0 ? 0 : G.serve > 0 ? Math.floor(spare / G.serve) : Infinity, // cuentas gratis sin perder
    maxGift: spare <= 0 || !d.free || !d.use ? 0 : Math.max(0, Math.floor((spare / d.free - d.gb * COST.gb) / (COST.credit * d.use))), // créditos de regalo a cada una sin perder
    payback: d.invested > 0 ? (out + quota > 0 ? Math.ceil(d.invested / (out + quota) - 1e-9) : Infinity) : 0 };
}
