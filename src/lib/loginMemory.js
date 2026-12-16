// La contraseña con la que el jugador acaba de entrar, sólo en memoria
// (nunca en storage). Sirve para que el paso de primer ingreso no le
// pida escribirla de nuevo: Firebase la necesita para reautenticar
// antes de cambiarla. Si se recarga la página se pierde y el paso
// vuelve a mostrar el campo "Contraseña actual".
let last = ''
export const rememberLoginPassword = (pw) => { last = pw || '' }
export const lastLoginPassword = () => last
export const forgetLoginPassword = () => { last = '' }
