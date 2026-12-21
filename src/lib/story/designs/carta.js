import { AF, BF, C, H, W, rng } from '../kit'

// ─── 3 · CARTA ───────────────────────────────────────────────────
// Carta de colección premium: silueta con corona y punta, relleno de
// facetas naranjas y negras, borde dorado, puntuación y posición arriba a
// la izquierda, el jugador saliendo por arriba y seis atributos.

const GOLD = '#ffd28a'
const L0 = 120; const R0 = 960; const T0 = 250; const B0 = 1590
// La línea debajo del nombre: la foto nunca pasa de acá hacia abajo,
// aunque el jugador la corra o la agrande.
const LINE = 1162
const clipAbove = (x) => { x.beginPath(); x.rect(L0, 0, R0 - L0, LINE); x.clip() }

function shape(x, inset = 0) {
  const l = L0 + inset; const r = R0 - inset; const t = T0 + inset; const b = B0 - inset; const cx = W / 2
  x.beginPath()
  x.moveTo(l + 70, t + 40)
  x.lineTo(cx - 120, t + 40); x.lineTo(cx - 80, t); x.lineTo(cx + 80, t); x.lineTo(cx + 120, t + 40)
  x.lineTo(r - 70, t + 40); x.quadraticCurveTo(r - 20, t + 40, r, t + 90)
  x.lineTo(r, b - 200); x.quadraticCurveTo(r, b - 150, r - 50, b - 120)
  x.lineTo(cx + 40, b - 10); x.quadraticCurveTo(cx, b + 8, cx - 40, b - 10)
  x.lineTo(l + 50, b - 120); x.quadraticCurveTo(l, b - 150, l, b - 200)
  x.lineTo(l, t + 90); x.quadraticCurveTo(l + 20, t + 40, l + 70, t + 40)
  x.closePath()
}

function base(k, title, sub) {
  const { x } = k
  // Fondo oscuro con luz naranja y la foto muy desenfocada.
  x.fillStyle = C.bg; x.fillRect(0, 0, W, H)
  x.save(); x.globalAlpha = 0.35; k.blurred(0, 0, W, H, 40); x.restore()
  const g = x.createRadialGradient(W / 2, 760, 80, W / 2, 760, 900)
  g.addColorStop(0, 'rgba(242,138,18,.5)'); g.addColorStop(1, 'rgba(15,14,13,.0)')
  x.fillStyle = g; x.fillRect(0, 0, W, H)
  x.fillStyle = k.lin(0, 1500, 0, H, [[0, 'rgba(15,14,13,0)'], [1, 'rgba(15,14,13,.9)']]); x.fillRect(0, 1500, W, 420)
  k.track(title, W / 2, 150, `800 28px ${BF}`, GOLD, 8, 'center')
  if (sub) k.txt(sub, W / 2, 196, `600 28px ${BF}`, C.soft, 'center')

  // Carta: relleno de facetas.
  x.save(); k.shadow('rgba(0,0,0,.6)', 60, 0, 30); shape(x); x.fillStyle = '#1b1006'; x.fill(); x.restore()
  x.save(); shape(x); x.clip()
  x.fillStyle = k.lin(L0, T0, R0, B0, [[0, '#3a1d05'], [0.5, '#1a0f07'], [1, '#2b1404']]); x.fillRect(L0, T0, R0 - L0, B0 - T0)
  const r = rng(21)
  for (let i = 0; i < 46; i++) {
    const px = L0 + r() * (R0 - L0); const py = T0 + r() * 900; const s = 80 + r() * 260; const a = r() * Math.PI * 2
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * s, py + Math.sin(a) * s); x.lineTo(px + Math.cos(a + 0.7) * s * 0.7, py + Math.sin(a + 0.7) * s * 0.7); x.closePath()
    const hue = r()
    x.fillStyle = hue > 0.7 ? `rgba(255,190,110,${0.08 + r() * 0.18})` : hue > 0.35 ? `rgba(242,138,18,${0.1 + r() * 0.25})` : `rgba(0,0,0,${0.15 + r() * 0.25})`
    x.fill()
  }
  // Brillo dorado en diagonal.
  x.fillStyle = k.lin(L0, T0, R0, T0 + 900, [[0.35, 'rgba(255,210,138,0)'], [0.5, 'rgba(255,210,138,.22)'], [0.62, 'rgba(255,210,138,0)']]); x.fillRect(L0, T0, R0 - L0, 1000)
  k.grain(0.1, 'overlay', [L0, T0, R0 - L0, B0 - T0])
  x.restore()
}

function border(k) {
  const { x } = k
  x.save(); shape(x); x.lineWidth = 12
  x.strokeStyle = k.lin(L0, T0, R0, B0, [[0, '#fff0cc'], [0.3, GOLD], [0.55, '#c9811f'], [0.8, GOLD], [1, '#8a4d0c']]); x.stroke(); x.restore()
  x.save(); shape(x, 22); x.lineWidth = 2; x.strokeStyle = 'rgba(255,210,138,.55)'; x.stroke(); x.restore()
}

