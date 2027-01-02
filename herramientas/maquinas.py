# Arma tres archivos de js/baterias/: cajon.mp3 (cajón y palmas), urbana.mp3 y club.mp3 (baterías electrónicas).
# Además, perreo.mp3, la batería del reguetón: también fabricada, y sale sola si no se dice dónde está VCSL.
# Uso: python3 herramientas/maquinas.py <VCSL>     VCSL (https://github.com/sgossner/VCSL) es de dominio público (CC0). Las dos electrónicas se fabrican aquí, onda por onda: no llevan grabaciones de nadie.
import glob, json, os, re, subprocess, sys
import numpy as np
V = (sys.argv[1] if len(sys.argv) > 1 else '') + '/Idiophones/Struck Idiophones/'; JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'baterias'); SR = 44100; rng = np.random.default_rng(936)

def read(p):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
    x = x[max(0, int(np.argmax(np.abs(x) > np.abs(x).max() * .06)) - 40):]; x[:40] *= np.linspace(0, 1, 40); return x / np.abs(x).max()
def spec(x, c): n = 1 << int(np.ceil(np.log2(len(x) + 2048))); return np.fft.irfft(np.fft.rfft(x, n) * c(np.maximum(1, np.fft.rfftfreq(n, 1 / SR))), n)[:len(x)]
def eq(x, *b): return spec(x, lambda f: 10 ** (sum(g * np.exp(-(np.log2(f / h) / w) ** 2) for h, g, w in b) / 20))
def hp(x, h, k=2): return spec(x, lambda f: (f / h) ** k / np.sqrt(1 + (f / h) ** (2 * k)))
def lp(x, h, k=2): return spec(x, lambda f: 1 / np.sqrt(1 + (f / h) ** (2 * k)))
def T(d): return np.arange(int(d * SR)) / SR
def noise(d): return rng.normal(size=int(d * SR))
def sweep(d, a, b, t): return np.sin(2 * np.pi * np.cumsum(b + (a - b) * np.exp(-T(d) / t)) / SR)
def env(d, t, at=.0005): return np.minimum(1, T(d) / at) * np.exp(-T(d) / t)
def warm(x, k): return np.tanh(x * k) / np.tanh(k)
def metal(d, base): return sum(np.sign(np.sin(2 * np.pi * f * base * T(d) + rng.uniform(0, 6.28))) for f in (1, 1.483, 1.8, 2.546, 2.63, 3.897)) / 6
def norm(x): return x / np.abs(x).max()

def cajon():
    g = lambda pat: [read(p) for p in sorted(glob.glob(V + pat))]; dec = lambda x, t: x * np.exp(-np.arange(len(x)) / SR / t)
    slap = lambda x: dec(eq(hp(x, 130), (420, 3, .6), (2600, 9, .8), (6500, 10, .8)), .16)
    return dict(cajonGrave=([g('Cajon/Cajon_hit3_p_*'), g('Cajon/Cajon_hit3_mp_*'), [eq(x, (3000, 5, 1)) for x in g('Cajon/Cajon_hit3_f_*')]], .5),
        cajonAgudo=([[slap(x) for x in g('Cajon/Cajon_hit1_' + v + '_rr*')] for v in ('mp', 'f', 'fff')], .32),
        cajonSuave=([[dec(eq(hp(x, 170), (900, 4, 1), (3500, 5, .9)), .07) for x in g('Cajon/Cajon_hit1_mp_*') + g('Cajon/Cajon_hit2_mp_*')]], .18),
        palmaSeca=([[dec(eq(x, (2600, 4, .6)), .09) for x in g('Claps/SoloClap_vl[234]*')] + []], .22),
        palmaSorda=([[dec(eq(lp(np.interp(np.arange(0, len(x) - 1, .72), np.arange(len(x)), x), 2300), (650, 7, .7)), .06) for x in g('Claps/SoloClap_vl[123]*')]], .2))

