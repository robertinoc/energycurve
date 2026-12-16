# Once sesiones del banco, pre-verificadas por máquina — 16/12/2026 (lote del 16/12, tarea 19)

**Nada de esto cambia el estado de una fila.** Las marca Robertino. Esto es
lo que una comprobación mecánica pudo contestar, con la evidencia, para que
sepa qué le queda. Sigue el formato de `docs/qa/prevalidacion-banco-l20-l21.md`
(21/10). Las mismas marcas están en el banco, en el campo `machine` de cada
fila (`{status, evidence, date}`), y la página las muestra debajo del título y
dentro de la fila, sin tocar la píldora de estado.

Sesiones: ESPERA, VIGENTE, PLAZO, FUENTES, DUP, TONO, MUROS, MUESTRA,
ANALIZAR, L20 y L22: **39 filas, 8 pre-verificadas por máquina y 31 solo a
mano.** Ninguna falló.

## Qué quiere decir cada marca

- **Pre-verificada por máquina**: lo fáctico de «Qué tenés que ver» lo afirmó
  una máquina el 16/12 (un test, una request a producción, una spec de
  Playwright) y dio lo esperado. Lo que queda (el teléfono, un juicio) lo dice
  la evidencia.
- **Solo a mano**: algo fáctico de la fila necesita lo que la máquina no puede
  o no debe hacer: un pago o Stripe con su CLI, una llamada a la IA que
  cuesta, una consola tuya (Supabase o PostHog de producción, Stripe,
  Anthropic), un registro en producción, el dispositivo físico o el oído. La
  evidencia dice qué parte sí cubren los tests.

## De dónde sale la evidencia

- **Qué sirve producción**: `3e2ea18` (API de deployments de GitHub,
  entorno Production, deploy `success` el 16/12 a las 22:01 UTC), que es
  `origin/main`. Desde `654b952` (el PR #332, desplegado el 13/12 a las
  04:17 UTC) sólo cambiaron tres archivos de `docs/`. Así que los tests de
  vitest corrieron sobre el mismo código que sirve producción.
- **Vitest** (worktree desde `origin/main`, 16/12): la suite entera, 228
  archivos, 3483 pasan y 6 se saltean, exit 0. Por sesión: ESPERA 4 archivos
  / 37 tests; PLAZO 5 / 48; VIGENTE 2 / 41; L22 2 / 14; L20 5 / 93; MUROS 6 /
  68; MUESTRA 2 / 14; ANALIZAR 2 / 19; DUP 4 / 47; TONO 3 / 69. Todos exit 0.
- **Producción por HTTP**: sólo GET, sin sesión: las doce comparaciones, la
  portada en los dos idiomas, `llms.txt`, los dos artículos de L22,
  `/pricing` y `/api/billing/status`. Más un GET a `rekordbox.com/en/plan/`
  para L20.1.
- **Playwright autenticado**, contra un `next start` local del mismo commit y
  la base de dev compartida, con las cuentas e2e-free y e2e-proPlus:
  `npx playwright test --project=setup --project=auth-free --project=auth-proPlus e2e/sales-walls.auth.spec.ts e2e/free-plan-cap.auth.spec.ts e2e/example-set.auth.spec.ts e2e/import-to-analysis.auth.spec.ts`
  → **10 pasan, 7 se saltean (los proyectos donde cada spec dice que no
  corre), 0 fallan**, 53 s. Antes y después, `node scripts/seed-scale.mjs
  status` dio lo mismo (9 perfiles, 1 playlist, 12 temas, 1 análisis, 0
  marcadas): las specs borraron lo suyo. No se sembró nada con
  `seed-scale`. Ninguna sesión de Claude de EnergyCurve estaba viva para
  avisarle (`list_sessions`: todas `live: false`).
- **No se llamó a Anthropic, no se tocó Stripe, no se mandó ningún mail.**

## Pre-verificadas por máquina (8)

