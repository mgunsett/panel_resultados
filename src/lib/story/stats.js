// ─── DATOS QUE PUEDE MOSTRAR LA HISTORIA ─────────────────────────
// Todos los números que se pueden poner en una historia, ya
// formateados, y los que se sugieren según la posición. El jugador
// elige cuáles mostrar y en qué orden; cada diseño usa los primeros que
// le entran. Sin canvas: lo usan el kit de dibujo y la ventana.
//
// Cada dato: { k, v (valor), l (rótulo corto), long (rótulo largo),
// s (sigla de 3 letras, para la carta), name (nombre en la ventana) }.

export const n = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v))
const dec = (v, d) => Number(v).toFixed(d).replace('.', ',')
const miles = (v) => Number(v).toLocaleString('es-AR')
const pct = (a, b) => (n(a) !== null && n(b) ? Math.round((n(a) / n(b)) * 100) : null)
const plural = (v, a, b) => (Number(v) === 1 ? a : b)

const POS_KEY = { Arquero: 'ARQ', Defensor: 'DEF', Mediocampista: 'MED', Delantero: 'DEL' }
export const POS_NAME = { ARQ: 'arquero', DEF: 'defensor', MED: 'mediocampista', DEL: 'delantero' }

export function positionOf(data) {
  const p = data?.player?.pos
  return POS_KEY[p] || data?.last?.posicion || null
}

// Un dato que cuenta (goles, quites…): con su plural.
const count = (k, val, one, many, s, l1, lN, name) => n(val) !== null && {
  k, v: String(n(val)), s, name,
  l: plural(n(val), l1, lN), long: plural(n(val), one, many),
}

export function lastOptions(L) {
  if (!L) return []
  return [
    n(L.rating) !== null && { k: 'rating', v: dec(L.rating, 1), l: 'PUNTUACIÓN', long: 'Puntuación', s: 'PTS', name: 'Puntuación' },
    n(L.minutos) !== null && { k: 'min', v: `${L.minutos}'`, l: 'MIN', long: 'Minutos', s: 'MIN', name: 'Minutos jugados' },
    count('goles', n(L.goles) ?? 0, 'Gol', 'Goles', 'GOL', 'GOL', 'GOLES', 'Goles'),
    count('asist', n(L.asistencias) ?? 0, 'Asistencia', 'Asistencias', 'AST', 'ASIST.', 'ASIST.', 'Asistencias'),
    count('tirosArco', L.tirosArco, 'Tiro al arco', 'Tiros al arco', 'TAR', 'AL ARCO', 'AL ARCO', 'Tiros al arco'),
    count('tiros', L.tiros, 'Tiro', 'Tiros', 'TIR', 'TIRO', 'TIROS', 'Tiros'),
    count('regates', L.regates, 'Regate', 'Regates', 'REG', 'REGATE', 'REGATES', 'Regates'),
    count('pclave', L.pasesClave, 'Pase clave', 'Pases clave', 'PCL', 'P. CLAVE', 'P. CLAVE', 'Pases clave'),
    pct(L.pasesOk, L.pases) !== null && { k: 'pases', v: `${pct(L.pasesOk, L.pases)}%`, l: 'PASES', long: 'Pases', s: 'PAS', name: '% de pases' },
    count('quites', L.quites, 'Quite', 'Quites', 'QUI', 'QUITE', 'QUITES', 'Quites'),
    count('intercep', L.intercepciones, 'Intercepción', 'Intercepciones', 'INT', 'INTERC.', 'INTERC.', 'Intercepciones'),
    n(L.duelos) ? { k: 'duelos', v: `${n(L.duelosG) ?? 0}/${L.duelos}`, l: 'DUELOS', long: 'Duelos', s: 'DUE', name: 'Duelos ganados' } : null,
    count('faltasR', L.faltasR, 'Falta recibida', 'Faltas recibidas', 'FRE', 'F. REC.', 'F. REC.', 'Faltas recibidas'),
    count('atajadas', L.atajadas, 'Atajada', 'Atajadas', 'ATA', 'ATAJ.', 'ATAJ.', 'Atajadas'),
    count('golesRec', L.golesRec ?? (L.posicion === 'ARQ' ? 0 : null), 'Gol recibido', 'Goles rec.', 'GRE', 'G. REC.', 'G. REC.', 'Goles recibidos'),
  ].filter(Boolean)
}

