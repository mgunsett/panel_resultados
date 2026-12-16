import { extendTheme } from '@chakra-ui/react'

// ─── PALETA DEL PANEL (estilo D: oscuro, Anton + Archivo) ────────
// Se mantienen los nombres de tokens de siempre (brand.dark,
// brand.amber, brand.orange, …) para que los componentes que todavía
// usan Chakra (cajones, formularios, modales) tomen la paleta nueva
// sin tocarlos. Las páginas nuevas usan las clases de styles/d.css,
// con las mismas variables (--bg, --card, --or, …).
export const D = {
  bg: '#0f0e0d',
  card: '#171615',
  card2: '#1f1d1b',
  ink: '#f4f3ef',
  mute: '#9a948b',
  line: '#2f2c29',
  rule: '#f4f3ef',
  or: '#f28a12',
  orbg: '#2a1d0e',
  ok: '#4cc77f',
  bad: '#ff5a4e',
  warn: '#f2a54a',
  side: '#0a0908',
}

const brand = {
  brown: '#121110', // texto sobre naranja
  brownDark: D.line, // bordes / divisores
  brownLight: D.card2, // hover de superficies
  amber: D.ink, // texto destacado
  amberDark: D.mute,
  amberLight: '#f4f3ef22',
  dark: D.bg, // fondo
  dark2: D.card, // tarjetas
  gray: D.mute, // texto secundario
  bone: D.ink, // texto principal
  rec: D.bad, // errores / acciones destructivas
  orange: D.or,
  orangeDark: '#c96f08',
  orangeSoft: D.orbg,
}

const theme = extendTheme({
  colors: { brand },
  fonts: {
    heading: "Anton, Impact, sans-serif",
    body: "Archivo, system-ui, sans-serif",
    mono: "Archivo, system-ui, sans-serif",
  },
  radii: { sm: '0', base: '0', md: '0', lg: '0', xl: '0', '2xl': '0', '3xl': '0' },
  styles: {
    global: {
      'html, body': {
        bg: D.bg,
        color: D.ink,
        overflowX: 'clip',
      },
    },
  },
  components: {
    Drawer: { baseStyle: { dialog: { bg: D.card, color: D.ink, borderLeft: `1.5px solid ${D.rule}` } } },
    Modal: { baseStyle: { dialog: { bg: D.card, color: D.ink, border: `1.5px solid ${D.rule}`, borderRadius: 0 } } },
    Menu: { baseStyle: { list: { bg: D.card, borderColor: D.rule, borderRadius: 0 } } },
    Tooltip: { baseStyle: { borderRadius: 0 } },
  },
  config: {
    initialColorMode: 'dark',
    useSystemColorMode: false,
  },
})

export default theme
