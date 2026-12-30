# Fabrica los sonidos de la Caja de ritmos (caja/): ocho cajas de 14 sonidos cada una, en js/baterias/caja-*.mp3, y su mapa, js/baterias/cajas.json.
# Uso: python3 herramientas/cajas.py. Todo sale de fórmulas, menos la Latina, que reúsa las grabaciones del estudio; no hay muestras de otras máquinas. Los puestos 13 y 14 van vacíos: son para los sonidos de cada persona.
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from maquinas import SR, JS, T, noise, sweep, env, warm, metal, norm, eq, hp, lp, save, rng

def kick(a, b, t, dec, click=.1, drive=1.6, dur=None, tail=None): d = dur or min(1.6, dec * 3); x = sweep(d, a, b, t) * env(d, dec) + hp(noise(d), 2200) * env(d, .003) * click; return warm(x, drive)
def snare(f1, f2, bt, nt, nz=.35, top=9500, low=900, drive=1.6, d=.45): return warm((np.sin(2 * np.pi * f1 * T(d)) + .55 * np.sin(2 * np.pi * f2 * T(d))) * env(d, bt) * .8 + lp(hp(noise(d), low), top) * env(d, nt) * nz + hp(noise(d), 5000) * env(d, .03) * nz * .6, drive)
def gated(x, hold, amt, d=.6):
    """El redoblante grande de los 80: una sala que se corta de golpe."""
    y = np.zeros(int(d * SR)); y[:min(len(x), len(y))] = x[:len(y)]; r = lp(hp(noise(d), 350), 6500) * (T(d) < hold) * np.minimum(1, T(d) / .012) * np.exp(-T(d) / .35); r *= np.where(T(d) > hold - .02, np.maximum(0, (hold - T(d)) / .02), 1); return y + r * amt
def clap(t, c=1250, d=.5): n = eq(hp(lp(noise(d), 7500), 650), (c, 9, .5)); return n * (sum(np.where(T(d) >= k, np.exp(-np.maximum(0, T(d) - k) / .0065), 0) for k in (0, .011, .021)) + np.where(T(d) >= .032, np.exp(-np.maximum(0, T(d) - .032) / t), 0) * .75)
def hat(base, t, nz=.25, h=7600, d=None): d = d or min(.7, t * 5); return (hp(metal(d, base), h, 3) + hp(noise(d), h, 3) * nz) * env(d, t)
def cym(base, t, d=1.8, h=4200): return (hp(metal(d, base), h) + .5 * hp(noise(d), h * 1.2) * (.4 + .6 * np.exp(-T(d) / .06))) * env(d, t, .002)
def rim(f=1690, d=.12): return (np.sin(2 * np.pi * f * T(d)) * .8 + np.sin(2 * np.pi * f * .28 * T(d)) * .7 + hp(noise(d), 3000) * .15) * env(d, .012)
def snap(d=.2): return eq(hp(noise(d), 1100), (2300, 14, .35)) * (np.exp(-T(d) / .004) * .6 + np.where(T(d) > .012, np.exp(-np.maximum(0, T(d) - .012) / .02), 0))
def tom(f, t=.2, d=.75): return warm(sweep(d, f * 1.7, f, .05) * env(d, t) + lp(hp(noise(d), 400), 3000) * env(d, .02) * .1, 1.5)
def skin(f, t=.1, d=.45): return sweep(d, f * 1.13, f, .01) * env(d, t) + hp(noise(d), 1500) * env(d, .004) * .12
def bell(a, b, t=.13, d=.5): s = lambda f: np.sign(np.sin(2 * np.pi * f * T(d))); return eq(hp(lp(s(a) + s(b), 4500), 450), (850, 5, .6)) * (.55 * env(d, .02) + .45 * env(d, t))
def shaker(t=.045, d=.18): return hp(noise(d), 5200) * np.minimum(1, T(d) / .018) * np.exp(-np.maximum(0, T(d) - .018) / t)
def saw(f, d, n=40): return sum(np.sin(2 * np.pi * f * k * T(d)) / k for k in range(1, n) if f * k < 16000) * .6
def sub(f, d=1.4, t=.5, drive=2.0): return warm(sweep(d, f * 2.6, f, .012) * env(d, t), drive)
def pluck(f, d=.6, t=.16, open_=1600): x = saw(f, d) + .5 * saw(f * 1.004, d); w = np.exp(-T(d) / .07); return warm((lp(x, open_) * w + lp(x, 320) * (1 - w)) * env(d, t, .002), 1.6)
def finger(f, d=.7, t=.24): return warm(sum(a * np.sin(2 * np.pi * f * k * T(d)) * np.exp(-T(d) / (t / (1 + .5 * k))) for k, a in ((1, 1), (2, .55), (3, .28), (4, .12), (5, .06))) + lp(hp(noise(d), 500), 2500) * env(d, .006) * .15, 1.4) * np.minimum(1, T(d) / .003)
def reese(f, d=.9, t=.4): return warm(lp(saw(f, d) + saw(f * 1.012, d) + saw(f * .989, d), 1500) * env(d, t, .003), 3.4)
def pew(a, b, t, d=.5, dec=.16): return sweep(d, a, b, t) * env(d, dec)
def siren(d=1.3): f = 760 + 260 * np.sin(2 * np.pi * 3.1 * T(d)); return lp(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)), 3200) * env(d, .7, .01)
def rise(d=1.6): n = noise(d); k = T(d) / d; return (hp(n, 1200) * k ** 2 * .5 + hp(n, 5000) * k ** 3 + .3 * np.sin(2 * np.pi * np.cumsum(200 + 1500 * k ** 2) / SR) * k ** 2) * np.minimum(1, (d - T(d)) / .02)
def stab(notes, d=.8, t=.22, cut=4200): return warm(lp(sum(saw(f, d, 24) + saw(f * 1.005, d, 24) for f in notes), cut) * env(d, t, .002), 1.8)
def epiano(notes, d=1.5): return sum((np.sin(2 * np.pi * f * T(d) + .9 * np.exp(-T(d) / .25) * np.sin(2 * np.pi * f * 2 * T(d))) + .12 * np.sin(2 * np.pi * f * 7 * T(d)) * np.exp(-T(d) / .06)) for f in notes) * env(d, .6, .003) * (1 + .15 * np.sin(2 * np.pi * 5 * T(d)))
def boom(d=1.8): return warm(sweep(d, 130, 34, .12) * env(d, .5) + lp(noise(d), 1800) * env(d, .28) * .7 + hp(noise(d), 3000) * env(d, .1) * .3, 2.4)
def guiro(d=.22): return eq(hp(noise(d), 1500), (3300, 9, .5)) * (np.abs(np.sin(2 * np.pi * 62 * T(d))) ** 3) * np.minimum(1, T(d) / .03) * np.minimum(1, (d - T(d)) / .04)
def vinyl(d=1.8):
    x = lp(noise(d), 900) * .02
    for _ in range(26): i = rng.integers(0, len(x) - 400); x[i:i + 300] += rng.normal(size=300) * np.exp(-np.arange(300) / rng.uniform(6, 40)) * rng.uniform(.1, 1)
    return hp(x, 300)
