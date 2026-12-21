// ─── KIT DE DIBUJO DE LAS HISTORIAS ──────────────────────────────
// Lo que comparten los seis diseños: colores, tipografías, texto que se
// ajusta al ancho, la foto (con el encuadre que eligió el jugador), el
// jugador recortado, texturas, los datos ya formateados (story/stats.js)
// y las capas que el jugador mueve (nombre, número grande y datos).

import { lastOptions, suggestedStats, yearOptions } from './stats'

export const W = 1080
export const H = 1920

export const C = {
  bg: '#0f0e0d', ink: '#f4f3ef', soft: '#dcd7cf', mute: '#9a948b', line: '#2f2c29',
  or: '#f28a12', orDeep: '#b85a06', orLight: '#ffc27a', cream: '#f3ece2', dark: '#121110', ok: '#4cc77f',
}
export const AF = 'Anton, Impact, sans-serif'
export const BF = 'Archivo, system-ui, sans-serif'
export const SF = '"DM Serif Display", Georgia, serif'
export const MF = '"Permanent Marker", "Comic Sans MS", cursive'

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const POS_SHORT = { Arquero: 'ARQ', Defensor: 'DEF', Mediocampista: 'MED', Delantero: 'DEL' }

export const n = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v))
export const dec = (v, d) => Number(v).toFixed(d).replace('.', ',')
export const miles = (v) => Number(v).toLocaleString('es-AR')
export function fecha(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''))
  return m ? `${Number(m[3])} ${MES[Number(m[2]) - 1]} ${m[1]}` : ''
}

// Generador pseudoaleatorio fijo: las texturas salen siempre iguales.
export function rng(seed = 7) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}

// La persona más grande del recorte: su caja (0 a 1) y una máscara con
// sólo ella, para que los compañeros o rivales que salen en la foto no
// aparezcan en los efectos.
const mains = new WeakMap()
function mainPerson(cut) {
  if (mains.has(cut)) return mains.get(cut)
  const gw = 120; const gh = Math.max(1, Math.round((gw * cut.height) / cut.width))
  const c = document.createElement('canvas'); c.width = gw; c.height = gh
  const cx = c.getContext('2d'); cx.drawImage(cut, 0, 0, gw, gh)
  const a = cx.getImageData(0, 0, gw, gh).data
  const on = (i) => a[i * 4 + 3] > 90
  const label = new Int32Array(gw * gh); let best = null; let id = 0
  for (let i = 0; i < gw * gh; i++) {
    if (label[i] || !on(i)) continue
    id++
    const stack = [i]; label[i] = id; let cnt = 0; let x0 = gw; let x1 = 0; let y0 = gh; let y1 = 0
    while (stack.length) {
      const k = stack.pop(); const kx = k % gw; const ky = (k - kx) / gw; cnt++
      if (kx < x0) x0 = kx; if (kx > x1) x1 = kx; if (ky < y0) y0 = ky; if (ky > y1) y1 = ky
      for (const nb of [k - 1, k + 1, k - gw, k + gw]) {
        if (nb < 0 || nb >= gw * gh || label[nb] || !on(nb)) continue
        if ((nb === k - 1 && kx === 0) || (nb === k + 1 && kx === gw - 1)) continue
        label[nb] = id; stack.push(nb)
      }
    }
    if (!best || cnt > best.cnt) best = { id, cnt, x: x0 / gw, y: y0 / gh, w: (x1 - x0 + 1) / gw, h: (y1 - y0 + 1) / gh }
  }
  let only = null
  if (best) {
    // Máscara de la persona (un poco engordada) y el recorte sólo con ella.
    const m = document.createElement('canvas'); m.width = gw; m.height = gh
    const mx = m.getContext('2d'); const md = mx.createImageData(gw, gh)
    for (let i = 0; i < gw * gh; i++) {
      const kx = i % gw; const ky = (i - kx) / gw; let hit = false
      for (let dy = -2; dy <= 2 && !hit; dy++) for (let dx = -2; dx <= 2 && !hit; dx++) {
        const X = kx + dx; const Y = ky + dy
        if (X >= 0 && X < gw && Y >= 0 && Y < gh && label[Y * gw + X] === best.id) hit = true
      }
      md.data[i * 4 + 3] = hit ? 255 : 0
    }
    mx.putImageData(md, 0, 0)
    only = document.createElement('canvas'); only.width = cut.width; only.height = cut.height
    const ox = only.getContext('2d'); ox.drawImage(cut, 0, 0)
    ox.globalCompositeOperation = 'destination-in'; ox.imageSmoothingQuality = 'high'; ox.drawImage(m, 0, 0, cut.width, cut.height)
  }
  const res = { box: best, only }
  mains.set(cut, res)
  return res
}
export const personBox = (cut) => mainPerson(cut).box

