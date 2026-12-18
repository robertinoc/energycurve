# SEO-E25: borradores de menciones — diciembre 2026

**16/12/2026, lote del 16/12, tarea 11.** SEO-E25 (`docs/seo/SEO-PLAN.md`,
fase 4) pide un programa de menciones: un artículo invitado por mes en medios
de DJs (en inglés y en español) y cuatro respuestas por mes en comunidades
(r/DJs, r/Beatmatch, grupos en español), cada pieza registrada en
`docs/seo/mentions-log.md`. La regla del plan, que acá se repite porque es la
que manda: **Claude redacta, Robertino aprueba cada texto antes de mandarlo.**

Este documento son los borradores. **No se mandó, no se publicó y no se abrió
nada**: ningún mail, ningún post, ninguna cuenta. Cada pieza lleva la marca
«BORRADOR SIN APROBAR» y la conserva hasta que Robertino la apruebe; la fecha de
aprobación y la de envío van en `docs/seo/mentions-log.md`, no acá.

## Las reglas con las que se escribió

- **Útil primero.** El hito de E25 son menciones *ganadas*. Una respuesta que
  sólo existe para dejar un enlace es spam en cualquier comunidad, y la tiran
  los moderadores o los votos. De las diez respuestas, **siete no nombran
  EnergyCurve**; las tres que sí, lo hacen porque la pregunta es justo lo que
  una herramienta gratuita resuelve, y declaran la relación.
- **Declarar siempre.** Quien responde es parte del equipo. Toda pieza que
  nombra EnergyCurve lo dice en la misma respuesta («I work on it» / «laburo
  en eso»). Sin cuentas de terceros, sin reseñas propias disfrazadas.
- **Sin cifras sin fuente, sin testimonios, sin «el único».** Ninguna pieza
  trae usuarios, precisión, porcentajes ni citas de DJs. Tampoco la frase del
  FAQ de la landing de que EnergyCurve «es el único» que analiza el set
  entero (la landing y el FAQ dejaron de decirla el 17/12/2026, fila 53): desde la relectura del 07/12 (`competitor-facts-2026-12-07.md`)
  Mixed In Key Pro sugiere el tema siguiente por tonalidad y energía, y SetFlow
  dice que entrega el set «scored out of 100». En un medio la va a leer gente
  que usa esas herramientas.
- **Preguntas genéricas.** La «pregunta tipo» de cada respuesta es una
  paráfrasis de algo que se pregunta seguido, no la copia del post de una
  persona. Antes de contestar hay que buscar el hilo real y adaptar la
  respuesta a lo que esa persona preguntó.
- **Sin datos de contacto.** Los medios van con su nombre y su sitio; las
  direcciones de redacción se buscan en el sitio de cada uno el día de mandar.

## Qué se puede decir del producto (verificado hoy)

Contra `lib/product/capabilities.ts` (`status`) y el pricing de
`lib/content/site-copy.ts`, en `origin/main` del 16/12 (`654b952`). Si algo de
esto cambia, las piezas que lo usan cambian.

