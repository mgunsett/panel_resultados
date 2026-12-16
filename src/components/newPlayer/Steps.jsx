import { Pill, Notice, EmptyBox, SkeletonRows, Dropzone, Code, Initials, Ico } from './ui'
import { Crest } from '../d/bits'
import { MAX_IMAGE_MB } from '../../lib/newPlayer'

// ─── PASOS DEL ALTA ──────────────────────────────────────────────
// Componentes de presentación: el estado y las acciones viven en
// NewPlayerPage y llegan por props (`w` = wizard). Cada paso devuelve
// solo el contenido; la tarjeta con el título la arma la página.

// ── 1 · Jugador y API ──
export function StepPlayer({ w }) {
  const { name, idq, search, pick, skipped, profile } = w.state
  const loading = search.status === 'loading'
  return (
    <>
      <p className="hint">Con el nombre lo buscamos en API-Football. Si lo encontrás, sus datos se cargan solos.</p>
      <form className="srch" onSubmit={(e) => { e.preventDefault(); w.search() }}>
        <div className="ef" style={{ flex: '1 1 260px' }}>
          <label className="lb" htmlFor="np-name">Nombre y apellido</label>
          <input className="in" id="np-name" value={name} onChange={(e) => w.set({ name: e.target.value })}
            placeholder="Ej: Nicolás Fernández" autoComplete="off" enterKeyHint="search" />
        </div>
        <button type="submit" className="btn" disabled={name.trim().length < 3 || loading}>
          {Ico.search}{loading ? 'Buscando…' : 'Buscar en API-Football'}
        </button>
      </form>
      <form className="byid" onSubmit={(e) => { e.preventDefault(); w.searchById() }}>
        <label htmlFor="np-id">¿Ya tenés el ID?</label>
        <input id="np-id" className="in mono" value={idq} inputMode="numeric" placeholder="Ej: 6059" autoComplete="off"
          onChange={(e) => w.set({ idq: e.target.value.replace(/\D/g, '') })} />
        <button type="submit" className="btn o sm" disabled={!idq || loading}>Buscar por ID</button>
      </form>

      {search.status === 'idle' && !skipped && (
        <EmptyBox>
          {Ico.user}
          <b>Todavía no buscaste</b>
          <span>Escribí el nombre como figura en la liga. El apellido solo también funciona.</span>
          <button type="button" className="btn o sm" onClick={w.skipApi}>Cargar sin API</button>
        </EmptyBox>
      )}

      {loading && (
        <div className="stk" aria-live="polite">
          <span className="lb">Buscando en API-Football…</span>
          <SkeletonRows count={3} />
        </div>
      )}

      {search.status === 'error' && (
        <Notice kind="err">
          <b>API-Football no respondió.</b> {search.error} Podés seguir cargando a mano: el ID se vincula después desde Sincronización.
          <div className="row">
            <button type="button" className="btn o sm" onClick={w.retrySearch}>Reintentar</button>
            <button type="button" className="btn o sm" onClick={w.skipApi}>Seguir sin API</button>
          </div>
        </Notice>
      )}

      {search.status === 'empty' && (
        <EmptyBox>
          <b>Sin coincidencias para “{search.q}”</b>
          <span>Probá con el apellido solo o buscá por ID. Si juega en una liga que la API no cubre, cargalo a mano.</span>
          <button type="button" className="btn o sm" onClick={w.skipApi}>Cargar sin ID de API</button>
        </EmptyBox>
      )}

      {search.status === 'results' && (
        <div className="stk">
          <span className="lb">{search.results.length} {search.results.length === 1 ? 'resultado' : 'resultados'} · elegí el correcto</span>
          <div className="res" role="radiogroup" aria-label="Resultados de API-Football">
            {search.results.map((r) => {
              const on = r.id === pick
              return (
                <button key={r.id} type="button" role="radio" aria-checked={on} className={`rr${on ? ' on' : ''}`} onClick={() => w.pickResult(r.id)}>
                  <Initials text={w.initials} src={r.photo} />
                  <span className="rt">
                    <span className="rn"><b>{r.name}</b><Code>ID {r.id}</Code></span>
                    <span className="rl">{r.line}</span>
                  </span>
                  <i className="rad" />
                </button>
              )
            })}
          </div>
          <button type="button" className="lnk" onClick={w.skipApi}>No es ninguno · cargar a mano</button>
          {pick && profile.status === 'loading' && <p className="hint" aria-live="polite">Trayendo sus datos…</p>}
        </div>
      )}

      {skipped && (
        <Notice>Vas a cargar todo a mano. El ID se puede vincular más tarde desde <b>Sincronización → Jugadores</b>; mientras tanto la landing recibe los partidos de su club pero no sus estadísticas.</Notice>
      )}
    </>
  )
}

