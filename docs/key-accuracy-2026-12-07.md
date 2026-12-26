# Precisión de la detección de tonalidad sobre música real — 07/12/2026

> **Conclusión de los tres informes (26/12/2026):**
> [`key-mode-conclusion-2026-12-26.md`](key-mode-conclusion-2026-12-26.md).

**Qué es esto:** la primera medición de la detección de tonalidad
(`lib/audio/`) sobre una biblioteca real, con el código del producto y sin
pasar por el navegador. Reemplaza, como número de referencia, al 21 % (3/14)
del 18/08, que se midió sobre 14 archivos en
[`spike-browser-audio-analysis.md`](spike-browser-audio-analysis.md).

Son dos corridas:

1. **Los 62 tracks de los sets MINITEL.** Muestra chica: sirvió para armar la
   hipótesis.
2. **La colección de Traktor que está en disco:** 1.147 archivos, de los cuales
   715 son tracks de música con tonalidad de Traktor. Es la que decide: ahí la
   ventaja de `wide + temperley` sobre el default es significativa
   (p ≈ 0,0004), y lo sigue siendo sin los tracks de la primera corrida
   (p ≈ 0,001 sobre 662).

**Decisión del 08/12/2026:** Robertino adoptó la recomendación 1. El default
pasó a `wide + temperley`, en un solo lugar (`DEFAULT_KEY_VARIANT`, en
`lib/audio/analysis-types.ts`), que leen el producto y el script. La función
sigue `planned` en [`roadmap-status.md`](roadmap-status.md) y «Soon» en
precios: 35 % de coincidencia con Traktor no alcanza para venderla. Lo que
queda es [la prueba a oído](#prueba-a-oído-lista-para-robertino) y
[el error de modo](#el-error-que-queda-mayor-o-menor-0812). El margen para
contestar mayor (opción B) se midió el 08/12 y no se adoptó:
[`key-accuracy-mode-2026-12-08.md`](key-accuracy-mode-2026-12-08.md).

Las secciones de abajo, hasta «Recomendación», son la medición del 07/12 tal
como se hizo: donde dicen «el default», hablan de `meyda + krumhansl`.

## Cómo se midió

```bash
node scripts/key-accuracy.mjs --nml "~/Desktop/MINITEL RBRTN - FULL SET OPENING.nml" --nml "~/Desktop/MINITEL RBRTN - FULL SET.nml"
node scripts/key-accuracy.mjs --nml ~/Desktop/collection.backup.nml --json filas.json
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
3. **Un solo tipo de música.** En la primera corrida, n = 62 y un solo género
   (hard techno / hard dance, como el set): un intervalo de confianza del 95 %
   sobre 20/62 va del 22 % al 45 %, y diferencias de 3 o 4 tracks son ruido. La
   colección suma volumen (715 tracks), pero sigue siendo electrónica de pista
   de un solo DJ: hard techno, techno, progressive, tech house, Afterlife, y 80 %
   en tonalidad menor según Traktor. Ningún número de acá vale para pop, rock o
   jazz.
4. **Una etiqueta no se pudo leer.** Un archivo trae la clave de Mixed In Key
   codificada en base64 (`{"key":"6A","source":"mixedinkey",…}`). El lector no la
   interpreta y ese archivo cuenta como «sin etiqueta» en la segunda tabla.
   Decodificada dice 6A, lo mismo que Traktor (11m = Gm = 6A).
5. **Sin etiqueta:** ninguno contra Traktor (los 62 tienen `MUSICAL_KEY`) y 28
   contra la etiqueta del archivo.
6. **La colección no se midió entera.** El NML (`collection.backup.nml`, del
   08/09) lista 4.334 entradas. 1.870 apuntan a archivos que hoy no están en
   disco (otro volumen o borrados) y no se analizaron. Se midieron los 1.147
   que sí están.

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

Con estos 62, la regla quedó escrita antes de la segunda corrida: volver a
medir sobre una muestra más grande, y adoptar `wide + temperley` solo si la
ventaja se sostiene con p < 0,05.

## Resultado — la colección de Traktor en disco (1.147 archivos)

Corrida del 07/12, 4.429 s (3,9 s por archivo), 0 fallos.

**Qué hay en los 1.147:**

- 790 tienen `MUSICAL_KEY` en el NML. Los otros 357 cuentan como «sin
  etiqueta».
- De los 790, 32 son **Factory Sounds** de Traktor (loops y muestras que
  instala el programa) y 43 son **acapellas** (`MUSICA/Acapellas`). Ninguno de
  los dos es un track para mezclar, así que van aparte.
- Quedan **715 tracks de música**: la tabla de abajo.
- 54 de esos 715 también estaban en la corrida de los 62. Sin ellos quedan 662
  tracks que la hipótesis no vio. Esos 662 son la prueba fuera de muestra.
- **La etiqueta del archivo vuelve a ser Traktor.** Coincide en 609 de los 618
  archivos con las dos. La tabla contra la etiqueta ordena las variantes igual
  y no se repite acá; está en la salida del script.

### Contra la tonalidad de Traktor, 715 tracks de música

«Contra el default» compara track por track con `meyda + krumhansl`: cuántos
acierta la variante que el default falla (+), cuántos falla que el default
acierta (−), y la p de la prueba de signos exacta a dos colas.

| Variante | Exacta (IC 95 %) | Relativa | Quinta | Paralela | Otra | Tónica (exacta + paralela) | Contra el default |
|---|---|---|---|---|---|---|---|
| wide + temperley | **253 (35 %, 32–39)** | 25 | 88 | 182 | 167 | 61 % | +160 / −102, p = 0,0004 |
| wide + krumhansl | **233 (33 %, 29–36)** | 12 | 79 | 203 | 188 | 61 % | +142 / −104, p = 0,018 |
| meyda + temperley | **218 (30 %, 27–34)** | 28 | 126 | 68 | 275 | 40 % | +97 / −74, p = 0,09 |
| **meyda + krumhansl** (por defecto) | **195 (27 %, 24–31)** | 18 | 84 | 122 | 296 | 44 % | — |
| banded + krumhansl | **181 (25 %, 22–29)** | 30 | 89 | 89 | 326 | 38 % | +86 / −100, p = 0,34 |
| hpss + krumhansl | **179 (25 %, 22–28)** | 16 | 108 | 110 | 302 | 40 % | +78 / −94, p = 0,25 |
| banded-tuned + temperley | **176 (25 %, 22–28)** | 43 | 92 | 95 | 309 | 38 % | +98 / −117, p = 0,22 |
| hpss + temperley | **172 (24 %, 21–27)** | 39 | 114 | 95 | 295 | 37 % | +87 / −110, p = 0,12 |
| banded-tuned + krumhansl | **157 (22 %, 19–25)** | 31 | 107 | 98 | 322 | 36 % | +96 / −134, p = 0,015 |
| banded + temperley | **133 (19 %, 16–22)** | 46 | 96 | 86 | 354 | 31 % | +58 / −120, p < 0,0001 |

**Fuera de muestra (662 tracks, sin los 62 de la primera corrida):**

- `wide + temperley` da 35 % contra 27 % del default: +147 / −95, p ≈ 0,001.
- `wide + krumhansl` da 33 %: +131 / −94, p ≈ 0,016.
- `meyda + temperley` da 30 %: p ≈ 0,11, no alcanza.

**Con los 790 etiquetados (Factory Sounds y acapellas incluidos):** el orden
es el mismo, 34 % contra 27 %, p ≈ 0,0007. En las acapellas y los Factory
Sounds no gana ninguna variante con margen (n = 43 y 32).

### Lo que dice la colección

- **La regla se cumple.** `wide + temperley` le gana al default con p < 0,05 en
  la muestra grande, y también en los 662 tracks que la hipótesis no vio. Es la
  mejor en las tres mediciones: los 62, los 715 y la etiqueta.
- **Lo que decide es la chroma `wide`, no el perfil.**
  - Las dos `wide` le ganan al default.
  - Entre ellas, temperley acierta 116 que krumhansl falla, y falla 94 que
    krumhansl acierta: p ≈ 0,15 sobre los 790, no demostrado.
  - `wide + temperley` contra `meyda + temperley`: p ≈ 0,13.
- **El modo sigue siendo el error grande.**
  - Con `wide`, el 61 % de los tracks tiene la tónica de Traktor, contra el 44 %
    del default. Pero 182 de los errores de `wide + temperley` son paralelos.
  - Traktor dice menor en el 80 % de los tracks. `wide + temperley` contesta
    menor en la mitad.
  - El caso más claro: contesta 9B (sol mayor) en 110 de los 790. Traktor dice
    9B en 18 de esos, y 6A (sol menor, la paralela) en 54.
- **Cota, no propuesta:** si a la respuesta de `wide` se le forzara siempre el
  modo menor, la coincidencia exacta subiría al 49–51 %. No es una regla para
  producción: funciona porque esta biblioteca es 80 % menor, y en otra
  biblioteca rompería los mayores. Lo que sí muestra es dónde está el margen.
- **Lo que no conviene:**
  - `banded + temperley` es la peor, y peor que el default con p < 0,0001.
  - `banded-tuned + krumhansl` es peor que el default (p ≈ 0,015) y contesta 1A
    en 241 de los 1.147 archivos: dejó de discriminar.
  - `hpss` no mejora en ninguna combinación.

## Recomendación (decide Robertino)

1. **Cambiar la chroma por defecto a `wide`, con el perfil `temperley`.**
   - Cumple la regla fijada antes de la segunda corrida: 35 % contra 27 % sobre
     715 tracks (p ≈ 0,0004), y fuera de muestra sobre 662 (p ≈ 0,001).
   - El perfil `temperley` es el mejor en las tres mediciones, pero su ventaja
     sobre `wide + krumhansl` no está demostrada (p ≈ 0,15). Si se prefiere
     tocar una sola cosa, `wide + krumhansl` también le gana al default
     (p ≈ 0,018).
   - El 07/12 no se cambió. **Adoptada el 08/12:** `DEFAULT_KEY_VARIANT` es
     `wide + temperley`.
2. **Lo siguiente que más promete es el modo.** Con `wide`, 6 de cada 10 tracks
   ya tienen la tónica de Traktor, y la mayor parte de lo que falta son errores
   paralelos.
   - La cota del 49–51 % (forzar menor) dice cuánto hay en juego en esta
     biblioteca, no cómo resolverlo.
   - La hipótesis a probar con este mismo script es una decisión de modo más
     conservadora: por ejemplo, contestar mayor solo cuando su correlación le
     gane a la menor por un margen. No está hecha ni medida.
3. **Retirar de la grilla del harness** `banded-tuned` y `banded + temperley`:
   son peores que el default, y `banded-tuned + krumhansl` colapsa en una sola
   clave. `hpss` tampoco aporta.
4. **Sigue pendiente la verificación a oído** que pedía el documento del spike:
   5 tracks donde Traktor y `wide + temperley` difieren, nombrados por un DJ. Es
   lo único que convierte «coincidencia con Traktor» en «precisión».

`key_detection` sigue `planned`. Aun con la mejor variante, coincide con
Traktor en un 35 %: alcanza para elegir el default, no para publicar la
función.

## El error que queda: mayor o menor (08/12)

Calculado con las filas ya guardadas de la corrida del 07/12 (los 715 tracks
de música), sin volver a analizar audio. Todo es análisis: nada de esto está
implementado.

### Cuántos temas afecta

| Sobre 715 tracks | Cantidad |
|---|---|
| Modo distinto del de Traktor, con cualquier tónica | **318 (44 %)** |
| Misma tónica, otro modo (error «paralela») | 182 (25 %) |
| … de esos, el detector dice mayor y Traktor menor | 169 |
| … de esos, el detector dice menor y Traktor mayor | 13 |
| Relativa (misma armadura, otro modo) | 25 |
| «Otra» con cambio de modo | 111 |
| Traktor dice menor | 572 (80 %) |
| `wide + temperley` dice menor | 356 (50 %) |

El error tiene dirección: el detector **se inclina a mayor**. De cada 13
errores paralelos, 12 son «dice mayor donde Traktor dice menor». El caso más
repetido es sol menor (6A) leído como sol mayor (9B).

La cota del 07/12 sigue en pie: forzar siempre el modo menor llevaría la
coincidencia exacta al 49 %. Pero rompe los 70 mayores que hoy salen bien,
así que no es una opción para producción.

### Qué opciones hay, y cuánto cuestan

Las cifras de A salen de estos mismos datos y se eligieron mirándolos: son
optimistas por construcción. Ninguna se validó en otra biblioteca.

| Opción | Qué hace | Lo que se sabe | Costo estimado |
|---|---|---|---|
| **A. Modo por mayoría de variantes** | Tónica de `wide + temperley`; el modo lo decide la mayoría de las 10 variantes, que el worker ya calcula (cero cómputo extra). | En estos datos: 39 % (+88/−62, p ≈ 0,04 sobre 715; 40 %, p ≈ 0,008 fuera de muestra). Pero los mayores bien detectados bajan de 70 a 37: gana corriéndose a menor, como esta biblioteca. | ~½ día de código y tests, más una corrida de la colección (~75 min). |
| **B. Margen para contestar mayor** | Contestar mayor solo si su correlación le gana a la menor por un margen δ. | Sin medir. El techo está entre 35 % y 49 %, y δ fija cuántos mayores se pierden, que es lo que A no controla. Hoy el JSON guarda la clave y no las dos correlaciones: hay que exponerlas y volver a correr. | ~1 día: exponer correlaciones, una corrida (~75 min), calibrar δ en la mitad de los tracks y validar en la otra mitad. |
| **C. Perfiles de electrónica** | Un tercer set de perfiles, derivado de música electrónica (la literatura tiene propuestas; por ejemplo Faraldo et al., 2016). El harness ya compara sets de perfiles. | Sin medir. | ~½ día más una corrida. Los valores se toman de la publicación, verificados en la fuente: el código que los implementa en Essentia es AGPL y el repo no admite AGPL ni GPL. |
| **D. Sesgo por género** | Si la etiqueta de género del archivo dice techno, house, etc., inclinar a menor. | Sin medir. No se contó cuántos archivos traen género, ni qué tan bueno es. Mete una opinión de género en el producto. | ~½ día de código; el costo real es la cobertura de la etiqueta, que no se conoce. |
| **E. No decir el modo cuando es dudoso** | Mostrar la tónica y marcar el modo como incierto. | No sube la precisión: baja lo que se afirma. Y la mezcla armónica (Camelot) necesita el modo, así que deja esos temas fuera de la ordenación armónica. | Bajo en código; toca la interfaz y el modelo de la ordenación, que esta tarea no toca. |

**Orden sugerido, si se ataca:** primero B, la única que deja elegir cuántos
mayores se sacrifican con un número a la vista. A sirve como línea de base
barata para comparar. C puede ir en la misma corrida que B. D y E, después.

**B se midió el 08/12** ([`key-accuracy-mode-2026-12-08.md`](key-accuracy-mode-2026-12-08.md)):
el margen elegido en una mitad de los temas sale, en la otra, igual que
«tónica detectada, siempre menor» (48 % contra 50 %, p ≈ 0,70) y deja 4 de 71
mayores bien. El default no cambió: el margen quedó en el código, en 0. El
problema es la señal (AUC 0,63 para separar modos), no el umbral; lo que
sigue, si se ataca, es C.

## Prueba a oído (lista para Robertino)

Cinco temas de la colección donde Traktor y `wide + temperley` no coinciden.
Hay uno por cada tipo de diferencia, de cinco carpetas distintas. Lo que se
decide de oído es quién tiene razón: Traktor, el detector o ninguno. Es lo
único que convierte «coincide con Traktor» en «acierta». La misma lista está
en el banco de pruebas, sesión **TONO**.

| # | Artista — título | Carpeta | Traktor | `wide + temperley` | Tipo de diferencia |
|---|---|---|---|---|---|
| 1 | Agents Of Time, Ross Quinn — Friend Of Mine (Extended Mix) | `_afterlife` | sol menor (Gm) · **6A** | sol mayor (G) · **9B** | Paralela, el detector dice mayor: el error más común (169 casos) |
| 2 | Depeche Mode — Enjoy the Silence | `_techno` | do menor (Cm) · **5A** | mi bemol mayor (D#/E♭) · **5B** | Relativa: misma armadura, otro modo |
| 3 | Cristoph — You (Original Mix) | `_progre` | la menor (Am) · **8A** | mi menor (Em) · **9A** | Quinta: vecinas en la rueda |
| 4 | Amelie Lens — Underneath The Strobelights (Original Mix) | `_hard_techno` | si bemol mayor (B♭) · **6B** | fa menor (Fm) · **4A** | Otra, con cambio de modo |
| 5 | Black Eyed Peas - BEAUZ — My Humps (BEAUZ Hard Techno Remix) | `2025 - ENJOY THE TRIP` | mi mayor (E) · **12B** | mi menor (Em) · **9A** | Paralela al revés: el detector dice menor (13 casos) |

Artista y título son los del NML de Traktor. La carpeta es la de primer nivel
dentro de `MUSICA/`.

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
- Tarda entre 4 y 6 s por archivo en esta Mac: 62 tracks en 349 s, 1.147
  archivos en 4.429 s.
