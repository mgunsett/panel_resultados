# Panel Central de Jugadores

Panel de administración general de las landings: carga del **último resultado** y
el **próximo partido** de todos los jugadores (sin entrar al admin de cada
landing), y la ficha de estadísticas de cada uno (temporada en curso, último
partido, historial de partidos y temporadas anteriores) para comparar y exportar.

Apunta al mismo proyecto de Firebase que las landings individuales (`cainfara`),
namespaceado por slug: `players/{slug}/matches/{last|next}`.

## Dónde se ve

- **https://ledsportsmarketing.com/panel**: la dirección para el equipo y los
  jugadores. En ese dominio (Hostinger, repo `LedSports`, carpeta `public/panel/`)
  sólo hay un `index.html` y un `.htaccess`: el código se carga desde Netlify.
- **https://panel-resultados.netlify.app**: donde se publica. Cada deploy de
  producción se ve solo en las dos direcciones, sin volver a subir la web.

Para que funcione desde otro dominio: las rutas a `public/` y a las funciones
pasan por `panelUrl()` (`src/lib/panelUrl.js`), las funciones permiten ese dominio
(`netlify/lib/cors.js`) y `assets/panel.js` y `assets/panel.css` tienen nombre
fijo (`vite.config.js`). Si cambia el dominio de Netlify, hay que actualizarlo en
el `index.html` de la web.

## Stack

Vite + React 18 · Chakra UI · Framer Motion · react-router-dom · Firebase SDK
Gestor de paquetes: **pnpm** (no npm — no hay `package-lock.json` a propósito).

## Directores técnicos

Los que tienen `role: 'DT'` no llevan estadísticas de jugador sino las de su
equipo desde que asumieron (PJ, G, E, P, goles, vallas invictas y % de puntos).
La sincronización las calcula con los partidos oficiales del equipo y las guarda
en `players/{slug}/stats/coach`, que también lee la landing del DT. La fecha es
`coachSince` y se corrige en Editar → «Dirige desde»; vacía, se usa la de
API-Football. El equipo sale de su club: una reserva es un club aparte en
`clubs.js`, con su propio ID.

Sus ex clubes van en `coachPast` de `players.js` (equipo, desde y hasta). La
sincronización los pide una sola vez y quedan fijos en
`players/{slug}/stats/coachHistory`; una etapa se vuelve a pedir sólo si se
corrigen sus fechas o su equipo. Código: `netlify/lib/coach.js`.
