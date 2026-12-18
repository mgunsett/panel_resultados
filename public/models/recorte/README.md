# Modelo para recortar la foto que sube el jugador

`isnet-fp16.part0` + `isnet-fp16.part1` son, uno detrás del otro, el modelo
ISNet "general use" (el mismo que usa rembg para los recortes de las fotos de
la ficha) pasado a float16 (mismo resultado, la mitad de peso: ~90 MB).
Va partido en dos para no pasar el límite de 50 MB por archivo de GitHub.
Lo usa src/lib/cutoutWorker.js, en el navegador del jugador: la foto no sale
de su teléfono.

Origen: https://github.com/danielgatis/rembg/releases (isnet-general-use.onnx),
modelo de https://github.com/xuebinqin/DIS (Apache-2.0). Para regenerarlo:

```
python -c "import onnx; from onnxruntime.transformers.float16 import convert_float_to_float16 as c; onnx.save(c(onnx.load('isnet-general-use.onnx'), keep_io_types=True), 'isnet-fp16.onnx')"
split -b 46000000 -d -a 1 isnet-fp16.onnx isnet-fp16.part
```
