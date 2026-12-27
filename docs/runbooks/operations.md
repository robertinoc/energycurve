# Operar EnergyCurve

> **Empezá acá si sos nuevo y algo hay que hacer.** Esta página no explica el
> producto ni la arquitectura: responde las preguntas que aparecen cuando hay que
> tocar algo, y dice dónde está el resto.
>
> Escrita el 11/09/2026 en la fase F5 de *Auditoría 360*, después de comprobar que
> la documentación era densa y buena pero estaba ordenada **por proyecto** —
> compliance, seguridad, QA — y no **por tarea**. Todo estaba en algún lado; nada
> estaba donde alguien que necesita hacer algo lo buscaría.

---

## 1 · Los dos proyectos de Supabase, y la trampa del panel

**Este es el dato más consecuente de esta página.** Hay dos proyectos separados,
en cuentas distintas:

| Entorno | Project ref | Dónde se usa |
|---|---|---|
| **Desarrollo** | `djoutoutkukpjrdgjqkb` | `.env.local`, y toda máquina local |
| **Producción** | `iwzkzybzadsmnwilcity` | Variables de entorno de Vercel |

> ⚠️ **El panel de Supabase muestra una insignia verde `main PRODUCTION` al lado
> del nombre del proyecto — y la muestra igual en el de desarrollo.** Es la
> etiqueta de la *rama* `main`, no del entorno. Leerla como "estoy en producción"
> es el error natural y ya llevó a correr la misma migración dos veces en dev
> creyendo que la segunda vez era prod.
>
> **El único indicador confiable es el ref en la URL**, no la insignia ni el
> color.

Para verificar cuál es prod sin depender de esta página:
`vercel env pull --environment=production` a un archivo temporal, leer sólo el
ref, borrarlo. **Nunca a `.env.local`**, que sobrescribiría las claves de dev.

## 2 · Correr una migración

Las migraciones **no se aplican solas**. No hay `supabase db push` en el
pipeline: alguien las pega en el SQL Editor, a mano, en los dos proyectos.

1. El archivo está en `supabase/migrations/NNNN_*.sql`, numerado y secuencial.
2. Abrir el SQL Editor del proyecto, confirmando el **ref** (§1).
3. Pegar y ejecutar.
4. **Repetir en el otro proyecto.** Una migración en uno solo es la causa más
   común de "anda en dev y no en prod".

Dos cosas que el editor hace y conviene saber:

- **Sólo muestra el resultado del último `select`.** Un script con varias
  verificaciones parece haber corrido una sola. Si hace falta ver varios pasos,
  hay que juntarlos en un `select` final — hay un ejemplo con bloque `DO` en el
  historial de la migración 0029.
- No hay tabla de migraciones aplicadas. Para saber si una corrió hay que
  preguntarle al esquema (`to_regclass`, `to_regproc`, `information_schema`).

## 3 · Desplegar y volver atrás

Está completo en [`deploy-and-rollback.md`](deploy-and-rollback.md), y su primer
párrafo importa más que el resto: **Vercel despliega en cada push a `main` sin
esperar al CI**. Los dos corren en paralelo, y el build de Vercel suele ganar. Un
merge con los tests en rojo llega igual a producción.

## 4 · Un incidente

[`../security/incident-response.md`](../security/incident-response.md) tiene el
procedimiento, y [`../security/breach-notification-template.md`](../security/breach-notification-template.md)
la plantilla regulatoria. El registro de incidentes vive en
`../security/incidents/`, un archivo por incidente, **y se anota incluso cuando
se decide no notificar** — con el motivo, que es lo que una autoridad va a pedir
ver (Art. 33.5).

Lo que hay que saber antes de que pase: **hoy casi nada avisa.** Hay dos
excepciones. Desde el 26/12/2026, un monitor pregunta cada 15 minutos por
`/api/health` y manda un mail a los admins si falla dos veces seguidas
(`../security/alerting.md`, «Monitor de caídas»; los secrets del mail, en la fila
63 de pendientes). Y desde el 16/12/2026, si la ordenación inteligente cae por falta de crédito, de
key, por key rechazada o por modelo no disponible, llega un mail a los admins
del backstage, uno por día y por motivo (`../security/alerting.md`, «Alerta por
mail de la ordenación inteligente»). Desde el 11/09/2026
hay seguimiento de errores en Sentry, pero **la alerta hay que crearla en el
panel de Sentry** y la especificación está en
[`../security/alerting.md`](../security/alerting.md). Sin esa alerta, el camino
por el que nos enteramos de un problema sigue siendo que un usuario lo reporte.

## 5 · Si se filtra un secreto

El procedimiento completo está en
[`secret-rotation.md`](secret-rotation.md): las trece credenciales con su radio
de explosión, cuál admite solapamiento (**sólo Stripe, hasta 7 días**) y las tres
cuya rotación el usuario ve. Lo que sigue es el orden, que es lo que hay que
tener en la cabeza antes de abrir esa página:

1. **Rotar primero en el proveedor**, no en Vercel. Mientras la clave vieja
   siga siendo válida, cambiarla en Vercel sólo deja de usarla — no la desactiva.
2. Poner la nueva en Vercel, **en los dos entornos** si aplica.
3. Redesplegar: las variables se leen en build para las públicas y en arranque
   para las de servidor.
4. Anotar el incidente en `../security/incidents/` aunque no haya habido acceso
   indebido. Una clave expuesta es un incidente de seguridad, se haya usado o no.

