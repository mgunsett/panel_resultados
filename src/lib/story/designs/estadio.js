import { AF, BF, C, H, SF, W } from '../kit'

// ─── 1 · ESTADIO ─────────────────────────────────────────────────
// La foto a pantalla completa y un número gigante detrás del jugador
// (el rating del partido o el año), como las placas de los clubes
// grandes. Abajo, dos números enormes a los costados.

function base(k, big, kicker) {
  const { x } = k
  x.fillStyle = C.bg; x.fillRect(0, 0, W, H)
  const r = k.photo(0, 0, W, H)
  // Oscurecer: arriba para los textos, abajo para los números.
  x.fillStyle = 'rgba(10,9,8,.28)'; x.fillRect(0, 0, W, H)
  x.fillStyle = k.lin(0, 0, 0, 420, [[0, 'rgba(10,9,8,.75)'], [1, 'rgba(10,9,8,0)']]); x.fillRect(0, 0, W, 420)
  x.fillStyle = k.lin(0, 1080, 0, 1600, [[0, 'rgba(10,9,8,0)'], [1, 'rgba(10,9,8,.92)']]); x.fillRect(0, 1080, W, 520)
  x.fillStyle = 'rgba(10,9,8,.92)'; x.fillRect(0, 1600, W, H - 1600)
  // Número gigante, detrás del jugador.
  x.save()
  const sz = k.fit(big, `400 {s}px ${AF}`, W - 100, 760, 200)
  x.font = `400 ${sz}px ${AF}`; x.textAlign = 'center'
  x.fillStyle = k.lin(0, 1160 - sz * 0.75, 0, 1160, [[0, '#ff9a24'], [1, C.orDeep]])
  x.globalAlpha = 0.96; x.fillText(big, W / 2, 1160)
  x.restore()
  // El jugador por delante (sin recorte, el número queda encima de la foto).
  if (r && k.hasCut) {
    k.drawCut(r, () => x.rect(0, 0, W, 1250))
    x.fillStyle = k.lin(0, 1080, 0, 1250, [[0, 'rgba(10,9,8,0)'], [1, 'rgba(10,9,8,.6)']]); x.fillRect(0, 1080, W, 170)
  }
  k.grain(0.07)
  // Arriba: escudo y nombre.
  k.shadow('rgba(0,0,0,.6)', 20)
  k.ourCrest(64, 96, 120)
  x.textAlign = 'right'
  if (k.firstName) k.txt(k.firstName.toUpperCase(), W - 64, 150, `600 34px ${BF}`, C.soft, 'right')
  k.fit(k.lastName.toUpperCase(), `400 {s}px ${AF}`, 560, 76)
  x.fillStyle = C.ink; x.fillText(k.lastName.toUpperCase(), W - 64, 230)
  k.track(kicker, W - 64, 278, `800 22px ${BF}`, C.or, 5, 'right')
  k.noShadow()
  // Esquina: franjas naranjas.
  x.save(); x.translate(0, H); x.rotate(-0.62)
  ;[[0, C.or], [46, C.orDeep], [92, '#ffffff22']].forEach(([o, c]) => { x.fillStyle = c; x.fillRect(-40, -300 + o, 420, 26) })
  x.restore()
}

function pair(k, a, b) {
  const { x } = k
  k.shadow('rgba(0,0,0,.5)', 18)
  k.txt(a.v, 64, 1440, `400 230px ${AF}`, C.ink)
  k.txt(a.long.toUpperCase(), 68, 1520, `400 62px ${AF}`, C.ink)
  k.txt(b.v, W - 64, 1440, `400 230px ${AF}`, C.ink, 'right')
  k.txt(b.long.toUpperCase(), W - 64, 1520, `400 62px ${AF}`, C.ink, 'right')
  k.noShadow()
  x.fillStyle = C.or; x.fillRect(64, 1548, 90, 6); x.fillRect(W - 154, 1548, 90, 6)
}

export function last(k) {
  const m = k.match
  const hasR = k.lastStats[0]?.k === 'rating'
  base(k, hasR ? k.lastStats[0].v : `${m.hs}-${m.as}`, hasR ? 'RATING DEL PARTIDO' : 'ÚLTIMO PARTIDO')
  const rest = k.without(k.lastStats, ['rating'])
  const a = rest.find((s) => s.k === 'goles' || s.k === 'atajadas') || rest[0]
  const b = rest.find((s) => s !== a && (s.k === 'asist' && s.v !== '0')) || rest.find((s) => s !== a && s.k === 'min') || rest.find((s) => s !== a)
  if (a && b) pair(k, a, b)
  const line = `${m.home} ${m.hs}–${m.as} ${m.away}`.toUpperCase()
  k.fit(line, `400 {s}px ${AF}`, W - 160, 50); k.x.fillStyle = C.ink; k.x.textAlign = 'center'; k.x.fillText(line, W / 2, 1630)
  k.txt([m.date, m.comp].filter(Boolean).join('  ·  '), W / 2, 1672, `600 26px ${BF}`, C.mute, 'center')
  k.mark(W / 2, 1700, 130)
}

export function year(k) {
  base(k, String(k.year), 'MI TEMPORADA')
  const S = k.yearStats
  const a = S.find((s) => s.k === 'goles' || s.k === 'atajadas')
  const b = S.find((s) => s.k === 'asist') || S.find((s) => s.k === 'min')
  if (a && b) pair(k, a, b)
  const pj = S.find((s) => s.k === 'pj'); const rt = S.find((s) => s.k === 'rating')
  const line = [pj && `${pj.v} ${pj.l}`, rt && `${rt.v} DE RATING`].filter(Boolean).join('  ·  ')
  k.fit(line, `400 {s}px ${AF}`, W - 160, 50); k.x.fillStyle = C.ink; k.x.textAlign = 'center'; k.x.fillText(line, W / 2, 1630)
  k.txt(`Rewind ${k.year}`, W / 2, 1676, `400 34px ${SF}`, C.or, 'center')
  k.mark(W / 2, 1700, 130)
}

