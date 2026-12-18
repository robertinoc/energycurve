# Auditoría de flujos: Anthropic y Sentry

**16/12/2026 · lote del 16/12, tarea 18.** Documento interno. Leído del código
de `origin/main` en `654b952`, no de los documentos que lo describen. No es
asesoramiento legal.

Qué se hizo: leer cada lugar del código que llama a Anthropic o a Sentry,
anotar campo por campo qué sale, y compararlo con lo que dicen la política de
privacidad publicada, la página de subencargados, el RoPA y el mapa de
transferencias. Dos tests fijan lo que sale, para que este documento no pueda
quedar atrás del código sin que algo se ponga rojo:

- `tests/anthropic-payload-shape.test.ts` corre la ruta real con el SDK
  reemplazado por un espía (no hay llamada a la API) y compara contra listas
  exactas: los campos del request, las opciones del cliente, los campos del
  mensaje y los de cada tema. Además exige que cada campo que sale esté
  nombrado, entre comillas invertidas, en la tabla de §1 de este documento, y
  que ningún dato identificable del set (nombre, local, descripción, ruta del
  archivo con la carpeta del usuario, comentarios, uuids, mail) aparezca en lo
  que se manda.
- `tests/sentry-no-pii.test.ts` (extendido) lee los bytes que salen hacia
  Sentry: exige la lista exacta de campos de primer nivel (sin `user`, sin
  `request`, sin `breadcrumbs`) y que un mail dentro del mensaje de la
  excepción no salga.

---

## 1. Anthropic: qué sale, campo por campo

Hay **un solo** lugar del código que llama a Anthropic: la ordenación
inteligente, `app/api/playlists/[id]/smart-order/route.ts`. Ningún otro
módulo importa `@anthropic-ai/sdk` (las demás menciones son textos del
backstage, de la política y de tests). Se llama sólo cuando el DJ aprieta
«Ordenación inteligente», el set tiene género y contexto, no hay una respuesta
en caché para ese mismo set, y queda cupo del mes.

Las líneas son de `route.ts` salvo que se diga otra cosa.

| Campo | ¿Sale? | En qué forma | Dónde |
|---|---|---|---|
| `tracks[].title` | **Sí** | El título del tema tal como está guardado (`tracks.name`): de la librería de Rekordbox/Traktor, de los tags del archivo o tipeado | 540, 338-341 |
| `tracks[].artist` | **Sí** | El artista, igual (`tracks.artist`) | 541, 338-341 |
| `tracks[].bpm` | **Sí** | Número o `null` (`tracks.bpm`) | 542 |
| `tracks[].key` | **Sí** | La tonalidad guardada (`tracks.musical_key`), o `null` | 543 |
| `tracks[].energy` | **Sí** | El puntaje de energía que calculó nuestro motor (`resolveTrackEnergies`), no un dato del usuario | 533-537, 544 |
| `tracks[].id` | **Sí, como alias** | La posición 1, 2, 3… como texto. El uuid del tema **no** sale: se traduce de vuelta del lado nuestro | 282, 339 |
| `genre` | **Sí** | La etiqueta del género del set (`GENRE_LABELS`, p. ej. «Techno») | 630, 336 |
| `context` | **Sí** | La etiqueta en inglés del contexto («opening», «main time», «closing») | 628-629, 335 |
| `ideal_curve` | **Sí** | La curva objetivo que calcula nuestro motor: una lista de números | 618-626, 337 |
| `system` | **Sí** | Texto fijo con las reglas de ordenación. No lleva nada del usuario | 321-330 |
| `model` | **Sí** | `SMART_ORDER_MODEL` o `claude-opus-5` | 103, 291 |
| `thinking`, `output_config`, `max_tokens` | Sí | Parámetros fijos (razonamiento apagado, esfuerzo bajo, esquema JSON, techo de tokens) | 296, 304, 317-320 |
| Uuid del tema, de la playlist o del perfil | **No** | | 282 (alias) |
| `metadata.user_id` | **No** | El request no lleva `metadata` | 293-351 |
| Mail, nombre, id de WorkOS | **No** | Se leen para la sesión y la cuota, no viajan | 478-489 |
| Nombre del set (`playlists.name`) | **No** | | — |
| Descripción, local (`venue`), franja horaria (`slot_*`) | **No** | | — |
| Comentario del tema, género del tema, duración | **No** | | 538-546 (no se copian) |
| Ruta del archivo (`source_uri`, `source_payload`, `source_header`) | **No** | | — |
| Notas del usuario | **No** | No existe un campo de notas libres en el pedido | — |
| Idioma de la interfaz | **No** | El contexto va siempre en inglés (`.en`) | 629 |
| Audio | **No** | El servidor no lo tiene (decisión de arquitectura, T11 del RoPA) | — |
| IP o user-agent del DJ | **No** | El pedido lo hace la función de Vercel, no el navegador | 290 |
| Cabeceras del SDK | Sí, técnicas | `x-api-key` y las `x-stainless-*` (sistema operativo, arquitectura y versión de Node **del servidor**), sin nada del usuario. Las opciones del cliente son sólo `{ maxRetries: 0 }` | 290 |

