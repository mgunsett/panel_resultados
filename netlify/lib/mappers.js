// ─── DE API-FOOTBALL A NUESTRO FORMATO ───────────────────────────
// Funciones puras: reciben lo que devuelve la API y arman exactamente
// lo que leen las landings. Sin red ni Firestore, así se prueban solas.

// Estados de partido terminado en API-Football: final, alargue, penales.
export const FINISHED_STATUSES = ['FT', 'AET', 'PEN']

// Zona horaria por país, para que fecha y hora salgan en hora local
// del club y no en UTC.
const COUNTRY_TIMEZONES = {
  Argentina: 'America/Argentina/Buenos_Aires',
  'Perú': 'America/Lima',
  'México': 'America/Mexico_City',
  Ecuador: 'America/Guayaquil',
  Colombia: 'America/Bogota',
  Chile: 'America/Santiago',
}

export function clubTimezone(club) {
  return COUNTRY_TIMEZONES[club?.country] || 'America/Argentina/Buenos_Aires'
}

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

// "2025-06-22T21:00:00-03:00" → "22 Jun 2025", el mismo formato que se
// carga a mano en el panel. Se toma la parte local del string (la API
// ya la devuelve en la zona pedida) para no depender de la zona del
// servidor.
export function formatMatchDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''))
  if (!m) return ''
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`
}

// "2025-06-22T21:00:00-03:00" → "21:00"
export function formatMatchTime(iso) {
  const m = /T(\d{2}):(\d{2})/.exec(String(iso || ''))
  return m ? `${m[1]}:${m[2]}` : ''
}

// Del listado de `/fixtures?team=X&last=N` se queda con el último
// partido realmente terminado (descarta suspendidos o postergados).
export function pickLastFinished(fixtures) {
  return [...(fixtures || [])]
    .filter((f) => FINISHED_STATUSES.includes(f?.fixture?.status?.short))
    .sort((a, b) => (b.fixture.timestamp || 0) - (a.fixture.timestamp || 0))[0] || null
}

// Del listado de `/fixtures?team=X&next=N` se queda con el más próximo.
export function pickNext(fixtures) {
  return [...(fixtures || [])]
    .sort((a, b) => (a.fixture.timestamp || 0) - (b.fixture.timestamp || 0))[0] || null
}

// Nombre para mostrar: nuestro club usa el nombre de clubs.js (el
// mismo que ve la gente en todo el sitio); el rival, el de la API.
function teamName(team, club) {
  return team?.id === club?.apiTeamId ? club.name : team?.name || ''
}

// Mismo contrato que `buildMatchPayload` del panel
// (players/{slug}/matches/{last|next}) más algunos campos extra que las
// landings ignoran y que la sincronización usa para no repetir trabajo.
export function fixtureToMatchPayload(fx, club, now = new Date().toISOString()) {
  const isFinished = FINISHED_STATUSES.includes(fx.fixture.status?.short)
  return {
    home_team: teamName(fx.teams.home, club),
    away_team: teamName(fx.teams.away, club),
    home_score: isFinished ? fx.goals.home ?? null : null,
    away_score: isFinished ? fx.goals.away ?? null : null,
    match_date: formatMatchDate(fx.fixture.date),
    stadium: fx.fixture.venue?.name || '',
    competition: fx.league?.name || '',
    home_shield: fx.teams.home.logo || null,
    away_shield: fx.teams.away.logo || null,
    updated_at: now,
    // Extras de la sincronización.
    source: 'api',
    locked: false,
    api_fixture_id: fx.fixture.id,
    api_status: fx.fixture.status?.short || null,
    match_time: formatMatchTime(fx.fixture.date),
    match_datetime: fx.fixture.date || null,
  }
}

// Campos que deciden si vale la pena reescribir un partido. Si nada de
// esto cambió, no tocamos el documento (y `updated_at` queda igual).
const MATCH_CONTENT_FIELDS = [
  'home_team', 'away_team', 'home_score', 'away_score', 'match_date',
  'stadium', 'competition', 'home_shield', 'away_shield',
  'api_fixture_id', 'api_status', 'match_time',
]

export function matchContentChanged(current, next) {
  if (!current) return true
  return MATCH_CONTENT_FIELDS.some((f) => (current[f] ?? null) !== (next[f] ?? null))
}

// Escudo de un equipo por su ID cuando la respuesta no trae `logo`
// (pasa en algunos partidos de copa). Es el mismo CDN que usa la API.
export function teamLogoUrl(teamId) {
  return teamId ? `https://media.api-sports.io/football/teams/${teamId}.png` : null
}

