import { AF, BF, C, H, W, rng } from '../kit'

// ─── 6 · BANDAS ──────────────────────────────────────────────────
// Fondo gris claro con textura, el jugador de cuerpo entero a la
// izquierda y tres bandas naranjas a la derecha, cada una con un
// número blanco gigante que se sale de la banda.

const BG = '#e8e6e2'
const ROWS = [600, 930, 1260]
const BX = 380; const BW = W - 60 - BX; const BH = 170

function texture(k) {
  const { x } = k
  x.fillStyle = BG; x.fillRect(0, 0, W, H)
  // Trama de puntos y líneas finas, como papel impreso.
  const r = rng(13)
  x.save(); x.strokeStyle = 'rgba(0,0,0,.045)'; x.lineWidth = 2
  for (let i = 0; i < 26; i++) { const y0 = r() * H; x.beginPath(); x.moveTo(0, y0); x.lineTo(W, y0 + (r() - 0.5) * 500); x.stroke() }
  x.restore()
  x.fillStyle = 'rgba(0,0,0,.05)'
  for (let y = 0; y < H; y += 14) for (let xx = (y / 14) % 2 ? 7 : 0; xx < W; xx += 14) x.fillRect(xx, y, 2, 2)
  k.grain(0.12, 'multiply')
}

function base(k, kicker) {
  const { x } = k
  texture(k)
  // Arriba: escudo en una caja naranja.
  x.fillStyle = C.or; x.fillRect(W / 2 - 80, 0, 160, 150)
  k.ourCrest(W / 2 - 50, 28, 100)
  // Nombre en una banda y la bajada.
  const nm = k.P.nombre.toUpperCase()
  x.font = `800 40px ${BF}`
  const tw = Math.min(W - 200, k.track(nm, -9999, -9999, `800 40px ${BF}`, 'transparent', 8))
  x.fillStyle = C.orDeep; x.fillRect(W / 2 - tw / 2 - 30, 250, tw + 60, 66)
  k.track(nm, W / 2, 298, `800 40px ${BF}`, C.cream, 8, 'center')
  k.track(kicker, W / 2, 360, `800 22px ${BF}`, C.dark, 6, 'center')
}

function rows(k, list, small) {
  const { x } = k
  // Bandas (detrás del jugador).
  list.forEach((s, i) => {
    const y = ROWS[i]
    x.fillStyle = k.lin(BX, 0, BX + BW, 0, [[0, C.orDeep], [0.35, C.or], [1, C.or]]); x.fillRect(BX, y, BW, BH)
  })
  // Jugador de cuerpo entero.
  const pr = k.personRect(270, 430, 1330, 620)
  if (pr) {
    x.save(); k.shadow('rgba(0,0,0,.3)', 40, 10, 20); k.drawMain(pr); x.restore()
  } else {
    x.save(); k.shadow('rgba(0,0,0,.3)', 40, 0, 16); x.fillStyle = '#fff'; x.fillRect(50, 440, 400, 1210); x.restore()
    k.photo(62, 452, 376, 1186)
  }
  // Números y rótulos.
  list.forEach((s, i) => {
    const y = ROWS[i]
    const nx = BX + 150
    const sz = k.fit(s.v, `400 {s}px ${AF}`, 270, 300, 120)
    x.save(); x.font = `400 ${sz}px ${AF}`; x.textAlign = 'center'
    k.shadow('rgba(0,0,0,.35)', 24, 6, 10); x.fillStyle = '#ffffff'; x.fillText(s.v, nx, y + BH + 10)
    x.restore()
    const lx = BX + BW - 30
    k.track(small, lx, y + 60, `800 26px ${BF}`, 'rgba(243,236,226,.9)', 8, 'right')
    k.fit(s.long.toUpperCase(), `400 {s}px ${AF}`, BW - 330, 84, 40); x.fillStyle = '#ffffff'; x.textAlign = 'right'; x.fillText(s.long.toUpperCase(), lx, y + 148)
  })
}

export function last(k) {
  const m = k.match
  base(k, `ÚLTIMO PARTIDO  ·  ${m.date.toUpperCase()}`)
  const hasR = k.lastStats[0]?.k === 'rating'
  const rest = k.without(k.lastStats, ['rating'])
  const a = rest.find((s) => s.k === 'goles' || s.k === 'atajadas') || rest[0]
  const b = rest.find((s) => s !== a && s.k === 'asist' && s.v !== '0') || rest.find((s) => s !== a && s.k === 'min')
  const c = rest.find((s) => s !== a && s !== b)
  rows(k, [hasR && k.lastStats[0], a, b, !hasR && c].filter(Boolean).slice(0, 3), 'EN EL PARTIDO')
  k.track(`${m.home} ${m.hs}–${m.as} ${m.away}`.toUpperCase(), BX + BW / 2 + 40, 1520, `400 44px ${AF}`, C.dark, 2, 'center')
  if (m.comp) k.track(m.comp.toUpperCase(), BX + BW / 2 + 40, 1562, `700 20px ${BF}`, 'rgba(18,17,16,.6)', 4, 'center')
  k.mark(BX + BW / 2 + 40, 1600, 130, true)
}

export function year(k) {
  base(k, `REWIND ${k.year}  ·  TODAS LAS COMPETICIONES`)
  const S = k.yearStats
  const list = k.pick(S, ['pj', 'goles', 'asist'])
  rows(k, list.length === 3 ? list : S.slice(0, 3), `EN ${k.year}`)
  const rt = S.find((s) => s.k === 'rating'); const mn = S.find((s) => s.k === 'min')
  k.track([mn && `${mn.v} MINUTOS`, rt && `${rt.v} RATING`].filter(Boolean).join('  ·  '), BX + BW / 2 + 40, 1520, `400 44px ${AF}`, C.dark, 2, 'center')
  k.track(String(k.P.club || '').toUpperCase(), BX + BW / 2 + 40, 1562, `700 20px ${BF}`, 'rgba(18,17,16,.6)', 4, 'center')
  k.mark(BX + BW / 2 + 40, 1600, 130, true)
}
