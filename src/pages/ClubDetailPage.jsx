import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { getClub } from '../data/clubs'
import { getClubsWithPlayers } from '../data/players'
import { usePanelRows } from '../hooks/usePlayerStats'
import { clubSeason, clubsOverview } from '../lib/clubsData'
import { recentForm, resultOf, slotSource, fmtInt } from '../lib/profileData'
import { Crest, Face, Loading } from '../components/d/bits'
import { Pill, LandingCard, statusFix } from '../components/clubs/ClubBits'
import { useClubEditor } from '../components/clubs/ClubEditor'
import { rivalsFrom } from './ClubsPage'
import '../styles/d.css'
import '../styles/pages/clubs.css'
import '../styles/pages/club.css'

// ─── PÁGINA DEL CLUB · K3 TABLERO ────────────────────────────────
// Ficha fija del club a la izquierda (a quiénes se aplica lo que se
// carga, y saltar al anterior o siguiente) y un tablero a la derecha:
// los dos partidos tal como salen en las landings, la temporada sumando
// a sus jugadores, la forma reciente, qué cambió y la tabla de jugadores.
// ?editar=last|next abre ese partido ya en el editor.

const N = (n) => `${n} ${n === 1 ? 'jugador' : 'jugadores'}`
const SLOT = { next: 'Próximo partido', last: 'Último resultado' }

