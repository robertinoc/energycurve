# Un cliente con dos suscripciones activas — cómo resolverlo sin que pierda el plan

**Escrito el 13/12/2026**, por el caso de ese día: un cliente PRO gastó las 3
ordenaciones con IA del mes, vio el muro y volvió a pagar PRO creyendo que
sumaba 3 más. Quedó con **dos suscripciones "EnergyCurve PRO" activas en el
mismo cliente de Stripe** (creadas el 04/12 y el 11/12) y dos cobros de
US$9.99.

Sirve **antes y después** de desplegar el PR que lo corrige
(`claude/duplicate-subscription-guard`). El paso que cambia está marcado.

Todo lo hace una persona en el panel de Stripe y en Supabase. Ningún paso de
este documento llama a la API de Stripe desde código ni escribe en la base.

---

## 0. Qué cancelar y por qué en este orden

- **Se queda la más vieja** (la del 04/12). Es la que tiene el ciclo de
  facturación original, y es la que el código nuevo elige como vigente a
  igualdad de plan. Si un día hay una PRO y una PRO+, se queda la **PRO+** y se
  cancela la PRO (el código elige el plan más alto).
- **Se cancela la duplicada (la del 11/12) de inmediato, no "al final del
  período"**: si se programa para fin de período, el cliente sigue con dos
  suscripciones vivas un mes y se le cobra otra vez si alguien se olvida.
- **Se reembolsa el pago de la duplicada completo** (US$9.99). No le dio nada:
  PRO ya lo tenía, y pagar PRO otra vez no suma ordenaciones.
- **Salvo que el cliente prefiera subir a PRO+** en vez del reembolso: entonces
  no se siguen los pasos 3 a 5, sino la sección 6.

Por qué el orden importa con el código **actual** (antes del PR): el webhook
aplica el último evento que llega. Al cancelar la duplicada, Stripe manda
`customer.subscription.deleted` y el perfil pasa a `canceled` → el cliente
queda con límites de FREE **aunque siga pagando la otra**. Por eso, antes del
deploy, hay un paso 3b que vuelve a sincronizar el perfil desde la suscripción
que queda.

---

## 1. Identificar las dos suscripciones (Stripe, modo **live**)

1. Stripe → **Customers** → buscá el email del cliente. Ojo: la cuenta es
   compartida con StageLink; mirá que las suscripciones digan
   **EnergyCurve PRO** / **EnergyCurve PRO+**.
2. En el cliente, sección **Subscriptions**: tienen que verse las dos activas.
   Anotá de cada una: id (`sub_…`), producto, fecha de creación, próxima
   factura.
3. Anotá también el id del cliente (`cus_…`) y el pago (`pi_…` o `ch_…`) de la
   duplicada, en **Payments** del cliente: el de US$9.99 del 11/12.

## 2. Ver cómo está el perfil ahora (Supabase, solo lectura)

SQL Editor del proyecto de producción:

```sql
select id, plan, plan_status, stripe_subscription_id,
       plan_current_period_end, plan_cancel_at
from profiles
where stripe_customer_id = 'cus_REEMPLAZAR';
```

Lo normal hoy: `plan = pro`, `plan_status = active`, y
`stripe_subscription_id` apuntando a la **duplicada** (sus eventos fueron los
últimos en llegar). Anotalo: es la foto de "antes".

## 3. Cancelar y reembolsar la duplicada

1. Stripe → la suscripción **duplicada** (11/12) → **Actions → Cancel
   subscription**.
2. Elegí **Immediately** (no "at end of period").
3. Si el diálogo ofrece reembolsar el último pago, elegí reembolso del último
   pago completo. Si no lo ofrece, cancelá igual y reembolsá aparte: Payments →
   el pago de US$9.99 del 11/12 → **Refund** → monto completo → motivo
   *Duplicate*.
4. **No toques la suscripción del 04/12.**

### 3b. Solo si el PR **todavía no está desplegado**

Inmediatamente después del paso 3, forzá un evento de la suscripción que queda
para que el webhook vuelva a escribir el perfil desde ella:

1. Stripe → la suscripción del **04/12** → **Metadata → Edit**.
2. Agregá una clave, por ejemplo `resync` = `2026-12-13`, y guardá. **No borres
   ni cambies `profile_id`**: el webhook encuentra el perfil con él.
3. Eso dispara `customer.subscription.updated` de la suscripción buena, y el
   código actual la aplica: `active`, PRO, con su id.

Entre el paso 3 y el 3b el cliente puede ver límites de FREE unos segundos.
Hacelos seguidos.

### Después del deploy

El 3b no hace falta: el webhook lee todas las suscripciones del cliente y se
queda con la vigente, así que el `deleted` de la duplicada no baja el plan. En
los logs de Vercel aparece `billing.webhook.non_current_subscription_event`
para el evento de la duplicada (y `billing.duplicate_active_subscriptions`
para los eventos que llegaron mientras había dos vivas).

