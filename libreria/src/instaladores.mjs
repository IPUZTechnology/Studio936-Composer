// La versión que se reparte de la aplicación para Windows y Mac. Los archivos no van en git: se suben como un «Release» del repositorio con la marca TAG (pasos en escritorio/LEEME.md).
// pruebas/bajar.prueba.mjs exige que la versión sea la misma de escritorio/package.json.
export const VERSION = '0.2.0', TAG = 'escritorio-v' + VERSION, DESDE = 'https://github.com/IPUZTechnology/Studio936-Composer/releases/download/' + TAG + '/';
const de = (f, mb) => ({ url: DESDE + f, f, mb });
export const ARCHIVO = { win: de(`Studio-9-36-Windows-${VERSION}.exe`, 176), arm64: de(`Studio-9-36-Mac-arm64-${VERSION}.zip`, 180), x64: de(`Studio-9-36-Mac-x64-${VERSION}.zip`, 187) };
// En qué está la persona: 'win', 'mac', 'tableta' (iPad, celular) u 'otro'. Un iPad se presenta como Mac, pero con pantalla táctil.
export const equipoDe = (ua, dedos = 0) => (/Android|iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && dedos > 1) ? 'tableta' : /Windows/.test(ua) ? 'win' : /Macintosh/.test(ua) ? 'mac' : 'otro');
