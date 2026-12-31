(function(){
    'use strict';
    // Cambio 159: el idioma actual y su persistencia ahora viven en un solo
    // sitio — window.Studio936I18nCore (js/i18n-core.js, debe cargar antes
    // que este archivo). Este módulo sigue funcionando igual por fuera
    // (mismas funciones, mismo comportamiento) pero ya no guarda su propia
    // copia de localStorage — delega en el núcleo para no tener dos
    // fuentes de verdad del idioma.
    const Core = window.Studio936I18nCore || null;
    const LANG_KEY = Core ? Core.LANG_KEY : 'pianoComposerUiLangV15';
    let lang = Core ? Core.getLang() : (localStorage.getItem(LANG_KEY) || 'es');

    const sectionEsToEn = {
        'Introducción':'Introduction','Verso':'Verse','Verso 1':'Verse 1','Verso 2':'Verse 2','Verso 3':'Verse 3','Pre-coro':'Pre-chorus','Coro':'Chorus','Interludio':'Interlude','Solo':'Solo'
    };
    const sectionEnToEs = Object.fromEntries(Object.entries(sectionEsToEn).map(([k,v])=>[v,k]));

    const texts = {
        es: {
            toggle:'EN', htmlLang:'es', title:'Studio 936 Composer - MIDI + Diapasón + Routing + Afinación',
            version:'v25 · MIDI · Diapasón · Routing · Afinación',
            songAria:'Nombre de la canción', authorAria:'Autor de la canción', authorPlaceholder:'Autor / Compositor',
            styleTitle:'Tipo de música', instrumentTitle:'Instrumento guía', sectionTitle:'Sección de la canción',
            labels:{currentSection:'Sección actual', currentChord:'Acorde actual', selectedChord:'Acorde seleccionado', name:'Nombre', bass:'Bajo', chordNotes:'Notas del acorde', bars:'Compases', grooveVol:'Volumen groove', selectedNoteMap:'Mapa de notas de la sección seleccionada', key:'Tonalidad de esta sección', scale:'Escala', melody:'Melodía / solo de esta sección'},
            cardTitles:['Editor de progresión','Sección y melodía / solo','Guardar / compartir','Mapa de ritmos'],
            buttons:{start:'Start Groove', stop:'Stop Groove', playSong:'Escuchar canción', stopSong:'Stop canción', metroOn:'Metrónomo ON 🔊', metroOff:'Metrónomo OFF', soloOn:'Solo ON', soloOff:'Solo OFF', chordOn:'Acorde ON', chordOff:'Acorde OFF', save:'Guardar local', saved:'Guardado ✓', preview:'Escuchar', apply:'Aplicar', add:'Agregar acorde', dup:'Duplicar', del:'Borrar', resetSection:'Reset sección', resetAll:'Reset total', previewSolo:'Probar solo', generateSolo:'Sugerir frase', applySolo:'Guardar línea', clearSolo:'Limpiar línea', txt:'Bajar TXT', json:'Bajar JSON', copy:'Copiar', import:'Importar JSON', lyrics:'Letra / TAB', help:'Ayuda', saveLyrics:'Guardar letra', close:'Cerrar'},
            options:{
                styles:{funk:'Funk',rock:'Rock',ballad:'Balada',bossa:'Bossa Nova',jazz:'Jazz',blues:'Blues',pop:'Pop',bolero:'Bolero',salsa:'Salsa',cumbia:'Cumbia',reggae:'Reggae'},
                instruments:{piano:'Piano',epiano:'Piano eléctrico',guitar:'Guitarra española',ukulele:'Ukelele',organ:'Órgano',sax:'Saxo tenor',synth:'Sintetizador'},
                sections:{intro:'Introducción',verse:'Verso',verse1:'Verso 1',verse2:'Verso 2',verse3:'Verso 3',prechorus:'Pre-coro',chorus:'Coro',interlude:'Interludio',solo:'Solo'},
                scales:{minorPent:'Pentatónica menor',majorPent:'Pentatónica mayor',blues:'Blues',dorian:'Dórica',mixolydian:'Mixolidia',major:'Mayor',minor:'Menor natural'}
            },
            hints:{
                editor:'Notas: usa inglés o solfeo. Ejemplos: <b>C3 E3 G3 Bb3</b> o <b>Do3 Mi3 Sol3 Sib3</b>. Cada acorde puede durar 1, 2, 4 o más compases.',
                solo:'Cada sección tiene su propia melodía/solo. Formato: <b>C4:2</b> = nota C4 durante 2 semicorcheas. <b>R:2</b> = silencio. Sin número dura 2 semicorcheas.',
                save:'Auto-guardado local activo. Botón Guardar local = navegador actual. Respaldo real = Bajar JSON.'
            },
            styleHelp:{
                funk:'Funk: semicorcheas, contratiempos, ghost chords y bajo sincopado. Ideal para sentir acompañamiento rítmico.',
                rock:'Rock: pulso fuerte en negras/corcheas, bajo sólido y acordes más directos.',
                ballad:'Balada: acompañamiento abierto con arpegio. Menos golpes, más aire y sostén armónico.',
                bossa:'Bossa Nova: bajo alternado y acordes en síncopas suaves, tipo guitarra/piano brasileño.',
                jazz:'Jazz: comping con swing, walking bass simplificado y acordes desplazados.',
                blues:'Blues: sensación shuffle, bajo repetido y golpes de acorde con respuesta.',
                pop:'Pop: patrón estable, claro para componer melodías y probar progresiones rápido.',
                bolero:'Bolero: bajo lento con acordes suaves en contratiempo. Útil para balada latina, canción romántica y acompañamiento cantable.',
                salsa:'Salsa: tumbao simplificado para piano, con bajo anticipado y acordes sincopados. No reemplaza una clave completa, pero da el sabor para componer.',
                cumbia:'Cumbia: pulso bailable, bajo estable y acordes en respuesta. Muy útil para progresiones latinas sencillas.',
                reggae:'Reggae: acordes en off-beat, bajo con mucho espacio y sensación relajada.'
            },
            instrumentGuide:'Instrumento guía',
            modal:{lyricsTitle:'Letra + TAB de la canción', lyricsNote:'Escribe la letra por sección. El mapa armónico aparece arriba para ubicarte mientras compones.'}
        },
        en: {
            toggle:'ES', htmlLang:'en', title:'Studio 936 Composer - MIDI + Fretboard + Routing + Tuning',
            version:'v25 · MIDI · Fretboard · Routing · Tuning',
            songAria:'Song title', authorAria:'Song author', authorPlaceholder:'Author / Composer',
            styleTitle:'Music style', instrumentTitle:'Guide instrument', sectionTitle:'Song section',
            labels:{currentSection:'Current section', currentChord:'Current chord', selectedChord:'Selected chord', name:'Name', bass:'Bass', chordNotes:'Chord notes', bars:'Bars', grooveVol:'Groove volume', selectedNoteMap:'Note map of selected section', key:'Key of this section', scale:'Scale', melody:'Melody / solo for this section'},
            cardTitles:['Progression editor','Section and melody / solo','Save / share','Rhythm map'],
            buttons:{start:'Start Groove', stop:'Stop Groove', playSong:'Play full song', stopSong:'Stop song', metroOn:'Metronome ON 🔊', metroOff:'Metronome OFF', soloOn:'Solo ON', soloOff:'Solo OFF', chordOn:'Chord ON', chordOff:'Chord OFF', save:'Save local', saved:'Saved ✓', preview:'Preview', apply:'Apply', add:'Add chord', dup:'Duplicate', del:'Delete', resetSection:'Reset section', resetAll:'Reset all', previewSolo:'Test solo', generateSolo:'Suggest phrase', applySolo:'Save line', clearSolo:'Clear line', txt:'Download TXT', json:'Download JSON', copy:'Copy', import:'Import JSON', lyrics:'Lyrics / TAB', help:'Help', saveLyrics:'Save lyrics', close:'Close'},
            options:{
                styles:{funk:'Funk',rock:'Rock',ballad:'Ballad',bossa:'Bossa Nova',jazz:'Jazz',blues:'Blues',pop:'Pop',bolero:'Bolero',salsa:'Salsa',cumbia:'Cumbia',reggae:'Reggae'},
                instruments:{piano:'Piano',epiano:'Electric piano',guitar:'Spanish guitar',ukulele:'Ukulele',organ:'Organ',sax:'Tenor sax',synth:'Synthesizer'},
                sections:{intro:'Introduction',verse:'Verse',verse1:'Verse 1',verse2:'Verse 2',verse3:'Verse 3',prechorus:'Pre-chorus',chorus:'Chorus',interlude:'Interlude',solo:'Solo'},
                scales:{minorPent:'Minor pentatonic',majorPent:'Major pentatonic',blues:'Blues',dorian:'Dorian',mixolydian:'Mixolydian',major:'Major',minor:'Natural minor'}
            },
            hints:{
                editor:'Notes: use English names or solfege. Examples: <b>C3 E3 G3 Bb3</b> or <b>Do3 Mi3 Sol3 Sib3</b>. Each chord can last 1, 2, 4 or more bars.',
                solo:'Each section has its own melody/solo. Format: <b>C4:2</b> = C4 for 2 sixteenth-note steps. <b>R:2</b> = rest. Without a number, the app uses a short default duration.',
                save:'Local autosave is active. Save local = this browser only. Real backup = Download JSON.'
            },
            styleHelp:{
                funk:'Funk: sixteenth-note feel, syncopation, ghost chords and syncopated bass. Great for rhythmic comping.',
                rock:'Rock: strong pulse, solid bass and direct chord hits.',
                ballad:'Ballad: open arpeggio feel. Fewer hits, more space and harmonic support.',
                bossa:'Bossa Nova: alternating bass and soft syncopated chords, close to Brazilian guitar/piano comping.',
                jazz:'Jazz: swung comping, simplified walking bass and displaced chord hits.',
                blues:'Blues: shuffle feel, repeated bass and call-response chord hits.',
                pop:'Pop: stable pattern for quickly testing melodies and progressions.',
                bolero:'Bolero: slow bass with soft off-beat chords. Useful for Latin ballads and romantic songs.',
                salsa:'Salsa: simplified piano tumbao with anticipated bass and syncopated chord hits. It is not a full clave engine, but it gives you the flavor for writing.',
                cumbia:'Cumbia: danceable stable pulse, steady bass and response chords. Useful for simple Latin progressions.',
                reggae:'Reggae: off-beat chords, spacious bass and relaxed feel.'
            },
            instrumentGuide:'Guide instrument',
            modal:{lyricsTitle:'Song lyrics + TAB', lyricsNote:'Write lyrics per section. The harmonic map appears above so you can stay oriented while composing.'}
        }
    };

    // Cambio 159: los campos del "menú principal" (arriba) ya viven en el
    // núcleo central (js/i18n-core.js) — se pisan aquí con el valor real
    // de ahí, para que haya una sola fuente de verdad. El resto de
    // `texts` (labels del editor, hints, styleHelp, modal de ayuda/letra)
    // todavía no está migrado — sigue local, se hace en un paso aparte.
    if(Core){
        ['es','en'].forEach((code)=>{
            const t = texts[code];
            const c = Core.dict[code];
            if(!t || !c) return;
            t.toggle = c.lang.cycleLabel;
            t.htmlLang = c.app.htmlLang;
            t.title = c.app.title;
            t.version = c.app.version;
            t.songAria = c.song.titleAria;
            t.authorAria = c.song.authorAria;
            t.authorPlaceholder = c.song.authorPlaceholder;
            t.styleTitle = c.select.style.title;
            t.instrumentTitle = c.select.instrument.title;
            t.sectionTitle = c.select.section.title;
            t.options.styles = c.select.style.options;
            t.options.instruments = c.select.instrument.options;
            t.options.sections = c.select.section.options;
            t.buttons.start = c.buttons.start;
            t.buttons.stop = c.buttons.stop;
            t.buttons.playSong = c.buttons.playSong;
            t.buttons.stopSong = c.buttons.stopSong;
            t.buttons.metroOn = c.buttons.metroOn;
            t.buttons.metroOff = c.buttons.metroOff;
        });
    }

    function el(id){ return document.getElementById(id); }
    function q(sel, root=document){ return root.querySelector(sel); }
    function qa(sel, root=document){ return [...root.querySelectorAll(sel)]; }
    function T(){ return texts[lang] || texts.es; }
    function optionText(selectId, map){
        const s = el(selectId); if(!s) return;
        [...s.options].forEach(o => { if(map[o.value]) o.textContent = map[o.value]; });
    }
    function ensureLangButton(){
        if(el('langBtn')) return;
        const btn = document.createElement('button');
        btn.id = 'langBtn'; btn.type = 'button'; btn.className = 'lang-btn';
        btn.title = 'English / Español';
        const brand = q('.brand');
        if(brand) brand.appendChild(btn);
        btn.addEventListener('click', () => {
            lang = Core ? Core.cycleLang() : (lang === 'es' ? 'en' : 'es');
            if(!Core) localStorage.setItem(LANG_KEY, lang);
            applyLanguage();
        });
    }
    function hasIconChild(node){ return !!(node && node.querySelector && (node.querySelector('img') || node.querySelector('svg'))); }
    function isIconOnlyBtn(node){ return !!(node && node.classList && (node.classList.contains('icon-btn') || node.classList.contains('img-icon-btn'))); }
    function setTextById(id, value){ const node = el(id); safeText(node, value); }
    function safeText(node, value){
        if(!node) return;
        // Cambio 121/138: los botones que muestran un ícono (imagen o SVG:
        // Compose, Studio 936, Chart, Metrónomo, Play Piano, Start Groove,
        // Escuchar canción) o que son puramente decorativos (Ayuda) no
        // deben perder su ícono cada vez que este sistema de traducción
        // "reaplica" texto. Se actualiza solo su <span class="btn-label">
        // (o el primer <span> de respaldo si no tiene esa clase) — nunca
        // se toca el ícono.
        if(hasIconChild(node)){
            const sp = node.querySelector('.btn-label') || node.querySelector('span');
            if(sp && sp.textContent !== value) sp.textContent = value;
            return;
        }
        if(isIconOnlyBtn(node)) return;
        if(node.textContent !== value) node.textContent = value;
    }
    // Cambio 158: el botón Play comparte un solo elemento para 4 estados
    // (Tocar Sección / Parar Sección / Tocar canción / Parar Canción) — el
    // tooltip debe reflejar el estado real, no un texto fijo. Se llama
    // tanto al cambiar de idioma como cada vez que el botón cambia de
    // estado (via setButtonState, enganchado al click de playBtn).
    function updatePlayBtnTip(){
        const playBtn = el('playBtn');
        if(!playBtn) return;
        const tips = Core ? Core.dict[lang].play : (lang === 'en'
            ? {section:{play:'Play Session', stop:'Stop Session'}, song:{play:'Play Song', stop:'Stop Song'}}
            : {section:{play:'Tocar Sección', stop:'Parar Sección'}, song:{play:'Tocar canción', stop:'Parar Canción'}});
        let tip;
        if(playBtn.classList.contains('btn-all')){
            tip = playBtn.classList.contains('btn-song-active') ? tips.song.stop : tips.song.play;
        } else {
            tip = playBtn.classList.contains('btn-stop') ? tips.section.stop : tips.section.play;
        }
        playBtn.setAttribute('data-tip', tip);
    }
    // La canción también para sola al llegar al final: el letrero sigue al botón, no al clic.
    let playWatch = null;
    function watchPlayBtn(){
        const playBtn = el('playBtn');
        if(playWatch || !playBtn || !window.MutationObserver) return;
        playWatch = new MutationObserver(updatePlayBtnTip);
        playWatch.observe(playBtn, {attributes:true, attributeFilter:['class']});
    }
    function setButtonState(){
        watchPlayBtn();
        const t = T().buttons;
        const playBtn = el('playBtn');
        if(playBtn) safeText(playBtn, playBtn.classList.contains('btn-stop') ? t.stop : t.start);
        updatePlayBtnTip();
        const playSongBtn = el('playSongBtn');
        if(playSongBtn) safeText(playSongBtn, playSongBtn.classList.contains('active') ? t.stopSong : t.playSong);
        const metroBtn = el('metroBtn');
        if(metroBtn) safeText(metroBtn, metroBtn.classList.contains('active') ? t.metroOn : t.metroOff);
        const soloBtn = el('soloBtn');
        if(soloBtn) safeText(soloBtn, soloBtn.classList.contains('active') ? t.soloOn : t.soloOff);
        const chordBtn = el('chordHoldBtn');
        if(chordBtn) safeText(chordBtn, chordBtn.classList.contains('active') ? t.chordOn : t.chordOff);
        const saveBtn = el('saveBtn');
        if(saveBtn) safeText(saveBtn, /✓/.test(saveBtn.textContent) ? t.saved : t.save);
        const map = {previewBtn:t.preview, applyBtn:t.apply, addBtn:t.add, dupBtn:t.dup, deleteBtn:t.del, resetSectionBtn:t.resetSection, resetAllBtn:t.resetAll, previewSoloBtn:t.previewSolo, generateSoloBtn:t.generateSolo, applySoloBtn:t.applySolo, clearSoloBtn:t.clearSolo, txtBtn:t.txt, jsonBtn:t.json, copyBtn:t.copy, importBtn:t.import, lyricsBtn:t.lyrics, helpBtn:t.help, saveLyricsBtn:t.saveLyrics, closeLyricsBtn:t.close, closeHelpBtn:t.close};
        Object.entries(map).forEach(([id,txt])=>setTextById(id,txt));
    }
    function translateStaticAreas(){
        const t = T();
        document.documentElement.lang = t.htmlLang;
        document.title = t.title;
        const version = q('.brand small'); if(version) version.textContent = t.version;
        const btn = el('langBtn'); if(btn) btn.textContent = t.toggle;
        const title = el('songTitle'); if(title) title.setAttribute('aria-label', t.songAria);
        const author = el('songAuthor'); if(author){ author.setAttribute('aria-label', t.authorAria); author.placeholder = t.authorPlaceholder; }
        const style = el('styleSelect'); if(style) style.title = t.styleTitle;
        const instr = el('instrumentSelect'); if(instr) instr.title = t.instrumentTitle;
        const section = el('sectionSelect'); if(section) section.title = t.sectionTitle;
        updatePlayBtnTip();
        // Cambio 159: tooltips de los íconos principales, ahora sourced
        // directamente del núcleo central (icons.*) — agregar un idioma
        // nuevo ahí ya los cubre, sin tocar esta línea.
        const icons = Core ? Core.dict[lang].icons : null;
        const composeTip = el('composeToggleBtn'); if(composeTip) composeTip.setAttribute('data-tip', icons ? icons.compose : (lang==='en'?'Compose':'Componer'));
        const studioTip = el('studioToggleBtn'); if(studioTip) studioTip.setAttribute('data-tip', icons ? icons.studio : 'Studio 936');
        const tableroTip = el('tableroBtn'); if(tableroTip) tableroTip.setAttribute('data-tip', icons ? icons.chart : (lang==='en'?'Chart & Practice':'Chart y Practicar'));
        const mixerTip = el('channelMixerBtn'); if(mixerTip) mixerTip.setAttribute('data-tip', icons ? icons.mixer : (lang==='en'?'Mixer':'Mezclador'));
        const libraryTip = el('libraryBtn'); if(libraryTip) libraryTip.setAttribute('data-tip', icons ? icons.library : (lang==='en'?'Library':'Librería'));
        // Cambio 160: la opción "Canción completa" del selector de sección
        // vivía como texto fijo en el HTML, sin conexión al idioma — se
        // traduce aquí buscando la opción por su value (__song__), sin
        // tocar la lógica que depende de ese value.
        const fullSongOpt = q('#sectionSelect option[value="__song__"]');
        if(fullSongOpt && Core) fullSongOpt.textContent = Core.dict[lang].select.section.fullSong;
        window.Studio936Tono?.paint?.(); // «Clave: Am» en el idioma elegido
        // Cambio 160: el tooltip de Play Piano se generaba UNA sola vez al
        // crear el botón (ensureZoomButton, en app.js) y nunca se volvía a
        // tocar — quedaba congelado en el idioma que estuviera activo en
        // ese momento. Se refresca aquí cada vez que cambia el idioma.
        const pianoZoomBtn = el('pianoZoomBtn');
        if(pianoZoomBtn && Core){
            const zoomLabel = Core.t('icons.pianoZoom');
            pianoZoomBtn.setAttribute('data-tip', zoomLabel);
            const fallbackSpan = pianoZoomBtn.querySelector('span');
            if(fallbackSpan) fallbackSpan.textContent = zoomLabel;
        }
        optionText('styleSelect', t.options.styles);
        optionText('instrumentSelect', t.options.instruments);
        optionText('sectionSelect', t.options.sections);
        optionText('soloScale', t.options.scales);

        const smalls = qa('.label-small');
        if(smalls[0]) smalls[0].textContent = t.labels.currentSection;
        if(smalls[1]) smalls[1].textContent = t.labels.currentChord;
        const cards = qa('.editor > .card');
        if(cards[0]){
            const h = q('h3', cards[0]); if(h) h.textContent = t.cardTitles[0];
            const labels = qa('.field label', cards[0]);
            [t.labels.selectedChord,t.labels.name,t.labels.bass,t.labels.chordNotes,t.labels.bars,t.labels.grooveVol].forEach((txt,i)=>{ if(labels[i]) labels[i].textContent=txt; });
            const hint = q('.hint', cards[0]); if(hint) hint.innerHTML = t.hints.editor;
            const noteLabel = q('.note-map-box .label-small', cards[0]); if(noteLabel) noteLabel.textContent = t.labels.selectedNoteMap;
        }
        if(cards[1]){
            const h = q('h3', cards[1]); if(h) h.textContent = t.cardTitles[1];
            const labels = qa('.field label', cards[1]);
            [t.labels.key,t.labels.scale,t.labels.melody].forEach((txt,i)=>{ if(labels[i]) labels[i].textContent=txt; });
            const hint = q('.hint', cards[1]); if(hint) hint.innerHTML = t.hints.solo;
        }
        if(cards[2]){
            const h3 = qa('h3', cards[2]);
            if(h3[0]) h3[0].textContent = t.cardTitles[2];
            if(h3[1]) h3[1].textContent = t.cardTitles[3];
            const saveStatus = el('saveStatus'); if(saveStatus && /Auto|Local autosave|auto-guardado/i.test(saveStatus.textContent)) saveStatus.textContent = t.hints.save;
        }
        const lyricsTitle = q('#lyricsModal h2'); if(lyricsTitle) lyricsTitle.textContent = t.modal.lyricsTitle;
        const lyricsNote = q('#lyricsModal .arrangement-note'); if(lyricsNote) lyricsNote.textContent = t.modal.lyricsNote;
        setButtonState();
        translateDynamicText();
        refreshStyleHelp();
    }
    function translateWordBlocks(s){
        if(!s) return s;
        const from = lang === 'en' ? sectionEsToEn : sectionEnToEs;
        Object.entries(from).forEach(([a,b]) => { s = s.replaceAll(a,b); });
        if(lang === 'en'){
            return s
                .replaceAll('Parte:', 'Part:')
                .replaceAll('Canción completa', 'Full song')
                .replaceAll('Compás', 'Bar')
                .replaceAll('Paso', 'Step')
                .replaceAll('Mostrando:', 'Showing:')
                .replaceAll('acorde(s)', 'chord(s)')
                .replaceAll('Bajo', 'Bass')
                .replaceAll('Notas', 'Notes')
                .replaceAll('compás(es)', 'bar(s)')
                .replaceAll('compases', 'bars')
                .replaceAll('comp.', 'bar(s)')
                .replaceAll('Modo manual', 'Manual mode')
                .replaceAll('Acorde', 'Chord');
        }
        return s
            .replaceAll('Part:', 'Parte:')
            .replaceAll('Full song', 'Canción completa')
            .replaceAll('Bar', 'Compás')
            .replaceAll('Step', 'Paso')
            .replaceAll('Showing:', 'Mostrando:')
            .replaceAll('chord(s)', 'acorde(s)')
            .replaceAll('Bass', 'Bajo')
            .replaceAll('Notes', 'Notas')
            .replaceAll('bar(s)', 'comp.')
            .replaceAll('Manual mode', 'Modo manual')
            .replaceAll('Chord', 'Acorde');
    }
    function translateDynamicText(){
        ['sectionLabel','measureLabel','chordLabel','currentPartTag','editorSectionBadge'].forEach(id=>{
            const n = el(id); if(n){ const v = translateWordBlocks(n.textContent); safeText(n, v); }
        });
        qa('.row-sub,.bars-pill,.map-line,.lyric-box label').forEach(n => { const v = translateWordBlocks(n.textContent); safeText(n, v); });
        qa('.lyric-box textarea').forEach(ta => {
            const section = ta.dataset.lyricSection;
            if(section && T().options.sections[section]) ta.placeholder = (lang === 'en' ? 'Lyrics for ' : 'Letra para ') + T().options.sections[section] + '...';
        });
        const mapTitle = q('#lyricsMap h3');
        if(mapTitle) mapTitle.textContent = lang === 'en' ? 'Harmonic / note map of the song' : 'Mapa armónico / notas de la canción';
    }
    function refreshStyleHelp(){
        const styleSelect = el('styleSelect'); const instrumentSelect = el('instrumentSelect'); const help = el('styleHelp');
        if(!styleSelect || !instrumentSelect || !help) return;
        const st = styleSelect.value || 'funk'; const inst = instrumentSelect.value || 'piano';
        help.textContent = (T().styleHelp[st] || T().styleHelp.funk) + ' · ' + T().instrumentGuide + ': ' + (T().options.instruments[inst] || inst) + '.';
    }

    function preventTouchContextMenu(){
        const block = e => {
            if(e.target && e.target.closest && e.target.closest('.keyboard,.key,#pianoContainer')){
                e.preventDefault();
            }
        };
        document.addEventListener('contextmenu', block, {capture:true});
        document.addEventListener('selectstart', block, {capture:true});
        document.addEventListener('dragstart', block, {capture:true});
        document.addEventListener('gesturestart', block, {capture:true});
        document.addEventListener('pointerdown', e => {
            if(e.pointerType !== 'mouse' && e.target && e.target.closest && e.target.closest('.keyboard,.key,#pianoContainer')) e.preventDefault();
        }, {capture:true});
    }

    function applyRuntimeText(){ setButtonState(); translateDynamicText(); refreshStyleHelp(); }
    let scheduled = false;
    let applying = false;
    function scheduleApply(){
        if(scheduled || applying) return;
        scheduled = true;
        requestAnimationFrame(()=>{ scheduled = false; applying = true; applyRuntimeText(); applying = false; });
    }
    function attachReapplyHooks(){
        ['sectionSelect','styleSelect','instrumentSelect','chordSelect','playBtn','playSongBtn','metroBtn','soloBtn','chordHoldBtn','lyricsBtn','helpBtn'].forEach(id=>{
            const n = el(id); if(n) ['click','change','input'].forEach(evt=>n.addEventListener(evt,()=>setTimeout(scheduleApply,40)));
        });
        const target = q('.status-bar');
        if(target && 'MutationObserver' in window){
            new MutationObserver(()=>scheduleApply()).observe(target,{childList:true,subtree:true,characterData:true});
        }
    }
    function applyLanguage(){ applying = true; translateStaticAreas(); applying = false; }

    function bindLanguage(helpers){
        void helpers;
        ensureLangButton();
        preventTouchContextMenu();
        attachReapplyHooks();
        setTimeout(applyLanguage, 80);
    }

    window.Studio936I18n = {
        currentLang: () => lang,
        applyLanguage: (helpers) => { void helpers; applyLanguage(); },
        cycleLanguage: (helpers) => {
            void helpers;
            lang = Core ? Core.cycleLang() : (lang === 'es' ? 'en' : 'es');
            if(!Core) localStorage.setItem(LANG_KEY, lang);
            applyLanguage();
        },
        bindLanguage
    };
})();
