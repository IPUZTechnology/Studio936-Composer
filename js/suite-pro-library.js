// Studio 936 Composer — Librería / "936 Player" (Cambio 228)
//
// QUÉ ES: el mismo módulo unificado del Cambio 165/166 (Composiciones,
// Audios, YouTube, Géneros, Recientes — con migración de los dos
// sistemas viejos que nunca se hablaban entre sí), ahora con el diseño
// real de reproductor retro (LCD + ecualizador animado + transporte)
// que se mostró como prototipo — ya no es solo la lógica de por debajo,
// es la piel completa.
//
// Nombre: el botón de la barra sigue diciendo "Librería" (el concepto
// de "aquí guardo mis cosas" no se pierde) — al abrirlo, el panel
// revela "936 PLAYER" como la sorpresa/identidad del reproductor.
//
// LÍMITE TÉCNICO HONESTO (sigue igual): los navegadores no recuerdan
// archivos de audio del disco entre sesiones — solo el título/autor.
// "Recordar una carpeta" (File System Access API) sigue anotado como
// mejora aparte.
//
// NO incluye: descarga/extracción de audio de YouTube (viola sus
// términos de servicio) — Favoritos de YouTube se ve embebido con el
// reproductor OFICIAL de YouTube (iframe), nunca se procesa el audio.

(function(){
    'use strict';

    const STORE_KEY = 's936_library_v2';
    const MIGRATION_FLAG = 's936_library_v2_migrated';
    const VIEW_MODE_KEY = 's936_library_view_mode';
    const RECENT_TYPE_FILTER_KEY = 's936_library_recent_type';
    const RECENT_SORT_KEY = 's936_library_recent_sort';
    const STAGE_VIEW_KEY = 's936_library_stage_view';
    const STAGE_FILTERS_KEY = 's936_library_stage_filters';
    const OLD_COMPOSITIONS_KEY = 'studio936ComposerLibraryV18';
    const OLD_AUDIO_META_KEY = 's936_library_meta_v1';
    const PANEL_ID = 's936LibraryPanel';

    let store = null;
    let activeTab = 'recent';
    // Cambio 219: al entrar al Mini Player se muestra la fuente que de
    // verdad está activa (Rockola, MP3 o Composición), aunque el usuario
    // hubiera navegado a Recientes. Al restaurar vuelve a su pestaña previa.
    let tabBeforeMini = null;
    let viewMode = localStorage.getItem(VIEW_MODE_KEY) === 'list' ? 'list' : 'grid';
    let activeGenreFilter = null;
    let activePlaylistFilter = null;
    let activeAlbumFilter = null; // Cambio 188: solo aplica en la pestaña Composiciones
    let searchQuery = '';
    // Cambio 226: Recientes deja de ser una cuadrícula genérica y pasa a
    // ser la puerta de continuidad del 936 Player. Filtro y orden quedan
    // recordados entre aperturas, sin alterar las demás pestañas.
    let recentTypeFilter = localStorage.getItem(RECENT_TYPE_FILTER_KEY) || 'all';
    let recentSortMode = localStorage.getItem(RECENT_SORT_KEY) || 'recent';
    let stageViewMode = localStorage.getItem(STAGE_VIEW_KEY) || 'portfolio'; // portfolio | private | saved | collab
    let stageFilters = (() => {
        const defaults = { genre:'all', source:'all', visibility:'all', collab:false, sort:'recent' };
        try { return { ...defaults, ...(JSON.parse(localStorage.getItem(STAGE_FILTERS_KEY) || '{}') || {}) }; }
        catch(_) { return defaults; }
    })();
    let stageSpotlightIndex = 0;
    let stageSpotlightTimer = null;
    let audioObjectURLs = {};
    let currentPlayingId = null;   // id de audio sonando (de store.audios)
    let currentPlayingComp = null; // id de composición cuyo preview está sonando (mismo audio, distinta procedencia)
    let currentYoutubeId = null;   // favorito mostrado en el embed
    let ytAutoplayNext = false;    // si el próximo embed debe iniciar sonando (solo tras elegir a mano)
    let windowState = 'normal';    // normal | maximized | mini

    // ---------------------------------------------------------------
    // Fase A: cuentas de usuario (Escenario) — conecta con el backend
    // real (Cloudflare Worker + D1 + better-auth) construido aparte.
    // ---------------------------------------------------------------
    const S936_API_BASE = 'https://studio936-escenario-api.ripuz.workers.dev';
    let storeWake; const storeReady = new Promise((ok) => { storeWake = ok; });   // la Librería ya se leyó completa
    let currentUser = null; // { id, name, email } cuando hay sesión activa

    // Cambio 248: aviso visible en pantalla (nunca DevTools) de si algo se
    // sincronizó con la nube o no, y por qué. Antes s936PushComposition /
    // s936UpdateCloudComposition fallaban 100% en silencio (catch vacío) —
    // imposible de diagnosticar sin abrir Network. Este aviso es chiquito,
    // NO bloqueante (no pide clic, se borra solo a los ~3.5s), abajo a la
    // derecha, para no interrumpir el trabajo.
    function s936CloudToast(message, ok){
        try {
            const box = document.createElement('div');
            box.textContent = message;
            box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;' +
                'background:linear-gradient(180deg,#161b1d,#0d1112);' +
                'border:1px solid ' + (ok ? 'rgba(0,255,204,.55)' : 'rgba(255,120,120,.6)') + ';' +
                'color:' + (ok ? '#8ffce0' : '#ffb5b5') + ';' +
                'padding:10px 14px;border-radius:10px;font-size:.74rem;font-weight:700;' +
                'max-width:320px;line-height:1.4;box-shadow:0 12px 30px rgba(0,0,0,.45);' +
                'opacity:0;transform:translateY(6px);transition:opacity .25s,transform .25s;';
            document.body.appendChild(box);
            requestAnimationFrame(() => { box.style.opacity = '1'; box.style.transform = 'translateY(0)'; });
            setTimeout(() => {
                box.style.opacity = '0';
                box.style.transform = 'translateY(6px)';
                setTimeout(() => box.remove(), 300);
            }, 3500);
        } catch(_) { /* nunca romper el flujo por un aviso */ }
    }

    async function s936CheckSession(){
        try {
            const resp = await fetch(S936_API_BASE + '/api/me', { credentials: 'include' });
            currentUser = resp.ok ? (await resp.json()).user : null;
        } catch(_) {
            currentUser = null;
        }
        updateAccountButton();
        if(currentUser) s936SyncCompositionsOnLogin();
    }

    async function s936Login(email, password){
        const resp = await fetch(S936_API_BASE + '/api/auth/sign-in/email', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await resp.json().catch(() => ({}));
        if(!resp.ok) throw new Error(data.message || 'Correo o contraseña incorrectos.');
        currentUser = data.user;
        updateAccountButton();
        s936SyncCompositionsOnLogin();
        return data;
    }

    async function s936Register(name, email, password){
        const resp = await fetch(S936_API_BASE + '/api/auth/sign-up/email', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });
        const data = await resp.json().catch(() => ({}));
        if(!resp.ok) throw new Error(data.message || 'No se pudo crear la cuenta.');
        currentUser = data.user;
        updateAccountButton();
        s936SyncCompositionsOnLogin();
        return data;
    }

    async function s936Logout(){
        try {
            await fetch(S936_API_BASE + '/api/auth/sign-out', { method: 'POST', credentials: 'include' });
        } catch(_) { /* si falla la petición, igual cerramos sesión localmente */ }
        currentUser = null; lastSync = 0; cloudFailed = false;
        updateAccountButton();
    }

    // ---------------------------------------------------------------
    // La nube. Si no hay sesión o falla la red, la aplicación sigue igual con
    // lo guardado en el equipo; nunca se bloquea por un problema de conexión.
    // ---------------------------------------------------------------
    // Al cargar la página: sin esto la sesión solo se reconocía al abrir la
    // Librería, y guardar antes dejaba la canción fuera de la nube.
    setTimeout(s936CheckSession, 0);

    // Qué sube, qué baja y qué se conserva lo decide js/nube.js. Aquí se habla con la nube,
    // siempre de a una cosa a la vez (cloudQueue), y se avisa solo cuando pasa algo.
    const Nube = window.Studio936Nube;
    const SYNC_EVERY = 2 * 60 * 1000;
    const SAVE_CHECK = 5000;     // antes de subir un guardado se mira si otro equipo la cambió
    let cloudQueue = Promise.resolve();
    let cloudBusy = false;       // hay algo subiendo o bajando
    let cloudFailed = false;     // el último intento no pudo
    let cloudTimer = null, lastSync = 0;
    const statePrints = new WeakMap();
    const inQueue = (fn) => { const p = cloudQueue.then(fn, fn); cloudQueue = p.catch((e) => console.warn('nube', e)); return p; };

    async function cloudCall(path, method, body){
        try {
            const resp = await fetch(S936_API_BASE + path, Object.assign({ method: method || 'GET', credentials:'include' },
                body ? { headers:{ 'Content-Type':'application/json' }, body } : {}));
            return { ok:resp.ok, status:resp.status, data:await resp.json().catch(() => null) };
        } catch(_) { return { ok:false, status:0, data:null }; }
    }

    // Sube una canción y anota la huella de lo que quedó arriba.
    async function cloudPut(item, isNew){
        const sent = Nube.print(item), id = encodeURIComponent(item.id), body = JSON.stringify(item), who = currentUser && currentUser.id;
        if(!who) return false;
        let r = isNew ? await cloudCall('/api/compositions', 'POST', body) : await cloudCall('/api/compositions/' + id, 'PUT', body);
        if(!isNew && r.status === 404) r = await cloudCall('/api/compositions', 'POST', body);
        // "Nueva" que en realidad ya había llegado (se cortó la respuesta la vez pasada).
        else if(isNew && !r.ok && r.status) r = await cloudCall('/api/compositions/' + id, 'PUT', body);
        if(r.status === 401 && currentUser && currentUser.id === who){ currentUser = null; updateAccountButton(); }
        if(r.ok){ const book = Nube.open(who); book.base[item.id] = sent; delete book.off[item.id]; Nube.save(book, true); }
        return r.ok;
    }

    // Una vuelta completa: mira la nube, trae lo nuevo, sube lo que falta. Devuelve lo que subió.
    async function cloudRound(){
        await storeReady;
        if(!currentUser) return [];
        const who = currentUser.id, r = await cloudCall('/api/compositions');
        if(!currentUser || currentUser.id !== who) return [];
        if(!r.ok || !r.data || !Array.isArray(r.data.compositions)){
            if(r.status === 401){ currentUser = null; updateAccountButton(); }
            cloudFailed = true; return [];
        }
        const book = Nube.open(who), todo = Nube.plan(store.compositions, r.data.compositions, book, Nube.others(book));
        const push = [], got = [], doubled = [], find = (id) => store.compositions.find(x => x.id === id);
        let changed = false;
        todo.forEach((t) => {
            const mine = find(t.id);
            if(t.do === 'same') book.base[t.id] = Nube.print(mine);
            if(t.do === 'push' || t.do === 'both'){ if(t.cloud) Nube.mergeTakes(t.cloud, mine); }
            if(t.do === 'push') push.push([mine, !!t.isNew]);
            if(t.do === 'add'){ store.compositions.push(t.cloud); book.base[t.id] = Nube.print(t.cloud); got.push(t.cloud); changed = true; }
            if(t.do === 'take'){
                Object.assign(mine, t.cloud); book.base[t.id] = Nube.print(mine); got.push(mine); changed = true;
                if(getCurrentOpenCompositionId() === t.id) s936CloudToast('"' + mine.title + '" cambió en otro equipo. Ábrela de nuevo para ver lo último.', true);
            }
            if(t.do === 'both'){
                const wasOpen = getCurrentOpenCompositionId() === t.id;
                mine.id = uid('c'); mine.title += ' (versión de este equipo)'; mine.updated = Date.now();
                store.compositions.push(t.cloud); book.base[t.id] = Nube.print(t.cloud);
                if(wasOpen) setCurrentOpenCompositionId(mine.id);
                push.push([mine, true]); doubled.push(t.cloud.title); changed = true;
            }
            if(t.do === 'off'){ delete book.base[t.id]; book.off[t.id] = Nube.print(mine); }
            if(t.do === 'forget') book.gone = book.gone.filter(id => id !== t.id);
        });
        Nube.save(book, true);
        if(changed){ saveStore(); render(); }
        let failed = 0; const sent = [];
        for(const [item, isNew] of push){
            if(!store.compositions.includes(item)) continue;
            if(await cloudPut(item, isNew)) sent.push(item); else failed++;
            if(!currentUser) break;
        }
        for(const t of todo.filter(x => x.do === 'delete')){
            if(await cloudErase(t.id)) continue; failed++;
        }
        cloudFailed = failed > 0; lastSync = Date.now();
        const many = (n, one, more) => n === 1 ? one : n + ' ' + more;
        if(doubled.length) s936CloudToast('"' + doubled[0] + '"' + (doubled.length > 1 ? ' y otras ' + (doubled.length - 1) : '') + ' cambió aquí y en otro equipo. Guardé las dos versiones.', true);
        else if(sent.length) s936CloudToast(many(sent.length, '"' + sent[0].title + '" quedó en la nube.', 'canciones quedaron en la nube.'), true);
        else if(got.length) s936CloudToast(many(got.length, '"' + got[0].title + '" llegó de la nube.', 'canciones llegaron de la nube.'), true);
        if(failed) s936CloudToast(many(failed, 'Un cambio no llegó', 'cambios no llegaron') + ' a la nube. Sigue guardado aquí y se vuelve a intentar solo.', false);
        return sent;
    }

    async function cloudErase(id){
        const who = currentUser && currentUser.id; if(!who) return false;
        const r = await cloudCall('/api/compositions/' + encodeURIComponent(id), 'DELETE');
        if(!r.ok && r.status !== 404) return false;
        const book = Nube.open(who); book.gone = book.gone.filter(x => x !== id); delete book.base[id]; delete book.off[id]; Nube.save(book, true);
        return true;
    }

    const busy = (fn) => inQueue(async () => { cloudBusy = true; paintCloud(); try { return await fn(); } finally { cloudBusy = false; paintCloud(); } });

    async function s936SyncCompositionsOnLogin(){
        clearTimeout(cloudTimer);
        const sent = await busy(cloudRound);
        // Las grabaciones de lo que acaba de subir.
        for(const item of sent || []) await s936SyncTakes(item, null);
    }

    // Guardar: si hace rato no se mira la nube, primero se revisa que otro equipo no la haya cambiado.
    async function s936UpdateCloudComposition(item, quiet){
        if(!currentUser){ if(!quiet) s936CloudToast('"' + (item.title || 'La canción') + '" quedó guardada en este equipo. Inicia sesión para tenerla también en la nube.', false); return false; }
        return busy(async () => {
            await storeReady;
            if(Date.now() - lastSync > SAVE_CHECK) await cloudRound();
            if(!currentUser || !store.compositions.includes(item)) return false;
            const book = Nube.open(currentUser.id);
            if(Nube.others(book).has(item.id)){ s936CloudToast('"' + item.title + '" es de otra cuenta. Duplícala para tenerla en la tuya.', false); return false; }
            if(book.base[item.id] === Nube.print(item)) return true;
            const ok = await cloudPut(item, !book.base[item.id] && !book.off[item.id]);
            cloudFailed = !ok;
            if(!ok) s936CloudToast('"' + item.title + '" no llegó a la nube. Quedó guardada aquí y se vuelve a intentar solo.', false);
            else if(!quiet) s936CloudToast('"' + item.title + '" quedó en la nube.', true);
            return ok;
        });
    }

    async function s936DeleteCloudComposition(id){
        const book = Nube.open(currentUser && currentUser.id);
        if(!book.gone.includes(id)) book.gone.push(id);
        delete book.base[id]; delete book.off[id]; Nube.save(book, !!currentUser);
        if(currentUser) await busy(async () => { if(!await cloudErase(id)) cloudFailed = true; });
    }

    // En qué está cada canción: 'nube', 'aqui' (falta subir), 'fuera' (la borraron en otro equipo) u 'otra' (otra cuenta).
    function cloudStates(){
        const book = Nube.open(currentUser && currentUser.id), other = Nube.others(book);
        return (item) => {
            const key = [item.title, item.author, item.genre, item.albumId, (item.playlists || []).join(), item.previewAudioId, item.status, item.updated].join('|');
            let c = statePrints.get(item);
            if(!c || c.key !== key || c.project !== item.project){ c = { key, project:item.project, print:Nube.print(item) }; statePrints.set(item, c); }
            return other.has(item.id) ? 'otra' : book.base[item.id] === c.print ? 'nube' : book.off[item.id] === c.print ? 'fuera' : 'aqui';
        };
    }
    // Cualquier cambio de la Librería (nombre, copia, álbum, listas…) sube solo un momento después.
    function cloudSoon(ms){
        clearTimeout(cloudTimer);
        cloudTimer = setTimeout(() => {
            if(!currentUser || navigator.onLine === false) return;
            const state = cloudStates();
            if(cloudFailed || Nube.open(currentUser.id).gone.length || store.compositions.some(x => state(x) === 'aqui')) s936SyncCompositionsOnLogin();
        }, ms || 1500);
    }
    window.addEventListener('online', () => currentUser ? cloudSoon(800) : s936CheckSession());
    // Al volver a la aplicación se mira si otro equipo guardó algo.
    document.addEventListener('visibilitychange', () => { if(!document.hidden && currentUser && Date.now() - lastSync > SYNC_EVERY) s936SyncCompositionsOnLogin(); });
    setInterval(() => { if(cloudFailed && !document.hidden) cloudSoon(1); }, 60000);

    const CLOUD_ICON = { nube:'<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.1 4.5 4.5 0 0 0 7 18Z"/><path d="m9.5 13.2 1.9 1.9 3.4-3.6"/>',
        aqui:'<rect x="4" y="5" width="16" height="11" rx="1.6"/><path d="M9 20h6M12 16v4"/>', sube:'<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.1 4.5 4.5 0 0 0 7 18Z"/><path d="M12 15.5v-4.6m-2 1.9 2-2 2 2"/>' };
    CLOUD_ICON.fuera = CLOUD_ICON.otra = CLOUD_ICON.aqui;
    const CLOUD_TEXT = { nube:'En la nube', aqui:'Solo en este equipo', sube:'Subiendo', fuera:'La borraron en otro equipo. Aquí se conserva; si la guardas, vuelve a la nube', otra:'Es de otra cuenta. Duplícala para tenerla en la tuya' };
    function cloudMark(kind){
        const n = el('span', 's936lib-cloud is-' + kind);
        n.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + CLOUD_ICON[kind] + '</svg>';
        n.title = CLOUD_TEXT[kind]; n.setAttribute('role', 'img'); n.setAttribute('aria-label', CLOUD_TEXT[kind]);
        return n;
    }
    // Una sola línea, arriba de las composiciones: qué está a salvo y qué falta.
    function buildCloudBar(){
        const state = cloudStates(), count = { nube:0, aqui:0, fuera:0, otra:0 };
        store.compositions.forEach(x => count[state(x)]++);
        const n = count.aqui, songs = (k) => k === 1 ? '1 canción' : k + ' canciones';
        const kind = cloudBusy ? 'sube' : n ? 'aqui' : 'nube';
        const bar = el('div', 's936lib-cloudbar is-' + kind); bar.setAttribute('role', 'status');
        const text = !store.compositions.length ? 'Tus canciones se guardan en este equipo' + (currentUser ? ' y en la nube.' : '. Inicia sesión para tenerlas también en la nube.')
            : cloudBusy ? 'Poniendo al día la nube…'
            : !currentUser ? (n ? songs(n) + ' solo en este equipo.' : 'Todo está en la nube.') + ' Inicia sesión para ' + (n ? (n === 1 ? 'ponerla' : 'ponerlas') + ' a salvo.' : 'seguir guardando ahí.')
            : n ? songs(n) + ' sin subir. Se intenta de nuevo solo.' : 'Todo está en la nube.';
        bar.append(cloudMark(kind), el('span', 's936lib-cloudtext', text));
        if(!cloudBusy && (!currentUser || n)){
            const b = el('button', 's936lib-actionbtn', currentUser ? 'Subir ahora' : 'Iniciar sesión');
            b.onclick = (e) => { e.stopPropagation(); currentUser ? s936SyncCompositionsOnLogin() : openAccountPopover(b); };
            bar.append(b);
        }
        return bar;
    }
    function paintCloud(){
        const panel = document.getElementById(PANEL_ID); if(!panel) return;
        const old = panel.querySelector('.s936lib-cloudbar'); if(old) old.replaceWith(buildCloudBar());
        const state = cloudStates(), byId = new Map(store.compositions.map(x => [x.id, x]));
        panel.querySelectorAll('.s936lib-cloud[data-song]').forEach((n) => { const x = byId.get(n.dataset.song); if(!x) return; const m = cloudMark(state(x)); m.dataset.song = x.id; n.replaceWith(m); });
    }

    function updateAccountButton(){
        const btn = document.getElementById(PANEL_ID + 'AccountBtn');
        if(!btn) return;
        btn.textContent = currentUser ? (currentUser.name || currentUser.email) : 'Iniciar sesión';
        btn.classList.toggle('is-logged-in', !!currentUser);
        paintCloud();
    }

    let accountPopoverEl = null;
    function closeAccountPopover(){
        if(accountPopoverEl){ accountPopoverEl.remove(); accountPopoverEl = null; }
    }
    function openAccountPopover(anchorEl){
        if(accountPopoverEl){ closeAccountPopover(); return; }
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
        pop.style.width = '280px';

        if(currentUser){
            // Ya hay sesión — mostrar quién eres y el botón de cerrar sesión.
            pop.appendChild(el('div', 's936lib-gptitle', 'Mi cuenta'));
            const info = el('div', '', currentUser.name || '');
            info.style.cssText = 'font-size:.8rem;font-weight:700;color:#e8f4f2;';
            const emailEl = el('div', '', currentUser.email || '');
            emailEl.style.cssText = 'font-size:.7rem;color:#9fb0ae;margin-bottom:10px;';
            const logoutBtn = el('button', 's936lib-actionbtn', 'Cerrar sesión');
            logoutBtn.onclick = async () => { await s936Logout(); closeAccountPopover(); };
            pop.append(info, emailEl, ...(window.Studio936IA ? [window.Studio936IA.accountLine()] : []), logoutBtn);
        } else {
            // Sin sesión — formulario con dos pestañas: Entrar / Crear cuenta.
            let mode = 'login'; // 'login' | 'register'
            const tabsRow = el('div', '');
            tabsRow.style.cssText = 'display:flex;gap:6px;margin-bottom:10px;';
            const loginTabBtn = el('button', 's936lib-actionbtn s936lib-authtab', 'Entrar');
            const registerTabBtn = el('button', 's936lib-actionbtn s936lib-authtab', 'Crear cuenta');
            tabsRow.append(loginTabBtn, registerTabBtn);
            pop.appendChild(tabsRow);

            const nameInput = document.createElement('input');
            nameInput.placeholder = 'Tu nombre';
            const s936AuthInputStyle = 'background:#1c2224;border:1px solid #333;border-radius:8px;padding:7px 9px;color:#e8f4f2;font-size:.78rem;font-family:inherit;width:100%;margin-bottom:6px;box-sizing:border-box;';
            nameInput.style.cssText = s936AuthInputStyle + 'display:none;';
            const emailInput = document.createElement('input');
            emailInput.placeholder = 'Correo';
            emailInput.type = 'email';
            emailInput.style.cssText = s936AuthInputStyle;
            const passInput = document.createElement('input');
            passInput.placeholder = 'Contraseña';
            passInput.type = 'password';
            passInput.style.cssText = s936AuthInputStyle;
            pop.append(nameInput, emailInput, passInput);

            const errorEl = el('div', '', '');
            errorEl.style.cssText = 'font-size:.68rem;color:#ff9a9a;margin-bottom:6px;min-height:1em;';
            pop.appendChild(errorEl);

            const submitBtn = el('button', 's936lib-actionbtn', 'Entrar');
            submitBtn.style.width = '100%';
            pop.appendChild(submitBtn);

            function setMode(newMode){
                mode = newMode;
                nameInput.style.display = mode === 'register' ? '' : 'none';
                submitBtn.textContent = mode === 'register' ? 'Crear cuenta' : 'Entrar';
                loginTabBtn.classList.toggle('active', mode === 'login');
                registerTabBtn.classList.toggle('active', mode === 'register');
                errorEl.textContent = '';
            }
            loginTabBtn.onclick = () => setMode('login');
            registerTabBtn.onclick = () => setMode('register');
            setMode('login');

            submitBtn.onclick = async () => {
                errorEl.textContent = '';
                if(!emailInput.value.trim() || !passInput.value.trim()){
                    errorEl.textContent = 'Completa correo y contraseña.';
                    return;
                }
                if(mode === 'register' && !nameInput.value.trim()){
                    errorEl.textContent = 'Completa tu nombre.';
                    return;
                }
                submitBtn.disabled = true;
                submitBtn.textContent = 'Un momento...';
                try {
                    if(mode === 'register') await s936Register(nameInput.value.trim(), emailInput.value.trim(), passInput.value);
                    else await s936Login(emailInput.value.trim(), passInput.value);
                    closeAccountPopover();
                } catch(err) {
                    errorEl.textContent = err.message || 'Algo falló, intenta de nuevo.';
                    submitBtn.disabled = false;
                    submitBtn.textContent = mode === 'register' ? 'Crear cuenta' : 'Entrar';
                }
            };
        }

        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, anchorEl);
        accountPopoverEl = pop;
    }
    document.addEventListener('click', (e) => {
        if(accountPopoverEl && !e.target.closest('.s936lib-gppopover') && !e.target.closest('#' + PANEL_ID + 'AccountBtn')) closeAccountPopover();
    });
    let miniPos = null;            // {left, top} recordada mientras está en modo mini
    let lcdYoutubeTitle = null;    // título a mostrar en el LCD mientras no suene audio
    let ytFormOpen = false;        // si el mini-formulario de "+ agregar" está abierto
    let queue = [];
    let audioEl = null;
    // Cambio 222: Radio usa un elemento separado. Muchos streams permiten
    // reproducción HTML5 pero NO autorizan inspección CORS con Web Audio;
    // si se conectan al AnalyserNode el navegador puede entregar silencio.
    // El motor separado conserva el sonido y usa mixer visual procedural.
    let radioEl = null;
    let radioStatus = 'idle'; // idle | loading | playing | paused | ended | error
    let radioErrorMessage = '';
    let eqTimer = null;
    // Cambio 210 (Fase 2): análisis real de audio — un solo AudioContext y
    // un solo AnalyserNode para TODO el reproductor, conectados una única
    // vez al mismo <audio> que ya existe. Nunca se crea uno nuevo por
    // tarjeta ni por canción — sería carísimo y no es lo que se pidió.
    let s936AudioCtx = null;
    let s936Analyser = null;
    let s936AnalyserSource = null;
    let s936FreqData = null;
    let s936NextHintTimer = null;
    // Cambio 209: estado del LCD contextual — "cargando" y "error" son
    // momentos breves detectados por eventos reales del <audio>, nunca
    // inventados.
    let lcdLoading = false;
    let lcdError = false;

    // ---------------------------------------------------------------
    // Utilidades
    // ---------------------------------------------------------------
    function uid(prefix){ return (prefix||'s') + Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
    function el(tag, className, text){
        const node = document.createElement(tag);
        if(className) node.className = className;
        if(text !== undefined) node.textContent = text;
        return node;
    }
    function esc(str){
        return String(str==null?'':str).replace(/[&<>"']/g, (c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }

    // Cambio 212: solo para PRESENTACIÓN — nunca modifica song.title en el
    // store ni el archivo. Quita prefijos de número de pista comunes
    // ("02 ", "02. ", "02 - ", "02) ") del principio del título mostrado.
    function displayAudioTitle(title){
        return String(title || '').replace(/^\s*\d{1,3}\s*[.\-\)]?\s+/, '') || title || '';
    }

    // Cambio 200: reemplaza confirm()/alert() nativos del navegador (se
    // veían pegados arriba, con el nombre del sitio, fuera del look de la
    // app) por un modal propio, con el mismo estilo suave del resto del
    // 936 Player. Ambos devuelven una Promesa — se usan con "await".
    function s936ModalBase(message, buttons){
        return new Promise((resolve) => {
            const overlay = document.createElement('div');
            overlay.style.cssText = 'position:fixed;inset:0;background:rgba(10,13,14,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;';
            const modal = document.createElement('div');
            modal.style.cssText = 'background:linear-gradient(180deg,#161b1d,#0d1112);border:1px solid rgba(91,232,201,.25);border-radius:16px;width:100%;max-width:380px;padding:20px;box-shadow:0 24px 70px rgba(0,0,0,.55), 0 0 30px rgba(0,255,204,.04);';
            const text = document.createElement('div');
            text.textContent = message;
            text.style.cssText = 'color:#e8f4f2;font-size:.84rem;line-height:1.5;margin-bottom:18px;white-space:pre-line;';
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;';
            const finish = (result) => { overlay.remove(); resolve(result); };
            buttons.forEach(({label, value, primary}) => {
                const btn = document.createElement('button');
                btn.textContent = label;
                btn.style.cssText = primary
                    ? 'background:rgba(0,255,204,.12);border:1px solid #00ffcc;color:#00ffcc;border-radius:8px;padding:8px 16px;font-size:.76rem;font-weight:700;cursor:pointer;'
                    : 'background:transparent;border:1px solid rgba(255,255,255,.15);color:#9fb0ae;border-radius:8px;padding:8px 16px;font-size:.76rem;font-weight:700;cursor:pointer;';
                btn.onclick = () => finish(value);
                row.appendChild(btn);
            });
            overlay.onclick = (e) => { if(e.target === overlay) finish(false); };
            modal.append(text, row);
            overlay.appendChild(modal);
            document.body.appendChild(overlay);
        });
    }
    function s936Confirm(message){
        return s936ModalBase(message, [
            { label:'Cancelar', value:false, primary:false },
            { label:'Confirmar', value:true, primary:true }
        ]);
    }
    function s936Alert(message){
        return s936ModalBase(message, [{ label:'Entendido', value:true, primary:true }]);
    }
    function fmtDate(ts){
        if(!ts) return '';
        try { return new Date(ts).toLocaleDateString(undefined, {day:'2-digit', month:'short', year:'numeric'}); }
        catch(_) { return ''; }
    }
    function fmtTime(sec){
        if(!isFinite(sec) || sec == null) return '--:--';
        sec = Math.max(0, Math.floor(sec));
        const m = Math.floor(sec/60), s = sec%60;
        return m + ':' + String(s).padStart(2,'0');
    }
    function youtubeVideoId(url){
        try {
            const u = new URL(url);
            let id = u.searchParams.get('v');
            if(!id && u.hostname.includes('youtu.be')) id = u.pathname.slice(1);
            return id || null;
        } catch(_) { return null; }
    }
    function youtubeEmbedUrl(url, autoplay){
        const id = youtubeVideoId(url);
        if(!id) return null;
        const origin = typeof location !== 'undefined' ? encodeURIComponent(location.origin) : '';
        return 'https://www.youtube.com/embed/' + id + '?enablejsapi=1&origin=' + origin + (autoplay ? '&autoplay=1' : '');
    }
    // Cambio 176: API oficial de YouTube (postMessage, la misma que
    // provee YouTube para integraciones — no hay nada indebido aquí) para
    // que el ecualizador reaccione al Play/Pausa REAL del video, sea que
    // lo actives desde nuestra lista o desde los controles propios de
    // YouTube encima del video.
    let ytPlayer = null;
    let ytApiCallbacks = [];
    function ensureYoutubeApi(cb){
        if(window.YT && window.YT.Player){ cb(); return; }
        ytApiCallbacks.push(cb);
        if(window.__s936YtApiLoading) return;
        window.__s936YtApiLoading = true;
        const prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            if(typeof prevReady === 'function') prevReady();
            ytApiCallbacks.forEach((fn) => fn());
            ytApiCallbacks = [];
        };
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
    }
    let isYoutubePlaying = false;
    // Cambio 215: estado REAL del motor YouTube. El LCD y el transporte
    // dejan de depender de la pestaña visible o del último botón pulsado.
    let youtubeStatus = 'idle'; // idle | loading | playing | paused | ended | error
    let ytClockTimer = null;
    // Cambio 219: vigilancia ligera del estado real de YouTube. Algunos
    // embeds pueden empezar a reproducir sin que el último callback deje
    // actualizado el LCD; este único timer reconcilia PLAYING/BUFFERING/
    // PAUSED para que nunca quede "CARGANDO" mientras el video ya suena.
    let ytStateWatchTimer = null;
    let playerVolume = 80;
    // Cambio 212: cuál fue la última fuente que arrancó de verdad — sin
    // esto, si dejas un MP3 pausado (con audioEl.src aún puesto) y luego
    // reproduces YouTube, el LCD seguía pensando que el MP3 era lo activo.
    let lastActiveSource = null; // 'local' | 'youtube'

    // Cambio 216: una pista local puede seguir seleccionada y conservar su
    // posición aunque YouTube haya tomado el control. Eso NO significa que
    // siga sonando. Esta función separa el ítem recordado del estado real.
    function isLocalAudioActuallyPlaying(id){
        return !!(
            lastActiveSource === 'local' &&
            currentPlayingId === id &&
            !currentPlayingComp &&
            audioEl && audioEl.src &&
            !audioEl.paused && !audioEl.ended
        );
    }

    // Mantiene las filas/tarjetas MP3 visibles sincronizadas sin reconstruir
    // toda la pestaña ni perder el scroll. Al iniciar Rockola, el antiguo MP3
    // deja inmediatamente de verse como activo o con botón de pausa.
    function syncVisibleAudioPlaybackState(){
        const panel = document.getElementById(PANEL_ID);
        if(!panel) return;
        panel.querySelectorAll('[data-s936-audio-id]').forEach((node) => {
            const id = node.dataset.s936AudioId;
            const playing = isLocalAudioActuallyPlaying(id);
            node.classList.toggle('active', playing && node.classList.contains('s936lib-ytcard'));
            node.classList.toggle('playing', playing && node.classList.contains('s936lib-list-row'));
            const thumb = node.querySelector('.s936sc-wrap');
            if(thumb) thumb.classList.toggle('is-active', playing);
            const btn = node.querySelector('.s936lib-mini.play');
            if(btn){
                btn.textContent = node.classList.contains('s936lib-ytcard')
                    ? (playing ? '⏸ Sonando' : '▶ Play')
                    : (playing ? '⏸' : '▶');
            }
        });
    }

    function currentLocalLcdMeta(){
        if(currentPlayingRadioId){
            const station = store?.radio?.find(x => x.id === currentPlayingRadioId);
            if(station){
                return {
                    title: station.name || 'Radio online',
                    sub: [station.country, station.tags].filter(Boolean).join(' · ')
                };
            }
        }
        if(currentPlayingComp){
            const comp = store?.compositions?.find(x => x.id === currentPlayingComp);
            if(comp){
                const albumName = getAlbum(comp.albumId)?.name || '';
                return { title: comp.title || 'Composición', sub: comp.author || albumName || '' };
            }
        }
        const song = currentPlayingId ? store?.audios?.find(x => x.id === currentPlayingId) : null;
        if(!song) return null;
        const linkedComp = audioLinkedComposition(song.id);
        const albumName = linkedComp ? (getAlbum(linkedComp.albumId)?.name || '') : '';
        return {
            title: displayAudioTitle(song.title),
            sub: song.author || linkedComp?.author || albumName || ''
        };
    }

    function isRadioActuallyPlaying(id){
        return !!(
            lastActiveSource === 'local' &&
            currentPlayingRadioId === id &&
            radioEl && radioEl.src &&
            !radioEl.paused && !radioEl.ended &&
            radioStatus === 'playing'
        );
    }

    // Cambio 222: la pantalla multimedia de la ventana normal solo existe
    // cuando esa fuente está cargando, reproduciendo o pausada. En Mini y
    // Maximizado se preserva el comportamiento aprobado anteriormente.
    function shouldShowMediaSurface(type){
        if(windowState !== 'normal'){
            if(type === 'youtube') return !!currentYoutubeId;
            if(type === 'radio') return !!currentPlayingRadioId;
            if(type === 'compositions') return !!currentPlayingComp;
            if(type === 'audios') return !!(currentPlayingId && !currentPlayingComp);
            return false;
        }
        if(type === 'youtube'){
            return lastActiveSource === 'youtube' && !!currentYoutubeId &&
                ['loading','playing','paused'].includes(youtubeStatus);
        }
        if(type === 'radio'){
            return lastActiveSource === 'local' && !!currentPlayingRadioId &&
                ['loading','playing','paused'].includes(radioStatus);
        }
        if(type === 'compositions'){
            return lastActiveSource === 'local' && !!currentPlayingComp &&
                !!(audioEl && audioEl.src) && !lcdError &&
                (lcdLoading || !audioEl.ended);
        }
        if(type === 'audios'){
            return lastActiveSource === 'local' && !!currentPlayingId && !currentPlayingComp && !currentPlayingRadioId &&
                !!(audioEl && audioEl.src) && !lcdError &&
                (lcdLoading || !audioEl.ended);
        }
        return false;
    }

    function refreshActiveMediaSurface(){
        const panel = document.getElementById(PANEL_ID);
        if(!panel || !panel.querySelector('.s936lib-body')) return;
        if(['youtube','compositions','audios','radio'].includes(activeTab)) renderBodyOnly();
    }
    function startYoutubeClock(){
        stopYoutubeClock();
        ytClockTimer = setInterval(updateLcd, 500);
    }
    function stopYoutubeClock(){
        if(ytClockTimer){ clearInterval(ytClockTimer); ytClockTimer = null; }
    }
    function stopYoutubeStateWatch(){
        if(ytStateWatchTimer){ clearInterval(ytStateWatchTimer); ytStateWatchTimer = null; }
    }
    function startYoutubeStateWatch(){
        stopYoutubeStateWatch();
        ytStateWatchTimer = setInterval(() => {
            if(!ytPlayer || !window.YT || typeof ytPlayer.getPlayerState !== 'function') return;
            let realState;
            try { realState = ytPlayer.getPlayerState(); } catch(_) { return; }
            const expected = realState === window.YT.PlayerState.PLAYING ? 'playing'
                : realState === window.YT.PlayerState.BUFFERING ? 'loading'
                : realState === window.YT.PlayerState.PAUSED ? 'paused'
                : realState === window.YT.PlayerState.ENDED ? 'ended'
                : (realState === window.YT.PlayerState.CUED || realState === window.YT.PlayerState.UNSTARTED)
                    ? (currentYoutubeId ? 'paused' : 'idle')
                    : youtubeStatus;
            if(expected !== youtubeStatus || (expected === 'playing' && !isYoutubePlaying)){
                handleYtStateChange({ data: realState });
            } else if(expected === 'playing' && !ytClockTimer){
                // Asegura que tiempo y progreso sigan vivos incluso si un
                // callback anterior detuvo temporalmente el reloj.
                startYoutubeClock();
            }
        }, 700);
    }
    function handleYtStateChange(event){
        if(!window.YT) return;
        const state = event.data;
        if(state === window.YT.PlayerState.PLAYING){
            isYoutubePlaying = true;
            youtubeStatus = 'playing';
            lastActiveSource = 'youtube';
            // Sonido exclusivo: YouTube toma el control y pausa motores locales.
            if(audioEl && !audioEl.paused) audioEl.pause();
            if(radioEl && !radioEl.paused) radioEl.pause();
            startEqAnimation();
            startYoutubeClock();
        } else if(state === window.YT.PlayerState.BUFFERING){
            isYoutubePlaying = false;
            youtubeStatus = 'loading';
            stopEqAnimation();
            stopYoutubeClock();
        } else if(state === window.YT.PlayerState.PAUSED){
            isYoutubePlaying = false;
            youtubeStatus = 'paused';
            stopEqAnimation();
            stopYoutubeClock();
        } else if(state === window.YT.PlayerState.ENDED){
            isYoutubePlaying = false;
            youtubeStatus = 'ended';
            stopEqAnimation();
            stopYoutubeClock();
        } else if(state === window.YT.PlayerState.CUED || state === window.YT.PlayerState.UNSTARTED){
            isYoutubePlaying = false;
            youtubeStatus = currentYoutubeId ? 'paused' : 'idle';
            stopEqAnimation();
            stopYoutubeClock();
        }
        syncVisibleAudioPlaybackState();
        updateLcd();
        renderTransportState();
        refreshActiveMediaSurface();
    }
    function handleYtError(){
        isYoutubePlaying = false;
        youtubeStatus = 'error';
        stopEqAnimation();
        stopYoutubeClock();
        syncVisibleAudioPlaybackState();
        updateLcd();
        renderTransportState();
        refreshActiveMediaSurface();
    }
    // Cambio 172: cada barra del ecualizador se colorea interpolando entre
    // azul y verde según su posición — el lado izquierdo va de azul
    // (afuera) a verde (junto a la marca central), el derecho al revés,
    // como pediste ("degradan del azul al verde").
    const EQ_BLUE = [59, 160, 255];
    const EQ_GREEN = [0, 255, 204];
    function lerpBarColor(index, total, reversed){
        const t = total <= 1 ? 0 : index / (total - 1);
        const ratio = reversed ? (1 - t) : t;
        const r = Math.round(EQ_BLUE[0] + (EQ_GREEN[0]-EQ_BLUE[0]) * ratio);
        const g = Math.round(EQ_BLUE[1] + (EQ_GREEN[1]-EQ_BLUE[1]) * ratio);
        const b = Math.round(EQ_BLUE[2] + (EQ_GREEN[2]-EQ_BLUE[2]) * ratio);
        return `rgb(${r},${g},${b})`;
    }
    function youtubeThumbUrl(url){
        const id = youtubeVideoId(url);
        return id ? 'https://img.youtube.com/vi/' + id + '/mqdefault.jpg' : null;
    }

    // ---------------------------------------------------------------
    // Almacenamiento + migración (idéntico a Cambio 165/166)
    // ---------------------------------------------------------------
    // Cambio 188: modelo "Álbum" tipo Spotify — el compositor (Val) saca
    // álbumes uno tras otro, trabaja en UNO activo a la vez ("álbum de
    // trabajo"), cada álbum tiene su propia carátula diseñada por él.
    // Es DISTINTO de .playlists (muchos-a-muchos, libre): una composición
    // pertenece a UN álbum a la vez (o a ninguno), como un lanzamiento real.
    function emptyStore(){ return { compositions:[], audios:[], youtube:[], radio:[], stagePosts:[], albums:[], activeAlbumId:null }; }

    // Cambio 186: cada ítem ahora también tiene .playlists (array de
    // nombres) — muchos-a-muchos, distinto de .genre (un solo valor,
    // musical). Esta función asegura que TODO ítem existente tenga el
    // campo, sin importar si vino de antes de este cambio.
    function ensurePlaylistsField(list){
        (list || []).forEach((item) => { if(!Array.isArray(item.playlists)) item.playlists = []; });
    }

    // Cambio 188: toda composición existente (guardada antes de que
    // existiera el concepto de álbum) queda con albumId=null — "Sin álbum",
    // no se le inventa uno.
    function ensureAlbumIdField(list){
        (list || []).forEach((item) => { if(item.albumId === undefined) item.albumId = null; });
    }

    // Cambio 235: composiciones viejas sin campo status quedan como
    // 'published' — ya estaban en la Librería, se consideran publicadas.
    // Las nuevas que vengan del Composer llegan como 'draft'.
    function ensureStatusField(list){
        (list || []).forEach((item) => { if(!item.status) item.status = 'published'; });
    }

    function loadStore(){
        try { return tidyStore(JSON.parse(localStorage.getItem(STORE_KEY) || 'null')); } catch(_) { return emptyStore(); }
    }
    function tidyStore(parsed){
            const s = parsed && typeof parsed === 'object' ? parsed : emptyStore();
            s.compositions = Array.isArray(s.compositions) ? s.compositions : [];
            s.audios = Array.isArray(s.audios) ? s.audios : [];
            s.youtube = Array.isArray(s.youtube) ? s.youtube : [];
            s.radio = Array.isArray(s.radio) ? s.radio : [];
            s.stagePosts = Array.isArray(s.stagePosts) ? s.stagePosts : [];
            s.albums = Array.isArray(s.albums) ? s.albums : [];
            s.activeAlbumId = s.activeAlbumId || null;
            ensurePlaylistsField(s.compositions);
            ensurePlaylistsField(s.audios);
            ensurePlaylistsField(s.youtube);
            ensurePlaylistsField(s.radio);
            ensureAlbumIdField(s.compositions);
            ensureStatusField(s.compositions);
            return s;
    }

    // Dos copias en el equipo: la rápida (localStorage, unos 5 MB para toda la aplicación) y la
    // grande (IndexedDB). Cuando la rápida no alcanza, la grande queda como la buena.
    const REV_KEY = 's936_library_rev';
    const QUICK_MAX = 3.5e6;
    let storeLoaded = false, storeTouched = false, bigPending = false, warnedFull = false;
    const readRev = () => Number(localStorage.getItem(REV_KEY)) || 0;

    function saveStore(){
        const text = JSON.stringify(store), rev = Math.max(Date.now(), readRev() + 1);
        let quick = false;
        if(text.length < QUICK_MAX){ try { localStorage.setItem(STORE_KEY, text); localStorage.setItem(REV_KEY, String(rev)); quick = true; } catch(_) {} }
        if(!storeLoaded) storeTouched = true; else keepBig(rev, text, quick);
        cloudSoon();
    }
    async function keepBig(rev, text, quick){
        try {
            await Nube.keep(rev, text);
            // Ya está a salvo en la grande: se libera la rápida para la canción que se está escribiendo.
            if(!quick && readRev() < rev) try { localStorage.removeItem(STORE_KEY); localStorage.setItem(REV_KEY, String(rev)); } catch(_) {}
        } catch(_) {
            if(quick || warnedFull) return;
            warnedFull = true;
            s936Alert('Este navegador ya no tiene espacio y no pudo guardar el último cambio de la Librería.\n\nNo cierres la página: baja el JSON de tu canción, o inicia sesión para dejarla en la nube.').then(() => { warnedFull = false; });
        }
    }
    // Al abrir: si la copia grande es la más nueva, esa manda, más lo que se haya guardado entre tanto.
    async function wakeStore(){
        let big = null;
        try { big = await Nube.restore(); } catch(_) {}
        try {
            const quickMissing = !localStorage.getItem(STORE_KEY);
            if(big && big.text && (quickMissing || big.rev > readRev())){
                const full = tidyStore(JSON.parse(big.text));
                ['compositions','audios','youtube','radio','stagePosts','albums'].forEach((k) => store[k].forEach((x) => {
                    const i = full[k].findIndex(y => y.id === x.id);
                    if(i < 0){ if(storeTouched) full[k].push(x); } else if((x.updated || 0) > (full[k][i].updated || 0)) full[k][i] = x;
                }));
                store = full;
                render();
            }
        } catch(e) { console.warn('Librería: no se pudo leer la copia grande', e); }
        storeLoaded = true;
        if(storeTouched || !big) saveStore();
    }
    // Otra pestaña guardó: esta se pone al día en vez de pisarla después.
    window.addEventListener('storage', async (e) => {
        if(e.key !== REV_KEY || !storeLoaded) return;
        const text = localStorage.getItem(STORE_KEY) || (await Nube.restore().catch(() => null) || {}).text;
        if(!text) return;
        try { store = tidyStore(JSON.parse(text)); render(); } catch(_) {}
    });

    function allPlaylists(){
        const set = new Set();
        [...store.compositions, ...store.audios, ...store.youtube, ...store.radio].forEach((item) => {
            (item.playlists || []).forEach((p) => { if(p) set.add(p); });
        });
        return Array.from(set).sort((a,b)=>a.localeCompare(b));
    }

    // Cambio 203: listas usadas SOLO por un tipo de ítem (ej. solo tus MP3)
    // — para que el filtro de Audio MP3 no mezcle listas creadas desde
    // Mini Rockola o Composiciones.
    function playlistsUsedBy(list){
        const set = new Set();
        (list || []).forEach((item) => { (item.playlists || []).forEach((p) => { if(p) set.add(p); }); });
        return Array.from(set).sort((a,b)=>a.localeCompare(b));
    }

    function setItemPlaylists(type, id, playlists){
        const list = store[type];
        const item = list && list.find(x => x.id === id);
        if(item){ item.playlists = playlists.filter(Boolean); saveStore(); }
    }

    function migrateOldDataIfNeeded(){
        if(localStorage.getItem(MIGRATION_FLAG)) return;
        try {
            const oldCompsRaw = localStorage.getItem(OLD_COMPOSITIONS_KEY);
            if(oldCompsRaw){
                const oldComps = JSON.parse(oldCompsRaw);
                if(Array.isArray(oldComps)){
                    oldComps.forEach((item) => {
                        if(!item || !item.project) return;
                        store.compositions.push({
                            id: item.id || uid('c'),
                            title: item.title || 'Sin título',
                            author: item.author || '',
                            updated: item.updated || Date.now(),
                            genre: item.project.style || '',
                            previewAudioId: null,
                            project: item.project
                        });
                    });
                }
            }
        } catch(_) {}
        try {
            const oldAudioRaw = localStorage.getItem(OLD_AUDIO_META_KEY);
            if(oldAudioRaw){
                const oldAudio = JSON.parse(oldAudioRaw);
                if(Array.isArray(oldAudio)){
                    oldAudio.forEach((song) => {
                        if(!song) return;
                        store.audios.push({
                            id: song.id || uid('a'),
                            title: song.title || song.fileName || 'Sin título',
                            author: song.author || '',
                            fileName: song.fileName || '',
                            genre: '',
                            addedAt: Date.now()
                        });
                    });
                }
            }
        } catch(_) {}
        saveStore();
        localStorage.setItem(MIGRATION_FLAG, '1');
    }

    // ---------------------------------------------------------------
    // Géneros
    // ---------------------------------------------------------------
    function genreLabel(rawStyle){
        if(!rawStyle) return '';
        const core = window.Studio936I18nCore;
        if(!core) return rawStyle;
        const options = core.dict?.[core.getLang()]?.select?.style?.options;
        return (options && options[rawStyle]) || rawStyle;
    }

    function allGenres(){
        const set = new Set();
        store.compositions.forEach((item) => { const g = itemGenreLabel('compositions', item); if(g) set.add(g); });
        store.audios.forEach((item) => { if(item.genre) set.add(item.genre); });
        store.youtube.forEach((item) => { if(item.genre) set.add(item.genre); });
        return Array.from(set).sort((a,b)=>a.localeCompare(b));
    }

    function itemGenreLabel(type, item){
        return type === 'compositions' ? genreLabel(item.genre) : (item.genre || '');
    }

    function setGenre(type, id, genre){
        const list = store[type];
        const item = list && list.find(x => x.id === id);
        if(item){ item.genre = genre; saveStore(); }
    }

    // ---------------------------------------------------------------
    // Álbumes (Cambio 188)
    // ---------------------------------------------------------------
    function allAlbums(){ return store.albums; }
    function getAlbum(id){ return id ? store.albums.find(a => a.id === id) || null : null; }
    function getActiveAlbum(){ return getAlbum(store.activeAlbumId); }

    // Comprime cualquier imagen que subas a un tamaño razonable antes de
    // guardarla como texto (data URL) en localStorage — una carátula sin
    // comprimir podría pesar varios MB y comerse la cuota de espacio ella
    // sola. 480px de lado más largo + JPEG calidad .82 da un buen balance.
    function resizeImageToDataUrl(file, maxDim, cb){
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                let w = img.width, h = img.height;
                if(w > h && w > maxDim){ h = Math.round(h * maxDim / w); w = maxDim; }
                else if(h > maxDim){ w = Math.round(w * maxDim / h); h = maxDim; }
                const canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                try { cb(canvas.toDataURL('image/jpeg', 0.82)); }
                catch(_) { cb(null); }
            };
            img.onerror = () => cb(null);
            img.src = reader.result;
        };
        reader.onerror = () => cb(null);
        reader.readAsDataURL(file);
    }

    // Cambio 189: la carátula del álbum puede ser un video corto (loop),
    // no solo una foto. Igual que TODO lo demás que se importa/graba hoy
    // en la app, el video vive como blob: en memoria — se pierde al cerrar
    // la pestaña, hasta que exista storage real (carpeta/nube). La FOTO sí
    // persiste (queda comprimida como texto en localStorage).
    let albumVideoURLs = {};

    function createAlbum(name, coverFile, cb){
        const album = { id: uid('al'), name: name || 'Álbum sin nombre', cover: null, createdAt: Date.now() };
        const finish = () => {
            store.albums.unshift(album);
            store.activeAlbumId = album.id;
            saveStore();
            if(cb) cb(album);
        };
        if(coverFile && coverFile.type.startsWith('video/')){
            albumVideoURLs[album.id] = URL.createObjectURL(coverFile);
            finish();
        } else if(coverFile){
            resizeImageToDataUrl(coverFile, 480, (cover) => { album.cover = cover || null; finish(); });
        } else {
            finish();
        }
    }

    function setActiveAlbum(id){ store.activeAlbumId = id || null; saveStore(); render(); }

    function renameAlbum(id, name){
        const a = getAlbum(id);
        if(!a || !name || !name.trim()) return;
        a.name = name.trim();
        saveStore();
    }

    function updateAlbumCover(id, coverFile, cb){
        const a = getAlbum(id);
        if(!a || !coverFile) return;
        if(coverFile.type.startsWith('video/')){
            albumVideoURLs[id] = URL.createObjectURL(coverFile);
            saveStore();
            if(cb) cb();
            return;
        }
        resizeImageToDataUrl(coverFile, 480, (cover) => {
            if(cover){ a.cover = cover; delete albumVideoURLs[id]; saveStore(); }
            if(cb) cb();
        });
    }

    async function deleteAlbum(id){
        const a = getAlbum(id);
        if(!a) return;
        if(!await s936Confirm('¿Borrar el álbum "' + a.name + '"? Las composiciones que estaban ahí quedan sin álbum (no se borran).')) return;
        store.albums = store.albums.filter(x => x.id !== id);
        store.compositions.forEach((c) => { if(c.albumId === id) c.albumId = null; });
        if(store.activeAlbumId === id) store.activeAlbumId = null;
        delete albumVideoURLs[id];
        saveStore();
        render();
    }

    function moveCompositionToAlbum(compId, albumId){
        const item = store.compositions.find(x => x.id === compId);
        if(!item) return;
        item.albumId = albumId || null;
        saveStore();
        render();
    }

    // Cambio 189: si el álbum tiene un video de carátula cargado en esta
    // misma sesión, tiene prioridad sobre la foto fija.
    function albumVideoUrl(albumId){ return albumId ? (albumVideoURLs[albumId] || null) : null; }

    function compositionCoverUrl(item){
        const album = getAlbum(item.albumId);
        return album && album.cover ? album.cover : null;
    }

    // ---------------------------------------------------------------
    // Recientes
    // ---------------------------------------------------------------
    function recentItems(limit){
        const all = [
            ...store.compositions.map(x => ({ type:'compositions', sortDate:x.updated||0, item:x })),
            ...store.audios.map(x => ({ type:'audios', sortDate:x.addedAt||0, item:x })),
            ...store.youtube.map(x => ({ type:'youtube', sortDate:x.addedAt||0, item:x })),
            ...store.radio.map(x => ({ type:'radio', sortDate:x.addedAt||0, item:x }))
        ];
        all.sort((a,b)=>b.sortDate - a.sortDate);
        return all.slice(0, limit||20);
    }

    // ---------------------------------------------------------------
    // Estilos — piel de reproductor retro (LCD + ecualizador + transporte)
    // ---------------------------------------------------------------
    function injectStyle(){
        if(document.getElementById(PANEL_ID + 'Style')) return;
        const style = document.createElement('style');
        style.id = PANEL_ID + 'Style';
        style.textContent = `
#${PANEL_ID}Overlay { position:fixed; inset:0; z-index:10000; background:rgba(0,0,0,.65); display:none; align-items:center; justify-content:center; }
#${PANEL_ID}Overlay.is-open { display:flex; }
/* Cambio 180: en modo mini/flotante, el fondo deja de oscurecer y de
   bloquear clics — así se puede seguir trabajando en el Studio 936 de
   atrás mientras el video/audio sigue sonando en la ventanita. */
#${PANEL_ID}Overlay.s936lib-state-mini { background:transparent; pointer-events:none; align-items:flex-start; justify-content:flex-start; }
/* Cambio 187: el panel en estado normal ya no tiene una altura fija de
   720px siempre — ahora crece hacia abajo con el contenido real (menos
   ítems = ventana más compacta) hasta un tope de min(720px,93vh); pasado
   ese tope, deja de crecer y el cuerpo (.s936lib-body) es lo único que
   hace scroll interno. min-height evita que se vea demasiado angosta
   con listas muy cortas o vacías. */
#${PANEL_ID} { width:min(1000px,96vw); height:auto; min-height:420px; max-height:min(720px,93vh); background:linear-gradient(180deg,#14181a,#0a0d0e); border:1px solid rgba(91,232,201,.3); border-radius:18px; box-shadow:0 30px 90px rgba(0,0,0,.7), 0 0 40px rgba(0,255,204,.05); display:flex; flex-direction:column; overflow:hidden; font-family:inherit; color:#e8f4f2; }
/* Cambio 217: maximizado REAL dentro de la ventana de la app.
   Antes el panel seguía limitado por max-height:720px y el overlay lo
   centraba, por eso quedaban grandes franjas negras arriba y abajo. */
#${PANEL_ID}Overlay.s936lib-state-maximized {
    background:#0a0d0e;
    align-items:stretch;
    justify-content:stretch;
}
#${PANEL_ID}.s936lib-state-maximized {
    position:fixed;
    inset:0;
    width:100vw;
    height:100vh;
    height:100dvh;
    min-height:0;
    max-height:none;
    max-width:none;
    margin:0;
    border:0;
    border-radius:0;
    box-shadow:none;
}
/* Cambio 218: maximizado = Modo Práctica.
   La ventana completa deja de comportarse como biblioteca ampliada:
   quedan únicamente encabezado, LCD, transporte/buscador y el contenido
   multimedia. Las pestañas, vistas y listas permanentes desaparecen. */
#${PANEL_ID}.s936lib-state-maximized .s936lib-header { padding:6px 14px; flex:0 0 auto; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-viewbtn,
#${PANEL_ID}.s936lib-state-maximized .s936lib-tabs { display:none !important; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-lcdwrap { padding:4px 12px 0; flex:0 0 auto; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-lcd { padding:4px 11px; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-nowtitle { font-size:.78rem; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-eqrow { margin-top:3px; padding-bottom:3px; gap:8px; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-eqbrand { display:block; font-size:.66rem; letter-spacing:2.4px; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-eqside { height:12px; gap:1px; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-eqside i { width:3px; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-progress { margin-top:3px; height:12px; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-controlrow { padding:5px 12px; flex:0 0 auto; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-body {
    flex:1 1 auto;
    min-height:0;
    max-height:none;
    overflow:hidden;
}

/* Mini Rockola maximizada: el iframe llena TODO el espacio disponible.
   La lista de videos no ocupa una franja permanente. */
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-youtube .s936lib-body {
    position:relative;
    display:block;
    padding:0;
    overflow:hidden;
    background:#000;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-youtube #s936lib-yt-embed-slot {
    position:absolute;
    inset:0;
    width:100%;
    height:100%;
    min-height:0;
    margin:0;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-youtube .s936lib-ytembed {
    width:100%;
    height:100%;
    max-height:none;
    aspect-ratio:auto;
    margin:0;
    border:0;
    border-radius:0;
    background:#000;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-youtube .s936lib-ytembed iframe {
    width:100%;
    height:100%;
    border-radius:0;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-youtube #s936lib-yt-list-slot {
    display:none;
}

/* En Modo Práctica solo queda visible el buscador de la toolbar.
   Filtro de listas y botón + siguen disponibles al restaurar la ventana
   mediana, pero no ocupan espacio sobre el video maximizado. */
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-youtube .s936lib-toolbar > .s936lib-iconbtn {
    display:none !important;
}

/* Mientras el usuario escribe, los resultados aparecen como una bandeja
   TEMPORAL superpuesta al video. No reducen su tamaño y desaparecen al
   seleccionar un resultado o limpiar la búsqueda. */
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-youtube.s936lib-max-search-open #s936lib-yt-list-slot {
    display:block;
    position:absolute;
    z-index:8;
    top:12px;
    left:50%;
    transform:translateX(-50%);
    width:min(1100px, calc(100% - 32px));
    max-height:min(48vh, 520px);
    overflow:auto;
    padding:12px;
    border:1px solid rgba(91,232,201,.28);
    border-radius:14px;
    background:rgba(10,15,16,.94);
    box-shadow:0 18px 55px rgba(0,0,0,.58), 0 0 30px rgba(0,255,204,.06);
    backdrop-filter:blur(12px);
    -webkit-backdrop-filter:blur(12px);
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-youtube.s936lib-max-search-open #s936lib-yt-list-slot .s936lib-ytgrid {
    display:grid;
    grid-template-columns:repeat(auto-fill,minmax(220px,1fr));
    gap:10px;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-youtube.s936lib-max-search-open #s936lib-yt-list-slot .s936lib-ytcard {
    min-width:0;
}

/* Cambio 223: Radio maximizada usa el mismo patrón de Modo Práctica de
   Mini Rockola. La carátula ocupa el área central y la lista de emisoras
   solo aparece como bandeja flotante mientras el usuario escribe. */
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-radio .s936lib-body {
    position:relative;
    display:block;
    padding:0;
    overflow:hidden;
    background:#050b0a;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-radio .s936lib-toolbar > .s936lib-iconbtn {
    display:none !important;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-radio .s936lib-radio-visual {
    position:absolute;
    inset:0;
    width:100%;
    height:100%;
    max-height:none;
    aspect-ratio:auto;
    margin:0;
    border:0;
    border-radius:0;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-radio .s936lib-radio-list-slot {
    display:none;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-radio.s936lib-max-search-open .s936lib-radio-list-slot {
    display:block;
    position:absolute;
    z-index:8;
    top:12px;
    left:50%;
    transform:translateX(-50%);
    width:min(1100px, calc(100% - 32px));
    max-height:min(48vh, 520px);
    overflow:auto;
    padding:12px;
    border:1px solid rgba(91,232,201,.28);
    border-radius:14px;
    background:rgba(10,15,16,.94);
    box-shadow:0 18px 55px rgba(0,0,0,.58), 0 0 30px rgba(0,255,204,.06);
    backdrop-filter:blur(12px);
    -webkit-backdrop-filter:blur(12px);
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-radio.s936lib-max-search-open .s936lib-radio-list-slot .s936lib-ytgrid {
    display:grid;
    grid-template-columns:repeat(auto-fill,minmax(220px,1fr));
    gap:10px;
}
#${PANEL_ID}.s936lib-state-maximized.s936lib-active-radio.s936lib-max-search-open .s936lib-radio-list-slot .s936lib-ytcard {
    min-width:0;
}

/* Cambio 219: Mini Player común para Rockola, MP3 y Composiciones.
   Importante: estas reglas NO modifican el Modo Práctica maximizado. */
#${PANEL_ID}Overlay.s936lib-state-mini { z-index:2147483000; }
#${PANEL_ID}.s936lib-state-mini {
    position:fixed;
    z-index:2147483001;
    width:320px;
    height:auto;
    min-height:0;
    max-height:calc(100dvh - 16px);
    pointer-events:auto;
    border-radius:14px;
    box-shadow:0 20px 50px rgba(0,0,0,.68), 0 0 30px rgba(0,255,204,.15);
}
#${PANEL_ID}.s936lib-state-mini .s936lib-tabs,
#${PANEL_ID}.s936lib-state-mini .s936lib-toolbar,
#${PANEL_ID}.s936lib-state-mini #s936lib-yt-list-slot,
#${PANEL_ID}.s936lib-state-mini .s936lib-viewbtn { display:none !important; }

/* Encabezado compacto: LIBRERÍA MÚSICA, sin repetir 936 PLAYER. */
#${PANEL_ID}.s936lib-state-mini .s936lib-header {
    cursor:grab;
    padding:6px 9px;
    flex:0 0 auto;
    gap:6px;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-header:active { cursor:grabbing; }
#${PANEL_ID}.s936lib-state-mini .s936lib-headertext { gap:6px; align-items:center; min-width:0; }
#${PANEL_ID}.s936lib-state-mini .s936lib-eyebrow { font-size:.47rem; letter-spacing:1.15px; opacity:.82; }
#${PANEL_ID}.s936lib-state-mini .s936lib-header h2 { font-size:.74rem; letter-spacing:1.05px; }
#${PANEL_ID}.s936lib-state-mini .s936lib-winbtn,
#${PANEL_ID}.s936lib-state-mini .s936lib-closebtn { padding:3px 6px; }

/* LCD mini: estado/título separados del mixer. La marca vuelve al centro
   como 936 + STUDIO 936, tal como se definió para el mini. */
#${PANEL_ID}.s936lib-state-mini .s936lib-lcdwrap { padding:5px 8px 0; flex:0 0 auto; }
#${PANEL_ID}.s936lib-state-mini .s936lib-lcd { padding:6px 8px 4px; }
#${PANEL_ID}.s936lib-state-mini .s936lib-lcdstatus { font-size:.54rem; letter-spacing:.25px; }
#${PANEL_ID}.s936lib-state-mini .s936lib-nowtitle { font-size:.72rem; margin-top:2px; }
#${PANEL_ID}.s936lib-state-mini .s936lib-nowtime { font-size:.58rem; }
#${PANEL_ID}.s936lib-state-mini .s936lib-nowsub { display:none !important; }
#${PANEL_ID}.s936lib-state-mini .s936lib-eqrow {
    margin-top:7px;
    padding-bottom:4px;
    gap:5px;
    min-height:18px;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-eqbrand {
    display:flex;
    flex-direction:column;
    align-items:center;
    justify-content:center;
    min-width:43px;
    font-size:.62rem;
    line-height:1;
    letter-spacing:2.2px;
    opacity:.9;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-eqbrand::after {
    content:'STUDIO 936';
    margin-top:2px;
    font-size:.36rem;
    font-weight:800;
    letter-spacing:.62px;
    color:#c98a4a;
    text-shadow:0 0 5px rgba(201,138,74,.32), 0 1px 0 rgba(255,216,166,.12);
    opacity:.96;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-eqside { height:13px; gap:1px; }
#${PANEL_ID}.s936lib-state-mini .s936lib-eqside i { width:3px; }

/* Barra visualmente fina, pero con área de interacción cómoda. */
#${PANEL_ID}.s936lib-state-mini .s936lib-progress { height:10px; margin-top:2px; }
#${PANEL_ID}.s936lib-state-mini .s936lib-progress::before,
#${PANEL_ID}.s936lib-state-mini .s936lib-progress b { height:3px; }
#${PANEL_ID}.s936lib-state-mini .s936lib-progress b { box-shadow:0 0 3px rgba(0,255,204,.45); }
#${PANEL_ID}.s936lib-state-mini .s936lib-progress b::after { width:7px; height:7px; right:-3px; }

/* Transporte mínimo: anterior, play/pausa, siguiente y volumen. */
#${PANEL_ID}.s936lib-state-mini .s936lib-controlrow {
    padding:5px 8px;
    gap:6px;
    flex:0 0 auto;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-controlrow > button {
    width:25px;
    height:23px;
    font-size:.66rem;
    border-radius:7px;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-controlrow > button.s936lib-playbtn { width:42px; }
#${PANEL_ID}.s936lib-state-mini .s936lib-vol { margin-left:auto; }

/* El cuerpo deja de heredar la altura mínima de la biblioteca. Termina
   exactamente donde termina el video o la carátula. */
#${PANEL_ID}.s936lib-state-mini .s936lib-body {
    flex:0 0 auto;
    width:100%;
    height:auto;
    min-height:0;
    max-height:none;
    padding:0;
    overflow:hidden;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-body > *:not(.s936lib-mini-keep) { display:none !important; }
#${PANEL_ID}.s936lib-state-mini #s936lib-yt-embed-slot {
    width:100%;
    height:auto;
    min-height:0;
    margin:0;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-ytembed,
#${PANEL_ID}.s936lib-state-mini .s936lib-compvisual {
    width:100%;
    height:auto;
    aspect-ratio:16/9;
    max-height:none;
    margin:0;
    border:0;
    border-radius:0 0 13px 13px;
    overflow:hidden;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-ytembed iframe { border-radius:0 0 13px 13px; }
#${PANEL_ID}.s936lib-state-mini .s936lib-compvisual-media { object-fit:contain; background:#000; }
#${PANEL_ID}.s936lib-state-mini .s936lib-compvisual-hint { font-size:.66rem; }
#${PANEL_ID} .s936lib-winbtn { background:transparent; border:none; color:#9fb0ae; font-size:1rem; cursor:pointer; line-height:1; padding:4px 8px; border-radius:6px; }
#${PANEL_ID} .s936lib-winbtn:hover { background:rgba(255,255,255,.08); color:#e8f4f2; }

#${PANEL_ID} .s936lib-header { display:flex; align-items:center; gap:12px; padding:8px 16px; border-bottom:1px solid rgba(255,255,255,.08); background:rgba(255,255,255,.02); }
#${PANEL_ID} .s936lib-headertext { display:flex; align-items:baseline; gap:8px; }
#${PANEL_ID} .s936lib-eyebrow { font-size:.56rem; letter-spacing:1.65px; color:#879895; text-transform:uppercase; opacity:.9; }
#${PANEL_ID} .s936lib-header h2 { margin:0; font-size:.98rem; color:#00ffcc; font-weight:900; letter-spacing:1.25px; text-shadow:0 0 12px rgba(0,255,204,.38); }
#${PANEL_ID} .s936lib-headertext { flex:1; }
#${PANEL_ID} .s936lib-viewbtn { background:#1c2224; border:1px solid #333; color:#9fb0ae; border-radius:8px; padding:6px 10px; font-size:.7rem; cursor:pointer; font-weight:700; }
#${PANEL_ID} .s936lib-viewbtn.active { background:#00ffcc; color:#04342c; border-color:#00ffcc; }
#${PANEL_ID} .s936lib-closebtn { background:transparent; border:none; color:#9fb0ae; font-size:1.3rem; cursor:pointer; line-height:1; padding:4px 8px; }
#${PANEL_ID} .s936lib-accountbtn { background:transparent; border:1px solid rgba(255,255,255,.15); color:#9fb0ae; font-size:.7rem; border-radius:14px; padding:4px 12px; cursor:pointer; margin-right:6px; max-width:120px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
#${PANEL_ID} .s936lib-cloud { display:inline-flex; flex:0 0 auto; color:#5be8c9; }
#${PANEL_ID} .s936lib-cloud svg { width:17px; height:17px; }
#${PANEL_ID} .s936lib-cloud:is(.is-aqui,.is-fuera,.is-otra) { color:#ffcf5c; }
#${PANEL_ID} .s936lib-cloudbar { display:flex; flex-wrap:wrap; align-items:center; gap:10px; padding:9px 12px; margin-bottom:10px; border-radius:12px; background:rgba(255,255,255,.03); color:#cdd8d6; font-size:.78rem; }
#${PANEL_ID} .s936lib-cloudbar .s936lib-cloud svg { width:21px; height:21px; }
#${PANEL_ID} .s936lib-cloudtext { flex:1 1 180px; min-width:0; }
#${PANEL_ID} .s936lib-ytcardbody .s936lib-ytcardtitle { flex:1 1 auto; min-width:0; }
@media (max-width:560px) { #${PANEL_ID} .s936lib-header { flex-wrap:wrap; row-gap:8px; } #${PANEL_ID} .s936lib-accountbtn { flex:0 0 auto; } }
#${PANEL_ID} .s936lib-accountbtn.is-logged-in { border-color:#00ffcc; color:#5be8c9; }
.s936lib-gppopover .s936lib-authtab:not(.active) { opacity:.45; }

#${PANEL_ID} .s936lib-tabs { display:flex; gap:4px; padding:5px 14px 0; border-bottom:1px solid rgba(255,255,255,.06); flex-wrap:wrap; }
#${PANEL_ID} .s936lib-tab { background:transparent; border:none; color:#9fb0ae; padding:6px 12px; font-size:.74rem; font-weight:800; cursor:pointer; border-radius:10px 10px 0 0; border-bottom:2px solid transparent; }
#${PANEL_ID} .s936lib-tab.active { color:#5be8c9; border-bottom-color:#5be8c9; background:rgba(91,232,201,.06); }

#${PANEL_ID} .s936lib-lcdwrap { padding:8px 16px 0; }
#${PANEL_ID} .s936lib-lcd {
    background:
        radial-gradient(circle at 50% 100%, rgba(0,230,195,.08), transparent 55%),
        linear-gradient(180deg, #020b09 0%, #001410 100%);
    border:1px solid rgba(0,255,204,.35);
    border-radius:10px;
    padding:7px 14px;
    box-shadow: inset 0 0 22px rgba(0,230,195,.05), inset 0 1px 0 rgba(255,255,255,.035);
}
#${PANEL_ID} .s936lib-lcd .row1 { display:flex; justify-content:space-between; align-items:baseline; gap:10px; }
#${PANEL_ID} .s936lib-lcdstatus { font-size:.62rem; font-weight:800; letter-spacing:.5px; color:#5be8c9; opacity:.85; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#${PANEL_ID} .s936lib-nowtitle { font-size:.92rem; font-weight:800; color:#00ffcc; text-shadow:0 0 10px rgba(0,255,204,.5); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px; }
#${PANEL_ID} .s936lib-nowtime { font-family:monospace; color:#5be8c9; font-size:.76rem; flex-shrink:0; }
#${PANEL_ID} .s936lib-nowsub { color:#9fb0ae; font-size:.66rem; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#${PANEL_ID} .s936lib-eqrow { display:flex; align-items:center; justify-content:center; gap:14px; margin-top:6px; padding-bottom:6px; border-bottom:1px solid rgba(0,255,204,.12); }
#${PANEL_ID} .s936lib-eqside { display:flex; gap:3px; align-items:flex-end; height:24px; flex:1; min-width:0; justify-content:center; }
#${PANEL_ID} .s936lib-eqside.left { justify-content:flex-end; }
#${PANEL_ID} .s936lib-eqside.right { justify-content:flex-start; }
#${PANEL_ID} .s936lib-eqside i { flex:0 0 auto; width:6px; border-radius:2px; height:3px; display:block; transition:height .3s ease; }
/* Cambio 209: marca central reducida a "936" chico — deja de competir con
   el título mientras suena algo (el "936 PLAYER" grande solo aparece como
   título cuando el reproductor está inactivo). */
#${PANEL_ID} .s936lib-eqbrand { font-size:.72rem; font-weight:900; letter-spacing:3px; color:#5be8c9; text-shadow:0 0 10px rgba(0,255,204,.45); white-space:nowrap; flex-shrink:0; text-align:center; opacity:.75; }
/* Cambio 209: barra de progreso funcional — más delgada visualmente pero
   con una zona de clic/arrastre bastante más grande (padding transparente
   arriba y abajo), como pide la especificación. */
#${PANEL_ID} .s936lib-progress { position:relative; height:16px; margin-top:10px; cursor:pointer; }
#${PANEL_ID} .s936lib-progress::before { content:''; position:absolute; left:0; right:0; top:50%; height:5px; transform:translateY(-50%); background:#111; border-radius:3px; }
#${PANEL_ID} .s936lib-progress b { position:absolute; left:0; top:50%; transform:translateY(-50%); display:block; height:5px; width:0%; background:#00ffcc; box-shadow:0 0 4px rgba(0,255,204,.65); border-radius:3px; transition:width .2s linear; pointer-events:none; }
#${PANEL_ID} .s936lib-progress b::after { content:''; position:absolute; right:-4px; top:50%; width:9px; height:9px; border-radius:50%; background:#00ffcc; transform:translateY(-50%); box-shadow:0 0 6px rgba(0,255,204,.7); opacity:0; transition:opacity .15s ease; }
#${PANEL_ID} .s936lib-progress:hover b::after, #${PANEL_ID} .s936lib-progress.is-dragging b::after { opacity:1; }

/* Estados del LCD (Cambio 209) — idle: respiración lenta; cargando: pulso
   horizontal; pausado: ecualizador congelado; error: sin animación. */
#${PANEL_ID} .s936lib-lcd.is-idle .s936lib-eqbrand { animation:s936LcdBreathe 3.2s ease-in-out infinite; }
#${PANEL_ID} .s936lib-lcd.is-loading .s936lib-eqrow { animation:s936LcdLoadingPulse 1.2s ease-in-out infinite; }
#${PANEL_ID} .s936lib-lcd.is-paused .s936lib-eqside i { height:3px !important; }
#${PANEL_ID} .s936lib-lcd.is-error .s936lib-nowtitle { color:#ff8a8a; text-shadow:none; }
#${PANEL_ID} .s936lib-lcd.is-error .s936lib-lcdstatus { color:#ff8a8a; }
@keyframes s936LcdBreathe { 0%, 100% { opacity:.5; } 50% { opacity:.95; } }
@keyframes s936LcdLoadingPulse { 0%, 100% { opacity:.5; } 50% { opacity:1; } }
@media (prefers-reduced-motion: reduce) {
  #${PANEL_ID} .s936lib-lcd.is-idle .s936lib-eqbrand,
  #${PANEL_ID} .s936lib-lcd.is-loading .s936lib-eqrow { animation:none; }
}

#${PANEL_ID} .s936lib-controlrow { display:flex; align-items:center; gap:10px; padding:10px 18px; border-bottom:1px solid rgba(255,255,255,.06); }
#${PANEL_ID} .s936lib-controlrow > button { background:#1c2224; border:1px solid #333; color:#e8f4f2; border-radius:10px; width:34px; height:32px; cursor:pointer; font-size:.9rem; flex-shrink:0; }
#${PANEL_ID} .s936lib-controlrow > button.s936lib-playbtn { background:#00ffcc; color:#04342c; border-color:#00ffcc; width:44px; box-shadow:0 0 14px rgba(0,255,204,.35); }
#${PANEL_ID} .s936lib-vol { margin-left:auto; display:flex; align-items:center; gap:6px; color:#9fb0ae; font-size:.72rem; }
#${PANEL_ID} .s936lib-volicon { cursor:pointer; font-size:.95rem; padding:4px; }
#${PANEL_ID} .s936lib-vol input[type=range] { accent-color:#00ffcc; width:0; opacity:0; overflow:hidden; transition:width .15s ease, opacity .15s ease; }
#${PANEL_ID} .s936lib-vol.open input[type=range] { width:80px; opacity:1; }

#${PANEL_ID} .s936lib-toolbar { display:flex; gap:8px; align-items:center; flex-wrap:wrap; flex:1; min-width:0; }
#${PANEL_ID} .s936lib-search { flex:1; min-width:160px; background:#1c2224; border:1px solid #333; border-radius:8px; padding:7px 10px; color:#e8f4f2; font-size:.8rem; }
#${PANEL_ID} .s936lib-actionbtn { background:rgba(0,255,204,.12); border:1px solid #00ffcc; color:#00ffcc; border-radius:8px; padding:7px 12px; font-size:.76rem; font-weight:700; cursor:pointer; white-space:nowrap; }

#${PANEL_ID} .s936lib-body { flex:1; min-height:0; overflow-y:auto; padding:14px 18px; scrollbar-width:thin; scrollbar-color:rgba(0,255,204,.35) transparent; }
#${PANEL_ID} .s936lib-body::-webkit-scrollbar { width:7px; }
#${PANEL_ID} .s936lib-body::-webkit-scrollbar-track { background:transparent; }
#${PANEL_ID} .s936lib-body::-webkit-scrollbar-thumb { background:rgba(0,255,204,.28); border-radius:10px; }
#${PANEL_ID} .s936lib-body::-webkit-scrollbar-thumb:hover { background:rgba(0,255,204,.5); }
#${PANEL_ID} .s936lib-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:14px; }
#${PANEL_ID} .s936lib-card { display:flex; flex-direction:column; gap:6px; cursor:pointer; padding:10px; border-radius:12px; border:1px solid rgba(255,255,255,.06); background:rgba(255,255,255,.015); }
#${PANEL_ID} .s936lib-card:hover { border-color:rgba(0,255,204,.4); background:rgba(0,255,204,.05); }
#${PANEL_ID} .s936lib-card.playing { border-color:#00ffcc; background:rgba(0,255,204,.1); box-shadow:0 0 16px rgba(0,255,204,.15); }
#${PANEL_ID} .s936lib-bubble { width:100%; height:76px; border-radius:10px; background:radial-gradient(circle at 30% 25%,#1c5a4f,#0a1614 70%); display:flex; align-items:center; justify-content:center; position:relative; overflow:hidden; }
#${PANEL_ID} .s936lib-bubble::after { content:''; position:absolute; width:44px; height:44px; border-radius:50%; border:2px solid rgba(91,232,201,.35); box-shadow:0 0 0 6px rgba(91,232,201,.08), inset 0 0 12px rgba(0,255,204,.15); }
#${PANEL_ID} .s936lib-bubble span { position:relative; z-index:1; font-size:1.3rem; color:#5be8c9; }
#${PANEL_ID} .s936lib-cardtitle { font-size:.76rem; color:#e8f4f2; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
#${PANEL_ID} .s936lib-cardmeta { font-size:.62rem; color:#9fb0ae; }
#${PANEL_ID} .s936lib-cardactions { display:flex; align-items:center; gap:6px; margin-top:2px; }
#${PANEL_ID} .s936lib-mini { background:#1c2224; border:1px solid #333; color:#cfe; border-radius:6px; padding:4px 7px; font-size:.62rem; font-weight:700; cursor:pointer; }
#${PANEL_ID} .s936lib-mini.play { color:#00ffcc; border-color:rgba(0,255,204,.4); flex:1; }
#${PANEL_ID} .s936lib-mini.danger { border-color:rgba(255,90,90,.5); color:#ff9a9a; }
#${PANEL_ID} .s936lib-iconbtn { background:transparent; border:1px solid #2c3234; color:#9fb0ae; border-radius:6px; width:24px; height:24px; flex-shrink:0; cursor:pointer; font-size:.72rem; display:flex; align-items:center; justify-content:center; }
#${PANEL_ID} .s936lib-kebabwrap { position:relative; margin-left:auto; }
#${PANEL_ID} .s936lib-kebab { background:transparent; border:none; color:#9fb0ae; cursor:pointer; font-size:1rem; width:26px; height:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
#${PANEL_ID} .s936lib-kebab:hover { background:rgba(255,255,255,.08); color:#e8f4f2; }
#${PANEL_ID} .s936lib-menu { position:absolute; right:0; top:100%; z-index:20; min-width:190px; background:#181e20; border:1px solid rgba(255,255,255,.1); border-radius:10px; box-shadow:0 12px 30px rgba(0,0,0,.5); padding:6px; display:none; }
.s936lib-menu-floating { position:fixed !important; z-index:2147483000; min-width:190px; background:#181e20; border:1px solid rgba(255,255,255,.1); border-radius:10px; box-shadow:0 12px 30px rgba(0,0,0,.5); padding:6px; display:none; }
.s936lib-menu-floating.open { display:block; }
.s936lib-menu-floating .s936lib-menu-item { display:flex; align-items:center; gap:9px; width:100%; background:transparent; border:none; color:#e8f4f2; text-align:left; padding:8px 10px; border-radius:7px; font-size:.76rem; cursor:pointer; }
.s936lib-menu-floating .s936lib-menu-item:hover { background:rgba(0,255,204,.08); }
.s936lib-menu-floating .s936lib-menu-item.danger { color:#ff9a9a; }
.s936lib-menu-floating .s936lib-menu-item .ic { width:16px; text-align:center; flex-shrink:0; }
#${PANEL_ID} .s936lib-menu.open { display:block; }
#${PANEL_ID} .s936lib-menu-item { display:flex; align-items:center; gap:9px; width:100%; background:transparent; border:none; color:#e8f4f2; text-align:left; padding:8px 10px; border-radius:7px; font-size:.76rem; cursor:pointer; }
#${PANEL_ID} .s936lib-menu-item:hover { background:rgba(0,255,204,.08); }
#${PANEL_ID} .s936lib-menu-item.danger { color:#ff9a9a; }
#${PANEL_ID} .s936lib-menu-item .ic { width:16px; text-align:center; flex-shrink:0; }
#${PANEL_ID} .s936lib-iconbtn:hover { border-color:#5be8c9; color:#5be8c9; }
#${PANEL_ID} .s936lib-iconbtn.danger:hover { border-color:#ff9a9a; color:#ff9a9a; }
#${PANEL_ID} .s936lib-iconbtn.active { background:rgba(0,255,204,.15); border-color:#00ffcc; color:#00ffcc; }
#${PANEL_ID} .s936lib-genretag { font-size:.58rem; background:rgba(91,232,201,.08); color:#7fe9d2; border:1px solid rgba(91,232,201,.25); border-radius:999px; padding:2px 8px; align-self:flex-start; font-weight:600; }

#${PANEL_ID} .s936lib-addtile { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; cursor:pointer; padding:10px; border-radius:12px; border:1.5px dashed rgba(0,255,204,.35); background:rgba(0,255,204,.02); min-height:150px; color:#5be8c9; font-size:.76rem; font-weight:800; text-align:center; }
#${PANEL_ID} .s936lib-addtile:hover { border-color:#00ffcc; background:rgba(0,255,204,.06); }
#${PANEL_ID} .s936lib-addtile .plus { font-size:1.8rem; line-height:1; }

#${PANEL_ID} .s936lib-listwrap { max-height:100%; }
#${PANEL_ID} .s936lib-list-row { display:flex; align-items:center; gap:12px; padding:9px 10px; border-radius:8px; cursor:pointer; border-bottom:1px solid rgba(255,255,255,.05); }
#${PANEL_ID} .s936lib-list-row:hover { background:rgba(0,255,204,.05); }
#${PANEL_ID} .s936lib-list-row.playing { background:rgba(0,255,204,.1); }
#${PANEL_ID} .s936lib-list-icon { width:24px; text-align:center; font-size:.85rem; flex-shrink:0; color:#9fb0ae; }
#${PANEL_ID} .s936lib-list-row.playing .s936lib-list-icon { color:#00ffcc; }
#${PANEL_ID} .s936lib-list-title { flex:1; font-size:.8rem; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
#${PANEL_ID} .s936lib-list-row.playing .s936lib-list-title { color:#5be8c9; }
#${PANEL_ID} .s936lib-list-meta { font-size:.68rem; color:#9fb0ae; width:170px; flex-shrink:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
#${PANEL_ID} .s936lib-list-actions { display:flex; gap:5px; flex-shrink:0; align-items:center; }

#${PANEL_ID} .s936lib-empty { text-align:center; color:#9fb0ae; font-size:.85rem; padding:50px 20px; }
#${PANEL_ID} .s936lib-genrechips { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px; }
#${PANEL_ID} .s936lib-chip { background:#1c2224; border:1px solid #333; color:#e8f4f2; border-radius:999px; padding:8px 14px; font-size:.76rem; font-weight:700; cursor:pointer; }
#${PANEL_ID} .s936lib-chip.active { background:#ffe066; color:#3a2f00; border-color:#ffe066; }
#${PANEL_ID} .s936lib-back { background:transparent; border:none; color:#00ffcc; font-size:.76rem; font-weight:800; cursor:pointer; margin-bottom:10px; padding:0; }

.s936lib-gpfields { display:flex; flex-direction:column; gap:6px; }
.s936lib-gptitle { font-size:.8rem; font-weight:800; color:#e8f4f2; margin-bottom:4px; }
.s936lib-gplabel { font-size:.62rem; text-transform:uppercase; letter-spacing:.6px; color:#9fb0ae; margin-top:4px; }
.s936lib-gpgenre-input { background:#1c2224; border:1px solid #333; border-radius:8px; padding:7px 9px; color:#e8f4f2; font-size:.78rem; font-family:inherit; }
.s936lib-gpgenre-readonly { background:rgba(91,232,201,.08); border:1px solid rgba(91,232,201,.25); border-radius:8px; padding:6px 9px; color:#7fe9d2; font-size:.78rem; font-weight:700; }
.s936lib-gpchips { display:flex; flex-wrap:wrap; gap:6px; }
.s936lib-gpchip { background:#1c2224; border:1px solid #333; color:#9fb0ae; border-radius:999px; padding:5px 12px; font-size:.7rem; font-weight:700; cursor:pointer; }
.s936lib-gpchip.active { background:rgba(0,255,204,.15); border-color:#00ffcc; color:#00ffcc; }
.s936lib-gpempty { font-size:.68rem; color:#7a8785; font-style:italic; }
.s936lib-gpnewrow { display:flex; gap:6px; }
.s936lib-gpnewrow input { flex:1; background:#1c2224; border:1px solid #333; border-radius:8px; padding:6px 9px; color:#e8f4f2; font-size:.74rem; font-family:inherit; }
.s936lib-gpaddbtn { background:transparent; border:1px solid #00ffcc; color:#00ffcc; border-radius:8px; padding:6px 12px; font-size:.7rem; font-weight:700; cursor:pointer; white-space:nowrap; }

.s936lib-linkaudio-list { display:flex; flex-direction:column; gap:4px; max-height:180px; overflow-y:auto; }
.s936lib-linkaudio-row { text-align:left; background:#1c2224; border:1px solid #333; color:#e8f4f2; border-radius:8px; padding:7px 10px; font-size:.76rem; cursor:pointer; }
.s936lib-linkaudio-row:hover { border-color:#00ffcc; color:#00ffcc; }

#${PANEL_ID} .s936lib-ytform { display:grid; grid-template-columns:1fr; gap:8px; background:rgba(255,255,255,.02); border:1px solid rgba(255,255,255,.08); border-radius:10px; padding:12px; margin-bottom:14px; }
.s936lib-ytform-floating { position:fixed !important; z-index:2147483000; width:min(320px,90vw); display:grid; grid-template-columns:1fr; gap:8px; background:#181e20; border:1px solid rgba(0,255,204,.3); border-radius:12px; padding:14px; box-shadow:0 16px 40px rgba(0,0,0,.55); }
.s936lib-ytform-floating input, .s936lib-ytform-floating textarea { background:#1c2224; border:1px solid #333; border-radius:8px; padding:7px 9px; color:#e8f4f2; font-size:.78rem; font-family:inherit; }
.s936lib-ytform-floating textarea { resize:vertical; min-height:44px; }
.s936lib-ytform-floating .s936lib-actionbtn { background:rgba(0,255,204,.12); border:1px solid #00ffcc; color:#00ffcc; border-radius:8px; padding:7px 12px; font-size:.76rem; font-weight:700; cursor:pointer; }
#${PANEL_ID} .s936lib-ytform input, #${PANEL_ID} .s936lib-ytform textarea { background:#1c2224; border:1px solid #333; border-radius:8px; padding:7px 9px; color:#e8f4f2; font-size:.78rem; font-family:inherit; }
#${PANEL_ID} .s936lib-ytform textarea { resize:vertical; min-height:44px; }
#${PANEL_ID} .s936lib-ytembed { width:100%; max-width:100%; aspect-ratio:16/9; max-height:min(52vh,480px); margin:0 auto 16px; background:#000; border-radius:10px; border:1px solid #333; }
/* Cambio 184: el video usa casi todo el ancho real del panel en vista
   normal — contrarresta el padding del body con márgenes negativos, en
   vez de dejar franjas oscuras a los lados solo para verlo completo sin
   tener que maximizar. */
#${PANEL_ID} #s936lib-yt-embed-slot { margin:-14px -18px 0; }
#${PANEL_ID} .s936-media-collapsed { display:none !important; }
#${PANEL_ID} #s936lib-yt-embed-slot.s936-yt-hidden { position:absolute; width:640px; height:360px; overflow:hidden; margin:0; pointer-events:none; top:0; left:-10000px; opacity:.001; }
#${PANEL_ID} #s936lib-yt-embed-slot .s936lib-ytembed { border-radius:0; border-left:none; border-right:none; }
#${PANEL_ID} .s936lib-ytembed iframe { width:100%; height:100%; border:none; border-radius:10px; }
#${PANEL_ID} .s936lib-ytplaceholder { width:100%; aspect-ratio:16/9; background:#000; border-radius:10px; border:1px solid #333; margin-bottom:14px; display:flex; align-items:center; justify-content:center; color:#9fb0ae; font-size:.8rem; text-align:center; padding:20px; }
#${PANEL_ID} .s936lib-ytsearchbar { display:flex; align-items:center; gap:8px; width:100%; background:#1c2224; border:1px solid #333; border-radius:999px; padding:6px 14px; margin-bottom:0; }
#${PANEL_ID} .s936lib-ytsearchbar input { font-size:.8rem; }
#${PANEL_ID} .s936lib-ytsearchbar:focus-within { border-color:#00ffcc; box-shadow:0 0 0 2px rgba(0,255,204,.15); }
#${PANEL_ID} .s936lib-ytsearchbar .mag { color:#5be8c9; flex-shrink:0; display:flex; align-items:center; opacity:.85; }
#${PANEL_ID} .s936lib-ytsearchbar input { flex:1; background:transparent; border:none; color:#e8f4f2; font-size:.88rem; outline:none; }
#${PANEL_ID} .s936lib-ytgrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(190px,1fr)); gap:14px; }
#${PANEL_ID} .s936lib-ytcard { cursor:pointer; display:flex; flex-direction:column; border-radius:10px; padding:0; border:1px solid transparent; overflow:hidden; }
#${PANEL_ID} .s936lib-ytcard:hover { background:rgba(255,255,255,.04); }
#${PANEL_ID} .s936lib-ytcard.active { border-color:#00ffcc; background:rgba(0,255,204,.08); }
#${PANEL_ID} .s936lib-ytthumb { width:100%; flex-shrink:0; aspect-ratio:16/9; border-radius:8px; overflow:hidden; background:#000 center/cover no-repeat; position:relative; }
#${PANEL_ID} .s936lib-ytthumb .ph { width:100%; height:100%; display:flex; align-items:center; justify-content:center; color:#9fb0ae; font-size:.65rem; background:#111; }
#${PANEL_ID} .s936lib-ytthumb .playicon { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:1.4rem; color:#fff; background:rgba(0,0,0,.15); opacity:0; transition:opacity .15s ease; }
#${PANEL_ID} .s936lib-ytcard:hover .playicon { opacity:1; }
#${PANEL_ID} .s936lib-ytcardbody { padding:8px 2px; flex:1; min-width:0; display:flex; flex-direction:column; }
#${PANEL_ID} .s936lib-ytcardtitle { font-size:.8rem; font-weight:700; color:#e8f4f2; line-height:1.3; overflow:hidden; text-overflow:ellipsis; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
#${PANEL_ID} .s936lib-ytcardnotes { font-size:.68rem; color:#9fb0ae; margin-top:4px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
#${PANEL_ID} .s936lib-ytgrid.is-karaokes { grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr)); }
#${PANEL_ID} [data-karaoke] .s936lib-mini { display:block; min-height:34px; padding:0 11px; border-radius:9px; font-size:.74rem; white-space:nowrap; flex:1 1 auto; }
#${PANEL_ID} [data-karaoke].s936lib-list-row .s936lib-mini { flex:0 0 auto; }
#${PANEL_ID} .s936lib-kdaw { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; background-image:linear-gradient(90deg, rgba(0,255,204,.28) var(--p,0%), transparent 0); }
#${PANEL_ID} .s936lib-list-actions .s936lib-kdaw { flex:0 0 auto; }
.s936lib-kform { display:flex !important; flex-direction:column; gap:12px !important; }
.s936lib-kform label { display:flex; flex-direction:column; gap:5px; font-size:.74rem; color:#9fb0ae; }
.s936lib-kform label input { background:#1c2224; border:1px solid #333; border-radius:8px; padding:8px 10px; color:#e8f4f2; font-size:.84rem; font-family:inherit; }
.s936lib-krow { display:flex; gap:12px; align-items:center; }
.s936lib-kbtns { display:flex; flex-direction:column; gap:8px; align-items:flex-start; }
.s936lib-kbtns button { background:transparent; border:1px solid rgba(255,255,255,.18); border-radius:8px; color:#cfe0dd; padding:7px 12px; font-size:.76rem; cursor:pointer; }
.s936lib-kface { display:flex; width:112px; height:63px; flex:none; border-radius:8px; overflow:hidden; background:#071512 center/cover no-repeat; }
.s936lib-kface svg { width:100%; height:100%; }
#${PANEL_ID} .s936lib-ytcardactions { display:flex; align-items:center; gap:8px; margin-top:auto; padding-top:6px; }

/* Cambio 208: "936 Sonic Cover" — carátula generada para canciones sin
   foto/video. Estática por defecto (sin costo de CPU); solo la que está
   sonando de verdad (.is-active) anima su espectro/anillos/núcleo y
   muestra el anillo de progreso. El hover es puramente CSS. Respeta
   prefers-reduced-motion. */
#${PANEL_ID} .s936sc-wrap { background:#071512; display:flex; align-items:center; justify-content:center; }
#${PANEL_ID} .s936sc-svg { width:100%; height:100%; display:block; }
#${PANEL_ID} .s936sc-core { transition:filter .4s ease; }
#${PANEL_ID} .s936sc-wrap:hover .s936sc-core { filter:drop-shadow(0 0 4px rgba(0,230,195,.55)); }
#${PANEL_ID} .s936sc-bar { opacity:.35; transform-box:fill-box; transform-origin:center; }
#${PANEL_ID} .s936sc-progressring { opacity:0; transition:opacity .3s ease; }
#${PANEL_ID} .s936sc-wrap.is-active .s936sc-progressring { opacity:1; }
#${PANEL_ID} .s936sc-wrap.is-active .s936sc-bar { opacity:.85; animation:s936ScBars 1.1s ease-in-out infinite; }
#${PANEL_ID} .s936sc-wrap.is-active .s936sc-ring { animation:s936ScRingPulse 2.4s ease-in-out infinite; }
#${PANEL_ID} .s936sc-wrap.is-active .s936sc-core { animation:s936ScCorePulse 2.4s ease-in-out infinite; transform-box:fill-box; transform-origin:center; }
@keyframes s936ScBars { 0%, 100% { transform:scaleY(.7); } 50% { transform:scaleY(1.25); } }
@keyframes s936ScRingPulse { 0%, 100% { opacity:.4; } 50% { opacity:.8; } }
@keyframes s936ScCorePulse { 0%, 100% { transform:scale(1); } 50% { transform:scale(1.04); } }
@media (prefers-reduced-motion: reduce) {
  #${PANEL_ID} .s936sc-wrap.is-active .s936sc-bar,
  #${PANEL_ID} .s936sc-wrap.is-active .s936sc-ring,
  #${PANEL_ID} .s936sc-wrap.is-active .s936sc-core { animation:none; }
}
#${PANEL_ID} .s936lib-list-thumb { width:38px; height:38px; border-radius:7px; flex-shrink:0; background-position:center; background-size:cover; background-color:#0a1614; }

/* Cambio 193: espacio grande de "video/carátula" al reproducir, mismo
   espíritu que el embed de Mini Rockola. */
#${PANEL_ID} .s936lib-compvisual { width:100%; aspect-ratio:16/9; max-height:min(62vh,540px); border-radius:10px; overflow:hidden; margin-bottom:14px; position:relative; background:#000; display:flex; align-items:center; justify-content:center; }
#${PANEL_ID}.s936lib-state-maximized .s936lib-compvisual { max-height:72vh; }
#${PANEL_ID} .s936lib-compvisual-media { width:100%; height:100%; object-fit:contain; }
#${PANEL_ID} .s936lib-compvisual-zoom { background-size:contain; background-repeat:no-repeat; background-position:center; }
/* Radio: la imagen de la emisora se presenta como carátula real, centrada
   y contenida. No se estira un favicon pequeño para llenar todo el mini. */
#${PANEL_ID} .s936lib-radio-visual {
    background:
        radial-gradient(circle at 50% 45%, rgba(0,255,204,.10), transparent 46%),
        linear-gradient(180deg,#071512,#020706);
}
/* Cambio 224: la portada 936 queda SIEMPRE como fondo de Radio.
   Si la emisora trae un logo válido, se superpone sin borrar el fallback.
   Así un favicon vacío, transparente, roto o demasiado pequeño nunca deja
   el Mini Player negro. */
#${PANEL_ID} .s936lib-radio-visual > .s936sc-svg {
    position:absolute;
    inset:0;
    width:100%;
    height:100%;
    z-index:0;
}
#${PANEL_ID} .s936lib-radio-cover-image {
    position:relative;
    z-index:2;
    display:block;
    width:auto;
    height:auto;
    max-width:82%;
    max-height:78%;
    object-fit:contain;
    object-position:center;
    border-radius:10px;
    padding:8px;
    background:rgba(3,12,10,.62);
    border:1px solid rgba(83,214,192,.18);
    box-shadow:0 12px 34px rgba(0,0,0,.48), inset 0 0 18px rgba(0,230,195,.035);
    filter:drop-shadow(0 0 12px rgba(0,230,195,.08));
}
#${PANEL_ID} .s936lib-radio-cover-image.is-small-logo {
    max-width:42%;
    max-height:48%;
    padding:12px;
    border-radius:14px;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-radio-cover-image {
    max-width:84%;
    max-height:78%;
    border-radius:8px;
    padding:6px;
}
#${PANEL_ID}.s936lib-state-mini .s936lib-radio-cover-image.is-small-logo {
    max-width:44%;
    max-height:52%;
    padding:9px;
    border-radius:12px;
}
#${PANEL_ID} .s936lib-compvisual-hint { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; color:#9fb0ae; font-size:.8rem; background:rgba(0,0,0,.35); text-align:center; padding:0 20px; }

/* Cambio 226: Recientes = continuidad de trabajo, no copia de la
   biblioteca. La jerarquía es Continuar → filtros → grupos cronológicos. */

/* Cambio 228: Escenario 936 — portafolio publicable local, preparado
   para conectarse después a cuentas, nube y comunidad real. */
#${PANEL_ID} .s936stage-shell { display:flex; flex-direction:column; gap:17px; }
#${PANEL_ID} .s936stage-hero {
    position:relative; overflow:hidden; min-height:184px; padding:23px;
    border:1px solid rgba(197,138,74,.28); border-radius:16px;
    background:
      radial-gradient(circle at 84% 22%, rgba(0,255,204,.13), transparent 30%),
      radial-gradient(circle at 10% 100%, rgba(197,138,74,.13), transparent 38%),
      linear-gradient(135deg,#0e1716 0%,#071110 58%,#10100d 100%);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.025),0 18px 45px rgba(0,0,0,.22);
}
#${PANEL_ID} .s936stage-hero::after {
    content:'936'; position:absolute; right:22px; bottom:-38px; color:rgba(0,255,204,.035);
    font-size:9rem; line-height:1; font-weight:950; letter-spacing:-10px; pointer-events:none;
}
#${PANEL_ID} .s936stage-heroinner { position:relative; z-index:1; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:24px; align-items:center; }
#${PANEL_ID} .s936stage-kicker { color:#c58a4a; font-size:.59rem; font-weight:950; letter-spacing:2px; text-transform:uppercase; }
#${PANEL_ID} .s936stage-herotitle { margin-top:7px; max-width:650px; color:#effbf8; font-size:1.35rem; line-height:1.18; font-weight:950; letter-spacing:-.25px; }
#${PANEL_ID} .s936stage-herodesc { margin-top:8px; max-width:650px; color:#91a5a1; font-size:.73rem; line-height:1.55; }
#${PANEL_ID} .s936stage-heroactions { margin-top:16px; display:flex; flex-wrap:wrap; gap:8px; }
#${PANEL_ID} .s936stage-primary,
#${PANEL_ID} .s936stage-secondary { border-radius:9px; padding:8px 13px; font:inherit; font-size:.7rem; font-weight:900; cursor:pointer; }
#${PANEL_ID} .s936stage-primary { border:1px solid #00e6b8; background:#00dcb1; color:#042e27; box-shadow:0 0 18px rgba(0,255,204,.16); }
#${PANEL_ID} .s936stage-primary:hover { background:#18ebc2; }
#${PANEL_ID} .s936stage-secondary { border:1px solid rgba(197,138,74,.42); background:rgba(197,138,74,.07); color:#d9a66e; }
#${PANEL_ID} .s936stage-stats { display:grid; grid-template-columns:repeat(3,90px); gap:8px; }
#${PANEL_ID} .s936stage-stat { padding:12px 10px; border:1px solid rgba(255,255,255,.07); border-radius:12px; background:rgba(0,0,0,.18); text-align:center; backdrop-filter:blur(5px); }
#${PANEL_ID} .s936stage-stat strong { display:block; color:#5be8c9; font-size:1.08rem; font-weight:950; }
#${PANEL_ID} .s936stage-stat span { display:block; margin-top:3px; color:#758784; font-size:.55rem; font-weight:800; text-transform:uppercase; letter-spacing:.7px; }
#${PANEL_ID} .s936stage-bar { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
#${PANEL_ID} .s936stage-tabs { display:flex; gap:6px; flex-wrap:wrap; }
#${PANEL_ID} .s936stage-tab { padding:7px 11px; border:1px solid #293233; border-radius:999px; background:#141a1b; color:#91a29f; font:inherit; font-size:.64rem; font-weight:850; cursor:pointer; }
#${PANEL_ID} .s936stage-tab.active { border-color:rgba(0,255,204,.58); background:rgba(0,255,204,.095); color:#5be8c9; }
#${PANEL_ID} .s936stage-localnote { display:flex; align-items:center; gap:7px; color:#768683; font-size:.6rem; }
#${PANEL_ID} .s936stage-localnote::before { content:'●'; color:#c58a4a; font-size:.46rem; }
#${PANEL_ID} .s936stage-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(235px,1fr)); gap:15px; }
#${PANEL_ID} .s936stage-card { overflow:hidden; border:1px solid rgba(255,255,255,.075); border-radius:14px; background:linear-gradient(180deg,rgba(255,255,255,.025),rgba(255,255,255,.01)); transition:transform .16s ease,border-color .16s ease,background .16s ease; }
#${PANEL_ID} .s936stage-card:hover { transform:translateY(-2px); border-color:rgba(0,255,204,.38); background:rgba(0,255,204,.025); }
#${PANEL_ID} .s936stage-card.is-playing { border-color:rgba(0,255,204,.72); box-shadow:0 0 22px rgba(0,255,204,.08); }
#${PANEL_ID} .s936stage-media { position:relative; width:100%; aspect-ratio:16/10; overflow:hidden; background:#06100e; }
#${PANEL_ID} .s936stage-media > img { width:100%; height:100%; object-fit:cover; display:block; }
#${PANEL_ID} .s936stage-media > .s936sc-wrap { width:100%; height:100%; border-radius:0; }
#${PANEL_ID} .s936stage-media > .s936sc-wrap svg { width:100%; height:100%; object-fit:cover; }
#${PANEL_ID} .s936stage-media::after { content:''; position:absolute; inset:0; background:linear-gradient(180deg,transparent 48%,rgba(0,0,0,.58)); pointer-events:none; }
#${PANEL_ID} .s936stage-badges { position:absolute; z-index:3; left:9px; top:9px; display:flex; gap:5px; flex-wrap:wrap; }
#${PANEL_ID} .s936stage-badge { padding:4px 7px; border-radius:999px; border:1px solid rgba(255,255,255,.15); background:rgba(4,11,10,.78); backdrop-filter:blur(7px); color:#c8d6d3; font-size:.51rem; font-weight:900; letter-spacing:.45px; text-transform:uppercase; }
#${PANEL_ID} .s936stage-badge.visibility { color:#d8a56e; border-color:rgba(197,138,74,.36); }
#${PANEL_ID} .s936stage-play { position:absolute; z-index:4; left:50%; top:50%; transform:translate(-50%,-50%); width:46px; height:46px; border-radius:50%; border:1px solid rgba(0,255,204,.65); background:rgba(3,20,17,.76); color:#00ffcc; font-size:1rem; cursor:pointer; box-shadow:0 0 25px rgba(0,255,204,.14); opacity:.88; }
#${PANEL_ID} .s936stage-card:hover .s936stage-play { opacity:1; transform:translate(-50%,-50%) scale(1.04); }
#${PANEL_ID} .s936stage-body { padding:12px 13px 13px; }
#${PANEL_ID} .s936stage-titleline { display:flex; align-items:flex-start; gap:8px; }
#${PANEL_ID} .s936stage-cardtitle { min-width:0; flex:1; color:#edf7f5; font-size:.79rem; font-weight:950; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#${PANEL_ID} .s936stage-author { margin-top:4px; color:#a6b5b2; font-size:.64rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#${PANEL_ID} .s936stage-desc { margin-top:8px; min-height:34px; color:#788985; font-size:.61rem; line-height:1.42; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
#${PANEL_ID} .s936stage-meta { margin-top:9px; display:flex; align-items:center; gap:6px; color:#687875; font-size:.57rem; }
#${PANEL_ID} .s936stage-meta .genre { color:#5bcdb6; }
#${PANEL_ID} .s936stage-actions { margin-top:11px; display:flex; align-items:center; gap:6px; }
#${PANEL_ID} .s936stage-action { min-height:29px; border:1px solid #2d3637; border-radius:8px; background:#151b1c; color:#9eafac; padding:5px 8px; font:inherit; font-size:.61rem; font-weight:800; cursor:pointer; }
#${PANEL_ID} .s936stage-action:hover { border-color:rgba(0,255,204,.45); color:#5be8c9; }
#${PANEL_ID} .s936stage-action.primary { flex:1; color:#00e7ba; border-color:rgba(0,255,204,.35); background:rgba(0,255,204,.055); }
#${PANEL_ID} .s936stage-action.active { color:#d9a66e; border-color:rgba(197,138,74,.48); background:rgba(197,138,74,.07); }
#${PANEL_ID} .s936stage-kebab { width:29px; padding:0; font-size:.9rem; }
#${PANEL_ID} .s936stage-empty { padding:40px 24px; border:1px dashed rgba(91,232,201,.22); border-radius:15px; background:rgba(0,255,204,.018); text-align:center; }
#${PANEL_ID} .s936stage-emptyicon { font-size:2rem; opacity:.8; }
#${PANEL_ID} .s936stage-emptytitle { margin-top:9px; color:#dceae7; font-size:.85rem; font-weight:950; }
#${PANEL_ID} .s936stage-emptydesc { margin:6px auto 14px; max-width:500px; color:#778986; font-size:.68rem; line-height:1.5; }
#${PANEL_ID} .s936stage-community { display:grid; grid-template-columns:auto 1fr auto; gap:13px; align-items:center; padding:15px 16px; border:1px solid rgba(197,138,74,.18); border-radius:13px; background:linear-gradient(90deg,rgba(197,138,74,.055),rgba(0,255,204,.025)); }
#${PANEL_ID} .s936stage-communityicon { width:42px; height:42px; border-radius:12px; display:grid; place-items:center; border:1px solid rgba(197,138,74,.28); background:rgba(197,138,74,.07); font-size:1.1rem; }
#${PANEL_ID} .s936stage-communitytitle { color:#dce9e7; font-size:.72rem; font-weight:950; }
#${PANEL_ID} .s936stage-communitydesc { margin-top:3px; color:#738481; font-size:.61rem; line-height:1.4; }
#${PANEL_ID} .s936stage-soon { color:#c58a4a; font-size:.56rem; font-weight:950; letter-spacing:.9px; text-transform:uppercase; }

/* Cambio 229: Spotlight Cinematic Strip — una franja editorial compacta,
   luminosa y dinámica. Los KPIs salen del banner y pasan a una línea BI
   independiente para que las obras aparezcan mucho antes en pantalla. */
#${PANEL_ID} .s936stage-hero.s936stage-spotlight {
    --stage-a:0,255,204;
    --stage-b:197,138,74;
    position:relative; min-height:132px; padding:0; isolation:isolate; overflow:hidden;
    border-color:rgba(var(--stage-a),.28);
    background:
      radial-gradient(circle at 82% 30%,rgba(var(--stage-a),.15),transparent 30%),
      radial-gradient(circle at 16% 130%,rgba(var(--stage-b),.14),transparent 38%),
      linear-gradient(118deg,#101918 0%,#07110f 56%,#11120e 100%);
    transition:background .65s ease,border-color .65s ease,box-shadow .65s ease;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.025),0 12px 32px rgba(0,0,0,.16);
}
#${PANEL_ID} .s936stage-hero.s936stage-spotlight[data-tone="community"] { --stage-a:52,164,255; --stage-b:0,255,204; }
#${PANEL_ID} .s936stage-hero.s936stage-spotlight[data-tone="collab"] { --stage-a:197,138,74; --stage-b:0,255,204; }
#${PANEL_ID} .s936stage-hero.s936stage-spotlight[data-tone="featured"] { --stage-a:240,178,92; --stage-b:30,219,184; }
#${PANEL_ID} .s936stage-hero.s936stage-spotlight::before {
    content:''; position:absolute; z-index:-2; width:245px; height:245px; right:5.5%; top:50%;
    border-radius:50%; transform:translateY(-50%);
    border:1px solid rgba(var(--stage-a),.18);
    box-shadow:
      0 0 0 18px rgba(var(--stage-a),.045),
      0 0 0 44px rgba(var(--stage-b),.026),
      inset 0 0 42px rgba(var(--stage-a),.055),
      0 0 55px rgba(var(--stage-a),.055);
    opacity:.9; transition:border-color .65s ease,box-shadow .65s ease;
    animation:s936StageOrbitFloat 8s ease-in-out infinite;
}
#${PANEL_ID} .s936stage-hero.s936stage-spotlight::after {
    content:'936'; position:absolute; z-index:-1; right:8.7%; top:50%; transform:translateY(-50%);
    color:rgba(var(--stage-a),.055); font-size:5.8rem; line-height:1; font-weight:950;
    letter-spacing:-5px; text-shadow:0 0 30px rgba(var(--stage-a),.08);
    transition:color .65s ease,text-shadow .65s ease;
}
@keyframes s936StageOrbitFloat {
  0%,100% { transform:translateY(-50%) scale(.98) rotate(-2deg); opacity:.75; }
  50% { transform:translateY(-52%) scale(1.025) rotate(2deg); opacity:1; }
}
#${PANEL_ID} .s936stage-spotlight-grid { position:relative; z-index:1; display:block; min-height:132px; }
#${PANEL_ID} .s936stage-spotlight-main {
    position:relative; min-width:0; min-height:132px; padding:13px 20px 12px;
}
#${PANEL_ID} .s936stage-spotlight-main::before {
    content:''; position:absolute; left:-18%; top:-40%; width:52%; height:190%;
    background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,.032) 49%,transparent 67%);
    transform:translateX(-115%) skewX(-10deg); pointer-events:none;
}
#${PANEL_ID} .s936stage-spotlight.is-running .s936stage-spotlight-main::before {
    animation:s936StageLightSweep 6.5s ease-in-out infinite;
}
@keyframes s936StageLightSweep { 0%,58% { transform:translateX(-115%) skewX(-10deg); } 88%,100% { transform:translateX(275%) skewX(-10deg); } }
#${PANEL_ID} .s936stage-live-label {
    display:inline-flex; align-items:center; gap:6px; color:rgb(var(--stage-b));
    font-size:.49rem; font-weight:950; letter-spacing:1.65px; text-transform:uppercase;
    transition:color .65s ease;
}
#${PANEL_ID} .s936stage-live-label::before {
    content:''; width:5px; height:5px; border-radius:50%; background:rgb(var(--stage-b));
    box-shadow:0 0 9px rgba(var(--stage-b),.62); transition:background .65s ease,box-shadow .65s ease;
}
#${PANEL_ID} .s936stage-slides { display:grid; margin-top:4px; min-height:78px; max-width:min(76%,760px); }
#${PANEL_ID} .s936stage-slide {
    grid-area:1/1; align-self:start; opacity:0; visibility:hidden; pointer-events:none;
    transform:translateX(14px); filter:blur(2px);
    transition:opacity .52s ease,transform .52s cubic-bezier(.2,.8,.2,1),filter .52s ease,visibility .52s;
}
#${PANEL_ID} .s936stage-slide.active { opacity:1; visibility:visible; pointer-events:auto; transform:translateX(0); filter:blur(0); }
#${PANEL_ID} .s936stage-slide-kicker {
    color:rgb(var(--stage-a)); font-size:.51rem; font-weight:900; letter-spacing:1.2px; text-transform:uppercase;
    transition:color .65s ease;
}
#${PANEL_ID} .s936stage-slide-title {
    margin-top:3px; max-width:720px; color:#f3fbf9; font-size:1.12rem;
    line-height:1.14; font-weight:950; letter-spacing:-.28px;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
#${PANEL_ID} .s936stage-slide-desc {
    margin-top:4px; max-width:720px; color:#91a5a1; font-size:.64rem; line-height:1.42;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
#${PANEL_ID} .s936stage-slide-action {
    margin-top:7px; border:1px solid rgba(var(--stage-b),.45); border-radius:8px;
    background:rgba(var(--stage-b),.075); color:rgb(var(--stage-b)); padding:5px 10px;
    font:inherit; font-size:.59rem; font-weight:900; cursor:pointer;
    transition:border-color .16s ease,background .16s ease,transform .16s ease,color .65s ease;
}
#${PANEL_ID} .s936stage-slide-action:hover { border-color:rgb(var(--stage-b)); background:rgba(var(--stage-b),.13); transform:translateY(-1px); }
#${PANEL_ID} .s936stage-spotlight-nav {
    display:flex; align-items:center; gap:6px; position:absolute; right:18px; bottom:11px;
}
#${PANEL_ID} .s936stage-spotlight-arrow {
    width:22px; height:22px; display:grid; place-items:center; padding:0;
    border:1px solid rgba(255,255,255,.09); border-radius:50%; background:rgba(0,0,0,.18);
    color:#839693; font:inherit; font-size:.61rem; cursor:pointer;
}
#${PANEL_ID} .s936stage-spotlight-arrow:hover { color:rgb(var(--stage-a)); border-color:rgba(var(--stage-a),.38); }
#${PANEL_ID} .s936stage-spotlight-dots { display:flex; align-items:center; gap:4px; margin:0 1px; }
#${PANEL_ID} .s936stage-spotlight-dot {
    width:4px; height:4px; padding:0; border:0; border-radius:99px;
    background:#40504d; cursor:pointer; transition:width .2s ease,background .2s ease,box-shadow .2s ease;
}
#${PANEL_ID} .s936stage-spotlight-dot.active { width:15px; background:rgb(var(--stage-a)); box-shadow:0 0 7px rgba(var(--stage-a),.38); }
#${PANEL_ID} .s936stage-spotlight-progress {
    position:absolute; left:0; right:0; bottom:0; height:2px; overflow:hidden; background:rgba(255,255,255,.022);
}
#${PANEL_ID} .s936stage-spotlight-progress i { display:block; width:0; height:100%; background:linear-gradient(90deg,rgb(var(--stage-b)),rgb(var(--stage-a))); }
#${PANEL_ID} .s936stage-spotlight.is-running .s936stage-spotlight-progress i { animation:s936StageSpotlightProgress 6.5s linear forwards; }
@keyframes s936StageSpotlightProgress { from { width:0; } to { width:100%; } }

/* Línea BI compacta: visible, útil y sin convertir el escenario en dashboard. */
#${PANEL_ID} .s936stage-kpi-strip {
    display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); align-items:center;
    min-height:33px; margin-top:-3px; overflow:hidden;
    border:1px solid rgba(255,255,255,.055); border-radius:10px;
    background:linear-gradient(90deg,rgba(255,255,255,.018),rgba(0,255,204,.018),rgba(197,138,74,.018));
}
#${PANEL_ID} .s936stage-kpi {
    min-width:0; height:33px; display:flex; align-items:center; justify-content:center; gap:6px;
    border:0; border-right:1px solid rgba(255,255,255,.055); background:transparent;
    color:#758784; font:inherit; cursor:pointer; transition:background .15s ease,color .15s ease;
}
#${PANEL_ID} .s936stage-kpi:last-child { border-right:0; }
#${PANEL_ID} .s936stage-kpi:hover { background:rgba(0,255,204,.035); color:#a4b7b3; }
#${PANEL_ID} .s936stage-kpi-icon { color:#c58a4a; font-size:.62rem; }
#${PANEL_ID} .s936stage-kpi strong { color:#5be8c9; font-size:.72rem; line-height:1; font-weight:950; }
#${PANEL_ID} .s936stage-kpi span { min-width:0; color:#71827f; font-size:.49rem; font-weight:850; letter-spacing:.45px; text-transform:uppercase; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#${PANEL_ID} .s936stage-kpi.active { background:rgba(197,138,74,.045); }
#${PANEL_ID} .s936stage-kpi.active strong,#${PANEL_ID} .s936stage-kpi.active span { color:#d2a16b; }
#${PANEL_ID} .s936stage-toolbar-filter { position:relative; }
#${PANEL_ID} .s936stage-filterbtn.active {
    border-color:rgba(197,138,74,.62); color:#dca369; background:rgba(197,138,74,.09);
}
#${PANEL_ID} .s936stage-filtercount {
    display:inline-grid; place-items:center; min-width:16px; height:16px; margin-left:5px; padding:0 4px;
    border-radius:99px; background:#c58a4a; color:#17110b; font-size:.52rem; font-weight:950;
}
@media (max-width:760px) {
  #${PANEL_ID} .s936stage-hero.s936stage-spotlight,
  #${PANEL_ID} .s936stage-spotlight-grid,
  #${PANEL_ID} .s936stage-spotlight-main { min-height:142px; }
  #${PANEL_ID} .s936stage-slides { max-width:82%; min-height:88px; }
  #${PANEL_ID} .s936stage-slide-title { font-size:1rem; white-space:normal; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
  #${PANEL_ID} .s936stage-slide-desc { white-space:normal; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
  #${PANEL_ID} .s936stage-hero.s936stage-spotlight::before { right:-35px; opacity:.65; }
  #${PANEL_ID} .s936stage-hero.s936stage-spotlight::after { right:4%; }
}
@media (max-width:520px) {
  #${PANEL_ID} .s936stage-hero.s936stage-spotlight,
  #${PANEL_ID} .s936stage-spotlight-grid,
  #${PANEL_ID} .s936stage-spotlight-main { min-height:156px; }
  #${PANEL_ID} .s936stage-spotlight-main { padding:12px 14px; }
  #${PANEL_ID} .s936stage-slides { max-width:100%; padding-right:46px; }
  #${PANEL_ID} .s936stage-spotlight-nav { right:12px; bottom:9px; }
  #${PANEL_ID} .s936stage-kpi-strip { grid-template-columns:repeat(2,minmax(0,1fr)); }
  #${PANEL_ID} .s936stage-kpi:nth-child(2) { border-right:0; }
  #${PANEL_ID} .s936stage-kpi:nth-child(-n+2) { border-bottom:1px solid rgba(255,255,255,.055); }
}
@media (prefers-reduced-motion:reduce) {
  #${PANEL_ID} .s936stage-slide { transition:none; filter:none; }
  #${PANEL_ID} .s936stage-spotlight-progress i,
  #${PANEL_ID} .s936stage-spotlight-main::before,
  #${PANEL_ID} .s936stage-hero.s936stage-spotlight::before { animation:none !important; }
}

.s936stage-filter-layer { position:fixed; inset:0; z-index:2147483600; background:transparent; }
.s936stage-filter-popover {
    position:fixed; width:min(330px,calc(100vw - 24px)); padding:14px;
    border:1px solid rgba(91,232,201,.24); border-radius:13px;
    background:linear-gradient(180deg,#171e1f,#0d1213); color:#eaf5f3;
    box-shadow:0 22px 65px rgba(0,0,0,.62),0 0 30px rgba(0,255,204,.04);
}
.s936stage-filter-title { color:#f0f8f6; font-size:.78rem; font-weight:950; }
.s936stage-filter-sub { margin-top:3px; color:#70817e; font-size:.58rem; line-height:1.4; }
.s936stage-filter-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin-top:12px; }
.s936stage-filter-field { display:flex; flex-direction:column; gap:5px; }
.s936stage-filter-field.wide { grid-column:1/-1; }
.s936stage-filter-field label { color:#7e908d; font-size:.52rem; font-weight:900; letter-spacing:.65px; text-transform:uppercase; }
.s936stage-filter-field select {
    width:100%; border:1px solid #303a3b; border-radius:8px; background:#111718; color:#cbd8d5;
    padding:7px 8px; font:inherit; font-size:.64rem;
}
.s936stage-filter-check { display:flex; align-items:center; gap:8px; color:#a5b4b1; font-size:.63rem; cursor:pointer; }
.s936stage-filter-check input { accent-color:#00dcb1; }
.s936stage-filter-actions { display:flex; justify-content:flex-end; gap:7px; margin-top:13px; }
.s936stage-filter-actions button { border-radius:8px; padding:7px 11px; font:inherit; font-size:.62rem; font-weight:900; cursor:pointer; }
.s936stage-filter-clear { border:1px solid #30393a; background:#121819; color:#899a97; }
.s936stage-filter-apply { border:1px solid #00dcb1; background:#00dcb1; color:#052f28; }
#${PANEL_ID} .s936stage-bar { align-items:center; }
#${PANEL_ID} .s936stage-bar-right { display:flex; align-items:center; gap:7px; flex-wrap:wrap; }
#${PANEL_ID} .s936stage-resultcount { color:#71827f; font-size:.59rem; }
#${PANEL_ID} .s936stage-filter-summary { display:flex; gap:5px; align-items:center; flex-wrap:wrap; }
#${PANEL_ID} .s936stage-filter-pill {
    padding:4px 7px; border:1px solid rgba(197,138,74,.28); border-radius:999px;
    background:rgba(197,138,74,.055); color:#c99660; font-size:.52rem; font-weight:800;
}
#${PANEL_ID} .s936stage-badge.collab { color:#73e5cc; border-color:rgba(0,255,204,.34); }
@media (max-width:520px) {
  .s936stage-filter-grid { grid-template-columns:1fr; }
  .s936stage-filter-field.wide { grid-column:auto; }
}

.s936stage-modal-overlay { position:fixed; inset:0; z-index:2147483647; display:flex; align-items:center; justify-content:center; padding:18px; background:rgba(3,7,7,.72); backdrop-filter:blur(9px); }
.s936stage-modal { width:min(720px,96vw); max-height:92vh; overflow:auto; border:1px solid rgba(0,255,204,.28); border-radius:17px; background:linear-gradient(180deg,#151b1c,#0b0f10); box-shadow:0 28px 90px rgba(0,0,0,.72),0 0 45px rgba(0,255,204,.055); color:#e9f5f3; }
.s936stage-modal-head { position:sticky; top:0; z-index:2; display:flex; justify-content:space-between; gap:16px; align-items:flex-start; padding:17px 19px; border-bottom:1px solid rgba(255,255,255,.075); background:rgba(18,24,25,.96); backdrop-filter:blur(10px); }
.s936stage-modal-kicker { color:#c58a4a; font-size:.55rem; font-weight:950; letter-spacing:1.6px; text-transform:uppercase; }
.s936stage-modal-title { margin-top:4px; color:#f0f8f6; font-size:1rem; font-weight:950; }
.s936stage-modal-close { border:0; background:transparent; color:#93a29f; font-size:1.1rem; cursor:pointer; }
.s936stage-modal-body { display:grid; grid-template-columns:1.1fr .9fr; gap:18px; padding:18px 19px 20px; }
.s936stage-form { display:flex; flex-direction:column; gap:11px; }
.s936stage-field { display:flex; flex-direction:column; gap:5px; }
.s936stage-field label { color:#8fa09d; font-size:.58rem; font-weight:900; letter-spacing:.6px; text-transform:uppercase; }
.s936stage-field input,.s936stage-field select,.s936stage-field textarea { width:100%; box-sizing:border-box; border:1px solid #30393a; border-radius:9px; background:#111718; color:#e8f2f0; padding:8px 9px; font:inherit; font-size:.72rem; outline:none; }
.s936stage-field textarea { min-height:88px; resize:vertical; line-height:1.45; }
.s936stage-field input:focus,.s936stage-field select:focus,.s936stage-field textarea:focus { border-color:#00dcb1; box-shadow:0 0 0 2px rgba(0,255,204,.06); }
.s936stage-checks { display:grid; gap:7px; padding:10px; border:1px solid rgba(255,255,255,.07); border-radius:10px; background:rgba(255,255,255,.015); }
.s936stage-check { display:flex; gap:8px; align-items:flex-start; color:#9aaba7; font-size:.63rem; line-height:1.35; }
.s936stage-check input { margin-top:2px; accent-color:#00dcb1; }
.s936stage-preview { display:flex; flex-direction:column; gap:10px; }
.s936stage-previewbox { overflow:hidden; aspect-ratio:16/10; border:1px solid rgba(91,232,201,.18); border-radius:13px; background:#07100f; }
.s936stage-previewbox img { width:100%; height:100%; object-fit:cover; display:block; }
.s936stage-previewbox .s936sc-wrap { width:100%; height:100%; }
.s936stage-previewnote { color:#778784; font-size:.6rem; line-height:1.45; }
.s936stage-modal-actions { display:flex; justify-content:flex-end; gap:8px; padding-top:4px; }
@media (max-width:760px) {
  #${PANEL_ID} .s936stage-heroinner { grid-template-columns:1fr; }
  #${PANEL_ID} .s936stage-stats { grid-template-columns:repeat(3,1fr); }
  .s936stage-modal-body { grid-template-columns:1fr; }
}
@media (max-width:520px) {
  #${PANEL_ID} .s936stage-hero { padding:17px; }
  #${PANEL_ID} .s936stage-herotitle { font-size:1.05rem; }
  #${PANEL_ID} .s936stage-grid { grid-template-columns:1fr; }
  #${PANEL_ID} .s936stage-community { grid-template-columns:auto 1fr; }
  #${PANEL_ID} .s936stage-soon { grid-column:2; }
}
#${PANEL_ID} .s936recent-shell { display:flex; flex-direction:column; gap:16px; }
#${PANEL_ID} .s936recent-hero {
    position:relative;
    overflow:hidden;
    display:flex;
    align-items:center;
    justify-content:space-between;
    gap:18px;
    min-height:86px;
    padding:17px 20px;
    border:1px solid rgba(91,232,201,.18);
    border-radius:14px;
    background:
      radial-gradient(circle at 88% 20%, rgba(0,255,204,.14), transparent 32%),
      linear-gradient(135deg, rgba(15,46,40,.88), rgba(9,18,17,.96) 58%, rgba(21,16,11,.92));
    box-shadow:inset 0 1px 0 rgba(255,255,255,.035), 0 12px 28px rgba(0,0,0,.18);
}
#${PANEL_ID} .s936recent-hero::after {
    content:'936'; position:absolute; right:24px; top:50%; transform:translateY(-52%);
    font-size:4rem; line-height:1; font-weight:950; letter-spacing:5px;
    color:rgba(0,255,204,.035); pointer-events:none;
}
#${PANEL_ID} .s936recent-hero-copy { position:relative; z-index:1; min-width:0; }
#${PANEL_ID} .s936recent-kicker { color:#c58a4a; font-size:.58rem; font-weight:900; letter-spacing:1.6px; text-transform:uppercase; }
#${PANEL_ID} .s936recent-title { margin-top:4px; color:#eaf8f5; font-size:1.05rem; font-weight:900; letter-spacing:.1px; }
#${PANEL_ID} .s936recent-summary { margin-top:5px; color:#91a6a2; font-size:.68rem; line-height:1.45; }
#${PANEL_ID} .s936recent-livepill {
    position:relative; z-index:1; display:flex; align-items:center; gap:7px; flex-shrink:0;
    padding:7px 11px; border-radius:999px; border:1px solid rgba(0,255,204,.25);
    background:rgba(0,255,204,.07); color:#5be8c9; font-size:.64rem; font-weight:850;
}
#${PANEL_ID} .s936recent-livepill::before { content:''; width:6px; height:6px; border-radius:50%; background:#00ffcc; box-shadow:0 0 9px rgba(0,255,204,.85); }
#${PANEL_ID} .s936recent-section { display:flex; flex-direction:column; gap:9px; }
#${PANEL_ID} .s936recent-sectionhead { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:24px; }
#${PANEL_ID} .s936recent-sectiontitle { color:#dce9e7; font-size:.72rem; font-weight:900; letter-spacing:.85px; text-transform:uppercase; }
#${PANEL_ID} .s936recent-sectionnote { color:#72817f; font-size:.62rem; }
#${PANEL_ID} .s936recent-continue-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; }
#${PANEL_ID} .s936recent-continue-card {
    position:relative; overflow:hidden; display:grid; grid-template-columns:86px minmax(0,1fr) auto;
    align-items:center; gap:10px; min-height:72px; padding:8px;
    border:1px solid rgba(255,255,255,.07); border-radius:12px;
    background:linear-gradient(135deg, rgba(255,255,255,.035), rgba(0,255,204,.018));
    cursor:pointer; transition:transform .15s ease, border-color .15s ease, background .15s ease;
}
#${PANEL_ID} .s936recent-continue-card:hover { transform:translateY(-1px); border-color:rgba(0,255,204,.38); background:rgba(0,255,204,.045); }
#${PANEL_ID} .s936recent-continue-card.is-current { border-color:rgba(0,255,204,.55); box-shadow:inset 0 0 22px rgba(0,255,204,.035); }
#${PANEL_ID} .s936recent-continue-thumb { width:86px; aspect-ratio:16/10; border-radius:8px; overflow:hidden; background:#06110f center/cover no-repeat; }
#${PANEL_ID} .s936recent-continue-copy { min-width:0; }
#${PANEL_ID} .s936recent-continue-title { color:#f0f7f6; font-size:.73rem; font-weight:850; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#${PANEL_ID} .s936recent-continue-meta { margin-top:4px; color:#849491; font-size:.61rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#${PANEL_ID} .s936recent-continue-play { width:29px; height:29px; border-radius:50%; border:1px solid rgba(0,255,204,.45); background:rgba(0,255,204,.1); color:#00ffcc; cursor:pointer; font-size:.68rem; }
#${PANEL_ID} .s936recent-filterbar { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:2px 0 1px; }
#${PANEL_ID} .s936recent-chips { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
#${PANEL_ID} .s936recent-filterchip {
    border:1px solid #2b3435; background:#171d1f; color:#93a29f; border-radius:999px;
    padding:6px 11px; font-size:.65rem; font-weight:800; cursor:pointer;
}
#${PANEL_ID} .s936recent-filterchip:hover { border-color:rgba(91,232,201,.45); color:#cce9e3; }
#${PANEL_ID} .s936recent-filterchip.active { background:rgba(0,255,204,.11); border-color:#00dcb1; color:#5be8c9; }
#${PANEL_ID} .s936recent-count { margin-left:4px; opacity:.58; font-size:.56rem; }
#${PANEL_ID} .s936recent-sort { background:#171d1f; border:1px solid #2b3435; color:#a9b7b4; border-radius:8px; padding:6px 9px; font:inherit; font-size:.65rem; cursor:pointer; }
#${PANEL_ID} .s936recent-group { display:flex; flex-direction:column; gap:9px; }
#${PANEL_ID} .s936recent-grouphead { display:flex; align-items:center; gap:9px; color:#83928f; font-size:.62rem; font-weight:900; letter-spacing:1px; text-transform:uppercase; }
#${PANEL_ID} .s936recent-grouphead::after { content:''; height:1px; flex:1; background:linear-gradient(90deg, rgba(91,232,201,.16), transparent); }
#${PANEL_ID} .s936recent-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(190px,1fr)); gap:14px; }
#${PANEL_ID} .s936recent-card { position:relative; overflow:visible; border-radius:11px; }
#${PANEL_ID} .s936recent-card .s936lib-ytthumb { border-radius:10px; box-shadow:0 8px 22px rgba(0,0,0,.2); }
#${PANEL_ID} .s936recent-card.is-current { border-color:rgba(0,255,204,.72); background:rgba(0,255,204,.055); }
#${PANEL_ID} .s936recent-typebadge {
    position:absolute; z-index:5; left:7px; top:7px; display:inline-flex; align-items:center; gap:4px;
    padding:4px 7px; border-radius:999px; background:rgba(5,13,12,.78);
    border:1px solid rgba(255,255,255,.11); backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px);
    color:#dff8f2; font-size:.52rem; font-weight:900; letter-spacing:.55px; text-transform:uppercase;
}
#${PANEL_ID} .s936recent-statebadge {
    position:absolute; z-index:5; right:7px; top:7px; padding:4px 7px; border-radius:999px;
    background:rgba(0,255,204,.13); border:1px solid rgba(0,255,204,.42);
    color:#66f4d7; font-size:.52rem; font-weight:900; letter-spacing:.45px;
}
#${PANEL_ID} .s936recent-cardauthor { margin-top:4px; color:#a8b6b3; font-size:.66rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#${PANEL_ID} .s936recent-cardfooter { display:flex; align-items:center; gap:7px; min-height:25px; margin-top:5px; }
#${PANEL_ID} .s936recent-activity { min-width:0; flex:1; color:#73827f; font-size:.61rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#${PANEL_ID} .s936recent-goto { width:24px; height:24px; border-radius:7px; border:1px solid #2d3637; background:#151b1c; color:#8da09c; cursor:pointer; }
#${PANEL_ID} .s936recent-goto:hover { border-color:#00dcb1; color:#5be8c9; }
#${PANEL_ID} .s936recent-progress { position:absolute; z-index:6; left:7px; right:7px; bottom:7px; height:3px; border-radius:4px; background:rgba(0,0,0,.42); overflow:hidden; }
#${PANEL_ID} .s936recent-progress b { display:block; width:0; height:100%; border-radius:inherit; background:#00ffcc; box-shadow:0 0 7px rgba(0,255,204,.6); }
#${PANEL_ID} .s936recent-list { display:flex; flex-direction:column; gap:3px; }
#${PANEL_ID} .s936recent-listrow { position:relative; border:1px solid transparent; }
#${PANEL_ID} .s936recent-listrow.is-current { border-color:rgba(0,255,204,.42); background:rgba(0,255,204,.07); }
#${PANEL_ID} .s936recent-listbadge { min-width:84px; color:#6fdcc5; font-size:.58rem; font-weight:850; text-transform:uppercase; }
#${PANEL_ID} .s936recent-empty {
    padding:44px 22px; border:1px dashed rgba(91,232,201,.2); border-radius:14px;
    text-align:center; background:rgba(0,255,204,.018); color:#8fa09d; font-size:.78rem; line-height:1.6;
}
@media (max-width:760px) {
  #${PANEL_ID} .s936recent-continue-grid { grid-template-columns:1fr; }
  #${PANEL_ID} .s936recent-hero { padding:15px; }
  #${PANEL_ID} .s936recent-livepill { display:none; }
}
@media (prefers-reduced-motion: reduce) {
  #${PANEL_ID} .s936recent-continue-card { transition:none; }
}

/* Cambio 230: barra de acciones de Escenario integrada con el transporte.
   Filtros es una acción secundaria técnica; Publicar obra es la única
   acción primaria. Todos los elementos comparten altura, radio y ritmo. */
#${PANEL_ID} .s936stage-controlrow {
    gap:8px;
}
#${PANEL_ID} .s936stage-toolbar {
    flex-wrap:nowrap;
    gap:8px;
    align-items:center;
}
#${PANEL_ID} .s936stage-search {
    height:34px;
    padding:0 12px;
    border-radius:9px;
    border-color:#343d3f;
    background:linear-gradient(180deg,#1b2123,#181e20);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.025);
}
#${PANEL_ID} .s936stage-search:focus {
    outline:none;
    border-color:rgba(91,232,201,.52);
    box-shadow:0 0 0 2px rgba(0,255,204,.055),inset 0 1px 0 rgba(255,255,255,.03);
}
#${PANEL_ID} .s936stage-toolbtn,
#${PANEL_ID} .s936stage-publishbtn {
    height:34px;
    display:inline-flex;
    align-items:center;
    justify-content:center;
    gap:6px;
    flex:0 0 auto;
    border-radius:9px;
    padding:0 11px;
    font:inherit;
    font-size:.68rem;
    font-weight:850;
    white-space:nowrap;
    cursor:pointer;
    transition:border-color .15s ease,background .15s ease,color .15s ease,box-shadow .15s ease,transform .15s ease;
}
#${PANEL_ID} .s936stage-toolbtn {
    border:1px solid #384143;
    background:linear-gradient(180deg,#1b2123,#151b1d);
    color:#b1bfbc;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.025);
}
#${PANEL_ID} .s936stage-toolbtn:hover {
    border-color:rgba(197,138,74,.48);
    background:linear-gradient(180deg,#211f1c,#181b1b);
    color:#e2ece9;
}
#${PANEL_ID} .s936stage-toolicon {
    color:#c58a4a;
    font-size:.78rem;
    line-height:1;
    text-shadow:0 0 6px rgba(197,138,74,.2);
}
#${PANEL_ID} .s936stage-filterbtn.active {
    border-color:rgba(197,138,74,.56);
    background:linear-gradient(180deg,rgba(197,138,74,.12),rgba(197,138,74,.055));
    color:#e0c09d;
}
#${PANEL_ID} .s936stage-filtercount {
    min-width:16px;
    height:16px;
    margin-left:0;
    padding:0 4px;
    border:1px solid rgba(255,255,255,.12);
    background:#c58a4a;
    color:#17110b;
    box-shadow:0 0 8px rgba(197,138,74,.18);
}
#${PANEL_ID} .s936stage-publishbtn {
    min-width:112px;
    border:1px solid #00e4b8;
    background:linear-gradient(180deg,#00e5b7,#00cfa6);
    color:#042f28;
    box-shadow:0 0 12px rgba(0,255,204,.14),inset 0 1px 0 rgba(255,255,255,.22);
}
#${PANEL_ID} .s936stage-publishbtn:hover {
    background:linear-gradient(180deg,#1aefc4,#00d9ae);
    box-shadow:0 0 17px rgba(0,255,204,.23),inset 0 1px 0 rgba(255,255,255,.25);
    transform:translateY(-1px);
}
#${PANEL_ID} .s936stage-publishicon {
    font-size:.8rem;
    line-height:1;
    font-weight:950;
}
#${PANEL_ID} .s936stage-controlrow .s936lib-vol {
    margin-left:2px;
    padding-left:10px;
    border-left:1px solid rgba(255,255,255,.09);
}
@media (max-width:720px) {
  #${PANEL_ID} .s936stage-toolbar { flex-wrap:wrap; }
  #${PANEL_ID} .s936stage-search { flex-basis:100%; order:1; }
  #${PANEL_ID} .s936stage-toolbtn { order:2; margin-left:auto; }
  #${PANEL_ID} .s936stage-publishbtn { order:3; }
}
@media (max-width:480px) {
  #${PANEL_ID} .s936stage-tooltext,
  #${PANEL_ID} .s936stage-publishtext { display:none; }
  #${PANEL_ID} .s936stage-toolbtn,
  #${PANEL_ID} .s936stage-publishbtn { min-width:34px; width:34px; padding:0; }
}
`;
        document.head.appendChild(style);
    }

    // Cambio 210 (Fase 2): conecta el analizador real UNA sola vez — si ya
    // existe, lo reutiliza. `createMediaElementSource` solo se puede llamar
    // una vez por elemento <audio> en toda su vida, por eso se cachea.
    function ensureAudioAnalyser(){
        if(!audioEl) return null;
        if(s936Analyser) return s936Analyser;
        try {
            s936AudioCtx = s936AudioCtx || new (window.AudioContext || window.webkitAudioContext)();
            s936AnalyserSource = s936AudioCtx.createMediaElementSource(audioEl);
            s936Analyser = s936AudioCtx.createAnalyser();
            s936Analyser.fftSize = 64;
            s936AnalyserSource.connect(s936Analyser);
            s936Analyser.connect(s936AudioCtx.destination);
            s936FreqData = new Uint8Array(s936Analyser.frequencyBinCount);
        } catch(_) { /* navegador sin soporte, o ya conectado — cae al procedimental */ }
        return s936Analyser;
    }

    // ---------------------------------------------------------------
    // Ecualizador animado — solo corre mientras algo esté sonando
    // ---------------------------------------------------------------
    function startEqAnimation(){
        stopEqAnimation();
        const radioIsActive = !!(lastActiveSource === 'local' && currentPlayingRadioId && radioEl && !radioEl.paused);
        if(s936AudioCtx && s936AudioCtx.state === 'suspended') s936AudioCtx.resume().catch(()=>{});
        if(!radioIsActive) ensureAudioAnalyser();
        eqTimer = setInterval(() => {
            const panel = document.getElementById(PANEL_ID);
            if(!panel) return;
            const bars = panel.querySelectorAll('.s936lib-eqside i');
            // Cambio 216: los dos lados quedan ENCONTRADOS. En ambos, las
            // barras pequeñas miran al 936 y las de mayor energía crecen
            // hacia afuera. El lado derecho invierte el orden espectral; ya
            // no avanza en la misma dirección visual que el izquierdo.
            const barGeometry = (bar) => {
                const side = bar.parentElement;
                const children = Array.from(side.children);
                const localIndex = Math.max(0, children.indexOf(bar));
                const total = Math.max(1, children.length);
                const isRight = side.classList.contains('right');
                const spectrumIndex = isRight ? (total - 1 - localIndex) : localIndex;
                const outward = isRight
                    ? (localIndex / Math.max(1, total - 1))
                    : ((total - 1 - localIndex) / Math.max(1, total - 1));
                return { spectrumIndex, outward, total };
            };

            // Cambio 210: si hay audio LOCAL sonando (composición/MP3) y el
            // analizador está conectado, usa datos REALES del espectro.
            if(!radioIsActive && s936Analyser && audioEl && audioEl.src && !audioEl.paused){
                s936Analyser.getByteFrequencyData(s936FreqData);
                const n = s936FreqData.length;
                bars.forEach((bar) => {
                    const { spectrumIndex, outward, total } = barGeometry(bar);
                    const bin = 1 + Math.floor((spectrumIndex / Math.max(1, total - 1)) * (n - 1) * 0.7);
                    const v = s936FreqData[Math.min(bin, n - 1)] / 255;
                    const shape = 0.42 + outward * 0.58;
                    bar.style.height = (3 + v * 19 * shape) + 'px';
                });
            } else {
                // YouTube no expone su audio al analizador. Conserva una
                // animación procedural, pero con la misma geometría encontrada:
                // pequeña junto al 936 y más amplia hacia los extremos.
                bars.forEach((bar) => {
                    const { outward } = barGeometry(bar);
                    const shape = 0.32 + outward * 0.68;
                    bar.style.height = (3 + Math.random() * 19 * shape) + 'px';
                });
            }
        }, 110);
    }
    function stopEqAnimation(){
        if(eqTimer){ clearInterval(eqTimer); eqTimer = null; }
        const panel = document.getElementById(PANEL_ID);
        if(panel) panel.querySelectorAll('.s936lib-eqside i').forEach((bar) => { bar.style.height = '3px'; });
    }

    // ---------------------------------------------------------------
    // Búsqueda genérica
    // ---------------------------------------------------------------
    function normalizeSearchText(value){
        return String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[_-]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }
    function matchesSearch(item, extraFields){
        if(activePlaylistFilter && !(item.playlists || []).includes(activePlaylistFilter)) return false;
        if(!searchQuery) return true;
        const q = normalizeSearchText(searchQuery);
        const fields = [item.title, item.name, item.author, item.genre, ...(item.playlists || [])].concat(extraFields || []);
        return fields.some((field) => normalizeSearchText(field).includes(q));
    }

    function buildPlaylistFilterButton(scopeList){
        const options = scopeList ? playlistsUsedBy(scopeList) : allPlaylists();
        const btn = el('button', 's936lib-iconbtn' + (activePlaylistFilter ? ' active' : ''), '⏷');
        btn.title = activePlaylistFilter ? ('Filtrando: ' + activePlaylistFilter) : 'Filtrar por lista';
        btn.style.cssText = 'width:32px;height:32px;font-size:.85rem;flex-shrink:0;';
        btn.onclick = (e) => {
            e.stopPropagation();
            if(genrePlaylistPopoverEl){ closeGenrePlaylistPopover(); return; }
            const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
            pop.appendChild(el('div', 's936lib-gptitle', 'Filtrar por lista'));
            const chips = el('div', 's936lib-gpchips');
            const allBtn = el('button', 's936lib-gpchip' + (!activePlaylistFilter ? ' active' : ''), 'Todas');
            allBtn.type = 'button';
            allBtn.onclick = (ev) => { ev.preventDefault(); activePlaylistFilter = null; closeGenrePlaylistPopover(); renderBodyOnly(); };
            chips.appendChild(allBtn);
            options.forEach((name) => {
                const chip = el('button', 's936lib-gpchip' + (activePlaylistFilter === name ? ' active' : ''), name);
                chip.type = 'button';
                chip.onclick = (ev) => { ev.preventDefault(); activePlaylistFilter = name; closeGenrePlaylistPopover(); renderBodyOnly(); };
                chips.appendChild(chip);
            });
            if(!options.length) chips.appendChild(el('div', 's936lib-gpempty', 'Todavía no tienes listas creadas.'));
            pop.appendChild(chips);
            pop.addEventListener('click', (ev) => ev.stopPropagation());
            document.body.appendChild(pop);
            positionFloatingPopover(pop, btn);
            genrePlaylistPopoverEl = pop;
        };
        return btn;
    }

    // Cambio 194: la flecha de Composiciones ahora es un filtro rápido por
    // álbum (mismo patrón que el de listas), en vez de abrir el modal de
    // configuración completo — ese quedó en su propio botón aparte.
    function buildAlbumFilterButton(){
        const activeAlbum = activeAlbumFilter && activeAlbumFilter !== 'none' ? getAlbum(activeAlbumFilter) : null;
        const label = activeAlbumFilter === 'none' ? 'Sin álbum' : (activeAlbum ? activeAlbum.name : null);
        const btn = el('button', 's936lib-iconbtn' + (activeAlbumFilter ? ' active' : ''), '⏷');
        btn.title = label ? ('Filtrando: ' + label) : 'Filtrar por álbum';
        btn.style.cssText = 'width:32px;height:32px;font-size:.85rem;flex-shrink:0;';
        btn.onclick = (e) => {
            e.stopPropagation();
            if(genrePlaylistPopoverEl){ closeGenrePlaylistPopover(); return; }
            const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
            pop.appendChild(el('div', 's936lib-gptitle', 'Filtrar por álbum'));
            const chips = el('div', 's936lib-gpchips');
            const allBtn = el('button', 's936lib-gpchip' + (!activeAlbumFilter ? ' active' : ''), 'Todos');
            allBtn.type = 'button';
            allBtn.onclick = (ev) => { ev.preventDefault(); activeAlbumFilter = null; closeGenrePlaylistPopover(); renderBodyOnly(); };
            chips.appendChild(allBtn);
            const noAlbumCount = store.compositions.filter(x => !x.albumId).length;
            if(noAlbumCount){
                const noneBtn = el('button', 's936lib-gpchip' + (activeAlbumFilter === 'none' ? ' active' : ''), 'Sin álbum');
                noneBtn.type = 'button';
                noneBtn.onclick = (ev) => { ev.preventDefault(); activeAlbumFilter = 'none'; closeGenrePlaylistPopover(); renderBodyOnly(); };
                chips.appendChild(noneBtn);
            }
            allAlbums().forEach((a) => {
                const chip = el('button', 's936lib-gpchip' + (activeAlbumFilter === a.id ? ' active' : ''), a.name);
                chip.type = 'button';
                chip.onclick = (ev) => { ev.preventDefault(); activeAlbumFilter = a.id; closeGenrePlaylistPopover(); renderBodyOnly(); };
                chips.appendChild(chip);
            });
            if(!allAlbums().length) chips.appendChild(el('div', 's936lib-gpempty', 'Todavía no tienes álbumes — créalos con el botón ⚙ de aquí al lado.'));
            pop.appendChild(chips);
            pop.addEventListener('click', (ev) => ev.stopPropagation());
            document.body.appendChild(pop);
            positionFloatingPopover(pop, btn);
            genrePlaylistPopoverEl = pop;
        };
        return btn;
    }

    // ---------------------------------------------------------------
    // Composiciones
    // ---------------------------------------------------------------
    function compositionCardActions(item, compact){
        const box = el('div', 's936lib-cardactions');
        const isPlaying = currentPlayingComp === item.id && !!audioEl && !audioEl.paused;
        const playBtn = el('button', 's936lib-mini play', isPlaying ? '⏸ Sonando' : '▶ Play');
        playBtn.onclick = (e) => { e.stopPropagation(); previewComposition(item.id); };
        box.appendChild(playBtn);
        if(compact){
            const openBtn = el('button', 's936lib-iconbtn', '⏏');
            openBtn.title = 'Abrir';
            openBtn.onclick = (e) => { e.stopPropagation(); openComposition(item.id); };
            const dupBtn = el('button', 's936lib-iconbtn', '⧉');
            dupBtn.title = 'Duplicar';
            dupBtn.onclick = (e) => { e.stopPropagation(); duplicateComposition(item.id); };
            const delBtn = el('button', 's936lib-iconbtn danger', '✕');
            delBtn.title = 'Borrar';
            delBtn.onclick = (e) => { e.stopPropagation(); deleteComposition(item.id); };
            box.append(openBtn, dupBtn, delBtn);
        } else {
            const openBtn = el('button', 's936lib-mini', 'Abrir');
            openBtn.onclick = (e) => { e.stopPropagation(); openComposition(item.id); };
            const dupBtn = el('button', 's936lib-mini', 'Duplicar');
            dupBtn.onclick = (e) => { e.stopPropagation(); duplicateComposition(item.id); };
            const delBtn = el('button', 's936lib-mini danger', 'Borrar');
            delBtn.onclick = (e) => { e.stopPropagation(); deleteComposition(item.id); };
            box.append(openBtn, dupBtn, delBtn);
        }
        return box;
    }

    // Cambio 174: menú de tres puntos genérico — igual patrón que el "..."
    // de YouTube, reutilizable en cualquier tarjeta. Solo un menú abierto
    // a la vez (se cierra al abrir otro o al hacer clic afuera).
    let openMenuEl = null;
    function closeAnyOpenMenu(){
        if(openMenuEl){ openMenuEl.classList.remove('open'); openMenuEl = null; }
    }
    document.addEventListener('click', (e) => {
        if(openMenuEl && !e.target.closest('.s936lib-kebabwrap') && !e.target.closest('.s936lib-menu-floating')) closeAnyOpenMenu();
    });
    function buildKebabMenu(items){
        const wrap = el('div', 's936lib-kebabwrap');
        const btn = el('button', 's936lib-kebab', '⋮');
        const menu = el('div', 's936lib-menu s936lib-menu-floating');
        items.forEach(({icon, label, danger, onClick}) => {
            const item = el('button', 's936lib-menu-item' + (danger ? ' danger' : ''));
            item.appendChild(el('span', 'ic', icon || ''));
            item.appendChild(el('span', '', label));
            item.onclick = (e) => { e.stopPropagation(); closeAnyOpenMenu(); onClick(); };
            menu.appendChild(item);
        });
        // Cambio 178: el menú se agrega directo a <body> con position:fixed
        // (no dentro de la tarjeta) — así el scroll de la lista nunca lo
        // recorta ni lo tapa, igual que el tooltip global (Cambio 162).
        document.body.appendChild(menu);
        btn.onclick = (e) => {
            e.stopPropagation();
            if(openMenuEl === menu){ closeAnyOpenMenu(); return; }
            closeAnyOpenMenu();
            const rect = btn.getBoundingClientRect();
            menu.style.left = '0px';
            menu.style.top = '0px';
            menu.classList.add('open');
            // Medir después de mostrarlo para saber su tamaño real y no
            // salirse de la pantalla por abajo o por la derecha.
            const menuRect = menu.getBoundingClientRect();
            let left = rect.right - menuRect.width;
            let top = rect.bottom + 4;
            if(top + menuRect.height > window.innerHeight - 8) top = rect.top - menuRect.height - 4;
            if(left < 8) left = 8;
            menu.style.left = left + 'px';
            menu.style.top = top + 'px';
            openMenuEl = menu;
        };
        wrap.appendChild(btn);
        return wrap;
    }

    // Cambio 186: componente reutilizable de "género + listas", usado al
    // agregar/guardar en los 3 lados (Composiciones, Audio MP3, YouTube)
    // y también al editar después. El género es un solo valor musical
    // (editable solo si genreEditable=true — en Composiciones viene
    // automático del estilo, no se pregunta de nuevo); las listas son
    // muchas-a-muchas, siempre editables: casillas de las que ya existen
    // + un campo para crear una nueva sobre la marcha.
    function buildGenrePlaylistFields(opts){
        const wrap = el('div', 's936lib-gpfields');
        let genreInput = null;
        if(opts.genreEditable){
            wrap.appendChild(el('label', 's936lib-gplabel', 'Género'));
            genreInput = document.createElement('input');
            genreInput.className = 's936lib-gpgenre-input';
            genreInput.placeholder = 'Género / estilo (ej. Rock, Bolero...)';
            genreInput.value = opts.genre || '';
            wrap.appendChild(genreInput);
        } else if(opts.genre !== undefined){
            wrap.appendChild(el('label', 's936lib-gplabel', 'Género'));
            const badge = el('div', 's936lib-gpgenre-readonly', genreLabel(opts.genre) || 'Sin estilo');
            wrap.appendChild(badge);
        }

        wrap.appendChild(el('label', 's936lib-gplabel', 'Listas'));
        const chipsWrap = el('div', 's936lib-gpchips');
        const selected = new Set(opts.playlists || []);
        // Cambio 214: sugerencias de listas limitadas al mismo tipo — antes
        // mezclaba listas de MP3, Composiciones y YouTube todas juntas.
        const suggestedPlaylists = opts.scopeType ? playlistsUsedBy(store[opts.scopeType]) : allPlaylists();
        function renderChips(){
            chipsWrap.innerHTML = '';
            suggestedPlaylists.forEach((name) => {
                const chip = el('button', 's936lib-gpchip' + (selected.has(name) ? ' active' : ''), name);
                chip.type = 'button';
                chip.onclick = (e) => {
                    e.preventDefault();
                    if(selected.has(name)) selected.delete(name); else selected.add(name);
                    renderChips();
                };
                chipsWrap.appendChild(chip);
            });
            if(!suggestedPlaylists.length){
                chipsWrap.appendChild(el('div', 's936lib-gpempty', 'Todavía no tienes listas — crea la primera abajo.'));
            }
        }
        renderChips();
        wrap.appendChild(chipsWrap);

        const newRow = el('div', 's936lib-gpnewrow');
        const newInput = document.createElement('input');
        newInput.placeholder = '+ Nueva lista (ej. Guitarra, Karaoke...)';
        const newBtn = el('button', 's936lib-gpaddbtn', '+ Crear');
        newBtn.type = 'button';
        newBtn.onclick = (e) => {
            e.preventDefault();
            const name = newInput.value.trim();
            if(!name) return;
            selected.add(name);
            newInput.value = '';
            renderChips();
        };
        newRow.append(newInput, newBtn);
        wrap.appendChild(newRow);

        return {
            wrap,
            getGenre: () => genreInput ? genreInput.value.trim() : (opts.genre || ''),
            getPlaylists: () => Array.from(selected)
        };
    }

    // Cambio 204: separados de verdad — clic en la etiqueta de género abre
    // SOLO el género (nada de listas); "Agregar/Editar listas" en el menú
    // ⋮ abre SOLO las listas (nada de género). Antes ambos abrían la misma
    // ventana combinada, lo cual confundía.
    function openEditGenreOnlyPopover(type, item){
        if(genrePlaylistPopoverEl) closeGenrePlaylistPopover();
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
        pop.appendChild(el('div', 's936lib-gptitle', 'Género de "' + (item.title || item.name) + '"'));
        const input = document.createElement('input');
        input.value = item.genre || '';
        input.placeholder = 'Género / estilo (ej. Rock, Bolero...)';
        input.style.cssText = 'background:#1c2224; border:1px solid #333; border-radius:8px; padding:7px 9px; color:#e8f4f2; font-size:.78rem; font-family:inherit;';
        const saveBtn = el('button', 's936lib-actionbtn', 'Guardar');
        saveBtn.style.alignSelf = 'flex-start';
        saveBtn.onclick = (e) => {
            e.stopPropagation();
            setGenre(type, item.id, input.value.trim());
            closeGenrePlaylistPopover();
            render();
        };
        pop.append(input, saveBtn);
        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, null);
        genrePlaylistPopoverEl = pop;
    }

    function openEditPlaylistsOnlyPopover(type, item){
        if(genrePlaylistPopoverEl) closeGenrePlaylistPopover();
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
        pop.appendChild(el('div', 's936lib-gptitle', 'Listas de "' + (item.title || item.name) + '"'));
        const gp = buildGenrePlaylistFields({ playlists: item.playlists || [], scopeType: type });
        const saveBtn = el('button', 's936lib-actionbtn', 'Guardar cambios');
        saveBtn.style.alignSelf = 'flex-start';
        saveBtn.onclick = (e) => {
            e.stopPropagation();
            setItemPlaylists(type, item.id, gp.getPlaylists());
            closeGenrePlaylistPopover();
            render();
        };
        pop.append(gp.wrap, saveBtn);
        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, null);
        genrePlaylistPopoverEl = pop;
    }

    function openEditGenrePlaylistPopover(type, item){
        if(genrePlaylistPopoverEl) closeGenrePlaylistPopover();
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
        pop.appendChild(el('div', 's936lib-gptitle', 'Editar "' + (item.title || item.name) + '"'));
        const gp = buildGenrePlaylistFields({ genre: item.genre || '', genreEditable: type !== 'compositions', playlists: item.playlists || [], scopeType: type });
        const saveBtn = el('button', 's936lib-actionbtn', 'Guardar cambios');
        saveBtn.style.alignSelf = 'flex-start';
        saveBtn.onclick = (e) => {
            e.stopPropagation();
            if(type !== 'compositions') setGenre(type, item.id, gp.getGenre());
            setItemPlaylists(type, item.id, gp.getPlaylists());
            closeGenrePlaylistPopover();
            render();
        };
        pop.append(gp.wrap, saveBtn);
        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, null);
        genrePlaylistPopoverEl = pop;
    }

    function genreTag(type, item){
        if(type === 'compositions'){
            // Cambio 197: ya no abre popup al hacer clic — confundía, porque
            // el género no se puede editar aquí (viene del estilo elegido
            // al guardar) y el popup solo mostraba listas, no género. Para
            // corregir un género equivocado hay que editarlo donde se
            // compone. "Editar listas" se movió al menú ⋮.
            const tag = el('span', 's936lib-genretag', genreLabel(item.genre) || 'Sin estilo');
            tag.title = 'El género viene del estilo elegido al componer la canción.';
            return tag;
        }
        const tag = el('span', 's936lib-genretag', item.genre || '+ género');
        tag.style.cursor = 'pointer';
        tag.title = 'Clic para editar el género';
        tag.onclick = (e) => { e.stopPropagation(); openEditGenreOnlyPopover(type, item); };
        return tag;
    }

    let linkAudioPopoverEl = null;
    function closeLinkAudioPopover(){
        if(linkAudioPopoverEl){ linkAudioPopoverEl.remove(); linkAudioPopoverEl = null; }
    }
    document.addEventListener('click', (e) => {
        if(linkAudioPopoverEl && !e.target.closest('.s936lib-linkaudio')) closeLinkAudioPopover();
    });

    // Cambio 191: en vez de un prompt() con números (incómodo, como bien
    // notaste), un popover real — elegir un audio ya importado, O
    // importar uno nuevo y quedar vinculado en el mismo clic, sin ir a la
    // pestaña Audio MP3 primero. Esa es la gracia de tenerlos juntos.
    function openLinkAudioPopover(item, anchorEl){
        if(linkAudioPopoverEl){ closeLinkAudioPopover(); return; }
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover s936lib-linkaudio');
        pop.appendChild(el('div', 's936lib-gptitle', 'Vincular audio a "' + item.title + '"'));

        const linkAndPlay = (audioId) => {
            item.previewAudioId = audioId;
            saveStore();
            tryWriteCompositionJsonToConfiguredFolder(item);
            closeLinkAudioPopover();
            currentPlayingComp = item.id;
            playAudio(audioId, item.title, item.author || 'Artista sin definir');
            showCompositionContextHint(item);
        };

        if(store.audios.length){
            const list = el('div', 's936lib-linkaudio-list');
            store.audios.forEach((a) => {
                const row = el('button', 's936lib-linkaudio-row', a.title);
                row.type = 'button';
                row.onclick = (e) => { e.stopPropagation(); linkAndPlay(a.id); };
                list.appendChild(row);
            });
            pop.appendChild(list);
            pop.appendChild(el('div', 's936lib-gplabel', 'o importa uno nuevo:'));
        } else {
            pop.appendChild(el('div', 's936lib-gpempty', 'Todavía no tienes ningún audio importado.'));
        }

        const importBtn = el('button', 's936lib-actionbtn', '⬆ Importar y vincular');
        importBtn.style.alignSelf = 'flex-start';
        const fileInput = document.createElement('input');
        fileInput.type = 'file'; fileInput.accept = 'audio/*,video/mp4'; fileInput.style.display = 'none';
        fileInput.onchange = (e) => {
            const file = e.target.files?.[0];
            if(!file) return;
            const id = uid('a');
            audioObjectURLs[id] = URL.createObjectURL(file);
            const nameGuess = file.name.replace(/\.(mp3|mp4|wav|m4a|ogg)$/i, '').replace(/[_-]+/g,' ').trim();
            store.audios.push({ id, title: nameGuess || file.name, author:'', fileName:file.name, genre:'', playlists:[], addedAt:Date.now() });
            saveStore();
            linkAndPlay(id);
        };
        importBtn.onclick = (e) => { e.stopPropagation(); fileInput.click(); };
        pop.append(importBtn, fileInput);

        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, anchorEl);
        linkAudioPopoverEl = pop;
    }

    // Cambio 192: si esta canción ya tenía un audio vinculado en una
    // sesión anterior y se copió a la carpeta configurada, se trae de
    // vuelta solo (sin pedir nada) usando el nombre que quedó anotado en
    // song.diskFileName — esto es lo que le da sentido real a tener JSON
    // y MP3 "enganchados" en la misma carpeta.
    async function tryRestoreAudioFromDisk(audioId){
        const song = store.audios.find(x => x.id === audioId);
        if(!song || !song.diskFileName) return false;
        if(audioObjectURLs[audioId]) return true; // ya está en memoria, nada que hacer
        try {
            const structureMod = window.Studio936SuiteProStructure;
            if(!structureMod || typeof structureMod.getLibraryAudioDirHandle !== 'function') return false;
            const audioDirHandle = await structureMod.getLibraryAudioDirHandle();
            if(!audioDirHandle) return false;
            const fh = await audioDirHandle.getFileHandle(song.diskFileName);
            const file = await fh.getFile();
            audioObjectURLs[audioId] = URL.createObjectURL(file);
            return true;
        } catch(_) { return false; }
    }

    // Cambio 211: BPM/tonalidad reales de la composición — aparecen unos
    // segundos al empezar a sonar y luego vuelven al autor, igual que el
    // aviso de "Siguiente" en la cola. bpm viene de project.bpm (fiable);
    // la tonalidad viene de project.soloKey (la herramienta "Solo") — si
    // esa herramienta nunca se usó en esta canción, puede no reflejar la
    // tonalidad real, por eso solo se agrega si existe y no se inventa.
    function showCompositionContextHint(item){
        const bpm = item.project?.bpm;
        const key = item.project?.soloKey;
        if(!bpm) return;
        const parts = [bpm + ' BPM'];
        if(key) parts.push(key);
        const text = parts.join(' · ');
        setTimeout(() => {
            const panel = document.getElementById(PANEL_ID);
            const subEl = panel?.querySelector('.s936lib-nowsub');
            if(subEl) subEl.textContent = text;
            clearTimeout(s936NextHintTimer);
            s936NextHintTimer = setTimeout(() => {
                if(subEl) subEl.textContent = item.author || 'Artista sin definir';
            }, 3500);
        }, 300);
    }

    async function previewComposition(id, anchorEl){
        const item = store.compositions.find(x => x.id === id);
        if(!item) return;
        if(item.previewAudioId && audioObjectURLs[item.previewAudioId]){
            currentPlayingComp = id;
            playAudio(item.previewAudioId, item.title, item.author || 'Artista sin definir');
            showCompositionContextHint(item);
            return;
        }
        if(item.previewAudioId){
            const restored = await tryRestoreAudioFromDisk(item.previewAudioId);
            if(restored){
                currentPlayingComp = id;
                playAudio(item.previewAudioId, item.title, item.author || 'Artista sin definir');
                showCompositionContextHint(item);
                return;
            }
        }
        openLinkAudioPopover(item, anchorEl);
    }

    // Cambio 201: cuál composición quedó "actual" (la que se abrió por
    // última vez) — se guarda para cuando el guardado real del editor
    // (todavía pendiente de limpiar del otro lado, según nos dijiste)
    // decida actualizar esta misma en vez de crear una copia nueva.
    const CURRENT_OPEN_KEY = 's936_library_current_open_id';
    const CURRENT_PRINT_KEY = 's936_library_current_open_print';
    function setCurrentOpenCompositionId(id){
        const item = id && store.compositions.find(x => x.id === id);
        try {
            localStorage.setItem(CURRENT_OPEN_KEY, id || '');
            // La música que tiene el editor: si la Librería cambia por debajo, guardar no la pisa.
            localStorage.setItem(CURRENT_PRINT_KEY, item ? Nube.printSong(item.project) : '');
        } catch(_) {}
    }
    function getCurrentOpenCompositionId(){
        try { return localStorage.getItem(CURRENT_OPEN_KEY) || null; } catch(_) { return null; }
    }

    // Antes de que nazca una canción nueva encima de la que está abierta. Falso si la persona se arrepiente.
    async function beforeNewSong(name){
        const now = window.Studio936AppBridge?.getTitle?.() || 'la canción abierta';
        const answer = await s936ModalBase('«' + name + '» se abre en el DAW como una canción nueva, con cada instrumento en su canal.\n\n¿Guardo antes «' + now + '», que es la que tienes abierta?', [
            { label:'Cancelar', value:false, primary:false },
            { label:'No guardar', value:'no', primary:false },
            { label:'Guardar y abrir', value:'si', primary:true }
        ]);
        if(answer === 'si') window.Studio936AppBridge?.saveLocal?.();
        return !!answer;
    }
    // Calla lo que esté sonando aquí: el karaoke o el DAW van a sonar.
    function hush(){
        try { if(audioEl && !audioEl.paused) audioEl.pause(); } catch(_) {}
        try { if(radioEl && !radioEl.paused) radioEl.pause(); } catch(_) {}
        try { if(isYoutubePlaying) ytPlayer.pauseVideo(); } catch(_) {}
    }

    // Cambio 201: guarda o actualiza — si hay una composición marcada como
    // "actual" (se abrió con Abrir), actualiza ESA en vez de crear una
    // nueva. Pensado para que el botón de guardar real (del lado del
    // editor, todavía pendiente de conectar) lo use en vez de duplicar
    // canciones cada vez que guardas la misma.
    // Antes de cambiar de canción: si la melodía de Voz no está guardada, se ofrece guardarla.
    async function offerSaveVoz(){
        const openId = getCurrentOpenCompositionId();
        const current = store.compositions.find(x => x.id === openId);
        if(!window.Studio936SongVoz.hasUnsaved(current && current.project)) return;
        const title = window.Studio936AppBridge?.getTitle?.() || (current && current.title) || 'esta canción';
        const save = await s936ModalBase('"' + title + '" tiene melodía, acordes o grabaciones sin guardar. ¿La guardas antes de cambiar de canción?', [
            { label:'No guardar', value:false, primary:false },
            { label:'Guardar', value:true, primary:true }
        ]);
        if(save) window.Studio936AppBridge?.saveLocal?.();
    }

    // Después de guardar: las grabaciones de los canales suben a la nube y la canción
    // anota dónde quedaron, para poder abrirla en otro equipo.
    async function s936SyncTakes(entry, saved){
        const recorder = window.Studio936TrackRecorder;
        if(!recorder?.uploadPendingTakes || !entry.project?.canales) return;
        try {
            recorder.emptyTrash(store.compositions.map(x => x.project));
            await saved;
            if(!currentUser || !Object.keys(entry.project.canales.takes).length) return;
            const project = entry.project;
            const r = await recorder.uploadPendingTakes(entry.id, project);
            if(r.changed){
                // Si mientras tanto se guardó otra vez, se anota sobre la versión nueva.
                if(entry.project !== project){
                    const done = new Map(Object.values(project.canales.takes).flat().map(t => [t.id, t]));
                    Object.values(entry.project.canales?.takes || {}).flat().forEach(t => {
                        const d = done.get(t.id);
                        if(d && d.savedToCloud) Object.assign(t, { savedToCloud:true, cloudTrackId:d.cloudTrackId, cloudFileUrl:d.cloudFileUrl });
                    });
                }
                entry.updated = Date.now();
                saveStore();
                await s936UpdateCloudComposition(entry, true);
            }
            if(r.uploaded) s936CloudToast((r.uploaded === 1 ? 'La grabación quedó' : r.uploaded + ' grabaciones quedaron') + ' en la nube.', true);
            if(r.local) s936CloudToast(r.local + ' grabación(es) no subieron a la nube. Quedan en este navegador; vuelve a guardar para reintentar.', false);
            if(r.lost) s936CloudToast(r.lost + ' grabación(es) antiguas ya no tienen audio y no se pudieron subir.', false);
        } catch(e) { console.warn('s936SyncTakes', e); }
    }

    function saveOrUpdateCurrent(snapshot){
        if(!snapshot) return null;
        const openId = getCurrentOpenCompositionId();
        const existing = openId ? store.compositions.find(x => x.id === openId) : null;
        const openPrint = localStorage.getItem(CURRENT_PRINT_KEY);
        const moved = existing && openPrint && ![openPrint, Nube.printSong(snapshot)].includes(Nube.printSong(existing.project));
        if(existing && !moved){
            existing.project = snapshot;
            existing.title = snapshot.title || existing.title;
            existing.author = snapshot.author || existing.author;
            existing.genre = snapshot.style || existing.genre;
            existing.updated = Date.now();
            saveStore();
            tryWriteCompositionJsonToConfiguredFolder(existing);
            setCurrentOpenCompositionId(existing.id);
            s936SyncTakes(existing, s936UpdateCloudComposition(existing));
            render();
            return existing.id;
        }
        const entry = {
            id: uid('c'),
            title: (snapshot.title || 'Sin título') + (moved ? ' (versión de este equipo)' : ''),
            author: snapshot.author || '',
            updated: Date.now(),
            genre: snapshot.style || '',
            playlists: [],
            albumId: moved ? existing.albumId : store.activeAlbumId || null,
            previewAudioId: null,
            status: snapshot.status || 'draft',
            project: snapshot
        };
        store.compositions.unshift(entry);
        saveStore();
        tryWriteCompositionJsonToConfiguredFolder(entry);
        s936SyncTakes(entry, s936UpdateCloudComposition(entry));
        setCurrentOpenCompositionId(entry.id);
        if(moved) s936CloudToast('"' + existing.title + '" había cambiado en otro equipo. Guardé la tuya aparte.', true);
        render();
        return entry.id;
    }

    // Un proyecto que llega en un archivo (js/exportar.js) entra como canción nueva: nunca reemplaza una que ya esté.
    // Lo que ya estaba en la nube de esta persona se reconoce; lo demás se sube al guardar.
    async function addFromFile(entry){
        const known = new Map();
        store.compositions.forEach(c => Object.values(c.project?.canales?.takes || {}).flat().forEach(t => [t, t && t.original].forEach(a => { if(a && a.savedToCloud) known.set(a.id, a); })));
        Object.values(entry.project?.canales?.takes || {}).flat().forEach(t => [t, t.original].forEach(a => {
            if(!a) return;
            const k = known.get(a.id); delete a.savedToCloud; delete a.cloudTrackId; delete a.cloudFileUrl;
            if(k) Object.assign(a, { savedToCloud:true, cloudTrackId:k.cloudTrackId, cloudFileUrl:k.cloudFileUrl });
        }));
        const text = (v, d) => String(v || d || '').slice(0, 200), base = text(entry.title, 'Sin título'), taken = new Set(store.compositions.map(x => x.title));
        let title = base, n = 2; while(taken.has(title)) title = base + ' (' + n++ + ')';
        entry.project.title = title;
        const item = { id:uid('c'), title, author:text(entry.author), updated:Date.now(), genre:text(entry.genre), playlists:[], albumId:null, previewAudioId:null, status:'draft', project:entry.project };
        store.compositions.unshift(item);
        saveStore();
        s936SyncTakes(item, s936UpdateCloudComposition(item));
        render();
        return { id:item.id, title };
    }

    // sure: ya se preguntó por lo que está abierto (beforeNewSong).
    async function openComposition(id, sure){
        const item = store.compositions.find(x => x.id === id);
        if(!item) return;
        if(!sure && !await s936Confirm('¿Abrir "' + item.title + '" en el editor? Se reemplaza lo que tengas ahí ahora mismo sin guardar (si no lo has guardado, se pierde).')) return;
        if(!sure) await offerSaveVoz();
        const ok = window.Studio936AppBridge?.loadProject?.(item.project);
        if(ok === false){ await s936Alert('No se pudo abrir esta composición — el proyecto guardado parece dañado o incompleto.'); return; }
        setCurrentOpenCompositionId(id);
        close();
        // Cambio 199: sin esto, los datos se actualizaban por detrás pero
        // nunca se veía nada — falta llamar a openArea('compose') para que
        // el panel de Suite Pro se vuelva a dibujar con la canción nueva.
        window.Studio936SuitePro?.openArea?.('compose');
        return true;
    }

    function renameComposition(id){
        const item = store.compositions.find(x => x.id === id);
        if(!item) return;
        const value = prompt('Nuevo nombre para esta composición:', item.title);
        if(value === null || !value.trim()) return;
        item.title = value.trim();
        item.updated = Date.now();
        saveStore();
        render();
    }

    function duplicateComposition(id){
        const item = store.compositions.find(x => x.id === id);
        if(!item) return;
        const copy = JSON.parse(JSON.stringify(item));
        copy.id = uid('c');
        copy.title = item.title + ' copia';
        copy.updated = Date.now();
        store.compositions.unshift(copy);
        saveStore();
        render();
    }

    async function deleteComposition(id){
        const item = store.compositions.find(x => x.id === id);
        if(!item) return;
        if(!await s936Confirm('¿Borrar "' + item.title + '"? Esta acción no se puede deshacer.')) return;
        store.compositions = store.compositions.filter(x => x.id !== id);
        if(getCurrentOpenCompositionId() === id) setCurrentOpenCompositionId(null);
        saveStore();
        s936DeleteCloudComposition(id);
        render();
    }

    let genrePlaylistPopoverEl = null;
    function closeGenrePlaylistPopover(){
        if(genrePlaylistPopoverEl){ genrePlaylistPopoverEl.remove(); genrePlaylistPopoverEl = null; }
    }
    document.addEventListener('click', (e) => {
        if(genrePlaylistPopoverEl && !e.target.closest('.s936lib-gppopover')) closeGenrePlaylistPopover();
    });
    // Cambio 189: el volumen se despliega con clic en la bocina (como
    // YouTube) — se cierra al hacer clic en cualquier otro lado.
    document.addEventListener('click', (e) => {
        document.querySelectorAll('.s936lib-vol.open').forEach((v) => { if(!e.target.closest('.s936lib-vol')) v.classList.remove('open'); });
    });

    // Cambio 188: reutiliza el módulo de Structure (carpeta configurada vía
    // File System Access) en vez de construir un segundo sistema de carpeta
    // — "Conecte el módulo de configuración existente". Si no hay carpeta
    // configurada o el navegador no soporta la API, no hace nada (el
    // guardado en localStorage ya ocurrió antes de llamar esto, así que
    // nunca se pierde la composición por esto).
    async function tryWriteCompositionJsonToConfiguredFolder(entry){
        try {
            const structureMod = window.Studio936SuiteProStructure;
            if(!structureMod || typeof structureMod.getLibraryDirHandle !== 'function') return;
            const dirHandle = await structureMod.getLibraryDirHandle();
            if(!dirHandle || !window.FileSystemFileHandle) return;
            const slug = String(entry.title || 'cancion').toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
                .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') || 'cancion';
            // Cambio 192: el audio va en su propia subcarpeta "audio/" (no
            // mezclado con los JSON), y su nombre se anota en el propio
            // registro del audio en la Librería (song.diskFileName) — así,
            // la próxima vez que abras la app, se puede traer de vuelta
            // solo desde esa carpeta, sin volver a pedírtelo (Cambio 192
            // también hizo que la carpeta misma se recuerde entre
            // sesiones — antes ni eso pasaba).
            let audioFile = null;
            if(entry.previewAudioId && audioObjectURLs[entry.previewAudioId]){
                try {
                    const song = store.audios.find(x => x.id === entry.previewAudioId);
                    const ext = (song && song.fileName && song.fileName.match(/\.[a-z0-9]+$/i)?.[0]) || '.mp3';
                    audioFile = 'studio936-' + slug + '-audio' + ext;
                    const audioDirHandle = (typeof structureMod.getLibraryAudioDirHandle === 'function')
                        ? await structureMod.getLibraryAudioDirHandle()
                        : dirHandle;
                    const resp = await fetch(audioObjectURLs[entry.previewAudioId]);
                    const blob = await resp.blob();
                    const audioFh = await audioDirHandle.getFileHandle(audioFile, { create:true });
                    const audioWritable = await audioFh.createWritable();
                    await audioWritable.write(blob);
                    await audioWritable.close();
                    if(song){ song.diskFileName = audioFile; saveStore(); }
                } catch(_) { audioFile = null; }
            }
            const payload = audioFile ? Object.assign({}, entry, { audioFile: 'audio/' + audioFile }) : entry;
            const filename = 'studio936-' + slug + '-composicion.json';
            const fh = await dirHandle.getFileHandle(filename, { create:true });
            const writable = await fh.createWritable();
            await writable.write(JSON.stringify(payload, null, 2));
            await writable.close();
        } catch(_) { /* silencioso: la copia en localStorage ya está a salvo */ }
    }

    // Cambio 188: modal de gestión de álbumes — modelo tipo Spotify (el
    // compositor saca álbumes uno tras otro, trabaja en uno "actual" a la
    // vez). Vive fuera del panel (igual que los menús ⋮), por eso usa sus
    // propios estilos inline en vez de las clases con scope de #PANEL_ID.
    function openAlbumConfig(){
        document.getElementById('s936-album-config-overlay')?.remove();

        const overlay = document.createElement('div');
        overlay.id = 's936-album-config-overlay';
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(10,13,14,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;';

        const modal = document.createElement('div');
        modal.style.cssText = 'background:linear-gradient(180deg,#161b1d,#0d1112);border:1px solid rgba(91,232,201,.22);border-radius:18px;width:100%;max-width:420px;max-height:85vh;overflow-y:auto;box-shadow:0 24px 70px rgba(0,0,0,.55), 0 0 30px rgba(0,255,204,.04);';

        const head = document.createElement('div');
        head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.06);background:rgba(0,255,204,.03);position:sticky;top:0;border-radius:18px 18px 0 0;';
        head.innerHTML = '<span style="font-size:.82rem;font-weight:700;color:#00ffcc;">💿 Álbumes</span>';
        const closeX = document.createElement('button');
        closeX.innerHTML = '✕';
        closeX.style.cssText = 'background:none;border:none;color:rgba(255,255,255,.5);cursor:pointer;font-size:.9rem;';
        closeX.onclick = () => overlay.remove();
        head.appendChild(closeX);
        modal.appendChild(head);

        const body = document.createElement('div');
        body.style.cssText = 'padding:16px;display:flex;flex-direction:column;gap:14px;';
        modal.appendChild(body);

        function paintThumb(node, albumId, cover){
            const vidUrl = albumVideoUrl(albumId);
            node.innerHTML = '';
            if(vidUrl){
                node.style.background = '#0a1614';
                const v = document.createElement('video');
                v.src = vidUrl; v.autoplay = true; v.loop = true; v.muted = true; v.playsInline = true;
                v.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:inherit;';
                node.appendChild(v);
            } else {
                node.style.background = cover ? `url('${cover}') center/cover` : 'radial-gradient(circle at 30% 25%,#1c5a4f,#0a1614 70%)';
            }
        }

        function renderAlbumBody(){
            body.innerHTML = '';

            const active = getActiveAlbum();
            const activeBox = document.createElement('div');
            activeBox.style.cssText = 'display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);border-radius:10px;padding:10px 12px;';
            const activeThumb = document.createElement('div');
            activeThumb.style.cssText = 'width:44px;height:44px;border-radius:8px;flex-shrink:0;overflow:hidden;';
            if(active) paintThumb(activeThumb, active.id, active.cover);
            const activeText = document.createElement('div');
            activeText.style.cssText = 'font-size:.72rem;color:rgba(255,255,255,.65);line-height:1.4;';
            activeText.innerHTML = active
                ? `<span style="color:#00ffcc;">✓ Álbum de trabajo actual:</span><br><span style="color:#fff;font-weight:700;">${esc(active.name)}</span>`
                : '<span style="color:rgba(255,255,255,.4);">Sin álbum activo — las composiciones que guardes no quedarán en ningún álbum.</span>';
            activeBox.append(activeThumb, activeText);
            body.appendChild(activeBox);

            if(allAlbums().length){
                const list = document.createElement('div');
                list.style.cssText = 'display:flex;flex-direction:column;gap:8px;';
                allAlbums().forEach((a) => {
                    const row = document.createElement('div');
                    row.style.cssText = 'display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.02);border:1px solid ' + (a.id === store.activeAlbumId ? 'rgba(0,255,204,.4)' : 'rgba(255,255,255,.08)') + ';border-radius:10px;padding:7px 9px;';
                    const thumb = document.createElement('div');
                    thumb.style.cssText = 'width:32px;height:32px;border-radius:6px;flex-shrink:0;cursor:pointer;overflow:hidden;';
                    paintThumb(thumb, a.id, a.cover);
                    thumb.title = 'Cambiar carátula (foto o video)';
                    const coverInput = document.createElement('input');
                    coverInput.type = 'file'; coverInput.accept = 'image/*,video/*'; coverInput.style.display = 'none';
                    coverInput.onchange = (e) => { const f = e.target.files?.[0]; if(f) updateAlbumCover(a.id, f, renderAlbumBody); };
                    thumb.onclick = () => coverInput.click();
                    const name = document.createElement('div');
                    name.textContent = a.name;
                    name.style.cssText = 'flex:1;font-size:.76rem;font-weight:700;color:#e8f4f2;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    name.title = 'Clic para renombrar';
                    name.onclick = () => { const v = prompt('Nuevo nombre del álbum:', a.name); if(v && v.trim()){ renameAlbum(a.id, v); renderAlbumBody(); } };
                    const useBtn = document.createElement('button');
                    useBtn.textContent = a.id === store.activeAlbumId ? 'Activo' : 'Usar';
                    useBtn.disabled = a.id === store.activeAlbumId;
                    useBtn.style.cssText = 'background:' + (a.id === store.activeAlbumId ? 'rgba(0,255,204,.15)' : 'transparent') + ';border:1px solid rgba(0,255,204,.4);color:#00ffcc;border-radius:8px;padding:5px 9px;font-size:.66rem;font-weight:700;cursor:pointer;flex-shrink:0;';
                    useBtn.onclick = () => { setActiveAlbum(a.id); renderAlbumBody(); };
                    const delBtn = document.createElement('button');
                    delBtn.textContent = '🗑';
                    delBtn.style.cssText = 'background:transparent;border:1px solid rgba(255,90,90,.4);color:#ff9a9a;border-radius:8px;padding:5px 8px;font-size:.7rem;cursor:pointer;flex-shrink:0;';
                    delBtn.onclick = () => { deleteAlbum(a.id); renderAlbumBody(); };
                    row.append(thumb, coverInput, name, useBtn, delBtn);
                    list.appendChild(row);
                });
                body.appendChild(list);
            }

            const sep1 = document.createElement('div');
            sep1.style.cssText = 'border-top:1px solid rgba(255,255,255,.07);padding-top:12px;display:flex;flex-direction:column;gap:8px;';
            const newTitle = document.createElement('div');
            newTitle.textContent = '+ Nuevo álbum';
            newTitle.style.cssText = 'font-size:.68rem;text-transform:uppercase;letter-spacing:.6px;color:#9fb0ae;';
            const newHint = document.createElement('div');
            newHint.textContent = 'Carátula opcional: foto o video corto. La foto se guarda de verdad; el video se pierde al recargar la página hasta que tengamos guardado real en la nube.';
            newHint.style.cssText = 'font-size:.6rem;color:#7a8785;font-style:italic;';
            const nameInput = document.createElement('input');
            nameInput.placeholder = 'Nombre del álbum (ej. Fantasía Musical)';
            nameInput.style.cssText = 'background:#1c2224;border:1px solid #333;border-radius:8px;padding:8px 10px;color:#e8f4f2;font-size:.78rem;font-family:inherit;';
            let selectedCoverFile = null;
            const coverRow = document.createElement('div');
            coverRow.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;';
            const coverStatus = document.createElement('span');
            coverStatus.textContent = 'Sin carátula';
            coverStatus.style.cssText = 'font-size:.64rem;color:#7a8785;';
            function makeCoverPickBtn(label, accept){
                const pickBtn = document.createElement('button');
                pickBtn.type = 'button';
                pickBtn.textContent = label;
                pickBtn.style.cssText = 'background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.14);color:#e8f4f2;border-radius:8px;padding:6px 11px;font-size:.68rem;font-weight:700;cursor:pointer;';
                const hiddenInput = document.createElement('input');
                hiddenInput.type = 'file'; hiddenInput.accept = accept; hiddenInput.style.display = 'none';
                hiddenInput.onchange = (e) => {
                    const f = e.target.files?.[0];
                    if(f){ selectedCoverFile = f; coverStatus.textContent = '✓ ' + f.name; }
                };
                pickBtn.onclick = () => hiddenInput.click();
                coverRow.append(pickBtn, hiddenInput);
            }
            makeCoverPickBtn('📷 Elegir foto', 'image/*');
            makeCoverPickBtn('🎥 Elegir video', 'video/*');
            coverRow.appendChild(coverStatus);
            const createBtn = document.createElement('button');
            createBtn.textContent = '💿 Crear álbum';
            createBtn.style.cssText = 'background:rgba(0,255,204,.12);border:1px solid #00ffcc;color:#00ffcc;border-radius:8px;padding:8px 12px;font-size:.74rem;font-weight:700;cursor:pointer;align-self:flex-start;';
            createBtn.onclick = () => {
                const name = nameInput.value.trim();
                if(!name){ nameInput.focus(); return; }
                createAlbum(name, selectedCoverFile, () => { renderAlbumBody(); render(); });
            };
            sep1.append(newTitle, newHint, nameInput, coverRow, createBtn);
            body.appendChild(sep1);

            const sep2 = document.createElement('div');
            sep2.style.cssText = 'border-top:1px solid rgba(255,255,255,.07);padding-top:12px;';
            const folderBtn = document.createElement('button');
            const structureMod = window.Studio936SuiteProStructure;
            folderBtn.textContent = '📁 Configurar carpeta de guardado';
            folderBtn.style.cssText = 'background:rgba(255,255,255,.025);border:1px solid rgba(255,255,255,.1);color:#cdd8d6;border-radius:10px;padding:9px 12px;font-size:.72rem;font-weight:700;cursor:pointer;width:100%;';
            folderBtn.disabled = !structureMod || typeof structureMod.openLibraryConfig !== 'function';
            if(folderBtn.disabled) folderBtn.title = 'El módulo de Estructura todavía no cargó en esta página.';
            folderBtn.onclick = () => structureMod.openLibraryConfig({});
            sep2.appendChild(folderBtn);
            body.appendChild(sep2);
        }

        renderAlbumBody();
        overlay.appendChild(modal);
        overlay.onclick = (e) => { if(e.target === overlay) overlay.remove(); };
        document.body.appendChild(overlay);
    }

    async function saveCurrentComposition(anchorBtn){
        const snapshot = window.Studio936AppBridge?.getProjectSnapshot?.();
        if(!snapshot){ await s936Alert('No se pudo leer la composición actual.'); return; }
        if(genrePlaylistPopoverEl){ closeGenrePlaylistPopover(); return; }
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
        pop.appendChild(el('div', 's936lib-gptitle', 'Guardar "' + (snapshot.title || 'Sin título') + '"'));
        // Cambio 186: el género NO se pregunta aquí — ya viene automático
        // del estilo elegido en la barra principal (decisión ya tomada
        // antes, sigue vigente). Solo se piden las listas.
        const gp = buildGenrePlaylistFields({ genre: snapshot.style || '', genreEditable:false, playlists:[], scopeType:'compositions' });
        const saveBtn = el('button', 's936lib-actionbtn', '💾 Guardar composición');
        saveBtn.style.alignSelf = 'flex-start';
        saveBtn.onclick = (e) => {
            e.stopPropagation();
            const entry = {
                id: uid('c'),
                title: snapshot.title || 'Sin título',
                author: snapshot.author || '',
                updated: Date.now(),
                genre: snapshot.style || '',
                playlists: gp.getPlaylists(),
                // Cambio 188: se pega solo el álbum de trabajo actual — no
                // se pregunta nada, tal como pediste.
                albumId: store.activeAlbumId || null,
                previewAudioId: null,
                status: 'draft',
                project: snapshot
            };
            store.compositions.unshift(entry);
            saveStore();
            tryWriteCompositionJsonToConfiguredFolder(entry);
            s936SyncTakes(entry, s936UpdateCloudComposition(entry));
            setCurrentOpenCompositionId(entry.id);
            closeGenrePlaylistPopover();
            render();
        };
        pop.append(gp.wrap, saveBtn);
        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, anchorBtn);
        genrePlaylistPopoverEl = pop;
    }

    // Cambio 188: carátula de la tarjeta de composición — usa la del álbum
    // al que pertenece si tiene una; si no, un ícono animado (ondas SVG)
    // que se ve "vivo" en vez de un emoji estático, ya que son canciones
    // que todavía no tienen su forma final.
    // ---------------------------------------------------------------
    // "936 Sonic Cover" (Cambio 208) — carátula generada para canciones sin
    // foto/video propia. Determinística: la MISMA canción siempre recibe
    // el mismo diseño (círculos, ángulo de degradado, partículas), pero
    // canciones distintas no se ven idénticas entre sí. Reemplaza el
    // ícono de ondas simple de antes.
    //
    // Simplificaciones honestas respecto al pedido original:
    // - No reacciona a datos reales de análisis de frecuencia (Web Audio
    //   AnalyserNode) — el motor de audio de hoy no expone eso todavía.
    //   En su lugar, el espectro radial "respira" con una animación CSS
    //   mientras suena, que es lo más cercano que se puede dar hoy.
    // - No usa IntersectionObserver para pausar tarjetas fuera de vista —
    //   como la animación es 100% CSS (no timers de JS por tarjeta), el
    //   navegador ya la pausa solo cuando la pestaña no está visible, así
    //   que el costo real de CPU es bajo sin necesidad de esa pieza extra.
    // - Respeta prefers-reduced-motion (ver CSS).
    function s936Hash(str){
        let h = 2166136261;
        for(let i=0; i<str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
        return h >>> 0;
    }
    function s936SeededRandom(str){
        let seed = s936Hash(str) || 1;
        return function(){
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
        };
    }
    const SONIC_TYPE_ICON = { compositions:'♫', audios:'〜', youtube:'▶', karaokes:'♪', recording:'🎙', radio:'📻', stage:'✦' };

    function buildSonicCoverSvg(item, typeKey){
        const seedStr = String(item.id || '') + '|' + String(item.title || '');
        const rand = s936SeededRandom(seedStr);
        const uid = 'sc' + s936Hash(seedStr);
        const ringCount = 3 + Math.floor(rand() * 3);
        const gradAngle = Math.floor(rand() * 360);
        const baseAlpha = 0.45 + rand() * 0.3;
        const monoRotate = Math.floor(rand() * 16) - 8;
        const monoX = 10 + rand() * 25;

        let particles = '';
        const particleCount = 6 + Math.floor(rand() * 6);
        for(let i = 0; i < particleCount; i++){
            const px = (rand() * 180 + 10).toFixed(1);
            const py = (rand() * 180 + 10).toFixed(1);
            const pr = (0.6 + rand() * 1.3).toFixed(1);
            const po = (0.12 + rand() * 0.22).toFixed(2);
            particles += `<circle cx="${px}" cy="${py}" r="${pr}" fill="#53D6C0" opacity="${po}" />`;
        }

        let rings = '';
        for(let i = 0; i < ringCount; i++){
            const r = 28 + i * 13;
            const o = Math.max(0.12, baseAlpha - i * 0.11).toFixed(2);
            rings += `<circle class="s936sc-ring" cx="100" cy="100" r="${r}" fill="none" stroke="#00E6C3" stroke-width="1.1" opacity="${o}" />`;
        }

        let bars = '';
        const barCount = 28;
        for(let i = 0; i < barCount; i++){
            const angle = (i / barCount) * 360;
            const barH = (5 + rand() * 12).toFixed(1);
            bars += `<g transform="rotate(${angle.toFixed(1)} 100 100) translate(100 100)"><rect class="s936sc-bar" x="-1" y="-${(36 + parseFloat(barH)).toFixed(1)}" width="2" height="${barH}" fill="#00E6C3" /></g>`;
        }

        const circumference = 2 * Math.PI * 42;
        const icon = SONIC_TYPE_ICON[typeKey] || '♫';

        return `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" class="s936sc-svg">
            <defs>
                <linearGradient id="${uid}" gradientTransform="rotate(${gradAngle} 0.5 0.5)">
                    <stop offset="0%" stop-color="#071512" />
                    <stop offset="100%" stop-color="#123B34" />
                </linearGradient>
            </defs>
            <rect x="0" y="0" width="200" height="200" fill="url(#${uid})" />
            <text x="${monoX.toFixed(0)}" y="150" transform="rotate(${monoRotate} ${monoX.toFixed(0)} 150)" font-size="120" font-weight="900" fill="#0f2a25" opacity="0.55" font-family="inherit">936</text>
            ${particles}
            <g class="s936sc-bars">${bars}</g>
            ${rings}
            <circle class="s936sc-progressring" cx="100" cy="100" r="42" fill="none" stroke="#00E6C3" stroke-width="2" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${circumference.toFixed(1)}" data-circumference="${circumference.toFixed(1)}" transform="rotate(-90 100 100)" />
            <circle class="s936sc-core" cx="100" cy="100" r="24" fill="#0d1f1c" stroke="#53D6C0" stroke-width="1.3" />
            <text x="100" y="104" text-anchor="middle" font-size="12" font-weight="800" fill="#eef7f5" font-family="inherit">936</text>
            <text x="12" y="186" font-size="15" fill="#cfeee7" opacity="0.85">${icon}</text>
        </svg>`;
    }

    // isActive: si esta es la que está sonando ahora mismo — activa el
    // anillo de progreso y la animación del espectro; las demás quedan
    // completamente estáticas (sin costo de CPU).
    function buildSonicCover(item, typeKey, className, isActive){
        const thumb = el('div', className + ' s936sc-wrap' + (isActive ? ' is-active' : ''));
        thumb.innerHTML = buildSonicCoverSvg(item, typeKey);
        return thumb;
    }

    function buildCompositionThumb(item, className, isActive){
        const thumb = el('div', className);
        const videoUrl = albumVideoUrl(item.albumId);
        const coverUrl = compositionCoverUrl(item);
        if(videoUrl){
            const video = document.createElement('video');
            video.src = videoUrl; video.autoplay = true; video.loop = true; video.muted = true; video.playsInline = true;
            video.style.cssText = 'width:100%;height:100%;object-fit:cover;';
            thumb.appendChild(video);
        } else if(coverUrl){
            thumb.style.backgroundImage = `url('${coverUrl}')`;
        } else {
            thumb.classList.add('s936sc-wrap');
            if(isActive) thumb.classList.add('is-active');
            thumb.innerHTML = buildSonicCoverSvg(item, 'compositions');
        }
        return thumb;
    }

    // Popover chico para reasignar el álbum de una composición — reutiliza
    // el mismo patrón visual que el filtro de listas.
    function openMoveToAlbumPopover(item, anchorBtn){
        if(genrePlaylistPopoverEl){ closeGenrePlaylistPopover(); return; }
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
        pop.appendChild(el('div', 's936lib-gptitle', 'Mover "' + item.title + '" a álbum'));
        const chips = el('div', 's936lib-gpchips');
        const noneChip = el('button', 's936lib-gpchip' + (!item.albumId ? ' active' : ''), 'Sin álbum');
        noneChip.type = 'button';
        noneChip.onclick = (e) => { e.preventDefault(); moveCompositionToAlbum(item.id, null); closeGenrePlaylistPopover(); };
        chips.appendChild(noneChip);
        allAlbums().forEach((a) => {
            const chip = el('button', 's936lib-gpchip' + (item.albumId === a.id ? ' active' : ''), a.name);
            chip.type = 'button';
            chip.onclick = (e) => { e.preventDefault(); moveCompositionToAlbum(item.id, a.id); closeGenrePlaylistPopover(); };
            chips.appendChild(chip);
        });
        if(!allAlbums().length) chips.appendChild(el('div', 's936lib-gpempty', 'Todavía no tienes álbumes — créalos con el botón "💿 Álbumes".'));
        pop.appendChild(chips);
        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, anchorBtn);
        genrePlaylistPopoverEl = pop;
    }

    // Cambio 193: espacio grande tipo "pantalla de video", igual espíritu
    // que el embed de Mini Rockola — si la composición que suena tiene un
    // álbum con video, se ve el video; si solo tiene foto, la foto hace un
    // zoom lento (Ken Burns); si no tiene nada, el ícono de ondas grande.
    function buildCompositionsVisual(){
        const wrap = el('div', 's936lib-compvisual s936lib-mini-keep');
        const playingItem = currentPlayingComp ? store.compositions.find(x => x.id === currentPlayingComp) : null;
        const isActuallyPlaying = !!(playingItem && audioEl && !audioEl.paused);
        const videoUrl = playingItem ? albumVideoUrl(playingItem.albumId) : null;
        const coverUrl = playingItem ? compositionCoverUrl(playingItem) : null;
        if(videoUrl){
            const video = document.createElement('video');
            video.src = videoUrl; video.autoplay = true; video.loop = true; video.muted = true; video.playsInline = true;
            video.className = 's936lib-compvisual-media';
            wrap.appendChild(video);
        } else if(coverUrl){
            const bg = el('div', 's936lib-compvisual-media s936lib-compvisual-zoom');
            bg.style.backgroundImage = `url('${coverUrl}')`;
            wrap.appendChild(bg);
        } else if(playingItem){
            wrap.classList.add('s936sc-wrap');
            if(isActuallyPlaying) wrap.classList.add('is-active');
            wrap.innerHTML = buildSonicCoverSvg(playingItem, 'compositions');
        } else {
            wrap.classList.add('s936sc-wrap');
            wrap.innerHTML = buildSonicCoverSvg({ id:'s936-empty-comp', title:'' }, 'compositions');
        }
        if(!playingItem) wrap.appendChild(el('div', 's936lib-compvisual-hint', 'Elige "▶ Play" en una composición para verla aquí'));
        return wrap;
    }

    function publishComposition(id){
        const item = store.compositions.find(x => x.id === id);
        if(!item) return;
        item.status = 'published';
        item.updated = Date.now();
        saveStore();
        s936UpdateCloudComposition(item);
        render();
    }

    function renderCompositions(body){
        body.appendChild(buildCloudBar());
        const cloudState = cloudStates(), markOf = (item) => { const m = cloudMark(cloudState(item)); m.dataset.song = item.id; return m; };
        if(shouldShowMediaSurface('compositions')) body.appendChild(buildCompositionsVisual());

        const allFiltered = store.compositions.filter(x => {
            if(!matchesSearch(x)) return false;
            if(activeGenreFilter && itemGenreLabel('compositions',x) !== activeGenreFilter) return false;
            if(activeAlbumFilter === 'none' && x.albumId) return false;
            if(activeAlbumFilter && activeAlbumFilter !== 'none' && x.albumId !== activeAlbumFilter) return false;
            return true;
        });

        const drafts = allFiltered.filter(x => x.status === 'draft');
        const published = allFiltered.filter(x => x.status !== 'draft');

        if(!allFiltered.length){
            body.appendChild(el('div', 's936lib-empty', store.compositions.length ? 'Sin resultados.' : 'Todavía no has guardado ninguna composición. Usa "Guardar en librería" desde el editor.'));
            return;
        }

        function buildCompositionCards(list, isDraft){
            if(!list.length) return null;
            if(viewMode === 'grid'){
                const grid = el('div', 's936lib-ytgrid');
                list.forEach((item) => {
                    const isPlaying = currentPlayingComp === item.id && !!audioEl && !audioEl.paused;
                    const card = el('div', 's936lib-ytcard' + (isPlaying ? ' active' : '') + (isDraft ? ' s936-draft-card' : ''));
                    const thumb = buildCompositionThumb(item, 's936lib-ytthumb', isPlaying);
                    thumb.appendChild(el('div', 'playicon', isPlaying ? '⏸' : '▶'));
                    const cardBody = el('div', 's936lib-ytcardbody');
                    const titleRow = el('div', '');
                    titleRow.style.cssText = 'display:flex;align-items:center;gap:6px;';
                    if(isDraft){
                        const badge = el('span', '', 'BORRADOR');
                        badge.style.cssText = 'font-size:.55rem;font-weight:800;background:rgba(255,200,0,.15);color:#ffcf5c;border:1px solid rgba(255,200,0,.3);border-radius:4px;padding:1px 5px;flex-shrink:0;';
                        titleRow.appendChild(badge);
                    }
                    titleRow.append(el('div', 's936lib-ytcardtitle', item.title), markOf(item));
                    const album = getAlbum(item.albumId);
                    cardBody.append(titleRow, el('div', 's936lib-ytcardnotes', (album ? album.name + ' · ' : '') + (item.author || 'Sin autor') + ' · ' + fmtDate(item.updated)));
                    const actions = el('div', 's936lib-ytcardactions');
                    const playBtn = el('button', 's936lib-mini play', isPlaying ? '⏸ Sonando' : '▶ Play');
                    playBtn.onclick = (e) => { e.stopPropagation(); previewComposition(item.id, playBtn); };
                    actions.append(playBtn, genreTag('compositions', item));
                    const kebabItems = [
                        { icon:'⏏', label:'Abrir en editor', onClick: () => openComposition(item.id) },
                        { icon:'✎', label:'Cambiar nombre', onClick: () => renameComposition(item.id) },
                        { icon:'🏷', label:'Editar listas', onClick: () => openEditPlaylistsOnlyPopover('compositions', item) },
                        { icon:'⧉', label:'Duplicar', onClick: () => duplicateComposition(item.id) },
                        { icon:'💿', label:'Mover a álbum', onClick: () => openMoveToAlbumPopover(item, actions.querySelector('.s936lib-kebab')) },
                    ];
                    if(isDraft) kebabItems.push({ icon:'🚀', label:'Publicar en Librería', onClick: () => publishComposition(item.id) });
                    else kebabItems.push({ icon:'🎤', label:'Publicar en Escenario', onClick: () => openStagePublishModal('compositions', item.id, stagePosts().find(p => p.sourceType === 'compositions' && p.sourceId === item.id)) });
                    kebabItems.push({ icon:'✕', label:'Borrar', danger:true, onClick: () => deleteComposition(item.id) });
                    actions.appendChild(buildKebabMenu(kebabItems));
                    cardBody.appendChild(actions);
                    card.append(thumb, cardBody);
                    card.onclick = () => previewComposition(item.id, card);
                    grid.appendChild(card);
                });
                return grid;
            } else {
                const listWrap = el('div', 's936lib-listwrap');
                list.forEach((item) => {
                    const isPlaying = currentPlayingComp === item.id && !!audioEl && !audioEl.paused;
                    const row = el('div', 's936lib-list-row' + (isPlaying ? ' playing' : '') + (isDraft ? ' s936-draft-row' : ''));
                    const thumb = buildCompositionThumb(item, 's936lib-list-thumb', isPlaying);
                    const titleEl = el('div', 's936lib-list-title', item.title);
                    if(isDraft){
                        const badge = el('span', '', ' [Borrador]');
                        badge.style.cssText = 'font-size:.65rem;color:#ffcf5c;';
                        titleEl.appendChild(badge);
                    }
                    const metaEl = el('div', 's936lib-list-meta', (item.author || 'Sin autor') + ' · ' + fmtDate(item.updated));
                    const actions = el('div', 's936lib-list-actions');
                    const playBtn = el('button', 's936lib-mini play', isPlaying ? '⏸' : '▶');
                    playBtn.onclick = (e) => { e.stopPropagation(); previewComposition(item.id, playBtn); };
                    actions.append(playBtn, genreTag('compositions', item));
                    const kebabItems = [
                        { icon:'⏏', label:'Abrir en editor', onClick: () => openComposition(item.id) },
                        { icon:'✎', label:'Cambiar nombre', onClick: () => renameComposition(item.id) },
                        { icon:'🏷', label:'Editar listas', onClick: () => openEditPlaylistsOnlyPopover('compositions', item) },
                        { icon:'⧉', label:'Duplicar', onClick: () => duplicateComposition(item.id) },
                    ];
                    if(isDraft) kebabItems.push({ icon:'🚀', label:'Publicar en Librería', onClick: () => publishComposition(item.id) });
                    else kebabItems.push({ icon:'🎤', label:'Publicar en Escenario', onClick: () => openStagePublishModal('compositions', item.id, stagePosts().find(p => p.sourceType === 'compositions' && p.sourceId === item.id)) });
                    kebabItems.push({ icon:'✕', label:'Borrar', danger:true, onClick: () => deleteComposition(item.id) });
                    actions.appendChild(buildKebabMenu(kebabItems));
                    row.append(thumb, titleEl, markOf(item), metaEl, actions);
                    row.onclick = () => previewComposition(item.id, row);
                    listWrap.appendChild(row);
                });
                return listWrap;
            }
        }

        // Mostrar borradores primero, luego publicadas
        if(drafts.length){
            const draftHeader = el('div', 's936lib-section-header', '✏ Borradores');
            draftHeader.style.cssText = 'font-size:.7rem;font-weight:800;color:#ffcf5c;padding:8px 0 4px;text-transform:uppercase;letter-spacing:.08em;';
            body.appendChild(draftHeader);
            body.appendChild(buildCompositionCards(drafts, true));
        }
        if(published.length){
            if(drafts.length){
                const pubHeader = el('div', 's936lib-section-header', '✓ Librería');
                pubHeader.style.cssText = 'font-size:.7rem;font-weight:800;color:#5be8c9;padding:12px 0 4px;text-transform:uppercase;letter-spacing:.08em;';
                body.appendChild(pubHeader);
            }
            body.appendChild(buildCompositionCards(published, false));
        }
    }

    // ---------------------------------------------------------------
    // Audios
    // ---------------------------------------------------------------
    function importAudioFiles(fileList, anchorEl){
        const files = Array.from(fileList || []);
        if(!files.length) return;
        const staged = files.map((file) => {
            const id = uid('a');
            audioObjectURLs[id] = URL.createObjectURL(file);
            const nameGuess = file.name.replace(/\.(mp3|mp4|wav|m4a|ogg)$/i, '').replace(/[_-]+/g,' ').trim();
            return { id, title: nameGuess || file.name, fileName: file.name };
        });
        if(genrePlaylistPopoverEl) closeGenrePlaylistPopover();
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
        pop.appendChild(el('div', 's936lib-gptitle', staged.length > 1 ? ('Importar ' + staged.length + ' archivos') : ('Importar "' + staged[0].title + '"')));
        const gp = buildGenrePlaylistFields({ genre:'', genreEditable:true, playlists:[], scopeType:'audios' });
        const importBtn = el('button', 's936lib-actionbtn', '⬆ Importar');
        importBtn.style.alignSelf = 'flex-start';
        importBtn.onclick = (e) => {
            e.stopPropagation();
            const genre = gp.getGenre();
            const playlists = gp.getPlaylists();
            staged.forEach((s) => {
                store.audios.push({ id:s.id, title:s.title, author:'', fileName:s.fileName, genre, playlists, addedAt:Date.now() });
            });
            saveStore();
            closeGenrePlaylistPopover();
            render();
        };
        pop.append(gp.wrap, importBtn);
        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, anchorEl);
        genrePlaylistPopoverEl = pop;
    }

    function toggleAudioFromLibrary(id){
        const sameLoadedTrack = !!(
            currentPlayingId === id &&
            !currentPlayingComp &&
            audioEl && audioEl.src
        );

        if(isLocalAudioActuallyPlaying(id)){
            audioEl.pause();
            return;
        }

        // Si era el MP3 anterior que YouTube pausó, vuelve a tomar el control
        // y continúa desde la posición guardada, sin reiniciar el archivo.
        if(sameLoadedTrack && audioEl.paused){
            lastActiveSource = 'local';
            lcdLoading = false;
            lcdError = false;
            if(ytPlayer && typeof ytPlayer.pauseVideo === 'function'){
                try { ytPlayer.pauseVideo(); } catch(_) {}
            }
            const meta = currentLocalLcdMeta();
            audioEl.play().catch(() => { updateLcd(); });
            updateLcd(null, meta?.title, meta?.sub);
            syncVisibleAudioPlaybackState();
            return;
        }

        playAudio(id);
    }

    async function playAudio(id, titleOverride, subOverride){
        const song = store.audios.find(x => x.id === id);
        if(!song) return;
        const objectURL = audioObjectURLs[id];
        if(!objectURL){
            await s936Alert('Este audio necesita que vuelvas a seleccionar su archivo (los navegadores no guardan el audio entre sesiones). Usa "Importar" de nuevo con el mismo archivo.');
            return;
        }
        currentPlayingId = id;
        currentPlayingRadioId = null;
        radioStatus = radioEl && !radioEl.paused ? 'paused' : radioStatus;
        if(radioEl && !radioEl.paused) radioEl.pause();
        lastActiveSource = 'local';
        // Sonido único: pausa YouTube y Radio al arrancar MP3/composición.
        if(ytPlayer && typeof ytPlayer.pauseVideo === 'function'){ try { ytPlayer.pauseVideo(); } catch(_) {} }
        if(!titleOverride) currentPlayingComp = null;
        lcdError = false;
        lcdLoading = true;
        if(!audioEl){
            audioEl = new Audio();
            audioEl.volume = playerVolume / 100;
            audioEl.addEventListener('ended', () => {
                stopEqAnimation();
                syncVisibleAudioPlaybackState();
                refreshActiveMediaSurface();
                playNextInQueue();
            });
            audioEl.addEventListener('timeupdate', updateLcd);
            audioEl.addEventListener('loadedmetadata', updateLcd);
            audioEl.addEventListener('loadstart', () => { lcdLoading = true; updateLcd(); refreshActiveMediaSurface(); });
            audioEl.addEventListener('canplay', () => { lcdLoading = false; updateLcd(); refreshActiveMediaSurface(); });
            audioEl.addEventListener('playing', () => {
                lastActiveSource = 'local';
                lcdLoading = false;
                lcdError = false;
                startEqAnimation();
                syncVisibleAudioPlaybackState();
                updateLcd();
                renderTransportState();
                refreshActiveMediaSurface();
            });
            audioEl.addEventListener('pause', () => {
                if(lastActiveSource === 'local') stopEqAnimation();
                syncVisibleAudioPlaybackState();
                updateLcd();
                renderTransportState();
                refreshActiveMediaSurface();
            });
            audioEl.addEventListener('error', () => {
                lcdLoading = false;
                lcdError = true;
                stopEqAnimation();
                syncVisibleAudioPlaybackState();
                updateLcd();
                renderTransportState();
                refreshActiveMediaSurface();
            });
        }
        audioEl.src = objectURL;
        audioEl.play().catch(() => {
            lcdLoading = false;
            updateLcd();
        });
        // Cambio 212: subtítulo real (artista, o álbum de la composición
        // vinculada si la tiene) — nunca el texto genérico "Audio". Si no
        // hay ningún dato útil, se oculta en vez de mostrar un relleno.
        const linkedCompForSub = audioLinkedComposition(id);
        const resolvedSub = subOverride || song.author || (linkedCompForSub && linkedCompForSub.author) || (linkedCompForSub && getAlbum(linkedCompForSub.albumId)?.name) || '';
        updateLcd(null, titleOverride || displayAudioTitle(song.title), resolvedSub);
        render();
        // Cambio 210: si hay algo en cola, lo muestra unos segundos y luego
        // vuelve al subtítulo normal — información contextual, temporal,
        // tal como se pidió (no permanente). Va DESPUÉS de render() porque
        // render() llama a updateLcd() y pisaría este texto si fuera antes.
        if(queue.length && !titleOverride){
            const nextSong = store.audios.find(x => x.id === queue[0]);
            if(nextSong){
                clearTimeout(s936NextHintTimer);
                const panel = document.getElementById(PANEL_ID);
                const subEl = panel?.querySelector('.s936lib-nowsub');
                if(subEl) subEl.textContent = 'Siguiente: ' + nextSong.title;
                s936NextHintTimer = setTimeout(() => {
                    if(subEl) subEl.textContent = song.author || 'Audio';
                }, 4000);
            }
        }
    }

    // ---------------------------------------------------------------
    // Radio — estaciones online, reutilizan el mismo <audio> que MP3
    // ---------------------------------------------------------------
    let currentPlayingRadioId = null; // id de la estación de radio sonando (mismo audio, distinta procedencia)
    let radioPlayToken = 0;

    function addRadioStation(station){
        if(!station || !station.streamUrl) return;
        store.radio.unshift({
            id: uid('r'),
            name: (station.name || 'Estación de radio').trim(),
            streamUrl: station.streamUrl.trim(),
            homepage: station.homepage || '',
            favicon: station.favicon || '',
            country: station.country || '',
            tags: station.tags || '',
            codec: station.codec || '',
            bitrate: Number(station.bitrate || 0),
            hls: Number(station.hls || 0),
            genre: '',
            playlists: [],
            addedAt: Date.now()
        });
        saveStore();
        render();
    }

    function renameRadio(id){
        const item = store.radio.find(x => x.id === id);
        if(!item) return;
        const value = prompt('Nuevo nombre para esta radio:', item.name);
        if(value === null || !value.trim()) return;
        item.name = value.trim();
        saveStore();
        render();
    }

    async function deleteRadio(id){
        const item = store.radio.find(x => x.id === id);
        if(!item) return;
        if(!await s936Confirm('¿Borrar la radio "' + item.name + '" de tu lista?')) return;
        store.radio = store.radio.filter(x => x.id !== id);
        if(currentPlayingRadioId === id){ currentPlayingRadioId = null; radioStatus = 'idle'; if(radioEl) radioEl.pause(); }
        saveStore();
        render();
    }

    // Radio Browser (radio-browser.info) — base de datos pública, gratis,
    // sin llave, dominio público, con más de 60,000 emisoras reales. Si el
    // servicio falla o no hay internet, devuelve una lista vacía en vez de
    // romper nada.
    async function searchRadioStations(query){
        if(!query || !query.trim()) return [];
        try {
            const term = encodeURIComponent(query.trim());
            const base = 'https://de1.api.radio-browser.info/json/stations/search?';
            const common = '&limit=20&hidebroken=true&order=clickcount&reverse=true';
            // La caja promete nombre, país o género: se consultan los tres
            // campos y luego se eliminan duplicados por stationuuid/URL.
            const requests = ['name','country','tag'].map((field) =>
                fetch(base + field + '=' + term + common, { headers:{ 'Accept':'application/json' } })
                    .then((resp) => resp.ok ? resp.json() : [])
                    .catch(() => [])
            );
            const groups = await Promise.all(requests);
            const nativeHls = !!document.createElement('audio').canPlayType('application/vnd.apple.mpegurl');
            const seen = new Set();
            return groups.flat().map((station) => ({
                id: station.stationuuid || '',
                name: station.name,
                streamUrl: station.url_resolved || station.url,
                homepage: station.homepage,
                favicon: station.favicon,
                country: station.country,
                tags: station.tags,
                codec: station.codec || '',
                bitrate: Number(station.bitrate || 0),
                hls: Number(station.hls || 0),
                lastcheckok: Number(station.lastcheckok || 0),
                clickcount: Number(station.clickcount || 0)
            })).filter((station) => {
                if(!station.streamUrl || !station.streamUrl.toLowerCase().startsWith('https://')) return false;
                if(station.lastcheckok === 0) return false;
                if(station.hls === 1 && !nativeHls) return false;
                const key = station.id || station.streamUrl;
                if(seen.has(key)) return false;
                seen.add(key);
                return true;
            }).sort((a,b) => b.clickcount - a.clickcount).slice(0, 25);
        } catch(_) { return []; }
    }

    // Cambio 221: algunas emisoras devuelven un archivo de LISTA de
    // reproducción (.pls/.m3u), no el audio en sí — un <audio> no puede
    // reproducir eso directamente, hay que leer el archivo de texto y
    // sacar la URL real de adentro.
    async function resolveRadioStreamUrl(url){
        const lower = url.toLowerCase().split('?')[0];
        if(!lower.endsWith('.pls') && !lower.endsWith('.m3u')) return url;
        try {
            const resp = await fetch(url);
            if(!resp.ok) return url;
            const text = await resp.text();
            if(lower.endsWith('.pls')){
                const match = text.match(/File\d*\s*=\s*(\S+)/i);
                if(match && match[1]) return match[1].trim();
            } else {
                const line = text.split(/\r?\n/).find((l) => l.trim() && !l.trim().startsWith('#'));
                if(line) return line.trim();
            }
        } catch(_) { /* si falla, se intenta con la URL original de todas formas */ }
        return url;
    }

    let radioAddPopoverEl = null;
    function closeRadioAddPopover(){
        if(radioAddPopoverEl){ radioAddPopoverEl.remove(); radioAddPopoverEl = null; }
    }
    function openAddRadioPopover(anchorEl){
        if(radioAddPopoverEl){ closeRadioAddPopover(); return; }
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover');
        pop.style.width = '340px';
        pop.appendChild(el('div', 's936lib-gptitle', 'Agregar radio'));

        pop.appendChild(el('div', 's936lib-gplabel', 'Buscar estaciones (ej. "jazz", "Colombia", "rock")'));
        const searchRow = el('div', '');
        searchRow.style.cssText = 'display:flex;gap:6px;';
        const searchInput = document.createElement('input');
        searchInput.placeholder = 'Nombre, país o género...';
        searchInput.style.cssText = 'flex:1;background:#1c2224;border:1px solid #333;border-radius:8px;padding:7px 9px;color:#e8f4f2;font-size:.78rem;font-family:inherit;';
        const searchBtn = el('button', 's936lib-actionbtn', 'Buscar');
        searchRow.append(searchInput, searchBtn);
        pop.appendChild(searchRow);
        const resultsWrap = el('div', '');
        resultsWrap.style.cssText = 'display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;margin-top:6px;';
        pop.appendChild(resultsWrap);

        const doSearch = async () => {
            resultsWrap.innerHTML = '';
            resultsWrap.appendChild(el('div', 's936lib-gpempty', 'Buscando...'));
            const results = await searchRadioStations(searchInput.value);
            resultsWrap.innerHTML = '';
            if(!results.length){
                resultsWrap.appendChild(el('div', 's936lib-gpempty', 'Sin resultados — prueba con otro nombre, país o género.'));
                return;
            }
            results.forEach((s) => {
                const row = el('div', '');
                row.style.cssText = 'display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:6px 8px;';
                const info = el('div', '');
                info.style.cssText = 'flex:1;min-width:0;';
                const nameEl = el('div', '', s.name);
                nameEl.style.cssText = 'font-size:.76rem;font-weight:700;color:#e8f4f2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                const metaEl = el('div', '', [s.country, s.tags].filter(Boolean).join(' · '));
                metaEl.style.cssText = 'font-size:.62rem;color:#9fb0ae;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
                info.append(nameEl, metaEl);
                const addBtn = el('button', 's936lib-gpaddbtn', '+ Agregar');
                addBtn.onclick = () => { addRadioStation(s); addBtn.textContent = '✓'; addBtn.disabled = true; };
                row.append(info, addBtn);
                resultsWrap.appendChild(row);
            });
        };
        searchBtn.onclick = doSearch;
        searchInput.addEventListener('keydown', (e) => { if(e.key === 'Enter') doSearch(); });

        const sep = el('div', '');
        sep.style.cssText = 'border-top:1px solid rgba(255,255,255,.08);margin-top:10px;padding-top:10px;display:flex;flex-direction:column;gap:6px;';
        sep.appendChild(el('div', 's936lib-gplabel', 'O pega tu propio enlace de transmisión'));
        const nameInput = document.createElement('input');
        nameInput.placeholder = 'Nombre de la emisora';
        nameInput.style.cssText = 'background:#1c2224;border:1px solid #333;border-radius:8px;padding:7px 9px;color:#e8f4f2;font-size:.78rem;font-family:inherit;';
        const urlInput = document.createElement('input');
        urlInput.placeholder = 'https://... (enlace directo del stream)';
        urlInput.style.cssText = 'background:#1c2224;border:1px solid #333;border-radius:8px;padding:7px 9px;color:#e8f4f2;font-size:.78rem;font-family:inherit;';
        const addManualBtn = el('button', 's936lib-actionbtn', '+ Agregar enlace');
        addManualBtn.style.alignSelf = 'flex-start';
        addManualBtn.onclick = () => {
            if(!urlInput.value.trim()) return;
            addRadioStation({ name: nameInput.value, streamUrl: urlInput.value });
            closeRadioAddPopover();
        };
        sep.append(nameInput, urlInput, addManualBtn);
        pop.appendChild(sep);

        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, anchorEl);
        radioAddPopoverEl = pop;
    }
    document.addEventListener('click', (e) => {
        if(radioAddPopoverEl && !e.target.closest('.s936lib-gppopover') && !e.target.closest('[data-radio-add-btn]')) closeRadioAddPopover();
    });

    // Cambio 222: Radio usa un <audio> independiente y NO se conecta al
    // AnalyserNode. Los streams de emisoras suelen ser cross-origin y muchos
    // no entregan CORS; Web Audio puede silenciarlos aunque HTMLAudio sí sea
    // capaz de reproducirlos. El LCD/controles siguen siendo compartidos.
    function ensureRadioElement(){
        if(radioEl) return radioEl;
        radioEl = new Audio();
        radioEl.preload = 'none';
        radioEl.volume = playerVolume / 100;

        radioEl.addEventListener('loadstart', () => {
            if(!currentPlayingRadioId) return;
            radioStatus = 'loading';
            radioErrorMessage = '';
            lcdLoading = true;
            lcdError = false;
            updateLcd();
            refreshActiveMediaSurface();
        });
        radioEl.addEventListener('waiting', () => {
            if(!currentPlayingRadioId || radioEl.paused) return;
            radioStatus = 'loading';
            lcdLoading = true;
            updateLcd();
        });
        radioEl.addEventListener('stalled', () => {
            if(!currentPlayingRadioId || radioEl.paused) return;
            radioStatus = 'loading';
            lcdLoading = true;
            updateLcd();
        });
        radioEl.addEventListener('playing', () => {
            if(!currentPlayingRadioId) return;
            radioStatus = 'playing';
            radioErrorMessage = '';
            lastActiveSource = 'local';
            lcdLoading = false;
            lcdError = false;
            if(audioEl && !audioEl.paused) audioEl.pause();
            startEqAnimation();
            updateLcd();
            renderTransportState();
            refreshActiveMediaSurface();
        });
        radioEl.addEventListener('pause', () => {
            if(!currentPlayingRadioId) return;
            if(radioStatus !== 'error' && radioStatus !== 'ended') radioStatus = 'paused';
            lcdLoading = false;
            if(lastActiveSource === 'local') stopEqAnimation();
            updateLcd();
            renderTransportState();
            refreshActiveMediaSurface();
        });
        radioEl.addEventListener('ended', () => {
            if(!currentPlayingRadioId) return;
            radioStatus = 'ended';
            lcdLoading = false;
            stopEqAnimation();
            updateLcd();
            renderTransportState();
            refreshActiveMediaSurface();
        });
        radioEl.addEventListener('error', () => {
            if(!currentPlayingRadioId) return;
            const code = radioEl.error?.code;
            radioStatus = 'error';
            lcdLoading = false;
            lcdError = true;
            radioErrorMessage = code === 4
                ? 'Formato o enlace no compatible con este navegador'
                : 'La emisora no respondió o bloqueó la reproducción web';
            stopEqAnimation();
            updateLcd();
            renderTransportState();
            refreshActiveMediaSurface();
        });
        return radioEl;
    }

    function radioFilteredList(){
        return store.radio.filter(x => matchesSearch(x, [x.country, x.tags, x.codec]));
    }

    function radioListNav(step){
        const list = radioFilteredList();
        if(!list.length) return;
        const idx = list.findIndex(x => x.id === currentPlayingRadioId);
        const nextIdx = idx === -1 ? 0 : (idx + step + list.length) % list.length;
        playRadioStation(list[nextIdx].id, true);
    }

    async function playRadioStation(id, forcePlay){
        // Igual que Mini Rockola: al elegir una emisora desde la bandeja
        // flotante del maximizado, se limpia la búsqueda y se cierra.
        if(windowState === 'maximized' && searchQuery){
            searchQuery = '';
            syncMaximizedSearchOverlay();
            const visibleSearch = document.querySelector(`#${PANEL_ID} .s936lib-toolbar .s936lib-search`);
            if(visibleSearch) visibleSearch.value = '';
        }
        const station = store.radio.find(x => x.id === id);
        if(!station || !station.streamUrl) return;
        const player = ensureRadioElement();

        // La misma estación funciona como Play/Pausa sin volver a cargarla.
        if(currentPlayingRadioId === id && player.src && !forcePlay){
            if(!player.paused){ player.pause(); return; }
            if(radioStatus !== 'error'){
                lastActiveSource = 'local';
                if(audioEl && !audioEl.paused) audioEl.pause();
                if(ytPlayer && typeof ytPlayer.pauseVideo === 'function'){ try { ytPlayer.pauseVideo(); } catch(_) {} }
                radioStatus = 'loading';
                lcdLoading = true;
                lcdError = false;
                player.play().catch(() => {
                    radioStatus = 'error'; lcdLoading = false; lcdError = true;
                    radioErrorMessage = 'El navegador no pudo iniciar esta emisora';
                    updateLcd(); refreshActiveMediaSurface();
                });
                updateLcd();
                refreshActiveMediaSurface();
                return;
            }
        }

        currentPlayingRadioId = id;
        currentPlayingComp = null;
        currentPlayingId = null;
        lastActiveSource = 'local';
        radioStatus = 'loading';
        radioErrorMessage = '';
        lcdError = false;
        lcdLoading = true;

        if(audioEl && !audioEl.paused) audioEl.pause();
        if(ytPlayer && typeof ytPlayer.pauseVideo === 'function'){ try { ytPlayer.pauseVideo(); } catch(_) {} }

        const myToken = ++radioPlayToken;
        const resolvedUrl = await resolveRadioStreamUrl(station.streamUrl);
        if(myToken !== radioPlayToken) return;

        let parsed;
        try { parsed = new URL(resolvedUrl, location.href); }
        catch(_) {
            radioStatus = 'error'; lcdLoading = false; lcdError = true;
            radioErrorMessage = 'El enlace de la emisora no es válido';
            updateLcd(); refreshActiveMediaSurface(); return;
        }
        if(location.protocol === 'https:' && parsed.protocol !== 'https:'){
            radioStatus = 'error'; lcdLoading = false; lcdError = true;
            radioErrorMessage = 'La emisora usa HTTP y el navegador la bloquea por seguridad';
            updateLcd(); refreshActiveMediaSurface(); return;
        }
        const pathLower = parsed.pathname.toLowerCase();
        if(pathLower.endsWith('.m3u8') && !player.canPlayType('application/vnd.apple.mpegurl')){
            radioStatus = 'error'; lcdLoading = false; lcdError = true;
            radioErrorMessage = 'La emisora usa HLS, no compatible directamente con este navegador';
            updateLcd(); refreshActiveMediaSurface(); return;
        }

        player.pause();
        player.removeAttribute('src');
        player.load();
        player.src = parsed.href;
        player.volume = playerVolume / 100;
        player.load();

        updateLcd(null, station.name, [station.country, station.tags].filter(Boolean).join(' · '));
        render();

        try {
            await player.play();
        } catch(_) {
            if(myToken !== radioPlayToken) return;
            radioStatus = 'error';
            lcdLoading = false;
            lcdError = true;
            radioErrorMessage = 'El navegador rechazó o no pudo abrir el stream';
            updateLcd();
            renderTransportState();
            refreshActiveMediaSurface();
            return;
        }

        // Si el promise resolvió pero no llegó el evento real "playing",
        // evita dejar el LCD eternamente en CARGANDO.
        setTimeout(() => {
            if(myToken !== radioPlayToken || currentPlayingRadioId !== id) return;
            if(radioStatus === 'loading' && !player.paused){
                radioStatus = 'error';
                lcdLoading = false;
                lcdError = true;
                radioErrorMessage = 'La emisora no entregó audio reproducible';
                try { player.pause(); } catch(_) {}
                updateLcd();
                renderTransportState();
                refreshActiveMediaSurface();
            }
        }, 12000);
    }

    function buildRadioVisual(){
        const wrap = el('div', 's936lib-compvisual s936lib-mini-keep s936lib-radio-visual s936sc-wrap');
        const playingStation = currentPlayingRadioId ? store.radio.find(x => x.id === currentPlayingRadioId) : null;

        // Cambio 224: el Sonic Cover 936 se pinta primero y nunca se elimina.
        // La imagen de la emisora es una capa opcional. Si el servidor entrega
        // un favicon roto, vacío o diminuto, se retira esa capa y queda visible
        // automáticamente nuestra portada animada.
        if(playingStation && radioEl && !radioEl.paused && radioStatus === 'playing'){
            wrap.classList.add('is-active');
        }
        wrap.innerHTML = buildSonicCoverSvg(
            playingStation || { id:'s936-empty-radio', title:'Radio 936' },
            'radio'
        );

        if(playingStation && playingStation.favicon){
            const image = document.createElement('img');
            image.className = 's936lib-radio-cover-image';
            image.alt = playingStation.name || 'Carátula de la emisora';
            image.loading = 'eager';
            image.decoding = 'async';

            const discardImage = () => {
                if(image.parentNode) image.remove();
            };
            image.onerror = discardImage;
            image.onload = () => {
                const w = Number(image.naturalWidth || 0);
                const h = Number(image.naturalHeight || 0);
                // 1x1, 16x16 y otros favicons de seguimiento no sirven como
                // carátula. Logos modestos sí se conservan como medallón.
                if(w < 24 || h < 24 || (w * h) < 1024){
                    discardImage();
                    return;
                }
                if(w < 160 || h < 90) image.classList.add('is-small-logo');
            };
            image.src = playingStation.favicon;
            wrap.appendChild(image);
        }

        if(!playingStation){
            wrap.appendChild(el('div', 's936lib-compvisual-hint', 'Elige "▶ Play" en una radio para verla aquí'));
        }
        return wrap;
    }

    function buildRadioThumb(station, className){
        const thumb = el('div', className);
        if(station.favicon){
            thumb.style.backgroundImage = `url('${station.favicon}')`;
        } else {
            thumb.classList.add('s936sc-wrap');
            thumb.innerHTML = buildSonicCoverSvg(station, 'radio');
        }
        return thumb;
    }

    function renderRadio(body){
        if(shouldShowMediaSurface('radio')) body.appendChild(buildRadioVisual());
        const listSlot = el('div', 's936lib-radio-list-slot');
        body.appendChild(listSlot);
        const list = radioFilteredList();
        if(!list.length){
            listSlot.appendChild(el('div', 's936lib-empty', store.radio.length ? 'Sin resultados.' : 'Todavía no tienes radios agregadas. Usa el botón "+ Agregar radio" arriba.'));
            return;
        }
        if(viewMode === 'grid'){
            const grid = el('div', 's936lib-ytgrid');
            list.forEach((station) => {
                const isPlaying = isRadioActuallyPlaying(station.id);
                const card = el('div', 's936lib-ytcard' + (isPlaying ? ' active' : ''));
                const thumb = buildRadioThumb(station, 's936lib-ytthumb');
                thumb.appendChild(el('div', 'playicon', isPlaying ? '⏸' : '▶'));
                const cardBody = el('div', 's936lib-ytcardbody');
                cardBody.appendChild(el('div', 's936lib-ytcardtitle', station.name));
                cardBody.appendChild(el('div', 's936lib-ytcardnotes', [station.country, station.tags].filter(Boolean).join(' · ') || 'Radio online'));
                const actions = el('div', 's936lib-ytcardactions');
                const playBtn = el('button', 's936lib-mini play', isPlaying ? '⏸ Sonando' : '▶ Play');
                playBtn.onclick = (e) => { e.stopPropagation(); playRadioStation(station.id); };
                actions.append(playBtn, genreTag('radio', station));
                const kebabItems = [
                    { icon:'✎', label:'Cambiar nombre', onClick: () => renameRadio(station.id) },
                    { icon:'🏷', label:'Agregar a lista', onClick: () => openEditPlaylistsOnlyPopover('radio', station) }
                ];
                if(station.homepage) kebabItems.push({ icon:'↗', label:'Abrir página de la emisora', onClick: () => window.open(station.homepage, '_blank', 'noopener') });
                kebabItems.push({ icon:'⧉', label:'Copiar enlace', onClick: () => { navigator.clipboard?.writeText(station.streamUrl); } });
                kebabItems.push({ icon:'✕', label:'Borrar', danger:true, onClick: () => deleteRadio(station.id) });
                actions.appendChild(buildKebabMenu(kebabItems));
                cardBody.appendChild(actions);
                card.append(thumb, cardBody);
                card.onclick = () => playRadioStation(station.id);
                grid.appendChild(card);
            });
            listSlot.appendChild(grid);
        } else {
            const listWrap = el('div', 's936lib-listwrap');
            list.forEach((station) => {
                const isPlaying = isRadioActuallyPlaying(station.id);
                const row = el('div', 's936lib-list-row' + (isPlaying ? ' playing' : ''));
                const thumb = buildRadioThumb(station, 's936lib-list-thumb');
                const title = el('div', 's936lib-list-title', station.name);
                const meta = el('div', 's936lib-list-meta', [station.country, station.tags].filter(Boolean).join(' · ') || 'Radio online');
                const actions = el('div', 's936lib-list-actions');
                const playBtn = el('button', 's936lib-mini play', isPlaying ? '⏸' : '▶');
                playBtn.onclick = (e) => { e.stopPropagation(); playRadioStation(station.id); };
                actions.append(playBtn, genreTag('radio', station));
                const kebabItems = [
                    { icon:'✎', label:'Cambiar nombre', onClick: () => renameRadio(station.id) },
                    { icon:'🏷', label:'Agregar a lista', onClick: () => openEditPlaylistsOnlyPopover('radio', station) }
                ];
                if(station.homepage) kebabItems.push({ icon:'↗', label:'Abrir página de la emisora', onClick: () => window.open(station.homepage, '_blank', 'noopener') });
                kebabItems.push({ icon:'⧉', label:'Copiar enlace', onClick: () => { navigator.clipboard?.writeText(station.streamUrl); } });
                kebabItems.push({ icon:'✕', label:'Borrar', danger:true, onClick: () => deleteRadio(station.id) });
                actions.appendChild(buildKebabMenu(kebabItems));
                row.append(thumb, title, meta, actions);
                row.onclick = () => playRadioStation(station.id);
                listWrap.appendChild(row);
            });
            listSlot.appendChild(listWrap);
        }
    }

    function togglePlayPause(){
        if(lastActiveSource === 'youtube' && ytPlayer){
            try {
                if(isYoutubePlaying) ytPlayer.pauseVideo();
                else ytPlayer.playVideo();
            } catch(_) {}
            return;
        }
        if(lastActiveSource === 'local' && currentPlayingRadioId && radioEl && radioEl.src){
            if(radioEl.paused) playRadioStation(currentPlayingRadioId);
            else radioEl.pause();
            return;
        }
        if(!audioEl || !audioEl.src) return;
        if(audioEl.paused) audioEl.play().catch(()=>{});
        else audioEl.pause();
    }

    function toggleQueue(id){
        const idx = queue.indexOf(id);
        if(idx === -1) queue.push(id); else queue.splice(idx,1);
        render();
    }

    function playNextInQueue(){
        stopEqAnimation();
        if(!queue.length){ currentPlayingId = null; currentPlayingComp = null; updateLcd(); render(); return; }
        playAudio(queue.shift());
    }

    function renameAudio(id){
        const item = store.audios.find(x => x.id === id);
        if(!item) return;
        const value = prompt('Nuevo nombre para este MP3:', item.title);
        if(value === null || !value.trim()) return;
        item.title = value.trim();
        saveStore();
        render();
    }

    async function deleteAudio(id){
        const item = store.audios.find(x => x.id === id);
        if(!item) return;
        if(!await s936Confirm('¿Quitar "' + item.title + '" de tus audios?')) return;
        store.audios = store.audios.filter(x => x.id !== id);
        if(audioObjectURLs[id]){ try { URL.revokeObjectURL(audioObjectURLs[id]); } catch(_) {} }
        delete audioObjectURLs[id];
        saveStore();
        render();
    }

    function buildImportTile(){
        const tile = el('div', 's936lib-addtile');
        tile.appendChild(el('div', 'plus', '+'));
        tile.appendChild(el('div', '', 'Importar MP3/MP4'));
        const fileInput = document.createElement('input');
        fileInput.type = 'file'; fileInput.accept = 'audio/*,video/mp4'; fileInput.multiple = true; fileInput.style.display = 'none';
        fileInput.onchange = (e) => importAudioFiles(e.target.files, tile);
        tile.onclick = () => fileInput.click();
        tile.appendChild(fileInput);
        return tile;
    }

    // Cambio 202: si este MP3 ya está vinculado como audio de referencia de
    // alguna composición, se considera "de Studio 936" — hereda su
    // carátula/autor en vez de mostrar el ícono genérico.
    function audioLinkedComposition(audioId){
        return store.compositions.find(c => c.previewAudioId === audioId) || null;
    }

    function buildAudioThumb(song, className, isActive){
        const thumb = el('div', className);
        const linkedComp = audioLinkedComposition(song.id);
        const videoUrl = linkedComp ? albumVideoUrl(linkedComp.albumId) : null;
        const coverUrl = linkedComp ? compositionCoverUrl(linkedComp) : null;
        if(videoUrl){
            const video = document.createElement('video');
            video.src = videoUrl; video.autoplay = true; video.loop = true; video.muted = true; video.playsInline = true;
            video.style.cssText = 'width:100%;height:100%;object-fit:cover;';
            thumb.appendChild(video);
        } else if(coverUrl){
            thumb.style.backgroundImage = `url('${coverUrl}')`;
        } else {
            thumb.classList.add('s936sc-wrap');
            if(isActive) thumb.classList.add('is-active');
            thumb.innerHTML = buildSonicCoverSvg(song, 'audios');
        }
        return thumb;
    }

    // Cambio 202: pantalla grande de "ahora suena" para Audio MP3, mismo
    // espíritu que la de Composiciones — carátula/video de la composición
    // vinculada, o el ícono de ondas si no hay ninguna.
    function buildAudioVisual(){
        const wrap = el('div', 's936lib-compvisual s936lib-mini-keep');
        const playingSong = (currentPlayingId && !currentPlayingComp) ? store.audios.find(x => x.id === currentPlayingId) : null;
        const isActuallyPlaying = !!(playingSong && audioEl && !audioEl.paused);
        const linkedComp = playingSong ? audioLinkedComposition(playingSong.id) : null;
        const videoUrl = linkedComp ? albumVideoUrl(linkedComp.albumId) : null;
        const coverUrl = linkedComp ? compositionCoverUrl(linkedComp) : null;
        if(videoUrl){
            const video = document.createElement('video');
            video.src = videoUrl; video.autoplay = true; video.loop = true; video.muted = true; video.playsInline = true;
            video.className = 's936lib-compvisual-media';
            wrap.appendChild(video);
        } else if(coverUrl){
            const bg = el('div', 's936lib-compvisual-media s936lib-compvisual-zoom');
            bg.style.backgroundImage = `url('${coverUrl}')`;
            wrap.appendChild(bg);
        } else if(playingSong){
            wrap.classList.add('s936sc-wrap');
            if(isActuallyPlaying) wrap.classList.add('is-active');
            wrap.innerHTML = buildSonicCoverSvg(playingSong, 'audios');
        } else {
            wrap.classList.add('s936sc-wrap');
            wrap.innerHTML = buildSonicCoverSvg({ id:'s936-empty-audio', title:'' }, 'audios');
        }
        if(!playingSong) wrap.appendChild(el('div', 's936lib-compvisual-hint', 'Elige "▶ Play" en un audio para verlo aquí'));
        return wrap;
    }

    function renderAudios(body){
        // Cambio 222: en ventana normal solo aparece cuando el MP3 está
        // cargando/reproduciendo/pausado. Mini y Maximizado conservan su
        // presentación multimedia aprobada.
        if(shouldShowMediaSurface('audios')) body.appendChild(buildAudioVisual());
        const list = store.audios.filter(x => matchesSearch(x, [x.fileName]) && (!activeGenreFilter || x.genre === activeGenreFilter));
        if(!list.length){
            if(viewMode === 'grid' && !store.audios.length){
                const grid = el('div', 's936lib-ytgrid');
                grid.appendChild(buildImportTile());
                body.appendChild(grid);
                return;
            }
            body.appendChild(el('div', 's936lib-empty', store.audios.length ? 'Sin resultados.' : 'Todavía no has importado audios. Usa "Importar MP3/MP4" arriba.'));
            return;
        }
        if(viewMode === 'grid'){
            const grid = el('div', 's936lib-ytgrid');
            grid.appendChild(buildImportTile());
            list.forEach((song) => {
                const isPlaying = isLocalAudioActuallyPlaying(song.id);
                const linkedComp = audioLinkedComposition(song.id);
                const card = el('div', 's936lib-ytcard' + (isPlaying ? ' active' : ''));
                card.dataset.s936AudioId = song.id;
                const thumb = buildAudioThumb(song, 's936lib-ytthumb', isPlaying);
                thumb.appendChild(el('div', 'playicon', isPlaying ? '⏸' : '▶'));
                const cardBody = el('div', 's936lib-ytcardbody');
                cardBody.appendChild(el('div', 's936lib-ytcardtitle', displayAudioTitle(song.title)));
                cardBody.appendChild(el('div', 's936lib-ytcardnotes', (linkedComp ? '🎼 ' + linkedComp.title + ' · ' : '') + ((linkedComp && linkedComp.author) || song.author || 'Sin autor')));
                const actions = el('div', 's936lib-ytcardactions');
                const playBtn = el('button', 's936lib-mini play', isPlaying ? '⏸ Sonando' : '▶ Play');
                playBtn.onclick = (e) => { e.stopPropagation(); toggleAudioFromLibrary(song.id); };
                const qBtn = el('button', 's936lib-iconbtn' + (queue.includes(song.id) ? ' active' : ''), '➕');
                qBtn.title = queue.includes(song.id) ? 'En cola — quitar' : 'Agregar a la cola';
                qBtn.onclick = (e) => { e.stopPropagation(); toggleQueue(song.id); };
                actions.append(playBtn, qBtn, genreTag('audios', song));
                const kebab = buildKebabMenu([
                    { icon:'✎', label:'Cambiar nombre', onClick: () => renameAudio(song.id) },
                    { icon:'🏷', label:'Agregar a lista', onClick: () => openEditPlaylistsOnlyPopover('audios', song) },
                    { icon:'🎤', label:'Publicar en Escenario', onClick: () => openStagePublishModal('audios', song.id, stagePosts().find(p => p.sourceType === 'audios' && p.sourceId === song.id)) },
                    { icon:'✕', label:'Quitar', danger:true, onClick: () => deleteAudio(song.id) }
                ]);
                actions.appendChild(kebab);
                cardBody.appendChild(actions);
                card.append(thumb, cardBody);
                card.onclick = () => toggleAudioFromLibrary(song.id);
                grid.appendChild(card);
            });
            body.appendChild(grid);
        } else {
            const listWrap = el('div', 's936lib-listwrap');
            list.forEach((song) => {
                const isPlaying = isLocalAudioActuallyPlaying(song.id);
                const linkedComp = audioLinkedComposition(song.id);
                const row = el('div', 's936lib-list-row' + (isPlaying ? ' playing' : ''));
                row.dataset.s936AudioId = song.id;
                const thumb = buildAudioThumb(song, 's936lib-list-thumb', isPlaying);
                const title = el('div', 's936lib-list-title', displayAudioTitle(song.title));
                const meta = el('div', 's936lib-list-meta', (linkedComp ? '🎼 ' + linkedComp.title + ' · ' : '') + ((linkedComp && linkedComp.author) || song.author || 'Sin autor'));
                const actions = el('div', 's936lib-list-actions');
                const playBtn = el('button', 's936lib-mini play', isPlaying ? '⏸' : '▶');
                playBtn.onclick = (e) => { e.stopPropagation(); toggleAudioFromLibrary(song.id); };
                const qBtn = el('button', 's936lib-iconbtn' + (queue.includes(song.id) ? ' active' : ''), '➕');
                qBtn.title = queue.includes(song.id) ? 'En cola — quitar' : 'Agregar a la cola';
                qBtn.onclick = (e) => { e.stopPropagation(); toggleQueue(song.id); };
                actions.append(playBtn, qBtn, genreTag('audios', song));
                const kebab = buildKebabMenu([
                    { icon:'✎', label:'Cambiar nombre', onClick: () => renameAudio(song.id) },
                    { icon:'🏷', label:'Agregar a lista', onClick: () => openEditPlaylistsOnlyPopover('audios', song) },
                    { icon:'🎤', label:'Publicar en Escenario', onClick: () => openStagePublishModal('audios', song.id, stagePosts().find(p => p.sourceType === 'audios' && p.sourceId === song.id)) },
                    { icon:'✕', label:'Quitar', danger:true, onClick: () => deleteAudio(song.id) }
                ]);
                actions.appendChild(kebab);
                row.append(thumb, title, meta, actions);
                row.onclick = () => toggleAudioFromLibrary(song.id);
                listWrap.appendChild(row);
            });
            body.appendChild(listWrap);
        }
    }

    // ---------------------------------------------------------------
    // Karaokes — los que se trajeron con «Karaoke desde MP3» (js/karaoke-daw.js lee lo guardado).
    // Clic: cantarlo. «Abrir en el DAW»: una canción nueva con cada instrumento en su canal.
    // ---------------------------------------------------------------
    let karaokeList = null, karaokeBusy = null;
    async function loadKaraokes(){
        try { karaokeList = await window.Studio936KaraokeDaw.songs(); } catch(e) { console.warn('karaokes', e); karaokeList = []; }
        if(activeTab === 'karaokes') renderBodyOnly();
    }
    function singKaraoke(id, view){ window.Studio936KaraokeMp3.open({ id, view }); }
    async function karaokeToDaw(song){
        if(karaokeBusy) return;
        hush();
        const say = (text, part) => { karaokeBusy = { id:song.id, text, part }; paintKaraokeBusy(); };
        try {
            const made = await window.Studio936KaraokeDaw.open(song.id, say);
            if(made) s936CloudToast('«' + made.title + '» quedó en el DAW con ' + made.canales + (made.canales === 1 ? ' canal.' : ' canales.') + ' El audio se queda en este equipo.', true);
        } catch(e) {
            if(!e?.says) console.warn('karaokeToDaw', e);
            await s936Alert(e?.says || 'No la pude abrir en el DAW. Prueba otra vez.');
        } finally { karaokeBusy = null; if(activeTab === 'karaokes') renderBodyOnly(); }
    }
    function paintKaraokeBusy(){
        document.querySelectorAll('[data-karaoke-daw]').forEach((btn) => {
            const mine = karaokeBusy && btn.dataset.karaokeDaw === karaokeBusy.id;
            btn.disabled = !!karaokeBusy;
            btn.textContent = mine ? karaokeBusy.text + '…' : 'Abrir en el DAW';
            btn.style.setProperty('--p', mine ? Math.round(karaokeBusy.part * 100) + '%' : '0%');
        });
    }
    function editKaraoke(song){
        if(genrePlaylistPopoverEl) closeGenrePlaylistPopover();
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating s936lib-gppopover s936lib-kform');
        const field = (label, value) => { const l = el('label', '', label), i = document.createElement('input'); i.value = value || ''; l.appendChild(i); return [l, i]; };
        const [titleRow, titleInput] = field('Canción', song.title), [artistRow, artistInput] = field('Artista', song.artist);
        let cover = song.cover || '';
        const face = el('div', 's936lib-kface'), file = document.createElement('input'), pick = el('button', 's936lib-mini', 'Escoger portada'), off = el('button', 's936lib-mini', 'Quitar portada');
        const paint = () => { face.innerHTML = cover ? '' : buildSonicCoverSvg(song, 'karaokes'); face.style.backgroundImage = cover ? `url('${cover}')` : ''; off.style.display = cover ? '' : 'none'; };
        file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
        file.onchange = () => { if(file.files[0]) resizeImageToDataUrl(file.files[0], 480, (url) => { if(url){ cover = url; paint(); } }); };
        pick.onclick = () => file.click(); off.onclick = () => { cover = ''; paint(); };
        const picture = el('div', 's936lib-krow'), buttons = el('div', 's936lib-kbtns'); buttons.append(pick, off, file); picture.append(face, buttons);
        const saveBtn = el('button', 's936lib-actionbtn', 'Guardar');
        const save = async () => { await window.Studio936KaraokeDaw.change(song.id, { title: titleInput.value.trim() || song.title, artist: artistInput.value.trim(), cover }); closeGenrePlaylistPopover(); loadKaraokes(); };
        saveBtn.onclick = save;
        pop.onkeydown = (e) => { if(e.key === 'Enter' && e.target.tagName === 'INPUT') save(); if(e.key === 'Escape') closeGenrePlaylistPopover(); };
        pop.append(titleRow, artistRow, picture, saveBtn);
        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        paint(); positionFloatingPopover(pop, null); titleInput.focus();
        genrePlaylistPopoverEl = pop;
    }
    async function dropKaraoke(song){
        if(!await s936Confirm('¿Quitar el karaoke "' + song.title + '" de este equipo? Lo que ya abriste en el DAW se queda.')) return;
        await window.Studio936KaraokeDaw.drop(song.id).catch(() => {});
        loadKaraokes();
    }
    function karaokeThumb(song, className){
        const thumb = el('div', className);
        if(song.cover) thumb.style.backgroundImage = `url('${song.cover}')`;
        else { thumb.classList.add('s936sc-wrap'); thumb.innerHTML = buildSonicCoverSvg(song, 'karaokes'); }
        return thumb;
    }
    function renderKaraokes(body){
        if(!karaokeList) return;
        const grid = viewMode === 'grid', box = el('div', grid ? 's936lib-ytgrid is-karaokes' : 's936lib-listwrap');
        const list = karaokeList.filter(x => matchesSearch(x, [x.artist]));
        const tile = el('div', 's936lib-addtile');
        tile.append(el('div', 'plus', '+'), el('div', '', 'Traer un karaoke'));
        tile.tabIndex = 0; tile.setAttribute('role', 'button');
        tile.onclick = () => window.Studio936KaraokeMp3.open({ bring:true });
        tile.onkeydown = (e) => { if(e.key === 'Enter') tile.click(); };
        if(!searchQuery) box.appendChild(tile);
        if(!list.length && searchQuery) box.appendChild(el('div', 's936lib-empty', 'Sin resultados.'));
        list.forEach((song) => {
            const parts = song.stems.filter(s => s.role !== 'mezcla').length, about = [song.artist, parts > 1 ? parts + ' canales' : 'Canción completa', song.lines.length ? '' : 'Sin letra', fmtTime(song.dur)].filter(Boolean).join(' · ');
            const sing = el('button', 's936lib-mini play', '▶ Cantar');
            sing.onclick = (e) => { e.stopPropagation(); singKaraoke(song.id); };
            const daw = el('button', 's936lib-mini s936lib-kdaw', 'Abrir en el DAW');
            daw.dataset.karaokeDaw = song.id;
            daw.title = 'Una canción nueva con cada instrumento en su canal';
            daw.onclick = (e) => { e.stopPropagation(); karaokeToDaw(song); };
            const kebab = buildKebabMenu([
                { icon:'✎', label:'Corregir la letra', onClick: () => singKaraoke(song.id, 'corregir') },
                { icon:'🏷', label:'Nombre, artista y portada', onClick: () => editKaraoke(song) },
                { icon:'✕', label:'Quitar', danger:true, onClick: () => dropKaraoke(song) }
            ]);
            const card = el('div', grid ? 's936lib-ytcard' : 's936lib-list-row'), thumb = karaokeThumb(song, grid ? 's936lib-ytthumb' : 's936lib-list-thumb');
            const actions = el('div', grid ? 's936lib-ytcardactions' : 's936lib-list-actions');
            actions.append(sing, daw, kebab);
            card.dataset.karaoke = song.id;
            if(grid){
                thumb.appendChild(el('div', 'playicon', '▶'));
                const cardBody = el('div', 's936lib-ytcardbody'), note = el('div', 's936lib-ytcardnotes', about);
                note.title = about;
                cardBody.append(el('div', 's936lib-ytcardtitle', song.title), note, actions);
                card.append(thumb, cardBody);
            } else card.append(thumb, el('div', 's936lib-list-title', song.title), el('div', 's936lib-list-meta', about), actions);
            card.onclick = () => singKaraoke(song.id);
            box.appendChild(card);
        });
        body.appendChild(box);
        paintKaraokeBusy();
    }

    // ---------------------------------------------------------------
    // LCD — "ahora suena" persistente (visible en cualquier pestaña)
    // ---------------------------------------------------------------
    // Cambio 209: qué tipo de contenido está sonando ahora mismo — se
    // deduce de datos ya reales (nunca inventados): si el <audio> tiene
    // fuente, es composición o audio MP3 según currentPlayingComp; si no,
    // puede ser YouTube (lcdYoutubeTitle); si nada de eso, está inactivo.
    function lcdContentType(){
        if(lastActiveSource === 'youtube' && lcdYoutubeTitle) return 'youtube';
        if(lastActiveSource === 'local' && radioEl && radioEl.src && currentPlayingRadioId) return 'radio';
        if(lastActiveSource === 'local' && audioEl && audioEl.src && currentPlayingId) return currentPlayingComp ? 'compositions' : 'audios';
        // Compatibilidad si por alguna razón el rastreador no se llegó a
        // fijar (ej. sesión ya abierta antes de este cambio).
        if(radioEl && radioEl.src && currentPlayingRadioId) return 'radio';
        if(audioEl && audioEl.src && currentPlayingId) return currentPlayingComp ? 'compositions' : 'audios';
        if(lcdYoutubeTitle) return 'youtube';
        return null;
    }
    function lcdStatusLabel(type){
        if(type === 'youtube') {
            if(youtubeStatus === 'loading') return '◌ MINI ROCKOLA · CARGANDO';
            if(youtubeStatus === 'playing') return '▶ MINI ROCKOLA · REPRODUCIENDO';
            if(youtubeStatus === 'paused') return 'Ⅱ MINI ROCKOLA · PAUSADO';
            if(youtubeStatus === 'ended') return 'MINI ROCKOLA · FINALIZADO';
            if(youtubeStatus === 'error') return 'MINI ROCKOLA · ERROR';
            return 'MINI ROCKOLA';
        }
        if(!type) return '';
        if(type === 'radio'){
            const stateMap = {
                loading:'CARGANDO', playing:'EN VIVO', paused:'PAUSADO',
                ended:'FINALIZADO', error:'ERROR', idle:'LISTA'
            };
            return '📻 RADIO · ' + (stateMap[radioStatus] || 'LISTA');
        }
        const typeLabel = type === 'compositions' ? 'COMPOSICIÓN' : 'AUDIO MP3';
        const icon = type === 'compositions' ? '◆' : '〜';
        let state = 'REPRODUCIENDO';
        if(lcdError) state = 'ERROR';
        else if(lcdLoading) state = 'CARGANDO';
        else if(audioEl && audioEl.paused) state = 'PAUSADO';
        return icon + ' ' + typeLabel + ' · ' + state;
    }

    function updateLcd(_evt, titleOverride, subOverride){
        const panel = document.getElementById(PANEL_ID);
        if(!panel) return;
        const lcdEl = panel.querySelector('.s936lib-lcd');
        const statusEl = panel.querySelector('.s936lib-lcdstatus');
        const titleEl = panel.querySelector('.s936lib-nowtitle');
        const timeEl = panel.querySelector('.s936lib-nowtime');
        const subEl = panel.querySelector('.s936lib-nowsub');
        const progressBar = panel.querySelector('.s936lib-progress b');
        const playBtn = panel.querySelector('.s936lib-playbtn');
        let recentProgressPct = null;
        if(!titleEl) return;

        if(titleOverride){
            titleEl.title = titleOverride;
            titleEl.textContent = titleOverride;
            if(subEl){
                if(subOverride){ subEl.textContent = subOverride; subEl.style.display = ''; }
                else { subEl.textContent = ''; subEl.style.display = 'none'; }
            }
            lcdYoutubeTitle = null;
        } else if(lastActiveSource === 'youtube' && lcdYoutubeTitle){
            // YouTube es la última fuente activa — su título manda aunque
            // quede un audio local pausado y preparado para continuar.
            titleEl.title = lcdYoutubeTitle;
            titleEl.textContent = lcdYoutubeTitle;
            if(subEl){ subEl.textContent = ''; subEl.style.display = 'none'; }
            if(timeEl) timeEl.textContent = '';
        } else if(lastActiveSource === 'local' && ((currentPlayingRadioId && radioEl && radioEl.src) || (audioEl && audioEl.src))){
            // Cambio 216: el LCD vuelve a derivar título y subtítulo del
            // motor local real. Evita combinaciones incorrectas como estado
            // AUDIO MP3 con el título anterior de YouTube al reanudar.
            const meta = currentLocalLcdMeta();
            if(meta){
                titleEl.title = meta.title || '';
                titleEl.textContent = meta.title || '936 PLAYER';
                if(subEl){
                    subEl.textContent = meta.sub || '';
                    subEl.style.display = meta.sub ? '' : 'none';
                }
            }
        } else if((!audioEl || !audioEl.src || !currentPlayingId) && (!radioEl || !radioEl.src || !currentPlayingRadioId)){
            // Cambio 172: si no hay audio sonando pero sí un video de
            // YouTube seleccionado, el LCD muestra su título — antes se
            // quedaba fijo en "Nada sonando" sin importar qué estuvieras
            // viendo.
            if(lcdYoutubeTitle){
                titleEl.title = lcdYoutubeTitle;
                titleEl.textContent = lcdYoutubeTitle;
                if(subEl){ subEl.textContent = ''; subEl.style.display = 'none'; }
                // Cambio 175: no hay forma de leer el tiempo real de un
                // iframe de YouTube — mostrar "--:-- / --:--" ahí se veía
                // como un reloj roto. Se deja en blanco en vez de un
                // placeholder que nunca se llena.
                if(timeEl) timeEl.textContent = '';
            } else {
                // Cambio 209: "936 PLAYER" vuelve a ser la identidad
                // central solo cuando no hay nada activo — mientras suena
                // algo, el protagonista es el título, no la marca.
                titleEl.title = '';
                titleEl.textContent = '936 PLAYER';
                if(subEl){ subEl.textContent = queue.length ? queue.length + ' en cola' : 'Selecciona música para comenzar'; subEl.style.display = ''; }
                if(timeEl) timeEl.textContent = '';
            }
        }

        const type = lcdContentType();
        if(statusEl) statusEl.textContent = lcdStatusLabel(type);
        if(lcdEl) lcdEl.classList.toggle('is-idle', !type);

        if(lastActiveSource === 'youtube' && ytPlayer){
            let current = 0, duration = 0;
            try { current = Number(ytPlayer.getCurrentTime?.() || 0); duration = Number(ytPlayer.getDuration?.() || 0); } catch(_) {}
            if(timeEl) timeEl.textContent = duration > 0 ? (fmtTime(current) + ' / ' + fmtTime(duration)) : '';
            recentProgressPct = duration > 0 ? (current / duration) * 100 : null;
            if(progressBar) progressBar.style.width = duration > 0 ? recentProgressPct + '%' : '0%';
            if(playBtn) playBtn.textContent = isYoutubePlaying ? '⏸' : '⏵';
        } else if(lastActiveSource === 'local' && currentPlayingRadioId && radioEl && radioEl.src){
            if(timeEl) timeEl.textContent = radioStatus === 'playing' ? 'EN VIVO' : '';
            if(progressBar) progressBar.style.width = '0%';
            if(playBtn) playBtn.textContent = !radioEl.paused && radioStatus === 'playing' ? '⏸' : '⏵';
        } else {
            if(audioEl && timeEl && audioEl.src) timeEl.textContent = fmtTime(audioEl.currentTime) + ' / ' + fmtTime(audioEl.duration);
            recentProgressPct = (audioEl && audioEl.duration) ? ((audioEl.currentTime/audioEl.duration)*100) : null;
            if(progressBar) progressBar.style.width = recentProgressPct != null ? recentProgressPct + '%' : '0%';
            if(playBtn) playBtn.textContent = (audioEl && audioEl.src && !audioEl.paused) ? '⏸' : '⏵';
        }
        panel.querySelectorAll('.s936recent-card.is-current .s936recent-progress b, .s936recent-continue-card.is-current .s936recent-progress b').forEach((bar) => {
            bar.style.width = recentProgressPct != null ? Math.max(0,Math.min(100,recentProgressPct)) + '%' : '0%';
        });

        // Cambio 209: estados visuales del ecualizador — cargando, error,
        // pausado — sin agregar temporizadores nuevos, solo clases CSS.
        if(lcdEl){
            const activeLoading = lastActiveSource === 'youtube'
                ? youtubeStatus === 'loading'
                : (currentPlayingRadioId ? radioStatus === 'loading' : lcdLoading);
            const activeError = lastActiveSource === 'youtube'
                ? youtubeStatus === 'error'
                : (currentPlayingRadioId ? radioStatus === 'error' : lcdError);
            const activePaused = lastActiveSource === 'youtube'
                ? (youtubeStatus === 'paused' || youtubeStatus === 'ended')
                : (currentPlayingRadioId
                    ? radioStatus === 'paused'
                    : !!(audioEl && audioEl.src && audioEl.paused && !lcdLoading && !lcdError));
            lcdEl.classList.toggle('is-loading', activeLoading);
            lcdEl.classList.toggle('is-error', activeError);
            lcdEl.classList.toggle('is-paused', activePaused);
        }
        if((lastActiveSource === 'local' && (currentPlayingRadioId ? radioStatus === 'error' : lcdError)) || (lastActiveSource === 'youtube' && youtubeStatus === 'error')){
            titleEl.title = '';
            titleEl.textContent = 'NO SE PUDO REPRODUCIR';
            if(subEl){ subEl.textContent = currentPlayingRadioId && radioErrorMessage ? radioErrorMessage : 'Intenta nuevamente'; subEl.style.display = ''; }
        }

        // Cambio 208: anillo de progreso de la "936 Sonic Cover" activa —
        // solo se actualiza la que está sonando (tarjeta/fila activa o el
        // visual grande), nunca las demás carátulas del listado.
        if(audioEl && audioEl.duration){
            const pct = audioEl.currentTime / audioEl.duration;
            panel.querySelectorAll('.s936lib-ytcard.active .s936sc-progressring, .s936lib-list-row.playing .s936sc-progressring, .s936lib-compvisual .s936sc-progressring').forEach((ring) => {
                const c = parseFloat(ring.dataset.circumference || '289');
                ring.style.strokeDashoffset = String(c * (1 - pct));
            });
        }
    }

    // Cambio 209: la barra de progreso ahora es funcional de verdad — clic
    // o arrastre para saltar a una posición. Solo aplica cuando hay un
    // <audio> real con duración conocida (no YouTube — no tocamos ese
    // reproductor, tal como se pidió).
    function seekToPointerEvent(e, progressEl){
        const rect = progressEl.getBoundingClientRect();
        const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        if(lastActiveSource === 'youtube' && ytPlayer){
            try {
                const duration = Number(ytPlayer.getDuration?.() || 0);
                if(duration > 0) ytPlayer.seekTo(pct * duration, true);
            } catch(_) {}
            updateLcd();
            return;
        }
        if(lastActiveSource === 'local' && currentPlayingRadioId) return;
        if(!audioEl || !audioEl.duration) return;
        audioEl.currentTime = pct * audioEl.duration;
        updateLcd();
    }
    function wireProgressSeek(progressEl){
        let dragging = false;
        progressEl.addEventListener('mousedown', (e) => { dragging = true; progressEl.classList.add('is-dragging'); seekToPointerEvent(e, progressEl); });
        document.addEventListener('mousemove', (e) => { if(dragging) seekToPointerEvent(e, progressEl); });
        document.addEventListener('mouseup', () => { dragging = false; progressEl.classList.remove('is-dragging'); });
    }

    function youtubeFilteredList(){
        return store.youtube.filter(x => matchesSearch(x, [x.notes, x.url]) && (!activeGenreFilter || x.genre === activeGenreFilter));
    }
    function youtubeListNav(step){
        const list = youtubeFilteredList();
        if(!list.length) return;
        const idx = list.findIndex(x => x.id === currentYoutubeId);
        const nextIdx = idx === -1 ? 0 : (idx + step + list.length) % list.length;
        selectYoutubeVideo(list[nextIdx]);
    }

    function selectYoutubeVideo(item){
        if(windowState === 'maximized') searchQuery = '';
        const sameVideo = currentYoutubeId === item.id && ytPlayer;
        currentYoutubeId = item.id;
        lcdYoutubeTitle = item.title;
        lastActiveSource = 'youtube';
        youtubeStatus = 'loading';
        isYoutubePlaying = false;
        // Sonido exclusivo: Rockola pausa MP3/composición y Radio.
        if(audioEl && !audioEl.paused) audioEl.pause();
        if(radioEl && !radioEl.paused) radioEl.pause();
        syncVisibleAudioPlaybackState();
        stopEqAnimation();
        stopYoutubeClock();
        if(sameVideo){
            try {
                const state = ytPlayer.getPlayerState?.();
                if(window.YT && state === window.YT.PlayerState.ENDED) ytPlayer.seekTo(0, true);
                ytPlayer.playVideo();
            } catch(_) {}
            render();
            return;
        }
        ytAutoplayNext = true;
        render();
    }

    // ---------------------------------------------------------------
    // YouTube
    // ---------------------------------------------------------------
    function addYoutubeFavorite(url, title, genre, playlists){
        if(!url || !url.trim()) return;
        store.youtube.unshift({ id: uid('y'), title: (title||'').trim() || 'Video de YouTube', url: url.trim(), notes:'', genre:(genre||'').trim(), playlists:(playlists||[]).filter(Boolean), addedAt:Date.now() });
        saveStore();
        render();
    }

    function renameYoutube(id){
        const item = store.youtube.find(x => x.id === id);
        if(!item) return;
        const value = prompt('Nuevo nombre para este video:', item.title);
        if(value === null || !value.trim()) return;
        item.title = value.trim();
        saveStore();
        render();
    }

    async function deleteYoutube(id){
        const item = store.youtube.find(x => x.id === id);
        if(!item) return;
        if(!await s936Confirm('¿Borrar el favorito "' + item.title + '"?')) return;
        store.youtube = store.youtube.filter(x => x.id !== id);
        if(currentYoutubeId === id){
            currentYoutubeId = null;
            lcdYoutubeTitle = null;
            youtubeStatus = 'idle';
            isYoutubePlaying = false;
            stopEqAnimation();
            stopYoutubeClock();
        }
        saveStore();
        render();
    }

    let ytAddPopoverEl = null;
    function closeYoutubeAddPopover(){
        if(ytAddPopoverEl){ ytAddPopoverEl.remove(); ytAddPopoverEl = null; }
        ytFormOpen = false;
    }
    function positionFloatingPopover(pop, anchorBtn){
        const popRect = pop.getBoundingClientRect();
        if(!anchorBtn){
            pop.style.left = ((window.innerWidth - popRect.width) / 2) + 'px';
            pop.style.top = ((window.innerHeight - popRect.height) / 2) + 'px';
            return;
        }
        const rect = anchorBtn.getBoundingClientRect();
        let left = rect.right - popRect.width;
        let top = rect.bottom + 6;
        if(top + popRect.height > window.innerHeight - 8) top = rect.top - popRect.height - 6;
        if(left < 8) left = 8;
        pop.style.left = left + 'px';
        pop.style.top = top + 'px';
    }

    function toggleYoutubeAddPopover(anchorBtn){
        if(ytAddPopoverEl){ closeYoutubeAddPopover(); return; }
        ytFormOpen = true;
        const pop = el('div', 's936lib-ytform s936lib-ytform-floating');
        const urlInput = document.createElement('input');
        urlInput.placeholder = 'Pegar link de YouTube (https://...)';
        const titleInput = document.createElement('input');
        titleInput.placeholder = 'Título (recomendado)';
        // Cambio 186: el campo de "notas" se convierte en género + listas
        // — se elige/crea sobre la marcha, en el mismo paso de agregar.
        const gp = buildGenrePlaylistFields({ genre:'', genreEditable:true, playlists:[], scopeType:'youtube' });
        const addBtn = el('button', 's936lib-actionbtn', '+ Agregar a mi lista');
        addBtn.style.alignSelf = 'flex-start';
        addBtn.onclick = (e) => {
            e.stopPropagation();
            if(!urlInput.value.trim()){ urlInput.focus(); return; }
            addYoutubeFavorite(urlInput.value, titleInput.value, gp.getGenre(), gp.getPlaylists());
            closeYoutubeAddPopover();
        };
        pop.append(urlInput, titleInput, gp.wrap, addBtn);
        pop.addEventListener('click', (e) => e.stopPropagation());
        document.body.appendChild(pop);
        positionFloatingPopover(pop, anchorBtn);
        ytAddPopoverEl = pop;
        urlInput.focus();
    }
    document.addEventListener('click', (e) => {
        if(ytAddPopoverEl && !e.target.closest('.s936lib-ytform-floating') && !e.target.closest('.s936lib-iconbtn[title="Agregar un video a tu lista"]')){
            closeYoutubeAddPopover();
        }
    });

    // Cambio 169: "mini YouTube" — busca DENTRO de tus favoritos guardados
    // manualmente (título/notas), con la estética de un buscador de
    // YouTube. No es búsqueda en vivo de todo YouTube (eso necesitaría la
    // API oficial de Google) — es tu lista curada, sin basura, como
    // pediste. Cambio 175: el buscador se movió a la fila fusionada de
    // transporte (renderToolbar) para liberar una línea de alto.
    // Cambio 176: el embed y la lista viven en dos contenedores separados
    // y persistentes — antes TODO el body se limpiaba y reconstruía en
    // cada tecla del buscador, lo que recargaba el video de YouTube desde
    // cero mientras escribías. Ahora el embed solo se toca si el video
    // seleccionado realmente cambió.
    let lastEmbeddedYoutubeId = undefined;
    function renderYoutubeEmbed(embedSlot, current){
        if((current ? current.id : null) === lastEmbeddedYoutubeId) return;
        lastEmbeddedYoutubeId = current ? current.id : null;
        if(ytPlayer){
            stopYoutubeStateWatch();
            try { ytPlayer.destroy(); } catch(_) {}
            ytPlayer = null;
        }
        embedSlot.innerHTML = '';
        if(!current){ stopYoutubeStateWatch(); lcdYoutubeTitle = null; updateLcd(); return; }
        // Cambio 179: el LCD debe reflejar el video que de verdad está en
        // pantalla — antes solo se actualizaba cuando elegías uno a mano
        // (selectYoutubeVideo); el video mostrado por defecto (el primero
        // de la lista) nunca avisaba al LCD, y se quedaba diciendo "Nada
        // sonando" aunque ya se viera/sonara algo.
        lcdYoutubeTitle = current.title;
        updateLcd();
        const embedUrl = youtubeEmbedUrl(current.url, ytAutoplayNext);
        ytAutoplayNext = false;
        if(!embedUrl){
            embedSlot.appendChild(el('div', 's936lib-ytplaceholder', 'No se pudo reconocer el link como un video de YouTube: ' + current.title));
            return;
        }
        const wrap = el('div', 's936lib-ytembed');
        const iframeId = 's936libYtIframe';
        const iframe = document.createElement('iframe');
        iframe.id = iframeId;
        iframe.src = embedUrl;
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        iframe.allowFullscreen = true;
        wrap.appendChild(iframe);
        embedSlot.appendChild(wrap);
        ensureYoutubeApi(() => {
            if(!document.getElementById(iframeId)) return;
            ytPlayer = new window.YT.Player(iframeId, {
                events: {
                    onReady: (event) => {
                        try { event.target.setVolume(playerVolume); } catch(_) {}
                        startYoutubeStateWatch();
                    },
                    onStateChange: handleYtStateChange,
                    onError: handleYtError
                }
            });
        });
    }

    function renderYoutubeList(listSlot){
        // Cambio 178: los menús de tres puntos viven en <body>, no dentro
        // de la tarjeta — si no se limpian antes de reconstruir la lista,
        // se van acumulando huérfanos en el fondo de la página.
        document.querySelectorAll('.s936lib-menu-floating').forEach((m) => m.remove());
        openMenuEl = null;
        listSlot.innerHTML = '';
        const list = youtubeFilteredList();
        const grid = el('div', 's936lib-ytgrid');
        list.forEach((item) => {
            const card = el('div', 's936lib-ytcard' + (currentYoutubeId === item.id ? ' active' : ''));
            const thumbUrl = youtubeThumbUrl(item.url);
            const thumb = el('div', 's936lib-ytthumb');
            if(thumbUrl) thumb.style.backgroundImage = `url('${thumbUrl}')`;
            else thumb.appendChild(el('div', 'ph', 'Sin miniatura'));
            thumb.appendChild(el('div', 'playicon', '▶'));
            const cardBody = el('div', 's936lib-ytcardbody');
            cardBody.appendChild(el('div', 's936lib-ytcardtitle', item.title));
            cardBody.appendChild(el('div', 's936lib-ytcardnotes', item.notes || ('Agregado a tu lista · ' + fmtDate(item.addedAt))));
            const actions = el('div', 's936lib-ytcardactions');
            actions.append(genreTag('youtube', item));
            const kebab = buildKebabMenu([
                { icon:'▶', label:'Reproducir aquí', onClick: () => selectYoutubeVideo(item) },
                { icon:'↗', label:'Abrir en YouTube', onClick: () => window.open(item.url, '_blank', 'noopener') },
                { icon:'⧉', label:'Copiar link', onClick: () => { navigator.clipboard?.writeText(item.url); } },
                { icon:'✎', label:'Editar nombre', onClick: () => renameYoutube(item.id) },
                { icon:'🏷', label:'Editar listas', onClick: () => openEditPlaylistsOnlyPopover('youtube', item) },
                { icon:'✕', label:'Borrar de mi lista', danger:true, onClick: () => deleteYoutube(item.id) }
            ]);
            actions.appendChild(kebab);
            cardBody.appendChild(actions);
            card.append(thumb, cardBody);
            card.onclick = () => selectYoutubeVideo(item);
            grid.appendChild(card);
        });
        listSlot.appendChild(grid);

        if(!list.length){
            listSlot.appendChild(el('div', 's936lib-empty', store.youtube.length ? 'Sin resultados en tu lista.' : 'Todavía no tienes favoritos de YouTube guardados — pega un link abajo para empezar tu mini lista.'));
        }
    }

    // Cambio 214: el arreglo anterior (mover el embed a un contenedor
    // oculto) SÍ cortaba el sonido — reubicar un iframe entre distintos
    // padres en el DOM hace que el navegador lo trate como si se
    // recargara. Ahora el embed se inserta en el cuerpo UNA sola vez y ya
    // nunca se mueve de ahí — solo se oculta con visibility (nunca
    // display:none, que también puede suspender el iframe), quedándose
    // exactamente en el mismo lugar del árbol del DOM para siempre.
    let ytEmbedSlotEl = null;

    function renderYoutube(body){
        if(!ytEmbedSlotEl){
            ytEmbedSlotEl = el('div', 's936lib-mini-keep');
            ytEmbedSlotEl.id = 's936lib-yt-embed-slot';
        }
        if(ytEmbedSlotEl.parentNode !== body) body.insertBefore(ytEmbedSlotEl, body.firstChild || null);
        // Al volver desde Audio/Composiciones/Recientes, retirar el DOM de
        // esa pestaña. Antes quedaba debajo de Rockola y parecía que sus
        // MP3 pertenecían a la lista de YouTube. El iframe nunca se toca.
        Array.from(body.children).forEach((child) => {
            if(child !== ytEmbedSlotEl && child.id !== 's936lib-yt-list-slot') child.remove();
        });
        ytEmbedSlotEl.classList.remove('s936-yt-hidden');
        let listSlot = body.querySelector('#s936lib-yt-list-slot');
        if(!listSlot){
            listSlot = el('div', ''); listSlot.id = 's936lib-yt-list-slot';
            body.appendChild(listSlot);
        }
        const current = currentYoutubeId ? (store.youtube.find(x => x.id === currentYoutubeId) || null) : null;
        renderYoutubeEmbed(ytEmbedSlotEl, current);
        ytEmbedSlotEl.classList.toggle('s936-media-collapsed', !shouldShowMediaSurface('youtube'));
        renderYoutubeList(listSlot);
    }

    // ---------------------------------------------------------------
    // Géneros
    // ---------------------------------------------------------------
    const TYPE_ICON = { compositions:'🎼', audios:'🎧', youtube:'📺', radio:'📻' };
    const TYPE_LABEL = { compositions:'Composición', audios:'Audio', youtube:'YouTube', radio:'Radio' };

    // Cambio 227: el key interno sigue siendo 'genres' para no romper
    // compatibilidad, pero la interfaz ya es Escenario 936: portafolio local
    // publicable y base visual para comunidad, cuentas y nube futuras.
    function stagePosts(){
        return Array.isArray(store.stagePosts) ? store.stagePosts : (store.stagePosts = []);
    }
    function stageSource(post){
        const list = post?.sourceType === 'compositions' ? store.compositions : store.audios;
        return list?.find(x => x.id === post?.sourceId) || null;
    }
    function stageSourceLabel(post){ return post?.sourceType === 'compositions' ? 'Composición original' : 'Audio original'; }
    function stageVisibilityLabel(value){
        return value === 'community' ? 'Comunidad' : value === 'link' ? 'Solo con enlace' : 'Privado';
    }

    function saveStageFilters(){
        try { localStorage.setItem(STAGE_FILTERS_KEY, JSON.stringify(stageFilters)); } catch(_) {}
    }
    function stageActiveFilterCount(){
        return ['genre','source','visibility'].reduce((n,key)=>n+(stageFilters[key] && stageFilters[key] !== 'all' ? 1 : 0),0)
            + (stageFilters.collab ? 1 : 0) + (stageFilters.sort !== 'recent' ? 1 : 0);
    }
    function stageGenres(){
        return Array.from(new Set(stagePosts().map(p=>String(p.genre||'').trim()).filter(Boolean)))
            .sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base'}));
    }
    function closeStageFilterPopover(){ document.querySelector('.s936stage-filter-layer')?.remove(); }
    function openStageFilterPopover(anchor){
        closeStageFilterPopover();
        const draft = { ...stageFilters };
        const layer = el('div','s936stage-filter-layer');
        const pop = el('div','s936stage-filter-popover');
        const rect = anchor.getBoundingClientRect();
        const width = Math.min(330, window.innerWidth - 24);
        pop.style.top = Math.min(rect.bottom + 8, window.innerHeight - 410) + 'px';
        pop.style.left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12)) + 'px';
        pop.append(el('div','s936stage-filter-title','Filtrar Escenario'),el('div','s936stage-filter-sub','Encuentra obras por género, origen, visibilidad o apertura a colaboración.'));
        const grid = el('div','s936stage-filter-grid');
        function selectField(label, options, value, onChange, wide){
            const wrap=el('div','s936stage-filter-field'+(wide?' wide':''));
            const lab=el('label','',label); const select=document.createElement('select');
            options.forEach(([v,t])=>{const op=document.createElement('option');op.value=v;op.textContent=t;select.appendChild(op);});
            select.value=value; select.onchange=()=>onChange(select.value); wrap.append(lab,select); return wrap;
        }
        grid.append(
            selectField('Género',[['all','Todos los géneros'],...stageGenres().map(g=>[g,g])],draft.genre,v=>draft.genre=v),
            selectField('Origen',[['all','Todo'],['compositions','Composiciones'],['audios','Audio MP3']],draft.source,v=>draft.source=v),
            selectField('Visibilidad',[['all','Todas'],['private','Privadas'],['link','Solo con enlace'],['community','Comunidad']],draft.visibility,v=>draft.visibility=v),
            selectField('Orden',[['recent','Más recientes'],['applause','Más aplaudidas'],['title','Título A–Z']],draft.sort,v=>draft.sort=v)
        );
        const collabWrap=el('div','s936stage-filter-field wide');
        const collabLabel=el('label','s936stage-filter-check'); const collab=document.createElement('input'); collab.type='checkbox'; collab.checked=!!draft.collab;
        collab.onchange=()=>draft.collab=collab.checked; collabLabel.append(collab,document.createTextNode(' Mostrar únicamente obras abiertas a colaboración'));
        collabWrap.appendChild(collabLabel); grid.appendChild(collabWrap); pop.appendChild(grid);
        const actions=el('div','s936stage-filter-actions');
        const clear=el('button','s936stage-filter-clear','Restablecer');
        clear.onclick=()=>{ stageFilters={genre:'all',source:'all',visibility:'all',collab:false,sort:'recent'}; saveStageFilters(); closeStageFilterPopover(); render(); };
        const apply=el('button','s936stage-filter-apply','Aplicar filtros');
        apply.onclick=()=>{ stageFilters=draft; saveStageFilters(); closeStageFilterPopover(); render(); };
        actions.append(clear,apply); pop.appendChild(actions); layer.appendChild(pop); document.body.appendChild(layer);
        layer.onclick=e=>{if(e.target===layer)closeStageFilterPopover();};
        const onKey=e=>{if(e.key==='Escape'){closeStageFilterPopover();document.removeEventListener('keydown',onKey);}};
        document.addEventListener('keydown',onKey,{once:true});
    }
    function stopStageSpotlightTimer(){
        if(stageSpotlightTimer){ clearInterval(stageSpotlightTimer); stageSpotlightTimer=null; }
        document.querySelector('.s936stage-spotlight')?.classList.remove('is-running');
    }
    function stageSetSpotlightIndex(index, count, restart){
        if(!count) return;
        stageSpotlightIndex=((index%count)+count)%count;
        const hero=document.querySelector(`#${PANEL_ID} .s936stage-spotlight`);
        if(!hero) return;
        hero.querySelectorAll('.s936stage-slide').forEach((node,i)=>node.classList.toggle('active',i===stageSpotlightIndex));
        hero.querySelectorAll('.s936stage-spotlight-dot').forEach((node,i)=>node.classList.toggle('active',i===stageSpotlightIndex));
        hero.dataset.tone=hero.querySelector(`.s936stage-slide[data-index="${stageSpotlightIndex}"]`)?.dataset.tone || 'studio';
        const progress=hero.querySelector('.s936stage-spotlight-progress i');
        if(progress){ progress.style.animation='none'; void progress.offsetWidth; progress.style.animation=''; }
        if(restart) startStageSpotlightTimer(count);
    }
    function startStageSpotlightTimer(count){
        stopStageSpotlightTimer();
        if(count<=1 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        const hero=document.querySelector(`#${PANEL_ID} .s936stage-spotlight`);
        if(!hero || activeTab!=='genres') return;
        hero.classList.add('is-running');
        stageSpotlightTimer=setInterval(()=>stageSetSpotlightIndex(stageSpotlightIndex+1,count,false),6500);
    }
    function stageSpotlightSlides(all){
        const applause=all.reduce((n,p)=>n+Number(p.applause||0),0);
        const saved=all.filter(p=>p.saved).length;
        const collabs=all.filter(p=>p.allowCollab);
        const featured=all.slice().sort((a,b)=>Number(b.applause||0)-Number(a.applause||0) || Number(b.updatedAt||b.publishedAt||0)-Number(a.updatedAt||a.publishedAt||0))[0] || null;
        const slides=[
            {
                kicker:'PRESENTA TU OBRA', tone:'studio',
                title:'Tu música merece un lugar para ser presentada.',
                desc:'Transforma una composición terminada en una presentación con historia, créditos, carátula, audio o video y control de visibilidad.',
                cta:'Ver composiciones', run:()=>{activeTab='compositions';searchQuery='';render();}
            },
            {
                kicker:'TU ESCENARIO EN MOVIMIENTO', tone:'community',
                title:all.length ? `${all.length} ${all.length===1?'obra publicada':'obras publicadas'} en tu portafolio.` : 'Tu primer escenario ya está listo para recibir música.',
                desc:all.length ? `${applause} aplausos y ${saved} obras guardadas resumen la actividad que has construido hasta ahora.` : 'Publica cuando la obra esté lista; la composición original siempre permanece intacta en tu biblioteca.',
                cta:all.length?'Explorar portafolio':'Preparar una obra', run:()=>{ if(all.length){stageViewMode='portfolio';localStorage.setItem(STAGE_VIEW_KEY,'portfolio');renderBodyOnly();}else openStagePublishModal(); }
            },
            {
                kicker:'COLABORACIÓN 936', tone:'collab',
                title:collabs.length ? `${collabs.length} ${collabs.length===1?'obra está abierta':'obras están abiertas'} a colaboración.` : 'La próxima colaboración puede comenzar con una de tus canciones.',
                desc:collabs.length ? 'Reúne voces, instrumentistas, arreglistas y productores alrededor de una obra con intención y créditos claros.' : 'Marca una publicación como abierta a colaboración para dejar preparada esta futura capa comunitaria.',
                cta:collabs.length?'Ver colaboraciones':'Preparar publicación', run:()=>{ if(collabs.length){stageViewMode='collab';localStorage.setItem(STAGE_VIEW_KEY,'collab');renderBodyOnly();}else openStagePublishModal(); }
            }
        ];
        if(featured){
            slides.push({
                kicker:'EN EL FOCO', tone:'featured',
                title:`“${featured.title}”`,
                desc:`${featured.author||'Studio 936'}${featured.genre?' · '+featured.genre:''}. Una obra destacada de tu escenario, lista para escuchar${featured.videoUrl?' o ver en video':''}.`,
                cta:featured.videoUrl?'Abrir presentación':'Escuchar ahora', run:()=>featured.videoUrl?stageOpenVideo(featured):stagePlayPost(featured)
            });
        } else {
            slides.push({
                kicker:'DEL ESTUDIO AL ESCENARIO', tone:'featured',
                title:'Compón, arregla, presenta y conserva la historia de cada versión.',
                desc:'Escenario 936 conecta el trabajo creativo del estudio con una presentación pública limpia, sin convertir tu biblioteca en una red social compleja.',
                cta:'Ver composiciones', run:()=>{activeTab='compositions';searchQuery='';render();}
            });
        }
        return slides;
    }
    function stagePostIsPlaying(post){
        if(post.sourceType === 'compositions') return currentPlayingComp === post.sourceId && !!audioEl?.src && !audioEl.paused;
        return isLocalAudioActuallyPlaying(post.sourceId);
    }
    function stagePostIsCurrent(post){
        if(post.sourceType === 'compositions') return lastActiveSource === 'local' && currentPlayingComp === post.sourceId && !!audioEl?.src;
        return lastActiveSource === 'local' && !currentPlayingComp && currentPlayingId === post.sourceId && !!audioEl?.src;
    }
    function stagePostCoverUrl(post){
        if(post.cover) return post.cover;
        const ytThumb = post.videoUrl ? youtubeThumbUrl(post.videoUrl) : null;
        if(ytThumb) return ytThumb;
        const source = stageSource(post);
        if(post.sourceType === 'compositions' && source) return compositionCoverUrl(source);
        if(post.sourceType === 'audios' && source){
            const linked = audioLinkedComposition(source.id);
            return linked ? compositionCoverUrl(linked) : null;
        }
        return null;
    }
    function stageBuildMedia(post, className){
        const media = el('div', className || 's936stage-media');
        const cover = stagePostCoverUrl(post);
        if(cover){
            const img = new Image();
            img.alt = post.title || 'Publicación de Escenario';
            img.src = cover;
            img.onerror = () => {
                img.remove();
                if(!media.querySelector('.s936sc-wrap')) media.appendChild(buildSonicCover(post,'stage','',stagePostIsPlaying(post)));
            };
            media.appendChild(img);
        } else {
            media.appendChild(buildSonicCover(post,'stage','',stagePostIsPlaying(post)));
        }
        return media;
    }
    function stagePlayPost(post){
        const source = stageSource(post);
        if(!source){ s936Alert('La obra original ya no está disponible en tu biblioteca. Puedes editar o retirar esta publicación.'); return; }
        if(post.sourceType === 'compositions') previewComposition(source.id);
        else toggleAudioFromLibrary(source.id);
    }
    function stageOpenVideo(post){
        if(!post.videoUrl) return;
        const w = window.open(post.videoUrl, '_blank', 'noopener,noreferrer');
        if(w) w.opener = null;
    }
    function stageToggleApplause(post){
        post.applauded = !post.applauded;
        post.applause = Math.max(0, Number(post.applause || 0) + (post.applauded ? 1 : -1));
        saveStore(); renderBodyOnly();
    }
    function stageToggleSaved(post){ post.saved = !post.saved; saveStore(); renderBodyOnly(); }
    async function stageShare(post){
        const text = `${post.title} — ${post.author || 'Studio 936'}\nObra presentada en Escenario 936.`;
        try {
            if(navigator.share){ await navigator.share({ title:post.title, text, url:location.href }); return; }
            await navigator.clipboard.writeText(text + '\n' + location.href);
            await s936Alert('Información de la obra copiada. Cuando Escenario tenga publicación en nube, este botón compartirá el enlace público directo.');
        } catch(_) {}
    }
    async function stageDeletePost(post){
        if(!await s936Confirm(`¿Retirar “${post.title}” de Escenario? La composición o el audio original no se borrarán.`)) return;
        store.stagePosts = stagePosts().filter(x => x.id !== post.id);
        saveStore(); renderBodyOnly();
    }
    function stageSourceOptions(){
        const out = [];
        store.compositions.forEach(item => out.push({ value:`compositions:${item.id}`, type:'compositions', item, label:`Composición · ${item.title}` }));
        store.audios.forEach(item => out.push({ value:`audios:${item.id}`, type:'audios', item, label:`Audio · ${displayAudioTitle(item.title || item.fileName)}` }));
        return out;
    }
    function stageSourceDefaults(type,item){
        if(!item) return { title:'', author:'', genre:'' };
        if(type === 'compositions') return { title:item.title || '', author:item.author || '', genre:genreLabel(item.genre) || item.genre || '' };
        const linked = audioLinkedComposition(item.id);
        return { title:displayAudioTitle(item.title || item.fileName || ''), author:item.author || linked?.author || '', genre:item.genre || linked?.genre || '' };
    }
    function openStagePublishModal(preType, preId, editPost){
        const options = stageSourceOptions();
        if(!options.length){ s936Alert('Primero guarda una composición o importa un audio. Después podrás prepararlo para Escenario.'); return; }
        document.querySelector('.s936stage-modal-overlay')?.remove();
        const editing = !!editPost;
        const selectedValue = editPost ? `${editPost.sourceType}:${editPost.sourceId}` : (preType && preId ? `${preType}:${preId}` : options[0].value);
        let selectedCoverData = editPost?.cover || null;

        const overlay = el('div','s936stage-modal-overlay');
        const modal = el('div','s936stage-modal');
        const head = el('div','s936stage-modal-head');
        const headCopy = el('div','');
        headCopy.append(el('div','s936stage-modal-kicker','ESCENARIO 936'),el('div','s936stage-modal-title',editing ? 'Editar presentación' : 'Preparar una obra para publicar'));
        const closeBtn = el('button','s936stage-modal-close','✕');
        const closeModal = () => overlay.remove();
        closeBtn.onclick = closeModal;
        head.append(headCopy,closeBtn);
        const body = el('div','s936stage-modal-body');
        const form = el('div','s936stage-form');
        const preview = el('div','s936stage-preview');
        const previewBox = el('div','s936stage-previewbox');
        preview.append(previewBox,el('div','s936stage-previewnote','La publicación conserva la obra original en tu biblioteca. En esta primera etapa los datos viven localmente en este navegador; después se conectarán a perfiles y nube.'));

        function field(label,control){ const wrap=el('div','s936stage-field'); wrap.append(el('label','',label),control); return wrap; }
        const sourceSelect = document.createElement('select');
        options.forEach(o => { const op=document.createElement('option'); op.value=o.value; op.textContent=o.label; sourceSelect.appendChild(op); });
        sourceSelect.value = options.some(o=>o.value===selectedValue) ? selectedValue : options[0].value;
        const titleInput=document.createElement('input');
        const authorInput=document.createElement('input');
        const descInput=document.createElement('textarea'); descInput.placeholder='Cuenta brevemente qué representa esta obra, en qué momento nació o qué quieres que escuche la comunidad.';
        const genreInput=document.createElement('input'); genreInput.placeholder='Funk, rock, fusión, acústico…';
        const videoInput=document.createElement('input'); videoInput.placeholder='Enlace opcional de YouTube o video público';
        const visibility=document.createElement('select');
        [['private','Privado'],['link','Solo con enlace'],['community','Comunidad Studio 936']].forEach(([v,l])=>{ const op=document.createElement('option');op.value=v;op.textContent=l;visibility.appendChild(op); });
        const coverInput=document.createElement('input'); coverInput.type='file'; coverInput.accept='image/*';
        const collab=document.createElement('input'); collab.type='checkbox';
        const download=document.createElement('input'); download.type='checkbox';
        const rights=document.createElement('input'); rights.type='checkbox';
        const checks=el('div','s936stage-checks');
        const checkRow=(input,text)=>{ const row=el('label','s936stage-check');row.append(input,document.createTextNode(text));return row; };
        checks.append(checkRow(collab,'Abierto a colaboración: otros músicos podrán saber que aceptas propuestas.'),checkRow(download,'Permitir descarga cuando exista publicación en nube.'),checkRow(rights,'Declaro que soy propietario de esta obra o que tengo autorización para publicarla y acreditar a sus participantes.'));

        function selectedOption(){ return options.find(o=>o.value===sourceSelect.value) || options[0]; }
        function updatePreview(){
            previewBox.innerHTML='';
            const o=selectedOption();
            const temp={ id:editPost?.id || o.item.id, title:titleInput.value || o.item.title, sourceType:o.type, sourceId:o.item.id, cover:selectedCoverData, videoUrl:videoInput.value.trim() };
            previewBox.appendChild(stageBuildMedia(temp,'s936stage-media'));
        }
        function applyDefaults(force){
            const o=selectedOption(); const d=stageSourceDefaults(o.type,o.item);
            if(force || !titleInput.value) titleInput.value=d.title;
            if(force || !authorInput.value) authorInput.value=d.author;
            if(force || !genreInput.value) genreInput.value=d.genre;
            updatePreview();
        }
        if(editPost){
            titleInput.value=editPost.title || '';
            authorInput.value=editPost.author || '';
            descInput.value=editPost.description || '';
            genreInput.value=editPost.genre || '';
            videoInput.value=editPost.videoUrl || '';
            visibility.value=editPost.visibility || 'private';
            collab.checked=!!editPost.allowCollab;
            download.checked=!!editPost.allowDownload;
            rights.checked=!!editPost.rightsDeclared;
        } else { visibility.value='private'; }
        sourceSelect.onchange=()=>applyDefaults(true);
        titleInput.oninput=updatePreview; videoInput.oninput=updatePreview;
        coverInput.onchange=()=>{
            const file=coverInput.files?.[0]; if(!file) return;
            resizeImageToDataUrl(file,720,(data)=>{ selectedCoverData=data; updatePreview(); });
        };
        applyDefaults(!editing);

        form.append(field('Obra original',sourceSelect),field('Título de publicación',titleInput),field('Artista / compositor',authorInput),field('Historia breve',descInput),field('Género o estilo',genreInput),field('Video opcional',videoInput),field('Visibilidad',visibility),field('Carátula opcional',coverInput),checks);
        const actions=el('div','s936stage-modal-actions');
        const cancel=el('button','s936stage-secondary','Cancelar'); cancel.onclick=closeModal;
        const publish=el('button','s936stage-primary',editing ? 'Guardar cambios' : 'Publicar en Escenario');
        publish.onclick=async()=>{
            const o=selectedOption();
            if(!titleInput.value.trim()){ await s936Alert('Escribe un título para la publicación.'); return; }
            if(!rights.checked){ await s936Alert('Para publicar debes confirmar la declaración de derechos y autorizaciones.'); return; }
            const now=Date.now();
            const target=editPost || { id:uid('st'), publishedAt:now, applause:0, applauded:false, saved:false };
            Object.assign(target,{ sourceType:o.type, sourceId:o.item.id, title:titleInput.value.trim(), author:authorInput.value.trim(), description:descInput.value.trim(), genre:genreInput.value.trim(), videoUrl:videoInput.value.trim(), visibility:visibility.value, cover:selectedCoverData, allowCollab:collab.checked, allowDownload:download.checked, rightsDeclared:true, updatedAt:now });
            if(!editing) stagePosts().unshift(target);
            saveStore(); closeModal(); activeTab='genres'; stageViewMode='portfolio'; localStorage.setItem(STAGE_VIEW_KEY,stageViewMode); render();
        };
        actions.append(cancel,publish); form.appendChild(actions);
        body.append(form,preview); modal.append(head,body); overlay.appendChild(modal); document.body.appendChild(overlay);
        overlay.onclick=e=>{ if(e.target===overlay) closeModal(); };
    }
    function stageFilteredPosts(){
        let posts=stagePosts().filter(post=>matchesSearch(post,[post.description,post.author,post.genre,stageVisibilityLabel(post.visibility)]));
        if(stageViewMode==='private') posts=posts.filter(post=>post.visibility==='private');
        if(stageViewMode==='saved') posts=posts.filter(post=>post.saved);
        if(stageViewMode==='collab') posts=posts.filter(post=>post.allowCollab);
        if(stageFilters.genre!=='all') posts=posts.filter(post=>String(post.genre||'').toLocaleLowerCase()===String(stageFilters.genre).toLocaleLowerCase());
        if(stageFilters.source!=='all') posts=posts.filter(post=>post.sourceType===stageFilters.source);
        if(stageFilters.visibility!=='all') posts=posts.filter(post=>post.visibility===stageFilters.visibility);
        if(stageFilters.collab) posts=posts.filter(post=>post.allowCollab);
        if(stageFilters.sort==='applause') return posts.sort((a,b)=>Number(b.applause||0)-Number(a.applause||0) || Number(b.updatedAt||b.publishedAt||0)-Number(a.updatedAt||a.publishedAt||0));
        if(stageFilters.sort==='title') return posts.sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),undefined,{sensitivity:'base'}));
        return posts.sort((a,b)=>Number(b.updatedAt||b.publishedAt||0)-Number(a.updatedAt||a.publishedAt||0));
    }
    function stageBuildCard(post){
        const current=stagePostIsCurrent(post), playing=stagePostIsPlaying(post);
        const card=el('article','s936stage-card'+(playing?' is-playing':''));
        const media=stageBuildMedia(post,'s936stage-media');
        const badges=el('div','s936stage-badges');
        badges.append(el('span','s936stage-badge',stageSourceLabel(post)),el('span','s936stage-badge visibility',stageVisibilityLabel(post.visibility)));
        if(post.videoUrl) badges.appendChild(el('span','s936stage-badge','VIDEO'));
        if(post.allowCollab) badges.appendChild(el('span','s936stage-badge collab','COLABORACIÓN'));
        const play=el('button','s936stage-play',playing?'Ⅱ':'▶'); play.title=playing?'Pausar':'Escuchar'; play.onclick=e=>{e.stopPropagation();stagePlayPost(post);};
        media.append(badges,play);
        const content=el('div','s936stage-body');
        const titleLine=el('div','s936stage-titleline'); titleLine.appendChild(el('div','s936stage-cardtitle',post.title));
        content.append(titleLine,el('div','s936stage-author',post.author||'Artista sin definir'),el('div','s936stage-desc',post.description||'Una obra creada y presentada desde Studio 936.'));
        const meta=el('div','s936stage-meta');
        if(post.genre) meta.appendChild(el('span','genre',post.genre));
        meta.appendChild(el('span','',fmtDate(post.publishedAt||post.updatedAt)));
        if(post.allowCollab) meta.appendChild(el('span','','· Abierta a colaboración'));
        content.appendChild(meta);
        const actions=el('div','s936stage-actions');
        const listen=el('button','s936stage-action primary',playing?'Ⅱ Pausar':'▶ Escuchar'); listen.onclick=e=>{e.stopPropagation();stagePlayPost(post);};
        const clap=el('button','s936stage-action'+(post.applauded?' active':''),`👏 ${Number(post.applause||0)}`); clap.title='Aplaudir'; clap.onclick=e=>{e.stopPropagation();stageToggleApplause(post);};
        const save=el('button','s936stage-action'+(post.saved?' active':''),post.saved?'◆':'♡'); save.title=post.saved?'Guardada':'Guardar'; save.onclick=e=>{e.stopPropagation();stageToggleSaved(post);};
        const share=el('button','s936stage-action','↗'); share.title='Compartir'; share.onclick=e=>{e.stopPropagation();stageShare(post);};
        const menu=buildKebabMenu([
            {icon:'✎',label:'Editar presentación',onClick:()=>openStagePublishModal(null,null,post)},
            ...(post.videoUrl?[{icon:'▶',label:'Abrir video',onClick:()=>stageOpenVideo(post)}]:[]),
            {icon:'⏏',label:'Abrir obra original',onClick:()=>{ activeTab=post.sourceType; render(); }},
            {icon:'✕',label:'Retirar de Escenario',danger:true,onClick:()=>stageDeletePost(post)}
        ]);
        menu.classList.add('s936stage-kebab');
        actions.append(listen,clap,save,share,menu); content.appendChild(actions); card.append(media,content);
        card.dataset.stageId=post.id; card.classList.toggle('is-current',current);
        return card;
    }
    function renderGenres(body){
        const posts=stageFilteredPosts();
        const all=stagePosts();
        const shell=el('div','s936stage-shell');

        // Spotlight editorial: comunica, inspira y dirige acciones sin
        // duplicar el botón principal “Publicar obra” de la barra superior.
        const slides=stageSpotlightSlides(all);
        stageSpotlightIndex=Math.min(stageSpotlightIndex,Math.max(0,slides.length-1));
        const hero=el('section','s936stage-hero s936stage-spotlight');
        const spotlightGrid=el('div','s936stage-spotlight-grid');
        const main=el('div','s936stage-spotlight-main');
        main.appendChild(el('div','s936stage-live-label','ESCENARIO 936 · SPOTLIGHT'));
        const slidesWrap=el('div','s936stage-slides');
        slides.forEach((slide,index)=>{
            const node=el('article','s936stage-slide'+(index===stageSpotlightIndex?' active':''));
            node.dataset.index=String(index); node.dataset.tone=slide.tone||'studio';
            node.append(el('div','s936stage-slide-kicker',slide.kicker),el('div','s936stage-slide-title',slide.title),el('div','s936stage-slide-desc',slide.desc));
            if(slide.cta){ const cta=el('button','s936stage-slide-action',slide.cta+'  →'); cta.onclick=slide.run; node.appendChild(cta); }
            slidesWrap.appendChild(node);
        });
        main.appendChild(slidesWrap);
        const nav=el('div','s936stage-spotlight-nav');
        const prev=el('button','s936stage-spotlight-arrow','‹'); prev.title='Mensaje anterior'; prev.onclick=()=>stageSetSpotlightIndex(stageSpotlightIndex-1,slides.length,true);
        const dots=el('div','s936stage-spotlight-dots');
        slides.forEach((_,index)=>{ const dot=el('button','s936stage-spotlight-dot'+(index===stageSpotlightIndex?' active':'')); dot.title=`Ver mensaje ${index+1}`; dot.onclick=()=>stageSetSpotlightIndex(index,slides.length,true); dots.appendChild(dot); });
        const next=el('button','s936stage-spotlight-arrow','›'); next.title='Mensaje siguiente'; next.onclick=()=>stageSetSpotlightIndex(stageSpotlightIndex+1,slides.length,true);
        nav.append(prev,dots,next); main.appendChild(nav);
        const progress=el('div','s936stage-spotlight-progress'); progress.appendChild(el('i')); main.appendChild(progress);

        hero.dataset.tone=slides[stageSpotlightIndex]?.tone || 'studio';
        spotlightGrid.append(main); hero.appendChild(spotlightGrid); shell.appendChild(hero);

        // KPIs tipo BI: una sola línea compacta y accionable, fuera del
        // banner para que no compita con el mensaje editorial.
        const applauseTotal=all.reduce((n,p)=>n+Number(p.applause||0),0);
        const savedTotal=all.filter(p=>p.saved).length;
        const collabTotal=all.filter(p=>p.allowCollab).length;
        const kpiStrip=el('div','s936stage-kpi-strip');
        const kpiDefs=[
            {icon:'▣',value:all.length,label:'Publicaciones',active:stageViewMode==='portfolio',run:()=>{stageViewMode='portfolio';stageFilters.sort='recent';localStorage.setItem(STAGE_VIEW_KEY,'portfolio');saveStageFilters();renderBodyOnly();}},
            {icon:'👏',value:applauseTotal,label:'Aplausos',active:stageFilters.sort==='applause',run:()=>{stageViewMode='portfolio';stageFilters.sort='applause';localStorage.setItem(STAGE_VIEW_KEY,'portfolio');saveStageFilters();renderBodyOnly();}},
            {icon:'♡',value:savedTotal,label:'Guardadas',active:stageViewMode==='saved',run:()=>{stageViewMode='saved';localStorage.setItem(STAGE_VIEW_KEY,'saved');renderBodyOnly();}},
            {icon:'◇',value:collabTotal,label:'Colaboraciones',active:stageViewMode==='collab',run:()=>{stageViewMode='collab';localStorage.setItem(STAGE_VIEW_KEY,'collab');renderBodyOnly();}}
        ];
        kpiDefs.forEach(def=>{
            const btn=el('button','s936stage-kpi'+(def.active?' active':''));
            btn.title=`Ver ${def.label.toLocaleLowerCase()}`;
            btn.append(el('i','s936stage-kpi-icon',def.icon),el('strong','',String(def.value)),el('span','',def.label));
            btn.onclick=def.run; kpiStrip.appendChild(btn);
        });
        shell.appendChild(kpiStrip);
        hero.onmouseenter=stopStageSpotlightTimer;
        hero.onmouseleave=()=>startStageSpotlightTimer(slides.length);
        hero.onfocusin=stopStageSpotlightTimer;
        hero.onfocusout=()=>startStageSpotlightTimer(slides.length);

        const bar=el('div','s936stage-bar');
        const tabs=el('div','s936stage-tabs');
        const tabDefs=[
            ['portfolio','Mi escenario',all.length],
            ['private','Privadas',all.filter(p=>p.visibility==='private').length],
            ['saved','Guardadas',all.filter(p=>p.saved).length],
            ['collab','Colaboraciones',all.filter(p=>p.allowCollab).length]
        ];
        tabDefs.forEach(([key,label,count])=>{ const btn=el('button','s936stage-tab'+(stageViewMode===key?' active':''),`${label} · ${count}`); btn.onclick=()=>{stageViewMode=key;localStorage.setItem(STAGE_VIEW_KEY,key);renderBodyOnly();}; tabs.appendChild(btn); });
        const right=el('div','s936stage-bar-right');
        const summary=el('div','s936stage-filter-summary');
        if(stageFilters.genre!=='all') summary.appendChild(el('span','s936stage-filter-pill',stageFilters.genre));
        if(stageFilters.source!=='all') summary.appendChild(el('span','s936stage-filter-pill',stageFilters.source==='compositions'?'Composiciones':'Audio MP3'));
        if(stageFilters.visibility!=='all') summary.appendChild(el('span','s936stage-filter-pill',stageVisibilityLabel(stageFilters.visibility)));
        if(stageFilters.collab) summary.appendChild(el('span','s936stage-filter-pill','Solo colaboración'));
        if(stageFilters.sort!=='recent') summary.appendChild(el('span','s936stage-filter-pill',stageFilters.sort==='applause'?'Más aplaudidas':'Título A–Z'));
        right.append(summary,el('div','s936stage-resultcount',`${posts.length} ${posts.length===1?'obra visible':'obras visibles'}`));
        bar.append(tabs,right); shell.appendChild(bar);

        if(posts.length){ const grid=el('div','s936stage-grid');posts.forEach(post=>grid.appendChild(stageBuildCard(post)));shell.appendChild(grid); }
        else {
            const empty=el('div','s936stage-empty');
            const title=all.length ? 'No hay obras con estos filtros' : 'Tu escenario está listo';
            const desc=all.length ? 'Cambia la vista o restablece los filtros para volver a encontrar tus publicaciones.' : 'Publica una composición o un audio terminado. Podrás presentarlo con portada, historia, créditos, video y visibilidad, sin alterar el archivo original.';
            empty.append(el('div','s936stage-emptyicon','✦'),el('div','s936stage-emptytitle',title),el('div','s936stage-emptydesc',desc));
            const cta=el('button','s936stage-primary',all.length?'Restablecer filtros':'Preparar primera publicación');
            cta.onclick=()=>{ if(all.length){stageFilters={genre:'all',source:'all',visibility:'all',collab:false,sort:'recent'};stageViewMode='portfolio';saveStageFilters();localStorage.setItem(STAGE_VIEW_KEY,'portfolio');render();}else openStagePublishModal(); };
            empty.appendChild(cta); shell.appendChild(empty);
        }
        const community=el('div','s936stage-community');
        community.append(el('div','s936stage-communityicon','◎'));
        const communityCopy=el('div',''); communityCopy.append(el('div','s936stage-communitytitle','Comunidad Studio 936'),el('div','s936stage-communitydesc','Esta interfaz ya está preparada para perfiles de artistas, descubrimiento, aplausos públicos, colaboración y enlaces reales cuando se conecten cuentas y almacenamiento en nube.'));
        community.append(communityCopy,el('div','s936stage-soon','PRÓXIMA ETAPA')); shell.appendChild(community);
        body.appendChild(shell);
        requestAnimationFrame(()=>startStageSpotlightTimer(slides.length));
    }


    // ---------------------------------------------------------------
    // Recientes — Cambio 226
    // ---------------------------------------------------------------
    function recentEntryDate(entry){
        const item = entry.item || {};
        return Number(item.updated || item.addedAt || item.createdAt || 0);
    }
    function recentEntryTitle(type, item){
        return type === 'audios' ? displayAudioTitle(item.title || item.fileName || 'Audio') : (item.title || item.name || 'Sin título');
    }
    function recentEntrySubtitle(type, item){
        if(type === 'compositions'){
            const album = getAlbum(item.albumId);
            return item.author || album?.name || 'Composición de Studio 936';
        }
        if(type === 'audios'){
            const linked = audioLinkedComposition(item.id);
            return item.author || linked?.author || linked?.title || 'Audio MP3';
        }
        if(type === 'youtube') return item.notes || 'Mini Rockola';
        if(type === 'radio') return item.country || String(item.tags || '').split(',').filter(Boolean)[0] || 'Radio online';
        return '';
    }
    function recentEntryIsCurrent(type, item){
        if(type === 'compositions') return lastActiveSource === 'local' && currentPlayingComp === item.id && ['loading','playing','paused'].includes(lcdLoading ? 'loading' : (audioEl?.paused ? 'paused' : 'playing'));
        if(type === 'audios') return lastActiveSource === 'local' && !currentPlayingComp && !currentPlayingRadioId && currentPlayingId === item.id && !!audioEl?.src && !lcdError && !audioEl.ended;
        if(type === 'youtube') return lastActiveSource === 'youtube' && currentYoutubeId === item.id && ['loading','playing','paused'].includes(youtubeStatus);
        if(type === 'radio') return lastActiveSource === 'local' && currentPlayingRadioId === item.id && ['loading','playing','paused'].includes(radioStatus);
        return false;
    }
    function recentEntryIsPlaying(type, item){
        if(type === 'compositions') return recentEntryIsCurrent(type,item) && !!audioEl && !audioEl.paused;
        if(type === 'audios') return isLocalAudioActuallyPlaying(item.id);
        if(type === 'youtube') return recentEntryIsCurrent(type,item) && isYoutubePlaying;
        if(type === 'radio') return isRadioActuallyPlaying(item.id);
        return false;
    }
    function recentEntryState(type, item){
        if(!recentEntryIsCurrent(type,item)) return '';
        if(recentEntryIsPlaying(type,item)) return type === 'radio' ? 'EN VIVO' : 'SONANDO';
        if(type === 'youtube' && youtubeStatus === 'loading') return 'CARGANDO';
        if(type === 'radio' && radioStatus === 'loading') return 'CARGANDO';
        if((type === 'audios' || type === 'compositions') && lcdLoading) return 'CARGANDO';
        return 'PAUSADO';
    }
    function recentPlayEntry(type, item){
        if(type === 'compositions') previewComposition(item.id);
        else if(type === 'audios') toggleAudioFromLibrary(item.id);
        else if(type === 'youtube') { activeTab = 'youtube'; selectYoutubeVideo(item); }
        else if(type === 'radio') { activeTab = 'radio'; playRadioStation(item.id); }
    }
    function recentOpenSection(type, item){
        if(type === 'compositions') { openComposition(item.id); return; }
        activeTab = type === 'audios' ? 'audios' : type;
        searchQuery = '';
        activePlaylistFilter = null;
        render();
    }
    function recentBuildThumb(type, item, className, isCurrent){
        let thumb;
        if(type === 'compositions') thumb = buildCompositionThumb(item, className, isCurrent);
        else if(type === 'audios') thumb = buildAudioThumb(item, className, isCurrent);
        else if(type === 'radio') thumb = buildRadioThumb(item, className);
        else {
            thumb = el('div', className);
            const thumbUrl = youtubeThumbUrl(item.url);
            if(thumbUrl) thumb.style.backgroundImage = `url('${thumbUrl}')`;
            else thumb.appendChild(el('div', 'ph', 'Sin miniatura'));
        }
        return thumb;
    }
    function recentRelativeTime(ts){
        if(!ts) return 'Sin fecha';
        const now = Date.now();
        const diff = Math.max(0, now - ts);
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);
        if(minutes < 1) return 'Ahora';
        if(minutes < 60) return `Hace ${minutes} min`;
        if(hours < 24) return `Hace ${hours} h`;
        if(days === 1) return 'Ayer';
        if(days < 7) return `Hace ${days} días`;
        return fmtDate(ts);
    }
    function recentGroupKey(ts){
        if(!ts) return 'older';
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const day = new Date(ts);
        const start = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
        const delta = Math.round((today - start) / 86400000);
        if(delta <= 0) return 'today';
        if(delta === 1) return 'yesterday';
        if(delta <= 7) return 'week';
        return 'older';
    }
    function recentGroupLabel(key){
        return ({today:'Hoy', yesterday:'Ayer', week:'Esta semana', older:'Anteriores'})[key] || 'Anteriores';
    }
    function recentFilteredEntries(){
        let entries = recentItems(120).filter(({item}) => matchesSearch(item, [item.notes, item.url, item.fileName, item.country, item.tags]));
        if(recentTypeFilter !== 'all') entries = entries.filter(entry => entry.type === recentTypeFilter);
        const byName = (a,b) => recentEntryTitle(a.type,a.item).localeCompare(recentEntryTitle(b.type,b.item), undefined, {sensitivity:'base'});
        if(recentSortMode === 'name') entries.sort(byName);
        else if(recentSortMode === 'type') entries.sort((a,b) => TYPE_LABEL[a.type].localeCompare(TYPE_LABEL[b.type]) || byName(a,b));
        else entries.sort((a,b) => recentEntryDate(b) - recentEntryDate(a));
        return entries;
    }
    function recentContinueEntries(entries){
        const picked = [];
        const add = (entry) => {
            if(entry && !picked.some(x => x.type === entry.type && x.item.id === entry.item.id)) picked.push(entry);
        };
        add(entries.find(({type,item}) => recentEntryIsCurrent(type,item)));
        add(entries.find(entry => entry.type === 'compositions'));
        for(const entry of entries){
            if(picked.length >= 3) break;
            if(!picked.some(x => x.type === entry.type)) add(entry);
        }
        for(const entry of entries){ if(picked.length >= 3) break; add(entry); }
        return picked.slice(0,3);
    }
    function recentTypeBadge(type){
        return `${TYPE_ICON[type] || '♪'} ${TYPE_LABEL[type] || 'Música'}`;
    }
    function recentBuildContinueCard(entry){
        const {type,item} = entry;
        const isCurrent = recentEntryIsCurrent(type,item);
        const card = el('div', 's936recent-continue-card' + (isCurrent ? ' is-current' : ''));
        const thumb = recentBuildThumb(type,item,'s936recent-continue-thumb',isCurrent);
        const copy = el('div','s936recent-continue-copy');
        copy.append(
            el('div','s936recent-continue-title',recentEntryTitle(type,item)),
            el('div','s936recent-continue-meta',(recentEntryState(type,item) || recentTypeBadge(type)) + ' · ' + recentEntrySubtitle(type,item))
        );
        const play = el('button','s936recent-continue-play',recentEntryIsPlaying(type,item) ? 'Ⅱ' : '▶');
        play.title = recentEntryIsPlaying(type,item) ? 'Pausar' : 'Continuar';
        play.onclick = (e) => { e.stopPropagation(); recentPlayEntry(type,item); };
        card.append(thumb,copy,play);
        if(isCurrent && type !== 'radio'){
            const progress = el('div','s936recent-progress'); progress.appendChild(el('b',''));
            card.appendChild(progress);
        }
        card.onclick = () => recentPlayEntry(type,item);
        return card;
    }
    function recentBuildCard(entry){
        const {type,item} = entry;
        const isCurrent = recentEntryIsCurrent(type,item);
        const card = el('div','s936lib-ytcard s936recent-card' + (isCurrent ? ' active is-current' : ''));
        card.dataset.recentType = type;
        card.dataset.recentId = item.id;
        const thumb = recentBuildThumb(type,item,'s936lib-ytthumb',isCurrent);
        thumb.appendChild(el('div','s936recent-typebadge',recentTypeBadge(type)));
        const state = recentEntryState(type,item);
        if(state) thumb.appendChild(el('div','s936recent-statebadge',state));
        thumb.appendChild(el('div','playicon',recentEntryIsPlaying(type,item) ? 'Ⅱ' : '▶'));
        if(isCurrent && type !== 'radio'){
            const progress = el('div','s936recent-progress'); progress.appendChild(el('b',''));
            thumb.appendChild(progress);
        }
        const body = el('div','s936lib-ytcardbody');
        body.appendChild(el('div','s936lib-ytcardtitle',recentEntryTitle(type,item)));
        body.appendChild(el('div','s936recent-cardauthor',recentEntrySubtitle(type,item)));
        const footer = el('div','s936recent-cardfooter');
        const activityPrefix = type === 'compositions' ? 'Editada' : (type === 'radio' ? 'Guardada' : 'Agregado');
        footer.appendChild(el('div','s936recent-activity',`${activityPrefix} · ${recentRelativeTime(recentEntryDate(entry))}`));
        const goto = el('button','s936recent-goto','↗');
        goto.title = type === 'compositions' ? 'Abrir composición' : `Mostrar en ${TYPE_LABEL[type]}`;
        goto.onclick = (e) => { e.stopPropagation(); recentOpenSection(type,item); };
        footer.appendChild(goto);
        body.appendChild(footer);
        card.append(thumb,body);
        card.onclick = () => recentPlayEntry(type,item);
        return card;
    }
    function recentBuildListRow(entry){
        const {type,item} = entry;
        const isCurrent = recentEntryIsCurrent(type,item);
        const row = el('div','s936lib-list-row s936recent-listrow' + (isCurrent ? ' playing is-current' : ''));
        const thumb = recentBuildThumb(type,item,'s936lib-list-thumb',isCurrent);
        const title = el('div','s936lib-list-title',recentEntryTitle(type,item));
        const badge = el('div','s936recent-listbadge',recentTypeBadge(type));
        const meta = el('div','s936lib-list-meta',`${recentEntrySubtitle(type,item)} · ${recentRelativeTime(recentEntryDate(entry))}`);
        const actions = el('div','s936lib-list-actions');
        const play = el('button','s936lib-mini play',recentEntryIsPlaying(type,item) ? 'Ⅱ' : '▶');
        play.onclick = (e) => { e.stopPropagation(); recentPlayEntry(type,item); };
        const goto = el('button','s936recent-goto','↗');
        goto.onclick = (e) => { e.stopPropagation(); recentOpenSection(type,item); };
        actions.append(play,goto);
        row.append(thumb,title,badge,meta,actions);
        row.onclick = () => recentPlayEntry(type,item);
        return row;
    }
    function renderRecent(body){
        const allEntries = recentItems(120).filter(({item}) => matchesSearch(item, [item.notes, item.url, item.fileName, item.country, item.tags]));
        const entries = recentFilteredEntries();
        const shell = el('div','s936recent-shell');

        const counts = {
            compositions: store.compositions.length,
            audios: store.audios.length,
            youtube: store.youtube.length,
            radio: store.radio.length
        };
        const hero = el('div','s936recent-hero');
        const heroCopy = el('div','s936recent-hero-copy');
        heroCopy.append(
            el('div','s936recent-kicker','TU ACTIVIDAD MUSICAL'),
            el('div','s936recent-title','Continúa exactamente donde dejaste tu música'),
            el('div','s936recent-summary',`${allEntries.length} elementos recientes · ${counts.compositions} composiciones · ${counts.audios} audios · ${counts.youtube} videos · ${counts.radio} radios`)
        );
        hero.appendChild(heroCopy);
        const activeEntry = allEntries.find(({type,item}) => recentEntryIsCurrent(type,item));
        if(activeEntry) hero.appendChild(el('div','s936recent-livepill',recentEntryState(activeEntry.type,activeEntry.item) || 'ACTIVO'));
        shell.appendChild(hero);

        const continueEntries = recentContinueEntries(entries);
        if(continueEntries.length){
            const section = el('section','s936recent-section');
            const head = el('div','s936recent-sectionhead');
            head.append(el('div','s936recent-sectiontitle','Continuar'),el('div','s936recent-sectionnote','Lo más probable es que quieras retomar esto'));
            const grid = el('div','s936recent-continue-grid');
            continueEntries.forEach(entry => grid.appendChild(recentBuildContinueCard(entry)));
            section.append(head,grid);
            shell.appendChild(section);
        }

        const filterbar = el('div','s936recent-filterbar');
        const chips = el('div','s936recent-chips');
        const filterDefs = [
            ['all','Todos',allEntries.length],
            ['compositions','Composiciones',allEntries.filter(x=>x.type==='compositions').length],
            ['audios','Audio',allEntries.filter(x=>x.type==='audios').length],
            ['youtube','Rockola',allEntries.filter(x=>x.type==='youtube').length],
            ['radio','Radio',allEntries.filter(x=>x.type==='radio').length]
        ];
        filterDefs.forEach(([key,label,count]) => {
            const chip = el('button','s936recent-filterchip' + (recentTypeFilter === key ? ' active' : ''));
            chip.append(document.createTextNode(label),el('span','s936recent-count',String(count)));
            chip.onclick = () => {
                recentTypeFilter = key;
                localStorage.setItem(RECENT_TYPE_FILTER_KEY,key);
                renderBodyOnly();
            };
            chips.appendChild(chip);
        });
        const sort = document.createElement('select');
        sort.className = 's936recent-sort';
        [['recent','Más recientes'],['name','Nombre A–Z'],['type','Agrupar por tipo']].forEach(([value,label]) => {
            const opt = document.createElement('option'); opt.value=value; opt.textContent=label; sort.appendChild(opt);
        });
        sort.value = recentSortMode;
        sort.onchange = () => { recentSortMode=sort.value; localStorage.setItem(RECENT_SORT_KEY,recentSortMode); renderBodyOnly(); };
        filterbar.append(chips,sort);
        shell.appendChild(filterbar);

        if(!entries.length){
            const msg = searchQuery || recentTypeFilter !== 'all'
                ? 'No hay elementos que coincidan con esta búsqueda o filtro. Limpia el filtro para volver a ver tu actividad.'
                : 'Todavía no hay actividad reciente. Reproduce una canción, abre una composición, una radio o un video y aparecerá aquí.';
            shell.appendChild(el('div','s936recent-empty',msg));
            body.appendChild(shell);
            return;
        }

        const groupOrder = ['today','yesterday','week','older'];
        const groups = new Map(groupOrder.map(key => [key,[]]));
        entries.forEach(entry => groups.get(recentGroupKey(recentEntryDate(entry))).push(entry));
        groupOrder.forEach(key => {
            const groupEntries = groups.get(key);
            if(!groupEntries.length) return;
            const group = el('section','s936recent-group');
            group.appendChild(el('div','s936recent-grouphead',recentGroupLabel(key)));
            if(viewMode === 'grid'){
                const grid = el('div','s936recent-grid');
                groupEntries.forEach(entry => grid.appendChild(recentBuildCard(entry)));
                group.appendChild(grid);
            } else {
                const list = el('div','s936recent-list');
                groupEntries.forEach(entry => list.appendChild(recentBuildListRow(entry)));
                group.appendChild(list);
            }
            shell.appendChild(group);
        });
        body.appendChild(shell);
        // Sincroniza inmediatamente la barra de la tarjeta activa; los
        // siguientes frames llegan desde updateLcd/timeupdate.
        updateLcd();
    }

    // ---------------------------------------------------------------
    // Toolbar contextual
    // ---------------------------------------------------------------
    function renderToolbar(toolbar){
        toolbar.innerHTML = '';
        toolbar.style.display = '';
        const isStageToolbar = activeTab === 'genres';
        toolbar.classList.toggle('s936stage-toolbar', isStageToolbar);
        toolbar.closest('.s936lib-controlrow')?.classList.toggle('s936stage-controlrow', isStageToolbar);
        if(isStageToolbar){
            const search = document.createElement('input');
            search.className = 's936lib-search s936stage-search';
            search.placeholder = 'Buscar en Escenario...';
            search.value = searchQuery;
            search.oninput = () => { searchQuery = search.value; renderBodyOnly(); };
            search.onkeydown = (e) => { if(e.key === 'Escape'){ searchQuery=''; search.value=''; renderBodyOnly(); } };

            const filterCount = stageActiveFilterCount();
            const filterBtn = el('button','s936stage-toolbtn s936stage-filterbtn'+(filterCount?' active':''));
            filterBtn.append(
                el('span','s936stage-toolicon','☷'),
                el('span','s936stage-tooltext','Filtros')
            );
            if(filterCount) filterBtn.appendChild(el('span','s936stage-filtercount',String(filterCount)));
            filterBtn.title = filterCount ? `${filterCount} filtros activos` : 'Filtrar obras del Escenario';
            filterBtn.onclick = () => openStageFilterPopover(filterBtn);

            const publishBtn = el('button','s936stage-publishbtn');
            publishBtn.append(
                el('span','s936stage-publishicon','＋'),
                el('span','s936stage-publishtext','Publicar obra')
            );
            publishBtn.onclick = () => openStagePublishModal();
            toolbar.append(search,filterBtn,publishBtn);
            return;
        }
        if(activeTab === 'youtube'){
            // Cambio 175: el buscador de YouTube ahora vive en la misma
            // fila fusionada (transporte + búsqueda + volumen), en vez de
            // tener su propia línea aparte — libera una línea entera de
            // alto para que se vea más pantalla del video.
            const bar = el('div', 's936lib-ytsearchbar');
            bar.style.flex = '1';
            const magIcon = el('span', 'mag');
            magIcon.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="6.5"/><line x1="19" y1="19" x2="15" y2="15"/></svg>';
            bar.appendChild(magIcon);
            const input = document.createElement('input');
            input.placeholder = 'Buscar en tu lista de YouTube...';
            input.value = searchQuery;
            input.oninput = () => {
                searchQuery = input.value;
                syncMaximizedSearchOverlay();
                renderBodyOnly();
            };
            input.onkeydown = (e) => {
                if(e.key !== 'Escape') return;
                searchQuery = '';
                input.value = '';
                syncMaximizedSearchOverlay();
                renderBodyOnly();
            };
            bar.appendChild(input);
            const addBtn = el('button', 's936lib-iconbtn' + (ytFormOpen ? ' active' : ''), '+');
            addBtn.title = 'Agregar un video a tu lista';
            addBtn.style.cssText = 'width:34px;height:32px;font-size:1.1rem;flex-shrink:0;';
            addBtn.onclick = (e) => { e.stopPropagation(); toggleYoutubeAddPopover(addBtn); };
            toolbar.append(bar, buildPlaylistFilterButton(store.youtube), addBtn);
            return;
        }
        const search = document.createElement('input');
        search.className = 's936lib-search';
        search.placeholder = activeTab === 'radio' ? 'Buscar emisoras guardadas...' : (activeTab === 'recent' ? 'Buscar en recientes...' : 'Buscar...');
        search.value = searchQuery;
        search.oninput = () => {
            searchQuery = search.value;
            syncMaximizedSearchOverlay();
            renderBodyOnly();
        };
        search.onkeydown = (e) => {
            if(e.key !== 'Escape') return;
            searchQuery = '';
            search.value = '';
            syncMaximizedSearchOverlay();
            renderBodyOnly();
        };
        toolbar.appendChild(search);
        // Cambio 189: en Composiciones ya no se usa el filtro de "listas"
        // (playlists) — el álbum es el concepto de agrupación aquí, y ya
        // tiene sus propios chips debajo. Se evita el control redundante.
        if(!['compositions','recent','karaokes'].includes(activeTab)) toolbar.appendChild(buildPlaylistFilterButton(activeTab === 'audios' ? store.audios : activeTab === 'radio' ? store.radio : null));

        if(activeTab === 'compositions'){
            // Cambio 194: dos botones separados — la flecha filtra rápido
            // por álbum (mismo patrón que listas), y un botón aparte de
            // configuración (⚙) abre el modal completo (crear álbum,
            // carátula/video, carpeta).
            const configBtn = el('button', 's936lib-iconbtn', '⚙');
            configBtn.title = 'Configurar álbumes';
            configBtn.style.cssText = 'width:32px;height:32px;font-size:.85rem;flex-shrink:0;';
            configBtn.onclick = (e) => { e.stopPropagation(); openAlbumConfig(); };
            const fileBtn = el('button', 's936lib-iconbtn', '📂');
            fileBtn.title = 'Abrir un proyecto guardado en un archivo'; fileBtn.setAttribute('aria-label', fileBtn.title);
            fileBtn.style.cssText = configBtn.style.cssText;
            fileBtn.onclick = (e) => { e.stopPropagation(); window.Studio936Exportar?.openFile(); };
            toolbar.append(buildAlbumFilterButton(), fileBtn, configBtn);
        } else if(activeTab === 'audios'){
            const btn = el('button', 's936lib-iconbtn', '⬆');
            btn.title = 'Subir MP3/MP4';
            btn.style.cssText = 'width:32px;height:32px;font-size:.85rem;flex-shrink:0;';
            const fileInput = document.createElement('input');
            fileInput.type = 'file'; fileInput.accept = 'audio/*,video/mp4'; fileInput.multiple = true; fileInput.style.display = 'none';
            fileInput.onchange = (e) => importAudioFiles(e.target.files, btn);
            btn.onclick = () => fileInput.click();
            toolbar.append(btn, fileInput);
        } else if(activeTab === 'radio'){
            const btn = el('button', 's936lib-iconbtn', '+');
            btn.title = 'Agregar radio';
            btn.setAttribute('data-radio-add-btn', '1');
            btn.style.cssText = 'width:32px;height:32px;font-size:1rem;flex-shrink:0;';
            btn.onclick = (e) => { e.stopPropagation(); openAddRadioPopover(btn); };
            toolbar.appendChild(btn);
        }
    }

    // ---------------------------------------------------------------
    // Render principal
    // ---------------------------------------------------------------
    // Cambio 218: la lista de YouTube en maximizado solo aparece como
    // resultados temporales cuando existe texto de búsqueda.
    function syncMaximizedSearchOverlay(){
        const panel = document.getElementById(PANEL_ID);
        if(!panel) return;
        panel.classList.toggle(
            's936lib-max-search-open',
            windowState === 'maximized' && ['youtube','radio'].includes(activeTab) && Boolean(searchQuery.trim())
        );
    }

    function renderBodyOnly(){
        const panel = document.getElementById(PANEL_ID);
        if(!panel) return;
        const body = panel.querySelector('.s936lib-body');
        if(activeTab === 'youtube'){
            // Cambio 176: YouTube maneja su propio DOM persistente (el
            // embed no debe recrearse en cada tecla del buscador) — no se
            // limpia el body aquí, eso ya lo hace renderYoutube solo
            // cuando de verdad hace falta.
            renderYoutube(body);
            return;
        }
        // Cambio 214: si el embed de YouTube ya existe y sigue sonando, NO
        // se destruye ni se mueve de sitio — solo se oculta con una clase
        // (visibility), y se limpia todo lo demás del cuerpo a su
        // alrededor sin tocarlo.
        if(ytEmbedSlotEl && ytEmbedSlotEl.parentNode === body){
            ytEmbedSlotEl.classList.add('s936-yt-hidden');
            Array.from(body.children).forEach((child) => { if(child !== ytEmbedSlotEl) child.remove(); });
        } else {
            body.innerHTML = '';
        }
        if(activeTab === 'recent') renderRecent(body);
        else if(activeTab === 'compositions') renderCompositions(body);
        else if(activeTab === 'audios') renderAudios(body);
        else if(activeTab === 'karaokes') renderKaraokes(body);
        else if(activeTab === 'radio') renderRadio(body);
        else if(activeTab === 'genres') renderGenres(body);
    }

    function renderTransportState(){
        const panel = document.getElementById(PANEL_ID);
        if(!panel) return;
        const playBtn = panel.querySelector('.s936lib-playbtn');
        const vol = panel.querySelector('.s936lib-vol');
        if(playBtn){
            playBtn.style.display = '';
            const radioActive = lastActiveSource === 'local' && currentPlayingRadioId && radioEl && radioEl.src;
            playBtn.disabled = lastActiveSource === 'youtube'
                ? !ytPlayer
                : (radioActive ? false : !(audioEl && audioEl.src));
            playBtn.textContent = lastActiveSource === 'youtube'
                ? (isYoutubePlaying ? '⏸' : '⏵')
                : (radioActive
                    ? (!radioEl.paused && radioStatus === 'playing' ? '⏸' : '⏵')
                    : ((audioEl && audioEl.src && !audioEl.paused) ? '⏸' : '⏵'));
        }
        if(vol) vol.style.display = '';
    }

    function render(){
        const panel = document.getElementById(PANEL_ID);
        if(!panel) return;
        if(activeTab !== 'genres') stopStageSpotlightTimer();
        closeStageFilterPopover();
        closeAnyOpenMenu();
        closeYoutubeAddPopover();
        closeRadioAddPopover();
        panel.querySelectorAll('.s936lib-tab').forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === activeTab));
        panel.querySelectorAll('.s936lib-viewbtn').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === viewMode));
        renderTransportState();
        const isYoutube = activeTab === 'youtube';
        const isRadio = activeTab === 'radio';
        panel.classList.toggle('s936lib-active-youtube', isYoutube);
        panel.classList.toggle('s936lib-active-radio', isRadio);
        syncMaximizedSearchOverlay();
        // Cambio 177: el toggle cuadrícula/lista no aplica en YouTube — esa
        // pestaña siempre usa su propio mosaico, no hay elección real ahí.
        const gridBtnEl = panel.querySelector('.s936lib-viewbtn[data-view="grid"]');
        const listBtnEl = panel.querySelector('.s936lib-viewbtn[data-view="list"]');
        const fixedPresentation = isYoutube || activeTab === 'genres';
        if(gridBtnEl) gridBtnEl.style.display = fixedPresentation ? 'none' : '';
        if(listBtnEl) listBtnEl.style.display = fixedPresentation ? 'none' : '';
        renderToolbar(panel.querySelector('.s936lib-toolbar'));
        renderBodyOnly();
        updateLcd();
        if(activeTab === 'karaokes') loadKaraokes();
    }

    // ---------------------------------------------------------------
    // Construcción del panel
    // ---------------------------------------------------------------
    // Cambio 206: "Escenario" en español, "Stage" en inglés — mismo sistema
    // de idioma (i18n-core) que ya usa la app para el género, por ejemplo.
    function stageTabLabel(){
        const core = window.Studio936I18nCore;
        const lang = core?.getLang?.() || 'es';
        return lang === 'en' ? 'Stage' : 'Escenario';
    }

    const TABS = [
        ['recent', 'Recientes'],
        ['compositions', 'Composiciones'],
        ['audios', 'Audio MP3'],
        ['karaokes', 'Karaokes'],
        ['youtube', 'Mini Rockola'],
        ['radio', 'Radio'],
        ['genres', stageTabLabel]
    ];

    function buildPanel(){
        injectStyle();
        const overlay = el('div', '');
        overlay.id = PANEL_ID + 'Overlay';
        const panel = el('div', '');
        panel.id = PANEL_ID;

        const header = el('div', 's936lib-header');
        const headerText = el('div', 's936lib-headertext');
        const eyebrow = el('div', 's936lib-eyebrow', 'Librería');
        const title = el('h2', '', 'MÚSICA');
        headerText.append(eyebrow, title);
        const gridBtn = el('button', 's936lib-viewbtn', '⊞');
        gridBtn.dataset.view = 'grid'; gridBtn.title = 'Vista cuadrícula';
        gridBtn.onclick = () => { viewMode = 'grid'; localStorage.setItem(VIEW_MODE_KEY, 'grid'); render(); };
        const listBtn = el('button', 's936lib-viewbtn', '☰');
        listBtn.dataset.view = 'list'; listBtn.title = 'Vista lista';
        listBtn.onclick = () => { viewMode = 'list'; localStorage.setItem(VIEW_MODE_KEY, 'list'); render(); };
        const minimizeBtn = el('button', 's936lib-winbtn', '—');
        minimizeBtn.title = 'Minimizar a ventana flotante';
        minimizeBtn.onclick = () => setWindowState(windowState === 'mini' ? 'normal' : 'mini');
        const maximizeBtn = el('button', 's936lib-winbtn', '⛶');
        maximizeBtn.title = 'Maximizar';
        maximizeBtn.onclick = () => setWindowState(windowState === 'maximized' ? 'normal' : 'maximized');
        const closeBtn = el('button', 's936lib-closebtn', '✕');
        closeBtn.onclick = close;
        const accountBtn = el('button', 's936lib-accountbtn', 'Iniciar sesión');
        accountBtn.id = PANEL_ID + 'AccountBtn';
        accountBtn.onclick = (e) => { e.stopPropagation(); openAccountPopover(accountBtn); };
        header.append(headerText, accountBtn, gridBtn, listBtn, minimizeBtn, maximizeBtn, closeBtn);

        const tabs = el('div', 's936lib-tabs');
        TABS.forEach(([key, label]) => {
            const btn = el('button', 's936lib-tab', typeof label === 'function' ? label() : label);
            btn.dataset.tab = key;
            btn.onclick = () => { activeTab = key; activeGenreFilter = null; activePlaylistFilter = null; activeAlbumFilter = null; searchQuery = ''; render(); };
            tabs.appendChild(btn);
        });

        const lcdWrap = el('div', 's936lib-lcdwrap');
        const lcd = el('div', 's936lib-lcd is-idle');
        const row1 = el('div', 'row1');
        const nowStatus = el('div', 's936lib-lcdstatus', '');
        const nowTime = el('div', 's936lib-nowtime', '');
        row1.append(nowStatus, nowTime);
        const nowTitle = el('div', 's936lib-nowtitle', '936 PLAYER');
        const nowSub = el('div', 's936lib-nowsub', 'Selecciona música para comenzar');
        const eqRow = el('div', 's936lib-eqrow');
        const eqLeft = el('div', 's936lib-eqside left');
        const eqRight = el('div', 's936lib-eqside right');
        const BAR_COUNT = 16;
        for(let i=0;i<BAR_COUNT;i++){
            const leftBar = el('i');
            leftBar.style.background = lerpBarColor(i, BAR_COUNT, false);
            eqLeft.appendChild(leftBar);
            const rightBar = el('i');
            rightBar.style.background = lerpBarColor(i, BAR_COUNT, true);
            eqRight.appendChild(rightBar);
        }
        // Cambio 209: la marca central se reduce a "936" (chico) mientras
        // suena algo — "936 PLAYER" (grande) ya es el título cuando no hay
        // nada activo, no hace falta repetirlo aquí también.
        const eqBrand = el('div', 's936lib-eqbrand', '936');
        eqRow.append(eqLeft, eqBrand, eqRight);
        const progress = el('div', 's936lib-progress');
        progress.appendChild(el('b'));
        wireProgressSeek(progress);
        lcd.append(row1, nowTitle, nowSub, eqRow, progress);
        lcdWrap.appendChild(lcd);

        const controlRow = el('div', 's936lib-controlrow');
        const prevBtn = el('button', '', '⏮');
        prevBtn.title = 'Antes en la cola';
        prevBtn.onclick = () => { lastActiveSource === 'youtube' ? youtubeListNav(-1) : (currentPlayingRadioId ? radioListNav(-1) : (queue.length && playNextInQueue())); };
        const playBtn = el('button', 's936lib-playbtn', '⏵');
        playBtn.onclick = togglePlayPause;
        const nextBtn = el('button', '', '⏭');
        nextBtn.title = 'Siguiente en la cola';
        nextBtn.onclick = () => { lastActiveSource === 'youtube' ? youtubeListNav(1) : (currentPlayingRadioId ? radioListNav(1) : playNextInQueue()); };
        const toolbar = el('div', 's936lib-toolbar');
        const vol = el('div', 's936lib-vol');
        const volIcon = el('span', 's936lib-volicon', '🔊');
        volIcon.title = 'Volumen';
        const volSlider = document.createElement('input');
        volSlider.type = 'range'; volSlider.min = '0'; volSlider.max = '100'; volSlider.value = String(playerVolume);
        volSlider.oninput = () => {
            playerVolume = Number(volSlider.value);
            if(audioEl) audioEl.volume = playerVolume / 100;
            if(radioEl) radioEl.volume = playerVolume / 100;
            if(ytPlayer && typeof ytPlayer.setVolume === 'function'){ try { ytPlayer.setVolume(playerVolume); } catch(_) {} }
        };
        volIcon.onclick = (e) => { e.stopPropagation(); vol.classList.toggle('open'); };
        vol.append(volIcon, volSlider);
        controlRow.append(prevBtn, playBtn, nextBtn, toolbar, vol);

        const body = el('div', 's936lib-body');

        panel.append(header, tabs, lcdWrap, controlRow, body);
        enableDrag(panel, header);
        overlay.appendChild(panel);
        overlay.addEventListener('click', (e) => { if(e.target === overlay) close(); });
        document.body.appendChild(overlay);
        return overlay;
    }

    // Cambio 180: tres estados de ventana. "mini" quita el fondo oscuro y
    // el bloqueo de clics del overlay para poder seguir trabajando en
    // Studio 936 de fondo mientras el video/audio sigue sonando — el
    // panel NUNCA se destruye ni se reconstruye al cambiar de estado, solo
    // se redimensiona/reposiciona, así el iframe de YouTube nunca se
    // interrumpe.
    function miniSourceTab(){
        if(lastActiveSource === 'youtube' && lcdYoutubeTitle) return 'youtube';
        if(lastActiveSource === 'local' && currentPlayingRadioId) return 'radio';
        if(lastActiveSource === 'local' && currentPlayingComp) return 'compositions';
        if(lastActiveSource === 'local' && currentPlayingId) return 'audios';
        return activeTab;
    }

    function setWindowState(newState){
        const panel = document.getElementById(PANEL_ID);
        const overlay = document.getElementById(PANEL_ID + 'Overlay');
        if(!panel || !overlay) return;
        const previousState = windowState;
        let mustRender = false;

        panel.classList.remove('s936lib-state-maximized', 's936lib-state-mini');
        overlay.classList.remove('s936lib-state-mini', 's936lib-state-maximized');
        windowState = newState;

        if(newState === 'maximized'){
            panel.classList.add('s936lib-state-maximized');
            overlay.classList.add('s936lib-state-maximized');
            panel.style.left = ''; panel.style.top = '';
            // Modo Práctica del Cambio 218: se conserva exactamente.
            if(document.fullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
            if(previousState === 'mini') tabBeforeMini = null;
            mustRender = true;
        } else if(newState === 'mini'){
            if(previousState !== 'mini') tabBeforeMini = activeTab;
            const sourceTab = miniSourceTab();
            if(sourceTab !== activeTab){
                activeTab = sourceTab;
                activeGenreFilter = null;
                activePlaylistFilter = null;
                activeAlbumFilter = null;
                searchQuery = '';
            }
            panel.classList.add('s936lib-state-mini');
            overlay.classList.add('s936lib-state-mini');
            const pos = miniPos || { left: window.innerWidth - 380, top: window.innerHeight - 320 };
            panel.style.left = Math.max(8, pos.left) + 'px';
            panel.style.top = Math.max(8, pos.top) + 'px';
            if(document.fullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
            mustRender = true;
        } else {
            if(previousState === 'mini' && tabBeforeMini){
                activeTab = tabBeforeMini;
                tabBeforeMini = null;
            }
            panel.style.left = ''; panel.style.top = '';
            if(document.fullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
            mustRender = true;
        }

        syncMaximizedSearchOverlay();
        if(mustRender) render();
    }

    function enableDrag(panel, headerEl){
        let dragging = false, startX = 0, startY = 0, startLeft = 0, startTop = 0;
        headerEl.addEventListener('mousedown', (e) => {
            if(windowState !== 'mini') return;
            if(e.target.closest('button')) return; // no arrastrar al hacer clic en un botón del header
            dragging = true;
            startX = e.clientX; startY = e.clientY;
            const rect = panel.getBoundingClientRect();
            startLeft = rect.left; startTop = rect.top;
            e.preventDefault();
        });
        document.addEventListener('mousemove', (e) => {
            if(!dragging) return;
            const left = startLeft + (e.clientX - startX);
            const top = startTop + (e.clientY - startY);
            panel.style.left = Math.max(4, left) + 'px';
            panel.style.top = Math.max(4, top) + 'px';
        });
        document.addEventListener('mouseup', () => {
            if(!dragging) return;
            dragging = false;
            const rect = panel.getBoundingClientRect();
            miniPos = { left: rect.left, top: rect.top };
        });
    }

    function open(to){
        let overlay = document.getElementById(PANEL_ID + 'Overlay');
        if(!overlay) overlay = buildPanel();
        if(to && TABS.some(([key]) => key === to.tab)){ activeTab = to.tab; activeGenreFilter = activePlaylistFilter = activeAlbumFilter = null; searchQuery = ''; if(windowState === 'mini') setWindowState('normal'); }
        overlay.classList.add('is-open');
        render();
        s936CheckSession();
    }
    function close(){
        // Cambio 181: si algo sigue sonando (audio propio o YouTube), la X
        // ya no cierra del todo — pasa a modo mini para que sigas teniendo
        // un control a mano. Solo cierra de verdad cuando no suena nada.
        const somethingPlaying = (audioEl && !audioEl.paused) || (radioEl && !radioEl.paused) || isYoutubePlaying;
        if(somethingPlaying && windowState !== 'mini'){
            setWindowState('mini');
            return;
        }
        const overlay = document.getElementById(PANEL_ID + 'Overlay');
        if(overlay) overlay.classList.remove('is-open');
        document.querySelectorAll('.s936lib-menu-floating').forEach((m) => m.remove());
        openMenuEl = null;
    }
    function toggle(){
        const overlay = document.getElementById(PANEL_ID + 'Overlay');
        if(overlay && overlay.classList.contains('is-open')) close(); else open();
    }

    // ---------------------------------------------------------------
    // Init
    // ---------------------------------------------------------------
    store = loadStore();
    migrateOldDataIfNeeded();
    wakeStore().catch((e) => console.warn(e)).then(storeWake);

    window.Studio936Library = {
        open, close, toggle, hush, beforeNewSong,
        importFiles: importAudioFiles,
        addYoutubeFavorite,
        saveCurrentComposition,
        // Cambio 201: para cuando se conecte el guardado real del lado del
        // editor (pendiente, según Val) — guarda o actualiza según cuál
        // composición esté marcada como "actual" (la última que se abrió).
        saveOrUpdateCurrent,
        offerSaveVoz,
        getCurrentOpenCompositionId,
        setCurrentOpenCompositionId,
        // Cambio 236: exponer álbumes y usuario actual para que el Composer
        // los use en el formulario de "Nueva canción".
        getAlbums: () => store.albums || [],
        getCurrentUser: () => currentUser || null,
        // Cambio 246: exponer composiciones y abrir desde el Composer
        getCompositions: () => store.compositions || [],
        openComposition,
        addFromFile,
    };
})();
