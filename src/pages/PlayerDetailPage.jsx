import { useEffect, useMemo, useRef, useState } from 'react'
import { Code, useToast } from '@chakra-ui/react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { callApiFootball } from '../lib/apiFootball'
import { getPlayer, players, playerLinks } from '../data/players'
import { getClub } from '../data/clubs'
import { usePlayerMatches } from '../hooks/usePlayerMatches'
import { usePlayerStats } from '../hooks/usePlayerStats'
import { playerStatus, nextMatchLabel, scoreline } from '../lib/homeData'
import { SEASON_COLUMNS, PER90_COLUMNS, MATCH_COLUMNS, cellValue } from '../lib/statsSchema'
import { availableSeasons } from '../lib/playerStats'
import { exportFileName } from '../lib/exporters'
import { currentYear, dash, fillSeason, fmtInt, lastMatchOf, num, per90, resultOf, seasonFeed, seasonMatches, shortDate, slotSource } from '../lib/profileData'
import NotFoundNotice from '../components/ui/NotFoundNotice'
import { useEditPlayer } from '../components/players/EditPlayerDrawer'
import PersonalData from '../components/players/PersonalData'
import { useRoster } from '../lib/rosterStore'
import { useAuth } from '../lib/auth'
import MatchEditor from '../components/match/MatchEditor'
import { useChangePassword } from '../components/account/ChangePassword'
import ExportMenu from '../components/stats/ExportMenu'
import StoryMaker from '../components/players/StoryMaker'
import { Face, Crest } from '../components/d/bits'
import '../styles/pages/ficha.css'

// ─── FICHA DEL JUGADOR F3 "TABLERO" ──────────────────────────────
// A la izquierda la tarjeta fija del jugador (foto, estado, acciones,
// lo que muestra su landing y sus compañeros). A la derecha el tablero
// de la temporada elegida: números contra el año anterior, rating
// partido a partido, último partido, áreas de juego, todos los
// partidos (se abren), por competición y temporadas.
// La carga manual se abre en una ventana encima (?tab=carga).
// Con una cuenta de jugador queda en lectura: sin cargar ni editar, y
// suma "Crear mi historia" (historia de Instagram, ver StoryMaker).

const SRC_CLASS = { auto: 's-auto', bloq: 's-bloq', manual: 's-manual', vacio: 's-vacio' }
const RES_COLOR = { G: 'var(--ok)', E: 'var(--mute)', P: 'var(--bad)' }
const pctPases = MATCH_COLUMNS.find((c) => c.key === 'precisionPases')
const pctDuelos = MATCH_COLUMNS.find((c) => c.key === 'duelosPct')
const teamLogoUrl = (id) => (id ? `https://media.api-sports.io/football/teams/${id}.png` : null)
const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

const AREAS = [
  ['Ataque', [['Goles', 'goles'], ['Tiros', 'tiros'], ['Tiros al arco', 'tirosArco'], ['Regates', 'regates']]],
  ['Creación', [['Asistencias', 'asistencias'], ['Pases clave', 'pasesClave'], ['Pases', 'pases'], ['Precisión', 'precisionPases', '%']]],
  ['Defensa', [['Quites', 'quites'], ['Intercepciones', 'intercepciones'], ['Duelos ganados', 'duelosG'], ['% duelos', 'duelPct', '%']]],
  ['Disciplina', [['Faltas recibidas', 'faltasR'], ['Faltas cometidas', 'faltasC'], ['Amarillas', 'amarillas'], ['Rojas', 'rojas']]],
]
const areaVal = (s, k) => {
  if (!s) return null
  if (k === 'duelPct') return num(s.duelos) ? Math.round((num(s.duelosG) / num(s.duelos)) * 100) : null
  if (k === 'precisionPases') return num(s[k]) === null ? null : Math.round(s[k])
  return num(s[k])
}
function delta(v, o, prevYear, dec = 0) {
  const a = num(v); const b = num(o)
  if (a === null || b === null) return null
  const d = a - b
  if (Math.abs(d) < (dec ? 0.005 : 0.5)) return { t: `= que ${prevYear}`, c: 'var(--mute)' }
  return { t: `${d > 0 ? '+' : '−'}${dec ? Math.abs(d).toFixed(dec) : fmtInt(Math.abs(Math.round(d)))} vs ${prevYear}`, c: d > 0 ? 'var(--ok)' : 'var(--bad)' }
}

