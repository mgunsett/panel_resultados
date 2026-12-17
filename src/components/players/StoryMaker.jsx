import { useEffect, useMemo, useRef, useState } from 'react'
import { buildStoryData } from '../../lib/storyData'
import { DESIGNS, H, W, drawStory, loadImage, loadStoryFonts } from '../../lib/storyDesigns'
import { cutoutFrom, loadFichaCutout, loadSilhouette } from '../../lib/cutout'
import { clubs } from '../../data/clubs'
import '../../styles/pages/story.css'

// ─── "CREAR MI HISTORIA" (sólo cuentas de jugador) ───────────────
// Botón para la ficha + ventana con la vista previa y las opciones:
// último partido o rewind del año, diseño, foto (la de la ficha o
// una que suba) y encuadre. Todo se dibuja en el navegador: la foto subida
// no se guarda en ningún lado.

const WORDMARK = '/brand/led-sports-horizontal.webp'
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
// Escudo del rival: el nuestro en public/clubs si es un club del panel;
// si no, el logo de API-Football (si no deja usarlo, van las iniciales).
function rivalCrestSrc(last) {
  if (!last) return null
  const local = clubs.find((c) => norm(c.name) === norm(last.rival) || (last.rivalId && c.apiTeamId === last.rivalId))
  if (local?.crest) return local.crest
  return last.rivalLogo || (last.rivalId ? `https://media.api-sports.io/football/teams/${last.rivalId}.png` : null)
}

function Seg({ label, value, options, onChange, className = '' }) {
  return (
    <div className={`seg ${className}`.trim()} role="group" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.id} aria-pressed={value === o.id} disabled={o.disabled} title={o.title} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  )
}

function StoryModal({ player, club, data, onClose }) {
  const canvasRef = useRef(null)
  const closeRef = useRef(null)
  const [kind, setKind] = useState(data.last ? 'last' : 'year')
  const [design, setDesign] = useState(DESIGNS[0].id)
  const [source, setSource] = useState('ficha')
  const [fy, setFy] = useState(30)
  const [zoom, setZoom] = useState(100)
  const [imgs, setImgs] = useState({ ficha: null, fichaCut: null, upload: null, uploadCut: null, cutting: false, crest: null, rivalCrest: null, wordmark: null, ready: false })
  const [fichaFailed, setFichaFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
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
  useEffect(() => {
    if (!imgs.ready || !canvasRef.current) return
    drawStory(canvasRef.current, { design, kind, data, img, cut, crest: imgs.crest, rivalCrest: imgs.rivalCrest, silhouette: imgs.silhouette, wordmark: imgs.wordmark, fy: fy / 100, zoom: zoom / 100 })
  }, [imgs, img, cut, design, kind, data, fy, zoom])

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
    setSource('upload'); setFy(30); setZoom(100)
    // El recorte tarda unos segundos (la primera vez baja el modelo):
    // mientras tanto la historia se ve plana.
    const uploadCut = await cutoutFrom(loaded)
    if (uploadUrl.current !== url) return
    setImgs((s) => ({ ...s, uploadCut, cutting: false }))
  }

  const fileName = `${player.slug}-${kind === 'year' ? `rewind-${data.year}` : 'ultimo-partido'}-led-sports.png`
  const toFile = () => new Promise((ok, fail) => {
    try {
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

  return (
    <div className="fmodal stm" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="mb" role="dialog" aria-modal="true" aria-label="Crear mi historia">
        <div className="dh"><h2 className="t">Crear mi historia</h2><button type="button" ref={closeRef} className="x" aria-label="Cerrar" onClick={onClose}>×</button></div>
        <div className="stg">
          <div className="pv">
            <canvas ref={canvasRef} width={W} height={H} role="img" aria-label="Vista previa de la historia" />
            {!imgs.ready && <div className="ld">Preparando…</div>}
          </div>
          <div className="op">
            <div>
              <h3>Historia</h3>
              <Seg label="Tipo de historia" value={kind} onChange={setKind} options={[
                { id: 'last', label: 'Último partido', disabled: !data.last, title: data.last ? undefined : 'Todavía no hay un partido jugado con estadísticas' },
                { id: 'year', label: `Rewind ${data.year}`, disabled: !data.season, title: data.season ? undefined : `Todavía no hay estadísticas de ${data.year}` },
              ]} />
            </div>
            <div>
              <h3>Diseño</h3>
              <Seg label="Diseño" className="six" value={design} onChange={setDesign} options={DESIGNS.map((d) => ({ id: d.id, label: d.name }))} />
            </div>
            <div>
              <h3>Foto</h3>
              <div className="seg" role="group" aria-label="Foto">
                <button type="button" aria-pressed={source === 'ficha'} onClick={() => { setSource('ficha'); setFy(30); setZoom(100) }}>La de mi ficha</button>
                <label className={source === 'upload' ? 'on' : ''}><input type="file" accept="image/*" onChange={onFile} />{imgs.upload ? 'Cambiar foto' : 'Subir otra'}</label>
              </div>
              {imgs.upload && source !== 'upload' && <button type="button" className="lk" onClick={() => setSource('upload')}>Usar la foto que subí</button>}
              <p className="hint">{fichaFailed && source === 'ficha' ? 'No pudimos usar la foto de tu ficha: subí una desde tu teléfono.'
                : source === 'upload' && imgs.cutting ? 'Recortando tu foto para los efectos… (la primera vez tarda unos segundos)'
                  : source === 'upload' && imgs.upload && !imgs.uploadCut ? 'No pudimos recortar esta foto: la historia sale sin el efecto de profundidad.'
                    : 'La foto que subas sólo se usa para armar la imagen: no se guarda.'}</p>
            </div>
            <div>
              <h3>Encuadre</h3>
              <div className="rng">
                <label htmlFor="st-y">Altura</label><input id="st-y" type="range" min="0" max="100" value={fy} onChange={(e) => setFy(Number(e.target.value))} />
                <label htmlFor="st-z">Zoom</label><input id="st-z" type="range" min="100" max="200" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
              </div>
            </div>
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

export default function StoryMaker({ player, club, stats, disabled }) {
  const [open, setOpen] = useState(false)
  const data = useMemo(() => buildStoryData(player, club, stats), [player, club, stats])
  const empty = !data.last && !data.season
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)} disabled={disabled || empty}
        title={empty ? 'Todavía no hay estadísticas para armar tu historia' : undefined}>
        Crear mi historia <span>↗</span>
      </button>
      {open && <StoryModal player={player} club={club} data={data} onClose={() => setOpen(false)} />}
    </>
  )
}
