# Panel Central de Jugadores

Panel de administración general de las landings: carga del **último resultado** y
el **próximo partido** de todos los jugadores (sin entrar al admin de cada
landing), y la ficha de estadísticas de cada uno (temporada en curso, último
partido, historial de partidos y temporadas anteriores) para comparar y exportar.

Apunta al mismo proyecto de Firebase que las landings individuales (`cainfara`),
namespaceado por slug: `players/{slug}/matches/{last|next}`.

## Stack

Vite + React 18 · Chakra UI · Framer Motion · react-router-dom · Firebase SDK
Gestor de paquetes: **pnpm** (no npm — no hay `package-lock.json` a propósito).


