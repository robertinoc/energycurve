# Kit social: seis semanas de Instagram y LinkedIn

Seis carruseles de Instagram y seis posts de LinkedIn, uno de cada uno por
semana. Sin reels. Todo sale del **set de ejemplo del producto** leído por el
**motor real**: ni una curva dibujada a mano, ni un número tipeado.

Nada de esto está publicado. Es un borrador para que Robertino lo revise, lo
ajuste y lo publique él.

## De dónde sale cada número

| Qué | Dónde |
|---|---|
| El set | `lib/product/example-set.ts` (`EXAMPLE_SET_IS_PLACEHOLDER = false`) |
| El script | `scripts/social-curves.mjs`, con la lógica en `scripts/social-curves-core.ts` |
| La salida del motor | `docs/social/example-set-engine-output.json` |
| Las imágenes | `docs/social/assets/es/*.svg` y `docs/social/assets/en/*.svg` |
| El motor | `origin/main` en el commit `654b952`. Este PR no toca `lib/`, así que la salida vale igual para el commit del PR |
| El test que lo sostiene | `tests/social-curves.test.ts` |

**El set es real, no ficticio.** Así lo dice `example-set.ts`: son los temas 18
a 28, en orden, del set «MINITEL RBRTN - FULL SET» de Robertino, cargados el
25/11/2026 desde su export de Traktor con el lector del propio repo. La energía
es la que el DJ etiquetó («Energy N» en el comentario de cada tema), las
tonalidades son el Open Key de Traktor pasado a Camelot y las duraciones son
las de los archivos. Hard techno, main time.

Qué motores corren, y en qué orden:

1. `resolveTrackEnergies`: la energía de cada tema. Acá sale toda de la
   etiqueta del DJ: cobertura `measured`, 11 de 11.
2. `analyzePlaylist`: la curva, la curva ideal, el puntaje y los problemas.
3. `buildRecommendations`: el texto de cada problema, en inglés y en español,
   tal como lo muestra la página de análisis.
4. `suggestReorder`: la **ordenación heurística**. Nunca la de IA: esa cuesta
   una llamada a Claude y no es determinista.
5. `assessHarmony` y `rateTransitions`: la lectura de cada mezcla en la rueda
   de Camelot.

Es el mismo camino que recorre el preview del dashboard
(`lib/product/example-set-analysis.ts`). Por eso, lo que dice este kit es lo
que ve una cuenta nueva antes de importar nada.

**Si cambian el set o el motor**, corré `node scripts/social-curves.mjs`: se
reescriben el JSON y las 16 imágenes. Después corré
`npx vitest run tests/social-curves.test.ts`. Se pone rojo en tres casos: si
algún archivo commiteado quedó viejo, si una cifra de la tabla de abajo ya no
coincide, o si una frase citada del motor ya no existe. En ese caso, hay que
revisar los textos de las semanas a mano: el test cubre la tabla y las citas,
no la prosa.

`node scripts/social-curves.mjs --check` hace la misma comprobación de archivos
sin escribir nada: sale con 1 si hay algo desactualizado.

### Cifras del motor

Cada fila se compara contra una corrida fresca del motor. La ruta es la del
JSON y el valor está en JSON.

