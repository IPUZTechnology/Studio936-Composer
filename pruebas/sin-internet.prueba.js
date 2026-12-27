// node pruebas/sin-internet.prueba.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), { make } = require('../herramientas/sin-internet.js');
const ok = JSON.stringify(make()) === JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, 'sonidos.json'), 'utf8'))), m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8')), icons = m.icons.every((i) => fs.existsSync(path.join(root, i.src)));
if (!ok) console.log('FALLA sonidos.json está viejo: corre node herramientas/sin-internet.js'); if (!icons) console.log('FALLA falta un ícono'); console.log(ok && icons ? 'TODO BIEN' : 'FALLAS'); process.exit(ok && icons ? 0 : 1);
