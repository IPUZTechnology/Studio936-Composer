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
function Inside({ c, Box }) {
  const ia = useRef(null), [mail, setMail] = useState(false), [step, setStep] = useState(''), [code, setCode] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), sure = c.user.emailVerified;
  useLayoutEffect(() => { if (!step && ia.current && window.Studio936IA?.accountLine) ia.current.replaceChildren(window.Studio936IA.accountLine()); }, [step]);
  useEffect(() => { let on = true; if (!sure) M.mailReady().then((y) => on && setMail(y)); return () => { on = false; }; }, [sure]);
  const run = async (f) => { setBad(''); setBusy(true); try { await f(); return true; } catch (e) { setBad(e.message); return false; } finally { setBusy(false); } };
  const ask = () => run(() => M.askMine()), use = async (v) => { if (v.length < 6) return setBad('Escribe los 6 números del correo.'); if (await run(() => M.confirmMine(v))) setStep('done'); else setCode(''); };
  if (step === 'code') return <Box title="Confirmar mi correo"><p className="l-text">Te mandamos un código a <strong>{c.user.email}</strong>. Sirve durante 15 minutos.</p><form onSubmit={(e) => { e.preventDefault(); use(code); }}><Code value={code} onChange={(v) => { setCode(v); if (v.length === 6 && !busy) use(v); }} />{bad && <p className="l-bad" role="alert">{bad}</p>}<Again ask={ask} busy={busy} /><div className="l-end"><Btn onClick={() => { setStep(''); setBad(''); }}>Volver</Btn><Btn main type="submit" disabled={busy}>{busy ? 'Un momento…' : 'Confirmar'}</Btn></div></form></Box>;
  return <Box title="Mi cuenta"><div className="l-text"><strong>{c.user.name}</strong><span>{c.user.email}</span></div>{step === 'done' && <p className="l-good" role="status"><Ico n="listo" />Tu correo quedó confirmado.</p>}
    {mail && !sure && <div className="l-sure"><span><strong>Confirma tu correo</strong><small>Así puedes recuperar tu cuenta si olvidas la contraseña.</small></span><Btn disabled={busy} onClick={async () => { if (await ask()) { setCode(''); setStep('code'); } }}>{busy ? 'Un momento…' : 'Confirmar'}</Btn></div>}{bad && <p className="l-bad" role="alert">{bad}</p>}
    <p className="l-text"><span>{c.text}</span></p><div ref={ia} /><div className="l-end">{c.todo > 0 ? <Btn n="nube" onClick={M.syncNow}>Subir ahora</Btn> : <Btn n="nube" onClick={() => { M.shut(); M.go('cloud'); }}>Mi nube</Btn>}<i className="l-gap" /><Btn onClick={async () => { await M.logout(); }}>Cerrar sesión</Btn></div><Legales /></Box>;
}
// way: in (entrar), new (crear), lost (olvidé la contraseña). code: ya va un código en camino. key de cada pantalla: el cursor cae en su primer campo.
function Outside({ then, Box }) {
  const [way, setWay] = useState('in'), [code, setCode] = useState(null), [f, set] = useState({ name: '', email: '', pass: '' }), [bad, setBad] = useState(''), [busy, setBusy] = useState(false), [mail, setMail] = useState(false), [si, setSi] = useState({ terminos: false, datos: false }), up = (k) => (e) => set({ ...f, [k]: e.target.value }), email = f.email.trim();
  useEffect(() => { let on = true; M.mailReady().then((y) => on && setMail(y)); return () => { on = false; }; }, []);
  const go = (w, keep) => { setWay(w); setCode(null); setBad(''); if (!keep) set({ ...f, pass: '' }); }, title = code === null ? { in: 'Entrar a mi cuenta', new: 'Crear mi cuenta', lost: 'Recuperar mi cuenta' }[way] : way === 'lost' ? 'Crear otra contraseña' : 'Confirma tu correo';
  const run = async (job) => { setBad(''); setBusy(true); try { await job(); return true; } catch (e) { if (e.code === 'EMAIL_NOT_VERIFIED') { setCode(''); return true; } setBad(e.message || 'Algo falló. Intenta de nuevo.'); return false; } finally { setBusy(false); } }, done = () => M.ask(then || null);
  const first = async (e) => {
    e.preventDefault(); if (!email || (way !== 'lost' && !f.pass) || (way === 'new' && !f.name.trim())) return setBad({ in: 'Completa tu correo y tu contraseña.', new: 'Completa tu nombre, tu correo y una contraseña.', lost: 'Escribe el correo de tu cuenta.' }[way]);
    if (way === 'new' && f.pass.length < 8) return setBad('La contraseña necesita al menos 8 letras o números.');
    if (LEGAL && way === 'new' && !(si.terminos && si.datos)) return setBad('Para crear tu cuenta, marca las dos casillas.');
    await run(async () => { if (way === 'lost') { await M.askCode(email); set({ ...f, pass: '' }); return setCode(''); } const r = way === 'new' ? await M.register(f.name.trim(), email, f.pass) : await M.login(email, f.pass); if (r.needsCode) setCode(''); else done(); });
  };
  const use = async (v) => { if (v.length < 6) return setBad('Escribe los 6 números del correo.'); if (f.pass.length < 8) return setBad('La contraseña necesita al menos 8 letras o números.'); if (!await run(async () => { await M.useCode(email, v, f.pass); done(); })) setCode(''); };
  if (code !== null) return <Box key="code" title={title}><p className="l-text">{way === 'lost' ? <>Si <strong>{email}</strong> tiene cuenta, ya va un código en camino. Sirve durante 15 minutos.</> : <>Te mandamos un código a <strong>{email}</strong>. Sirve durante 15 minutos.</>}</p><form onSubmit={(e) => { e.preventDefault(); use(code); }}><Code value={code} onChange={(v) => { setCode(v); setBad(''); if (v.length === 6 && way !== 'lost' && !busy) use(v); }} />{way === 'lost' && <Pass label="Contraseña nueva" fresh value={f.pass} onChange={up('pass')} />}{bad && <p className="l-bad" role="alert">{bad}</p>}<Again ask={() => run(() => M.askCode(email))} busy={busy} /><div className="l-end"><Btn disabled={busy} onClick={() => go(way, way !== 'lost')}>Otro correo</Btn><Btn main type="submit" disabled={busy}>{busy ? 'Un momento…' : way === 'lost' ? 'Guardar y entrar' : 'Entrar'}</Btn></div></form></Box>;
  return <Box key={way === 'lost' ? 'lost' : 'door'} title={title}>{way !== 'lost' && <div className="l-tabs" role="tablist">{[['in', 'Entrar'], ['new', 'Crear cuenta']].map(([k, t]) => <button type="button" role="tab" key={k} aria-selected={way === k} className={way === k ? 'is-on' : ''} onClick={() => go(k, true)}>{t}</button>)}</div>}
    <form onSubmit={first}>{way === 'lost' && <p className="l-text">Escribe tu correo y te mandamos un código para crear otra contraseña. Tus canciones siguen igual.</p>}{way === 'new' && <Field label="Tu nombre" value={f.name} autoComplete="name" onChange={up('name')} />}<Field label="Correo" type="email" autoComplete="email" autoCapitalize="none" value={f.email} onChange={up('email')} />{way !== 'lost' && <Pass label="Contraseña" fresh={way === 'new'} value={f.pass} onChange={up('pass')} />}{mail && way === 'in' && <button type="button" className="l-forgot" onClick={() => go('lost')}>Olvidé mi contraseña</button>}{LEGAL && way === 'new' && <div className="l-casillas"><Casilla on={si.terminos} set={(v) => setSi({ ...si, terminos: v })}>Soy mayor de 18 años y acepto los <Lee v="terminos">Términos de uso</Lee></Casilla><Casilla on={si.datos} set={(v) => setSi({ ...si, datos: v })}>Autorizo el uso de mis datos como dice la <Lee v="privacidad">Política de privacidad</Lee></Casilla></div>}{bad && <p className="l-bad" role="alert">{bad}</p>}
      {way !== 'lost' && <p className="l-soft">Con tu cuenta, tus composiciones, tus grabaciones, tus karaokes, tus audios y tu trabajo del Estudio quedan también en la nube.</p>}<div className="l-end">{way === 'lost' && <Btn disabled={busy} onClick={() => go('in')}>Volver</Btn>}<Btn main type="submit" disabled={busy}>{busy ? 'Un momento…' : { in: 'Entrar', new: 'Crear cuenta', lost: 'Mandarme el código' }[way]}</Btn></div></form>{way === 'in' && <Legales />}</Box>;
}
export function Account({ then, Box }) { const c = M.cloud(); return c.user ? <Inside c={c} Box={Box} /> : <Outside then={then} Box={Box} />; }
