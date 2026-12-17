# Dos guiones de YouTube sobre el set de ejemplo

Son dos videos que analizan el set de ejemplo del producto con la curva del
motor y los problemas que detecta. Cada guion tiene gancho, secciones, qué se
ve en pantalla, el texto en off y la duración estimada. Nada está grabado ni
publicado.

## El set y de dónde sale cada dato

**El set es real, no ficticio.** Así lo dice `lib/product/example-set.ts`
(`EXAMPLE_SET_IS_PLACEHOLDER = false`): son los temas 18 a 28, en orden, del
set «MINITEL RBRTN - FULL SET» de Robertino. Se cargaron el 25/11/2026 desde su
export de Traktor, con el lector del propio repo. La energía es la que el DJ
etiquetó en cada tema, las tonalidades son el Open Key de Traktor pasado a
Camelot y las duraciones son las de los archivos. Hard techno, main time.

Toda cifra y toda frase del motor que aparece en los guiones sale de
`docs/social/example-set-engine-output.json`. Ese archivo lo escribe
`node scripts/social-curves.mjs`, con la lógica en
`scripts/social-curves-core.ts`. El script pasa el set por los motores
reales: `resolveTrackEnergies`, `analyzePlaylist`, `buildRecommendations`,
`suggestReorder` (**la ordenación heurística, nunca la de IA**),
`assessHarmony` y `rateTransitions`. Las imágenes de pantalla son los SVG de
`docs/social/assets/es/`. El motor corrió en `origin/main` `654b952`, y este
PR no toca `lib/`.

El script, el JSON, las imágenes y el test son **los mismos archivos, byte por
byte**, que los del PR del kit social. Copié todo para que cada PR se pueda
mergear solo. Si se mergean los dos, git ve dos altas idénticas y no hay
conflicto.

`tests/social-curves.test.ts` compara las dos tablas de abajo con una corrida
fresca del motor y se pone rojo si una cifra cambia o si una frase citada deja
de existir. Si cambian el set o el motor, corré el script y después releé los
guiones: el test cubre las tablas, no la prosa.

### Cifras del motor que citan los guiones

