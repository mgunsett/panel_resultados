// ─── HISTORIA DE INSTAGRAM (1080 × 1920) ─────────────────────────
// Se dibuja en un <canvas> en el navegador del jugador: la foto que
// suba no sale de su teléfono. Siete diseños, cada uno con dos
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
import * as titular from './story/designs/titular'

export { W, H } from './story/kit'

const BY_ID = { estadio, doble, carta, marcador, collage, bandas, titular }

export const DESIGNS = [
  { id: 'estadio', name: 'Estadio' },
  { id: 'doble', name: 'Doble' },
  { id: 'carta', name: 'Carta' },
  { id: 'marcador', name: 'Marcador' },
  { id: 'collage', name: 'Collage' },
  { id: 'bandas', name: 'Bandas' },
  { id: 'titular', name: 'Titular' },
]

export function drawStory(canvas, { design = 'estadio', kind, data, ...opts }) {
  const x = canvas.getContext('2d')
  x.save()
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'
  x.clearRect(0, 0, canvas.width, canvas.height)
  const d = BY_ID[design] || estadio
  d[kind === 'year' ? 'year' : 'last'](createKit(x, data, opts))
  x.restore()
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
