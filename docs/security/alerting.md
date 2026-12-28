# Alertas y detección de anomalías

**Proyecto 2 · Auditoría de Seguridad · F8.** Fecha: 2026-09-11.

## El punto de partida, dicho sin vueltas

**Hoy no hay ninguna alerta.** *(Ya no es del todo cierto: desde el 16/12/2026
hay una, el mail de la ordenación inteligente — ver «Alerta por mail de la
ordenación inteligente», abajo — y desde el 26/12/2026 hay un monitor de caídas,
que está justo después. El resto de este párrafo sigue valiendo para todo lo
demás.)* No hay Sentry, no hay log drain configurado, no
hay nadie ni nada mirando los logs. Todo lo que el app emite va a stdout, lo
retiene Vercel (un día en Hobby, un mes en Pro) y se lee solo si alguien entra a
buscarlo después de que algo ya pasó.

Eso significa que este documento no describe un sistema: describe **qué habría
que vigilar y con qué**, para que la decisión de gastar en ello se tome viendo
la lista concreta y no en abstracto.

Lo que sí se hizo en esta pasada, porque es la parte que no depende de ninguna
herramienta: **asegurar que los eventos que una alerta necesitaría existan**.
Una alerta sobre un evento que nadie emite es un documento, no un control.

## Actualización 11/09/2026 — ya hay dónde mirar

El párrafo de arriba se quedó sin la mitad de su premisa: **ahora sí hay
seguimiento de errores**. `lib/observability/sentry.ts` cuelga de `logError`, por
donde ya pasaba todo el servidor, más `onRequestError` de Next para los throws que
nadie capturó. Sin SDK: catorce dependencias y un plugin de webpack, en un
proyecto con Turbopack, a cambio de errores de navegador que no estábamos
pidiendo.

**Qué NO cubre, dicho acá para que nadie lo suponga:** errores del navegador, y
los stacks no están mapeados al código fuente. Si alguna de las dos cosas
empieza a doler, ahí sí el SDK paga su precio.

### La alerta que hay que crear (en Sentry, no en el código)

Una sola, y deliberadamente una sola: un catálogo de alertas que nadie atiende
entrena a ignorarlas.

| Campo | Valor |
|---|---|
| Tipo | Issue alert / Metric alert sobre tasa de error |
| Condición | Más de **10 eventos en 5 minutos** en `environment:production` |
| Acción | Mail a hello@energycurve.app |
| Intervalo | Máximo una notificación por hora, para que un incidente no se convierta en cien mails |

**Por qué 10 en 5 minutos y no "cualquier error".** El producto emite errores
normales —un archivo que no decodifica, un tag ilegible— y una alerta que salta
con el primero se apaga en una semana. Diez en cinco minutos es un cambio de
régimen, no un martes.

**El caso que la justifica**, y conviene tenerlo escrito: el ordenamiento con IA
**nunca funcionó en producción**. La ruta pedía 55 s a Anthropic y la plataforma la
mataba a los 10-15 s, así que todas las peticiones caían al heurístico. Se supo
porque un usuario lo reportó desde el teléfono, semanas después. Con esta alerta
habría saltado con el primer puñado de peticiones.

### Qué se manda y qué no

La metadata pasa por **lista blanca** antes de salir. El logger llevaba direcciones
de mail (`auth.password_reset_rate_limited` llevaba una; desde el 18/12/2026 los
eventos de auth llevan hash y dominio) y Sentry es un encargado
en EE.UU.: reenviar la metadata tal cual habría sido una fuga con la suite en
verde. Hay dos tests, y uno lee los bytes que saldrían por el camino real.

Sí se manda `profileId`, que es un UUID opaco y es el mínimo para saber si dos
errores son de la misma persona. Declarado en el RoPA. **Falta el DPA con Sentry
— eso es tuyo.**

El tope es de 60 eventos por minuto y por proceso: una dependencia caída produce
errores en bucle, y lo primero que hace un reporter sin techo durante un incidente
es convertir una caída en dos gastando la cuota entera.

## Alerta por mail de la ordenación inteligente

**16/12/2026.** La primera alerta que corre en el código y no en un panel de
terceros. Cuando la ordenación inteligente cae al heurístico por un motivo que
reintentar no arregla, le llega un mail al admin.

**Por qué esta y no otra.** La ordenación con IA corrió sobre el heurístico
setenta y seis días porque la cuenta de Anthropic no tenía crédito (la cifra es
la de `lib/smart-order/classify-failure.ts`). El DJ recibía
un orden usable y un aviso educado, que es lo correcto, y por eso nadie lo
reportó. El panel del backstage (`smart_order_runs`, migración 0035) ya lo dice,
pero un panel se lee cuando alguien lo abre. Esto es la mitad que empuja.

