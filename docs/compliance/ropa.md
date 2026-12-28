# Registro de Actividades de Tratamiento (RoPA)

Fase F0 del proyecto *3. Privacy & Compliance*. Art. 30 del GDPR.

Derivado **del código y del esquema**, no de una entrevista. Cada fila dice en
qué tabla y columna vive el dato, así que se puede verificar contra la base en
vez de creerle al documento. Fecha: 11/09/2026.

**Responsable del tratamiento:** StageLink LLC, que opera EnergyCurve.
**Contacto:** hello@energycurve.app

---

## Aclaración de alcance, porque el plan asumía otra cosa

El plan pedía clasificar la sensibilidad de "los datos de consumo" porque
"los patrones de consumo revelan hábitos de vida". Eso es cierto de un producto
de energía eléctrica domiciliaria y **no aplica acá**: EnergyCurve analiza la
curva de energía de un set de DJ, que es una propiedad de la música, no de una
persona. No hay medidores, no hay domicilio, no hay horarios de vida.

Lo que sí hay es una cantidad modesta de datos personales, más una inferencia
que conviene nombrar: el repertorio y los horarios de trabajo de un DJ son
información profesional que un competidor podría querer.

---

## Tratamientos

### T1 · Cuenta y autenticación

| | |
|---|---|
| **Datos** | Dirección de mail, nombre, credenciales. Y preferencias de interfaz: `preferred_locale` (idioma) y `key_notation` (en qué notación leer las tonalidades) |
| **Dónde** | WorkOS (identidad y contraseña). Nosotros guardamos `profiles.email`, `profiles.workos_user_id`, `profiles.preferred_locale`, `profiles.key_notation`, `profiles.suspended_at`, `profiles.deletion_requested_at`, `profiles.last_seen_at` y `profiles.last_seen_country` |
| **Finalidad** | Dar acceso a la cuenta. La dirección también se usa para mensajes de servicio puntuales enviados desde el panel interno vía Resend (p. ej. ofrecer ayuda a una cuenta que no llegó a usar el producto); cada envío queda en el registro de acciones de administración con quién/cuándo/asunto, sin guardar el cuerpo |
| **Base legal** | Ejecución de un contrato (Art. 6.1.b) |
| **Encargado** | WorkOS, EE.UU. |
| **Retención** | Mientras la cuenta exista. **Sin expiración por inactividad, por decisión** (R9, opción C, Robertino, 17/12/2026); revisión en junio de 2027, con A a 24 meses como la opción a evaluar (`r9-cuentas-inactivas.md`) |
| **Borrado** | `deleteUserEverywhere` borra el usuario de WorkOS y la fila de `profiles`, que cascadea al resto. Desde el 22/09/2026 lo puede disparar el titular desde `/dashboard/account` — ver abajo |
| **`last_seen_at` / `last_seen_country`** | Migración 0033. Cuándo fue la última visita al dashboard y el país (código ISO de dos letras) que el edge de Vercel derivó de la IP en esa visita — la IP en sí no se guarda nunca. Un solo valor que se pisa en cada visita (con un throttle de 30 minutos), no un historial de ubicaciones. Finalidad: administración del servicio en el panel interno — distinguir cuentas activas de dormidas y saber desde dónde se usa el producto. Base legal: interés legítimo (Art. 6.1.f); es el mismo dato de país que ya procesa PostHog (T5 · Analítica de producto) con geoip. Se va con la fila al borrar la cuenta |
| **`deletion_requested_at`** | Migración 0031. Cuándo el titular pidió el borrado. NULL = no pidió nada. La cuenta **sigue funcionando** durante los 30 días de gracia: quien acaba de pedir el borrado es justamente quien más necesita poder exportar sus datos antes, y bloquearlo sería contestar un pedido de supresión sacándole la portabilidad. Se va con la fila cuando el barrido corre |

### T2 · Playlists y tracks

| | |
|---|---|
| **Datos** | Nombre del set, `description`, `genre`, contexto, `target_shape`, `import_source`, franja horaria (`slot_start_minutes`, `slot_end_minutes`), **local** (`playlists.venue`), y por track: título, artista, BPM, tonalidad, `genre`, `comment`, duración, energía. Más el origen de importación: `tracks.source_uri`, `tracks.source_payload` y `playlists.source_header` |
| **Dónde** | `playlists`, `tracks` |
| **Finalidad** | Es el producto |
| **Base legal** | Ejecución de un contrato |
| **Encargado** | Supabase |
| **Retención** | Hasta que el usuario borre el set o la cuenta |
| **Nota de sensibilidad** | Dos cosas, no una. (1) `venue` más `slot_*` más la fecha equivale a **dónde y cuándo trabaja una persona**. (2) `source_uri` y `source_payload` guardan el `<ENTRY>` verbatim de la librería de Traktor o Rekordbox, y eso incluye `<LOCATION DIR=…>`: **la ruta absoluta en la máquina del DJ**, del estilo `Macintosh HD/:Users/:dj/:Music/:track.mp3`. Un directorio personal suele llevar el nombre real de la persona. Se guarda porque sin `LOCATION` el archivo reexportado no encuentra sus temas — es necesario para la finalidad, no accesorio — pero hay que declararlo, y ninguna de las dos columnas estaba nombrada acá hasta el 11/09/2026 |