| Se puede decir | De dónde |
|---|---|
| Hay un plan gratis sin límite de tiempo y sin tarjeta | `pricing.plans[free]`, `questionsBody` |
| Gratis: 3 playlists activas, import de todos los formatos (incluidos archivos de audio), análisis completo (score del set de 1 a 10, curva, marcadores), arreglos ilimitados, export nativo (XML de Rekordbox, NML de Traktor, M3U8) más CSV y TXT | `CAPABILITIES` con `minPlan: "free"`, todos `shipped` |
| El export nativo es gratis en todos los planes, para siempre | `native_export`, `AGENTS.md` |
| El analizador de curva de `/tools/energy-curve` (y `/es/herramientas/curva-de-energia`) funciona sin cuenta, en el navegador, sin subir el archivo | `lib/content/tools-copy.ts` |
| El conversor Traktor ↔ Rekordbox (`.nml` ↔ `.m3u8`) es gratis, sin cuenta, y mantiene orden y rutas; **no** pasa cues, loops, beatgrids ni el BPM/tonalidad de Traktor | `lib/content/playlist-converter-copy.ts` |
| El audio no sale de la computadora: los tags se leen en el navegador | `hero.support`, FAQ |
| Un tema sin energía, BPM o tonalidad se analiza igual: valor manual, tag, estimación por BPM y género, estimación por posición; cada valor dice de qué fuente vino | FAQ de la landing |
| PRO US$9,99/mes o US$99/año: BPM leído del audio en el navegador, planificación por horario de slot, curvas con nombre, planificado vs. tocado, historial de versiones, set sheet imprimible, partir una lista larga en sets de alrededor de una hora | `PLAN_PRICING`, `CAPABILITIES` `pro` + `shipped` |
| PRO+ US$19,99/mes o US$199/año: modo residencia, compartir un set con otro DJ (lo ve y sugiere; el otro no necesita plan), comparar dos sets, Gig Mode offline, librería global, completar BPM y tonalidad por nombre, transiciones sugeridas, ordenamiento con IA ilimitado | ídem, `pro_plus` |
| Lo opera StageLink LLC | `OPERATING_COMPANY` |

| **No** se puede decir | Por qué |
|---|---|
| Que detecta la tonalidad del audio | `key_detection: planned` — «Pronto» en `/pricing` |
| Energy Model v3 | `energy_model_v3: planned` |
| Armar un set B2B/B3B entre varios DJs a la vez | El bullet de PRO+ es `soon: true`; lo que existe es compartir y sugerir, con un solo editor por vez |
| Cue points sugeridos | Se sacaron de `/pricing` el 01/11/2026 |
| Soporte de Serato | El FAQ lo pone en el roadmap |
| Que el score «acierta», «mejora X %» o algo medido contra pistas reales | No hay medición publicada |

---

## Parte 1 — Tres propuestas de artículo invitado

Cada propuesta va en inglés y en español: la versión del idioma del medio es la
que se manda; la otra es para que Robertino la lea y la apruebe en su idioma.
Ninguna nombra EnergyCurve en el cuerpo del artículo como solución: el
artículo tiene que servir aunque el lector nunca lo abra. La mención va en la
bio del autor, que es donde los medios la esperan.

**Lo que no se verificó de los medios:** que hoy acepten artículos de afuera,
salvo DJ TechTools (abajo). Ni las tarifas, ni los plazos, ni a quién se
manda. Eso se mira en el sitio de cada uno el día del envío.

### Propuesta 1 — DJ TechTools (djtechtools.com) — **BORRADOR SIN APROBAR**

Medio en inglés, de técnica y equipamiento. Su página de escritores
(`djtechtools.com/about/writers/`, leída el 16/12) dice que acepta propuestas de
autores invitados «on a rolling basis» y pide que el pitch diga título,
problema, por qué importa, cómo se resuelve y qué se lleva el lector. Esa
página **no dice nada** sobre autores que trabajan en un producto: por eso la
relación va declarada en la primera línea del pitch, no en la bio.

**EN (to send)**

- **Title:** What actually survives when you move a playlist between Traktor
  and Rekordbox
- **The problem:** DJs switching software, or playing a venue with the other
  setup, export a playlist and find the order arrives but their cues, loops,
  grids and key/BPM analysis do not. Most guides stop at "File → Import".
- **Why it matters:** Prep time goes into the analysis, not the list. Knowing
  in advance what travels and what has to be redone decides whether a
  last-minute switch is ten minutes or an evening.