| Fila | Evidencia y lo que te queda |
|---|---|
| L20.1 | GET a producción; producción sirve `3e2ea18` (API de deployments de GitHub, deploy exitoso el 16/12 22:01 UTC), el mismo código que `654b952` más tres archivos de `docs/`. Las dos páginas dicen Core €10 y Creative €15 por mes (€120 y €180 al año), y €19 y €23 sólo como «Core + Cloud Option» y «Creative + Cloud Option». GET a `rekordbox.com/en/plan/`: los mismos números (10/120, 15/180, 19, 23), servidos en USD. **La fila quedó vieja**: espera US$ y «20 October 2026», y desde la relectura del 07/12 (FUENTES) la página dice «7 December 2026» y euros, con la aclaración de que Rekordbox cobra por región. Te queda, si querés, mirar rekordbox.com desde tu navegador. |
| L20.7 | GET a producción. Portada y `/es`: 4 enlaces a StageLink (menú, bloque de la familia, pie ×2), los 4 con `utm_source=energycurve&utm_medium=crosspromo`; ningún enlace propio con utm. `/compare/rekordbox-vs-serato-vs-traktor` y su gemela: 13 externos, los 13 con `utm_source=energycurve` (las fuentes con `utm_medium=referral&utm_campaign=compare-sources`); ningún propio con utm. `llms.txt`: 74 URLs, una sola con `utm_`, la de StageLink. `tests/utm-convention.test.ts` verde. No le queda nada mecánico: pasar el mouse es lo mismo que esto. |
| L22.2 | `tests/plan-card-no-date.test.ts` (5 tests, verde): un plan activo sin fecha muestra «Sin fecha de renovación registrada.» / «No renewal date on record.» y nunca la frase con fecha, en los dos idiomas. Account y dashboard usan el mismo `PlanCard`. producción sirve `3e2ea18` (API de deployments de GitHub, deploy exitoso el 16/12 22:01 UTC), el mismo código que `654b952` más tres archivos de `docs/`, que trae el arreglo. No se miró con tu cuenta de cortesía: es la única que llega a ese estado en producción. |
| MUROS.1 | e2e `free-plan-cap.auth.spec.ts` (AUD.4), contra un `next start` local de ese commit y la base de dev, el 16/12, cuenta e2e-free a 375 px: el cuarto import por archivo muestra el muro («Llegaste a 3 playlists en tu plan», PRO, «borrá uno de los tuyos»), no se guarda la cuarta, no hay scroll horizontal, axe sin violaciones, y «Ver planes» pasa por `/api/sales-wall` y llega a pricing. Los caminos «A mano» y «Tus archivos de audio» los cubre `tests/playlist-limit-wall.test.ts` a nivel de ruta, no en un navegador. Te queda la app instalada y si se siente un castigo. |
| MUROS.2 | e2e `sales-walls.auth.spec.ts` (MUROS.2), contra un `next start` local de ese commit y la base de dev, el 16/12, FREE a 375 px con el cupo gastado: «Ordenación inteligente» apagado, el muro «Con PRO son 3 ordenamientos con IA por mes.», «Ver planes» por `/api/sales-wall`, sin scroll horizontal, axe limpio. El resto del texto (PRO+ sin límite, lo ya ordenado sigue igual) no lo afirma ningún test: leelo vos. |
| MUROS.3 | e2e `sales-walls.auth.spec.ts`, las dos de MUROS.3, contra un `next start` local de ese commit y la base de dev, el 16/12: cuando el score sube aparece la franja «Subiste el score de 1.0 a …» con PRO y «Ver planes», ningún diálogo encima, sin scroll horizontal; cuando baja, nada. Te queda el juicio (logro o aviso de venta) y el caso de cambiar sólo el género, que ningún test prueba. |
| ANALIZAR.2 | e2e ANALIZAR.E2E, contra un `next start` local de ese commit y la base de dev, el 16/12: en la segunda visita «Analizar set» sigue primero y la nota ya no está; después de analizar, la fila de siempre. `tests/playlist-analyze-states.test.ts` verde: el texto nombra la curva, los saltos y qué mover, dice que es gratis y no menciona planes, en los dos idiomas. Te queda el tono: guía o empujón. |
| FUENTES.1 | GET a las doce páginas en producción; producción sirve `3e2ea18` (API de deployments de GitHub, deploy exitoso el 16/12 22:01 UTC), el mismo código que `654b952` más tres archivos de `docs/`. Las doce dicen «7 December 2026» / «7 de diciembre de 2026» al pie y en la tabla (de 2 a 4 veces cada una), y ninguna tiene 27/09, 02/10 ni 20/10. La única fecha vieja es «26 September 2026» en Mixed In Key (EN y ES), y es a propósito: cuenta que ese día la tienda mostró pesos. SetFlow: Weekend Pass £3.99 / £3,99. Rekordbox en euros, con la aclaración de la región. No le queda nada mecánico. |

