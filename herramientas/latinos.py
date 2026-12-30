# Prepara la percusión latina (js/baterias/latina.mp3) y los vientos (js/guitarras/) a partir de grabaciones de dominio público (CC0).
# Uso: python3 herramientas/latinos.py <VCSL> <VSCO-2-CE> <button-accordion-hn> [percusion|vientos|acordeon|tres|contrabajo|solistas]     Agrega lo suyo a los dos mapa.js; lo demás no se toca.
# No hay grabaciones libres de gaitas, flauta de millo ni guacharaca: las gaitas salen de flautas de pico, el millo de un saxelo y la
# guacharaca se fabrica raya por raya. Cuando haya grabaciones propias, se cambian aquí y el resto de la aplicación queda igual.
import glob, json, os, re, subprocess, sys
import numpy as np

V, W, HOHNER = sys.argv[1:4]
WHAT = sys.argv[4] if len(sys.argv) > 4 else ''
JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js')
SR, P, I, A = 44100, V + '/Membranophones/Struck Membranophones/', V + '/Idiophones/Struck Idiophones/', V + '/Aerophones/'
rng = np.random.default_rng(7)


def read(path, k=.05):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); x = x[max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * k)) - 66):]
    x[:66] *= np.linspace(0, 1, 66); return x / np.abs(x).max()


def spec(x, curve):
    n = 1 << int(np.ceil(np.log2(len(x) + 2048))); return np.fft.irfft(np.fft.rfft(x, n) * curve(np.maximum(1, np.fft.rfftfreq(n, 1 / SR))), n)[:len(x)]


def eq(x, *b): return spec(x, lambda f: 10 ** (sum(g * np.exp(-(np.log2(f / h) / w) ** 2) for h, g, w in b) / 20))
def hp(x, h): return spec(x, lambda f: f ** 2 / np.sqrt(f ** 4 + h ** 4))
def lp(x, h): return spec(x, lambda f: 1 / np.sqrt(1 + (f / h) ** 4))
def dec(x, t): return x * np.exp(-np.arange(len(x)) / SR / t)
def speed(x, r): return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def mp3(name, x, rate): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', os.path.join(JS, name)], input=x.astype(np.float32).tobytes(), check=True); print(name, os.path.getsize(os.path.join(JS, name)) // 1024, 'KB', flush=True)


def table(path, more):
    path = os.path.join(JS, path); s = open(path).read(); m = re.search(r'= (\{.*\});', s); t = json.loads(m[1]); t.update(more)
    open(path, 'w').write(s[:m.start()] + '= ' + json.dumps(t, separators=(',', ':')) + s[m.end() - 1:])


def loud(x):
    w = min(len(x), int(.06 * SR)); c = np.concatenate([[0], np.cumsum(x ** 2)]); return float(np.sqrt((c[w:] - c[:-w]).max() / w))


def scrape(length, lines, seed):
    """Guacharaca: el trinche pasa por la caña rayada; cada raya es un chasquido corto."""
    r = np.random.default_rng(seed); y = np.zeros(int((length + .05) * SR))
    for k in range(lines):
        i = max(0, int((length * (k / lines) ** .9 + r.normal(0, .0004)) * SR)); c = r.normal(size=420) * np.exp(-np.arange(420) / 60) * (.5 + .5 * np.sin(np.pi * (k + 1) / (lines + 1))) * (1 + r.normal(0, .2)); y[i:i + 420] += c[:len(y) - i]
    return eq(hp(lp(y, 9500), 1700), (3600, 8, .45), (6200, 5, .4), (2100, 3, .3))


