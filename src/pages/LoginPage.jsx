import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { sendPasswordResetEmail } from 'firebase/auth'
import { useAuth, toLoginEmail } from '../lib/auth'
import { auth, isFirebaseConfigured } from '../lib/firebase'
import { rememberLoginPassword } from '../lib/loginMemory'
import { useSplash } from '../components/ui/Splash'
import NotConfigured from '../components/ui/NotConfigured'
import PasswordInput from '../components/account/PasswordInput'
import { BrandMark } from '../components/ui/BrandLogo'
import { players } from '../data/players'
import '../styles/d.css'
import '../styles/pages/login.css'

// ─── LOGIN L3 "DOS PUERTAS" ──────────────────────────────────────
// Primero se elige quién entra (jugador o equipo de LED Sports) y
// después el formulario cambia de textos: usuario para jugadores,
// email para el equipo. Olvidé la contraseña: al equipo le llega un
// email; a un jugador se le explica que se la restablece el equipo.

const COPY = {
  player: {
    id: 'Usuario', ph: 'tu_usuario', hint: 'Es el que te pasó el equipo de LED Sports.', mode: 'text',
    badge: ['J', 'Entrás como jugador', 'Con el usuario que te pasó el equipo'],
  },
  staff: {
    id: 'Email', ph: 'nombre@ledsports.com', hint: 'Tu email del equipo.', mode: 'email',
    badge: ['E', 'Entrás como equipo LED Sports', 'Con tu email'],
  },
}

const DOOR_FACES = ['hector_fertoli', 'gonzalo_piovi', 'ivan_colman']

function Forgot({ role, id }) {
  const [state, setState] = useState('idle') // idle | sending | sent | error
  const [error, setError] = useState('')
  const value = id.trim()
  const isStaff = role === 'staff' || value.includes('@')

  if (!isStaff) {
    return (
      <div className="forgot">
        <b>Pedísela al equipo</b>
        <span>Las cuentas de jugador no tienen email. El equipo de LED Sports te la restablece desde el panel y, cuando entres, elegís una tuya.</span>
      </div>
    )
  }
  if (state === 'sent') {
    return <div className="forgot" role="status"><b>✓ Listo</b><span>Revisá tu bandeja (y el spam). El link vence en una hora.</span></div>
  }
  const send = async () => {
    if (!value) return
    setState('sending'); setError('')
    try {
      await sendPasswordResetEmail(auth, toLoginEmail(value))
      setState('sent')
    } catch (err) {
      setState('error'); setError(err.message || 'No se pudo enviar el email.')
    }
  }
  return (
    <div className="forgot">
      <b>Te mandamos un link</b>
      <span>Llega a <strong>{value || 'tu email'}</strong> para elegir una contraseña nueva.</span>
      {error && <span className="msg err">{error}</span>}
      <button type="button" className="btn2" onClick={send} disabled={!value || state === 'sending'}>
        {!value ? 'Escribí tu email arriba' : state === 'sending' ? 'Enviando…' : 'Enviar el email'}
      </button>
    </div>
  )
}

