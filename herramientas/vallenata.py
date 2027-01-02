# Arma la caja vallenata: js/baterias/vallenata.mp3 y su parte de mapa.js. Cuatro golpes: abierto, quemado, fondo y canto (los dedos en el aro).
# Uso: python3 herramientas/vallenata.py. No hay grabaciones libres de una caja vallenata: sale del alegre y de la conga de latina.mp3 (VCSL, CC0), más agudos y más secos,
# con el chasquido del parche templado encima. Cuando haya una grabada, se cambia aquí y lo demás queda igual.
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
def parche(v, t=.005): return lp(hp(noise(.05), 1500), 4200) * env(.05, t, .0003) * (.1, .17, .26)[v]  # la mano contra el cuero templado

def golpes():
    capas = lambda n, fn: [[norm(fn(v, i)) for i in range(n)] for v in range(3)]
    return dict(
        # Canta corto, con el vaso de madera abajo.
        cajaAbierto=(capas(4, lambda v, i: warm(eq(junta(.34, (cae(toma('alegre', v, i, 1.34), .13), 1), (sweep(.3, 196, 178, .02) * env(.3, .05, .002), .22), (parche(v), 1)), (700, 2, .7), (2600, (2, 4, 5)[v], .8)), 1.5 + .3 * v)), .34),
        cajaQuemado=(capas(4, lambda v, i: warm(eq(junta(.16, (cae(toma('alegreQuemado', v, i, 1.22), .034), 1), (parche(v, .008), 1.1)), (3000, (2, 4, 6)[v], .8)), 1.7)), .16),
        cajaFondo=(capas(3, lambda v, i: eq(junta(.34, (cae(toma('alegreBajo', v, i, 1.18), .12), 1), (sweep(.3, 150, 122, .025) * env(.3, .09, .002), .5), (parche(v), .4)), (140, 2, .8))), .34),
        cajaCanto=(capas(4, lambda v, i: hp(junta(.1, (cae(toma('alegreTapado', v, i, 1.75), .02), .8), (parche(v, .005), 1.1)), 500)), .1))

if __name__ == '__main__':
    MAPA['vallenata'] = save('vallenata', golpes(), '96k'); open(P, 'w').write(S[:M.start()] + '= ' + json.dumps(MAPA, separators=(',', ':')) + S[M.end() - 1:]); print(os.path.getsize(os.path.join(JS, 'vallenata.mp3')) // 1024, 'KB')
