// La Librería de Studio 936: lo que pasa por detrás. Guarda las composiciones, los audios, los álbumes, los videos y las
// radios; los pone a sonar (una sola cosa a la vez); habla con la nube y con Escenario. La pantalla está en libreria/ (React)
// y usa «Studio936Library.motor»: mira lo que hay y pide cosas, nunca guarda nada por su cuenta.
// De YouTube solo se usa su reproductor oficial: no se baja ni se toca su audio.
(function(){
    'use strict';

    const STORE_KEY = 's936_library_v2';
    const MIGRATION_FLAG = 's936_library_v2_migrated';
    const VIEW_MODE_KEY = 's936_library_view_mode';
    const VOLUME_KEY = 's936_library_volume';
    const OLD_COMPOSITIONS_KEY = 'studio936ComposerLibraryV18';
    const OLD_AUDIO_META_KEY = 's936_library_meta_v1';
    const PANEL_ID = 's936LibraryPanel';

    let store = null;
    let tab = 'recent', searchQuery = '', viewMode = localStorage.getItem(VIEW_MODE_KEY) === 'list' ? 'list' : 'grid';

    // La pantalla se entera de que algo cambió; muchos cambios seguidos son un solo aviso.
    let version = 0, waiting = false; const watchers = new Set();
    function bump(){ if(waiting) return; waiting = true; queueMicrotask(() => { waiting = false; version++; watchers.forEach((f) => f()); }); }
    // Lo que se le pregunta a la persona en una ventana de la Librería: { type, … }.
    let dialog = null;
    function ask(d){ dialog = d; bump(); }

    // ---------------------------------------------------------------
    // Cuenta y nube (Cloudflare Worker + D1)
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

    // Cambio 248: aviso visible en pantalla (nunca DevTools) de si algo se
    // sincronizó con la nube o no, y por qué. Antes s936PushComposition /
    // s936UpdateCloudComposition fallaban 100% en silencio (catch vacío) —
    // imposible de diagnosticar sin abrir Network. Este aviso es chiquito,
    // NO bloqueante (no pide clic, se borra solo a los ~3.5s), abajo a la
    // derecha, para no interrumpir el trabajo.
    function s936CloudToast(message, ok, act){
        try {
            const box = document.createElement('div');
            box.textContent = message;
            box.style.cssText = 'pointer-events:auto;background:linear-gradient(180deg,#161b1d,#0d1112);' +
                'border:1px solid ' + (ok ? 'rgba(0,255,204,.55)' : 'rgba(255,120,120,.6)') + ';' +
                'color:' + (ok ? '#8ffce0' : '#ffb5b5') + ';' +
                'padding:10px 14px;border-radius:10px;font-size:.74rem;font-weight:700;' +
                'max-width:320px;line-height:1.4;box-shadow:0 12px 30px rgba(0,0,0,.45);' +
                'opacity:0;transform:translateY(6px);transition:opacity .25s,transform .25s;';
            if(act){ box.style.display = 'flex'; box.style.alignItems = 'center'; box.style.gap = '12px'; const b = document.createElement('button'); b.type = 'button'; b.textContent = act.label; b.style.cssText = 'flex:none;min-height:34px;padding:0 12px;border-radius:8px;border:1px solid currentColor;background:none;color:inherit;font:inherit;cursor:pointer'; b.onclick = () => { box.remove(); act.run(); }; box.append(b); }
            // Uno encima del otro, sin taparse.
            let pile = document.getElementById('s936Avisos'); if(!pile){ pile = document.createElement('div'); pile.id = 's936Avisos'; pile.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;display:flex;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:none'; document.body.appendChild(pile); }
            pile.appendChild(box);
            requestAnimationFrame(() => { box.style.opacity = '1'; box.style.transform = 'translateY(0)'; });
            setTimeout(() => {
                box.style.opacity = '0';
                box.style.transform = 'translateY(6px)';
                setTimeout(() => box.remove(), 300);
            }, act ? 12000 : 3500);
            return box;
        } catch(_) { /* nunca romper el flujo por un aviso */ }
    }

    // El dueño ve Cuentas y permisos. Esto solo muestra el botón: quien decide es el servidor.
    let owner = false; async function lookOwner(){ const who = currentUser?.id, s = who ? await window.Studio936IA?.state(true).catch(() => null) : null; if(currentUser?.id !== who) return; if(owner !== !!s?.owner){ owner = !owner; bump(); } }
    let noAnswer = false;         // el servidor no contestó: se vuelve a preguntar solo
    async function s936CheckSession(){
        try {
            const resp = await fetch(S936_API_BASE + '/api/me', { credentials: 'include' });
            const user = resp.ok ? (await resp.json()).user : null; noAnswer = resp.status >= 500;
            if(user) return await permit(user); currentUser = atDoor = null;
        } catch(_) { noAnswer = true; }   // sin internet no se sabe: quien ya había entrado sigue adentro
        bump(); lookOwner();
        if(currentUser) s936SyncCompositionsOnLogin();
    }

    // Los términos y la privacidad (legal/). Cuando rigen, una cuenta que no ha dicho sí a la versión de hoy espera afuera: no sube, no baja
    // y no usa la IA hasta que acepte. Lo de este equipo sigue igual. Si el servidor no contesta, entra como siempre y se pregunta la próxima vez.
    const LEGAL_KEY = 's936_legal_v1';
    let legal = null, atDoor = null, told = '', call = null;                  // legal: lo que trae libreria/ al montarse, { versions, proof() }, o null si están apagados
    let knowLegal; const legalKnown = new Promise((ok) => { knowLegal = ok; }); if(document.readyState === 'complete') knowLegal(); else window.addEventListener('load', () => knowLegal());
    const saidYes = () => { try { return JSON.parse(localStorage.getItem(LEGAL_KEY) || '{}'); } catch(_) { return {}; } }, versionNow = () => Object.values(legal.versions).join('.');
    const keepYes = (id, v) => { const all = saidYes(); if(v) all[id] = v; else delete all[id]; try { localStorage.setItem(LEGAL_KEY, JSON.stringify(all)); } catch(_) {} };
    function inside(user){ call?.remove(); currentUser = user; atDoor = null; bump(); lookOwner(); s936SyncCompositionsOnLogin(); }
    async function permit(user){
        await legalKnown; if(!legal || saidYes()[user.id] === versionNow()) return inside(user);
        const r = await cloudCall('/api/cuenta'); if(!r.ok) return inside(user);
        if(Object.entries(legal.versions).every(([k, v]) => r.data?.yes?.[k]?.version >= v)){ keepYes(user.id, versionNow()); return inside(user); }
        currentUser = null; atDoor = { ...user, before:!!r.data?.yes?.terminos }; bump();
        if(told !== user.id && !isOpen){ told = user.id; call = s936CloudToast(atDoor.before ? 'Cambiaron los términos del estudio. Léelos para seguir guardando en la nube.' : 'Falta tu sí a los términos del estudio para seguir guardando en la nube.', false, { label:'Ver', run(){ open(); ask({ type:'account' }); } }); }
    }
    async function acceptLegal(){
        const user = atDoor || currentUser; if(!user || !legal) return false;
        const r = await cloudCall('/api/cuenta/acepto', 'POST', JSON.stringify({ adulto:true, textos:await legal.proof() })); if(!r.ok) return false;
        keepYes(user.id, versionNow()); if(atDoor) inside(atDoor); return true;
    }
    const whenYes = async () => (await cloudCall('/api/cuenta')).data?.yes || null;

    // Borrar la cuenta completa (servidor: src/cuenta.js). Lo de este equipo no se toca, y queda sin dueño para que pueda subir con otra cuenta.
    const askErase = () => cloudCall('/api/cuenta/borrar');
    async function eraseAccount(clave){
        const user = atDoor || currentUser, r = await cloudCall('/api/cuenta/borrar', 'POST', JSON.stringify({ clave })); if(!r.ok) return r;
        call?.remove(); currentUser = null; atDoor = null; owner = false; lastSync = 0; cloudFailed = false; keepYes(user.id, '');
        await inQueue(async () => {
            Nube.forget(user.id); store.compositions.forEach((x) => Nube.unmark(x.project)); saveStore(); window.Studio936TrackRecorder?.forgetCloud?.(); await Respaldo().forget(user.id).catch((e) => console.warn('[Mi nube]', e));
        });
        bump(); return r;
    }

    // Las cuentas (servidor: src/puerta.js). Con los correos prendidos, una cuenta nueva y una contraseña olvidada terminan igual:
    // un código que llega al correo, más la contraseña. El servidor nunca dice si un correo ya tiene cuenta, y aquí tampoco se adivina.
    const ACCOUNT_SAYS = {
        INVALID_EMAIL_OR_PASSWORD:'Correo o contraseña incorrectos.', INVALID_EMAIL:'Revisa el correo: parece incompleto.', PASSWORD_TOO_SHORT:'La contraseña necesita al menos 8 letras o números.', PASSWORD_TOO_LONG:'Esa contraseña es demasiado larga.',
        USER_ALREADY_EXISTS:'Ese correo ya tiene cuenta. Entra con tu contraseña.', USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:'Ese correo ya tiene cuenta. Entra con tu contraseña.', CODIGO:'Ese código no sirve o ya venció. Usa el del último correo, o pide otro.',
        CORREO_FALLA:'Ahora mismo no están saliendo los correos. Intenta de nuevo en unos minutos.', CORREO_APAGADO:'Todavía no se pueden mandar correos desde el estudio.', SIN_SESION:'Tu sesión se cerró. Entra otra vez.'
    };
    async function s936Account(path, body){
        let resp, data;
        try { resp = await fetch(S936_API_BASE + '/api/auth/' + path, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); data = await resp.json().catch(() => null) || {}; }
        catch(_) { throw new Error('No hay conexión con la nube. Revisa tu internet e intenta de nuevo.'); }
        if(resp.ok) return data;
        const wait = Math.ceil((data.wait || 60) / 60), text = resp.status === 429 ? 'Demasiados intentos. Espera ' + (wait > 90 ? Math.ceil(wait / 60) + ' horas' : wait > 1 ? wait + ' minutos' : 'un minuto') + ' y prueba otra vez.' : ACCOUNT_SAYS[data.code] || 'Algo falló. Intenta de nuevo.';
        throw Object.assign(new Error(text), { code: data.code });
    }
    // yes: marcó las dos casillas al crear la cuenta. Si no alcanza a guardarse, permit() se lo pregunta.
    async function s936Entered(data, yes){ if(yes && legal){ atDoor = data.user; if(await acceptLegal()) return data; } await permit(data.user); return data; }
    const s936Login = async (email, password, yes) => s936Entered(await s936Account('sign-in/email', { email, password }), yes);
    // Sin «token» la cuenta todavía no abrió: falta el código.
    async function s936Register(name, email, password, yes){ const data = await s936Account('sign-up/email', { name, email, password }); return data.token ? s936Entered(data, yes) : { needsCode:true }; }
    const s936AskCode = (email) => s936Account('email-otp/request-password-reset', { email });
    async function s936UseCode(email, otp, password, yes){ await s936Account('email-otp/reset-password', { email, otp, password }); return s936Login(email, password, yes); }
    const s936AskMine = () => s936Account('email-otp/send-verification-otp', {});
    async function s936ConfirmMine(otp){ await s936Account('email-otp/verify-email', { otp }); if(currentUser) currentUser = { ...currentUser, emailVerified:true }; bump(); }
    // ¿El estudio ya puede mandar correos? Si no contesta, se vuelve a preguntar la próxima vez.
    let mailReady = false;
    async function s936MailReady(){ if(!mailReady) try { const r = await fetch(S936_API_BASE + '/api/correo', { credentials:'include' }); mailReady = r.ok && (await r.json()).ready === true; } catch(_) {} return mailReady; }

    async function s936Logout(){
        try {
            await fetch(S936_API_BASE + '/api/auth/sign-out', { method: 'POST', credentials: 'include' });
        } catch(_) { /* si falla la petición, igual cerramos sesión localmente */ }
        call?.remove(); currentUser = null; atDoor = null; owner = false; lastSync = 0; cloudFailed = false; Object.assign(Respaldo().state, { things: [], space: null, marks: {}, far: {}, why: '', at: 0 });
        bump();
    }

    // lo guardado en el equipo; nunca se bloquea por un problema de conexión.
    // ---------------------------------------------------------------
    // Al cargar la página: sin esto la sesión solo se reconocía al abrir la
    // Librería, y guardar antes dejaba la canción fuera de la nube.
    setTimeout(s936CheckSession, 0);

    // Qué sube, qué baja y qué se conserva lo decide js/nube.js. Aquí se habla con la nube,
    // siempre de a una cosa a la vez (cloudQueue), y se avisa solo cuando pasa algo.
    const Nube = window.Studio936Nube, Respaldo = () => window.Studio936Respaldo; // Respaldo (js/respaldo.js): los karaokes, los audios y el Estudio
    const SYNC_EVERY = 20 * 1000;
    const SAVE_CHECK = 5000;     // antes de subir un guardado se mira si otro equipo la cambió
    let cloudQueue = Promise.resolve();
    let cloudBusy = false;       // hay algo subiendo o bajando
    let cloudFailed = false;     // el último intento no pudo
    let cloudTimer = null, lastSync = 0;
    const statePrints = new WeakMap(), lostTakes = new Map();
    let takesFailed = false;     // alguna grabación no alcanzó a subir
    // ¿Le faltan grabaciones por subir? Las que ya no tienen audio en este equipo no cuentan.
    const halfUp = (x) => Nube.pending(x).length > (lostTakes.get(x.id) || 0);
    const inQueue = (fn) => { const p = cloudQueue.then(fn, fn); cloudQueue = p.catch((e) => console.warn('nube', e)); return p; };

    async function cloudCall(path, method, body){
        try {
            const resp = await fetch(S936_API_BASE + path, Object.assign({ method: method || 'GET', credentials:'include' },
                body ? { headers:{ 'Content-Type':'application/json' }, body } : {}));
            return { ok:resp.ok, status:resp.status, data:await resp.json().catch(() => null) };
        } catch(_) { return { ok:false, status:0, data:null }; }
    }

    // Sube una canción y anota la huella de lo que quedó arriba.
    // cloudAt: la fecha que tenía cada canción en la nube la última vez que se miró. Se manda al guardar: si otro equipo la cambió en ese instante, el servidor no la pisa («cambio»).
    const cloudAt = new Map(), clash = new Set();
    async function cloudPut(item, isNew){
        const sent = Nube.print(item), id = encodeURIComponent(item.id), body = JSON.stringify(item), who = currentUser && currentUser.id;
        if(!who) return false;
        let r = isNew ? await cloudCall('/api/compositions', 'POST', body) : await cloudCall('/api/compositions/' + id + (cloudAt.has(item.id) ? '?base=' + cloudAt.get(item.id) : ''), 'PUT', body);
        if(r.status === 409 && r.data?.error === 'cambio' && !isNew){ clash.add(item.id); return false; }
        if(!isNew && r.status === 404) r = await cloudCall('/api/compositions', 'POST', body);
        // "Nueva" que en realidad ya había llegado (se cortó la respuesta la vez pasada).
        else if(isNew && !r.ok && r.status) r = await cloudCall('/api/compositions/' + id, 'PUT', body);
        if(r.status === 401 && currentUser && currentUser.id === who){ currentUser = null; bump(); }
        if(r.ok){ clash.delete(item.id); if(r.data?.updated) cloudAt.set(item.id, r.data.updated); else cloudAt.delete(item.id); const book = Nube.open(who); book.base[item.id] = sent; delete book.off[item.id]; Nube.save(book, true); }
        return r.ok;
    }

    // Una vuelta completa: mira la nube, trae lo nuevo, sube lo que falta. Devuelve lo que subió.
    async function cloudRound(){
        await storeReady;
        if(!currentUser) return [];
        const who = currentUser.id, r = await cloudCall('/api/compositions');
        if(!currentUser || currentUser.id !== who) return [];
        if(!r.ok || !r.data || !Array.isArray(r.data.compositions)){
            if(r.status === 401){ currentUser = null; bump(); }
            cloudFailed = true; return [];
        }
        const book = Nube.open(who), todo = Nube.plan(store.compositions, r.data.compositions, book, Nube.others(book));
        cloudAt.clear(); r.data.compositions.forEach((c) => { if(c.updated) cloudAt.set(c.id, c.updated); });
        const push = [], got = [], doubled = [], find = (id) => store.compositions.find(x => x.id === id);
        let changed = false;
        todo.forEach((t) => {
            const mine = find(t.id);
            if(t.do === 'same') book.base[t.id] = Nube.print(mine);
            if(t.do === 'push' || t.do === 'both'){ if(t.cloud) Nube.mergeTakes(t.cloud, mine); }
            if(t.do === 'push') push.push([mine, !!t.isNew]);
            if(t.do === 'add'){ store.compositions.push(t.cloud); book.base[t.id] = Nube.print(t.cloud); got.push(t.cloud); changed = true; }
            if(t.do === 'take'){
                const fresh = getCurrentOpenCompositionId() === t.id && canRefresh();
                Object.assign(mine, t.cloud); book.base[t.id] = Nube.print(mine); got.push(mine); changed = true;
                if(fresh && window.Studio936AppBridge.loadProject(mine.project) !== false){ setCurrentOpenCompositionId(t.id); markSaved(); settle(t.id); s936CloudToast('"' + mine.title + '" se puso al día con lo de tu otro equipo.', true); }
                else if(getCurrentOpenCompositionId() === t.id) s936CloudToast('"' + mine.title + '" cambió en otro equipo. Ábrela de nuevo para ver lo último.', true);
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
        if(changed){ saveStore(); bump(); }
        let failed = 0; const sent = [];
        for(const [item, isNew] of push){
            if(!store.compositions.includes(item)) continue;
            if(await cloudPut(item, isNew)) sent.push(item); else if(clash.has(item.id)) setTimeout(cloudSoon, 0, 400); else failed++;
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

    const busy = (fn) => inQueue(async () => { cloudBusy = true; bump(); try { return await fn(); } finally { cloudBusy = false; bump(); } });

    async function s936SyncCompositionsOnLogin(){
        clearTimeout(cloudTimer);
        const sent = await busy(cloudRound);
        // Las grabaciones de lo que acaba de subir.
        for(const item of sent || []) await s936SyncTakes(item, null);
        // Las que se quedaron a medias otra vez (se cortó el internet mientras subían).
        const state = cloudStates();
        for(const item of store.compositions.slice()) if(!(sent || []).includes(item) && state(item) === 'nube' && halfUp(item)) await s936SyncTakes(item, null, true);
        await checkTakes(); Respaldo().now();
    }

    // Que una grabación diga «en la nube» no basta: una vez por sesión se confirma con el servidor. Si no está y aquí sí, sube otra vez. Si estaba en la papelera y una canción la usa, vuelve.
    let checked = ''; const trackList = async () => { const r = await cloudCall('/api/tracks'); return r.ok && Array.isArray(r.data?.tracks) ? r.data : null; };
    async function checkTakes(){
        const who = currentUser?.id; if(!who || checked === who) return; const d = await trackList(); if(!d || currentUser?.id !== who) return; checked = who;
        const there = new Map(d.tracks.map((t) => [t.id, t])), T = window.Studio936TrackRecorder, state = cloudStates(), again = [];
        for(const item of store.compositions.slice()){
            if(!['nube', 'aqui'].includes(state(item))) continue; let hit = false;
            for(const a of takesIn(item).flatMap(([, t]) => [t, t.original])){
                if(!a?.cloudTrackId || a.audio) continue; const t = there.get(a.cloudTrackId); if(t && !t.gone) continue;
                if(t) await cloudCall('/api/tracks/' + encodeURIComponent(t.id) + '/vuelve', 'POST'); else if(await T?.localAudio?.(a.id)){ a.savedToCloud = false; a.cloudTrackId = a.cloudFileUrl = null; hit = true; }
            }
            if(hit){ item.updated = Date.now(); again.push(item); }
        }
        if(again.length){ saveStore(); for(const item of again){ if(isOpenSong(item.id)) window.Studio936TrackRecorder.unsure?.(new Set(takesIn(item).flatMap(([, t]) => [t, t.original]).filter((a) => a && !a.cloudFileUrl).map((a) => a.id))); await s936SyncTakes(item, null, true); } }
    }

    // Guardar: si hace rato no se mira la nube, primero se revisa que otro equipo no la haya cambiado.
    async function s936UpdateCloudComposition(item, quiet){
        if(navigator.onLine === false){ if(!quiet) s936CloudToast('"' + (item.title || 'La canción') + '" quedó guardada en este equipo. Con tu cuenta, sube sola al volver el internet.', true); return false; }
        if(!currentUser){ if(!quiet) s936CloudToast('"' + (item.title || 'La canción') + '" quedó guardada en este equipo. ' + (atDoor ? 'Falta tu sí a los términos para tenerla también en la nube.' : 'Inicia sesión para tenerla también en la nube.'), false); return false; }
        return busy(async () => {
            await storeReady;
            if(Date.now() - lastSync > SAVE_CHECK) await cloudRound();
            if(!currentUser || !store.compositions.includes(item)) return false;
            const book = Nube.open(currentUser.id);
            if(Nube.others(book).has(item.id)){ s936CloudToast('"' + item.title + '" es de otra cuenta. Duplícala para tenerla en la tuya.', false); return false; }
            if(book.base[item.id] === Nube.print(item)) return true;
            let ok = await cloudPut(item, !book.base[item.id] && !book.off[item.id]);
            if(!ok && clash.delete(item.id)){ await cloudRound(); ok = store.compositions.every((x) => x.project !== item.project || cloudStates()(x) === 'nube'); }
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
            if(cloudFailed || takesFailed || store.compositions.some(x => state(x) === 'nube' && halfUp(x)) || Nube.open(currentUser.id).gone.length || store.compositions.some(x => state(x) === 'aqui')) s936SyncCompositionsOnLogin(); else Respaldo().soon();
        }, ms || 1500);
    }

    window.addEventListener('online', () => currentUser ? cloudSoon(800) : s936CheckSession());
    // Al volver a la aplicación se mira si otro equipo guardó algo.
    document.addEventListener('visibilitychange', () => { if(!document.hidden && currentUser && Date.now() - lastSync > SYNC_EVERY) s936SyncCompositionsOnLogin(); });
    setInterval(() => { if(document.hidden) return; if(navigator.onLine === false) return; if(noAnswer) s936CheckSession(); else if(cloudFailed || takesFailed) cloudSoon(1); }, 60000);

    // Una sola línea: qué está a salvo y qué falta.
    function cloudInfo(){
        const state = cloudStates(), n = store.compositions.filter((x) => state(x) === 'aqui' || (currentUser && state(x) === 'nube' && halfUp(x))).length, songs = (k) => k === 1 ? '1 canción' : k + ' canciones';
        const kind = cloudBusy || Respaldo().state.phase === 'sube' ? 'sube' : n ? 'aqui' : 'nube', count = store.compositions.length;
        const S = Respaldo().state, more = Object.values(S.marks).filter((m) => ['aqui', 'sube', 'lleno', 'falla'].includes(m)).length;   // karaokes, audios y Estudio
        const text = navigator.onLine === false ? 'Sin internet. Todo se guarda en este equipo; con tu cuenta, sube solo al volver.'
            : atDoor ? 'Falta tu sí a los términos para guardar en la nube.'
            : !count ? (currentUser ? 'Tus canciones se guardan en este equipo y en la nube.' : 'Tus canciones se guardan en este equipo.')
            : cloudBusy ? 'Poniendo al día la nube…'
            : !currentUser ? (n ? songs(n) + ' solo en este equipo.' : 'Entra para seguir guardando en la nube.')
            : n ? songs(n) + ' sin subir. Se intenta solo.' : S.phase === 'sube' ? 'Subiendo tus audios…' : S.why === 'lleno' ? 'Tu nube está llena.' : more ? (more === 1 ? '1 cosa' : more + ' cosas') + ' sin subir. Mira «Mi nube».' : 'Todo está en la nube.';
        return { kind, text, state, user: currentUser, waiting: atDoor, todo: n };
    }

    // El aviso de arriba, siempre a la vista: ¿lo que hay está a salvo? guardar: la canción abierta tiene cambios; falta: se intenta solo; lejos: sin internet.
    let openDirty = false, dirtyAt = 0;
    function sync(){
        const c = cloudInfo(), R = Respaldo().state, l = Object.values(R.marks), count = (...k) => l.filter((m) => k.includes(m)).length, off = navigator.onLine === false || noAnswer, left = c.todo + (currentUser ? count('aqui', 'sube', 'falla') : 0), things = (n) => n === 1 ? '1 cosa' : n + ' cosas', T = window.Studio936TrackRecorder;
        if(T?.isRecordingActive?.()) return { kind:'graba', text:'Grabando', long:'Lo que grabas va quedando en el disco cada dos segundos.' };
        if(Date.now() - dirtyAt > 3500 && !window.Studio936AppBridge?.isMainPlaying?.()){ dirtyAt = Date.now(); openDirty = !isSaved() && !isSample(); }
        if(openDirty) return { kind:'guardar', text:'Sin guardar', long:'La canción abierta tiene cambios. Están en este equipo: toca aquí para guardarlos en tu Librería' + (currentUser ? ' y en la nube.' : '.') };
        if(off) return { kind:'lejos', text:left ? left + ' por subir' : 'Sin internet', long:'Sin conexión con la nube. Todo queda guardado en este equipo y, con tu cuenta, sube solo cuando vuelva el internet.' };
        if(!currentUser) return { kind:'cuenta', text:'Solo aquí', long:'Todo se guarda en este equipo. Entra a tu cuenta para tenerlo también en la nube.' };
        if(R.why === 'lleno' || count('lleno')) return { kind:'mal', text:'Nube llena', long:'Lo que no cupo sigue en este equipo. Mira «Mi nube».' };
        if(cloudBusy || R.phase === 'sube' || R.phase === 'trae') return { kind:'sube', text:left ? 'Subiendo ' + left : 'Revisando', long:'Puedes seguir trabajando. Si cierras, sigue después donde iba.' };
        if(left || cloudFailed || takesFailed) return { kind:'falta', text:(left || 1) + ' por subir', long:things(left || 1) + ' por subir. Se intenta solo; mientras tanto está en este equipo.' };
        if(count('elige')) return { kind:'escoge', text:'Escoge', long:things(count('elige')) + ' muy grande: escoge si se queda solo en este computador o también va a la nube.' };
        const only = count('solo'); return { kind:'salvo', text:'Sincronizado', long:'Todo está en la nube' + (only ? ', menos ' + things(only) + ' que dejaste solo en este computador.' : '.') };
    }
    setInterval(() => { if(!document.hidden) bump(); }, 4000);

    // La papelera de las grabaciones de los canales.
    async function binnedTakes(){ const d = currentUser && await trackList(); return d ? d.tracks.filter((t) => t.gone).map((t) => ({ ...t, song:store.compositions.find((c) => c.id === t.song)?.title || '' })) : []; }
    async function takeBack(t){
        let blob; try { const r = await fetch(S936_API_BASE + '/api/tracks/' + encodeURIComponent(t.id) + '/file', { credentials:'include' }); if(!r.ok) throw 0; blob = await r.blob(); } catch(_) { throw { code:'red' }; }
        const r = await addAudio({ title:'Recuperada · ' + (t.label || 'Grabación'), blob, dur:t.dur }); if(!r.kept) throw { code:'lugar' }; await takeErase(t.id).catch(() => {}); return r.id;
    }
    async function takeErase(id){ const r = await cloudCall('/api/tracks/' + encodeURIComponent(id) + '?ya=1', 'DELETE'); if(!r.ok) throw { code:r.status === 409 ? 'en_uso' : 'red' }; }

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

    function youtubeThumbUrl(url){
        const id = youtubeVideoId(url);
        return id ? 'https://img.youtube.com/vi/' + id + '/mqdefault.jpg' : null;
    }

    // ---------------------------------------------------------------
    // Cambio 188: modelo "Álbum" tipo Spotify — el compositor (Val) saca
    // álbumes uno tras otro, trabaja en UNO activo a la vez ("álbum de
    // trabajo"), cada álbum tiene su propia carátula diseñada por él.
    // Es DISTINTO de .playlists (muchos-a-muchos, libre): una composición
    // pertenece a UN álbum a la vez (o a ninguno), como un lanzamiento real.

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
    let bigRev = 0; // hasta dónde va la copia grande
    // El navegador se llenó y hay que anotar una grabación: la copia rápida de la Librería deja su lugar, si la grande ya la tiene.
    const makeRoom = () => { if(!localStorage.getItem(STORE_KEY)) return false; if(bigRev < readRev()){ keepBig(readRev(), JSON.stringify(store), true); return false; } localStorage.removeItem(STORE_KEY); return true; };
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
            await Nube.keep(rev, text); bigRev = Math.max(bigRev, rev);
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
        try { big = await Nube.restore(); bigRev = big?.rev || 0; } catch(_) {}
        try {
            const quickMissing = !localStorage.getItem(STORE_KEY);
            if(big && big.text && (quickMissing || big.rev > readRev())){
                const full = tidyStore(JSON.parse(big.text));
                ['compositions','audios','youtube','radio','stagePosts','albums'].forEach((k) => store[k].forEach((x) => {
                    const i = full[k].findIndex(y => y.id === x.id);
                    if(i < 0){ if(storeTouched) full[k].push(x); } else if((x.updated || 0) > (full[k][i].updated || 0)) full[k][i] = x;
                }));
                store = full;
                bump();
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
        try { store = tidyStore(JSON.parse(text)); bump(); } catch(_) {}
    });

    // Cambio 203: listas usadas SOLO por un tipo de ítem (ej. solo tus MP3)
    // — para que el filtro de Audio MP3 no mezcle listas creadas desde
    // Mini Rockola o Composiciones.
    function playlistsUsedBy(list){
        const set = new Set();
        (list || []).forEach((item) => { (item.playlists || []).forEach((p) => { if(p) set.add(p); }); });
        return Array.from(set).sort((a,b)=>a.localeCompare(b));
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


    // ---------------------------------------------------------------
    // Álbumes: cada canción o audio está en uno o en ninguno. «order» es el orden de las canciones.
    // ---------------------------------------------------------------
    function getAlbum(id){ return id ? store.albums.find(a => a.id === id) || null : null; }
    function albumSongs(id){
        const all = [...store.compositions.map((item) => ({ kind:'compositions', id:item.id, item })), ...store.audios.filter((x) => !x.made).map((item) => ({ kind:'audios', id:item.id, item }))].filter((x) => x.item.albumId === id);
        const order = getAlbum(id)?.order || [], at = (x) => { const i = order.indexOf(x.id); return i < 0 ? 1e6 : i; };
        return all.sort((a, b) => at(a) - at(b));
    }
    function createAlbum(name, art){
        const album = { id: uid('al'), name: name || 'Álbum sin nombre', cover: null, createdAt: Date.now(), order: [] };
        if(art) album.art = art;
        store.albums.unshift(album); saveStore(); bump(); return album;
    }
    async function deleteAlbum(id){
        const a = getAlbum(id);
        if(!a) return false;
        if(!await s936Confirm('¿Borrar el álbum "' + a.name + '"? Sus canciones no se borran.')) return false;
        store.albums = store.albums.filter(x => x.id !== id);
        [...store.compositions, ...store.audios].forEach((c) => { if(c.albumId === id) c.albumId = null; });
        if(store.activeAlbumId === id) store.activeAlbumId = null;
        dropFace(id); Respaldo().gone('album', id); saveStore(); bump(); return true;
    }
    function toAlbum(kind, id, albumId){
        const item = find(kind, id); if(!item) return;
        const was = getAlbum(item.albumId), now = getAlbum(albumId);
        if(was && was.order) was.order = was.order.filter((x) => x !== id);
        item.albumId = now ? now.id : null;
        if(now) now.order = [...albumSongs(now.id).map((x) => x.id).filter((x) => x !== id), id];
        saveStore(); bump();
    }
    // Las canciones nuevas del estudio caen solas en el álbum en que se está trabajando.
    function workAlbum(id){ store.activeAlbumId = id || null; saveStore(); bump(); }
    function moveInAlbum(albumId, id, step){
        const a = getAlbum(albumId), list = albumSongs(albumId).map((x) => x.id), i = list.indexOf(id), j = i + step;
        if(!a || i < 0 || j < 0 || j >= list.length) return;
        list.splice(j, 0, list.splice(i, 1)[0]); a.order = list; saveStore(); bump();
    }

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

    // ---------------------------------------------------------------
    // Los archivos de audio y las portadas propias, guardados en este equipo (IndexedDB). Así siguen ahí al volver a entrar.
    // ---------------------------------------------------------------
    const mediaBase = new Promise((ok, no) => { const r = indexedDB.open('s936_library_media', 1); r.onupgradeneeded = () => ['audio', 'faces', 'waves'].forEach((n) => r.result.createObjectStore(n)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); mediaBase.catch(() => {});
    async function media(name, mode, f){ const t = (await mediaBase).transaction(name, mode), q = f(t.objectStore(name)); return new Promise((ok, no) => { t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); }
    const audioObjectURLs = {}, faces = {}, waves = {};   // faces: { url, video }
    const hasAudio = new Set();                            // qué audios están en este equipo
    let mediaRead = false;
    (async () => {
        try {
            (await media('audio', 'readonly', (s) => s.getAllKeys())).forEach((k) => hasAudio.add(k));
            const keys = await media('faces', 'readonly', (s) => s.getAllKeys()), all = await media('faces', 'readonly', (s) => s.getAll());
            keys.forEach((k, i) => { if(!faces[k]) faces[k] = { url: URL.createObjectURL(all[i]), video: /^video\//.test(all[i].type) }; });
        } catch(e) { console.warn('Librería: no se pudieron leer los audios guardados', e); }
        mediaRead = true; bump();
    })();
    async function keepAudio(id, blob){
        if(audioObjectURLs[id]) try { URL.revokeObjectURL(audioObjectURLs[id]); } catch(_) {}
        audioObjectURLs[id] = URL.createObjectURL(blob); hasAudio.add(id); delete waves[id];
        try { await media('audio', 'readwrite', (s) => s.put(blob, id)); media('waves', 'readwrite', (s) => s.delete(id)).catch(() => {}); navigator.storage?.persist?.().catch(() => {}); return true; }
        catch(_) { s936CloudToast('No hay espacio en este equipo para guardar ese audio. Suena ahora, pero al cerrar se pierde.', false); return false; }
    }
    // La dirección para tocarlo: la de ahora, la guardada en el equipo o la de la carpeta que eligió la persona.
    // Las sesiones largas de la aplicación viven en el disco de la persona y se leen de ahí, por Studio936Disco.
    const Disco = () => window.Studio936Disco, inDisk = (id) => Disco() && store.audios.find((x) => x.id === id)?.disk;
    async function audioUrl(id){
        const d = inDisk(id); if(d && await Disco().esta(d.id).catch(() => false)) return Disco().url(d.id);
        if(audioObjectURLs[id]) return audioObjectURLs[id];
        let blob = null; try { blob = await media('audio', 'readonly', (s) => s.get(id)); } catch(_) {}
        if(!blob) try {
            const song = store.audios.find((x) => x.id === id), dir = song && song.diskFileName && await window.Studio936SuiteProStructure?.getLibraryAudioDirHandle?.();
            if(dir){ blob = await (await dir.getFileHandle(song.diskFileName)).getFile(); media('audio', 'readwrite', (s) => s.put(blob, id)).catch(() => {}); }
        } catch(_) {}
        // Está en la nube y no en este equipo: se trae ahora, y queda.
        if(!blob && Respaldo().isFar('audio', id)){ const t = store.audios.find((x) => x.id === id)?.title || 'el audio'; s936CloudToast('Trayendo «' + t + '» de tu nube…', true); blob = await Respaldo().file('audio', id); if(!blob) s936CloudToast('No pude traer «' + t + '». ' + (navigator.onLine === false ? 'Vuelve a tocarlo cuando haya internet.' : 'Prueba otra vez.'), false); }
        if(!blob) return null;
        hasAudio.add(id); return audioObjectURLs[id] = audioObjectURLs[id] || URL.createObjectURL(blob);
    }
    function dropAudio(id){
        if(audioObjectURLs[id]) try { URL.revokeObjectURL(audioObjectURLs[id]); } catch(_) {}
        delete audioObjectURLs[id]; delete waves[id]; hasAudio.delete(id);
        media('audio', 'readwrite', (s) => s.delete(id)).catch(() => {}); media('waves', 'readwrite', (s) => s.delete(id)).catch(() => {});
    }
    function dropFace(id){ if(faces[id]){ URL.revokeObjectURL(faces[id].url); Respaldo().gone('portada', id); } delete faces[id]; media('faces', 'readwrite', (s) => s.delete(id)).catch(() => {}); bump(); }
    // La foto se guarda en un tamaño que se ve nítido en grande sin ocupar de más. El video corto, tal cual.
    async function setFace(id, file){
        let blob = file;
        if(!/^video\//.test(file.type)) try {
            const b = await createImageBitmap(file), k = Math.min(1, 1200 / Math.max(b.width, b.height)), c = document.createElement('canvas');
            c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
            blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .86));
        } catch(_) { await s936Alert('No pude abrir esa imagen. Prueba con una foto JPG o PNG.'); return false; }
        if(faces[id]) URL.revokeObjectURL(faces[id].url);
        faces[id] = { url: URL.createObjectURL(blob), video: /^video\//.test(blob.type) }; bump();
        try { await media('faces', 'readwrite', (s) => s.put(blob, id)); Respaldo().soon(); } catch(_) { s936CloudToast('No hay espacio en este equipo para guardar esa portada.', false); }
        return true;
    }
    // La canción dibujada: 400 alturas de 0 a 1. Se mide una vez y queda guardada.
    const peaks = (b) => { const x = b.getChannelData(0), n = 400, step = x.length / n, out = []; for(let i = 0; i < n; i++){ let s = 0, c = 0; for(let j = Math.floor(i * step); j < Math.floor((i + 1) * step); j++){ s += x[j] * x[j]; c++; } out.push(Math.sqrt(s / Math.max(1, c))); } const top = Math.max(...out, 1e-6); return out.map((v) => Math.round(v / top * 100) / 100); };
    const measuring = new Set();
    async function measure(id){
        if(waves[id] || measuring.has(id)) return; measuring.add(id);
        try {
            let w = await media('waves', 'readonly', (s) => s.get(id)).catch(() => null);
            if(!w && inDisk(id)) return; if(!w){ const url = await audioUrl(id); if(!url) return; w = peaks(await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await (await fetch(url)).arrayBuffer())); media('waves', 'readwrite', (s) => s.put(w, id)).catch(() => {}); }
            waves[id] = w; bump();
        } catch(_) {} finally { measuring.delete(id); }
    }

    // ---------------------------------------------------------------
    // Sonar: una sola cosa a la vez, venga de donde venga
    // ---------------------------------------------------------------
    let now = null;                 // { kind, id } de lo que está puesto
    let status = 'idle', why = '';  // idle | loading | playing | paused | error
    let queue = [], context = [], again = false, turn = 0;
    let volume = Math.max(0, Math.min(100, Number(localStorage.getItem(VOLUME_KEY) ?? 80)));
    let audioEl = null, radioEl = null, stems = null, audioCtx = null, analyser = null, job = null;
    const find = (kind, id) => (kind === 'karaokes' ? karaokeList || [] : store[kind] || []).find((x) => x.id === id) || null;
    const isNow = (kind, id) => !!now && now.kind === kind && now.id === id;
    const setStatus = (s, text) => { status = s; why = text || ''; bump(); };
    const isFile = () => !!now && (now.kind === 'compositions' || now.kind === 'audios');

    function ensureAudio(){
        if(audioEl) return audioEl;
        audioEl = new Audio(); audioEl.volume = volume / 100;
        const on = (n, f) => audioEl.addEventListener(n, () => { if(isFile()) f(); });
        on('playing', () => { setStatus('playing'); hear(); }); on('waiting', () => setStatus('loading'));
        on('pause', () => { if(!audioEl.ended && status !== 'error') setStatus('paused'); });
        on('ended', finished); on('error', () => { if(audioEl.getAttribute('src')) setStatus('error', 'No pude abrir este audio. Prueba con un MP3, WAV o M4A.'); });
        on('loadedmetadata', () => { const x = store.audios.find((a) => a.id === audioEl.dataset.id), d = audioEl.duration; if(x && isFinite(d) && Math.abs((x.dur || 0) - d) > .5){ x.dur = Math.round(d * 10) / 10; saveStore(); } bump(); });
        return audioEl;
    }
    // Los colores y el disco se mueven con el sonido de verdad. YouTube y las radios no dejan mirar el suyo.
    function hear(){
        try {
            if(!audioCtx){ audioCtx = new (window.AudioContext || window.webkitAudioContext)(); analyser = audioCtx.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = .72; audioCtx.createMediaElementSource(audioEl).connect(analyser); analyser.connect(audioCtx.destination); }
            if(audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        } catch(_) {}
    }
    const L = { bajo:0, medio:0, agudo:0, bins:null, real:false }; let topL = .35, seen = 0;
    function levels(){
        const t = performance.now(); if(t - seen < 8) return L; seen = t;
        const a = now && status === 'playing' ? (isFile() ? analyser : now.kind === 'karaokes' ? stems && stems.analyser : null) : null;
        L.real = !!a; if(!a){ L.bajo *= .9; L.medio *= .9; L.agudo *= .9; if(L.bins) for(let i = 0; i < L.bins.length; i++) L.bins[i] *= .9; return L; }
        if(!L.bins || L.bins.length !== a.frequencyBinCount) L.bins = new Uint8Array(a.frequencyBinCount);
        a.getByteFrequencyData(L.bins); const hz = a.context.sampleRate / a.fftSize, band = (from, to) => { let s = 0, n = 0; for(let i = Math.max(1, Math.round(from / hz)); i <= to / hz; i++){ s += L.bins[i]; n++; } return s / Math.max(1, n) / 255; };
        const b = band(40, 170), m = band(300, 2200), h = band(3500, 11000); topL = Math.max(topL * .9992, b, .3);
        L.bajo = Math.min(1, Math.max(0, b / topL - .45) / .55); L.medio = Math.min(1, m / topL * 1.1); L.agudo = Math.min(1, h / topL * 1.7); return L;
    }

    function silence(but){
        if(but !== 'file' && audioEl && !audioEl.paused) audioEl.pause();
        if(but !== 'radio' && radioEl && !radioEl.paused) radioEl.pause();
        if(but !== 'stems' && stems) stems.pause();
        if(but !== 'youtube' && ytPlayer) try { ytPlayer.pauseVideo(); } catch(_) {}
        if(!but && status === 'loading'){ turn++; status = 'idle'; bump(); } // lo que venía cargando ya no arranca
    }
    // Lo que suene en el estudio se calla: van a sonar cosas de aquí.
    function studioQuiet(){
        try { window.Studio936Practica?.stop(); } catch(_) {} try { window.Studio936SuiteProChart?.stopChartRhythmConsole?.({}); } catch(_) {}
        try { if(window.Studio936AppBridge?.isMainPlaying?.()) window.Studio936AppBridge.stopPlayback(); } catch(_) {}
    }
    // list: lo que hay alrededor en la pantalla, para ⏮, ⏭ y seguir solo.
    async function play(kind, id, list){
        if(list) context = list.map((x) => ({ kind:x.kind, id:x.id }));
        if(isNow(kind, id) && status !== 'error' && status !== 'idle') return toggle();
        const item = find(kind, id); if(!item) return;
        const mine = ++turn, way = kind === 'radio' ? 'radio' : kind === 'youtube' ? 'youtube' : kind === 'karaokes' ? 'stems' : 'file';
        if(way === 'file'){
            let audio = kind === 'compositions' ? item.previewAudioId : id, url = audio && await audioUrl(audio);
            if(mine !== turn) return;
            if(!url && kind === 'compositions' && originOf(item)){ audio = await ownSound(item); url = audio && await audioUrl(audio); if(mine !== turn) return; }
            if(!url) return ask({ type: kind === 'compositions' ? 'sound' : 'lost', id });
            studioQuiet(); silence('file'); const el = ensureAudio(); now = { kind, id }; el.dataset.id = audio; setStatus('loading');
            el.src = url; measure(audio); el.play().catch((e) => { if(mine === turn && e.name !== 'AbortError') setStatus(e.name === 'NotAllowedError' ? 'paused' : 'error', e.name === 'NotAllowedError' ? '' : 'No pude abrir este audio. Prueba con un MP3, WAV o M4A.'); });
            return;
        }
        studioQuiet(); silence(); now = { kind, id }; setStatus('loading');
        if(way === 'stems'){
            try { for(let go = 0; go < 2; go++){ const r = await stems.load(item, () => mine === turn); if(mine !== turn) return; waves[id] = r.wave; stems.volume(volume / 100); stems.gains(mixOf(item).map((x) => x.off ? 0 : x.v)); try { await stems.play(); break; } catch(e) { if(go || mine !== turn) throw e; } } }
            catch(e) { if(mine === turn && e?.gone) setStatus('idle'); else if(mine === turn){ if(!e?.says) console.warn('Librería', e); setStatus('error', e?.says || 'No pude abrir este karaoke.'); } }
        } else if(way === 'radio') playRadio(item, mine); else { ytAutoplayNext = true; showYoutube(item); }
    }
    function toggle(){
        if(!now) return;
        if(status === 'error') { const n = now; now = null; return play(n.kind, n.id); }
        const stop = status === 'playing' || status === 'loading'; if(!stop) studioQuiet();
        if(now.kind === 'youtube'){ try { stop ? ytPlayer.pauseVideo() : ytPlayer.playVideo(); } catch(_) {} }
        else if(now.kind === 'radio'){ if(stop) radioEl.pause(); else playRadio(find('radio', now.id), ++turn); }
        else if(now.kind === 'karaokes'){ if(stop) stems.pause(); else stems.play().catch(() => { const n = now; now = null; if(n) play(n.kind, n.id); }); }
        else if(stop) audioEl.pause(); else audioEl.play().catch(() => {});
    }
    function at(){ if(!now) return 0; try { return now.kind === 'youtube' ? Number(ytPlayer?.getCurrentTime?.() || 0) : now.kind === 'radio' ? 0 : now.kind === 'karaokes' ? stems.at() : audioEl.currentTime || 0; } catch(_) { return 0; } }
    function dur(){ if(!now) return 0; try { return now.kind === 'youtube' ? Number(ytPlayer?.getDuration?.() || 0) : now.kind === 'radio' ? 0 : now.kind === 'karaokes' ? find('karaokes', now.id)?.dur || 0 : isFinite(audioEl.duration) ? audioEl.duration : store.audios.find((a) => a.id === audioEl.dataset.id)?.dur || 0; } catch(_) { return 0; } }
    function seek(t){ const s = Math.max(0, Math.min(dur() || 0, t)); if(!now || now.kind === 'radio') return; if(now.kind === 'youtube') try { ytPlayer.seekTo(s, true); } catch(_) {} else if(now.kind === 'karaokes') stems.seek(s); else audioEl.currentTime = s; bump(); }
    // ¿Puede sonar sin preguntar nada? Para no detenerse a mitad de una lista.
    const ready = (x) => { const item = find(x.kind, x.id); return !!item && (x.kind === 'compositions' ? !!originOf(item) || hasAudio.has(item.previewAudioId) || !!audioObjectURLs[item.previewAudioId] : x.kind === 'audios' ? (Disco() && item.disk && !Disco().falta(item.disk.id)) || hasAudio.has(x.id) || !!audioObjectURLs[x.id] : true); };
    function step(d){
        if(d > 0 && queue.length){ const n = queue.shift(); return play(n.kind, n.id); }
        if(d < 0 && at() > 3 && now.kind !== 'radio') return seek(0);
        const list = context.filter((x) => ready(x) || isNow(x.kind, x.id)), i = now ? list.findIndex((x) => isNow(x.kind, x.id)) : -1; if(!list.length) return;
        const n = list[(i + d + list.length) % list.length]; if(isNow(n.kind, n.id)) return seek(0); play(n.kind, n.id);
    }
    function finished(){
        if(again){ seek(0); return now.kind === 'karaokes' ? stems.play() : now.kind === 'youtube' ? ytPlayer?.playVideo() : audioEl.play().catch(() => {}); }
        if(queue.length) return step(1);
        const list = context.filter(ready), i = now ? list.findIndex((x) => isNow(x.kind, x.id)) : -1;
        if(now.kind !== 'youtube' && i >= 0 && i < list.length - 1) return play(list[i + 1].kind, list[i + 1].id);
        setStatus('paused');
    }
    function enqueue(kind, id){ const i = queue.findIndex((x) => x.kind === kind && x.id === id); if(i < 0) queue.push({ kind, id }); else queue.splice(i, 1); bump(); return i < 0; }
    function setVolume(v){
        volume = Math.max(0, Math.min(100, Math.round(v))); try { localStorage.setItem(VOLUME_KEY, volume); } catch(_) {}
        if(audioEl) audioEl.volume = volume / 100; if(radioEl) radioEl.volume = volume / 100; if(stems) stems.volume(volume / 100); try { ytPlayer?.setVolume?.(volume); } catch(_) {} bump();
    }
    // El volumen de cada instrumento de un karaoke, aparte del que se usa para cantar.
    const mixOf = (song) => song.stems.map((s, i) => ({ v:1, off:false, ...(song.mezcla || {})[i] }));
    function setMix(i, x){
        const song = now && now.kind === 'karaokes' && find('karaokes', now.id); if(!song) return;
        song.mezcla = Object.fromEntries(mixOf(song).map((m, k) => [k, k === i ? { ...m, ...x } : m]));
        stems.gains(mixOf(song).map((m) => m.off ? 0 : m.v)); window.Studio936KaraokeDaw.change(song.id, { mezcla: song.mezcla }).catch(() => {}); bump();
    }

    // El audio de una composición, hecho con los instrumentos del estudio. Solo se puede con la canción abierta en el editor.
    // Una canción que nació de un karaoke o de un audio ya trae su sonido: suena la grabación original, sin preguntar.
    const takesIn = (item) => Object.entries(item.project?.canales?.takes || {}).flatMap(([k, l]) => (l || []).filter(Boolean).map((t) => [k, t]));
    // De dónde nació. Null si además tiene grabaciones propias: ahí la original ya no es la canción completa.
    function originOf(item){
        const from = new Set(takesIn(item).map(([, t]) => /^(karaoke|audio)_(.+?)_\d+(_resta)?$/.exec(t.audio || '')).map((m) => m ? m[1] + ' ' + m[2] : '')); if(from.size !== 1) return null;
        const [kind, id] = [...from][0].split(' '); return id ? { kind, id } : null;
    }
    // La canción del DAW que ya se hizo con este karaoke o este audio: la última que se trabajó.
    const bornFrom = (kind, id) => store.compositions.filter((c) => takesIn(c).some(([, t]) => String(t.audio || '').startsWith(kind + '_' + id + '_'))).sort((a, b) => (isOpenSong(b.id) - isOpenSong(a.id)) || (b.updated || 0) - (a.updated || 0))[0] || null; // si una de ellas ya está abierta, es esa
    // El karaoke que ya se hizo con este audio. Los de antes no lo tienen anotado: se reconocen por su nombre, su artista y lo que duran.
    const isSplit = (k) => !!k && k.stems.length > 1, same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
    const karaokeOf = (a) => (karaokeList || []).filter((k) => k.from ? k.from === a.id : same(k.title, a.title) && same(k.artist, a.author) && (!a.dur || Math.abs(a.dur - k.dur) < 1.5)).sort((x, y) => isSplit(y) - isSplit(x))[0] || null;
    // Lo que cambia cómo suena: los pedazos y los volúmenes de sus canales. Los acordes sugeridos van en silencio y no cuentan hasta que se prenden.
    const soundPrint = (item) => { const mix = item.project?.canales?.mix?.['*'] || {}, lanes = [...new Set(takesIn(item).map(([, t]) => t.instrument))].concat('chart').sort(); return JSON.stringify([takesIn(item).map(([k, t]) => [k, t.audio || t.id, (t.clips || []).map((c) => [c.startSec, c.endSec, !!c.deleted, c.bar || 0])]), lanes.map((l) => { const m = mix[l] || {}; return [l, !!m.muted, !!m.solo, m.volume ?? .8]; })]); };
    async function ownSound(item){
        const from = originOf(item); if(!from || karaokeBusy) return null;
        if(from.kind === 'audio'){ if(!store.audios.some((a) => a.id === from.id) || !await audioUrl(from.id)) return null; item.previewAudioId = from.id; saveStore(); return from.id; }
        karaokeBusy = { id:item.id, text:'Preparando su sonido', part:0 }; bump();
        try {
            const keys = [...new Set(takesIn(item).map(([, t]) => t.audio))], made = await window.Studio936KaraokeDaw.whole(from.id, keys, (part) => { if(karaokeBusy){ karaokeBusy.part = part; bump(); } }); if(!made) return null;
            const id = uid('a'), first = takesIn(item)[0][1], bar = 240 / (item.project.bpm || 95), lead = first.startSec - first.clips[0].startSec, old = store.audios.find((x) => x.made === item.id); let at = -lead;
            const parts = (item.project.arrangement || []).map((p) => { const a = Math.max(0, at); at += p.bars * bar; return { key:p.section, label:p.label, at:a, dur:Math.max(0, Math.min(at, made.dur) - a) }; }).filter((p) => p.dur > 0);
            await keepAudio(id, made.blob); if(old){ store.audios = store.audios.filter((x) => x !== old); dropAudio(old.id); }
            store.audios.push({ id, title:item.title, author:item.author || '', fileName:item.title, genre:item.genre || '', playlists:[], addedAt:Date.now(), made:item.id, own:soundPrint(item), parts, dur:made.dur });
            item.previewAudioId = id; saveStore(); return id;
        } catch(e) { console.warn('ownSound', e); return null; } finally { karaokeBusy = null; bump(); }
    }
    async function makeSound(id){
        const item = store.compositions.find((x) => x.id === id), E = window.Studio936Exportar; if(!item || job) return;
        if(getCurrentOpenCompositionId() !== id){
            if(!await openComposition(id)) return;
            s936CloudToast('Haciendo el audio de «' + item.title + '». Espera un momento.', true); await new Promise((r) => setTimeout(r, 1500));
        }
        job = { id, part:0 }; bump();
        try {
            silence(); const plan = E.plan(), made = await E.make('cancion', (p) => { if(job){ job.part = p; bump(); } }), old = store.audios.find((x) => x.made === id), aid = uid('a');
            if(old){ store.audios = store.audios.filter((x) => x !== old); dropAudio(old.id); }
            await keepAudio(aid, made.blob);
            store.audios.push({ id:aid, title:item.title, author:item.author || '', fileName:made.name, genre:item.genre || '', playlists:[], addedAt:Date.now(), made:id, of:Nube.printSong(item.project), parts:plan.spans.map((s) => ({ key:s.key, label:s.label, at:s.at, dur:s.dur })), dur:plan.total });
            item.previewAudioId = aid; saveStore(); job = null; open(); play('compositions', id);
        } catch(e) { console.warn('audio de la canción', e); await s936Alert(e?.message === 'vacia' || e?.message === 'muda' ? 'Esta canción todavía no tiene nada que suene. Ponle acordes o graba un canal.' : 'No pude hacer el audio. Prueba otra vez.'); }
        job = null; bump();
    }
    // Un audio hecho aquí mismo (la mezcla de la consola de DJ): queda en Audios.
    async function addAudio({ title, author, blob, dur, bpm, mix, file }){
        const id = uid('a'), item = { id, title, author:author || '', fileName:file || title + '.wav', genre:'', playlists:[], addedAt:Date.now(), dur, bpm, mix }; const kept = await keepAudio(id, blob); store.audios.unshift(item); saveStore(); bump(); return { id, kept };
    }
    // Una sesión que ya está en el disco: solo su ficha y su dibujo.
    function addSession(x, wave){ const item = { id:uid('a'), author:'', fileName:x.title + '.wav', genre:'', playlists:[], addedAt:Date.now(), mix:true, ...x }; store.audios.unshift(item); waves[item.id] = wave; media('waves', 'readwrite', (s) => s.put(wave, item.id)).catch(() => {}); saveStore(); bump(); return item; }
    // Ponerle a una composición un audio que ya se tiene.
    function linkAudio(id, audioId){ const item = store.compositions.find((x) => x.id === id); if(!item) return; item.previewAudioId = audioId; saveStore(); tryWriteCompositionJsonToConfiguredFolder(item); if(isNow('compositions', id)) now = null; play('compositions', id); }
    const audioLinkedComposition = (audioId) => store.compositions.find((c) => c.previewAudioId === audioId) || null;

    // ---------------------------------------------------------------
    // Búsqueda (Escenario) y menús que no son de React
    // ---------------------------------------------------------------


    // Cambio 201: cuál composición quedó "actual" (la que se abrió por
    // última vez) — se guarda para cuando el guardado real del editor
    // (todavía pendiente de limpiar del otro lado, según nos dijiste)
    // decida actualizar esta misma en vez de crear una copia nueva.
    const CURRENT_OPEN_KEY = 's936_library_current_open_id';
    const CURRENT_PRINT_KEY = 's936_library_current_open_print';

    function setCurrentOpenCompositionId(id){
        const item = id && store.compositions.find(x => x.id === id);
        window.Studio936AppBridge?.setSongId?.(item ? id : null);
        try {
            localStorage.setItem(CURRENT_OPEN_KEY, id || '');
            // La música que tiene el editor: si la Librería cambia por debajo, guardar no la pisa.
            localStorage.setItem(CURRENT_PRINT_KEY, item ? Nube.printSong(item.project) : '');
        } catch(_) {}
    }

    // ¿Lo que hay en el editor es lo mismo que quedó guardado? Entonces no hay nada que preguntar. Ante la duda, no.
    const SAVED_KEY = 's936_library_saved_print', live = () => { try { const p = window.Studio936AppBridge?.getProjectSnapshot?.(); return p ? Nube.printSong(p) : ''; } catch(_) { return ''; } };
    function markSaved(project){ try { localStorage.setItem(SAVED_KEY, project ? Nube.printSong(project) : live()); } catch(_) {} }
    // Al abrirse, el editor completa lo que a la canción le falte. Eso no es un cambio de la persona, si todavía no ha tocado nada.
    function settle(id){ let touched = false; const hit = () => { touched = true; }, all = ['pointerdown', 'keydown']; all.forEach((e) => addEventListener(e, hit, true)); setTimeout(() => { all.forEach((e) => removeEventListener(e, hit, true)); if(!touched && getCurrentOpenCompositionId() === id) markSaved(); }, 1200); }
    // Solo la música: lo que se está mirando (instrumento, vista, sección) y lo que el editor completa solo no son cambios.
    const LOOKS = ['instrument', 'viewMode', 'routingMode', 'fretMode', 'soloOn', 'soloPhrase', 'soloKey', 'soloScale', 'isNewSong', 'cancionId', 'status', 'version', 'savedToCloud', 'cloudTrackId', 'cloudFileUrl', 'updated'];
    function music(x){
        if(Array.isArray(x)) return x.map(music);
        if(!x || typeof x !== 'object') return x === '' || x === undefined ? null : x;
        const out = {}; Object.keys(x).sort().forEach((k) => { if(LOOKS.includes(k)) return; const v = music(x[k]); if(v === null || (typeof v === 'object' && !Object.keys(v).length)) return; if(v.muted === false && v.solo === false && !v.pan && v.volume === .8 && Object.keys(v).length === 4) return; if(v.scale && !v.phrase && Object.keys(v).every((n) => n === 'key' || n === 'scale')) return; out[k] = v; }); return out;
    }
    function isSaved(){
        const id = getCurrentOpenCompositionId(), item = id && store.compositions.find((c) => c.id === id); if(!item) return false;
        try { if(live() && live() === localStorage.getItem(SAVED_KEY)) return true; const B = window.Studio936AppBridge; return JSON.stringify(music(B.fillProject(item.project))) === JSON.stringify(music(B.getProjectSnapshot())); } catch(_) { return false; }
    }

    // La huella de lo que hay en el editor, sin lo que hizo el Estudio: dice si la canción cambió desde que se pasó.
    // El borrador de la estructura lo crea el editor solo, con fecha y todo, al abrir el Chart. Si dice lo mismo que la canción, no es un cambio.
    function plain({ estructura: e, ...p }){
        if(!e || !Array.isArray(e.parts)) return p; const { createdAt, meta, parts, ...rest } = e, line = (l) => JSON.stringify((l || []).map((x) => [x.section, x.label, Number(x.bars)])), more = Object.values(rest).some((v) => v && typeof v === 'object' ? Object.keys(v).length : v);
        return !more && line(parts) === line(p.arrangement) ? p : { ...p, estructura: { ...rest, parts } };
    }
    // old: la huella como se sacaba antes, para reconocer las copias que ya están guardadas.
    function printNow(old){ try { const { produccion, ...p } = window.Studio936AppBridge.getProjectSnapshot(); return Nube.printSong(music(old ? p : plain(p))); } catch(_) { return ''; } }

    const isOpenSong = (id) => !!id && getCurrentOpenCompositionId() === id;
    function getCurrentOpenCompositionId(){
        try { return localStorage.getItem(CURRENT_OPEN_KEY) || null; } catch(_) { return null; }
    }

    // La canción de la Librería que está en el editor. Solo cuenta si de verdad es ella: el mismo nombre, o el mismo nombre y grabaciones en común.
    const named = (c, title) => !!c && (c.title === title || c.project?.title === title);
    function openItem(){
        const p = window.Studio936AppBridge?.getProjectSnapshot?.(), title = p?.title || '', mine = store.compositions.find((c) => c.id === getCurrentOpenCompositionId());
        if(mine && p?.cancionId === mine.id) return mine; // es ella aunque tenga otro nombre
        if(named(mine, title)){ window.Studio936AppBridge?.setSongId?.(mine.id); return mine; }
        const keys = new Set(takesIn({ project:p }).map(([, t]) => t.audio || t.id)); if(!keys.size) return null;
        const twin = store.compositions.find((c) => named(c, title) && takesIn(c).some(([, t]) => keys.has(t.audio || t.id))); if(twin) setCurrentOpenCompositionId(twin.id); return twin || null;
    }
    // Lo que se cambió queda guardado solo, con la puerta de vuelta: «Deshacer» deja la canción como estaba. Falso si no se pudo.
    let undone = null;
    function keepOpen(hush){
        if(isSaved()) return true;
        const item = openItem(); if(!item) return false; if(isSaved()) return true;
        const was = JSON.parse(JSON.stringify({ project:item.project, title:item.title, author:item.author, genre:item.genre })), n = store.compositions.length; undone = was.project;
        window.Studio936AppBridge?.saveLocal?.(); if(!isSaved()) return false; if(store.compositions.length !== n) return true; // quedó aparte: ya se avisó
        if(hush) return true; const mark = item.project;
        s936CloudToast('Guardé los cambios de «' + item.title + '».', true, { label:'Deshacer', run(){
            const now = store.compositions.find((c) => c.id === item.id); if(!now || now.project !== mark) return s936CloudToast('Ya no se puede: «' + item.title + '» cambió después.', false);
            Object.assign(now, was, { updated:Date.now() }); saveStore(); s936UpdateCloudComposition(now, true); if(isOpenSong(now.id)){ window.Studio936AppBridge?.loadProject?.(now.project); setCurrentOpenCompositionId(now.id); markSaved(); settle(now.id); } bump(); s936CloudToast('«' + now.title + '» quedó como estaba.', true);
        } });
        return true;
    }
    // ¿Se puede poner al día lo que está abierto sin quitarle nada a la persona? Solo si no ha cambiado nada, no está sonando y no se está grabando.
    const canRefresh = () => { const T = window.Studio936TrackRecorder; return isSaved() && !T?.isRecordingActive?.() && !window.Studio936AppBridge?.isMainPlaying?.(); };
    // Lo que se graba queda en la Librería solo, sin esperar a «Guardar»: así sube a la nube, o queda listo para subir cuando vuelva el internet.
    let calm = false, takeTimer = null; const greeted = new Set();
    async function keepRecorded(){
        clearTimeout(takeTimer); await storeReady; const T = window.Studio936TrackRecorder, B = window.Studio936AppBridge;
        if(T?.isRecordingActive?.()){ takeTimer = setTimeout(keepRecorded, 3000); return; }
        const p = B?.getProjectSnapshot?.(), all = takesIn({ project:p }).map(([, t]) => t.id), item = openItem(), had = new Set(item ? takesIn(item).map(([, t]) => t.id) : []); if(!all.some((id) => !had.has(id))) return;
        calm = true; try { if(item) keepOpen(true); else { setCurrentOpenCompositionId(null); B.saveLocal(); } } finally { calm = false; }
        const now = store.compositions.find((c) => c.id === getCurrentOpenCompositionId()); if(now && !greeted.has(now.id)){ greeted.add(now.id); s936CloudToast('Lo que grabas en «' + now.title + '» se va guardando solo.', true); }
    }
    window.addEventListener('studio936:take-saved', (e) => { if(e.detail?.removed || e.detail?.reserved) return; clearTimeout(takeTimer); takeTimer = setTimeout(keepRecorded, 1500); });
    // La canción de muestra con la que abre el estudio, sin que nadie la haya tocado: no hay nada que guardar ni que preguntar.
    function isSample(){
        try {
            const B = window.Studio936AppBridge, own = (x) => { const { voz, estructura, chart, canales, orquesta, bloques, capas, produccion, author, identidad, ...rest } = x; return JSON.stringify(music(rest)); };
            const now = B.getProjectSnapshot(), base = B.fillProject(window.Studio936SongModel.defaultProject()), e = now.estructura || {}, some = (x) => Object.keys(x || {}).length > 0, bars = (k) => (base.sections[k] || []).reduce((n, c) => n + (Number(c.bars) || 1), 0);
            if(now.cancionId || window.Studio936SongVoz.hasUnsaved(null) || some(now.orquesta) || some(now.bloques) || some(e.clones) || some(e.notes) || own(now) !== own(base)) return false;
            return !e.parts || (e.parts.length === base.arrangement.length && e.parts.every((p, i) => p.section === base.arrangement[i].section && p.label === base.arrangement[i].label && Number(p.bars) === (Number(base.arrangement[i].bars) || bars(p.section))));
        } catch(_) { return false; }
    }
    // Antes de poner otra canción en el editor. Si la abierta está en la Librería, se guarda sola; solo se pregunta por una que nunca se ha guardado, y con «sola» también esa se guarda sin preguntar. Falso si la persona se arrepiente.
    async function beforeNewSong(name, sola){
        if(keepOpen() || isSample()) return true;
        if(sola){ if(!openItem()) setCurrentOpenCompositionId(null); window.Studio936AppBridge?.saveLocal?.(); if(isSaved()) return true; } // si no se pudo guardar, se pregunta
        const now = window.Studio936AppBridge?.getTitle?.() || 'la canción abierta';
        const answer = await s936ModalBase('«' + now + '» no está guardada en tu Librería.\n\n¿La guardo antes de abrir «' + name + '»?', [
            { label:'Cancelar', value:false, primary:false },
            { label:'No guardar', value:'no', primary:false },
            { label:'Guardar y abrir', value:'si', primary:true }
        ]);
        if(answer === 'si'){ if(!openItem()) setCurrentOpenCompositionId(null); window.Studio936AppBridge?.saveLocal?.(); }
        return !!answer;
    }

    // Calla lo que esté sonando aquí: el karaoke o el DAW van a sonar.
    function hush(){ silence(); }

    // Cambio 201: guarda o actualiza — si hay una composición marcada como
    // "actual" (se abrió con Abrir), actualiza ESA en vez de crear una
    // nueva. Pensado para que el botón de guardar real (del lado del
    // editor, todavía pendiente de conectar) lo use en vez de duplicar
    // canciones cada vez que guardas la misma.
    // Después de guardar: las grabaciones de los canales suben a la nube y la canción
    // anota dónde quedaron, para poder abrirla en otro equipo.
    async function s936SyncTakes(entry, saved, quiet){
        const recorder = window.Studio936TrackRecorder;
        if(!recorder?.uploadPendingTakes || !entry.project?.canales) return;
        try {
            await storeReady; // con la Librería a medio leer no se sabe qué grabaciones se usan
            recorder.emptyTrash([...store.compositions.map(x => x.project), undone]);   // «Deshacer» todavía puede traerlas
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
                        if(d && d.savedToCloud) Object.assign(t, { savedToCloud:true, cloudTrackId:d.cloudTrackId, cloudFileUrl:d.cloudFileUrl, ...(d.exact ? { exact:true } : {}) });
                    });
                }
                entry.updated = Date.now();
                saveStore();
                await s936UpdateCloudComposition(entry, true);
            }
            if(r.uploaded && !quiet) s936CloudToast((r.uploaded === 1 ? 'La grabación quedó' : r.uploaded + ' grabaciones quedaron') + ' en la nube.', true);
            takesFailed = r.local > 0;
            if(r.local && !quiet) s936CloudToast((r.local === 1 ? 'Una grabación no subió' : r.local + ' grabaciones no subieron') + ' a la nube. Sigue guardado aquí y se vuelve a intentar solo.', false);
            if(r.lost) lostTakes.set(entry.id, r.lost);
            if(r.lost && !quiet) s936CloudToast(r.lost + ' grabación(es) antiguas ya no tienen audio y no se pudieron subir.', false);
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
            setCurrentOpenCompositionId(existing.id); markSaved(snapshot);
            s936SyncTakes(existing, s936UpdateCloudComposition(existing, calm), calm);
            bump();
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
        s936SyncTakes(entry, s936UpdateCloudComposition(entry, calm), calm);
        setCurrentOpenCompositionId(entry.id); markSaved(snapshot);
        if(moved) s936CloudToast('"' + existing.title + '" había cambiado en otro equipo. Guardé la tuya aparte.', true);
        bump();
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
        const item = { id:uid('c'), title, author:text(entry.author), updated:Date.now(), genre:text(entry.genre), playlists:[], albumId:entry.nueva ? store.activeAlbumId || null : null, previewAudioId:null, status:'draft', project:entry.project };
        item.project.cancionId = item.id;
        store.compositions.unshift(item);
        saveStore();
        s936SyncTakes(item, s936UpdateCloudComposition(item));
        bump();
        return { id:item.id, title };
    }

    // sure: ya se preguntó por lo que está abierto (beforeNewSong).
    async function openComposition(id, sure){
        const item = store.compositions.find(x => x.id === id);
        if(!item) return;
        if(!sure && getCurrentOpenCompositionId() === id){ silence(); close(); return true; }
        if(!sure && !await beforeNewSong(item.title)) return;
        const ok = window.Studio936AppBridge?.loadProject?.(item.project);
        if(ok === false){ await s936Alert('No se pudo abrir esta composición — el proyecto guardado parece dañado o incompleto.'); return; }
        setCurrentOpenCompositionId(id); markSaved(); settle(id);
        silence(); close();
        // Cambio 199: sin esto, los datos se actualizaban por detrás pero
        // nunca se veía nada — falta llamar a openArea('compose') para que
        // el panel de Suite Pro se vuelva a dibujar con la canción nueva.
        window.Studio936SuitePro?.openArea?.('compose');
        return true;
    }

    function duplicateComposition(id){
        const item = store.compositions.find(x => x.id === id);
        if(!item) return;
        const copy = JSON.parse(JSON.stringify(item));
        copy.id = uid('c'); if(copy.project) copy.project.cancionId = copy.id;
        copy.title = item.title + ' copia';
        copy.updated = Date.now();
        store.compositions.unshift(copy);
        saveStore();
        bump();
    }

    async function remove(kind, id){
        const item = find(kind, id); if(!item) return false;
        const text = { compositions:'¿Borrar "' + item.title + '"? Esta acción no se puede deshacer.', audios: item.disk && Disco() ? '¿Quitar "' + item.title + '"? El archivo pasa a la papelera de tu computador.' : '¿Quitar "' + item.title + '" de tus audios?', youtube:'¿Quitar el video "' + item.title + '" de tu lista?', radio:'¿Quitar la radio "' + item.name + '" de tu lista?', karaokes:'¿Quitar el karaoke "' + item.title + '"? Lo que ya abriste en el DAW se queda.' }[kind] + (currentUser && kind !== 'compositions' && !(item.disk && Disco()) ? '\n\nEn «Mi nube» lo puedes recuperar durante 30 días.' : '');
        if(!await s936Confirm(text)) return false;
        if(isNow(kind, id)){ silence(); if(kind === 'youtube') showYoutube(null); if(kind === 'karaokes') stems.unload(); now = null; status = 'idle'; }
        queue = queue.filter((x) => x.kind !== kind || x.id !== id);
        if(item.disk && Disco()) try { await Disco().quita(item.disk.id); } catch(e) { console.warn('sesión', e); await s936Alert('No pude pasar el archivo a la papelera, así que no quité nada. Prueba otra vez.'); return false; }
        if(kind === 'karaokes'){ await window.Studio936KaraokeDaw.drop(id).catch(() => {}); Respaldo().gone('karaoke', id); dropFace(id); await loadKaraokes(); return true; }
        store[kind] = store[kind].filter((x) => x.id !== id);
        if(kind === 'compositions'){
            if(getCurrentOpenCompositionId() === id) setCurrentOpenCompositionId(null);
            const made = store.audios.find((x) => x.made === id);
            if(made && !audioLinkedComposition(made.id)){ store.audios = store.audios.filter((x) => x !== made); dropAudio(made.id); }
        }
        if(kind === 'audios') dropAudio(id);
        if(kind !== 'compositions') Respaldo().gone({ audios:'audio' }[kind] || kind, id);
        dropFace(id); saveStore(); if(kind === 'compositions') s936DeleteCloudComposition(id); bump(); return true;
    }
    // Nombre, artista, género, listas… x: solo lo que cambia.
    async function change(kind, id, x){
        const item = find(kind, id); if(!item) return;
        if(kind === 'karaokes'){ await window.Studio936KaraokeDaw.change(id, x); Respaldo().soon(); return loadKaraokes(); }
        Object.assign(item, x); if(item.disk && Disco() && 'title' in x) await Disco().renombra(item.disk.id, x.title).then((r) => { if(r.path) item.disk.path = r.path; }).catch(() => {});
        if(kind === 'compositions'){ item.updated = Date.now(); if('title' in x && item.project) item.project.title = item.title; if('author' in x && item.project) item.project.author = item.author; }
        saveStore(); bump();
    }
    function publishComposition(id){
        const item = store.compositions.find(x => x.id === id); if(!item) return;
        item.status = 'published'; item.updated = Date.now(); saveStore(); s936UpdateCloudComposition(item, true); bump();
    }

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

    // ---------------------------------------------------------------
    // Traer audios: el nombre, el artista y la portada salen del mismo archivo
    // ---------------------------------------------------------------
    const MUSIC = /\.(mp3|wav|m4a|aac|flac|og[ga]|opus|mp4|m4v|mov|web[ma]|mkv|3gp|avi|aiff?|caf|amr|wma)$/i, KNOWN = /\.(mp3|wav|m4a|aac|flac|og[ga]|opus|weba)$/i;
    // De un video se queda solo el sonido, si así ocupa menos. Devuelve null si el navegador no lo puede leer o el video no trae sonido: así no queda guardado mudo.
    async function soundOnly(file){
        if(KNOWN.test(file.name) || (/^audio\//.test(file.type) && !MUSIC.test(file.name))) return file;
        try { const c = window.__studio936AudioCtx || new OfflineAudioContext(2, 1, 44100), b = await c.decodeAudioData(await file.arrayBuffer()), wav = window.Studio936TrackRecorder?.wav; if(!b.length) return null; if(!wav || b.length * 4 >= file.size) return file; return new File([wav(b)], file.name.replace(/\.\w+$/, '') + '.wav', { type:'audio/wav' }); } catch(_) { return null; }
    }
    async function importAudioFiles(fileList){
        const files = Array.from(fileList || []).filter((f) => /^(audio|video)\//.test(f.type) || MUSIC.test(f.name)), T = window.Studio936LibreriaApp, got = []; got.bad = [];
        for(let file of files){
            const from = file.name; file = await soundOnly(file); if(!file){ got.bad.push(from); continue; } const id = uid('a'), own = T ? await T.tags(file) : {}, guess = T ? T.infoOf(file.name) : {};
            const item = { id, title:own.title || guess.title || file.name.replace(/\.\w+$/, ''), author:own.artist || '', fileName:file.name, genre:'', playlists:[], addedAt:Date.now() };
            if(guess.bpm) item.bpm = guess.bpm; if(guess.key) item.key = guess.key;
            await keepAudio(id, file); if(own.cover) await setFace(id, own.cover); store.audios.unshift(item); got.push(item);
        }
        if(got.length){ saveStore(); bump(); }
        if(got.bad.length) s936CloudToast('No pude leer ' + got.bad.map((n) => '«' + n + '»').join(', ') + '. Puede que no traiga sonido. Guárdalo como MP3, WAV, M4A o MP4.', false);
        return got;
    }
    // El mismo archivo otra vez, para un audio viejo que solo tenía el nombre.
    async function giveFile(id, file){ const from = file.name; file = await soundOnly(file); if(!file){ s936CloudToast('No pude leer «' + from + '». Guárdalo como MP3, WAV, M4A o MP4.', false); return; } await keepAudio(id, file); const a = store.audios.find((x) => x.id === id); if(a){ a.fileAt = Date.now(); saveStore(); } bump(); play('audios', id); }

    // ---------------------------------------------------------------
    // Radio
    // ---------------------------------------------------------------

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

    function addRadioStation(station){
        if(!station || !/^https?:\/\//i.test(station.streamUrl || '')) return null;
        const item = { id:uid('r'), name:(station.name || 'Radio').trim(), streamUrl:station.streamUrl.trim(), homepage:station.homepage || '', favicon:station.favicon || '', country:station.country || '', tags:station.tags || '', codec:station.codec || '', bitrate:Number(station.bitrate || 0), hls:Number(station.hls || 0), genre:'', playlists:[], addedAt:Date.now() };
        store.radio.unshift(item); saveStore(); bump(); return item;
    }
    // Va en su propio <audio>: muchas emisoras suenan pero no dejan mirar su sonido, y mirarlo las callaría.
    async function playRadio(station, mine){
        if(!radioEl){
            radioEl = new Audio(); radioEl.preload = 'none';
            const on = (n, f) => radioEl.addEventListener(n, () => { if(now && now.kind === 'radio' && radioEl.getAttribute('src')) f(); });
            on('playing', () => setStatus('playing')); ['waiting', 'stalled'].forEach((n) => on(n, () => { if(!radioEl.paused && status === 'playing') setStatus('loading'); }));
            on('pause', () => { if(status !== 'error') setStatus('paused'); }); on('timeupdate', () => { if(status === 'loading' && !radioEl.paused) setStatus('playing'); });
            on('error', () => setStatus('error', radioEl.error?.code === 4 ? 'Esta emisora no suena en este navegador.' : 'La emisora no respondió.'));
        }
        radioEl.volume = volume / 100; setStatus('loading'); const url = await resolveRadioStreamUrl(station.streamUrl); if(mine !== turn) return;
        radioEl.src = url;   // siempre de nuevo: es en vivo
        radioEl.play().catch((e) => { if(mine === turn && e.name !== 'AbortError') setStatus('error', 'La emisora no respondió.'); });
    }

    // ---------------------------------------------------------------
    // Karaokes: los que se trajeron con «Karaoke desde MP3» (js/karaoke-daw.js lee lo guardado)
    // ---------------------------------------------------------------
    let karaokeList = null, karaokeBusy = null;
    async function loadKaraokes(){
        try { karaokeList = await window.Studio936KaraokeDaw.songs(); } catch(e) { console.warn('karaokes', e); karaokeList = karaokeList || []; }
        bump();
    }
    // Separar canales (js/separar.js) pasa en la pantalla del karaoke. El botón sale siempre; si no se puede, al tocarlo dice por qué.
    async function split(kind, id){
        const s = await window.Studio936Separar.state(true); if(s.allowed) return kind === 'karaokes' ? singKaraoke(id, 'cantar', true) : audioToKaraoke(id, true);
        s936CloudToast(window.Studio936Separar.says(s.why), false, s.why === 'plan' ? { label:'Mi cuenta', run:() => ask({ type:'account' }) } : null); if(s.why === 'sin_sesion') ask({ type:'account' });
    }
    function singKaraoke(id, view, split){ silence(); if(now && now.kind === 'karaokes'){ now = null; status = 'idle'; } window.Studio936KaraokeMp3.open({ id, view, split }); }
    async function karaokeToDaw(id){
        const song = find('karaokes', id); if(karaokeBusy || !song) return;
        silence(); if(stems) stems.unload(); // se le deja la memoria al DAW
        try {
            const made = await window.Studio936KaraokeDaw.open(id, (text, part) => { karaokeBusy = { id, text, part }; bump(); });
            if(made && !made.again) s936CloudToast('«' + made.title + '» quedó en el DAW con ' + made.canales + (made.canales === 1 ? ' canal' : ' canales') + window.Studio936Oido.summary(made) + '', true);
        } catch(e) {
            if(!e?.says) console.warn('karaokeToDaw', e);
            await s936Alert(e?.says || 'No la pude abrir en el DAW. Prueba otra vez.');
        } finally { karaokeBusy = null; bump(); }
    }
    // Un audio suelto (un MP3, la mezcla de la consola de DJ) entra al DAW completo, en su canal, con el tempo ya buscado.
    async function audioToDaw(id){
        const item = store.audios.find((x) => x.id === id), url = item && await audioUrl(id); if(karaokeBusy) return; const sung = item && karaokeOf(item); if(isSplit(sung)) return karaokeToDaw(sung.id); if(!url) return ask({ type:'lost', id });
        silence();
        try {
            if(item.apart && item.disk && Disco()){ karaokeBusy = { id, text:'Preparando sus canales', part:0 }; bump(); await window.Studio936LibreriaApp.apart(item); await loadKaraokes(); karaokeBusy = null; const k = karaokeOf(item); if(isSplit(k)) return karaokeToDaw(k.id); }
            const blob = await (await fetch(url)).blob(), made = await window.Studio936KaraokeDaw.open(id, (text, part) => { karaokeBusy = { id, text, part }; bump(); }, { title:item.title, author:item.author, blob, bpm:item.bpm, key:item.key, sure:!!(item.mix && item.bpm) });
            if(made && !made.again) s936CloudToast('«' + made.title + '» quedó en el DAW, completa en su canal' + window.Studio936Oido.summary(made) + '', true);
        } catch(e) { if(!e?.says) console.warn('audioToDaw', e); await s936Alert(e?.says || 'No la pude abrir en el DAW. Prueba otra vez.'); } finally { karaokeBusy = null; bump(); }
    }
    // De un audio a un karaoke: es la misma pantalla de traer, con el archivo ya puesto.
    async function audioToKaraoke(id, split){
        const item = store.audios.find((x) => x.id === id), sung = item && karaokeOf(item); if(sung) return singKaraoke(sung.id, 'cantar', split && !isSplit(sung));
        const url = item && await audioUrl(id); if(!url) return ask({ type:'lost', id });
        const blob = await (await fetch(url)).blob(), ext = (/\.\w+$/.exec(item.fileName || '') || ['.mp3'])[0]; silence();
        window.Studio936KaraokeMp3.open({ files:[new File([blob], item.title + ext, { type:blob.type })], split, from:id });
    }

    // ---------------------------------------------------------------
    // Rockola: el reproductor oficial de YouTube. Su cuadro se crea una vez y nunca cambia de lugar en la página (moverlo lo
    // reinicia): la pantalla le dice encima de qué ponerse.
    // ---------------------------------------------------------------
    let ytSlot = null, ytSpots = [], ytShown = null, ytAutoplayNext = false, ytFrame = 0;
    function followYoutube(){
        cancelAnimationFrame(ytFrame); if(!ytSlot) return;
        const spot = ytShown && ytSpots.filter((n) => n.isConnected && n.offsetWidth).pop(), r = spot && !dialog && spot.getBoundingClientRect();
        ytSlot.style.visibility = r ? 'visible' : 'hidden'; ytSlot.style.pointerEvents = r ? 'auto' : 'none';
        if(r) Object.assign(ytSlot.style, { left:r.left + 'px', top:r.top + 'px', width:r.width + 'px', height:r.height + 'px', borderRadius:getComputedStyle(spot).borderRadius });
        if(ytShown) ytFrame = requestAnimationFrame(followYoutube);
    }
    function ytState(state){
        const S = window.YT && window.YT.PlayerState; if(!S || !now || now.kind !== 'youtube') return;
        if(state === S.PLAYING){ if(status !== 'playing') setStatus('playing'); } else if(state === S.BUFFERING){ if(status !== 'loading') setStatus('loading'); }
        else if(state === S.ENDED) finished(); else if(status !== 'paused' && status !== 'loading') setStatus('paused');
        if(state === S.PAUSED && status !== 'paused') setStatus('paused');
    }
    let ytWatch = 0;
    function showYoutube(item){
        if((item ? item.id : null) === ytShown) { if(item) try { ytPlayer.playVideo(); } catch(_) {} return; }
        ytShown = item ? item.id : null; clearInterval(ytWatch);
        if(ytPlayer){ try { ytPlayer.destroy(); } catch(_) {} ytPlayer = null; }
        if(!ytSlot) return; ytSlot.innerHTML = ''; followYoutube(); if(!item) return;
        const url = youtubeEmbedUrl(item.url, ytAutoplayNext); ytAutoplayNext = false;
        if(!url) return setStatus('error', 'Ese enlace no es de un video de YouTube.');
        const frame = document.createElement('iframe'); frame.id = 's936libYtIframe'; frame.src = url; frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'; frame.allowFullscreen = true; frame.title = item.title; ytSlot.append(frame);
        ensureYoutubeApi(() => {
            if(ytShown !== item.id || !frame.isConnected) return;
            ytPlayer = new window.YT.Player(frame.id, { events: {
                // Algunos videos arrancan sin avisar: se mira cada tanto en qué va.
                onReady: (e) => { try { e.target.setVolume(volume); } catch(_) {} ytWatch = setInterval(() => { try { ytState(ytPlayer.getPlayerState()); } catch(_) {} }, 700); },
                onStateChange: (e) => ytState(e.data), onError: () => { if(isNow('youtube', item.id)) setStatus('error', 'YouTube no deja ver este video aquí. Ábrelo en YouTube desde sus tres puntos.'); }
            } });
        });
        // Sin respuesta de YouTube, el video igual se ve y se maneja con sus propios botones.
        setTimeout(() => { if(isNow('youtube', item.id) && status === 'loading') setStatus('paused'); }, 9000);
    }
    function addYoutubeFavorite(url, title, genre, playlists){
        if(!url || !youtubeVideoId(url.trim())) return null;
        const item = { id: uid('y'), title: (title||'').trim() || 'Video de YouTube', url: url.trim(), notes:'', genre:(genre||'').trim(), playlists:(playlists||[]).filter(Boolean), addedAt:Date.now() };
        store.youtube.unshift(item); saveStore(); bump(); return item;
    }

    // ---------------------------------------------------------------
    // La ventana: completa, o chica flotando si se cierra con música sonando
    // ---------------------------------------------------------------
    let box = null, isOpen = false, mini = false, paint = null, painted = false;
    function build(){
        if(box) return;
        box = el('div'); box.id = PANEL_ID + 'Overlay';
        const panel = el('div'); panel.id = PANEL_ID; ytSlot = el('div', 'l-yt l-keep'); box.append(panel, ytSlot); document.body.appendChild(box);
        box.addEventListener('keydown', (e) => { if(!e.target.closest('input,textarea,select')) e.stopPropagation(); });
    }
    function show(){ build(); if(paint && !painted){ painted = true; paint(document.getElementById(PANEL_ID)); } box.classList.toggle('is-open', isOpen && !mini); box.classList.toggle('is-mini', mini); bump(); }
    let master = null; // el máster que llega de la sala de Producción, listo para enviar a revisión
    let door = null; // la consola (desde su botón de arriba) o el Looper (desde la práctica): al salir se vuelve al estudio, no a la Librería
    function open(to){
        door = to && to.desk ? {} : to && to.looper ? { looper: to.looper } : null;
        if(to && to.tab){ tab = to.tab; searchQuery = ''; }
        const was = isOpen && !mini; isOpen = true; mini = false; show(); loadKaraokes(); if(!was) s936CheckSession();
    }
    function close(){
        dialog = null;
        if(!mini && now && (status === 'playing' || status === 'loading')){ mini = true; return show(); }
        if(mini) silence(); isOpen = mini = false; show();
    }
    // Con el reproductor chico abierto, si el estudio empieza a sonar manda el estudio (la canción, el Chart o la práctica: todos encienden el Play).
    setInterval(() => { try { if(mini && status === 'playing' && (window.Studio936AppBridge?.isMainPlaying?.() || document.getElementById('playBtn')?.classList.contains('btn-song-active'))) silence(); } catch(_) {} }, 300);
    function toggleWindow(){ if(isOpen && !mini) close(); else open(); }

    store = loadStore();
    migrateOldDataIfNeeded();
    wakeStore().catch((e) => console.warn(e)).then(storeWake);

    window.Studio936Library = {
        sendMaster(m){ master = { song: getCurrentOpenCompositionId(), ...m }; open({ tab: 'releases' }); },
        open, close, toggle: toggleWindow, hush, isSaved, isSample, isOpenSong, printNow, openSong: () => openItem()?.id || null, beforeNewSong, bornFrom, karaokesChanged: (quiet) => { if(isOpen) loadKaraokes(); if(!quiet) Respaldo().soon(); }, compositionsReady: () => storeReady.then(() => cloudQueue),
        // La misma huella de printNow, para una canción guardada que no está abierta.
        printOf: (x) => { try { const { produccion, ...p } = window.Studio936AppBridge.fillProject(x); return Nube.printSong(music(plain(p))); } catch(_) { return ''; } },
        // Para js/respaldo.js: lo que se guarda aquí, y lo que llega de la nube.
        respaldo: { makeRoom, ready: storeReady, store: () => store, save(){ saveStore(); bump(); }, gotAudio(id){ if(audioObjectURLs[id]) URL.revokeObjectURL(audioObjectURLs[id]); delete audioObjectURLs[id]; hasAudio.add(id); bump(); }, lostAudio(id){ if(audioObjectURLs[id]) URL.revokeObjectURL(audioObjectURLs[id]); delete audioObjectURLs[id]; hasAudio.delete(id); bump(); },
            async putFace(id, blob){ await media('faces', 'readwrite', (s) => s.put(blob, id)); if(faces[id]) URL.revokeObjectURL(faces[id].url); faces[id] = { url: URL.createObjectURL(blob), video: /^video\//.test(blob.type) }; bump(); } },
        importFiles: importAudioFiles, addYoutubeFavorite, saveOrUpdateCurrent,
        saveCurrentComposition: () => window.Studio936AppBridge?.saveLocal?.(),
        getCurrentOpenCompositionId, setCurrentOpenCompositionId,
        getAlbums: () => store.albums || [], getCurrentUser: () => currentUser || null, getCompositions: () => store.compositions || [],
        openComposition, addFromFile, say: s936CloudToast,
        // Solo para la pantalla (libreria/).
        motor: {
            mount(f, rules){ legal = rules || null; knowLegal(); paint = f; if(isOpen) show(); }, setStems(s){ stems = s; s.on((x, text) => { if(!now || now.kind !== 'karaokes') return; if(x === 'end') finished(); else if(x === 'error') setStatus('error', text); else if(status !== x) setStatus(x); }); },
            subscribe: (f) => { watchers.add(f); return () => watchers.delete(f); }, version: () => version, bump,
            get store(){ return store; }, get karaokes(){ return karaokeList; }, get owner(){ return owner; }, get master(){ return master; }, takeMaster(){ const m = master; master = null; return m; }, get now(){ return now; }, get status(){ return status; }, get why(){ return why; }, get queue(){ return queue; }, get again(){ return again; }, get volume(){ return volume; }, get job(){ return job; }, get karaokeBusy(){ return karaokeBusy; },
            get tab(){ return tab; }, get query(){ return searchQuery; }, get view(){ return viewMode; }, get mini(){ return mini; }, get isOpen(){ return isOpen; }, get door(){ return door; }, get dialog(){ return dialog; }, get mediaRead(){ return mediaRead; },
            go(t){ tab = t; searchQuery = ''; bump(); }, search(q){ searchQuery = q; bump(); }, setView(v){ viewMode = v; localStorage.setItem(VIEW_MODE_KEY, v); bump(); }, ask, confirm: s936Confirm, shut: () => ask(null), setAgain(v){ again = v; bump(); },
            play, toggle, step, seek, at, dur, levels, enqueue, setVolume, mixOf, setMix, ready, find, waveOf: (kind, id) => { const k = kind === 'compositions' ? find(kind, id)?.previewAudioId : id; return waves[k] || null; },
            face: (id) => faces[id] || null, setFace, dropFace, getAlbum, albumSongs, createAlbum, deleteAlbum, toAlbum, moveInAlbum, workAlbum,
            change, remove, duplicate: duplicateComposition, publish: publishComposition, openComposition,
            saved(){ saveStore(); bump(); }, small: (f) => new Promise((ok) => resizeImageToDataUrl(f, 640, ok)), makeSound, split, linkAudio, linkedTo: audioLinkedComposition, giveFile, audioToKaraoke, audioToDaw, singKaraoke, karaokeToDaw, karaokeOf, isSplit, canSound: (id) => getCurrentOpenCompositionId() === id, soundOld: (item) => { const a = store.audios.find((x) => x.id === item.previewAudioId); return !!a && a.made === item.id && (a.own ? a.own !== soundPrint(item) : a.of !== Nube.printSong(item.project)); },
            importFiles: importAudioFiles, audioUrl, addAudio, addSession, measure, hush, studioQuiet, addYoutube: addYoutubeFavorite, addRadio: addRadioStation, searchRadio: searchRadioStations, thumb: youtubeThumbUrl, genreLabel, playlistsUsedBy, fmtDate, fmtTime,
            cloud: cloudInfo, sync, fresh(){ dirtyAt = 0; bump(); }, binnedTakes, takeBack, takeErase, login: s936Login, register: s936Register, logout: s936Logout, askCode: s936AskCode, useCode: s936UseCode, askMine: s936AskMine, confirmMine: s936ConfirmMine, mailReady: s936MailReady, accept: acceptLegal, whenYes, askErase, erase: eraseAccount, syncNow: s936SyncCompositionsOnLogin,
            ytSpot(n){ ytSpots.push(n); followYoutube(); return () => { ytSpots = ytSpots.filter((x) => x !== n); followYoutube(); }; }, minimize(){ mini = true; show(); }
        }
    };
})();
