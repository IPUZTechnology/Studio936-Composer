// Abre el karaoke desde MP3 (karaoke/) encima del estudio. Es aparte de la canción que se está componiendo: no la toca.
(function (root) {
  'use strict';
  let box = null, frame = null, ask = null; const tell = (what) => { try { frame.contentWindow.postMessage({ karaoke: what }, location.origin); } catch (_) {} };
  // Que no suenen las dos cosas a la vez.
  function hush() { try { root.Studio936Library?.hush?.(); } catch (_) {} try { root.Studio936Practica?.stop(); } catch (_) {} try { root.Studio936SuiteProChart?.stopChartRhythmConsole?.({}); } catch (_) {} try { if (root.Studio936AppBridge?.isMainPlaying?.()) root.Studio936AppBridge.stopPlayback(); } catch (_) {} }
  // what: { id } para cantar uno guardado, { id, view: 'corregir' } para arreglar su letra, { files } para traer uno (con split: true, separa sus canales), { bring: true } para la pantalla de traer.
  function open(what) {
    ask = what && (what.id || what.files || what.bring) ? what : null; hush(); if (box) { box.style.display = 'flex'; tell('abrir'); } else {
      box = document.createElement('div'); box.id = 's936KaraokeMp3'; box.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#07090b;display:flex';
      frame = document.createElement('iframe'); frame.title = 'Karaoke desde MP3'; frame.allow = 'autoplay; fullscreen; screen-wake-lock'; frame.src = 'karaoke/index.html?v=14'; frame.style.cssText = 'flex:1;border:0;width:100%;height:100%'; box.append(frame); document.body.append(box);
    }
    frame.focus();
  }
  function close() { ask = null; if (!box) return; tell('cerrar'); box.style.display = 'none'; root.focus(); root.Studio936Library?.karaokesChanged?.(); }
  const take = () => { const a = ask; ask = null; return a; }, library = () => { close(); root.Studio936Library?.open({ tab: 'karaokes' }); };
  root.Studio936KaraokeMp3 = { open, close, hush, take, library, current: () => (box && box.style.display !== 'none' && frame.contentWindow.karaokeId?.()) || null };
})(window);
