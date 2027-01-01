// Mi cuenta: entrar, crearla, confirmar el correo y recuperar la contraseña. Con quién habla y qué responde: js/suite-pro-library.js.
//
// Crear la cuenta y recuperar la contraseña terminan en el mismo paso: un código que llega al correo. Se escribe aquí mismo, sin salir de la canción.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { M, Ico, Btn, Field } from './piezas.jsx';
import { seVe } from '../../legal/src/datos.mjs';

const REST = 45, clean = (v) => v.replace(/\D/g, '').slice(0, 6);
function Pass({ label, value, onChange, fresh }) {
  const [see, setSee] = useState(false);
  return <label className="l-field"><span>{label}</span><div className="l-pass"><input type={see ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false} value={value} onChange={onChange} /><button type="button" aria-pressed={see} aria-label={see ? 'Ocultar la contraseña' : 'Ver la contraseña'} onClick={() => setSee(!see)}>{see ? 'Ocultar' : 'Ver'}</button></div>{fresh && <small>Al menos 8 letras o números.</small>}</label>;
}
const Code = ({ value, onChange }) => <label className="l-field l-code"><span>Código de 6 números</span><input inputMode="numeric" autoComplete="one-time-code" placeholder="000000" autoFocus value={value} onChange={(e) => onChange(clean(e.target.value))} /></label>;
// Otro código, pero no enseguida: el primero suele venir en camino.
function Again({ ask, busy }) {
  const [left, setLeft] = useState(REST), [told, setTold] = useState(false);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  return <div className="l-again"><span>{told ? 'Te mandamos otro. Usa ese.' : '¿No llega? Mira en el correo no deseado.'}</span><Btn disabled={left > 0 || busy} onClick={async () => { if (await ask()) { setLeft(REST); setTold(true); } }}>{left > 0 ? 'Otro código en ' + left + ' s' : 'Mandar otro código'}</Btn></div>;
}
// Términos y privacidad (legal/). Solo se ven cuando el dueño llenó sus datos y el abogado los aprobó; con ?borrador en la dirección, antes.
const LEGAL = seVe();
function Lee({ v, children }) { const [bad, setBad] = useState(false); return <button type="button" className="l-lee" onClick={async (e) => { e.preventDefault(); setBad(!await window.Studio936Legal.open(v)); }}>{children}{bad && ' (revisa tu internet)'}</button>; }
const Legales = () => LEGAL && <p className="l-legales"><Lee v="terminos">Términos</Lee><Lee v="privacidad">Privacidad</Lee></p>;
const Casilla = ({ on, set, children }) => <label className="l-casilla"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /><span>{children}</span></label>;
const DOS = { terminos: false, datos: false };
const Casillas = ({ si, set }) => <div className="l-casillas"><Casilla on={si.terminos} set={(v) => set({ ...si, terminos: v })}>Soy mayor de 18 años y acepto los <Lee v="terminos">Términos de uso</Lee></Casilla><Casilla on={si.datos} set={(v) => set({ ...si, datos: v })}>Autorizo el uso de mis datos como dice la <Lee v="privacidad">Política de privacidad</Lee></Casilla></div>;
const fecha = (t) => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }), plata = (micro) => 'US$' + (micro / 1e6).toFixed(2).replace('.', ',');
// Una cuenta que ya existía, o que aceptó una versión anterior: no entra hasta que diga que sí. También puede irse, o borrarla.
function Falta({ c, then, Box, borra }) {
  const [si, set] = useState(DOS), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), antes = c.waiting.before;
  const ok = async (e) => { e.preventDefault(); if (!(si.terminos && si.datos)) return setBad('Para seguir, marca las dos casillas.'); setBusy(true); setBad(''); if (await M.accept()) return M.ask(then || null); setBusy(false); setBad('No pudimos guardar tu respuesta. Revisa tu internet e intenta de nuevo.'); };
  return <Box key="falta" title={antes ? 'Cambiaron los términos' : 'Antes de seguir'}><div className="l-text"><strong>{c.waiting.name}</strong><span>{antes ? 'Cambió algo importante en los términos o en la privacidad. Léelos y dinos si estás de acuerdo.' : 'Ahora el estudio tiene términos de uso y política de privacidad. Léelos y dinos si estás de acuerdo.'}</span></div>
    <form onSubmit={ok}><Casillas si={si} set={set} />{bad && <p className="l-bad" role="alert">{bad}</p>}<p className="l-soft">Si prefieres pensarlo, tu música de este equipo sigue igual y lo que ya está en la nube te espera. Mientras tanto no sube nada nuevo.</p>
      <div className="l-end"><Btn onClick={M.shut}>Ahora no</Btn><Btn main type="submit" disabled={busy}>{busy ? 'Un momento…' : 'Aceptar y seguir'}</Btn></div></form><div className="l-adios"><Btn className="l-borrar" onClick={borra}>Borrar mi cuenta</Btn></div></Box>;
}
// Borrar la cuenta completa. Primero dice qué se pierde y qué queda; después pide otra vez la contraseña.
const PARA = {
  dueno: ['Esta cuenta es de un dueño del estudio', 'Para borrarla, primero quítala de la lista de dueños en Cloudflare.'],
  en_tiendas: ['Tienes canciones en las tiendas', 'Primero pide que las retiren. Cuando ya no estén en ninguna tienda, vuelve aquí y borra tu cuenta.'],
  por_cobrar: ['Te debemos dinero', 'Primero te lo pagamos. Después puedes borrar tu cuenta.'] };
