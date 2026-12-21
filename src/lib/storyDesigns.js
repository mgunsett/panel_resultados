// ─── HISTORIA DE INSTAGRAM (1080 × 1920) ─────────────────────────
// Se dibuja en un <canvas> en el navegador del jugador: la foto que
// suba no sale de su teléfono. Seis diseños, cada uno con dos
// versiones: último partido y rewind del año. El kit (story/kit.js)
// tiene lo común; cada diseño vive en story/designs/. Con el recorte
// del jugador (foto sin fondo) se arman los efectos de profundidad; sin
// recorte cada diseño se ve igual pero plano. Los datos los arma
// storyData.js: todo campo puede faltar y esa línea no se dibuja.

import { createKit } from './story/kit'
import * as estadio from './story/designs/estadio'
import * as doble from './story/designs/doble'
import * as carta from './story/designs/carta'
import * as marcador from './story/designs/marcador'
import * as collage from './story/designs/collage'
import * as bandas from './story/designs/bandas'
import * as tablero from './story/designs/tablero'
import * as foco from './story/designs/foco'

export { W, H } from './story/kit'

// Marcador, Collage y Bandas quedan en el código pero ya no se ofrecen.
const BY_ID = { foco, tablero, estadio, doble, carta, marcador, collage, bandas }

// `fits`: cuántos de los datos elegidos entran en cada versión. Se usan
// los primeros, en el orden que los marcó el jugador; con `hero`, el
// rating (si lo eligió) va aparte, en el número grande.
export const DESIGNS = [
  { id: 'tablero', name: 'Tablero', fits: { last: { n: 7 }, year: { n: 7 } } },
  { id: 'doble', name: 'Doble', fits: { last: { n: 3, hero: true }, year: { n: 5 } } },
  { id: 'estadio', name: 'Estadio', fits: { last: { n: 2, hero: true }, year: { n: 4 } } },
  { id: 'carta', name: 'Carta', fits: { last: { n: 6, hero: true }, year: { n: 6, hero: true } } },
  { id: 'foco', name: 'Foco', fits: { last: { n: 6, hero: true }, year: { n: 7, hero: true } } },
]

// Cuáles de los datos elegidos (claves, en orden) se ven en un diseño.
export function usedStats(design, kind, keys) {
  const f = (DESIGNS.find((d) => d.id === design) || DESIGNS[0]).fits[kind === 'year' ? 'year' : 'last']
  if (!f.hero || !keys.includes('rating')) return keys.slice(0, f.n)
  return ['rating', ...keys.filter((k) => k !== 'rating').slice(0, f.n)]
}

export function drawStory(canvas, { design = 'tablero', kind, data, ...opts }) {
  const x = canvas.getContext('2d')
  x.save()
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'
  x.clearRect(0, 0, canvas.width, canvas.height)
  const d = BY_ID[design] || tablero
  const k = createKit(x, data, { ...opts, kind: kind === 'year' ? 'year' : 'last' })
  try { d[kind === 'year' ? 'year' : 'last'](k) } finally { x.restore() }
  // Dónde quedó cada capa movible (nombre, número, datos), en píxeles de
  // la historia: la ventana la marca y deja tocarla para elegirla.
  return k.placed
}

// Las fuentes tienen que estar cargadas antes de dibujar: el canvas no
// espera a la hoja de Google Fonts.
export function loadStoryFonts() {
  if (!document.fonts?.load) return Promise.resolve()
  return Promise.all([
    '400 100px Anton', '800 40px Archivo', '700 40px Archivo', '600 40px Archivo',
    '400 100px "DM Serif Display"', '400 60px "Permanent Marker"',
  ].map((f) => document.fonts.load(f))).catch(() => {})
}

// Una imagen lista para el canvas. Con crossOrigin, una foto de otro
// dominio que no mande CORS falla en vez de "ensuciar" el canvas (y que
// después no se pueda exportar el PNG).
export function loadImage(src) {
  return new Promise((ok) => {
    if (!src) { ok(null); return }
    const i = new Image()
    if (/^https?:/.test(src) && !src.startsWith(window.location.origin)) i.crossOrigin = 'anonymous'
    i.onload = () => ok(i)
    i.onerror = () => ok(null)
    i.src = src
  })
}