def machine(club):
    two = lambda f: [f(0), f(1)]
    def kick(i):
        if club: d = .55; return warm(sweep(d, 260, 49 + i * .4, .022) * env(d, .17) * 1.1 + hp(noise(d), 2500) * env(d, .003) * .16, 2.1)
        d = 1.25; return warm(sweep(d, 170, 46 + i * .3, .016) * env(d, .42) + hp(noise(d), 1800) * env(d, .003) * .07, 1.5)
    def snare(i):
        d = .42; body = (sweep(d, 330, 188, .012) * env(d, .07) + .6 * sweep(d, 420, 286, .01) * env(d, .045)) if club else (np.sin(2 * np.pi * 182 * T(d)) * env(d, .085) + .6 * np.sin(2 * np.pi * 331 * T(d)) * env(d, .05))
        n = noise(d); return warm(body * .8 + lp(hp(n, 900), 9500) * env(d, .1 if club else .075) * (.36 if club else .3) + hp(n, 5000) * env(d, .035) * .25, 1.6)
    def clap(i):
        d = .5; n = eq(hp(lp(noise(d), 7000), 700), (1250, 9, .5)); e = sum(np.where(T(d) >= k, np.exp(-np.maximum(0, T(d) - k) / .0065), 0) for k in (0, .0105 + i * .001, .0205)) + np.where(T(d) >= .031, np.exp(-np.maximum(0, T(d) - .031) / (.085 if club else .06)), 0) * .75; return n * e
    def hat(i, t, d): m = metal(d, 318 + i * 4) if club else metal(d, 205 + i * 2); return (hp(m, 7600, 3) * 1.1 + hp(noise(d), 8200, 3) * (.32 if club else .1)) * env(d, t)
    def cym(i, d, t, h): return (hp(metal(d, 271 + 6 * i), h) + .5 * hp(noise(d), h * 1.2) * (.4 + .6 * np.exp(-T(d) / .06))) * env(d, t, .002)
    def tom(f): return lambda i: warm(sweep(.75, f * 1.75, f, .05) * env(.75, .19 if club else .26) + lp(hp(noise(.75), 400), 3000) * env(.75, .02) * .1, 1.5)
    def rim(i): d = .12; return (np.sin(2 * np.pi * 1690 * T(d)) * .8 + np.sin(2 * np.pi * 470 * T(d)) * .7 + hp(noise(d), 3000) * .15) * env(d, .012)
    def bell(i): d = .5; s = lambda f: np.sign(np.sin(2 * np.pi * f * T(d))); return eq(hp(lp(s(541) + s(803), 4500), 450), (850, 5, .6)) * (.55 * env(d, .02) + .45 * env(d, .13))
    k = dict(kick=(two(kick), .55 if club else 1.25), snare=(two(snare), .42), clap=(two(clap) + [clap(2)], .5), hatClosed=(two(lambda i: hat(i, .02, .12)) + [hat(2, .023, .12)], .12), hatOpen=(two(lambda i: hat(i, .16, .55)), .55),
        crash=(two(lambda i: cym(i, 1.9, .5, 4200)), 1.9), ride=(two(lambda i: cym(i, 1.0, .28, 5600) + .12 * np.sin(2 * np.pi * 3150 * T(1.0)) * env(1.0, .2)), 1.0), tomHigh=(two(tom(178)), .75), tomMid=(two(tom(132)), .75), tomLow=(two(tom(88)), .75), aro=(two(rim), .12), cowbell=(two(bell), .5))
    if not club: k['claves'] = (two(lambda i: np.sin(2 * np.pi * (2480 + i * 8) * T(.12)) * env(.12, .02)), .12); k['conga'] = (two(lambda i: sweep(.4, 415, 368, .01) * env(.4, .1)), .4); k['tumba'] = (two(lambda i: sweep(.5, 285, 246, .012) * env(.5, .13)), .5)
    return {a: ([l], d) for a, (l, d) in k.items()}

