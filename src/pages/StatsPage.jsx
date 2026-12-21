import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAllPlayersStats } from '../hooks/usePlayerStats'
import { getClubsWithPlayers, players } from '../data/players'
import { availableSeasons } from '../lib/playerStats'
import { ALL_P90_COLUMNS, ALL_TOTAL_COLUMNS, LAST_MATCH_COLUMNS, MIN_MINUTES_P90, TABLE_GROUPS, lastMatchRows, matchRows, seasonRows, tableColumns, toTsv } from '../lib/statsBoard'
import { MATCH_COLUMNS, PLAYER_COLUMNS, cellValue, formatCell } from '../lib/statsSchema'
import { downloadXlsx, exportFileName } from '../lib/exporters'
import { lastApiUpdate, relativeTime } from '../lib/homeData'
import { resultOf, shortDate, num } from '../lib/profileData'
import { Face, Crest, Loading } from '../components/d/bits'
import '../styles/pages/stats.css'

// ─── ESTADÍSTICAS E3 "REPORTES" ──────────────────────────────────
// Tres reportes listos (temporada, último partido, todos los
// partidos), filtros a la izquierda (abajo en el celular) y la
// descarga o copia de lo que se ve. ?club=… preselecciona un club.

const REPORTS = [
  ['temp', 'Temporada', "Totales o cada 90' de cada jugador"],
  ['ult', 'Último partido', 'Cómo le fue a cada uno en su último partido'],
  ['part', 'Todos los partidos', 'Un renglón por partido y jugador'],
]
const POS = [['DEF', 'Defensores'], ['MED', 'Mediocampistas'], ['DEL', 'Delanteros'], ['ARQ', 'Arqueros']]
const posOf = (text) => {
  const t = String(text || '').toLowerCase()
  if (/arq|portero|gk/.test(t)) return 'ARQ'
  if (/def|lateral|central|zaguer/.test(t)) return 'DEF'
  if (/medio|volante|mid|mc|enganche/.test(t)) return 'MED'
  if (/del|extremo|punta|ataq|fw/.test(t)) return 'DEL'
  return null
}
const POS_BY_SLUG = Object.fromEntries(players.map((p) => [p.slug, posOf(p.profile?.position)]))
const PER_PAGE = 20

