import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { usePanelRows } from '../hooks/usePlayerStats'
import { useSyncAll } from '../lib/syncContext'
import { playerLinks } from '../data/players'
import { matchesQuery } from '../components/home/PlayerSearch'
import { useEditPlayer } from '../components/players/EditPlayerDrawer'
import { useDeletePlayer, DeletedPlayers } from '../components/players/DeletePlayer'
import PersonalData from '../components/players/PersonalData'
import { CoachStrip } from '../components/players/CoachNumbers'
import { currentCoach, dash, fmtInt, num, per90, recentForm, resultOf, rivalLabel, shortDate, slotSource, slotView } from '../lib/profileData'
import { Face, Crest, Lupa, Loading } from '../components/d/bits'
import '../styles/pages/players.css'

// ─── JUGADORES J1 "LISTA Y FICHA" ────────────────────────────────
// A la izquierda todos los jugadores agrupados por club, con buscador
// y filtro; a la derecha el elegido: temporada, forma reciente, lo que
// muestra su landing y sus compañeros. El elegido va en la URL (?j=).

const FILTERS = [['todos', 'Todos'], ['ok', 'Al día'], ['rev', 'Para revisar']]
const STATUS_CLASS = { ok: 'st-ok', rev: 'st-rev', dt: 'st-dt' }
const SRC_CLASS = { auto: 's-auto', bloq: 's-bloq', manual: 's-manual', vacio: 's-vacio' }

