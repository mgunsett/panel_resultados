import { useEffect, useState } from 'react'
import { FiEye, FiEyeOff, FiRefreshCw } from 'react-icons/fi'
import { loginEmail, loginUsername, DEFAULT_LOGIN_DOMAIN, USERNAME_RE } from '../../lib/roster'
import { accountStatus, createAccount, resetAccountPassword, generatePassword } from '../../lib/newPlayer'

// ─── ACCESO AL PANEL ─────────────────────────────────────────────
// Sección de "Editar jugador" (sólo admin) para darle usuario y
// contraseña a un jugador que ya estaba cargado, o restablecerle la
// contraseña si ya tiene cuenta. No depende del botón Guardar: cada
// acción va directo a la función create-player (ver
// netlify/lib/playerAccounts.js). La contraseña se muestra una sola vez.

const LOGIN_DOMAIN = import.meta.env.VITE_PLAYER_LOGIN_DOMAIN || DEFAULT_LOGIN_DOMAIN
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

// Tildado, en su próximo ingreso el jugador tiene que elegir una
// contraseña propia antes de ver su ficha. Estilo D: va dentro del
// cajón de Editar jugador (clases de styles/edit-player.css).
function MustChangeBox({ checked, onChange }) {
  return (
    <label className="chk"><input type="checkbox" checked={checked} onChange={() => onChange(!checked)} />Pedirle que la cambie cuando entre</label>
  )
}

function PasswordBox({ pass, eye, onEye, onRegenerate }) {
  return (
    <div className="ef">
      <span className="l">Contraseña generada</span>
      <div className="pass">
        <span aria-label={eye ? undefined : 'Contraseña oculta'}>{eye ? pass : '••••••••••••••'}</span>
        <button type="button" aria-label={eye ? 'Ocultar' : 'Mostrar'} onClick={onEye}>{eye ? <FiEyeOff /> : <FiEye />}</button>
        <button type="button" aria-label="Generar otra" onClick={onRegenerate}><FiRefreshCw /></button>
      </div>
    </div>
  )
}

