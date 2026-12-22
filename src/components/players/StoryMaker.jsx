import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { buildStoryData } from '../../lib/storyData'
import { DESIGNS, H, W, drawStory, loadImage, loadStoryFonts, usedStats } from '../../lib/storyDesigns'
import { MAX_STATS, POS_NAME, positionOf, statOptions, suggestedStats } from '../../lib/story/stats'
import { cutoutFrom, loadFichaCutout, loadSilhouette } from '../../lib/cutout'
import { clubs } from '../../data/clubs'
import '../../styles/pages/story.css'
import { panelUrl } from '../../lib/panelUrl'

// ─── "CREAR MI HISTORIA" (sólo cuentas de jugador) ───────────────
// Botón para la ficha + ventana con la vista previa. Lo simple va al
// frente y ya viene armado (foto de la ficha recortada, escudo y datos
// sugeridos para su posición): el jugador elige la historia (último
// partido o rewind), el diseño, prende o apaga datos de una lista corta
// y descarga. Lo demás queda en "Ajustes avanzados", cerrado: subir otra
// foto y mover o agrandar la foto, el nombre, el número grande o los
// datos (en la vista previa o con los controles). Todo se dibuja en el
// navegador: la foto subida no se guarda en ningún lado, y lo que se
// elige tampoco.