## 4. Comprobar que quedó bien

1. **Supabase**, la misma consulta del paso 2. Tiene que dar:
   - `plan = pro`, `plan_status = active`
   - `stripe_subscription_id` = la del **04/12**
   - `plan_current_period_end` = el fin de período de la del 04/12 (≈ 04/01/2027)
   - `plan_cancel_at` = `null`
2. **Stripe**, el cliente: una sola suscripción activa, la duplicada en
   *Canceled*, y el reembolso visible en el pago del 11/12.
3. **Stripe → Developers → Webhooks →** el endpoint de EnergyCurve → los
   eventos de los últimos minutos con respuesta **200**. Un 500 significa que
   Stripe va a reintentar; mirá el log `billing.webhook.failed`.
4. Si el perfil quedó en `canceled` (pasa si el 3b no se hizo antes del
   deploy, o si llegó en otro orden): repetí el 3b. Es idempotente; editar la
   metadata otra vez manda otro evento.

## 5. Contestarle al cliente

Tres cosas: el cobro duplicado se reembolsó (los reembolsos tardan unos días
en verse en la tarjeta y el resumen dice *StageLink LLC*); su PRO sigue igual;
y las 3 ordenaciones con IA son mensuales, vuelven el 1 del mes que viene, y
pagar PRO otra vez no las suma — la única forma de tener más este mes es
PRO+.

---

## 6. Si el cliente prefiere subir a PRO+ en vez del reembolso

Pasó de verdad el **15/12/2026**, con el cliente de la fila 42 de
`docs/pendientes-robertino.md`: entre que le devolvieran los US$9.99 de la
duplicada o quedarse con PRO+, eligió PRO+. La cuenta cierra: los dos cobros de
PRO (2 × US$9.99 = US$19.98) pagan un mes de PRO+ (US$19.99; el centavo de
diferencia no se cobra). Por eso:

- la suscripción **original** pasa a PRO+ **sin prorrateo** — el mes en curso
  ya está pagado por los dos cobros, y un prorrateo le cobraría la diferencia
  otra vez en la próxima factura;
- la **duplicada** se cancela **sin reembolso** — su cobro es lo que paga la
  subida.

Antes de empezar, la sección 1 (identificar las dos suscripciones) y la 2 (foto
del perfil) igual que siempre. Esto vale para dos PRO **mensuales**; si alguna
es anual, las cuentas son otras: no improvises, escribile al cliente primero.

### 6.1 Subir la original a PRO+ (Stripe, modo live)

1. Stripe → **Customers** → el cliente → la suscripción **original** (la más
   vieja, la del ciclo de facturación que se queda) → **Actions → Update
   subscription**.
2. En la línea del producto, cambiá **EnergyCurve PRO** por **EnergyCurve
   PRO+**, con el precio **mensual** (el mismo intervalo que tenía). Cantidad 1.
   No agregues una línea nueva: se **reemplaza** el precio de la que hay. Dos
   líneas en la misma suscripción le cobrarían los dos planes, y el portal ya
   no podría cambiarla.
3. **Prorrateo: apagado.** En las opciones de la actualización, desactivá el
   prorrateo (en el panel figura como *Prorate changes* / *Proration*; el
   nombre exacto cambia según la versión del panel). Antes de confirmar, la
   vista previa de la próxima factura tiene que mostrar **solo** PRO+ a
   US$19.99, sin líneas de crédito ni cargo prorrateado.
4. **No** toques el ciclo de facturación (nada de *reset billing cycle* ni
   cambiar la fecha de la próxima factura) ni el período de prueba.
5. **No** toques la **metadata**: `profile_id` tiene que seguir ahí, sin
   cambios. Es lo primero que el webhook usa para encontrar el perfil.
6. Aplicá el cambio **ahora** (no programado para el próximo período) y
   guardá.

Stripe manda `customer.subscription.updated` con la misma suscripción, el
mismo ítem y el precio de PRO+. El webhook lo aplica: el perfil pasa a
`pro_plus` y sale el mail automático de upgrade («You're on PRO+» /
«Ya estás en PRO+», según el idioma de la cuenta). Es el mismo camino que recorre un PRO que sube solo desde la
app, probado en modo test el 16/12/2026.

### 6.2 Cancelar la duplicada, sin reembolso

1. Stripe → la suscripción **duplicada** → **Actions → Cancel subscription**.
2. **Immediately**, no al final del período (por lo mismo que en la sección 0).
3. Reembolso: **ninguno** (*No refund*). Ni el último pago completo ni
   prorrateado: ese cobro es el que paga PRO+.

