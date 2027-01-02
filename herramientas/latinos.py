# Prepara la percusión latina (js/baterias/latina.mp3) y los vientos (js/guitarras/) a partir de grabaciones de dominio público (CC0).
# Uso: python3 herramientas/latinos.py <VCSL> <VSCO-2-CE> <button-accordion-hn> [percusion|vientos|acordeon|tres|contrabajo|tuba|solistas]     Agrega lo suyo a los dos mapa.js; lo demás no se toca.
# No hay grabaciones libres de gaitas, flauta de millo ni guacharaca: las gaitas salen de flautas de pico, el millo de un saxelo y la
# guacharaca se arma con las rayas de un güiro. Cuando haya grabaciones propias, se cambian aquí y el resto de la aplicación queda igual.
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


def cumbia():
    """Los tambores de la cumbia, por fuerza (suave, media, fuerte). Cada golpe suma el parche, el cuerpo del vaso y el chasquido de la mano o del palo."""
    r = np.random.default_rng(11); C, D, T, R = P + 'Conga/', P + 'Darbuka/', P + 'Tom ', lambda k: k * (1 + r.uniform(-.012, .012))
    def cut(pat, i, rate): f = sorted(glob.glob(pat)); assert f, pat; return speed(read(f[i % len(f)]), rate)
    def join(*parts):
        y = np.zeros(max(len(x) for x, _ in parts))
        for x, g in parts: y[:len(x)] += norm(x) * g
        return y
    def hits(n, make): return [[norm(make(v, i, 1 + r.uniform(-.18, .18))) for i in range(n)] for v in range(3)]
    tek = lambda v, i, rate, t: dec(hp(cut(D + 'Darbuka_2_hit_vl%d*' % min(2, v + 1), i, rate), 900), t); pal = lambda v, i, rate, t: dec(hp(cut(D + 'Darbuka_3_hit_vl%d*' % min(2, v + 1), i, rate), 500), t)
    # Una raya de verdad: un solo diente de un güiro grabado. La guacharaca es más delgada y de rayas más juntas.
    g = read(sorted(glob.glob(I + 'Guiro/Guiro_Slow*'))[0]); e = np.convolve(np.abs(g), np.ones(60) / 60, 'same'); at = []
    for k in np.argsort(-e):
        if len(at) == 9: break
        if e[k] > 0 and k < len(g) - 1200 and all(abs(k - q) > 700 for q in at): at.append(int(k))
    grain = [norm(hp(speed(g[max(0, k - 40):k + 760], 1.55), 1300)) * np.exp(-np.arange(len(speed(g[max(0, k - 40):k + 760], 1.55))) / 110) for k in at]
    def scratch(v, i, long):
        n, sec = ((13, 16, 19)[v], .115) if long else ((6, 7, 9)[v], .05); y = np.zeros(int((sec + .06) * SR))
        for k in range(n):
            a = max(0, int((sec * (k / n) ** .88 + r.normal(0, .0005)) * SR)); x = grain[r.integers(len(grain))] * (.45 + .55 * np.sin(np.pi * (k + 1.2) / (n + 1.4))) * (1 + r.normal(0, .2)); m = min(len(x), len(y) - a); y[a:a + m] += x[:m]
        return eq(lp(y, (9000, 13000, 17000)[v]), (2900, 4, .5), (5200, 7, .5), (8500, (6, 10, 13)[v], .6), (900, -4, 1))
    seed = lambda v, i, a: dec(lp(hp(cut(I + 'Shaker, Large/LShaker_Hit*', i, R(.86)), 900), (7000, 11000, 17000)[v]), .06)
    return dict(
        # Alegre: abierto (canta, con el aire del vaso abajo), quemado (seco y brillante), tapado (la mano se queda) y bajo (la palma en el centro).
        alegre=(hits(4, lambda v, i, a: np.tanh((1, 1.3, 1.7)[v] * norm(eq(join((dec(cut(C + 'Quinto_HitN_v%d*' % (v + 1), i, R(1.17)), .24), 1), (dec(cut(C + 'Conga_HitFM_v2*', i, R(1.32)), .11), .34), (tek(v, i, R(1.18), .016), (.1, .2, .34)[v] * a)), (2400, (3, 5, 7)[v], .9), (480, 2, .8))))), .5),
        alegreQuemado=(hits(4, lambda v, i, a: eq(join((dec(hp(cut(C + 'Quinto_HitN_v3*', i, R(1.62)), 420), .035), .6), (tek(v, i, R(1.42), .03), .8 * a), (pal(v, i, R(1.5), .018), .5)), (2600, (3, 5, 7)[v], .8), (5200, (0, 2, 4)[v], .7))), .22),
        alegreTapado=(hits(3, lambda v, i, a: join((dec(cut(C + 'Quinto_HitFM1_v2*', i, R(1.75)), .045), .8), (pal(v, i, R(1.05), .02), .45 * a))), .16),
        alegreBajo=(hits(3, lambda v, i, a: eq(join((dec(cut(C + 'Quinto_HitFM1_v2*', i, R(1.22)), .14), 1), (dec(cut(D + 'Darbuka_1_hit_vl2*', i, R(.72)), .1), .5), (pal(v, i, R(.8), .014), .22 * a)), (1700, 4, .9))), .4),
        # Llamador: el pequeño, seco y siempre arriba de la mezcla.
        llamador=(hits(4, lambda v, i, a: eq(join((dec(cut(C + 'Quinto_HitN_v%d*' % max(2, v + 1), i, R(1.68)), .1), 1), (tek(v, i, R(1.3), .014), (.2, .34, .46)[v] * a)), (2100, 5, .8), (720, 3, .8))), .34),
        # Tambora: dos parches y maceta. El parche sale de un tom de piso con baqueta de fieltro; el golpe de pecho, de un bombo.
        tambora=(hits(4, lambda v, i, a: np.tanh((1.1, 1.6, 2.1)[v] * norm(eq(join((dec(cut(T + '2/Mallet/TomL_HitM_v%d*' % (v + 2), i, R(.9)), (.3, .27, .24)[v]), 1), (dec(cut(P + 'Bass Drum 1/BDrumNew_hit_v%d*' % (3, 5, 7)[v], i, R(.86)), .2), (.5, .45, .35)[v]), (dec(cut(T + '2/Mallet/TomL_HitM_v2*', i, R(.88)), .34), (0, .3, .55)[v]), (dec(hp(cut(T + '1/Mallet/TomH_HitM_v%d*' % (v + 2), i, R(.95)), 300), .05), (.12, .2, .3)[v] * a)), (72, 3, .5), (1500, (2, 4, 6)[v], 1), (330, -3, .7))))), .85),
        tamboraPalo=(hits(4, lambda v, i, a: eq(join((dec(hp(cut(T + '2/TomL_rimS_v%d*' % (2 if v == 0 else 4), i, R(1.22)), 250), .06), 1), (dec(cut(I + 'Woodblock/wood_click_f_rr*', i, R(.7)), .03), .45 * a)), (1100, 4, .8), (3600, (-3, 0, 2)[v], .9))), .22),
        guacharaca=(hits(4, lambda v, i, a: scratch(v, i, True)), .17), guacharacaCorta=(hits(4, lambda v, i, a: scratch(v, i, False)), .1), maracon=(hits(4, seed), .24))


