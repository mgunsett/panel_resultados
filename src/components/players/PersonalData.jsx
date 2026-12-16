// ─── DATOS PERSONALES (versión chica) ────────────────────────────
// Una franja compacta con lo que se carga en "Editar jugador → Datos
// personales": edad y nacimiento, nacionalidad, posición, dorsal,
// altura, peso y pie hábil. Muestra sólo lo que está cargado.
// `layout="grid"`: en dos columnas, para la tarjeta angosta de la ficha.
// Si no hay nada y se pasa `onEdit`, ofrece completarlos.

// Acepta "aaaa-mm-dd" (input date / API-Football) y "dd/mm/aaaa".
export function parseBirth(v) {
  const s = String(v || '').trim()
  let y, m, d
  let r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (r) [, y, m, d] = r.map(Number)
  else if ((r = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) [, d, m, y] = r.map(Number)
  else return null
  const date = new Date(y, m - 1, d)
  return Number.isNaN(date.getTime()) ? null : date
}

export function ageOf(date, now = new Date()) {
  if (!date) return null
  let a = now.getFullYear() - date.getFullYear()
  if (now.getMonth() < date.getMonth() || (now.getMonth() === date.getMonth() && now.getDate() < date.getDate())) a -= 1
  return a >= 0 && a < 80 ? a : null
}

const pad = (n) => String(n).padStart(2, '0')
const withUnit = (v, unit) => (/^\d+([.,]\d+)?$/.test(String(v).trim()) ? `${String(v).trim()} ${unit}` : String(v).trim())

export function personalItems(profile = {}) {
  const p = profile || {}
  const born = parseBirth(p.birthDate)
  const age = ageOf(born)
  const items = []
  if (born || p.birthDate) {
    items.push({
      k: 'Edad',
      v: age !== null ? `${age} años` : p.birthDate,
      sub: born ? `${pad(born.getDate())}/${pad(born.getMonth() + 1)}/${born.getFullYear()}` : '',
    })
  }
  if (p.nationality) items.push({ k: 'Nacionalidad', v: p.nationality })
  if (p.position) items.push({ k: 'Posición', v: p.position })
  if (p.number) items.push({ k: 'Dorsal', v: `#${String(p.number).replace(/^#/, '')}` })
  if (p.height) items.push({ k: 'Altura', v: withUnit(p.height, 'cm') })
  if (p.weight) items.push({ k: 'Peso', v: withUnit(p.weight, 'kg') })
  if (p.foot) items.push({ k: 'Pie', v: p.foot })
  // En la grilla de dos columnas, si quedan impares el último toma el
  // ancho para no dejar un hueco; el lugar de nacimiento va siempre a lo ancho.
  if (items.length % 2 === 1) items[items.length - 1].fill = true
  if (p.birthPlace) items.push({ k: 'Nació en', v: p.birthPlace, wide: true })
  return items
}

export default function PersonalData({ profile, layout = 'row', onEdit, className = '' }) {
  const items = personalItems(profile)
  if (!items.length) {
    if (!onEdit) return null
    return (
      <div className={`pdata-empty ${className}`}>
        <span>Sin datos personales cargados.</span>
        <button type="button" onClick={onEdit}>Completarlos</button>
      </div>
    )
  }
  return (
    <dl className={`pdata ${layout === 'grid' ? 'grid' : ''} ${className}`} aria-label="Datos personales">
      {items.map((it) => (
        <div key={it.k} className={[it.wide && 'wide', it.fill && 'fill'].filter(Boolean).join(' ') || undefined}>
          <dt>{it.k}</dt>
          <dd title={it.sub ? `${it.v} · ${it.sub}` : it.v}>{it.v}{it.sub && <small><b> · </b>{it.sub}</small>}</dd>
        </div>
      ))}
    </dl>
  )
}