<!-- cifras-del-motor:inicio -->
| Dato | Ruta | Valor |
|---|---|---|
| El set es real, no un placeholder | `set.isPlaceholder` | `false` |
| Temas | `set.trackCount` | `11` |
| Minutos, con las duraciones reales | `set.minutes` | `51` |
| Género | `set.genre` | `"hard-techno"` |
| Contexto | `set.context` | `"main"` |
| Energía, tema por tema | `analysis.curve` | `[8,8,8,9,8,7,9,8,8,5,9]` |
| Curva ideal | `analysis.targetCurve` | `[7,7.4,7.8,8.3,8.7,9.1,9.5,9.5,9.5,9.5,9.5]` |
| Puntaje | `analysis.setScore` | `6.3` |
| Forma | `analysis.breakdown.shapeFit` | `5.6` |
| Dinámica | `analysis.breakdown.dynamicsQuality` | `7.2` |
| Cierre | `analysis.breakdown.endingQuality` | `6.7` |
| Peso de la forma | `analysis.breakdown.weights.shape` | `0.5` |
| Peso de la dinámica | `analysis.breakdown.weights.dynamics` | `0.35` |
| Peso del cierre | `analysis.breakdown.weights.ending` | `0.15` |
| Como opening | `analysis.contextScores.opening` | `3.4` |
| Como main time | `analysis.contextScores.main` | `6.3` |
| Como closing | `analysis.contextScores.closing` | `6.2` |
| Origen de la energía | `analysis.energyCoverage.verdict` | `"measured"` |
| Subida tolerada por mezcla, en hard techno | `analysis.genreTolerance.rise` | `3` |
| Bajada tolerada por mezcla | `analysis.genreTolerance.drop` | `2` |
| Problemas | `analysis.issues.length` | `8` |
| 1: fuera de rango, tema 10 | `analysis.issues.0.trackPositions` | `[10]` |
| 2: caída brusca | `analysis.issues.1.type` | `"abrupt_drop"` |
| 3: final débil | `analysis.issues.2.type` | `"weak_ending"` |
| 4: pico brusco | `analysis.issues.3.type` | `"abrupt_spike"` |
| 5: fuera de rango, tema 6 | `analysis.issues.4.trackPositions` | `[6]` |
| 6: zona plana | `analysis.issues.5.trackPositions` | `[1,2,3]` |
| 7: fuera de rango, tema 8 | `analysis.issues.6.trackPositions` | `[8]` |
| 8: sin progresión | `analysis.issues.7.type` | `"no_progression"` |
| Mezclas leídas | `harmony.knownTransitions` | `10` |
| Armónicas | `harmony.harmonicCount` | `5` |
| Saltos en la rueda | `harmony.boostCount` | `3` |
| Choques | `harmony.clashCount` | `2` |
| Ratio armónico | `harmony.ratio` | `0.65` |
| Mezcla 1→2 | `transitions.0.tier` | `"clash"` |
| Mezcla 2→3 | `transitions.1.tier` | `"clash"` |
| Mezcla 9→10: veredicto | `transitions.8.verdict` | `"rough"` |
| Mezcla 9→10: cuánto se pasa de la tolerancia | `transitions.8.energyExcess` | `1` |
| Mezcla 9→10: tema del set que encajaría mejor | `transitions.8.betterFitPosition` | `7` |
| Mezcla 10→11: veredicto | `transitions.9.verdict` | `"rough"` |
| Mezcla 10→11: tempo, en % | `transitions.9.tempoPercent` | `10.3` |
| Mezcla 10→11: fuera del ±7 % | `transitions.9.tempoBeyondMargin` | `true` |
| Mezcla 10→11: tema del set que encajaría mejor | `transitions.9.betterFitPosition` | `2` |
| Orden sugerido | `reorder.suggestedOrder` | `[10,2,3,6,1,5,4,9,8,7,11]` |
| Puntaje del orden sugerido | `reorder.setScore` | `9.1` |
| Curva del orden sugerido | `reorder.curve` | `[5,8,8,7,8,8,9,8,8,9,9]` |
| Armónicas después | `reorder.harmonyAfter.harmonicCount` | `6` |
| Saltos después | `reorder.harmonyAfter.boostCount` | `2` |
| Choques después | `reorder.harmonyAfter.clashCount` | `2` |
| Ratio armónico después | `reorder.harmonyAfter.ratio` | `0.7` |
| Problemas del orden sugerido | `reorder.issues` | `[{"type":"context_range","trackPositions":[1]},{"type":"context_range","trackPositions":[8]},{"type":"context_range","trackPositions":[9]},{"type":"set_too_short","trackPositions":[]}]` |
<!-- cifras-del-motor:fin -->

### Frases del motor que se leen en off

Copiadas de `analysis.issues[].title`, `analysis.issues[].body` y
`reorder.rationale.es`.

<!-- motor-textual:inicio -->
> Fuera de la curva en este punto
> El tema 10 queda en energía 5. En ese punto de un set de main time la curva ideal está en 9.5, y cualquier valor entre 8.8 y 10 cuenta como dentro de la curva.
> Caída brusca de energía
> La energía cae 3 puntos entre los temas 9 y 10. Una caída así puede vaciar la pista.
> Final débil
> El último tema queda en energía 9, debajo del 9.5 esperado para este contexto. Los sets se recuerdan por cómo cierran.
> Pico brusco de energía
> La energía salta 4 puntos entre los temas 10 y 11. Para este género funciona mejor una subida progresiva.
> Zona plana
> 3 temas consecutivos quedan en la misma energía (posiciones 1, 2, 3). El set pierde impulso acá.
> Sin progresión general
> El último tercio del set no supera en energía al primero — el viaje queda plano en conjunto.
> El orden sugerido sigue la curva ideal de main time manteniendo 8 de 10 transiciones compatibles en la rueda de Camelot — mezclas más suaves, de tonalidad en tonalidad.
<!-- motor-textual:fin -->

