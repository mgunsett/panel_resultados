import { currentYear, fillSeason, latestPlayed, num, seasonFeed } from './profileData'

// ─── DATOS DE LA HISTORIA DE INSTAGRAM ───────────────────────────
// Lo que dibuja storyDesigns.js, armado con lo que ya trae
// fetchPlayerStats. Nada de lecturas extra.
//
//   last    el último partido en que sumó minutos (no el último del club)
//   season  el rewind del año: totales, rating partido a partido y su
//           mejor partido. Cuenta sólo el club actual: si en el año pasó
//           por otro club, los totales salen del historial (que se arma
//           con los partidos del club actual) en vez de stats/season.

const POS = { ARQ: 'Arquero', DEF: 'Defensor', MED: 'Mediocampista', DEL: 'Delantero' }

const playedIn = (m) => m && m.jugo && !m.sinDatos && (num(m.minutos) || 0) > 0

const sum = (list, k) => {
  const vals = list.map((m) => num(m[k])).filter((v) => v !== null)
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null
}

function fromHistory(played) {
  const rated = played.filter((m) => num(m.rating) !== null && num(m.minutos))
  const w = rated.reduce((a, m) => a + num(m.minutos), 0)
  return {
    partidos: played.length,
    titular: played.filter((m) => m.titular === '1').length,
    minutos: sum(played, 'minutos'),
    goles: sum(played, 'goles') ?? 0,
    asistencias: sum(played, 'asistencias') ?? 0,
    rating: w ? rated.reduce((a, m) => a + num(m.rating) * num(m.minutos), 0) / w : null,
    pasesClave: sum(played, 'pasesClave'),
    duelos: sum(played, 'duelos'),
    duelosG: sum(played, 'duelosG'),
    atajadas: sum(played, 'atajadas'),
    golesRec: sum(played, 'golesRec'),
    tiros: sum(played, 'tiros'),
    tirosArco: sum(played, 'tirosArco'),
    regates: sum(played, 'regates'),
    quites: sum(played, 'quites'),
    intercepciones: sum(played, 'intercepciones'),
    faltasR: sum(played, 'faltasR'),
    precisionPases: (() => {
      const ok = played.filter((m) => num(m.pasesOk) !== null && num(m.pases))
      const tot = ok.reduce((a, m) => a + num(m.pases), 0)
      return tot ? (ok.reduce((a, m) => a + num(m.pasesOk), 0) / tot) * 100 : null
    })(),
  }
}

function seasonStory(stats, year) {
  const feed = seasonFeed(stats, year)
  const played = feed.filter(playedIn)
  const api = stats?.seasons?.[year] || null
  const clubs = new Set((api?.competiciones || []).map((c) => c.club).filter(Boolean))
  // Más de un club en el año: sólo el actual, desde el historial.
  const totals = api && clubs.size <= 1 ? fillSeason(api, feed).totals : played.length ? fromHistory(played) : null
  if (!totals || !num(totals.partidos)) return null
  const rated = played.filter((m) => num(m.rating) !== null)
  const best = [...rated].sort((a, b) => num(b.rating) - num(a.rating))[0] || null
  return {
    anio: year,
    ...totals,
    ratings: rated.map((m) => num(m.rating)),
    mejor: best && { rival: best.rival, rating: num(best.rating), gf: best.gf, gc: best.gc },
  }
}

export function buildStoryData(player, club, stats) {
  const last = latestPlayed(stats)
  const year = currentYear(stats)
  const posKey = last?.posicion || stats?.season?.posicion
  return {
    player: {
      nombre: player.name,
      club: club?.name || '',
      pos: player.profile?.position || POS[posKey] || '',
      slug: player.slug,
    },
    last: playedIn(last) ? last : null,
    season: seasonStory(stats, year),
    year,
  }
}
