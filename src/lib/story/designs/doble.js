import { AF, BF, C, H, SF, W } from '../kit'

// ─── 2 · DOBLE ───────────────────────────────────────────────────
// Doble exposición: sobre fondo crema, una silueta gigante del jugador
// rellena con la foto en naranja, y el jugador nítido por delante. El
// rating (o el año) calado enorme detrás y tres números abajo.

// La silueta del jugador rellena con la foto (en blanco y negro) y
// teñida de naranja.
function exposure(k, r) {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const cx = c.getContext('2d')
  cx.drawImage(k.mainCut, r.x, r.y, r.w, r.h)
  cx.globalCompositeOperation = 'source-in'
  cx.filter = 'grayscale(1) contrast(1.7) brightness(1.1)'
  // La parte de arriba de la foto (la tribuna), bien grande.
  const sh = k.img.height * 0.45; const s = Math.max(r.w / k.img.width, r.h / sh)
  cx.drawImage(k.img, 0, 0, k.img.width, sh, r.x + (r.w - k.img.width * s) / 2, r.y, k.img.width * s, sh * s)
  cx.filter = 'none'
  cx.globalCompositeOperation = 'source-atop'
  cx.fillStyle = C.or; cx.globalAlpha = 0.45; cx.fillRect(0, 0, W, H)
  cx.globalAlpha = 1; cx.fillStyle = 'rgba(184,90,6,.25)'; cx.fillRect(0, 0, W, H)
  return c
}

// La silueta subida, grande a la derecha, en tonos naranjas.
function tinted(sil) {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const cx = c.getContext('2d')
  const h = 1400; const w = (sil.width * h) / sil.height
  const X = 730 - w * 0.52; const Y = 110
  cx.filter = 'grayscale(1) contrast(1.15)'
  cx.drawImage(sil, X, Y, w, h)
  cx.filter = 'none'
  cx.globalCompositeOperation = 'source-atop'
  cx.fillStyle = 'rgba(242,138,18,.55)'; cx.fillRect(0, 0, W, H)
  // Se desvanece hacia abajo.
  cx.globalCompositeOperation = 'destination-out'
  const g = cx.createLinearGradient(0, Y + h - 380, 0, Y + h)
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)')
  cx.fillStyle = g; cx.fillRect(0, Y + h - 380, W, 380)
  return c
}

function base(k, big, kicker, bigLab) {
  const { x } = k
  x.fillStyle = C.cream; x.fillRect(0, 0, W, H)
  const glow = x.createRadialGradient(720, 700, 50, 720, 700, 900)
  glow.addColorStop(0, 'rgba(242,138,18,.22)'); glow.addColorStop(1, 'rgba(242,138,18,0)')
  x.fillStyle = glow; x.fillRect(0, 0, W, H)
  // Número calado gigante.
  x.save()
  const sz = k.fit(big, `400 {s}px ${AF}`, W - 60, 640, 200)
  x.font = `400 ${sz}px ${AF}`; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = 'rgba(242,138,18,.75)'
  x.strokeText(big, W / 2, 820)
  x.restore()

  const ghost = k.personRect(700, 120, 1500)
  const main = k.personRect(470, 360, 980)
  if (k.silhouette) {
    // Silueta propia del jugador (de espaldas, con su nombre y número).
    x.save(); x.globalAlpha = 0.95; x.globalCompositeOperation = 'multiply'; x.drawImage(tinted(k.silhouette), 0, 0); x.restore()
  } else if (ghost && k.mainCut) {
    x.save(); x.globalAlpha = 0.9; x.globalCompositeOperation = 'multiply'; x.drawImage(exposure(k, ghost), 0, 0); x.restore()
  }
  if (main && k.mainCut) {
    x.save(); k.shadow('rgba(70,30,0,.35)', 50, 16, 24); k.drawMain(main); x.restore()
  } else {
    // Sin recorte: la foto en un arco de esquinas redondeadas.
    x.save(); k.shadow('rgba(70,30,0,.3)', 50, 0, 20)
    x.beginPath(); x.roundRect(110, 440, 600, 980, [300, 300, 24, 24]); x.fillStyle = C.or; x.fill(); x.restore()
    x.save(); x.beginPath(); x.roundRect(124, 454, 572, 952, [286, 286, 16, 16]); x.clip(); k.photo(124, 454, 572, 952)
    x.globalCompositeOperation = 'multiply'; x.fillStyle = 'rgba(242,138,18,.18)'; x.fillRect(124, 454, 572, 952); x.restore()
  }
  // Fundido crema abajo, para el nombre.
  x.fillStyle = k.lin(0, 1160, 0, 1320, [[0, 'rgba(243,236,226,0)'], [1, C.cream]]); x.fillRect(0, 1160, W, 160)
  x.fillStyle = C.cream; x.fillRect(0, 1320, W, H - 1320)
  k.grain(0.09, 'multiply')
  // Arriba.
  k.track(kicker, 72, 126, `800 24px ${BF}`, C.dark, 6)
  x.fillStyle = C.or; x.fillRect(72, 146, 60, 6)
  if (bigLab) k.track(`${big}  ${bigLab}`, 72, 196, `700 20px ${BF}`, C.orDeep, 4)
  k.ourCrest(W - 72 - 110, 64, 110)
}