def percusion():
    get = lambda pat, r=1, fx=None: [(fx or (lambda q: q))(speed(read(p), r)) for p in sorted(glob.glob(pat, recursive=True))]
    C, S = P + 'Conga/', P + 'Snare Drum, Rope Tension/**/RopeSnare_low_ns_Main_vl3*'
    lanes = dict(
        congaQuemado=(get(C + 'Quinto_HitN_v3*', 1.35, lambda x: dec(eq(hp(x, 500), (2600, 9, .8)), .035)), .25), congaTapada=(get(C + 'Conga_HitFM_v[12]*', 1.1, lambda x: dec(x, .06)), .3),
        bongoBajo=(get(P + 'Bongos/BongoL_Hit1_v3*', 1.05), .4), bongoTapado=(get(P + 'Bongos/BongoH_HitMuted1_v2*', 1.08), .25),
        timbal=(get(S, 2.05, lambda x: dec(eq(x, (1300, 5, 1)), .2)), .6), timbalBajo=(get(S, 1.55, lambda x: dec(eq(x, (900, 4, 1)), .22)), .7),
        cascara=(get(I + 'Cowbells/Cowbell2_Muted_v3*', 1.25, lambda x: dec(hp(x, 1500), .03)) + get(I + 'Cowbells/Cowbell2_Muted_v2*', 1.25, lambda x: dec(hp(x, 1500), .03)), .15), campana=(get(I + 'Cowbells/Cowbell1_Hit_v[34]*', .92), .5),
        llamador=(get(C + 'Quinto_HitN_v3*', 1.62, lambda x: dec(eq(x, (700, 3, 1)), .09)), .35), alegre=(get(C + 'Quinto_HitN_v3*', 1.12), .5), alegreQuemado=(get(C + 'Quinto_HitN_v3*', 1.5, lambda x: dec(eq(hp(x, 550), (2700, 9, .8)), .035)), .25), alegreBajo=(get(C + 'Quinto_HitFM1_v2*', 1.15, lambda x: dec(x, .12)), .4),
        tambora=(get(P + 'Bass Drum 1/BDrumNew_hit_v5*', 1, lambda x: dec(eq(x, (75, 3, .7), (400, 3, 1)), .3)), .8), tamboraPalo=(get(I + 'Woodblock/wood_click_f_rr*', .62, lambda x: dec(eq(x, (2500, -4, 1)), .05)), .2),
        guacharaca=([scrape(.105, 17, i) for i in range(4)], .16), guacharacaCorta=([scrape(.05, 9, 9 + i) for i in range(4)], .1),
        maracon=(get(I + 'Shaker, Large/LShaker_Hit*', .95, lambda x: dec(x, .07)), .25))
    out, t, rows = [], 0, {}
    for lane, (items, dur) in lanes.items():
        assert len(items) > 1, lane; rows[lane] = [[]]
        for x in items:
            n = min(len(x), int(dur * SR)); y = x[:n].copy(); f = int(dur * .4 * SR); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; y *= .88 / np.abs(y).max()
            out += [np.zeros(int(.1 * SR)), y]; rows[lane][0].append([round(t + .1, 4), round(n / SR, 3), round(.2 / loud(y), 3)]); t += (int(.1 * SR) + n) / SR
    mp3('baterias/latina.mp3', np.concatenate(out), '112k'); table('baterias/mapa.js', dict(latina=rows))


def hear(x):
    """La nota que de verdad suena: hay bibliotecas que cuentan las octavas distinto."""
    y = np.pad(x, (0, max(0, 26000 - len(x))))[8000:24384]; y = y - y.mean(); w = np.hanning(len(y)); ac, aw = (np.fft.irfft(np.abs(np.fft.rfft(q, 65536)) ** 2)[:1300] for q in (y * w, w)); ac = ac / ac[0] / (aw / aw[0])
    lo = max(16, int(np.argmax(ac < 0))); top = ac[lo:1250].max(); i = next(i for i in range(lo + 1, 1250) if ac[i] > ac[i - 1] and ac[i] >= ac[i + 1] and ac[i] > .9 * top); a, b, c = ac[i - 1:i + 2]
    return 69 + 12 * np.log2(SR / (i + .5 * (a - c) / (a - 2 * b + c)) / 440)


def air(x):
    """Gaita: cabeza de cera y carbón con pluma de pato. Más aire y más áspera que una flauta de pico."""
    e = np.sqrt(np.convolve(x ** 2, np.ones(900) / 900, 'same')); br = eq(hp(lp(rng.normal(size=len(x)), 7500), 900), (2600, 8, .7)); y = x + .55 * x * np.abs(x)
    y = eq(y - y.mean(), (1800, 5, .8), (3300, 6, .8), (500, -2, 1)); return y / np.abs(y).max() + e * br / br.std() * .2


