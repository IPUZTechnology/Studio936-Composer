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
# El canteo es el armónico del borde: «¡tum!». Los parciales de 1300 para arriba van bajos y cortos; cuando sonaban largos parecían un platillo.
CANTEO = ((530, 0, .085), (748, -2, .07), (365, -7, .05), (425, -9, .05), (1285, -15, .018), (1417, -14, .018), (2212, -15, .012), (2254, -15, .012))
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
    def canto(v, i): return arma(.32, CANTEO, v, (cae(toma('alegreTapado', v, i, 1.9), .015), .25), .07, (mano(v, .004), .9))
    return dict(cajaAbierto=(capas(4, abierto), .32), cajaQuemado=(capas(4, quemado), .15), cajaFondo=(capas(4, fondo), .24), cajaCanto=(capas(4, canto), .32), guacharaca=(capas(5, lambda v, i: raspa(v, True)), .135), guacharacaCorta=(capas(4, lambda v, i: raspa(v, False, i)), .1))

# La guacharaca, limpia: el trinche baja y sube por las rayas de la caña. Cada pasada se corta en seco, con unas 160 rayas por segundo y el centro en 3500 Hz (medido en una guacharaca de caña; aquí no hay audio de ella).
# La larga es hacia abajo, en el tiempo. Las cortas se turnan: arriba, que aclara al subir, y abajo, que se oscurece.
def raspa(v, larga, i=0):
    d, rayas = (.105, 17) if larga else (.07, 11); arriba = not larga and i % 2 == 0; y = np.zeros(int((d + .03) * SR)); n = 260
    for alambre in range(2):
        for k in range(rayas):
            u = (k + alambre * .28 + rng.normal(0, .025)) / rayas; at = int(d * max(0, u) * SR); g = (.75 + .25 * np.sin(np.pi * min(1, .1 + u))) * (1 + .35 * (k == 0)) * (1 + rng.normal(0, .08)) * (1, .6)[alambre]; m = min(n, len(y) - at); tono = 3500 * (1 + (.16 if arriba else -.14) * (u - .5) * 2) * (1.07 if arriba else .97)
            if m > 0: a = np.arange(n); y[at:at + m] += ((rng.normal(size=n) * .55 * np.exp(-a / 22) + np.sin(2 * np.pi * tono * a / SR + rng.uniform(0, 6.28)) * np.exp(-a / 48) + .4 * np.sin(2 * np.pi * tono * 1.86 * a / SR) * np.exp(-a / 30)) * g)[:m]
    return eq(lp(hp(y, 1700, 3), (9000, 11500, 13500)[v]), (3500, 4, .5))

if __name__ == '__main__':
    MAPA['vallenata'] = save('vallenata', golpes(), '96k'); open(P, 'w').write(S[:M.start()] + '= ' + json.dumps(MAPA, separators=(',', ':')) + S[M.end() - 1:]); print(os.path.getsize(os.path.join(JS, 'vallenata.mp3')) // 1024, 'KB')
