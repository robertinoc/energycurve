# Borrado de cuenta (Art. 17): el recorrido, si está completo, y cómo comprobarlo

Fecha: **17/12/2026**. Lectura de código sobre `main` (`72c005a`) y tres
lecturas en vivo que no tocan datos: `vercel env ls production` (sólo nombres,
nunca valores), y un `GET` sin credenciales a cada ruta de cron de producción.
Tarea de Asana «Borrado de cuenta / derecho al olvido», que decía «falta
`CRON_SECRET`».

---

## 1. Veredicto

**Completo en el código y en la configuración.** `CRON_SECRET` está en Vercel
Production (figura en `vercel env ls production`, creado hace 88 días, o sea
el 20/09/2026) y las dos rutas de cron contestan **401** sin el bearer (leído
el 17/12): sin el secreto contestarían 503. Con eso, lo único que faltaba en la
tarea de Asana ya no falta.

Lo que **no** está, y no es del repo:

1. **Nadie vio todavía una corrida del barrido con una cuenta borrada.** El
   código y los tests dicen que pasa; los logs de producción dirían que pasó.
   §3.1, ~5 min de Robertino.
2. **`scripts/verify-deletion.mjs` no corrió nunca** (fila 6 de pendientes).
   §3.3, ~20 min, contra dev y una cuenta descartable, sin tocar producción.

Arreglado en el repo en este cambio: el log de fin de borrado
(`backstage.user_deleted`) llevaba el **mail de la persona borrada** a los logs
de Vercel. Ya no (test en `tests/backstage-admin-actions.test.ts`). Y siete
documentos que seguían diciendo que `CRON_SECRET` no estaba puesto, o que el
borrado no tocaba `billing_events`: corregidos (lista en el PR).

---

## 2. El recorrido, paso por paso

| # | Qué pasa | Dónde | Comprobado por |
|---|---|---|---|
| 1 | La persona pide el borrado desde Cuenta. Se escribe `profiles.deletion_requested_at`; un segundo clic no mueve la fecha | `requestAccountDeletion`, `services/account-deletion-service.ts` | `tests/account-deletion.test.ts` |
| 2 | Si tiene suscripción, Stripe deja de renovarla **en ese momento** (`cancel_at_period_end: true`), no al borrar | `scheduleCancellationAtPeriodEnd`, `services/subscription-cancel-service.ts` | ídem |
| 3 | Durante 30 días la cuenta sigue andando (para que pueda exportar) y el pedido se puede retirar; retirarlo vuelve a prender la renovación | `cancelAccountDeletion` → `resumeSubscription` | ídem |
| 4 | Cada día a las 04:00 UTC el cron de Vercel llama a `/api/cron/retention` con `Authorization: Bearer $CRON_SECRET` | `vercel.json`, `app/api/cron/retention/route.ts` | 401 sin bearer, 17/12 |
| 5 | El barrido busca las cuentas con el pedido de hace más de 30 días y borra cada una en su propio `try`: una que falla no frena a las otras | `sweepDeletedAccounts` | `tests/account-deletion.test.ts` |
| 6 | Por cada una: borra el usuario en WorkOS (un 404 cuenta como ya borrado), **cancela la suscripción de Stripe en el acto**, borra la fila de `profiles` (cascada a sets, temas, análisis, versiones, plantillas, géneros y contextos propios, colaboraciones, `feature_usage`, pedidos de privacidad y, desde la 0039, `analytics_consent_records`) y vacía el payload de `billing_events` ese mismo día | `deleteUserEverywhere`, `services/backstage-service.ts`; `sweepBillingPayloads`, `services/retention-service.ts` | `tests/backstage-admin-actions.test.ts` |
| 7 | Queda una fila en `admin_audit_log` con actor `system:deletion-grace`. Su mail se borra a los 365 días | `recordAdminAction`; `sweepAuditLogEmails` | `tests/admin-audit.test.ts` |

**Lo que el borrado no alcanza, a propósito y declarado en la política**
(«What deletion does not reach»): la fila de `billing_events` sin contenido
(es la garantía de idempotencia del webhook), el cliente y las facturas en
Stripe (retención contable), y lo que PostHog ya juntó (la persona se identifica
por `profileId`; borrarla es otro pedido, a mano, en PostHog). Nada de eso es
un hueco del código: es lo que la política dice que pasa.

**Si Stripe falla** en el paso 2 o en el 6, el borrado sigue: el paso 2
devuelve `subscriptionNeedsAttention` y la pantalla lo dice; el 6 deja
`billing.orphaned_subscription` en el log, que es lo único de este camino que
hay que limpiar a mano en el panel de Stripe.

