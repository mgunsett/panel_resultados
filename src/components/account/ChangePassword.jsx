import { useState } from 'react'
import {
  Box, Button, Flex, FormControl, FormLabel, Input, Text,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalCloseButton, useDisclosure, useToast,
} from '@chakra-ui/react'
import { FiEye, FiEyeOff } from 'react-icons/fi'
import { useAuth, MIN_PASSWORD } from '../../lib/auth'
import PasswordInput from './PasswordInput'
import { lastLoginPassword, forgetLoginPassword } from '../../lib/loginMemory'
import { BrandMark } from '../ui/BrandLogo'
import '../../styles/d.css'
import '../../styles/pages/login.css'

// ─── CAMBIAR CONTRASEÑA ──────────────────────────────────────────
// El mismo formulario en dos lugares:
//   · ForcedPasswordChange: pantalla completa que ve un jugador en su
//     primer ingreso (o después de que un admin le restablece la
//     contraseña). Pregunta si la cambia ahora o más tarde.
//   · useChangePassword(): modal para cambiarla cuando quiera, desde el
//     menú de la cuenta o desde su ficha.
// La lógica (reauth + updatePassword) está en lib/auth.jsx.

const fieldStyle = {
  h: '50px', borderRadius: 0, bg: 'brand.dark2', border: '1.5px solid', borderColor: 'brand.bone',
  color: 'white', fontSize: '16px', _placeholder: { color: 'brand.gray' }, _hover: { borderColor: 'brand.bone' },
  _focus: { borderColor: 'brand.bone', boxShadow: '4px 4px 0 #f28a12' },
}
const labelStyle = { fontFamily: 'mono', fontSize: '12px', fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'brand.gray', mb: 2 }

function PasswordField({ label, value, onChange, show, autoComplete, autoFocus, hint, invalid }) {
  return (
    <FormControl isInvalid={invalid}>
      <FormLabel {...labelStyle}>{label}</FormLabel>
      <Input {...fieldStyle} type={show ? 'text' : 'password'} value={value} autoComplete={autoComplete} autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)} />
      {hint && <Text mt={1.5} fontSize="13px" color={invalid ? '#ff9a8a' : '#8c7f70'}>{hint}</Text>}
    </FormControl>
  )
}

export function ChangePasswordForm({ onDone, onCancel, submitLabel = 'Cambiar contraseña', cancelLabel = 'Cancelar' }) {
  const { user, changePassword } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const short = next.length > 0 && next.length < MIN_PASSWORD
  const mismatch = repeat.length > 0 && repeat !== next
  const ready = current && next.length >= MIN_PASSWORD && repeat === next

  const submit = async (e) => {
    e.preventDefault()
    if (!ready) return
    setBusy(true); setError(null)
    try {
      await changePassword(current, next)
      onDone?.()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Flex as="form" onSubmit={submit} direction="column" gap={4}>
      {/* Para que el gestor de contraseñas guarde la nueva con su usuario. */}
      <Input type="text" name="username" autoComplete="username" value={user?.email || ''} readOnly hidden />
      <PasswordField label="Contraseña actual" value={current} onChange={setCurrent} show={show} autoComplete="current-password" autoFocus />
      <PasswordField label="Contraseña nueva" value={next} onChange={setNext} show={show} autoComplete="new-password"
        invalid={short} hint={`Al menos ${MIN_PASSWORD} caracteres.`} />
      <PasswordField label="Repetí la nueva" value={repeat} onChange={setRepeat} show={show} autoComplete="new-password"
        invalid={mismatch} hint={mismatch ? 'No coincide con la nueva.' : null} />
      <Button type="button" variant="link" alignSelf="flex-start" color="brand.amber" fontSize="14px"
        leftIcon={show ? <FiEyeOff /> : <FiEye />} onClick={() => setShow((v) => !v)}>
        {show ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
      </Button>
      {error && (
        <Box role="alert" px={3.5} py={2.5} borderRadius={0} bg="rgba(255,120,100,.1)" border="1px solid rgba(255,120,100,.4)" color="#ffb4a8" fontSize="14px">
          {error}
        </Box>
      )}
      <Flex gap={2.5} wrap="wrap">
        <Button type="submit" h="48px" flex="1 1 200px" borderRadius={0} isLoading={busy} isDisabled={!ready}
          bg="brand.orange" color="brand.brown" _hover={{ bg: '#ffb35e' }} _active={{ bg: 'brand.orangeDark' }}
          fontFamily="mono" fontSize="15px" fontWeight="600" letterSpacing="0.12em" textTransform="uppercase">
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" h="48px" variant="ghost" color="brand.gray" _hover={{ color: 'white', bg: 'brand.brownLight' }}
            onClick={onCancel} isDisabled={busy}>
            {cancelLabel}
          </Button>
        )}
      </Flex>
    </Flex>
  )
}

// Pantalla del primer ingreso (estilo del login). Primero pregunta si
// quiere cambiarla ahora o más tarde (onLater: entra al panel igual).
// Si viene recién logueado ya tenemos la contraseña que usó y no se la
// pedimos de nuevo.
const REQS = [
  { k: 'len', label: `Al menos ${MIN_PASSWORD} caracteres`, test: (v) => v.length >= MIN_PASSWORD },
  { k: 'num', label: 'Un número', test: (v) => /\d/.test(v) },
  { k: 'up', label: 'Una mayúscula', test: (v) => /[A-ZÁÉÍÓÚÑ]/.test(v) },
]
const STRENGTH = ['var(--bad)', 'var(--warn)', 'var(--or)', 'var(--ok)']