| Campo | Valor |
|---|---|
| Dispara con | `unfunded` (sin crédito), `not_configured` (falta `ANTHROPIC_API_KEY`), `not_authorized` (la key no se acepta), `model_unavailable` (el modelo no está en la cuenta). Es `STRUCTURAL_REASONS` de `lib/backstage/smart-order-health.ts`: la misma lista que pone el panel en «down» |
| No dispara con | `timeout`, `rate_limited`, `upstream_down`, `bad_request`, `invalid_answer`, `truncated`, `refusal`, `error`: van y vienen, se leen como proporción en el panel |
| Tope | **Una por día (UTC) por motivo y por entorno** |
| Destinatario | La lista de admins del backstage, `BACKSTAGE_ADMIN_EMAILS` (`getBackstageAdminEmails`). Mientras la variable no esté en Vercel (S-08), es el fallback del código |
| Entornos | Sólo despliegues (`VERCEL_ENV` = `production` o `preview`). Nunca local: sin key, cada orden local es `not_configured`, y la suite e2e corre un build de producción en la máquina |
| Lleva | El motivo, el entorno, la hora (UTC), cuántas órdenes cayeron por ese motivo en las últimas 24 h, qué hacer, un botón al backstage y el link a esta sección |
| No lleva | Nada de la persona: ni su email, ni `profileId`, ni la playlist, ni títulos de temas. La función de entrada recibe **sólo el motivo**; no hay forma de pasarle más por error |
| Código | `services/smart-order-alert-service.ts`, llamado desde la ruta de la ordenación después de registrar la corrida |

### Cómo se cumple el tope con varias instancias

Sin tabla nueva ni migración. Reusa `rate_limit_buckets` (migración 0029) a
través de la misma RPC `consume_rate_limit` de los limitadores: límite 1, ventana
de un día alineada a la época, clave `alert:smart_order:<entorno>:<motivo>`.
Postgres serializa el reclamo sobre la clave primaria, así que dos instancias que
fallan en el mismo segundo no pueden ganar las dos. El barrido de retención borra
buckets de más de un día (`RATE_LIMIT_BUCKET_RETENTION_DAYS`), que nunca toca la
ventana en curso; un test fija esa relación.

**Falla cerrada.** Si el reclamo no se puede escribir, no hay mail. Los
limitadores fallan abiertos y está bien para ellos; acá abierto significaría un
mail por orden mientras la base esté inestable. Lo que sí queda es
`rate_limit.unavailable` en el stream de errores.

### Qué nunca hace

- **No frena ni rompe la respuesta.** Corre con `after()` de Next, cuando el
  stream ya terminó, y todo va dentro de un `catch` que loguea
  `smart_order.alert_failed`. Fuera de un request (tests, scripts) corre como
  promesa suelta.
- **No gasta el cupo del día sin poder mandar.** Si Resend no está configurado
  en el entorno, loguea `smart_order.alert_skipped` y no toca el bucket.

### Límites, dichos

1. **El cupo se reclama antes de mandar.** Si Resend falla, ese día no llega
   mail; queda `email.send_failed` en el stream de errores y el panel sigue
   mostrando la caída. Al día siguiente, la primera orden que caiga lo reintenta.
2. **Sólo avisa si alguien pide una orden.** Si nadie usa la ordenación, no hay
   corrida que falle y no hay mail. Es una alerta sobre uso real, no un chequeo
   periódico.
3. **«Una por día» es por día UTC**, no 24 h móviles: una caída a las 23:50 UTC
   puede mandar a las 23:50 y otra vez a las 00:05.
4. **El link al panel apunta a producción.** Un mail de `preview` lo dice: el
   panel lee las corridas de producción y puede no mostrarla.
5. **No se vio llegar todavía en un entorno real.** Los tests son con mocks. La
   sesión `ALERTA` del banco es para eso.

Eventos: `smart_order.alert_sent` (con `reason`, `environment`, `count`,
`recipients` y `delivered`, todos conteos: nunca la lista de admins),
`smart_order.alert_skipped`, `smart_order.alert_failed` y
`smart_order.fallback_count_unavailable` (no se pudo contar; el mail lo dice en
vez de inventar un número).

## Monitor de caídas

**26/12/2026.** Lo que faltaba: algo que mire desde afuera. La alerta de arriba
corre adentro de la app, así que no puede avisar que la app no responde.

