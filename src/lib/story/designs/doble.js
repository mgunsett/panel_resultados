import { AF, BF, C, H, SF, W } from '../kit'

// ─── 2 · DOBLE ───────────────────────────────────────────────────
// Doble exposición: sobre fondo crema, el escudo del club gigante en
// naranja (sin escudo, una silueta del jugador rellena con la foto), y el jugador nítido por delante. El
// rating (o el año) calado arriba a la derecha y tres números abajo.

// La silueta del jugador rellena con la foto (en blanco y negro) y
// teñida de naranja.
function exposure(k, shape, r) {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const cx = c.getContext('2d')
  cx.drawImage(shape, r.x, r.y, r.w, r.h)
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

// El escudo del club, gigante detrás del jugador: en blanco y negro y
// teñido de naranja, para que se lea como la silueta de antes pero con
// los detalles del escudo. Asoma la parte de arriba y se desvanece
// hasta desaparecer donde empiezan los datos.
const CREST_CUT = 1280
function crestGhost(crest) {
  const size = 1100; const s = Math.min(size / crest.width, size / crest.height)
  const w = crest.width * s; const h = crest.height * s
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const cx = c.getContext('2d'); const X = W / 2 - w / 2; const Y = CREST_CUT - h * 0.72
  cx.beginPath(); cx.rect(0, 0, W, CREST_CUT); cx.clip()
  cx.filter = 'grayscale(1) contrast(1.2) brightness(1.05)'
  cx.drawImage(crest, X, Y, w, h)
  cx.filter = 'none'
  cx.globalCompositeOperation = 'source-atop'
  cx.fillStyle = C.or; cx.globalAlpha = 0.55; cx.fillRect(0, 0, W, H)
  cx.globalAlpha = 1; cx.fillStyle = 'rgba(184,90,6,.3)'; cx.fillRect(0, 0, W, H)
  // Abajo se va desvaneciendo hasta desaparecer donde empiezan los datos:
  // sin un borde marcado.
  cx.globalCompositeOperation = 'destination-out'
  const g = cx.createLinearGradient(0, CREST_CUT - 300, 0, CREST_CUT)
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(0,0,0,.65)'); g.addColorStop(1, 'rgba(0,0,0,1)')
  cx.fillStyle = g; cx.fillRect(0, CREST_CUT - 300, W, 300)
  return c
}

// Dónde va la silueta propia (de espaldas): grande, a la derecha.
function silRect(sil) {
  const h = 1400; const w = (sil.width * h) / sil.height
  return { x: 730 - w * 0.52, y: 110, w, h }
}

function base(k, big, kicker, bigLab) {
  const { x } = k
  x.fillStyle = C.cream; x.fillRect(0, 0, W, H)
  const glow = x.createRadialGradient(720, 700, 50, 720, 700, 900)
  glow.addColorStop(0, 'rgba(242,138,18,.22)'); glow.addColorStop(1, 'rgba(242,138,18,0)')
  x.fillStyle = glow; x.fillRect(0, 0, W, H)
  // Arriba a la derecha, debajo del escudo, el número; y debajo del
  // número, qué es. Los dos terminan en el margen derecho.
  const R = W - 72; const NT = 212
  const sz = k.fit(big, `400 {s}px ${AF}`, 340, 246, 120)
  const nm = x.measureText(big); const nw = nm.actualBoundingBoxRight + nm.actualBoundingBoxLeft
  const ny = NT + nm.actualBoundingBoxAscent; const ly = ny + Math.max(nm.actualBoundingBoxDescent, 0) + 36
  const lw = bigLab ? k.track(bigLab, -9999, -9999, `700 20px ${BF}`, 'transparent', 2.5) : 0
  const hw = Math.max(nw, lw); const hero = [R - hw, NT, hw, (bigLab ? ly : ny) - NT]
  k.layer('hero', hero, () => {
    x.font = `400 ${sz}px ${AF}`; x.textAlign = 'left'
    const nx = R - nm.actualBoundingBoxRight
    x.lineWidth = 4; x.strokeStyle = 'rgba(242,138,18,.75)'; x.strokeText(big, nx, ny)
  })

  const ghost = k.personRect(700, 120, 1500)
  const main = k.personRect(470, 360, 980)
  if (k.crest) {
    // Detrás va el escudo del club del jugador.
    x.save(); x.globalAlpha = 0.9; x.globalCompositeOperation = 'multiply'; x.drawImage(crestGhost(k.crest), 0, 0); x.restore()
  } else if (k.silhouette && k.img) {
    // Silueta propia del jugador (de espaldas): sólo la forma, rellena con
    // la otra foto, igual que la silueta del recorte.
    x.save(); x.globalAlpha = 0.95; x.globalCompositeOperation = 'multiply'; x.drawImage(exposure(k, k.silhouette, silRect(k.silhouette)), 0, 0); x.restore()
  } else if (ghost && k.mainCut) {
    x.save(); x.globalAlpha = 0.9; x.globalCompositeOperation = 'multiply'; x.drawImage(exposure(k, k.mainCut, ghost), 0, 0); x.restore()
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
  // El rótulo va por delante del jugador, y se mueve junto con el número.
  if (bigLab) k.layer('hero', hero, () => k.track(bigLab, R, ly, `700 20px ${BF}`, C.orDeep, 2.5, 'right'))
  k.ourCrest(W - 72 - 110, 64, 110)
}

function row(k, list) {
  const { x } = k
  const cols = list.slice(0, 3); if (!cols.length) return
  const cw = (W - 144) / cols.length
  k.layer('stats', [72, 1300, W - 144, 150], () => {
    cols.forEach((s, i) => {
      const X = 72 + cw * i
      if (i) { x.fillStyle = 'rgba(18,17,16,.2)'; x.fillRect(X - 20, 1300, 2, 150) }
      k.fit(s.v, `400 {s}px ${AF}`, cw - 40, 120, 60); x.fillStyle = C.dark; x.textAlign = 'left'; x.fillText(s.v, X, 1400)
      const lab = s.long.toUpperCase(); let fs = 22
      for (; fs > 14; fs -= 2) if (k.track(lab, -9999, -9999, `800 ${fs}px ${BF}`, 'transparent', 3) <= cw - 30) break
      k.track(lab, X + 2, 1440, `800 ${fs}px ${BF}`, C.orDeep, 3)
    })
  })
}

function nameBlock(k, line) {
  const { x } = k
  const ns = k.fit(k.lastName.toUpperCase(), `400 {s}px ${AF}`, W - 144 - 150, 150, 80)
  const nw = Math.max(x.measureText(k.lastName.toUpperCase()).width, 400)
  k.layer('name', [68, 1470, nw, 245], () => {
    if (k.firstName) k.txt(k.firstName, 72, 1530, `400 64px ${SF}`, C.orDeep)
    x.font = `400 ${ns}px ${AF}`; x.fillStyle = C.dark; x.textAlign = 'left'; x.fillText(k.lastName.toUpperCase(), 68, 1660)
    if (line) k.track(line, 72, 1704, `700 22px ${BF}`, 'rgba(18,17,16,.7)', 2)
  })
  k.mark(W - 72 - 60, 1630, 120, true)
}

export function last(k) {
  const m = k.match
  const r = k.ratingChosen
  base(k, r ? r.v : `${m.hs}-${m.as}`, 'ÚLTIMO PARTIDO', r ? 'PUNTUACIÓN DEL PARTIDO' : 'RESULTADO')
  row(k, k.without(k.chosen, ['rating']).slice(0, 3))
  nameBlock(k, [`${m.home} ${m.hs}–${m.as} ${m.away}`, m.date].filter(Boolean).join('  ·  ').toUpperCase())
}

export function year(k) {
  base(k, String(k.year), `REWIND ${k.year}`, 'MI TEMPORADA')
  const S = k.chosen
  row(k, S.slice(0, 3))
  nameBlock(k, [...S.slice(3, 5).map((s) => `${s.v} ${s.l}`), String(k.P.club || '').toUpperCase()].filter(Boolean).join('  ·  '))
}