function row(k, list) {
  const { x } = k
  const cols = list.slice(0, 3); const cw = (W - 144) / cols.length
  cols.forEach((s, i) => {
    const X = 72 + cw * i
    if (i) { x.fillStyle = 'rgba(18,17,16,.2)'; x.fillRect(X - 20, 1300, 2, 150) }
    k.fit(s.v, `400 {s}px ${AF}`, cw - 40, 120, 60); x.fillStyle = C.dark; x.textAlign = 'left'; x.fillText(s.v, X, 1400)
    k.track(s.long.toUpperCase(), X + 2, 1440, `800 22px ${BF}`, C.orDeep, 3)
  })
}

function nameBlock(k, line) {
  const { x } = k
  if (k.firstName) k.txt(k.firstName, 72, 1530, `400 64px ${SF}`, C.orDeep)
  k.fit(k.lastName.toUpperCase(), `400 {s}px ${AF}`, W - 144, 150, 80)
  x.fillStyle = C.dark; x.textAlign = 'left'; x.fillText(k.lastName.toUpperCase(), 68, 1660)
  k.track(line, 72, 1704, `700 22px ${BF}`, 'rgba(18,17,16,.7)', 2)
  k.mark(W - 72 - 60, 1630, 120, true)
}

export function last(k) {
  const m = k.match
  const hasR = k.lastStats[0]?.k === 'rating'
  base(k, hasR ? k.lastStats[0].v : `${m.hs}-${m.as}`, 'ÚLTIMO PARTIDO', hasR ? 'RATING DEL PARTIDO' : 'RESULTADO')
  const rest = k.without(k.lastStats, ['rating'])
  const a = rest.find((s) => s.k === 'goles' || s.k === 'atajadas') || rest[0]
  const b = rest.find((s) => s !== a && s.k === 'asist' && s.v !== '0') || rest.find((s) => s !== a && s.k === 'min')
  const c = rest.find((s) => s !== a && s !== b && s.k === 'pases') || rest.find((s) => s !== a && s !== b)
  row(k, [a, b, c].filter(Boolean))
  nameBlock(k, [`${m.home} ${m.hs}–${m.as} ${m.away}`, m.date].filter(Boolean).join('  ·  ').toUpperCase())
}

export function year(k) {
  base(k, String(k.year), `REWIND ${k.year}`, 'MI TEMPORADA')
  const S = k.yearStats
  row(k, k.pick(S, ['pj', 'goles', 'asist']).length === 3 ? k.pick(S, ['pj', 'goles', 'asist']) : S.slice(0, 3))
  const rt = S.find((s) => s.k === 'rating'); const mn = S.find((s) => s.k === 'min')
  nameBlock(k, [mn && `${mn.v} MINUTOS`, rt && `${rt.v} DE RATING`, String(k.P.club || '').toUpperCase()].filter(Boolean).join('  ·  '))
}
