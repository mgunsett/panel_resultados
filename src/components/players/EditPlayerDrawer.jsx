import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useToast } from '@chakra-ui/react'
import { clubs, getClub } from '../../data/clubs'
import { playerInitials } from '../../data/players'
import { filePlayer, useRoster } from '../../lib/rosterStore'
import {
  PROFILE_FIELDS, formFromPlayer, validate, checkUrl, today, LANDING_RE, DRIVE_RE, savePlayerEdit, resetPlayerEdit,
} from '../../lib/playerEdit'
import { fetchApiProfile, positionEs, toWebp, uploadPlayerPhoto, uploadClubCrest, MAX_IMAGE_MB } from '../../lib/newPlayer'
import PlayerAccess from './PlayerAccess'
import '../../styles/d.css'
import '../../styles/edit-player.css'

// ─── EDITAR JUGADOR (P1 "Panel lateral") ─────────────────────────
// Cajón a la derecha que abre el lápiz o el botón Editar. Edita todo lo
// de la ficha menos el slug. Arriba hay un índice fijo que marca en qué
// parte estás y cuántos cambios hay en cada una; cada campo cambiado se
// marca en naranja con "Deshacer"; el pie cuenta los cambios y, si
// cerrás con algo sin guardar, pregunta antes.
// `focus` = 'landingUrl' | 'driveUrl' | 'profile' para entrar directo.
// Cómo se guarda cada caso: src/lib/playerEdit.js (sin cambios). La
// sección "Acceso al panel" va aparte: PlayerAccess.jsx.

const SECS = [
  { id: 'foto', title: 'Foto y nombre', short: 'Foto', keys: ['photo', 'name', 'role'] },
  { id: 'club', title: 'Club', short: 'Club', keys: ['clubId', 'coachSince', 'crest'] },
  { id: 'links', title: 'Links', short: 'Links', keys: ['landingUrl', 'driveUrl'] },
  { id: 'datos', title: 'Datos personales', short: 'Datos', keys: PROFILE_FIELDS.map(([k]) => `profile.${k}`) },
  { id: 'api', title: 'API-Football y clave', short: 'API', keys: ['apiPlayerId'] },
  { id: 'acceso', title: 'Acceso al panel', short: 'Acceso', keys: [] },
]
const FOCUS_SEC = { coachSince: 'club', landingUrl: 'links', driveUrl: 'links', profile: 'datos' }

const read = (f, k) => (k.startsWith('profile.') ? f.profile[k.slice(8)] : f[k])
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const cacheBust = (url) => `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}`

// Estado del panel para un banner: `open()` abre todo, `open('driveUrl')`
// entra directo a ese link.
export function useEditPlayer(player) {
  const [state, setState] = useState({ isOpen: false, focus: null })
  const open = (focus = null) => setState({ isOpen: true, focus: typeof focus === 'string' ? focus : null })
  const drawer = (
    <EditPlayerDrawer player={player} isOpen={state.isOpen} focus={state.focus}
      onClose={() => setState((s) => ({ ...s, isOpen: false }))} />
  )
  return { open, drawer }
}

function Field({ k, label, changed, onUndo, hint, error, children }) {
  const id = `ep-${k.replace('.', '-')}`
  return (
    <div className={`ef${changed ? ' chg' : ''}`}>
      <span className="l">
        <label htmlFor={id}>{label}</label>
        {changed && <span className="ct">Cambió</span>}
        {changed && <button type="button" className="undo" onClick={onUndo} aria-label={`Deshacer ${label}`}>Deshacer</button>}
      </span>
      {children}
      {(error || hint) && <p className={`hint${error ? ' err' : hint?.ok ? ' ok' : ''}`} id={`${id}-h`}>{error || hint?.text || hint}</p>}
    </div>
  )
}

