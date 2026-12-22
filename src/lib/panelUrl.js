// ─── DIRECCIONES DEL PANEL ───────────────────────────────────────
// El panel se ve en dos lugares con el mismo build de Netlify:
//   · en su sitio de Netlify, en la raíz;
//   · en https://ledsportsmarketing.com/panel, donde sólo hay un
//     index.html que carga este código desde Netlify (está en el repo
//     de la web: public/panel/).
// En el segundo caso "/players/x.webp" o "/.netlify/functions/…"
// apuntarían a la web de LED Sports: hay que pedirlos a Netlify.

// En producción es el sitio de Netlify completo; en local, "/".
// Ver `base` en vite.config.js.
const BASE = import.meta.env.BASE_URL
const HOME = /^https?:/.test(BASE) ? new URL(BASE).origin : self.location.origin

// ¿Se está viendo desde otro dominio que el de Netlify?
export const isEmbedded = HOME !== self.location.origin

// "/clubs/escudo.webp" → la misma ruta, en Netlify si hace falta. Lo
// que no es una ruta del panel (https://…, null) vuelve igual.
export function panelUrl(path) {
  return isEmbedded && /^\/(?!\/)/.test(path || '') ? HOME + path : path
}

// Al revés: la ruta sin el dominio de Netlify.
export function panelPath(url) {
  const s = String(url || '')
  return s.startsWith(`${HOME}/`) ? s.slice(HOME.length) : s
}

// Carpeta donde vive el panel, para react-router. La dice el index.html
// que lo carga: <html data-panel-base="/panel">.
export const routerBase = () => document.documentElement.dataset.panelBase || '/'