// Grano fotográfico: una baldosa de ruido que se repite.
let noiseTile = null
function getNoise() {
  if (noiseTile) return noiseTile
  const c = document.createElement('canvas'); c.width = 256; c.height = 256
  const cx = c.getContext('2d'); const d = cx.createImageData(256, 256); const r = rng(11)
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.floor(r() * 255); d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v; d.data[i + 3] = 255 }
  cx.putImageData(d, 0, 0)
  noiseTile = c
  return c
}

// El logo horizontal con "SPORTS" en oscuro, para fondos claros.
const darkMarks = new WeakMap()
function darkWordmark(img) {
  if (darkMarks.has(img)) return darkMarks.get(img)
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
  const cx = c.getContext('2d'); cx.drawImage(img, 0, 0)
  const d = cx.getImageData(0, 0, c.width, c.height); const a = d.data
  for (let i = 0; i < a.length; i += 4) {
    const sat = Math.max(a[i], a[i + 1], a[i + 2]) - Math.min(a[i], a[i + 1], a[i + 2])
    if (sat < 40) { a[i] = 18; a[i + 1] = 17; a[i + 2] = 16 }
  }
  cx.putImageData(d, 0, 0)
  darkMarks.set(img, c)
  return c
}

// Color principal del club, sacado del escudo: el tono con más píxeles
// saturados. Sin escudo (o si es blanco y negro), el naranja de LED.
const crestColors = new WeakMap()
export function crestColor(crest) {
  if (!crest) return null
  if (crestColors.has(crest)) return crestColors.get(crest)
  let res = null
  try {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64
    const cx = c.getContext('2d'); cx.drawImage(crest, 0, 0, 64, 64)
    const d = cx.getImageData(0, 0, 64, 64).data
    const bins = Array.from({ length: 24 }, () => ({ n: 0, r: 0, g: 0, b: 0 }))
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue
      const r = d[i] / 255; const g = d[i + 1] / 255; const b = d[i + 2] / 255
      const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const sat = mx ? (mx - mn) / mx : 0
      if (sat < 0.35 || mx < 0.2) continue
      let h = 0
      if (mx === r) h = ((g - b) / (mx - mn)) % 6; else if (mx === g) h = (b - r) / (mx - mn) + 2; else h = (r - g) / (mx - mn) + 4
      const bin = bins[Math.floor((((h * 60) + 360) % 360) / 15)]
      bin.n++; bin.r += d[i]; bin.g += d[i + 1]; bin.b += d[i + 2]
    }
    const best = bins.reduce((a, b) => (b.n > a.n ? b : a))
    if (best.n > 40) res = [best.r / best.n, best.g / best.n, best.b / best.n].map(Math.round)
  } catch { res = null }
  crestColors.set(crest, res)
  return res
}

