import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { SyncProvider, useSyncAll } from '../../lib/syncContext'
import { nextScheduledSync, formatTime, formatWhen } from '../../lib/homeData'
import { players } from '../../data/players'
import { useRoster } from '../../lib/rosterStore'
import { useChangePassword } from '../account/ChangePassword'
import { LOGO_SRC } from '../ui/BrandLogo'
import { NAV_ITEMS, isItemActive } from './SidebarNav'
import '../../styles/d.css'

// ─── ESTRUCTURA DEL PANEL (estilo D) ─────────────────────────────
// Menú lateral fijo con las secciones, el estado de la sincronización
// y "Sincronizar ahora". En pantallas chicas el menú pasa a un cajón
// que se abre desde la barra superior. Un jugador sólo ve la marca y
// su cuenta: no tiene secciones ni sincronización.

export const SIDEBAR_WIDTH = '248px'

const ICONS = {
  '/': 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  '/jugadores': 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  '/estadisticas': 'M3 3v18h18M7 15l4-4 3 3 5-6',
  '/clubes': 'M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z',
  '/sincronizacion': 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
}

export function Logo({ height }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <span><b>LED</b> SPORTS</span>
  return <img src={LOGO_SRC} alt="LED Sports" style={height ? { height } : undefined} onError={() => setFailed(true)} />
}

function Sidebar({ onNavigate, onPassword }) {
  const { pathname } = useLocation()
  const { user, logout } = useAuth()
  const { running, progress, lastRunAt, runSync } = useSyncAll()
  useRoster() // se actualiza el contador al sumar un jugador
  const next = formatWhen(nextScheduledSync())

  return (
    <aside className="side" aria-label="Secciones">
      <Link to="/" className="logo" onClick={onNavigate}><Logo /></Link>
      <nav>
        {NAV_ITEMS.map((item) => {
          const on = isItemActive(item, pathname)
          return (
            <Link key={item.to} to={item.to} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={onNavigate}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[item.to]} /></svg>
              {item.label}
              {item.to === '/jugadores' && <span className="n">{players.length}</span>}
            </Link>
          )
        })}
      </nav>
      <div className="syncbox">
        <b><span className={`dot${running ? ' run' : ''}`} />{running ? 'Sincronizando' : lastRunAt ? 'Sincronización al día' : 'Sincronización automática'}</b>
        <div>{running ? progress : lastRunAt ? `Última ${formatTime(lastRunAt)} · próxima ${next}` : `Próxima ${next}`}</div>
        <button type="button" className="go" onClick={runSync} disabled={running}>{running ? 'Sincronizando…' : 'Sincronizar ahora'}</button>
      </div>
      <div className="acct">
        <span className="who" title={user?.email}>{user?.email}</span>
      </div>
      <div className="acct">
        <button type="button" onClick={onPassword}>Contraseña</button>
        <button type="button" onClick={logout}>Salir</button>
      </div>
    </aside>
  )
}

function AccountMenu({ onPassword }) {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const off = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', off)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc) }
  }, [open])
  const initial = (user?.email || '?').slice(0, 1).toUpperCase()
  return (
    <div ref={ref} style={{ marginLeft: 'auto' }}>
      <button type="button" className="avatar" aria-label="Cuenta" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{initial}</button>
      {open && (
        <div className="amenu" role="menu">
          <small>{user?.email}</small>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); onPassword() }}>Cambiar contraseña</button>
          <button type="button" role="menuitem" onClick={logout}>Salir</button>
        </div>
      )}
    </div>
  )
}

export default function AppShell({ children }) {
  const { isPlayer } = useAuth()
  const [menu, setMenu] = useState(false)
  const { pathname } = useLocation()
  const password = useChangePassword()

  useEffect(() => { setMenu(false) }, [pathname])
  useEffect(() => {
    if (!menu) return undefined
    const esc = (e) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [menu])

  return (
    <SyncProvider>
      <div className={`app${isPlayer ? ' solo' : ''}`}>
        {!isPlayer && <Sidebar onPassword={password.open} />}
        <div style={{ minWidth: 0 }}>
          <header className="mtop" style={isPlayer ? { display: 'flex' } : undefined}>
            {!isPlayer && (
              <button type="button" className="burger" aria-label="Abrir menú" aria-expanded={menu} onClick={() => setMenu(true)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
              </button>
            )}
            <Link to="/"><Logo /></Link>
            <AccountMenu onPassword={password.open} />
          </header>
          <main className="dmain">{children}</main>
        </div>
        {menu && !isPlayer && (
          <div className="mnav" role="dialog" aria-modal="true" aria-label="Menú">
            <div className="scrim" onClick={() => setMenu(false)} />
            <Sidebar onNavigate={() => setMenu(false)} onPassword={() => { setMenu(false); password.open() }} />
          </div>
        )}
      </div>
      {password.modal}
    </SyncProvider>
  )
}
