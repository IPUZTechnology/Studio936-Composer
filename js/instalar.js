// Studio 936 como aplicación del iPad (o del celular y el computador): deja listo sw.js y, si está instalada, guarda los sonidos para usarla sin internet.
(function () {
  'use strict';
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  const app = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches), KEY = 's936_app_v1';
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) { return {}; } }, set = (v) => { try { localStorage.setItem(KEY, JSON.stringify({ ...get(), ...v })); } catch (_) {} };
  let box = null, timer = 0;
  function tell(text, stay) {
    if (!box) { box = document.createElement('div'); box.setAttribute('role', 'status'); box.className = 's936-app-aviso'; box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:100020;display:flex;justify-content:center;pointer-events:none'; const p = document.createElement('div'); p.style.cssText = 'display:flex;align-items:center;gap:12px;max-width:560px;padding:12px 16px;border-radius:12px;background:#0b0f10;border:1px solid rgba(0,255,204,.35);color:#e8f4f2;font:14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.6);pointer-events:auto'; const t = document.createElement('span'), x = document.createElement('button'); t.style.flex = '1'; x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', 'Cerrar aviso'); x.style.cssText = 'min-width:36px;min-height:36px;border:0;background:transparent;color:#8fa5a0;font-size:15px;cursor:pointer'; x.onclick = () => { box.style.display = 'none'; box._no = true; }; p.append(t, x); box.append(p); document.body.append(box); box._t = t; }
    if (box._no && stay) return; box._no = false; box.style.display = 'flex'; box._t.textContent = text; clearTimeout(timer); if (!stay) timer = setTimeout(() => { box.style.display = 'none'; }, 12000);
  }
  navigator.serviceWorker.addEventListener('message', (e) => {
    const d = e.data || {}; if (d.s936 !== 'guardado') return;
    if (d.total) { tell('Guardando el estudio para usarlo sin internet: ' + Math.round(d.hechos / d.total * 100) + ' %', true); return; }
    if (d.listo && (d.nuevos || !get().lista)) { set({ lista: true }); if (box) box._no = false; tell('Listo para usar sin internet.' + (get().cuenta ? '' : ' Para ver aquí tus canciones, entra a tu cuenta en Librería.')); set({ cuenta: true }); }
    else if (d.malos) tell('Faltaron ' + d.malos + ' archivos por guardar para usarlo sin internet. Lo intento otra vez la próxima vez que lo abras con internet.');
  });
  addEventListener('load', async () => {
    try { await navigator.serviceWorker.register('sw.js'); const r = await navigator.serviceWorker.ready;
      // Que el equipo no borre las canciones cuando le falte espacio. En Firefox sale una pregunta: ahí solo se pide en la aplicación instalada.
      if (app || !/Firefox/.test(navigator.userAgent)) try { await navigator.storage.persist(); } catch (_) {}
      if (!app) return;
      setTimeout(() => { if (navigator.onLine) r.active.postMessage({ s936: 'guardar', extra: window.Studio936SampleEngine?.remoteFiles?.() || [] }); }, 4000);
    } catch (e) { console.warn('[App] no se pudo preparar para usarla sin internet', e); }
  });
})();
