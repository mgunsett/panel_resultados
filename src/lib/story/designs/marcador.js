import { AF, BF, C, H, W, rng } from '../kit'

// ─── 4 · MARCADOR ────────────────────────────────────────────────
// Una tira de papel naranja pegada sobre la foto impresa: escudos y
// resultado (o los números del año) en grande, papel arrugado, cinta
// y el jugador saliéndose de la foto.

const PAPER = '#f0e9dc'

function wrinkles(k, X, Y, w, h, seed, strength = 1) {
  const { x } = k
  const r = rng(seed)
  x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip()
  for (let i = 0; i < 26; i++) {
    const x0 = X + r() * w; const y0 = Y + r() * h; const a = r() * Math.PI; const len = 200 + r() * 700
    const x1 = x0 + Math.cos(a) * len; const y1 = y0 + Math.sin(a) * len
    const g = x.createLinearGradient(x0, y0, x0 + Math.sin(a) * 30, y0 - Math.cos(a) * 30)
    g.addColorStop(0, `rgba(255,255,255,${0.10 * strength})`); g.addColorStop(0.5, `rgba(0,0,0,${0.10 * strength})`); g.addColorStop(1, 'rgba(0,0,0,0)')
    x.strokeStyle = g; x.lineWidth = 18 + r() * 30; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke()
  }
  x.restore()
  k.grain(0.14 * strength, 'overlay', [X, Y, w, h])
}

function tape(k, cx, cy, ang, w = 180) {
  const { x } = k
  x.save(); x.translate(cx, cy); x.rotate(ang)
  x.fillStyle = 'rgba(243,236,226,.55)'; x.fillRect(-w / 2, -26, w, 52)
  x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 1; x.strokeRect(-w / 2, -26, w, 52)
  x.restore()
}

// Foto impresa (inclinada) + jugador que se sale por arriba.
function print(k) {
  const { x } = k
  x.fillStyle = C.bg; x.fillRect(0, 0, W, H)
  // Fondo liso: negro con una luz naranja suave y grano.
  const g = x.createRadialGradient(W / 2, 820, 80, W / 2, 820, 1100)
  g.addColorStop(0, 'rgba(242,138,18,.16)'); g.addColorStop(1, 'rgba(242,138,18,0)')
  x.fillStyle = g; x.fillRect(0, 0, W, H)
  k.grain(0.12)
  const P = { x: 300, y: 250, w: 730, h: 1360 }
  x.save(); x.translate(P.x + P.w / 2, P.y + P.h / 2); x.rotate(0.025); x.translate(-P.w / 2, -P.h / 2)
  k.shadow('rgba(0,0,0,.6)', 50, 0, 20); x.fillStyle = PAPER; x.fillRect(-14, -14, P.w + 28, P.h + 28); k.noShadow()
  const r = k.photo(0, 0, P.w, P.h)
  x.fillStyle = k.lin(0, P.h - 420, 0, P.h, [[0, 'rgba(10,9,8,0)'], [1, 'rgba(10,9,8,.85)']]); x.fillRect(0, P.h - 420, P.w, 420)
  wrinkles(k, 0, 0, P.w, P.h, 5, 0.9)
  // Sale del marco por arriba y por la derecha.
  if (r && k.hasCut) k.drawMain(r, 30, () => { x.rect(-200, -400, P.w + 400, 420) })
  x.restore()
  tape(k, 980, 250, 0.5)
  return P
}

function strip(k) {
  const { x } = k
  const S = { x: 70, y: 210, w: 320, h: 1420 }
  x.save(); x.translate(S.x + S.w / 2, S.y + S.h / 2); x.rotate(-0.018); x.translate(-S.w / 2, -S.h / 2)
  k.shadow('rgba(0,0,0,.55)', 40, 8, 16)
  x.fillStyle = k.lin(0, 0, S.w, S.h, [[0, '#f59a2c'], [1, '#d9700a']]); x.fillRect(0, 0, S.w, S.h); k.noShadow()
  wrinkles(k, 0, 0, S.w, S.h, 9, 1.1)
  x.restore()
  tape(k, 230, 210, -0.12, 160)
  return S
}

