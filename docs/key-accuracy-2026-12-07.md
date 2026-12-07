# Precisión de la detección de tonalidad sobre música real — 07/12/2026

**Qué es esto:** la primera medición de la detección de tonalidad
(`lib/audio/`) sobre una biblioteca real, con el código del producto y sin
pasar por el navegador. Reemplaza, como número de referencia, al 21 % (3/14)
del 18/08, que se midió sobre 14 archivos en
[`spike-browser-audio-analysis.md`](spike-browser-audio-analysis.md).

**Qué no cambió:** nada del producto. La variante por defecto sigue siendo
`meyda` y el perfil `krumhansl`. La función sigue `planned` en
[`roadmap-status.md`](roadmap-status.md). La sección «Recomendación» propone;
decide Robertino.

## Cómo se midió

```bash
node scripts/key-accuracy.mjs --nml "~/Desktop/MINITEL RBRTN - FULL SET OPENING.nml" --nml "~/Desktop/MINITEL RBRTN - FULL SET.nml"
```

- **El mismo código que el producto.** El script carga el worker
  (`lib/audio/analyze-features.worker.ts`) tal cual y saca las tonalidades con
  `detectKeysByVariant` (`lib/audio/key-detection.ts`). Es la misma función que
  llama `analyze-track.ts`: se extrajo en este cambio justamente para que las dos
  rutas corran las mismas líneas. Las 10 combinaciones (5 chromas × 2 perfiles)
  salen de una sola pasada por archivo.
- **Lo único distinto es el decodificador.** El navegador usa
  `decodeAudioData`. El script usa `afconvert` de macOS, que escribe un WAV
  float temporal a 48 kHz y lo borra al leerlo. 48 kHz es la frecuencia de la
  salida por defecto de esta Mac, que es a la que decodifica un `AudioContext`
  acá. El remuestreador de CoreAudio no es el de Chrome, así que puede haber
  diferencias de último bit en la chroma. No es una diferencia de método.
- **Solo lectura.** Los audios y sus etiquetas se abren para leer. Nada se movió,
  se modificó ni se copió al repo. Un test comprueba que el archivo medido queda
  byte por byte igual.
- **Duplicados.** Los dos sets listan 96 entradas, que son 62 tracks: 34 son
  copias del mismo archivo en otra carpeta. Se cuentan una vez (mismo nombre y
  tamaño), o un track repetido pesaría doble.
- **Errores clasificados** (`lib/audio/key-accuracy.ts`):
  - **relativa:** misma armadura, otro modo (Am ↔ C).
  - **quinta:** un paso en la rueda, mismo anillo (Am ↔ Em/Dm).
  - **paralela:** misma tónica, otro modo (Am ↔ A).
  - **otra:** el resto. Una quinta con cambio de modo (Am ↔ G) cuenta como
    «otra», para no inflar la categoría.

## Los límites, antes que los números

1. **La referencia no es la verdad.** Es otro detector: el análisis de Traktor
   (`MUSICAL_KEY` del NML), con su propio error, que nadie verificó a oído en
   esta biblioteca. Coincidir con Traktor no es acertar.
2. **Las dos referencias son una sola.** De los 34 archivos con etiqueta de
   tonalidad legible, las 34 coinciden exactamente con Traktor y están en Open
   Key («8m», «11d»), la notación de Traktor. Lo razonable es que Traktor haya
   escrito esas etiquetas. La segunda tabla no es una segunda opinión: es la
   misma, sobre menos archivos.
3. **n = 62, un solo género** (hard techno / hard dance, como el set). Un
   intervalo de confianza del 95 % sobre 20/62 va del 22 % al 45 %. Diferencias
   de 3 o 4 tracks entre variantes son ruido.
4. **Una etiqueta no se pudo leer.** Un archivo trae la clave de Mixed In Key
   codificada en base64 (`{"key":"6A","source":"mixedinkey",…}`). El lector no la
   interpreta y ese archivo cuenta como «sin etiqueta» en la segunda tabla.
   Decodificada dice 6A, lo mismo que Traktor (11m = Gm = 6A).
5. **Sin etiqueta:** ninguno contra Traktor (los 62 tienen `MUSICAL_KEY`) y 28
   contra la etiqueta del archivo.

## Resultado — 62 tracks de los sets MINITEL

### Contra la tonalidad de Traktor (NML `MUSICAL_KEY`), 62 de 62 con referencia

| Variante | Exacta | Relativa | Quinta | Paralela | Otra | Sin respuesta | Sin etiqueta | Claves distintas (la más repetida) |
|---|---|---|---|---|---|---|---|---|
| wide + temperley | **27/62 (44 %)** | 1 (2 %) | 6 (10 %) | 13 (21 %) | 15 (24 %) | 0 | 0 | 17 (1A ×14) |
| meyda + temperley | **23/62 (37 %)** | 3 (5 %) | 6 (10 %) | 5 (8 %) | 25 (40 %) | 0 | 0 | 21 (11A ×13) |
| wide + krumhansl | **21/62 (34 %)** | 1 (2 %) | 8 (13 %) | 19 (31 %) | 13 (21 %) | 0 | 0 | 18 (1A ×14) |
| **meyda + krumhansl** (por defecto) | **20/62 (32 %)** | 1 (2 %) | 8 (13 %) | 10 (16 %) | 23 (37 %) | 0 | 0 | 23 (11A ×10) |
| banded + krumhansl | **19/62 (31 %)** | 4 (6 %) | 7 (11 %) | 11 (18 %) | 21 (34 %) | 0 | 0 | 15 (7B ×16) |
| hpss + krumhansl | **16/62 (26 %)** | 1 (2 %) | 7 (11 %) | 15 (24 %) | 23 (37 %) | 0 | 0 | 16 (7B ×16) |
| banded + temperley | **15/62 (24 %)** | 3 (5 %) | 10 (16 %) | 9 (15 %) | 25 (40 %) | 0 | 0 | 14 (2B ×12) |
| hpss + temperley | **15/62 (24 %)** | 4 (6 %) | 11 (18 %) | 12 (19 %) | 20 (32 %) | 0 | 0 | 14 (7B ×11) |
| banded-tuned + temperley | **12/62 (19 %)** | 4 (6 %) | 7 (11 %) | 10 (16 %) | 29 (47 %) | 0 | 0 | 13 (7B ×12) |
| banded-tuned + krumhansl | **11/62 (18 %)** | 3 (5 %) | 5 (8 %) | 12 (19 %) | 31 (50 %) | 0 | 0 | 12 (1A ×23) |