### Lo que se puede decir del producto

<!-- capacidades:inicio -->
| Capacidad | Plan mínimo | Estado | Qué permite decir |
|---|---|---|---|
| `analysis_core` | free | shipped | Curva, puntaje y problemas, gratis |
| `heuristic_reordering` | free | shipped | El orden sugerido sin IA es gratis |
| `native_export` | free | shipped | Export a Rekordbox, Traktor y M3U8, gratis |
| `transition_suggestions` | pro_plus | shipped | La lectura mezcla por mezcla, con el tema que encajaría mejor, es PRO+ |
| `key_detection` | pro | planned | **No** decir que detectamos la tonalidad del audio |
<!-- capacidades:fin -->

<!-- precios:inicio -->
| Plan | Mensual (USD) | Anual (USD) |
|---|---|---|
| `free` | `0` | `0` |
| `pro` | `9.99` | `99` |
| `pro_plus` | `19.99` | `199` |
<!-- precios:fin -->

### Dos frases del motor que no se leen

El motor también marca los temas 6 y 8 como «Fuera de la curva en este punto».
Hasta el 16/12 la frase citaba el rango de todo el set («El tema 8 queda en
energía 8, fuera del rango 7–9.5», y 8 está dentro de ese rango). El PR #353
la cambió para que cite el ideal de cada tema: 9,1 en el 6 y 9,5 en el 8. En el
video se siguen nombrando sin leer la frase en off, por tiempo.

### Cómo se estimó la duración

El texto en off va a unas 150 palabras por minuto, un ritmo de explicación
pausada. A eso se suma el tiempo de pantalla sin voz que marca cada sección. Es
una estimación: el tiempo real depende de la edición.

---

## Guion 1: «Le paso mi set al motor: 8 problemas que no se ven en la lista»

**Duración estimada: unos 5:30 (entre 5 y 6 minutos).** Son 670 palabras en
off (unos 4:30) más unos 8 s de pantalla sin voz por sección.

**Formato:** captura de pantalla con voz en off. Sin cámara.

### 0:00 a 0:30. Gancho

**En pantalla:** la lista de los 11 temas (`01-tracklist.svg`). Un corte seco a
la curva (`02-curva-del-set.svg`) con el número «6,3/10» grande.

**En off:**
«Estos son once temas de un set que toqué. Tema por tema, no tienen nada raro:
todos son de hard techno, todos entre 145 y 160 BPM. Pero cuando le paso el
set al motor de EnergyCurve, saca 6,3 sobre 10 y me marca 8 problemas. Ninguno
se ve en la lista. Todos se ven en la curva. Vamos uno por uno.»

### 0:30 a 1:10. El set

**En pantalla:** `01-tracklist.svg`, con zoom lento sobre las columnas de BPM,
tonalidad y energía.

**En off:**
«Son los temas 18 a 28 de un set largo de hard techno, en el orden en que los
toqué: 51 minutos, en pleno main time. La energía de cada tema la etiqueté yo
en Traktor, de 1 a 10. Por eso el motor dice que la energía está medida en los
once temas: no tuvo que adivinar ninguna. Las tonalidades son las que da
Traktor, pasadas a Camelot.
Con esto basta para leer el set como una curva.»

### 1:10 a 2:10. La curva y la curva ideal

**En pantalla:** `02-curva-del-set.svg`. Primero se dibuja la línea punteada
y después la curva del set.

**En off:**
«La línea punteada es lo que el motor espera de un main time de hard techno:
arrancar en 7 y subir hasta 9,5 a mitad del set, y quedarse ahí. La línea de
color es mi set: 8, 8, 8, 9, 8, 7, 9, 8, 8, 5, 9.
El puntaje junta tres cosas. La forma, cuánto se parece una curva a la otra,
pesa la mitad, y acá da 5,6. La dinámica, cómo se mueve la energía de un tema
al siguiente, pesa un 35 % y da 7,2. El cierre pesa el 15 % restante y da 6,7.
Todo junto: 6,3.
La forma es lo que más baja el puntaje. Y se ve por qué: el set arranca por
encima de la curva ideal y después no termina de subir.»

