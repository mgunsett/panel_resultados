// ─── HISTORIA DE INSTAGRAM (1080 × 1920) ─────────────────────────
// Se dibuja en un <canvas> en el navegador del jugador: la foto que
// suba no sale de su teléfono. Tres diseños (A Portada, B Ficha,
// C Gigante), cada uno con dos versiones: último partido y rewind del
// año. Los datos los arma storyData.js; todo campo puede faltar y esa
// línea simplemente no se dibuja.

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

export const DESIGNS = [
  { id: 'c', name: 'Gigante' },
  { id: 'a', name: 'Portada' },
  { id: 'b', name: 'Ficha' },
]

// Lo que cada dibujo necesita: el contexto, los datos y la foto.
function make(x, data, opts) {
  const { player: P, last: L, season: S } = data
  const { img, logo, fy = 0.3, zoom = 1 } = opts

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
  const drawLogo = (lx, ly, lh) => { if (logo) x.drawImage(logo, lx, ly, (logo.width * lh) / logo.height, lh) }
  const split = () => { const p = P.nombre.trim().split(/\s+/); const ln = p.pop(); return [p.join(' ').toUpperCase(), ln.toUpperCase()] }
  const sub = () => [P.club, P.pos].filter(Boolean).join(' · ').toUpperCase()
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
  const bars = (X, Y, w, h, gap) => {
    const list = S.ratings || []
    if (list.length < 2) return false
    const bw = w / list.length
    list.forEach((r, i) => { const bh = Math.max(6, ((Math.max(5.5, Math.min(9, r)) - 5.5) / 3.5) * h); x.fillStyle = ratingColor(r); x.fillRect(X + i * bw, Y + h - bh, Math.max(2, bw - gap), bh) })
    return true
  }
  const mejor = () => (S.mejor ? `Mejor partido: ${dec(S.mejor.rating, 1)} vs ${S.mejor.rival}${n(S.mejor.gf) !== null ? ` (${S.mejor.gf}–${S.mejor.gc})` : ''}` : '')

  // ─── A · PORTADA ───
  const aBase = (tag, sub2) => {
    x.fillStyle = BG; x.fillRect(0, 0, W, H)
    cover(0, 0, W, 1240)
    x.fillStyle = grad(0, 360, [[0, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]); x.fillRect(0, 0, W, 360)
    x.fillStyle = grad(560, 1240, [[0, 'rgba(15,14,13,0)'], [0.7, 'rgba(15,14,13,.9)'], [1, BG]]); x.fillRect(0, 560, W, 690)
    drawLogo(72, 110, 120)
    txt(tag, W - 72, 175, `400 58px ${AF}`, OR, 'right')
    txt(sub2, W - 72, 225, `700 34px ${BF}`, SOFT, 'right')
  }
  const aName = (y) => {
    const [fn, ln] = split()
    const sz = fit(ln, `400 {s}px ${AF}`, W - 144, 230)
    if (fn) txt(fn, 72, y - sz * 0.9 - 16, `800 56px ${BF}`, SOFT)
    txt(ln, 68, y, `400 ${sz}px ${AF}`, INK)
    txt(sub(), 72, y + 60, `800 36px ${BF}`, OR)
  }
  const aLast = () => {
    aBase('ÚLTIMO PARTIDO', fecha(L.fecha).toUpperCase())
    aName(1250)
    const t = teams(); const y = 1390; const h = 160; const bw = W - 132
    if (L.competicion) txt(L.competicion, W / 2, y - 18, `600 28px ${BF}`, MUTE, 'center')
    x.fillStyle = OR; x.fillRect(74, y + 14, bw, h)
    x.fillStyle = '#171615'; x.fillRect(60, y, bw, h)
    x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(60, y, bw, h)
    txt(t.score, 60 + bw / 2, y + 122, `400 112px ${AF}`, OR, 'center')
    const nw = bw / 2 - 150
    fit(t.home, `400 {s}px ${AF}`, nw, 52); x.fillStyle = t.homeMe ? INK : MUTE; x.textAlign = 'left'; x.fillText(t.home, 92, y + 100)
    fit(t.away, `400 {s}px ${AF}`, nw, 52); x.fillStyle = t.homeMe ? MUTE : INK; x.textAlign = 'right'; x.fillText(t.away, W - 104, y + 100)
    const s = lastNums(); const cw = (W - 120) / Math.max(1, s.length); const y1 = 1610
    s.forEach(([l, v, c], i) => {
      const cx = 60 + cw * i + cw / 2
      if (i) { x.fillStyle = LINE; x.fillRect(60 + cw * i, y1, 2, 150) }
      txt(v, cx, y1 + 110, `400 120px ${AF}`, c, 'center')
      txt(l, cx, y1 + 150, `800 28px ${BF}`, MUTE, 'center')
    })
    const ex = extras()
    if (ex.length) txt(ex.join('  ·  '), W / 2, 1812, `700 32px ${BF}`, AMBER, 'center')
    footer(1840)
  }
  const aYear = () => {
    aBase('REWIND', `TEMPORADA ${S.anio}`)
    x.save(); x.font = `400 400px ${AF}`; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(242,138,18,.55)'; x.strokeText(String(S.anio), W / 2, 930); x.restore()
    aName(1250)
    const head = [plural(S.partidos, 'PARTIDO', 'PARTIDOS'), n(S.minutos) !== null && `${miles(S.minutos)} MINUTOS`].filter(Boolean).join(' · ')
    fit(head, `400 {s}px ${AF}`, W - 144, 64); x.fillStyle = INK; x.textAlign = 'left'; x.fillText(head, 72, 1400)
    const tiles = [
      isGKYear ? ['ATAJADAS', S.atajadas, INK] : ['GOLES', S.goles, INK],
      ['ASISTENCIAS', S.asistencias, INK],
      n(S.rating) !== null && ['RATING PROM.', dec(S.rating, 2), OR],
      ['DE TITULAR', S.titular, INK],
      ['PASES CLAVE', S.pasesClave, INK],
      ['DUELOS GANADOS', S.duelosG, INK],
    ].filter((t) => t && t[1] !== null && t[1] !== undefined && t[1] !== '').slice(0, 6)
    const tw = (W - 144) / 3; const th = 172; const y0 = 1440
    tiles.forEach(([l, v, c], i) => {
      const tx = 72 + (i % 3) * tw; const ty = y0 + Math.floor(i / 3) * th
      x.strokeStyle = LINE; x.lineWidth = 2; x.strokeRect(tx, ty, tw, th)
      txt(String(v), tx + 26, ty + 110, `400 100px ${AF}`, c)
      txt(l, tx + 26, ty + 150, `800 24px ${BF}`, MUTE)
    })
    if (mejor()) txt(mejor(), W / 2, 1822, `700 32px ${BF}`, AMBER, 'center')
    footer(1846)
  }
  // ─── B · FICHA ───
  const bBase = (title, sub2, ph) => {
    x.fillStyle = BG; x.fillRect(0, 0, W, H)
    drawLogo(72, 96, 96)
    txt('LED SPORTS', W - 72, 160, `800 28px ${BF}`, MUTE, 'right')
    const sz = fit(title, `400 {s}px ${AF}`, W - 144, 150)
    const ys = 260 + sz * 0.86
    txt(title, 70, ys, `400 ${sz}px ${AF}`, INK)
    fit(sub2, `700 {s}px ${BF}`, W - 144, 32, 20); x.fillStyle = MUTE; x.fillText(sub2, 72, ys + 52)
    x.fillStyle = INK; x.fillRect(72, ys + 78, W - 144, 6)
    const py = ys + 120
    x.fillStyle = OR; x.fillRect(90, py + 18, W - 144, ph)
    cover(72, py, W - 144, ph)
    x.strokeStyle = INK; x.lineWidth = 5; x.strokeRect(72, py, W - 144, ph)
    return py + ph
  }
  const bBadge = (X, Y, val, lab) => {
    x.fillStyle = OR; x.fillRect(X, Y, 230, 210)
    x.strokeStyle = '#121110'; x.lineWidth = 5; x.strokeRect(X, Y, 230, 210)
    fit(val, `400 {s}px ${AF}`, 200, 120); x.fillStyle = '#121110'; x.textAlign = 'center'; x.fillText(val, X + 115, Y + 132)
    txt(lab, X + 115, Y + 180, `800 26px ${BF}`, '#121110', 'center')
  }
  const bName = (y, badge) => {
    fit(P.nombre.toUpperCase(), `400 {s}px ${AF}`, W - 144 - (badge ? 250 : 0), 104)
    x.fillStyle = INK; x.textAlign = 'left'; x.fillText(P.nombre.toUpperCase(), 72, y)
    txt(sub(), 72, y + 50, `800 32px ${BF}`, OR)
  }
  const bRows = (rows, y0, rh) => {
    const cw = (W - 144) / 2
    rows.forEach(([l, v], i) => {
      const cx = 72 + (i % 2) * cw; const cy = y0 + Math.floor(i / 2) * rh; const r = i % 2 ? 0 : 24
      x.fillStyle = LINE; x.fillRect(cx, cy + rh, cw - r, 2)
      txt(l, cx, cy + rh - 26, `700 30px ${BF}`, MUTE)
      txt(v, cx + cw - r, cy + rh - 20, `400 58px ${AF}`, INK, 'right')
    })
  }
  const bLast = () => {
    const end = bBase('ÚLTIMO PARTIDO', [fecha(L.fecha), L.competicion].filter(Boolean).join(' · '), 700)
    const hasR = n(L.rating) !== null
    if (hasR) bBadge(W - 272, end - 170, dec(L.rating, 1), 'RATING')
    bName(end + 130, hasR)
    const t = teams(); const y = end + 200
    x.fillStyle = INK; x.fillRect(72, y, W - 144, 3)
    const parts = [[`${t.home}  `, t.homeMe ? INK : MUTE], [t.score, OR], [`  ${t.away}`, t.homeMe ? MUTE : INK]]
    const full = parts.map((p) => p[0]).join('')
    fit(full, `400 {s}px ${AF}`, W - 144, 64)
    let cx = W / 2 - x.measureText(full).width / 2
    x.textAlign = 'left'
    parts.forEach(([s, c]) => { x.fillStyle = c; x.fillText(s, cx, y + 86); cx += x.measureText(s).width })
    x.fillStyle = INK; x.fillRect(72, y + 116, W - 144, 3)
    const rows = [
      n(L.minutos) !== null && ['Minutos', `${L.minutos}'`],
      isGK ? n(L.atajadas) !== null && ['Atajadas', String(L.atajadas)] : ['Goles', String(n(L.goles) ?? 0)],
      isGK ? ['Goles rec.', String(n(L.golesRec) ?? 0)] : ['Asistencias', String(n(L.asistencias) ?? 0)],
      n(L.tiros) ? ['Al arco', `${n(L.tirosArco) ?? 0}/${L.tiros}`] : n(L.pasesClave) !== null && ['Pases clave', String(L.pasesClave)],
      pct(L.pasesOk, L.pases) !== null && ['Pases', `${pct(L.pasesOk, L.pases)}%`],
      n(L.duelos) ? ['Duelos', `${n(L.duelosG) ?? 0}/${L.duelos}`] : n(L.quites) !== null && ['Quites', String(L.quites)],
    ].filter(Boolean)
    bRows(rows, y + 124, 92)
    footer(1846)
  }
  const bYear = () => {
    const end = bBase(`MI ${S.anio}`, ['Rewind de la temporada', P.club].filter(Boolean).join(' · '), 520)
    const hasR = n(S.rating) !== null
    if (hasR) bBadge(W - 272, end - 170, dec(S.rating, 2), 'RATING PROM.')
    bName(end + 130, hasR)
    let y = end + 190
    if ((S.ratings || []).length >= 2) {
      const ch = 210
      x.strokeStyle = LINE; x.lineWidth = 2; x.strokeRect(72, y, W - 144, ch + 70)
      txt('Rating partido a partido', 96, y + 46, `700 28px ${BF}`, MUTE)
      bars(84, y + 60, W - 168, ch - 20, 8)
      y += ch + 80
    } else y += 20
    const rows = [
      ['Partidos', String(S.partidos)],
      n(S.minutos) !== null && ['Minutos', miles(S.minutos)],
      isGKYear ? ['Atajadas', String(S.atajadas)] : ['Goles', String(n(S.goles) ?? 0)],
      ['Asistencias', String(n(S.asistencias) ?? 0)],
      n(S.pasesClave) !== null && ['Pases clave', String(S.pasesClave)],
      pct(S.duelosG, S.duelos) !== null ? ['Duelos gan.', `${pct(S.duelosG, S.duelos)}%`] : n(S.titular) !== null && ['De titular', String(S.titular)],
    ].filter(Boolean)
    bRows(rows, y, 84)
    footer(1846)
  }

  // ─── C · GIGANTE ───
  const cBase = (side) => {
    x.fillStyle = BG; x.fillRect(0, 0, W, H)
    cover(0, 0, W, H)
    x.fillStyle = grad(0, 420, [[0, 'rgba(0,0,0,.65)'], [1, 'rgba(0,0,0,0)']]); x.fillRect(0, 0, W, 420)
    x.fillStyle = grad(820, 1500, [[0, 'rgba(15,14,13,0)'], [1, 'rgba(15,14,13,.94)']]); x.fillRect(0, 820, W, 700)
    x.fillStyle = 'rgba(15,14,13,.94)'; x.fillRect(0, 1500, W, 420)
    drawLogo(72, 100, 104)
    x.save(); x.translate(96, 470); x.rotate(-Math.PI / 2); txt(side, 0, 0, `400 44px ${AF}`, INK, 'right'); x.restore()
  }
  const cGiant = (t, y, lab) => {
    const sz = fit(t, `400 {s}px ${AF}`, W - 200, 560)
    x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 40
    txt(t, W - 64, y, `400 ${sz}px ${AF}`, OR, 'right'); x.restore()
    txt(lab, W - 72, y + 56, `800 32px ${BF}`, INK, 'right')
  }
  const cStack = (lines, y0, lh) => {
    lines.forEach(([t, c], i) => { fit(t, `400 {s}px ${AF}`, W - 144, 84); x.fillStyle = c; x.textAlign = 'left'; x.fillText(t, 72, y0 + i * lh) })
  }
  const cName = (y) => {
    const [fn, ln] = split()
    if (fn) txt(fn, 72, y - 150, `800 46px ${BF}`, SOFT)
    const sz = fit(ln, `400 {s}px ${AF}`, W - 144, 150)
    txt(ln, 70, y, `400 ${sz}px ${AF}`, INK)
    x.fillStyle = OR; x.fillRect(72, y + 26, 160, 8)
  }
  const cLast = () => {
    cBase(['ÚLTIMO PARTIDO', fecha(L.fecha).toUpperCase()].filter(Boolean).join(' · '))
    if (n(L.rating) !== null) cGiant(dec(L.rating, 1), 1080, 'RATING DEL PARTIDO')
    else if (n(L.minutos) !== null) cGiant(`${L.minutos}'`, 1080, 'MINUTOS')
    cName(1380)
    const t = teams()
    const first = isGK
      ? [n(L.atajadas) !== null && plural(L.atajadas, 'ATAJADA', 'ATAJADAS'), plural(n(L.golesRec) ?? 0, 'GOL RECIBIDO', 'GOLES RECIBIDOS')]
      : [plural(n(L.goles) ?? 0, 'GOL', 'GOLES'), n(L.asistencias) ? plural(L.asistencias, 'ASISTENCIA', 'ASISTENCIAS') : null]
    cStack([
      [first.filter(Boolean).join(' · '), INK],
      n(L.minutos) !== null ? [`${L.minutos} MINUTOS${L.titular === '1' ? ' DE TITULAR' : ''}`, INK] : null,
      [`${t.own ? `${t.own} ` : ''}${L.condicion === 'V' ? 'EN' : 'VS'} ${String(L.rival || '').toUpperCase()}`, OR],
    ].filter(Boolean), 1510, 96)
    const ex = extras()
    if (ex.length) txt(ex.join('  ·  '), 72, 1770, `700 30px ${BF}`, MUTE)
    footer(1820)
  }
  const cYear = () => {
    cBase(['REWIND', P.club.toUpperCase()].filter(Boolean).join(' · '))
    cGiant(String(S.anio), 1080, 'MI TEMPORADA')
    cName(1360)
    cStack([
      [[plural(S.partidos, 'PARTIDO', 'PARTIDOS'), n(S.minutos) !== null && `${miles(S.minutos)} MIN`].filter(Boolean).join(' · '), INK],
      [isGKYear ? plural(S.atajadas, 'ATAJADA', 'ATAJADAS') : `${plural(n(S.goles) ?? 0, 'GOL', 'GOLES')} · ${plural(n(S.asistencias) ?? 0, 'ASISTENCIA', 'ASISTENCIAS')}`, INK],
      n(S.rating) !== null ? [`${dec(S.rating, 2)} DE RATING PROMEDIO`, OR] : null,
    ].filter(Boolean), 1480, 92)
    if (bars(72, 1745, W - 144, 96, 6)) txt('Rating partido a partido', 72, 1737, `700 24px ${BF}`, MUTE)
    txt('LED SPORTS', W - 72, 1890, `800 28px ${BF}`, MUTE, 'right')
  }

  return { a: { last: aLast, year: aYear }, b: { last: bLast, year: bYear }, c: { last: cLast, year: cYear } }
}

export function drawStory(canvas, { design, kind, data, ...opts }) {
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
