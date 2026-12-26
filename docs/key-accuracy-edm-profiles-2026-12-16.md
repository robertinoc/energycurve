# Perfiles de electrónica para la tonalidad (opción C) — 16/12/2026

> **Conclusión de los tres informes (26/12/2026):**
> [`key-mode-conclusion-2026-12-26.md`](key-mode-conclusion-2026-12-26.md).

**Qué es esto:** la medición de la opción C de
[`key-accuracy-mode-2026-12-08.md`](key-accuracy-mode-2026-12-08.md#lo-que-sí-dice-esto-y-qué-sigue):
cambiar los perfiles de Temperley por perfiles de música electrónica, juzgada
con la vara de ese informe (el balanceado y el AUC de modo, no sólo la
coincidencia). Es **sólo medición**: el default no cambia
(`DEFAULT_KEY_VARIANT` sigue en `wide + temperley`, margen 0), `KEY_PROFILES`
no cambia y la tonalidad sigue `planned` («Soon»).

**La respuesta corta:** los perfiles publicados no se pudieron verificar en la
publicación, así que se derivó un perfil **de esta biblioteca** (la de
Robertino, contra las tonalidades de Traktor), en la mitad de afinado, y se
midió en la otra. Fuera de la muestra:

- **Encuentra mejor la tónica**: 62 % → 75 % (+68 / −20 temas, p < 0,0001), y
  se repite con las mitades al revés (58 % → 68 %).
- **El modo no mejora**: el AUC de modo va de 0,72 a 0,68 en la mitad de
  prueba, y de 0,54 a 0,72 con las mitades al revés. Se mueve más por la
  mitad que por el perfil: no hay más información de modo que antes.
- **Coincidencia exacta**: 36 % → 47 % contra el default (p ≈ 0,0008), pero
  **igual** que «tónica detectada, siempre menor» (48 %; +83 / −88, p ≈ 0,76).
- **Balanceado**: 45 % → 51 %, y conserva los mayores de Traktor (41 de 73;
  el default, 44). «Siempre menor» da 30 %.

O sea: C, así medida, no resuelve el problema por el que se propuso (el modo),
pero arregla otro (la tónica), sin apostar a menor. Es una mejora real contra
Traktor en esta biblioteca, con un perfil que salió de esta biblioteca. No
alcanza para cambiar el default sin la prueba a oído (fila 39) y sin decidir
qué hacer con el sobreajuste; ver «Qué recomiendo».

## Los perfiles publicados: no verificados

La referencia candidata era Faraldo, Gómez, Jordà y Herrera (2016), «Key
estimation in electronic dance music», ECIR 2016, pp. 335–347, y la tesis de
Faraldo (UPF, 2017). El pedido era verificar los 12 + 12 valores en la
publicación, con tabla y página. **No se pudo:**

- **ECIR 2016:** la copia abierta del repositorio de la UPF
  (`hdl.handle.net/10230/33060`) devuelve «Access Denied» a un cliente
  automático, y la de Springer pide sesión. No se leyó.
- **Tesis (Zenodo 1154586):** el PDF pesa 17 MB y la herramienta de lectura
  corta en 10 MB. No se leyó. Además está bajo **CC BY-NC 4.0**: aunque los
  números de un perfil son datos, el «no comercial» habría que mirarlo antes
  de copiar nada de ahí a un producto pago.
- **Lo que sí se leyó:** Faraldo, Jordà y Herrera (2017), «A multi-profile
  method for key estimation in EDM», AES Semantic Audio (copia del autor en
  el sitio del MTG). Ahí los perfiles (`edma`, `braw`, `bgate`, `minor2`)
  están **sólo como gráficos** (fig. 2, p. 3; fig. 4, p. 4), sin valores. Leer
  números de un gráfico no es verificarlos, así que no se usaron.

No se miró código de los autores (sus repositorios se apoyan en Essentia, que
es AGPL) ni de Essentia.

Del artículo de 2017 sí sale el **método**, descripto en prosa, y es lo que se
reprodujo con datos propios:

- **Perfil por mediana** (§3.1, p. 3): para cada modo, la mediana de los
  perfiles de croma de temas con tonalidad conocida, cada uno rotado a su
  tónica. Acá: `derived-median`; y `derived-mean`, lo mismo con la media.
- **Perfil «gate»** (§3.1, p. 3): el mismo, con los cuatro pesos más bajos de
  cada modo en cero. Acá: `derived-median-gated`. Una diferencia: en el modo
  menor ellos eligieron los grados a mano (por analogía con el mayor); acá se
  ponen en cero los cuatro más bajos, sin elegir.

Dos datos del mismo artículo que explican lo que se ve abajo. Su perfil
`edmm` contesta menor siempre (p. 5), y por eso gana en las colecciones con
más de 85 % de menores y pierde en una balanceada (tabla 1, p. 6). Y en el
techno en menor la tercera mayor aparece con tanta energía como la menor
(§3.3, p. 3–4), que es lo que muestra el perfil derivado acá.

## Cómo se midió

```bash
node scripts/key-accuracy.mjs --nml ~/Desktop/collection.backup.nml --json filas.json --chroma
EAR_TEST="Friend Of Mine|Enjoy the Silence|Cristoph - You|Underneath The Strobelights|My Humps" \
  node scripts/key-edm-profiles.mjs filas.json
```

- **Una corrida nueva de la colección**, porque el JSON con croma del 08/12 se
  borró. 1.163 archivos (el 08/12 eran 1.147: la biblioteca creció), 0
  fallos, 5.348 s con la máquina muy cargada. Sólo lectura sobre el audio y
  las etiquetas. El JSON lleva rutas de la biblioteca y quedó fuera del repo.
- **731 temas de música** con tonalidad de Traktor legible (sin Factory Sounds
  ni acapellas; el 08/12 eran 715). Traktor dice menor en 582 (80 %). El
  default reproduce lo del 08/12: 255 de 731 (35 %; antes, 253 de 715), y en
  la mitad de prueba los mismos 132.
- **Dos mitades**, las de #328 (`halfOf`, FNV-1a del nombre de archivo): 366
  de **afinado** (79 % menor) y 365 de **prueba** (80 % menor). Los perfiles
  se derivan sólo de la de afinado (76 mayores + 290 menores), y la elección
  se hace sólo ahí.
- **Qué se elige:** 25 candidatos, los cinco métodos de croma por cinco
  perfiles (Krumhansl, Temperley, `derived-mean`, `derived-median`,
  `derived-median-gated`), todos con margen 0. Gana el de mejor **balanceado**
  en la mitad de afinado (la vara del 08/12); si se eligiera por coincidencia
  exacta, saldría el mismo: **`wide + derived-mean`**.
- **Cómo se deriva** (`lib/audio/key-profile-derivation.ts`): cada ventana
  (tres por tema) se escala a máximo 1; se promedian las ventanas del tema; se
  rota a la tónica de Traktor; y se combinan los temas de cada modo, peso por
  peso. Cada tema cuenta una vez.
- **El detector es el del producto**: `detectKeyByVote`, ahora con un par de
  perfiles por valor además de un nombre (`KeyProfilePair`). Un test comprueba
  que dar los números de Temperley por valor da exactamente lo mismo que
  nombrarlo.

## El perfil derivado

Mitad de afinado, croma `wide`, escalado a máximo 1. Índice 0 = tónica.

| Perfil | 1 | ♭2 | 2 | ♭3 | 3 | 4 | ♯4 | 5 | ♭6 | 6 | ♭7 | 7 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| media, mayor (**el elegido**) | 1,00 | 0,80 | 0,82 | 0,80 | 0,90 | 0,78 | 0,81 | 0,97 | 0,81 | 0,75 | 0,78 | 0,79 |
| media, menor (**el elegido**) | 1,00 | 0,70 | 0,73 | 0,72 | 0,71 | 0,67 | 0,68 | 0,92 | 0,67 | 0,62 | 0,70 | 0,70 |
| mediana, mayor | 1,00 | 0,74 | 0,73 | 0,74 | 0,87 | 0,72 | 0,77 | 0,94 | 0,76 | 0,68 | 0,73 | 0,70 |
| mediana, menor | 1,00 | 0,62 | 0,64 | 0,63 | 0,64 | 0,58 | 0,58 | 0,85 | 0,57 | 0,54 | 0,61 | 0,61 |

Es casi plano salvo dos picos: la **tónica** y la **quinta**. Por eso
encuentra mejor la tónica. El modo, en cambio, cuelga de una sola diferencia:
en el mayor la tercera mayor (0,90) le gana a la menor (0,80); en el menor
las dos terceras empatan (0,72 y 0,71). El perfil menor no tiene una tercera
menor que lo distinga. Es lo mismo que describe el artículo de 2017.

## Fuera de la muestra: los 365 que no derivaron ni eligieron

| Regla | Exacta | Tónica | Relativa | Quinta | Paralela | Otra | Mayores de Traktor bien | Menores bien | Balanceado | AUC de modo | Dice menor | Contra el default | Contra siempre menor |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Default (`wide + temperley`, margen 0) | **132 (36 %)** | 227 (62 %) | 20 | 49 | 95 | 69 | 44/73 | 88/292 | 45 % | 0,72 | 47 % | — | +44 / −89, p ≈ 0,0001 |
| Tónica detectada, siempre menor | **177 (48 %)** | 227 (62 %) | 2 | 53 | 50 | 83 | 0/73 | 177/292 | 30 % | — | 100 % | +89 / −44, p ≈ 0,0001 | — |
| **C: `wide + derived-mean`** (elegido) | **172 (47 %)** | **275 (75 %)** | 9 | 26 | 103 | 55 | 41/73 | 131/292 | **51 %** | 0,68 | 55 % | +88 / −48, p ≈ 0,0008 | +83 / −88, p ≈ 0,76 |
| `wide + derived-median` | **173 (47 %)** | 266 (73 %) | 9 | 32 | 93 | 58 | 38/73 | 135/292 | 49 % | 0,66 | 60 % | +98 / −57, p ≈ 0,001 | +77 / −81, p ≈ 0,81 |
| C, contestando sólo menor | **216 (59 %)** | 264 (72 %) | 1 | 37 | 48 | 63 | 0/73 | 216/292 | 37 % | — | 100 % | +142 / −58, p < 0,0001 | +57 / −18, p < 0,0001 |
| `wide + temperley`, contestando sólo menor | **171 (47 %)** | 194 (53 %) | 7 | 80 | 23 | 84 | 0/73 | 171/292 | 29 % | — | 100 % | +87 / −48, p ≈ 0,001 | +26 / −32, p ≈ 0,51 |

**La tasa base**: Traktor dice menor en 292 de los 365 (80 %). Cualquier
regla que diga «menor» mucho más que eso está apostando al modo común; C dice
menor en el 55 %, menos que Traktor.

**La tónica, pareada:** C contra el default, +68 / −20 (p < 0,0001).

«Contestando sólo menor» es la versión `edmm`: el mejor de los 12 menores,
sin dejar competir a los mayores. Con el perfil derivado es la regla con más
coincidencia exacta (59 %), y le gana a «siempre menor» porque su tónica es
mejor. Pero es una apuesta pura a la tasa base: 0 mayores bien, balanceado
37 %. Está en la tabla para que se vea de dónde viene, no como propuesta.

### Con las mitades al revés

El mismo procedimiento, derivando y eligiendo en la mitad de prueba y
midiendo en la de afinado. Sale el mismo candidato (`wide + derived-mean`):

| En los 366 de afinado | Exacta | Tónica | Mayores bien | Balanceado | AUC de modo |
|---|---|---|---|---|---|
| Default | 123 (34 %) | 211 (58 %) | 27/76 | 34 % | 0,54 |
| Siempre menor | 177 (48 %) | 211 (58 %) | 0/76 | 31 % | — |
| C (derivado de la otra mitad) | 165 (45 %) | 248 (68 %) | 33/76 | 44 % | 0,72 |

Contra el default, +88 / −46 (p ≈ 0,0004); contra siempre menor, +70 / −82
(p ≈ 0,37); la tónica contra el default, +60 / −23 (p < 0,0001). Lo mismo que
en la otra dirección: la tónica y el balanceado mejoran de forma estable; la
coincidencia exacta no se distingue de «siempre menor».

### El AUC de modo

Es el número que la opción C tenía que mover y no se mueve de forma
consistente:

| Perfil | AUC en afinado | AUC en prueba |
|---|---|---|
| `wide + temperley` (default) | 0,54 | 0,72 |
| `wide + derived-mean`, derivado en afinado | 0,65 | 0,68 |
| `wide + derived-mean`, derivado en prueba | 0,72 | — |

En cada mitad, el perfil derivado de la **otra** mitad queda una vez arriba
y otra abajo del default (0,68 contra 0,72; 0,72 contra 0,54). La diferencia
entre mitades (0,54 contra 0,72 con el mismo default) es más grande que
cualquier efecto del perfil. Con 73–76 mayores por mitad, el AUC tiene un
error de varias centésimas; no hay forma de afirmar que C sepa más del modo.

### Los 25 candidatos

La elección leyó sólo las columnas de afinado. Las de prueba están para que se
vea lo que cuesta elegir.

| Candidato | Afinado: exacta | Afinado: balanceado | Afinado: AUC | Prueba: exacta | Prueba: balanceado | Prueba: AUC | Prueba: mayores bien |
|---|---|---|---|---|---|---|---|
| `meyda + krumhansl` | 102 | 22 % | 0,48 | 99 | 22 % | 0,54 | 10/73 |
| `meyda + temperley` | 111 | 22 % | 0,53 | 109 | 25 % | 0,62 | 13/73 |
| `meyda + derived-mean` | 141 | 34 % | 0,63 | 121 | 29 % | 0,58 | 16/73 |
| `meyda + derived-median` | 140 | 34 % | 0,60 | 140 | 33 % | 0,60 | 17/73 |
| `meyda + derived-median-gated` | 91 | 20 % | 0,50 | 92 | 17 % | 0,39 | 3/73 |
| `banded + krumhansl` | 75 | 15 % | 0,48 | 107 | 28 % | 0,59 | 18/73 |
| `banded + temperley` | 61 | 12 % | 0,50 | 72 | 16 % | 0,51 | 7/73 |
| `banded + derived-mean` | 58 | 22 % | 0,62 | 69 | 26 % | 0,64 | 28/73 |
| `banded + derived-median` | 62 | 24 % | 0,62 | 73 | 27 % | 0,63 | 29/73 |
| `banded + derived-median-gated` | 74 | 18 % | 0,53 | 88 | 21 % | 0,55 | 11/73 |
| `banded-tuned + krumhansl` | 70 | 17 % | 0,45 | 90 | 19 % | 0,48 | 7/73 |
| `banded-tuned + temperley` | 80 | 19 % | 0,50 | 100 | 27 % | 0,57 | 19/73 |
| `banded-tuned + derived-mean` | 61 | 20 % | 0,62 | 77 | 25 % | 0,65 | 23/73 |
| `banded-tuned + derived-median` | 58 | 17 % | 0,63 | 74 | 21 % | 0,63 | 17/73 |
| `banded-tuned + derived-median-gated` | 23 | 11 % | 0,58 | 33 | 14 % | 0,54 | 16/73 |
| `wide + krumhansl` | 117 | 34 % | 0,53 | 119 | 38 % | 0,58 | 34/73 |
| `wide + temperley` (default) | 123 | 34 % | 0,54 | 132 | 45 % | 0,72 | 44/73 |
| **`wide + derived-mean`** ← | 170 | 44 % | 0,65 | 172 | 51 % | 0,68 | 41/73 |
| `wide + derived-median` | 169 | 42 % | 0,63 | 173 | 49 % | 0,66 | 38/73 |
| `wide + derived-median-gated` | 151 | 38 % | 0,59 | 160 | 41 % | 0,58 | 26/73 |
| `hpss + krumhansl` | 79 | 18 % | 0,47 | 101 | 25 % | 0,57 | 15/73 |
| `hpss + temperley` | 89 | 20 % | 0,50 | 84 | 20 % | 0,57 | 11/73 |
| `hpss + derived-mean` | 92 | 30 % | 0,62 | 102 | 33 % | 0,65 | 30/73 |
| `hpss + derived-median` | 86 | 27 % | 0,62 | 93 | 30 % | 0,65 | 28/73 |
| `hpss + derived-median-gated` | 96 | 24 % | 0,52 | 113 | 27 % | 0,58 | 15/73 |

- `wide` sigue siendo el mejor croma, con cualquier perfil: el cambio de
  perfil no cambia la decisión del 07/12.
- El «gate» empeora en casi todos los métodos. En el artículo iba junto con
  un filtro y un umbral sobre el croma de entrada que acá no existen; sin
  eso, poner pesos en cero sólo saca información.

## Por carpeta (sólo la mitad de prueba)

Carpetas con al menos 10 temas en la mitad de prueba; las otras 8 cuentan en
los totales. Con estas cantidades, una diferencia de un par de temas es ruido.

| Carpeta | Temas | Traktor menor | Default | Siempre menor | C | Mayores de Traktor bien, default → C |
|---|---|---|---|---|---|---|
| `_hard_techno` | 100 | 77 % | 31 % | 39 % | 42 % | 12 → 12 de 23 |
| `_techno` | 52 | 87 % | 37 % | 62 % | 42 % | 5 → 4 de 7 |
| `_progre` | 46 | 96 % | 26 % | 65 % | 57 % | 2 → 1 de 2 |
| `2024 - ENJOY DE TRIP SETS` | 38 | 79 % | 50 % | 50 % | 71 % | 6 → 7 de 8 |
| `2025 - ENJOY THE TRIP` | 37 | 68 % | 32 % | 38 % | 38 % | 5 → 7 de 12 |
| `2026 - ENJOY THE TRIP` | 23 | 61 % | 65 % | 39 % | 57 % | 7 → 6 de 9 |
| `_tech` | 21 | 71 % | 33 % | 43 % | 29 % | 4 → 2 de 6 |
| `_afterlife` | 18 | 100 % | 17 % | 78 % | 50 % | 0 → 0 de 0 |
| `_disco` | 14 | 79 % | 50 % | 36 % | 57 % | 2 → 1 de 3 |

En la carpeta más grande (`_hard_techno`) C mejora sin perder un solo mayor.
Donde hay más mayores (`2026 - ENJOY THE TRIP`, 39 %) y en `_tech`, C queda
por debajo del default. Es la señal de lo que se teme: un perfil hecho con
una biblioteca 80 % menor de techno puede andar peor en una con más house o
disco. Con 21–23 temas por carpeta, no alcanza para afirmarlo.

## Los cinco temas de la prueba a oído (fila 39)

| Tema | Mitad | Traktor | Default | C | C, sólo menor |
|---|---|---|---|---|---|
| 1. Friend Of Mine | afinado | 6A | 9B | **6A** | 6A |
| 2. Enjoy The Silence | prueba | 5A | 5B | 5B | 5A |
| 3. Cristoph — You | prueba | 8A | 9A | **8A** | 8A |
| 4. Underneath The Strobelights | afinado | 6B | 4A | 9B | 6A |
| 5. My Humps (remix) | prueba | 12B | 9A | **12B** | 9A |

Con C, tres de los cinco pasarían a coincidir con Traktor (dos en la mitad de
prueba). Si C se adoptara, la prueba a oído tendría que elegir otros
desacuerdos.

## Qué se dejó en el código, y por qué no en `KEY_PROFILES`

- **`lib/audio/key-detection.ts`:** el detector acepta un par de perfiles por
  valor (`KeyProfilePair`) además del nombre de un juego de `KEY_PROFILES`.
  Con un nombre hace exactamente lo de antes (un test lo compara con los
  mismos números por valor, en 40 cromas y con los dos juegos).
- **`lib/audio/key-profile-derivation.ts`:** `tonicOf`, `rotateToTonic`,
  `normalizeToMax`, `deriveProfiles`, `gateProfile(s)`, `loadChromaRows`.
  Puro, lo usan sólo el script y los tests.
- **`scripts/key-edm-profiles.mjs`:** la medición de este informe.
- **`KEY_PROFILES` no cambia**, por tres razones:
  1. Cada nombre en `KEY_PROFILES` es una columna de `detectKeysByVariant`,
     que se calcula en cada tema que analiza un usuario. Un perfil que sólo
     mide un script no tiene por qué costarle eso al producto.
  2. Los números no son fijos: salen de la biblioteca y de la mitad. Ponerlos
     en el producto es una decisión de modelo (fijar qué corpus y qué
     referencia definen el perfil), y esa decisión es de Robertino.
  3. Si se decide adoptarlo, el paso es corto y está escrito abajo.

## Qué recomiendo

**No cambiar el default con esto solo.** Tampoco descartar C. En concreto:

1. **Lo que C sí demostró:** fuera de la muestra, y en las dos direcciones,
   encuentra la tónica de Traktor mucho más seguido (62 % → 75 %; 58 % → 68 %)
   y sube el balanceado (45 % → 51 %; 34 % → 44 %) sin apostar a menor (dice
   menor en 55–58 %, menos que la tasa base del 80 %). Es la primera de las
   opciones medidas que mejora algo sin cambiar mayores por menores.
2. **Lo que no demostró:** que sepa más del modo (AUC sin cambio consistente)
   ni que le gane en coincidencia exacta a «siempre menor» (47 % contra
   48 %).
3. **El riesgo de sobreajuste es doble.** El perfil sale de **esta**
   biblioteca (techno y hard techno, 80 % menor) y aprende a imitar a
   **Traktor**, no a un oído. La mitad de prueba controla lo primero dentro
   de la biblioteca; no controla lo segundo, ni cómo anda en la biblioteca de
   otro DJ.
4. **Antes de decidir, la prueba a oído (fila 39), ampliada:** 10 temas de la
   mitad de prueba donde C y el default dan **otra tónica**, mitad donde C
   coincide con Traktor y mitad donde no. Si a oído C acierta la tónica más
   seguido, la mejora es real y no sólo «parecerse a Traktor». ~1 h de
   escucha. La lista sale del JSON con croma (fuera del repo).
5. **Si se adopta:** derivar una vez con **toda** la biblioteca (731 temas),
   copiar los 24 números a `KEY_PROFILES` como un juego nuevo, con un comentario
   que diga de dónde salen, y cambiar `DEFAULT_KEY_VARIANT.keyProfiles`. Es un
   cambio de modelo: lo decide Robertino, y lleva la sesión TONO del banco
   actualizada.

## Lo que no se puede saber con esto

- **Traktor no está verificado a oído.** Todo es coincidencia con otro
  detector. Un perfil derivado de las etiquetas de Traktor aprende también sus
  sesgos; si Traktor se inclina a menor en techno, el perfil lo hereda.
- **Los valores publicados no se verificaron.** Este informe no dice nada
  sobre cómo andarían los perfiles de Faraldo et al. sobre esta biblioteca.
- **Una sola biblioteca.** No hay forma, con estos datos, de saber cómo anda
  el perfil en otro estilo (house, disco, pop). Las carpetas con más mayores
  apuntan a que peor, con muy pocos temas para afirmarlo.
- **Los p valores no corrigen por haber probado 25 candidatos.** La elección
  se hizo en la otra mitad, así que la comparación en la mitad de prueba es
  una sola por regla; las filas extra («sólo menor», la mediana) son
  descriptivas.
- **La biblioteca cambió desde el 08/12** (731 temas contra 715). Los números
  del 08/12 y los de acá no se comparan fila a fila, aunque el default da lo
  mismo en la mitad de prueba.

## Para repetirlo

```bash
node scripts/key-accuracy.mjs --nml RUTA.nml --json filas.json --chroma
EAR_TEST="nombre 1|nombre 2" node scripts/key-edm-profiles.mjs filas.json
```

- La corrida tarda ~4–5 s por archivo con la máquina libre; el JSON pesa
  ~7 MB y lleva rutas de la biblioteca: guardalo fuera del repo.
- El script no lee audio ni escribe nada: imprime las tablas de este informe,
  la de los 25 candidatos, la de las mitades al revés y la de los perfiles.
- `scripts/key-mode-margin.mjs` sigue andando sobre el mismo JSON (opción B):
  con 731 temas elige otra vez 0,23 y da 47 % fuera de la muestra, contra
  48 % de siempre menor.