<!-- cifras-del-motor:inicio -->
| Dato | Ruta | Valor |
|---|---|---|
| El set es real, no un placeholder | `set.isPlaceholder` | `false` |
| Género | `set.genre` | `"hard-techno"` |
| Contexto | `set.context` | `"main"` |
| Temas | `set.trackCount` | `11` |
| Minutos, con las duraciones reales | `set.minutes` | `51` |
| Curva del set, tema por tema | `analysis.curve` | `[8,8,8,9,8,7,9,8,8,5,9]` |
| Curva ideal de main time, hard techno | `analysis.targetCurve` | `[7,7.4,7.8,8.3,8.7,9.1,9.5,9.5,9.5,9.5,9.5]` |
| Puntaje del set | `analysis.setScore` | `6.3` |
| Subpuntaje de forma (peso 0,5) | `analysis.breakdown.shapeFit` | `5.6` |
| Subpuntaje de dinámica (peso 0,35) | `analysis.breakdown.dynamicsQuality` | `7.2` |
| Subpuntaje de cierre (peso 0,15) | `analysis.breakdown.endingQuality` | `6.7` |
| Puntaje leído como opening | `analysis.contextScores.opening` | `3.4` |
| Puntaje leído como main time | `analysis.contextScores.main` | `6.3` |
| Puntaje leído como closing | `analysis.contextScores.closing` | `6.2` |
| Contexto que mejor le queda | `analysis.bestFitContext` | `"main"` |
| De dónde sale la energía | `analysis.energyCoverage.verdict` | `"measured"` |
| Cuánto puede subir la energía en una mezcla, en hard techno | `analysis.genreTolerance.rise` | `3` |
| Cuánto puede bajar | `analysis.genreTolerance.drop` | `2` |
| Problemas que reporta el motor | `analysis.issues.length` | `8` |
| Problema 1 | `analysis.issues.0.type` | `"context_range"` |
| Problema 1, tema | `analysis.issues.0.trackPositions` | `[10]` |
| Problema 2 | `analysis.issues.1.type` | `"abrupt_drop"` |
| Problema 2, temas | `analysis.issues.1.trackPositions` | `[9,10]` |
| Problema 2, salto | `analysis.issues.1.delta` | `-3` |
| Problema 3 | `analysis.issues.2.type` | `"weak_ending"` |
| Problema 4 | `analysis.issues.3.type` | `"abrupt_spike"` |
| Problema 4, temas | `analysis.issues.3.trackPositions` | `[10,11]` |
| Problema 4, salto | `analysis.issues.3.delta` | `4` |
| Problema 5 | `analysis.issues.4.type` | `"context_range"` |
| Problema 6 | `analysis.issues.5.type` | `"flat_zone"` |
| Problema 6, temas | `analysis.issues.5.trackPositions` | `[1,2,3]` |
| Problema 7 | `analysis.issues.6.type` | `"context_range"` |
| Problema 8 | `analysis.issues.7.type` | `"no_progression"` |
| Mezclas con tonalidad en los dos lados | `harmony.knownTransitions` | `10` |
| Mezclas armónicas (perfectas o suaves) | `harmony.harmonicCount` | `5` |
| Saltos de energía en la rueda | `harmony.boostCount` | `3` |
| Choques de tonalidad | `harmony.clashCount` | `2` |
| Choque 1: de | `transitions.0.fromKey` | `"7A"` |
| Choque 1: a | `transitions.0.toKey` | `"1A"` |
| Choque 2: de | `transitions.1.fromKey` | `"1A"` |
| Choque 2: a | `transitions.1.toKey` | `"12B"` |
| Mezcla 10→11: cambio de tempo, en % | `transitions.9.tempoPercent` | `10.3` |
| Mezcla 10→11: fuera del margen de ±7 % | `transitions.9.tempoBeyondMargin` | `true` |
| Orden heurístico sugerido (posiciones originales) | `reorder.suggestedOrder` | `[10,2,3,6,1,5,4,9,8,7,11]` |
| Puntaje del orden sugerido | `reorder.setScore` | `9.1` |
| Curva del orden sugerido | `reorder.curve` | `[5,8,8,7,8,8,9,8,8,9,9]` |
| Mezclas armónicas en el orden sugerido | `reorder.harmonyAfter.harmonicCount` | `6` |
| Choques que quedan en el orden sugerido | `reorder.harmonyAfter.clashCount` | `2` |
| Lo primero que el motor sigue marcando en el orden sugerido | `reorder.issueTypes.0` | `"context_range"` |
<!-- cifras-del-motor:fin -->

### Frases del motor que el kit cita

Copiadas tal cual de `analysis.issues[].body` y `reorder.rationale` en el JSON.
El test comprueba que cada una siga existiendo en la salida.

<!-- motor-textual:inicio -->
> El tema 10 queda en energía 5. En ese punto de un set de main time la curva ideal está en 9.5, y cualquier valor entre 8.8 y 10 cuenta como dentro de la curva.
> Track 10 sits at energy 5. At that point of a main time set the ideal curve is at 9.5, and anything from 8.8 to 10 counts as on the curve.
> La energía cae 3 puntos entre los temas 9 y 10. Una caída así puede vaciar la pista.
> Energy falls 3 points between tracks 9 and 10. Sudden drops like this can empty a dancefloor.
> El último tema queda en energía 9, debajo del 9.5 esperado para este contexto. Los sets se recuerdan por cómo cierran.
> The final track lands at energy 9, below the 9.5 expected for this context. Sets are remembered by how they close.
> La energía salta 4 puntos entre los temas 10 y 11. Para este género funciona mejor una subida progresiva.
> Energy jumps 4 points between tracks 10 and 11. For this genre a smoother build works better.
> 3 temas consecutivos quedan en la misma energía (posiciones 1, 2, 3). El set pierde impulso acá.
> 3 consecutive tracks sit at the same energy (positions 1, 2, 3). The set loses momentum here.
> El último tercio del set no supera en energía al primero — el viaje queda plano en conjunto.
> The last third of the set is not higher in energy than the first third — the journey stays flat overall.
> El orden sugerido sigue la curva ideal de main time manteniendo 8 de 10 transiciones compatibles en la rueda de Camelot — mezclas más suaves, de tonalidad en tonalidad.
> Suggested order follows the ideal main time curve while keeping 8 of 10 transitions compatible on the Camelot wheel — smoother blends, key to key.
<!-- motor-textual:fin -->