// Posiciones de la API → las que usa la ficha de LED Sports.
const POSITIONS = { G: 'ARQ', D: 'DEF', M: 'MED', F: 'DEL' }

function num(v) {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// Busca al jugador en la respuesta de `/fixtures/players?fixture=X` y
// arma sus estadísticas con las mismas claves que la ficha de partido
// (minutos, rating, goles, pasesOk, duelosG...). Un null significa "sin
// dato" y la ficha no muestra esa fila.
export function playerStatsFromFixture(fx, fixturePlayers, club, apiPlayerId, now = new Date().toISOString()) {
  const isHome = fx.teams.home.id === club.apiTeamId
  const rival = isHome ? fx.teams.away : fx.teams.home
  const gf = isHome ? fx.goals.home : fx.goals.away
  const gc = isHome ? fx.goals.away : fx.goals.home

  const base = {
    fixtureId: fx.fixture.id,
    fecha: String(fx.fixture.date || '').slice(0, 10),
    competicion: fx.league?.name || '',
    rival: rival?.name || '',
    rivalId: rival?.id ?? null,
    rivalLogo: rival?.logo || teamLogoUrl(rival?.id),
    condicion: isHome ? 'L' : 'V',
    gf: num(gf),
    gc: num(gc),
    fuente: 'API-Football',
    source: 'api',
    locked: false,
    updated_at: now,
  }

  const teamBlock = (fixturePlayers || []).find((t) => t?.team?.id === club.apiTeamId)
  const entry = teamBlock?.players?.find((p) => p?.player?.id === apiPlayerId)
  const s = entry?.statistics?.[0]

  // No estuvo en la planilla o no sumó minutos: lo dejamos explícito
  // para que la landing pueda decir "no jugó" en vez de mostrar ceros.
  if (!s || !num(s.games?.minutes)) {
    return { ...base, jugo: false }
  }

  const pases = num(s.passes?.total)
  const pasesOk = num(s.passes?.accuracy)

  return {
    ...base,
    jugo: true,
    minutos: num(s.games.minutes),
    posicion: POSITIONS[s.games.position] || null,
    rating: num(s.games.rating),
    titular: s.games.substitute ? '0' : '1',
    capitan: Boolean(s.games.captain),
    // La API manda null cuando es 0 en goles y asistencias; para quien
    // jugó, 0 es el dato correcto.
    goles: num(s.goals?.total) ?? 0,
    asistencias: num(s.goals?.assists) ?? 0,
    golesRec: num(s.goals?.conceded),
    atajadas: num(s.goals?.saves),
    tiros: num(s.shots?.total),
    tirosArco: num(s.shots?.on),
    pases,
    // En las estadísticas por partido `accuracy` es la cantidad de pases
    // correctos. Si no cierra con el total, no lo mostramos.
    pasesOk: pasesOk !== null && pases !== null && pasesOk <= pases ? pasesOk : null,
    pasesClave: num(s.passes?.key),
    quites: num(s.tackles?.total),
    intercepciones: num(s.tackles?.interceptions),
    duelos: num(s.duels?.total),
    duelosG: num(s.duels?.won),
    regates: num(s.dribbles?.success),
    regatesInt: num(s.dribbles?.attempts),
    faltasR: num(s.fouls?.drawn),
    faltasC: num(s.fouls?.committed),
    amarillas: num(s.cards?.yellow),
    rojas: num(s.cards?.red),
  }
}

// ─── TOTALES DE LA TEMPORADA ─────────────────────────────────────
// Temporada en curso. Las ligas de nuestros clubes son de año
// calendario, así que en API-Football la temporada es el año actual.
export function currentSeason(now = new Date().toISOString()) {
  return Number(String(now).slice(0, 4))
}

// Versión de los campos de stats/season. Al sumar campos nuevos (v2:
// faltas; v3: corrección con el historial) se sube, y la próxima sincronización vuelve a pedir los
// totales de todos aunque se hayan actualizado hace menos de un día.
export const SEASON_SCHEMA = 3

const SEASON_POSITIONS = { Goalkeeper: 'ARQ', Defender: 'DEF', Midfielder: 'MED', Attacker: 'DEL' }

// Suma un campo en todas las competencias. Si ninguna lo trae, null
// (la landing no muestra el dato) en vez de un 0 inventado.
function sumField(list, get) {
  const values = list.map(get).map(num).filter((v) => v !== null)
  return values.length ? values.reduce((a, b) => a + b, 0) : null
}

// Promedio ponderado (rating por minutos, precisión de pases por pases).
function weighted(list, getValue, getWeight) {
  let total = 0
  let weight = 0
  list.forEach((s) => {
    const v = num(getValue(s))
    const w = num(getWeight(s))
    if (v === null || !w) return
    total += v * w
    weight += w
  })
  return weight ? Math.round((total / weight) * 100) / 100 : null
}

// De `/players?id=X&season=Y` arma los totales del jugador en la
// temporada, sumando todas las competencias (liga, copas,
// internacionales) y los clubes por los que haya pasado. Si todavía
// no jugó ningún partido devuelve null y no se escribe nada.
export function seasonStatsFromPlayer(playerResponse, season, now = new Date().toISOString()) {
  const all = playerResponse?.[0]?.statistics || []
  const list = all.filter((s) => num(s?.games?.appearences) > 0 && (!s.league?.season || s.league.season === season))
  if (!list.length) return null

  const main = [...list].sort((a, b) => (num(b.games.minutes) || 0) - (num(a.games.minutes) || 0))[0]

  return {
    temporada: season,
    partidos: sumField(list, (s) => s.games?.appearences),
    titular: sumField(list, (s) => s.games?.lineups),
    minutos: sumField(list, (s) => s.games?.minutes),
    posicion: SEASON_POSITIONS[main.games?.position] || null,
    rating: weighted(list, (s) => s.games?.rating, (s) => s.games?.minutes),
    goles: sumField(list, (s) => s.goals?.total) ?? 0,
    asistencias: sumField(list, (s) => s.goals?.assists) ?? 0,
    golesRec: sumField(list, (s) => s.goals?.conceded),
    atajadas: sumField(list, (s) => s.goals?.saves),
    tiros: sumField(list, (s) => s.shots?.total),
    tirosArco: sumField(list, (s) => s.shots?.on),
    pases: sumField(list, (s) => s.passes?.total),
    pasesClave: sumField(list, (s) => s.passes?.key),
    // En los totales de temporada `accuracy` es un porcentaje.
    precisionPases: weighted(list, (s) => s.passes?.accuracy, (s) => s.passes?.total),
    quites: sumField(list, (s) => s.tackles?.total),
    intercepciones: sumField(list, (s) => s.tackles?.interceptions),
    duelos: sumField(list, (s) => s.duels?.total),
    duelosG: sumField(list, (s) => s.duels?.won),
    regates: sumField(list, (s) => s.dribbles?.success),
    regatesInt: sumField(list, (s) => s.dribbles?.attempts),
    // Faltas: la API las trae en los totales igual que en cada partido,
    // pero antes no se guardaban y la ficha mostraba "—".
    faltasR: sumField(list, (s) => s.fouls?.drawn),
    faltasC: sumField(list, (s) => s.fouls?.committed),
    amarillas: sumField(list, (s) => s.cards?.yellow),
    rojas: sumField(list, (s) => (num(s.cards?.red) || 0) + (num(s.cards?.yellowred) || 0)),
    esquema: SEASON_SCHEMA,
    competiciones: list.map((s) => ({
      nombre: s.league?.name || '',
      logo: s.league?.logo || null,
      club: s.team?.name || '',
      partidos: num(s.games?.appearences),
      minutos: num(s.games?.minutes),
      goles: num(s.goals?.total) ?? 0,
      asistencias: num(s.goals?.assists) ?? 0,
    })),
    fuente: 'API-Football',
    source: 'api',
    locked: false,
    updated_at: now,
  }
}

// ¿Cambió algo además de la fecha de actualización?
export function seasonContentChanged(current, next) {
  if (!current) return true
  // Firestore no conserva el orden de las claves: comparamos ordenado.
  const stable = (v) => {
    if (Array.isArray(v)) return v.map(stable)
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.keys(v).filter((k) => k !== 'updated_at').sort().map((k) => [k, stable(v[k])]))
    }
    return v
  }
  return JSON.stringify(stable(current)) !== JSON.stringify(stable(next))
}

