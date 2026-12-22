import { useRef, useState } from 'react'
import { AlertDialog, AlertDialogContent, AlertDialogOverlay, useToast } from '@chakra-ui/react'
import { deletePlayerRequest, restorePlayerRequest } from '../../lib/newPlayer'
import { useRoster } from '../../lib/rosterStore'
import { Face } from '../d/bits'
import '../../styles/d.css'
import '../../styles/delete-player.css'

// ─── BORRAR JUGADOR ──────────────────────────────────────────────
// Botón Borrar (Jugadores y ficha), sólo para el equipo. No destruye
// datos: el jugador sale del panel y de la sincronización, y se puede
// recuperar desde "Borrados", al final de la lista de Jugadores. Lo
// hace el servidor: netlify/lib/deletePlayer.js.

const TOAST = { position: 'bottom-right', duration: 6000, isClosable: true }

// `open()` pide confirmación; `dialog` va en el JSX de la página.
export function useDeletePlayer(player, { onDeleted }) {
  const [isOpen, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const cancelRef = useRef(null)
  const toast = useToast()
  const { refresh } = useRoster()

  const open = () => { setError(null); setOpen(true) }
  const close = () => { if (!busy) setOpen(false) }
  const run = async () => {
    setBusy(true); setError(null)
    try {
      await deletePlayerRequest(player.slug)
    } catch (err) {
      setError(err.message)
      setBusy(false)
      return
    }
    setBusy(false); setOpen(false)
    toast({ ...TOAST, status: 'success', title: `${player.name} se borró del panel`, description: 'Lo podés recuperar desde Jugadores, en «Borrados».' })
    onDeleted()
    await refresh()
  }

  const dialog = player && (
    <AlertDialog isOpen={isOpen} onClose={close} leastDestructiveRef={cancelRef} closeOnOverlayClick={!busy} isCentered>
      <AlertDialogOverlay bg="#000b" />
      <AlertDialogContent className="dz delp" aria-labelledby="delp-t" aria-describedby="delp-d" borderRadius={0} bg="var(--bg)" maxW="480px" mx={4}>
        <h2 className="t" id="delp-t">¿Borrar a {player.name}?</h2>
        <ul id="delp-d">
          <li>Deja de aparecer en el panel y no se le sincronizan más partidos ni estadísticas.</li>
          <li>Si tiene cuenta, ya no puede entrar.</li>
          <li>Su landing no se borra: sigue online con los últimos datos cargados.</li>
          <li>Lo podés recuperar cuando quieras, con todo lo que tenía.</li>
        </ul>
        {error && <p className="err" role="alert">No se pudo borrar: {error}</p>}
        <div className="row">
          <button type="button" className="btn o" ref={cancelRef} onClick={close} disabled={busy}>Cancelar</button>
          <button type="button" className="btn d" onClick={run} disabled={busy}>{busy ? 'Borrando…' : 'Sí, borrar'}</button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
  return { open, dialog }
}

// Desplegable con los borrados, al pie de la lista de Jugadores.
export function DeletedPlayers({ onRestored }) {
  const { deleted, refresh } = useRoster()
  const [busy, setBusy] = useState(null)
  const toast = useToast()
  if (!deleted.length) return null

  const restore = async (p) => {
    setBusy(p.slug)
    try {
      await restorePlayerRequest(p.slug)
      await refresh()
      toast({ ...TOAST, status: 'success', title: `${p.name} volvió al panel` })
      onRestored(p.slug)
    } catch (err) {
      toast({ ...TOAST, status: 'error', title: 'No se pudo recuperar', description: err.message })
    } finally {
      setBusy(null)
    }
  }

  return (
    <details className="delist">
      <summary>Borrados <span>{deleted.length}</span></summary>
      <div className="dl">
        {deleted.map((p) => (
          <div className="di" key={p.slug}>
            <Face player={p} />
            <b>{p.name}</b>
            <button type="button" className="btn o sm" onClick={() => restore(p)} disabled={Boolean(busy)} aria-label={`Recuperar a ${p.name}`}>
              {busy === p.slug ? 'Recuperando…' : 'Recuperar'}
            </button>
          </div>
        ))}
      </div>
    </details>
  )
}