**Los temas 6 y 8.** El motor también los marca como `context_range`. Hasta
el 16/12 la frase citaba el rango de todo el set («El tema 8 queda en energía
8, fuera del rango 7–9.5», y 8 está dentro de 7–9.5), así que el kit no la
citaba. El PR #353 la cambió: ahora cita el ideal de cada tema y su margen
(9,1 con margen 8,4–9,8 en el 6; 9,5 con margen 8,8–10 en el 8), y ya se puede
citar si hace falta. El kit sigue sin usarlas: con el tema 10 alcanza.

### Lo que el producto hace hoy (verificado contra el registro)

Cada afirmación de producto en los textos se apoya en una de estas filas. El
test las compara con `lib/product/capabilities.ts` y `PLAN_PRICING`
(`lib/product/plans.ts`). Si una cambia de plan o de estado, el test se pone
rojo.

<!-- capacidades:inicio -->
| Capacidad | Plan mínimo | Estado | Qué permite decir |
|---|---|---|---|
| `analysis_core` | free | shipped | Curva, puntaje de 1 a 10 y problemas, gratis |
| `heuristic_reordering` | free | shipped | El orden sugerido sin IA es gratis |
| `native_export` | free | shipped | Export a Rekordbox, Traktor y M3U8, gratis en todos los planes |
| `import_all_formats` | free | shipped | Importar de todos los formatos, gratis |
| `ai_ordering` | free | shipped | Una ordenación con IA por mes en el plan gratis, con tope |
| `transition_suggestions` | pro_plus | shipped | La lectura mezcla por mezcla, con el tema que encajaría mejor, es PRO+ |
| `key_detection` | pro | planned | **No** decir que detectamos la tonalidad del audio: todavía no está |
<!-- capacidades:fin -->

<!-- precios:inicio -->
| Plan | Mensual (USD) | Anual (USD) |
|---|---|---|
| `free` | `0` | `0` |
| `pro` | `9.99` | `99` |
| `pro_plus` | `19.99` | `199` |
<!-- precios:fin -->

Además, sin fila en el registro, porque no es una capacidad paga:

- La herramienta gratis `/tools/energy-curve` (`/es/herramientas/curva-de-energia`)
  devuelve la curva, el puntaje de 1 a 10 y cuántos problemas hay, sin cuenta.
  El análisis corre en el navegador (`lib/tools/energy-curve.ts`). **No dice
  cuáles temas mover**: eso se ve con una cuenta, que también es gratis.
- Una cuenta nueva sin playlists ve este mismo set de ejemplo en el dashboard
  (`analyzeExampleSet`), con la curva, el puntaje y los tres primeros
  problemas.

## Las imágenes

Todas miden 1080 × 1350 (4:5, retrato de Instagram; LinkedIn muestra bien la
misma proporción). La franja de arriba, hasta unos 270 px, queda libre para el
texto de la slide. Fondo `#08050F`. La curva lleva el degradé de marca (violeta
`#A24DE0` → `#6A5CF0` → cian `#22D3EE`) y los picos van en magenta `#F0348A`,
que el brand kit reserva para eso. Las advertencias van en ámbar `#F5A524`, y
la curva ideal, punteada en `#ACA4C4`. El eje va siempre de 0 a 10: nada de
recortarlo para que un salto de un punto parezca un barranco.

| Archivo | Qué muestra |
|---|---|
| `01-tracklist.svg` | Los 11 temas con artista, título, BPM, tonalidad y energía |
| `02-curva-del-set.svg` | La curva del set contra la curva ideal, con el puntaje 6,3/10 |
| `03-problemas.svg` | La misma curva, con lo que marca el motor: zona plana 1–3, −3 entre 9 y 10, +4 entre 10 y 11 |
| `04-zoom-caida-y-salto.svg` | Los temas 9, 10 y 11 como barras (8, 5, 9) con BPM, tonalidad y la tolerancia del género |
| `05-puntaje-por-contexto.svg` | El mismo set leído como opening, main time y closing: 3,4 / 6,3 / 6,2 |
| `06-transiciones.svg` | Las 10 mezclas, con su tonalidad y su nombre en la tabla de transiciones |
| `07-orden-sugerido.svg` | La curva del orden heurístico (9,1/10), con las posiciones originales abajo |
| `08-antes-y-despues.svg` | Orden original (gris) contra el sugerido (degradé), sobre la curva ideal |

Cada archivo existe en `assets/es/` y en `assets/en/`. **Son SVG, no PNG.**
El único rasterizador que ya está instalado es `sharp`, que llega con Next, y
trae libvips, que es LGPL. Para PNG, abrí el SVG en el navegador o en Figma y
exportá. Las tipografías (Space Grotesk, Manrope, Space Mono) se declaran pero
no se incrustan. Si la máquina no las tiene, el navegador usa otra sans; antes
de exportar conviene tenerlas instaladas.