### T3 · Historial de análisis y versiones

| | |
|---|---|
| **Datos** | Snapshots de curva y puntaje, órdenes guardados |
| **Dónde** | `analyses`, `playlist_versions` |
| **Finalidad** | KPI de adopción, y comparar versiones del mismo set |
| **Base legal** | Ejecución de un contrato (comparar) e interés legítimo (KPI) |
| **Retención** | **Indefinida. Sin política ni job de limpieza.** Brecha |

### T4 · Facturación

| | |
|---|---|
| **Datos** | Id de cliente y de suscripción de Stripe, `plan`, `plan_status`, `plan_cancel_at`, `plan_cancellation_feedback`. Nombre, dirección y últimos cuatro dígitos viven en Stripe |
| **Minimización** | `plan_cancellation_feedback` se lee desde el 26/12/2026 en un solo lugar: el panel Revenue del backstage (sólo admins), para saber por qué dejó de pagar cada cuenta. Ese panel lee además las líneas de precio y los descuentos del `payload` de `billing_events` mientras existe (90 días). Sólo lectura. Es un enum de Stripe (`too_complex`, `too_expensive`…), no texto libre. Hasta esa fecha se escribía y no se leía |
| **Dónde** | Columnas de `profiles` + `billing_events` |
| **Finalidad** | Cobrar y dar los permisos pagos |
| **Base legal** | Ejecución de un contrato, y obligación legal para los registros contables |
| **Encargado** | Stripe, EE.UU. |
| **Retención** | `billing_events` guarda el evento completo de Stripe en `payload jsonb` (nombre, mail, dirección de facturación, país) y **el barrido diario lo vacía a los 90 días** (`BILLING_PAYLOAD_RETENTION_DAYS`, `services/retention-service.ts`). Hasta el 17/12/2026 esta celda decía «para siempre, sin limpieza»: era cierto antes de #183, y el barrido corre desde que `CRON_SECRET` está puesto (20/09). La fila queda; su contenido no |
| **Borrado** | El borrado de cuenta cancela la suscripción en Stripe en el acto (`cancelSubscriptionNow`) y vacía el payload de `billing_events` **ese mismo día**, sin esperar los 90 (`sweepBillingPayloads`, pasada de huérfanos; si falla, la levanta el barrido diario). La fila sobrevive sin contenido porque la FK es `on delete set null` y su id es la garantía de idempotencia del webhook. **No** borra el cliente de Stripe ni sus facturas: retención contable de Stripe, declarado en la política. Corregido el 17/12/2026; antes decía que no depuraba nada |
| **`feature_usage` (declarada el 16/12/2026)** | Migración 0014. Un contador por cuenta, capacidad y mes UTC (`profile_id`, `capability`, `period_start`, `used`, `updated_at`): cuántas ordenaciones con IA usó una cuenta FREE o PRO ese mes. Las cuentas PRO+ no escriben fila (no tienen tope). **Desde #341 (17/12/2026) también guarda una fila por mail de activación enviado** (`lifecycle_email.*`, período fijo): ver T10. **Finalidad:** hacer cumplir el tope del plan y, desde el 16/12/2026, mostrar en el backstage (pestaña «AI usage», sólo admins) las ordenaciones por mes y plan y las diez cuentas con tope que más la usan, identificadas por email como en el resto del panel. **Base legal:** ejecución del contrato (el tope es parte del plan) e interés legítimo (Art. 6.1.f) para mirar el uso agregado. **Retención:** indefinida, sin barrido — un número por cuenta y mes. **Borrado:** `on delete cascade` con la cuenta. **Export:** sí (`data-export-service`). Faltaba en este registro desde la 0014. Propuesta para medir el costo por cuenta (no aplicada): `docs/proposals/costo-por-cuenta-ia.md` |

### T5 · Analítica de producto