// ── 2 · Datos personales ──
export function StepData({ w }) {
  const { profile } = w.state
  if (profile.status === 'loading') {
    return (
      <>
        <p className="hint" aria-live="polite">Trayendo sus datos de API-Football…</p>
        <div className="stk"><SkeletonRows count={5} h={48} /></div>
      </>
    )
  }
  const counts = w.fields.reduce((a, f) => ({ ...a, [f.kind]: (a[f.kind] || 0) + 1 }), {})
  return (
    <>
      <div className="dh2">
        <p className="hint">{w.hasApi ? 'Tildado = se importa de API-Football. Destildá para escribirlo a mano.' : 'Sin ID de API: completá lo que sepas. Nada es obligatorio.'}</p>
        <span className="pls">
          <Pill kind="api">API {counts.api || 0}</Pill>
          <Pill kind="man">Manual {counts.man || 0}</Pill>
          {counts.miss ? <Pill kind="miss">{counts.miss === 1 ? 'Falta' : 'Faltan'} {counts.miss}</Pill> : null}
        </span>
      </div>
      {profile.status === 'error' && (
        <Notice kind="err">
          <b>No se pudieron traer los datos.</b> {profile.error}
          <div className="row"><button type="button" className="btn o sm" onClick={w.retryProfile}>Reintentar</button></div>
        </Notice>
      )}
      <div className="dl">
        {w.fields.map((f) => (
          <div key={f.k} className={`dr2 k-${f.kind}`}>
            <span className="cbx">
              {f.hasApi && <input type="checkbox" checked={f.on} onChange={() => w.toggleImport(f.k)} aria-label={`Importar ${f.l} desde la API`} />}
            </span>
            <label className="lb" htmlFor={`np-f-${f.k}`}>{f.l}</label>
            <span className="dv">
              {f.on ? <span className="ro">{f.display}</span> : (
                <input id={`np-f-${f.k}`} className="in sm" type={f.type || 'text'} value={f.man} placeholder={f.ph}
                  list={f.k === 'club' ? 'np-clubs' : undefined} onChange={(e) => w.editField(f.k, e.target.value)} />
              )}
            </span>
            <span className="dk"><Pill kind={f.kind}>{{ api: 'API', man: 'Manual', miss: 'Falta' }[f.kind]}</Pill></span>
          </div>
        ))}
      </div>
      <datalist id="np-clubs">{w.allClubs.map((c) => <option key={c.id} value={c.name} />)}</datalist>
      {w.clubInfo && (
        <p className="hint">
          <b>{w.clubInfo.name}</b>{w.clubInfo.existing ? ' ya está en el panel: el jugador se suma a ese club.' : ' es un club nuevo: se crea al guardar.'}
        </p>
      )}

      <div className="car">
        <div className="carh">
          <h3 className="t">Trayectoria</h3>
          {w.careerFromApi && <Pill kind="api">Desde API-Football</Pill>}
        </div>
        {w.career.length === 0 && <p className="hint">Sin clubes cargados. Agregá cada etapa con sus años.</p>}
        {w.career.map((c, i) => (
          <div key={i} className="cr">
            <input className="in sm" value={c.years} placeholder="2022–23" aria-label="Años" onChange={(e) => w.editCareer(i, 'years', e.target.value)} />
            <input className="in sm" value={c.club} placeholder="Club" aria-label="Club" onChange={(e) => w.editCareer(i, 'club', e.target.value)} />
            <button type="button" className="ib" aria-label={`Quitar ${c.club || 'etapa'}`} onClick={() => w.removeCareer(i)}>{Ico.x}</button>
          </div>
        ))}
        <button type="button" className="btn o sm" style={{ alignSelf: 'flex-start' }} onClick={w.addCareer}>+ Agregar etapa</button>
      </div>
    </>
  )
}