## Cómo usar los links

- Siempre la URL limpia, **sin UTM**: así lo pide este kit. Si preferís medir
  por canal, `docs/marketing/utm-sociales.md` tiene las versiones etiquetadas
  para la bio y los posts.
- En Instagram, el link del texto no es clickeable. Va escrito igual, para que
  quien lo quiera lo copie, y además en la bio.
- Español: `https://energycurve.app/es/herramientas/curva-de-energia`,
  `https://energycurve.app/es/pricing`, `https://energycurve.app/es`.
- Inglés: `https://energycurve.app/tools/energy-curve`,
  `https://energycurve.app/pricing`, `https://energycurve.app`.

---

## Semana 1: tu set tiene una forma

### Instagram: carrusel

| # | Texto (ES) | Texto (EN) | Imagen |
|---|---|---|---|
| 1 | Este set suena bien tema por tema. Leído como curva, saca 6,3 sobre 10. | Every track in this set works. Read as a curve, it scores 6.3 out of 10. | `02-curva-del-set.svg` |
| 2 | Es un set real: 11 temas de hard techno, 51 minutos, main time. | A real set: 11 hard techno tracks, 51 minutes, main time. | `01-tracklist.svg` |
| 3 | La línea punteada es lo que pide un main time: arrancar en 7 y llegar a 9,5. | The dashed line is what a main-time slot asks for: start at 7, reach 9.5. | `02-curva-del-set.svg` |
| 4 | El motor encuentra 8 problemas. El más grande es el tema 10: energía 5 en pleno main time. | The engine finds 8 problems. The biggest is track 10: energy 5 in the middle of main time. | `03-problemas.svg` |
| 5 | Pasá tu set por la misma herramienta: curva, puntaje y cuántos problemas tiene. Gratis, sin cuenta, desde el navegador. | Run your own set through it: curve, score, and how many problems it has. Free, no account, in your browser. | Texto solo, sobre fondo `#08050F`, con `energycurve.app` en el pie |

**Texto del post (ES).** Tema por tema, este set no tiene nada raro. Como
curva, saca 6,3/10. Son 11 temas de hard techno, 51 minutos de main time, y el
motor de EnergyCurve les encuentra 8 problemas. En las próximas cinco semanas
los vamos a ir viendo uno por uno, con la curva real del motor. Probá el tuyo
gratis, sin cuenta: energycurve.app/es/herramientas/curva-de-energia

**Texto del post (EN).** Track by track, nothing is wrong with this set. As a
curve, it scores 6.3/10. Eleven hard techno tracks, 51 minutes of main time,
and EnergyCurve's engine finds 8 problems. Over the next five weeks we'll go
through them one at a time, on the engine's real curve. Try yours free, no
account: energycurve.app/tools/energy-curve

### LinkedIn

**ES.**
Un set de DJ se suele armar tema por tema: este pega con aquel, este otro
levanta. Lo que casi nunca se mira es la forma del conjunto.

EnergyCurve lee un set como una curva. Cada tema tiene una energía de 1 a 10,
el contexto pide una curva ideal y el motor puntúa qué tan cerca queda una de
la otra.

Para mostrarlo usamos un set real: 11 temas de hard techno, 51 minutos de main
time. Saca 6,3 sobre 10. La forma pesa la mitad del puntaje (5,6), la dinámica
un 35 % (7,2) y el cierre un 15 % (6,7). El motor marca 8 problemas.

Durante seis semanas vamos a ir desarmando este set, con los números del
motor y no con opiniones. Si querés probar con uno tuyo, la herramienta es
gratis y corre en el navegador: https://energycurve.app/es/herramientas/curva-de-energia

**EN.**
DJ sets usually get built track by track: this one mixes into that one, this
one lifts the room. What rarely gets looked at is the shape of the whole.

EnergyCurve reads a set as a curve. Every track has an energy from 1 to 10,
the slot asks for an ideal curve, and the engine scores how close one sits to
the other.

To show it, we used a real set: 11 hard techno tracks, 51 minutes of main
time. It scores 6.3 out of 10. Shape is half of the score (5.6), dynamics 35 %
(7.2) and the ending 15 % (6.7). The engine flags 8 problems.

For six weeks we'll take this set apart, with the engine's numbers rather than
opinions. To try one of yours, the tool is free and runs in your browser:
https://energycurve.app/tools/energy-curve

---

## Semana 2: la caída que no se ve en la lista

### Instagram: carrusel

