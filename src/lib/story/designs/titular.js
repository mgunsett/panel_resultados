import { AF, BF, C, H, W } from '../kit'

// ─── 7 · TITULAR ─────────────────────────────────────────────────
// Portada de diario deportivo: fondo blanco, el nombre enorme en
// naranja e inclinado, una bajada en una barra gris, el jugador en el
// centro y cuatro números gigantes a los costados que él tapa.

const PAPER = '#f6f4f0'
const INK = '#1c1a18'

function slanted(k, t, X, Y, max, size, fill) {
  const { x } = k
  x.save(); x.translate(X, Y); x.transform(1, 0, -0.2, 1, 0, 0)
  const sz = k.fit(t, `400 {s}px ${AF}`, max, size, 80)
  x.font = `400 ${sz}px ${AF}`; x.textAlign = 'center'; x.fillStyle = fill; x.fillText(t, 0, 0)
  x.restore()
  return sz
}

function base(k, sub) {
  const { x } = k
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H)
  k.grain(0.07, 'multiply')
  x.fillStyle = C.or; x.fillRect(W - 22, 0, 22, H)
  k.ourCrest(W / 2 - 45, 48, 90)
  const fill = k.lin(0, 180, 0, 520, [[0, '#ff9a24'], [1, C.orDeep]])
  if (k.firstName) slanted(k, k.firstName.toUpperCase(), W / 2, 330, W - 140, 190, fill)
  slanted(k, k.lastName.toUpperCase(), W / 2, k.firstName ? 520 : 420, W - 120, 210, fill)
  // Bajada.
  x.fillStyle = 'rgba(28,26,24,.08)'; x.fillRect(60, 556, W - 120, 56)
  k.fit(sub, `800 {s}px ${BF}`, W - 160, 26, 16); x.fillStyle = C.orDeep; x.textAlign = 'center'; x.fillText(sub, W / 2, 594)
}

const label = (k, top, bottom, X, Y, align) => {
  k.txt(top, X, Y, `600 30px ${BF}`, INK, align)
  k.txt(bottom, X, Y + 34, `800 30px ${BF}`, INK, align)
}

function grid(k, a, b, c, d, ctx) {
  const { x } = k
  const big = (s, X, Y, color, align) => { k.fit(s.v, `400 {s}px ${AF}`, 330, 260, 100); x.fillStyle = color; x.textAlign = align; x.fillText(s.v, X, Y) }
  // Números detrás del jugador.
  if (a) big(a, 54, 1010, INK, 'left')
  if (b) big(b, W - 64, 1010, INK, 'right')
  if (c) big(c, 54, 1330, C.or, 'left')
  if (d) big(d, W - 64, 1330, C.or, 'right')
  const pr = k.personRect(540, 650, 1150, 520)
  if (pr) {
    x.save(); k.shadow('rgba(0,0,0,.25)', 40, 0, 16); k.drawMain(pr); x.restore()
  } else {
    x.save(); x.beginPath(); x.roundRect(330, 650, 420, 820, 20); x.clip(); k.photo(330, 650, 420, 820); x.restore()
  }
  x.fillStyle = k.lin(0, 1340, 0, 1450, [[0, 'rgba(246,244,240,0)'], [1, PAPER]]); x.fillRect(0, 1340, W - 22, 110)
  x.fillStyle = PAPER; x.fillRect(0, 1450, W - 22, H - 1450)
  // Rótulos afuera.
  if (a) label(k, ctx, a.long.toUpperCase(), 60, 1050, 'left')
  if (b) label(k, ctx, b.long.toUpperCase(), W - 64, 1050, 'right')
  if (c) label(k, ctx, c.long.toUpperCase(), 60, 1370, 'left')
  if (d) label(k, ctx, d.long.toUpperCase(), W - 64, 1370, 'right')
}

function footer(k, e, f) {
  const { x } = k
  x.fillStyle = INK
  for (let X = 60; X < W - 60; X += 14) x.fillRect(X, 1460, 6, 3)
  const item = (s, X, align) => {
    if (!s) return
    x.font = `400 96px ${AF}`; const w = x.measureText(s.v).width
    if (align === 'left') {
      k.txt(s.v, X, 1612, `400 96px ${AF}`, C.or)
      k.txt(s.long.toUpperCase(), X + w + 18, 1572, `800 28px ${BF}`, INK)
    } else {
      k.txt(s.v, X, 1612, `400 96px ${AF}`, C.or, 'right')
      k.txt(s.long.toUpperCase(), X - w - 18, 1572, `800 28px ${BF}`, INK, 'right')
    }
  }
  item(e, 60, 'left'); item(f, W - 60, 'right')
  k.mark(W / 2, 1650, 120, true)
}

export function last(k) {
  const m = k.match
  base(k, `ÚLTIMO PARTIDO  ·  ${m.home} ${m.hs}–${m.as} ${m.away}  ·  ${m.date}`.toUpperCase())
  const L = k.lastStats
  const get = (key) => L.find((s) => s.k === key)
  const used = []
  const take = (...keys) => { for (const kk of keys) { const s = get(kk); if (s && !used.includes(s)) { used.push(s); return s } } const s = L.find((z) => !used.includes(z)); if (s) used.push(s); return s }
  const a = take('rating'); const b = take('min')
  const c = take(k.isGK ? 'atajadas' : 'goles'); const d = take(k.isGK ? 'golesRec' : 'asist')
  grid(k, a, b, c, d, 'EN EL PARTIDO')
  footer(k, take('pases'), take('duelos', 'pclave', 'tiros'))
}

export function year(k) {
  base(k, `REWIND ${k.year}  ·  ${String(k.P.club || '').toUpperCase()}  ·  TODAS LAS COMPETICIONES`)
  const S = k.yearStats
  const used = []
  const take = (...keys) => { for (const kk of keys) { const s = S.find((z) => z.k === kk); if (s && !used.includes(s)) { used.push(s); return s } } const s = S.find((z) => !used.includes(z)); if (s) used.push(s); return s }
  const a = take(k.isGK ? 'atajadas' : 'goles'); const b = take('pj')
  const c = take('asist', 'tit'); const d = take('tit', 'min')
  grid(k, a, b, c, d, `EN ${k.year}`)
  footer(k, take('min'), take('rating'))
}
