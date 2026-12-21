import { AF, BF, C, H, SF, W } from '../kit'

// ─── 1 · ESTADIO ─────────────────────────────────────────────────
// La foto a pantalla completa y un número gigante detrás del jugador
// (el rating del partido o el año), como las placas de los clubes
// grandes. Abajo, dos números enormes a los costados.

function base(k, big, kicker) {
  const { x } = k
  x.fillStyle = C.bg; x.fillRect(0, 0, W, H)
  // Con recorte: la cancha desenfocada de fondo y el jugador más chico,
  // apoyado sobre los datos, para que el número de atrás se lea entero.
  const cut = k.hasCut
  const r = cut ? k.rectOf(0, 0, W, H) : k.photo(0, 0, W, H)
  if (cut) { k.blurred(0, 0, W, H, 40); x.fillStyle = 'rgba(10,9,8,.35)'; x.fillRect(0, 0, W, H) }
  const by = cut ? 1020 : 1160
  // Oscurecer: arriba para los textos, abajo para los números.
  x.fillStyle = 'rgba(10,9,8,.28)'; x.fillRect(0, 0, W, H)
  x.fillStyle = k.lin(0, 0, 0, 420, [[0, 'rgba(10,9,8,.75)'], [1, 'rgba(10,9,8,0)']]); x.fillRect(0, 0, W, 420)
  x.fillStyle = k.lin(0, 1080, 0, 1600, [[0, 'rgba(10,9,8,0)'], [1, 'rgba(10,9,8,.92)']]); x.fillRect(0, 1080, W, 520)
  x.fillStyle = 'rgba(10,9,8,.92)'; x.fillRect(0, 1600, W, H - 1600)
  // Número gigante, detrás del jugador.
  const sz = k.fit(big, `400 {s}px ${AF}`, W - 100, 760, 200); const bw = x.measureText(big).width
  k.layer('hero', [W / 2 - bw / 2, by - sz * 0.76, bw, sz * 0.78], () => {
    x.font = `400 ${sz}px ${AF}`; x.textAlign = 'center'
    x.fillStyle = k.lin(0, by - sz * 0.75, 0, by, [[0, '#ff9a24'], [1, C.orDeep]])
    x.globalAlpha = 0.96; x.fillText(big, W / 2, by)
  })
  // El jugador por delante (sin recorte, el número queda encima de la foto).
  if (cut) {
    const pr = k.personRect(W / 2, 760, 860, 600)
    x.save(); k.shadow('rgba(0,0,0,.5)', 40, 0, 14); k.drawMain(pr); x.restore()
    x.fillStyle = k.lin(0, 1380, 0, 1620, [[0, 'rgba(10,9,8,0)'], [1, 'rgba(10,9,8,.92)']]); x.fillRect(0, 1380, W, 240)
  }
  k.grain(0.07)
  // Arriba: escudo y nombre.
  k.shadow('rgba(0,0,0,.6)', 20)
  k.ourCrest(64, 96, 120)
  k.noShadow()
  const ns = k.fit(k.lastName.toUpperCase(), `400 {s}px ${AF}`, 560, 76)
  const nw = Math.max(x.measureText(k.lastName.toUpperCase()).width, 300)
  k.layer('name', [W - 64 - nw, 112, nw, 176], () => {
    k.shadow('rgba(0,0,0,.6)', 20)
    if (k.firstName) k.txt(k.firstName.toUpperCase(), W - 64, 150, `600 34px ${BF}`, C.soft, 'right')
    x.font = `400 ${ns}px ${AF}`
    x.fillStyle = C.ink; x.textAlign = 'right'; x.fillText(k.lastName.toUpperCase(), W - 64, 230)
    k.track(kicker, W - 64, 278, `800 22px ${BF}`, C.or, 5, 'right')
  })
  // Esquina: franjas naranjas.
  x.save(); x.translate(0, H); x.rotate(-0.62)
  ;[[0, C.or], [46, C.orDeep], [92, '#ffffff22']].forEach(([o, c]) => { x.fillStyle = c; x.fillRect(-40, -300 + o, 420, 26) })
  x.restore()
}

// Datos abajo: dos números enormes a los costados (y, en el rewind, una
// línea con los dos siguientes).
function pair(k, list, extra) {
  const { x } = k
  const [a, b] = list
  if (!a && !extra) return
  k.layer('stats', [64, 1262, W - 128, extra ? 384 : 296], () => {
    k.shadow('rgba(0,0,0,.5)', 18)
    if (a) {
      k.fit(a.v, `400 {s}px ${AF}`, b ? 440 : W - 128, 230, 100); x.fillStyle = C.ink; x.textAlign = 'left'; x.fillText(a.v, 64, 1440)
      k.fit(a.long.toUpperCase(), `400 {s}px ${AF}`, b ? 440 : W - 128, 62, 30); x.fillText(a.long.toUpperCase(), 68, 1520)
    }
    if (b) {
      k.fit(b.v, `400 {s}px ${AF}`, 440, 230, 100); x.fillStyle = C.ink; x.textAlign = 'right'; x.fillText(b.v, W - 64, 1440)
      k.fit(b.long.toUpperCase(), `400 {s}px ${AF}`, 440, 62, 30); x.fillText(b.long.toUpperCase(), W - 64, 1520)
    }
    k.noShadow()
    x.fillStyle = C.or
    if (a) x.fillRect(64, 1548, 90, 6)
    if (b) x.fillRect(W - 154, 1548, 90, 6)
    if (extra) { k.fit(extra, `400 {s}px ${AF}`, W - 160, 50); x.fillStyle = C.ink; x.textAlign = 'center'; x.fillText(extra, W / 2, 1630) }
  })
}

export function last(k) {
  const m = k.match
  const r = k.ratingChosen
  base(k, r ? r.v : `${m.hs}-${m.as}`, r ? 'PUNTUACIÓN DEL PARTIDO' : 'ÚLTIMO PARTIDO')
  pair(k, k.without(k.chosen, ['rating']).slice(0, 2))
  const line = `${m.home} ${m.hs}–${m.as} ${m.away}`.toUpperCase()
  k.fit(line, `400 {s}px ${AF}`, W - 160, 50); k.x.fillStyle = C.ink; k.x.textAlign = 'center'; k.x.fillText(line, W / 2, 1630)
  k.txt([m.date, m.comp].filter(Boolean).join('  ·  '), W / 2, 1672, `600 26px ${BF}`, C.mute, 'center')
  k.mark(W / 2, 1700, 130)
}

export function year(k) {
  base(k, String(k.year), 'MI TEMPORADA')
  const S = k.chosen
  const line = S.slice(2, 4).map((s) => `${s.v} ${s.l}`).join('  ·  ')
  pair(k, S.slice(0, 2), line)
  k.txt(`Rewind ${k.year}`, W / 2, 1676, `400 34px ${SF}`, C.or, 'center')
  k.mark(W / 2, 1700, 130)
}