| # | Texto (ES) | Texto (EN) | Imagen |
|---|---|---|---|
| 1 | En la lista no se ve. En la curva, sí: −3 y después +4. | You can't see it in the list. On the curve you can: −3, then +4. | `03-problemas.svg` |
| 2 | Temas 9, 10 y 11: energía 8, 5, 9. | Tracks 9, 10 and 11: energy 8, 5, 9. | `04-zoom-caida-y-salto.svg` |
| 3 | En hard techno, el motor tolera bajar hasta 2 puntos por mezcla. Acá baja 3. | In hard techno, the engine tolerates a drop of up to 2 points per mix. This one drops 3. | `04-zoom-caida-y-salto.svg` |
| 4 | «La energía cae 3 puntos entre los temas 9 y 10. Una caída así puede vaciar la pista.» | "Energy falls 3 points between tracks 9 and 10. Sudden drops like this can empty a dancefloor." | Texto solo; la cita en blanco, «Motor de EnergyCurve» en `#ACA4C4` |
| 5 | Y para subir, tolera hasta 3. Del 10 al 11 sube 4. | And on the way up it tolerates 3. From 10 to 11 it climbs 4. | `03-problemas.svg` |
| 6 | Encontrá las caídas de tu set antes de tocarlo. Gratis, en el navegador. | Find your set's drops before you play it. Free, in your browser. | Texto solo, con `energycurve.app` en el pie |

**Texto del post (ES).** Un tema de energía 5 entre un 8 y un 9. En la lista
no se nota; en la curva es lo primero que se ve. El motor de EnergyCurve tiene
una tolerancia por género: en hard techno, hasta 2 puntos hacia abajo y 3
hacia arriba por mezcla. Este tramo se pasa en las dos direcciones.
energycurve.app/es/herramientas/curva-de-energia

**Texto del post (EN).** An energy-5 track between an 8 and a 9. Invisible in
the list, the first thing you see on the curve. EnergyCurve's engine has a
tolerance per genre: in hard techno, up to 2 points down and 3 up per mix. This
stretch breaks both. energycurve.app/tools/energy-curve

### LinkedIn

**ES.**
¿Cuánto puede bajar la energía entre dos temas antes de que la pista lo note?

No hay un número universal, y por eso el motor de EnergyCurve no usa uno solo.
Cada género tiene su tolerancia, fija y escrita en el código. En hard techno es
de 2 puntos hacia abajo y 3 hacia arriba por mezcla. En progressive, la subida
tolerada es de 1,5.

En el set real que venimos mirando, entre los temas 9 y 10 la energía cae de 8
a 5, y enseguida sube de 5 a 9. El motor lo dice así: «La energía cae 3 puntos
entre los temas 9 y 10. Una caída así puede vaciar la pista.»

Las reglas fijas tienen un costo: no se adaptan a cada DJ. A cambio, el mismo
set da siempre el mismo puntaje, y cada problema se puede rastrear hasta una
regla concreta.

https://energycurve.app/es

**EN.**
How far can energy drop between two tracks before the floor notices?

There's no universal number, so EnergyCurve's engine doesn't use one. Each
genre has its own tolerance, fixed and written in the code. In hard techno it's
2 points down and 3 up per mix; in progressive, the tolerated rise is 1.5.

In the real set we've been looking at, energy falls from 8 to 5 between tracks
9 and 10, then climbs from 5 to 9. The engine puts it this way: "Energy falls 3
points between tracks 9 and 10. Sudden drops like this can empty a dancefloor."

Fixed rules have a cost: they don't adapt to each DJ. In exchange, the same set
always gets the same score, and every problem traces back to one specific rule.

https://energycurve.app

> Fuente del dato de progressive: `GENRE_TRANSITION_TOLERANCE_V2` en
> `lib/product/strategy.ts` (`progressive: { rise: 1.5, drop: 2 }`). No sale
> del set de ejemplo: es una constante del motor.

---

## Semana 3: arrancar en 8-8-8

### Instagram: carrusel

| # | Texto (ES) | Texto (EN) | Imagen |
|---|---|---|---|
| 1 | Los tres primeros temas: 8, 8, 8. | The first three tracks: 8, 8, 8. | `03-problemas.svg` |
| 2 | «3 temas consecutivos quedan en la misma energía (posiciones 1, 2, 3). El set pierde impulso acá.» | "3 consecutive tracks sit at the same energy (positions 1, 2, 3). The set loses momentum here." | Texto solo, cita del motor |
| 3 | El set arranca más arriba de lo que pide la curva ideal (7) y termina más abajo (9 contra 9,5). | The set starts above what the ideal curve asks for (7) and ends below it (9 against 9.5). | `02-curva-del-set.svg` |
| 4 | Por eso el motor también marca: «El último tercio del set no supera en energía al primero — el viaje queda plano en conjunto.» | That's why the engine also says: "The last third of the set is not higher in energy than the first third — the journey stays flat overall." | Texto solo, cita del motor |
| 5 | Subpuntajes: forma 5,6 · dinámica 7,2 · cierre 6,7. Total: 6,3. | Sub-scores: shape 5.6 · dynamics 7.2 · ending 6.7. Total: 6.3. | `02-curva-del-set.svg` |
| 6 | Mirá dónde se te aplana el set. Gratis, sin cuenta. | See where your set goes flat. Free, no account. | Texto solo, con `energycurve.app` en el pie |