- **How the article answers it:**
  1. What a playlist file is: an ordered list of file paths, plus duration,
     artist and title. That is what both `.nml` and `.m3u8` carry.
  2. Where the rest lives: cue points, loops, beatgrids and analysed key/BPM
     sit in each program's own library, not in the playlist file.
  3. The path problem: Traktor writes a location as volume + folder chain +
     filename; an `.m3u8` wants one absolute path. Why a track "goes missing"
     when the disk name changes.
  4. Step by step, both directions, with the menu paths.
  5. Keeping your own data: tags written into the file itself (comment,
     grouping) travel with the audio; library-only data does not.
  6. A checklist for the night before.
- **Takeaways:** a pre-switch checklist; which fields to write into the file
  if you want them to survive; how to read a "track not found" after import.
- **Disclosure, first line of the email:** I work on EnergyCurve, a DJ set
  analysis tool operated by StageLink LLC, which includes a free Traktor ↔
  Rekordbox playlist converter. The article does not depend on it and can run
  without naming it; the bio line is the only mention I'd ask for.
- **Why it serves DJ TechTools:** it is the "help, inform or teach" test their
  guide asks for, it is evergreen (every software switch raises it), and it
  links naturally to their own coverage of both programs.

**ES (para leer)**

- **Título:** Qué sobrevive de verdad cuando pasás una playlist entre Traktor
  y Rekordbox
- **El problema:** el DJ que cambia de software, o toca en un club con el otro,
  exporta la playlist y descubre que llega el orden pero no sus cues, loops,
  grids ni la tonalidad y el BPM analizados. Casi todas las guías terminan en
  «Archivo → Importar».
- **Por qué importa:** el tiempo de preparación está en el análisis, no en la
  lista. Saber antes qué viaja y qué hay que rehacer decide si un cambio de
  último momento son diez minutos o una noche.
- **Esquema:** qué es un archivo de playlist (rutas en orden, más duración,
  artista y título); dónde vive todo lo demás (la librería de cada programa);
  el problema de las rutas (volumen + carpetas + archivo contra una ruta
  absoluta); paso a paso en los dos sentidos; qué datos escribir en el archivo
  para que viajen; un checklist para la noche anterior.
- **Declaración, primera línea del mail:** trabajo en EnergyCurve, una
  herramienta de análisis de sets que opera StageLink LLC y que tiene un
  conversor gratis de Traktor a Rekordbox. El artículo no depende de él; la
  única mención que pediría es la de la bio.
- **Por qué le sirve al medio:** pasa la prueba de su guía (ayudar, informar o
  enseñar), no vence, y se cruza con lo que ya publicaron de los dos programas.

### Propuesta 2 — Digital DJ Tips (digitaldjtips.com) — **BORRADOR SIN APROBAR**

Medio en inglés, de formación para DJs que empiezan o están creciendo.
**No se encontró una página pública de colaboraciones** (búsqueda del 16/12):
antes de mandar, mirar su página de contacto. Si no toman autores invitados,
esta propuesta pasa a We Are Crossfader (wearecrossfader.co.uk), el otro medio
de formación que nombra el plan, sin cambios de ángulo.

**EN (to send)**

- **Title:** The warm-up set is a different job: planning energy for the first
  hour of the night
- **Angle:** most set-building advice is written for peak time. The opener's
  job is the opposite — hold the room, leave headroom for the next DJ — and
  the classic mistakes (playing your biggest tracks, climbing too fast, a
  sudden drop when you realise it) are ordering mistakes, not track-selection
  mistakes.
- **Outline:**
  1. What a warm-up is for, and what the headliner expects to inherit.
  2. Thinking in shape, not in tracks: a slow climb with plateaus vs. a ramp.
  3. Energy jumps: why a big step between two tracks reads as a mistake even
     when both tracks are good, and how to soften it (a bridge track, a key
     that sits close on the Camelot wheel, a tempo move in small steps).
  4. Peaks in the wrong place: spotting the track that would be the high
     point of your set and asking whether it belongs in the first hour at all.
  5. Using your existing tags: per-track energy ratings (from Mixed In Key or
     your own) as a rough map, and their limit — they describe the track, not
     what it does after the one before.
  6. A ten-minute pre-gig check on paper: write the energy of each track in
     order and look at the line it draws.