function Roster({ rows, selected, onSelect }) {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('todos')
  const { groups, shown } = useMemo(() => {
    let list = rows.filter((r) => matchesQuery(r, q))
    if (filter !== 'todos') list = list.filter((r) => r.status.id === filter)
    const by = new Map()
    list.forEach((r) => {
      const key = r.club?.id || '_'
      if (!by.has(key)) by.set(key, { club: r.club, rows: [] })
      by.get(key).rows.push(r)
    })
    const out = [...by.values()]
      .sort((a, b) => (a.club?.name || 'zz').localeCompare(b.club?.name || 'zz', 'es'))
      .map((g) => ({ ...g, rows: g.rows.sort((a, b) => a.player.name.localeCompare(b.player.name, 'es')) }))
    return { groups: out, shown: list.length }
  }, [rows, q, filter])

  return (
    <aside className="roster rv" aria-label="Lista de jugadores">
      <div className="rh">
        <h1 className="t">Jugadores <small>{shown} de {rows.length}</small></h1>
        <button type="button" className="btn" onClick={() => navigate('/jugadores/nuevo')}>+ Nuevo jugador</button>
        <div className="field"><Lupa /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar jugador o club" aria-label="Buscar jugador o club" /></div>
        <div className="chips" role="group" aria-label="Filtrar por estado">
          {FILTERS.map(([id, label]) => <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
        </div>
      </div>
      <div className="list">
        {groups.map((g) => (
          <div key={g.club?.id || 'sin-club'}>
            <div className="grp"><Crest club={g.club} />{g.club?.name || 'Sin club'}<span>{g.rows.length}</span></div>
            {g.rows.map((r) => (
              <button type="button" className="it" key={r.player.slug} aria-pressed={r.player.slug === selected} onClick={() => onSelect(r.player.slug)}>
                <Face player={r.player} />
                <span><b>{r.player.name}</b><small>{r.nextLabel ? `Próx: ${r.nextLabel}` : 'Sin próximo partido'}</small></span>
                <i className={STATUS_CLASS[r.status.id]} style={{ background: 'currentColor' }} title={r.status.label} />
              </button>
            ))}
          </div>
        ))}
        {!groups.length && <div className="empty" style={{ margin: 16 }}>Nadie coincide con la búsqueda.</div>}
      </div>
      <DeletedPlayers onRestored={onSelect} />
    </aside>
  )
}

function LinkBtn({ href, label, missing }) {
  if (href) return <a className="btn o" href={href} target="_blank" rel="noopener noreferrer">{label} ↗</a>
  return <button type="button" className="btn o" aria-disabled="true" title={missing}>{label} ↗</button>
}

function Detail({ row, mates, onSelect, detailRef }) {
  const navigate = useNavigate()
  const { player, club, stats, matches, status } = row
  const s = stats.season
  const year = s?.temporada || new Date().getFullYear()
  const isDT = player.role === 'DT'
  const coach = isDT ? currentCoach(stats, club) : null
  const edit = useEditPlayer(player)
  const del = useDeletePlayer(player, { onDeleted: () => navigate('/jugadores', { replace: true }) })
  const { landing, drive } = playerLinks(player)
  const form = isDT ? (coach?.partidos || []).slice(-5) : recentForm(stats, 5)
  const rated = form.filter((m) => num(m.rating) !== null)
  const avg = rated.length ? rated.reduce((a, m) => a + Number(m.rating), 0) / rated.length : null
  const cnt = (r) => form.filter((m) => resultOf(m) === r).length
  const p90 = (k) => { const v = per90(s?.[k], s?.minutos); return v === null ? '—' : v.toFixed(2) }
  const cargar = () => navigate(`/jugador/${player.slug}?tab=carga`)

  return (
    <section className="detail" ref={detailRef} aria-live="polite" key={player.slug}>
      <article className="hero rv">
        <Face player={player} alt={player.name} />
        <div className="in">
          <div className="club"><Crest club={club} />{[club?.name || 'Sin club', club?.competition, club?.country].filter(Boolean).join(' · ')}</div>
          <h2 className="t">{player.name}</h2>
          <PersonalData profile={player.profile} onEdit={() => edit.open('profile')} />
          <div className="status"><span className={`tag ${STATUS_CLASS[status.id]}`}>{status.label}</span>{status.reason}</div>
          <div className="acts">
            <button type="button" className="btn" onClick={() => navigate(`/jugador/${player.slug}`)}>Ver estadísticas completas →</button>
            <button type="button" className="btn o" onClick={cargar}>Cargar resultado</button>
            <LinkBtn href={landing} label="Landing" missing="Falta la URL de la landing: cargala en Editar" />
            <LinkBtn href={drive} label="Fotos" missing="Falta la carpeta de Drive: cargala en Editar" />
            <button type="button" className="btn o" onClick={() => edit.open()}>Editar</button>
            <button type="button" className="btn d" onClick={del.open}>Borrar</button>
          </div>
        </div>
        {edit.drawer}
        {del.dialog}
      </article>

      <div className="sh2 rv">
        <h2 className="t">{isDT ? 'Con su equipo' : `Temporada ${year}`}</h2>
        {(coach || s)?.updated_at && <span className="note" style={{ margin: 0 }}>API-Football · actualizado {new Date((coach || s).updated_at).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}</span>}
      </div>
      {coach ? <CoachStrip coach={coach} /> : !isDT && player.apiPlayerId && s ? (
        <div className="strip rv">
          {[
            ['Partidos', dash(s.partidos), num(s.titular) !== null ? `${s.titular} de titular` : ''],
            ['Minutos', dash(s.minutos, fmtInt), num(s.minutos) && num(s.partidos) ? `${Math.round(s.minutos / s.partidos)}' por partido` : ''],
            ['Goles', dash(s.goles), `${p90('goles')} cada 90'`, true],
            ['Asistencias', dash(s.asistencias), `${p90('asistencias')} cada 90'`, true],
            ['Puntuación', dash(s.rating, (x) => Number(x).toFixed(2)), 'Promedio', true],
            ['Precisión', dash(s.precisionPases, (x) => `${Math.round(x)}%`), 'De pases'],
          ].map(([k, v, sub, a]) => <div key={k}><span>{k}</span><b className={a ? 'a' : ''}>{v}</b><small>{sub}</small></div>)}
        </div>
      ) : (
        <div className="empty rv">
          {player.role === 'DT'
            ? 'Todavía no hay números de este DT con su equipo. Se cargan en la sincronización, si el equipo tiene ID de API-Football.'
            : !player.apiPlayerId
              ? 'No tiene ID de API-Football, así que no se le sincronizan estadísticas. Buscalo en Sincronización → IDs de API-Football.'
              : 'Todavía no hay totales de la temporada. Se cargan solos en la próxima sincronización.'}
        </div>
      )}

      {form.length > 0 && (
        <>
          <div className="sh2 rv">
            <div><h2 className="t">Forma reciente</h2><span className="sub">Últimos {form.length} partidos de {club?.name || 'su club'}, del más viejo al más reciente</span></div>
            <div className="pills">
              <span className="tag"><b className="r-G">{cnt('G')} G</b>·<b className="r-E">{cnt('E')} E</b>·<b className="r-P">{cnt('P')} P</b></span>
              {avg !== null && <span className="tag">Puntuación media <b style={{ color: 'var(--or)' }}>{avg.toFixed(1)}</b></span>}
            </div>
          </div>
          <div className="form rv">
            {form.map((m, i) => {
              const r = resultOf(m)
              const rating = num(m.rating)
              return (
                <div className="fm" key={m.fixtureId || `${m.fecha}-${i}`}>
                  <div className="d"><span>{shortDate(m.fecha)}</span>{i === form.length - 1 && <span style={{ color: 'var(--or)' }}>Último</span>}</div>
                  <div className={`sc r-${r}`}><em>{r}</em><b>{m.gf}-{m.gc}</b></div>
                  <div className="rv2">{rivalLabel(m)}</div>
                  {!isDT && <div className="rt"><span>Puntuación</span><b style={rating >= 7.5 ? { color: 'var(--or)' } : undefined}>{rating !== null ? rating.toFixed(1) : m.jugo === false ? 'No jugó' : 'S/D'}</b></div>}
                  {!isDT && <div className="bar"><i style={{ width: `${rating !== null ? Math.max(0, Math.min(100, ((rating - 5.5) / 3.5) * 100)) : 0}%` }} /></div>}
                </div>
              )
            })}
          </div>
        </>
      )}

      <div className="sh2 rv"><div><h2 className="t">Así se ve en su landing</h2><span className="sub">Los dos partidos que muestra su landing en este momento</span></div></div>
      <div className="slots rv">
        {[['last', 'Último partido'], ['next', 'Próximo partido']].map(([slot, title]) => {
          const m = matches?.[slot]
          const src = slotSource(m, club)
          const view = slotView(m)
          return (
            <div className="slot" key={slot}>
              <div className="hd"><span>{title}</span><span className={`tag ${SRC_CLASS[src.id]}`}>{src.label}</span></div>
              {view ? (
                <div className="m">
                  {view.homeShield && <img src={view.homeShield} alt="" />}
                  <div><b>{view.title}</b>{view.meta && <small>{view.meta}</small>}</div>
                  {view.awayShield && <img src={view.awayShield} alt="" style={{ marginLeft: 'auto' }} />}
                </div>
              ) : <div style={{ color: 'var(--mute)' }}>Sin partido cargado.</div>}
              <div className="ft"><span>{src.help}</span><button type="button" className="btn o sm" onClick={cargar} aria-label={`Editar ${title.toLowerCase()}`}>Editar</button></div>
            </div>
          )
        })}
      </div>

      {mates.length > 0 && (
        <div className="mates rv">
          <span>También en {club?.name}</span>
          {mates.map((m) => <button type="button" key={m.slug} onClick={() => onSelect(m.slug)}><Face player={m} />{m.name}</button>)}
        </div>
      )}
    </section>
  )
}

export default function PlayersPage() {
  const { lastRunAt } = useSyncAll()
  const { rows, loading } = usePanelRows(lastRunAt?.getTime())
  const [params, setParams] = useSearchParams()
  const detailRef = useRef(null)
  const picked = useRef(false)

  const sorted = useMemo(() => [...rows].sort((a, b) => (a.club?.name || 'zz').localeCompare(b.club?.name || 'zz', 'es') || a.player.name.localeCompare(b.player.name, 'es')), [rows])
  const selected = params.get('j') || sorted[0]?.player.slug
  const row = rows.find((r) => r.player.slug === selected) || sorted[0]
  const mates = row ? rows.filter((r) => r.club?.id && r.club.id === row.club?.id && r.player.slug !== row.player.slug).map((r) => r.player) : []

  const select = (slug) => { picked.current = true; setParams({ j: slug }, { replace: true }) }
  useEffect(() => {
    if (picked.current && window.innerWidth < 980) {
      detailRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    }
  }, [selected])

  return (
    <div className="pg-jug">
      {loading ? <Loading label="Cargando jugadores…" /> : (
        <div className="lay">
          <Roster rows={rows} selected={row?.player.slug} onSelect={select} />
          {row ? <Detail row={row} mates={mates} onSelect={select} detailRef={detailRef} /> : <div className="empty">Todavía no hay jugadores.</div>}
        </div>
      )}
    </div>
  )
}
