# Mayor o menor: el margen para contestar mayor — 08/12/2026

> **Conclusión de los tres informes (26/12/2026):**
> [`key-mode-conclusion-2026-12-26.md`](key-mode-conclusion-2026-12-26.md).

**Qué es esto:** la medición de la opción B de
[`key-accuracy-2026-12-07.md`](key-accuracy-2026-12-07.md#el-error-que-queda-mayor-o-menor-0812):
contestar mayor sólo si su correlación le gana a la del mejor menor por un
margen. El código está hecho y probado; **el default no cambia** (margen 0).

**La respuesta corta:** el margen no aprende nada sobre el modo. El que mejor
anda en la mitad de ajuste (0,23) termina diciendo menor en el 98 % de los
temas. Fuera de la muestra da 48 % de coincidencia exacta con Traktor, contra
50 % de la regla trivial «tónica detectada, siempre menor» (p ≈ 0,70: no se
distinguen). Los temas que Traktor llama mayores, que antes salían bien en 44
de 71, quedan en 4. Medido con una vara que no premia apostar al modo común
(el promedio del acierto en mayores y en menores), el margen empeora: 46 % →
32 % fuera de la muestra. Elegido con esa vara, el mejor margen es 0,005, es
decir, ninguno.

## Cómo se midió

```bash
node scripts/key-accuracy.mjs --nml ~/Desktop/collection.backup.nml --json filas.json --chroma
node scripts/key-mode-margin.mjs filas.json
```

- **Una corrida nueva de la colección.** El JSON del 07/12 guardaba la
  tonalidad final de cada variante, no las correlaciones, y el margen necesita
  las correlaciones. `--chroma` agrega a cada fila el croma de cada ventana
  (tres por tema) para los cinco métodos: con eso, cualquier margen o juego de
  perfiles se mide sin volver a decodificar audio. 1.147 archivos, 0 fallos,
  4.558 s, sólo lectura sobre el audio y las etiquetas. Con margen 0 reproduce
  exactamente el 07/12: 253 de 715.
- **Los mismos 715 temas de música** del 07/12 (sin Factory Sounds ni
  acapellas), contra el `MUSICAL_KEY` de Traktor.
- **Dos mitades.** Un hash del nombre de archivo parte los 715 en 358 de
  **ajuste** y 357 de **prueba**. El margen se elige en la de ajuste (el que
  más coincidencias exactas da entre 0 y 0,3, de a 0,005; el más chico si
  empatan) y se mide en la de prueba, que no participó. Las dos tienen la
  misma proporción de menores (80 %).
- **El código del producto.** El script vota con `detectKeyByVote`, la misma
  función que usa `analyze-track.ts`, con el margen como parámetro.

## La tasa base y la línea trivial

- **Traktor dice menor en 572 de 715 (80 %).** Por carpeta va de 61 %
  (`2026 - ENJOY THE TRIP`) a 100 % (`_afterlife`).
- **«Tónica detectada, siempre menor»:** tomar la tónica de `wide + temperley`
  y contestar siempre su menor. No sabe nada del modo y da 49 % sobre los 715.
  Cualquier regla que no le gane a esta está apostando a la tasa base.

## Antes y después

«Antes» es el default actual (margen 0). «Después», el margen elegido en la
mitad de ajuste, 0,23. «Balanceado» es el promedio de «mayores bien» y
«menores bien»: no sube apostando al modo común (siempre menor da la mitad de
su tasa de menores).

### Fuera de la muestra: los 357 que no eligieron el margen

| Regla | Exacta | Tónica (exacta + paralela) | Relativa | Quinta | Paralela | Otra | Mayores de Traktor bien | Menores de Traktor bien | Balanceado | Dice menor |
|---|---|---|---|---|---|---|---|---|---|---|
| Antes (margen 0) | **132 (37 %)** | 227 (64 %) | 20 | 48 | 95 | 62 | 44/71 | 88/286 | 46 % | 47 % |
| Después (margen 0,23) | **173 (48 %)** | 196 (55 %) | 7 | 80 | 23 | 74 | 4/71 | 169/286 | 32 % | 98 % |
| Tónica detectada, siempre menor | **177 (50 %)** | 227 (64 %) | 2 | 52 | 50 | 76 | 0/71 | 177/286 | 31 % | 100 % |
| Opción A: modo por mayoría de las 10 variantes | **138 (39 %)** | 227 (64 %) | 10 | 49 | 89 | 71 | 23/71 | 115/286 | 36 % | 68 % |

Margen contra antes: +85 / −44, p ≈ 0,0004. Margen contra siempre menor:
+29 / −33, p ≈ 0,70.

### Dentro de la muestra: los 358 que eligieron el margen

| Regla | Exacta | Tónica | Relativa | Quinta | Paralela | Otra | Mayores bien | Menores bien | Balanceado | Dice menor |
|---|---|---|---|---|---|---|---|---|---|---|
| Antes (margen 0) | **121 (34 %)** | 208 (58 %) | 5 | 40 | 87 | 105 | 26/72 | 95/286 | 35 % | 53 % |
| Después (margen 0,23) | **158 (44 %)** | 180 (50 %) | 0 | 79 | 22 | 99 | 2/72 | 156/286 | 29 % | 99 % |
| Tónica detectada, siempre menor | **175 (49 %)** | 208 (58 %) | 2 | 55 | 33 | 93 | 0/72 | 175/286 | 31 % | 100 % |
| Opción A | **141 (39 %)** | 208 (58 %) | 5 | 44 | 67 | 101 | 14/72 | 127/286 | 32 % | 75 % |

Margen contra antes: +65 / −28, p ≈ 0,0002. Contra siempre menor: +20 / −37,
p ≈ 0,03: en la mitad que lo eligió, el margen es **peor** que la regla
trivial.

### Los 715

| Regla | Exacta | Tónica | Relativa | Quinta | Paralela | Otra | Mayores bien | Menores bien | Balanceado | Dice menor |
|---|---|---|---|---|---|---|---|---|---|---|
| Antes (margen 0) | **253 (35 %)** | 435 (61 %) | 25 | 88 | 182 | 167 | 70/143 | 183/572 | 40 % | 50 % |
| Después (margen 0,23) | **331 (46 %)** | 376 (53 %) | 7 | 159 | 45 | 173 | 6/143 | 325/572 | 31 % | 98 % |
| Tónica detectada, siempre menor | **352 (49 %)** | 435 (61 %) | 4 | 107 | 83 | 169 | 0/143 | 352/572 | 31 % | 100 % |
| Opción A | **279 (39 %)** | 435 (61 %) | 15 | 93 | 156 | 172 | 37/143 | 242/572 | 34 % | 72 % |

**El margen además pierde tónicas:** 61 % → 53 %. Cuando el mejor menor es
de otra tónica (casi siempre la quinta o la relativa), contestar menor cambia
la tónica, y una parte de esos cambios rompe una tónica que estaba bien. Por
eso las «quintas» suben de 88 a 159. «Siempre menor» no tiene ese problema
porque conserva la tónica detectada, y por eso le gana al margen.

## La curva

Coincidencias exactas por margen en cada mitad; entre paréntesis, los
mayores de Traktor que salen bien.

| Margen | Ajuste (358) | Prueba (357) |
|---|---|---|
| 0 | 121 (26) | 132 (44) |
| 0,02 | 126 (23) | 147 (41) |
| 0,04 | 136 (21) | 154 (38) |
| 0,06 | 139 (18) | 155 (30) |
| 0,08 | 143 (16) | 159 (25) |
| 0,10 | 148 (13) | 164 (20) |
| 0,12 | 153 (9) | 168 (17) |
| 0,14 | 156 (8) | 168 (12) |
| 0,16 | 153 (4) | 174 (11) |
| 0,20 | 155 (2) | 172 (7) |
| **0,23** (elegido) | 158 (2) | 173 (4) |
| 0,26 | 157 (1) | 170 (1) |
| 0,30 | 156 (0) | 171 (0) |

Cada punto de coincidencia que se gana se paga con mayores: la curva sube
mientras los mayores bajan, en las dos mitades. En la mitad de prueba sola, el
mejor margen sería 0,17 (175): las dos mitades no coinciden ni en eso.

## Cuánta información de modo hay

El margen es un umbral sobre un número: cuánto mejor encaja el mejor mayor
que el mejor menor, por ventana. Como detector de «Traktor dice mayor», ese
número tiene un **AUC de 0,63** sobre los 715, y es inestable: 0,53 en la
mitad de ajuste y 0,73 en la de prueba (0,5 es no saber nada). Un umbral sólo
puede moverse sobre esa curva, cambiando mayores por menores. Con tan poca
señal, el punto que maximiza la coincidencia en una biblioteca 80 % menor es
«casi todo menor», y es lo que se encontró.

Elegido para maximizar el acierto balanceado en la mitad de ajuste, el margen
óptimo es **0,005**: prácticamente ninguno. Entre 0 y 0,04 el balanceado no se
mueve (≈ 34–35 % en ajuste, 46–47 % en prueba); más allá, baja.

## Por carpeta

Sobre los 715 (las carpetas de menos de 15 temas no tienen fila, pero cuentan
en los totales). Exacta antes, después (0,23) y con siempre menor; la última
columna son los mayores de Traktor que salen bien.

| Carpeta | Temas | Traktor menor | Antes | Después | Siempre menor | Mayores bien, antes → después |
|---|---|---|---|---|---|---|
| `_hard_techno` | 217 | 74 % | 38 % | 40 % | 40 % | 28 → 2 de 56 |
| `_techno` | 99 | 85 % | 37 % | 53 % | 62 % | 10 → 0 de 15 |
| `2024 - ENJOY DE TRIP SETS` | 81 | 86 % | 40 % | 52 % | 60 % | 6 → 0 de 11 |
| `2025 - ENJOY THE TRIP` | 77 | 70 % | 22 % | 35 % | 34 % | 6 → 1 de 23 |
| `_progre` | 74 | 96 % | 28 % | 59 % | 66 % | 3 → 1 de 3 |
| `_tech` | 47 | 74 % | 26 % | 30 % | 34 % | 5 → 0 de 12 |
| `2026 - ENJOY THE TRIP` | 41 | 61 % | 46 % | 41 % | 39 % | 9 → 1 de 16 |
| `_afterlife` | 36 | 100 % | 25 % | 69 % | 78 % | 0 → 0 de 0 |
| `_disco` | 27 | 78 % | 44 % | 44 % | 37 % | 2 → 0 de 6 |

Donde la carpeta es casi toda menor (`_progre`, `_afterlife`), el margen
«mejora» mucho y siempre menor mejora más. Donde hay más mayores
(`2026 - ENJOY THE TRIP`, 39 % mayores), el margen empeora. En
`_hard_techno`, la carpeta más grande, el total casi no se mueve (38 % → 40 %):
pierde 26 de los 28 mayores que tenía bien y gana una cantidad parecida de
menores.

## Decisión: el default no cambia

El pedido decía que si el margen salía casi igual a «siempre menor», no se
cambiaba el default. Sale igual o peor, dentro y fuera de la muestra, así que
queda en 0:

- **El parámetro existe**, en un solo lugar: `majorMargin` en
  `DEFAULT_KEY_VARIANT` (`lib/audio/analysis-types.ts`). Lo leen el producto
  (`analyze-track.ts`, por el default de `detectKeyByVote`) y
  `scripts/key-accuracy.mjs`, que lo imprime y lo aplica a todas las filas.
  En 0 el detector es exactamente el de antes: un test lo comprueba contra las
  24 correlaciones calculadas aparte.
- **Para prenderlo** alcanza con cambiar ese número. Con 0,23 la coincidencia
  con Traktor en esta biblioteca sube a ~46–48 %, pero el producto pasaría a
  decir menor en casi todos los temas, y un DJ que pincha disco o house lo
  notaría al primer tema en mayor. Hoy no hay número que lo justifique.
- **La prueba a oído no cambia** (sesión TONO del banco, fila 39): con el
  default en 0, los cinco temas siguen en desacuerdo con Traktor. Si el margen
  se prendiera en 0,23, el 1 (Friend Of Mine) y el 2 (Enjoy The Silence)
  pasarían a coincidir con Traktor, y habría que elegir otros dos.

## Lo que sí dice esto, y qué sigue

- **El problema no está en el umbral, está en la señal.** Con el croma que hay
  y los perfiles de Temperley, la diferencia entre mayor y menor casi no
  separa los modos de Traktor (AUC 0,63, inestable). Ningún umbral sobre ese
  número puede hacer más que cambiar mayores por menores.
- **La opción A tampoco**: 39 % de coincidencia, pero baja el balanceado (46 %
  → 36 % fuera de la muestra) y los mayores de 44 a 23 de 71. Es otra forma de
  correrse a menor.
- **Lo que sigue, si se ataca: la opción C** (perfiles derivados de música
  electrónica). Es la única de las cinco que cambia las correlaciones en sí
  en lugar de ponerles un umbral, y ahora se mide sin volver a correr la
  colección: el JSON con `--chroma` ya tiene el croma de cada ventana. Costo:
  ~½ día, con los valores verificados en la publicación (no en código AGPL).
  Habría que juzgarla con la misma vara: el balanceado y el AUC, no sólo la
  coincidencia.
- **Traktor sigue sin verificar a oído.** Todo esto es coincidencia con otro
  detector. Si Traktor también se inclina a menor en techno, parte de lo que
  acá aparece como «error del detector» es suyo. La prueba a oído (fila 39)
  sigue siendo lo que convierte coincidencia en acierto.

## Para repetirlo

```bash
node scripts/key-accuracy.mjs --nml RUTA.nml --json filas.json --chroma
node scripts/key-mode-margin.mjs filas.json
```

- La corrida tarda lo mismo que sin `--chroma` (~4 s por archivo); el JSON
  pesa unos 7 MB para 1.147 archivos. Lleva rutas de la biblioteca:
  guardalo fuera del repo.
- `EAR_TEST="nombre 1|nombre 2"` agrega al final la tabla de los temas de la
  prueba a oído, antes y después.
- Las mitades salen de un hash del nombre del archivo
  (`halfOf` en `lib/audio/key-margin-calibration.ts`): son las mismas en cada
  corrida y no dependen de los resultados.
