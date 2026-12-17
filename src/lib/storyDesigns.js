// ─── HISTORIA DE INSTAGRAM (1080 × 1920) ─────────────────────────
// Se dibuja en un <canvas> en el navegador del jugador: la foto que
// suba no sale de su teléfono. Tres diseños (Portada, Duotono y
// Carta), cada uno con dos versiones: último partido y rewind del año.
// Con el recorte del jugador (foto sin fondo) se arman los efectos de
// profundidad: el año entrelazado, el jugador delante del título y el
// jugador saliéndose de la carta. Sin recorte, cada diseño se ve igual
// pero plano. Los datos los arma storyData.js; todo campo puede
// faltar y esa línea simplemente no se dibuja.

export const W = 1080
export const H = 1920

const BG = '#0f0e0d'
const INK = '#f4f3ef'
const MUTE = '#9a948b'
const SOFT = '#dcd7cf'
const LINE = '#2f2c29'
const OR = '#f28a12'
const AMBER = '#f2a54a'
const OK = '#4cc77f'
const AF = 'Anton, Impact, sans-serif'
const BF = 'Archivo, system-ui, sans-serif'
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

const n = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v))
const dec = (v, d) => Number(v).toFixed(d).replace('.', ',')
const miles = (v) => Number(v).toLocaleString('es-AR')
const plural = (v, a, b) => `${v} ${Number(v) === 1 ? a : b}`
const pct = (a, b) => (n(a) !== null && n(b) ? Math.round((n(a) / n(b)) * 100) : null)
const ratingColor = (r) => (r >= 7.5 ? OK : r >= 6.5 ? OR : MUTE)
function fecha(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''))
  return m ? `${Number(m[3])} ${MES[Number(m[2]) - 1]} ${m[1]}` : ''
}

// Caja (0 a 1) de la persona más grande del recorte: para ubicar al
// jugador en la carta aunque el recorte traiga a otro jugador al lado.
const boxes = new WeakMap()
function personBox(cut) {
  if (boxes.has(cut)) return boxes.get(cut)
  const gw = 80; const gh = Math.max(1, Math.round((gw * cut.height) / cut.width))
  const c = document.createElement('canvas'); c.width = gw; c.height = gh
  const cx = c.getContext('2d'); cx.drawImage(cut, 0, 0, gw, gh)
  const a = cx.getImageData(0, 0, gw, gh).data
  const on = (i) => a[i * 4 + 3] > 110
  const seen = new Uint8Array(gw * gh); let best = null
  for (let i = 0; i < gw * gh; i++) {
    if (seen[i] || !on(i)) continue
    const stack = [i]; seen[i] = 1; let cnt = 0; let x0 = gw; let x1 = 0; let y0 = gh; let y1 = 0
    while (stack.length) {
      const k = stack.pop(); const kx = k % gw; const ky = (k - kx) / gw; cnt++
      if (kx < x0) x0 = kx; if (kx > x1) x1 = kx; if (ky < y0) y0 = ky; if (ky > y1) y1 = ky
      for (const nb of [k - 1, k + 1, k - gw, k + gw]) {
        if (nb < 0 || nb >= gw * gh || seen[nb] || !on(nb)) continue
        if ((nb === k - 1 && kx === 0) || (nb === k + 1 && kx === gw - 1)) continue
        seen[nb] = 1; stack.push(nb)
      }
    }
    if (!best || cnt > best.cnt) best = { cnt, x: x0 / gw, y: y0 / gh, w: (x1 - x0 + 1) / gw, h: (y1 - y0 + 1) / gh }
  }
  boxes.set(cut, best)
  return best
}