def dusty(x): x = lp(norm(x), 6800); return np.round(warm(x, 1.5) * 180) / 180  # como sacado de un disco y guardado en una máquina vieja

# Latina y África. Lo latino sale de las grabaciones que ya tiene el estudio (js/baterias/CREDITOS.md); lo africano se fabrica: un cuero con sus modos de vibrar, su golpe de aire y su palmada.
import re, subprocess
MAP = json.loads(re.search(r'= (\{.*\})', open(os.path.join(JS, 'mapa.js')).read(), re.S).group(1)); TAPES = {}
def tape(name, piece, dur=9, take=0):
    if name not in TAPES: TAPES[name] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(JS, name + '.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
    at, d, _ = MAP[name][piece][-1][take]; x = TAPES[name][int((at - .05) * SR):int((at + min(d, dur)) * SR)]; i = max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * .04)) - 40); return norm(x[i:])
def hide(f, t, d, high=.4, air=0, slap=0, bend=1.1):
    """Un parche: el tono, sus modos (los de una membrana redonda), el aire de la caja de madera y la palmada."""
    k = T(d); glide = 1 + (bend - 1) * np.exp(-k / .018); x = sum(a * np.sin(2 * np.pi * np.cumsum(f * m * glide) / SR + m) * np.exp(-k / (t / (1 + .55 * i))) for i, (m, a) in enumerate(((1, 1), (1.594, high), (2.136, high * .8), (2.653, high * .5), (3.156, high * .35), (3.6, high * .3))))
    if air: x = x * .5 + air * sweep(d, air_hz(f) * 1.25, air_hz(f), .02) * env(d, t * 1.3)
    return warm(x + eq(hp(noise(d), 900), (2800, 8, .6)) * (env(d, .004) * .25 + env(d, .028) * slap), 1.35)
