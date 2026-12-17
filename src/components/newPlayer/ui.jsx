import { useRef, useState } from 'react'

// ─── PIEZAS DEL ASISTENTE DE ALTA (N1 "Pasos", estilo D) ─────────
// Marcado con las clases de styles/pages/new-player.css (raíz .pg-np).
// Botones de 44 px de alto como mínimo para el celular.

export const Ico = {
  search: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  user: <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>,
  eye: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>,
  eyeOff: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M17.9 17.9A10 10 0 0 1 12 20c-7 0-11-8-11-8a18 18 0 0 1 5.1-5.9M9.9 4.2A9 9 0 0 1 12 4c7 0 11 8 11 8a18 18 0 0 1-2.2 3.2M1 1l22 22" /></svg>,
  reg: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" /></svg>,
  x: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>,
  ok: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>,
}

export function StepCard({ kicker, title, titleRef, children }) {
  return (
    <section className="card" aria-labelledby="np-title">
      <header className="ch">
        <div>
          {kicker && <div className="k">{kicker}</div>}
          <h2 className="t" id="np-title" ref={titleRef} tabIndex={-1}>{title}</h2>
        </div>
      </header>
      <div className="cb">{children}</div>
    </section>
  )
}

export function Pill({ kind = 'man', children }) {
  return <span className={`pl pl-${kind}`}>{children}</span>
}

export function Notice({ kind = 'info', children }) {
  return <div className={`msg ${kind}`} role={kind === 'err' ? 'alert' : undefined}><div>{children}</div></div>
}

export function EmptyBox({ children, small }) {
  return <div className={`empty${small ? ' sm' : ''}`}>{children}</div>
}

export function SkeletonRows({ count = 3, h = 64 }) {
  return Array.from({ length: count }, (_, i) => <div key={i} className="sk" style={{ height: h }} />)
}

// Pasos arriba del asistente. Sólo se puede volver a los ya vistos.
// En escritorio es una franja de 5; en el celular, nombre del paso y
// una barra de 5 tramos.
export function Stepper({ steps, current, reached, state, onGo }) {
  const cur = steps[current - 1]
  return (
    <>
      <nav className="stp" aria-label="Pasos">
        {steps.map((t, i) => {
          const n = i + 1
          const on = n === current
          const seen = n <= reached
          const st = state(n)
          const cls = on ? 'on' : seen ? `done${st === 'bad' ? ' bad' : ''}` : ''
          return (
            <button key={t} type="button" className={cls} disabled={!seen} aria-current={on ? 'step' : undefined} onClick={() => !on && onGo(n)}>
              <i>{!on && seen && st === 'ok' ? '✓' : n}</i>{t}
            </button>
          )
        })}
      </nav>
      <div className="stm">
        <div className="top2"><b>{cur}</b><span>PASO {current} DE {steps.length}</span></div>
        <div className="bars">
          {steps.map((t, i) => {
            const n = i + 1
            return (
              <button key={t} type="button" className={n === current ? 'on' : n <= reached ? 'done' : undefined}
                disabled={n > reached} aria-label={`Paso ${n}: ${t}`} onClick={() => n !== current && onGo(n)} />
            )
          })}
        </div>
      </div>
    </>
  )
}

// Zona para elegir o arrastrar un archivo.
export function Dropzone({ onFile, title, hint, minH, accept = 'image/jpeg,image/png,image/webp' }) {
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
        <b>{title}</b>
        {hint && <span>{hint}</span>}
      </button>
    </>
  )
}

export function Code({ children }) {
  return <span className="code">{children}</span>
}

export function Initials({ text, size = 48, src }) {
  return (
    <span className="av" style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}>
      {src ? <img src={src} alt="" /> : text}
    </span>
  )
}
