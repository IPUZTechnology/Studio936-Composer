// Teclado y pedal por MIDI. Un pedal manda una nota, un control (CC) o un programa: se aprende el que sea pisándolo una vez.
const NOTES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
export const noteName = (n) => NOTES[n % 12] + (Math.floor(n / 12) - 1);
/** Qué se pisó: { kind, n }, o null si es soltar, reloj o una rueda que se mueve. */
export function press([st, n, v]) { const c = st & 240; return c === 144 && v ? { kind: 'nota', n } : c === 176 && v >= 64 && n < 120 ? { kind: 'cc', n } : c === 192 ? { kind: 'programa', n } : null; }
export const same = (a, b) => !!a && !!b && a.kind === b.kind && a.n === b.n;
/** Los nombres de lo conectado. El Flow 8 también trae un puerto MIDI de control, que no es un teclado. */
export const ports = (access) => [...access.inputs.values()].filter((i) => i.state !== 'disconnected' && !/flow ?8|midi through|iac driver/i.test(i.name || '')).map((i) => i.name || 'Teclado MIDI');
