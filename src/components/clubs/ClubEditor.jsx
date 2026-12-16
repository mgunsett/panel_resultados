import { useEffect, useMemo, useRef, useState } from 'react'
import { useClubMatches } from '../../hooks/useClubMatches'
import { clubSide } from '../../lib/clubsData'
import { matchDate } from '../../lib/homeData'
import { Crest } from '../d/bits'
import { Avatars, LandingCard } from './ClubBits'
import '../../styles/d.css'
import '../../styles/pages/clubs.css'

// ─── EDITOR DE PARTIDO DEL CLUB (cajón lateral) ──────────────────
// Se carga una vez y se escribe en players/{slug}/matches/{slot} de
// todos los jugadores del club (useClubMatches → writeBatch), con el
// mismo formato que lee la landing. Arriba se ve en vivo cómo va a
// quedar; antes de guardar se confirma a quiénes se aplica, y después
// se puede deshacer.

const MON = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const pad = (n) => String(n).padStart(2, '0')
const toIso = (m) => { const d = matchDate(m); return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '' }
const fromIso = (iso) => { const [y, mo, d] = iso.split('-').map(Number); return y ? `${d} ${MON[mo - 1]} ${y}` : '' }
const N = (n) => `${n} ${n === 1 ? 'jugador' : 'jugadores'}`
const hasData = (m) => Boolean(m?.home_team || m?.away_team)

function draftFrom(match, club) {
  const side = clubSide(match, club)
  const away = side === 'away'
  return {
    cond: away ? 'V' : 'L',
    rival: hasData(match) ? (away ? match.home_team : match.away_team) : '',
    gf: hasData(match) ? String((away ? match.away_score : match.home_score) ?? '') : '',
    gc: hasData(match) ? String((away ? match.home_score : match.away_score) ?? '') : '',
    iso: toIso(match),
    rawDate: match?.match_date || '',
    time: match?.match_time || '',
    competition: match?.competition || club.competition || '',
    stadium: match?.stadium || '',
    ourShield: (away ? match?.away_shield : match?.home_shield) || '',
    rivalShield: (away ? match?.home_shield : match?.away_shield) || '',
    locked: Boolean(match?.locked),
  }
}

function toForm(d, club, slot) {
  const home = d.cond === 'L'
  const ours = club.name
  return {
    home_team: home ? ours : d.rival.trim(),
    away_team: home ? d.rival.trim() : ours,
    home_score: slot === 'last' ? (home ? d.gf : d.gc) : '',
    away_score: slot === 'last' ? (home ? d.gc : d.gf) : '',
    match_date: d.iso ? fromIso(d.iso) : d.rawDate,
    match_time: slot === 'next' ? d.time : '',
    stadium: d.stadium,
    competition: d.competition,
    home_shield: home ? d.ourShield : d.rivalShield,
    away_shield: home ? d.rivalShield : d.ourShield,
    locked: d.locked,
  }
}

