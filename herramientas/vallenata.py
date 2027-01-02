# Arma la caja vallenata y la guacharaca: js/baterias/vallenata.mp3 y su parte de mapa.js. La caja tiene cuatro golpes: abierto, quemado, fondo y canto (los dedos en el aro).
# Uso: python3 herramientas/vallenata.py. No hay grabaciones libres de una caja vallenata: sale del alegre y de la conga de latina.mp3 (VCSL, CC0), más agudos y más secos,
# con el canto y el zumbido de un parche de lámina encima. La guacharaca se fabrica raya por raya. Cuando haya una grabada, se cambia aquí y lo demás queda igual.
import json, os, re, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from maquinas import SR, JS, noise, env, eq, hp, lp, sweep, warm, norm, save, rng

P = os.path.join(JS, 'mapa.js'); S = open(P).read(); M = re.search(r'= (\{.*\});', S); MAPA = json.loads(M[1])
CINTA = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(JS, 'latina.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)

def toma(pieza, fuerza, i, tono):
    capas = MAPA['latina'][pieza]; capa = capas[min(fuerza, len(capas) - 1)]; at, d, _ = capa[i % len(capa)]; x = CINTA[int((at - .03) * SR):int((at + d) * SR)]
    x = norm(x[max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * .06)) - 40):]); r = tono * (1 + rng.uniform(-.008, .008)); return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def junta(d, *partes):
    y = np.zeros(int(d * SR))
    for x, g in partes: n = min(len(x), len(y)); y[:n] += x[:n] * g
    return y
def cae(x, t): return x * np.exp(-np.arange(len(x)) / SR / t)
# El parche es una lámina de radiografía, bien templada: canta metálico y, al pegarle duro, la lámina zumba contra el borde.
MODOS = ((1, 1, 1), (1.59, .62, .7), (2.14, .42, .5), (2.3, .36, .46), (2.65, .3, .36), (3.16, .22, .28), (3.6, .18, .22), (4.15, .13, .16))
def lamina(d, f, t, brillo): r = rng.uniform(.985, 1.015, len(MODOS)); return sum(g * brillo ** k * np.sin(2 * np.pi * np.cumsum(f * m * r[k] * (1 + .05 * np.exp(-T_(d) / .012))) / SR) * env(d, t * q, .0004) for k, (m, g, q) in enumerate(MODOS))
def T_(d): return np.arange(int(d * SR)) / SR
def zumba(x, fuerza, t): y = np.tanh(9 * x) - np.tanh(2.2 * x); return eq(hp(lp(y, 8500), 1300), (2300, 4, .5), (4200, 6, .5)) * np.exp(-np.arange(len(x)) / SR / t) * fuerza
def mano(v, t, abajo=1600): return eq(lp(hp(noise(.06), abajo), 9500), (3200, 5, .6)) * env(.06, t, .0002) * (.16, .28, .42)[v]

def golpes():
    capas = lambda n, fn: [[norm(fn(v, i)) for i in range(n)] for v in range(3)]; a = lambda: rng.uniform(.99, 1.01)
    def abierto(v, i): x = junta(.36, (lamina(.36, 262 * a(), .11, (.8, .95, 1.08)[v]), .6), (cae(toma('alegre', v, i, 1.3), .1), .75)); x = norm(x); return warm(junta(.36, (x, 1), (zumba(x, (.1, .2, .34)[v], .05), 1), (mano(v, .004), 1)), 1.3)
    def quemado(v, i): x = norm(junta(.17, (lamina(.17, 410 * a(), .03, (.95, 1.1, 1.2)[v]), .7), (cae(toma('alegreQuemado', v, i, 1.2), .03), .7))); return warm(junta(.17, (x, .8), (zumba(x, (.3, .5, .75)[v], .026), 1), (mano(v, .009, 1300), 1.2)), 1.6)
    def fondo(v, i): x = norm(junta(.4, (lamina(.4, 118 * a(), .13, .55), .9), (cae(toma('alegreBajo', v, i, 1.1), .12), .7))); return junta(.4, (x, 1), (zumba(x, (.05, .1, .18)[v], .035), 1), (mano(v, .003), .5))
    def canto(v, i): x = norm(junta(.2, (lamina(.2, 540 * a(), .05, (.95, 1.05, 1.15)[v]), 1), (cae(toma('alegreTapado', v, i, 1.9), .02), .4))); return warm(junta(.2, (hp(x, 380), 1), (zumba(x, (.15, .28, .45)[v], .03), 1), (mano(v, .004, 2200), .9)), 1.3)
    return dict(cajaAbierto=(capas(4, abierto), .36), cajaQuemado=(capas(4, quemado), .17), cajaFondo=(capas(3, fondo), .4), cajaCanto=(capas(4, canto), .2), guacharaca=(capas(5, lambda v, i: raspa(v, True)), .24), guacharacaCorta=(capas(5, lambda v, i: raspa(v, False)), .13))

# La guacharaca: el trinche, de alambres, pasa por las rayas juntas de la caña. «Chiiic» largo y dos cortos: cada alambre salta raya por raya y la caña hueca le da el color.
def raspa(v, larga):
    d, rayas = (.19, (26, 30, 34)[v]) if larga else (.085, (12, 14, 16)[v]); y = np.zeros(int((d + .05) * SR)); n = 170
    for alambre in range(4):
        corre = rng.uniform(0, d / rayas)
        for k in range(rayas):
            u = (k + rng.normal(0, .07)) / rayas; at = int((corre + d * max(0, u) ** (.86 if larga else .95)) * SR); g = (.35 + .65 * np.sin(np.pi * min(1, .12 + u * .95)) ** .7) * (1 + .5 * (larga and u > .8)) * (1 + rng.normal(0, .22)); m = min(n, len(y) - at)
            if m > 0: y[at:at + m] += (rng.normal(size=n) * np.exp(-np.arange(n) / 26) * g)[:m]
    return eq(lp(hp(y, 1500, 3), (9500, 12500, 15000)[v]), (2500, 5, .25), (4300, 9, .35), (7200, 6, .4))

if __name__ == '__main__':
    MAPA['vallenata'] = save('vallenata', golpes(), '96k'); open(P, 'w').write(S[:M.start()] + '= ' + json.dumps(MAPA, separators=(',', ':')) + S[M.end() - 1:]); print(os.path.getsize(os.path.join(JS, 'vallenata.mp3')) // 1024, 'KB')
