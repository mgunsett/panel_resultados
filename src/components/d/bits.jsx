import { playerInitials } from '../../data/players'
import { clubInitials } from '../../data/clubs'

// Piezas chicas del estilo D que se repiten en varias páginas.

export function Face({ player, className = '', alt = '' }) {
  if (player?.photo) return <img className={className} src={player.photo} alt={alt} loading="lazy" />
  return <span className={`ini ${className}`} aria-hidden={!alt || undefined}>{playerInitials(player?.name || '')}</span>
}

export function Crest({ club, className = '', alt = '' }) {
  if (club?.crest) return <img className={className} src={club.crest} alt={alt} loading="lazy" />
  if (!club) return null
  return <span className={`ini ${className}`} aria-hidden="true">{clubInitials(club.name || '')}</span>
}

export const Lupa = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
)

export function Loading({ label = 'Cargando…' }) {
  return <div className="loading" role="status"><div style={{ display: 'grid', justifyItems: 'center' }}><i />{label}</div></div>
}

export const STATUS = {
  ok: { color: 'var(--ok)', label: 'Al día' },
  rev: { color: 'var(--or)', label: 'Revisar' },
  dt: { color: 'var(--mute)', label: 'DT' },
}

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const longDate = (d = new Date()) => `${DAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`
export const DAY_LONG = DAYS
export const MONTH_LONG = MONTHS