export function yearOptions(S) {
  if (!S) return []
  return [
    count('pj', S.partidos, 'Partido', 'Partidos', 'PJ', 'PARTIDO', 'PARTIDOS', 'Partidos jugados'),
    n(S.rating) !== null && { k: 'rating', v: dec(S.rating, 2), l: 'PUNTUACIÓN', long: 'Puntuación prom.', s: 'PTS', name: 'Puntuación promedio' },
    n(S.minutos) !== null && { k: 'min', v: miles(S.minutos), l: 'MIN', long: 'Minutos', s: 'MIN', name: 'Minutos jugados' },
    count('tit', S.titular, 'De titular', 'De titular', 'TIT', 'TITULAR', 'TITULAR', 'Partidos de titular'),
    count('goles', n(S.goles) ?? 0, 'Gol', 'Goles', 'GOL', 'GOL', 'GOLES', 'Goles'),
    count('asist', n(S.asistencias) ?? 0, 'Asistencia', 'Asistencias', 'AST', 'ASIST.', 'ASIST.', 'Asistencias'),
    count('tirosArco', S.tirosArco, 'Tiro al arco', 'Tiros al arco', 'TAR', 'AL ARCO', 'AL ARCO', 'Tiros al arco'),
    count('tiros', S.tiros, 'Tiro', 'Tiros', 'TIR', 'TIRO', 'TIROS', 'Tiros'),
    count('regates', S.regates, 'Regate', 'Regates', 'REG', 'REGATE', 'REGATES', 'Regates'),
    count('pclave', S.pasesClave, 'Pase clave', 'Pases clave', 'PCL', 'P. CLAVE', 'P. CLAVE', 'Pases clave'),
    n(S.precisionPases) !== null && { k: 'pases', v: `${Math.round(S.precisionPases)}%`, l: 'PASES', long: 'Pases', s: 'PAS', name: '% de pases' },
    count('quites', S.quites, 'Quite', 'Quites', 'QUI', 'QUITE', 'QUITES', 'Quites'),
    count('intercep', S.intercepciones, 'Intercepción', 'Intercepciones', 'INT', 'INTERC.', 'INTERC.', 'Intercepciones'),
    pct(S.duelosG, S.duelos) !== null && { k: 'duelos', v: `${pct(S.duelosG, S.duelos)}%`, l: 'DUELOS', long: 'Duelos gan.', s: 'DUE', name: '% de duelos ganados' },
    count('faltasR', S.faltasR, 'Falta recibida', 'Faltas recibidas', 'FRE', 'F. REC.', 'F. REC.', 'Faltas recibidas'),
    count('atajadas', S.atajadas, 'Atajada', 'Atajadas', 'ATA', 'ATAJ.', 'ATAJ.', 'Atajadas'),
    count('golesRec', S.golesRec, 'Gol recibido', 'Goles rec.', 'GRE', 'G. REC.', 'G. REC.', 'Goles recibidos'),
  ].filter(Boolean)
}

export const statOptions = (data, kind) => (kind === 'year' ? yearOptions(data?.season) : lastOptions(data?.last))

// Sugeridos por posición, en orden: los diseños usan los primeros.
// Son 7 para que la carta (rating aparte + 6 atributos) salga completa.
const SUGGEST = {
  last: {
    ARQ: ['rating', 'atajadas', 'golesRec', 'min', 'pases', 'duelos', 'pclave'],
    DEF: ['rating', 'quites', 'intercep', 'duelos', 'min', 'pases', 'faltasR'],
    MED: ['rating', 'goles', 'asist', 'pclave', 'pases', 'min', 'duelos'],
    DEL: ['rating', 'goles', 'tirosArco', 'asist', 'regates', 'min', 'tiros'],
    '': ['rating', 'goles', 'asist', 'min', 'pases', 'duelos', 'pclave'],
  },
  year: {
    ARQ: ['pj', 'atajadas', 'rating', 'min', 'tit', 'golesRec', 'pases'],
    DEF: ['pj', 'quites', 'intercep', 'rating', 'min', 'duelos', 'tit'],
    MED: ['pj', 'goles', 'asist', 'pclave', 'rating', 'min', 'pases'],
    DEL: ['pj', 'goles', 'asist', 'tirosArco', 'rating', 'min', 'regates'],
    '': ['pj', 'goles', 'asist', 'rating', 'min', 'tit', 'pclave'],
  },
}
// Hasta 7: el rating más los 6 atributos de la carta.
export const MAX_STATS = 7

export function suggestedStats(data, kind) {
  const opts = statOptions(data, kind)
  const keys = SUGGEST[kind === 'year' ? 'year' : 'last'][positionOf(data) || ''] || []
  const picked = keys.filter((k) => opts.some((o) => o.k === k))
  // Si faltan datos, se completa con los primeros que haya.
  for (const o of opts) { if (picked.length >= MAX_STATS) break; if (!picked.includes(o.k)) picked.push(o.k) }
  return picked.slice(0, MAX_STATS)
}
