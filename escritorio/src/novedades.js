// Cómo se actualiza la aplicación, sin tocar lo que la persona está haciendo. Sin Electron, para poder probarlo solo (pruebas/novedades.prueba.js).
//   El estudio (la página): baja por debajo solo los archivos que cambiaron en la rama publicada, comprueba cada uno y los deja aparte. Entra la próxima vez que se abre.
//   El casco (esta aplicación: ventana y sonido): cambia pocas veces. En Windows baja el instalador y lo pone al salir; en Mac, sin firma de Apple, solo avisa.
// Lo que vino en el instalador (web/) nunca se toca: si algo de lo bajado falta o no abre, se vuelve a la versión anterior, o a esa.
const fs = require('fs'), fsp = fs.promises, path = require('path'), { createHash } = require('crypto'), A = require('./arreglos.js');
const DUENO = 'IPUZTechnology/Studio936-Composer', RAMA = 'refactor/js-modules';
const DESDE = { rama: 'https://api.github.com/repos/' + DUENO + '/branches/' + encodeURIComponent(RAMA), compara: 'https://api.github.com/repos/' + DUENO + '/compare/', arbol: 'https://api.github.com/repos/' + DUENO + '/git/trees/', archivo: 'https://raw.githubusercontent.com/' + DUENO + '/', casco: 'https://github.com/' + DUENO + '/releases/download/' };
const mayor = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const duerme = (t) => new Promise((r) => setTimeout(r, t)), LETRA = /^[0-9a-f]{10}(-\d+\.woff2|\.css)$/, SHA = /^[0-9a-f]{40}$/;

