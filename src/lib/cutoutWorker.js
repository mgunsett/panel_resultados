// ─── RECORTE DE LA FOTO SUBIDA, EN UN WORKER ─────────────────────
// Corre el modelo ISNet (el mismo de los recortes de la ficha) con
// onnxruntime-web. Va en un worker para que la ventana no se congele
// los segundos que tarda. Recibe la foto ya llevada a 1024 × 1024
// (RGBA) y devuelve la máscara (0 a 1) de 1024 × 1024.

import * as ort from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import mjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'

ort.env.wasm.wasmPaths = { wasm, mjs }
ort.env.wasm.numThreads = 1

// BASE_URL: "/" en local, el sitio de Netlify en producción (panelUrl.js).
const PARTS = ['part0', 'part1'].map((p) => `${import.meta.env.BASE_URL}models/recorte/isnet-fp16.${p}`)
const S = 1024

let session = null
async function getSession() {
  if (!session) {
    session = (async () => {
      const bufs = await Promise.all(PARTS.map(async (u) => {
        const r = await fetch(u)
        if (!r.ok) throw new Error(`modelo ${r.status}`)
        return new Uint8Array(await r.arrayBuffer())
      }))
      const all = new Uint8Array(bufs.reduce((a, b) => a + b.length, 0))
      let o = 0
      for (const b of bufs) { all.set(b, o); o += b.length }
      return ort.InferenceSession.create(all, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
    })()
    session.catch(() => { session = null })
  }
  return session
}

self.onmessage = async ({ data }) => {
  const { id, pixels } = data
  try {
    const s = await getSession()
    // Igual que rembg: valores divididos por el máximo y centrados en 0.
    let max = 1
    for (let i = 0; i < pixels.length; i += 4) { if (pixels[i] > max) max = pixels[i]; if (pixels[i + 1] > max) max = pixels[i + 1]; if (pixels[i + 2] > max) max = pixels[i + 2] }
    const n = S * S
    const x = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) {
      x[i] = pixels[i * 4] / max - 0.5
      x[n + i] = pixels[i * 4 + 1] / max - 0.5
      x[2 * n + i] = pixels[i * 4 + 2] / max - 0.5
    }
    const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, S, S]) })
    const m = out[s.outputNames[0]].data
    let lo = Infinity; let hi = -Infinity
    for (let i = 0; i < n; i++) { if (m[i] < lo) lo = m[i]; if (m[i] > hi) hi = m[i] }
    const mask = new Float32Array(n)
    const k = hi > lo ? 1 / (hi - lo) : 0
    for (let i = 0; i < n; i++) mask[i] = (m[i] - lo) * k
    self.postMessage({ id, mask }, [mask.buffer])
  } catch (err) {
    self.postMessage({ id, error: String(err?.message || err) })
  }
}
