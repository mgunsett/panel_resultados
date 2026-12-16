import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getClubsWithPlayers } from '../data/players'
import { useHomeData } from '../hooks/usePlayerStats'
import { clubsOverview, matchesText } from '../lib/clubsData'
import { useClubEditor } from '../components/clubs/ClubEditor'
import { Avatars, MatchLine, Pill, statusFix } from '../components/clubs/ClubBits'
import { Crest, Lupa, Loading } from '../components/d/bits'
import '../styles/pages/clubs.css'
import '../styles/pages/clubs-list.css'

// ─── CLUBES C1 "BANDEJA" ─────────────────────────────────────────
// Arriba los contadores (filtran), lo que hay que resolver con su
// botón para arreglarlo y la tabla de todos los clubes con «Cargar
// partido»: se carga una vez y se aplica a todos los jugadores.

const N = (n) => `${n} ${n === 1 ? 'jugador' : 'jugadores'}`

export function rivalsFrom(rows, clubs) {
  const set = new Set(clubs.map((c) => c.name))
  rows.forEach(({ matches }) => ['last', 'next'].forEach((s) => { const m = matches?.[s]; if (m?.home_team) { set.add(m.home_team); set.add(m.away_team) } }))
  return [...set].filter(Boolean)
}

export default function ClubsPage() {
  const clubs = useMemo(() => getClubsWithPlayers(), [])
  const [tick, setTick] = useState(0)
  const { rows, loading } = useHomeData(tick)
  const [f, setF] = useState('all')
  const [pais, setPais] = useState('')
  const [q, setQ] = useState('')
  const qRef = useRef(null)
  const overview = useMemo(() => clubsOverview(clubs, rows), [clubs, rows])
  const editor = useClubEditor({ rivals: rivalsFrom(rows, clubs), onSaved: () => setTick((t) => t + 1) })
  const countries = useMemo(() => [...new Set(clubs.map((c) => c.country))].sort((a, b) => a.localeCompare(b, 'es')), [clubs])

  useEffect(() => {
    const key = (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); qRef.current?.focus() } }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  const ok = overview.filter((x) => x.status.id === 'ok').length
  const list = overview.filter(({ club, status }) => (!pais || club.country === pais)
    && (f === 'all' || (f === 'ok' ? status.id === 'ok' : status.id !== 'ok'))
    && (!q.trim() || matchesText(`${club.name} ${club.players.map((p) => p.name).join(' ')}`, q.trim())))
  const todo = loading ? [] : list.filter((x) => x.status.id !== 'ok')
  const nPlayers = clubs.reduce((a, c) => a + c.players.length, 0)
  const open = (entry, slot) => editor.open(entry.club, slot, entry.status.warn ? { slot, text: entry.status.warn } : null)
  const clear = () => { setF('all'); setPais(''); setQ('') }

  return (
    <div className="pg-clu dclubs">
      <div className="head rv"><div><h1 className="t">Clubes</h1>
        <p>{clubs.length} clubes · {nPlayers} jugadores. Cargá un partido una vez y se aplica a todo el club.</p></div></div>
      <div className="cnt rv">
        {[['all', clubs.length, 'Todos los clubes', ''], ['ok', loading ? '…' : ok, 'Al día', ''], ['warn', loading ? '…' : clubs.length - ok, 'Para revisar', 'w']].map(([id, n, l, c]) => (
          <button type="button" key={id} className={c} aria-pressed={f === id} onClick={() => setF(id)}><b>{n}</b><span>{l}</span></button>
        ))}
      </div>
      <div className="bar">
        <label className="field"><Lupa /><input ref={qRef} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar club o jugador" aria-label="Buscar club o jugador" /><span className="kbd">/</span></label>
        <div className="seg" role="group" aria-label="País">
          {['', ...countries].map((c) => <button type="button" key={c || 'todos'} aria-pressed={pais === c} onClick={() => setPais(c)}>{c || 'Todos'}</button>)}
        </div>
      </div>

      {loading ? <Loading label="Leyendo los partidos de cada club…" /> : (
        <>
          {todo.length > 0 && f !== 'ok' && (
            <section>
              <div className="sec"><h2 className="t">Para resolver</h2><span className="hint">Lo que hay que mirar antes de que se vea mal en una landing</span></div>
              <div className="todo">
                {todo.map((x) => {
                  const fix = statusFix(x)
                  return (
                    <article className={`td${x.status.id === 'vacio' ? ' bad' : ''}`} key={x.club.id}>
                      <header><Crest club={x.club} /><b>{x.club.name}</b><Pill id={x.status.id} /></header>
                      <p>{x.status.warn}</p>
                      <div className="act" style={{ justifyContent: 'flex-start' }}>
                        {fix && <button type="button" className="btn" onClick={() => open(x, fix.slot)}>{fix.label}</button>}
                        <Link className="btn o" to={`/club/${x.club.id}`}>Ver club</Link>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )}
          <div className="sec"><h2 className="t">Todos los clubes</h2><span className="hint">{list.length === overview.length ? 'Tocá un club para abrirlo' : `${list.length} de ${overview.length}`}</span></div>
          <table className="ct">
            <thead><tr><th>Club</th><th className="cpl">Jugadores</th><th>Último</th><th>Próximo</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {list.length ? list.map((x) => (
                <tr key={x.club.id}>
                  <td><Link className="cl" to={`/club/${x.club.id}`}><Crest club={x.club} /><span><b>{x.club.name}</b><small>{[x.club.competition, x.club.country, N(x.club.players.length)].filter(Boolean).join(' · ')}</small></span></Link></td>
                  <td className="cpl"><Avatars players={x.club.players} n={4} /></td>
                  <td><MatchLine match={x.matches.last} club={x.club} slot="last" /></td>
                  <td><MatchLine match={x.matches.next} club={x.club} slot="next" /></td>
                  <td className="st"><Pill id={x.status.id} /></td>
                  <td><div className="act"><button type="button" className="btn" onClick={() => open(x, 'next')}>Cargar partido</button><Link className="go" to={`/club/${x.club.id}`} aria-label={`Abrir ${x.club.name}`}>→</Link></div></td>
                </tr>
              )) : (
                <tr><td colSpan={6}><div className="empty2">Ningún club coincide. <button type="button" className="btn o" style={{ marginLeft: 8 }} onClick={clear}>Limpiar filtros</button></div></td></tr>
              )}
            </tbody>
          </table>
        </>
      )}
      {editor.node}
    </div>
  )
}