// base: carpeta propia. web: lo que vino adentro. casco: versión de la aplicación. trae: fetch. ocupado: si se está grabando o sonando. avisa: cada cambio de estado.
function novedades({ base, web, casco, sistema, trae, ocupado = () => false, avisa = () => {}, desde = DESDE, pausa = 2000, quieto = 30000 }) {
  const enF = (...x) => path.join(base, ...x), lee = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return null; } }, dentro = lee(path.join(web, '_dentro.json')) || { commit: '', fecha: '', archivos: {}, letras: {} };
  // Un archivo se escribe aparte y se cambia de nombre al final: si se va la luz, queda el de antes o el nuevo, nunca medio.
  const escribe = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.parte', h = fs.openSync(t, 'w'); try { fs.writeSync(h, typeof d === 'string' ? Buffer.from(d) : d); fs.fsyncSync(h); } finally { fs.closeSync(h); } fs.renameSync(t, f); };
  let E = { malas: [], ...lee(enF('estado.json')) }, puesta = null, yendo = null, vista = '', fase = { fase: 'nada' }; const guarda = (x) => { E = { ...E, ...x }; escribe(enF('estado.json'), JSON.stringify(E)); }, di = (x) => { fase = x; avisa(estado()); };
  const version = (c) => (SHA.test(c || '') ? lee(enF('versiones', c + '.json')) : null), tam = (f) => { try { return fs.statSync(f).size; } catch (_) { return -1; } };
  const completa = (v) => !!v && v.fecha > dentro.fecha && !mayor(v.minimo || '0', casco) && Object.entries(v.archivos).every(([f, [h, n]]) => dentro.archivos[f] === h || tam(enF('archivos', h)) === n) && Object.values(v.letras).every((l) => tam(path.join(web, '_letras', l)) > 0 || tam(enF('letras', l)) > 0);

  // ── Al abrir ── Escoge qué versión del estudio se usa. Una recién bajada tiene que avisar que abrió bien; si en dos veces no avisa, no se usa más.
  function elige() {
    try {
      if (E.lista) { const v = version(E.lista); if (completa(v)) guarda({ anterior: E.probada ? E.activa : E.anterior, activa: E.lista, probada: false, intentos: 0, lista: null }); else guarda({ lista: null }); }
      if (E.activa && !E.probada) { if ((E.intentos || 0) >= 2) retira(); else guarda({ intentos: (E.intentos || 0) + 1 }); }
      const v = version(E.activa); puesta = completa(v) ? v : null; if (!puesta && E.activa) { const a = version(E.anterior); puesta = completa(a) ? a : null; guarda({ activa: puesta ? E.anterior : null, anterior: null, probada: true }); }
    } catch (e) { console.error('[Novedades]', e.message); puesta = null; } // disco lleno o dañado: se abre con lo que vino adentro
    return puesta;
  }
  const retira = () => guarda({ malas: [...E.malas, E.activa].slice(-20), activa: E.anterior || null, anterior: null, probada: true, intentos: 0 });
  // No abrió: se vuelve a la de antes. Dice si hay que cargar otra vez.
  const noAbrio = () => { if (!puesta || E.probada) return false; retira(); elige(); di({ fase: 'volvio' }); return true; };
  function abrio() { if (!puesta || E.probada) return false; guarda({ probada: true, intentos: 0 }); return true; }
  // Borra lo que ya no usa ninguna versión guardada.
  function limpia() {
    const v = [E.activa, E.anterior, E.lista].map(version).filter((x) => x && x.fecha > dentro.fecha), sirve = new Set(v.flatMap((x) => [...Object.values(x.archivos).map(([h]) => h), ...Object.values(x.letras), x.commit + '.json'])); for (const x of v) for (const l of Object.values(x.letras)) { try { for (const m of fs.readFileSync(enF('letras', l), 'utf8').matchAll(/[0-9a-f]{10}-\d+\.woff2/g)) sirve.add(m[0]); } catch (_) {} }
    for (const d of ['archivos', 'letras', 'versiones']) { let l = []; try { l = fs.readdirSync(enF(d)); } catch (_) {} for (const f of l) if (!sirve.has(f)) fs.rmSync(enF(d, f), { force: true }); }
    if (!E.casco || !mayor(E.casco.version, casco)) { fs.rmSync(enF('casco'), { recursive: true, force: true }); if (E.casco) guarda({ casco: null }); }
  }
  // Dónde está un archivo del estudio: en lo bajado o en lo que vino adentro. «arreglar»: se cambia al entregarlo.
  function donde(f) {
    if (f.startsWith('_letras/')) { const l = f.slice(8); return LETRA.test(l) ? { f: tam(path.join(web, '_letras', l)) > 0 ? path.join(web, f) : enF('letras', l) } : null; }
    const x = puesta?.archivos[f]; return !x || dentro.archivos[f] === x[0] ? null : { f: enF('archivos', x[0]), arreglar: A.cambia(f) ? (t) => A.arregla(f, t, { ...dentro.letras, ...puesta.letras }) : null };
  }

  // ── Bajar ── Espera mientras se graba o suena algo. Si se corta, sigue desde donde iba.
  const calma = async () => { while (await ocupado()) { if (fase.fase === 'baja' && !fase.espera) di({ ...fase, espera: true }); await duerme(pausa); } if (fase.espera) di({ ...fase, espera: false }); };
  async function pide(url, h = {}) { const c = new AbortController(), t = setTimeout(() => c.abort(), quieto); try { const r = await trae(url, { headers: h, signal: c.signal }); if (!r.ok) { const e = new Error(r.status + ' ' + url); e.codigo = r.status; throw e; } return { r, c }; } finally { clearTimeout(t); } }
  async function corto(url, h) { const { r, c } = await pide(url, h), t = setTimeout(() => c.abort(), quieto); try { return Buffer.from(await r.arrayBuffer()); } finally { clearTimeout(t); } }
  const json = async (url) => JSON.parse((await corto(url, { accept: 'application/vnd.github+json' })).toString('utf8'));
  async function largo(url, f, bytes, bien, cuenta) {
    const t = f + '.parte'; fs.mkdirSync(path.dirname(f), { recursive: true }); if (tam(t) > bytes) fs.rmSync(t, { force: true });
    for (let k = 0; ; k++) {
      try {
        let va = Math.max(0, tam(t)); if (va < bytes) {
          await calma(); const { r, c } = await pide(url, va ? { range: `bytes=${va}-` } : {}); if (va && r.status !== 206) { fs.rmSync(t, { force: true }); va = 0; }
          const l = r.body.getReader(), h = await fsp.open(t, 'a'); try { for (;;) { await calma(); const q = setTimeout(() => c.abort(), quieto); let x; try { x = await l.read(); } finally { clearTimeout(q); } if (x.done) break; await h.write(x.value); va += x.value.length; if (va > bytes) throw new Error('Llegó de más'); cuenta?.(va); } await h.sync(); } finally { await h.close(); c.abort(); }
        }
        if (tam(t) < bytes) throw new Error('Se cortó ' + path.basename(f)); if (!await bien(t)) { fs.rmSync(t, { force: true }); throw new Error('Llegó dañado ' + path.basename(f)); } fs.renameSync(t, f); return;
      } catch (e) { if (k >= 2 || e.code === 'ENOSPC') throw e; await duerme(Math.min(pausa, 1000) * (k + 1)); }
    }
  }
  const cabe = async (n) => { fs.mkdirSync(base, { recursive: true }); const s = await fsp.statfs(base); if (s.bavail * s.bsize < n * 1.1 + 2e8) { const e = new Error('No cabe'); e.code = 'ENOSPC'; throw e; } };
  const sha256 = (f) => new Promise((ok, no) => { const h = createHash('sha256'); fs.createReadStream(f).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', no); });

  async function estudio(c, arbol, cas) {
    const en = desde.archivo + c.sha + '/', hay = new Map(arbol.filter((x) => x.type === 'blob').map((x) => [x.path, x])), texto = async (f) => { const x = hay.get(f); if (!x) throw new Error('Falta ' + f); const d = await corto(en + f); if (A.huella(d) !== x.sha) throw new Error('Llegó dañado ' + f); return d.toString('utf8'); };
    const paginas = {}; for (const p of A.PAGINAS) paginas[p] = await texto(p); const archivos = {}; for (const f of A.cuales(JSON.parse(await texto('aplicacion.json')), JSON.parse(await texto('sonidos.json')), paginas, [...hay.keys()])) { const x = hay.get(f); if (!x || !SHA.test(x.sha)) throw new Error('Falta ' + f); archivos[f] = [x.sha, x.size]; }
    const faltan = [...new Map(Object.entries(archivos).filter(([f, [h, n]]) => dentro.archivos[f] !== h && tam(enF('archivos', h)) !== n).map(([f, [h, n]]) => [h, [f, n]]))], total = faltan.reduce((s, [, [, n]]) => s + n, 0); await cabe(total); let va = 0; const cuenta = () => di({ ...fase, fase: 'baja', parte: total ? va / total : 1 }); cuenta();
    const cola = [...faltan], obrero = async () => { for (let x; (x = cola.shift());) { const [h, [f, n]] = x; await largo(en + f.split('/').map(encodeURIComponent).join('/'), enF('archivos', h), n, async (t) => A.huella(await fsp.readFile(t)) === h); va += n; cuenta(); } }; await Promise.all([1, 2, 3, 4].map(obrero));
    const letras = {}; for (const u of new Set(Object.values(paginas).flatMap(A.letrasDe))) letras[u] = dentro.letras[u] || version(E.activa)?.letras[u] || await A.bajaLetras(u, (x) => corto(x, { 'user-agent': A.NAVEGADOR }), (f, d) => escribe(enF('letras', f), d));
    for (const f of [...A.PAGINAS, A.MOTOR]) if (archivos[f][0] !== dentro.archivos[f]) A.arregla(f, fs.readFileSync(enF('archivos', archivos[f][0]), 'utf8'), letras); // que se dejen arreglar, antes de darla por buena
    const v = { commit: c.sha, fecha: c.fecha, minimo: cas.minimo, archivos, letras }; escribe(enF('versiones', c.sha + '.json'), JSON.stringify(v)); if (!completa(v)) throw new Error('Quedó incompleta'); guarda({ lista: c.sha });
  }
  async function elCasco(cas) {
    if (sistema !== 'windows') return guarda({ casco: { version: cas.version, mano: true } }); const w = cas.windows; if (!w || !/^[\w.-]+\.exe$/.test(w.archivo) || !/^[0-9a-f]{64}$/.test(w.sha256)) throw new Error('casco.json está mal');
    if (E.casco?.version === cas.version && (E.casco.mano || tam(enF('casco', w.archivo)) === w.bytes)) return; const f = enF('casco', w.archivo); await cabe(w.bytes); di({ ...fase, fase: 'baja', parte: 0 });
    await largo(desde.casco + 'escritorio-v' + cas.version + '/' + w.archivo, f, w.bytes, async (t) => await sha256(t) === w.sha256, (n) => di({ ...fase, fase: 'baja', parte: n / w.bytes })); guarda({ casco: { version: cas.version, archivo: w.archivo, sha256: w.sha256, intentos: 0 } });
  }
  // Una sola búsqueda a la vez. Nunca lanza un error: el estudio sigue igual.
  const busca = () => yendo || (yendo = (async () => {
    try {
      await calma(); di({ fase: 'busca' }); const b = await json(desde.rama), c = { sha: b.commit.sha, fecha: new Date(b.commit.commit.committer.date).toISOString() }; if (!SHA.test(c.sha)) throw new Error('Respuesta rara');
      const ya = version(E.lista) || puesta || dentro; if (c.sha === vista || E.malas.includes(c.sha)) return di({ fase: E.lista || E.casco ? 'lista' : 'aldia' });
      // Una de prueba trae borradores: no cambia por una página que todavía no los tiene, porque sería ir hacia atrás.
      for (const x of dentro.espera || []) if (!['ahead', 'identical'].includes((await json(desde.compara + x + '...' + c.sha + '?per_page=1')).status)) return di({ fase: 'aldia' });
      const t = await json(desde.arbol + c.sha + '?recursive=1'), cj = t.tree.find((x) => x.path === 'escritorio/casco.json'); if (t.truncated) throw new Error('Lista incompleta'); if (!cj) return di({ fase: 'aldia' }); // lo publicado todavía no sabe de esta aplicación
      const cas = JSON.parse((await corto(desde.archivo + c.sha + '/escritorio/casco.json')).toString('utf8')); if (!/^\d+\.\d+\.\d+$/.test(cas.version) || !/^\d+\.\d+\.\d+$/.test(cas.minimo)) throw new Error('casco.json está mal'); let mal = null;
      if (!mayor(cas.minimo, casco) && c.fecha > ya.fecha && c.sha !== ya.commit) { try { await estudio(c, t.tree, cas); } catch (e) { mal = e; console.warn('[Novedades]', e.message); } }
      if (mayor(cas.version, casco)) await elCasco(cas); if (mal) throw mal; vista = c.sha; di({ fase: E.lista || E.casco ? 'lista' : 'aldia' });
    } catch (e) { console.warn('[Novedades]', e.message); di({ fase: E.lista ? 'lista' : e.code === 'ENOSPC' ? 'nocabe' : e.codigo ? 'falla' : 'sinred' }); }
  })().finally(() => { yendo = null; }));
  // El instalador que se pone al salir. Se comprueba otra vez; a las dos veces sin lograrlo, se deja en manos de la persona.
  async function instalador() { const x = E.casco; if (!x || !x.archivo || !mayor(x.version, casco)) return null; const f = enF('casco', x.archivo); if ((x.intentos || 0) >= 2) { guarda({ casco: { version: x.version, mano: true } }); return null; } if (await sha256(f).catch(() => '') !== x.sha256) { guarda({ casco: null }); return null; } guarda({ casco: { ...x, intentos: (x.intentos || 0) + 1 } }); return f; }
  const estado = () => { const l = version(E.lista); return { ...fase, casco, estudio: (puesta || dentro).fecha, lista: l ? l.fecha : null, nuevo: E.casco && mayor(E.casco.version, casco) ? { version: E.casco.version, mano: !!E.casco.mano } : null }; };
  return { elige, abrio, noAbrio, limpia, donde, busca, instalador, estado, cual: () => (puesta || dentro).commit };
}
module.exports = { novedades, mayor, DESDE };