**Qué vuelve y qué se hace con eso:** el orden (en alias), una justificación
corta y los «respiros». Se guarda en un caché **en memoria del proceso**
(`cache`, 105-118 y 747-760), con clave `playlistId` + hash de ids, BPM,
tonalidad y energía — no título ni artista. Se pierde en cada deploy.

**Lo que registramos nosotros sobre la llamada** (no va a Anthropic):
`smart_order_runs` guarda fuente, motivo, duración y cantidad de temas, sin
perfil (726-731); los logs llevan `profileId` y `playlistId` (684-810).

### 1.1 ¿Hay dato personal en lo que sale?

Lo que sale es **metadata musical**, y Anthropic no recibe nada que la una a
una persona: ni id, ni mail, ni IP del DJ. Dos matices, dichos para que nadie
los descubra después:

1. **El artista es el nombre de una persona.** Es el de quien compuso el tema,
   no el del usuario; es dato público de catálogo.
2. **El título viene de donde venga.** En un import de archivos locales, los
   tags los escribió alguien, y un título puede ser «grabación de Juan en lo
   de Pedro». Es el único campo por el que un texto libre del usuario puede
   llegar a Anthropic. No hay forma de saberlo de antemano.

## 2. Sentry: qué recibe

**No hay SDK de Sentry.** Ni `@sentry/nextjs`, ni `sentry.*.config.ts`, ni
`beforeSend`, ni `sendDefaultPii`, ni replay, ni navegador. El reportero es un
`fetch` a mano desde el servidor (`lib/observability/sentry.ts`), colgado de
`logError` (`lib/observability/logger.ts:74-88`) y del hook `onRequestError`
(`instrumentation.ts:12-29`). Si `SENTRY_DSN` no está seteado, no sale nada.

| Qué | ¿Sale? | En qué forma | Dónde |
|---|---|---|---|
| Nombre del evento (`logger`, `message`) | Sí | P. ej. `smart_order.claude_failed`. Es la clave de agrupación | `sentry.ts:171-173` |
| `environment`, `release` | Sí | `VERCEL_ENV` y el SHA del commit | `sentry.ts:243-244` |
| `extra` (metadata) | **Sólo lo permitido** | Lista cerrada de claves: `profileId`, `playlistId`, `trackId`, `versionId`, `analysisId`, `capability`, `kind`, `status`, `statusCode`, `format`, `source`, `count`, `rows`, `retentionDays`, `cleared`, `plan`, `locale`, `key`. Sólo valores escalares. Cualquier otra clave (`email`, `responseBody`, `subject`…) sale como `"[dropped: not on the forward list]"` | `sentry.ts:31-50`, `85-107` |
| Tipo y mensaje de la excepción | Sí | `error.name` y `error.message`. **Desde esta auditoría, con los mails tapados** (`[email]`) | `sentry.ts:127-129`, `183` |
| Stack trace | **No** | No se manda | `sentry.ts:181-185` |
| `user` (id, mail, IP) | **No** | El evento no lleva `user` | test |
| `request` (URL, cabeceras, cookies) | **No** | Para errores no atrapados se manda el **patrón** de la ruta (`/dashboard/playlists/[id]`), nunca la ruta real | `instrumentation.ts:22-28` |
| Breadcrumbs, `contexts`, `server_name` | **No** | | test |
| Replay de sesión | **No** | No existe sin el SDK de navegador | — |
| IP del usuario | **No** | El que se conecta a Sentry es la función de Vercel: si Sentry anota una IP, es la de Vercel | `sentry.ts:247` |
| Volumen | Tope | 60 eventos por minuto por proceso | `sentry.ts:197` |

**Lo que sí es dato personal en Sentry:** `profileId` (y en menor medida
`playlistId`, `trackId`). Son identificadores seudónimos: Sentry no puede saber
quién es, pero nosotros sí, uniéndolos con la base. Esto importa para §3.

## 3. Discrepancias con los documentos

Ordenadas por lo que pesan.