# La batería del reguetón: bombo corto y redondo, caja de dos capas (cuerpo y chasquido) con una cola que se corta, y timbales para los remates.
def perreo():
    global rng; rng = np.random.default_rng(1936); two = lambda f: [f(0), f(1)]
    def kick(hard): return lambda i: warm(sweep(.5, 230 if hard else 170, 54 + i * .4, .017) * env(.5, .15) + .5 * sweep(.5, 420, 110, .008) * env(.5, .02) + hp(noise(.5), 2200) * env(.5, .003) * (.22 if hard else .08), 2.3 if hard else 1.6)
    def snare(hard):
        def f(i):
            d = .34; t = T(d); body = sweep(d, 410, 212 + i * 2, .009) * env(d, .055) + .55 * sweep(d, 640, 348, .008) * env(d, .035); n = noise(d); tail = np.where(t < .13, .5 + .5 * np.exp(-t / .03), np.exp(-np.maximum(0, t - .13) / .016) * .5)
            snap = eq(hp(lp(n, 11000), 700), (1900, 5, .5), (5200, 4, .6)) * env(d, .03) * .55 + lp(hp(noise(d), 1100), 7500) * tail * (.16 if hard else .07)
            return warm(body * .85 + snap * (1 if hard else .6), 1.9)
        return f
    def clap(i):
        d = .36; n = eq(hp(lp(noise(d), 9000), 800), (1500, 8, .5), (4200, 4, .5)); return n * (sum(np.where(T(d) >= k, np.exp(-np.maximum(0, T(d) - k) / .005), 0) for k in (0, .009 + i * .001, .018)) + np.where(T(d) >= .027, np.exp(-np.maximum(0, T(d) - .027) / .055), 0) * .7)
    def hat(t, d): return lambda i: (hp(metal(d, 342 + i * 5), 8200, 3) + hp(noise(d), 8800, 3) * .5) * env(d, t)
    def cym(t, d, h): return lambda i: (hp(metal(d, 268 + 6 * i), h) + .8 * hp(noise(d), h * 1.15)) * env(d, t, .002)
    def timbal(f): return lambda i: warm(sweep(.5, f * 1.5, f, .016) * env(.5, .1) + .5 * np.sin(2 * np.pi * f * 1.59 * T(.5)) * env(.5, .06) + .28 * np.sin(2 * np.pi * f * 2.14 * T(.5)) * env(.5, .04) + hp(noise(.5), 2000) * env(.5, .006) * .3, 1.6)
    def rim(i): d = .12; return (np.sin(2 * np.pi * 1720 * T(d)) * .7 + np.sin(2 * np.pi * 520 * T(d)) * .8 + hp(noise(d), 2600) * .3) * env(d, .013)
    return dict(kick=([two(kick(0)), two(kick(1))], .48), snare=([two(snare(0)), two(snare(1))], .32), clap=([two(clap)], .34), hatClosed=([two(hat(.016, .1))], .1), hatOpen=([two(hat(.11, .4))], .4), crash=([two(cym(.55, 1.9, 4000))], 1.9),
        ride=([two(cym(.25, .9, 6000))], .9), tomHigh=([two(timbal(318))], .48), tomMid=([two(timbal(246))], .48), tomLow=([two(timbal(176))], .48), aro=([two(rim)], .12))

def loud(x): w = min(len(x), int(.06 * SR)); c = np.concatenate([[0], np.cumsum(x ** 2)]); return float(np.sqrt((c[w:] - c[:-w]).max() / w)) if len(x) > w else float(np.sqrt((x ** 2).mean()))
def save(name, lanes, rate, least=2):
    out, t, rows = [], 0, {}
    for lane, (layers, dur) in lanes.items():
        rows[lane] = []
        for l in layers:
            assert len(l) >= least, lane; row = []
            for x in l:
                n = min(len(x), int(dur * SR)); y = x[:n].copy(); f = int(n * .3); y[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; y *= .88 / np.abs(y).max(); out += [np.zeros(int(.1 * SR)), y]; row.append([round(t + .1, 4), round(n / SR, 3), round(.2 / loud(y), 3)]); t += (int(.1 * SR) + n) / SR
            rows[lane].append(row)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', os.path.join(JS, name + '.mp3')], input=np.concatenate(out).astype(np.float32).tobytes(), check=True); return rows
def main():
    more = dict(perreo=save('perreo', perreo(), '128k'))
    if len(sys.argv) > 1: more.update(cajon=save('cajon', cajon(), '128k'), urbana=save('urbana', machine(False), '128k'), club=save('club', machine(True), '128k'))
    p = os.path.join(JS, 'mapa.js'); s = open(p).read(); m = re.search(r'= (\{.*\});', s); t = json.loads(m[1]); t.update(more); open(p, 'w').write(s[:m.start()] + '= ' + json.dumps(t, separators=(',', ':')) + s[m.end() - 1:])

if __name__ == '__main__': main()
