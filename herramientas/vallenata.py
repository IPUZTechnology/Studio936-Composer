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
# El parche es una lámina de radiografía, bien templada. Las notas, lo que duran y el brillo de cada golpe se midieron en cajas vallenatas de verdad (solo se midieron: aquí no hay audio de ellas).
# Cada golpe: (frecuencia, fuerza en decibeles, cuánto dura).
FONDEO = ((154, 0, .03), (363, -5, .018), (420, -7, .018), (92, -14, .03))
ABIERTO = ((365, -1, .05), (434, 0, .062), (611, -6, .035), (152, -12, .03), (979, -14, .02), (1124, -13, .018))
CANTEO = ((530, 0, .1), (748, -1, .1), (425, -11, .06), (1285, -9, .07), (1372, -8, .065), (1417, -7, .07), (1952, -9, .05), (2212, -5, .055), (2254, -4, .055), (2444, -9, .045))
QUEMADO = ((711, -3, .022), (817, 0, .022), (1106, -1, .02), (633, -6, .02), (1587, -4, .016), (2091, -6, .014), (2196, -7, .014), (154, -7, .02))
def T_(d): return np.arange(int(d * SR)) / SR
def lamina(d, modos, a, duro): return sum(10 ** ((g + (duro if f > 1000 else 0)) / 20) * np.sin(2 * np.pi * np.cumsum(f * a * rng.uniform(.997, 1.003) * (1 + .035 * np.exp(-T_(d) / .01))) / SR + rng.uniform(-.4, .4)) * env(d, t * rng.uniform(.92, 1.08), .0005) for f, g, t in modos)
def zumba(x, fuerza, t): y = np.tanh(7 * x) - np.tanh(2 * x); return eq(hp(lp(y, 6000), 1300), (2300, 5, .5)) * np.exp(-np.arange(len(x)) / SR / t) * fuerza
def mano(v, t, alto=6000): return eq(lp(hp(noise(.06), 900), alto), (2200, 5, .6)) * env(.06, t, .0003) * (.1, .17, .26)[v]

def golpes():
    capas = lambda n, fn: [[norm(fn(v, i)) for i in range(n)] for v in range(3)]; a = lambda: rng.uniform(.988, 1.012); duro = (-4, 0, 3)
    def arma(d, modos, v, piel, zum, mn): x = norm(junta(d, (norm(lamina(d, modos, a(), duro[v])), 1), piel)); return warm(junta(d, (x, 1), (zumba(x, zum * (.4, .7, 1)[v], .03), 1), mn), 1.15)
    def abierto(v, i): return arma(.32, ABIERTO, v, (cae(toma('alegre', v, i, 1.5), .05), .25), .16, (mano(v, .004), 1))
    def quemado(v, i): return arma(.15, QUEMADO, v, (cae(toma('alegreQuemado', v, i, 1.2), .02), .35), .4, (mano(v, .011), 2))
    def fondo(v, i): return arma(.24, FONDEO, v, (cae(toma('alegreBajo', v, i, 1.1), .04), .25), .05, (mano(v, .003, 3000), .6))
    def canto(v, i): return arma(.42, CANTEO, v, (cae(toma('alegreTapado', v, i, 1.9), .015), .15), .2, (mano(v, .004), .9))
    return dict(cajaAbierto=(capas(4, abierto), .32), cajaQuemado=(capas(4, quemado), .15), cajaFondo=(capas(4, fondo), .24), cajaCanto=(capas(4, canto), .42), guacharaca=(capas(5, lambda v, i: raspa(v, True)), .24), guacharacaCorta=(capas(5, lambda v, i: raspa(v, False)), .13))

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
