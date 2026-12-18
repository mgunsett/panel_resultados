import { AF, BF, C, H, MF, W, rng } from '../kit'

// ─── 5 · COLLAGE ─────────────────────────────────────────────────
// Fondo negro con textura, la foto en un recorte rectangular, tres
// números enormes apilados que se pisan con la foto, un círculo y
// flechas hechos a mano en naranja y el nombre en vertical.

function scratches(k) {
  const { x } = k
  const r = rng(17)
  x.save(); x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 1.5
  for (let i = 0; i < 70; i++) { const x0 = r() * W; const y0 = r() * H; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + (r() - 0.5) * 300, y0 + (r() - 0.5) * 40); x.stroke() }
  x.restore()
}

// Trazo de marcador: varias pasadas con temblor.
function scribble(k, path, seed, width = 7) {
  const { x } = k
  const r = rng(seed)
  x.save(); x.strokeStyle = C.or; x.lineCap = 'round'; x.lineJoin = 'round'
  for (let pass = 0; pass < 2; pass++) {
    x.lineWidth = width - pass * 2; x.globalAlpha = pass ? 0.7 : 0.95
    x.beginPath()
    path.forEach(([px, py], i) => { const jx = px + (r() - 0.5) * 6; const jy = py + (r() - 0.5) * 6; if (i) x.lineTo(jx, jy); else x.moveTo(jx, jy) })
    x.stroke()
  }
  x.restore()
}
function ellipse(cx, cy, rx, ry, turns = 1.15, tilt = -0.12) {
  const pts = []
  for (let t = 0; t <= Math.PI * 2 * turns; t += 0.08) {
    const g = 1 + 0.04 * Math.sin(t * 3)
    const px = Math.cos(t) * rx * g; const py = Math.sin(t) * ry * g
    pts.push([cx + px * Math.cos(tilt) - py * Math.sin(tilt), cy + px * Math.sin(tilt) + py * Math.cos(tilt)])
  }
  return pts
}
function arrow(k, from, to, bend, seed) {
  const pts = []
  for (let t = 0; t <= 1.001; t += 0.05) {
    const mx = (from[0] + to[0]) / 2 + bend[0]; const my = (from[1] + to[1]) / 2 + bend[1]
    pts.push([(1 - t) ** 2 * from[0] + 2 * (1 - t) * t * mx + t * t * to[0], (1 - t) ** 2 * from[1] + 2 * (1 - t) * t * my + t * t * to[1]])
  }
  scribble(k, pts, seed, 6)
  const [ax, ay] = pts[pts.length - 3]; const ang = Math.atan2(to[1] - ay, to[0] - ax)
  scribble(k, [[to[0] - Math.cos(ang - 0.5) * 50, to[1] - Math.sin(ang - 0.5) * 50], to, [to[0] - Math.cos(ang + 0.5) * 50, to[1] - Math.sin(ang + 0.5) * 50]], seed + 1, 6)
}

function stat(k, s, X, Y, align, size = 250) {
  const { x } = k
  k.fit(s.v, `400 {s}px ${AF}`, 520, size, 100)
  const w = x.measureText(s.v).width
  k.shadow('rgba(0,0,0,.5)', 24); x.fillStyle = C.ink; x.textAlign = align; x.fillText(s.v, X, Y); k.noShadow()
  // Rótulo en caja negra pegado al número.
  x.font = `400 44px ${AF}`
  const lw = x.measureText(s.l).width + 28
  const lx = align === 'left' ? X + w - lw : X - lw
  x.fillStyle = '#0b0a09'; x.fillRect(lx, Y + 6, lw, 60)
  k.txt(s.l, lx + 14, Y + 54, `400 44px ${AF}`, C.ink)
  k.grain(0.25, 'overlay', [align === 'left' ? X : X - w, Y - size * 0.75, w, size * 0.78])
  return { w, lx, lw }
}

