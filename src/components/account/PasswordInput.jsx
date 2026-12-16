import { useState } from 'react'

const EYE = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
const EYE_OFF = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10 10 0 0 1 12 20c-7 0-11-8-11-8a18 18 0 0 1 5.06-5.94M9.9 4.24A9 9 0 0 1 12 4c7 0 11 8 11 8a18 18 0 0 1-2.16 3.19M1 1l22 22" /></svg>

// Campo de contraseña del estilo D con el ojo para mostrarla y el
// aviso de mayúsculas activadas. `show`/`onToggle` permiten que un
// formulario muestre varias a la vez.
export default function PasswordInput({ inputRef, show: showProp, onToggle, invalid, onCaps, withEye = true, ...props }) {
  const [own, setOwn] = useState(false)
  const show = showProp ?? own
  const toggle = onToggle || (() => setOwn((v) => !v))
  const caps = (e) => { if (onCaps && e.getModifierState) onCaps(e.getModifierState('CapsLock')) }
  return (
    <div className="inp">
      <input ref={inputRef} className="pw" type={show ? 'text' : 'password'} aria-invalid={invalid || undefined}
        onKeyDown={caps} onKeyUp={caps} {...props} />
      {withEye && (
        <button type="button" className="eye" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={toggle}>
          {show ? EYE_OFF : EYE}
        </button>
      )}
    </div>
  )
}
