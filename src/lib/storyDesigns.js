// ─── HISTORIA DE INSTAGRAM (1080 × 1920) ─────────────────────────
// Se dibuja en un <canvas> en el navegador del jugador: la foto que
// suba no sale de su teléfono. Diseño "Portada" (foto arriba, escudo
// del club, apellido enorme), con dos versiones: último partido y
// rewind del año. Los datos los arma storyData.js; todo campo puede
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

// Lo que cada dibujo necesita: el contexto, los datos y la foto.
function make(x, data, opts) {
  const { player: P, last: L, season: S } = data
  const { img, crest, wordmark, fy = 0.3, zoom = 1 } = opts

  const fit = (t, font, max, size, min = 40) => {
    let s = size
    for (; s > min; s -= 4) { x.font = font.replace('{s}', s); if (x.measureText(t).width <= max) break }
    x.font = font.replace('{s}', s)
    return s
  }
  const txt = (t, X, Y, font, color, align = 'left') => { x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(t, X, Y) }
  const grad = (y0, y1, stops) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g }
  const cover = (dx, dy, dw, dh) => {
    if (!img) {
      x.fillStyle = '#1f1d1b'; x.fillRect(dx, dy, dw, dh)
      const ini = P.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
      x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip()
      x.font = `400 ${Math.round(Math.min(dw, dh) * 0.7)}px ${AF}`; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(242,138,18,.45)'
      x.strokeText(ini, dx + dw / 2, dy + dh * 0.62); x.restore()
      return
    }
    const s = Math.max(dw / img.width, dh / img.height) * zoom
    const w = img.width * s; const h = img.height * s
    x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip()
    x.drawImage(img, dx + (dw - w) / 2, dy + (dh - h) * fy, w, h); x.restore()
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
    if (crest) {
      const s = Math.min(150 / crest.width, 150 / crest.height)
      x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 24
      x.drawImage(crest, 72, 100 + (150 - crest.height * s) / 2, crest.width * s, crest.height * s); x.restore()
    }
    x.save(); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 14
    txt(tag, W - 72, 160, `400 40px ${AF}`, SOFT, 'right')
    txt(sub2, W - 72, 200, `700 26px ${BF}`, SOFT, 'right')
    x.restore()
  }
  // Abajo, el logo horizontal de LED Sports, chico.
  const aFooter = (y) => {
    if (!wordmark) { footer(y); return }
    const w = 200; const h = (wordmark.height * w) / wordmark.width
    x.drawImage(wordmark, (W - w) / 2, y, w, h)
  }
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
    // El año, espaciado para que ocupe el mismo ancho que la grilla.
    x.save(); x.font = `400 400px ${AF}`; x.textAlign = 'left'; x.lineWidth = 4; x.strokeStyle = 'rgba(242,138,18,.55)'
    const yr = String(S.anio).split(''); const ws = yr.map((c) => x.measureText(c).width)
    const gap = yr.length > 1 ? (W - 144 - ws.reduce((a, b) => a + b, 0)) / (yr.length - 1) : 0
    yr.reduce((cx, c, i) => { x.strokeText(c, cx, 830); return cx + ws[i] + gap }, 72)
    x.restore()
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
  return { last: aLast, year: aYear }
}

export function drawStory(canvas, { kind, data, ...opts }) {
  const x = canvas.getContext('2d')
  x.textBaseline = 'alphabetic'
  make(x, data, opts)[kind]()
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
