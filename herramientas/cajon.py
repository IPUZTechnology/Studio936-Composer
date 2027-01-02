# Rehace js/baterias/cajon.mp3 (cajón y palmas) y su parte del mapa, a partir de la primera versión que armó herramientas/maquinas.py con las grabaciones CC0 de VCSL.
# Uso: python3 herramientas/cajon.py     Lee esa primera versión de la historia de git, así que se puede correr las veces que sea y siempre da lo mismo.
# Qué arregla: el grave era casi todo de 80 Hz y en un iPad o un portátil no se oía; dos de los cuatro golpes suaves retumbaban y los otros no; las palmas eran un chasquido.
import json, os, re, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from maquinas import JS, SR, eq, hp, lp, save, warm
BASE = 'f7f44cf'; RAIZ = os.path.join(JS, '..', '..')
def old(f): return subprocess.run(['git', '-C', RAIZ, 'show', BASE + ':js/baterias/' + f], capture_output=True, check=True).stdout
def wood(x, k): # el grave: se levantan la madera y el golpe de la mano, que ya estaban grabados muy abajo, y el parlante chico oye los armónicos
    x = eq(x, (230, 9 + k, .9), (430, 8 + k, .7), (2600, 9 + k / 2, 1)); x /= np.abs(x).max(); return warm(x, 1.5)
def two(a, b, ms, far): # dos palmeros: nunca caen exactos, y el cuarto donde están se oye un poquito
    n = int(.26 * SR); y = np.zeros(n); y[:len(a)] += a[:n]; k = int(ms * SR / 1000); y[k:k + len(b)] += far * b[:n - k]
    r = np.random.default_rng(len(a) + k); t = np.arange(int(.2 * SR)) / SR; ir = r.normal(size=len(t)) * np.exp(-t / .035) * (t > .004); ir = lp(hp(ir, 500), 4500); ir /= np.sqrt((ir ** 2).sum())
    return y + .3 * np.convolve(y, ir)[:n]
def main():
    m = json.loads(re.search(r'= (\{.*\});', old('mapa.js').decode())[1])['cajon']
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], input=old('cajon.mp3'), capture_output=True, check=True).stdout, np.float32).astype(float)
    def cut(at, d):
        i = max(0, int((at - .03) * SR)); z = x[i:i + int((d + .09) * SR)]; k = max(0, int(np.argmax(np.abs(z) > .03)) - 30); y = z[k:k + int(d * SR)].copy(); y[:30] *= np.linspace(0, 1, 30); return y / np.abs(y).max()
    take = {id: [[cut(a, d) for a, d, _ in l] for l in ls] for id, ls in m.items()}
    soft = take['cajonSuave'][0]; soft = soft[:2] + [eq(hp(y, 300, 3), (700, 5, .8), (1800, 11, .9), (4500, 9, .9)) for y in soft[2:]] # los dos que retumbaban, parejos con los otros
    dry, dull = take['palmaSeca'][0], take['palmaSorda'][0]; pairs = [(0, 1, 9), (1, 2, 13), (2, 0, 7), (1, 0, 16), (0, 2, 11), (2, 1, 14)]
    dry = [eq(y, (1100, 6, .6)) for y in dry]; dull = [eq(y, (420, 6, .7)) for y in dull]
    lanes = dict(cajonGrave=([[wood(y, k) for y in l] for l, k in zip(take['cajonGrave'], (5, 5, 0))], .5),
        cajonAgudo=([[lp(y, 7000, 1) for y in take['cajonAgudo'][0]], take['cajonAgudo'][1], take['cajonAgudo'][2]], .32),
        cajonSuave=([[lp(y, 3200, 1) for y in soft], soft], .18),
        palmaSeca=([[two(dry[a], dry[b], k, .6) for a, b, k in pairs]], .26), palmaSorda=([[two(dull[a], dull[b], k + 2, .6) for a, b, k in pairs]], .26))
    more = save('cajon', lanes, '160k'); p = os.path.join(JS, 'mapa.js'); s = open(p).read(); q = re.search(r'= (\{.*\});', s); t = json.loads(q[1]); t['cajon'] = more; open(p, 'w').write(s[:q.start()] + '= ' + json.dumps(t, separators=(',', ':')) + s[q.end() - 1:])

if __name__ == '__main__': main()