// ─── HISTORIAL PARA EL PANEL ─────────────────────────────────────
// Además de stats/last (lo que leen las landings), cada partido queda
// guardado en players/{slug}/stats/history_{temporada}, como un mapa
// `partidos` indexado por fixtureId. Así se puede escribir con merge
// sin leer el documento y un mismo partido nunca se duplica.
// Un documento por temporada mantiene el tamaño acotado (~50 partidos).

// Temporada a la que pertenece un partido según la API (para ligas que
// cruzan de año, como la de México, no siempre coincide con la fecha).
export function fixtureSeason(fx, now = new Date().toISOString()) {
  return num(fx?.league?.season) ?? currentSeason(fx?.fixture?.date || now)
}

export function historyDocId(season) {
  return `history_${season}`
}

// Lo que se guarda por partido en el historial: la misma ficha de
// stats/last sin las marcas internas de la sincronización.
export function historyEntryFromStats(stats, fx) {
  // eslint-disable-next-line no-unused-vars
  const { locked, source, ...rest } = stats
  return {
    ...rest,
    temporada: fixtureSeason(fx),
    competicionLogo: fx?.league?.logo || null,
    ronda: fx?.league?.round || null,
  }
}

// Un partido cuyo detalle por jugador la API no publica (pasa en
// algunas copas o ligas chicas): se guarda igual, marcado, para no
// volver a pedirlo en cada tanda del historial.
export function historyEntryWithoutData(fx, club, now = new Date().toISOString()) {
  const base = playerStatsFromFixture(fx, [], club, -1, now)
  return { ...historyEntryFromStats(base, fx), jugo: null, sinDatos: true }
}

