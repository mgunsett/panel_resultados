import { AF, BF, C, H, W } from '../kit'

// ─── TABLERO ─────────────────────────────────────────────────────
// Como las placas de estadísticas que arma LED Sports: fondo del color
// del club con la foto apagada y "STATS" gigante detrás, nombre y
// posición arriba, una grilla de recuadros semitransparentes con los
// números (3 grandes, 2 destacados y 2 chicos) y la foto del jugador
// abajo, en un recuadro del que se sale la cabeza.

const M = 60 // margen
const GAP = 24
const COL = (W - M * 2 - GAP * 2) / 3
const R1 = 250; const RH1 = 330 // fila 1
const RH2 = 300 // fila 2
const BOTTOM = 1720 // fin del recuadro de la foto

const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`
const mix = ([r, g, b], [r2, g2, b2], t) => [r + (r2 - r) * t, g + (g2 - g) * t, b + (b2 - b) * t].map(Math.round)

// Recuadro semitransparente con esquinas redondeadas.
function box(k, X, Y, w, h, tone) {
  const { x } = k
  x.save()
  x.beginPath(); x.roundRect(X, Y, w, h, 30)
  x.fillStyle = rgba(tone, 0.52); x.fill()
  x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.10)'; x.stroke()
  x.restore()
}

// Número + rótulo (y una línea chica debajo, si hay) centrados en una caja.
function stat(k, s, cx, top, w, h, size) {
  const { x } = k
  const sub = s.sub
  const vs = k.fit(s.v, `800 {s}px ${BF}`, w - 40, size, 50)
  const ls = Math.round(Math.max(22, Math.min(36, size * 0.22)))
  const block = vs * 0.74 + 16 + ls + (sub ? 12 + ls * 0.8 : 0)
  const y0 = top + (h - block) / 2 + vs * 0.74
  x.font = `800 ${vs}px ${BF}`; x.fillStyle = C.ink; x.textAlign = 'center'; x.fillText(s.v, cx, y0)
  k.fit(s.long.toUpperCase(), `600 {s}px ${BF}`, w - 30, ls, 16); x.fillStyle = 'rgba(244,243,239,.92)'; x.fillText(s.long.toUpperCase(), cx, y0 + 16 + ls)
  if (sub) { k.fit(sub, `italic 600 {s}px ${BF}`, w - 30, Math.round(ls * 0.8), 14); x.fillStyle = 'rgba(244,243,239,.75)'; x.fillText(sub, cx, y0 + 16 + ls + 12 + ls * 0.8) }
}

// Línea chica debajo del número, cuando suma algo (minutos, gol cada…).
function withSubs(k, list, year) {
  const min = year && k.S ? Number(k.S.minutos) : null
  return list.map((s) => {
    if (year && s.k === 'pj' && min) return { ...s, sub: `${Number(min).toLocaleString('es-AR')}' jugados` }
    if (year && s.k === 'goles' && Number(s.v) > 0 && min) return { ...s, sub: `1 gol cada ${Math.round(min / Number(s.v))}'` }
    return s
  })
}