## Solo a mano (31)

| Fila | Por qué, y lo que la máquina sí cubrió |
|---|---|
| L20.2 | Registrarse de verdad en producción y leer la fila en Supabase de producción: la máquina no crea cuentas ni lee esa base. Lo que sí corrió: `tests/first-touch.test.ts` (normalización, sin query string, se guarda una sola vez, la ruta exige sesión), verde. |
| L20.3 | Lo mismo que L20.2, rechazando el banner. `tests/first-touch.test.ts` afirma «stores nothing when the visitor said no» y «sends nothing without consent», verde; que en producción no quede nada lo dice sólo la base. |
| L20.4 | Necesita la sesión de admin del backstage y Supabase de producción para comparar. `tests/backstage-acquisition.test.ts` (Unknown primero y contado, semanas desde el lunes, «X of N», umbral de 20) verde. |
| L20.5 | Necesita la consola de Stripe de producción. El cálculo lo cubre `tests/backstage-acquisition.test.ts`, verde; la coincidencia con Stripe, nadie. |
| L20.6 | Necesita PostHog y las variables de Vercel. `tests/backstage-tool-usage.test.ts` verde, pero la consulta HogQL sigue sin correr contra PostHog real. |
| L22.1 | El teléfono, VoiceOver y el juicio de DJ. Por máquina (GET a producción): los dos gráficos están en el HTML con `role="img"` y un `aria-label` con los números («Antes: energía 4, 5, 5, 8, 4, 6, 7, 9, 8. … +3 entre los temas 3 y 4, −4 entre los temas 4 y 5»; «Después: … ninguno»; el de géneros, cada uno con su subida y su bajada), y la frase de arriba dice que la bajada cómoda es «igual o más grande» que la subida. `tests/blog-figures.test.ts` verde. Qué lee VoiceOver con eso no lo escuchó nadie. |
| MUROS.4 | La consola de PostHog. `tests/server-event-consent.test.ts` y `tests/sales-wall-consent.test.ts` verdes: el servidor no emite sin la cookie. Lo que llega a PostHog de verdad sólo se ve allá. |
| MUROS.5 | Un navegador real mandando `Sec-GPC: 1`, y PostHog. `tests/consent.test.ts` y `tests/server-event-consent.test.ts` verdes. |
| MUESTRA.1 | Los eventos en PostHog sólo los manda un navegador de verdad (la fila lo explica: el filtro de bots descarta los automatizados), y los diez segundos son juicio. Por máquina: e2e `example-set.auth.spec.ts` (MUESTRA.1, cuenta e2e-free sin playlists, contra un `next start` local de ese commit y la base de dev, el 16/12) verde, y `tests/example-set.test.ts` + `example-set-preview.test.ts` verdes. |
| ANALIZAR.1 | El celular físico: la muesca, la barra de inicio y el giro no se emulan. Por máquina, contra un `next start` local de ese commit y la base de dev, el 16/12: e2e `import-to-analysis.auth.spec.ts` ANALIZAR.E2E (FREE, 375 px: «Analizar set» arriba y con más del 80 % del ancho, «Lo que sigue» con curva y saltos y su botón llega al análisis, el menú Exportar entra en pantalla, sin scroll horizontal, axe limpio) y ANALIZAR.MENU (PRO+, todas las acciones) verdes. |
| ANALIZAR.3 | SQL en Supabase de producción y PostHog: consolas tuyas. `tests/analyze-cta-events.test.ts` verde (los tres `placement`). |
| ESPERA.1 | Una ordenación real llama a Anthropic y cuesta; y lo que se juzga es la espera vivida. Por máquina: `smart-order-wait`, `smart-order-cancel`, `smart-order-cancel-billing` y `smart-order-stream` (4 archivos, 37 tests, verdes): las etapas salen del stream y no del reloj, «Suele tardar unos 10 segundos», el aviso a los 20 s, la fracción real cuando llegan los temas y cancelar en cada etapa. |
| ESPERA.2 | El celular con la app instalada. La geometría de la curva (un solo trazo, sin dividir por cero) la cubre `tests/smart-order-wait.test.ts`; cómo queda en la PWA, no. |
| ESPERA.3 | El ajuste del sistema en un dispositivo, y una corrida real. `tests/smart-order-wait.test.ts` («reduced motion») verde: en `app/globals.css` el pulso queda sin animación y con opacidad 0,45, y el llenado sin transición. La fila habla de «el aviso de los 30 s»: desde el 02/12 son 20 s (`LONG_WAIT_MS`). |
| ESPERA.4 | Una corrida real que se cancela a mitad cuesta (Anthropic), y la cancelación que viaja por Vercel no se simula. `tests/smart-order-cancel-billing.test.ts` verde: en PRO y en FREE, una ordenación cancelada no gasta cupo ni queda registrada; una completa gasta una. |
| PLAZO.1 | Cronometrar la generación real: cuesta (Anthropic) y es justo lo que los tests no miden. Por máquina: `smart-order-thinking`, `smart-order-run`, `smart-order-label`, `smart-order-health` y `api-smart-order-guards` (5 archivos, 48 tests, verdes): pensamiento apagado en el modelo por defecto, el botón nunca dice que la IA ordenó si no lo hizo. |
| PLAZO.2 | Tiempo y costo reales: necesita una corrida con IA y la consola de Anthropic. Mismos tests que PLAZO.1, verdes. |
| PLAZO.3 | 80 temas con IA real: cuesta y tarda; el plazo de 120 s con datos reales es lo que se mide. Mismos tests que PLAZO.1, verdes. |
| PLAZO.4 | El MINITEL con IA real y un reloj. `tests/smart-order-thinking.test.ts` verde (pensamiento apagado en el modelo por defecto); el modelo que corre en producción depende de `SMART_ORDER_MODEL` en Vercel, que la máquina no ve. |
| VIGENTE.1 | Necesita una ordenación con IA real (cuesta). `tests/screen-state.test.ts` verde con sets armados: después de la IA, los arreglos son los del orden en pantalla, «Podés llegar a» es el puntaje real de aplicarlos y hay un solo conteo. |
| VIGENTE.2 | Necesita una ordenación con IA real. `tests/screen-state.test.ts` verde: sin nada que suba el score, ni destino ni «Aplicar los N», y el estado de orden recomendado. |
| VIGENTE.3 | «Volver al original» necesita antes un orden de la IA (cuesta). Que el score se mueva al arrastrar lo afirma `tests/screen-state.test.ts` («moves with hand moves»), sobre la función, no arrastrando en un navegador. |
| VIGENTE.4 | Hoy no hay e2e que arrastre un tema en una cuenta PRO con forma elegida, y escribirlo pide sembrar un set en la cuenta PRO compartida de dev. `tests/screen-state.test.ts` («scores against the declared shape, like the server») verde, sobre la función; que la pantalla le pase la forma no lo prueba nadie. |
| TONO.1 | El oído: decidir quién acierta la tonalidad no lo puede hacer el repo (la fila lo dice). Los tests de tonalidad (`key-accuracy`, `key-major-margin`, `measured-audio-keys`: 69 tests, verdes) miden coincidencia con Traktor, no acierto. |
| DUP.1 | Una compra en modo test de Stripe con `stripe listen` y una cuenta propia. Por máquina: `tests/billing-current-plan-ui.test.ts` (la tarjeta muestra el plan actual en vez de comprarlo, y el otro plan pago es «cambiar de plan») y `tests/api-billing-guards.test.ts` verdes. GET a producción sin sesión: `/api/billing/status` → `{"signedIn":false}`, y `/pricing` no dice «Your current plan». producción sirve `3e2ea18` (API de deployments de GitHub, deploy exitoso el 16/12 22:01 UTC), el mismo código que `654b952` más tres archivos de `docs/`: el PR #332 está desplegado desde el 13/12. |
| DUP.2 | Stripe en modo test y una sesión real. `tests/api-billing-guards.test.ts` verde: el segundo checkout del mismo plan da 409, también en el otro intervalo, en `past_due` y aunque el perfil no se haya actualizado; y no llega al checkout de Stripe si Stripe no puede decir qué tiene el cliente. |
| DUP.3 | El portal de Stripe con su configuración real (`subscription_update`). `tests/api-billing-guards.test.ts` verde: PRO+ para un PRO va al camino de cambio de plan, no a una suscripción nueva. |
| DUP.4 | Lo que no pueden afirmar los tests es el orden y la forma de los eventos de Stripe de verdad (lo dice la sesión). `tests/duplicate-subscriptions.test.ts` verde: borrar la duplicada deja PRO apuntando a la que queda, y no se fía de una lista que no se actualizó. |
| DUP.5 | Eventos reales de Stripe. `tests/duplicate-subscriptions.test.ts` verde: un `updated` de la que no es vigente no pisa la PRO+, y se loguea con su nombre, sin datos personales. |
| DUP.6 | Eventos reales de Stripe. `tests/duplicate-subscriptions.test.ts` («still ends the plan when the deleted subscription was the only one») y `api-billing-guards` («can still buy after the old subscription has ended») verdes. |
| DUP.7 | Necesita una cuenta PRO con el cupo gastado: escribir `feature_usage` en la cuenta compartida de dev, que este lote no hace. `tests/billing-current-plan-ui.test.ts` verde: el muro dice que el tope es mensual, el día del reinicio (el 1 del mes siguiente en UTC, aun la última noche en una zona del oeste) y que pagar PRO no suma; su única salida es PRO+. |