| # | Dónde | Qué dice | Qué hace el código | Peso |
|---|---|---|---|---|
| D1 | Política, «Why we are allowed to process it» (`legal-copy.ts:116` en, `:343` es) | La sugerencia de reordenamiento con IA va bajo **consentimiento**, «dado por función», y retirarlo es «un clic en el mismo lugar donde lo diste» | **No hay consentimiento ni lugar para retirarlo.** La llamada se hace cuando el DJ aprieta el botón; no hay interruptor ni aviso de que los datos van a un tercero. El RoPA (T9) dice **ejecución de un contrato**. Dos bases distintas para lo mismo, y la publicada promete un mecanismo que no existe | **Alto** — promesa pública incumplida. **Cerrada el 17/12/2026**: Robertino eligió P1 (a); la política dice ahora «ejecución de un contrato» |
| D2 | Política, «Who processes it», y página de subencargados | No nombran a **Sentry** | Sentry recibe reportes con `profileId` si el DSN está seteado (H-20). Que lo esté en producción **sigue sin confirmar** | **Medio** — omisión, si el DSN está activo |
| D3 | RoPA (encargados) y mapa de transferencias §2 | Sentry: «reportes de error, **sin PII**» | Sin datos directos, sí. Pero `profileId` es un identificador seudónimo, y lo seudónimo sigue siendo dato personal para quien puede reidentificar (considerando 26 del RGPD). «Sin PII» es impreciso | Medio — **corregido en este PR** (RoPA y mapa) |
| D4 | Subencargados, Anthropic (`legal-copy.ts:248` en, `:475` es) | «Recibe títulos, artistas, tempos y tonalidades» | También recibe la **energía** que calculamos, y del set el **género**, el **contexto** y la **curva objetivo**. Nada de eso es personal, pero la lista se lee como exhaustiva | Bajo. **Cerrada el 17/12/2026**: P2 aplicada en `/subprocessors`, y la línea de Anthropic de la política nombra lo mismo |
| D5 | RoPA T9 | «título, artista, BPM, tonalidad, energía» | Faltaban género, contexto, curva, y que los ids van como alias | Bajo — **corregido en este PR** |
| D6 | Mapa de transferencias §2, Anthropic | Recibe «título, artista, BPM y tonalidad»; mecanismo «términos comerciales, sin verificar» | Falta energía y lo del set. El mecanismo se leyó hoy (ver §5) | Bajo — **corregido en este PR** |
| D7 | Política: «Anthropic does not train its models on this data» | — | **Coincide** con los Commercial Terms de Anthropic, sección B («Anthropic may not train models on Customer Content from Services»), vigentes desde el 17/06/2025, leídos el 16/12/2026 | Ninguno |
| D8 | Política y subencargados: «nunca recibe tu mail, tu cuenta, ni audio» | — | **Coincide** con el código y lo fija el test | Ninguno |
| D9 | Reportero de Sentry: el mensaje de la excepción salía tal cual | — | Los mensajes de los SDK de terceros (WorkOS, Supabase, Resend, Anthropic) no los escribimos nosotros y pueden traer un mail | Medio — **corregido en este PR** (§4) |

## 4. Minimización

### 4.1 Aplicado: tapar mails en el mensaje de la excepción (Sentry)

`scrubExceptionMessage` (`lib/observability/sentry.ts`) reemplaza todo lo que
tenga forma de mail por `[email]` antes de mandar el mensaje. Nuestro propio
código no interpola mails en `new Error(...)` (revisado el 16/12); un SDK de
terceros sí puede. No toca la ordenación, el puntaje ni nada del producto.
Tests: `tests/sentry-reporter.test.ts` (la función) y
`tests/sentry-no-pii.test.ts` (los bytes que salen).

**Lo que no tapa:** cualquier otro texto libre que un tercero meta en su
mensaje (un título, un token). Taparlo todo sería borrar el mensaje, que es la
mitad útil del reporte. Si un día aparece otro patrón, se suma acá.

### 4.2 Propuesto y **no aplicado**: lo que va a Anthropic

Cada una cambia lo que el modelo lee, y por eso puede cambiar el orden que
devuelve. Las reglas del lote prohíben tocar el modelo de la ordenación sin
Robertino.

1. **No mandar el título.** Ninguna de las cinco reglas del prompt lo usa. Es
   el único campo por el que puede llegar texto libre del usuario (§1.1). Pero
   el modelo puede estar usándolo igual («Intro», «Extended Mix», «Edit»)
   para decidir el arranque o el cierre. Antes de sacarlo: correr el mismo
   set con y sin título (unas 10 corridas, ~2-8 centavos cada una) y comparar
   puntaje y armonía. ~½ día.
