import { clubView } from '../../lib/clubsData'
import { Face } from '../d/bits'

// Piezas de Clubes en el estilo D: estado, línea de partido, partido
// como se ve en la landing y fotos de los jugadores.

export const STATUS_D = {
  ok: { label: 'Al día', c: 'ok' },
  lock: { label: 'Bloqueado', c: 'warn' },
  dif: { label: 'Revisar', c: 'warn' },
  manual: { label: 'Carga manual', c: 'warn' },
  vacio: { label: 'Sin partidos', c: 'bad' },
}

// Qué botón resuelve cada aviso y en qué partido abre el editor.
export function statusFix(entry) {
  const { status, outOfSync = {}, matches = {}, rows = [] } = entry
  if (status.id === 'lock') return { label: 'Revisar y desbloquear', slot: matches.last?.locked ? 'last' : 'next' }
  if (status.id === 'dif') return { label: `Igualar a ${rows.length === 2 ? 'los 2' : `los ${rows.length}`}`, slot: outOfSync.last ? 'last' : 'next' }
  if (status.id === 'manual') return { label: 'Cargar resultado', slot: 'last' }
  if (status.id === 'vacio') return { label: 'Cargar próximo', slot: 'next' }
  return null
}

export const Pill = ({ id }) => {
  const s = STATUS_D[id] || STATUS_D.ok
  return <span className={`tag cs-${s.c}`}><i className="dot2" />{s.label}</span>
}

export function Badge({ name, src, className = '' }) {
  if (src) return <img className={`bd ${className}`} src={src} alt="" />
  return <span className={`bd ini ${className}`}>{String(name || '?').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ ]/g, '').slice(0, 3).toUpperCase()}</span>
}

export function Avatars({ players, n = 5 }) {
  return (
    <span className="avs">
      {players.slice(0, n).map((p) => <Face key={p.slug} player={p} alt={p.name} />)}
      {players.length > n && <b>+{players.length - n}</b>}
    </span>
  )
}

// «Último  G  3-1 vs Cienciano  Sáb 13»
export function MatchLine({ match, club, slot }) {
  const v = clubView(match, club)
  const k = <span className="k">{slot === 'last' ? 'Último' : 'Próximo'}</span>
  if (!v) return <div className="ml">{k}<span className="miss">Sin cargar</span></div>
  const vs = v.rival ? `${v.cond === 'V' ? 'en' : 'vs'} ${v.rival}` : `${match.home_team} vs ${match.away_team}`
  if (slot === 'last') {
    return (
      <div className="ml">{k}
        {v.res ? <em className={`rs r-${v.res}`}>{v.res}</em> : <em className="rs cnd">–</em>}
        <span className="tx">{v.played && <b>{v.gf}-{v.gc}</b>} {vs}</span><span className="w">{v.day}</span>
      </div>
    )
  }
  return (
    <div className="ml">{k}<em className="rs cnd">{v.cond || '·'}</em><span className="tx">{vs}</span><span className="w">{[v.day, v.time].filter(Boolean).join(' · ')}</span></div>
  )
}

// El partido tal como lo ve la landing (local a la izquierda).
export function LandingCard({ match, slot }) {
  if (!match?.home_team && !match?.away_team) {
    return <div className="lc empty"><b>Sin partido cargado</b><span>La landing no muestra nada en este lugar.</span></div>
  }
  const hs = match.home_score; const as = match.away_score
  const played = slot === 'last' && hs !== '' && hs !== null && hs !== undefined && as !== '' && as !== null && as !== undefined
  const center = played ? `${hs}-${as}` : slot === 'next' && match.match_time ? match.match_time : 'VS'
  const meta = [match.competition, match.match_date, match.stadium].filter(Boolean).join(' · ')
  return (
    <div className="lc">
      <div className="lt">
        <div className="tm"><Badge name={match.home_team} src={match.home_shield} /><b>{match.home_team || 'Local'}</b></div>
        <div className="ce"><strong>{center}</strong><small>{played ? 'Final' : match.match_date || ''}</small></div>
        <div className="tm"><Badge name={match.away_team} src={match.away_shield} /><b>{match.away_team || 'Visitante'}</b></div>
      </div>
      {meta && <p>{meta}</p>}
    </div>
  )
}