// En la carta la puntuación va de 1 a 100, como en las cartas de juego:
// 7,8 → 78.
const to100 = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? String(Math.max(1, Math.min(100, Math.round(n * 10)))) : v }

function card(k, big, bigLab, attrs) {
  const { x } = k
  // Jugador: dentro de la carta y saliendo por arriba.
  const pr = k.personRect(W / 2, T0 - 30, 820, R0 - L0 - 60)
  if (pr) {
    x.save(); shape(x, 0); x.clip(); clipAbove(x); k.drawMain(pr, 40)
    x.fillStyle = k.lin(0, 820, 0, 1060, [[0, 'rgba(27,16,6,0)'], [1, 'rgba(27,16,6,.98)']]); x.fillRect(L0, 820, R0 - L0, 250)
    x.fillStyle = 'rgba(27,16,6,.98)'; x.fillRect(L0, 1068, R0 - L0, LINE - 1068)
    x.restore()
    border(k)
    k.drawMain(pr, 40, () => x.rect(L0 + 40, 0, R0 - L0 - 80, T0 + 44))
  } else {
    x.save(); shape(x, 0); x.clip(); clipAbove(x)
    k.photo(L0, T0, R0 - L0, 820)
    x.fillStyle = k.lin(0, 760, 0, 1070, [[0, 'rgba(27,16,6,0)'], [1, 'rgba(27,16,6,.98)']]); x.fillRect(L0, 760, R0 - L0, 320)
    x.fillStyle = k.lin(L0, 0, L0 + 380, 0, [[0, 'rgba(27,16,6,.85)'], [1, 'rgba(27,16,6,0)']]); x.fillRect(L0, T0, 380, 820)
    x.restore()
    border(k)
  }
  // Puntuación, posición y escudo.
  if (big) {
    k.layer('hero', [145, 352, 220, 180], () => {
      k.shadow('rgba(0,0,0,.6)', 16)
      k.fit(big, `400 {s}px ${AF}`, 250, 170, 90); x.fillStyle = GOLD; x.textAlign = 'center'; x.fillText(big, 255, 480)
      if (bigLab) k.track(bigLab, 255, 520, `800 22px ${BF}`, GOLD, 3, 'center')
    })
  }
  k.shadow('rgba(0,0,0,.6)', 16)
  if (k.posShort) k.txt(k.posShort, 255, 600, `400 64px ${AF}`, GOLD, 'center')
  k.noShadow()
  x.fillStyle = 'rgba(255,210,138,.5)'; x.fillRect(205, 630, 100, 2)
  k.ourCrest(195, 660, 120)
  // Nombre.
  const name = k.lastName.toUpperCase()
  const ns = k.fit(name, `400 {s}px ${AF}`, 640, 110, 60); const nw = x.measureText(name).width
  k.layer('name', [W / 2 - nw / 2, 1130 - ns * 0.76, nw, ns * 0.78], () => {
    x.font = `400 ${ns}px ${AF}`; x.fillStyle = GOLD; x.textAlign = 'center'; x.fillText(name, W / 2, 1130)
  })
  x.fillStyle = 'rgba(255,210,138,.55)'; x.fillRect(220, LINE, 640, 2)
  // Atributos 2 × 3 (o 2 × 2, 2 × 1 si eligió menos).
  const list = attrs.slice(0, 6)
  if (list.length) {
    const rows = Math.ceil(list.length / 2)
    k.layer('stats', [250, 1196, 640, rows * 92], () => {
      x.fillStyle = 'rgba(255,210,138,.55)'
      if (list.length > 1) x.fillRect(W / 2 - 1, 1196, 2, rows * 92 - 10)
      list.forEach((a, i) => {
        const col = i % 2; const row = Math.floor(i / 2)
        const X = col ? W / 2 + 25 : 250; const Y = 1262 + row * 92
        k.fit(a.v, `400 {s}px ${AF}`, 150, 76, 40); x.fillStyle = C.ink; x.textAlign = 'right'; x.fillText(a.v, X + 140, Y)
        k.txt(a.s, X + 160, Y, `400 46px ${AF}`, GOLD)
      })
    })
  }
  k.mark(W / 2, 1660, 140)
}

export function last(k) {
  const m = k.match
  const r = k.ratingChosen
  base(k, 'ÚLTIMO PARTIDO', `${m.home} ${m.hs}–${m.as} ${m.away}  ·  ${m.date}`)
  card(k, r && to100(r.v), r ? 'PUNTUACIÓN' : '', k.without(k.chosen, ['rating']))
}

export function year(k) {
  const r = k.ratingChosen
  base(k, `REWIND ${k.year}`, `${k.P.club ? `${k.P.club} · ` : ''}toda la temporada`)
  card(k, r && to100(r.v), r ? 'PROMEDIO' : '', k.without(k.chosen, ['rating']))
}