const WORDMARK = panelUrl('/brand/led-sports-horizontal.webp')
const PAN_X = 540
const PAN_Y = 800
const ZOOM_MIN = 60
const ZOOM_MAX = 200
// Nombre, número grande y datos: cuánto se corren y se agrandan.
const LAYER_X = 600
const LAYER_Y = 1000
const SCALE_MIN = 40
const SCALE_MAX = 200
const LAYER_NAMES = { photo: 'Foto', name: 'Nombre', hero: 'Número', stats: 'Datos' }
const NO_MOVE = { x: 0, y: 0, s: 1 }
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
function useThumbs(params, layersBy, kind, ready) {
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
          drawStory(big.current, { ...params, design: d.id, layers: layersBy[`${d.id}-${kind}`] })
          const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'
          cx.clearRect(0, 0, c.width, c.height); cx.drawImage(big.current, 0, 0, c.width, c.height)
        } catch { /* una miniatura que falla no frena las demás */ }
        await new Promise((ok) => setTimeout(ok, 0))
      }
    }, 450)
    return () => { cancel = true; clearTimeout(t) }
  }, [params, layersBy, kind, ready])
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
  // Datos elegidos (claves, en orden) para cada tipo de historia.
  const [statKeys, setStatKeys] = useState(() => ({ last: suggestedStats(data, 'last'), year: suggestedStats(data, 'year') }))
  // Nombre, número y datos movidos: por diseño y tipo ({ x, y, s }).
  const [layersBy, setLayersBy] = useState({})
  const [target, setTarget] = useState('photo')
  const [placed, setPlaced] = useState({})
  // Ajustes avanzados (subir foto, mover y agrandar): cerrados de entrada.
  const [adv, setAdv] = useState(false)
  const [more, setMore] = useState(false)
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
      if (!ficha) setAdv(true) // sin foto de la ficha, a mano para subir una
      setImgs((s) => ({ ...s, ficha, fichaCut: ficha ? fichaCut : null, crest, rivalCrest, silhouette, wordmark, ready: true }))
    })
    return () => { alive = false }
  }, [player.photo, player.slug, club?.crest, data.last])

  const img = source === 'upload' ? imgs.upload : imgs.ficha
  const cut = source === 'upload' ? imgs.uploadCut : imgs.fichaCut
  // La otra foto (si hay dos) va de fondo en el diseño Tablero.
  const back = source === 'upload' ? imgs.ficha : imgs.upload
  const backCut = source === 'upload' ? imgs.fichaCut : imgs.uploadCut
  const params = useMemo(() => ({
    kind, data, img, cut, back, backCut, crest: imgs.crest, rivalCrest: imgs.rivalCrest, silhouette: imgs.silhouette, wordmark: imgs.wordmark,
    px: pan.x, py: pan.y, zoom: zoom / 100, stats: statKeys[kind],
  }), [kind, data, img, cut, back, backCut, imgs.crest, imgs.rivalCrest, imgs.silhouette, imgs.wordmark, pan, zoom, statKeys])

  const layerKey = `${design}-${kind}`
  const layers = layersBy[layerKey]
  useEffect(() => {
    if (!imgs.ready || !canvasRef.current) return undefined
    const id = requestAnimationFrame(() => {
      const p = drawStory(canvasRef.current, { ...params, design, layers })
      setPlaced((old) => (JSON.stringify(old) === JSON.stringify(p) ? old : p))
    })
    return () => cancelAnimationFrame(id)
  }, [imgs.ready, params, design, layers])

  const thumbs = useThumbs(params, layersBy, kind, imgs.ready && !dragging)

  // Lo que se puede mover en este diseño (la foto siempre).
  const targets = ['photo', ...['name', 'hero', 'stats'].filter((id) => placed[id])]
  const tgt = targets.includes(target) ? target : 'photo'
  const lay = (layers && layers[tgt]) || NO_MOVE
  const setLayer = useCallback((id, fn) => setLayersBy((all) => {
    const cur = all[layerKey] || {}
    return { ...all, [layerKey]: { ...cur, [id]: fn(cur[id] || NO_MOVE) } }
  }), [layerKey])
  const moveLayer = (id, x, y) => setLayer(id, (l) => ({ ...l, x: clamp(Math.round(x), -LAYER_X, LAYER_X), y: clamp(Math.round(y), -LAYER_Y, LAYER_Y) }))
  const scaleLayer = (id, pctV) => setLayer(id, (l) => ({ ...l, s: clamp(Math.round(pctV), SCALE_MIN, SCALE_MAX) / 100 }))

  const reset = useCallback(() => { setPan({ x: 0, y: 0 }); setZoom(100) }, [])
  const resetTarget = () => {
    if (tgt === 'photo') reset()
    else setLayersBy((all) => ({ ...all, [layerKey]: { ...(all[layerKey] || {}), [tgt]: NO_MOVE } }))
  }
  const resetAll = () => { reset(); setLayersBy((all) => ({ ...all, [layerKey]: {} })) }

  // Tamaño del elemento elegido (en %), sea la foto o una capa.
  const sizeOf = () => (tgt === 'photo' ? zoom : Math.round(lay.s * 100))
  const setSize = (v) => (tgt === 'photo' ? setZoom(clamp(Math.round(v), ZOOM_MIN, ZOOM_MAX)) : scaleLayer(tgt, v))

  // ── Mover en la vista previa ──
  // Arrastrar mueve lo elegido; un toque sin arrastrar elige lo que está
  // debajo del dedo (nombre, número o datos; si no hay nada, la foto).
  const pointers = useRef(new Map())
  const gesture = useRef(null)
  const toStory = () => W / (canvasRef.current?.clientWidth || W)
  const storyPoint = (e) => {
    const r = canvasRef.current.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
  }
  const hitTest = (pt) => {
    // Primero lo más chico: así se puede tocar el nombre aunque esté
    // dentro de la caja de los datos.
    const hits = ['name', 'hero', 'stats'].filter((id) => {
      const b = placed[id]
      return b && pt.x >= b.x0 - 20 && pt.x <= b.x1 + 20 && pt.y >= b.y0 - 20 && pt.y <= b.y1 + 20
    }).sort((a, b) => {
      const A = placed[a]; const B = placed[b]
      return (A.x1 - A.x0) * (A.y1 - A.y0) - (B.x1 - B.x0) * (B.y1 - B.y0)
    })
    return hits[0] || 'photo'
  }
  const startOf = (p) => ({ x: p.x, y: p.y, sx: p.x, sy: p.y, pan, lay, moved: false })
  const onPointerDown = (e) => {
    if (!adv) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    gesture.current = pts.length === 2
      ? { pinch: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), size: sizeOf(), moved: true }
      : { ...startOf({ x: e.clientX, y: e.clientY }), pt: storyPoint(e) }
    setDragging(true)
  }
  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const pts = [...pointers.current.values()]
    const g = gesture.current
    if (g.pinch && pts.length === 2) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      setSize((g.size * d) / g.pinch)
    } else if (!g.pinch) {
      if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 6) return
      g.moved = true
      const k = toStory(); const dx = (e.clientX - g.x) * k; const dy = (e.clientY - g.y) * k
      if (tgt === 'photo') {
        if (img) setPan({ x: clamp(Math.round(g.pan.x + dx), -PAN_X, PAN_X), y: clamp(Math.round(g.pan.y + dy), -PAN_Y, PAN_Y) })
      } else moveLayer(tgt, g.lay.x + dx, g.lay.y + dy)
    }
  }
  const onPointerUp = (e) => {
    const g = gesture.current
    if (g && !g.moved && !g.pinch && e.type === 'pointerup') setTarget(hitTest(g.pt))
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 1) {
      const [p] = [...pointers.current.values()]
      gesture.current = { ...startOf(p), moved: true }
    } else if (!pointers.current.size) { gesture.current = null; setDragging(false) }
  }
  // Rueda del mouse: tamaño. Se registra a mano para poder frenar el scroll.
  const wheelRef = useRef(null)
  wheelRef.current = (e) => {
    if (!adv || (tgt === 'photo' && !img)) return
    e.preventDefault(); setSize(sizeOf() - e.deltaY * 0.08)
  }
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return undefined
    const wheel = (e) => wheelRef.current(e)
    c.addEventListener('wheel', wheel, { passive: false })
    return () => c.removeEventListener('wheel', wheel)
  }, [])

  // ── Datos ──
  const options = useMemo(() => statOptions(data, kind), [data, kind])
  const chosen = statKeys[kind]
  const shown = usedStats(design, kind, chosen)
  const suggested = useMemo(() => suggestedStats(data, kind), [data, kind])
  // La lista: primero los sugeridos para su posición, después el resto.
  // Los datos salen en la historia en el orden de la lista.
  const ordered = useMemo(() => [...suggested.map((k) => options.find((o) => o.k === k)).filter(Boolean), ...options.filter((o) => !suggested.includes(o.k))], [options, suggested])
  const toggleStat = (k) => setStatKeys((all) => {
    const cur = all[kind]
    if (!cur.includes(k) && cur.length >= MAX_STATS) return all
    const on = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]
    return { ...all, [kind]: ordered.map((o) => o.k).filter((x) => on.includes(x)) }
  })
  const isSuggested = suggested.join() === chosen.join()
  const pos = positionOf(data)
  const fit = (DESIGNS.find((d) => d.id === design) || DESIGNS[0]).fits[kind]
  const cap = fit.n + (fit.hero && chosen.includes('rating') ? 1 : 0)
  const designName = DESIGNS.find((d) => d.id === design)?.name
  const extra = ordered.filter((o) => !suggested.includes(o.k) && !chosen.includes(o.k))
  const list = more ? ordered : ordered.filter((o) => suggested.includes(o.k) || chosen.includes(o.k))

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
    // El recorte tarda unos segundos (la primera vez baja el modelo, ~90 MB):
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
      if (err?.name !== 'AbortError') setError('No se pudo generar la imagen. Probá subiendo tu foto en "Ajustes avanzados".')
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
    : source === 'upload' && imgs.cutting ? 'Recortando tu foto para los efectos… Puede tardar hasta un minuto (la primera vez descarga el recortador, unos 100 MB). Mientras tanto podés seguir eligiendo.'
      : source === 'upload' && imgs.upload && !imgs.uploadCut ? 'No pudimos recortar esta foto: la historia sale sin el efecto de profundidad.'
        : 'La foto que subas sólo se usa para armar la imagen: no se guarda.'
  const moved = tgt === 'photo' ? Boolean(pan.x || pan.y || zoom !== 100) : Boolean(lay.x || lay.y || lay.s !== 1)
  const anyMoved = Boolean(pan.x || pan.y || zoom !== 100 || Object.values(layers || {}).some((l) => l.x || l.y || l.s !== 1))
  const box = tgt !== 'photo' && placed[tgt]
  const fmtX = (v) => (v > 0 ? `→ ${v}` : v < 0 ? `← ${-v}` : 'centro')
  const fmtY = (v) => (v > 0 ? `↓ ${v}` : v < 0 ? `↑ ${-v}` : 'centro')

  return (
    <div className="fmodal stm" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="mb" role="dialog" aria-modal="true" aria-label="Crear mi historia">
        <div className="dh"><h2 className="t">Crear mi historia</h2><button type="button" ref={closeRef} className="x" aria-label="Cerrar" onClick={onClose}>×</button></div>
        <div className="stg">
          <div className="pvw">
            <div className={`pv${dragging ? ' drag' : ''}${adv && (img || tgt !== 'photo') ? ' can' : ''}`}>
              <canvas ref={canvasRef} width={W} height={H} role="img" aria-label="Vista previa de la historia"
                onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} />
              {/* Marca de lo que se está moviendo (no sale en la imagen). */}
              {adv && box && <div className="sel" aria-hidden="true" style={{ left: `${(box.x0 / W) * 100}%`, top: `${(box.y0 / H) * 100}%`, width: `${((box.x1 - box.x0) / W) * 100}%`, height: `${((box.y1 - box.y0) / H) * 100}%` }}><span>{LAYER_NAMES[tgt]}</span></div>}
              {!imgs.ready && <div className="ld">Preparando…</div>}
            </div>
            {adv && (
              <>
                <div className="mv" role="group" aria-label="Qué mover">
                  <span>Mover</span>
                  {targets.map((id) => <button type="button" key={id} aria-pressed={tgt === id} onClick={() => setTarget(id)}>{LAYER_NAMES[id]}</button>)}
                </div>
                <p className="tip"><span className="lg">Tocá el nombre, el número o los datos para elegirlo. Arrastrá para moverlo; con la rueda del mouse cambiás el tamaño.</span><span className="sm">Tocá para elegir · arrastrá para mover · pellizcá para el tamaño</span></p>
              </>
            )}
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
              <h3><span>3</span>Datos <em>· {shown.length} en la historia</em></h3>
              <ul className="dts" aria-label="Datos a mostrar">
                {list.map((o) => {
                  const on = chosen.includes(o.k)
                  const out = on && !shown.includes(o.k)
                  const full = !on && chosen.length >= MAX_STATS
                  return (
                    <li key={o.k}>
                      <label className={`${on ? 'on' : ''}${out ? ' out' : ''}${full ? ' full' : ''}`} title={out ? `No entra en ${designName}` : full ? `Hasta ${MAX_STATS} datos: apagá otro primero` : undefined}>
                        <input type="checkbox" role="switch" checked={on} disabled={full} onChange={() => toggleStat(o.k)} />
                        <span className="nm">{o.name}{out && <small>no entra</small>}</span>
                        <b>{o.v}</b>
                        <i aria-hidden="true" />
                      </label>
                    </li>
                  )
                })}
              </ul>
              <div className="dtf">
                {extra.length > 0 && <button type="button" className="lk" aria-expanded={more} onClick={() => setMore((m) => !m)}>{more ? 'Ver menos' : `Ver más datos (${extra.length})`}</button>}
                {!isSuggested && <button type="button" className="lk" onClick={() => setStatKeys((all) => ({ ...all, [kind]: suggested }))}>Volver a los sugeridos{pos ? ` para ${POS_NAME[pos]}` : ''}</button>}
              </div>
              <p className="hint">
                {chosen.length > cap ? `${designName} muestra hasta ${cap}: los que dicen “no entra” no salen. ` : ''}
                {fit.hero && chosen.includes('rating') ? 'El rating va en el número grande.' : ''}
              </p>
            </section>

            <div className="go">
              {canShare && <button type="button" className="btn" onClick={share} disabled={busy || !imgs.ready}>Compartir</button>}
              <button type="button" className={canShare ? 'btn o' : 'btn'} onClick={download} disabled={busy || !imgs.ready}>{busy ? 'Generando…' : 'Descargar historia'}</button>
            </div>
            {error && <p className="err" role="alert">{error}</p>}
            <p className="hint ctr">Subila a tu historia de Instagram y etiquetá a LED Sports.</p>

            <details className="adv" open={adv} onToggle={(e) => setAdv(e.currentTarget.open)}>
              <summary><b>Ajustes avanzados</b><span>Usar otra foto · mover y agrandar</span></summary>
              <div className="advb">
                <section>
                  <h3>Foto</h3>
                  <div className="seg" role="group" aria-label="Foto">
                    <button type="button" aria-pressed={source === 'ficha'} onClick={() => { setSource('ficha'); reset() }}>La de mi ficha</button>
                    <label className={source === 'upload' ? 'on' : ''}><input type="file" accept="image/*" onChange={onFile} />{imgs.upload ? 'Cambiar foto' : 'Subir otra'}</label>
                  </div>
                  {imgs.upload && source !== 'upload' && <button type="button" className="lk" onClick={() => { setSource('upload'); reset() }}>Usar la foto que subí</button>}
                  <p className="hint">{photoHint}</p>
                </section>

                <section>
                  <h3>Mover y agrandar <em>· {LAYER_NAMES[tgt]}</em></h3>
                  <p className="hint">Elegí qué ajustar con los botones de “Mover” (debajo de la vista previa) o tocándolo en la vista previa.</p>
                  {tgt === 'photo' ? (
                    <div className="rgs">
                      <Range id="st-z" label="Tamaño" value={zoom} min={ZOOM_MIN} max={ZOOM_MAX} onChange={setZoom} format={(v) => `${v}%`} />
                      <Range id="st-x" label="Horizontal" value={pan.x} min={-PAN_X} max={PAN_X} onChange={(v) => setPan((p) => ({ ...p, x: v }))} format={fmtX} />
                      <Range id="st-y" label="Vertical" value={pan.y} min={-PAN_Y} max={PAN_Y} onChange={(v) => setPan((p) => ({ ...p, y: v }))} format={fmtY} />
                    </div>
                  ) : (
                    <div className="rgs">
                      <Range id="st-lz" label="Tamaño" value={Math.round(lay.s * 100)} min={SCALE_MIN} max={SCALE_MAX} onChange={(v) => scaleLayer(tgt, v)} format={(v) => `${v}%`} />
                      <Range id="st-lx" label="Horizontal" value={lay.x} min={-LAYER_X} max={LAYER_X} onChange={(v) => moveLayer(tgt, v, lay.y)} format={fmtX} />
                      <Range id="st-ly" label="Vertical" value={lay.y} min={-LAYER_Y} max={LAYER_Y} onChange={(v) => moveLayer(tgt, lay.x, v)} format={fmtY} />
                    </div>
                  )}
                  <div className="rst">
                    <button type="button" className="lk" onClick={resetTarget} disabled={!moved}>{tgt === 'photo' ? 'Volver a centrar la foto' : `Volver ${tgt === 'stats' ? 'los datos' : tgt === 'name' ? 'el nombre' : 'el número'} a su lugar`}</button>
                    <button type="button" className="lk" onClick={resetAll} disabled={!anyMoved}>Volver todo a como estaba</button>
                  </div>
                </section>
              </div>
            </details>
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
        <p>{data.last ? 'Tu último partido' : ''}{data.last && data.season ? ' o ' : ''}{data.season ? `tu Rewind ${data.year}` : ''}, lista para descargar en 4 diseños.</p>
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
