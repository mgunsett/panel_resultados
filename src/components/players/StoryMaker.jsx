import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { buildStoryData } from '../../lib/storyData'
import { DESIGNS, H, W, drawStory, loadImage, loadStoryFonts } from '../../lib/storyDesigns'
import { cutoutFrom, loadFichaCutout, loadSilhouette } from '../../lib/cutout'
import { clubs } from '../../data/clubs'
import '../../styles/pages/story.css'

// ─── "CREAR MI HISTORIA" (sólo cuentas de jugador) ───────────────
// Botón para la ficha + ventana con la vista previa y las opciones:
// último partido o rewind del año, diseño (con miniaturas), foto (la de
// la ficha o una que suba) y encuadre: la foto se mueve arrastrándola
// en la vista previa (o con dos dedos / la rueda para el tamaño) y
// también con los controles. Todo se dibuja en el navegador: la foto
// subida no se guarda en ningún lado.

const WORDMARK = '/brand/led-sports-horizontal.webp'
const PAN_X = 540
const PAN_Y = 800
const ZOOM_MIN = 60
const ZOOM_MAX = 200
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

// Escudo del rival: el nuestro en public/clubs si es un club del panel;
// si no, el logo de API-Football (si no deja usarlo, van las iniciales).
function rivalCrestSrc(last) {
  if (!last) return null
  const local = clubs.find((c) => norm(c.name) === norm(last.rival) || (last.rivalId && c.apiTeamId === last.rivalId))
  if (local?.crest) return local.crest
  return last.rivalLogo || (last.rivalId ? `https://media.api-sports.io/football/teams/${last.rivalId}.png` : null)
}

function Seg({ label, value, options, onChange }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.id} aria-pressed={value === o.id} disabled={o.disabled} title={o.title} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  )
}

function Range({ id, label, value, min, max, onChange, format }) {
  return (
    <div className="rg">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output htmlFor={id}>{format ? format(value) : value}</output>
    </div>
  )
}

// Miniaturas de los diseños: se dibujan en un canvas grande que no se
// muestra y se achican. Se rehacen un rato después del último cambio.
function useThumbs(params, ready) {
  const refs = useRef({})
  const big = useRef(null)
  useEffect(() => {
    if (!ready) return undefined
    let cancel = false
    const t = setTimeout(async () => {
      if (!big.current) { big.current = document.createElement('canvas'); big.current.width = W; big.current.height = H }
      for (const d of DESIGNS) {
        if (cancel) return
        const c = refs.current[d.id]
        if (!c) continue
        try {
          drawStory(big.current, { ...params, design: d.id })
          const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'
          cx.clearRect(0, 0, c.width, c.height); cx.drawImage(big.current, 0, 0, c.width, c.height)
        } catch { /* una miniatura que falla no frena las demás */ }
        await new Promise((ok) => setTimeout(ok, 0))
      }
    }, 450)
    return () => { cancel = true; clearTimeout(t) }
  }, [params, ready])
  return refs
}