function name(k, P) {
  const { x } = k
  x.save(); x.translate(P.x + P.w / 2, P.y + P.h / 2); x.rotate(0.025); x.translate(-P.w / 2, -P.h / 2)
  const ns = k.fit(k.lastName.toUpperCase(), `400 {s}px ${AF}`, P.w - 170, 130, 60)
  const nw = Math.max(x.measureText(k.lastName.toUpperCase()).width, 300)
  k.layer('name', [120, P.h - 240, nw, 190], () => {
    k.shadow('rgba(0,0,0,.6)', 16)
    if (k.firstName) k.txt(k.firstName.toUpperCase(), 124, P.h - 200, `700 38px ${BF}`, C.soft)
    x.font = `400 ${ns}px ${AF}`; x.fillStyle = C.ink; x.textAlign = 'left'; x.fillText(k.lastName.toUpperCase(), 120, P.h - 70)
  })
  x.restore()
}

export function last(k) {
  const { x } = k
  const m = k.match
  const P = print(k)
  const S = strip(k)
  name(k, P)
  // Contenido de la tira (inclinada igual que la tira).
  x.save(); x.translate(S.x + S.w / 2, S.y + S.h / 2); x.rotate(-0.018); x.translate(-S.w / 2, -S.h / 2)
  const crest = (home, Y) => (home === m.homeIsUs ? k.ourCrest(S.w / 2 - 75, Y, 150) : k.theirCrest(S.w / 2 - 75, Y, 150))
  crest(true, 70)
  k.layer('hero', [20, 300, S.w - 40, 780], () => {
    k.txt(String(m.hs), S.w / 2, 560, `400 330px ${AF}`, C.dark, 'center')
    k.track('FINAL', S.w / 2, 690, `800 34px ${BF}`, C.dark, 6, 'center')
    k.txt(String(m.as), S.w / 2, 1060, `400 330px ${AF}`, C.dark, 'center')
  })
  crest(false, 1170)
  x.restore()
  // Debajo de la foto: los datos elegidos.
  const line = k.chosen.slice(0, 3).map((s) => `${s.v} ${s.l}`).join('   ·   ')
  if (line) {
    x.save(); x.translate(P.x + 122, P.y + P.h - 14); x.rotate(0.025)
    const fs = k.fit(line, `400 {s}px ${AF}`, 580, 46); const lw = x.measureText(line).width
    k.layer('stats', [0, -fs * 0.8, lw, fs * 0.84], () => { x.font = `400 ${fs}px ${AF}`; x.fillStyle = C.or; x.textAlign = 'left'; x.fillText(line, 0, 0) })
    x.restore()
  }
  k.track([m.date, m.comp].filter(Boolean).join('  ·  ').toUpperCase(), W / 2, 1712, `700 22px ${BF}`, C.soft, 3, 'center')
  k.mark(W / 2, 1736, 120)
}

export function year(k) {
  const { x } = k
  const P = print(k)
  const S = strip(k)
  name(k, P)
  x.save(); x.translate(S.x + S.w / 2, S.y + S.h / 2); x.rotate(-0.018); x.translate(-S.w / 2, -S.h / 2)
  k.ourCrest(S.w / 2 - 70, 60, 140)
  k.layer('hero', [30, 230, S.w - 60, 172], () => {
    k.track('REWIND', S.w / 2, 270, `800 30px ${BF}`, C.dark, 6, 'center')
    k.txt(String(k.year), S.w / 2, 360, `400 96px ${AF}`, C.dark, 'center')
    x.fillStyle = C.dark; x.fillRect(S.w / 2 - 50, 392, 100, 5)
  })
  const list = k.chosen.slice(0, 3)
  if (list.length) {
    k.layer('stats', [20, 440, S.w - 40, list.length * 300 - 20], () => {
      list.forEach((s, i) => {
        const Y = 610 + i * 300
        k.fit(s.v, `400 {s}px ${AF}`, S.w - 60, 230, 80); x.fillStyle = C.dark; x.textAlign = 'center'; x.fillText(s.v, S.w / 2, Y)
        k.fit(s.l, `800 {s}px ${BF}`, S.w - 60, 30, 18); k.track(s.l, S.w / 2, Y + 52, x.font, C.dark, 4, 'center')
      })
    })
  }
  x.restore()
  const line = k.chosen.slice(3, 5).map((s) => `${s.v} ${s.l}`).join('   ·   ')
  if (line) {
    k.fit(line, `400 {s}px ${AF}`, 580, 46); x.fillStyle = C.or
    x.save(); x.translate(P.x + 122, P.y + P.h - 14); x.rotate(0.025); x.textAlign = 'left'; x.fillText(line, 0, 0); x.restore()
  }
  k.track(`TEMPORADA ${k.year}  ·  ${String(k.P.club || '').toUpperCase()}`, W / 2, 1712, `700 22px ${BF}`, C.soft, 3, 'center')
  k.mark(W / 2, 1736, 120)
}
