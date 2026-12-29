import { clubTimezone, currentSeason, FINISHED_STATUSES, teamLogoUrl } from './mappers.js'
import { normalizeName } from '../../src/lib/names.js'

// ─── NÚMEROS DE UN DT CON SU EQUIPO ──────────────────────────────
// API-Football no tiene estadísticas de directores técnicos, así que se
// arman con los partidos del equipo desde que asumió: PJ, G, E, P,
// goles, vallas invictas y % de puntos. Quedan en
// players/{slug}/stats/coach (lo leen el panel y la landing del DT).
//
// Desde cuándo dirige:
//   1. `coachSince` de su ficha (players.js o "Editar jugador").
//   2. Si está vacío, la trayectoria del DT en la API (/coachs), que a
//      veces está desactualizada: por eso manda lo del panel.
//
// Cuentan todos los partidos oficiales terminados (liga y copas). Los
// amistosos no. Un partido definido por penales es empate.

export const COACH_SCHEMA = 1
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const isFriendly = (fx) => /friendl/i.test(fx?.league?.name || '')

// Fecha de inicio de la etapa actual del DT en el equipo según
// `/coachs?team=X`, o null si la API no lo tiene en ese cargo hoy.
export function coachStartFromApi(coaches, name, teamId) {
  const words = normalizeName(name).split(' ').filter(Boolean)
  const surnames = words.slice(1).filter((w) => w.length > 2)
  const coach = (coaches || []).find((c) => {
    const first = normalizeName(c?.firstname || c?.name)
    const all = normalizeName(`${c?.name || ''} ${c?.lastname || ''}`).split(' ')
    return first[0] === words[0]?.[0] && surnames.some((w) => all.includes(w))
  })
  const start = (coach?.career || [])
    .filter((c) => c?.team?.id === teamId && !c.end && ISO_DATE.test(c.start || ''))
    .map((c) => c.start)
    .sort()
    .pop()
  return start || null
}

const round = (v, dec) => Math.round(v * 10 ** dec) / 10 ** dec

function totals(list) {
  const t = { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, vallasInvictas: 0 }
  list.forEach((m) => {
    t.pj += 1
    t[m.resultado.toLowerCase()] += 1
    t.gf += m.gf
    t.gc += m.gc
    if (m.gc === 0) t.vallasInvictas += 1
  })
  const pts = t.g * 3 + t.e
  return { ...t, puntos: pts, pctPuntos: t.pj ? round((pts / (t.pj * 3)) * 100, 1) : null, ppp: t.pj ? round(pts / t.pj, 2) : null }
}

// De los partidos del equipo al documento stats/coach.
export function coachStatsFromFixtures(fixtures, { club, since, sinceSource, now }) {
  const seen = new Set()
  const partidos = (fixtures || [])
    .filter((fx) => {
      const id = fx?.fixture?.id
      if (!id || seen.has(id)) return false
      seen.add(id)
      return FINISHED_STATUSES.includes(fx.fixture.status?.short)
        && String(fx.fixture.date || '').slice(0, 10) >= since
        && Number.isFinite(fx.goals?.home) && Number.isFinite(fx.goals?.away)
        && !isFriendly(fx)
    })
    .sort((a, b) => (a.fixture.timestamp || 0) - (b.fixture.timestamp || 0))
    .map((fx) => {
      const home = fx.teams.home.id === club.apiTeamId
      const rival = home ? fx.teams.away : fx.teams.home
      const gf = home ? fx.goals.home : fx.goals.away
      const gc = home ? fx.goals.away : fx.goals.home
      return {
        fixtureId: fx.fixture.id,
        fecha: String(fx.fixture.date).slice(0, 10),
        competicion: fx.league?.name || '',
        rival: rival?.name || '',
        rivalLogo: rival?.logo || teamLogoUrl(rival?.id),
        condicion: home ? 'L' : 'V',
        gf,
        gc,
        resultado: gf > gc ? 'G' : gf < gc ? 'P' : 'E',
      }
    })

  const names = [...new Set(partidos.map((m) => m.competicion))]
  return {
    equipo: club.name,
    equipoId: club.apiTeamId,
    desde: since,
    desdeFuente: sinceSource,
    ...totals(partidos),
    competiciones: names
      .map((nombre) => ({ nombre, ...totals(partidos.filter((m) => m.competicion === nombre)) }))
      .sort((a, b) => b.pj - a.pj),
    partidos,
    esquema: COACH_SCHEMA,
    fuente: 'API-Football',
    source: 'api',
    updated_at: now,
  }
}

// Decide si hay que recalcular y, si hace falta, pide los partidos.
// Devuelve { data, note }: data null = nada para escribir.
export async function syncCoach({ api, club, player, current, lastFixture, now, refreshMs }) {
  const manual = ISO_DATE.test(player.coachSince || '') ? player.coachSince : null
  const sameSource = manual ? current?.desde === manual && current?.desdeFuente === 'panel' : current?.desdeFuente === 'api'
  const lastDay = String(lastFixture?.fixture?.date || '').slice(0, 10)
  const hasLast = !lastFixture || isFriendly(lastFixture) || lastDay < (current?.desde || '')
    || (current?.partidos || []).some((m) => m.fixtureId === lastFixture.fixture.id)
  const fresh = current && sameSource && hasLast
    && current.equipoId === club.apiTeamId
    && current.esquema === COACH_SCHEMA
    && Date.parse(now) - Date.parse(current.updated_at) < refreshMs
  if (fresh) return { data: null, note: 'al día' }

  const since = manual || coachStartFromApi(await api.get('/coachs', { team: club.apiTeamId }), player.name, club.apiTeamId)
  if (!since) return { data: null, note: 'falta la fecha en que asumió: cargala en Editar → «Dirige desde»' }

  // Una temporada antes también: en las ligas que cruzan de año, los
  // partidos de 2026 pueden ser de la temporada 2025.
  const fixtures = []
  for (let season = Number(since.slice(0, 4)) - 1; season <= currentSeason(now); season++) {
    fixtures.push(...(await api.get('/fixtures', { team: club.apiTeamId, season, timezone: clubTimezone(club) }) || []))
  }
  const data = coachStatsFromFixtures(fixtures, { club, since, sinceSource: manual ? 'panel' : 'api', now })
  return { data, note: `${data.pj} partidos desde ${since} (${data.g}G ${data.e}E ${data.p}P)` }
}
