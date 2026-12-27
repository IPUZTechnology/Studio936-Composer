# Prepara las baterías reales de js/baterias/ a partir de grabaciones libres (ver js/baterias/CREDITOS.md).
# Uso: python3 herramientas/baterias.py <virtuosity_drums> <body_percussion> <muldjordkit>
# Cada batería queda en un archivo con todos sus golpes en fila; mapa.js dice dónde está cada uno, por pieza, fuerza y toma.
import glob, json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

VIRT, BODY, ROCK = sys.argv[1:4]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'baterias')
SR, GAP = 44100, 0.1


def read(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)


def add(parts):
    n = max(len(p) for _, p in parts)
    y = np.zeros((n, 2))
    for g, p in parts: y[:len(p)] += g * p
    return y


def eq(x, bands):
    """bands: (hz, dB, ancho en octavas)."""
    n = len(x) + SR // 10
    f = np.maximum(1, np.fft.rfftfreq(n, 1 / SR))
    db = sum(d * np.exp(-(np.log2(f / hz) / w) ** 2) for hz, d, w in bands)
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * (10 ** (db / 20) * (f / 28) ** 2 / np.sqrt(1 + (f / 28) ** 4))[:, None], n, axis=0)[:len(x)]


def pitch(x, semis):
    r = 2 ** (semis / 12); k = np.arange(0, len(x) - 1, r)
    return np.stack([np.interp(k, np.arange(len(x)), x[:, c]) for c in (0, 1)], axis=1)


def onset(x, k=.06):
    m = np.abs(x).max(axis=1); return max(0, int(np.argmax(m > m.max() * k)) - int(.002 * SR))


def loud(x):
    """Lo fuerte que se siente un golpe: el mejor tramo de 60 ms."""
    e = (x ** 2).mean(axis=1); w = min(len(e), int(.06 * SR)); c = np.concatenate([[0], np.cumsum(e)])
    return float(np.sqrt((c[w:] - c[:-w]).max() / w))


def pick(items, layers, takes):
    """De suave a fuerte: reparte los golpes grabados en capas y toma los más parecidos dentro de cada una."""
    items = sorted(items, key=loud); n = len(items); out = []
    for i in range(layers):
        mid = (n - 1) * (.95 if layers == 1 else .12 + .83 * i / (layers - 1)); a = int(round(min(max(0, mid - (takes - 1) / 2), n - takes)))
        out.append(items[a:a + takes])
    return out


MIX = dict(kick=dict(kickmic=1, oh=.35, mid=.2, room=.12), snare=dict(snaremic=.8, oh=.7, room=.2), hh=dict(oh=1, snaremic=.12), htom=dict(oh=1, mid=.5, room=.15), ltom=dict(oh=1, mid=.5, room=.15), crash=dict(oh=1, room=.25), ride=dict(oh=1, room=.1))


def virt(piece, art, bands=(), semis=0):
    names = sorted(os.path.basename(p)[3:] for p in glob.glob(f'{VIRT}/Samples/oh/{piece}/oh_{piece}_{art}_*'))
    mics = MIX[piece]
    with ThreadPoolExecutor(6) as ex:
        got = {m: list(ex.map(read, [f'{VIRT}/Samples/{m}/{piece}/{m}_{n}' for n in names])) for m in mics}
    ref = {m: max(np.abs(x).max() for x in got[m]) for m in mics}
    out = [add([(mics[m] / ref[m], got[m][i]) for m in mics]) for i in range(len(names))]
    return [trim(pitch(eq(x, bands), semis) if semis else eq(x, bands)) for x in out]


def perc(folder, pattern, bands=()):
    out = []
    for p in sorted(glob.glob(f'{VIRT}/Samples/perc/close/{folder}/*')):
        if not re.search(pattern, os.path.basename(p)): continue
        far = p.replace('/close/', '/mid/').replace('_Close', '_Mid')
        out.append(trim(eq(add([(1, read(p))] + ([(.5, read(far))] if os.path.exists(far) else [])), bands)))
    return out


def rock(folder, bands=()):
    with ThreadPoolExecutor(6) as ex: return [trim(eq(x, bands)) for x in ex.map(read, glob.glob(f'{ROCK}/samples/{folder}/*.flac'))]