function SeasonTable({ rows, cols, sort, setSort }) {
  const list = useMemo(() => {
    const c = cols.find((x) => x.key === sort.k)
    return [...rows].sort((a, b) => {
      if (sort.k === 'name') return sort.d * a.jugador.localeCompare(b.jugador, 'es')
      return sort.d * ((num(cellValue(b, c)) ?? -1e9) - (num(cellValue(a, c)) ?? -1e9))
    })
  }, [rows, cols, sort])
  const stat = useMemo(() => Object.fromEntries(cols.map((c) => {
    const vs = rows.map((r) => num(cellValue(r, c))).filter((v) => v !== null)
    const mx = Math.max(...vs); const mn = Math.min(...vs)
    return [c.key, { mx, mn, best: vs.length > 1 && mx !== mn ? (c.lowerIsBetter ? mn : mx) : null }]
  })), [rows, cols])
  const by = (k) => setSort((s) => (s.k === k ? { k, d: -s.d } : { k, d: 1 }))
  const arrow = (k) => (sort.k === k ? (sort.d > 0 ? ' ↓' : ' ↑') : '')
  return (
    <table className="sx">
      <thead><tr>
        <th className="pl" aria-sort={sort.k === 'name' ? (sort.d > 0 ? 'ascending' : 'descending') : undefined}><button type="button" onClick={() => by('name')}>Jugador{arrow('name')}</button></th>
        {cols.map((c) => (
          <th key={c.key} aria-sort={sort.k === c.key ? (sort.d > 0 ? 'descending' : 'ascending') : undefined}>
            <button type="button" title={c.label} onClick={() => by(c.key)}>{c.short}{arrow(c.key)}</button>
          </th>
        ))}
      </tr></thead>
      <tbody>
        {list.map((r) => {
          const p = players.find((x) => x.slug === r.slug)
          return (
            <tr key={r.slug}>
              <td className="pl"><div className="pc"><Face player={p || { name: r.jugador }} className="f" />
                <Link to={`/jugador/${r.slug}`} title="Abrir la ficha"><b>{r.jugador}</b><small>{r.clubCrest && <img src={r.clubCrest} alt="" />}{r.club}</small></Link></div></td>
              {cols.map((c) => {
                const v = num(cellValue(r, c))
                const s = stat[c.key]
                const h = v !== null && s.mx > s.mn ? (c.lowerIsBetter ? (s.mx - v) / (s.mx - s.mn) : (v - s.mn) / (s.mx - s.mn)) * 0.18 : 0
                return <td key={c.key} className={`heat${v !== null && v === s.best ? ' best' : ''}`} style={{ '--h': h.toFixed(2) }}><span>{formatCell(cellValue(r, c), c)}</span></td>
              })}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

const Res = ({ m }) => { const r = resultOf(m); return <>{r && <em className={`r-${r}`}>{r}</em>}{m.condicion === 'V' ? 'en' : 'vs'} {m.rival} <b style={{ font: '400 17px Anton' }}>{m.gf}-{m.gc}</b></> }

export default function StatsPage() {
  const [params] = useSearchParams()
  const { rows, loading } = useAllPlayersStats()
  const clubs = getClubsWithPlayers()
  const [rep, setRep] = useState('temp')
  const [sel, setSel] = useState(() => new Set(params.get('club') ? [params.get('club')] : []))
  const [pos, setPos] = useState(() => new Set())
  const [min, setMin] = useState(0)
  const [yearPick, setYearPick] = useState(null)
  const [p90, setP90] = useState(params.get('modo') === 'c90')
  const [group, setGroup] = useState('general')
  const [sort, setSort] = useState({ k: 'minutos', d: 1 })
  const [lsort, setLsort] = useState('rating')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 3200); return () => clearTimeout(t) }, [toast])
  useEffect(() => { if (p90 && min < MIN_MINUTES_P90) setMin(MIN_MINUTES_P90) }, [p90]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPage(1), [rep, sel, pos, min, yearPick])
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])

  const seasons = useMemo(() => {
    const set = new Set()
    rows.forEach(({ stats }) => availableSeasons(stats).forEach((y) => set.add(y)))
    return [...set].sort((a, b) => b - a)
  }, [rows])
  const latest = seasons[0] ?? new Date().getFullYear()
  const year = yearPick && seasons.includes(yearPick) ? yearPick : latest
  const updated = useMemo(() => lastApiUpdate(rows.map((r) => ({ ...r, matches: {} }))), [rows])
  const hasPos = Object.values(POS_BY_SLUG).some(Boolean)

  const all = useMemo(() => seasonRows(rows, year), [rows, year])
  const okPlayer = (r) => (!sel.size || sel.has(r.clubId)) && (!pos.size || pos.has(POS_BY_SLUG[r.slug]))
  const base = all.filter((r) => okPlayer(r) && (num(r.minutos) || 0) >= min)
  const okSlugs = new Set(base.map((r) => r.slug))
  const cols = tableColumns(group, p90)
  const last = useMemo(() => lastMatchRows(rows), [rows])
  const lastList = last.filter((r) => okSlugs.has(r.slug)).sort((a, b) => (lsort === 'rating' ? (num(b.rating) ?? 0) - (num(a.rating) ?? 0) : lsort === 'minutos' ? (num(b.minutos) ?? 0) - (num(a.minutos) ?? 0) : a.jugador.localeCompare(b.jugador, 'es')))
  const matches = useMemo(() => matchRows(rows, year), [rows, year])
  const matchList = matches.filter((r) => okSlugs.has(r.slug)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || a.jugador.localeCompare(b.jugador, 'es'))
  const pages = Math.max(1, Math.ceil(matchList.length / PER_PAGE))
  const pg = Math.min(page, pages)
  const maxMin = Math.max(900, Math.ceil(Math.max(0, ...all.map((r) => num(r.minutos) || 0)) / 90) * 90)

  const chips = [
    ...[...sel].map((id) => [`club:${id}`, clubs.find((c) => c.id === id)?.name || id]),
    ...[...pos].map((p) => [`pos:${p}`, POS.find((x) => x[0] === p)?.[1]]),
    ...(min ? [['min', `Desde ${min.toLocaleString('es-AR')}'`]] : []),
    ...(year !== latest ? [['year', `Temporada ${year}`]] : []),
  ]
  const remove = (k) => {
    const [t, v] = k.split(':')
    if (t === 'club') setSel((s) => { const n = new Set(s); n.delete(v); return n })
    if (t === 'pos') setPos((s) => { const n = new Set(s); n.delete(v); return n })
    if (t === 'min') { setMin(0); setP90(false) }
    if (t === 'year') setYearPick(null)
  }
  const clear = () => { setSel(new Set()); setPos(new Set()); setMin(0); setYearPick(null); setP90(false) }
  const toggle = (setter, v) => setter((s) => { const n = new Set(s); n.has(v) ? n.delete(v) : n.add(v); return n })

  const current = () => {
    if (rep === 'temp') return { name: exportFileName('temporada', year, p90 ? 'c90' : ''), sheet: `${p90 ? "Cada 90'" : 'Totales'} ${year}`, columns: p90 ? ALL_P90_COLUMNS : ALL_TOTAL_COLUMNS, view: [...PLAYER_COLUMNS, ...cols], rows: base }
    if (rep === 'ult') return { name: exportFileName('ultimo_partido'), sheet: 'Último partido', columns: LAST_MATCH_COLUMNS, view: LAST_MATCH_COLUMNS, rows: lastList }
    return { name: exportFileName('partidos', year), sheet: `Partidos ${year}`, columns: [...PLAYER_COLUMNS, ...MATCH_COLUMNS], view: [...PLAYER_COLUMNS, ...MATCH_COLUMNS], rows: matchList }
  }
  const download = async () => {
    const c = current()
    try { await downloadXlsx(c.name, [{ sheet: c.sheet, columns: c.columns, rows: c.rows }]); setToast(`Descargado: ${c.name}.xlsx`) } catch (err) { setToast(`No se pudo generar el Excel: ${err.message}`) }
  }
  const copy = async () => {
    const c = current()
    try { await navigator.clipboard.writeText(toTsv(c.view, c.rows)); setToast('Tabla copiada: pegala en Excel o Sheets') } catch { setToast('El navegador no dejó copiar. Probá con Descargar Excel.') }
  }

  const count = (pred) => all.filter((r) => pred(r) && (num(r.minutos) || 0) >= min).length

  return (
    <div className="pg-est">
      <div className="head rv"><div><h1 className="t">Estadísticas</h1>
        <p>Elegí un reporte, filtrá a la izquierda y descargalo. Temporada {year}{updated ? ` · API-Football ${relativeTime(updated)}` : ''}</p></div></div>
      <div className="rep rv" role="tablist" aria-label="Reporte">
        {REPORTS.map(([id, t, d]) => <button type="button" key={id} role="tab" aria-selected={rep === id} onClick={() => setRep(id)}><b>{t}</b><small>{d}</small></button>)}
      </div>
      {loading ? <Loading label="Leyendo las estadísticas de todos los jugadores…" /> : (
        <div className="lay">
          <aside className={`facets${open ? ' open' : ''}`} aria-label="Filtros">
            <div className="fh"><h2 className="t">Filtros</h2><button type="button" onClick={clear}>Limpiar</button></div>
            {seasons.length > 1 && (
              <div className="fs"><h3>Temporada</h3><div className="seg">{seasons.slice(0, 3).map((y) => <button type="button" key={y} aria-pressed={year === y} onClick={() => setYearPick(y)}>{y}</button>)}</div></div>
            )}
            {rep === 'temp' && (
              <div className="fs"><h3>Cómo contar</h3><div className="seg">
                <button type="button" aria-pressed={!p90} onClick={() => setP90(false)}>Totales</button>
                <button type="button" aria-pressed={p90} onClick={() => setP90(true)}>Cada 90&apos;</button>
              </div>{p90 && <p className="hint" style={{ margin: '8px 0 0' }}>Desde {MIN_MINUTES_P90}&apos; jugados, para que nadie lidere con dos partidos.</p>}</div>
            )}
            <div className="fs"><h3>Club</h3>
              {clubs.map((c) => (
                <label className="cb" key={c.id}>
                  <input type="checkbox" checked={sel.has(c.id)} onChange={() => toggle(setSel, c.id)} />
                  <Crest club={c} /><span>{c.name}</span><span>{count((r) => r.clubId === c.id && (!pos.size || pos.has(POS_BY_SLUG[r.slug])))}</span>
                </label>
              ))}
            </div>
            {hasPos && (
              <div className="fs"><h3>Posición</h3>
                {POS.map(([k, l]) => (
                  <label className="cb np" key={k}><input type="checkbox" checked={pos.has(k)} onChange={() => toggle(setPos, k)} /><span>{l}</span>
                    <span>{count((r) => POS_BY_SLUG[r.slug] === k && (!sel.size || sel.has(r.clubId)))}</span></label>
                ))}
              </div>
            )}
            <div className="fs"><h3>Minutos jugados en la temporada</h3>
              <div className="rv2"><span>Al menos</span><b>{min.toLocaleString('es-AR')}&apos;</b></div>
              <input type="range" min="0" max={maxMin} step="90" value={min} onChange={(e) => setMin(Number(e.target.value))} aria-label="Minutos mínimos" />
              <div className="rv2"><span>0&apos;</span><span>{maxMin.toLocaleString('es-AR')}&apos;</span></div>
            </div>
            <div className="fs seeall"><button type="button" className="btn" style={{ flex: 1 }} onClick={() => setOpen(false)}>Ver {base.length} jugadores</button></div>
          </aside>
          <section>
            <div className="xbar">
              <div className="meta">
                {rep === 'temp' && <><b>{base.length} jugadores</b><span>{p90 ? "cada 90'" : 'totales'} {year} · columnas {TABLE_GROUPS.find((g) => g.id === group).label}</span></>}
                {rep === 'ult' && <><b>{lastList.length} jugadores</b><span>su último partido</span></>}
                {rep === 'part' && <><b>{matchList.length} partidos</b><span>de {okSlugs.size} jugadores · del más reciente al más viejo</span></>}
              </div>
              <div className="acts">
                <button type="button" className="btn o fbtn" onClick={() => setOpen(true)}>Filtros{chips.length ? ` (${chips.length})` : ''}</button>
                <button type="button" className="btn o" onClick={copy}>Copiar tabla</button>
                <button type="button" className="btn" onClick={download}>Descargar Excel ↓</button>
              </div>
            </div>
            {chips.length > 0 && (
              <div className="active">{chips.map(([k, l]) => <span className="chipx" key={k}>{l}<button type="button" aria-label={`Quitar ${l}`} onClick={() => remove(k)}>×</button></span>)}</div>
            )}
            {rep === 'temp' && (
              <div className="why">Columnas:
                {TABLE_GROUPS.map((g) => <button type="button" key={g.id} aria-pressed={g.id === group} onClick={() => { setGroup(g.id); setSort({ k: p90 && g.columns.find((c) => c.key === g.sortKey)?.rate ? `${g.sortKey}_90` : g.sortKey, d: 1 }) }}>{g.label}</button>)}
              </div>
            )}
            {rep === 'ult' && (
              <div className="why">Ordenar:
                {[['rating', 'Puntuación'], ['minutos', 'Minutos'], ['name', 'Nombre']].map(([k, l]) => <button type="button" key={k} aria-pressed={lsort === k} onClick={() => setLsort(k)}>{l}</button>)}
              </div>
            )}
            {rep === 'part' && <p className="why">El Excel lleva todos los renglones, no solo esta página.</p>}

            {rep === 'temp' && (base.length
              ? <div className="tw"><SeasonTable rows={base} cols={cols} sort={cols.some((c) => c.key === sort.k) || sort.k === 'name' ? sort : { k: cols[0].key, d: 1 }} setSort={setSort} /></div>
              : <div className="empty2">Nadie cumple estos filtros. Probá bajar los minutos mínimos o quitar un club.</div>)}

            {rep === 'ult' && (lastList.length ? (
              <div className="tw"><table className="tl">
                <thead><tr><th>Jugador</th><th>Fecha</th><th>Partido</th><th className="n">Min</th><th className="n">Punt.</th><th className="n">G</th><th className="n">A</th><th className="n">Tiros</th><th className="n">% pases</th><th className="n">Duelos</th></tr></thead>
                <tbody>{lastList.map((m) => {
                  const p = players.find((x) => x.slug === m.slug)
                  const club = clubs.find((c) => c.id === m.clubId)
                  const pp = cellValue(m, MATCH_COLUMNS.find((c) => c.key === 'precisionPases'))
                  return (
                    <tr key={m.slug}>
                      <td><div className="pc"><Face player={p} className="f" /><Link to={`/jugador/${m.slug}`}><b>{m.jugador}</b><small>{club?.crest && <img src={club.crest} alt="" />}{m.club}</small></Link></div></td>
                      <td>{shortDate(m.fecha)}</td><td><Res m={m} /></td>
                      <td className="n">{m.jugo ? `${m.minutos}'` : '—'}</td>
                      <td className="n" style={{ color: 'var(--or)' }}>{num(m.rating) !== null ? Number(m.rating).toFixed(1) : '—'}</td>
                      <td className="n">{m.jugo ? m.goles ?? '—' : '—'}</td><td className="n">{m.jugo ? m.asistencias ?? '—' : '—'}</td>
                      <td className="n">{m.jugo ? m.tiros ?? '—' : '—'}</td><td className="n">{pp === null ? '—' : `${pp}%`}</td>
                      <td className="n">{num(m.duelos) ? `${m.duelosG}/${m.duelos}` : '—'}</td>
                    </tr>
                  )
                })}</tbody>
              </table></div>
            ) : <div className="empty2">Nadie cumple estos filtros.</div>)}

            {rep === 'part' && (matchList.length ? (
              <>
                <div className="tw"><table className="tl">
                  <thead><tr><th>Fecha</th><th>Jugador</th><th>Partido</th><th>Competición</th><th className="n">Min</th><th className="n">Punt.</th><th className="n">G</th><th className="n">A</th></tr></thead>
                  <tbody>{matchList.slice((pg - 1) * PER_PAGE, pg * PER_PAGE).map((m, i) => (
                    <tr key={`${m.slug}-${m.fixtureId || i}`}>
                      <td>{shortDate(m.fecha)}</td>
                      <td><Link to={`/jugador/${m.slug}`} style={{ textDecoration: 'none' }}><b>{m.jugador}</b></Link> <span className="hint">· {m.club}</span></td>
                      <td><Res m={m} /></td><td className="hint">{m.competicion}</td>
                      <td className="n">{m.jugo && m.minutos ? `${m.minutos}'` : '—'}</td>
                      <td className="n" style={{ color: 'var(--or)' }}>{num(m.rating) !== null ? Number(m.rating).toFixed(1) : '—'}</td>
                      <td className="n">{m.jugo && m.minutos ? m.goles ?? '—' : '—'}</td><td className="n">{m.jugo && m.minutos ? m.asistencias ?? '—' : '—'}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
                <div className="pager"><span>Página {pg} de {pages}</span><div>
                  <button type="button" disabled={pg === 1} aria-label="Anterior" onClick={() => setPage(pg - 1)}>←</button>
                  {[...new Set([1, pg - 1, pg, pg + 1, pages])].filter((x) => x >= 1 && x <= pages).map((x) => <button type="button" key={x} aria-current={x === pg} onClick={() => setPage(x)}>{x}</button>)}
                  <button type="button" disabled={pg === pages} aria-label="Siguiente" onClick={() => setPage(pg + 1)}>→</button>
                </div></div>
              </>
            ) : <div className="empty2">No hay partidos guardados de {year} para este filtro.</div>)}
          </section>
        </div>
      )}
      <div className={`scrim${open ? ' open' : ''}`} onClick={() => setOpen(false)} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
