import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { players } from '../data/players'
import { clubs } from '../data/clubs'
import { usePanelRows } from '../hooks/usePlayerStats'
import { useSyncAll } from '../lib/syncContext'
import { weekMatches, lastApiUpdate, relativeTime, formatTime, scoreline, MATCH_BADGES, DAY_SHORT } from '../lib/homeData'
import { matchesQuery } from '../components/home/PlayerSearch'
import { Face, Crest, Lupa, Loading, STATUS, longDate, DAY_LONG } from '../components/d/bits'
import '../styles/pages/home.css'

// ─── HOME D "CONTROL OSCURO" ─────────────────────────────────────
// Buscador con ⌘K, cuatro números que llevan a lo que hay que hacer,
// la agenda de la semana, lo que requiere atención, el ranking de la
// temporada y la tabla de jugadores. Tocar un jugador abre su ficha
// rápida al costado (abajo en el celular). Todo sale de Firestore.

const METRICS = [
  { id: 'rating', label: 'Puntuación', fmt: (v) => Number(v).toFixed(2), floor: 6 },
  { id: 'goles', label: 'Goles', fmt: String, floor: 0 },
  { id: 'asistencias', label: 'Asist.', fmt: String, floor: 0 },
  { id: 'minutos', label: 'Minutos', fmt: (v) => Number(v).toLocaleString('es-AR'), floor: 0 },
]
const SORTS = [
  { id: 'partidos', label: 'PJ' },
  { id: 'goles', label: 'G' },
  { id: 'asistencias', label: 'A' },
  { id: 'rating', label: 'PUNT.' },
]
const FILTERS = [['todos', 'Todos'], ['ok', 'Al día'], ['rev', 'Para revisar']]
const BADGE = { ...Object.fromEntries(Object.entries(MATCH_BADGES).map(([k, v]) => [k, v.label])) }
const dash = (v, f) => (v === null || v === undefined || v === '' ? '—' : f ? f(v) : v)

function Search({ rows, onPick }) {
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const ref = useRef(null)
  const list = useMemo(() => (q.trim() ? rows.filter((r) => matchesQuery(r, q) || (r.club?.country || '').toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : []), [rows, q])
  useEffect(() => {
    const key = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus() } }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  useEffect(() => setHi(0), [q])
  const pick = (r) => { setQ(''); onPick(r.player.slug) }
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, list.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)) }
    if (e.key === 'Enter' && list[hi]) pick(list[hi])
    if (e.key === 'Escape') setQ('')
  }
  return (
    <div className="search">
      <Lupa />
      <input ref={ref} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
        placeholder="Buscar jugador, club o país" autoComplete="off" aria-label="Buscar jugador" />
      <kbd>⌘K</kbd>
      {q.trim() && (
        <div className="results" role="listbox">
          {list.length ? list.map((r, i) => (
            <button type="button" key={r.player.slug} className={i === hi ? 'hi' : ''} onMouseEnter={() => setHi(i)} onClick={() => pick(r)}>
              <Face player={r.player} />
              <span>{r.player.name}<small>{[r.club?.name, r.club?.country].filter(Boolean).join(' · ')}</small></span>
            </button>
          )) : <div style={{ padding: 12, color: 'var(--mute)' }}>Nadie coincide con esa búsqueda.</div>}
        </div>
      )}
    </div>
  )
}

function Agenda({ week }) {
  const todayIdx = week.findIndex((d) => d.day.toDateString() === new Date().toDateString())
  const [sel, setSel] = useState(Math.max(todayIdx, 0))
  const total = week.reduce((a, d) => a + d.matches.length, 0)
  const first = week[0].day
  const last = week[6].day
  const items = week.slice(sel).flatMap((d, i) => d.matches.map((m) => ({ ...m, other: i > 0 }))).slice(0, 6)
  return (
    <section className="box rv o1" aria-label="Agenda de la semana">
      <div className="bh"><div><h2 className="t">Agenda de la semana</h2>
        <p>{`Lunes ${first.getDate()} a domingo ${last.getDate()} · ${total} ${total === 1 ? 'partido' : 'partidos'}`}</p></div></div>
      <div className="days" role="group" aria-label="Día">
        {week.map((d, i) => (
          <button type="button" key={i} aria-pressed={i === sel} className={i === todayIdx ? 'today' : ''} onClick={() => setSel(i)}
            aria-label={`${DAY_LONG[d.day.getDay()]} ${d.day.getDate()}: ${d.matches.length} partidos`}>
            <span>{i === todayIdx ? 'Hoy' : DAY_SHORT[d.day.getDay()]}</span>
            <b>{d.day.getDate()}</b>
            <i>{d.matches.slice(0, 4).map((m) => <u key={m.key} />)}</i>
          </button>
        ))}
      </div>
      <div className="tl">
        {items.length ? items.map((m) => {
          const s = m.match
          const played = s.home_score !== null && s.home_score !== undefined && s.home_score !== ''
          const time = s.match_time || formatTime(m.date)
          return (
            <div className="ev" key={m.key}>
              <time>{m.other ? `${DAY_SHORT[m.date.getDay()]} ${time}` : time}</time>
              <Crest club={m.club} className="cr" />
              <div>
                <div className="mt">{s.home_team} {played ? <b>{s.home_score}-{s.away_score}</b> : <small>vs</small>} {s.away_team}</div>
                <div className="faces">{m.players.map((p) => <Face key={p.slug} player={p} alt={p.name} />)}</div>
              </div>
              <div className="side2">
                <span className={`tag t-${m.status}`}>{BADGE[m.status]}</span>
                {(m.status === 'manual' || m.status === 'bloq') && m.club && <Link className="act" to={`/club/${m.club.id}`}>Cargar</Link>}
              </div>
            </div>
          )
        }) : <div className="empty">Sin partidos {sel === todayIdx ? 'desde hoy' : 'desde ese día'} en esta semana.</div>}
      </div>
    </section>
  )
}

