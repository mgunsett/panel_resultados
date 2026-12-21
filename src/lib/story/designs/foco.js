import { AF, BF, C, H, W } from '../kit'

// ─── FOCO ────────────────────────────────────────────────────────
// La foto a pantalla completa arriba, con un haz de luz naranja que cae
// sobre el jugador y se funde a negro; abajo el apellido enorme, el
// marcador en una caja con sombra naranja y una fila de cuatro números.

const SK = -0.12 // inclinación de los textos "itálicos"

function slanted(k, t, X, Y, font, color, align = 'left', stroke) {
  const { x } = k
  x.save(); x.translate(X, Y); x.transform(1, 0, SK, 1, 0, 0)
  x.font = font; x.textAlign = align
  if (stroke) { x.lineWidth = stroke; x.strokeStyle = color; x.strokeText(t, 0, 0) } else { x.fillStyle = color; x.fillText(t, 0, 0) }
  x.restore()
}

function beam(k) {
  const { x } = k
  x.save(); x.globalCompositeOperation = 'screen'
  // Tres capas cada vez más anchas y suaves: el haz no tiene borde duro.
  ;[[60, 0.16], [140, 0.12], [240, 0.08]].forEach(([spread, a]) => {
    const g = x.createLinearGradient(0, 0, 0, 1250)
    g.addColorStop(0, `rgba(242,138,18,${a * 2})`); g.addColorStop(0.6, `rgba(242,138,18,${a * 0.6})`); g.addColorStop(1, 'rgba(242,138,18,0)')
    x.fillStyle = g
    x.beginPath(); x.moveTo(690 - spread * 0.4, 0); x.lineTo(730 + spread * 0.4, 0); x.lineTo(940 + spread, 1250); x.lineTo(300 - spread, 1250); x.closePath(); x.fill()
  })
  x.restore()
  x.fillStyle = k.lin(0, 0, W, 0, [[0, 'rgba(242,138,18,0)'], [0.6, C.or], [1, 'rgba(242,138,18,.3)']]); x.fillRect(0, 0, W, 8)
}

function base(k, kicker, sub) {
  const { x } = k
  const BG = '#0d0c0b'
  x.fillStyle = BG; x.fillRect(0, 0, W, H)
  // Foto de fondo a pantalla completa (hasta donde empiezan los datos).
  const PH = 1360
  const r = k.photo(0, 0, W, PH)
  x.fillStyle = 'rgba(10,9,8,.22)'; x.fillRect(0, 0, W, PH)
  beam(k)
  // Con recorte, el jugador vuelve a dibujarse encima: queda iluminado.
  if (r && k.hasCut) k.drawMain(r, 40, () => x.rect(0, 0, W, PH))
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
    const ms = k.fit(mid.big, `400 {s}px ${AF}`, 300, 130, 60); x.fillStyle = C.or; x.textAlign = 'center'; x.fillText(mid.big, W / 2, Y + (mid.small ? 112 : 128))
    if (mid.small) k.txt(mid.small, W / 2, Y + 144, `700 20px ${BF}`, C.or, 'center')
  }
}

function row(k, list, extra) {
  const { x } = k
  const n = list.length
  if (!n) return
  const cw = (W - 140) / n
  k.layer('stats', [70, 1610, W - 140, extra ? 210 : 160], () => {
    list.forEach((s, i) => {
      const cx = 70 + cw * i + cw / 2
      if (i) { x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(70 + cw * i - 1, 1615, 2, 140) }
      k.fit(s.v, `400 {s}px ${AF}`, cw - 30, 130, 60); x.fillStyle = s.k === 'rating' ? C.or : C.ink; x.textAlign = 'center'; x.fillText(s.v, cx, 1722)
      k.fit(s.long.toUpperCase(), `800 {s}px ${BF}`, cw - 20, 28, 16); x.fillStyle = C.mute; x.fillText(s.long.toUpperCase(), cx, 1760)
    })
    if (extra) { k.fit(extra, `700 {s}px ${BF}`, W - 160, 32, 20); x.fillStyle = C.or; x.textAlign = 'center'; x.fillText(extra, W / 2, 1812) }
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
  k.mark(W / 2, 1850, 120)
}

export function year(k) {
  base(k, `REWIND ${k.year}`, 'MI TEMPORADA')
  const r = k.ratingChosen
  const rest = k.without(k.chosen, ['rating'])
  const [a, b] = rest
  panel(k, 1400, `Temporada ${k.year}${k.P.club ? ` · ${k.P.club}` : ''}`,
    a && { big: a.v, small: a.long.toUpperCase(), size: 74 },
    r ? { big: r.v, small: 'PUNTUACIÓN PROM.' } : null,
    b && { big: b.v, small: b.long.toUpperCase(), size: 74 })
  row(k, rest.slice(2, 6), small(rest.slice(6, 7)))
  k.mark(W / 2, 1850, 120)
}
