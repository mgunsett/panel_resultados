import { AF, BF, C, H, W, rng } from '../kit'

// ─── 2 · PÓSTER ──────────────────────────────────────────────────
// Campo naranja con retícula fina, una franja clara detrás del
// jugador, el apellido enorme atravesado por el jugador y una banda
// con tres números. Rótulos chicos de "ficha técnica" alrededor.

const BAND = 'rgba(243,236,226,.9)'

function base(k, side) {
  const { x } = k
  // Fondo: naranja profundo con luz arriba a la derecha.
  x.fillStyle = k.lin(0, 0, W, H, [[0, '#e07a0c'], [0.55, '#b4520a'], [1, '#6e2e04']]); x.fillRect(0, 0, W, H)
  const glow = x.createRadialGradient(780, 520, 40, 780, 520, 900)
  glow.addColorStop(0, 'rgba(255,200,120,.45)'); glow.addColorStop(1, 'rgba(255,200,120,0)')
  x.fillStyle = glow; x.fillRect(0, 0, W, H)
  // Retícula en perspectiva.
  x.save(); x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 2
  for (let i = -12; i <= 24; i++) { x.beginPath(); x.moveTo(540 + i * 140, 1920); x.lineTo(540 + (i - 6) * 40, 900); x.stroke() }
  for (let j = 0; j < 12; j++) { const y = 1000 + j * j * 8; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke() }
  x.restore()
  // Franja clara vertical detrás del jugador.
  x.fillStyle = k.lin(0, 0, 0, 1300, [[0, 'rgba(243,236,226,.55)'], [1, 'rgba(243,236,226,0)']]); x.fillRect(330, 0, 170, 1300)
  // Bloques chicos en la esquina.
  const r = rng(3)
  for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(243,236,226,${0.06 + r() * 0.12})`; x.fillRect(40 + (i % 3) * 62, 60 + Math.floor(i / 3) * 62, 50, 50) }
  // Rótulos técnicos.
  const lab = (t, X, Y, al = 'left', c = 'rgba(243,236,226,.85)') => k.track(t, X, Y, `700 22px ${BF}`, c, 2, al)
  lab(`< ${k.firstName.toUpperCase() || k.lastName.toUpperCase()} >`, 230, 230)
  lab(`< ${String(k.P.club || '').toUpperCase()} >`, W - 60, 420, 'right')
  lab(side[0], 690, 96); lab(side[1], 690, 124)
  // Caja clara con el escudo.
  x.fillStyle = BAND; x.fillRect(880, 170, 140, 210)
  k.ourCrest(895, 205, 110)
}

// Jugador + apellido. Con recorte, el jugador pasa por delante de las
// letras; sin recorte, la foto va en un recuadro detrás.
function hero(k) {
  const { x } = k
  const ln = k.lastName.toUpperCase()
  const pr = k.personRect(560, 260, 1080)
  if (!pr) {
    x.save(); k.shadow('rgba(0,0,0,.35)', 40, 0, 20); x.fillStyle = BAND; x.fillRect(300, 440, 560, 760); x.restore()
    k.photo(316, 456, 528, 728)
  } else {
    // El jugador, con su sombra sobre el fondo.
    x.save(); k.shadow('rgba(60,20,0,.5)', 50, 20, 30); k.drawMain(pr); x.restore()
  }
  const sz = k.fit(ln, `400 {s}px ${AF}`, W - 80, 330, 120)
  if (k.firstName) k.txt(k.firstName.toUpperCase(), 60, 1310 - sz * 0.86 - 18, `400 64px ${AF}`, '#ffd7a8')
  k.txt(ln, W / 2, 1310, `400 ${sz}px ${AF}`, C.ink, 'center')
  if (pr) {
    // Entrelazado: la mitad de arriba de las letras tapa al jugador y en
    // la de abajo el jugador pasa por delante.
    k.drawMain(pr, 40, () => x.rect(0, 1310 - sz * 0.4, W, 900))
  }
}

function band(k, stats, note) {
  const { x } = k
  const y = 1380; const h = 210
  x.save(); x.beginPath(); x.moveTo(0, y); x.lineTo(880, y); x.lineTo(820, y + h); x.lineTo(0, y + h); x.closePath()
  x.fillStyle = k.lin(0, 0, 880, 0, [[0, 'rgba(243,236,226,.35)'], [0.3, BAND], [1, BAND]]); x.fill(); x.restore()
  const cw = 760 / stats.length
  stats.forEach((s, i) => {
    const cx = 60 + cw * i
    k.fit(s.v, `400 {s}px ${AF}`, cw - 20, 132, 60); x.fillStyle = '#5a2503'; x.textAlign = 'left'; x.fillText(s.v, cx, y + 140)
    k.txt(s.long, cx + 4, y + 182, `600 30px ${BF}`, '#7a3a08')
  })
  if (note) k.track(note, W - 56, y - 26, `700 20px ${BF}`, 'rgba(243,236,226,.85)', 1, 'right')
  // Esquina con filete.
  x.strokeStyle = 'rgba(243,236,226,.8)'; x.lineWidth = 3
  x.beginPath(); x.moveTo(W - 120, 1130); x.lineTo(W - 56, 1130); x.lineTo(W - 56, 1190); x.stroke()
}

function bottom(k, label) {
  k.track(`< ${k.lastName.toUpperCase()} >`, 60, 1660, `700 22px ${BF}`, 'rgba(243,236,226,.85)', 2)
  if (label) k.track(label, 60, 1692, `700 20px ${BF}`, 'rgba(243,236,226,.6)', 2)
  k.mark(W - 140, 1640, 150)
}

export function last(k) {
  const m = k.match
  base(k, ['ÚLTIMO', 'PARTIDO'])
  // Título lateral.
  k.txt('Último', 60, 390, `700 64px ${BF}`, C.ink)
  k.txt('partido', 60, 454, `700 64px ${BF}`, C.ink)
  k.track(m.date.toUpperCase(), 62, 500, `700 22px ${BF}`, 'rgba(243,236,226,.85)', 2)
  hero(k)
  band(k, k.lastStats.slice(0, 3), `${m.home} ${m.hs}–${m.as} ${m.away}`.toUpperCase())
  bottom(k, m.comp.toUpperCase())
}

export function year(k) {
  base(k, ['TEMPORADA', String(k.year)])
  k.txt('Rewind', 60, 390, `700 64px ${BF}`, C.ink)
  k.txt(String(k.year), 60, 454, `700 64px ${BF}`, C.ink)
  k.track('TODAS LAS COMPETICIONES', 62, 500, `700 20px ${BF}`, 'rgba(243,236,226,.85)', 2)
  hero(k)
  band(k, k.pick(k.yearStats, ['pj', 'goles', 'asist']).length === 3 ? k.pick(k.yearStats, ['pj', 'goles', 'asist']) : k.yearStats.slice(0, 3), `${k.year} · ${String(k.P.club || '').toUpperCase()}`)
  bottom(k, k.P.pos ? k.P.pos.toUpperCase() : '')
}
