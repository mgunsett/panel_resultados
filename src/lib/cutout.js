// ─── RECORTE DEL JUGADOR (foto sin fondo) ────────────────────────
// Lo usan los efectos de profundidad de la historia (storyDesigns.js).
//
// Fotos de la ficha: el recorte se genera una vez y se guarda en
// public/players/recorte/ con el mismo nombre de archivo.
//
// Foto subida por el jugador: se recorta en su navegador con MediaPipe
// (modelo de segmentación de personas). La foto no sale del teléfono:
// lo único que se descarga es el modelo (~16 MB) y su motor (~15 MB),
// una sola vez y sólo cuando sube una foto.

import { loadImage } from './storyDesigns'

const MP_VERSION = '1.4.0' // igual a @mediapipe/tasks-vision en package.json
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`
const MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite'

// /players/guido_mainero.webp → /players/recorte/guido_mainero.webp
export function fichaCutoutUrl(photo) {
  const m = /^\/players\/([^/]+)\.(webp|png|jpe?g)$/i.exec(String(photo || ''))
  return m ? `/players/recorte/${m[1]}.webp` : null
}

export const loadFichaCutout = (photo) => loadImage(fichaCutoutUrl(photo))

// Silueta opcional para el diseño Doble (por ejemplo, el jugador de
// espaldas con su nombre y número), ya sin fondo:
// public/players/silueta/<slug>.webp. Si no está, el diseño usa el recorte.
export const loadSilhouette = (slug) => (slug ? loadImage(`/players/silueta/${slug}.webp`) : Promise.resolve(null))

let segmenterPromise = null
function segmenter() {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision')
      const files = await FilesetResolver.forVisionTasks(WASM)
      return ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL },
        runningMode: 'IMAGE',
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      })
    })()
    segmenterPromise.catch(() => { segmenterPromise = null })
  }
  return segmenterPromise
}

// Canvas con la foto sin fondo, con las mismas proporciones que `img`,
// o null si no se pudo.
export async function cutoutFrom(img) {
  try {
    const seg = await segmenter()
    const scale = Math.min(1, 1100 / Math.max(img.width, img.height))
    const w = Math.round(img.width * scale); const h = Math.round(img.height * scale)
    const src = document.createElement('canvas'); src.width = w; src.height = h
    src.getContext('2d').drawImage(img, 0, 0, w, h)
    const res = seg.segment(src)
    // Categoría 0 = fondo: lo que no es fondo es la persona.
    const bg = res.confidenceMasks?.[0]
    if (!bg) { res.close?.(); return null }
    const mw = bg.width; const mh = bg.height
    const f = bg.getAsFloat32Array()
    const mask = document.createElement('canvas'); mask.width = mw; mask.height = mh
    const mx = mask.getContext('2d'); const md = mx.createImageData(mw, mh)
    for (let i = 0; i < f.length; i++) {
      const a = Math.min(1, Math.max(0, (1 - f[i] - 0.3) / 0.4))
      md.data[i * 4 + 3] = Math.round(a * 255)
    }
    mx.putImageData(md, 0, 0)
    res.close?.()
    const out = document.createElement('canvas'); out.width = w; out.height = h
    const ox = out.getContext('2d')
    ox.drawImage(src, 0, 0)
    ox.globalCompositeOperation = 'destination-in'
    ox.imageSmoothingQuality = 'high'
    ox.drawImage(mask, 0, 0, w, h)
    return out
  } catch (err) {
    console.warn('No se pudo recortar la foto:', err)
    return null
  }
}
