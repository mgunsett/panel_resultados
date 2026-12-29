import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '@chakra-ui/react'
import { callApiFootball } from '../../lib/apiFootball'
import { longDate, shortDate } from '../../lib/profileData'

// ─── NÚMEROS DE UN DT CON SU EQUIPO ──────────────────────────────
// Lo que la sincronización guarda en stats/coach (netlify/lib/coach.js):
// los partidos oficiales del equipo desde que el DT asumió.
//   CoachStrip  la tira de Jugadores
//   CoachBoard  el tablero de la ficha

const pct = (v) => (v === null || v === undefined ? '—' : `${String(v).replace('.', ',')}%`)
const dec = (v) => (v === null || v === undefined ? '—' : Number(v).toFixed(2).replace('.', ','))
const avg = (n, pj) => (pj ? `${dec(n / pj)} por partido` : '')
const share = (n, pj) => (pj ? `${Math.round((n / pj) * 100)}%` : '')

export const COACH_MATCH_COLUMNS = [
  { key: 'fecha', label: 'Fecha', kind: 'date' },
  { key: 'competicion', label: 'Competición', kind: 'text' },
  { key: 'rival', label: 'Rival', kind: 'text' },
  { key: 'condicion', label: 'Condición (L/V)', kind: 'text' },
  { key: 'gf', label: 'Goles a favor', kind: 'num' },
  { key: 'gc', label: 'Goles en contra', kind: 'num' },
  { key: 'resultado', label: 'Resultado', kind: 'text' },
]
export const COACH_TOTAL_COLUMNS = [
  { key: 'nombre', label: 'Competición', kind: 'text' },
  { key: 'pj', label: 'PJ', kind: 'num' },
  { key: 'g', label: 'G', kind: 'num' },
  { key: 'e', label: 'E', kind: 'num' },
  { key: 'p', label: 'P', kind: 'num' },
  { key: 'gf', label: 'GF', kind: 'num' },
  { key: 'gc', label: 'GC', kind: 'num' },
  { key: 'vallasInvictas', label: 'Vallas invictas', kind: 'num' },
  { key: 'pctPuntos', label: '% de puntos', kind: 'num' },
]

export function CoachStrip({ coach }) {
  return (
    <div className="strip c4 rv">
      {[
        ['Partidos', coach.pj, `Desde el ${longDate(coach.desde)}`],
        ['Ganados', coach.g, share(coach.g, coach.pj)],
        ['Empatados', coach.e, share(coach.e, coach.pj)],
        ['Perdidos', coach.p, share(coach.p, coach.pj)],
        ['% de puntos', pct(coach.pctPuntos), `${coach.puntos} de ${coach.pj * 3} puntos`, true],
        ['Goles a favor', coach.gf, avg(coach.gf, coach.pj)],
        ['En contra', coach.gc, avg(coach.gc, coach.pj)],
        ['Vallas invictas', coach.vallasInvictas, share(coach.vallasInvictas, coach.pj)],
      ].map(([k, v, sub, a]) => <div key={k}><span>{k}</span><b className={a ? 'a' : ''}>{v}</b><small>{sub}</small></div>)}
    </div>
  )
}

function UpdateNow({ club, onSynced }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      const res = await callApiFootball('sync', { club: club.id }, { method: 'POST' })
      const report = res.clubs?.[0]
      if (report?.error) throw new Error(report.error)
      toast({ title: 'Sincronizado', description: report?.coach, status: 'success', duration: 6000 })
      onSynced?.()
    } catch (err) {
      toast({ title: 'No se pudo actualizar', description: err.message, status: 'error', duration: 7000 })
    } finally {
      setBusy(false)
    }
  }
  return <button type="button" className="btn o sm" onClick={run} disabled={busy}>{busy ? 'Actualizando…' : 'Actualizar ahora'}</button>
}

