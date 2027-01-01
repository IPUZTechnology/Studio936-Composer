// Lo que solo sabe el dueño del estudio. Vacío: en el texto sale como un espacio por llenar y nada se le muestra al público.
// Para prenderlo: llenar todo, poner revisado: true cuando el abogado lo apruebe, y compilar legal/ y libreria/.
// OJO: el repositorio es público. Aquí va solo lo que la ley pide mostrar, nunca un correo personal.
export const DATOS = {
  nombre: '',     // la empresa o la persona que responde por el estudio, como sale en la Cámara de Comercio
  nit: '',
  direccion: '',  // dirección y ciudad para notificaciones
  correo: '',     // uno solo para clientes y datos personales
  telefono: '',
  desde: '',      // desde qué día rigen, por ejemplo «1 de marzo de 2027»
  pagos: '',      // cada cuánto y desde qué valor se les paga a los artistas
  revisado: false
};
// La versión de cada texto. Sube en uno cuando cambia algo de fondo: entonces a todas las cuentas se les vuelve a pedir el sí. Una coma no la sube.
export const VERSION = { terminos: 1, privacidad: 1 };
export const HUECOS = { nombre: 'nombre de la empresa', nit: 'NIT', direccion: 'dirección y ciudad', correo: 'correo de contacto', telefono: 'teléfono', desde: 'fecha en que empiezan a regir', pagos: 'cada cuánto y desde qué valor se paga' };
export const faltan = (d = DATOS) => Object.keys(HUECOS).filter((k) => !String(d[k] || '').trim());
export const listo = (d = DATOS) => d.revisado === true && !faltan(d).length;
/** ¿Se muestra en el estudio? Con ?borrador en la dirección, también lo que no está listo, para revisarlo. */
export const seVe = () => listo() || /[?&]borrador\b/.test(globalThis.location?.search || '');