def percusion():
    get = lambda pat, r=1, fx=None: [(fx or (lambda q: q))(speed(read(p), r)) for p in sorted(glob.glob(pat, recursive=True))]
    C, S = P + 'Conga/', P + 'Snare Drum, Rope Tension/**/RopeSnare_low_ns_Main_vl3*'
    lanes = dict(
        congaQuemado=(get(C + 'Quinto_HitN_v3*', 1.35, lambda x: dec(eq(hp(x, 500), (2600, 9, .8)), .035)), .25), congaTapada=(get(C + 'Conga_HitFM_v[12]*', 1.1, lambda x: dec(x, .06)), .3),
        bongoBajo=(get(P + 'Bongos/BongoL_Hit1_v3*', 1.05), .4), bongoTapado=(get(P + 'Bongos/BongoH_HitMuted1_v2*', 1.08), .25),
        timbal=(get(S, 2.05, lambda x: dec(eq(x, (1300, 5, 1)), .2)), .6), timbalBajo=(get(S, 1.55, lambda x: dec(eq(x, (900, 4, 1)), .22)), .7),
        cascara=(get(I + 'Cowbells/Cowbell2_Muted_v3*', 1.25, lambda x: dec(hp(x, 1500), .03)) + get(I + 'Cowbells/Cowbell2_Muted_v2*', 1.25, lambda x: dec(hp(x, 1500), .03)), .15), campana=(get(I + 'Cowbells/Cowbell1_Hit_v[34]*', .92), .5))
    lanes = {k: ([x], d) for k, (x, d) in lanes.items()} | cumbia()
    out, t, rows = [], 0, {}
    for lane, (layers, dur) in lanes.items():
        rows[lane] = [[] for _ in layers]
        for n, items in enumerate(layers):
            assert len(items) > 1, lane
            for x in items:
                m = min(len(x), int(dur * SR)); y = x[:m].copy(); f = int(dur * .4 * SR); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; y *= .88 / np.abs(y).max()
                out += [np.zeros(int(.1 * SR)), y]; rows[lane][n].append([round(t + .1, 4), round(m / SR, 3), round(.2 / loud(y), 3)]); t += (int(.1 * SR) + m) / SR
    mp3('baterias/latina.mp3', np.concatenate(out), '96k'); table('baterias/mapa.js', dict(latina=rows))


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
        # Pito de tres coronas. Las medidas son de un acordeón vallenato de botones: la nota manda, los armónicos quedan unos 23 dB abajo y todos los pitos asoman alrededor de los 2750 Hz, que es lo nasal. Tres lengüetas separadas (-14, +2 y +17 centésimas) le dan el temblor.
        y = norm(hp(y, 150)); f0 = 440 * 2 ** ((q - 69) / 12); n = len(y); F = np.abs(np.fft.rfft(y[6000:6000 + 65536] * np.hanning(65536))); H = [h for h in range(1, 31) if f0 * h < 15000]; pk = [20 * np.log10(F[max(0, int(f0 * h * .985 * 65536 / SR)):int(f0 * h * 1.015 * 65536 / SR) + 2].max()) for h in H]
        quiero = lambda h: 0 if h == 1 else -23 + 9.5 * np.exp(-(np.log2(f0 * h / 2750) / .5) ** 2) - 14 * max(0, np.log2(f0 * h / 3600)); g = [max(-26, min(16, quiero(h) - (p - pk[0]))) for h, p in zip(H, pk)]
        # De do central para abajo son los pitos de bajo de la mano izquierda: se dejan con todos sus armónicos, que es lo que suena a lengüeta, y sin el soplo del fuelle, que queda entre un armónico y otro. Sin armónicos parecían una tuba.
        if q < 60.5: y = norm(lp(spec(y, lambda f: np.where(f > 1.5 * f0, 10 ** (-22 * np.clip((np.abs(f / f0 - np.round(f / f0)) - .14) / .1, 0, 1) / 20), 1)), 5200)); y *= 1 + .5 * np.exp(-np.arange(n) / SR / .018); notes.append((int(round(q)), q, y)); continue
        y = spec(y, lambda f: 10 ** (np.interp(f, [f0 * h for h in H], g) / 20)); t = np.zeros(n)
        for c, k, d in ((-14, .8, 0), (2, 1, 90), (17, .8, 210)): z = speed(y, 2 ** (c / 1200)); z = np.pad(z, (d, max(0, n - len(z))))[:n]; t += k * z
        y = norm(t)
        y *= 1 + .6 * np.exp(-np.arange(len(y)) / SR / .018); notes.append((int(round(q)), q, y))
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


def tuba():
    """Tuba de banda, golpe de lengua y nota corta. La biblioteca cuenta las octavas una más abajo."""
    notes = []
    for p in sorted(glob.glob(W + '/Brass/Tuba/sus/*_rr1_Mid.wav')):
        n, o, v = re.search(r'sus_([A-G]#?)(\d)_v(\d)', p).groups(); k = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].index(n) + 12 * (int(o) + 2)
        if (n + o, v) not in (('A#0', '3'), ('A#1', '3'), ('A#2', '3'), ('D#1', '3'), ('D2', '3'), ('F1', '3'), ('F2', '3'), ('D3', '1'), ('F0', '1')): continue
        x = read(p); y = eq(np.tanh(1.3 * norm(x)), (160, 2, .8), (700, 4, .8), (1600, 3, .8)); y *= 1 + .5 * np.exp(-np.arange(len(y)) / SR / .05); notes.append((k, hear(x), y[:int(2.4 * SR)]))
    write('tuba', sorted(notes, key=lambda n: n[0]))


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
if WHAT in ('', 'tuba'): tuba()
if WHAT in ('', 'solistas'): solistas()
if WHAT in ('', 'solistas', 'lead'): lead()
