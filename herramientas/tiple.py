#!/usr/bin/env python3
# El tiple del estudio. No es un tiple grabado: cada nota es un orden armado con las cuerdas de acero que ya tenemos (js/guitarras/acero-*, dominio público).
# Uso: python3 herramientas/tiple.py     Escribe js/guitarras/tiple-*.mp3 (golpe), tipleSolo-*.mp3 (solista) y lo suyo en mapa.js; lo demás no se toca.
# Cada archivo trae dos clases de orden: con bordón (delgada, gruesa una octava abajo, delgada) y, sumando 100 a la nota, el primero, que son tres delgadas iguales.
import json, os, re, subprocess
import numpy as np
SR = 44100; JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'guitarras'); MAPA = os.path.join(JS, 'mapa.js')
TABLE = json.loads(re.search(r'GuitarrasMapa = (\{.*\});', open(MAPA).read())[1]); STEEL = TABLE['acero']
TAPE = [np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{JS}/acero-{i}.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float) for i in (1, 2, 3)]
UP = 3                    # se usa la cuerda grabada 3 semitonos más abajo y se sube: el tiro del tiple es más corto que el de la guitarra
VEL = (.38, .65, .92)     # suave, media y fuerte
N2 = 1 << 19; FF = np.maximum(np.fft.rfftfreq(N2, 1 / SR), 1); bell = lambda f, w: np.exp(-(np.log2(FF / f) / w) ** 2); shelf = lambda f: 1 / (1 + (f / FF) ** 2)
curve = lambda y, db: np.fft.irfft(np.fft.rfft(y, N2) * 10 ** (db / 20), N2)[:len(y)]
FINE = {}


def raw(k, cents, li):
    n = min(STEEL[li], key=lambda q: abs(q[0] - (k - UP))); x = TAPE[li][int((n[1] - .01) * SR):int((n[1] + n[2]) * SR)]; x = x[max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * .08)) - 60):]
    y = np.interp(np.arange(0, len(x) - 1, 2 ** ((k - n[0] + (cents - n[3]) / 100) / 12)), np.arange(len(x)), x); return y / np.sqrt(np.mean(y[:SR // 2] ** 2)) * .1


def string(k, cents, li):
    """Una cuerda, afinada de verdad: se mide cuánto se sale la grabación y se corrige. Así un orden no suena desafinado con el otro."""
    if (k, li) not in FINE:
        z = raw(k, 0, li)[int(.03 * SR):int(.6 * SR)]; h = 440 * 2 ** ((k - 69) / 12); S = np.abs(np.fft.rfft(z * np.hanning(len(z)), 1 << 19)); f = np.fft.rfftfreq(1 << 19, 1 / SR); w = (f > h * .97) & (f < h * 1.03); FINE[k, li] = 1200 * np.log2(f[w][S[w].argmax()] / h)
    return raw(k, cents - FINE[k, li], li)


def course(low, thin_only, li, p, seed):
    r = np.random.default_rng(seed); v = VEL[li]; n = int(p['dur'] * SR); y = np.zeros(n); u = np.zeros(n)
    trio = [(low, (1 + p['fina']) / 2, p['brillo'])] * 3 if thin_only else [(low + 12, p['fina'], p['brillo']), (low, p['bordon'], 0), (low + 12, p['fina'], p['brillo'])]
    for j, (k, g, db) in enumerate(trio):
        s = string(k, r.uniform(-1.6, 1.6), li)[:n]; s = curve(s, db * shelf(1600)) * g if db else s * g; i = int(j * p['entre'] * SR); s = s[:n - i]; y[i:i + len(s)] += s
    y *= np.exp(-np.arange(n) / SR / p['cae']); y = curve(y, p['eq'])
    for j in range(3): c = np.diff(r.normal(size=261)) * np.exp(-np.arange(260) / 45); i = int(j * p['entre'] * SR); u[i:i + 260] += c          # la uña que raspa las tres
    q = np.arange(int(.06 * SR)) / SR; u[:len(q)] += p['tapa'] * (np.sin(2 * np.pi * 205 * q) * np.exp(-q / .012) + .6 * np.sin(2 * np.pi * 118 * q) * np.exp(-q / .016))          # y el golpecito en la madera
    return y + u * p['una'] * v


def bank(name, layers, p):
    rows = []
    for li in range(3):
        if li not in layers: rows.append(None); continue
        out, t, row = [], 0, []
        for add, ks in ((0, range(48, 76, 3)), (100, range(62, 87, 3))):
            for k in ks:
                y = course(k, bool(add), li, p, k * 7 + add + li); f = int(.15 * SR); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; y *= .13 / np.sqrt((y[int(.01 * SR):int(.4 * SR)] ** 2).mean()); top = np.abs(y).max(); y *= min(1, .92 / top)
                out += [np.zeros(int(.12 * SR)), y]; row.append([k + add, round(t + .12, 3), round(len(y) / SR, 3), 0, round(max(1, top / .92), 3)]); t += (int(.12 * SR) + len(y)) / SR
        path = f'{JS}/{name}-{li + 1}.mp3'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', path], input=np.concatenate(out).astype(np.float32).tobytes(), check=True); rows.append(row); print(name, li + 1, os.path.getsize(path) // 1024, 'KB', len(row), 'notas')
    s = open(MAPA).read(); m = re.search(r'= (\{.*\});', s); t = json.loads(m[1]); t[name] = rows; open(MAPA, 'w').write(s[:m.start()] + '= ' + json.dumps(t, separators=(',', ':')) + s[m.end() - 1:])


# Los números salen de las muestras que aprobó el dueño: el golpe, de «Bambuco 2»; el solista, de la que midió más cerca de un tiple de verdad.
bank('tiple', (0, 1, 2), dict(dur=2.6, entre=.0024, fina=.85, bordon=1.1, brillo=2, cae=3, una=.3, tapa=2.2, eq=5 * bell(180, .5) + 4 * bell(760, .45) + 10 * bell(2300, .8)))
bank('tipleSolo', (1, 2), dict(dur=2.6, entre=.0022, fina=.62, bordon=1.15, brillo=0, cae=1.3, una=.08, tapa=2.2, eq=4 * bell(190, .62) - 2 * bell(820, .75) - 8 * shelf(1500)))
