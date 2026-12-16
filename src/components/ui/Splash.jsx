import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useAuth } from '../../lib/auth'
import { BrandMark } from './BrandLogo'
import '../../styles/d.css'
import '../../styles/pages/login.css'

// ─── PANTALLA DE CARGA ───────────────────────────────────────────
// El logo de LED Sports entra con un leve zoom, corre la barra y se
// desvanece hacia el panel. Se muestra:
//   - al abrir el panel (una vez por pestaña, no en cada recarga),
//   - después de iniciar sesión (`useSplash().play()`).
// Dura lo que tarde Firebase en resolver la sesión, con un mínimo de
// MIN_MS para que la animación se vea completa.

const MIN_MS = 2000
const SEEN_KEY = 'led_splash_seen'

const SplashContext = createContext({ play: () => {} })

function seenThisSession() {
  try { return sessionStorage.getItem(SEEN_KEY) === '1' } catch { return false }
}
function markSeen() {
  try { sessionStorage.setItem(SEEN_KEY, '1') } catch { /* sin storage: se vuelve a ver, no pasa nada */ }
}

function SplashScreen() {
  const reduceMotion = useReducedMotion()
  const { user, isPlayer } = useAuth()
  const label = !user ? 'Cargando panel…' : isPlayer ? 'Abriendo tu ficha…' : 'Abriendo el panel…'
  return (
    <motion.div
      className="splash" role="status" aria-busy="true"
      initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: 'easeInOut' }}
    >
      <div>
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1] }}
        >
          <BrandMark />
        </motion.div>
        <p>{label}</p>
        <i />
      </div>
    </motion.div>
  )
}

export function SplashProvider({ children }) {
  const { loading } = useAuth()
  const [run, setRun] = useState(() => (seenThisSession() ? 0 : 1))
  const [minDone, setMinDone] = useState(false)

  useEffect(() => {
    if (!run) return undefined
    setMinDone(false)
    markSeen()
    const t = setTimeout(() => setMinDone(true), MIN_MS)
    return () => clearTimeout(t)
  }, [run])

  const play = useCallback(() => setRun((r) => r + 1), [])
  const visible = Boolean(run) && (!minDone || loading)

  return (
    <SplashContext.Provider value={{ play }}>
      {children}
      <AnimatePresence>{visible && <SplashScreen key={run} />}</AnimatePresence>
    </SplashContext.Provider>
  )
}

export function useSplash() {
  return useContext(SplashContext)
}
