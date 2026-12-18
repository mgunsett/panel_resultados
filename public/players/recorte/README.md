# Recortes de las fotos de jugadores

La misma foto de `public/players/` sin fondo (WebP con transparencia), con el
mismo nombre de archivo. La usa "Crear mi historia" para los efectos de
profundidad (el año entrelazado, el jugador delante del título y saliéndose de
la carta). Si un jugador no tiene recorte, su historia sale igual pero plana.

Para un jugador nuevo, generalo con [rembg](https://github.com/danielgatis/rembg)
(modelo `isnet-general-use`, el mismo que recorta en el navegador las fotos que suben los jugadores), por ejemplo:

```
rembg i -m isnet-general-use public/players/nuevo.webp public/players/recorte/nuevo.webp
```

Las fotos que sube el jugador se recortan solas en su navegador (src/lib/cutout.js).