**Texto del post (ES).** Arrancar arriba se siente bien en la primera media
hora. Lo que el motor ve es que el último tercio no supera al primero: el set
no tiene adónde ir. Forma 5,6, dinámica 7,2, cierre 6,7.
energycurve.app/es/herramientas/curva-de-energia

**Texto del post (EN).** Starting high feels good for the first half hour.
What the engine sees is that the last third never rises above the first: the
set has nowhere to go. Shape 5.6, dynamics 7.2, ending 6.7.
energycurve.app/tools/energy-curve

### LinkedIn

**ES.**
Un número sin fuente es peor que no tener número.

En EnergyCurve, cada análisis dice de dónde salió la energía de cada tema: si
la puso el DJ, si se infirió del BPM o si se estimó por la posición en el set. Cuando un tema no tiene tonalidad, no lo contamos
como choque. Solo decimos que no sabemos.

En el set de ejemplo, la energía de los 11 temas sale de las etiquetas del DJ:
la cobertura da «measured», 11 de 11. Por eso podemos afirmar sin rodeos que
los tres primeros temas están en 8, 8, 8, y que el último tercio no supera al
primero.

Al producto le exigimos lo mismo que a este post: cada cifra con su fuente y
con sus límites.

https://energycurve.app/es

**EN.**
A number without a source is worse than no number.

Every EnergyCurve analysis says where each track's energy came from: the DJ's
own tag, an inference from BPM, or an estimate from its position in the set. When a track has no key, we don't count it as a clash. We
say we don't know.

In the example set, all 11 energies come from the DJ's tags: coverage reads
"measured", 11 of 11. That's what lets us state plainly that the first three
tracks sit at 8, 8, 8, and that the last third never rises above the first.

We hold the product to the same rule as this post: every figure with its
source and its limits.

https://energycurve.app

---

## Semana 4: el mismo set, tres notas

### Instagram: carrusel

| # | Texto (ES) | Texto (EN) | Imagen |
|---|---|---|---|
| 1 | Mismo set, mismo orden. Tres puntajes distintos. | Same set, same order. Three different scores. | `05-puntaje-por-contexto.svg` |
| 2 | Leído como opening: 3,4. Un opening pide arrancar bajo, y este set arranca en 8. | Read as an opening: 3.4. An opening wants a low start, and this set starts at 8. | `05-puntaje-por-contexto.svg` |
| 3 | Como main time: 6,3. Como closing: 6,2. | As main time: 6.3. As a closing: 6.2. | `05-puntaje-por-contexto.svg` |
| 4 | Lo que cambia es la curva ideal. En main time, de 7 a 9,5. | What changes is the ideal curve. For main time, 7 to 9.5. | `02-curva-del-set.svg` |
| 5 | Un buen set depende de en qué momento de la noche suena. | A good set depends on when in the night it plays. | Texto solo, con `energycurve.app` en el pie |

**Texto del post (ES).** El mismo set saca 3,4 como opening, 6,3 como main
time y 6,2 como closing. El orden no se tocó: lo que cambia es lo que pide cada
momento de la noche. energycurve.app/es

**Texto del post (EN).** The same set scores 3.4 as an opening, 6.3 as main
time and 6.2 as a closing. The order didn't change: what changes is what each
slot of the night asks for. energycurve.app

### LinkedIn

**ES.**
El puntaje de un set no es una propiedad del set. Depende de en qué momento de
la noche suena.

El motor de EnergyCurve tiene una curva ideal para cada contexto: opening,
main time y closing. El mismo set, en el mismo orden, da tres puntajes
distintos según contra cuál se lo compara.

El set de ejemplo saca 3,4 como opening, 6,3 como main time y 6,2 como
closing. Le queda mejor el main time, que es justamente donde se tocó.

Por eso, cuando importás un set, EnergyCurve te pregunta en qué momento lo vas a tocar.

https://energycurve.app/es

**EN.**
A set's score isn't a property of the set. It depends on when in the night it
plays.

EnergyCurve's engine has an ideal curve per slot: opening, main time, closing.
The same set, in the same order, gets three different scores depending on
which one it's held against.

The example set scores 3.4 as an opening, 6.3 as main time and 6.2 as a
closing. It fits main time best, which is where it was actually played.

That's why, when you import a set, EnergyCurve asks which slot you're playing.

https://energycurve.app

---

## Semana 5: dos choques de tonalidad al arranque

### Instagram: carrusel