Y una que no es obvia hasta que pasa: **si la que se filtró es
`CURVE_SHARE_SECRET`, rotarla rompe todos los links de curva que los DJs ya
repartieron, de una forma que ellos no pueden distinguir de haber borrado el
set.** Se rota igual, y se avisa. La §3 de `secret-rotation.md` explica por qué
no hay ninguna señal que distinga las dos cosas.

La clave más sensible es `SUPABASE_SERVICE_ROLE_KEY`: **RLS corre con cero
políticas**, así que esa clave no es "acceso privilegiado", es acceso total sin
segunda línea. `WORKOS_API_KEY` y `STRIPE_SECRET_KEY` van después.

## 6 · Qué corre solo, y cómo saber si corrió

| Qué | Cuándo | Cómo confirmar |
|---|---|---|
| Barrido de retención (incluye el borrado de cuentas cuya gracia de 30 días venció) | Diario a las 04:00 UTC, vía cron de Vercel | `CRON_SECRET` está en Vercel Production (leído en `vercel env ls` el 17/12/2026; desde el 20/09): sin el bearer la ruta contesta **401**, no 503 (leído el 17/12). Que corrió se ve en Vercel → Logs, buscando `account_deletion.sweep_completed` (`due`, `deleted`, `failed`). Procedimiento completo: `../compliance/borrado-de-cuenta-verificacion.md` |
| Conteo mensual de cuentas pagas (`/api/cron/monthly-counts`) | Diario a las 23:00 UTC (en Hobby, en cualquier minuto de esa hora), vía cron de Vercel | Mismo `CRON_SECRET` y misma respuesta 503 sin él. Reescribe la fila del mes en curso en `monthly_plan_counts`; la última corrida del mes es la que queda. Sin la migración 0042 contesta 500 y loguea `monthly_counts.failed` |
| Recordatorio de activación (`/api/cron/activation-emails`) | Diario a las 15:00 UTC, vía cron de Vercel (desde el 16/12/2026) | Mismo `CRON_SECRET` y misma respuesta 503 sin él. Con `ACTIVATION_EMAILS_ENABLED` apagado —el default del código— contesta `{"ok":true,"enabled":false}` y no toca la base. **En Production está prendido desde el 17/12/2026.** Prendido, el JSON dice cuántos candidatos hubo y cuántos mails salieron; el log es `activation_email.reminders` |
| Monitor de caídas | Cada 15 minutos, vía GitHub Actions (desde el 26/12/2026) | GitHub → Actions → «Uptime». Verde es que contestó; rojo, que falló dos veces seguidas |

En Vercel era una sola tarea programada; desde el 16/12/2026 son dos.

**Re-verificado el 17/12/2026.** Hasta ese día esta sección decía que
`CRON_SECRET` no estaba puesta, y una nota del 16/12 dudaba. Está: figura en
`vercel env ls production` (sólo el nombre, nunca el valor) y las dos rutas de
cron contestan 401 sin el bearer. Lo que **no** se vio desde acá es una corrida
con filas borradas: eso es mirar los logs, y es de Robertino.

## 7 · Dónde está el resto

| Si necesitás… | Está en |
|---|---|
| Levantar el proyecto de cero | `../setup-infra.md` → *Local Setup* |
| Qué hace cada variable de entorno | `.env.example`, comentada una por una |
| Cómo se gatea cada plan | `../plan-gating.md` |
| Qué datos personales se tratan y dónde | `../compliance/ropa.md` |
| Qué encargados hay y en qué país | `../compliance/ropa.md` → *Encargados* |
| Estado de seguridad y hallazgos | `../security/findings-2026-09.md` |
| Qué se arregló de cada hallazgo, y con qué se prueba | `../security/remediation-register.md` |
| Rotar una credencial | [`secret-rotation.md`](secret-rotation.md) |
| Restaurar la base desde un backup | [`backup-restore.md`](backup-restore.md) |
| Entrar al backstage, y qué hace `WORKOS_COOKIE_DOMAIN` | [`backstage-acceso.md`](backstage-acceso.md) |
| Deuda técnica, observabilidad, mantenibilidad | `../audit/technical-audit-2026-09.md` |
| Capas, acoplamiento y puntos únicos de falla | `../audit/architecture-review-2026-09.md` |
| Por qué el producto es así | `../decisions.md` y `../product-strategy-v2.md` |

## 8 · Lo que esta página no puede darte

Dicho para que nadie lo descubra en el peor momento:

- **La titularidad de las cuentas.** Vercel, Supabase, WorkOS, Stripe, Resend,
  Anthropic, PostHog y Sentry están a nombre de una persona. Un traspaso real
  necesita transferir cada una, y eso no se hace desde el repo.
- **Los valores de los secretos.** Están en Vercel y en los paneles de cada
  proveedor, que es donde tienen que estar.
- **La restauración de un backup nunca se probó.** Supabase los hace; que se
  puedan restaurar es una suposición hasta que alguien lo intente. Es una tarea
  abierta en el proyecto de Seguridad (F5), y desde el 21/09/2026 tiene el
  procedimiento escrito en [`backup-restore.md`](backup-restore.md) — con la
  tabla de resultados sin llenar, que es el estado honesto.
- **Ninguna credencial se rotó nunca.** [`secret-rotation.md`](secret-rotation.md)
  tiene los pasos, y su columna de tiempos está vacía porque no hay ninguno
  medido. El ensayo más barato para llenarla está propuesto ahí: rotar
  `GETSONGBPM_API_KEY` sin que haya pasado nada, que es la de menor radio de
  explosión de las trece.
