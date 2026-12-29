// Normaliza nombres para comparar "Rondelli" con "M. Rondelli" o
// "Martínez" con "Martinez". Puro: lo usan el panel y las funciones.
export function normalizeName(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