export function ForcedPasswordChange({ onLater }) {
  const { user, logout, changePassword } = useAuth()
  const toast = useToast()
  const known = lastLoginPassword()
  const [asking, setAsking] = useState(true)
  const later = () => {
    forgetLoginPassword()
    toast({ title: 'Podés cambiarla cuando quieras desde tu ficha', status: 'info', duration: 5000 })
    onLater?.()
  }
  const [current, setCurrent] = useState('')
  const [n1, setN1] = useState('')
  const [n2, setN2] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const name = (user?.email || '').split('@')[0].split(/[._]/)[0]
  const hello = name ? name.charAt(0).toUpperCase() + name.slice(1) : ''

  const ok = Object.fromEntries(REQS.map((r) => [r.k, r.test(n1)]))
  const score = Object.values(ok).filter(Boolean).length + (n1.length >= 14 ? 1 : 0)
  const match = n2.length > 0 && n2 === n1
  const ready = ok.len && match && (known || current) && n1 !== (known || current)

  const submit = async (e) => {
    e.preventDefault()
    if (!ready) return
    setBusy(true); setError('')
    try {
      await changePassword(known || current, n1)
      forgetLoginPassword()
      toast({ title: 'Listo, ya tenés tu contraseña nueva', status: 'success', duration: 4000 })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="dz lg">
      <div className="stripe" aria-hidden="true" />
      <div className="wrap">
        <div className="brand"><BrandMark /><p>Panel de resultados</p></div>
        <div className="pane" style={{ width: '100%' }}>
          <div className="bx">
            {asking ? (
              <div className="lf" role="alertdialog" aria-labelledby="pw-ask-t" aria-describedby="pw-ask-d">
                <div>
                  <h1 className="t" id="pw-ask-t">{hello ? `Hola, ${hello}` : 'Bienvenido'}</h1>
                  <p className="sub" id="pw-ask-d">
                    Es tu primer ingreso. ¿Querés cambiar ahora la contraseña que te pasó el equipo por una tuya, o preferís hacerlo después?
                  </p>
                </div>
                <button className="go" type="button" autoFocus onClick={() => setAsking(false)}>Cambiar ahora</button>
                <button type="button" className="lnk" onClick={later}>Más tarde</button>
              </div>
            ) : (
            <form className="lf" noValidate onSubmit={submit}>
              <input type="text" name="username" autoComplete="username" value={user?.email || ''} readOnly hidden />
              <div>
                <h1 className="t">{hello ? `Hola, ${hello}` : 'Elegí tu contraseña'}</h1>
                <p className="sub">Es tu primer ingreso. Elegí una contraseña tuya: la que te pasó el equipo deja de andar.</p>
              </div>
              {!known && (
                <label className="fl">
                  <span>Contraseña actual</span>
                  <PasswordInput value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password"
                    show={show} onToggle={() => setShow((v) => !v)} autoFocus />
                  <span className="msg hint">La que te pasó el equipo de LED Sports.</span>
                </label>
              )}
              <label className="fl">
                <span>Contraseña nueva</span>
                <PasswordInput value={n1} onChange={(e) => setN1(e.target.value)} autoComplete="new-password"
                  show={show} onToggle={() => setShow((v) => !v)} autoFocus={Boolean(known)} />
              </label>
              <div className="str" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => <i key={i} style={{ background: i < score ? STRENGTH[score - 1] : undefined }} />)}
              </div>
              <ul className="req">
                {REQS.map((r) => <li key={r.k} className={ok[r.k] ? 'ok' : ''}>{r.label}{r.k !== 'len' ? ' (suma seguridad)' : ''}</li>)}
              </ul>
              <label className="fl">
                <span>Repetila</span>
                <PasswordInput value={n2} onChange={(e) => setN2(e.target.value)} autoComplete="new-password" show={show} withEye={false} />
                {n2 && !match && <span className="msg err">No coinciden todavía</span>}
              </label>
              {error && <div className="msg err" role="alert">{error}</div>}
              <button className="go" type="submit" disabled={!ready || busy} aria-busy={busy || undefined}>
                {busy ? <><span className="spin" />Guardando…</> : 'Guardar y entrar'}
              </button>
              <button type="button" className="lnk" onClick={later} disabled={busy}>Más tarde</button>
              <button type="button" className="lnk mute" onClick={logout}>Salir</button>
            </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// Modal para cambiarla cuando quiera: { open, modal }.
export function useChangePassword() {
  const { isOpen, onOpen, onClose } = useDisclosure()
  const toast = useToast()
  const modal = (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size={{ base: 'full', sm: 'md' }}>
      <ModalOverlay bg="rgba(0,0,0,.7)" />
      <ModalContent bg="brand.dark2" color="white" border="1.5px solid" borderColor="brand.bone" borderRadius={0}>
        <ModalHeader fontFamily="heading" fontSize="30px" fontWeight="normal">Cambiar contraseña</ModalHeader>
        <ModalCloseButton color="brand.gray" />
        <ModalBody pb={6}>
          {isOpen && (
            <ChangePasswordForm
              onCancel={onClose}
              onDone={() => {
                onClose()
                toast({ title: 'Contraseña cambiada', status: 'success', duration: 4000 })
              }}
            />
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  )
  return { open: onOpen, modal }
}

export function ChangePasswordButton(props) {
  const { open, modal } = useChangePassword()
  return (
    <>
      <Button onClick={open} {...props} />
      {modal}
    </>
  )
}