def bank(name, layers):
    """layers: por fuerza (suave, media, fuerte), [(grabaciones, nota más baja, más alta, duración, arreglo)]; None: esa fuerza no existe."""
    rows = []
    for n, sets in enumerate(layers):
        if not sets: rows.append(None); continue
        out, t, row, seen = [], 0, [], {}
        for pats, lo, hi, dur, fx in sets:
            for p in [f for pat in pats for f in sorted(glob.glob(pat))]:
                x = read(p); q = hear(x); k = int(round(q))
                if lo <= k <= hi and k not in seen: seen[k] = ((fx or (lambda z: z))(x), q, dur)
        for k in sorted(seen):
            x, q, dur = seen[k]; m = min(len(x), int(dur * SR)); y = x[:m].copy(); f = int(.12 * SR); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
            body = y[int(.05 * SR):int(.6 * SR)]; y *= .13 / np.sqrt((body ** 2).mean()); top = np.abs(y).max(); y *= min(1, .92 / top)
            out += [np.zeros(int(.12 * SR)), y]; row.append([k, round(t + .12, 3), round(m / SR, 3), round((q - k) * 100, 1), round(max(1, top / .92), 3)]); t += (int(.12 * SR) + m) / SR
        mp3(f'guitarras/{name}-{n + 1}.mp3', np.concatenate(out), '96k'); rows.append(row); print('  ', [r[0] for r in row], 'desafinación máx', max(abs(r[3]) for r in row))
    return rows


def vientos():
    B, R = W + '/Brass/', A + 'Edge-blown Aerophones/Baroque '
    table('guitarras/mapa.js', dict(
        sordina=bank('sordina', [[([B + 'Trumpet/harmonM-sus/*v3*'], 50, 90, 3.6, lambda x: eq(hp(x, 220), (1700, 3, .7), (8000, -5, 1)))]]),
        trombones=bank('trombones', [None, [([B + 'Tenor Trombone/sus/*v3*'], 45, 65, 2.4, None), ([B + 'Trumpet/susvib/*v2*'], 66, 84, 2.4, None)], [([B + 'Tenor Trombone/stac/*v4*'], 45, 65, 1.1, None), ([B + 'Trumpet/stac/*v3*'], 66, 84, 1.1, None)]]),
        gaita=bank('gaita', [[([R + 'Alto Recorder/Sustain/*'], 65, 88, 2.4, air)]]), gaitaMacho=bank('gaitaMacho', [[([R + 'Tenor Recorder/Sustain/*'], 60, 80, 1.8, air)]]),
        millo=bank('millo', [[([A + 'Reed Aerophones/Saxello/Non-Vibrato/*vl3*'], 62, 88, 2.4, lambda x: eq(hp(np.tanh(2.2 * x), 650), (1500, 7, .5), (2900, 9, .5), (6000, -5, 1)))]])))


def write(name, notes, rate='96k'):
    """notes: [(nota, afinación medida, sonido)], una sola fuerza."""
    out, t, row = [], 0, []
    for k, q, y in notes:
        y = y.copy(); f = int(.12 * SR); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; body = y[int(.01 * SR):int(.4 * SR)]; y *= .13 / np.sqrt((body ** 2).mean()); top = np.abs(y).max(); y *= min(1, .92 / top)
        out += [np.zeros(int(.12 * SR)), y]; row.append([k, round(t + .12, 3), round(len(y) / SR, 3), round((q - k) * 100, 1), round(max(1, top / .92), 3)]); t += (int(.12 * SR) + len(y)) / SR
    mp3(f'guitarras/{name}-1.mp3', np.concatenate(out), rate); print('  ', [r[0] for r in row], 'desafinación máx', max(abs(r[3]) for r in row)); table('guitarras/mapa.js', {name: [row]})


