import {
  clubTimezone, pickLastFinished, pickNext, fixtureToMatchPayload,
  matchContentChanged, playerStatsFromFixture,
  currentSeason, seasonStatsFromPlayer, seasonContentChanged, SEASON_SCHEMA,
  fixtureSeason, historyDocId, historyEntryFromStats, reconcileSeasonWithHistory,
} from './mappers.js'
import { syncCoach, syncCoachHistory } from './coach.js'

// ─── SINCRONIZACIÓN CON API-FOOTBALL ─────────────────────────────
// Por cada club con `apiTeamId`:
//   1. Pide su último partido terminado y el próximo (2 requests).
//   2. Los escribe en players/{slug}/matches/{last|next} de todos sus
//      jugadores, con el mismo formato que el panel.
//   3. Si el último partido es nuevo para algún jugador con
//      `apiPlayerId`, pide las estadísticas de ese partido (1 request
//      por club) y las guarda en players/{slug}/stats/last. La ficha
//      anterior pasa a players/{slug}/stats/prev.
//   4. Totales de la temporada en curso por jugador con `apiPlayerId`
//      en players/{slug}/stats/season (1 request por jugador). Se piden
//      cuando hubo partido nuevo, cuando falta el documento o cambió la
//      temporada, y si no, una vez por día.
//   5. Para los DT, los números del equipo desde que asumieron, en
//      players/{slug}/stats/coach (ver coach.js). 2 o 3 requests por DT
//      cuando hubo partido nuevo, cambió la fecha o pasó un día. Sus ex
//      clubes se cargan una sola vez, en stats/coachHistory.
//
// Nunca pisa un documento con `locked: true` (se marca desde el panel)
// y no reescribe nada si el contenido no cambió.
//
// Consumo por pasada: 2 requests por club, más 1 por club en los días
// en que ese club jugó, más 1 por jugador cuando tocan los totales de
// temporada. Con 14 clubes y 16 jugadores: ~30 a ~60 requests por pasada.

const CONCURRENCY = 3
const SEASON_REFRESH_MS = 24 * 60 * 60 * 1000

async function mapLimit(items, limit, fn) {
  const results = []
  let i = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++
      results[idx] = await fn(items[idx])
    }
  })
  await Promise.all(workers)
  return results
}

async function readDoc(db, path) {
  const snap = await db.doc(path).get()
  return snap.exists ? snap.data() : null
}

// Historial de la temporada (stats/history_{año}) con los partidos que
// esta misma pasada está por escribir, que todavía no están en Firestore.
async function seasonHistory(db, player, season, writes) {
  const path = `players/${player.slug}/stats/${historyDocId(season)}`
  const stored = await readDoc(db, path)
  const partidos = { ...(stored?.partidos || {}) }
  writes
    .filter((w) => w.path === path)
    .forEach((w) => Object.assign(partidos, w.data?.partidos || {}))
  return { ...stored, partidos }
}