2. **Mandar el artista como alias** («a1», «a2»…), uno por artista distinto.
   La regla 5 (no dos temas del mismo artista seguidos) sigue funcionando
   igual, porque sólo necesita saber si dos son el mismo. Mismo costo de
   medición que el punto 1.
3. **Recortar el título a ~80 caracteres** si el punto 1 no prospera. Corta
   el caso de un tag largo con texto personal, y casi no cambia lo que el
   modelo lee. No tiene medición propia.

## 5. Correcciones propuestas

### 5.1 Al texto legal publicado — **P1 (a) y P2 aplicadas el 17/12/2026; P3 aplicada con #360 y revertida el 18/12/2026**

P3 se mergeó el 17/12 sin que hubiera `SENTRY_DSN` en producción, así que el
texto declaraba un encargado que no recibe nada. Se revirtió el 18/12. Vuelve a
aplicarse con las condiciones de la fila 8 de `docs/pendientes-robertino.md`.

Van en `lib/content/legal-copy.ts`. Cambiarlas mueve `UPDATED` (o
`SUBPROCESSORS_UPDATED`) y `PAGE_LAST_MODIFIED`. Fila **52** de
`docs/pendientes-robertino.md`.

**P1 (por D1) — base legal de la IA.** Dos salidas; hay que elegir una.

- **(a) Alinear el texto al código** (recomendada, porque es lo que el código
  ya hace y el RoPA ya dice). En la sección de bases, sacar «the AI
  reordering suggestion» de la frase de consentimiento y sumar:
  - en: «The AI reordering suggestion: because you asked for it — it runs only
    when you press the button, on that set, and sends only the track details
    listed under "Who processes it" (performance of a contract).»
  - es: «La sugerencia de reordenamiento con IA: porque la pediste — corre sólo
    cuando apretás el botón, sobre ese set, y manda sólo los datos de los temas
    que se listan en "Quién los procesa" (ejecución de un contrato).»
- **(b) Alinear el código al texto:** un interruptor por cuenta, apagado de
  fábrica, con su aviso y su retiro. Es trabajo de producto (~1 día) y suma un
  paso delante de una función paga.

Con cualquiera de las dos conviene una línea junto al botón (copy de producto,
no legal): «Manda título, artista, BPM y tonalidad de cada tema a Anthropic.
Nunca tu audio ni tu cuenta.» / en: «Sends each track's title, artist, BPM and
key to Anthropic. Never your audio or your account.»

**P2 (por D4) — subencargados, Anthropic.**

- en: «Anthropic PBC (United States) — the AI reordering suggestion. Receives,
  for the set being reordered and only when you ask: each track's title,
  artist, tempo and key, the energy score we computed for it, and the set's
  genre, context and target curve. Tracks are numbered by position, not by our
  ids. It never receives your email, your account, or any audio, and its terms
  forbid training on this data.»
- es: «Anthropic PBC (EE.UU.) — la sugerencia de reordenamiento con IA. Recibe,
  del set que se reordena y sólo cuando lo pedís: título, artista, tempo y
  tonalidad de cada tema, el puntaje de energía que calculamos, y el género, el
  contexto y la curva objetivo del set. Los temas van numerados por posición,
  no con nuestros ids. Nunca recibe tu mail, tu cuenta ni audio, y sus
  condiciones le prohíben entrenar con estos datos.»

**P3 (por D2) — Sentry, sólo si se confirma que el DSN está en producción.**

- Subencargados, sección «Infrastructure», en: «Functional Software, Inc.
  (Sentry) ([United States / Germany — the region of our account]) — error
  reports from our servers. Receives the name of the error, its message with
  email addresses removed, and internal ids such as your account id. Never
  your email, your IP address, your sets' contents or any audio.»
- es: «Functional Software, Inc. (Sentry) ([EE.UU. / Alemania — la región de
  nuestra cuenta]) — reportes de error de nuestros servidores. Recibe el nombre
  del error, su mensaje sin direcciones de mail, e identificadores internos
  como el id de tu cuenta. Nunca tu mail, tu IP, el contenido de tus sets ni
  audio.»
- Política, «Who processes it», primer párrafo: sumar «Sentry (error reports)»
  / «Sentry (reportes de error)» a la lista.
- En el mismo cambio: Sentry pasa a `INTEGRATIONS` en
  `tests/subprocessors-accuracy.test.ts` (el test de ese archivo lo exige, ver
  abajo).