// ─── TOTALES DE TEMPORADA + HISTORIAL ────────────────────────────
// Los totales de `/players?id=X&season=Y` (los que dan stats/season)
// los recalcula API-Football por su cuenta y a veces quedan atrasados
// respecto de los partidos: pasó con las finales de diciembre de 2026,
// que estaban en `/fixtures/players` (y por eso en el historial) pero
// no en los totales, y la temporada mostraba 41 partidos en vez de 43.
//
// Esta función compara, por competición, los totales de la API con el
// historial (stats/history_{año}) y sólo corrige cuando el historial
// tiene MÁS partidos jugados. Es conservadora a propósito:
//   - Sólo toca la competición del club actual (el historial se arma
//     con los partidos del club, no tiene selección ni clubes previos).
//   - Si ese nombre de competición aparece más de una vez en la API
//     (dos clubes en la misma liga), no la toca: sería ambiguo.
//   - Los minutos del historial tienen que ser >= los de la API: si no,
//     el historial no es un superconjunto de lo que contó la API.
//   - Cada número queda en el mayor de los dos (un partido sin dato en
//     el historial nunca baja un total de la API).
//   - No agrega competiciones que la API no tenga (amistosos, etc.).
// Cuando la API se pone al día, sus totales vuelven a ganar solos.
//
// Devuelve la respuesta de la API con las competiciones corregidas
// (para pasarla a seasonStatsFromPlayer) y la lista de ajustes.

function historyPlayed(history, season) {
  return Object.values(history?.partidos || {}).filter((m) => m
    && m.jugo === true
    && (num(m.minutos) || 0) > 0
    && (m.temporada === undefined || m.temporada === null || num(m.temporada) === season))
}

// Suma un campo del historial; null si ningún partido lo trae.
function sumHistory(matches, field) {
  return sumField(matches, (m) => m[field])
}

// El mayor de dos totales, ignorando los que faltan.
function maxOf(a, b) {
  const x = num(a)
  const y = num(b)
  if (x === null) return y
  if (y === null) return x
  return Math.max(x, y)
}