export default function PlayerAccess({ player, isOpen }) {
  const [st, setSt] = useState({ status: 'loading' })
  const [mode, setMode] = useState(null) // null | 'create' | 'reset'
  const [username, setUsername] = useState('')
  const [pass, setPass] = useState('')
  const [eye, setEye] = useState(true)
  const [mustChange, setMustChange] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [creds, setCreds] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!isOpen || !player?.slug) return undefined
    let alive = true
    setSt({ status: 'loading' }); setMode(null); setErr(null); setCreds(null); setCopied(false)
    setUsername(player.slug); setPass(generatePassword()); setEye(true)
    accountStatus(player.slug)
      .then((info) => alive && setSt({ status: info.hasAccount ? 'has' : 'none', info }))
      .catch((e) => alive && setSt({ status: 'err', error: e.message }))
    return () => { alive = false }
  }, [isOpen, player?.slug])

  const usernameBad = !(username.includes('@') ? EMAIL_RE.test(username) : USERNAME_RE.test(username))
  const email = loginEmail(username, LOGIN_DOMAIN)
  const start = (m) => { setMode(m); setErr(null); setPass(generatePassword()); setEye(true); setMustChange(true) }

  const run = async () => {
    setBusy(true); setErr(null)
    try {
      const info = mode === 'create'
        ? await createAccount(player.slug, { username, password: pass, mustChange })
        : await resetAccountPassword(player.slug, pass, mustChange)
      setCreds({ user: loginUsername(info.email, LOGIN_DOMAIN), password: pass, kind: mode })
      setSt({ status: 'has', info })
      setMode(null); setCopied(false)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  const copy = () => {
    navigator.clipboard?.writeText(`Usuario: ${creds.user}\nContraseña: ${creds.password}`)
      .then(() => setCopied(true)).catch(() => setCopied(false))
  }

  if (st.status === 'loading') return <div className="busy">Revisando si ya tiene cuenta…</div>
  if (st.status === 'err') return <div className="msg err" role="alert">No se pudo ver su cuenta: {st.error}</div>

  if (creds) {
    return (
      <div className="creds" role="status">
        <b style={{ color: 'var(--or)' }}>{creds.kind === 'create' ? 'Cuenta creada' : 'Contraseña nueva'} · se muestra esta única vez</b>
        <dl><dt>Usuario</dt><dd><span className="code">{creds.user}</span></dd><dt>Contraseña</dt><dd><span className="code">{creds.password}</span></dd></dl>
        <p className="hint">Copiala antes de cerrar este panel: después no se puede volver a ver, sólo restablecer.</p>
        <div className="row">
          <button type="button" className="btn sm" onClick={copy}>{copied ? 'Copiado' : 'Copiar usuario y contraseña'}</button>
          <button type="button" className="btn o sm" onClick={() => setCreds(null)}>Listo</button>
        </div>
      </div>
    )
  }

  const info = st.info || {}

  if (st.status === 'none' && mode !== 'create') {
    return (
      <div className="stk">
        <div className="row"><span className="tag" style={{ color: 'var(--mute)' }}>Sin cuenta</span></div>
        <p className="hint">Todavía no tiene usuario para entrar al panel. Con una cuenta ve sólo su ficha, en modo lectura. Esto no depende de Guardar: se crea en el momento.</p>
        {info.enabled === false && <div className="msg warn">Las cuentas están apagadas: falta PLAYER_ACCOUNTS_ENABLED=true en Netlify.</div>}
        <div><button type="button" className="btn sm" onClick={() => start('create')}>Crear acceso</button></div>
      </div>
    )
  }

  if (mode === 'create') {
    return (
      <div className="stk">
        <div className="ef">
          <span className="l"><label htmlFor="ep-acc-user">Usuario</label></span>
          <input id="ep-acc-user" className="in mono" value={username} aria-invalid={usernameBad} autoComplete="off" spellCheck={false}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))} />
          <p className={`hint${usernameBad ? ' err' : ''}`}>
            {usernameBad ? 'Entre 3 y 40 caracteres: letras, números, punto, guion o guion bajo. O un email completo.' : <>Entra con el usuario <b>{loginUsername(email, LOGIN_DOMAIN)}</b> (su cuenta es {email}).</>}
          </p>
        </div>
        <PasswordBox pass={pass} eye={eye} onEye={() => setEye(!eye)} onRegenerate={() => setPass(generatePassword())} />
        <MustChangeBox checked={mustChange} onChange={setMustChange} />
        {err && <div className="msg err" role="alert">{err}</div>}
        <div className="row">
          <button type="button" className="btn sm" onClick={run} disabled={busy || usernameBad}>{busy ? 'Creando…' : 'Crear cuenta'}</button>
          <button type="button" className="btn o sm" onClick={() => setMode(null)} disabled={busy}>Cancelar</button>
        </div>
      </div>
    )
  }

  // Ya tiene cuenta.
  return (
    <div className="stk">
      <div className="ef">
        <span className="l">Usuario</span>
        <div className="row"><span className="tag" style={{ color: 'var(--ok)' }}>Tiene cuenta</span><span className="code">{loginUsername(info.email, LOGIN_DOMAIN)}</span></div>
        <p className="hint">
          {info.createdAt ? `Cuenta creada el ${fmtDate(info.createdAt)}.` : 'Tiene cuenta.'}
          {info.passwordResetAt ? ` Contraseña restablecida el ${fmtDate(info.passwordResetAt)}.` : ''}
          {info.passwordChangedAt ? ` El jugador la cambió el ${fmtDate(info.passwordChangedAt)}.` : ''}
          {info.mustChangePassword ? ' Todavía no eligió su contraseña.' : ''}
          {info.disabled ? ' La cuenta está deshabilitada en Firebase: restablecer la contraseña la vuelve a habilitar.' : ''}
        </p>
      </div>
      {mode === 'reset' ? (
        <>
          <PasswordBox pass={pass} eye={eye} onEye={() => setEye(!eye)} onRegenerate={() => setPass(generatePassword())} />
          <MustChangeBox checked={mustChange} onChange={setMustChange} />
          <div className="msg warn">La contraseña de antes deja de andar y se cierran las sesiones que tenga abiertas.</div>
          {err && <div className="msg err" role="alert">{err}</div>}
          <div className="row">
            <button type="button" className="btn sm" onClick={run} disabled={busy}>{busy ? 'Restableciendo…' : 'Poner esta contraseña'}</button>
            <button type="button" className="btn o sm" onClick={() => setMode(null)} disabled={busy}>Cancelar</button>
          </div>
        </>
      ) : (
        <div><button type="button" className="btn o sm" onClick={() => start('reset')}>Restablecer contraseña</button></div>
      )}
    </div>
  )
}
