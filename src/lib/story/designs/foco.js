import { AF, BF, C, H, W } from '../kit'

// ─── FOCO ────────────────────────────────────────────────────────
// La foto a pantalla completa arriba, fundida a negro; abajo el apellido
// enorme, el marcador en una caja con sombra naranja y una fila de
// cuatro números grandes con separadores.

const GREEN = '#3ecf7a' // la puntuación
const SK = -0.12 // inclinación de los textos "itálicos"

function slanted(k, t, X, Y, font, color, align = 'left', stroke) {
  const { x } = k
  x.save(); x.translate(X, Y); x.transform(1, 0, SK, 1, 0, 0)
  x.font = font; x.textAlign = align
  if (stroke) { x.lineWidth = stroke; x.strokeStyle = color; x.strokeText(t, 0, 0) } else { x.fillStyle = color; x.fillText(t, 0, 0) }
  x.restore()
}

function base(k, kicker, sub) {
  const { x } = k
  const BG = '#0d0c0b'
  x.fillStyle = BG; x.fillRect(0, 0, W, H)
  // Foto de fondo a pantalla completa (hasta donde empiezan los datos).
  const PH = 1360
  k.photo(0, 0, W, PH)
  x.fillStyle = 'rgba(10,9,8,.22)'; x.fillRect(0, 0, W, PH)
  x.fillStyle = k.lin(0, 0, 0, 320, [[0, 'rgba(10,9,8,.7)'], [1, 'rgba(10,9,8,0)']]); x.fillRect(0, 0, W, 320)
  x.fillStyle = k.lin(0, 820, 0, PH, [[0, 'rgba(13,12,11,0)'], [0.55, 'rgba(13,12,11,.82)'], [1, BG]]); x.fillRect(0, 820, W, PH - 820)
  k.grain(0.06)
  // Arriba: escudo a la izquierda, qué es a la derecha.
  k.shadow('rgba(0,0,0,.5)', 16)
  k.ourCrest(70, 90, 130)
  slanted(k, kicker, W - 70, 170, `400 66px ${AF}`, C.or, 'right')
  if (sub) k.txt(sub, W - 70, 222, `700 36px ${BF}`, C.soft, 'right')
  k.noShadow()
  // Nombre.
  const pos = (k.P.pos || '').toUpperCase()
  k.layer('name', [70, 960, W - 140, 360], () => {
    k.shadow('rgba(0,0,0,.45)', 24)
    if (k.firstName) k.txt(k.firstName.toUpperCase(), 76, 1012, `800 60px ${BF}`, C.soft)
    const last = k.lastName.toUpperCase()
    const ns = k.fit(last, `400 {s}px ${AF}`, W - 160, 240, 110)
    slanted(k, last, 70, 1052 + ns * 0.8, `400 ${ns}px ${AF}`, C.ink)
    k.noShadow()
    k.txt([k.P.club, pos].filter(Boolean).join(' · ').toUpperCase(), 76, 1052 + ns * 0.8 + 56, `800 36px ${BF}`, C.or)
  })
}

// Caja del marcador: borde blanco y sombra naranja corrida.
function panel(k, Y, top, left, mid, right) {
  const { x } = k
  const X = 62; const BW = W - 124; const BH = 160
  if (top) k.txt(top, W / 2, Y - 22, `600 30px ${BF}`, C.mute, 'center')
  x.fillStyle = C.or; x.fillRect(X + 14, Y + 14, BW, BH)
  x.fillStyle = '#141211'; x.fillRect(X, Y, BW, BH)
  x.lineWidth = 4; x.strokeStyle = C.ink; x.strokeRect(X, Y, BW, BH)
  const cell = (c, cx, align, color) => {
    if (!c) return
    k.fit(c.big, `400 {s}px ${AF}`, 300, c.size || 64, 30); x.fillStyle = color; x.textAlign = align; x.fillText(c.big, cx, Y + (c.small ? 92 : 104))
    if (c.small) k.txt(c.small, cx, Y + 130, `700 22px ${BF}`, C.mute, align)
  }
  cell(left, X + 34, 'left', C.ink); cell(right, X + BW - 34, 'right', C.soft)
  if (mid) {
    const ms = k.fit(mid.big, `400 {s}px ${AF}`, 300, mid.small ? 104 : 130, 60); x.fillStyle = mid.color || C.or; x.textAlign = 'center'; x.fillText(mid.big, W / 2, Y + (mid.small ? 112 : 128))
    if (mid.small) k.txt(mid.small, W / 2, Y + 144, `700 20px ${BF}`, mid.color || C.or, 'center')
  }
}

// Fila de números grandes con separadores finos; la puntuación en verde.
// Debajo, una línea naranja con datos extra y una rayita.
function row(k, list, extra) {
  const { x } = k
  const n = list.length
  if (!n) return
  const cw = (W - 120) / n
  k.layer('stats', [60, 1620, W - 120, extra ? 250 : 180], () => {
    list.forEach((s, i) => {
      const cx = 60 + cw * i + cw / 2
      if (i) { x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(60 + cw * i - 1, 1630, 2, 150) }
      k.fit(s.v, `400 {s}px ${AF}`, cw - 36, 150, 70); x.fillStyle = s.k === 'rating' ? GREEN : C.ink; x.textAlign = 'center'; x.fillText(s.v, cx, 1742)
      k.fit(s.long.toUpperCase(), `800 {s}px ${BF}`, cw - 24, 30, 16); x.fillStyle = 'rgba(244,243,239,.55)'; x.fillText(s.long.toUpperCase(), cx, 1782)
    })
    if (extra) {
      k.fit(extra, `600 {s}px ${BF}`, W - 140, 34, 20); x.fillStyle = C.or; x.textAlign = 'center'; x.fillText(extra, W / 2, 1830)
      x.fillRect(W / 2 - 60, 1848, 120, 5)
    }
  })
}

const small = (list) => list.map((s) => `${s.v} ${s.long.toLowerCase()}`).join('  ·  ')

export function last(k) {
  const m = k.match
  base(k, 'ÚLTIMO PARTIDO', m.date.toUpperCase())
  panel(k, 1400, m.comp, { big: m.home.toUpperCase() }, { big: `${m.hs}-${m.as}` }, { big: m.away.toUpperCase() })
  const r = k.ratingChosen
  const list = [r, ...k.without(k.chosen, ['rating'])].filter(Boolean)
  row(k, list.slice(0, 4), small(list.slice(4, 7)))
  k.mark(W / 2, 1866, 100)
}

export function year(k) {
  base(k, `REWIND ${k.year}`, 'MI TEMPORADA')
  const r = k.ratingChosen
  const rest = k.without(k.chosen, ['rating'])
  const [a, b] = rest
  panel(k, 1400, `Temporada ${k.year}${k.P.club ? ` · ${k.P.club}` : ''}`,
    a && { big: a.v, small: a.long.toUpperCase(), size: 74 },
    r ? { big: r.v, small: 'PUNTUACIÓN PROM.', color: GREEN } : null,
    b && { big: b.v, small: b.long.toUpperCase(), size: 74 })
  row(k, rest.slice(2, 6), small(rest.slice(6, 7)))
  k.mark(W / 2, 1866, 100)
}
