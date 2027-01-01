// npm run windows · npm run mac — arma los instaladores en salida/. Funciona desde Linux, sin firma: ver LEEME.md.
// El lector de sonido (audify) y las piezas de Visual C++ que necesita Windows se bajan ya compilados, siempre los mismos: si cambia una letra, no se usan.
const fs = require('fs'), path = require('path'), { createHash } = require('crypto'), { execFileSync } = require('child_process'), { build, Platform, Arch } = require('electron-builder'), raiz = path.join(__dirname, '..'), nativo = path.join(raiz, 'nativo');
const AUDIFY = 'https://github.com/almoghamdani/audify/releases/download/v1.10.1/audify-v1.10.1-napi-v8-', PIEZAS = {
  'win32-x64': [AUDIFY + 'win32-x64.tar.gz', 'c532fddd6b1cf709ccd5f300441e4288e7b415032fb366bc3a0b48faae0dccb0', /(audify\.node|(opus|rtaudio)\.dll)$/],
  'darwin-arm64': [AUDIFY + 'darwin-arm64.tar.gz', 'd4cbe7fbe72de316b148e3f4b58b87cd80c4c622ba75cc2ec02b860d467cb699', /(audify\.node|libopus\.0\.dylib|librtaudio\.8\.dylib)$/],
  'darwin-x64': [AUDIFY + 'darwin-x64.tar.gz', 'a49d2f4dfe598c3b070c86610d0c5519db628f7fecdb96f2329c68e12cff6856', /(audify\.node|libopus\.0\.dylib|librtaudio\.8\.dylib)$/],
  'msvc-x64': ['https://files.pythonhosted.org/packages/98/33/be9ef68901200813fc174a06758b4ae48ca4eb58fa783280dd879d5fd048/msvc_runtime-14.51.36231-cp312-cp312-win_amd64.whl', '89f70d1a37bb64164cdb09d02dd82d6b1400e1310be2995b4ed5a9f23efe2222', /\/data\/(Scripts\/)?(msvcp140|vcruntime140|vcruntime140_1)\.dll$/]
};
async function pieza(cual, destino) {
  const [url, huella, sirve] = PIEZAS[cual], f = path.join(nativo, cual + path.extname(url)), abierto = path.join(nativo, cual); fs.mkdirSync(abierto, { recursive: true });
  if (!fs.existsSync(f)) { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
  if (createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== huella) { fs.rmSync(f); throw new Error('No es el archivo de siempre: ' + cual); }
  if (process.platform === 'win32') execFileSync(path.join(process.env.SystemRoot, 'System32/tar.exe'), ['xf', f, '-C', abierto]); else if (f.endsWith('.gz')) execFileSync('tar', ['xzf', f, '-C', abierto]); else execFileSync('unzip', ['-qo', f, '-d', abierto]);
  for (const x of fs.readdirSync(abierto, { recursive: true })) if (sirve.test(x.replaceAll('\\', '/'))) fs.copyFileSync(path.join(abierto, x), path.join(destino, path.basename(x)));
}
(async () => {
  const mac = process.argv[2] === 'mac', cuales = mac ? ['darwin-arm64', 'darwin-x64'] : ['win32-x64'];
  for (const c of cuales) { const d = path.join(nativo, 'listo', c); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); await pieza(c, d); if (!mac) await pieza('msvc-x64', d); console.log(c, fs.readdirSync(d).join(' ')); }
  const version = process.env.VERSION || require('../package.json').version, config = {
    extraMetadata: { version }, // VERSION=0.2.1 arma una de prueba
    appId: 'co.studio936.composer', productName: 'Studio 9-36', copyright: 'Studio 9:36', directories: { output: 'salida' }, files: ['package.json', 'src/**', 'web/**'], npmRebuild: false, compression: 'normal', electronLanguages: ['es', 'es-419', 'en-US', 'en'],
    extraResources: [{ from: 'nativo/listo/' + (mac ? 'darwin' : 'win32') + '-${arch}', to: 'sonido' }, { from: 'CREDITOS.md', to: 'CREDITOS.md' }], fileAssociations: [{ ext: 's936', name: 'Canción de Studio 9:36', role: 'Editor' }], publish: null,
    win: { icon: 'icono/icono.ico', target: 'nsis', artifactName: 'Studio-9-36-Windows-${version}.${ext}' }, nsis: { oneClick: true, perMachine: false, installerLanguages: ['es_ES'], language: '3082', shortcutName: 'Studio 9-36', deleteAppDataOnUninstall: false },
    // Un Mac con chip de Apple no abre nada sin sellar. Este sello no dice de quién es (para eso es la cuenta de Apple), solo que llegó completo.
    afterPack: (c) => { if (!mac) return; const a = path.join(c.appOutDir, 'Studio 9-36.app'); if (process.platform === 'darwin' && !process.env.RCODESIGN) execFileSync('codesign', ['--force', '--deep', '--sign', '-', a]); else execFileSync(process.env.RCODESIGN || 'rcodesign', ['sign', a], { stdio: ['ignore', 'ignore', 'inherit'] }); },
    mac: { icon: 'icono/icono-mac-1024.png', target: 'zip', identity: null, category: 'public.app-category.music', artifactName: 'Studio-9-36-Mac-${arch}-${version}.${ext}', extendInfo: { NSMicrophoneUsageDescription: 'Para grabar tu voz y tus instrumentos.', NSCameraUsageDescription: 'Para los videos que grabes en el estudio.' } }
  };
  const l = await build({ projectDir: raiz, targets: mac ? Platform.MAC.createTarget('zip', Arch.arm64, Arch.x64) : Platform.WINDOWS.createTarget('nsis', Arch.x64), config }); for (const f of l) console.log(path.relative(raiz, f), (fs.statSync(f).size / 1e6).toFixed(0) + ' MB');
  // REPARTIR=1: anota cuál es el instalador de Windows que se va a subir. Las aplicaciones instaladas solo aceptan ese, letra por letra.
  if (!mac && process.env.REPARTIR) { const f = l.find((x) => x.endsWith('.exe')), cf = path.join(raiz, 'casco.json'), d = fs.readFileSync(f); fs.writeFileSync(cf, JSON.stringify({ ...JSON.parse(fs.readFileSync(cf, 'utf8')), version, windows: { archivo: path.basename(f), bytes: d.length, sha256: createHash('sha256').update(d).digest('hex') } }, null, 2) + '\n'); console.log('casco.json al día: súbelo a git junto con este instalador'); }
})().catch((e) => { console.error(e.message); process.exit(1); });