def acordeon():
    """Hohner diatónico de botones, dos lengüetas por nota. El fuelle no se acaba: la parte estable se repite donde lo marca su autor."""
    sfz, notes = open(glob.glob(HOHNER + '/*.sfz')[0]).read(), []
    for f, a, b in re.findall(r'sample=(.+?\.flac).*?loop_start=(\d+) loop_end=(\d+)', sfz, re.S):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HOHNER, os.path.basename(f)), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout; x = np.frombuffer(raw, np.float32).astype(float); a, b = int(a), int(b) + 1
        while len(x) < b: b = len(x)
        y = np.concatenate([x[:b]] + [x[a:b]] * int(np.ceil(4 * SR / (b - a)))); i = max(0, int(np.argmax(np.abs(y) > np.abs(y).max() * .05)) - 66); y = y[i:i + int(3.2 * SR)]; q = hear(y)
        # Los pitos: nasales, brillantes y con el golpe del fuelle al abrir.
        y = norm(y); y = eq(hp(np.tanh(1.5 * y), 190), (1500, 3, .5), (2900, 7, .6), (5200, 7, .6), (420, -3, .8)); y *= 1 + .55 * np.exp(-np.arange(len(y)) / SR / .035); notes.append((int(round(q)), q, y))
    write('acordeon', sorted(notes, key=lambda n: n[0]))


def tres():
    """Tres cubano: tres órdenes dobles de acero, tocados con uña. Cada orden son dos cuerdas casi iguales; la grave lleva su octava."""
    m = json.loads(re.search(r'= (\{.*\});', open(os.path.join(JS, 'guitarras/mapa.js')).read())[1])['acero'][2]; raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(JS, 'guitarras/acero-3.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; tape = np.frombuffer(raw, np.float32).astype(float)
    def string(k, cents):
        n = min(m, key=lambda r: abs(r[0] - k)); x = tape[int((n[1] - .01) * SR):int((n[1] + n[2]) * SR)]; x = x[max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * .08)) - 60):]; return norm(speed(x, 2 ** ((k - n[0] + (cents - n[3]) / 100) / 12))[:int(2.2 * SR)])
    notes = []
    for k in range(52, 86, 3):
        a, b = string(k, -4), string(k + 12 if k < 60 else k, 5) * (.6 if k < 60 else .9); y = np.zeros(int(2.2 * SR)); y[:len(a)] += a; d = int(.007 * SR); y[d:d + len(b)] += b[:len(y) - d]
        notes.append((k, float(k), dec(eq(hp(y, 160), (2600, 6, .9), (5200, 4, .8), (260, -3, .8)), .9)))
    write('tres', notes)


def contrabajo():
    """Pulsado con los dedos. Se prefiere la toma fuerte; la biblioteca cuenta las octavas una más abajo."""
    notes, seen = [], {}
    for p in sorted(glob.glob(W + '/Strings/Solo Contrabass/Pizz/*_rr1.wav')):
        n, o, v = re.search(r'Pizz_([A-G]#?)(\d)_v(\d)', p).groups(); k = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].index(n) + 12 * (int(o) + 2)
        if k not in seen or v > seen[k][0]: seen[k] = (v, p)
    for k, (_, p) in sorted(seen.items()):
        x = read(p); y = x[int(.2 * SR):int(.7 * SR)]; F = np.abs(np.fft.rfft(y * np.hanning(len(y)), 2 ** 19)); f = np.arange(len(F)) * SR / 2 ** 19; f0 = 440 * 2 ** ((k - 69) / 12)
        # La fundamental baila mientras la cuerda se asienta: la afinación es la del medio entre el segundo, el tercero y el cuarto armónico.
        peak = [(lambda i: 12 * np.log2(f[i] / f0 / h))(int(np.argmax(F * ((f > f0 * h * .97) & (f < f0 * h * 1.03))))) for h in (2, 3, 4)]; q = k + float(np.median(peak)); notes.append((k, q, eq(hp(x, 34), (110, 2, .9), (900, 3, .8), (2600, 3, .8))[:int(3.2 * SR)]))
    write('contrabajo', notes)