async function syncClub({ db, api, club, clubPlayers, dryRun, now }) {
  const report = {
    clubId: club.id,
    club: club.name,
    last: null,
    next: null,
    writes: [],
    skippedLocked: [],
    stats: 'sin jugadores con apiPlayerId',
    season: 'sin jugadores con apiPlayerId',
  }

  const timezone = clubTimezone(club)
  const [lastList, nextList] = await Promise.all([
    api.get('/fixtures', { team: club.apiTeamId, last: 5, timezone }),
    api.get('/fixtures', { team: club.apiTeamId, next: 1, timezone }),
  ])
  const lastFx = pickLastFinished(lastList)
  const nextFx = pickNext(nextList)

  const fixtures = { last: lastFx, next: nextFx }
  report.last = lastFx ? `${lastFx.teams.home.name} ${lastFx.goals.home}-${lastFx.goals.away} ${lastFx.teams.away.name}` : null
  report.next = nextFx ? `${nextFx.teams.home.name} vs ${nextFx.teams.away.name} (${nextFx.fixture.date?.slice(0, 10)})` : null

  const writes = [] // [{ path, data }]

  // ── Partidos (match box) ──
  for (const player of clubPlayers) {
    for (const slot of ['last', 'next']) {
      const fx = fixtures[slot]
      // Si la API no tiene partido (fin de temporada, receso) dejamos
      // lo que haya: mejor un dato viejo que un match box vacío.
      if (!fx) continue
      const path = `players/${player.slug}/matches/${slot}`
      const current = await readDoc(db, path)
      if (current?.locked) {
        report.skippedLocked.push(`${player.slug}/${slot}`)
        continue
      }
      const payload = fixtureToMatchPayload(fx, club, now)
      if (matchContentChanged(current, payload)) writes.push({ path, data: payload })
    }
  }

  // ── Estadísticas del último partido ──
  const statPlayers = clubPlayers.filter((p) => p.apiPlayerId)
  if (lastFx && statPlayers.length) {
    const pending = []
    for (const player of statPlayers) {
      const lastPath = `players/${player.slug}/stats/last`
      const current = await readDoc(db, lastPath)
      if (current?.locked) {
        report.skippedLocked.push(`${player.slug}/stats`)
        continue
      }
      if (current?.fixtureId !== lastFx.fixture.id) pending.push({ player, current })
    }

    if (!pending.length) {
      report.stats = 'al día'
    } else {
      const fixturePlayers = await api.get('/fixtures/players', { fixture: lastFx.fixture.id })
      // La API carga las estadísticas un rato después del partido. Si
      // todavía no están, no escribimos nada y se reintenta en la
      // próxima pasada.
      if (!fixturePlayers?.length) {
        report.stats = 'todavía no publicadas, se reintenta en la próxima pasada'
      } else {
        for (const { player, current } of pending) {
          const stats = playerStatsFromFixture(lastFx, fixturePlayers, club, player.apiPlayerId, now)
          if (current) writes.push({ path: `players/${player.slug}/stats/prev`, data: current })
          writes.push({ path: `players/${player.slug}/stats/last`, data: stats })
          writes.push({
            path: `players/${player.slug}/stats/${historyDocId(fixtureSeason(lastFx, now))}`,
            data: { temporada: fixtureSeason(lastFx, now), partidos: { [lastFx.fixture.id]: historyEntryFromStats(stats, lastFx) }, updated_at: now },
            merge: true,
          })
        }
        report.stats = `actualizadas para ${pending.length} jugador(es)`
      }
    }
  }

  // ── Totales de la temporada en curso ──
  if (statPlayers.length) {
    const season = currentSeason(now)
    const newMatch = writes.some((w) => w.path.endsWith('/stats/last'))
    const updated = []
    const notYet = []
    for (const player of statPlayers) {
      const path = `players/${player.slug}/stats/season`
      const current = await readDoc(db, path)
      if (current?.locked) {
        report.skippedLocked.push(`${player.slug}/season`)
        continue
      }
      const stale = !current
        || current.temporada !== season
        || current.esquema !== SEASON_SCHEMA
        || !current.updated_at
        || Date.parse(now) - Date.parse(current.updated_at) >= SEASON_REFRESH_MS
      if (!newMatch && !stale) continue

      const response = await api.get('/players', { id: player.apiPlayerId, season })
      // Los totales de la API a veces quedan atrás de los partidos (pasó
      // con las finales): se completan con el historial del jugador.
      const history = await seasonHistory(db, player, season, writes)
      const { response: reconciled, ajustes } = reconcileSeasonWithHistory(response, history, club, season)
      const totals = seasonStatsFromPlayer(reconciled, season, now)
      if (totals) totals.ajustadoConHistorial = ajustes.length ? ajustes : null
      if (ajustes.length) {
        report.seasonAdjusted = report.seasonAdjusted || []
        ajustes.forEach((a) => report.seasonAdjusted.push(
          `${player.slug}: ${a.nombre} ${a.partidosApi} → ${a.partidosHistorial} partidos`,
        ))
      }
      // Sin partidos en la temporada (pretemporada): dejamos los totales
      // anteriores en vez de borrarlos.
      if (!totals) { notYet.push(player.slug); continue }
      // Aunque no haya cambios, refrescamos updated_at para no volver a
      // pedirlo hasta mañana.
      if (seasonContentChanged(current, totals) || stale) {
        writes.push({ path, data: totals })
        writes.push({
          path: `players/${player.slug}/stats/seasons`,
          data: { temporadas: { [season]: totals }, updated_at: now },
          merge: true,
        })
        updated.push(player.slug)
      }
    }
    const parts = []
    if (updated.length) parts.push(`${season} actualizada para ${updated.length} jugador(es)`)
    if (notYet.length) parts.push(`sin partidos en ${season}: ${notYet.join(', ')}`)
    report.season = parts.length ? parts.join(' · ') : 'al día'
  }

  // ── Números de los DT con el equipo ──
  const notes = []
  for (const player of clubPlayers.filter((p) => p.role === 'DT')) {
    const path = `players/${player.slug}/stats/coach`
    try {
      const { data, note } = await syncCoach({
        api, club, player, current: await readDoc(db, path), lastFixture: lastFx, now, refreshMs: SEASON_REFRESH_MS,
      })
      if (data) writes.push({ path, data })
      notes.push(`${player.name}: ${note}`)
    } catch (err) {
      // Si falla, los partidos y las estadísticas del club se guardan igual.
      notes.push(`${player.name}: error, ${err.message}`)
    }
  }
  if (notes.length) report.coach = notes.join(' · ')

  report.writes = writes.map((w) => w.path)

  if (!dryRun && writes.length) {
    // Todo el club en un solo batch: o se actualizan todos o ninguno,
    // igual que la carga por club del panel.
    const batch = db.batch()
    // `merge` sólo en el historial y en seasons: suman una clave sin
    // pisar los partidos o años que ya estaban.
    writes.forEach(({ path, data, merge }) => batch.set(db.doc(path), data, merge ? { merge: true } : {}))
    await batch.commit()
  }

  // ── Ex clubes de los DT (una sola vez) ──
  // Va al final y aparte: si falla o tarda, lo del club ya quedó guardado.
  for (const player of clubPlayers.filter((p) => p.role === 'DT')) {
    try {
      const note = await syncCoachHistory({ db, api, player, dryRun, now })
      if (note) report.coach = [report.coach, `${player.name}: ${note}`].filter(Boolean).join(' · ')
    } catch (err) {
      report.coach = [report.coach, `${player.name}: error en ex clubes, ${err.message}`].filter(Boolean).join(' · ')
    }
  }

  return report
}

export async function runSync({ db, api, clubs, players, clubId = null, dryRun = false, now = new Date().toISOString() }) {
  const targets = clubs
    .filter((c) => !clubId || c.id === clubId)
    .map((club) => ({ club, clubPlayers: players.filter((p) => p.clubId === club.id) }))
    .filter(({ clubPlayers }) => clubPlayers.length > 0)

  const withoutId = targets.filter(({ club }) => !club.apiTeamId).map(({ club }) => club.name)
  const ready = targets.filter(({ club }) => club.apiTeamId)

  const clubsReport = await mapLimit(ready, CONCURRENCY, async ({ club, clubPlayers }) => {
    try {
      return await syncClub({ db, api, club, clubPlayers, dryRun, now })
    } catch (err) {
      // Un club que falla no frena al resto.
      return { clubId: club.id, club: club.name, error: err.message }
    }
  })

  return {
    ranAt: now,
    dryRun,
    clubs: clubsReport,
    clubsWithoutApiId: withoutId,
    usage: api.usage(),
  }
}
