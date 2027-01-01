// Lo único que el estudio puede pedirle al equipo. Nada más pasa de un lado al otro.
const { contextBridge, ipcRenderer } = require('electron');
if (process.isMainFrame) {
  ipcRenderer.on('sonido:puerto', (e, m) => window.postMessage({ s936puerto: m.toma }, location.origin, e.ports));
  const oye = (canal) => (f) => { ipcRenderer.on(canal, (_, m) => f(m)); };
  contextBridge.exposeInMainWorld('Studio936Escritorio', {
    sistema: process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'windows' : 'linux',
    sonido: { lista: () => ipcRenderer.invoke('sonido:lista'), abre: (o) => ipcRenderer.invoke('sonido:abre', o), cierra: (t) => ipcRenderer.invoke('sonido:cierra', t), aviso: oye('sonido') },
    sesion: Object.fromEntries(['empieza', 'escribe', 'termina', 'medias', 'lugar', 'cambia', 'muestra', 'estan', 'renombra', 'quita'].map((n) => [n, (o) => ipcRenderer.invoke('sesion:' + n, o)])),
    novedades: { estado: () => ipcRenderer.invoke('novedades:estado'), busca: () => ipcRenderer.invoke('novedades:busca'), entradas: (si) => ipcRenderer.invoke('novedades:entradas', !!si), abrio: () => ipcRenderer.invoke('novedades:abrio'), reabre: () => ipcRenderer.invoke('novedades:reabre'), aviso: oye('novedades') },
    carpeta: { guarda: (o) => ipcRenderer.invoke('carpeta:guarda', o), abrir: oye('abrir'), lista: () => ipcRenderer.invoke('lista') }
  });
}
