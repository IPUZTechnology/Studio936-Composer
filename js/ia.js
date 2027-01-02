// La IA del estudio: una sola puerta para todo lo que la use.
// Con sesión y plan, responde el servidor y nadie pone claves. Sin eso, queda la clave propia de Gemini, como antes.
(function (root) {
  'use strict';
  const URL_AI = 'https://studio936-escenario-api.ripuz.workers.dev/api/ai', KEEP = 60000;
  const SAYS = {
    sin_creditos: 'Ya usaste los créditos de IA de este mes.', despacio: 'Vas muy rápido para la IA. Espera un minuto y pídelo otra vez.', sin_minutos: 'Ya usaste los minutos de letra automática de este mes. Puedes pegar la letra y marcarla a toque.', sin_plan: 'Tu cuenta todavía no tiene la letra automática. Puedes pegarla y marcarla a toque.', sin_clave: 'Esto todavía no está encendido en el servidor.', apagada: 'Esto está apagado por ahora en el estudio.', tope_estudio: 'La IA del estudio llegó a su tope de este mes.',
    muy_largo: 'Eso es muy largo para la IA. Prueba con una parte más corta.', sin_sesion: 'Tu sesión se cerró. Entra otra vez desde la Librería.', no_respondio: 'La IA no respondió. No te costó créditos; prueba otra vez.', red: 'No pude conectarme con la IA. Revisa tu internet.'
  };
  const fail = (code) => ({ code, says: SAYS[code] || SAYS.no_respondio });
  const user = () => root.Studio936Library?.getCurrentUser?.() || null, own = () => { try { return localStorage.getItem('studio936_gemini_key') || ''; } catch (_) { return ''; } };
  let last = null; // { who, at, d }
  async function state(fresh) {
    const who = user()?.id; if (!who) return { ready: false, reason: 'sin_sesion' };
    if (!fresh && last && last.who === who && Date.now() - last.at < KEEP) return last.d;
    let d; try { const r = await fetch(URL_AI, { credentials: 'include', signal: AbortSignal.timeout(8000) }); if (!r.ok) throw 0; d = await r.json(); } catch (_) { return { ready: false, reason: 'red' }; }
    last = { who, at: Date.now(), d }; return d;
  }
  const ready = async (task) => { const s = await state(); return (s.ready && s.tasks.includes(task)) || !!own(); };
  async function gemini(prompt) {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': own() }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } }) });
    if (r.status === 429) throw { code: 'rate_limited' }; if (!r.ok) throw { code: 'http' };
    const d = await r.json(); return JSON.parse(d.candidates[0].content.parts[0].text.replace(/```(json)?/g, ''));
  }
  // Pide algo y devuelve el JSON. Si no se puede, lanza { code, says }: says ya viene listo para mostrar.
  async function ask(task, prompt) {
    const s = await state(); if (!(s.ready && s.tasks.includes(task))) { if (own()) return gemini(prompt); throw s.reason === 'red' ? fail('red') : s.off?.includes(task) ? fail('apagada') : { code: 'sin_clave' }; }
    let r, d; try { r = await fetch(URL_AI, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task, prompt }), signal: AbortSignal.timeout(110000) }); d = await r.json(); } catch (_) { last = null; throw fail('red'); }
    if (!r.ok) { last = null; throw fail(d && d.error); }
    if (last && d.credits) last.d = { ...last.d, credits: { used: d.credits.used, limit: d.credits.limit } }; return d.data;
  }
  // Un pedazo de canción (WAV de 16 kHz, un canal, hasta 40 s) y devuelve { lang, words: [[palabra, empieza, termina]] }, en segundos. El servidor no guarda el audio.
  // El idioma lo adivina la IA y una letra de verdad se respeta, en el que sea. Un tarareo no tiene palabras que la orienten: si lo escribió en otro alfabeto, queda en nuestras letras.
  // own: es la propia voz de la persona (Cántalo), y entonces primero se le pregunta otra vez en el idioma del estudio.
  async function lyrics(wav, lang, uso, own) {
    const L = root.Studio936Letra, r = await once(wav, lang, uso), text = (x) => x.words.map((w) => w[0]).join(' '); if (!L?.foreign(text(r)) || !L.hummed(text(r), own)) return r;
    const again = own && !lang ? await once(wav, document.documentElement.lang === 'en' ? 'en' : 'es', uso).catch(() => null) : null, best = again?.words.length ? again : r;
    return { ...best, words: best.words.map(([t, ...at]) => [L.latin(t), ...at]) };
  }
  async function once(wav, lang, uso) {
    let r, d; try { r = await fetch(URL_AI + '/letra?' + new URLSearchParams({ ...(lang ? { lang } : {}), ...(uso ? { uso } : {}) }), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'audio/wav' }, body: wav, signal: AbortSignal.timeout(90000) }); d = await r.json(); } catch (_) { throw fail('red'); }
    if (!r.ok) { last = null; throw fail(d && d.error); } return d;
  }
  // La voz de Calíope: texto de hasta 700 letras y devuelve el audio. Gasta créditos.
  async function voice(texto, lang, voz) {
    const s = await state(); if (!(s.ready && s.tasks.includes('voz'))) throw fail('sin_clave'); let r; try { r = await fetch(URL_AI + '/voz', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto, lang, voz }), signal: AbortSignal.timeout(20000) }); } catch (_) { throw fail('red'); }
    last = null; if (!r.ok) throw fail((await r.json().catch(() => null))?.error); return r.arrayBuffer();
  }
  // La línea de «Mi cuenta»: solo sale si la cuenta tiene IA.
  function accountLine() {
    const box = document.createElement('div'); box.className = 's936ia-line'; box.style.cssText = 'display:none;flex-direction:column;gap:6px;margin-bottom:12px;font-size:.74rem;color:#9fb0ae';
    state(true).then((s) => {
      if (!s.credits) return; box.style.display = 'flex';
      if (s.reason === 'apagada') { box.textContent = 'La IA del estudio está apagada por ahora.'; return; }
      if (!s.ready || s.reason === 'sin_clave') { box.textContent = 'IA del estudio: falta cargar su clave en el servidor.'; return; }
      const row = document.createElement('div'), n = document.createElement('b'), bar = document.createElement('div'), fill = document.createElement('div'); row.style.cssText = 'display:flex;justify-content:space-between;gap:8px'; n.style.color = '#e8f4f2'; n.textContent = Math.max(0, s.credits.limit - s.credits.used) + ' de ' + s.credits.limit; row.append('Créditos de IA este mes', n);
      bar.style.cssText = 'display:flex;height:6px;border-radius:6px;overflow:hidden;background:rgba(255,255,255,.12)'; fill.style.cssText = 'border-radius:6px;background:#5be8c9;width:' + Math.max(0, 100 - s.credits.used / s.credits.limit * 100) + '%'; bar.append(fill); box.append(row, bar);
    }); return box;
  }
  root.Studio936IA = { state, ready, ask, lyrics, voice, accountLine };
})(window);