export function createKit(x, data, opts) {
  const { player: P, last: L, season: S } = data
  // Encuadre que elige el jugador: px/py corren la foto (en píxeles de la
  // historia) y zoom la agranda o achica (0,6 a 2).
  const { img, cut, back, backCut, crest, rivalCrest, wordmark, silhouette, px = 0, py = 0, zoom = 1, kind = 'last', stats: statKeys, layers = {} } = opts
  const fy = 0.3

  const fit = (t, font, max, size, min = 24) => {
    let s = size
    for (; s > min; s -= 2) { x.font = font.replace('{s}', s); if (x.measureText(t).width <= max) break }
    x.font = font.replace('{s}', s)
    return s
  }
  const txt = (t, X, Y, font, color, align = 'left') => { x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(t, X, Y) }
  // Texto con espaciado entre letras (para rótulos chicos).
  const track = (t, X, Y, font, color, sp, align = 'left') => {
    x.font = font; x.fillStyle = color; x.textAlign = 'left'
    const chars = String(t).split(''); const ws = chars.map((ch) => x.measureText(ch).width)
    const total = ws.reduce((a, b) => a + b, 0) + sp * (chars.length - 1)
    let cx = align === 'center' ? X - total / 2 : align === 'right' ? X - total : X
    chars.forEach((ch, i) => { x.fillText(ch, cx, Y); cx += ws[i] + sp })
    return total
  }
  // Texto repartido para ocupar exactamente `width`.
  const spread = (t, X, Y, width, font, mode = 'fill') => {
    x.font = font; x.textAlign = 'left'
    const chars = String(t).split(''); const ws = chars.map((ch) => x.measureText(ch).width)
    const gap = chars.length > 1 ? (width - ws.reduce((a, b) => a + b, 0)) / (chars.length - 1) : 0
    chars.reduce((cx, ch, i) => { if (mode === 'fill') x.fillText(ch, cx, Y); else x.strokeText(ch, cx, Y); return cx + ws[i] + gap }, X)
  }
  const lin = (x0, y0, x1, y1, stops) => { const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g }
  const shadow = (color, blur, ox = 0, oy = 0) => { x.shadowColor = color; x.shadowBlur = blur; x.shadowOffsetX = ox; x.shadowOffsetY = oy }
  const noShadow = () => shadow('transparent', 0)

  // ── Foto ──
  const rectOf = (dx, dy, dw, dh) => {
    // La foto siempre cubre el recuadro: no se achica menos que eso y el
    // corrimiento se frena en los bordes.
    const s = Math.max(dw / img.width, dh / img.height) * Math.max(1, zoom)
    const w = img.width * s; const h = img.height * s
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
    return { x: clamp(dx + (dw - w) / 2 + px, dx + dw - w, dx), y: clamp(dy + (dh - h) * fy + py, dy + dh - h, dy), w, h }
  }
  const placeholder = (dx, dy, dw, dh) => {
    x.fillStyle = '#1f1d1b'; x.fillRect(dx, dy, dw, dh)
    const ini = P.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
    x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip()
    x.font = `400 ${Math.round(Math.min(dw, dh) * 0.7)}px ${AF}`; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(242,138,18,.45)'
    x.strokeText(ini, dx + dw / 2, dy + dh * 0.62); x.restore()
  }
  // La foto cubriendo un rectángulo. Devuelve dónde quedó (para el recorte).
  const photo = (dx, dy, dw, dh) => {
    if (!img) { placeholder(dx, dy, dw, dh); return null }
    const r = rectOf(dx, dy, dw, dh)
    x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip(); x.drawImage(img, r.x, r.y, r.w, r.h); x.restore()
    return r
  }
  // Con recorte: dónde poner la foto para que el jugador quede centrado
  // en `cx`, con la cabeza en `top` y `h` de alto. El encuadre lo mueve y
  // lo agranda o achica.
  const hasCut = Boolean(img && cut && personBox(cut))
  const personRect = (cx, top, h, maxW) => {
    if (!hasCut) return null
    const b = personBox(cut)
    // Con maxW, un jugador muy ancho (brazos abiertos, en carrera) se achica.
    // Los pies quedan siempre en `top + h`: el jugador apoyado, nunca
    // flotando, aunque se achique por ancho o con el zoom.
    if (maxW) { const pw = (h / b.h) * b.w * (img.width / img.height); if (pw > maxW) { const h0 = h; h *= maxW / pw; top += h0 - h } }
    const ph = h * zoom
    const rh = ph / b.h; const rw = (rh * img.width) / img.height
    // Agranda o achica desde los pies.
    const y = top + (h - ph) + py - b.y * rh
    return { x: cx + px - (b.x + b.w / 2) * rw, y, w: rw, h: rh }
  }
  const drawImg = (r, clip) => { if (!r) return; x.save(); if (clip) { x.beginPath(); clip(); x.clip() } x.drawImage(img, r.x, r.y, r.w, r.h); x.restore() }
  const drawCut = (r, clip) => { if (!r || !cut) return false; x.save(); if (clip) { x.beginPath(); clip(); x.clip() } x.drawImage(cut, r.x, r.y, r.w, r.h); x.restore(); return true }
  // Sólo el jugador principal: recorta el recorte a su columna.
  const drawMain = (r, pad = 40, clip) => {
    if (!r || !hasCut) return false
    x.save(); if (clip) { x.beginPath(); clip(); x.clip() }
    x.drawImage(mainPerson(cut).only, r.x, r.y, r.w, r.h); x.restore()
    return true
  }
  // Foto desenfocada (achicar y agrandar: anda en todos los navegadores).
  const blurred = (dx, dy, dw, dh, amount = 36) => {
    const sw = Math.max(4, Math.round(dw / amount)); const sh = Math.max(4, Math.round(dh / amount))
    const small = document.createElement('canvas'); small.width = sw; small.height = sh
    const sx = small.getContext('2d')
    if (img) { const s = Math.max(sw / img.width, sh / img.height); sx.drawImage(img, (sw - img.width * s) / 2, (sh - img.height * s) * fy, img.width * s, img.height * s) } else { sx.fillStyle = '#1f1d1b'; sx.fillRect(0, 0, sw, sh) }
    const mid = document.createElement('canvas'); mid.width = sw * 4; mid.height = sh * 4
    const mx = mid.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(small, 0, 0, mid.width, mid.height)
    x.save(); x.imageSmoothingQuality = 'high'; x.drawImage(mid, dx, dy, dw, dh); x.restore()
  }
  // El mismo pedazo de foto que dibuja `r` (con su encuadre), desenfocado
  // y recortado a la caja: el fondo de cancha detrás del jugador nítido.
  const blurredIn = (r, dx, dy, dw, dh, amount = 14) => {
    if (!img || !r) return
    const sw = Math.max(4, Math.round(dw / amount)); const sh = Math.max(4, Math.round(dh / amount))
    const small = document.createElement('canvas'); small.width = sw; small.height = sh
    const s = sw / dw
    small.getContext('2d').drawImage(img, (r.x - dx) * s, (r.y - dy) * s, r.w * s, r.h * s)
    const mid = document.createElement('canvas'); mid.width = sw * 4; mid.height = sh * 4
    const mx = mid.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(small, 0, 0, mid.width, mid.height)
    x.save(); x.imageSmoothingQuality = 'high'; x.drawImage(mid, dx, dy, dw, dh); x.restore()
  }
  // Foto de fondo: la otra foto que tenga el jugador (la de la ficha si
  // subió una, o la que subió), o la misma si no hay otra. Devuelve el
  // jugador recortado y teñido de un color, para ir detrás de todo.
  const backImg = back || img
  const backCutImg = back ? backCut : cut
  const backHasCut = Boolean(backImg && backCutImg && personBox(backCutImg))
  const backTinted = (rgb) => {
    if (!backHasCut) return null
    const only = mainPerson(backCutImg).only
    const c = document.createElement('canvas'); c.width = only.width; c.height = only.height
    const cx = c.getContext('2d')
    cx.drawImage(only, 0, 0)
    cx.globalCompositeOperation = 'color'; cx.fillStyle = `rgb(${rgb.join(',')})`; cx.fillRect(0, 0, c.width, c.height)
    cx.globalCompositeOperation = 'destination-in'; cx.drawImage(only, 0, 0)
    return { canvas: c, box: personBox(backCutImg), ratio: backImg.width / backImg.height }
  }
  const grain = (alpha = 0.08, mode = 'overlay', area = [0, 0, W, H]) => {
    x.save(); x.globalAlpha = alpha; x.globalCompositeOperation = mode
    x.fillStyle = x.createPattern(getNoise(), 'repeat'); x.fillRect(...area); x.restore()
  }

  // ── Marcas ──
  const fitImg = (im, X, Y, size) => {
    if (!im) return
    const s = Math.min(size / im.width, size / im.height)
    x.drawImage(im, X + (size - im.width * s) / 2, Y + (size - im.height * s) / 2, im.width * s, im.height * s)
  }
  const initialsBadge = (name, X, Y, size, fill = C.ink, ink = C.dark) => {
    const ini = String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
    x.save(); x.fillStyle = fill; x.beginPath(); x.arc(X + size / 2, Y + size / 2, size / 2, 0, Math.PI * 2); x.fill()
    fit(ini, `400 {s}px ${AF}`, size * 0.62, size * 0.5); x.fillStyle = ink; x.textAlign = 'center'; x.fillText(ini, X + size / 2, Y + size * 0.67); x.restore()
  }
  const ourCrest = (X, Y, size) => (crest ? fitImg(crest, X, Y, size) : initialsBadge(P.club, X, Y, size))
  const theirCrest = (X, Y, size) => (rivalCrest ? fitImg(rivalCrest, X, Y, size) : initialsBadge(L?.rival, X, Y, size))
  const mark = (cx, y, w = 140, dark = false) => {
    if (!wordmark) { txt('LED SPORTS', cx, y + 30, `800 26px ${BF}`, dark ? C.dark : C.mute, 'center'); return }
    const im = dark ? darkWordmark(wordmark) : wordmark
    x.drawImage(im, cx - w / 2, y, w, (wordmark.height * w) / wordmark.width)
  }

  // ── Datos ──
  const parts = P.nombre.trim().split(/\s+/)
  const lastName = parts.length > 1 ? parts.slice(-1)[0] : parts[0]
  const firstName = parts.length > 1 ? parts.slice(0, -1).join(' ') : ''
  const posShort = POS_SHORT[P.pos] || (L?.posicion || S?.posicion || '').toUpperCase()
  const isGK = L?.posicion === 'ARQ' || P.pos === 'Arquero'
  const match = L && (() => {
    const away = L.condicion === 'V'
    const us = P.club || 'Mi club'; const them = L.rival || 'Rival'
    const has = n(L.gf) !== null && n(L.gc) !== null
    return {
      home: away ? them : us, away: away ? us : them, homeIsUs: !away,
      hs: has ? (away ? L.gc : L.gf) : '–', as: has ? (away ? L.gf : L.gc) : '–',
      res: has ? (L.gf > L.gc ? 'VICTORIA' : L.gf < L.gc ? 'DERROTA' : 'EMPATE') : '',
      date: fecha(L.fecha), comp: L.competicion || '',
    }
  })()
  // Todos los datos posibles y los que eligió el jugador, en su orden.
  const lastStats = lastOptions(L)
  const yearStats = yearOptions(S)
  const pool = kind === 'year' ? yearStats : lastStats
  const chosen = (statKeys || suggestedStats(data, kind)).map((k) => pool.find((s) => s.k === k)).filter(Boolean)
  const ratingChosen = chosen.find((s) => s.k === 'rating') || null
  const pick = (list, keys) => keys.map((k) => list.find((s) => s.k === k)).filter(Boolean)
  const without = (list, keys) => list.filter((s) => !keys.includes(s.k))

  // ── Capas que el jugador puede mover y agrandar ──
  // El nombre, el número grande y el bloque de datos se dibujan dentro de
  // layer(id, caja, dibujo): la caja ([x, y, ancho, alto], en el sistema
  // de coordenadas del momento) es lo que se arrastra y se agranda desde
  // su centro. Se anota dónde quedó cada una, ya movida, para que la
  // ventana marque la elegida y se pueda tocar para elegirla.
  const placed = {}
  const layer = (id, box, draw) => {
    const t = layers[id] || {}
    const s = t.s ?? 1; const cx = box[0] + box[2] / 2; const cy = box[1] + box[3] / 2
    x.save()
    x.translate(cx + (t.x || 0), cy + (t.y || 0)); x.scale(s, s); x.translate(-cx, -cy)
    const m = x.getTransform()
    const pts = [[box[0], box[1]], [box[0] + box[2], box[1]], [box[0], box[1] + box[3]], [box[0] + box[2], box[1] + box[3]]]
      .map(([px0, py0]) => [m.a * px0 + m.c * py0 + m.e, m.b * px0 + m.d * py0 + m.f])
    const r = { x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) }
    const o = placed[id]
    placed[id] = o ? { x0: Math.min(o.x0, r.x0), y0: Math.min(o.y0, r.y0), x1: Math.max(o.x1, r.x1), y1: Math.max(o.y1, r.y1) } : r
    try { draw() } finally { x.restore() }
  }

  return {
    x, P, L, S, year: S?.anio, fit, txt, track, spread, lin, shadow, noShadow,
    photo, placeholder, rectOf: img ? rectOf : () => null, hasCut, personRect, drawImg, drawCut, drawMain, blurred, blurredIn, grain,
    back: backImg || null, backIsOther: Boolean(back), backTinted,
    fitImg, ourCrest, theirCrest, mark, initialsBadge,
    firstName, lastName, posShort, isGK, match, lastStats, yearStats, pick, without, img, cut,
    chosen, ratingChosen, layer, placed,
    mainCut: hasCut ? mainPerson(cut).only : null, silhouette: silhouette || null, crest: crest || null,
    clubRgb: crestColor(crest) || [242, 138, 18],
  }
}
