# Fabrica los tambores africanos: js/baterias/africa.mp3 (yembé, dundún, sangbán, kenkení, campana de hierro, shékere, agogó y tambor que habla) y su parte de mapa.js.
# Uso: python3 herramientas/africa.py. Todo sale de fórmulas: no lleva grabaciones de nadie. Cada golpe tiene su fuerza (suave, medio y duro, que cambian de timbre y no solo de volumen) y dos tomas distintas.
import json, os, re, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from maquinas import SR, JS, T, noise, sweep, env, warm, eq, hp, lp, save, rng

MODOS = ((1, 1), (1.594, .6), (2.136, .5), (2.296, .3), (2.653, .32), (2.918, .2), (3.156, .2), (3.5, .16), (3.6, .12), (4.06, .08))  # los de un parche redondo
def parche(f, t, d, alto=1., fuerza=1., toma=0):
    """El cuero: su tono y sus modos. Duro suena más brillante y baja de tono al caer; cada toma pega en otro punto."""
    k = T(d); cae = 1 + .05 * fuerza * np.exp(-k / .02); x = 0; f *= 1 + (toma - .5) * .012
    for i, (m, a) in enumerate(MODOS): x = x + (a * (alto * (.45 + .55 * fuerza)) ** (1 if i else 0) * rng.uniform(.8, 1.2)) * np.sin(2 * np.pi * np.cumsum(f * m * cae) / SR + rng.uniform(0, 6.28 if i else .3)) * np.exp(-k * (1 + .6 * i) / t)
    return x
def mano(d, brillo, t, centro=2600): return eq(hp(lp(noise(d), 2500 + 9000 * brillo), 700), (centro, 8, .7)) * env(d, t, .0004)
def caja(f, d, t, baja=1.35): return sweep(d, f * baja, f, .022) * env(d, t, .002)  # el aire dentro de la madera
def sala(x, cuanto=.05, t=.09):
    """Un poquito de patio: se toca en rueda, no dentro de una caja de cartón."""
    n = int(.22 * SR); r = rng.normal(size=n) * np.exp(-np.arange(n) / SR / t); r[:int(.006 * SR)] = 0; r = lp(hp(r, 300), 5200); y = np.fft.irfft(np.fft.rfft(x, len(x) + n) * np.fft.rfft(r, len(x) + n))[:len(x)]; return x + y * cuanto * np.abs(x).max() / max(1e-9, np.abs(y).max()) * 3
def hierro(f, d, t, duro): return sum(a * np.sin(2 * np.pi * f * m * (1 + rng.uniform(-.002, .002)) * T(d)) * env(d, t * q, .0003) for m, a, q in ((1, 1, 1), (1.47, .55, .8), (2.09, .5, .6), (2.56, .45 * duro, .5), (3.39, .4 * duro, .35), (4.63, .3 * duro, .25), (6.1, .2 * duro, .15))) + hp(noise(d), 4500) * env(d, .002) * .5 * duro

def capas(fn, fuerzas=(.35, .68, 1.)): return [[sala(fn(f, i)) for i in (0, 1)] for f in fuerzas]
def dundun(f, t, d, aire): return lambda v, i: warm(parche(f, t, d, .42, v, i) + caja(aire, d, t * 1.1) * .8 + lp(noise(d), 900) * env(d, .006) * .5 * v + mano(d, .2, .004, 1500) * .35 * v, 1.25 + .5 * v)
def golpes():
    S = {}
    S['yembeBajo'] = (capas(lambda v, i: warm(caja(74 + i, .75, .17) * 1.15 + parche(150, .05, .75, .5, v, i) * .35 + mano(.75, .25, .006, 900) * .45 * v, 1.2 + .5 * v)), .75)
    S['yembe'] = (capas(lambda v, i: warm(parche(338, .12, .55, .62, v, i) + caja(92, .55, .07) * .22 + mano(.55, .45, .006) * .4 * v, 1.15 + .35 * v)), .55)
    S['yembePalmada'] = (capas(lambda v, i: warm(parche(446, .05, .4, 1.5, v, i) * .75 + mano(.4, .55 + .45 * v, .016, 3100) * (.9 + .7 * v) + eq(noise(.4), (1250, 10, .25)) * env(.4, .03) * .18, 1.3 + .5 * v)), .4)
    S['dundun'] = (capas(dundun(69, .38, 1.1, 55)), 1.1); S['sangban'] = (capas(dundun(103, .27, .85, 78)), .85); S['kenkeni'] = (capas(dundun(158, .17, .6, 110)), .6)
    S['hierro'] = (capas(lambda v, i: hierro(1060 + 7 * i, .45, .085, v), (.45, 1.)), .45)
    def red(v, i, d=.32):  # las pepas de la red pegan una tras otra contra el calabazo
        k = T(d); x = np.zeros(len(k)); n = int(26 + 30 * v)
        for a in np.sort(np.abs(rng.normal(0, .018 + .012 * (1 - v), n))): p = int(a * SR); m = min(len(x) - p, 700); x[p:p + m] += rng.normal(size=m) * np.exp(-np.arange(m) / rng.uniform(30, 120)) * rng.uniform(.3, 1)
        return eq(hp(x, 2600), (5600, 7, .6)) + sweep(d, 260, 215, .01) * env(d, .035, .003) * .5 * v
    S['shekere'] = (capas(red, (.4, .7, 1.)), .32)
    S['agogo'] = (capas(lambda v, i: hierro(905 + 4 * i, .6, .15, v * .7), (.5, 1.)), .6); S['agogoBajo'] = (capas(lambda v, i: hierro(604 + 3 * i, .7, .18, v * .7), (.5, 1.)), .7)
    def habla(v, i, d=.7):  # el brazo aprieta las cuerdas y el tono sube y vuelve
        k = T(d); f = 142 + (70 + 50 * v) * np.exp(-((k - .13 - .02 * i) / .085) ** 2); w = np.cumsum(f) / SR; return warm(sum(a * np.sin(2 * np.pi * w * m) * np.exp(-k / (.2 / (1 + .5 * j))) for j, (m, a) in enumerate(((1, 1), (1.59, .4), (2.14, .25), (2.65, .12)))) + mano(d, .5, .004) * .5 * v, 1.4)
    S['hablador'] = (capas(habla), .7)
    return S

if __name__ == '__main__':
    filas = save('africa', golpes(), '96k'); p = os.path.join(JS, 'mapa.js'); s = open(p).read(); m = re.search(r'= (\{.*\});', s); t = json.loads(m[1]); t['africa'] = filas
    open(p, 'w').write(s[:m.start()] + '= ' + json.dumps(t, separators=(',', ':')) + s[m.end() - 1:])