El orden (primero 6.1, después 6.2) importa sólo si el código de #332
**todavía no está desplegado**: con el código viejo, el `deleted` de la
duplicada escribe `canceled` en el perfil aunque la otra siga viva. En ese caso
hacé enseguida el **3b** (editar la metadata de la original para forzar un
evento) y volvé a mirar el perfil. Con #332 desplegado no hace falta: el
webhook elige la vigente, que es la PRO+ (el plan más alto gana).

### 6.3 Comprobar

1. **Supabase**, la consulta del paso 2. Tiene que dar:
   - `plan = pro_plus`, `plan_status = active`
   - `stripe_subscription_id` = la **original**
   - `plan_current_period_end` = el mismo fin de período que tenía la original
     (no se movió: sin reset del ciclo)
   - `plan_cancel_at` = `null`
2. **Stripe**, el cliente: **una** suscripción activa, la original, ahora
   EnergyCurve PRO+; la duplicada en *Canceled*, **sin** reembolso en su pago;
   la próxima factura de la original, US$19.99 sin líneas de prorrateo.
3. **Stripe → Developers → Webhooks →** los eventos de los últimos minutos con
   **200**. En los logs de Vercel: `billing.webhook.subscription_applied` con
   `plan: pro_plus` y, para el evento de la duplicada,
   `billing.webhook.non_current_subscription_event`.
4. Si el perfil quedó en `pro` o en `canceled`: repetí el 3b sobre la original
   y volvé a mirar. Si sigue mal, el webhook no la está leyendo: mirá
   `billing.webhook.failed` en los logs.

### 6.4 Contestarle al cliente

Ya tiene PRO+ desde hoy y sin tope mensual de ordenaciones con IA; el cobro
duplicado no se le devuelve porque pagó la subida; la próxima factura, en la
fecha de siempre, es de US$19.99 (el resumen dice *StageLink LLC*). Le llega
además el mail automático de bienvenida a PRO+.

---

## ¿Hay más clientes así? (solo lectura)

### Desde la base

`billing_events` guarda cada evento de suscripción con su payload. La consulta
toma el **último evento de cada suscripción** y cuenta, por perfil, cuántas
siguen vivas (`active`, `trialing`, `past_due`).

Límite que hay que saber: el cron de retención borra el `payload` a los **90
días** (`BILLING_PAYLOAD_RETENTION_DAYS`). Una suscripción vieja que no tuvo
eventos en 90 días no aparece. Las renovaciones mensuales sí mandan
`customer.subscription.updated`, así que una suscripción mensual viva casi
siempre tiene un evento reciente; una **anual** puede no tenerlo. Por eso esto
es un primer filtro, y el panel de Stripe (abajo) es la fuente de verdad.

```sql
-- Solo lectura. Clientes con más de una suscripción viva según el último
-- evento recibido de cada suscripción.
with sub_events as (
  select
    be.profile_id,
    be.payload -> 'data' -> 'object' ->> 'id'       as subscription_id,
    be.payload -> 'data' -> 'object' ->> 'customer' as customer_id,
    be.payload -> 'data' -> 'object' ->> 'status'   as status,
    be.type,
    (be.payload ->> 'created')::bigint              as event_created,
    be.processed_at
  from billing_events be
  where be.type like 'customer.subscription.%'
    and be.payload is not null
),
latest as (
  select distinct on (subscription_id) *
  from sub_events
  order by subscription_id, event_created desc, processed_at desc
)
select
  l.profile_id,
  l.customer_id,
  count(*)                                             as suscripciones_vivas,
  array_agg(l.subscription_id order by l.subscription_id) as suscripciones,
  p.stripe_subscription_id                             as la_que_apunta_el_perfil,
  p.plan,
  p.plan_status
from latest l
left join profiles p on p.id = l.profile_id
where l.type <> 'customer.subscription.deleted'
  and l.status in ('active', 'trialing', 'past_due')
group by l.profile_id, l.customer_id, p.stripe_subscription_id, p.plan, p.plan_status
having count(*) > 1
order by suscripciones_vivas desc;
```

Cero filas = no hay duplicados **dentro de lo que la base todavía recuerda**.

### Desde el panel de Stripe (la fuente de verdad)

1. Stripe (modo live) → **Billing → Subscriptions**.
2. Filtrá **Status: Active** (y repetí con *Past due* y *Trialing*) y por
   **Product: EnergyCurve PRO** y **EnergyCurve PRO+** — la cuenta es
   compartida con StageLink.
3. **Export** → CSV con la columna **Customer ID**.
4. En una planilla, contá cuántas veces aparece cada Customer ID (tabla
   dinámica o `COUNTIF`). Cualquier cliente con 2 o más es un caso para este
   runbook.

### Después del deploy

Cada evento de un cliente con más de una suscripción viva deja en los logs de
Vercel una línea `billing.duplicate_active_subscriptions` con el perfil, el
cliente y los ids. Buscar ese nombre en los logs es la forma más rápida de
encontrar casos nuevos (aunque el checkout ya no debería dejar crearlos).