La referencia usa 20 claves distintas. La más repetida es 1A, en 9 de 62. El
68 % (42/62) son menores.

### Contra la etiqueta del propio archivo, 34 con referencia legible

| Variante | Exacta | Relativa | Quinta | Paralela | Otra | Sin etiqueta |
|---|---|---|---|---|---|---|
| wide + temperley | **17/34 (50 %)** | 0 | 1 | 6 | 10 | 28 |
| banded + krumhansl | **11/34 (32 %)** | 2 | 3 | 8 | 10 | 28 |
| meyda + temperley | **11/34 (32 %)** | 3 | 4 | 5 | 11 | 28 |
| banded + temperley | **9/34 (26 %)** | 2 | 4 | 6 | 13 | 28 |
| hpss + krumhansl | **9/34 (26 %)** | 1 | 3 | 9 | 12 | 28 |
| **meyda + krumhansl** (por defecto) | **9/34 (26 %)** | 1 | 3 | 8 | 13 | 28 |
| wide + krumhansl | **8/34 (24 %)** | 1 | 4 | 11 | 10 | 28 |
| hpss + temperley | **7/34 (21 %)** | 3 | 6 | 7 | 11 | 28 |
| banded-tuned + temperley | **6/34 (18 %)** | 3 | 4 | 5 | 16 | 28 |
| banded-tuned + krumhansl | **5/34 (15 %)** | 3 | 2 | 8 | 16 | 28 |

### Lo que dicen los números, con su margen

- **`wide + temperley` es la única variante que encabeza las dos tablas:**
  44 % (IC 95 %: 32–56 %) contra 32 % (22–45 %) del default.
  - Comparadas track por track, acierta 17 que el default falla, y falla 10 que
    el default acierta.
  - Con 27 casos discordantes, eso tiene p ≈ 0,25 (prueba de signos exacta, dos
    colas). **No es una diferencia demostrada.**
- **El fallo dominante de `wide` es el modo, no la tónica.**
  - Acertando la tónica sin importar el modo (exacta + paralela), las dos
    `wide` llegan a 40/62 (65 %) y el default a 30/62 (48 %).
  - `wide + krumhansl` tiene 19 errores paralelos. `wide + temperley` contesta
    mayor en la mitad de los tracks, sobre una referencia que es dos tercios
    menor.
- **Lo que no conviene:**
  - `banded-tuned` es la peor en las dos tablas, y con krumhansl contesta 1A en
    23 de 62 tracks: dejó de discriminar.
  - `hpss` no mejora a `banded`.
  - Confirma, con 4 veces más tracks, lo que el 19/08 se vio con 14.
- **El 21 % del 18/08 no es comparable con esto.** Con el mismo default, hoy
  da 32 % contra Traktor y 26 % contra las etiquetas. Pero son otros archivos
  (14 entonces, 62 ahora) y otra referencia, así que la diferencia no se puede
  atribuir ni al código ni a la muestra.

## Recomendación (decide Robertino)

1. **No cambiar todavía la variante ni el perfil por defecto.** La mejor
   candidata es `wide + temperley`, pero su ventaja sobre el default no
   sobrevive al tamaño de la muestra (p ≈ 0,25).
2. **Si se cambia, que sea a `wide + temperley`, y con esta regla:** volver a
   correr el script sobre una muestra más grande y adoptarla si la ventaja se
   sostiene con p < 0,05.
3. **Lo siguiente que más promete es el modo.** Con `wide`, dos de cada tres
   tracks ya tienen la tónica que dice Traktor, y la mayor parte de lo que falta
   son errores paralelos. Una decisión de modo que pese el género (en techno el
   menor es casi universal) es una hipótesis concreta y barata de probar con
   este mismo script. No está hecha ni medida.
4. **Retirar `banded-tuned`** de la grilla del harness: es la peor en las dos
   referencias y la que más se concentra en una sola clave.
5. **Sigue pendiente la verificación a oído** que pedía el documento del spike:
   5 tracks donde Traktor y `wide + temperley` difieren, nombrados por un DJ. Es
   lo único que convierte «coincidencia con Traktor» en «precisión».

`key_detection` sigue `planned`. Con 32–44 % de coincidencia exacta con
Traktor, ningún número de esta medición justifica cambiarlo.

## Para repetirlo

```bash
node scripts/key-accuracy.mjs --nml RUTA.nml [--nml OTRA.nml] [--json filas.json]
node scripts/key-accuracy.mjs CARPETA_CON_AUDIO
```

- Hace falta macOS por `afconvert`, y Node 22.18 o posterior.
- Sin NML, la referencia es solo la etiqueta del archivo.
- `--json` guarda la respuesta de cada variante por archivo, para volver a
  clasificar sin decodificar de nuevo. Guardalo fuera del repo: lleva rutas de
  la biblioteca.
- Tarda unos 5,6 s por track en esta Mac (62 tracks, 349 s).
