// ─── RECORTE DEL JUGADOR (foto sin fondo) ────────────────────────
// Lo usan los efectos de profundidad de la historia (storyDesigns.js).
//
// Fotos de la ficha: el recorte se genera una vez y se guarda en
// public/players/recorte/ con el mismo nombre de archivo.
//
// Foto subida por el jugador: se recorta en su navegador con ISNet, el
// mismo modelo que se usó para los recortes de la ficha (ver
// cutoutWorker.js). La foto no sale del teléfono: lo único que se
// descarga es el modelo (~90 MB) y su motor (~15 MB), una sola vez y
// sólo cuando sube una foto.

import { loadImage } from './storyDesigns'
import { isEmbedded, panelPath, panelUrl } from './panelUrl'
import workerUrl from './cutoutWorker.js?worker&url'

const S = 1024 // lado de la imagen que recibe el modelo

// /players/guido_mainero.webp → /players/recorte/guido_mainero.webp
export function fichaCutoutUrl(photo) {
  const m = /^\/players\/([^/]+)\.(webp|png|jpe?g)$/i.exec(panelPath(photo))
  return m ? panelUrl(`/players/recorte/${m[1]}.webp`) : null
}

export const loadFichaCutout = (photo) => loadImage(fichaCutoutUrl(photo))

// Silueta opcional para el diseño Doble (por ejemplo, el jugador de
// espaldas con su nombre y número), ya sin fondo:
// public/players/silueta/<slug>.webp. Si no está, el diseño usa el recorte.
export const loadSilhouette = (slug) => (slug ? loadImage(panelUrl(`/players/silueta/${slug}.webp`)) : Promise.resolve(null))

// El modelo corre en un worker (no congela la ventana mientras recorta).
let worker = null
let seq = 0
const pending = new Map()
// El navegador no deja crear un worker con un archivo de otro dominio:
// en la web de LED Sports se crea uno propio que importa el de Netlify.
function newWorker() {
  if (!isEmbedded) return new Worker(workerUrl, { type: 'module' })
  const own = URL.createObjectURL(new Blob([`import ${JSON.stringify(workerUrl)}`], { type: 'text/javascript' }))
  return new Worker(own, { type: 'module' })
}
function getWorker() {
  if (!worker) {
    worker = newWorker()
    worker.onmessage = ({ data }) => {
      const p = pending.get(data.id); if (!p) return
      pending.delete(data.id)
      if (data.error) p.fail(new Error(data.error)); else p.ok(data.mask)
    }
    worker.onerror = (e) => { pending.forEach((p) => p.fail(e)); pending.clear(); worker = null }
  }
  return worker
}
function maskOf(pixels) {
  return new Promise((ok, fail) => {
    const id = ++seq
    pending.set(id, { ok, fail })
    getWorker().postMessage({ id, pixels }, [pixels.buffer])
  })
}

// Bordes: la máscara del modelo es de 1024 × 1024. Se lleva al tamaño de
// la foto, se le sube el contraste (lo dudoso del borde, que suele ser
// fondo pegado al jugador, se va) y se come un píxel del contorno, para
// que no quede el halo del color del fondo alrededor del jugador.
function refine(mask, w, h) {
  const m = document.createElement('canvas'); m.width = S; m.height = S
  const mx = m.getContext('2d'); const md = mx.createImageData(S, S)
  for (let i = 0; i < mask.length; i++) md.data[i * 4 + 3] = Math.round(mask[i] * 255)
  mx.putImageData(md, 0, 0)
  const big = document.createElement('canvas'); big.width = w; big.height = h
  const bx = big.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(m, 0, 0, w, h)
  const d = bx.getImageData(0, 0, w, h); const a = d.data
  const src = new Uint8ClampedArray(w * h)
  for (let i = 0; i < w * h; i++) {
    const v = a[i * 4 + 3] / 255
    src[i] = Math.round(Math.min(1, Math.max(0, (v - 0.35) / 0.4)) * 255)
  }
  // Erosión de 1 px (mínimo de la cruz): el borde queda dentro del jugador.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      let v = src[i]
      if (x > 0 && src[i - 1] < v) v = src[i - 1]
      if (x < w - 1 && src[i + 1] < v) v = src[i + 1]
      if (y > 0 && src[i - w] < v) v = src[i - w]
      if (y < h - 1 && src[i + w] < v) v = src[i + w]
      a[i * 4 + 3] = v
    }
  }
  bx.putImageData(d, 0, 0)
  return big
}

// Canvas con la foto sin fondo, con las mismas proporciones que `img`,
// o null si no se pudo.
export async function cutoutFrom(img) {
  try {
    const scale = Math.min(1, 1400 / Math.max(img.width, img.height))
    const w = Math.round(img.width * scale); const h = Math.round(img.height * scale)
    const src = document.createElement('canvas'); src.width = w; src.height = h
    src.getContext('2d').drawImage(img, 0, 0, w, h)
    // El modelo recibe la foto estirada a 1024 × 1024 (como en rembg).
    const sq = document.createElement('canvas'); sq.width = S; sq.height = S
    const sx = sq.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(img, 0, 0, S, S)
    const mask = await maskOf(sx.getImageData(0, 0, S, S).data)
    const alpha = refine(mask, w, h)
    const out = document.createElement('canvas'); out.width = w; out.height = h
    const ox = out.getContext('2d')
    ox.drawImage(src, 0, 0)
    ox.globalCompositeOperation = 'destination-in'
    ox.drawImage(alpha, 0, 0)
    return out
  } catch (err) {
    console.warn('No se pudo recortar la foto:', err)
    return null
  }
}
