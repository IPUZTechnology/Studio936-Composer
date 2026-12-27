# Prepara las guitarras reales de js/guitarras/ a partir de grabaciones de dominio público (CC0).
# Uso: python3 herramientas/guitarras.py <meta-open-sound> <karoryfer.emilyguitar>
#      python3 herramientas/guitarras.py --ukelele <freepats/ukulele1>   (solo el ukelele; las guitarras no se tocan)
#      python3 herramientas/guitarras.py --base <meta-open-sound>          (solo el piano y el bajo)
# Cada guitarra queda en 3 archivos (suave, medio, fuerte) con todas las notas en fila, y mapa.js dice dónde está cada una.
import json, os, re, subprocess, sys
import numpy as np

UKE = sys.argv[2] if sys.argv[1] == '--ukelele' else None
BASE = sys.argv[2] if sys.argv[1] == '--base' else None
META, EMILY = (BASE, None) if UKE or BASE else sys.argv[1:3]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'guitarras')
SR = 44100
GAP = 0.12           # silencio antes de cada nota: absorbe el corrimiento que mete el MP3
PC = dict(c=0, db=1, d=2, eb=3, e=4, f=5, gb=6, g=7, ab=8, a=9, bb=10, b=11)


def read(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def filt(x, curve):
    """Filtro por espectro: curve(hz) devuelve la ganancia. No corre la nota en el tiempo de forma audible."""
    n = len(x) + SR // 4
    X = np.fft.rfft(x, n)
    return np.fft.irfft(X * curve(np.fft.rfftfreq(n, 1 / SR)), n)[:len(x)]


def level(x):
    """Volumen que se percibe: mitad ataque, mitad cuerpo."""
    r = lambda a, b: np.sqrt(np.mean(x[int(a * SR):int(b * SR)] ** 2) + 1e-12)
    return float(np.sqrt(r(0, .15) * r(.15, .85)) * .8)


def onset(x):
    pk = np.abs(x).max()
    i = int(np.argmax(np.abs(x) > pk * 0.08))
    return max(0, i - int(0.004 * SR))


def cents(x, midi):
    """Cuánto está desafinada la grabación, medido en la parte estable de la nota."""
    f0 = 440 * 2 ** ((midi - 69) / 12)
    y = x[int(.12 * SR):int(1.1 * SR)]
    if len(y) < SR // 3:
        y = x[int(.05 * SR):]
    y = y * np.hanning(len(y))
    N = 1 << 20
    S, best = np.abs(np.fft.rfft(y, N)), []
    for h in (1, 2, 3):
        lo, hi = int(f0 * h * 2 ** (-60 / 1200) * N / SR), int(f0 * h * 2 ** (60 / 1200) * N / SR) + 2
        k = lo + int(np.argmax(S[lo:hi]))
        best.append((S[k], 1200 * np.log2(k * SR / N / (f0 * h))))
    return sum(a * a * c for a, c in best) / sum(a * a for a, _ in best)


def amp(x):
    """Amplificador limpio con un poco de grano y su parlante: la eléctrica está grabada directa."""
    x = filt(x, lambda f: (f / 85) ** 2 / np.sqrt(1 + (f / 85) ** 4) * (1 + 0.5 * np.exp(-((f - 900) / 700) ** 2)))
    up = np.fft.irfft(np.pad(np.fft.rfft(x), (0, 3 * (len(x) // 2))), len(x) * 4 // 8 * 8) * 4
    up = np.tanh(1.9 * up / max(1e-9, REF)) / np.tanh(1.9) * REF
    n = len(up) // 4
    x = np.fft.irfft(np.fft.rfft(up)[:n // 2 + 1], n) / 4
    return filt(x, lambda f: (1 + 0.55 * np.exp(-((f - 2300) / 900) ** 2) + 0.35 * np.exp(-((f - 130) / 70) ** 2)) / np.sqrt(1 + (f / 4600) ** 8))


def meta(folder, layers):
    """La cuerda que usaría un guitarrista para cada nota: la del mapa que publica Meta."""
    base, table = os.path.join(META, 'systems/instruments', folder), {}
    sfz = [f for f in os.listdir(base) if f.endswith('.sfz')][0]
    for block in open(os.path.join(base, sfz)).read().split('<master>')[1:2]:
        for key, name in re.findall(r'key=(\d+) sample=(\S+)', block):
            for i, l in enumerate(layers):
                if l in name:
                    table[(int(key), i)] = os.path.join(base, 'ogg', name)
    return table


def sustain(x):
    """Cuánto se sostiene la nota después del ataque, en dB."""
    r = lambda a, b: np.sqrt(np.mean(x[int(a * SR):int(b * SR)] ** 2) + 1e-12)
    return 20 * np.log10(r(.35, 1.1) / r(0, .25))


def choose(folder, tag, main):
    """Una grabación cada dos semitonos. Toda guitarra tiene notas que se apagan antes: ahí se usa otra cuerda o la nota vecina."""
    base = os.path.join(META, 'systems/instruments', folder, 'ogg')
    names = dict(C=0, Cs=1, D=2, Ds=3, E=4, F=5, Fs=6, G=7, Gs=8, A=9, As=10, B=11)
    alls = {}
    for f in sorted(os.listdir(base)):
        m = re.match(r'\w+?_String(\w+?)_' + tag + r'_([A-G]s?)(\d)_01\.ogg$', f)
        if m:
            x = read(os.path.join(base, f)); x = x - x.mean(); x = x[onset(x):]
            k = names[m[2]] + 12 * (int(m[3]) + 1)
            alls.setdefault(k, []).append((os.path.join(base, f), sustain(x), abs(cents(x, k))))
    lo, hi = min(alls), max(alls)
    typical = {k: np.median([max(q[1] for q in alls[j]) for j in alls if abs(j - k) <= 6]) for k in alls}
    out = []
    for k in list(range(lo, hi + 1, 2)) + ([hi] if (hi - lo) % 2 else []):
        cand = []
        for j in (k, k + 1, k - 1):
            for path, sus, off in alls.get(j, []):
                cost = max(0, typical[k] - sus) + .35 * max(0, sus - typical[k]) + (1.5 if j != k else 0) + (0 if path == main.get(j) else 1.5) + off / 12
                cand.append((cost, j, path))
        _, j, path = min(cand)
        if (j, path) not in out: out.append((j, path))
    return sorted(out)


def slot(midi):
    return float(np.interp(midi, [38, 60, 86], [4.6, 3.6, 2.2]))


def build(name, layers, process=None, short=1.0, even=1.0, length=None, tuned=True):
    info = []
    for li, notes in enumerate(layers):
        out, rows, t = [], [], 0.0
        loaded = []
        for midi, path in notes:
            x = read(path)
            x = x - x.mean()
            x = x[onset(x):]
            loaded.append([midi, x, level(x)])
        global REF
        REF = float(np.median([np.abs(x).max() for _, x, _ in loaded])) if process else 1
        if process:
            REF *= [2.2, 1.35, .9][li]
            for q in loaded:
                q[1] = process(q[1]); q[2] = level(q[1])
        mid = float(np.median([q[2] for q in loaded]))
        for midi, x, rms in loaded:
            c = cents(x, midi) if tuned else 0
            n = int((length or slot)(midi) * short * SR)
            y = np.zeros(n); y[:min(n, len(x))] = x[:n]
            end = min(n, len(x)); f = int(.5 * SR); y[end - f:end] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
            goal = 0.11 * (rms / mid) ** (1 - even)
            y *= goal / rms                       # todas las notas al mismo nivel; la fuerza la pone quien toca
            pk = np.abs(y).max()
            if pk > .94: y *= .94 / pk
            out += [np.zeros(int(GAP * SR)), y]
            rows.append([midi, round(t + GAP, 3), round(n / SR, 3), round(float(c), 1), round(goal / max(1e-9, level(y)), 3)])
            t += (int(GAP * SR) + n) / SR
        data = np.concatenate(out).astype(np.float32)
        path = os.path.join(OUT, f'{name}-{li + 1}.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', path], input=data.tobytes(), check=True)
        info.append(rows)
        print(name, li + 1, len(rows), 'notas', round(t), 's', os.path.getsize(path) // 1024, 'KB', 'desafinación máx', max(abs(r[3]) for r in rows))
    return info


os.makedirs(OUT, exist_ok=True)
MAPFILE = os.path.join(OUT, 'mapa.js')
MAP = json.loads(re.search(r'= (\{.*\});', open(MAPFILE).read())[1]) if os.path.exists(MAPFILE) else {}
if UKE:
    # Una sola fuerza grabada: al tocar suave, el reproductor le quita brillo.
    keys = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
    notes = [(keys[m[1]] + len(m[2]) + 12 * (int(m[3]) + 1), os.path.join(UKE, 'samples', f)) for f in os.listdir(os.path.join(UKE, 'samples')) for m in [re.match(r'([A-G])(#?)(\d)\.flac$', f)] if m]
    MAP['ukelele'] = build('ukelele', [sorted(notes)], None, .8)
elif BASE:
    NAMES = dict(C=0, Cs=1, D=2, Ds=3, E=4, F=5, Fs=6, G=7, Gs=8, A=9, As=10, B=11)
    key = lambda f: (lambda m: NAMES[m[1]] + 12 * (int(m[2]) + 1))(re.search(r'_([A-G]s?)(\d)_01\.ogg$', f))
    # Piano: una nota cada tono y medio, tres fuerzas. Se respeta parte del balance natural entre graves y agudos, y su afinación.
    P = os.path.join(META, 'systems/instruments/meta-piano/ogg')
    MAP['piano'] = build('piano', [sorted((key(f), os.path.join(P, f)) for f in os.listdir(P) if v in f and 24 <= key(f) <= 99 and key(f) % 3 == 0) for v in ('Vel02', 'Vel03', 'Vel04')], None, 1, .6, lambda m: float(np.interp(m, [24, 48, 72, 99], [6.5, 5.6, 3.8, 1.6])), False)
    # Bajo tocado con los dedos: cada nota en la cuerda que usaría un bajista.
    B = os.path.join(META, 'systems/instruments/meta-electric-bass')
    block = open(os.path.join(B, 'meta-electric-bass.sfz')).read().split('<master>')[1]
    MAP['bajo'] = build('bajo', [sorted((int(k), os.path.join(B, 'ogg', f)) for k, f in re.findall(r'key=(\d+) sample=(\S+)', block) if '_Finger_' in f)], None, 1, .8, lambda m: 3.6 if m < 43 else 3.0)
else:
    for name, folder, layers in (('acero', 'meta-steel-guitar', ('Vel01', 'Vel02', 'Vel03')), ('espanola', 'meta-nylon-guitar', ('Vel01Finger', 'Vel02Pick', 'Vel03Pick'))):
        t = meta(folder, layers)
        MAP[name] = build(name, [choose(folder, l, {k: v for (k, i), v in t.items() if i == n}) for n, l in enumerate(layers)])
    em = []
    for dyn in ('p', 'mf', 'f'):
        rows = []
        for f in sorted(os.listdir(EMILY + '/notes')):
            m = re.match(r'([a-g]b?)(\d)_(\w+)_rr([12])\.wav$', f)
            if m and m[3] == dyn:
                rows.append((PC[m[1]] + 12 * (int(m[2]) + 1), os.path.join(EMILY, 'notes', f)))
        em.append(sorted(rows))
    MAP['electrica'] = build('electrica', em, amp, .85)
with open(os.path.join(OUT, 'mapa.js'), 'w') as f:
    f.write('// Hecho por herramientas/guitarras.py. Por guitarra y fuerza: [nota MIDI, segundo donde empieza, duración, desafinación en centésimas, ajuste de nivel].\nwindow.Studio936GuitarrasMapa = ' + json.dumps(MAP, separators=(',', ':')) + ';\n')