### 2:10 a 2:45. Problema 1: el tema 10

**En pantalla:** `03-problemas.svg` con el tema 10 resaltado. Sobreimpreso, el
título del problema tal como lo escribe el motor.

**En off:**
«El problema que más pesa es este. El motor lo llama "Fuera de la curva en
este punto" y lo explica así: "El tema 10 queda en energía 5. En ese punto de
un set de main time la curva ideal está en 9.5, y cualquier valor entre 8.8 y
10 cuenta como dentro de la curva."
Es el único tema del set por debajo de 7. Y cae justo donde la curva ideal
pide estar arriba de todo.»

### 2:45 a 3:35. Problemas 2 y 4: la caída y el pico

**En pantalla:** `04-zoom-caida-y-salto.svg`: barras 8, 5, 9, con −3 y +4 en
ámbar. Al pie, la tolerancia del género.

**En off:**
«Ese mismo tema genera dos problemas más, uno a cada lado. Para entrar,
"Caída brusca de energía": "La energía cae 3 puntos entre los temas 9 y 10.
Una caída así puede vaciar la pista." Para salir, "Pico brusco de energía":
"La energía salta 4 puntos entre los temas 10 y 11. Para este género funciona
mejor una subida progresiva."
¿Por qué 3 puntos es demasiado? Porque el motor tiene una tolerancia fija para
cada género. En hard techno acepta bajar hasta 2 puntos por mezcla y subir
hasta 3. Acá se pasa por un punto hacia abajo y por uno hacia arriba.»

### 3:35 a 4:10. Problemas 6 y 8: arrancar plano

**En pantalla:** `03-problemas.svg` con el corchete «plano» en los temas 1 a 3.
Después, la curva completa con las dos líneas.

**En off:**
«Ahora el arranque. "Zona plana": "3 temas consecutivos quedan en la misma
energía (posiciones 1, 2, 3). El set pierde impulso acá."
Y uno que mira el set completo, "Sin progresión general": "El último tercio
del set no supera en energía al primero — el viaje queda plano en conjunto."
Es la otra cara de arrancar en 8: si empezás arriba, te queda poco lugar para
subir.»

### 4:10 a 4:50. Problema 3: el final, y los dos que faltan

**En pantalla:** `02-curva-del-set.svg`, con zoom en el último punto y la
línea punteada en 9,5.

**En off:**
«"Final débil": "El último tema queda en energía 9, debajo del 9.5 esperado
para este contexto. Los sets se recuerdan por cómo cierran."
Un 9 parece mucho, pero un main time de hard techno pide terminar arriba de
todo.
Los dos que faltan también son "Fuera de la curva en este punto", en los temas 6
y 8. El 6 tiene energía 7 y el 8 tiene 8, justo donde la curva ideal ya pide
más de 9. Pesan poco en el puntaje, pero los marca igual.»

### 4:50 a 5:25. Cierre

**En pantalla:** texto sobre fondo `#08050F`:
`energycurve.app/es/herramientas/curva-de-energia`.

**En off:**
«Ocho problemas, y ninguno se veía en la lista. Si querés ver la curva de tu
set, la herramienta gratis te da la curva, el puntaje y cuántos problemas
tiene. Corre en el navegador y no pide cuenta. El link está en la
descripción. En el próximo video reordeno este mismo set, sin IA, y te
muestro qué arregla y qué no.»

**Descripción del video:** «Paso un set real de hard techno (11 temas, 51 min)
por el motor de EnergyCurve: 6,3/10 y 8 problemas. Probá el tuyo gratis:
https://energycurve.app/es/herramientas/curva-de-energia»

---

