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
    return dict(cajaAbierto=(capas(4, abierto), .32), cajaQuemado=(capas(4, quemado), .15), cajaFondo=(capas(4, fondo), .24), cajaCanto=(capas(4, canto), .32), guacharaca=(capas(5, lambda v, i: raspa(v, True)), .19), guacharacaCorta=(capas(4, lambda v, i: raspa(v, False, i)), .13))

# La guacharaca es un tubo de metal con huecos salidos, raspado por un trinche de alambres tensados. Cada alambre salta por los huecos a su aire, así que suena a raspa ancha y no a una nota: con dos alambres parejos parecía un grillo.
# Las medidas son de una guacharaca de metal (solo se midió: aquí no hay audio de ella): lo que pesa cada banda, entrada de unos 15 milésimas, cola corta del tubo. La larga es hacia abajo, en el tiempo; las cortas se turnan: arriba, más clara, y abajo.
BANDAS = (1000, 1400, 2000, 2800, 4000, 5600, 8000, 11300, 16000)
METAL = (-18, -11.5, -13.5, -10, -7, -3.7, -11.2, -11.5)
TUBO = ((1620, .05), (2950, .035), (4350, .04), (5250, .03), (6350, .045), (7080, .04), (7750, .03), (9400, .02))
def raspa(v, larga, i=0):
    d, arriba = (.08, .056)[not larga], not larga and i % 2 == 0; n = int((d + (.11 if larga else .075)) * SR); y = np.zeros(n + 400)
    for alambre in range(9):
        paso = rng.uniform(.0052, .0078); t = rng.uniform(0, paso)
        while t < d:
            at = int(t * SR); y[at:at + 120] += rng.normal(size=120) * np.exp(-np.arange(120) / rng.uniform(10, 30)) * rng.uniform(.5, 1.2) * min(1, .25 + t / .014) * (1 - .5 * t / d); t += paso * rng.uniform(.75, 1.3)
    y = y[:n]; resuena = np.zeros(n); q = np.arange(int(.09 * SR))
    for f, t in TUBO: k = np.sin(2 * np.pi * f * rng.uniform(.985, 1.015) * q / SR) * np.exp(-q / SR / (t * .3)); z = 1 << 15; r = np.fft.irfft(np.fft.rfft(y, z) * np.fft.rfft(k, z), z)[:n]; resuena += r / np.abs(r).max()
    y = y / np.abs(y).max() + .11 * resuena; g = np.fft.rfftfreq(1 << 15, 1 / SR); F = np.fft.rfft(y, 1 << 15); P = np.abs(F) ** 2; quiero = [m + (1.5 if arriba and b >= 5600 else 0) + (v - 1) * (1.5 if b >= 5600 else 0) for m, b in zip(METAL, BANDAS)]
    sube = [w - 10 * np.log10(P[(g >= a) & (g < b)].sum() / P.sum()) for w, a, b in zip(quiero, BANDAS, BANDAS[1:])]; F *= 10 ** (np.interp(np.log(np.maximum(g, 1)), [np.log((a * b) ** .5) for a, b in zip(BANDAS, BANDAS[1:])], sube) / 20); return hp(np.fft.irfft(F, 1 << 15)[:n], 900) * np.minimum(1, np.arange(n)[::-1] / 300)

if __name__ == '__main__':
    MAPA['vallenata'] = save('vallenata', golpes(), '96k'); open(P, 'w').write(S[:M.start()] + '= ' + json.dumps(MAPA, separators=(',', ':')) + S[M.end() - 1:]); print(os.path.getsize(os.path.join(JS, 'vallenata.mp3')) // 1024, 'KB')