function LoginForm({ role, active }) {
  const { login } = useAuth()
  const { play } = useSplash()
  const c = COPY[role]
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState({ text: '', field: null })
  const [caps, setCaps] = useState(false)
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false)
  const idRef = useRef(null)
  const pwRef = useRef(null)

  useEffect(() => {
    if (!active) return undefined
    const t = setTimeout(() => idRef.current?.focus(), 400)
    return () => clearTimeout(t)
  }, [active])

  const fail = (text, field) => {
    setErr({ text, field })
    ;(field === 'pw' ? pwRef : idRef).current?.focus()
  }

  const submit = async (e) => {
    e.preventDefault()
    const v = id.trim()
    if (!v) return fail(role === 'staff' ? 'Escribí tu email.' : 'Escribí tu usuario.', 'id')
    if (role === 'staff' && !v.includes('@')) return fail('Eso no parece un email. Si sos jugador, tocá "← Cambiar" y elegí "Soy jugador".', 'id')
    if (!pw) return fail('Escribí tu contraseña.', 'pw')
    setErr({ text: '', field: null })
    setBusy(true)
    try {
      rememberLoginPassword(pw)
      await login(v, pw)
      play()
    } catch (error) {
      rememberLoginPassword('')
      setBusy(false)
      setPw('')
      fail(error.message || 'No se pudo ingresar.', 'pw')
    }
  }

  return (
    <form className="lf" noValidate onSubmit={submit}>
      <label className="fl">
        <span>{c.id}</span>
        <div className="inp">
          <input ref={idRef} name="id" value={id} placeholder={c.ph} autoComplete="username" autoCapitalize="none" autoCorrect="off"
            spellCheck={false} inputMode={c.mode} aria-describedby={`idh-${role}`} aria-invalid={err.field === 'id' || undefined}
            onChange={(e) => { setId(e.target.value); if (err.field === 'id') setErr({ text: '', field: null }) }} />
        </div>
        <span className="msg hint" id={`idh-${role}`}>{c.hint}</span>
      </label>
      <label className="fl">
        <span>Contraseña</span>
        <PasswordInput inputRef={pwRef} name="pw" value={pw} placeholder="••••••••" autoComplete="current-password"
          invalid={err.field === 'pw'} onCaps={setCaps}
          onChange={(e) => { setPw(e.target.value); if (err.field === 'pw') setErr({ text: '', field: null }) }} />
        {caps && <span className="msg warn">⇪ Tenés las mayúsculas activadas</span>}
      </label>
      {err.text && <div className="msg err" role="alert">{err.text}</div>}
      <button className="go" type="submit" aria-busy={busy || undefined}>
        {busy ? <><span className="spin" />Entrando…</> : 'Ingresar'}
      </button>
      <button type="button" className="lnk" aria-expanded={forgot} onClick={() => setForgot((f) => !f)}>¿Olvidaste tu contraseña?</button>
      {forgot && <Forgot role={role} id={id} />}
    </form>
  )
}

export default function LoginPage() {
  const { user } = useAuth()
  const location = useLocation()
  const [role, setRole] = useState(() => (location.hash === '#equipo' ? 'staff' : location.hash === '#jugador' ? 'player' : null))
  const [shown, setShown] = useState(role)

  if (!isFirebaseConfigured) return <NotConfigured />
  // Ya logueado: volver a donde quería ir, o al inicio.
  if (user) return <Navigate to={location.state?.from || '/'} replace />

  const open = (r) => { setShown(r); setRole(r) }
  const faces = DOOR_FACES.map((s) => players.find((p) => p.slug === s)).filter((p) => p?.photo)
  const b = shown ? COPY[shown].badge : null

  return (
    <div className="dz lg">
      <div className="stripe" aria-hidden="true" />
      <div className="wrap">
        <div className="brand"><BrandMark /><p>Panel de resultados</p></div>
        <div className="stage">
          <section className="ask" aria-hidden={role !== null}>
            <h1 className="t">¿Quién entra?</h1>
            <div className="doors">
              <button type="button" className="door" onClick={() => open('player')} tabIndex={role ? -1 : 0}>
                <small>Jugadores</small><b>Soy<br />jugador</b>
                <span>Tu ficha, tus partidos y cómo se ve tu landing.</span>
                <span className="arr"><i>→</i>Entrar</span>
                <span className="ph" aria-hidden="true">{faces.map((p) => <img key={p.slug} src={p.photo} alt="" />)}</span>
              </button>
              <button type="button" className="door" onClick={() => open('staff')} tabIndex={role ? -1 : 0}>
                <small>Equipo</small><b>Equipo<br />LED Sports</b>
                <span>El panel completo: jugadores, clubes, estadísticas y sincronización.</span>
                <span className="arr"><i>→</i>Entrar</span>
                <span className="ui" aria-hidden="true"><i /><i /><i /><i /></span>
              </button>
            </div>
          </section>
          <section className="pane r" aria-hidden={role === null}>
            {shown && (
              <div className="bx">
                <button type="button" className="back" onClick={() => setRole(null)} tabIndex={role ? 0 : -1}>← Cambiar</button>
                <div className="badge"><i>{b[0]}</i><div><b>{b[1]}</b><span>{b[2]}</span></div></div>
                <LoginForm key={shown} role={shown} active={role !== null} />
              </div>
            )}
          </section>
        </div>
        <p className="foot2">LED Sports · Panel de resultados</p>
      </div>
    </div>
  )
}