def solistas():
    """Los que van al frente: trompeta de jazz abierta y con sordina (Harmon y recta), saxo tenor, violín, chelos, cuerdas y guitarra lead."""
    T, X, S = W + '/Brass/Trumpet/', A + 'Reed Aerophones/Tenor Saxophone/', W + '/Strings/'
    names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
    def make(name, layers, sec, fx=None, k=.06, rate='96k', fade=.012):
        if len(sys.argv) > 5 and name not in sys.argv[5:]: return
        rows = []
        for n, pats in enumerate(layers):
            if not pats: rows.append(None); continue
            got, out, t, row = {}, [], 0, []
            for pat, plus, lo, hi in pats:
                for p in sorted(glob.glob(pat)):
                    m = re.search(r'_([A-G]#?)(\d)[_.]', os.path.basename(p)); note = names.index(m[1]) + 12 * (int(m[2]) + plus)
                    if not lo <= note <= hi or note in got: continue
                    x = read(p, k)[:int((sec + 1.6) * SR)]; f0 = 440 * 2 ** ((note - 69) / 12); y = x[int(.25 * SR):int(1.75 * SR)]; F = np.abs(np.fft.rfft(y * np.hanning(len(y)), 2 ** 19)); f = np.arange(len(F)) * SR / 2 ** 19
                    # Con vibrato la nota va y viene: su afinación es el centro de energía de cada armónico, no el pico.
                    def center(h):
                        w = (F ** 2) * ((f > f0 * h * 2 ** (-.7 / 12)) & (f < f0 * h * 2 ** (.7 / 12))); return 12 * np.log2((f * w).sum() / w.sum() / f0 / h), w.sum()
                    c = [center(h) for h in (1, 2, 3)]; q = note + sum(a * b for a, b in c) / sum(b for _, b in c); got[note] = (fx(x, n) if fx else x, q)
            for note, (x, q) in sorted(got.items()):
                # Quien toca hincha la nota poco a poco. Aquí entra ya con cuerpo, para que la melodía no llegue tarde.
                e = np.sqrt(np.convolve(x ** 2, np.ones(882) / 882, 'same'))[:int(1.5 * SR)]; x = x[max(0, int(np.argmax(e > e.max() * .5)) - int(fade * .6 * SR)):].copy(); f = int(fade * SR)
                if fade > .02: w = int(.07 * SR); e = np.sqrt(np.convolve(np.pad(x, w, 'reflect') ** 2, np.ones(w) / w, 'same'))[w:-w]; x *= np.clip(.95 * np.median(e[:int(2.5 * SR)]) / np.maximum(e, 1e-9), 1, 3) ** np.clip((2.5 - np.arange(len(x)) / SR) / 1.5, 0, 1)
                x[:f] *= np.sin(np.linspace(0, np.pi / 2, f)) ** 2
                y = x[:int(sec * SR)].copy(); f = int(.18 * SR); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; body = y[int(.08 * SR):int(.9 * SR)]; y *= .13 / np.sqrt((body ** 2).mean()); top = np.abs(y).max(); y *= min(1, .92 / top)
                out += [np.zeros(int(.12 * SR)), y]; row.append([note, round(t + .12, 3), round(len(y) / SR, 3), round((q - note) * 100, 1), round(max(1, top / .92), 3)]); t += (int(.12 * SR) + len(y)) / SR
            mp3(f'guitarras/{name}-{n + 1}.mp3', np.concatenate(out), rate); rows.append(row); print('  ', [(r[0], r[3], r[2]) for r in row], flush=True)
        table('guitarras/mapa.js', {name: rows if len(rows) > 1 else [rows[0]]})
    # Abierta: cálida, sin el filo de banda sinfónica. La suave es casi susurrada.
    make('trompeta', [[(T + 'susvib/*_v1_*', 2, 50, 90)], [(T + 'susvib/*_v2_*', 2, 50, 90)], [(T + 'sus/*_v3_*', 2, 50, 90)]], 3.4, lambda x, n: eq(hp(x, 130), (520, 2, 1), (1300, 1.5, .7), (6500, [-4, -3, -1][n], 1)))
    make('sordina', [[(T + 'harmonM-sus/*_v1_*', 2, 50, 90)], [(T + 'harmonM-sus/*_v3_*', 2, 50, 90)], None], 3.6, lambda x, n: eq(hp(x, 220), (1700, 3, .7), (8000, -5, 1)))
    make('sordinaRecta', [[(T + 'straightM-sus/*_v1_*', 2, 50, 90)], [(T + 'straightM-sus/*_v3_*', 2, 50, 90)], None], 3.4, lambda x, n: eq(hp(x, 260), (1500, 3, .6), (2600, 1.5, .5), (7000, -4, 1)))
    make('saxo', [[(X + 'Non-Vibrato/*_vl2_*', 2, 44, 88)], [(X + 'Vibrato/*', 2, 44, 88)], [(X + 'Non-Vibrato/*_vl3_*', 2, 44, 88)]], 3.2, lambda x, n: eq(hp(x, 75), (420, 1.5, 1), (7000, -2, 1)))
    make('violin', [[(S + 'Solo Violin/Arco Vib/*_p.*', 1, 55, 98)], [(S + 'Solo Violin/Arco Vib/*_f.*', 1, 55, 98)], None], 3.4, lambda x, n: eq(hp(x, 170), (3200, -2, .8), (9000, -2, 1)), .16, fade=.03)
    make('chelo', [[(S + 'Cello Section/susvib/*_v1_*', 2, 34, 80)], [(S + 'Cello Section/susvib/*_v3_*', 2, 34, 80)], None], 4.8, lambda x, n: hp(x, 50), .16, fade=.035)
    make('cuerdas', [None, [(S + 'Cello Section/susvib/*_v1_*', 2, 34, 56), (S + 'Violin Section/susVib/*_v1*', 2, 57, 100)], [(S + 'Cello Section/susvib/*_v3_*', 2, 34, 56), (S + 'Violin Section/susVib/*_v2*', 2, 57, 100)]], 4.8, lambda x, n: hp(x, 55), .1, fade=.05)