- **Author bio (the only mention):** "… works on EnergyCurve, a DJ set
  analysis tool by StageLink LLC."
- **Why it serves Digital DJ Tips:** it answers a question their readers reach
  early (their first opening slot), it is practical and software-agnostic, and
  the paper method in step 6 works with no tool at all.

**ES (para leer)**

- **Título:** El warm-up es otro trabajo: planificar la energía de la primera
  hora de la noche
- **Ángulo:** casi todo el consejo sobre armar sets está escrito para el peak
  time. El trabajo del que abre es el contrario —sostener la pista y dejarle
  margen al siguiente—, y los errores clásicos (tocar tus mejores bombas,
  subir demasiado rápido, una caída brusca cuando te das cuenta) son errores
  de orden, no de selección.
- **Esquema:** para qué sirve un warm-up y qué espera heredar el headliner;
  pensar en la forma y no en los temas; los saltos de energía y cómo
  suavizarlos (un tema puente, una tonalidad vecina en la rueda Camelot, el
  tempo en pasos chicos); el pico mal ubicado; usar los tags que ya tenés y su
  límite (describen el tema, no lo que hace después del anterior); un chequeo
  en papel de diez minutos antes de salir.
- **Bio (la única mención):** «… trabaja en EnergyCurve, una herramienta de
  análisis de sets de DJ de StageLink LLC».
- **Por qué le sirve al medio:** responde una pregunta que sus lectores tienen
  temprano (el primer opening), es práctica, no depende de ningún software, y
  el método en papel funciona sin herramienta.

### Propuesta 3 — DJ Mag España — **BORRADOR SIN APROBAR**

Edición española de DJ Mag (desde 2010, según la propia DJ Mag). Si no toma
colaboraciones de este tipo, la alternativa en español que nombra el plan es
Vicious Magazine (viciousmagazine.com). **No se verificó** que ninguna de las
dos publique artículos de autores externos ni cuál es su sitio de colaboración:
la búsqueda del 16/12 no encontró página de colaboradores de ninguna.

**ES (para mandar)**

- **Título:** Antes de tocar, no después: cómo revisar el orden de un set la
  noche anterior
- **Ángulo:** el DJ revisa el set cuando ya lo tocó: escucha la grabación y ve
  dónde se le cayó la pista. Casi todo eso se ve antes, mirando el orden y no
  los temas. Un método para hacer esa revisión con lo que ya tenés en
  Rekordbox o Traktor.
- **Esquema:**
  1. Por qué un set de temas buenos puede funcionar mal: el problema es la
     secuencia.
  2. Tres cosas que se ven en una lista sin escucharla: saltos de energía
     grandes entre un tema y el siguiente, choques de tonalidad, y el pico
     puesto donde no va según el horario que te tocó.
  3. Cómo leer la energía que ya tenés anotada (comentario, grouping) y qué
     hacer con los temas que no la tienen.
  4. Arreglar con el mínimo movimiento: mover un tema, no rehacer el set.
  5. Volver a llevar el orden nuevo a la cabina sin perder la preparación.
  6. Después de la noche: comparar lo que planeaste con lo que tocaste.
- **Bio (la única mención):** «… trabaja en EnergyCurve, una herramienta de
  análisis de sets de DJ de StageLink LLC».
- **Por qué le sirve al medio:** contenido práctico en español, para DJs que
  tocan, en un medio que hoy publica sobre todo noticias, entrevistas y
  sesiones; no vence y no es la nota de un producto.

**EN (to read)**

- **Title:** Before you play, not after: how to check a set's order the night
  before
- **Angle:** DJs review a set after playing it, listening back for where the
  floor dropped. Most of that is visible beforehand, in the order rather than
  the tracks. A method for that check with what's already in Rekordbox or
  Traktor.