// Etapas terminadas, de la más nueva a la más vieja.
function PastClubs({ history }) {
  const list = Object.values(history?.clubes || {}).sort((a, b) => b.desde.localeCompare(a.desde))
  if (!list.length) return null
  return (
    <div className="s12 box rv">
      <div className="bh"><div><h2 className="t">Ex clubes</h2><p>Números fijos: se cargaron una sola vez desde API-Football.</p></div></div>
      <div style={{ overflowX: 'auto' }}>
        <table className="stt">
          <thead><tr><th>Club</th><th>Desde</th><th>Hasta</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>% pts</th></tr></thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.equipo + c.desde}><td style={{ font: '700 14px Archivo' }}>{c.equipo}</td><td style={{ whiteSpace: 'nowrap' }}>{longDate(c.desde)}</td><td style={{ whiteSpace: 'nowrap' }}>{longDate(c.hasta)}</td><td>{c.pj}</td><td>{c.g}</td><td>{c.e}</td><td>{c.p}</td><td>{c.gf}</td><td>{c.gc}</td><td style={{ color: 'var(--or)' }}>{pct(c.pctPuntos)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function CoachBoard({ coach, history, club, since, readOnly, onEditDate, onSynced }) {
  if (!club?.apiTeamId) {
    return (
      <div className="empty">
        {readOnly ? 'Todavía no hay números cargados para este perfil.'
          : <>Falta el ID de API-Football de {club?.name || 'su equipo'}: sin eso no se pueden traer sus partidos. <Link to="/sincronizacion#ids" style={{ color: 'var(--or)', fontWeight: 800 }}>Buscarlo en Sincronización</Link></>}
      </div>
    )
  }
  if (!coach) {
    return (
      <div className="empty" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
        {readOnly ? 'Todavía no hay números cargados para este perfil.' : 'Todavía no se calcularon sus números. Se cargan solos en la próxima sincronización, o ahora con el botón.'}
        {!readOnly && <UpdateNow club={club} onSynced={onSynced} />}
      </div>
    )
  }
  // La fecha se cambió en el panel y todavía no se recalculó.
  const pending = !readOnly && since && since !== coach.desde
  const matches = [...coach.partidos].reverse()
  const kpis = [
    ['Partidos', coach.pj, 'Oficiales'],
    ['Ganados', coach.g, share(coach.g, coach.pj)],
    ['Empatados', coach.e, share(coach.e, coach.pj)],
    ['Perdidos', coach.p, share(coach.p, coach.pj)],
    ['% de puntos', pct(coach.pctPuntos), `${coach.puntos} de ${coach.pj * 3} puntos`],
    ['Goles a favor', coach.gf, avg(coach.gf, coach.pj)],
    ['Goles en contra', coach.gc, avg(coach.gc, coach.pj)],
    ['Vallas invictas', coach.vallasInvictas, share(coach.vallasInvictas, coach.pj)],
  ]
  return (
    <div className="bento">
      <div className="s12 box rv">
        <div className="bh">
          <div>
            <h2 className="t">{coach.equipo}</h2>
            <p>Desde el {longDate(coach.desde)}{!readOnly && coach.desdeFuente === 'api' ? ' (fecha de API-Football)' : ''}{!readOnly && <> · <button type="button" className="lkb" onClick={onEditDate}>Corregir fecha</button></>}</p>
          </div>
          {!readOnly && <UpdateNow club={club} onSynced={onSynced} />}
        </div>
        {pending && <p className="pend" role="status">La fecha ahora es {longDate(since)}. Tocá «Actualizar ahora» para recalcular.</p>}
        <div className="sgrid c4">
          {kpis.map(([k, v, sub]) => <div key={k}><span>{k}</span><b>{v}</b><small>{sub}</small></div>)}
        </div>
        {coach.pj > 0 && (
          <div className="gep" role="img" aria-label={`${coach.g} ganados, ${coach.e} empatados y ${coach.p} perdidos`}>
            <i style={{ flex: coach.g, background: 'var(--ok)' }} /><i style={{ flex: coach.e, background: '#5a554e' }} /><i style={{ flex: coach.p, background: 'var(--bad)' }} />
          </div>
        )}
      </div>
      <div className="s6 half box rv">
        <div className="bh"><h2 className="t">Partidos</h2></div>
        {!matches.length ? <div className="empty">Sin partidos oficiales desde que asumió.</div> : (
          <div className="mlw">
            <table className="ml">
              <thead><tr><th>Fecha</th><th>Rival</th><th className="hm cp">Competición</th><th>Res.</th></tr></thead>
              <tbody>
                {matches.map((m) => (
                  <tr key={m.fixtureId}>
                    <td style={{ whiteSpace: 'nowrap' }}>{shortDate(m.fecha)}</td>
                    <td><b>{m.condicion === 'V' ? 'en' : 'vs'} {m.rival}</b></td>
                    <td className="hm cp" style={{ color: 'var(--mute)' }}>{m.competicion}</td>
                    <td style={{ whiteSpace: 'nowrap' }}><em className={`r-${m.resultado}`}>{m.resultado}</em> <b style={{ font: '400 17px Anton' }}>{m.gf}-{m.gc}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {coach.competiciones.length > 0 && (
        <div className="s6 half box rv">
          <div className="bh"><h2 className="t">Por competición</h2></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="stt">
              <thead><tr><th>Competición</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>GF</th><th>GC</th><th>% pts</th></tr></thead>
              <tbody>
                {coach.competiciones.map((c) => (
                  <tr key={c.nombre}><td style={{ font: '700 14px Archivo' }}>{c.nombre}</td><td>{c.pj}</td><td>{c.g}</td><td>{c.e}</td><td>{c.p}</td><td>{c.gf}</td><td>{c.gc}</td><td style={{ color: 'var(--or)' }}>{pct(c.pctPuntos)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <PastClubs history={history} />
    </div>
  )
}