function Borrar({ Box, volver, listo }) {
  const [x, setX] = useState(null), [pass, setPass] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), lejos = Object.keys(window.Studio936Respaldo.state.far).length;
  const mira = async () => { setBad(''); const r = await M.askErase(); r.ok ? setX(r.data) : setBad('No pudimos revisar tu cuenta. Mira tu internet e intenta de nuevo.'); }; useEffect(() => { mira(); }, []);
  const go = async (e) => {
    e.preventDefault(); if (!pass) return setBad('Escribe tu contraseña.'); setBusy(true); setBad(''); const r = await M.erase(pass); if (r.ok) return listo(); setBusy(false);
    const w = r.data?.error; if (PARA[w]) return setX({ ...x, stop: w }); setBad(w === 'clave' ? 'Esa no es tu contraseña.' : w === 'espera' ? 'Demasiados intentos. Espera ' + Math.ceil(r.data.wait / 60) + ' minutos.' : 'No se pudo terminar. Tu cuenta sigue: intenta de nuevo.');
  };
  const alto = x && PARA[x.stop], back = <Btn disabled={busy} onClick={volver}>Volver</Btn>;
  if (!x || alto) return <Box key="borrar" title="Borrar mi cuenta">{alto ? <div className="l-text"><strong>{alto[0]}{x.stop === 'por_cobrar' && ': ' + plata(x.due)}</strong><span>{alto[1]}</span></div> : bad ? <p className="l-bad" role="alert">{bad}</p> : <p className="l-text" role="status">Un momento…</p>}<div className="l-end">{back}{!x && bad && <Btn main onClick={mira}>Probar otra vez</Btn>}{alto && x.stop !== 'dueno' && <Btn main onClick={() => { M.shut(); M.go('releases'); }}>Ver mis lanzamientos</Btn>}</div></Box>;
  return <Box key="borrar" title="Borrar mi cuenta" busy={busy}><div className="l-text"><strong>Se borra para siempre</strong><span>Tu cuenta y todo lo que guardaste en la nube: canciones, grabaciones, karaokes, audios, trabajo del Estudio y lo que tengas en el Escenario y en revisión.</span></div>
    <div className="l-text"><strong>Lo que sigue contigo</strong><span>La música que está en este equipo no se toca.{lejos > 0 && <> Pero hay <b>{lejos === 1 ? '1 archivo que solo está' : lejos + ' archivos que solo están'} en la nube</b>: tráelos antes si los quieres.</>}</span></div>
    {x.plan && <div className="l-text"><strong>Pierdes tu plan {x.plan.id === 'pro' ? 'Pro' : 'Músico'}</strong><span>Iba hasta el {fecha(x.plan.until)}. Borrar la cuenta no cancela un cobro automático: cancélalo primero.</span></div>}
    <p className="l-soft">Por ley guardamos los pagos, las ganancias y la constancia de lo que aceptaste.{LEGAL && <> Lo explica la <Lee v="privacidad">Política de privacidad</Lee>.</>}</p>
    <form onSubmit={go}><Pass label="Tu contraseña" value={pass} onChange={(e) => setPass(e.target.value)} />{bad && <p className="l-bad" role="alert">{bad}</p>}
      <div className="l-end">{back}{lejos > 0 && <Btn n="nube" disabled={busy} onClick={() => { M.shut(); M.go('cloud'); }}>Traer mis archivos</Btn>}<Btn className="l-borrar is-lleno" type="submit" disabled={busy}>{busy ? 'Borrando…' : 'Borrar para siempre'}</Btn></div></form></Box>;
}
function Inside({ c, Box, borra }) {
  const [yes, setYes] = useState(null); useEffect(() => { let on = true; if (LEGAL) M.whenYes().then((y) => on && setYes(y)); return () => { on = false; }; }, []);
  const ia = useRef(null), [mail, setMail] = useState(false), [step, setStep] = useState(''), [code, setCode] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), sure = c.user.emailVerified;
  useLayoutEffect(() => { if (!step && ia.current && window.Studio936IA?.accountLine) ia.current.replaceChildren(window.Studio936IA.accountLine()); }, [step]);
  useEffect(() => { let on = true; if (!sure) M.mailReady().then((y) => on && setMail(y)); return () => { on = false; }; }, [sure]);
  const run = async (f) => { setBad(''); setBusy(true); try { await f(); return true; } catch (e) { setBad(e.message); return false; } finally { setBusy(false); } };
  const ask = () => run(() => M.askMine()), use = async (v) => { if (v.length < 6) return setBad('Escribe los 6 números del correo.'); if (await run(() => M.confirmMine(v))) setStep('done'); else setCode(''); };
  if (step === 'code') return <Box title="Confirmar mi correo"><p className="l-text">Te mandamos un código a <strong>{c.user.email}</strong>. Sirve durante 15 minutos.</p><form onSubmit={(e) => { e.preventDefault(); use(code); }}><Code value={code} onChange={(v) => { setCode(v); if (v.length === 6 && !busy) use(v); }} />{bad && <p className="l-bad" role="alert">{bad}</p>}<Again ask={ask} busy={busy} /><div className="l-end"><Btn onClick={() => { setStep(''); setBad(''); }}>Volver</Btn><Btn main type="submit" disabled={busy}>{busy ? 'Un momento…' : 'Confirmar'}</Btn></div></form></Box>;
  return <Box title="Mi cuenta"><div className="l-text"><strong>{c.user.name}</strong><span>{c.user.email}</span></div>{step === 'done' && <p className="l-good" role="status"><Ico n="listo" />Tu correo quedó confirmado.</p>}
    {mail && !sure && <div className="l-sure"><span><strong>Confirma tu correo</strong><small>Así puedes recuperar tu cuenta si olvidas la contraseña.</small></span><Btn disabled={busy} onClick={async () => { if (await ask()) { setCode(''); setStep('code'); } }}>{busy ? 'Un momento…' : 'Confirmar'}</Btn></div>}{bad && <p className="l-bad" role="alert">{bad}</p>}
    <p className="l-text"><span>{c.text}</span></p><div ref={ia} /><div className="l-end">{c.todo > 0 ? <Btn n="nube" onClick={M.syncNow}>Subir ahora</Btn> : <Btn n="nube" onClick={() => { M.shut(); M.go('cloud'); }}>Mi nube</Btn>}<i className="l-gap" /><Btn onClick={async () => { await M.logout(); }}>Cerrar sesión</Btn></div>{yes?.terminos && <p className="l-soft l-acepto">Aceptaste los términos y la privacidad el {fecha(Math.max(yes.terminos.at, yes.privacidad?.at || 0))}.</p>}<Legales /><div className="l-adios"><Btn className="l-borrar" onClick={borra}>Borrar mi cuenta</Btn></div></Box>;
}
// way: in (entrar), new (crear), lost (olvidé la contraseña). code: ya va un código en camino. key de cada pantalla: el cursor cae en su primer campo.
function Outside({ then, Box }) {
  const [way, setWay] = useState('in'), [code, setCode] = useState(null), [f, set] = useState({ name: '', email: '', pass: '' }), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), [mail, setMail] = useState(false), [si, setSi] = useState(DOS), up = (k) => (e) => set({ ...f, [k]: e.target.value }), email = f.email.trim();
  useEffect(() => { let on = true; M.mailReady().then((y) => on && setMail(y)); return () => { on = false; }; }, []);
  const go = (w, keep) => { setWay(w); setCode(null); setBad(''); if (!keep) set({ ...f, pass: '' }); }, title = code === null ? { in: 'Entrar a mi cuenta', new: 'Crear mi cuenta', lost: 'Recuperar mi cuenta' }[way] : way === 'lost' ? 'Crear otra contraseña' : 'Confirma tu correo';
  const run = async (job) => { setBad(''); setBusy(true); try { await job(); return true; } catch (e) { if (e.code === 'EMAIL_NOT_VERIFIED') { setCode(''); return true; } setBad(e.message || 'Algo falló. Intenta de nuevo.'); return false; } finally { setBusy(false); } }, done = () => M.ask(M.cloud().waiting ? { type: 'account', then } : then || null), acepta = way === 'new' && si.terminos && si.datos;
  const first = async (e) => {
    e.preventDefault(); if (!email || (way !== 'lost' && !f.pass) || (way === 'new' && !f.name.trim())) return setBad({ in: 'Completa tu correo y tu contraseña.', new: 'Completa tu nombre, tu correo y una contraseña.', lost: 'Escribe el correo de tu cuenta.' }[way]);
    if (way === 'new' && f.pass.length < 8) return setBad('La contraseña necesita al menos 8 letras o números.');
    if (LEGAL && way === 'new' && !(si.terminos && si.datos)) return setBad('Para crear tu cuenta, marca las dos casillas.');
    await run(async () => { if (way === 'lost') { await M.askCode(email); set({ ...f, pass: '' }); return setCode(''); } const r = way === 'new' ? await M.register(f.name.trim(), email, f.pass, acepta) : await M.login(email, f.pass); if (r.needsCode) setCode(''); else done(); });
  };
  const use = async (v) => { if (v.length < 6) return setBad('Escribe los 6 números del correo.'); if (f.pass.length < 8) return setBad('La contraseña necesita al menos 8 letras o números.'); if (!await run(async () => { await M.useCode(email, v, f.pass, acepta); done(); })) setCode(''); };
  if (code !== null) return <Box key="code" title={title}><p className="l-text">{way === 'lost' ? <>Si <strong>{email}</strong> tiene cuenta, ya va un código en camino. Sirve durante 15 minutos.</> : <>Te mandamos un código a <strong>{email}</strong>. Sirve durante 15 minutos.</>}</p><form onSubmit={(e) => { e.preventDefault(); use(code); }}><Code value={code} onChange={(v) => { setCode(v); setBad(''); if (v.length === 6 && way !== 'lost' && !busy) use(v); }} />{way === 'lost' && <Pass label="Contraseña nueva" fresh value={f.pass} onChange={up('pass')} />}{bad && <p className="l-bad" role="alert">{bad}</p>}<Again ask={() => run(() => M.askCode(email))} busy={busy} /><div className="l-end"><Btn disabled={busy} onClick={() => go(way, way !== 'lost')}>Otro correo</Btn><Btn main type="submit" disabled={busy}>{busy ? 'Un momento…' : way === 'lost' ? 'Guardar y entrar' : 'Entrar'}</Btn></div></form></Box>;
  return <Box key={way === 'lost' ? 'lost' : 'door'} title={title}>{way !== 'lost' && <div className="l-tabs" role="tablist">{[['in', 'Entrar'], ['new', 'Crear cuenta']].map(([k, t]) => <button type="button" role="tab" key={k} aria-selected={way === k} className={way === k ? 'is-on' : ''} onClick={() => go(k, true)}>{t}</button>)}</div>}
    <form onSubmit={first}>{way === 'lost' && <p className="l-text">Escribe tu correo y te mandamos un código para crear otra contraseña. Tus canciones siguen igual.</p>}{way === 'new' && <Field label="Tu nombre" value={f.name} autoComplete="name" onChange={up('name')} />}<Field label="Correo" type="email" autoComplete="email" autoCapitalize="none" value={f.email} onChange={up('email')} />{way !== 'lost' && <Pass label="Contraseña" fresh={way === 'new'} value={f.pass} onChange={up('pass')} />}{mail && way === 'in' && <button type="button" className="l-forgot" onClick={() => go('lost')}>Olvidé mi contraseña</button>}{LEGAL && way === 'new' && <Casillas si={si} set={setSi} />}{bad && <p className="l-bad" role="alert">{bad}</p>}
      {way !== 'lost' && <p className="l-soft">Con tu cuenta, tus composiciones, tus grabaciones, tus karaokes, tus audios y tu trabajo del Estudio quedan también en la nube.</p>}<div className="l-end">{way === 'lost' && <Btn disabled={busy} onClick={() => go('in')}>Volver</Btn>}<Btn main type="submit" disabled={busy}>{busy ? 'Un momento…' : { in: 'Entrar', new: 'Crear cuenta', lost: 'Mandarme el código' }[way]}</Btn></div></form>{way === 'in' && <Legales />}</Box>;
}
export function Account({ then, Box }) {
  const c = M.cloud(), [step, setStep] = useState(''), borra = () => setStep('borrar');
  if (step === 'fuera') return <Box key="fuera" title="Tu cuenta se borró"><p className="l-good" role="status"><Ico n="listo" />Borramos tu cuenta y lo que guardaba en la nube.</p><p className="l-text"><span>La música de este equipo sigue aquí. Puedes seguir componiendo sin cuenta, o crear otra cuando quieras.</span></p><div className="l-end"><Btn main onClick={M.shut}>Listo</Btn></div></Box>;
  if (step === 'borrar' && (c.user || c.waiting)) return <Borrar Box={Box} volver={() => setStep('')} listo={() => setStep('fuera')} />;
  return c.user ? <Inside c={c} Box={Box} borra={borra} /> : c.waiting ? <Falta c={c} then={then} Box={Box} borra={borra} /> : <Outside then={then} Box={Box} />;
}