// Lo que cada dibujo necesita: el contexto, los datos y la foto.
function make(x, data, opts) {
  const { player: P, last: L, season: S } = data
  const { img, cut, crest, wordmark, fy = 0.3, zoom = 1 } = opts

  const fit = (t, font, max, size, min = 40) => {
    let s = size
    for (; s > min; s -= 4) { x.font = font.replace('{s}', s); if (x.measureText(t).width <= max) break }
    x.font = font.replace('{s}', s)
    return s
  }
  const txt = (t, X, Y, font, color, align = 'left') => { x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(t, X, Y) }
  const grad = (y0, y1, stops) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g }
  // Dónde cae la foto (y su recorte, que tiene las mismas proporciones)
  // al cubrir un rectángulo, con la altura y el zoom que eligió el jugador.
  const rectOf = (im, dx, dy, dw, dh) => {
    const s = Math.max(dw / im.width, dh / im.height) * zoom
    const w = im.width * s; const h = im.height * s
    return { x: dx + (dw - w) / 2, y: dy + (dh - h) * fy, w, h }
  }
  const cover = (dx, dy, dw, dh) => {
    if (!img) {
      x.fillStyle = '#1f1d1b'; x.fillRect(dx, dy, dw, dh)
      const ini = P.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
      x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip()
      x.font = `400 ${Math.round(Math.min(dw, dh) * 0.7)}px ${AF}`; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(242,138,18,.45)'
      x.strokeText(ini, dx + dw / 2, dy + dh * 0.62); x.restore()
      return
    }
    const r = rectOf(img, dx, dy, dw, dh)
    x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip()
    x.drawImage(img, r.x, r.y, r.w, r.h); x.restore()
  }
  // El jugador recortado (sin fondo) en el mismo lugar que la foto, sólo
  // dentro de `clip` (x, y, w, h). Devuelve false si no hay recorte.
  const drawCut = (dx, dy, dw, dh, clip) => {
    if (!img || !cut) return false
    const r = rectOf(img, dx, dy, dw, dh)
    x.save()
    if (clip) { x.beginPath(); x.rect(...clip); x.clip() }
    x.drawImage(cut, r.x, r.y, r.w, r.h); x.restore()
    return true
  }
  // Foto pasada a dos tonos (negro → naranja), en un canvas aparte.
  const duotone = (dw, dh) => {
    const c = document.createElement('canvas'); c.width = dw; c.height = dh
    const cx = c.getContext('2d')
    if (!img) { cx.fillStyle = '#2a1708'; cx.fillRect(0, 0, dw, dh); return c }
    const r = rectOf(img, 0, 0, dw, dh)
    cx.drawImage(img, r.x, r.y, r.w, r.h)
    const d = cx.getImageData(0, 0, dw, dh); const a = d.data
    const stops = [[0, [14, 10, 8]], [0.5, [150, 68, 8]], [0.8, [242, 138, 18]], [1, [255, 214, 150]]]
    const lut = new Uint8ClampedArray(256 * 3)
    for (let i = 0; i < 256; i++) {
      const t = (i / 255) ** 1.15; let k = 0
      while (k < stops.length - 2 && t > stops[k + 1][0]) k++
      const [t0, c0] = stops[k]; const [t1, c1] = stops[k + 1]; const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
      for (let j = 0; j < 3; j++) lut[i * 3 + j] = c0[j] + (c1[j] - c0[j]) * f
    }
    for (let i = 0; i < a.length; i += 4) {
      const l = Math.round(a[i] * 0.299 + a[i + 1] * 0.587 + a[i + 2] * 0.114) * 3
      a[i] = lut[l]; a[i + 1] = lut[l + 1]; a[i + 2] = lut[l + 2]
    }
    cx.putImageData(d, 0, 0)
    return c
  }
  // Foto desenfocada para fondo: achicar y volver a agrandar (funciona
  // en todos los navegadores, a diferencia de ctx.filter).
  const blurred = (dw, dh) => {
    const small = document.createElement('canvas'); small.width = 36; small.height = 64
    const sx = small.getContext('2d')
    if (img) { const r = rectOf(img, 0, 0, 36, 64); sx.drawImage(img, r.x, r.y, r.w, r.h) } else { sx.fillStyle = '#1f1d1b'; sx.fillRect(0, 0, 36, 64) }
    const mid = document.createElement('canvas'); mid.width = 144; mid.height = 256
    const mx = mid.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(small, 0, 0, 144, 256)
    x.save(); x.imageSmoothingQuality = 'high'; x.drawImage(mid, 0, 0, dw, dh); x.restore()
  }
  const drawCrest = (X, Y, size, shadow = true) => {
    if (!crest) return
    const s = Math.min(size / crest.width, size / crest.height)
    x.save(); if (shadow) { x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 24 }
    x.drawImage(crest, X + (size - crest.width * s) / 2, Y + (size - crest.height * s) / 2, crest.width * s, crest.height * s); x.restore()
  }
  const drawWordmark = (y, w = 150) => {
    if (!wordmark) { footer(y); return }
    x.drawImage(wordmark, (W - w) / 2, y, w, (wordmark.height * w) / wordmark.width)
  }
  const split = () => { const p = P.nombre.trim().split(/\s+/); const ln = p.pop(); return [p.join(' ').toUpperCase(), ln.toUpperCase()] }
  const footer = (y) => { x.fillStyle = OR; x.fillRect(W / 2 - 60, y, 120, 6); txt('LED SPORTS', W / 2, y + 52, `800 28px ${BF}`, MUTE, 'center') }
  const teams = () => {
    const away = L.condicion === 'V'
    const us = (P.club || 'Mi club').toUpperCase(); const them = String(L.rival || '').toUpperCase()
    const has = n(L.gf) !== null && n(L.gc) !== null
    return { home: away ? them : us, away: away ? us : them, score: has ? `${away ? L.gc : L.gf}–${away ? L.gf : L.gc}` : 'VS', homeMe: !away, own: has ? `${L.gf}–${L.gc}` : '' }
  }
  const extras = () => [
    pct(L.pasesOk, L.pases) !== null && `${pct(L.pasesOk, L.pases)}% pases`,
    n(L.duelos) ? `${n(L.duelosG) ?? 0}/${L.duelos} duelos` : null,
    n(L.tiros) ? `${n(L.tirosArco) ?? 0}/${L.tiros} al arco` : null,
  ].filter(Boolean)
  const isGK = L?.posicion === 'ARQ'
  const isGKYear = (S?.posicion === 'ARQ' || P.pos === 'Arquero') && n(S?.atajadas) !== null
  // Los cuatro números del partido (para el arquero, atajadas y goles recibidos).
  const lastNums = () => [
    n(L.rating) !== null && ['RATING', dec(L.rating, 1), ratingColor(n(L.rating))],
    isGK ? n(L.atajadas) !== null && ['ATAJADAS', String(L.atajadas), INK] : ['GOLES', String(n(L.goles) ?? 0), INK],
    isGK ? ['GOLES REC.', String(n(L.golesRec) ?? 0), INK] : ['ASIST.', String(n(L.asistencias) ?? 0), INK],
    n(L.minutos) !== null && ['MINUTOS', `${L.minutos}'`, INK],
  ].filter(Boolean)
  const mejor = () => (S.mejor ? `Mejor partido: ${dec(S.mejor.rating, 1)} vs ${S.mejor.rival}${n(S.mejor.gf) !== null ? ` (${S.mejor.gf}–${S.mejor.gc})` : ''}` : '')

  // ─── A · PORTADA ───
  // Arriba a la izquierda el escudo del club (sin escudo, nada: el
  // logo de LED va abajo). La etiqueta de la derecha, discreta.
  // Todo el bloque de datos queda por encima de los ~200 px de abajo,
  // donde Instagram pone la barra de "Enviar mensaje": `end` es dónde
  // termina la foto (y arranca el fondo liso).
  const aBase = (tag, sub2, end) => {
    x.fillStyle = BG; x.fillRect(0, 0, W, H)
    cover(0, 0, W, end)
    x.fillStyle = grad(0, 360, [[0, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]); x.fillRect(0, 0, W, 360)
    x.fillStyle = grad(end - 680, end, [[0, 'rgba(15,14,13,0)'], [0.7, 'rgba(15,14,13,.9)'], [1, BG]]); x.fillRect(0, end - 680, W, 690)
    drawCrest(72, 100, 150)
    x.save(); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 14
    txt(tag, W - 72, 160, `400 40px ${AF}`, SOFT, 'right')
    txt(sub2, W - 72, 200, `700 26px ${BF}`, SOFT, 'right')
    x.restore()
  }
  // Abajo, el logo horizontal de LED Sports, chico.
  const aFooter = (y) => drawWordmark(y + 6, 150)
  const aName = (y) => {
    const [fn, ln] = split()
    const sz = fit(ln, `400 {s}px ${AF}`, W - 144, 230)
    if (fn) txt(fn, 72, y - sz * 0.9 - 16, `800 56px ${BF}`, SOFT)
    txt(ln, 68, y, `400 ${sz}px ${AF}`, INK)
    if (P.pos) txt(P.pos.toUpperCase(), 72, y + 60, `800 36px ${BF}`, OR)
  }
  const aLast = () => {
    aBase('ÚLTIMO PARTIDO', fecha(L.fecha).toUpperCase(), 1070)
    aName(1080)
    const t = teams(); const y = 1220; const h = 160; const bw = W - 132
    if (L.competicion) txt(L.competicion, W / 2, y - 18, `600 28px ${BF}`, MUTE, 'center')
    x.fillStyle = OR; x.fillRect(74, y + 14, bw, h)
    x.fillStyle = '#171615'; x.fillRect(60, y, bw, h)
    x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(60, y, bw, h)
    txt(t.score, 60 + bw / 2, y + 122, `400 112px ${AF}`, OR, 'center')
    const nw = bw / 2 - 150
    fit(t.home, `400 {s}px ${AF}`, nw, 52); x.fillStyle = t.homeMe ? INK : MUTE; x.textAlign = 'left'; x.fillText(t.home, 92, y + 100)
    fit(t.away, `400 {s}px ${AF}`, nw, 52); x.fillStyle = t.homeMe ? MUTE : INK; x.textAlign = 'right'; x.fillText(t.away, W - 104, y + 100)
    const s = lastNums(); const cw = (W - 120) / Math.max(1, s.length); const y1 = 1440
    s.forEach(([l, v, c], i) => {
      const cx = 60 + cw * i + cw / 2
      if (i) { x.fillStyle = LINE; x.fillRect(60 + cw * i, y1, 2, 150) }
      txt(v, cx, y1 + 110, `400 120px ${AF}`, c, 'center')
      txt(l, cx, y1 + 150, `800 28px ${BF}`, MUTE, 'center')
    })
    const ex = extras()
    if (ex.length) txt(ex.join('  ·  '), W / 2, 1642, `700 32px ${BF}`, AMBER, 'center')
    aFooter(1694)
  }
  const aYear = () => {
    aBase('REWIND', `TEMPORADA ${S.anio}`, 1140)
    // El año, espaciado al ancho de la grilla y entrelazado con el
    // jugador: arriba el jugador pasa por delante de los números, abajo
    // los números quedan por delante. Sin recorte, el año va encima.
    x.save(); x.font = `400 400px ${AF}`; x.textAlign = 'left'; x.fillStyle = OR
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 30
    const yr = String(S.anio).split(''); const ws = yr.map((c) => x.measureText(c).width)
    const gap = yr.length > 1 ? (W - 144 - ws.reduce((a, b) => a + b, 0)) / (yr.length - 1) : 0
    yr.reduce((cx, c, i) => { x.fillText(c, cx, 830); return cx + ws[i] + gap }, 72)
    x.restore()
    drawCut(0, 0, W, 1140, [0, 0, W, 690])
    aName(1150)
    const head = [plural(S.partidos, 'PARTIDO', 'PARTIDOS'), n(S.minutos) !== null && `${miles(S.minutos)} MINUTOS`].filter(Boolean).join(' · ')
    fit(head, `400 {s}px ${AF}`, W - 144, 64); x.fillStyle = INK; x.textAlign = 'left'; x.fillText(head, 72, 1300)
    const tiles = [
      isGKYear ? ['ATAJADAS', S.atajadas, INK] : ['GOLES', S.goles, INK],
      ['ASISTENCIAS', S.asistencias, INK],
      n(S.rating) !== null && ['RATING PROM.', dec(S.rating, 2), OR],
      ['DE TITULAR', S.titular, INK],
      ['PASES CLAVE', S.pasesClave, INK],
      ['DUELOS GANADOS', S.duelosG, INK],
    ].filter((t) => t && t[1] !== null && t[1] !== undefined && t[1] !== '').slice(0, 6)
    const tw = (W - 144) / 3; const th = 172; const y0 = 1340
    tiles.forEach(([l, v, c], i) => {
      const tx = 72 + (i % 3) * tw; const ty = y0 + Math.floor(i / 3) * th
      x.strokeStyle = LINE; x.lineWidth = 2; x.strokeRect(tx, ty, tw, th)
      txt(String(v), tx + 26, ty + 110, `400 100px ${AF}`, c)
      txt(l, tx + 26, ty + 150, `800 24px ${BF}`, MUTE)
    })
    if (mejor()) txt(mejor(), W / 2, 1722, `700 32px ${BF}`, AMBER, 'center')
    aFooter(1756)
  }
  // ─── B · DUOTONO ───
  // La foto entera en negro y naranja, el jugador recortado a color por
  // delante de un título gigante calado en vertical, un sello con el
  // rating y los números abajo sobre negro.
  const dBase = (vertical, stampVal, stampLab) => {
    x.drawImage(duotone(W, H), 0, 0)
    x.fillStyle = grad(0, 380, [[0, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']]); x.fillRect(0, 0, W, 380)
    // Título vertical, calado, detrás del jugador.
    x.save(); x.translate(250, 1110); x.rotate(-Math.PI / 2)
    const sz = fit(vertical, `400 {s}px ${AF}`, 870, 260, 120)
    x.lineWidth = 4; x.strokeStyle = 'rgba(244,243,239,.85)'; x.textAlign = 'left'; x.font = `400 ${sz}px ${AF}`; x.strokeText(vertical, 0, 0)
    x.restore()
    drawCut(0, 0, W, H)
    x.fillStyle = grad(980, 1330, [[0, 'rgba(15,14,13,0)'], [1, 'rgba(15,14,13,.96)']]); x.fillRect(0, 980, W, 360)
    x.fillStyle = 'rgba(15,14,13,.96)'; x.fillRect(0, 1330, W, H - 1330)
    drawCrest(72, 96, 130)
    if (stampVal) {
      x.save(); x.translate(850, 860); x.rotate(-0.14)
      x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 30
      x.fillStyle = INK; x.beginPath(); x.arc(0, 0, 150, 0, Math.PI * 2); x.fill(); x.shadowBlur = 0
      x.strokeStyle = '#121110'; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 132, 0, Math.PI * 2); x.stroke()
      fit(stampVal, `400 {s}px ${AF}`, 220, 120); x.fillStyle = '#121110'; x.textAlign = 'center'; x.fillText(stampVal, 0, 30)
      txt(stampLab, 0, 78, `800 22px ${BF}`, '#121110', 'center')
      x.restore()
    }
  }
  const dName = (y) => {
    if (P.pos) txt(P.pos.toUpperCase(), 72, y - 112, `800 32px ${BF}`, OR)
    fit(P.nombre.toUpperCase(), `400 {s}px ${AF}`, W - 144, 112)
    x.fillStyle = INK; x.textAlign = 'left'; x.fillText(P.nombre.toUpperCase(), 70, y)
  }
  const dRow = (items, y) => {
    const cw = (W - 144) / Math.max(1, items.length)
    items.forEach(([l, v, c], i) => {
      const X = 72 + cw * i
      if (i) { x.fillStyle = LINE; x.fillRect(X - 1, y - 100, 2, 140) }
      txt(v, X + (i ? 24 : 0), y, `400 104px ${AF}`, c)
      txt(l, X + (i ? 24 : 0), y + 40, `800 24px ${BF}`, MUTE)
    })
  }
  const dLast = () => {
    dBase('ÚLTIMO PARTIDO', n(L.rating) !== null ? dec(L.rating, 1) : null, 'RATING')
    x.save(); x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 14
    txt(fecha(L.fecha).toUpperCase(), W - 72, 150, `400 40px ${AF}`, INK, 'right')
    if (L.competicion) txt(L.competicion, W - 72, 190, `700 26px ${BF}`, SOFT, 'right')
    x.restore()
    dName(1300)
    const t = teams(); const y = 1340
    x.fillStyle = OR; x.fillRect(72, y, 10, 80)
    const line = `${t.home} ${t.score} ${t.away}`
    fit(line, `400 {s}px ${AF}`, W - 180, 56); x.fillStyle = INK; x.textAlign = 'left'; x.fillText(line, 104, y + 62)
    dRow(lastNums().filter((s) => s[0] !== 'RATING').concat(extras().length && pct(L.pasesOk, L.pases) !== null ? [['PASES', `${pct(L.pasesOk, L.pases)}%`, INK]] : []), 1560)
    drawWordmark(1660, 140)
  }
  const dYear = () => {
    dBase(`REWIND ${S.anio}`, n(S.rating) !== null ? dec(S.rating, 2) : null, 'RATING PROM.')
    x.save(); x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 14
    txt(`TEMPORADA ${S.anio}`, W - 72, 150, `400 40px ${AF}`, INK, 'right')
    if (P.club) txt(P.club, W - 72, 190, `700 26px ${BF}`, SOFT, 'right')
    x.restore()
    dName(1300)
    const head = [plural(S.partidos, 'PARTIDO', 'PARTIDOS'), n(S.minutos) !== null && `${miles(S.minutos)} MINUTOS`].filter(Boolean).join(' · ')
    x.fillStyle = OR; x.fillRect(72, 1340, 10, 80)
    fit(head, `400 {s}px ${AF}`, W - 180, 56); x.fillStyle = INK; x.textAlign = 'left'; x.fillText(head, 104, 1402)
    dRow([
      isGKYear ? ['ATAJADAS', String(S.atajadas), INK] : ['GOLES', String(n(S.goles) ?? 0), INK],
      ['ASIST.', String(n(S.asistencias) ?? 0), INK],
      n(S.titular) !== null && ['TITULAR', String(S.titular), INK],
      n(S.pasesClave) !== null && ['P. CLAVE', String(S.pasesClave), INK],
    ].filter(Boolean), 1560)
    drawWordmark(1660, 140)
  }

  // ─── C · CARTA ───
  // Una carta coleccionable sobre la foto desenfocada: el jugador se
  // sale del marco por arriba, rating y posición en la esquina y seis
  // números como atributos.
  const CX = 130; const CY = 350; const CW = 820; const CH = 1210; const NOTCH = 64
  const cardPath = () => {
    x.beginPath()
    x.moveTo(CX + NOTCH, CY); x.lineTo(CX + CW - NOTCH, CY); x.lineTo(CX + CW, CY + NOTCH); x.lineTo(CX + CW, CY + CH - NOTCH)
    x.lineTo(CX + CW - NOTCH, CY + CH); x.lineTo(CX + NOTCH, CY + CH); x.lineTo(CX, CY + CH - NOTCH); x.lineTo(CX, CY + NOTCH); x.closePath()
  }
  const posShort = () => ({ Arquero: 'ARQ', Defensor: 'DEF', Mediocampista: 'MED', Delantero: 'DEL' }[P.pos] || (L?.posicion || S?.posicion || '').toUpperCase())
  const cBase = (title, sub2, big, bigLab, attrs) => {
    blurred(W, H)
    x.fillStyle = 'rgba(15,14,13,.62)'; x.fillRect(0, 0, W, H)
    const glow = x.createRadialGradient(W / 2, 760, 60, W / 2, 760, 760)
    glow.addColorStop(0, 'rgba(242,138,18,.45)'); glow.addColorStop(1, 'rgba(242,138,18,0)')
    x.fillStyle = glow; x.fillRect(0, 0, W, H)
    txt(title, W / 2, 130, `400 64px ${AF}`, INK, 'center')
    if (sub2) txt(sub2, W / 2, 178, `700 28px ${BF}`, SOFT, 'center')
    // Carta
    x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 50; cardPath(); x.fillStyle = '#171615'; x.fill(); x.restore()
    const PH = 700 // la foto ocupa la parte de arriba de la carta
    // Con recorte, el jugador se ubica centrado y con la cabeza ~110 px
    // por encima de la carta (el zoom lo agranda); sin recorte, la foto
    // cubre la parte de arriba con el encuadre elegido.
    const box = cut && img ? personBox(cut) : null
    let r = null
    if (box) {
      const h = (PH * 1.02 * zoom) / box.h
      const w = (h * img.width) / img.height
      r = { x: W / 2 - (box.x + box.w / 2) * w, y: CY - 110 - box.y * h, w, h }
    }
    x.save(); cardPath(); x.clip(); x.beginPath(); x.rect(CX, CY, CW, PH); x.clip()
    if (r) { x.fillStyle = '#1f1d1b'; x.fillRect(CX, CY, CW, PH); x.drawImage(img, r.x, r.y, r.w, r.h) } else cover(CX, CY, CW, PH)
    x.fillStyle = grad(CY + PH - 300, CY + PH, [[0, 'rgba(23,22,21,0)'], [1, '#171615']]); x.fillRect(CX, CY + PH - 300, CW, 302)
    const tl = x.createRadialGradient(CX, CY, 20, CX, CY, 420); tl.addColorStop(0, 'rgba(0,0,0,.6)'); tl.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = tl; x.fillRect(CX, CY, CW, PH)
    x.restore()
    x.save(); cardPath(); x.lineWidth = 8; x.strokeStyle = OR; x.stroke(); x.restore()
    // El jugador se sale de la carta por arriba.
    if (r) {
      // Sólo el jugador principal (el recorte puede traer a otro al lado).
      const px0 = Math.max(CX + 8, r.x + box.x * r.w - 30); const px1 = Math.min(CX + CW - 8, r.x + (box.x + box.w) * r.w + 30)
      x.save(); x.beginPath(); x.rect(px0, 0, px1 - px0, CY + 8); x.clip(); x.drawImage(cut, r.x, r.y, r.w, r.h); x.restore()
    }
    // Esquinas: escudo y posición a la izquierda, rating en una pestaña
    // naranja que sobresale a la derecha.
    drawCrest(CX + 40, CY + 44, 100)
    if (posShort()) { x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 16; txt(posShort(), CX + 90, CY + 210, `400 52px ${AF}`, INK, 'center'); x.restore() }
    if (big) {
      const bx = CX + CW - 196; const by = CY + 70
      x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 24; x.fillStyle = OR; x.fillRect(bx, by, 236, 176); x.restore()
      fit(big, `400 {s}px ${AF}`, 200, 108); x.fillStyle = '#121110'; x.textAlign = 'center'; x.fillText(big, bx + 118, by + 112)
      txt(bigLab, bx + 118, by + 150, `800 22px ${BF}`, '#121110', 'center')
    }
    // Nombre
    const ny = CY + PH + 70
    fit(P.nombre.toUpperCase(), `400 {s}px ${AF}`, CW - 120, 96); x.fillStyle = INK; x.textAlign = 'center'; x.fillText(P.nombre.toUpperCase(), W / 2, ny)
    x.fillStyle = OR; x.fillRect(W / 2 - 70, ny + 26, 140, 6)
    // Atributos 2 × 3
    const top = ny + 70; const rh = 116; const colW = (CW - 120) / 2
    x.fillStyle = LINE; x.fillRect(W / 2 - 1, top + 10, 2, rh * 3 - 20)
    attrs.slice(0, 6).forEach(([v, l], i) => {
      const col = i % 2; const row = Math.floor(i / 2)
      const X = CX + 60 + col * (colW + 0) + (col ? 40 : 0); const Y = top + row * rh + 86
      fit(v, `400 {s}px ${AF}`, colW * 0.55, 84, 40); x.fillStyle = INK; x.textAlign = 'left'; x.fillText(v, X, Y)
      const vw = x.measureText(v).width
      txt(l, X + vw + 18, Y - 8, `800 28px ${BF}`, MUTE)
    })
  }
  const cLast = () => {
    const t = teams()
    const attrs = [
      isGK ? [String(n(L.atajadas) ?? 0), 'ATA'] : [String(n(L.goles) ?? 0), 'GOL'],
      isGK ? [String(n(L.golesRec) ?? 0), 'GRE'] : [String(n(L.asistencias) ?? 0), 'AST'],
      n(L.minutos) !== null && [`${L.minutos}'`, 'MIN'],
      pct(L.pasesOk, L.pases) !== null && [`${pct(L.pasesOk, L.pases)}%`, 'PAS'],
      n(L.duelos) ? [`${n(L.duelosG) ?? 0}/${L.duelos}`, 'DUE'] : n(L.quites) !== null && [String(L.quites), 'QUI'],
      n(L.tiros) ? [`${n(L.tirosArco) ?? 0}/${L.tiros}`, 'ARC'] : n(L.pasesClave) !== null && [String(L.pasesClave), 'PCL'],
    ].filter(Boolean)
    cBase('ÚLTIMO PARTIDO', `${t.home} ${t.score} ${t.away} · ${fecha(L.fecha)}`, n(L.rating) !== null ? dec(L.rating, 1) : null, 'RATING', attrs)
    drawWordmark(CY + CH + 50, 140)
  }
  const cYear = () => {
    const attrs = [
      [String(S.partidos), 'PJ'],
      n(S.minutos) !== null && [miles(S.minutos), 'MIN'],
      isGKYear ? [String(S.atajadas), 'ATA'] : [String(n(S.goles) ?? 0), 'GOL'],
      [String(n(S.asistencias) ?? 0), 'AST'],
      n(S.titular) !== null && [String(S.titular), 'TIT'],
      n(S.pasesClave) !== null ? [String(S.pasesClave), 'PCL'] : pct(S.duelosG, S.duelos) !== null && [`${pct(S.duelosG, S.duelos)}%`, 'DUE'],
    ].filter(Boolean)
    cBase(`REWIND ${S.anio}`, [P.club, 'toda la temporada'].filter(Boolean).join(' · '), n(S.rating) !== null ? dec(S.rating, 2) : null, 'RATING PROM.', attrs)
    drawWordmark(CY + CH + 50, 140)
  }

  return { a: { last: aLast, year: aYear }, b: { last: dLast, year: dYear }, c: { last: cLast, year: cYear } }
}

export const DESIGNS = [
  { id: 'a', name: 'Portada' },
  { id: 'b', name: 'Duotono' },
  { id: 'c', name: 'Carta' },
]

export function drawStory(canvas, { design = 'a', kind, data, ...opts }) {
  const x = canvas.getContext('2d')
  x.textBaseline = 'alphabetic'
  make(x, data, opts)[design][kind]()
}

// Las fuentes del panel tienen que estar cargadas antes de dibujar:
// el canvas no espera a la hoja de Google Fonts.
export function loadStoryFonts() {
  if (!document.fonts?.load) return Promise.resolve()
  return Promise.all(['400 100px Anton', '800 40px Archivo', '700 40px Archivo', '600 40px Archivo'].map((f) => document.fonts.load(f))).catch(() => {})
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