// ── 3 · Foto y escudo ──
export function StepImages({ w }) {
  const { photo, crest } = w.state
  const club = w.clubInfo
  return (
    <>
      <p className="hint">La foto se achica y se guarda como WebP. El escudo solo se pide si la API no lo trae.</p>
      <div className="g2c">
        <div className="stk">
          <span className="lb">Foto del jugador</span>
          {photo.status === 'empty' && (
            <>
              <Dropzone onFile={w.setPhotoFile} title="Arrastrá la foto o tocá para elegir" hint={`JPG, PNG o WebP · hasta ${MAX_IMAGE_MB} MB · vertical, fondo limpio`} />
              {w.apiPhoto && <button type="button" className="btn o sm" style={{ alignSelf: 'flex-start' }} onClick={w.useApiPhoto}>Usar la de API-Football (150 px)</button>}
            </>
          )}
          {photo.status === 'processing' && <div className="busy" aria-live="polite">Optimizando…</div>}
          {photo.status === 'err' && (
            <>
              <Notice kind="err">{photo.error}</Notice>
              <Dropzone onFile={w.setPhotoFile} title="Elegir otro archivo" minH="120px" />
            </>
          )}
          {photo.status === 'ok' && (
            <div className="pv">
              <img src={photo.preview} alt="Foto elegida" />
              <div className="stk" style={{ gap: 8 }}>
                <Pill kind="ok">Lista</Pill>
                <span className="hint">{photo.label}</span>
                <button type="button" className="btn o sm" onClick={w.clearPhoto}>Cambiar</button>
              </div>
            </div>
          )}
        </div>

        <div className="stk">
          <span className="lb">Escudo {club ? `de ${club.name}` : 'del club'}</span>
          {!club && (
            <EmptyBox small>
              <span>Primero cargá el club actual en Datos.</span>
              <button type="button" className="lnk" style={{ alignSelf: 'center' }} onClick={() => w.goStep(2)}>Ir a Datos</button>
            </EmptyBox>
          )}
          {club?.existing && (
            <div className="pv cr2">
              <Crest club={club.existing} alt={`Escudo de ${club.name}`} />
              <div className="stk" style={{ gap: 6 }}><Pill kind="ok">Ya está en el panel</Pill><span className="hint">Se usa el escudo que ya tiene el club.</span></div>
            </div>
          )}
          {club && !club.existing && club.crest && (
            <div className="pv cr2">
              <img src={club.crest} alt="" />
              <div className="stk" style={{ gap: 6 }}><Pill kind="api">Desde API-Football</Pill><span className="hint">No hace falta subir nada.</span></div>
            </div>
          )}
          {club && !club.existing && !club.crest && (
            <>
              {crest.status !== 'ok' && <Notice kind="warn">La API no tiene escudo para este club. Subilo una vez y queda para todos sus jugadores.</Notice>}
              {crest.status === 'err' && <Notice kind="err">{crest.error}</Notice>}
              {crest.status === 'processing' && <div className="busy" style={{ minHeight: 120 }}>Optimizando…</div>}
              {(crest.status === 'empty' || crest.status === 'err') && (
                <Dropzone onFile={w.setCrestFile} title="Subir escudo" hint="PNG, WebP o SVG con fondo transparente · cuadrado" minH="120px"
                  accept="image/png,image/webp,image/svg+xml" />
              )}
              {crest.status === 'ok' && (
                <div className="pv cr2">
                  <img src={crest.preview} alt="Escudo elegido" />
                  <div className="stk" style={{ gap: 6 }}><Pill kind="man">Subido a mano</Pill><button type="button" className="btn o sm" onClick={w.clearCrest}>Cambiar</button></div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}

// ── 4 · Links y slug ──
function UrlField({ id, label, value, onChange, placeholder, check }) {
  return (
    <div className="ef">
      <label className="lb" htmlFor={id}>{label} <i>(opcional)</i></label>
      <input className="in" id={id} type="url" inputMode="url" autoComplete="off" value={value} placeholder={placeholder}
        aria-invalid={check.bad} aria-describedby={`${id}-h`} onChange={(e) => onChange(e.target.value.trim())} />
      <p className={`hint${check.bad ? ' err' : value ? ' ok' : ''}`} id={`${id}-h`}>{check.msg}</p>
    </div>
  )
}

export function StepLinks({ w }) {
  const { landing, drive } = w.state
  const s = w.slugCheck
  return (
    <>
      <p className="hint">Los links alimentan los botones Landing y Fotos del banner. Los dos son opcionales.</p>
      <div className="g2c">
        <UrlField id="np-landing" label="Landing page" value={landing} onChange={(v) => w.set({ landing: v })} placeholder="https://nombre.netlify.app" check={w.landingCheck} />
        <UrlField id="np-drive" label="Carpeta de fotos en Drive" value={drive} onChange={(v) => w.set({ drive: v })} placeholder="https://drive.google.com/drive/folders/…" check={w.driveCheck} />
      </div>
      <div className="slugbox">
        <div className="row sb">
          <label className="lb" htmlFor="np-slug">Slug · clave del jugador</label>
          {w.slugEdited && <button type="button" className="lnk" onClick={() => w.set({ slug: null })}>Volver al sugerido</button>}
        </div>
        <input id="np-slug" className="in mono" value={w.slug} aria-invalid={s.state === 'bad'} autoComplete="off" spellCheck={false}
          onChange={(e) => w.set({ slug: e.target.value.toLowerCase().replace(/\s+/g, '_') })} />
        <Notice kind={s.state === 'bad' ? 'err' : s.state === 'warn' ? 'warn' : 'ok'}>{s.message}</Notice>
        <div className="codes">
          <span className="hint">Se usa en</span><Code>players/{w.slug || '…'}</Code><Code>VITE_PLAYER_SLUG={w.slug || '…'}</Code>
        </div>
        <p className="hint">Una vez creado no se cambia: es la ruta de sus partidos en Firestore y la variable de su landing.</p>
      </div>
    </>
  )
}

// ── 5 · Acceso ──
export function StepAccess({ w }) {
  const { withAccount, pass, eye, copied, mustChange } = w.state
  return (
    <>
      <p className="hint">Se crea una cuenta en Firebase Authentication. En Firestore solo queda el uid: la contraseña no se guarda en ningún lado.</p>
      <label className="chk"><input type="checkbox" checked={withAccount} onChange={() => w.set({ withAccount: !withAccount })} />Crear la cuenta del jugador ahora</label>
      {withAccount ? (
        <>
          <div className="ef">
            <label className="lb" htmlFor="np-user">Usuario</label>
            <input id="np-user" className="in mono" value={w.username} aria-invalid={w.usernameBad} autoComplete="off" spellCheck={false}
              aria-describedby="np-user-h" onChange={(e) => w.set({ username: e.target.value.toLowerCase().replace(/\s+/g, '') })} />
            <p className={`hint${w.usernameBad ? ' err' : ''}`} id="np-user-h">
              {w.usernameBad ? 'Entre 3 y 40 caracteres: letras, números, punto, guion o guion bajo. O un email completo.' : <>Entra con el usuario <b>{w.username}</b> (su cuenta es {w.email}).</>}
            </p>
          </div>
          <div className="ef">
            <span className="lb">Contraseña generada</span>
            <div className="pass">
              <span aria-label={eye ? undefined : 'Contraseña oculta'}>{eye ? pass : '••••••••••••••'}</span>
              <button type="button" className="ib" aria-label={eye ? 'Ocultar' : 'Mostrar'} onClick={() => w.set({ eye: !eye })}>{eye ? Ico.eyeOff : Ico.eye}</button>
              <button type="button" className="ib" aria-label="Generar otra" onClick={w.regenerate}>{Ico.reg}</button>
              <button type="button" className="btn sm" onClick={() => w.copy(pass, 'copied')}>{copied ? 'Copiada' : 'Copiar'}</button>
            </div>
          </div>
          <label className="chk"><input type="checkbox" checked={mustChange} onChange={() => w.set({ mustChange: !mustChange })} />Pedirle que la cambie en su primer ingreso</label>
          <Notice kind="warn">Copiala ahora o al final. Después de crear el jugador no se puede volver a ver: solo se puede generar una nueva.</Notice>
        </>
      ) : (
        <Notice>El jugador se crea sin cuenta de acceso: su ficha y su landing funcionan igual.</Notice>
      )}
    </>
  )
}