## Guion 2: «Reordeno el set sin IA: de 6,3 a 9,1, y lo que no arregla»

**Duración estimada: unos 4:45 (entre 4:30 y 5:30).** Son 564 palabras en
off (unos 3:45) más unos 8 s de pantalla sin voz por sección.

**Formato:** el mismo del guion 1.

### 0:00 a 0:25. Gancho

**En pantalla:** `08-antes-y-despues.svg`, con «6,3 → 9,1» grande.

**En off:**
«Mismos once temas, otro orden, y el puntaje pasa de 6,3 a 9,1. No usé IA: es
la ordenación heurística del motor, la que es gratis. Pero no lo arregla todo,
y te voy a mostrar exactamente qué queda mal.»

### 0:25 a 0:55. El mismo set, tres notas

**En pantalla:** `05-puntaje-por-contexto.svg`.

**En off:**
«Antes de mover nada, un detalle que cambia todo. El puntaje depende de en qué
momento de la noche toques el set. Con este mismo orden, como opening saca
3,4; como main time, 6,3; como closing, 6,2. Le queda mejor el main time, que
es donde lo toqué. Así que todo lo que sigue es contra la curva de main time.»

### 0:55 a 1:40. La tonalidad, mezcla por mezcla

**En pantalla:** `06-transiciones.svg`. Se resaltan las dos primeras filas en
ámbar.

**En off:**
«El motor también lee cada mezcla en la rueda de Camelot. De las 10 mezclas
del set, 5 son armónicas, 3 son saltos en la rueda y 2 chocan. Las dos que
chocan están al arranque: 7A a 1A, y 1A a 12B.
Una aclaración que importa: los nombres de la columna de la derecha, como
"Energy Boost", son nombres de movimientos en la rueda, no de energía. La
mezcla del 9 al 10 se llama "Energy Boost ++" aunque la energía del tema baje
de 8 a 5.»

### 1:40 a 2:25. Las dos mezclas ásperas

**En pantalla:** la lista de transiciones del producto para este set (grabar
con una cuenta PRO+), o `04-zoom-caida-y-salto.svg` si no hay cuenta PRO+.

**En off:**
«Mezcla por mezcla, el motor califica dos como ásperas: del 9 al 10 y del 10
al 11. Las dos se pasan un punto de la tolerancia de energía del género. La
segunda, además, pasa de 145 a 160 BPM: un 10,3 % más rápido, fuera del
margen de más o menos 7 % que el motor considera mezclable.
Para cada una, el motor busca dentro del mismo set un tema que encaje mejor:
el 7 después del 9, y el 2 después del 10. Esta lectura mezcla por mezcla es
del plan PRO+.»

### 2:25 a 3:20. El orden sugerido

**En pantalla:** `07-orden-sugerido.svg`, con las posiciones originales abajo.
Después, `08-antes-y-despues.svg`.

**En off:**
«Ahora el reorden. El motor prueba órdenes y se queda con el que mejor sigue
la curva ideal, cuidando que las mezclas sigan siendo compatibles. El
resultado es 10, 2, 3, 6, 1, 5, 4, 9, 8, 7, 11.
Así lo explica el motor: "El orden sugerido sigue la curva ideal de main time
manteniendo 8 de 10 transiciones compatibles en la rueda de Camelot — mezclas
más suaves, de tonalidad en tonalidad."
La curva nueva es 5, 8, 8, 7, 8, 8, 9, 8, 8, 9, 9. La caída y el pico del
medio desaparecen, y el set termina en dos 9 seguidos. Puntaje: 9,1. Las
mezclas armónicas pasan de 5 a 6.»

### 3:20 a 4:15. Lo que no arregla

**En pantalla:** `07-orden-sugerido.svg` con el primer punto, y los puntos 8 y
9, resaltados.