| Campo | Valor |
|---|---|
| Qué mira | `GET https://energycurve.app/api/health`: la app y una consulta real a la base. 200 es sano; cualquier otra cosa, o 30 s sin respuesta, es un fallo |
| Cada cuánto | Programado cada 15 minutos con GitHub Actions (`.github/workflows/uptime.yml`); **visto el 28/12/2026: corre cada 3 a 8 horas** |
| Cuándo es una caída | Dos fallos seguidos, con dos minutos de diferencia. Uno solo no avisa |
| Qué hace | Un mail por Resend a cada admin y el run en rojo |
| Tope | Un mail al empezar, otro en el chequeo siguiente y un recordatorio cada 24 chequeos fallidos (unas 6 h). Lo decide leyendo cómo terminaron las corridas anteriores del mismo workflow |
| Lleva | Qué contestó en cada intento, la hora (UTC), el link a la corrida y al runbook |
| No lleva | Nada de usuarios. El log del repo es público: no imprime direcciones, ni la key, ni lo que contesta Resend cuando falla |
| Necesita | Tres secrets del repo: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `BACKSTAGE_ADMIN_EMAILS` (cargados; confirmado el 28/12/2026) |
| Código | `scripts/uptime-check.mjs`, sin dependencias; `tests/uptime-check.test.ts` |

**Sin los secrets igual sirve a medias:** chequea, y si hay caída el run queda
en rojo con un aviso que nombra el secret que falta. Ahí lo único que llega es
el mail que GitHub manda por un workflow programado que falla, y sólo a una
persona: la última que editó el `cron`.

**Para probarlo sin una caída:** Actions → Uptime → Run workflow, con «Mandar un
mail de prueba» tildado. Manda un mail marcado `[PRUEBA]` y no toca producción.

### Límites, dichos

1. **No es al minuto.** GitHub atrasa y a veces saltea corridas programadas
   cuando está cargado. Con lo visto (3 a 8 horas entre corridas), una caída puede tardar horas en avisar o no verse.
2. **GitHub apaga los workflows programados de un repo público después de 60
   días sin actividad.** Avisa por mail antes; se vuelve a prender en Actions.
3. **Si se cae GitHub o Resend, no hay aviso.** Es un solo observador.
4. **No avisa cuando se recupera.** El run siguiente en verde es la señal.
5. **Mira una ruta.** Que `/api/health` conteste 200 no dice que se pueda entrar,
   pagar ni ordenar: eso sigue en el catálogo de abajo.
6. **El mail de prueba llegó** (28/12/2026). Uno por una caída real todavía no
   se vio.

---

## Dos eventos que faltaban

Se encontraron enumerando los 179 eventos estructurados que el código emite y
buscando los caminos que **devuelven un rechazo sin dejar rastro**.

### `billing.webhook.missing_signature`

Un webhook con firma **inválida** ya emitía `billing.webhook.bad_signature`. Uno
**sin header de firma** devolvía 400 en silencio.

Es al revés de como debería: el request sin firma es el sondeo barato —alguien
POSTeando contra una ruta de billing conocida a ver qué contesta— y era
justamente el invisible. Ahora se loguea.

### `backstage.non_admin_attempt`

Un usuario autenticado que entra a `/backstage` sin estar en la allowlist es
redirigido a su dashboard, en silencio total.

El redirect silencioso se queda: el panel no debe anunciar su existencia. Lo que
no se queda es que no hubiera registro, porque "una cuenta autenticada está
golpeando `/backstage` repetidamente" es literalmente la única anomalía de
autorización que este producto puede tener. Se emite a nivel `warn`, no `error`:
un hit suele ser un bookmark viejo, y lo que significa algo es la **frecuencia**.

Loguea el `workosUserId`, no el email — el logging sin PII en claro es un
requisito que ya se cerró en esta misma fase y no se rompe acá.

---

## Catálogo de alertas propuesto

Cada fila nombra un evento que el código **realmente emite hoy**. Los nombres
están fijados por `tests/alerting-events.test.ts`: si alguien renombra un evento,
el test se pone rojo y este documento no queda mintiendo en silencio.

### P1 — despertar a alguien

| Evento | Umbral | Qué significa | Qué hacer |
|---|---|---|---|
| `admin_audit.write_failed` | 1 | Se ejecutó una acción privilegiada y **no quedó registrada**. | Verificar si la migración 0027 está aplicada; reconstruir qué pasó desde los logs antes de que expiren. |
| `backstage.user_deleted` | cualquiera fuera de una ventana esperada | Un borrado irreversible de una cuenta. | Confirmar contra `admin_audit_log` que fue intencional. |
| `billing.webhook.bad_signature` | >5 en 10 min | O el secreto está mal configurado, o alguien está forjando eventos de pago. | Comparar `STRIPE_WEBHOOK_SECRET` contra el dashboard antes de asumir ataque. |
| `analysis.record_failed` + `playlist.create_failed` | >10 en 5 min | La base no acepta escrituras. Probablemente Supabase pausado o caído. | Runbook de incidente. |