export function StoryModal({ player, club, data, onClose }) {
  const canvasRef = useRef(null)
  const closeRef = useRef(null)
  const [kind, setKind] = useState(data.last ? 'last' : 'year')
  const [design, setDesign] = useState(DESIGNS[0].id)
  const [source, setSource] = useState('ficha')
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(100)
  const [imgs, setImgs] = useState({ ficha: null, fichaCut: null, upload: null, uploadCut: null, cutting: false, crest: null, rivalCrest: null, silhouette: null, wordmark: null, ready: false })
  const [fichaFailed, setFichaFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const uploadUrl = useRef(null)

  useEffect(() => {
    closeRef.current?.focus()
    const esc = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', esc)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', esc)
      document.body.style.overflow = prev
      if (uploadUrl.current) URL.revokeObjectURL(uploadUrl.current)
    }
  }, [onClose])

  useEffect(() => {
    let alive = true
    Promise.all([loadStoryFonts(), loadImage(player.photo), loadImage(club?.crest), loadImage(WORDMARK), loadFichaCutout(player.photo), loadImage(rivalCrestSrc(data.last)), loadSilhouette(player.slug)]).then(([, ficha, crest, wordmark, fichaCut, rivalCrest, silhouette]) => {
      if (!alive) return
      setFichaFailed(Boolean(player.photo) && !ficha)
      setImgs((s) => ({ ...s, ficha, fichaCut: ficha ? fichaCut : null, crest, rivalCrest, silhouette, wordmark, ready: true }))
    })
    return () => { alive = false }
  }, [player.photo, player.slug, club?.crest, data.last])

  const img = source === 'upload' ? imgs.upload : imgs.ficha
  const cut = source === 'upload' ? imgs.uploadCut : imgs.fichaCut
  const params = useMemo(() => ({
    kind, data, img, cut, crest: imgs.crest, rivalCrest: imgs.rivalCrest, silhouette: imgs.silhouette, wordmark: imgs.wordmark,
    px: pan.x, py: pan.y, zoom: zoom / 100,
  }), [kind, data, img, cut, imgs.crest, imgs.rivalCrest, imgs.silhouette, imgs.wordmark, pan, zoom])

  useEffect(() => {
    if (!imgs.ready || !canvasRef.current) return undefined
    const id = requestAnimationFrame(() => drawStory(canvasRef.current, { ...params, design }))
    return () => cancelAnimationFrame(id)
  }, [imgs.ready, params, design])

  const thumbs = useThumbs(params, imgs.ready && !dragging)

  const reset = useCallback(() => { setPan({ x: 0, y: 0 }); setZoom(100) }, [])

  // ── Mover la foto en la vista previa ──
  const pointers = useRef(new Map())
  const gesture = useRef(null)
  const toStory = () => W / (canvasRef.current?.clientWidth || W)
  const onPointerDown = (e) => {
    if (!img) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    gesture.current = pts.length === 2
      ? { pinch: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom }
      : { x: e.clientX, y: e.clientY, pan }
    setDragging(true)
  }
  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    const g = gesture.current
    if (g.pinch && pts.length === 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      setZoom(clamp(Math.round((g.zoom * d) / g.pinch), ZOOM_MIN, ZOOM_MAX))
    } else if (!g.pinch) {
      const k = toStory()
      setPan({ x: clamp(Math.round(g.pan.x + (e.clientX - g.x) * k), -PAN_X, PAN_X), y: clamp(Math.round(g.pan.y + (e.clientY - g.y) * k), -PAN_Y, PAN_Y) })
    }
  }
  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 1) {
      const [p] = [...pointers.current.values()]
      gesture.current = { x: p.x, y: p.y, pan }
    } else if (!pointers.current.size) { gesture.current = null; setDragging(false) }
  }
  // Rueda del mouse: tamaño. Se registra a mano para poder frenar el scroll.
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return undefined
    const wheel = (e) => { if (!img) return; e.preventDefault(); setZoom((z) => clamp(Math.round(z - e.deltaY * 0.08), ZOOM_MIN, ZOOM_MAX)) }
    c.addEventListener('wheel', wheel, { passive: false })
    return () => c.removeEventListener('wheel', wheel)
  }, [img])

  const onFile = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const url = URL.createObjectURL(f)
    const loaded = await loadImage(url)
    if (!loaded) { URL.revokeObjectURL(url); setError('No se pudo abrir esa imagen. Probá con una foto JPG o PNG.'); return }
    if (uploadUrl.current) URL.revokeObjectURL(uploadUrl.current)
    uploadUrl.current = url
    setError('')
    setImgs((s) => ({ ...s, upload: loaded, uploadCut: null, cutting: true }))
    setSource('upload'); reset()
    // El recorte tarda unos segundos (la primera vez baja el modelo):
    // mientras tanto la historia se ve plana.
    const uploadCut = await cutoutFrom(loaded)
    if (uploadUrl.current !== url) return
    setImgs((s) => ({ ...s, uploadCut, cutting: false }))
  }

  const fileName = `${player.slug}-${kind === 'year' ? `rewind-${data.year}` : 'ultimo-partido'}-led-sports.png`
  const toFile = () => new Promise((ok, fail) => {
    try {
      drawStory(canvasRef.current, { ...params, design })
      canvasRef.current.toBlob((b) => (b ? ok(new File([b], fileName, { type: 'image/png' })) : fail(new Error('blob'))), 'image/png')
    } catch (err) { fail(err) }
  })
  const run = async (fn) => {
    setBusy(true); setError('')
    try { await fn(await toFile()) } catch (err) {
      if (err?.name !== 'AbortError') setError('No se pudo generar la imagen. Probá subiendo tu foto con "Subir otra".')
    } finally { setBusy(false) }
  }
  const download = () => run(async (file) => {
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url; a.download = fileName
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  })
  const canShare = typeof navigator !== 'undefined' && navigator.canShare
    && navigator.canShare({ files: [new File([new Blob()], 'x.png', { type: 'image/png' })] })
  const share = () => run((file) => navigator.share({ files: [file], title: kind === 'year' ? `Mi ${data.year}` : 'Mi último partido' }))

  const photoHint = fichaFailed && source === 'ficha' ? 'No pudimos usar la foto de tu ficha: subí una desde tu teléfono.'
    : source === 'upload' && imgs.cutting ? 'Recortando tu foto para los efectos… (la primera vez tarda unos segundos)'
      : source === 'upload' && imgs.upload && !imgs.uploadCut ? 'No pudimos recortar esta foto: la historia sale sin el efecto de profundidad.'
        : 'La foto que subas sólo se usa para armar la imagen: no se guarda.'
  const moved = pan.x || pan.y || zoom !== 100

  return (
    <div className="fmodal stm" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="mb" role="dialog" aria-modal="true" aria-label="Crear mi historia">
        <div className="dh"><h2 className="t">Crear mi historia</h2><button type="button" ref={closeRef} className="x" aria-label="Cerrar" onClick={onClose}>×</button></div>
        <div className="stg">
          <div className="pvw">
            <div className={`pv${dragging ? ' drag' : ''}${img ? ' can' : ''}`}>
              <canvas ref={canvasRef} width={W} height={H} role="img" aria-label="Vista previa de la historia"
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} />
              {!imgs.ready && <div className="ld">Preparando…</div>}
            </div>
            {img && <p className="tip"><span className="lg">Arrastrá la foto para moverla. Con la rueda del mouse cambiás el tamaño.</span><span className="sm">Arrastrá para mover · pellizcá para el tamaño</span></p>}
          </div>

          <div className="op">
            <section>
              <h3><span>1</span>Historia</h3>
              <Seg label="Tipo de historia" value={kind} onChange={setKind} options={[
                { id: 'last', label: 'Último partido', disabled: !data.last, title: data.last ? undefined : 'Todavía no hay un partido jugado con estadísticas' },
                { id: 'year', label: `Rewind ${data.year}`, disabled: !data.season, title: data.season ? undefined : `Todavía no hay estadísticas de ${data.year}` },
              ]} />
            </section>

            <section>
              <h3><span>2</span>Diseño</h3>
              <div className="th" role="radiogroup" aria-label="Diseño">
                {DESIGNS.map((d) => (
                  <button type="button" key={d.id} role="radio" aria-checked={design === d.id} onClick={() => setDesign(d.id)}>
                    <canvas ref={(el) => { thumbs.current[d.id] = el }} width={108} height={192} aria-hidden="true" />
                    <span>{d.name}</span>
                  </button>
                ))}
              </div>
            </section>

            <section>
              <h3><span>3</span>Foto</h3>
              <div className="seg" role="group" aria-label="Foto">
                <button type="button" aria-pressed={source === 'ficha'} onClick={() => { setSource('ficha'); reset() }}>La de mi ficha</button>
                <label className={source === 'upload' ? 'on' : ''}><input type="file" accept="image/*" onChange={onFile} />{imgs.upload ? 'Cambiar foto' : 'Subir otra'}</label>
              </div>
              {imgs.upload && source !== 'upload' && <button type="button" className="lk" onClick={() => { setSource('upload'); reset() }}>Usar la foto que subí</button>}
              <p className="hint">{photoHint}</p>
            </section>

            <section>
              <h3><span>4</span>Tamaño y posición</h3>
              <div className="rgs">
                <Range id="st-z" label="Tamaño" value={zoom} min={ZOOM_MIN} max={ZOOM_MAX} onChange={setZoom} format={(v) => `${v}%`} />
                <Range id="st-x" label="Horizontal" value={pan.x} min={-PAN_X} max={PAN_X} onChange={(v) => setPan((p) => ({ ...p, x: v }))} format={(v) => (v > 0 ? `→ ${v}` : v < 0 ? `← ${-v}` : 'centro')} />
                <Range id="st-y" label="Vertical" value={pan.y} min={-PAN_Y} max={PAN_Y} onChange={(v) => setPan((p) => ({ ...p, y: v }))} format={(v) => (v > 0 ? `↓ ${v}` : v < 0 ? `↑ ${-v}` : 'centro')} />
              </div>
              <button type="button" className="lk" onClick={reset} disabled={!moved}>Volver a centrar</button>
            </section>

            <div className="go">
              {canShare && <button type="button" className="btn" onClick={share} disabled={busy || !imgs.ready}>Compartir</button>}
              <button type="button" className={canShare ? 'btn o' : 'btn'} onClick={download} disabled={busy || !imgs.ready}>{busy ? 'Generando…' : 'Descargar imagen'}</button>
            </div>
            {error && <p className="err" role="alert">{error}</p>}
            <p className="hint">Subila a tu historia de Instagram y etiquetá a LED Sports.</p>
          </div>
        </div>
      </div>
    </div>
  )
}