def lead():
    """Guitarra lead: la eléctrica grabada por un amplificador a todo volumen, nota por nota, para que sostenga y no se embarre."""
    t = json.loads(re.search(r'= (\{.*\});', open(os.path.join(JS, 'guitarras/mapa.js')).read())[1])['electrica']; rows = []
    for n in range(3):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(JS, f'guitarras/electrica-{n + 1}.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; tape = np.frombuffer(raw, np.float32).astype(float); out, at, row, seen = [], 0, [], set()
        for k, s, d, c, _ in t[n]:
            if k in seen: continue
            seen.add(k); x = tape[int((s - .01) * SR):int((s + d) * SR)]; x = norm(x[max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * .06)) - 50):]); N = len(x)
            x = eq(hp(x, 170), (800, 5, .9)); x = norm(x); up = np.fft.irfft(np.pad(np.fft.rfft(x), (0, 2 * N)), N * 4) * 4; g = [7, 13, 22][n]
            up = np.tanh(g * up + .18) - np.tanh(.18); up = np.tanh(1.6 * up); y = np.fft.irfft(np.fft.rfft(up)[:N // 2 + 1], N) / 4
            y = eq(lp(lp(hp(y - y.mean(), 110), 5200), 6500), (1500, 3, .7), (2700, 4, .5), (420, -2, .8)); m = min(N, int(3.4 * SR)); y = y[:m]; f = int(.5 * SR); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
            y *= .13 / np.sqrt((y[int(.03 * SR):int(.8 * SR)] ** 2).mean()); top = np.abs(y).max(); y *= min(1, .92 / top); out += [np.zeros(int(.12 * SR)), y]; row.append([k, round(at + .12, 3), round(m / SR, 3), c, round(max(1, top / .92), 3)]); at += (int(.12 * SR) + m) / SR
        mp3(f'guitarras/lead-{n + 1}.mp3', np.concatenate(out), '96k'); rows.append(row)
    table('guitarras/mapa.js', {'lead': rows})


def norm(x): return x / np.abs(x).max()


if WHAT in ('', 'percusion'): percusion()
if WHAT in ('', 'vientos'): vientos()
if WHAT in ('', 'acordeon'): acordeon()
if WHAT in ('', 'tres'): tres()
if WHAT in ('', 'contrabajo'): contrabajo()
if WHAT in ('', 'solistas'): solistas()
if WHAT in ('', 'solistas', 'lead'): lead()
