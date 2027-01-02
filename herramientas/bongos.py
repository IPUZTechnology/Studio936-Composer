# Arma los bongós: js/baterias/bongos.mp3 y su parte de mapa.js. Uso: FLUID=/ruta/FluidR3_GM.sf2 python3 herramientas/bongos.py (en Ubuntu, el paquete fluid-soundfont-gm).
# El cuerpo son golpes grabados: los del macho y la hembra que ya traen percusion.mp3 y latina.mp3 (CC0), y el ataque y el borde, de FluidR3 (MIT). Aquí se les da su fuerza:
# suave es la yema del dedo, duro es el golpe contra el aro. Cada pieza lleva varias fuerzas y tres tomas, para que un repique no suene a máquina.
import json, os, re, struct, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from maquinas import SR, JS, T, noise, env, warm, eq, hp, lp, save, rng
MAPA = os.path.join(JS, 'mapa.js'); M = json.loads(re.search(r'= (\{.*\});', open(MAPA).read())[1])

def golpe(archivo, pieza):
    """Los golpes grabados de una pieza, del más suave al más duro, desde donde de verdad empiezan."""
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(JS, archivo + '.mp3'), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).astype(float); out = []
    for capa in M[archivo][pieza]:
        for a, d, _ in capa: y = x[int((a - .02) * SR):int((a + d) * SR)]; i = int(np.argmax(np.abs(y) > .03 * np.abs(y).max())); y = y[max(0, i - 20):]; out.append(y / np.abs(y).max())
    return out
def fluid(nombre):
    b = open(os.environ['FLUID'], 'rb').read(); base = b.index(b'smpl') + 8; h = b.index(b'shdr') + 8
    for k in range(h, len(b) - 45, 46):
        if b[k:k + 20].split(b'\0')[0].decode('latin1') == nombre: s, e = struct.unpack('<2I', b[k + 20:k + 28]); y = np.frombuffer(b[base + 2 * s:base + 2 * e], '<i2') / 32768; i = int(np.argmax(np.abs(y) > .03)); y = y[max(0, i - 20):]; return y / np.abs(y).max()
    raise SystemExit('No está ' + nombre)
def tono(x, r): return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def cabe(x, d): y = np.zeros(int(d * SR)); m = min(len(x), len(y)); y[:m] = x[:m]; return y
def corta(x, t): return x * np.exp(-np.maximum(0, np.arange(len(x)) / SR - .004) / t)
def sala(x):
    """El aire de un cuarto pequeño: así no suena pegado al oído."""
    n = int(.16 * SR); r = rng.normal(size=n) * np.exp(-np.arange(n) / SR / .05); r[:int(.004 * SR)] = 0; r = lp(hp(r, 350), 6000); return x + np.convolve(x, r)[:len(x)] * .05 / np.sqrt((r ** 2).sum()) * 2

FUERZAS, TOMAS = (.3, .55, .8, 1.), 3
def capas(fn, fuerzas=FUERZAS): return [[sala(fn(v, i)) for i in range(TOMAS)] for v in fuerzas]
def piezas():
    macho, hembra, seco, alto, aro = golpe('percusion', 'bongo'), golpe('latina', 'bongoBajo'), golpe('latina', 'bongoTapado'), fluid('Low Bongo(L)'), fluid('Bongo Rim(L)')
    poco = lambda i: 1 + (i - 1) * .009  # cada toma, un pelo más alta o más baja: la mano no cae dos veces en el mismo punto
    dedo = lambda d, v, centro=3000: eq(hp(lp(noise(d), 3200 + 9500 * v), 900), (centro, 7, .7)) * env(d, .0035 + .0035 * v, .0003)  # la piel contra el cuero
    def abierto(v, i, d=.42):
        cuerpo = cabe(tono(macho[min(5, int(v * 5.9) // 2 * 2 + i % 2)], 1.1 * poco(i)), d); brillo = cabe(tono(alto, .84 * poco(i + .5)), d)
        return warm(eq(cuerpo, (330, -7, .28), (670, -8, .14), (1150, 3 + 3 * v, .7)) + brillo * (.3 + .55 * v) + dedo(d, v) * (.1 + .3 * v), .7 + .7 * v)
    def quemado(v, i, d=.3):  # la mano se ahueca y pega contra el aro: seco, alto y con chasquido
        return warm(cabe(tono(aro, .93 * poco(i)), d) + corta(cabe(tono(macho[4 + i % 2], 1.16 * poco(i)), d), .05) * .55 + dedo(d, 1, 3600) * (.5 + .55 * v), 1 + .9 * v)
    def tapado(v, i, d=.16):  # la yema se queda en el cuero: casi solo el «tic»
        return warm(corta(eq(cabe(tono(seco[i % 2], 1.12 * poco(i)), d), (330, -4, .4)), .03) + corta(cabe(tono(alto, .9 * poco(i)), d), .012) * .35 + dedo(d, .25 + .5 * v, 2400) * (.2 + .25 * v), .7 + .4 * v)
    def grave(v, i, d=.5):
        cuerpo = cabe(tono(hembra[i % 2], 1.03 * poco(i)), d); aire = cabe(tono(macho[2 + i % 2], .66 * poco(i)), d)
        return warm(eq(cuerpo, (900, 2 + 4 * v, .7)) + aire * .35 + cabe(tono(alto, .5 * poco(i)), d) * (.12 + .3 * v) + dedo(d, v * .8, 2300) * (.08 + .26 * v), .7 + .7 * v)
    def graveTapado(v, i, d=.18):
        return warm(corta(cabe(tono(hembra[i % 2], 1.1 * poco(i)), d), .03) + dedo(d, .2 + .5 * v, 1900) * (.18 + .22 * v), .8 + .4 * v)
    return dict(bongo=(capas(abierto), .42), bongoQuemado=(capas(quemado, (.5, .75, 1.)), .3), bongoTapado=(capas(tapado, (.35, .65, 1.)), .16), bongoBajo=(capas(grave), .5), bongoBajoTapado=(capas(graveTapado, (.4, .7, 1.)), .18))

if __name__ == '__main__':
    filas = save('bongos', piezas(), '128k'); s = open(MAPA).read(); m = re.search(r'= (\{.*\});', s); t = json.loads(m[1]); t['bongos'] = filas; open(MAPA, 'w').write(s[:m.start()] + '= ' + json.dumps(t, separators=(',', ':')) + s[m.end() - 1:])