def trim(x, k=.06): return x[onset(x, k):]


def build(name, pieces):
    out, table, t = [], {}, 0.0
    for lane, (items, layers, takes, dur) in pieces.items():
        assert len(items) >= takes, (lane, len(items))
        table[lane] = []
        for group in pick(items, layers, takes):
            row = []
            for x in group:
                n = min(len(x), int(dur * SR)); y = x[:n].copy(); f = int(min(.35, dur * .4) * SR); y[-f:] *= (np.cos(np.linspace(0, np.pi / 2, f)) ** 2)[:, None]
                y *= .88 / np.abs(y).max()
                out += [np.zeros((int(GAP * SR), 2)), y]
                row.append([round(t + GAP, 4), round(n / SR, 3), round(.2 / loud(y), 3)]); t += (int(GAP * SR) + n) / SR
            table[lane].append(row)
    path = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', '-map_metadata', '-1', path], input=np.concatenate(out).astype(np.float32).tobytes(), check=True)
    print(name, round(t), 's', os.path.getsize(path) // 1024, 'KB', {k: f'{len(v)}x{len(v[0])}' for k, v in table.items()}, flush=True)
    return table


KICK = [(62, 4, .5), (340, -5, .9), (3600, 5, .8)]
SNARE = [(200, 2, .5), (700, -2, .8), (5200, 3, 1)]
TOM = [(100, 2, .6), (450, -4, .8), (4200, 3, .9)]


def studio():
    return build('studio', dict(
        kick=(virt('kick', 'snon', KICK), 3, 2, .7), snare=(virt('snare', 'center', SNARE), 4, 2, .8),
        hatClosed=(virt('hh', 'closed'), 3, 3, .4), hatOpen=(virt('hh', 'open'), 3, 2, 1.3),
        tomHigh=(virt('htom', 'center', TOM), 3, 1, 1.2), tomMid=(virt('htom', 'center', TOM, -3), 3, 1, 1.4), tomLow=(virt('ltom', 'center', TOM), 3, 1, 1.6),
        crash=(virt('crash', 'crash'), 2, 2, 3.2), ride=(virt('ride', 'ride'), 3, 2, 1.8), aro=(virt('snare', 'crossstick'), 2, 2, .4)))


def grande():
    return build('rock', dict(
        kick=(rock('KdrumL', [(58, 3, .5), (380, -4, .9), (3800, 4, .8)]), 3, 2, .8), snare=(rock('Snare1', [(190, 2, .5), (5000, 2, 1)]), 4, 2, 1),
        hatClosed=(rock('HihatClosed'), 3, 3, .4), hatOpen=(rock('HihatOpen'), 3, 2, 1.4),
        tomHigh=(rock('Tom1', TOM), 3, 1, 1.4), tomMid=(rock('Tom3', TOM), 3, 1, 1.6), tomLow=(rock('Tom4', TOM), 3, 1, 2),
        crash=(rock('CrashL'), 2, 2, 3.6), ride=(rock('RideL'), 3, 2, 2)))


def percusion():
    claps = [trim(read(p)) for p in glob.glob(f'{BODY}/Samples/body/handclap_*.wav')]
    return build('percusion', dict(
        conga=(perc('conga', 'HitN'), 3, 3, .7), tumba=(perc('tumba', 'HitN'), 3, 2, .9), bongo=(perc('bongoh', 'Hit1'), 3, 2, .4),
        cowbell=(perc('cowbell', 'Normal'), 3, 2, .6), claves=(perc('claves', 'Hit'), 2, 2, .35), shaker=([trim(x, .35) for x in perc('shaker', 'Shake1D')], 1, 4, .3),
        guiro=(perc('guiro', 'Med'), 1, 3, .6), tambourine=(perc('tambourine', 'Shake'), 1, 3, .45), clap=(claps, 2, 4, .4)))


os.makedirs(OUT, exist_ok=True)
MAP = dict(studio=studio(), rock=grande(), percusion=percusion())
open(os.path.join(OUT, 'mapa.js'), 'w').write('// Hecho por herramientas/baterias.py. Batería > pieza > fuerza > tomas: [segundo donde empieza, duración, ajuste de nivel].\nwindow.Studio936BateriasMapa = ' + json.dumps(MAP, separators=(',', ':')) + ';\n')