function Drop({ onFile, title, hint, accept = 'image/jpeg,image/png,image/webp', minH }) {
  const input = useRef(null)
  const [over, setOver] = useState(false)
  const pick = (files) => files?.[0] && onFile(files[0])
  return (
    <>
      <input ref={input} type="file" accept={accept} hidden onChange={(e) => { pick(e.target.files); e.target.value = '' }} />
      <button type="button" className={`drop${over ? ' over' : ''}`} style={minH ? { minHeight: minH } : undefined}
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files) }}>
        <b>{title}</b>{hint && <span>{hint}</span>}
      </button>
    </>
  )
}

export default function EditPlayerDrawer({ player, isOpen, onClose, focus }) {
  if (!player || !isOpen) return null
  return createPortal(<Drawer player={player} onClose={onClose} focus={focus} />, document.body)
}

function Drawer({ player, onClose, focus }) {
  const toast = useToast()
  const roster = useRoster()
  const base = player && !player.panel ? filePlayer(player.slug) : null
  const initial = useMemo(() => formFromPlayer(player), [player])
  const [form, setForm] = useState(initial)
  const [photo, setPhoto] = useState({ status: 'idle' })
  const [crest, setCrest] = useState({ status: 'idle' })
  const [apiState, setApiState] = useState({ status: 'idle' })
  const [saving, setSaving] = useState(false)
  const [touched, setTouched] = useState(false)
  const [ask, setAsk] = useState(null) // null | 'close' | 'reset'
  const [cur, setCur] = useState(FOCUS_SEC[focus] || 'foto')
  const dr = useRef(null)
  const body = useRef(null)
  const idx = useRef(null)
  const previews = useRef([])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const setProfile = (k, v) => setForm((f) => ({ ...f, profile: { ...f.profile, [k]: v } }))
  const changed = (k) => {
    if (k === 'photo') return photo.status === 'ok'
    if (k === 'crest') return crest.status === 'ok'
    return read(form, k) !== read(initial, k)
  }
  const undo = (k) => {
    if (k === 'photo') return setPhoto({ status: 'idle' })
    if (k.startsWith('profile.')) return setProfile(k.slice(8), initial.profile[k.slice(8)])
    if (k === 'clubId') setCrest({ status: 'idle' })
    return set({ [k]: initial[k] })
  }
  const errors = validate(form)
  const shownErr = (k) => (k === 'name' && !touched && !changed('name') ? null : errors[k] || null)
  const nChanges = SECS.flatMap((s) => s.keys).filter(changed).length
  const dirty = nChanges > 0
  const nErrors = Object.keys(errors).filter(shownErr).length
  const club = getClub(form.clubId)
  // El escudo sólo se cambia acá si el club vino con este jugador desde
  // el alta (panelClub). Los de clubs.js son compartidos.
  const crestEditable = Boolean(player.panel && player.panelClub?.id && player.panelClub.id === form.clubId)
  const landingCheck = checkUrl(form.landingUrl, LANDING_RE, 'Se conecta con el botón Landing del banner.')
  const driveCheck = checkUrl(form.driveUrl, DRIVE_RE, 'Se conecta con el botón Fotos del banner.')
  const sortedClubs = useMemo(() => [...clubs].sort((a, b) => a.name.localeCompare(b.name, 'es')), [])

  // Foco al abrir, Escape, Tab atrapado adentro y scroll del fondo bloqueado.
  useEffect(() => {
    const prevFocus = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const target = focus && FOCUS_SEC[focus] ? dr.current?.querySelector(focus === 'profile' ? '#ep-profile-birthDate' : `#ep-${focus}`) : null
    if (target) {
      dr.current.querySelector(`#eps-${FOCUS_SEC[focus]}`)?.scrollIntoView({ block: 'start' })
      target.focus({ preventScroll: true })
    } else dr.current?.querySelector('.x')?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      previews.current.forEach((u) => URL.revokeObjectURL(u))
      prevFocus?.focus?.()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const tryClose = () => { if (saving) return; if (dirty) setAsk('close'); else onClose() }
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); if (ask) setAsk(null); else tryClose(); return }
    if (e.key !== 'Tab') return
    const els = [...dr.current.querySelectorAll('button:not([disabled]),input:not([disabled]):not([hidden]),select,a[href],[tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null)
    if (!els.length) return
    const first = els[0]; const last = els[els.length - 1]
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }

  // Índice: marca la sección visible y la centra en la tira.
  const onScroll = () => {
    const el = body.current
    const top = el.getBoundingClientRect().top + 60
    let now = SECS[0].id
    SECS.forEach((s) => { const n = el.querySelector(`#eps-${s.id}`); if (n && n.getBoundingClientRect().top <= top) now = s.id })
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) now = SECS[SECS.length - 1].id
    if (now !== cur) setCur(now)
  }
  useEffect(() => {
    const b = idx.current?.querySelector(`[data-s="${cur}"]`)
    if (b) idx.current.scrollTo({ left: b.offsetLeft - idx.current.clientWidth / 2 + b.clientWidth / 2, behavior: reduceMotion() ? 'auto' : 'smooth' })
  }, [cur])
  const jump = (id) => body.current.querySelector(`#eps-${id}`)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' })

  const pickImage = (setter, max) => async (file) => {
    setter({ status: 'processing' })
    try {
      const blob = await toWebp(file, max)
      const preview = URL.createObjectURL(blob)
      previews.current.push(preview)
      setter({ status: 'ok', blob, preview })
    } catch (err) {
      setter({ status: 'err', error: err.message })
    }
  }

  const importApi = async () => {
    const id = Number(form.apiPlayerId)
    if (!id) return
    setApiState({ status: 'loading' })
    try {
      const data = await fetchApiProfile(id)
      const vals = {
        birthDate: data.birthDate, birthPlace: data.birthPlace, nationality: data.nationality, height: data.height,
        weight: data.weight, position: positionEs(data.position), number: data.number != null ? String(data.number) : '',
      }
      const filled = Object.entries(vals).filter(([, v]) => v)
      const sameClub = data.team && clubs.find((c) => c.apiTeamId === data.team.id)
      setForm((f) => ({
        ...f,
        profile: { ...f.profile, ...Object.fromEntries(filled) },
        clubId: sameClub ? sameClub.id : f.clubId,
      }))
      const extra = data.team && !sameClub ? ` Su club en la API es ${data.team.name}, que no está en el panel: el club no se cambió.` : ''
      setApiState({ status: 'ok', msg: `Se completaron ${filled.length} datos desde API-Football (marcados como Cambió). Revisalos y guardá.${extra}` })
    } catch (err) {
      setApiState({ status: 'err', msg: err.message })
    }
  }

  const save = async () => {
    setTouched(true)
    const bad = Object.keys(errors)
    if (bad.length) {
      const el = body.current.querySelector(`#ep-${bad[0]}`)
      el?.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' }); el?.focus({ preventScroll: true })
      return
    }
    setSaving(true)
    try {
      let next = form
      if (photo.status === 'ok') next = { ...next, photo: cacheBust(await uploadPlayerPhoto(player.slug, photo.blob)) }
      let crestUrl = null
      if (crest.status === 'ok' && crestEditable) crestUrl = cacheBust(await uploadClubCrest(player.slug, player.panelClub.name, crest.blob))
      const count = await savePlayerEdit({ player, base, form: next, crest: crestUrl })
      await roster.refresh()
      toast({
        status: 'success', position: 'bottom-right', duration: 4000,
        title: 'Jugador actualizado',
        description: count === 0 ? 'Quedó igual que en players.js.' : `${nChanges} ${nChanges === 1 ? 'cambio guardado' : 'cambios guardados'}.`,
      })
      onClose()
    } catch (err) {
      toast({ status: 'error', position: 'bottom-right', duration: 7000, title: 'No se pudo guardar', description: err.message })
    } finally {
      setSaving(false)
    }
  }

  const reset = async () => {
    setSaving(true)
    try {
      await resetPlayerEdit(player)
      await roster.refresh()
      toast({ status: 'success', position: 'bottom-right', duration: 4000, title: 'Cambios descartados', description: 'Volvió a lo que dice players.js.' })
      onClose()
    } catch (err) {
      toast({ status: 'error', position: 'bottom-right', duration: 7000, title: 'No se pudo descartar', description: err.message })
      setSaving(false)
    }
  }

  const photoSrc = photo.status === 'ok' ? photo.preview : form.photo
  const secCount = (s) => s.keys.filter(changed).length
  const secErr = (s) => s.keys.filter((k) => shownErr(k)).length
  const F = (k, label, extra = {}) => ({ k, label, changed: changed(k), onUndo: () => undo(k), ...extra })

  return (
    <div className="epd dz" onKeyDown={onKey}>
      <div className="scrim" onClick={tryClose} />
      <aside className="dr" ref={dr} role="dialog" aria-modal="true" aria-labelledby="ep-title">
        <header className="dh">
          {photoSrc ? <img src={photoSrc} alt="" /> : <span className="ini">{playerInitials(form.name || player.name)}</span>}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="k">Editar jugador</div>
            <h2 className="t" id="ep-title">{form.name || player.name}</h2>
            <div className="sub">
              <span className="code">{player.slug}</span>
              <span className="tag">{player.panel ? 'Alta en el panel' : `players.js${player.edited ? ' + cambios del panel' : ''}`}</span>
            </div>
          </div>
          <button type="button" className="x" aria-label="Cerrar" onClick={tryClose} disabled={saving}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </header>

        <nav className="idx" ref={idx} aria-label="Partes del formulario">
          {SECS.map((s) => {
            const n = secCount(s); const b = secErr(s)
            return (
              <button type="button" key={s.id} data-s={s.id} className={cur === s.id ? 'on' : undefined} aria-current={cur === s.id ? 'true' : undefined} onClick={() => jump(s.id)}>
                {s.short}
                {b ? <i className="bad" aria-label={`${b} con error`}>!</i> : n ? <i aria-label={`${n} ${n === 1 ? 'cambio' : 'cambios'}`}>{n}</i> : null}
              </button>
            )
          })}
        </nav>

        <div className="db" ref={body} onScroll={onScroll}>
          <section id="eps-foto" aria-labelledby="eph-foto">
            <h3 className="t" id="eph-foto">Foto y nombre</h3>
            <div className="stk">
              <div className="phrow">
                {photoSrc ? <img className="ph" src={photoSrc} alt="" /> : <span className="ph">{playerInitials(form.name)}</span>}
                <div className="phcol">
                  {photo.status === 'processing' ? <div className="busy">Optimizando…</div> : (
                    <Drop onFile={pickImage(setPhoto, 900)} title={photo.status === 'ok' ? 'Elegir otra foto' : 'Cambiar foto'} hint={`JPG, PNG o WebP · hasta ${MAX_IMAGE_MB} MB`} />
                  )}
                  {photo.status === 'err' && <div className="msg err" role="alert">{photo.error}</div>}
                  {photo.status === 'ok' && <button type="button" className="lnk" onClick={() => setPhoto({ status: 'idle' })}>Dejar la de antes</button>}
                </div>
              </div>
              <div className="g2">
                <Field {...F('name', 'Nombre')} error={shownErr('name')}>
                  <input id="ep-name" className="in" value={form.name} autoComplete="off" aria-invalid={Boolean(shownErr('name'))} onChange={(e) => set({ name: e.target.value })} />
                </Field>
                <Field {...F('role', 'Rol')}>
                  <select id="ep-role" className="in" value={form.role} onChange={(e) => set({ role: e.target.value })}>
                    <option value="">Jugador</option>
                    <option value="DT">DT</option>
                  </select>
                </Field>
              </div>
            </div>
          </section>

          <section id="eps-club" aria-labelledby="eph-club">
            <h3 className="t" id="eph-club">Club</h3>
            <div className="stk">
              <Field {...F('clubId', 'Club actual')}>
                <div className="clubrow">
                  {club ? <img className="crest" src={crest.status === 'ok' ? crest.preview : club.crest} alt="" /> : <span className="crest none" />}
                  <select id="ep-clubId" className="in" value={form.clubId} onChange={(e) => { set({ clubId: e.target.value }); setCrest({ status: 'idle' }) }}>
                    <option value="">Sin club</option>
                    {sortedClubs.map((c) => <option key={c.id} value={c.id}>{c.name}{c.country ? ` · ${c.country}` : ''}</option>)}
                  </select>
                </div>
              </Field>
              {form.role === 'DT' && (
                <Field {...F('coachSince', 'Dirige desde')} error={errors.coachSince}
                  hint={form.coachSince ? 'Sus números cuentan los partidos del equipo desde este día. Se recalculan en la próxima sincronización.' : 'Vacío: se usa la fecha de API-Football, que a veces está desactualizada.'}>
                  <input id="ep-coachSince" className="in" type="date" style={{ maxWidth: 220 }} min="1990-01-01" max={today()} value={form.coachSince}
                    aria-invalid={Boolean(errors.coachSince)} onChange={(e) => set({ coachSince: e.target.value })} />
                </Field>
              )}
              {crestEditable ? (
                <>
                  <Drop onFile={pickImage(setCrest, 400)} minH="64px" accept="image/png,image/webp,image/svg+xml"
                    title={crest.status === 'ok' ? 'Elegir otro escudo' : 'Cambiar escudo'} hint="PNG, WebP o SVG con fondo transparente" />
                  {crest.status === 'err' && <div className="msg err" role="alert">{crest.error}</div>}
                </>
              ) : (
                <p className="hint">{club ? 'El escudo es del club y lo comparten sus jugadores: se cambia en clubs.js.' : '¿El club no está en la lista? Se suma desde el alta de un jugador o en clubs.js.'}</p>
              )}
            </div>
          </section>

          <section id="eps-links" aria-labelledby="eph-links">
            <h3 className="t" id="eph-links">Links</h3>
            <div className="stk">
              <Field {...F('landingUrl', 'Landing page')} error={landingCheck.bad ? landingCheck.msg : null} hint={{ text: landingCheck.msg, ok: Boolean(form.landingUrl) }}>
                <input id="ep-landingUrl" className="in" type="url" inputMode="url" autoComplete="off" placeholder="https://nombre.netlify.app"
                  value={form.landingUrl} aria-invalid={landingCheck.bad} aria-describedby="ep-landingUrl-h" onChange={(e) => set({ landingUrl: e.target.value.trim() })} />
              </Field>
              <Field {...F('driveUrl', 'Carpeta de fotos en Drive')} error={driveCheck.bad ? 'Tiene que ser un link de drive.google.com.' : null} hint={{ text: driveCheck.msg, ok: Boolean(form.driveUrl) }}>
                <input id="ep-driveUrl" className="in" type="url" inputMode="url" autoComplete="off" placeholder="https://drive.google.com/drive/folders/…"
                  value={form.driveUrl} aria-invalid={driveCheck.bad} aria-describedby="ep-driveUrl-h" onChange={(e) => set({ driveUrl: e.target.value.trim() })} />
              </Field>
            </div>
          </section>

          <section id="eps-datos" aria-labelledby="eph-datos">
            <div className="sh">
              <h3 className="t" id="eph-datos">Datos personales</h3>
              <button type="button" className="btn o sm" onClick={importApi} disabled={!Number(form.apiPlayerId) || apiState.status === 'loading'}
                title={Number(form.apiPlayerId) ? undefined : 'Cargá primero el ID de API-Football'}>
                {apiState.status === 'loading' ? 'Trayendo…' : 'Traer de API-Football'}
              </button>
            </div>
            <div className="stk">
              <p className="hint">Se ven en la ficha y en Jugadores. Si tiene ID de API-Football, los podés traer de ahí y revisarlos antes de guardar.</p>
              {apiState.status === 'ok' && <div className="msg" role="status">{apiState.msg}</div>}
              {apiState.status === 'err' && <div className="msg err" role="alert">{apiState.msg}</div>}
              <div className="gf">
                {PROFILE_FIELDS.map(([k, l, ph, type]) => (
                  <Field key={k} {...F(`profile.${k}`, l)}>
                    <input id={`ep-profile-${k}`} className="in" type={type || 'text'} placeholder={ph} value={form.profile[k]}
                      inputMode={k === 'number' ? 'numeric' : undefined} onChange={(e) => setProfile(k, e.target.value)} />
                  </Field>
                ))}
              </div>
            </div>
          </section>

          <section id="eps-api" aria-labelledby="eph-api">
            <h3 className="t" id="eph-api">API-Football y clave</h3>
            <div className="stk">
              <Field {...F('apiPlayerId', 'ID de API-Football')} error={errors.apiPlayerId}
                hint={form.apiPlayerId !== initial.apiPlayerId ? 'La próxima sincronización trae las estadísticas de este ID.' : form.apiPlayerId ? 'Con este ID se sincronizan sus estadísticas.' : 'Sin ID no se le sincronizan estadísticas (sí los partidos de su club).'}>
                <input id="ep-apiPlayerId" className="in mono" style={{ maxWidth: 220 }} inputMode="numeric" placeholder="Ej: 6059" value={form.apiPlayerId}
                  aria-invalid={Boolean(errors.apiPlayerId)} onChange={(e) => set({ apiPlayerId: e.target.value.replace(/\D/g, '') })} />
              </Field>
              <div className="ef">
                <span className="l">Slug</span>
                <div className="codes"><span className="code">players/{player.slug}</span><span className="code">VITE_PLAYER_SLUG={player.slug}</span></div>
                <p className="hint">No se edita: es la ruta de sus partidos en Firestore y la variable de su landing. Cambiarlo dejaría la landing sin datos.</p>
              </div>
            </div>
          </section>

          <section id="eps-acceso" aria-labelledby="eph-acceso">
            <h3 className="t" id="eph-acceso">Acceso al panel</h3>
            <PlayerAccess player={player} isOpen />
          </section>
        </div>

        <footer className="df">
          {ask === 'close' ? (
            <div className="conf" role="alertdialog" aria-labelledby="ep-ask">
              <p id="ep-ask">¿Cerrar sin guardar? Se pierden {nChanges} {nChanges === 1 ? 'cambio' : 'cambios'}.</p>
              <div className="row">
                <button type="button" className="btn" autoFocus onClick={() => setAsk(null)}>Seguir editando</button>
                <button type="button" className="btn o" onClick={onClose}>Descartar y cerrar</button>
              </div>
            </div>
          ) : (
            <>
              {ask === 'reset' && (
                <div className="conf" role="alertdialog" aria-labelledby="ep-ask2">
                  <p id="ep-ask2">¿Volver a players.js? Se borran todos los cambios hechos desde el panel para este jugador.</p>
                  <div className="row">
                    <button type="button" className="btn sm" autoFocus onClick={reset} disabled={saving}>Sí, volver</button>
                    <button type="button" className="btn o sm" onClick={() => setAsk(null)} disabled={saving}>No</button>
                  </div>
                </div>
              )}
              <div className="row">
                <span className={`stt${nErrors && touched ? ' bad' : ''}`} aria-live="polite">
                  {nErrors && touched ? <><b>Revisá {nErrors === 1 ? '1 campo' : `${nErrors} campos`}</b> en rojo</>
                    : nChanges ? <><b>{nChanges} {nChanges === 1 ? 'cambio' : 'cambios'}</b> sin guardar</> : 'Sin cambios'}
                </span>
                {player.edited && !player.panel && ask !== 'reset' && (
                  <button type="button" className="rst" onClick={() => setAsk('reset')} disabled={saving}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" /></svg>
                    Volver a players.js
                  </button>
                )}
              </div>
              <div className="row btns">
                <button type="button" className="btn o" onClick={tryClose} disabled={saving}>Cancelar</button>
                <button type="button" className="btn" onClick={save} disabled={!dirty || saving || (touched && nErrors > 0)}>{saving ? 'Guardando…' : 'Guardar'}</button>
              </div>
            </>
          )}
        </footer>
      </aside>
    </div>
  )
}