function RatingChart({ matches }) {
  const ref = useRef(null)
  const [W, setW] = useState(640)
  useEffect(() => {
    if (!ref.current) return undefined
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  const list = matches.filter((m) => num(m.rating) !== null).slice(-12)
  if (list.length < 2) return <div ref={ref} className="empty">Todavía no hay suficientes partidos con rating.</div>
  const H = 230; const L = 34; const R = 12; const T = 24; const B = 40
  const y = (v) => T + ((9 - Math.max(5.5, Math.min(9, v))) / 3.5) * (H - T - B)
  const x = (i) => L + (i * (W - L - R)) / (list.length - 1)
  const avg = list.reduce((a, m) => a + Number(m.rating), 0) / list.length
  return (
    <div ref={ref}>
      <svg className="rc" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Rating de los últimos ${list.length} partidos`}>
        {[6, 7, 8, 9].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#2f2c29" /><text x={L - 8} y={y(v) + 4} fill="#9a948b" fontSize="11" textAnchor="end" fontFamily="Archivo">{v}</text></g>
        ))}
        <line x1={L} x2={W - R} y1={y(avg)} y2={y(avg)} stroke="#f28a12" strokeDasharray="5 5" opacity=".7" />
        <text x={W - R} y={y(avg) - 6} fill="#f28a12" fontSize="11" textAnchor="end" fontFamily="Archivo" fontWeight="800">Promedio {avg.toFixed(2)}</text>
        <path d={list.map((m, i) => `${i ? 'L' : 'M'}${x(i)},${y(Number(m.rating))}`).join(' ')} fill="none" stroke="#f4f3ef" strokeWidth="2.5" />
        {list.map((m, i) => {
          const [d, mo] = shortDate(m.fecha).split(' ')
          return (
            <g key={m.fixtureId || i}>
              <rect x={x(i) - 6} y={y(Number(m.rating)) - 6} width="12" height="12" fill={RES_COLOR[resultOf(m)] || '#9a948b'} stroke="#171615" strokeWidth="2">
                <title>{`${shortDate(m.fecha)} · ${m.condicion === 'V' ? 'en' : 'vs'} ${m.rival} ${m.gf}-${m.gc} · ${Number(m.rating).toFixed(1)}`}</title>
              </rect>
              <text x={x(i)} y={H - 22} fill="#9a948b" fontSize="10" textAnchor="middle" fontFamily="Archivo">{d}</text>
              <text x={x(i)} y={H - 9} fill="#9a948b" fontSize="10" textAnchor="middle" fontFamily="Archivo">{mo}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function LastMatch({ match, club, isDT }) {
  if (!match) return <div className="empty">Sin partidos sincronizados.</div>
  const home = match.condicion !== 'V'
  const rivalLogo = match.rivalLogo || teamLogoUrl(match.rivalId)
  const us = <div><Crest club={club} /><span className="tm">{club?.name || 'Su club'}</span></div>
  const them = <div>{rivalLogo ? <img src={rivalLogo} alt="" /> : <div className="ini">{initials(match.rival)}</div>}<span className="tm">{match.rival}</span></div>
  const pp = cellValue(match, pctPases)
  return (
    <div className="lm">
      <div className="meta">{[shortDate(match.fecha), String(match.fecha || '').slice(0, 4), match.competicion].filter(Boolean).join(' · ')}</div>
      <div className="sc">{home ? us : them}<div><b>{home ? match.gf : match.gc}–{home ? match.gc : match.gf}</b><small>Final</small></div>{home ? them : us}</div>
      {isDT ? null : match.sinDatos ? <p className="note">API-Football no publicó estadísticas por jugador para este partido.</p>
        : match.jugo === false ? <p className="note">No sumó minutos en este partido.</p> : (
          <>
            <div className="hl">
              <div><span>Rating</span><b style={{ color: 'var(--or)' }}>{num(match.rating) !== null ? Number(match.rating).toFixed(1) : '—'}</b></div>
              <div><span>Minutos</span><b>{dash(match.minutos)}{num(match.minutos) !== null && "'"}</b><span style={{ fontWeight: 600 }}>{match.titular === '1' ? 'Titular' : 'Suplente'}{match.posicion ? ` · ${match.posicion}` : ''}</span></div>
            </div>
            <div className="mini">
              {[['Goles', dash(match.goles)], ['Asist.', dash(match.asistencias)], ['Tiros', dash(match.tiros)], ['Al arco', dash(match.tirosArco)],
                ['Pases', dash(match.pases)], ['% pases', pp === null ? '—' : `${pp}%`], ['Quites', dash(match.quites)], ['Duelos G', num(match.duelos) ? `${dash(match.duelosG)}/${match.duelos}` : '—']]
                .map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
            </div>
          </>
        )}
    </div>
  )
}

function MatchLog({ player, stats, year, isDT }) {
  const [f, setF] = useState('todos')
  const [open, setOpen] = useState(null)
  const all = useMemo(() => [...seasonMatches(stats, year)].reverse(), [stats, year])
  const list = all.filter((m) => f === 'todos' || (f === 'jugo' ? m.jugo && num(m.minutos) : m.titular === '1'))
  return (
    <>
      <div className="lt">
        <div className="chips" role="group" aria-label="Filtrar partidos">
          {[['todos', 'Todos'], ['jugo', 'Jugó'], ['tit', 'Titular']].map(([k, l]) => <button type="button" key={k} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
        </div>
        <div className="r"><ExportMenu name={exportFileName(player.slug, 'partidos', year)} sheets={[{ sheet: `Partidos ${year}`, columns: MATCH_COLUMNS, rows: all }]} /></div>
      </div>
      {!list.length ? <div className="empty">Sin partidos guardados en {year}.</div> : (
        <div style={{ overflowX: 'auto', maxHeight: 560, overflowY: 'auto' }}>
          <table className="ml">
            <thead><tr><th>Fecha</th><th>Rival</th><th className="hm">Competición</th><th>Res.</th><th className="n hm">Min</th><th className="n">G</th><th className="n">A</th><th className="n">Rat</th></tr></thead>
            <tbody>
              {list.map((m, i) => {
                const k = String(m.fixtureId || `${m.fecha}-${i}`)
                const isOpen = open === k
                const played = m.jugo && num(m.minutos)
                const r = resultOf(m)
                const pp = cellValue(m, pctPases)
                const pd = cellValue(m, pctDuelos)
                const toggle = () => setOpen(isOpen ? null : k)
                return [
                  <tr key={k} className={`r${played ? '' : ' nj'}`} aria-expanded={isOpen} tabIndex={0} onClick={toggle} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } }}>
                    <td style={{ whiteSpace: 'nowrap' }}>{shortDate(m.fecha)}</td>
                    <td><b>{m.condicion === 'V' ? 'en' : 'vs'} {m.rival}</b></td>
                    <td className="hm" style={{ color: 'var(--mute)' }}>{m.competicion}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{r && <em className={`r-${r}`}>{r}</em>} <b style={{ font: '400 17px Anton' }}>{m.gf}-{m.gc}</b></td>
                    <td className="n hm">{played ? `${m.minutos}'` : '—'}</td>
                    <td className="n">{played ? dash(m.goles) : '—'}</td>
                    <td className="n">{played ? dash(m.asistencias) : '—'}</td>
                    <td className="n" style={{ color: 'var(--or)' }}>{num(m.rating) !== null ? Number(m.rating).toFixed(1) : '—'}</td>
                  </tr>,
                  isOpen && (
                    <tr className="det" key={`${k}-d`}><td colSpan={8}>
                      {played && !m.sinDatos ? (
                        <div className="dt">
                          {[['Condición', m.condicion === 'V' ? 'Visit.' : 'Local'], ['Titular', m.titular === '1' ? 'Sí' : 'No'], ['Posición', dash(m.posicion)], ['Minutos', dash(m.minutos)],
                            ['Rating', num(m.rating) !== null ? Number(m.rating).toFixed(1) : '—'], ['Goles', dash(m.goles)], ['Asist.', dash(m.asistencias)], ['Tiros', dash(m.tiros)], ['Al arco', dash(m.tirosArco)],
                            ['Pases', dash(m.pases)], ['P. clave', dash(m.pasesClave)], ['% pases', pp === null ? '—' : `${pp}%`], ['Quites', dash(m.quites)], ['Intercep.', dash(m.intercepciones)],
                            ['% duelos', pd === null ? '—' : `${pd}%`], ['Regates', dash(m.regates)], ['Amarillas', dash(m.amarillas)], ['Rojas', dash(m.rojas)]]
                            .map(([a, b]) => <div key={a}><span>{a}</span><b>{b}</b></div>)}
                        </div>
                      ) : <span style={{ color: 'var(--mute)' }}>{isDT ? 'Director técnico: sin estadísticas de jugador.' : m.sinDatos ? 'API-Football no publicó estadísticas por jugador para este partido.' : 'No sumó minutos en este partido.'}</span>}
                    </td></tr>
                  ),
                ]
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function CompleteHistory({ club, season, onDone }) {
  const toast = useToast()
  const [state, setState] = useState(null)
  if (!club?.apiTeamId) return null
  const run = async () => {
    setState('Pidiendo partidos…')
    try {
      for (let round = 0; round < 25; round++) {
        const res = await callApiFootball('history', { club: club.id, season }, { method: 'POST' })
        setState(`${res.total - res.remaining} de ${res.total} partidos`)
        if (!res.remaining) break
      }
      toast({ title: 'Historial completo', status: 'success', duration: 4000 })
      onDone?.()
    } catch (err) {
      toast({ title: 'No se pudo completar', description: err.message, status: 'error', duration: 6000 })
    } finally {
      setState(null)
    }
  }
  return <button type="button" className="btn o sm" onClick={run} disabled={Boolean(state)}>{state || `Completar historial ${season}`}</button>
}

function LinkBtn({ href, label, missing }) {
  if (href) return <a className="btn o" href={href} target="_blank" rel="noopener noreferrer">{label} ↗</a>
  return <button type="button" className="btn o" aria-disabled="true" title={missing}>{label} ↗</button>
}

function CargaModal({ player, controller, onClose }) {
  const closeRef = useRef(null)
  useEffect(() => {
    closeRef.current?.focus()
    const esc = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = prev }
  }, [onClose])
  return (
    <div className="fmodal" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="mb" role="dialog" aria-modal="true" aria-label={`Carga manual de ${player.name}`}>
        <div className="dh"><h2 className="t">Carga manual · {player.name}</h2><button type="button" ref={closeRef} className="x" aria-label="Cerrar" onClick={onClose}>×</button></div>
        <MatchEditor key={player.slug} controller={controller}
          deleteDescription={(slotLabel) => `Se va a borrar "${slotLabel}" de este jugador. La landing va a dejar de mostrarlo. Esta acción no se puede deshacer.`} />
      </div>
    </div>
  )
}

export default function PlayerDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  useRoster() // vuelve a dibujar con la ficha nueva después de "Editar jugador"
  const player = getPlayer(slug)
  const club = getClub(player?.clubId)
  const controller = usePlayerMatches(slug)
  const { stats, loading: statsLoading, reload: reloadStats } = usePlayerStats(slug)
  const [params, setParams] = useSearchParams()
  const edit = useEditPlayer(player)
  const password = useChangePassword()
  const { isPlayer: readOnly } = useAuth()
  const [pickedYear, setPickedYear] = useState(null)
  useEffect(() => setPickedYear(null), [slug])

  if (!player) {
    return (
      <NotFoundNotice
        title="Jugador no encontrado"
        description={<>No hay ningún jugador con el slug <Code fontSize="12px">{slug}</Code> en <Code fontSize="12px">src/data/players.js</Code>. Revisá la URL o sumá la entrada al archivo.</>}
        backTo="/jugadores" backLabel="Jugadores"
      />
    )
  }

  const carga = !readOnly && params.get('tab') === 'carga'
  const openCarga = () => setParams({ tab: 'carga' }, { replace: true })
  const closeCarga = () => setParams({}, { replace: true })

  const status = playerStatus(player, club, controller.matches)
  const nextLabel = nextMatchLabel(controller.matches?.next, club)
  const years = availableSeasons(stats)
  const latest = currentYear(stats)
  const year = pickedYear && years.includes(pickedYear) ? pickedYear : latest
  const apiSeason = stats.seasons[year] || (year === latest ? stats.season : null)
  const feed = seasonFeed(stats, year)
  const { totals: season } = fillSeason(apiSeason, feed)
  const prev = stats.seasons[year - 1]
  const hasStats = Boolean(player.apiPlayerId)
  const isDT = player.role === 'DT'
  const { landing, drive } = playerLinks(player)
  const mates = players.filter((p) => p.clubId && p.clubId === player.clubId && p.slug !== player.slug)
  const seasonYears = Object.keys(stats.seasons).map(Number).sort((a, b) => a - b)
  const spark = (k) => {
    const vals = seasonYears.filter((y) => y <= year).slice(-6).map((y) => num(stats.seasons[y]?.[k])).filter((v) => v !== null)
    if (vals.length < 2) return null
    const mx = Math.max(...vals); const mn = k === 'rating' ? Math.min(...vals) * 0.97 : 0
    return <div className="spk" aria-hidden="true">{vals.map((v, i) => <i key={i} style={{ height: `${Math.max(8, ((v - mn) / (mx - mn || 1)) * 100)}%` }} />)}</div>
  }
  const seasonRows = Object.entries(stats.seasons).map(([y, s]) => ({ ...s, temporada: String(y) }))
  const exportSheets = [
    { sheet: `Partidos ${year}`, columns: MATCH_COLUMNS, rows: seasonMatches(stats, year).reverse() },
    { sheet: 'Temporadas', columns: [{ key: 'temporada', label: 'Temporada', kind: 'text' }, ...SEASON_COLUMNS, ...PER90_COLUMNS], rows: seasonRows },
  ]
  const comps = season?.competiciones || []
  const pos = player.profile?.position || (isDT ? 'DT' : '')

  return (
    <div className="pg-fic">
      <div className="lay">
        <aside className="card rv">
          {!readOnly && (
            <div className="sw">
              <Link to={`/jugadores?j=${player.slug}`}>← Jugadores</Link>
              <select className="sel" aria-label="Ver otro jugador" value={player.slug} onChange={(e) => navigate(`/jugador/${e.target.value}`)}>
                {[...players].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </div>
          )}
          <div className="ph">
            <Face player={player} alt={player.name} />
            {pos && <span className="pos">{pos}</span>}
            {club && <Crest club={club} className="cr" alt={club.name} />}
          </div>
          <div className="in">
            <div className="club">{[club?.name || 'Sin club', club?.country].filter(Boolean).join(' · ')}</div>
            <h1 className="t">{player.name}</h1>
            <PersonalData profile={player.profile} layout="grid" onEdit={readOnly ? undefined : () => edit.open('profile')} />
            <div className="rs"><span className={`tag st-${status.id}`}>{status.label}</span> {status.reason}</div>
            <div className="acts">
              {readOnly && hasStats && !isDT && <StoryMaker player={player} club={club} stats={stats} disabled={statsLoading} />}
              {!readOnly && <button type="button" className="btn" onClick={openCarga}>Cargar resultado <span>→</span></button>}
              {!readOnly && club && <button type="button" className="btn o" onClick={() => navigate(`/club/${club.id}`)}>Cargar para todo el club <span>→</span></button>}
              <div className="two">
                <LinkBtn href={landing} label="Landing" missing="Falta la URL de la landing" />
                <LinkBtn href={drive} label="Fotos" missing="Falta la carpeta de Drive" />
              </div>
              <div className="two">
                {readOnly
                  ? <button type="button" className="btn o" onClick={password.open}>Contraseña</button>
                  : hasStats ? <button type="button" className="btn o" onClick={() => navigate(`/estadisticas?club=${player.clubId || ''}`)}>Comparar</button>
                    : <button type="button" className="btn o" onClick={() => edit.open()}>Editar</button>}
                {hasStats ? <ExportMenu name={exportFileName(player.slug, year)} sheets={exportSheets} isDisabled={statsLoading} label="Exportar" h="44px" w="100%" />
                  : !readOnly && <button type="button" className="btn o" onClick={() => navigate('/sincronizacion')}>Buscar ID</button>}
              </div>
              {!readOnly && hasStats && <button type="button" className="btn o" onClick={() => edit.open()} style={{ justifyContent: 'space-between' }}>Editar datos del jugador <span>✎</span></button>}
            </div>
          </div>
          <div className="cs">
            <h3 className="t">En su landing</h3>
            {[['Último', 'last', scoreline(controller.matches?.last)], ['Próximo', 'next', nextLabel]].map(([t, slot, v]) => {
              const src = slotSource(controller.matches?.[slot], club)
              return (
                <div className="sl" key={slot}>
                  <span>{t} · <span className={SRC_CLASS[src.id]}>{src.label}</span></span>
                  {!readOnly ? <button type="button" onClick={openCarga}>Editar</button> : <i />}
                  <b>{v || 'Sin cargar'}</b>
                </div>
              )
            })}
          </div>
          {!readOnly && mates.length > 0 && (
            <div className="cs">
              <h3 className="t">Compañeros</h3>
              <div className="mates">{mates.map((m) => <Link key={m.slug} to={`/jugador/${m.slug}`} title={m.name} aria-label={m.name}><Face player={m} /></Link>)}</div>
            </div>
          )}
        </aside>

        <div>
          <div className="bar0">
            <h2 className="t">Temporada {year}</h2>
            {years.length > 1 && (
              <div className="yseg" role="group" aria-label="Temporada">
                {years.slice(0, 3).map((y) => <button type="button" key={y} aria-pressed={y === year} onClick={() => setPickedYear(y)}>{y}</button>)}
              </div>
            )}
          </div>
          {!hasStats ? (
            <div className="empty">
              {readOnly ? 'Todavía no hay estadísticas cargadas para este perfil.'
                : isDT ? 'Los directores técnicos no tienen estadísticas de jugador. Sus partidos se cargan en «Cargar resultado».'
                  : 'Este jugador no tiene ID de API-Football, así que no se le sincronizan estadísticas. Buscalo en Sincronización → IDs de API-Football.'}
            </div>
          ) : statsLoading ? <div className="loading"><div style={{ display: 'grid', justifyItems: 'center' }}><i />Cargando estadísticas…</div></div> : !season ? (
            <div className="empty">Todavía no hay totales de {year}. Se cargan solos en la próxima sincronización.</div>
          ) : (
            <div className="bento">
              <div className="s12 kt rv">
                {[['Partidos', 'partidos'], ['Minutos', 'minutos', 0, true], ['Goles', 'goles'], ['Asistencias', 'asistencias'], ['Rating', 'rating', 2], ['Titular', 'titular']].map(([k, key, dec = 0, big]) => {
                  const d = delta(season[key], prev?.[key], year - 1, dec)
                  const v = num(season[key])
                  return (
                    <div key={k}>
                      <span>{k}</span>
                      <b style={key === 'rating' ? { color: 'var(--or)' } : undefined}>{v === null ? '—' : big ? fmtInt(v) : dec ? v.toFixed(dec) : v}</b>
                      <small style={{ color: d ? d.c : 'var(--mute)' }}>{d ? d.t : `Sin dato de ${year - 1}`}</small>
                      {spark(key)}
                    </div>
                  )
                })}
              </div>
              <div className="s7 box rv">
                <div className="bh"><div><h2 className="t">Rating partido a partido</h2><p>Últimos 12 · el color es el resultado</p></div>{!readOnly && <CompleteHistory club={club} season={year} onDone={reloadStats} />}</div>
                <RatingChart matches={feed} />
              </div>
              <div className="s5 box rv">
                <div className="bh"><h2 className="t">Último partido</h2>{stats.last?.source === 'api' && <span className="tag s-auto">Automático</span>}</div>
                <LastMatch match={lastMatchOf(stats)} club={club} isDT={isDT} />
              </div>
              {AREAS.map(([t, rows]) => (
                <div className="s3 box cmpb rv" key={t}>
                  <div className="bh"><h2 className="t" style={{ fontSize: 22 }}>{t}</h2>{prev && <span className="lgd"><span><i />{year}</span><span><i className="o" />{year - 1}</span></span>}</div>
                  {rows.map(([l, k, u]) => {
                    const v = areaVal(season, k)
                    const w = areaVal(prev, k)
                    const mx = Math.max(v || 0, w || 0) || 1
                    const p = u ? null : per90(v, season.minutos)
                    return (
                      <div className="row" key={k}>
                        <span>{l}{!u && p !== null && <span className="p9"> · {p.toFixed(2)} c/90&apos;</span>}</span>
                        <b>{v === null ? '—' : `${v}${u || ''}`}</b>
                        <div className="bb"><i style={{ width: `${((v || 0) / mx) * 100}%` }} />{w !== null && <i className="o" style={{ width: `${(w / mx) * 100}%` }} />}</div>
                      </div>
                    )
                  })}
                </div>
              ))}
              <div className="s12 box rv">
                <div className="bh"><div><h2 className="t">Partidos {year}</h2><p>Tocá uno para ver su planilla</p></div></div>
                <MatchLog key={`${slug}-${year}`} player={player} stats={stats} year={year} isDT={isDT} />
              </div>
              {comps.length > 0 && (
                <div className="s6 box rv" style={{ paddingBottom: 18 }}>
                  <div className="bh"><h2 className="t">Por competición</h2></div>
                  <div className="cmp h"><span>Competición</span><span>PJ</span><span>G</span><span>A</span><span className="hm">Min</span><span className="hm">Rating</span></div>
                  {comps.map((c) => (
                    <div className="cmp" key={`${c.nombre}-${c.club}`}>
                      <span style={{ fontWeight: 700 }}>{c.nombre}{c.club && <span style={{ display: 'block', color: 'var(--mute)', fontWeight: 500, fontSize: 12 }}>{c.club}</span>}</span>
                      <b>{c.partidos ?? 0}</b><b>{c.goles ?? 0}</b><b>{c.asistencias ?? 0}</b><b className="hm">{fmtInt(c.minutos ?? 0)}</b>
                      <b className="hm" style={{ color: 'var(--or)' }}>{num(c.rating) !== null ? Number(c.rating).toFixed(2) : '—'}</b>
                    </div>
                  ))}
                </div>
              )}
              <div className={`${comps.length ? 's6' : 's12'} box rv`}>
                <div className="bh"><h2 className="t">Temporadas</h2><ExportMenu name={exportFileName(player.slug, 'temporadas')} sheets={[exportSheets[1]]} /></div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="stt">
                    <thead><tr><th>Año</th><th>PJ</th><th>Min</th><th>G</th><th>A</th><th>Rat</th></tr></thead>
                    <tbody>
                      {[...seasonYears].reverse().map((y) => {
                        const s = stats.seasons[y]
                        return (
                          <tr key={y} className={y === year ? 'cur' : ''}>
                            <td>{y}</td><td>{dash(s.partidos)}</td><td>{dash(s.minutos, fmtInt)}</td><td>{dash(s.goles)}</td><td>{dash(s.asistencias)}</td>
                            <td style={{ color: 'var(--or)' }}>{dash(s.rating, (v) => Number(v).toFixed(2))}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {!readOnly && edit.drawer}
      {readOnly && password.modal}
      {carga && <CargaModal player={player} controller={controller} onClose={closeCarga} />}
    </div>
  )
}