function ShieldPick({ label, url, file, onFile }) {
  const [preview, setPreview] = useState(null)
  useEffect(() => {
    if (!file) { setPreview(null); return undefined }
    const u = URL.createObjectURL(file)
    setPreview(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  const src = preview || url
  return (
    <label className="shp">
      {src ? <img src={src} alt="" /> : <span>+</span>}
      <span>{label}<br /><small>{src ? 'Cambiar imagen' : 'Subir imagen'}</small></span>
      <input type="file" accept="image/*" onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
    </label>
  )
}

function Editor({ club, slot, match, players, rivals, saving, onSave, onDelete, onCancel }) {
  const [d, setD] = useState(() => draftFrom(match, club))
  const [files, setFiles] = useState({ ours: null, rival: null })
  const [step, setStep] = useState('edit') // edit | confirm | delete
  const [err, setErr] = useState(false)
  const rivalRef = useRef(null)
  const last = slot === 'last'
  const set = (k) => (e) => setD((x) => ({ ...x, [k]: e.target.value }))
  const bump = (k, s) => setD((x) => ({ ...x, [k]: String(Math.max(0, (Number(x[k]) || 0) + s)) }))
  const form = toForm(d, club, slot)
  const fileUrls = useMemo(() => ({
    ours: files.ours ? URL.createObjectURL(files.ours) : null,
    rival: files.rival ? URL.createObjectURL(files.rival) : null,
  }), [files])
  useEffect(() => () => { Object.values(fileUrls).forEach((u) => u && URL.revokeObjectURL(u)) }, [fileUrls])
  const shieldUrl = (side) => {
    const ours = (side === 'home') === (d.cond === 'L')
    return (ours ? fileUrls.ours : fileUrls.rival) || form[`${side}_shield`]
  }
  const preview = { ...form, home_shield: shieldUrl('home'), away_shield: shieldUrl('away') }
  useEffect(() => { const t = setTimeout(() => rivalRef.current?.focus({ preventScroll: true }), 350); return () => clearTimeout(t) }, [])

  const ask = () => {
    if (!d.rival.trim()) { setErr(true); rivalRef.current?.focus(); setTimeout(() => setErr(false), 1400); return }
    setStep('confirm')
  }
  const shieldFiles = {
    home: d.cond === 'L' ? files.ours : files.rival,
    away: d.cond === 'L' ? files.rival : files.ours,
  }

  return (
    <div className="ed">
      <div className="edv"><div className="ph">Así se va a ver en la landing</div><LandingCard match={preview} slot={slot} /></div>
      <div className="edf">
        <fieldset><legend>¿Dónde juega {club.name}?</legend>
          <div className="seg" style={{ display: 'flex' }}>
            <button type="button" style={{ flex: 1 }} aria-pressed={d.cond === 'L'} onClick={() => setD((x) => ({ ...x, cond: 'L' }))}>De local</button>
            <button type="button" style={{ flex: 1 }} aria-pressed={d.cond === 'V'} onClick={() => setD((x) => ({ ...x, cond: 'V' }))}>De visitante</button>
          </div>
        </fieldset>
        <label className="fl"><span>Rival</span>
          <input ref={rivalRef} className={err ? 'err' : ''} value={d.rival} onChange={set('rival')} list={`rv-${club.id}`} placeholder="Escribí o elegí de la lista" autoComplete="off" />
          <datalist id={`rv-${club.id}`}>{rivals.map((r) => <option key={r} value={r} />)}</datalist>
        </label>
        {last && (
          <div className="fl"><span>Resultado</span>
            <div className="score">
              {[['gf', club.name], null, ['gc', d.rival || 'Rival']].map((x, i) => (x ? (
                <div className="stp" key={x[0]}><small>{x[1]}</small><div>
                  <button type="button" aria-label="Restar gol" onClick={() => bump(x[0], -1)}>−</button>
                  <input inputMode="numeric" value={d[x[0]]} aria-label={`Goles de ${x[1]}`} onChange={(e) => setD((y) => ({ ...y, [x[0]]: e.target.value.replace(/\D/g, '').slice(0, 2) }))} />
                  <button type="button" aria-label="Sumar gol" onClick={() => bump(x[0], 1)}>+</button>
                </div></div>
              ) : <i key="sep">-</i>))}
            </div>
          </div>
        )}
        <div className={last ? '' : 'two'}>
          <label className="fl"><span>Fecha {!d.iso && d.rawDate && <small>(cargada como «{d.rawDate}»)</small>}</span><input type="date" value={d.iso} onChange={set('iso')} /></label>
          {!last && <label className="fl"><span>Hora</span><input type="time" value={d.time} onChange={set('time')} /></label>}
        </div>
        <label className="fl"><span>Competición</span><input value={d.competition} onChange={set('competition')} /></label>
        <label className="fl"><span>Estadio</span><input value={d.stadium} onChange={set('stadium')} placeholder={d.cond === 'L' ? 'El estadio del club' : 'El estadio del rival'} /></label>
        <div className="fl"><span>Escudos</span>
          <div className="shs">
            <ShieldPick label={club.name} url={d.ourShield} file={files.ours} onFile={(f) => setFiles((x) => ({ ...x, ours: f }))} />
            <ShieldPick label={d.rival || 'Rival'} url={d.rivalShield} file={files.rival} onFile={(f) => setFiles((x) => ({ ...x, rival: f }))} />
          </div>
        </div>
        <label className="sw"><input type="checkbox" checked={d.locked} onChange={(e) => setD((x) => ({ ...x, locked: e.target.checked }))} />
          <span><b>Bloquear</b><small>La sincronización no lo va a cambiar. Usalo si API-Football trae algo mal.</small></span></label>
      </div>
      <div className="eda" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="who"><span>Se aplica a {N(players.length)}</span><Avatars players={players} n={6} /></div>
        {step === 'edit' && (
          <>
            <div className="ok2">
              <button type="button" className="btn" onClick={ask}>Guardar en {N(players.length)}</button>
              <button type="button" className="btn o" onClick={onCancel}>Cancelar</button>
            </div>
            {hasData(match) && <button type="button" className="del" onClick={() => setStep('delete')}>Borrar este partido de las landings</button>}
          </>
        )}
        {step === 'confirm' && (
          <div className="conf">
            <p>Vas a cambiar el <b>{last ? 'último resultado' : 'próximo partido'}</b> en las landings de <b>{players.map((p) => p.name).join(', ')}</b>. Se pisa lo que tengan cargado hoy.</p>
            <div className="ok2">
              <button type="button" className="btn" disabled={saving} onClick={() => onSave(form, shieldFiles)}>{saving ? 'Guardando…' : `Sí, aplicar a ${N(players.length)}`}</button>
              <button type="button" className="btn o" onClick={() => setStep('edit')}>Volver</button>
            </div>
          </div>
        )}
        {step === 'delete' && (
          <div className="conf d">
            <p>Se borra el <b>{last ? 'último resultado' : 'próximo partido'}</b> de {N(players.length)}. Las landings dejan de mostrarlo.</p>
            <div className="ok2">
              <button type="button" className="btn d" onClick={onDelete}>Sí, borrar</button>
              <button type="button" className="btn o" onClick={() => setStep('edit')}>Volver</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Hook para abrir el cajón desde cualquier página: { open(club, slot), node }.
// `onSaved` corre después de guardar, borrar o deshacer.
export function useClubEditor({ rivals = [], onSaved } = {}) {
  const [state, setState] = useState(null)
  const [toast, setToast] = useState(null)
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(null), 6000); return () => clearTimeout(t) }, [toast])
  const node = (
    <>
      {state && <ClubDrawer key={state.club.id} {...state} rivals={rivals} onClose={() => setState(null)}
        onDone={(msg, undo) => { setState(null); setToast({ msg, undo }); onSaved?.() }} />}
      {toast && (
        <div className="ctoast" role="status"><span>✓ {toast.msg}</span>
          {toast.undo && <button type="button" onClick={async () => { const u = toast.undo; setToast(null); await u(); setToast({ msg: 'Listo, volvió a como estaba' }); onSaved?.() }}>Deshacer</button>}
        </div>
      )}
    </>
  )
  return { open: (club, slot = 'next', warn) => setState({ club, slot, warn }), node }
}

function ClubDrawer({ club, slot: slot0, warn, rivals, onClose, onDone }) {
  const [slot, setSlot] = useState(slot0)
  const ctl = useClubMatches(club.id)
  const players = club.players || []
  const closeRef = useRef(null)
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = prev }
  }, [onClose])
  const where = players.length === 1 ? 'la landing' : `las ${players.length} landings`
  const prevOf = (s) => ctl.matches[s]

  const save = async (form, files) => {
    const before = prevOf(slot)
    const ok = await ctl.saveMatch(slot, form, files, { quiet: true })
    if (!ok) return
    onDone(`Guardado en ${where} de ${club.name}`, hasData(before)
      ? () => ctl.saveMatch(slot, { ...before, home_score: before.home_score ?? '', away_score: before.away_score ?? '' }, null, { quiet: true })
      : () => ctl.deleteMatch(slot, { quiet: true }))
  }
  const del = async () => {
    const before = prevOf(slot)
    const ok = await ctl.deleteMatch(slot, { quiet: true })
    if (!ok) return
    onDone(`Borrado de ${where} de ${club.name}`, () => ctl.saveMatch(slot, { ...before, home_score: before.home_score ?? '', away_score: before.away_score ?? '' }, null, { quiet: true }))
  }
  const rivalList = [...new Set(rivals.filter((r) => r && r !== club.name))].sort((a, b) => a.localeCompare(b, 'es'))

  return (
    <div className="cdr-wrap dz dclubs">
      <div className="scrim" onClick={onClose} />
      <aside className="cdr" role="dialog" aria-modal="true" aria-label={`Partido de ${club.name}`}>
        <div className="dh">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Crest club={club} className="bd" />
            <div><h2 className="t">{club.name}</h2><small className="hint">{[club.competition, club.country].filter(Boolean).join(' · ')}</small></div>
          </div>
          <button type="button" ref={closeRef} className="x" aria-label="Cerrar" onClick={onClose}>×</button>
        </div>
        <div className="seg" role="tablist">
          <button type="button" role="tab" aria-pressed={slot === 'next'} onClick={() => setSlot('next')}>Próximo partido</button>
          <button type="button" role="tab" aria-pressed={slot === 'last'} onClick={() => setSlot('last')}>Último resultado</button>
        </div>
        {(ctl.outOfSync[slot] || (warn && warn.slot === slot)) && (
          <div className="warnb">{ctl.outOfSync[slot] ? 'Los jugadores no tienen todos el mismo partido. Al guardar desde acá quedan iguales.' : warn.text}</div>
        )}
        {ctl.loading ? <div className="loading" style={{ minHeight: 200 }}><div style={{ display: 'grid', justifyItems: 'center' }}><i />Leyendo el partido cargado…</div></div> : (
          <Editor key={slot} club={club} slot={slot} match={ctl.matches[slot]} players={players} rivals={rivalList}
            saving={ctl.saving} onSave={save} onDelete={del} onCancel={onClose} />
        )}
      </aside>
    </div>
  )
}