def air_hz(f): return max(48, min(82, f * .5))
def beads(t, d, n=1): return eq(hp(noise(d), 3200), (6200, 6, .5)) * sum(np.where(T(d) >= k * .034, np.exp(-np.maximum(0, T(d) - k * .034) / (t if k == n - 1 else .012)), 0) * (.5 + .5 * (k == n - 1)) for k in range(n)) * (.75 + .25 * np.sin(2 * np.pi * 47 * T(d)))
def wood(f, d=.25, t=.03): return (np.sin(2 * np.pi * f * T(d)) + .4 * np.sin(2 * np.pi * f * 2.71 * T(d)) * env(d, .008)) * env(d, t) + hp(noise(d), 2000) * env(d, .002) * .3
def talk(d=.8): k = T(d); f = 150 + 95 * np.exp(-((k - .16) / .1) ** 2); return warm(sum(a * np.sin(2 * np.pi * np.cumsum(f * m) / SR) for m, a in ((1, 1), (1.6, .35), (2.2, .2))) * env(d, .22, .002) + hp(noise(d), 1500) * env(d, .004) * .3, 1.4)
def agogo(f, d=.7): return (sum(a * np.sin(2 * np.pi * f * m * T(d)) * env(d, q) for m, a, q in ((1, 1, .2), (1.51, .5, .13), (2.68, .6, .09), (4.2, .3, .04)))) + hp(noise(d), 4000) * env(d, .003) * .3
def kalimba(f, d=1.3): return (np.sin(2 * np.pi * f * T(d)) * env(d, .36) + .35 * np.sin(2 * np.pi * f * 5.4 * T(d)) * env(d, .035) + .12 * np.sin(2 * np.pi * f * 2 * T(d)) * env(d, .2)) + hp(noise(d), 2500) * env(d, .004) * .12
def balafon(f, d=.8): return (np.sin(2 * np.pi * f * T(d)) * env(d, .16) + .3 * np.sin(2 * np.pi * f * 3.93 * T(d)) * env(d, .04) + lp(np.sign(np.sin(2 * np.pi * f * T(d))), 3500) * .1 * env(d, .1)) + lp(hp(noise(d), 700), 4000) * env(d, .005) * .25

