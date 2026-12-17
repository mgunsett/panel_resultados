import { AF, BF, C, H, SF, W, rng } from '../kit'

// ─── 6 · ARCO ────────────────────────────────────────────────────
// Fondo crema, un arco naranja con forma de puerta de estadio y el
// jugador saliéndose por arriba. A los costados, el club y el apellido
// en vertical, gigantes, cortados por el borde. Mosaico de píxeles en
// las esquinas y tres números abajo con una palabra enorme detrás.

const AX = 250; const AW = 580; const AT = 360; const AB = 1380
const archPath = (x, pad = 0) => {
  const r = AW / 2 + pad
  x.moveTo(AX - pad, AB + pad); x.lineTo(AX - pad, AT + r - pad)
  x.arc(AX + AW / 2, AT + r - pad, r, Math.PI, 0); x.lineTo(AX + AW + pad, AB + pad); x.closePath()
}

function mosaic(k, cx, cy, dirX, dirY, seed) {
  const { x } = k
  const r = rng(seed); const s = 30
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      const d = (i + j) / 9
      if (r() > 1.05 - d * 0.75 || r() < d * 0.3) continue
      const p = r()
      x.fillStyle = p < 0.5 ? C.or : p < 0.8 ? C.orDeep : C.orLight
      x.globalAlpha = 1 - d * 0.35
      x.fillRect(cx + dirX * i * s - (dirX < 0 ? s : 0), cy + dirY * j * s - (dirY < 0 ? s : 0), s - 3, s - 3)
    }
  }
  x.globalAlpha = 1
}

function vertical(k, t, X, rot, color) {
  const { x } = k
  x.save(); x.translate(X, H / 2 - 40); x.rotate(rot)
  const sz = k.fit(t, `400 {s}px ${AF}`, 1900, 300, 140)
  x.font = `400 ${sz}px ${AF}`; x.textAlign = 'center'; x.fillStyle = color
  x.fillText(t, 0, sz * 0.36)
  x.restore()
}

function base(k, kicker) {
  const { x } = k
  x.fillStyle = C.cream; x.fillRect(0, 0, W, H)
  k.grain(0.1, 'multiply')
  // Textos verticales gigantes, cortados por los bordes.
  vertical(k, (k.P.club || 'LED SPORTS').toUpperCase(), 40, -Math.PI / 2, 'rgba(18,17,16,.9)')
  vertical(k, k.lastName.toUpperCase(), W - 40, Math.PI / 2, 'rgba(242,138,18,.95)')
  mosaic(k, 0, 0, 1, 1, 3)
  mosaic(k, W, H, -1, -1, 9)
  // El arco: sombra, relleno con degradé y un filo claro.
  x.save(); k.shadow('rgba(80,40,0,.35)', 60, 0, 24)
  x.beginPath(); archPath(x); x.fillStyle = k.lin(0, AT, 0, AB, [[0, '#ff9d2e'], [0.6, C.or], [1, C.orDeep]]); x.fill()
  x.restore()
  x.save(); x.beginPath(); archPath(x); x.clip()
  // Rayos de luz dentro del arco.
  x.globalAlpha = 0.12; x.fillStyle = '#fff'
  for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(AX + AW / 2, AT + 200); x.lineTo(AX + i * 100 - 60, AB); x.lineTo(AX + i * 100 - 20, AB); x.closePath(); x.fill() }
  x.restore()
  x.beginPath(); archPath(x, -18); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; x.stroke()
  // Jugador: por delante del arco, saliéndose por arriba.
  const r = k.personRect(AX + AW / 2, AT - 150, 1120)
  if (r) {
    x.save(); k.shadow('rgba(60,30,0,.4)', 40, 0, 16)
    k.drawMain(r, 30, () => { x.rect(0, 0, W, AT + AW / 2); archPath(x) })
    x.restore()
  } else {
    x.save(); x.beginPath(); archPath(x, -18); x.clip()
    k.photo(AX, AT, AW, AB - AT); x.restore()
    x.beginPath(); archPath(x, -18); x.strokeStyle = C.cream; x.lineWidth = 8; x.stroke()
  }
  // Arriba: rótulos.
  k.track(kicker, 72, 132, `800 24px ${BF}`, C.dark, 6)
  x.fillStyle = C.or; x.fillRect(72, 152, 60, 6)
  if (k.firstName) k.txt(k.firstName.toUpperCase(), W - 72, 130, `700 30px ${BF}`, C.dark, 'right')
  k.fit(k.lastName.toUpperCase(), `400 {s}px ${AF}`, 520, 72)
  x.fillStyle = C.dark; x.textAlign = 'right'; x.fillText(k.lastName.toUpperCase(), W - 72, 206)
  // Al costado del arco: escudo y posición.
  k.ourCrest(AX + AW + 28, AT + 330, 96)
  k.track(k.posShort, AX + AW + 76, AT + 470, `400 38px ${AF}`, C.dark, 4, 'center')
}