- **Outline:** why a set of good tracks can still work badly; three things a
  list shows without listening (big energy jumps, key clashes, a peak in the
  wrong place for your slot); reading the energy you already tagged and what
  to do with untagged tracks; fixing with the smallest move; getting the new
  order back into the booth; afterwards, planned vs. played.
- **Bio (only mention):** "… works on EnergyCurve, a DJ set analysis tool by
  StageLink LLC."
- **Why it serves the outlet:** practical Spanish-language content for working
  DJs, alongside news, interviews and mixes; evergreen, and not a product
  piece.

---

## Parte 2 — Diez respuestas para comunidades

Antes de cada una: **leer las reglas vigentes del subreddit o del grupo** sobre
autopromoción. No se verificaron hoy. Si las reglas prohíben nombrar una
herramienta propia aunque se declare, las respuestas 3, 6 y 9 se publican sin
el último párrafo, o no se publican.

Formato: la pregunta tipo (paráfrasis, no copia), dónde encaja, la respuesta,
y si menciona EnergyCurve.

### Respuesta 1 — **BORRADOR SIN APROBAR**

- **Dónde:** r/DJs o r/Beatmatch · inglés
- **Pregunta tipo:** "I've got my first opening slot. How do I avoid playing
  too hard too early?"
- **Menciona EnergyCurve:** no

> The opener's job is to hand over a room that's warm, not tired. A few things
> that help:
>
> - Pick your *last* track first. It's the one the headliner inherits, so it
>   sets the ceiling. Everything before it should sit at or below it.
> - Leave out your biggest records. If a track is the moment of your night,
>   it probably belongs to the next DJ's hour.
> - Climb in steps, with plateaus. Three or four tracks at one level, then a
>   small step up, reads as a journey. A constant ramp gets you to peak-time
>   energy by the second half of your set.
> - Watch the tempo too. Small BPM moves over several tracks are invisible;
>   one big jump isn't.
> - Ask the promoter or the headliner what they open with. Ending close to
>   their first track is the cleanest handover there is.

### Respuesta 2 — **BORRADOR SIN APROBAR**

- **Dónde:** r/DJs · inglés
- **Pregunta tipo:** "Is Mixed In Key's energy level the same as the energy of
  my set?"
- **Menciona EnergyCurve:** no

> No — they answer different questions. Mixed In Key's 1–10 is a rating per
> track: how danceable that record is on its own. The energy of a *set* is
> about the order: whether those numbers rise and fall in a way that makes
> sense for your slot.
>
> A list of tracks all rated 8 or 9 can still be a bad set, because there's
> nowhere to go: no build, no release. And a 5 can be the right track if it
> comes after a peak and gives people a breather.
>
> A practical way to use the per-track numbers: write them down in play order
> and look at the line. Big steps between neighbours, long flat stretches and
> a high point in the wrong part of the night are all visible before you've
> played a note.

### Respuesta 3 — **BORRADOR SIN APROBAR**

- **Dónde:** r/DJs o r/Traktor · inglés
- **Pregunta tipo:** "Switching from Traktor to Rekordbox. Can I keep my
  playlists?"
- **Menciona EnergyCurve:** sí, al final y declarado

> Your playlists, yes. Your analysis, no — that's the part people don't expect.
>
> A playlist file is just an ordered list of file paths (plus artist, title
> and duration). Cue points, loops, beatgrids and Traktor's key/BPM live in
> Traktor's library, not in the playlist, so they don't come across. Rekordbox
> will analyse the tracks again when it imports them.
>
> Steps: in Traktor, right-click the playlist → Export Playlist. That gives you
> an `.nml`. Convert it to `.m3u8`, then in Rekordbox: File → Import → Import
> playlist, and pick the `.m3u8`. The files must still be where the
> paths say: same disk, same disk name. A track it can't find is skipped.
>
> If you want something to survive, write it into the file itself: a comment
> or grouping tag travels with the audio.
>
> Disclosure: I work on EnergyCurve, which has a free converter for exactly
> this (`.nml` ↔ `.m3u8`, no account, runs in your browser, nothing uploaded):
> energycurve.app/tools/traktor-rekordbox-converter — it keeps the order and
> paths, and the same limits above apply to it.

