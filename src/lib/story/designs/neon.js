import { AF, BF, C, H, W, rng } from '../kit'

// ─── 6 · NEÓN ────────────────────────────────────────────────────
// Póster nocturno: fondo azul noche, un rombo de neón naranja con la
// foto adentro y el jugador saliéndose por arriba, rombos chicos,
// marcos de pantalla en las esquinas y los números en cajas de "HUD".

const NIGHT = '#0a0f1f'
const NEON = '#ff9a2a'
const D = { cx: W / 2, cy: 820, r: 430 }

const diamond = (x, cx, cy, r) => { x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath() }

function glowStroke(k, path, color, width, blur) {
  const { x } = k
  x.save(); x.strokeStyle = color; x.lineJoin = 'round'
  k.shadow(color, blur); x.lineWidth = width; x.beginPath(); path(); x.stroke()
  k.shadow(color, blur / 3); x.lineWidth = width * 0.45; x.strokeStyle = '#fff3e0'; x.beginPath(); path(); x.stroke()
  x.restore()
}

function brackets(k) {
  const { x } = k
  const m = 44; const l = 70
  x.save(); x.strokeStyle = 'rgba(255,154,42,.8)'; x.lineWidth = 4
  ;[[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([X, Y, dx, dy]) => {
    x.beginPath(); x.moveTo(X, Y + dy * l); x.lineTo(X, Y); x.lineTo(X + dx * l, Y); x.stroke()
  })
  x.restore()
}

function base(k, kicker) {
  const { x } = k
  x.fillStyle = k.lin(0, 0, 0, H, [[0, '#121a36'], [0.55, NIGHT], [1, '#05070f']]); x.fillRect(0, 0, W, H)
  const g = x.createRadialGradient(D.cx, D.cy, 60, D.cx, D.cy, 760)
  g.addColorStop(0, 'rgba(255,140,30,.28)'); g.addColorStop(1, 'rgba(255,140,30,0)')
  x.fillStyle = g; x.fillRect(0, 0, W, H)
  // Líneas de barrido.
  x.fillStyle = 'rgba(255,255,255,.025)'
  for (let y = 0; y < H; y += 6) x.fillRect(0, y, W, 2)
  // Rombos chicos alrededor.
  const r = rng(5)
  for (let i = 0; i < 14; i++) {
    const cx = 60 + r() * (W - 120); const cy = 260 + r() * 1150; const s = 14 + r() * 46
    if (Math.abs(cx - D.cx) + Math.abs(cy - D.cy) < D.r + 60) continue
    const fill = r() > 0.6
    x.save(); x.globalAlpha = 0.35 + r() * 0.5
    if (fill) { k.shadow(NEON, 18); x.fillStyle = NEON; x.beginPath(); diamond(x, cx, cy, s * 0.5); x.fill() } else glowStroke(k, () => diamond(x, cx, cy, s), NEON, 3, 14)
    x.restore()
  }
  // El rombo grande: foto adentro, oscurecida y teñida.
  x.save(); x.beginPath(); diamond(x, D.cx, D.cy, D.r); x.clip()
  const pr = k.personRect(D.cx, D.cy - D.r - 120, 1000)
  if (pr) {
    k.blurred(D.cx - D.r, D.cy - D.r, D.r * 2, D.r * 2, 26)
    x.fillStyle = 'rgba(10,15,31,.55)'; x.fillRect(D.cx - D.r, D.cy - D.r, D.r * 2, D.r * 2)
  } else {
    k.photo(D.cx - D.r, D.cy - D.r, D.r * 2, D.r * 2)
  }
  x.globalCompositeOperation = 'overlay'; x.fillStyle = 'rgba(255,140,30,.35)'; x.fillRect(D.cx - D.r, D.cy - D.r, D.r * 2, D.r * 2)
  x.restore()
  glowStroke(k, () => diamond(x, D.cx, D.cy, D.r), NEON, 10, 40)
  glowStroke(k, () => diamond(x, D.cx, D.cy + 40, D.r + 60), 'rgba(255,154,42,.55)', 3, 16)
  // El jugador: delante del rombo, saliéndose por arriba; abajo se
  // corta con el rombo para que no tape los números.
  if (pr) {
    x.save(); k.shadow('rgba(0,0,0,.6)', 40, 0, 16)
    k.drawMain(pr, 30, () => { x.rect(0, 0, W, D.cy); diamond(x, D.cx, D.cy, D.r) })
    x.restore()
  }
  k.grain(0.08)
  brackets(k)
  // Arriba: rótulos de pantalla y escudo.
  k.track(kicker, 96, 130, `800 24px ${BF}`, NEON, 6)
  k.track(`● REC  ·  LED // ${k.year || ''}`, 96, 170, `700 18px ${BF}`, 'rgba(244,243,239,.55)', 3)
  x.save(); x.beginPath(); diamond(x, W - 160, 150, 86); x.fillStyle = 'rgba(10,15,31,.8)'; x.fill(); x.restore()
  glowStroke(k, () => diamond(x, W - 160, 150, 86), NEON, 4, 18)
  k.ourCrest(W - 160 - 50, 100, 100)
}

function name(k) {
  const { x } = k
  if (k.firstName) k.track(k.firstName.toUpperCase(), W / 2, 1300, `700 30px ${BF}`, NEON, 10, 'center')
  const ln = k.lastName.toUpperCase()
  const sz = k.fit(ln, `400 {s}px ${AF}`, W - 160, 150, 70)
  x.save(); x.font = `400 ${sz}px ${AF}`; x.textAlign = 'center'
  k.shadow(NEON, 36); x.fillStyle = C.ink; x.fillText(ln, W / 2, 1340 + sz * 0.86)
  x.restore()
  return 1340 + sz * 0.86
}

function hud(k, list, top) {
  const { x } = k
  const cols = list.slice(0, 3); const gap = 24; const cw = (W - 192 - gap * (cols.length - 1)) / cols.length; const h = 150; const cut = 22
  cols.forEach((s, i) => {
    const X = 96 + i * (cw + gap)
    const path = () => { x.moveTo(X + cut, top); x.lineTo(X + cw, top); x.lineTo(X + cw, top + h - cut); x.lineTo(X + cw - cut, top + h); x.lineTo(X, top + h); x.lineTo(X, top + cut); x.closePath() }
    x.save(); x.beginPath(); path(); x.fillStyle = 'rgba(255,154,42,.08)'; x.fill(); x.restore()
    glowStroke(k, path, 'rgba(255,154,42,.9)', 3, 14)
    k.fit(s.v, `400 {s}px ${AF}`, cw - 40, 84, 44); x.fillStyle = C.ink; x.textAlign = 'center'; x.fillText(s.v, X + cw / 2, top + 92)
    k.track(s.long.toUpperCase(), X + cw / 2, top + 128, `800 18px ${BF}`, NEON, 3, 'center')
  })
}

export function last(k) {
  const m = k.match
  base(k, 'ÚLTIMO PARTIDO')
  const y = name(k)
  const hasR = k.lastStats[0]?.k === 'rating'
  const rest = k.without(k.lastStats, ['rating'])
  const a = rest.find((s) => s.k === 'goles' || s.k === 'atajadas') || rest[0]
  const b = rest.find((s) => s !== a && s.k === 'asist' && s.v !== '0') || rest.find((s) => s !== a && s.k === 'min')
  hud(k, [hasR && k.lastStats[0], a, b, !hasR && rest.find((s) => s !== a && s !== b)].filter(Boolean), y + 40)
  k.track(`${m.home} ${m.hs}–${m.as} ${m.away}  ·  ${m.date}`.toUpperCase(), W / 2, y + 240, `700 22px ${BF}`, 'rgba(244,243,239,.7)', 2, 'center')
  k.mark(W / 2, y + 268, 120)
}

export function year(k) {
  base(k, `REWIND ${k.year}`)
  const y = name(k)
  const S = k.yearStats
  const list = k.pick(S, ['pj', 'goles', 'asist'])
  hud(k, list.length === 3 ? list : S.slice(0, 3), y + 40)
  const rt = S.find((s) => s.k === 'rating'); const mn = S.find((s) => s.k === 'min')
  k.track([mn && `${mn.v} MINUTOS`, rt && `${rt.v} DE RATING`, String(k.P.club || '').toUpperCase()].filter(Boolean).join('  ·  '), W / 2, y + 240, `700 22px ${BF}`, 'rgba(244,243,239,.7)', 2, 'center')
  k.mark(W / 2, y + 268, 120)
}