| # | Texto (ES) | Texto (EN) | Imagen |
|---|---|---|---|
| 1 | Las 10 mezclas del set, leídas en la rueda de Camelot. | The set's 10 mixes, read on the Camelot wheel. | `06-transiciones.svg` |
| 2 | 5 armónicas, 3 saltos, 2 choques. | 5 harmonic, 3 jumps, 2 clashes. | `06-transiciones.svg` |
| 3 | Los dos choques están al principio: 7A → 1A y 1A → 12B. | Both clashes are at the start: 7A → 1A and 1A → 12B. | `06-transiciones.svg` |
| 4 | En el medio, el set se mueve bien: 7B, 7B, 7B, 6A, 5A, 5A. | In the middle the set moves well: 7B, 7B, 7B, 6A, 5A, 5A. | `01-tracklist.svg` |
| 5 | Si un tema no tiene tonalidad, no lo contamos como choque: solo decimos que no sabemos. | A track with no key isn't counted as a clash: we just say we don't know. | Texto solo |
| 6 | Mirá cuántos choques tiene tu set. Gratis, sin cuenta. | See how many clashes your set has. Free, no account. | Texto solo, con `energycurve.app` en el pie |

**Texto del post (ES).** De las 10 mezclas de este set, 5 son armónicas, 3 son
saltos en la rueda y 2 chocan, las dos en los tres primeros temas. La
herramienta gratis cuenta los choques de tu set:
energycurve.app/es/herramientas/curva-de-energia

**Texto del post (EN).** Of this set's 10 mixes, 5 are harmonic, 3 are jumps
on the wheel and 2 clash, both within the first three tracks. The free tool
counts your set's clashes: energycurve.app/tools/energy-curve

> Nota para quien edite: la tabla de la imagen `06-transiciones.svg` usa los
> nombres de la tabla de transiciones del producto («Energy Boost ++»,
> «Energy Drop -»). Son nombres de **movimiento en la rueda**, no de energía:
> la mezcla 9 → 10 se llama «Energy Boost ++» aunque la energía del tema baje
> de 8 a 5. Si eso confunde en la slide, usá sólo las slides 2 y 3, que
> hablan de choques. La lectura mezcla por mezcla, con el tema que encajaría
> mejor, es PRO+ en el producto (`transition_suggestions`). La herramienta
> gratis da el conteo de choques.

### LinkedIn

**ES.**
«Unknown no es clash.»

Es una de las reglas que más discutimos al construir el motor de armonía de
EnergyCurve. Muchas librerías tienen temas sin tonalidad cargada. Si
contáramos cada uno como choque, la mitad de los sets saldría marcada en rojo,
y el DJ aprendería a no mirar la advertencia.

Así que el motor solo cuenta las mezclas en las que conoce las dos
tonalidades. En el set de ejemplo son las 10: 5 armónicas, 3 saltos en la
rueda y 2 choques, los dos al arranque (7A → 1A y 1A → 12B).

Preferimos decir menos cosas, pero que sean ciertas.

https://energycurve.app/es

**EN.**
"Unknown is not a clash."

It's one of the rules we argued about most while building EnergyCurve's
harmony engine. Plenty of libraries have tracks with no key tagged. Counting
each as a clash would paint half of all sets red, and teach DJs to ignore the
warning.

So the engine only counts mixes where it knows both keys. In the example set
that's all 10: 5 harmonic, 3 jumps on the wheel, 2 clashes, both at the start
(7A → 1A and 1A → 12B).

We'd rather say fewer things that are true.

https://energycurve.app

---

## Semana 6: reordenar sin IA

### Instagram: carrusel

| # | Texto (ES) | Texto (EN) | Imagen |
|---|---|---|---|
| 1 | Los mismos 11 temas, en otro orden: de 6,3 a 9,1. | Same 11 tracks, a different order: 6.3 to 9.1. | `08-antes-y-despues.svg` |
| 2 | El orden sugerido no usa IA. Es una búsqueda heurística contra la curva ideal, que cuida la tonalidad. | The suggested order uses no AI. It's a heuristic search against the ideal curve that also watches the keys. | `07-orden-sugerido.svg` |
| 3 | El orden: 10, 2, 3, 6, 1, 5, 4, 9, 8, 7, 11. | The order: 10, 2, 3, 6, 1, 5, 4, 9, 8, 7, 11. | `07-orden-sugerido.svg` |
| 4 | No es magia: el tema 10 pasa a abrir el set y el motor lo sigue marcando como fuera de rango. Y los 2 choques de tonalidad siguen ahí. | It isn't magic: track 10 now opens the set and the engine still flags it as out of range. The 2 key clashes are still there too. | `07-orden-sugerido.svg` |
| 5 | Es una sugerencia, no una orden: qué tocar lo decidís vos. | It's a suggestion, not an order: what you play is your call. | Texto solo |
| 6 | El orden sugerido y el export a Rekordbox, Traktor y M3U8 son gratis, en todos los planes. | The suggested order and export to Rekordbox, Traktor and M3U8 are free, on every plan. | Texto solo, con `energycurve.app` en el pie |