**En off:**
«Ahora, lo que no arregla, porque también lo dice el motor.
Primero: el tema de energía 5 no desaparece, pasa a abrir el set. Y el motor
lo sigue marcando fuera de rango en esa posición, porque la curva ideal de un
main time arranca en 7.
Segundo: también marca los lugares 8 y 9, dos temas en 8 donde la curva ideal
ya pide 9,5.
Tercero: los choques de tonalidad siguen siendo 2. Cambian de lugar, no
desaparecen.
Por eso es una sugerencia y no una orden. Si un tema de energía 5 no tiene
lugar en un main time, la respuesta puede ser sacarlo del set, y eso lo decidís
vos, no el motor.»

### 4:15 a 4:45. Cierre

**En pantalla:** texto sobre fondo `#08050F`: `energycurve.app/es/pricing`.
Debajo, «El orden sugerido y el export a Rekordbox, Traktor y M3U8: gratis».

**En off:**
«El orden sugerido sin IA es gratis, y el export a Rekordbox, Traktor o M3U8
también, en todos los planes. Si no podés llevar el orden a la cabina, el
análisis no te sirve. La lectura mezcla por mezcla es PRO+. Los planes están
en el link de la descripción.»

**Descripción del video:** «Reordeno un set real de hard techno con la
ordenación heurística de EnergyCurve, sin IA: de 6,3 a 9,1, y lo que sigue sin
resolver. Planes: https://energycurve.app/es/pricing»

---

## Fuente pública de tracklists: propuesta, sin usar

El encargo pedía proponer una fuente pública de tracklists sólo si existía una
verificable. No la usé, y no hace falta para estos dos videos.

**Hay una que se puede verificar, pero con límites que hoy la dejan afuera:**
los podcasts de Resident Advisor (por ejemplo,
https://ra.co/podcast/624, el RA.624 de Charlotte de Witte). La página publica
el tracklist junto con la entrevista a la artista. La consulté el 16/12/2026.

Límites:

1. **No es un tracklist publicado por la propia artista.** Lo publica RA, y la
   página no dice quién lo armó. Si el criterio es «publicado por el artista»,
   esta fuente no lo cumple del todo.
2. **Licencia.** El pie dice «© 2026 Resident Advisor Ltd. All rights
   reserved.». Los términos de RA (https://ra.co/terms, sección 7.2) permiten
   usar y citar el contenido sólo para uso personal y no comercial. Un canal de
   un producto pago es uso comercial, así que haría falta permiso escrito de
   RA, y por cortesía también de la artista.
3. **No alcanza para el motor.** El tracklist trae artista y título, sin BPM,
   tonalidad ni energía por tema. La entrevista sólo da el rango del mix, de
   127 a 138 BPM. Sin esos datos, el motor tendría que estimar la energía por
   la posición en el set: la cobertura saldría como inventada, y un video que
   critica la curva de otro DJ con datos inventados no se puede publicar.

**Mi recomendación:** para analizar un set ajeno, pedirle al DJ su export de
Rekordbox o Traktor, con su permiso por escrito. Eso sí trae BPM, tonalidad y,
si los etiquetó, energía. Las páginas de agregadores como 1001Tracklists o
Set79 las arman los usuarios: no las verifiqué y no las propongo.

## Supuestos

- Supuesto: los guiones van en español, con voseo, porque la voz en off es de
  Robertino. Si el canal va a ser en inglés, el texto se traduce sin tocar las
  cifras, y las imágenes ya existen en `docs/social/assets/en/`.
- Supuesto: los videos son capturas de pantalla con voz en off, sin cámara.
- Supuesto: los links van sin UTM. Si conviene medir, la variante para la
  descripción de YouTube está en `docs/marketing/utm-sociales.md`.
- Supuesto: en off se nombran los temas por número y no por artista, porque lo
  que se critica es el orden del set, no los temas. Los artistas aparecen como
  crédito en la imagen del tracklist.
- Supuesto: la sección de 1:40 del guion 2 se graba con la lista real de
  transiciones del producto si hay una cuenta PRO+ a mano. Si no, va el zoom,
  y la voz dice igual que esa lectura es PRO+.