function Attention({ rows, counts, onOpen }) {
  const rev = rows.filter((r) => r.status.id === 'rev')
  const R = 34
  const L = 2 * Math.PI * R
  const ok = counts.total ? counts.ok / counts.total : 0
  const rv = counts.total ? counts.rev / counts.total : 0
  return (
    <section className="box rv o2" aria-label="Requieren atención">
      <div className="bh"><div><h2 className="t">Requieren atención</h2><p>Lo que la sincronización no resuelve sola</p></div></div>
      <div className="donut">
        <svg width="90" height="90" viewBox="0 0 90 90" aria-hidden="true">
          <circle cx="45" cy="45" r={R} fill="none" stroke="#2f2c29" strokeWidth="12" />
          <circle cx="45" cy="45" r={R} fill="none" stroke="var(--ok)" strokeWidth="12" strokeDasharray={`${ok * L} ${L}`} transform="rotate(-90 45 45)" />
          <circle cx="45" cy="45" r={R} fill="none" stroke="var(--or)" strokeWidth="12" strokeDasharray={`${rv * L} ${L}`} strokeDashoffset={-ok * L} transform="rotate(-90 45 45)" />
          <text x="45" y="51" textAnchor="middle" fontFamily="Anton" fontSize="22" fill="#f4f3ef">{Math.round(ok * 100)}%</text>
        </svg>
        <div className="legend">
          <span><i style={{ background: 'var(--ok)' }} />{counts.ok} landings al día</span>
          <span><i style={{ background: 'var(--or)' }} />{counts.rev} para revisar</span>
          {counts.dt > 0 && <span><i style={{ background: '#5a554e' }} />{counts.dt} {counts.dt === 1 ? 'director técnico' : 'directores técnicos'}</span>}
        </div>
      </div>
      <div className="att">
        {rev.length ? rev.map((r) => (
          <button type="button" className="at" key={r.player.slug} onClick={() => onOpen(r.player.slug)}>
            <Face player={r.player} />
            <div><b>{r.player.name}</b><p>{r.status.reason}</p><span className="tag t-bloq">Resolver →</span></div>
          </button>
        )) : <div className="empty" style={{ marginTop: 12 }}>Nada pendiente: todas las landings se actualizan solas.</div>}
      </div>
    </section>
  )
}

