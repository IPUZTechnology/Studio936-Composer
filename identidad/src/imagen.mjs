// El logo y la foto se achican aquí mismo antes de guardarlos, para que quepan y abran rápido. El archivo de la persona no se toca.
const TOPE = 130000;
export async function imagen(f, tipo) {
  if (!f || !/^image\//.test(f.type || '') || f.size > 40e6) throw new Error('archivo');
  const url = URL.createObjectURL(f), i = new Image(); try { i.src = url; await i.decode(); } catch (_) { URL.revokeObjectURL(url); throw new Error('archivo'); }
  let lado = tipo === 'logo' ? 420 : 960, w = i.naturalWidth || lado, h = i.naturalHeight || lado, out = ''; const c = document.createElement('canvas'), x = c.getContext('2d');
  for (let q = .84, n = 0; n < 9; n++) {
    const k = Math.min(1, lado / Math.max(w, h)); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); x.imageSmoothingQuality = 'high';
    if (tipo !== 'logo') { x.fillStyle = '#0b1114'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(i, 0, 0, c.width, c.height); out = c.toDataURL(tipo === 'logo' ? 'image/png' : 'image/jpeg', q); if (out.length <= TOPE) break; if (tipo !== 'logo' && q > .6) q -= .08; else lado *= .78;
  }
  URL.revokeObjectURL(url); if (out.length > TOPE) throw new Error('archivo'); return out;
}