function base(k, side) {
  const { x } = k
  x.fillStyle = '#151311'; x.fillRect(0, 0, W, H)
  const g = x.createRadialGradient(300, 900, 60, 300, 900, 800)
  g.addColorStop(0, 'rgba(180,70,10,.35)'); g.addColorStop(1, 'rgba(180,70,10,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H)
  k.grain(0.16, 'overlay'); k.grain(0.06, 'screen'); scratches(k)
  // Texto fantasma arriba a la derecha.
  x.save(); x.globalAlpha = 0.07; k.txt(side, W + 20, 330, `400 200px ${AF}`, C.ink, 'right'); x.restore()
  // Foto en un recorte.
  const F = { x: 250, y: 430, w: 560, h: 1000 }
  x.save(); k.shadow('rgba(0,0,0,.6)', 40); x.fillStyle = '#000'; x.fillRect(F.x, F.y, F.w, F.h); x.restore()
  // Nombre vertical, grande, detrás del jugador.
  x.save(); x.translate(1010, 850); x.rotate(-Math.PI / 2)
  const ln = k.lastName.toUpperCase()
  const ns = k.fit(ln, `400 {s}px ${AF}`, 820, 190, 90); const nw = x.measureText(ln).width
  k.layer('name', [-nw / 2, -ns * 0.76, nw, ns * 0.76 + (k.firstName ? 64 : 10)], () => {
    k.shadow('rgba(0,0,0,.5)', 24)
    x.font = `400 ${ns}px ${AF}`; x.textAlign = 'center'; x.fillStyle = C.ink; x.fillText(ln, 0, 0)
    k.noShadow()
    if (k.firstName) k.track(k.firstName.toUpperCase(), 0, 52, `400 40px ${AF}`, C.or, 10, 'center')
  })
  x.restore()
  const r = k.photo(F.x, F.y, F.w, F.h)
  const pr = k.personRect(F.x + F.w / 2 + 10, 300, 1180)
  if (pr) {
    // Con recorte: la foto del recuadro queda como fondo naranja y el
    // jugador, grande, sale del recuadro por todos lados.
    x.save(); x.globalCompositeOperation = 'multiply'; x.fillStyle = '#e0700c'; x.fillRect(F.x, F.y, F.w, F.h); x.restore()
    x.fillStyle = 'rgba(15,14,13,.35)'; x.fillRect(F.x, F.y, F.w, F.h)
    k.grain(0.2, 'overlay', [F.x, F.y, F.w, F.h])
    x.save(); k.shadow('rgba(0,0,0,.65)', 50, 18, 24); k.drawMain(pr); x.restore()
  } else {
    x.fillStyle = k.lin(F.x, 0, F.x + F.w, 0, [[0, 'rgba(200,70,10,.45)'], [0.5, 'rgba(200,70,10,0)']]); x.fillRect(F.x, F.y, F.w, F.h)
    k.grain(0.12, 'overlay', [F.x, F.y, F.w, F.h])
  }
  // Escudo arriba a la izquierda.
  k.ourCrest(64, 96, 110)
  return F
}

// Palabra escrita a mano, inclinada. Devuelve dónde termina, para que
// la flecha salga de ahí.
function handTag(k, tag, X, Y) {
  const { x } = k
  const ang = -0.2
  x.save(); x.translate(X, Y); x.rotate(ang); k.txt(tag, 0, 0, `400 64px ${MF}`, C.or)
  const tw = x.measureText(tag).width; x.restore()
  // Punta derecha de la palabra, a media altura de las letras.
  const mx = tw + 18; const my = -24
  return [X + mx * Math.cos(ang) - my * Math.sin(ang), Y + mx * Math.sin(ang) + my * Math.cos(ang)]
}

function trio(k, [a, b, c], tag) {
  const { x } = k
  if (!a) { handTag(k, tag, 90, 1660); return }
  k.layer('stats', [64, 160, W - 128, 1520], () => {
    const A = stat(k, a, 64, 440, 'left')
    if (b) {
      stat(k, b, 64, 1000, 'left', 290)
      // Círculo a mano sobre el número del medio y flechas.
      x.font = `400 290px ${AF}`
      const bw = Math.min(520, x.measureText(b.v).width)
      scribble(k, ellipse(64 + bw / 2 + 10, 900, bw / 2 + 70, 150), 4)
    }
    arrow(k, [A.w + 260, 170], [A.w + 90, 330], [40, -40], 8)
    // La frase a mano y, si hay tercer número, la flecha sale de ella.
    const end = handTag(k, tag, 90, 1660)
    if (c) {
      const Cc = stat(k, c, W - 64, 1520, 'right')
      arrow(k, end, [W - 64 - Cc.w - 30, 1440], [0, 40], 12)
    }
  })
}

export function last(k) {
  const m = k.match
  base(k, String(m.res || 'FINAL'))
  trio(k, k.chosen.slice(0, 3), m.res === 'VICTORIA' ? '¡Vamos!' : 'Seguimos')
  k.track(`${m.home} ${m.hs}–${m.as} ${m.away}`.toUpperCase(), W - 64, 1650, `400 40px ${AF}`, C.ink, 2, 'right')
  k.track(m.date.toUpperCase(), W - 64, 1690, `700 22px ${BF}`, C.mute, 3, 'right')
  k.mark(W - 64 - 65, 1712, 130)
}

export function year(k) {
  base(k, String(k.year))
  trio(k, k.chosen.slice(0, 3), `Mi ${k.year}`)
  k.track(`TEMPORADA ${k.year}`, W - 64, 1650, `400 40px ${AF}`, C.ink, 2, 'right')
  k.track(String(k.P.club || '').toUpperCase(), W - 64, 1690, `700 22px ${BF}`, C.mute, 3, 'right')
  k.mark(W - 64 - 65, 1712, 130)
}