function Ranking({ rows, onOpen }) {
  const [metricId, setMetricId] = useState('rating')
  const metric = METRICS.find((m) => m.id === metricId)
  const season = useMemo(() => {
    const ys = rows.map((r) => r.stats.season?.temporada).filter(Boolean)
    return ys.length ? Math.max(...ys) : new Date().getFullYear()
  }, [rows])
  const leaders = useMemo(() => {
    const list = rows
      .filter((r) => r.stats.season?.temporada === season && r.stats.season[metric.id] !== null && r.stats.season[metric.id] !== undefined)
      .map((r) => ({ ...r, value: Number(r.stats.season[metric.id]) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
    const top = list[0]?.value || 1
    return list.map((r) => ({ ...r, pct: Math.max(0.06, (r.value - metric.floor) / Math.max(top - metric.floor, 0.01)) }))
  }, [rows, metric, season])
  return (
    <section className="box rv o3" aria-label="Ranking de la temporada">
      <div className="bh">
        <h2 className="t">Temporada {season}</h2>
        <div className="segc" role="tablist" aria-label="Estadística del ranking">
          {METRICS.map((m) => <button type="button" key={m.id} role="tab" aria-selected={m.id === metricId} onClick={() => setMetricId(m.id)}>{m.label}</button>)}
        </div>
      </div>
      <div key={metricId}>
        {leaders.length ? leaders.map((r, i) => (
          <button type="button" className="rk" key={r.player.slug} onClick={() => onOpen(r.player.slug)}>
            <span className="i">{i + 1}</span>
            <Face player={r.player} />
            <div><div className="nm">{r.player.name} <span>· {r.club?.name}</span></div><div className="bar"><i style={{ width: `${r.pct * 100}%` }} /></div></div>
            <span className="v">{metric.fmt(r.value)}</span>
          </button>
        )) : <div className="empty">Todavía no hay estadísticas de la temporada.</div>}
      </div>
      <Link className="more" to="/estadisticas">Comparar todos en Estadísticas →</Link>
    </section>
  )
}

function PlayersTable({ rows, filter, setFilter, selected, onOpen, tableRef }) {
  const [sort, setSort] = useState('rating')
  const list = useMemo(() => rows
    .filter((r) => filter === 'todos' || r.status.id === filter)
    .sort((a, b) => (b.stats.season?.[sort] ?? -1) - (a.stats.season?.[sort] ?? -1)), [rows, filter, sort])
  return (
    <section className="box rv o4" aria-label="Jugadores" ref={tableRef}>
      <div className="bh">
        <div><h2 className="t">Jugadores <span style={{ color: 'var(--mute)' }}>{list.length}</span></h2></div>
        <div className="segc" role="group" aria-label="Filtrar por estado">
          {FILTERS.map(([id, label]) => <button type="button" key={id} aria-selected={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
        </div>
      </div>
      <table className="stack">
        <thead><tr><th>Jugador</th><th>Club</th><th>Próximo</th><th>Estado</th>
          {SORTS.map((s) => <th className="num" key={s.id}><button type="button" aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>{s.label}{sort === s.id ? ' ↓' : ''}</button></th>)}
        </tr></thead>
        <tbody>
          {list.map((r) => {
            const s = r.stats.season
            const st = STATUS[r.status.id]
            const [when, vs] = (r.nextLabel || '').split(' · ')
            return (
              <tr key={r.player.slug} className={selected === r.player.slug ? 'sel' : ''} tabIndex={0}
                onClick={() => onOpen(r.player.slug)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(r.player.slug) }}>
                <td className="pc"><div className="pl"><Face player={r.player} /><div><b>{r.player.name}</b><small>{r.club?.name || 'Sin club'}</small></div></div></td>
                <td className="cl"><div className="cr2"><Crest club={r.club} />{r.club?.country}</div></td>
                <td className="nx">{r.nextLabel ? <>{vs ? when : ''}<br /><span style={{ color: 'var(--mute)' }}>{vs || when}</span></> : <span style={{ color: 'var(--mute)' }}>Sin cargar</span>}</td>
                <td><span className="st" style={{ color: st.color }}><i style={{ background: st.color }} />{st.label}</span></td>
                <td className="num" data-l="PJ">{dash(s?.partidos)}</td>
                <td className="num" data-l="G">{dash(s?.goles)}</td>
                <td className="num" data-l="A">{dash(s?.asistencias)}</td>
                <td className="num" data-l="RAT">{dash(s?.rating, (v) => Number(v).toFixed(2))}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!list.length && <div className="empty">Nadie en este filtro.</div>}
    </section>
  )
}

function Sheet({ row, onClose }) {
  const navigate = useNavigate()
  const closeRef = useRef(null)
  useEffect(() => { if (row) closeRef.current?.focus() }, [row])
  const p = row?.player
  const s = row?.stats.season
  const st = row ? STATUS[row.status.id] : null
  return (
    <>
      <div className={`scrim${row ? ' open' : ''}`} onClick={onClose} />
      <aside className={`sheet${row ? ' open' : ''}`} aria-label="Ficha rápida" aria-hidden={!row}>
        {row && (
          <>
            <div className="hd"><Face player={p} /><button type="button" ref={closeRef} className="x" aria-label="Cerrar" onClick={onClose}>×</button></div>
            <div className="bd">
              <div className="cr2" style={{ color: 'var(--mute)', fontSize: 13 }}><Crest club={row.club} />{[row.club?.name, row.club?.competition].filter(Boolean).join(' · ')}</div>
              <h3>{p.name}</h3>
              {s && (
                <div className="mini">
                  {[['PJ', dash(s.partidos)], ['Goles', dash(s.goles)], ['Asist.', dash(s.asistencias)], ['Puntuación', dash(s.rating, (v) => Number(v).toFixed(2))],
                    ['Minutos', dash(s.minutos, (v) => Number(v).toLocaleString('es-AR'))], ['G+A', (Number(s.goles) || 0) + (Number(s.asistencias) || 0)]].map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
                </div>
              )}
              <div className="kv">
                <div><span>Último</span><b>{scoreline(row.matches?.last) || 'Sin datos'}</b></div>
                <div><span>Próximo</span><b>{row.nextLabel || 'Sin cargar'}</b></div>
                <div><span>Estado</span><b style={{ color: st.color }}>{row.status.reason}</b></div>
              </div>
              <div className="btns">
                <button type="button" className="btn" onClick={() => navigate(`/jugador/${p.slug}`)}>Ver ficha</button>
                <button type="button" className="btn o" onClick={() => navigate(`/jugador/${p.slug}?tab=carga`)}>Cargar resultado</button>
              </div>
            </div>
          </>
        )}
      </aside>
    </>
  )
}

export default function HomePage() {
  const navigate = useNavigate()
  const { lastRunAt } = useSyncAll()
  const { rows, loading } = usePanelRows(lastRunAt?.getTime())
  const [picked, setPicked] = useState(null)
  const [filter, setFilter] = useState('todos')
  const tableRef = useRef(null)

  const week = useMemo(() => weekMatches(rows), [rows])
  const updated = useMemo(() => lastApiUpdate(rows), [rows])
  const counts = useMemo(() => {
    const c = { total: rows.length, ok: 0, rev: 0, dt: 0 }
    rows.forEach((r) => { c[r.status.id] += 1 })
    return c
  }, [rows])
  const all = week.flatMap((d) => d.matches)
  const played = all.filter((m) => m.status === 'jugado').length
  const manualClubs = useMemo(() => {
    const used = new Set(players.map((p) => p.clubId))
    return clubs.filter((c) => used.has(c.id) && !c.apiTeamId)
  }, [])
  const clubCount = new Set(players.map((p) => p.clubId).filter(Boolean)).size

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') setPicked(null) }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])

  const showRev = () => {
    setFilter('rev')
    tableRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  }
  const pickedRow = rows.find((r) => r.player.slug === picked)
  const title = longDate()

  return (
    <div className="pg-home">
      <div className="top"><Search rows={rows} onPick={setPicked} /></div>
      <div className="hello rv">
        <div>
          <h1 className="t">{title.charAt(0).toUpperCase() + title.slice(1)}</h1>
          <p>{players.length} jugadores en {clubCount} clubes · {all.length} {all.length === 1 ? 'partido' : 'partidos'} esta semana</p>
        </div>
        {updated && <span className="pill"><span className="dot" />API-Football {relativeTime(updated)}</span>}
      </div>

      {loading ? <Loading label="Cargando partidos y estadísticas…" /> : (
        <>
          <div className="kpis rv">
            <button type="button" className="kpi" onClick={() => { setFilter('todos'); tableRef.current?.scrollIntoView({ block: 'start' }) }}>
              <span>Jugadores</span><b className="t">{counts.total}</b>
              <div className="kseg"><i style={{ flex: counts.ok, background: 'var(--ok)' }} /><i style={{ flex: counts.rev, background: 'var(--or)' }} /><i style={{ flex: counts.dt, background: '#5a554e' }} /></div>
              <small>{counts.ok} al día · {counts.rev} revisar{counts.dt ? ` · ${counts.dt} DT` : ''}</small>
            </button>
            <button type="button" className={`kpi${counts.rev ? ' alert' : ''}`} onClick={showRev}>
              <span>Para revisar</span><b className="t">{counts.rev}</b><small>{counts.rev ? 'Necesitan algo a mano' : 'Nada pendiente'}</small>
            </button>
            <button type="button" className="kpi" onClick={() => document.querySelector('.pg-home [aria-label="Agenda de la semana"]')?.scrollIntoView({ block: 'start' })}>
              <span>Partidos esta semana</span><b className="t">{all.length}</b><small>{played} {played === 1 ? 'jugado' : 'jugados'} · {all.length - played} por jugar</small>
            </button>
            <button type="button" className="kpi" onClick={() => navigate('/clubes')}>
              <span>Cargar a mano</span><b className="t" style={{ color: manualClubs.length ? 'var(--bad)' : undefined }}>{manualClubs.length}</b><small>Clubes sin ID de API</small>
            </button>
          </div>

          <div className="bento">
            <div className="c8 col">
              <Agenda week={week} />
              <PlayersTable rows={rows} filter={filter} setFilter={setFilter} selected={picked} onOpen={setPicked} tableRef={tableRef} />
            </div>
            <div className="c4 col">
              <Attention rows={rows} counts={counts} onOpen={setPicked} />
              <Ranking rows={rows} onOpen={setPicked} />
            </div>
          </div>
        </>
      )}
      <Sheet row={pickedRow} onClose={() => setPicked(null)} />
    </div>
  )
}