### Respuesta 4 — **BORRADOR SIN APROBAR**

- **Dónde:** r/Beatmatch · inglés
- **Pregunta tipo:** "What's the Camelot wheel and do I have to mix in key?"
- **Menciona EnergyCurve:** no

> The Camelot wheel is a way of writing musical keys as a number and a letter
> (8A, 8B…) so you can see which keys sit next to each other without knowing
> music theory. Same number, or one step around the wheel, or switching
> between A and B on the same number: those usually blend without clashing.
>
> You don't *have* to mix in key. Short blends, drums-only intros and big
> breakdowns hide a lot. It matters most on long blends where two melodies
> play together.
>
> Two things that catch people out: your key tags may be wrong (different
> software disagrees, so spot-check by ear), and changing tempo with key lock
> off shifts the key too — a big pitch move can turn a "compatible" pair into a
> clash.

### Respuesta 5 — **BORRADOR SIN APROBAR**

- **Dónde:** r/DJs · inglés
- **Pregunta tipo:** "How much do you plan a set? I either over-plan or wing
  it."
- **Menciona EnergyCurve:** no

> Something in between that works for a lot of people: plan the shape, not the
> tracklist.
>
> - Decide three or four waypoints: where you start, where you want to be at
>   the halfway mark, your high point, and how you hand over.
> - For each stretch between waypoints, pull a small crate of candidates
>   (more than you need).
> - On the night you pick from the crate based on the room, but you always
>   know which direction you're heading.
>
> That way reading the crowd doesn't mean losing the arc, and a strict list
> doesn't stop you reacting. After the gig, compare what you planned with what
> you actually played: the places you deviated tell you a lot about your
> planning.

### Respuesta 6 — **BORRADOR SIN APROBAR**

- **Dónde:** r/DJs · inglés
- **Pregunta tipo:** "Is there a way to see if my set's order makes sense
  before I play it?"
- **Menciona EnergyCurve:** sí, declarado