Si el DSN **no** está seteado en producción, la salida coherente es dejar el
texto como está y anotarlo en el mapa de transferencias: un flujo que no
existe no se declara (mismo criterio que Crisp).

### 5.2 A los documentos internos — **aplicadas en este PR**

- `docs/compliance/ropa.md`: T9 con la lista completa de campos y lo que no
  sale, la discrepancia de base legal anotada (D1), y las filas de Anthropic y
  Sentry de la tabla de encargados con lo leído hoy. Sentry deja de decir
  «sin PII».
- `docs/compliance/international-transfers.md`: filas de Anthropic y Sentry
  con lo que reciben y el mecanismo leído hoy.
- `tests/subprocessors-accuracy.test.ts`: Sentry pasa a una lista
  `AWAITING_DECISION`. El test exige que el código lo use, que el RoPA lo
  nombre y que la página pública **todavía no** lo nombre: el día que se
  aplique P3, ese test se pone rojo y obliga a moverlo a `INTEGRATIONS`, en
  vez de dejarlo en una lista que ya no describe nada.

## 6. Mecanismos de transferencia, leídos el 16/12/2026

Leídos en las páginas públicas de cada proveedor. **Ninguna aceptación
confirmada en las consolas**: eso es de Robertino.

| Proveedor | Qué dice su texto | Qué falta |
|---|---|---|
| **Anthropic** | Los Commercial Terms (vigentes desde el 17/06/2025) incorporan el DPA «por referencia», y rigen desde el primer acceso a la API. El DPA (vigente desde el 24/02/2025) incorpora las SCC (módulos 2 y 3) y las da por firmadas («deemed to have been executed»), más el addendum del Reino Unido y el suizo. No menciona el Data Privacy Framework. Prohíbe entrenar con el contenido del cliente (Commercial Terms, sección B) | Confirmar en la consola que la cuenta de la API está bajo los Commercial Terms (es lo normal para API) y anotar la fecha. No hay que firmar nada si es así |
| **Sentry** | El DPA **no** es automático: rige para quien lo «acepta electrónicamente» o se adhiere. Usa el Data Privacy Framework (UE-EE.UU., suizo y extensión UK) y las SCC (módulos 2 y 3) como respaldo si el DPF cae | Primero, confirmar que el DSN está seteado en producción y en qué región (`us` o `de`). Si está activo: aceptar el DPA desde la organización de Sentry y anotar la fecha |

## 7. Lo que necesita a Robertino

Por impacto.

1. **Sentry (H-20, fila 8):** abrir Vercel → Settings → Environment Variables y
   ver si `SENTRY_DSN` existe en Production (sin copiar el valor); si existe,
   el host del DSN dice la región (`…ingest.us.sentry.io` o
   `…ingest.de.sentry.io`). **~5 min.** Con eso se elige: aplicar P3 y aceptar
   el DPA (~15 min más), o anotar que no está activo.
2. **Elegir (a) o (b) de P1 y aprobar P2** (fila 52). La decisión, ~10 min de
   lectura. Aplicarla después es ~30 min de código y tests si es (a), ~1 día si
   es (b).
3. **Anthropic:** confirmar en console.anthropic.com que la organización está
   bajo los Commercial Terms y anotar la fecha en la tabla de §6 y en el mapa
   de transferencias (fila 7). **~5 min.**
4. **Decidir si se mide la minimización de §4.2** (títulos y artistas). ~½ día
   de trabajo más unos dólares de API; sin apuro.

## 8. Lo que esta auditoría no verificó

- **Si `SENTRY_DSN` y `ANTHROPIC_API_KEY` están seteados en producción.** No
  se leyó Vercel. La tabla de Sentry describe lo que sale **si** el DSN está.
- **La región de la cuenta de Sentry** y si su ingesta anota la IP de la
  conexión (que sería la de Vercel, no la del DJ). No se leyó la consola.
- **Las cabeceras exactas que manda el SDK de Anthropic** en la versión
  instalada (0.115.0): el test fija las opciones del cliente y el cuerpo, no
  las cabeceras `x-stainless-*`, que arma el SDK.
- **La retención de Anthropic** para la API: el DPA habla de borrar dentro de
  30 días del fin del contrato, no de cuánto guarda cada request. No se leyó
  su política de retención.
- **Los logs de Vercel** llevan `profileId` y `playlistId` en cada evento de la
  ordenación; están fuera del alcance de esta tarea (son de Vercel, ya
  declarado).
- Nada de esto se probó contra producción: todo es lectura de código, tests
  con mocks y textos públicos de los proveedores.