function draw(k, ghost, kicker, isYear) {
  const { x } = k
  const club = k.clubRgb
  const dark = mix(club, [8, 8, 12], 0.72)
  const tone = mix(club, [10, 12, 30], 0.55)
  const light = mix(club, [255, 255, 255], 0.35)

  // Fondo, como en las placas de LED: color del club, "STATS" y el año
  // (o el resultado) en letras enormes oscuras, y detrás de la grilla
  // otra foto del jugador, grande y teñida del color del club.
  x.fillStyle = rgba(dark, 1); x.fillRect(0, 0, W, H)
  const g = x.createRadialGradient(W / 2, 640, 80, W / 2, 640, 1150)
  g.addColorStop(0, rgba(club, 0.9)); g.addColorStop(1, rgba(dark, 0.4))
  x.fillStyle = g; x.fillRect(0, 0, W, H)
  x.save(); x.globalAlpha = 0.62; x.fillStyle = rgba(mix(club, [0, 0, 0], 0.72), 1); x.textAlign = 'center'
  k.fit('STATS', `400 {s}px ${AF}`, W - 20, 560, 200); x.fillText('STATS', W / 2, 540)
  k.fit(ghost, `400 {s}px ${AF}`, W - 20, 560, 200); x.fillText(ghost, W / 2, 1150)
  x.restore()
  const bt = k.backTinted(mix(club, [255, 255, 255], 0.1))
  if (bt) {
    // La foto de fondo, en primer plano de la cabeza al pecho si es la
    // misma que la de adelante, de cuerpo entero si es otra.
    const h = k.backIsOther ? 1500 : 2300
    const rh = h / bt.box.h; const rw = rh * bt.ratio
    const X = W / 2 - (bt.box.x + bt.box.w / 2) * rw; const Y = 110 - bt.box.y * rh
    x.save(); x.globalAlpha = 0.42; x.globalCompositeOperation = 'luminosity'; x.drawImage(bt.canvas, X, Y, rw, rh); x.restore()
    x.save(); x.globalAlpha = 0.28; x.drawImage(bt.canvas, X, Y, rw, rh); x.restore()
  } else if (k.back) {
    x.save(); x.globalAlpha = 0.35; k.blurred(0, 0, W, H, 14); x.restore()
    x.save(); x.globalCompositeOperation = 'color'; x.fillStyle = rgba(club, 0.85); x.fillRect(0, 0, W, H); x.restore()
  }
  x.fillStyle = k.lin(0, 1250, 0, H, [[0, rgba(dark, 0)], [1, rgba(dark, 0.85)]]); x.fillRect(0, 1250, W, H - 1250)
  k.grain(0.07)

  // Arriba: nombre a la izquierda, posición y club a la derecha.
  k.layer('name', [M, 150, W - M * 2, 60], () => {
    const first = (k.firstName || '').toUpperCase(); const last = k.lastName.toUpperCase()
    x.textAlign = 'left'; const ns = k.fit(`${first} ${last}`, `700 {s}px ${BF}`, W / 2 - M, 40, 26)
    const fw = first ? x.measureText(`${first} `).width : 0
    if (first) { x.fillStyle = C.ink; x.fillText(`${first} `, M, 196) }
    x.font = `italic 800 ${ns}px ${BF}`; x.fillStyle = rgba(light, 1); x.fillText(last, M + fw, 196)
    const pos = (k.P.pos || '').toUpperCase(); const cl = String(k.P.club || '').toUpperCase()
    x.textAlign = 'right'; x.font = `italic 800 30px ${BF}`
    const cw = x.measureText(cl).width
    x.fillStyle = rgba(light, 1); x.fillText(cl, W - M, 196)
    if (pos) { x.font = `700 30px ${BF}`; x.fillStyle = C.ink; x.fillText(`${pos} - `, W - M - cw, 196) }
    if (kicker) { x.textAlign = 'left'; x.font = `600 24px ${BF}`; x.fillStyle = 'rgba(244,243,239,.7)'; x.fillText(kicker, M, 232) }
  })

  // Grilla de datos.
  const list = withSubs(k, k.chosen, isYear).slice(0, 7)
  const r1 = list.slice(0, 3); const pair = list.slice(3, 5); const minis = list.slice(5, 7)
  const R2 = R1 + RH1 + GAP
  const gridEnd = pair.length || minis.length ? R2 + RH2 : r1.length ? R1 + RH1 : R1
  if (list.length) {
    k.layer('stats', [M, R1, W - M * 2, gridEnd - R1], () => {
      const cw1 = r1.length ? (W - M * 2 - GAP * (r1.length - 1)) / r1.length : 0
      r1.forEach((s, i) => {
        const X = M + i * (cw1 + GAP)
        box(k, X, R1, cw1, RH1, tone)
        stat(k, s, X + cw1 / 2, R1, cw1, RH1, r1.length === 3 ? 170 : 200)
      })
      const wideW = minis.length ? COL * 2 + GAP : W - M * 2
      if (pair.length) {
        box(k, M, R2, wideW, RH2, tone)
        const hw = wideW / pair.length
        pair.forEach((s, i) => stat(k, s, M + hw * i + hw / 2, R2, hw, RH2, 130))
        if (pair.length === 2) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(M + hw - 1, R2 + 40, 2, RH2 - 80) }
      }
      if (minis.length) {
        const X = pair.length ? M + wideW + GAP : M
        const w = pair.length ? COL : W - M * 2
        box(k, X, R2, w, RH2, tone)
        const hh = RH2 / minis.length
        minis.forEach((s, i) => stat(k, s, X + w / 2, R2 + hh * i, w, hh, minis.length === 2 ? 76 : 110))
        if (minis.length === 2) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(X + 30, R2 + hh - 1, w - 60, 2) }
      }
    })
  }

  // Foto abajo, en un recuadro; con recorte, la cabeza se sale por arriba.
  const top = Math.max(gridEnd + 90, 1000)
  const F = { x: M, y: top, w: W - M * 2, h: BOTTOM - top }
  x.save(); k.shadow('rgba(0,0,0,.5)', 40, 0, 16)
  x.beginPath(); x.roundRect(F.x, F.y, F.w, F.h, 30); x.fillStyle = rgba(dark, 1); x.fill(); x.restore()
  x.save(); x.beginPath(); x.roundRect(F.x, F.y, F.w, F.h, 30); x.clip()
  // Con recorte, la cancha detrás del jugador va desenfocada (como en las
  // placas de LED) y así no compiten los compañeros ni los rivales.
  const r = k.hasCut ? k.rectOf(F.x, F.y, F.w, F.h) : k.photo(F.x, F.y, F.w, F.h)
  if (k.hasCut) { k.blurredIn(r, F.x, F.y, F.w, F.h, 12); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(F.x, F.y, F.w, F.h) }
  x.fillStyle = k.lin(0, F.y + F.h - 260, 0, F.y + F.h, [[0, 'rgba(0,0,0,0)'], [1, rgba(dark, 0.75)]]); x.fillRect(F.x, F.y + F.h - 260, F.w, 260)
  x.restore()
  // Los pies apoyados en el borde de abajo del recuadro.
  const pr = k.personRect(W / 2, F.y - 110, F.h + 130, F.w * 0.9)
  if (pr && k.mainCut) {
    // Brillo detrás y el jugador por delante del borde de arriba.
    const glow = x.createRadialGradient(W / 2, F.y + 140, 20, W / 2, F.y + 140, 420)
    glow.addColorStop(0, rgba(light, 0.55)); glow.addColorStop(1, rgba(light, 0))
    x.save(); x.beginPath(); x.roundRect(F.x, F.y, F.w, F.h, 30); x.clip(); x.fillStyle = glow; x.fillRect(F.x, F.y, F.w, F.h); x.restore()
    x.save(); x.beginPath(); x.roundRect(F.x, F.y, F.w, F.h, 30); x.clip(); k.drawMain(pr); x.restore()
    x.save(); k.shadow('rgba(0,0,0,.45)', 30, 0, 10); k.drawMain(pr, 40, () => x.rect(F.x, 0, F.w, F.y + 2)); x.restore()
  } else if (r) {
    x.save(); x.beginPath(); x.roundRect(F.x, F.y, F.w, F.h, 30); x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.12)'; x.stroke(); x.restore()
  }
  k.mark(W / 2, 1780, 150)
}

export function last(k) {
  const m = k.match
  draw(k, `${m.hs}-${m.as}`, [`${m.home} ${m.hs}–${m.as} ${m.away}`.toUpperCase(), m.date.toUpperCase()].filter(Boolean).join('  ·  '))
}

export function year(k) {
  draw(k, String(k.year), `TEMPORADA ${k.year}`, true)
}