> The low-tech way works: list the tracks in order with an energy number for
> each (your own 1–10, or Mixed In Key's if you use it) and draw the line.
> Look for three things:
>
> 1. big jumps between two neighbouring tracks,
> 2. key clashes between neighbours,
> 3. your high point sitting in the wrong part of the slot (a peak in the
>    first twenty minutes of a warm-up, say).
>
> Disclosure: I work on EnergyCurve, which does that drawing for you. There's
> a free version with no account at energycurve.app/tools/energy-curve — you
> drop in a Rekordbox or Traktor export (or paste a tracklist), it shows the
> curve, a score for the set and what it found, and the file is read in your
> browser, not uploaded. Tracks with no energy tag get an estimate, and it
> tells you which values are estimates.

### Respuesta 7 — **BORRADOR SIN APROBAR**

- **Dónde:** r/DJs · inglés
- **Pregunta tipo:** "I have a weekly residency. How do you avoid playing the
  same set every week?"
- **Menciona EnergyCurve:** no

> Keep a record of what you actually played, not what you planned. A dated
> playlist per night, exported or written down, is enough.
>
> Before each night, look at the last two or three sets at that venue and mark
> anything that appeared in all of them. Those are the tracks the regulars are
> hearing every week. Keep one or two if they're your signature; rotate the
> rest.
>
> Also rotate the shape, not just the tracks: if you always peak at the same
> point of the night, it feels like the same set even with new records.

### Respuesta 8 — **BORRADOR SIN APROBAR**

- **Dónde:** grupos o subreddits de DJs en español · español rioplatense
- **Pregunta tipo:** «¿Cómo arranco un warm-up sin quemar la pista?»
- **Menciona EnergyCurve:** no

> El que abre tiene que entregar una pista tibia, no cansada. Lo que a mí me
> sirve:
>
> - Elegí primero el *último* tema: es el que hereda el que viene, y marca el
>   techo. Todo lo anterior va por debajo.
> - Dejá afuera tus bombas. Si un tema es el momento de la noche,
>   probablemente sea de la hora del otro DJ.
> - Subí en escalones, con mesetas: tres o cuatro temas en un nivel y después
>   un paso chico. Una rampa constante te deja en peak time a la mitad del set.
> - Ojo con el tempo: mover el BPM de a poco en varios temas no se nota; un
>   salto grande, sí.
> - Preguntale al que sigue con qué arranca. Terminar cerca de su primer tema
>   es el pase más limpio que hay.

### Respuesta 9 — **BORRADOR SIN APROBAR**

- **Dónde:** grupos o subreddits de DJs en español · español rioplatense
- **Pregunta tipo:** «Mis temas no tienen BPM ni tonalidad en los tags. ¿Cómo
  armo el set?»
- **Menciona EnergyCurve:** sí, al final y declarado

> Primero, que lo analice tu software: Rekordbox y Traktor calculan BPM y
> tonalidad al analizar la librería, y lo guardan en su base. Para que viaje
> con el archivo (y lo lea otro programa), tenés que escribirlo en los tags.
>
> Segundo, revisá a oído los que vas a mezclar largo: los programas no siempre
> coinciden en la tonalidad, y un tag equivocado te hace confiar en una mezcla
> que choca.
>
> Para la energía no hay estándar: anotala vos (un número del 1 al 10 en el
> comentario o en el grouping alcanza) y mantené el mismo criterio en toda la
> librería.
>
> Aclaro que trabajo en EnergyCurve: ahí un tema sin datos se analiza igual —
> usa tu valor manual, si no el tag, si no una estimación por BPM y género, y
> marca cuál es estimado. El análisis es gratis y el audio no se sube, se leen
> los tags en tu navegador. La tonalidad leída del audio todavía no está; el
> BPM leído del audio es del plan PRO.

### Respuesta 10 — **BORRADOR SIN APROBAR**

- **Dónde:** grupos o subreddits de DJs en español · español rioplatense
- **Pregunta tipo:** «Me tocó un set de tres horas. ¿Lo armo como uno solo o
  por partes?»
- **Menciona EnergyCurve:** no

> Por partes, pero pensando en el todo. Lo que suele funcionar:
>
> - Partilo en bloques de alrededor de una hora, cada uno con su propia
>   forma: el primero de entrada, el del medio con el pico, el último de
>   salida (o de pico sostenido, si cerrás la noche).
> - Cada bloque tiene que terminar en un punto desde el que el siguiente pueda
>   arrancar sin un salto: pensá los pases entre bloques como si fueran entre
>   dos DJs.
> - Armá cada bloque con más temas de los que necesitás: tres horas son
>   largas, y vas a leer a la gente sobre la marcha.
> - Dejá un par de lugares para bajar. Tres horas arriba cansan a la pista y a
>   vos.

---

## Lo que falta para que esto cuente

1. **Robertino:** leer y aprobar (o corregir) cada pieza. ~45 min para las
   trece.
2. **Robertino:** confirmar en el sitio de cada medio que toman colaboraciones
   y a dónde se manda. ~20 min.
3. Enviar o publicar **desde sus cuentas**, una pieza por vez, y anotar cada
   una en `docs/seo/mentions-log.md` (fecha, dónde, enlace, si quedó la
   mención). El hito del plan (≥3 menciones ganadas para el 7/12) ya venció sin
   ninguna: este lote no lo cumple, sólo deja lo redactado.