## Lo que salió además

1. **L20.1 quedó vieja.** Espera US$ y «20 October 2026»; desde la relectura
   del 07/12 (FUENTES) la página dice «7 December 2026» y euros, con la
   aclaración de la región. Los números son los mismos que hoy sirve
   rekordbox.com (en USD). No es un bug de la página: es la fila, que FUENTES
   ya reemplaza en esa parte.
2. **ESPERA dice «30 s» en dos lugares** (el «por qué» de la sesión y el
   «Qué tenés que ver» de ESPERA.3) y el aviso sale a los 20 s desde el 02/12
   (`LONG_WAIT_MS = 20_000`, `tests/smart-order-wait.test.ts`). ESPERA.1 ya
   dice 20 s. No se corrigió el texto de la fila: es una nota en su
   evidencia.
3. **El recuadro «Antes de empezar» del banco se rompía**: era un `flex` en
   fila, y con un tag, seis párrafos y una lista cada uno quedaba como una
   columna angosta; a 390 px la página se iba ~690 px de costado (medido con
   Chromium sobre la versión de `main`). Arreglado en este PR (dos reglas de
   CSS: el recuadro en bloque, el título y el subtítulo de cada fila en
   líneas separadas). Ahora el desborde a 390 px es 0.
4. **Ruido conocido en las specs**: `The destination stream closed early` en
   `/dashboard` durante el login (aparece también en las corridas de
   lotes anteriores, `_worktrees/ec-*-e2e.log`), y un
   `analysis.record_failed` por clave foránea en MUROS.3: la spec borra su
   playlist mientras el análisis todavía se está guardando. Ninguno falla un
   test; el segundo es de la limpieza de la spec, no del producto.