| | |
|---|---|
| **Datos** | `profileId` como identificador, eventos de producto, URL de página vista |
| **Dónde** | PostHog |
| **Finalidad** | Entender uso y retención |
| **Base legal** | Dos, según el evento, por decisión de Robertino del 10/11/2026: los eventos de **uso del producto y del ciclo de suscripción** que emite el servidor van bajo **interés legítimo** (Art. 6.1.f), documentados abajo con su porqué; los eventos del **navegador** y los **tres de los muros de venta** van bajo **consentimiento** (Art. 6.1.a), el del banner que corre desde el 11/09/2026 (PR #182). La línea trazada: operación y medición del servicio bajo interés legítimo; optimización de conversión bajo consentimiento |
| **Encargado** | PostHog, **región EE.UU.** por defecto |
| **Retención** | **1 año** («Default (1 year)», plan Free), leído por Robertino en la consola de PostHog el 17/12/2026. Lo aplica PostHog, no un barrido nuestro. Si el ajuste se cumple como dice, lo anterior al banner (brecha d) y las IP de conexión guardadas hasta el 17/12/2026 salen solas a medida que cumplen el año; eso no se verificó mirando eventos viejos |
| **Configuración** | `$ip` sacado del evento en el navegador (`stripClientIp`, desde el 02/10/2026), autocapture desactivado, grabación de sesión desactivada, DNT respetado. **La IP de la conexión: «Discard client IP data» prendido en el proyecto 398680 el 17/12/2026 por Robertino. Estaba apagado hasta ese día, así que hasta el 17/12/2026 PostHog pudo guardar la IP de la conexión** con cada evento de quien había aceptado la analítica (H-17). Los eventos anteriores a esa fecha pueden tenerla todavía: el ajuste no es retroactivo. Borrarla de esos eventos es un trabajo aparte en PostHog, no decidido. **En la organización de PostHog está prendido «Enable AI training on anonymized data»** (visto por Robertino el 17/12/2026): sin acción por ahora, es un ajuste que Robertino puede apagar. Acá no se dice qué hace PostHog con eso más allá del nombre del ajuste |
| **Brechas** | (a) ~~Sin banner de consentimiento.~~ **CERRADA 11/09/2026** (PR #182): nada se inicializa antes de la respuesta, y el silencio se lee como no. (b) ~~Las vistas de página incluyen la query string.~~ **CERRADA 11/09/2026**: se redacta por clave, y se redacta en vez de borrar la clave, así un valor tapado queda visible en los datos en vez de parecer que nunca estuvo. (c) **ABIERTA**: la política dice "Supabase (región UE)" y eso es sobre Supabase, no sobre analytics — PostHog está en región EE.UU. (d) **ABIERTA**: PostHog conserva lo recolectado antes de que existiera el banner |
| **Eventos de los muros de venta (paso 3.1 del plan de conversión)** | Tres eventos que manda **el servidor**, no el navegador, con el `profileId` como identificador. **Datos:** `sales_wall_shown` — qué muro se mostró (`wall`: `playlist_limit`, `ai_ordering_limit` o `score_improved`), el plan, y en los dos muros de límite cuánto se usó y cuál es el tope (`used`, `limit`); `sales_wall_clicked` — qué muro, el plan y el idioma, contado en la redirección `/api/sales-wall` antes de llevar a `/pricing`; `score_improved` — qué set (`playlistId`), el puntaje de antes y el de después (`from`, `to`), el plan y si se mostró el muro (`wallShown`). Nada de nombres de temas, artistas ni el mail. **Finalidad:** medir si cada muro convierte (mostrado contra clicado, con la misma propiedad `wall`) y cuántas veces un reanálisis mejora el set, con PRO como línea de base. Es optimización de conversión, no operación del servicio. **Base legal:** consentimiento (Art. 6.1.a), el mismo del banner de analítica, por decisión de Robertino del 10/11/2026. **Cómo se respeta:** el navegador refleja el «aceptar» en la cookie `ec_analytics_consent` (valor `granted.v1`, `SameSite=Lax`, 180 días renovados en cada página), que existe **sólo** mientras la respuesta es «aceptar»: con «no», sin respuesta o con Do Not Track no hay cookie. El servidor emite estos tres eventos sólo si la lee con certeza y el pedido no trae DNT; si no la puede leer, el evento se pierde. Código: `lib/privacy/consent.ts`, `lib/privacy/server-consent.ts`, `lib/analytics/posthog-server.ts`. **Retención:** la del proyecto de PostHog: **1 año** («Default (1 year)», plan Free), leído por Robertino en la consola de PostHog el 17/12/2026. Lo aplica PostHog, no un barrido nuestro. **Retiro:** retirar el consentimiento borra la cookie y frena los eventos desde el pedido siguiente; lo ya enviado queda en PostHog. **Prueba del consentimiento:** no se guarda; la cookie refleja la respuesta, no la registra |
| **Eventos de uso del producto y suscripción (servidor, interés legítimo)** | Los emite el servidor con el `profileId` como identificador; nada de nombres de temas, artistas ni mails. **Datos por evento:** `signup` — método (`password`); `playlist_created` — qué set (`playlistId`), si fue manual o importado (`via`), cuántos temas, `genre` y `context`; `analysis_started` y `analysis_completed` — set, cantidad de temas, `genre` y `context`; `plan_limit_reached` — qué límite se tocó, cuánto se usó y cuál es el tope (`used`, `limit`) y el plan; `checkout_started` — plan e intervalo elegidos y desde qué plan (`fromPlan`); `subscription_started`, `plan_upgraded` y `plan_downgraded` — plan nuevo y anterior; `subscription_ended` — plan y el motivo de cancelación de la lista cerrada de Stripe; `payment_failed` — el plan. **Finalidad:** saber si el producto funciona y se usa — el panel de backstage (usuarios activos, análisis corridos, embudo de suscripción) se alimenta de esto. **Base legal:** interés legítimo (Art. 6.1.f). **Por qué no se gatean con el banner:** gatearlos dejaría al backstage contando sólo a quienes aceptaron, y ahí una caída real de uso sería indistinguible de gente que no aceptó — el panel perdería justo la función por la que existe. Son telemetría de operación, no optimización de conversión; los tres eventos que sí son conversión (los muros) quedan arriba, bajo consentimiento. **Retención:** la del proyecto de PostHog: **1 año** («Default (1 year)», plan Free), leído por Robertino en la consola de PostHog el 17/12/2026. Lo aplica PostHog, no un barrido nuestro |
| **Eventos del navegador (consentimiento)** | Sólo existen detrás del banner: PostHog no se inicializa en el navegador sin un «aceptar» (PR #182), y desde el 26/12/2026 tampoco se descarga su código, así que su base es consentimiento (Art. 6.1.a) de fábrica, no por gateo propio. En páginas públicas el identificador es el anónimo del dispositivo; recién el `identify` del dashboard lo une al `profileId`. **Datos por evento:** `$pageview` — URL con la query redactada por clave (brecha b, cerrada); `content_cta_click` — qué CTA del contenido; y los de las herramientas públicas (`lib/tools/tool-events.ts`, que documenta su propia postura: **ni nombres de archivo, ni títulos, ni artistas, ni BPMs** — el set del DJ no sale de su máquina): `tool_file_loaded`, `tool_example_loaded`, `tool_result_shown` — idioma, qué herramienta, formato, cantidad de temas y puntaje redondeado; `tool_signup_click` — idioma; `camelot_key_selected` y `compatibility_checked` — idioma y herramienta, **sin** la tonalidad elegida (qué key clickea alguien es su crate, no nuestra métrica); y desde el 26/12/2026 los seis de la portada y `/pricing` (`lib/analytics/public-site-events.ts`, listados en `docs/analytics/eventos-sitio-publico.md`): `hero_click`, `hero_tool_used`, `plan_click`, `billing_interval_change`, `faq_open` y `section_view` — idioma y, según el evento, qué botón, si el archivo se eligió o se soltó, qué plan, qué intervalo, qué pregunta o qué sección. **Nada del archivo**: ni nombre, ni tamaño, ni formato. **Retención:** la del proyecto de PostHog: **1 año** («Default (1 year)», plan Free), leído por Robertino en la consola de PostHog el 17/12/2026. Lo aplica PostHog, no un barrido nuestro |
| **Primer contacto (lote 20)** | Migración 0034: `profiles.first_touch_source`, `first_touch_medium`, `first_touch_campaign`, `first_touch_referrer`, `first_touch_landing`, `first_touch_at` y `first_touch_recorded_at`. De dónde llegó la persona la primera vez — fuente y medio (palabras de una lista cerrada), campaña (formato fijo), el **host** del sitio que la mandó (nunca la URL), la ruta de la página **pública** de entrada (nunca la query string; una invitación `/c/<token>` queda como `/c/[invite]`) y la fecha. Lo guarda el producto en su base, no PostHog. **Mismo consentimiento que la analítica**: sin respuesta, con «no» o con DNT no se guarda nada ni en el navegador ni en el servidor, y la persona queda «desconocida». Se escribe una sola vez, para un perfil creado en las últimas 24 h. Finalidad: contar registros por origen en el backstage. **En la política desde el 17/12/2026** (sección «What we collect» / «Qué recopilamos», texto aprobado de la fila 29). Retiro: borra lo que espera en el navegador; lo ya escrito en el perfil: Robertino decidió el 17/12 (fila 30) que se borre también cuando el retiro pasa con sesión iniciada. Implementado en el PR de producto del 17/12 (`DELETE /api/attribution/first-touch`, `eraseFirstTouch`): sin sesión, o con el retiro hecho en otro navegador, el perfil no se limpia solo. Se va con la fila al borrar la cuenta y sale en el export de datos (`account.firstTouch`; hasta el 26/12/2026 esta fila decía que salía y no salía). Detalle: `docs/seo/primer-contacto.md` |
| **«¿Cómo nos conociste?» (0041, aplicada en dev y producción el 26/12/2026)** | `profiles.heard_from` (una opción de una lista cerrada de ocho, sin texto libre), `heard_from_shown_at` y `heard_from_answered_at`. Se pregunta una vez, después de un análisis, a cuentas nuevas y existentes; es opcional y saltear no tiene consecuencias. No usa cookies ni rastreo, así que no depende del banner. **Finalidad:** contar en el backstage qué canales dice la gente que la trajeron, separado del primer contacto medido. **Base legal:** interés legítimo (art. 6.1.f). **Ponderación:** *(1) interés:* saber dónde poner el esfuerzo de difusión; hoy el 94 % de las cuentas no tiene origen conocido. *(2) necesidad:* la medición automática depende del consentimiento y no cubre a quien ya existía; preguntar es la forma menos invasiva de saberlo, y se guarda lo mínimo (opción y fecha). *(3) balance:* dato de bajo riesgo, que la persona entrega a sabiendas, que puede no dar, que no cambia nada de su cuenta ni de su precio, que no se cruza fuera ni se comparte, y que sólo ven los admins en conjunto (también separado por cuentas que pagan). Es esperable que un producto lo pregunte. Se concluye que no prevalecen los intereses de la persona. **Oposición:** saltear, o escribir y se borran las tres columnas. **Retención:** mientras exista la cuenta. **Borrado:** con la fila de `profiles`. **Export:** sí (`account.heardFrom`). **En la política** en el mismo PR que la pregunta («What we collect» / «Qué recopilamos» y las bases legales) |
| **Registro de la respuesta sobre la analítica (0039, decidido el 17/12/2026, aplicada en producción el 18/12/2026)** | Tabla `analytics_consent_records`: `profile_id`, `created_at`, `decision` (`granted` o `denied`) y `policy_version` (la fecha de la última versión de la política, de `PAGE_LAST_MODIFIED["/privacy"]`). **Sin IP ni user agent.** Una fila cada vez que alguien **con sesión iniciada** acepta o rechaza la analítica en el banner o cambia su respuesta; «cambiar mi respuesta» sola no es una respuesta y no deja fila. Sin sesión no se guarda nada en el servidor. **Base legal:** obligación legal (art. 6.1.c, para poder demostrar el consentimiento como pide el art. 7.1). **Retención:** mientras exista la cuenta; se va con ella (`on delete cascade` desde `profiles`) y sale en el export de datos (`analyticsConsent`). **En la política** desde el PR de producto del 18/12 («What we collect» / «Qué recopilamos» y las bases legales). Límites: la respuesta dada antes de registrarse no queda registrada, y una respuesta tomada bajo Do Not Track o GPC se registra como rechazo, porque eso es lo que rige. Sin la migración, la app funciona igual y no guarda nada. Tests: `tests/consent-record.test.ts` |

### T6 · Mensajes del formulario de contacto

| | |
|---|---|
| **Datos** | Nombre, mail, texto libre. IP y user-agent en el momento del envío |
| **Dónde** | Mail vía Resend al buzón de soporte. **Ya no en los logs** (corregido el 11/09, hallazgo S-03) |
| **Base legal** | Interés legítimo en responder |
| **Retención** | La del buzón de correo. Sin política |
| **Brecha** | La política de privacidad no menciona que se guarde la IP |

### T7 · Sets colaborativos

| | |
|---|---|
| **Datos** | Mail del invitado, mail del dueño, texto de las sugerencias |
| **Dónde** | `set_collaborators`, `set_suggestions`, y en `playlists` el turno de edición: `edit_lock_holder` (qué persona tiene la pluma) y `edit_lock_taken_at` |
| **Base legal** | Ejecución de un contrato |
| **Brecha** | **La invitación no requiere aceptación.** Cualquiera puede asociar tu dirección a su set, y aparece en tu lista de "compartidos conmigo" apenas te registres. Y los dos mails quedan mutuamente expuestos |

### T8 · Enriquecimiento por título

| | |
|---|---|
| **Datos** | Artista y título enviados a GetSongBPM |
| **Base legal** | Consentimiento: **es opt-in por playlist**, que es la forma correcta |
| **Encargado** | GetSongBPM, EE.UU. |
| **Brecha** | No hay DPA disponible con ellos. Es una API gratuita con backlink obligatorio |

### T9 · Ordenamiento inteligente

| | |
|---|---|
| **Datos** | Por tema: título, artista, BPM, tonalidad y la energía que calcula el motor; los temas van numerados por posición, no con su uuid. Del set: la etiqueta del género, la del contexto (en inglés) y la curva objetivo (desde el 18/12/2026, la que eligió el DJ si eligió una: la forma o los puntos de su plantilla, nunca el nombre de la plantilla). Más un prompt de sistema fijo. Enviado a Anthropic. Campo por campo, con archivo y línea: `auditoria-flujos-anthropic-sentry-2026-12.md` §1 (16/12/2026) |
| **Qué no sale** | Ningún uuid (tema, playlist, perfil), ni `metadata.user_id`, ni mail, nombre o id de WorkOS, ni el nombre del set, la descripción, el local, la franja horaria, los comentarios de los temas o la ruta del archivo (`source_uri`, `source_payload`, `source_header`), ni audio, ni la IP del DJ (llama el servidor). `tests/anthropic-payload-shape.test.ts` corre la ruta real con el SDK espiado y falla si sale un campo nuevo o alguno de estos |
| **Cuándo** | Sólo cuando el DJ aprieta «Ordenación inteligente», sobre ese set, sin respuesta en caché y con cupo. El caché es en memoria del proceso y su clave no lleva título ni artista |
| **Base legal** | Ejecución de un contrato: el usuario pide el reordenamiento |
| **Discrepancia (16/12/2026), cerrada el 17/12/2026** | La política publicada ponía la sugerencia con IA bajo **consentimiento**, «dado por función» y retirable «con un clic en el mismo lugar donde lo diste», un lugar que no existe. Robertino eligió el 17/12 la opción (a) de la auditoría (§5.1 P1, fila 52): **alinear el texto al código**. La política dice ahora «porque la pediste… (ejecución de un contrato)», y su línea de Anthropic y la de `/subprocessors` nombran todo lo que sale (energía, género, contexto y curva incluidos). Lo fija `tests/legal-decisions-2026-12-17.test.ts` |
| **Respuestas inválidas (decidido el 17/12/2026)** | Una respuesta que no es una permutación exacta del set se diagnostica en números: cuántos ids faltaron, sobraron o se repitieron, o si no parseó. Se loguea (`smart_order.invalid_answer`) y, con la 0040, se guarda en `smart_order_runs` (`attempts`, `repaired`, `answer_problem`, `ids_missing`, `ids_unknown`, `ids_duplicated`). **Sin datos personales**: ningún título, artista, id ni perfil, y la tabla sigue sin vínculo con una persona. Un error chico se repara (se sacan repetidos y desconocidos, los faltantes van donde la curva objetivo está más cerca de su energía); si no se puede, **un reintento** dentro del mismo plazo de 45 s, que manda a Anthropic **los mismos datos** otra vez. Nada nuevo sale |
| **Encargado** | Anthropic, EE.UU. Sus Commercial Terms prohíben entrenar con el contenido del cliente (sección B) e incorporan el DPA, con SCC, por referencia (leído el 16/12/2026) |
| **Nota** | Ningún dato que identifique al usuario. Dos matices: el artista es el nombre de una persona (quien hizo el tema, dato de catálogo), y el título es texto libre cuando viene de los tags de un archivo local — es el único campo por el que un texto del usuario puede llegar a Anthropic. Sacarlo o seudonimizar el artista cambiaría lo que lee el modelo: propuesto, no aplicado (auditoría §4.2) |

### T10 · Mails transaccionales y de activación

| | |
|---|---|
| **Datos** | Dirección de mail, idioma preferido (`profiles.preferred_locale`). Para los dos mails de activación, además, una fila por persona y mail en `feature_usage` (`capability` = `lifecycle_email.welcome` o `lifecycle_email.activation_reminder`, `period_start` fijo en 2000-01-01, `used` = 1, `updated_at`): es la marca de «ya se mandó», que impide mandarlo dos veces |
| **Encargado** | Resend, EE.UU. |
| **Finalidad** | Reset de contraseña, verificación, confirmación de compra, aviso de pago fallido, **bienvenida al alta y un único recordatorio de activación** (este último sólo a cuentas de 3 a 7 días sin ningún set propio). Los dos de activación están detrás de `ACTIVATION_EMAILS_ENABLED`, apagado en el código y **prendido en Vercel Production desde el 17/12/2026** (Robertino), con la política ya publicada |
| **Base legal** | **Ejecución de un contrato (6.1.b)** para los transaccionales y para la bienvenida: un mail, inmediato, que explica cómo usar la cuenta recién creada y no promociona nada pago. **Interés legítimo (6.1.f)** para el recordatorio, con la oposición ofrecida en el mismo mail (art. 21): se manda una sola vez, no menciona planes ni precios y empuja a usar el servicio gratis que la persona pidió. Aprobado por Robertino el 17/12/2026; la política lo dice desde esa fecha |
| **Oposición** | Hoy es **responder el mail**. No hay link de baja ni registro de oposiciones: la respuesta llega a la casilla de `RESEND_FROM_EMAIL` (los mails de activación no ponen `reply_to`) y nada en el producto la anota. Como el recordatorio sale una sola vez, quien se opone después de recibirlo ya no recibe otro. Si se suma un segundo mail de este tipo, hace falta una baja de verdad (link firmado, `List-Unsubscribe` y un registro que se lea antes de cada envío) |
| **Riesgo aceptado** | **Sin verificación obligatoria del mail** (`AUTH_REQUIRE_EMAIL_VERIFICATION` apagado, decisión de Robertino del 17/12/2026): la bienvenida y el recordatorio llegan a la dirección con la que se registró la cuenta, aunque no sea de quien se registró. `docs/security/threat-model.md` ya marca el alta con mail ajeno |
| **Retención** | La fila de `feature_usage`, mientras exista la cuenta: se borra en cascada con el perfil y sale en el export de datos |

### T11 · Análisis de audio local

| | |
|---|---|
| **Datos** | **Ninguno sale del dispositivo** |
| **Nota** | El audio se analiza en el navegador con Web Audio y solo viaja el JSON resultante. Es la decisión de arquitectura con mejor consecuencia de privacidad del producto, y hay que defenderla en cada feature nueva. Ya se declinó explícitamente el análisis batch en servidor |

### T12 · Pedidos sobre derechos de los datos

| | |
|---|---|
| **Datos** | `privacy_requests`: `profile_id`, `kind`, `details` (**texto libre escrito por el titular**), `requester_email`, `status`, `due_at`, `resolved_at`, `resolution_note` |
| **Dónde** | Tabla `privacy_requests` (migración 0030) · una copia del contenido en el buzón de soporte vía Resend · el panel de backstage lo lee |
| **Base legal** | Obligación legal — Arts. 12 y 15–22. Atender un pedido de derechos no es opcional, y tampoco lo es poder demostrar que se atendió |
| **Retención** | `details` y `requester_email`: **365 días desde la resolución**, no desde la llegada (`sweepPrivacyRequestDetails`). El resto de la fila se queda: es la prueba de que la obligación se cumplió en plazo |
| **Nota** | Es el dato personal **menos predecible del esquema**, porque es texto libre de alguien preguntando por sus propios datos: un pedido así tiende a nombrar locales, sets y motivos. Por eso el log registra la longitud y el tipo, nunca el contenido — es exactamente la forma que tenía el hallazgo S-03 |
| **Nota 2** | La ventana arranca en la resolución a propósito. Un pedido abierto a los 400 días es un incumplimiento, y borrar lo que la persona escribió destruiría el registro de qué pidió mientras el incumplimiento sigue vivo |

---

## Encargados

| Encargado | Qué trata | País | DPA |
|---|---|---|---|
| Vercel | Hosting, logs | EE.UU. — funciones en `iad1` (verificado 02/10) | Por confirmar |
| Supabase | Base de datos — **todo el dato de la app** | **EE.UU. — `us-east-2`, Ohio** (consola, 20/09) | Por confirmar |
| WorkOS | Identidad | EE.UU. | Por confirmar |
| Stripe | Pagos | EE.UU. | Por confirmar |
| PostHog | Analítica | **EE.UU.** | Por confirmar |
| Resend | Mails | Región del dominio de envío: **São Paulo (`sa-east-1`)**, confirmado en la consola de Resend el 28/12/2026 (antes, deducido del DNS el 17/12) | Por confirmar |
| Sentry | Reportes de error del servidor: nombre del evento, tipo y mensaje de la excepción (con los mails tapados desde el 16/12/2026), y metadata de una lista cerrada — `profileId` entre ellas. **Sin datos directos** (ni mail, ni nombre, ni IP del usuario, ni URL real), pero **no** «sin datos personales»: `profileId` es un identificador seudónimo que nosotros podemos reidentificar. Sin SDK, sin navegador, sin replay | **Sin confirmar** — región por organización, y si está activo en producción | **Por aceptar.** Su DPA no es automático: rige para quien lo acepta. Usa el Data Privacy Framework y las SCC de respaldo (leído el 16/12/2026) |
| Anthropic | Ordenamiento con IA | EE.UU. | **Incorporado por referencia** en los Commercial Terms, que rigen desde el primer uso de la API; SCC módulos 2 y 3 «deemed executed» (leído el 16/12/2026). Falta confirmar en la consola que la cuenta está bajo esos términos |
| GetSongBPM | Lookup por título | EE.UU. | **Sin DPA disponible**. **No activo en producción** (17/12/2026): `GETSONGBPM_API_KEY` no está en Vercel Production |
| ImprovMX — *agregado el 17/12/2026* | Recibe y reenvía **todo mail que llega a `@energycurve.app`**, incluido `hello@`, la dirección de contacto y de pedidos de privacidad que publica la política. No está en el código: está en el DNS (MX `mx1/mx2.improvmx.com`). **Confirmado en consola el 28/12/2026:** `hello@` va a la casilla de Gmail del proyecto; el resto de las direcciones, a una casilla personal de Gmail | **Sin confirmar** | **Sin confirmar.** Fila 55 de pendientes: dónde guarda, si hay DPA y si se declara |
| Google (Gmail) — *agregado el 17/12/2026* | La casilla que recibe el **formulario de contacto** (nombre, mail y mensaje de quien escribe) y los **avisos de pedidos de privacidad**: es el valor por defecto de `CONTACT_INBOX_EMAIL` en `services/contact-service.ts` y `services/privacy-request-email-service.ts`, y esa variable no está en Vercel Production | **Sin confirmar** | **Sin confirmar**: si es una cuenta personal de Gmail y no de Workspace, puede no haber DPA que aceptar. Fila 55 |
| ~~Crisp~~ | ~~Chat de soporte~~ | — | **NO ES ENCARGADO (verificado 11/09/2026).** No hay una sola referencia a Crisp en `app/`, `lib/`, `components/` ni `services/`. Que exista una variable en Vercel no crea un tratamiento: lo crea el código que la usa. Si se activa, entra en el mismo PR que lo activa — `tests/subprocessors-accuracy.test.ts` está escrito para que esa omisión se note |

**Todas las transferencias son fuera de la UE.** Si hay usuarios en la UE hace
falta un mecanismo válido, y hoy no hay cláusulas contractuales tipo declaradas
en ningún lado.

Sentry, ImprovMX y Gmail: re-leídos el 17/12/2026 contra la lista de variables de Vercel Production y el DNS. Sentry **no está activo** en producción (no hay `SENTRY_DSN`).

Mapa completo, TIA y los pasos para verificar cada mecanismo:
[`international-transfers.md`](international-transfers.md). La versión pública
y abreviada es `/subprocessors`, y está atada al código por un test: una
integración nueva que no se declare pone el test en rojo.

---

## Brechas, ordenadas por lo que costaría

1. **Sin borrado de cuenta self-serve.** Solo existe como acción de admin. Un
   usuario no puede ejercer el derecho de supresión sin mandar un mail.
2. ~~**Sin export de datos.**~~ **CERRADA 11/09/2026** — `GET /api/account/export`,
   enlazado desde `/dashboard/account`. Devuelve la cuenta entera en JSON, nombra
   lo que NO contiene (WorkOS, Stripe, PostHog) y repite que el audio nunca sale
   del dispositivo. Tres pedidos por hora.
3. **`billing_events` guarda payloads completos de Stripe para siempre**, y
   sobrevive al borrado de la cuenta.
4. ~~**Sin banner de consentimiento.**~~ **CERRADA 11/09/2026** (PR #182) — el
   silencio se lee como no, rechazar cuesta un clic igual que aceptar (con un test
   E2E que compara el color y la altura computados de los dos botones), y Do Not
   Track responde por el visitante. Queda un resto: PostHog conserva lo
   recolectado ANTES del banner, y qué hacer con eso es una decisión pendiente.
5. **Sin política de retención ni job de limpieza** en ningún tratamiento.
   Parcialmente en curso: el PR #183 cubre `billing_events`. Siguen sin política
   `analyses` y `playlist_versions`.
6. **Tokens de reset y verificación viajan en la URL** y quedan en los pageviews.
7. **Las invitaciones a sets no requieren aceptación.**
8. **Sin DPAs confirmados** con ningún encargado, y sin mecanismo de transferencia.
9. **El copy legal se autodeclara "placeholder"** en el encabezado de su archivo.

---

## Cómo verificar este documento

No hay que creerle, y desde el 11/09/2026 tampoco hay que acordarse:
`tests/ropa-accuracy.test.ts` lee las migraciones y falla si una columna de
`profiles`, `playlists` o `tracks` no está nombrada en este documento ni
declarada en el test como dato no personal. Agregar una columna obliga a decidir
cuál de las dos cosas es.

Ese test encontró **16 columnas sin declarar** el día que se escribió, incluidas
las dos que guardan la ruta de archivos del DJ. Un documento de compliance que
nadie verifica se convierte en la peor clase de error: el que se lee como
autoritativo en un data room.