### P2 — mirar el mismo día

| Evento | Umbral | Qué significa |
|---|---|---|
| `backstage.non_admin_attempt` | >3 del mismo `workosUserId` en 1 h | Alguien está probando el panel. |
| `billing.webhook.missing_signature` | >20 en 1 h | Sondeo contra la ruta de billing. |
| `backstage.untrusted_origin` | 1 | Un request al panel desde otro origen. No debería pasar nunca desde la UI. |
| `auth.login_blocked_suspended` | >5 del mismo usuario | Una cuenta suspendida insistiendo. |
| `retention.audit_email_sweep_failed` / `retention.orphan_sweep_failed` | 1 | El barrido de retención no corre ⇒ obligación de borrado incumplida. |
| `account.data_exported` | >3 de la misma cuenta en 1 h | El rate limit ya lo corta en 3/hora; llegar al techo repetidamente es raro. |

### P3 — tendencia semanal

| Evento | Qué vigilar |
|---|---|
| `playlist.action_rate_limited`, `contact.rate_limited`, `auth.password_reset_rate_limited` | Un salto sostenido es abuso o un límite mal calibrado. Distinguir cuál requiere mirar la distribución por clave, no el total. |
| `workos.runtime_error` | Degradación del proveedor de identidad. |
| `playlist.title_lookup_failed` | GetSongBPM caído o con la cuota agotada. |
| `backstage.posthog_query_failed` | El panel de analytics dejó de resolver. |

---

## Lo que este catálogo **no** puede detectar

Honestidad sobre los límites, porque una lista de alertas invita a creer que
cubre todo:

1. ~~**El rate limiter es por instancia.**~~ **CERRADO** (migración 0029): el
   contador vive en `rate_limit_buckets` y la ventana está alineada a la época,
   así que todas las instancias cuentan sobre la misma fila. **Los eventos
   `*_rate_limited` ahora significan otra cosa**: antes contaban lo que vio una
   instancia, ahora cuentan a la persona. Un umbral que antes subestimaba el
   tráfico real —medía contra la instancia más ocupada— ahora lo mide entero, así
   que los umbrales existentes van a dispararse antes y eso es correcto, no un
   falso positivo.

   Queda una imprecisión, chica y conocida: la ventana es fija, no deslizante, así
   que una ráfaga a caballo de un borde puede llegar a 2× el límite entre dos
   ventanas contiguas. Una alerta sobre `*_rate_limited` no debería tratar un
   pico de 2× como imposible.
2. **No hay correlación entre eventos.** Sin un destino que agregue, "5 logins
   fallidos seguidos de un cambio de contraseña exitoso" no es detectable — cada
   línea existe, la secuencia no.
3. **La lectura de datos no deja rastro.** Un acceso legítimo a un set propio no
   se loguea, y no debería: loguear cada lectura crearía un registro de qué
   escucha cada DJ, que es exactamente el dato que este producto promete no
   acumular. El control contra lectura indebida es la verificación de propiedad,
   no la detección.

---

## Cómo llegar a tener alertas, de más barato a más caro

Decisión de Robertino en los tres casos.

1. **Vercel Log Drains a una herramienta gratuita** (Better Stack / Axiom tienen
   planes free). Requiere plan Pro de Vercel. Es lo que menos código toca: los
   eventos ya son JSON con `event` como campo, así que las consultas de la tabla
   de arriba se escriben directo.
2. **Sentry** (free tier: 5k errores/mes). Captura excepciones con stack, que es
   lo que los `logError` de arriba no dan. Agrega un SDK al bundle — verificar
   contra la promesa de privacidad y el banner de consentimiento antes de
   activarlo en el cliente; en el server no toca esa promesa.
3. **Un endpoint propio + cron** que consulte y notifique. Más barato en dinero y
   más caro en todo lo demás; no lo recomiendo para un equipo de una persona.

`/api/health` lo mira el monitor de caídas (arriba, desde el 26/12/2026).
`.github/workflows/keep-supabase-alive.yml` sigue, lunes y jueves: existe para
que Supabase no pause el proyecto y no depende de que el monitor esté prendido.
El timeout de los dos es de 30 s porque el endpoint tardó hasta **3.57 s** en
producción (`docs/qa/performance-baseline-2026-09.md`): por debajo de 4 s, un
monitor reporta caídas que no son.
