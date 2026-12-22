// "Más tarde" en el aviso de cambio de contraseña del primer ingreso.
// Dura lo que la sesión de la pestaña: al salir (logout) o en un
// ingreso nuevo se le vuelve a preguntar, hasta que la cambie.
const KEY = 'ledsports:pw-later'

export function isPasswordPostponed(uid) {
  try { return Boolean(uid) && sessionStorage.getItem(KEY) === uid } catch { return false }
}
export function postponePassword(uid) {
  try { sessionStorage.setItem(KEY, uid) } catch { /* sin storage: dura hasta recargar */ }
}
export function clearPasswordPostpone() {
  try { sessionStorage.removeItem(KEY) } catch { /* nada */ }
}