function chip(k, draw) {
  const { x } = k
  const cw = 640; const ch = 116; const cx = W / 2 - cw / 2; const cy = AB - 58
  x.save(); k.shadow('rgba(0,0,0,.35)', 30, 0, 12)
  x.fillStyle = C.dark; x.beginPath(); x.roundRect(cx, cy, cw, ch, 58); x.fill(); x.restore()
  draw(cx, cy, cw, ch)
}

function trio(k, list, ghost) {
  const { x } = k
  x.save()
  const gs = k.fit(ghost, `400 {s}px ${AF}`, W - 80, 340, 160)
  x.font = `400 ${gs}px ${AF}`; x.textAlign = 'center'; x.fillStyle = 'rgba(242,138,18,.16)'
  x.fillText(ghost, W / 2, 1700)
  x.restore()
  const cols = list.slice(0, 3)
  const cw = (W - 144) / cols.length
  cols.forEach((s, i) => {
    const cx = 72 + cw * i + cw / 2
    k.fit(s.v, `400 {s}px ${AF}`, cw - 30, 150, 60); x.fillStyle = C.dark; x.textAlign = 'center'; x.fillText(s.v, cx, 1620)
    k.track(s.long.toUpperCase(), cx, 1664, `800 22px ${BF}`, C.orDeep, 3, 'center')
    if (i) { x.fillStyle = 'rgba(18,17,16,.18)'; x.fillRect(72 + cw * i, 1500, 2, 170) }
  })
}

export function last(k) {
  const m = k.match
  base(k, 'ÚLTIMO PARTIDO')
  const { x } = k
  chip(k, (cx, cy, cw, ch) => {
    if (m.homeIsUs) k.ourCrest(cx + 24, cy + 18, 80); else k.theirCrest(cx + 24, cy + 18, 80)
    if (m.homeIsUs) k.theirCrest(cx + cw - 104, cy + 18, 80); else k.ourCrest(cx + cw - 104, cy + 18, 80)
    k.txt(`${m.hs}  –  ${m.as}`, W / 2, cy + 86, `400 74px ${AF}`, C.ink, 'center')
    k.track(m.res || 'FINAL', W / 2, cy - 14, `800 20px ${BF}`, C.dark, 6, 'center')
  })
  const hasR = k.lastStats[0]?.k === 'rating'
  const rest = k.without(k.lastStats, ['rating'])
  const list = [hasR && k.lastStats[0], ...rest].filter(Boolean)
  const a = list[0]; const b = rest.find((s) => (s.k === 'goles' || s.k === 'atajadas') && s !== a) || rest[0]
  const c = rest.find((s) => s !== a && s !== b && s.v !== '0' && s.k !== 'golesRec') || rest.find((s) => s !== a && s !== b)
  trio(k, [a, b, c].filter(Boolean), 'PARTIDO')
  k.txt([m.date, `vs ${m.homeIsUs ? m.away : m.home}`, m.comp].filter(Boolean).join('  ·  '), W / 2, 1724, `600 24px ${BF}`, 'rgba(18,17,16,.65)', 'center')
  k.mark(W / 2, 1756, 130, true)
  x.textAlign = 'left'
}

export function year(k) {
  base(k, `REWIND ${k.year}`)
  chip(k, (cx, cy, cw, ch) => {
    k.txt('Mi temporada', cx + 44, cy + 72, `400 46px ${SF}`, C.ink)
    k.txt(String(k.year), cx + cw - 44, cy + 86, `400 74px ${AF}`, C.or, 'right')
  })
  const S = k.yearStats
  const a = S.find((s) => s.k === 'pj')
  const b = S.find((s) => s.k === 'goles' || s.k === 'atajadas')
  const c = S.find((s) => s.k === 'asist' && s.v !== '0') || S.find((s) => s.k === 'rating') || S.find((s) => s.k === 'min')
  trio(k, [a, b, c].filter(Boolean), String(k.year))
  const rt = S.find((s) => s.k === 'rating'); const mn = S.find((s) => s.k === 'min')
  const line = [mn && `${mn.v} minutos`, rt && c !== rt && `${rt.v} de rating`].filter(Boolean).join('  ·  ')
  k.txt(line, W / 2, 1724, `600 24px ${BF}`, 'rgba(18,17,16,.65)', 'center')
  k.mark(W / 2, 1756, 130, true)
}
