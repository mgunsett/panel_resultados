import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getClubsWithPlayers, players as ROSTER } from '../data/players'
import { callApiFootball, guessSquadMatch } from '../lib/apiFootball'
import { useSyncAll } from '../lib/syncContext'
import { nextScheduledSync } from '../lib/syncSchedule'
import { useHomeData } from '../hooks/usePlayerStats'
import { Crest, Face } from '../components/d/bits'
import '../styles/d.css'
import '../styles/pages/clubs.css'
import '../styles/pages/sync.css'

// ─── SINCRONIZACIÓN · S1 CENTRO ──────────────────────────────────
// Arriba, cómo está todo. Después: sincronizar (primero ver qué
// cambiaría sin guardar, después aplicar), consumo de la API y horario,
// las últimas corridas hechas desde el panel, completar historial y los
// IDs de API-Football que faltan, con la línea lista para pegar.
// Todo pasa por la función de Netlify (callApiFootball): el panel no
// conoce la API Key.

const fmt = (n) => Number(n || 0).toLocaleString('es-AR')
const N = (n, one, many) => `${n} ${n === 1 ? one : many}`
const THIS_YEAR = new Date().getFullYear()
const MAX_ROUNDS_PER_CLUB = 25
const REQ_PER_CLUB = 3 // fixtures last + next + estadísticas, más o menos
const RUNS_KEY = 'led_sync_runs'
const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

const hhmm = (d) => d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Buenos_Aires' })
function whenLabel(d) {
  if (!d) return '—'
  const ar = (x) => x.toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })
  const now = new Date()
  const tom = new Date(now.getTime() + 864e5)
  const yes = new Date(now.getTime() - 864e5)
  const day = ar(d) === ar(now) ? 'hoy' : ar(d) === ar(tom) ? 'mañana' : ar(d) === ar(yes) ? 'ayer'
    : d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', timeZone: 'America/Argentina/Buenos_Aires' })
  return `${day} ${hhmm(d)}`
}

const loadRuns = () => { try { return JSON.parse(localStorage.getItem(RUNS_KEY)) || [] } catch { return [] } }
const saveRun = (run) => { const all = [run, ...loadRuns()].slice(0, 12); try { localStorage.setItem(RUNS_KEY, JSON.stringify(all)) } catch { /* sin espacio */ } return all }

let toastTimer
function useToast() {
  const [msg, setMsg] = useState(null)
  const show = (m) => { setMsg(m); clearTimeout(toastTimer); toastTimer = setTimeout(() => setMsg(null), 3800) }
  const node = msg ? <div className="ctoast show" role="status"><span>{msg}</span></div> : null
  return [show, node]
}

// ─── Consumo de la API ───
function Quota({ status, extra = 0 }) {
  const r = status?.requests
  if (!r) return <div className="qm"><span className="hint">{status === null ? 'Consultando el consumo…' : 'No se pudo leer el consumo de hoy.'}</span></div>
  const used = Number(r.current) || 0
  const limit = Number(r.limit_day) || 1
  const pu = Math.min(100, (used / limit) * 100)
  const pe = (extra / limit) * 100
  const left = Math.max(0, limit - used)
  return (
    <div className="qm">
      <div className="qh"><span><b>{fmt(left)}</b> consultas libres hoy</span><span className="hint">{fmt(used)} de {fmt(limit)} usadas{status.plan ? ` · plan ${status.plan}` : ''}</span></div>
      <div className="qb"><i style={{ width: `${pu}%` }} />{extra > 0 && <i className="ex" style={{ left: `${pu}%`, width: `${Math.min(100 - pu, Math.max(pe, 0.6))}%` }} />}</div>
      {extra > 0 && (
        <div className="hint">Esto usaría unas <b style={{ color: extra > left ? 'var(--bad)' : 'var(--or)' }}>{fmt(extra)}</b>{extra > left ? ': no alcanzan las de hoy, conviene elegir menos clubes.' : ': alcanzan de sobra.'}</div>
      )}
      {status.active === false && <div className="hint cs-bad">La suscripción figura inactiva.</div>}
    </div>
  )
}