export function reconcileSeasonWithHistory(playerResponse, history, club, season) {
  const all = playerResponse?.[0]?.statistics
  const played = historyPlayed(history, season)
  if (!Array.isArray(all) || !all.length || !played.length || !club?.apiTeamId) {
    return { response: playerResponse, ajustes: [] }
  }

  const byCompetition = new Map()
  played.forEach((m) => {
    const key = m.competicion || ''
    if (!byCompetition.has(key)) byCompetition.set(key, [])
    byCompetition.get(key).push(m)
  })

  const ajustes = []
  const statistics = all.map((s) => {
    const name = s?.league?.name || ''
    if (s?.team?.id !== club.apiTeamId) return s
    if (s?.league?.season && s.league.season !== season) return s
    const matches = byCompetition.get(name)
    if (!matches) return s
    const sameName = all.filter((o) => (o?.league?.name || '') === name
      && (!o?.league?.season || o.league.season === season))
    if (sameName.length !== 1) return s

    const apiGames = num(s.games?.appearences) || 0
    const apiMinutes = num(s.games?.minutes) || 0
    const histMinutes = sumHistory(matches, 'minutos') || 0
    if (matches.length <= apiGames || histMinutes < apiMinutes) return s

    ajustes.push({
      nombre: name,
      partidosApi: apiGames,
      partidosHistorial: matches.length,
      minutosApi: apiMinutes,
      minutosHistorial: histMinutes,
    })

    // Precisión de pases: en el historial `pasesOk` es la cantidad de
    // pases correctos; en los totales la API usa un porcentaje.
    const withOk = matches.filter((m) => num(m.pasesOk) !== null && num(m.pases))
    const okSum = withOk.reduce((a, m) => a + num(m.pasesOk), 0)
    const okTotal = withOk.reduce((a, m) => a + num(m.pases), 0)
    const histRating = weighted(matches, (m) => m.rating, (m) => m.minutos)

    return {
      ...s,
      games: {
        ...s.games,
        appearences: matches.length,
        lineups: maxOf(s.games?.lineups, matches.filter((m) => String(m.titular) === '1').length),
        minutes: histMinutes,
        rating: histRating ?? s.games?.rating ?? null,
      },
      goals: {
        ...s.goals,
        total: maxOf(s.goals?.total, sumHistory(matches, 'goles')),
        assists: maxOf(s.goals?.assists, sumHistory(matches, 'asistencias')),
        conceded: maxOf(s.goals?.conceded, sumHistory(matches, 'golesRec')),
        saves: maxOf(s.goals?.saves, sumHistory(matches, 'atajadas')),
      },
      shots: {
        ...s.shots,
        total: maxOf(s.shots?.total, sumHistory(matches, 'tiros')),
        on: maxOf(s.shots?.on, sumHistory(matches, 'tirosArco')),
      },
      passes: {
        ...s.passes,
        total: maxOf(s.passes?.total, sumHistory(matches, 'pases')),
        key: maxOf(s.passes?.key, sumHistory(matches, 'pasesClave')),
        accuracy: okTotal ? Math.round((okSum / okTotal) * 100) : s.passes?.accuracy ?? null,
      },
      tackles: {
        ...s.tackles,
        total: maxOf(s.tackles?.total, sumHistory(matches, 'quites')),
        interceptions: maxOf(s.tackles?.interceptions, sumHistory(matches, 'intercepciones')),
      },
      duels: {
        ...s.duels,
        total: maxOf(s.duels?.total, sumHistory(matches, 'duelos')),
        won: maxOf(s.duels?.won, sumHistory(matches, 'duelosG')),
      },
      dribbles: {
        ...s.dribbles,
        success: maxOf(s.dribbles?.success, sumHistory(matches, 'regates')),
        attempts: maxOf(s.dribbles?.attempts, sumHistory(matches, 'regatesInt')),
      },
      fouls: {
        ...s.fouls,
        drawn: maxOf(s.fouls?.drawn, sumHistory(matches, 'faltasR')),
        committed: maxOf(s.fouls?.committed, sumHistory(matches, 'faltasC')),
      },
      cards: {
        ...s.cards,
        yellow: maxOf(s.cards?.yellow, sumHistory(matches, 'amarillas')),
        // El historial guarda las rojas de cada partido; las de doble
        // amarilla la API las separa en `yellowred`, así que se restan
        // para no contarlas dos veces.
        red: maxOf(s.cards?.red, (sumHistory(matches, 'rojas') ?? 0) - (num(s.cards?.yellowred) || 0)),
      },
    }
  })

  if (!ajustes.length) return { response: playerResponse, ajustes }
  return { response: [{ ...playerResponse[0], statistics }], ajustes }
}