**Texto del post (ES).** Mismos temas, otro orden: 6,3 → 9,1. Sin IA: es una
búsqueda heurística contra la curva ideal que además cuida la tonalidad. No
arregla todo, y lo decimos: el tema 10 sigue fuera de rango y quedan 2 choques.
El orden sugerido y el export a tu software son gratis. energycurve.app/es

**Texto del post (EN).** Same tracks, a different order: 6.3 → 9.1. No AI:
it's a heuristic search against the ideal curve that also watches the keys. It
doesn't fix everything, and we say so: track 10 is still out of range and 2
clashes remain. The suggested order and export to your DJ software are free.
energycurve.app

### LinkedIn

**ES.**
Qué cobramos, qué no y por qué.

EnergyCurve tiene dos formas de reordenar un set. La heurística busca el orden
que mejor sigue la curva ideal y cuida la tonalidad. Es determinista, no nos
cuesta nada por uso y es gratis en todos los planes. La otra usa IA: cada
ordenación es una llamada a un modelo con costo variable, así que el plan
gratis tiene una por mes, PRO tres y PRO+ sin límite.

En el set de ejemplo, la heurística lleva el puntaje de 6,3 a 9,1. El motor lo
explica así: «El orden sugerido sigue la curva ideal de main time manteniendo
8 de 10 transiciones compatibles en la rueda de Camelot — mezclas más suaves,
de tonalidad en tonalidad.» No lo arregla todo: el tema de energía 5 pasa a
abrir el set y el motor lo sigue marcando.

Tampoco cobramos el export a Rekordbox, Traktor o M3U8. Si no podés llevar el
orden corregido a la cabina, el análisis no te sirve de nada.

PRO cuesta USD 9,99 por mes y PRO+, USD 19,99.

https://energycurve.app/es/pricing

**EN.**
What we charge for, what we don't, and why.

EnergyCurve has two ways to reorder a set. The heuristic one searches for the
order that best follows the ideal curve while watching the keys. It's
deterministic, costs us nothing per use, and is free on every plan. The other
uses AI: every ordering is a call to a model with a variable cost, so the free
plan gets one a month, PRO three, and PRO+ unlimited.

On the example set, the heuristic takes the score from 6.3 to 9.1. The engine
explains it like this: "Suggested order follows the ideal main time curve while
keeping 8 of 10 transitions compatible on the Camelot wheel — smoother blends,
key to key." It doesn't fix everything: the energy-5 track moves to the opening
slot, and the engine still flags it there.

We don't charge for export to Rekordbox, Traktor or M3U8 either. If you can't
take the fixed order back to the booth, the analysis is worthless.

PRO is US$9.99 a month and PRO+ US$19.99.

https://energycurve.app/pricing

> Fuente de «PRO tres, PRO+ sin límite»: `PLAN_LIMITS.aiOrderingsPerMonth` en
> `lib/product/plans.ts` (free 1, pro 3, pro_plus `null` = ilimitado).

---

## Lo que este kit no dice, a propósito

- **Que detectamos la tonalidad del audio.** `key_detection` está en
  `planned`. Lo que sí existe en PRO es el BPM detectado del audio.
- **Nada de B2B.** El registro dice `shipped`, pero los destacados de PRO+ en
  `/pricing` todavía lo muestran como «soon». Mientras las dos fuentes no
  coincidan, mejor no nombrarlo.
- **Las frases de los temas 6 y 8** (ver arriba).
- **«Set demasiado corto».** El análisis del orden sugerido marca
  `set_too_short`, pero sólo porque el reorden se puntúa sin las duraciones
  reales y estima 3 minutos por tema. El set original dura 51 minutos medidos.
  Lo anotamos como hallazgo en el PR. No es algo para publicar.
- **Nombres de artistas en el texto.** Los temas son de artistas reales y
  aparecen en la imagen `01-tracklist.svg` como crédito. Los textos critican el
  orden del set, que es de Robertino, y no los temas. Por eso hablan de
  «tema 10» y no de su artista.

## Supuestos

- Supuesto: se publica en los dos idiomas. Cada pieza tiene versión ES (con
  voseo) y EN. Si la cuenta va a ser de un solo idioma, se usa una columna y
  listo.
- Supuesto: los posts de LinkedIn salen del perfil personal de Robertino, en
  primera persona del plural («construimos»). No hay página de empresa
  declarada en `lib/seo.ts`.
- Supuesto: Instagram es `@energycurve.app`, el perfil que figura en el
  `sameAs` de `lib/seo.ts`.
- Supuesto: el orden de las semanas es el de este documento. Cada semana se
  entiende sola, salvo la 1, que presenta el set.