// ─── Horario de la semana (hora de Argentina) ───
function Schedule() {
  const now = new Date()
  const next = nextScheduledSync(now)
  const days = Array.from({ length: 6 }, (_, k) => {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + k))
    const wk = day.getUTCDay() === 0 || day.getUTCDay() === 6
    const runs = (wk ? [9, 21] : [9]).map((h) => new Date(day.getTime() + h * 36e5))
    return { label: k === 0 ? 'Hoy' : `${DAYS[day.getUTCDay()]} ${day.getUTCDate()}`, runs }
  })
  return (
    <>
      <div className="sch">
        {days.map((d) => (
          <div key={d.label} className={d.runs.some((t) => next && t.getTime() === next.getTime()) ? 'nx' : ''}>
            <small>{d.label}</small>
            {d.runs.map((t) => <span key={t.getTime()} className={t < now ? 'hecha' : ''}>{hhmm(t)}</span>)}
          </div>
        ))}
      </div>
      <p className="hint" style={{ margin: '8px 0 0' }}>Corre sola de lunes a viernes a las 06:00, y sábados y domingos a las 06:00 y 18:00 (hora de Argentina). Lo bloqueado nunca se pisa.</p>
    </>
  )
}

// ─── Una fila del informe de sincronización ───
function SyncRow({ club, res, now }) {
  let body = <span className="hint">En espera</span>
  if (now) body = <><span className="spin" /><span className="hint">Consultando…</span></>
  else if (res?.error) body = <span className="cs-bad"><b>Error.</b> {res.error}</span>
  else if (res && !res.writes?.length) {
    body = <span className="hint">Sin cambios · {res.last ? `último: ${res.last}` : 'sin partido terminado'}{res.skippedLocked?.length ? ` · bloqueado, no se toca: ${res.skippedLocked.join(', ')}` : ''}</span>
  } else if (res) {
    const lines = [
      ['Último', res.last || 'sin partido terminado'],
      ['Próximo', res.next || 'sin partido programado'],
      ['Estadísticas', res.stats],
      res.season && ['Temporada', res.season],
      res.coach && ['DT', res.coach],
      res.seasonAdjusted?.length && ['Completado', res.seasonAdjusted.join(', ')],
    ].filter(Boolean)
    body = (
      <ul className="dif">
        {lines.map(([k, v]) => <li key={k}><b>{k}</b><span>{v}</span></li>)}
        <li><b>{res.writes?.length ? 'Cambios' : 'Sin cambios'}</b>
          <small>{res.writes?.length ? N(res.writes.length, 'documento', 'documentos') : 'Todo seguía igual'}{res.skippedLocked?.length ? ` · bloqueado, no se toca: ${res.skippedLocked.join(', ')}` : ''}</small></li>
      </ul>
    )
  }
  return (
    <div className={`sr${res?.error ? ' err' : ''}${res?.writes?.length ? ' chg' : ''}`}>
      <div className="cn"><Crest club={club} /><b>{club.name}</b></div>
      <div className="rs">{body}</div>
    </div>
  )
}

