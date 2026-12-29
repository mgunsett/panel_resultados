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

// ─── EX CLUBES DE UN DT ──────────────────────────────────────────
// Los números de las etapas terminadas (`coachPast` en players.js) no
// cambian más: se piden a la API una sola vez y quedan fijos en
// players/{slug}/stats/coachHistory, una clave por etapa. Sólo se
// vuelve a pedir una etapa si se corrigen sus fechas o su equipo.
//
// Cada etapa: { id, name, country, from, to, apiTeamId? | apiSearch }.
// `to` es el último día inclusive. Sin `apiTeamId`, el equipo se busca
// por `apiSearch` y se elige el que coincide en nombre y país.

export const pastPending = (past, stored) => (past || []).filter((c) => {
  const s = stored?.clubes?.[c.id]
  return !s || s.desde !== c.from || s.hasta !== c.to
    || (c.apiTeamId && s.equipoId !== c.apiTeamId)
    || s.esquema !== COACH_SCHEMA
})

async function findTeamId(api, past) {
  if (past.apiTeamId) return past.apiTeamId
  const res = await api.get('/teams', { search: normalizeName(past.apiSearch || past.name) })
  const inCountry = (res || []).map((r) => r.team).filter((t) => normalizeName(t?.country) === normalizeName(past.country))
  const wanted = normalizeName(past.apiSearch || past.name)
  // Entre "Emelec", "Emelec U20" y "Emelec W" sirve sólo el primero.
  const exact = inCountry.filter((t) => normalizeName(t.name) === wanted)
  if (exact.length === 1) return exact[0].id
  const seen = inCountry.map((t) => `${t.name} (${t.id})`).join(', ') || 'ninguno'
  throw new Error(`no se pudo identificar al equipo en la API; encontrados: ${seen}. Cargá su apiTeamId en players.js`)
}

export async function fetchPastClub({ api, past, now }) {
  const apiTeamId = await findTeamId(api, past)
  const club = { name: past.name, country: past.country, apiTeamId }
  // Si asumió en la primera mitad del año, la temporada podría ser la
  // anterior (ligas que cruzan de año).
  const year = Number(past.from.slice(0, 4))
  const first = Number(past.from.slice(5, 7)) <= 7 ? year - 1 : year
  const seasons = []
  for (let s = first; s <= Number(past.to.slice(0, 4)); s++) seasons.push(s)
  const lists = await Promise.all(seasons.map((season) => (
    api.get('/fixtures', { team: apiTeamId, season, timezone: clubTimezone(club) })
  )))
  const until = lists.flat().filter((fx) => String(fx?.fixture?.date || '').slice(0, 10) <= past.to)
  const { partidos, updated_at, desdeFuente, ...stats } = coachStatsFromFixtures(until, { club, since: past.from, sinceSource: 'panel', now })
  if (!stats.pj) throw new Error('la API no tiene partidos en esas fechas')
  return { ...stats, hasta: past.to, cargado: now }
}

// Carga las etapas que falten y guarda cada una apenas llega, para no
// perder las otras si una falla. Devuelve la nota para el informe.
export async function syncCoachHistory({ db, api, player, dryRun, now }) {
  if (!player.coachPast?.length) return null
  const ref = db.doc(`players/${player.slug}/stats/coachHistory`)
  const snap = await ref.get()
  const pending = pastPending(player.coachPast, snap.exists ? snap.data() : null)
  if (!pending.length) return null
  if (dryRun) return `faltan cargar ex clubes: ${pending.map((c) => c.name).join(', ')}`
  const notes = await Promise.all(pending.map(async (past) => {
    try {
      const data = await fetchPastClub({ api, past, now })
      await ref.set({ clubes: { [past.id]: data }, fuente: 'API-Football', updated_at: now }, { merge: true })
      return `${past.name}: ${data.pj} partidos (${data.g}G ${data.e}E ${data.p}P)`
    } catch (err) {
      return `${past.name}: error, ${err.message}`
    }
  }))
  return `ex clubes → ${notes.join(' · ')}`
}