DO, SOL = 65.41, 49.0
BOX = dict(
    urbana=[('Bombo largo', kick(170, 46, .016, .5, .07, 1.5, 1.5)), ('Bombo seco', kick(210, 54, .014, .13, .18, 2)), ('Redoblante', snare(182, 331, .085, .08, .32)), ('Palmas', clap(.06)), ('Hi-hat', hat(205, .02, .12)), ('Hi-hat abierto', hat(205, .16, .12)), ('Aro', rim()), ('Chasquido', snap()), ('Conga', skin(368)), ('Campana', bell(541, 803)), ('Bajo Do', sub(DO)), ('Bajo Sol', sub(SOL)), ('Sirena', siren()), ('Platillo', cym(271, .5))],
    club=[('Bombo', kick(260, 49, .022, .17, .16, 2.1)), ('Bombo bajito', kick(150, 44, .03, .22, .02, 1.3)), ('Redoblante', snare(188, 286, .06, .1, .36)), ('Palmas', clap(.09)), ('Hi-hat', hat(318, .02, .4)), ('Hi-hat abierto', hat(318, .17, .4)), ('Aro', rim(1500)), ('Maraca', shaker()), ('Tom', tom(110)), ('Campana', bell(587, 845)), ('Bajo Do', pluck(DO)), ('Bajo Sol', pluck(SOL)), ('Subida', rise()), ('Platillo', cym(300, .55))],
    setentera=[('Bombo', kick(120, 62, .02, .09, .12, 1.5)), ('Bombo de cajita', kick(92, 68, .02, .06, 0, 1.2)), ('Redoblante seco', snare(205, 340, .045, .045, .3, 7000, 700, 1.3)), ('Palmas', clap(.035, 1500)), ('Hi-hat', hat(420, .017, .8, 8200)), ('Hi-hat abierto', hat(420, .1, .8, 7800)), ('Aro', rim(1850)), ('Maraca', shaker(.03)), ('Conga', skin(255, .13)), ('Campana', bell(620, 890, .09)), ('Bajo Do', finger(DO)), ('Bajo Sol', finger(SOL)), ('Láser disco', pew(1900, 150, .09)), ('Güiro', guiro())],
    ochenta=[('Bombo', kick(190, 58, .018, .15, .22, 1.8)), ('Bombo sala', gated(kick(160, 52, .02, .16, .2, 1.8), .24, .16)), ('Redoblante sala', gated(snare(192, 300, .07, .07, .4), .3, .34)), ('Palmas', gated(clap(.05), .22, .12)), ('Hi-hat', hat(360, .024, .3)), ('Hi-hat abierto', hat(360, .19, .3)), ('Aro', rim(1600)), ('Pandereta', hat(520, .05, .7, 8800)), ('Tom de sinte', pew(330, 82, .11, .7, .22)), ('Campana', bell(540, 800)), ('Bajo Do', pluck(DO, .5, .13, 2600)), ('Bajo Sol', pluck(SOL, .5, .13, 2600)), ('Tom alto', pew(620, 160, .09, .6, .18)), ('Golpe de orquesta', stab((130.8, 155.6, 196, 261.6, 311.1)))],
    lofi=[(n, dusty(x)) for n, x in (('Bombo', kick(120, 56, .02, .15, .1, 1.6)), ('Bombo suave', kick(95, 50, .02, .13, .02, 1.2)), ('Redoblante', snare(178, 290, .07, .09, .4, 6500, 500)), ('Palmas', clap(.06, 1000)), ('Hi-hat', hat(300, .026, .6, 5200)), ('Hi-hat abierto', hat(300, .13, .6, 5000)), ('Aro', rim(1350)), ('Chasquido', snap()), ('Conga', skin(230, .12)), ('Maraca', shaker(.05)), ('Bajo Do', finger(DO, .8, .3)), ('Bajo Sol', finger(SOL, .8, .3)), ('Vinilo', vinyl()), ('Acorde', epiano((130.8, 155.6, 196, 233.1, 293.7))))],
    dura=[('Bombo roto', kick(320, 52, .03, .3, .2, 7)), ('Bombo corto', kick(280, 56, .02, .11, .25, 5)), ('Redoblante', snare(210, 330, .06, .12, .5, 11000, 700, 3)), ('Palmas', warm(clap(.08) * 2, 2)), ('Hi-hat', hat(340, .018, .5)), ('Hi-hat abierto', hat(340, .15, .5)), ('Aro', warm(rim(1900), 3)), ('Lata', bell(733, 1180, .05)), ('Tom', warm(tom(96) * 1.5, 3)), ('Campana', bell(541, 803)), ('Bajo Do', reese(DO)), ('Bajo Sol', reese(SOL)), ('Alarma', lp(np.sign(np.sin(2 * np.pi * np.where((T(1.2) * 6).astype(int) % 2, 880, 660) * T(1.2))), 4000) * env(1.2, .8, .004)), ('Explosión', boom())],
    latina=[(n, tape(*a)) for n, a in (('Cajón grave', ('cajon', 'cajonGrave')), ('Tambora', ('latina', 'tambora')), ('Timbal', ('latina', 'timbal')), ('Palmas', ('percusion', 'clap')), ('Maraca', ('percusion', 'shaker')), ('Güiro', ('percusion', 'guiro')), ('Claves', ('percusion', 'claves')), ('Guacharaca', ('latina', 'guacharaca')), ('Conga', ('percusion', 'conga', 1)), ('Campana', ('percusion', 'cowbell')), ('Conga quemada', ('latina', 'congaQuemado')), ('Tumba', ('percusion', 'tumba', 1.2)), ('Bongó', ('percusion', 'bongo')), ('Bongó hembra', ('latina', 'bongoBajo')))],
    africa=[('Dundún grave', hide(68, .42, 1.3, .3, .5, .05)), ('Dundún', hide(112, .24, .9, .35, .2, .08)), ('Djembé palmada', hide(410, .055, .4, 1.1, 0, 1.5)), ('Palmas', tape('percusion', 'clap')), ('Shékere', beads(.03, .16)), ('Shékere largo', beads(.11, .5, 3)), ('Palo', wood(980)), ('Caxixí', shaker(.035)), ('Djembé abierto', hide(312, .15, .7, .55, 0, .25)), ('Agogó', agogo(870)), ('Djembé grave', hide(98, .2, .8, .22, .9, .05)), ('Tambor que habla', talk()), ('Kalimba Do', kalimba(523.25)), ('Balafón Do', balafon(261.63))])

if __name__ == '__main__':
    out = {}
    for box, l in BOX.items():
        assert len(l) == 14, box; slots = [*range(12), 14, 15]; assert all(np.isfinite(x).all() and np.abs(x).max() > .01 for _, x in l)
        rows = save('caja-' + box, {str(k): ([[norm(x)]], len(x) / SR) for k, (_, x) in zip(slots, l)}, '112k', 1); out[box] = {k: [n, *rows[str(k)][0][0]] for k, (n, _) in zip(slots, l)}
    json.dump(out, open(os.path.join(JS, 'cajas.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