// ─── Sincronizar: ver qué cambiaría → aplicar ───
function Runner({ status, onDone, toast }) {
  const all = useMemo(() => getClubsWithPlayers(), [])
  const sync = useMemo(() => all.filter((c) => c.apiTeamId), [all])
  const skipped = all.filter((c) => !c.apiTeamId)
  const global = useSyncAll()
  const [sel, setSel] = useState(() => new Set(sync.map((c) => c.id)))
  const [mode, setMode] = useState('idle') // idle | running | preview | done
  const [dry, setDry] = useState(true)
  const [sure, setSure] = useState(false)
  const [i, setI] = useState(-1)
  const [results, setResults] = useState({})
  const [used, setUsed] = useState(0)
  const stop = useRef(false)
  const targets = sync.filter((c) => sel.has(c.id))
  const list = mode === 'idle' ? [] : targets
  const changes = list.reduce((a, c) => a + (results[c.id]?.writes?.length || 0), 0)
  const errors = list.filter((c) => results[c.id]?.error)

  const go = async (isDry, only) => {
    const T = only || targets
    stop.current = false
    setDry(isDry); setSure(false); setMode('running'); setI(0); setUsed(0)
    if (!only) setResults({})
    let req = 0
    const out = {}
    for (const [k, club] of T.entries()) {
      if (stop.current) { setMode('idle'); toast('Frenado: lo que ya corrió quedó hecho'); return }
      setI(targets.indexOf(club))
      try {
        const res = await callApiFootball('sync', { club: club.id, ...(isDry ? { dryRun: 1 } : {}) }, { method: 'POST' })
        req += res.usage?.requestsUsed || 0
        out[club.id] = (res.clubs || []).find((c) => c.clubId === club.id) || res.clubs?.[0] || { writes: [], stats: 'sin datos' }
      } catch (err) {
        out[club.id] = { error: err.message }
      }
      setResults((r) => ({ ...r, [club.id]: out[club.id] }))
      if (k === T.length - 1) setI(targets.length)
    }
    setUsed(req)
    setMode(isDry ? 'preview' : 'done')
    if (!isDry) {
      const n = Object.values(out).reduce((a, r) => a + (r.writes?.length || 0), 0)
      const errs = Object.entries(out).filter(([, r]) => r.error)
      onDone(saveRun({
        at: new Date().toISOString(), clubs: T.length, req, changes: n, errors: errs.length,
        detail: Object.entries(out).filter(([, r]) => r.error || r.writes?.length)
          .map(([id, r]) => [all.find((c) => c.id === id)?.name || id, r.error ? `Error: ${r.error}` : `${N(r.writes.length, 'documento', 'documentos')} · ${r.last || ''}`]),
      }))
    }
  }

  const toggle = (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const busy = global.running

  let head
  if (mode === 'idle') {
    head = (
      <>
        <div className="rh"><div><h3 className="t">¿Qué querés hacer?</h3><p className="hint">Primero mirá qué cambiaría: no toca ninguna landing. Si te gusta, lo aplicás con un toque.</p></div></div>
        {busy && <p className="warnl">Hay una sincronización corriendo desde el menú ({global.progress}). Esperá a que termine.</p>}
        <div className="choices">
          <button type="button" className="ch rec" disabled={busy || !targets.length} onClick={() => go(true)}>
            <b>Ver qué cambiaría</b><span>Recomendado · no guarda nada · {N(targets.length, 'club', 'clubes')}</span>
          </button>
          <button type="button" className={`ch${sure ? ' sure' : ''}`} disabled={busy || !targets.length} onClick={() => (sure ? go(false) : setSure(true))}>
            {sure ? <><b>¿Seguro? Tocá de nuevo</b><span>Se guarda en {N(targets.length, 'club', 'clubes')} sin ver antes los cambios</span></>
              : <><b>Sincronizar ahora</b><span>Guarda directo en las landings</span></>}
          </button>
        </div>
        <details className="pick">
          <summary>Elegir clubes ({targets.length} de {sync.length})</summary>
          <div className="pk">
            {sync.map((c) => <label key={c.id}><input type="checkbox" checked={sel.has(c.id)} onChange={() => toggle(c.id)} /><Crest club={c} />{c.name}</label>)}
          </div>
        </details>
        <Quota status={status} extra={targets.length * REQ_PER_CLUB} />
      </>
    )
  } else if (mode === 'running') {
    const k = Math.min(i + 1, targets.length)
    head = (
      <>
        <div className="rh"><div><h3 className="t">{dry ? 'Probando' : 'Sincronizando'}… {k} de {targets.length}</h3><p className="hint">{dry ? 'No se guarda nada todavía.' : 'Podés seguir usando el panel, pero dejá esta pestaña abierta.'}</p></div>
          <button type="button" className="btn o" onClick={() => { stop.current = true }}>Frenar</button></div>
        <div className="pb"><i style={{ width: `${(Math.max(0, i) / targets.length) * 100}%` }} /></div>
      </>
    )
  } else if (mode === 'preview') {
    head = (
      <div className="rh ok"><div><h3 className="t">{changes ? `${N(changes, 'cambio', 'cambios')} para aplicar` : 'No hay nada para cambiar'}</h3>
        <p className="hint">Prueba terminada: todavía no se guardó nada. Se usaron {fmt(used)} consultas.{errors.length ? ` ${N(errors.length, 'club', 'clubes')} con error: se puede reintentar.` : ''}</p></div>
        <div className="ok2">{changes > 0 && <button type="button" className="btn" onClick={() => go(false)}>Aplicar {changes === 1 ? 'este cambio' : `estos ${changes} cambios`}</button>}
          <button type="button" className="btn o" onClick={() => setMode('idle')}>Volver</button></div></div>
    )
  } else {
    head = (
      <div className="rh ok"><div><h3 className="t">✓ Listo: {N(changes, 'cambio guardado', 'cambios guardados')}</h3><p className="hint">{changes ? 'Las landings ya muestran lo nuevo.' : 'Todo seguía igual.'} Se usaron {fmt(used)} consultas.</p></div>
        <div className="ok2">{errors.length > 0 && <button type="button" className="btn" onClick={() => go(false, errors)}>Reintentar {errors.length === 1 ? errors[0].name : `los ${errors.length}`}</button>}
          <button type="button" className="btn o" onClick={() => setMode('idle')}>Cerrar</button></div></div>
    )
  }

  return (
    <div>
      {head}
      {mode !== 'idle' && <div className="srs">{list.map((c, k) => <SyncRow key={c.id} club={c} res={results[c.id]} now={mode === 'running' && k === i && !results[c.id]} />)}</div>}
      {mode !== 'idle' && skipped.length > 0 && (
        <p className="hint" style={{ marginTop: 10 }}>No se sincronizan (sin ID de API): {skipped.map((c) => c.name).join(', ')}. <a href="#ids" className="lk">Cargarles el ID</a></p>
      )}
    </div>
  )
}

// ─── Corridas hechas desde el panel ───
function Runs({ runs, lastAuto }) {
  return (
    <>
      <ol className="runs">
        {lastAuto && (
          <li><div className="sum"><i className="auto" /><span className="w"><b>{whenLabel(lastAuto)}</b><small>Última escritura de la sincronización automática en las landings</small></span><span className="n hint">Automática</span></div></li>
        )}
        {runs.slice(0, 6).map((r) => (
          <li key={r.at} className={r.errors ? 'er' : ''}>
            <details>
              <summary><i className="manual" /><span className="w"><b>{whenLabel(new Date(r.at))}</b><small>A mano · {N(r.clubs, 'club', 'clubes')} · {fmt(r.req)} consultas</small></span>
                <span className="n">{r.changes ? <><b>{r.changes}</b> {r.changes === 1 ? 'cambio' : 'cambios'}</> : <span className="hint">Sin cambios</span>}{r.errors > 0 && <em className="cs-bad">{N(r.errors, 'error', 'errores')}</em>}</span></summary>
              {r.detail?.length ? <ul>{r.detail.map(([c, t]) => <li key={c}><b>{c}</b> {t}</li>)}</ul> : <p className="hint" style={{ margin: '0 0 10px 24px' }}>Todo seguía igual: no se escribió nada.</p>}
            </details>
          </li>
        ))}
      </ol>
      {!runs.length && !lastAuto && <p className="hint" style={{ padding: '14px 0' }}>Todavía no hay corridas para mostrar.</p>}
      <p className="hint" style={{ padding: '10px 0 14px', margin: 0 }}>Las corridas a mano quedan guardadas en este navegador.</p>
    </>
  )
}

// ─── Completar historial ───
function History({ status, toast }) {
  const clubs = useMemo(() => getClubsWithPlayers().filter((c) => c.apiTeamId && c.players.some((p) => p.apiPlayerId)), [])
  const statPlayers = useMemo(() => ROSTER.filter((p) => p.apiPlayerId), [])
  const [season, setSeason] = useState(THIS_YEAR)
  const [from, setFrom] = useState(THIS_YEAR - 3)
  const [run, setRun] = useState(null) // 'h' | 's'
  const [cur, setCur] = useState('')
  const [hist, setHist] = useState({}) // clubId → {total, remaining, withoutData, error, doing}
  const [seas, setSeas] = useState({ i: 0, done: [] })
  const [sure, setSure] = useState(null)
  const yrs = THIS_YEAR - from
  const left = status?.requests ? Math.max(0, status.requests.limit_day - status.requests.current) : null

  const runHistory = async () => {
    setSure(null); setRun('h'); setHist({})
    let req = 0
    for (const club of clubs) {
      let line = { doing: true }
      setHist((h) => ({ ...h, [club.id]: line }))
      for (let round = 0; round < MAX_ROUNDS_PER_CLUB; round++) {
        setCur(`${club.name}${round ? ` · tanda ${round + 1}` : ''}`)
        try {
          const res = await callApiFootball('history', { club: club.id, season }, { method: 'POST' })
          req += res.usage?.requestsUsed || 0
          line = { doing: true, total: res.total, remaining: res.remaining, withoutData: (line.withoutData || 0) + (res.withoutData || 0) }
          setHist((h) => ({ ...h, [club.id]: line }))
          if (!res.remaining) break
        } catch (err) { line = { ...line, error: err.message }; break }
      }
      setHist((h) => ({ ...h, [club.id]: { ...line, doing: false } }))
    }
    setRun(null); setCur('')
    toast(`✓ Historial ${season} listo · ${fmt(req)} consultas`)
  }

  const runSeasons = async () => {
    setSure(null); setRun('s'); setSeas({ i: 0, done: [] })
    const years = Array.from({ length: yrs }, (_, k) => THIS_YEAR - 1 - k)
    for (const [i, p] of statPlayers.entries()) {
      const found = []
      let error = null
      for (const y of years) {
        setCur(`${p.name} · ${y}`)
        try { const res = await callApiFootball('season', { player: p.slug, season: y }, { method: 'POST' }); if (res.found) found.push(y) } catch (err) { error = err.message; break }
      }
      setSeas((s) => ({ i: i + 1, done: [...s.done, { name: p.name, found, error }] }))
    }
    setRun(null); setCur('')
    toast('✓ Temporadas anteriores listas')
  }

  return (
    <div className="jobs">
      <article className="job">
        <header><h3 className="t">Partidos de la temporada</h3>
          <div className="seg">{[THIS_YEAR, THIS_YEAR - 1, THIS_YEAR - 2].map((y) => <button key={y} type="button" aria-pressed={season === y} disabled={Boolean(run)} onClick={() => setSeason(y)}>{y}</button>)}</div></header>
        <p>Trae los partidos que faltan para la ficha de cada jugador y Estadísticas. Lo que ya está no se vuelve a pedir: se puede cortar y retomar. Usa el club actual del jugador.</p>
        <div className="hl">
          {clubs.map((c) => {
            const h = hist[c.id]
            const tot = (h?.total || 0) + (h?.remaining || 0)
            const pc = h ? (h.remaining ? ((h.total || 0) / tot) * 100 : 100) : 0
            const txt = !h ? '—' : h.error ? 'error' : h.doing ? null : h.remaining ? `faltan ${h.remaining}` : h.total ? `✓ ${h.total} partidos` : 'sin partidos'
            return (
              <div key={c.id} title={h?.error || ''}><Crest club={c} /><span>{c.name}</span><div className="pb sm"><i style={{ width: `${pc}%` }} /></div>
                <small className={h?.error ? 'cs-bad' : ''}>{txt ?? <span className="spin" />}</small></div>
            )
          })}
        </div>
        <footer>
          <span className="hint">{run === 'h' ? `${cur}…` : `${N(clubs.length, 'club', 'clubes')} · la primera vez, unas ${fmt(clubs.length * 45)} consultas; después, sólo lo que falte`}</span>
          {sure === 'h'
            ? <span className="ok2"><button type="button" className="btn" onClick={runHistory}>Sí, completar {season}</button><button type="button" className="btn o" onClick={() => setSure(null)}>No</button></span>
            : <button type="button" className="btn" disabled={Boolean(run)} onClick={() => setSure('h')}>{run === 'h' ? 'Completando…' : 'Completar lo que falta'}</button>}
        </footer>
      </article>

      <article className="job">
        <header><h3 className="t">Temporadas anteriores</h3>
          <select className="sel" value={from} disabled={Boolean(run)} onChange={(e) => setFrom(Number(e.target.value))} aria-label="Desde qué año">
            {[1, 2, 3, 4, 5].map((k) => <option key={k} value={THIS_YEAR - k}>Desde {THIS_YEAR - k}</option>)}
          </select></header>
        <p>Totales por año de cada jugador, con todos los clubes por los que pasó. Sirve para la tabla Temporadas de la ficha.</p>
        <div className="calc"><b>{statPlayers.length}</b><span>jugadores</span><i>×</i><b>{yrs}</b><span>{yrs === 1 ? 'año' : 'años'}</span><i>=</i><b style={{ color: 'var(--or)' }}>{statPlayers.length * yrs}</b><span>consultas</span></div>
        {(run === 's' || seas.done.length > 0) && (
          <>
            <div className="pb"><i style={{ width: `${(seas.i / statPlayers.length) * 100}%` }} /></div>
            <p className="hint">{run === 's' ? `${cur}…` : `${seas.done.filter((d) => d.found.length).length} de ${seas.done.length} jugadores con datos${seas.done.some((d) => d.error) ? ` · ${seas.done.filter((d) => d.error).length} con error` : ''}`}</p>
          </>
        )}
        <footer>
          <span className="hint">{left !== null ? `Te quedan ${fmt(left)} hoy` : ''}</span>
          {sure === 's'
            ? <span className="ok2"><button type="button" className="btn" onClick={runSeasons}>Sí, traer</button><button type="button" className="btn o" onClick={() => setSure(null)}>No</button></span>
            : <button type="button" className="btn o" disabled={Boolean(run) || !yrs} onClick={() => setSure('s')}>{run === 's' ? 'Trayendo…' : `Traer ${from} a ${THIS_YEAR - 1}`}</button>}
        </footer>
      </article>
    </div>
  )
}

// ─── IDs de API-Football ───
function useApi() {
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const run = async (...args) => {
    setLoading(true); setError('')
    try { const r = await callApiFootball(...args); setData(r); return r } catch (err) { setError(err.message); return null } finally { setLoading(false) }
  }
  return { loading, data, error, run }
}

function ClubIdCard({ club, picked, onPick }) {
  const [q, setQ] = useState(club.apiSearch || club.name)
  const s = useApi()
  return (
    <article className={`idc${picked ? ' done' : ''}`}>
      <header><Crest club={club} /><div><b>{club.name}</b><small>Club · {club.country} · {N(club.players.length, 'jugador', 'jugadores')}</small></div>
        <span className={`tag ${picked ? 's-auto' : 's-manual'}`}>{picked ? `ID ${picked}` : 'Falta el ID'}</span></header>
      <form className="srch" onSubmit={(e) => { e.preventDefault(); s.run('teams', { q }) }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar club en API-Football" />
        <button type="submit" className="btn o" disabled={s.loading}>{s.loading ? <span className="spin" /> : 'Buscar'}</button>
      </form>
      {club.apiHint && <p className="hint">{club.apiHint}</p>}
      {s.error && <p className="hint cs-bad">{s.error}</p>}
      {s.data?.results && (
        <ul className="rl">
          {!s.data.results.length && <li><span className="hint">Sin resultados. Probá con otro nombre.</span></li>}
          {s.data.results.slice(0, 8).map((t, k) => (
            <li key={t.id} className={k === 0 && !club.apiHint ? 'best' : ''}>
              <span>{t.logo && <img src={t.logo} alt="" />}<b>{t.name}</b> <small>{t.country}{t.venue ? ` · ${t.venue}` : ''} · ID {t.id}</small></span>
              <button type="button" className={`btn${k === 0 && !club.apiHint ? '' : ' o'}`} onClick={() => onPick(t.id)}>Es este</button>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

function PlayerIdCard({ player, picked, onPick }) {
  const words = player.name.split(/\s+/)
  const [q, setQ] = useState(words[words.length - 1])
  const squad = useApi()
  const s = useApi()
  const guess = squad.data?.results ? guessSquadMatch(player.name, squad.data.results) : null
  const squadList = squad.data?.results ? [...(guess ? [guess] : []), ...squad.data.results.filter((p) => p !== guess)] : null
  return (
    <article className={`idc${picked ? ' done' : ''}`}>
      <header><Face player={player} className="ph" /><div><b>{player.name}</b><small>Jugador · {player.club?.name || ''}{player.apiPlayerId ? ` · hoy ${player.apiPlayerId}` : ''}</small></div>
        <span className={`tag ${picked ? 's-auto' : 's-manual'}`}>{picked ? `ID ${picked}` : player.apiPlayerId ? 'Cambiar' : 'Falta el ID'}</span></header>
      {player.club?.apiTeamId ? (
        <button type="button" className="btn o sm full" disabled={squad.loading} onClick={() => squad.run('squad', { team: player.club.apiTeamId })}>
          {squad.loading ? <span className="spin" /> : `Buscar en el plantel de ${player.club.name}`}
        </button>
      ) : <p className="hint" style={{ margin: '0 0 8px' }}>Su club no está conectado, así que se busca por apellido en toda la API.</p>}
      {squad.error && <p className="hint cs-bad">{squad.error}</p>}
      {squadList && (
        <ul className="rl">
          {!guess && <li><span className="hint">No coincide con nadie del plantel: elegilo de la lista o buscalo por apellido.</span></li>}
          {squadList.slice(0, guess ? 6 : 30).map((p) => (
            <li key={p.id} className={p === guess ? 'best' : ''}>
              <span><b>{p.name}</b> <small>{p.number ? `#${p.number} · ` : ''}{p.position || ''} · ID {p.id}</small>{p === guess && <em>Coincide</em>}</span>
              <button type="button" className={`btn${p === guess ? '' : ' o'}`} onClick={() => onPick(p.id)}>Es él</button>
            </li>
          ))}
        </ul>
      )}
      <form className="srch" style={{ marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); s.run('players', { q }) }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar jugador por apellido en API-Football" />
        <button type="submit" className="btn o" disabled={s.loading}>{s.loading ? <span className="spin" /> : 'Buscar'}</button>
      </form>
      {s.error && <p className="hint cs-bad">{s.error}</p>}
      {s.data?.results && (
        <ul className="rl">
          {!s.data.results.length && <li><span className="hint">Sin resultados con ese apellido.</span></li>}
          {s.data.results.slice(0, 10).map((r) => (
            <li key={r.id}>
              <span>{r.photo && <img src={r.photo} alt="" />}<b>{r.name}</b> <small>{[r.nationality, r.birth, r.position].filter(Boolean).join(' · ')} · ID {r.id}</small></span>
              <button type="button" className="btn o" onClick={() => onPick(r.id)}>Es él</button>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

function Ids({ toast }) {
  const clubs = useMemo(() => getClubsWithPlayers(), [])
  const byClub = useMemo(() => Object.fromEntries(clubs.map((c) => [c.id, c])), [clubs])
  const roster = useMemo(() => ROSTER.map((p) => ({ ...p, club: byClub[p.clubId] })), [byClub])
  const [picked, setPicked] = useState({})
  const [extra, setExtra] = useState('')
  const noClub = clubs.filter((c) => !c.apiTeamId)
  const noPlayer = roster.filter((p) => !p.apiPlayerId && p.role !== 'DT')
  const changeList = roster.filter((p) => p.apiPlayerId && p.role !== 'DT')
  const extraPlayer = roster.find((p) => p.slug === extra)
  const statable = roster.filter((p) => p.role !== 'DT')
  const lines = [
    ...clubs.filter((c) => picked[`c:${c.id}`]).map((c) => `// src/data/clubs.js → ${c.name}\napiTeamId: ${picked[`c:${c.id}`]},`),
    ...roster.filter((p) => picked[`p:${p.slug}`]).map((p) => `// src/data/players.js → ${p.name}\napiPlayerId: ${picked[`p:${p.slug}`]},`),
  ]
  const pick = (k) => (id) => setPicked((s) => ({ ...s, [k]: id }))
  const copy = async () => {
    try { await navigator.clipboard.writeText(lines.join('\n\n')); toast('✓ Copiado: pegalo en los archivos y hacé deploy') } catch { toast('No se pudo copiar: seleccioná el texto a mano') }
  }

  return (
    <>
      <div className="idsum">
        <div><b>{clubs.length - noClub.length}<small>/{clubs.length}</small></b><span>clubes conectados</span></div>
        <div><b>{statable.length - noPlayer.length}<small>/{statable.length}</small></b><span>jugadores conectados</span></div>
        <div className="hint">Sin ID no hay sincronización: el club o el jugador se cargan a mano.</div>
      </div>
      {noClub.length + noPlayer.length === 0 && <p className="okl">✓ Todo está conectado con API-Football.</p>}
      <div className="todo">
        {noClub.map((c) => <ClubIdCard key={c.id} club={c} picked={picked[`c:${c.id}`]} onPick={pick(`c:${c.id}`)} />)}
        {noPlayer.map((p) => <PlayerIdCard key={p.slug} player={p} picked={picked[`p:${p.slug}`]} onPick={pick(`p:${p.slug}`)} />)}
        {extraPlayer && <PlayerIdCard key={extraPlayer.slug} player={extraPlayer} picked={picked[`p:${extraPlayer.slug}`]} onPick={pick(`p:${extraPlayer.slug}`)} />}
      </div>
      <div className="chg2">
        <span className="hint">¿Un ID cargado está mal?</span>
        <select className="sel" value={extra} onChange={(e) => setExtra(e.target.value)} aria-label="Revisar el ID de un jugador">
          <option value="">Revisar el ID de un jugador…</option>
          {changeList.map((p) => <option key={p.slug} value={p.slug}>{p.name} · {p.apiPlayerId}</option>)}
        </select>
      </div>
      <div className={`paste${lines.length ? '' : ' off'}`}>
        <header><h3 className="t">Para pegar en el código</h3><button type="button" className="btn" disabled={!lines.length} onClick={copy}>Copiar todo</button></header>
        <pre>{lines.length ? lines.join('\n\n') : 'Elegí un resultado arriba y aparece acá la línea para pegar.'}</pre>
        <p className="hint">Pegalo en los archivos indicados y hacé deploy: desde la próxima sincronización ya se actualizan solos.</p>
      </div>
    </>
  )
}

export default function SyncPage() {
  const [status, setStatus] = useState(null)
  const [runs, setRuns] = useState(loadRuns)
  const [toast, toastNode] = useToast()
  const global = useSyncAll()
  const { rows } = useHomeData(runs[0]?.at || global.lastRunAt?.getTime())
  const readStatus = () => callApiFootball('status').then(setStatus).catch(() => setStatus(false))
  useEffect(() => { readStatus() }, [global.lastRunAt]) // eslint-disable-line react-hooks/exhaustive-deps

  // Última vez que la sincronización escribió un partido en una landing.
  const lastAuto = useMemo(() => {
    let t = 0
    rows.forEach(({ matches }) => ['last', 'next'].forEach((s) => { const m = matches?.[s]; if (m && m.source !== 'manual') t = Math.max(t, Date.parse(m.updated_at || '') || 0) }))
    return t ? new Date(t) : null
  }, [rows])
  const lastPanel = runs[0] ? new Date(runs[0].at) : null
  const last = [lastAuto, lastPanel, global.lastRunAt].filter(Boolean).sort((a, b) => b - a)[0]
  const next = nextScheduledSync()
  const errs = runs[0]?.errors || 0
  const noApi = getClubsWithPlayers().filter((c) => !c.apiTeamId).length

  return (
    <div className="pg-sync dclubs">
      <div className="head rv"><div><h1 className="t">Sincronización</h1><p>API-Football actualiza solo los partidos y las estadísticas. Acá ves cómo va y lo forzás si hace falta.</p></div></div>
      <div className="box stbox rv">
        <div className="stt">
          {global.running
            ? <span className="big run"><i className="dot" />Sincronizando</span>
            : status === false ? <span className="big bad"><i className="dot" />Sin conexión con la API</span>
              : errs ? <span className="big warn"><i className="dot" />{N(errs, 'club', 'clubes')} con error</span>
                : <span className="big"><i className="dot" />Todo al día</span>}
          <span>Última: <b>{whenLabel(last)}</b></span>
          <span>Próxima: <b>{whenLabel(next)}</b> (automática)</span>
          {noApi > 0 && <a href="#ids" className="lk">{N(noApi, 'club se carga', 'clubes se cargan')} a mano</a>}
        </div>
      </div>

      <div className="top2">
        <section className="box"><div className="bh"><div><h2 className="t">Sincronizar</h2><p>Último resultado, próximo partido y estadísticas de cada club</p></div></div>
          <Runner status={status} toast={toast} onDone={(all) => { setRuns(all); readStatus() }} /></section>
        <div className="side2">
          <section className="box"><div className="bh"><div><h2 className="t">Consumo de hoy</h2><p>Se reinicia a las 21:00</p></div>
            <button type="button" className="btn o sm" onClick={() => { setStatus(null); readStatus() }}>Actualizar</button></div>
            <Quota status={status} /></section>
          <section className="box"><div className="bh"><div><h2 className="t">Horario</h2><p>Próximos días</p></div></div><Schedule /></section>
        </div>
      </div>

      <div className="sec"><h2 className="t">Últimas corridas</h2><span className="hint">Tocá una para ver qué cambió</span></div>
      <div className="box" style={{ padding: '0 18px' }}><Runs runs={runs} lastAuto={lastAuto} /></div>

      <div className="sec"><h2 className="t">Completar historial</h2><span className="hint">Para las fichas y Estadísticas. No toca las landings.</span></div>
      <History status={status} toast={toast} />

      <div className="sec" id="ids"><h2 className="t">IDs de API-Football</h2><span className="hint">Lo que falta conectar</span></div>
      <Ids toast={toast} />
      <p className="note">¿Algo raro en un club? Abrilo desde <Link to="/clubes" className="lk">Clubes</Link> para cargarlo o bloquearlo a mano.</p>
      {toastNode}
    </div>
  )
}
