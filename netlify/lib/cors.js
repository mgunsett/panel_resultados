// ─── PEDIDOS DESDE LA WEB DE LED SPORTS ──────────────────────────
// El panel también se usa en https://ledsportsmarketing.com/panel, y
// desde ahí el navegador sólo deja llamar a estas funciones si ellas lo
// permiten (CORS). La seguridad sigue siendo el token de Firebase que
// revisa cada función: esto sólo habilita el dominio.
export const PANEL_ORIGINS = ['https://ledsportsmarketing.com', 'https://www.ledsportsmarketing.com']

export const withCors = (handler) => async (req, context) => {
  const origin = req.headers.get('origin')
  const allowed = PANEL_ORIGINS.includes(origin)

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: allowed ? {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET, POST',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-max-age': '86400',
        vary: 'Origin',
      } : { vary: 'Origin' },
    })
  }

  const res = await handler(req, context)
  if (allowed) res.headers.set('access-control-allow-origin', origin)
  res.headers.append('vary', 'Origin')
  return res
}