// En la ficha del jugador: una franja destacada arriba de todo, con el
// botón que abre la ventana.
export default function StoryMaker({ player, club, stats, disabled }) {
  const [open, setOpen] = useState(false)
  const data = useMemo(() => buildStoryData(player, club, stats), [player, club, stats])
  const empty = !data.last && !data.season
  if (empty && !disabled) return null
  return (
    <section className="stb rv" aria-label="Crear mi historia de Instagram">
      <div className="tx">
        <span className="kk">Para tu Instagram</span>
        <h2 className="t">Creá tu historia</h2>
        <p>{data.last ? 'Tu último partido' : ''}{data.last && data.season ? ' o ' : ''}{data.season ? `tu Rewind ${data.year}` : ''}, en 6 diseños y con la foto que quieras.</p>
      </div>
      <div className="mk" aria-hidden="true">
        <i><b>{data.last?.rating ? String(Number(data.last.rating).toFixed(1)).replace('.', ',') : 'FINAL'}</b></i>
        <i><b>{data.year}</b></i>
        <i><b>LED</b></i>
      </div>
      <button type="button" className="btn" onClick={() => setOpen(true)} disabled={disabled}>
        Crear mi historia <span>↗</span>
      </button>
      {/* La ventana va directo al <body>: dentro de la franja (que tiene
          animación y overflow) quedaba recortada en vez de cubrir la pantalla. */}
      {open && createPortal(<div className="dz"><StoryModal player={player} club={club} data={data} onClose={() => setOpen(false)} /></div>, document.body)}
    </section>
  )
}