---

## 3. Cómo comprobarlo sin tocar cuentas reales

### 3.1 Que el barrido corre en producción (Robertino, ~5 min, sólo mirar)

1. Vercel → proyecto → **Logs**, filtro por ruta `/api/cron/retention`, horario
   04:00 UTC (las 05:00 en Madrid). Tiene que haber una respuesta **200** por
   día. Un 503 quiere decir que el secreto se perdió; un 401, que el secreto
   del proyecto y el que manda el cron no coinciden.
2. En la misma vista, buscá `account_deletion.sweep_completed`. Trae `due`,
   `deleted` y `failed`: `due: 0` es lo normal mientras nadie pidió un borrado
   hace más de 30 días.
3. Si aparece `retention.account_deletion_sweep_failed` o
   `account_deletion.sweep_delete_failed`, ahí está el problema: el segundo trae
   el `profileId`, nunca el mail.
4. Backstage → la lista de borrados pendientes: ningún pedido con **días
   restantes negativos**. Uno negativo es un borrado que se prometió y no se
   ejecutó.

Cuánto tiempo guarda logs Vercel depende del plan; si la corrida de hoy ya no
está, mirar mañana a la hora del cron.

### 3.2 Que el secreto está (cualquiera, 10 s)

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://energycurve.app/api/cron/retention
```

`401` = está. `503` = no está. No manda nada y no corre el barrido.

### 3.3 Que borrar borra de verdad: `verify-deletion.mjs` contra una cuenta descartable

En **local contra dev**, nunca contra producción. El `.env.local` de la app
apunta a la base de dev (`djoutoutkukpjrdgjqkb`), a WorkOS de staging
(`sk_test_`) y a Stripe en modo test (`sk_test_`): leído el 17/12 por prefijo,
sin imprimir los valores.

**Qué hace falta:**

- `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` de dev en el entorno. Están en
  `.env.local`; se cargan con `node --env-file=.env.local …` y no se copian a
  ningún archivo del repo.
- Una dirección **descartable** que el script acepte: termina en `@example.com`,
  lleva `+e2e` o `+test`, o empieza con `e2e-`. Si la verificación de mail está
  prendida en local, usá una casilla tuya con `+e2e` para recibir el código.
- La app corriendo en local (`npm run dev`) y una cuenta de admin para el
  backstage.
- Opcional, para cubrir Stripe: suscribir la cuenta de prueba en el checkout
  local con la tarjeta de prueba de Stripe.

**Pasos:**

1. Registrá la cuenta descartable en `http://localhost:3000` e importá un set
   chico (que haya filas en `playlists` y `tracks`; si no, el «no quedó nada» no
   prueba nada).
2. `node --env-file=.env.local scripts/verify-deletion.mjs --before <dirección> > /tmp/snap.json`
3. Pedí el borrado desde Cuenta. Si la suscribiste: en el dashboard de Stripe
   en modo test, la suscripción tiene que decir que se cancela al fin del
   período.
4. Para no esperar 30 días: backstage local → esa cuenta → borrar. Llama a
   `deleteUserEverywhere`, **la misma función que usa el barrido**. No cambies
   fechas a mano en la base: dev es compartida, y correr el cron local barre
   también lo de otras sesiones.
5. `node --env-file=.env.local scripts/verify-deletion.mjs --after /tmp/snap.json`

**Qué tiene que salir:** «Nothing left in the database that should have gone.»
y exit 0. Las tres líneas sin tilde (Stripe, PostHog, WorkOS) salen siempre: son
lo que el script no puede ver, no un fallo. Para WorkOS, mirá en el dashboard de
staging que el usuario ya no esté.

**Lo que esta prueba no cubre:** que el cron de producción llame al barrido
(§3.1 lo cubre) y la espera de 30 días (la cubren los tests de
`sweepDeletedAccounts`, con fechas inyectadas).

---

## 4. Lo que queda, y de quién

| Qué | De quién | Costo |
|---|---|---|
| Mirar una corrida del cron en los logs (§3.1) | Robertino | ~5 min |
| Correr §3.3 una vez y pegar la salida en la fila 6 de pendientes | Robertino, o una sesión con la app local y el admin | ~20 min |
| Borrar la persona de PostHog cuando alguien lo pide | Robertino, a mano, por pedido | Declarado en la política; automatizarlo es una decisión aparte |
