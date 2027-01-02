// «Canción nueva» limpia la canción y nada más. Todo dato que el estudio guarda en el navegador tiene que estar anotado: o es de la canción, o es de la persona.
const fs = require('fs'), path = require('path'), assert = require('assert'), root = path.join(__dirname, '..');
const PERSONA = ['s936_diario', 's936_pedales_mios_v1', 's936_sintes_mios_v1', 's936_loops_mios_v1', 's936_consola_retraso_v1', 's936_equipo_v1', 's936_entrada_v1', 's936_salida_v1', 's936_entrada_vista_v1', 's936_escritorio_colchon_v1', 's936_capas_gusto_v1', 's936_afinar_gusto_v1', 's936_estudio_tomas', 's936_nube_datos', 's936_nube_solo_aqui', 's936_legal_v1', 's936_tiple_afinacion',
  's936_consola_v1', 's936_consola_midi_v1', 's936_consola_voz_v1', 's936_looper_v1', 's936_looper_cancion_v1', 's936_looper_como_v1', 's936_looper_pedal_v1', 's936_caliope_equipo', 's936_caliope_modo', 's936_caliope_vio', 's936_caliope_voz',
  's936_escenario_equipo', 's936_visual_v1', 's936_app_v1', 's936_hoja_melodia_v1', 's936_ckpt_add_open', 's936_suite_area_v3', 's936_suite_fret_position_v33', 's936_suite_fret_positions_v34', 's936_suite_harmonic_view_v32', 's936_suite_harmonic_view_v33', 's936_suite_mode_v3'];
// Bases de datos y datos de la pestaña (sessionStorage): «Canción nueva» no los toca.
const APARTE = ['s936_bienvenida', 's936_diario_ya', 's936_grabando', 's936_caja', 's936_estudio', 's936_karaoke', 's936_libreria', 's936_motor', 's936_notas', 's936_nube', 's936_entro', 's936_new_author', 's936_new_title', 's936_open_template', 's936_repetir_v1'];

const store = new Map(), localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }, window = {};
new Function('window', 'localStorage', fs.readFileSync(path.join(root, 'js/song-voz.js'), 'utf8'))(window, localStorage);
const V = window.Studio936SongVoz, CANCION = V.SONG_KEYS;

const seen = new Map(), look = (dir, ok) => fs.existsSync(path.join(root, dir)) && fs.readdirSync(path.join(root, dir)).filter((f) => ok.test(f)).forEach((f) => { for (const m of fs.readFileSync(path.join(root, dir, f), 'utf8').matchAll(/s936_[a-z0-9_]+/g)) seen.set(m[0], dir + '/' + f); });
look('js', /\.js$/); look('cantalo', /\.js$/); fs.readdirSync(root).forEach((d) => look(d + '/src', /\.(js|jsx|mjs)$/));
const loose = [...seen].filter(([k]) => !k.startsWith('s936_library') && ![...CANCION, ...PERSONA, ...APARTE].includes(k));
assert.deepStrictEqual(loose, [], 'dato sin anotar: ¿es de la canción (js/song-voz.js, SONG_KEYS) o de la persona (aquí)?');
assert.deepStrictEqual(CANCION.filter((k) => PERSONA.includes(k)), []);

[...CANCION, ...PERSONA, 's936_library_v2', 's936_algo_que_nadie_anoto'].forEach((k) => store.set(k, 'x')); V.clear();
CANCION.forEach((k) => assert(!store.has(k), k + ' es de la canción y quedó'));
[...PERSONA, 's936_library_v2', 's936_algo_que_nadie_anoto'].forEach((k) => assert(store.has(k), 'se perdió ' + k));
assert(/Studio936SongVoz\.clear\(\)/.test(fs.readFileSync(path.join(root, 'js/app.js'), 'utf8')));
console.log('OK canción nueva: limpia ' + CANCION.length + ' datos de la canción y conserva ' + PERSONA.length + ' de la persona');