const when = (iso) => {
  const t = Date.parse(iso || '')
  if (!t) return ''
  const d = new Date(t)
  return d.toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

// Qué cambió: lo que se sabe de los dos partidos guardados.
function changeLog(entry) {
  const out = []
  ;['last', 'next'].forEach((s) => {
    const m = entry.matches[s]
    const name = s === 'last' ? 'último resultado' : 'próximo partido'
    if (!m?.home_team) { out.push({ k: 'skip', txt: `Sin ${name} cargado`, t: 0 }); return }
    const manual = m.source === 'manual'
    const txt = `${manual ? 'Cargado a mano' : 'Sincronizado'}: ${name} · ${m.home_team} vs ${m.away_team}${m.locked ? ' (bloqueado)' : ''}`
    out.push({ k: manual ? 'manual' : 'auto', txt, when: when(m.updated_at), t: Date.parse(m.updated_at || '') || 0 })
    if (entry.outOfSync[s]) out.push({ k: 'manual', txt: `Los jugadores no tienen el mismo ${name}`, t: 1 })
  })
  return out.sort((a, b) => b.t - a.t)
}

function SlotBox({ entry, slot, onEdit }) {
  const m = entry.matches[slot]
  const src = slotSource(m, entry.club)
  const warn = entry.status.id !== 'ok' && statusFix(entry)?.slot === slot ? entry.status.warn : ''
  return (
    <section className="bx s6">
      <header><h2 className="t">{SLOT[slot]}</h2><span className={`tag s-${src.id}`}>{src.label}</span></header>
      <div className="in"><LandingCard match={m} slot={slot} /></div>
      {warn && <div className="warnb">{warn}</div>}
      <div className="ft"><span className="hint">{src.help}</span><button type="button" className="btn" onClick={() => onEdit(slot)}>{m?.home_team ? 'Editar' : 'Cargar'}</button></div>
    </section>
  )
}

export default function ClubDetailPage() {
  const { clubId } = useParams()
  const [params, setParams] = useSearchParams()
  const clubs = useMemo(() => getClubsWithPlayers(), [])
  const club = getClub(clubId)
  const [tick, setTick] = useState(0)
  const { rows, loading } = usePanelRows(tick)
  const editor = useClubEditor({ rivals: rivalsFrom(rows, clubs), onSaved: () => setTick((t) => t + 1) })
  const overview = useMemo(() => (loading ? [] : clubsOverview(clubs, rows)), [clubs, rows, loading])
  const entry = overview.find((x) => x.club.id === clubId)
  const full = clubs.find((c) => c.id === clubId)
  const opened = useRef(false)

  useEffect(() => { window.scrollTo(0, 0); opened.current = false }, [clubId])
  // ?editar=last|next: abre el editor una vez que hay datos.
  useEffect(() => {
    const ed = params.get('editar')
    if (opened.current || !full || loading || (ed !== 'last' && ed !== 'next')) return
    opened.current = true
    editor.open(full, ed)
    params.delete('editar'); setParams(params, { replace: true })
  }, [params, full, loading]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!club || !full) {
    return (
      <div className="pg-club"><div className="empty" style={{ marginTop: 40 }}>
        <b className="t" style={{ fontSize: 34 }}>Club no encontrado</b>
        <p>No hay ningún club con el id «{clubId}» en src/data/clubs.js.</p>
        <Link className="btn o" to="/clubes">← Clubes</Link>
      </div></div>
    )
  }

  const i = clubs.findIndex((c) => c.id === clubId)
  const pv = clubs[(i + clubs.length - 1) % clubs.length]
  const nx = clubs[(i + 1) % clubs.length]
  const players = full.players
  const own = entry?.rows || []
  const season = clubSeason(own)
  const statusOf = Object.fromEntries(own.map((r) => [r.player.slug, r.status]))
  const open = (slot) => editor.open(full, slot, entry?.status.id !== 'ok' ? entry?.status.warn : '')

  // Forma: el jugador del club con más partidos en el historial.
  const formSrc = [...own].sort((a, b) => recentForm(b.stats).length - recentForm(a.stats).length)[0]
  const form = formSrc ? recentForm(formSrc.stats) : []
  const top = Math.max(6.5, ...own.map((r) => Number(season.bySlug[r.player.slug]?.rating) || 0))
  const kp = [
    ['Partidos', season.partidos || null, 'del club'],
    ['Goles', season.goles, 'de sus jugadores'],
    ['Asistencias', season.asistencias, 'de sus jugadores'],
    ['Minutos', own.length ? fmtInt(own.reduce((a, r) => a + (Number(season.bySlug[r.player.slug]?.minutos) || 0), 0)) : null, 'sumados'],
    ['Puntuación', season.rating ? season.rating.toFixed(2) : null, 'promedio por minutos'],
  ]

  return (
    <div className="pg-club dclubs">
      <nav className="crstrip" aria-label="Saltar a otro club">
        {(overview.length ? overview : clubs.map((c) => ({ club: c, status: { id: 'ok' } }))).map((x) => (
          <Link key={x.club.id} to={`/club/${x.club.id}`} className={x.club.id === clubId ? 'on' : ''} title={x.club.name} aria-current={x.club.id === clubId ? 'page' : undefined}>
            <Crest club={x.club} alt={x.club.name} /><i className={`cs-${x.status.id === 'ok' ? 'ok' : x.status.id === 'vacio' ? 'bad' : 'warn'}`} />
          </Link>
        ))}
      </nav>

      <div className="lay">
        <aside className="idc">
          <div className="tp">
            <Crest club={club} className="cr" />
            <div><h1 className="t">{club.name}</h1><div className="ey">{[club.competition, club.country].filter(Boolean).join(' · ')}</div></div>
            <div className="row">
              {entry && <Pill id={entry.status.id} />}
              <span className={`tag ${club.apiTeamId ? 's-auto' : 's-manual'}`}>{club.apiTeamId ? 'Sincroniza solo' : 'Carga manual'}</span>
            </div>
          </div>
          {club.stadium && <div className="blk"><h2>Estadio</h2>{club.stadium}</div>}
          <div className="blk ps"><h2>Se aplica a {N(players.length)}</h2>
            {players.map((p) => (
              <Link key={p.slug} to={`/jugador/${p.slug}`}><Face player={p} /><span>{p.name}</span>
                {statusOf[p.slug] && <span className={`tag st-${statusOf[p.slug].id}`}>{statusOf[p.slug].label}</span>}
              </Link>
            ))}
          </div>
          <div className="acts">
            <button type="button" className="btn" onClick={() => open('next')}>Cargar próximo partido</button>
            <button type="button" className="btn o" onClick={() => open('last')}>Cargar resultado</button>
          </div>
          <div className="pn">
            <Link to={`/club/${pv.id}`}>← Anterior<b>{pv.name}</b></Link>
            <Link to={`/club/${nx.id}`}>Siguiente →<b>{nx.name}</b></Link>
          </div>
        </aside>

        {loading || !entry ? <Loading label="Cargando el club…" /> : (
          <div className="bento">
            <SlotBox entry={entry} slot="next" onEdit={open} />
            <SlotBox entry={entry} slot="last" onEdit={open} />

            <section className="bx s12">
              <header><h2 className="t">Temporada {season.year}</h2><span className="hint">{own.length === 1 ? 'De su único jugador' : `Suma de sus ${N(own.length)}`}</span></header>
              <div className="kp">{kp.map(([k, v, d]) => <div key={k}><small>{k}</small><b>{v ?? '—'}</b><i>{d}</i></div>)}</div>
            </section>

            <section className="bx s7">
              <header><h2 className="t">Forma reciente</h2><span className="hint">Últimos {form.length || 5}</span></header>
              <div className="in">
                {form.length ? (
                  <div className="frm">{form.map((f, k) => {
                    const r = resultOf(f)
                    return <div key={k} className={r}><em className={`r-${r}`}>{r}</em><b>{f.gf}-{f.gc}</b><small>{f.condicion === 'V' ? 'en' : 'vs'} {f.rival}</small><small>{f.fecha ? String(f.fecha).slice(5).split('-').reverse().join('/') : ''}</small></div>
                  })}</div>
                ) : <p className="hint">Todavía no hay partidos jugados en el historial.</p>}
              </div>
            </section>

            <section className="bx s5">
              <header><h2 className="t">Historial</h2><span className="hint">Qué cambió</span></header>
              <div className="in"><ul className="log">{changeLog(entry).map((l, k) => <li key={k}><i className={l.k} /><span>{l.txt}{l.when && <small>{l.when}</small>}</span></li>)}</ul></div>
            </section>

            <section className="bx s12">
              <header><h2 className="t">Jugadores</h2><span className="hint">Tocá uno para abrir su ficha</span></header>
              <div style={{ overflowX: 'auto' }}>
                <table className="pt">
                  <thead><tr><th>Jugador</th><th>PJ</th><th className="hm">Min</th><th>G</th><th>A</th><th>Puntuación</th></tr></thead>
                  <tbody>{own.map(({ player: p, stats }) => {
                    const s = season.bySlug[p.slug]
                    const rat = Number(s?.rating) || 0
                    return (
                      <tr key={p.slug}>
                        <td><Link className="pp" to={`/jugador/${p.slug}`}><Face player={p} /><span><b>{p.name}</b><br /><small className="hint">{stats?.profile?.position || (p.role === 'DT' ? 'Director técnico' : '')}</small></span></Link></td>
                        <td>{s?.partidos ?? '—'}</td>
                        <td className="hm">{s?.minutos ? fmtInt(s.minutos) : '—'}</td>
                        <td>{s?.goles ?? '—'}</td>
                        <td>{s?.asistencias ?? '—'}</td>
                        <td style={{ color: 'var(--or)' }}>{rat ? rat.toFixed(2) : '—'}{rat > 0 && <span className="br"><i style={{ width: `${Math.max(4, Math.round(((rat - 6) / (top - 6)) * 100))}%` }} /></span>}</td>
                      </tr>
                    )
                  })}</tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
      {editor.node}
    </div>
  )
}
