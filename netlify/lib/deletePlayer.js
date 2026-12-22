import { PLAYERS } from '../../src/lib/roster.js'
import { AccountError, currentAccount } from './playerAccounts.js'

// ─── BORRAR Y RECUPERAR JUGADORES (servidor) ─────────────────────
// Lo llama la función create-player con { action, slug }:
//   player-delete:  marca players/{slug} con panelDeleted. El jugador
//     sale del panel y de la sincronización, y su cuenta queda
//     deshabilitada. No se toca nada más: su landing sigue mostrando los
//     últimos partidos y estadísticas que tenía.
//   player-restore: saca la marca y vuelve a habilitar la cuenta, sólo
//     si la había deshabilitado el borrado.
// Las dos se pueden reintentar si algo falla a mitad de camino.

export const DELETE_ACTIONS = ['player-delete', 'player-restore']

export async function deletePlayer({ db, auth, roster, payload, now = new Date().toISOString(), adminUid = null }) {
  const slug = typeof payload?.slug === 'string' ? payload.slug.trim() : ''
  const active = roster.players.find((p) => p.slug === slug)
  const gone = roster.deleted.find((p) => p.slug === slug)
  if (!active && !gone) throw new AccountError(404, `No hay ningún jugador con el slug ${slug || '(vacío)'}.`)

  const ref = db.collection(PLAYERS).doc(slug)
  const snap = await ref.get()
  const wasDisabledByDelete = Boolean(snap.exists && snap.data().deletedAccountDisabled)
  const acc = await currentAccount(db, auth, slug)

  if (payload.action === 'player-delete') {
    // Primero la marca y después la cuenta: si lo segundo falla, el
    // reintento sabe que la cuenta la tiene que rehabilitar el recuperar.
    const disable = Boolean(acc && !acc.user.disabled)
    await ref.set({
      panelDeleted: true, deletedAt: now, deletedBy: adminUid,
      deletedAccountDisabled: disable || wasDisabledByDelete,
    }, { merge: true })
    if (disable) await auth.updateUser(acc.uid, { disabled: true })
    return { slug, deleted: true }
  }

  if (acc && wasDisabledByDelete) await auth.updateUser(acc.uid, { disabled: false })
  await ref.set({ panelDeleted: false, deletedAt: null, deletedBy: null, deletedAccountDisabled: false }, { merge: true })
  return { slug, deleted: false }
}
