# Cuánto cuesta un PRO+: qué se puede saber hoy y qué haría falta

Lote del 16/12/2026, tarea 4. **Es una propuesta: la migración de abajo no
está aplicada ni existe como archivo en `supabase/migrations/`.** Decide
Robertino (fila 46 de `docs/pendientes-robertino.md`).
`tests/backstage-ai-usage.test.ts` se pone rojo si una migración agrega
`profile_id` o tokens a `smart_order_runs` sin que se muevan el panel, el RoPA y
este documento en el mismo cambio.

La pregunta es «cuánto nos cuesta un PRO+». El plan es el único sin tope de
ordenaciones con IA (`PLAN_LIMITS.pro_plus.aiOrderingsPerMonth = null`), y la IA
es el único costo variable por uso del producto. Hoy **no se puede contestar**,
ni siquiera aproximadamente. Esta propuesta dice por qué y qué cambio lo haría
contestable.

---

## 1. Qué hay hoy, y qué dice el panel nuevo

Desde este PR el backstage tiene una pestaña **AI usage**
(`app/(en)/backstage/ai-usage/page.tsx`). La arma
`services/ai-usage-service.ts` con `lib/backstage/ai-usage.ts`, y lee dos
tablas que se hicieron para otra cosa:

| Tabla | Para qué existe | Qué tiene | Qué no tiene |
|---|---|---|---|
| `smart_order_runs` (0035, en producción desde el 26/11/2026; 0036 desde el 02/12) | La alarma «la ordenación con IA está caída» | Una fila por ordenación que llegó al modelo: `source` (`claude`/`fallback`), `reason`, `duration_ms`, `track_count` | **Quién.** Sin `profile_id` a propósito (dice la migración: «the panel needs counts and reasons, not who»). Tampoco plan, modelo ni tokens |
| `feature_usage` (0014) | Hacer cumplir el tope mensual | Un contador por cuenta, capacidad y mes UTC | **PRO+.** `consumeQuota` vuelve antes de escribir cuando el límite es `null` (`services/usage-service.ts`), así que una cuenta PRO+ nunca deja fila. Verificado en el código, no en la base |

Lo que el panel muestra, y con qué precisión (la misma tabla está en la UI,
sale de `AI_USAGE_PRECISION`, y un test fija que coincidan):

| Número | Precisión | Por qué |
|---|---|---|
| Ordenaciones hechas por la IA y caídas a la heurística, por mes, **todos los planes juntos** | **Exacto** | Una fila por ordenación. El único hueco es una escritura de monitoreo que falló, y cada una deja una línea `smart_order.run_record_failed` en los logs de Vercel: se puede comprobar. Antes del 26/11/2026 no hay registro (el mes de noviembre es parcial). Una ordenación cancelada no se registra, **aunque el modelo haya terminado y cobrado** |
| Ordenaciones con IA de cuentas FREE y PRO, y el conteo de cada cuenta | **Cota inferior** | El contador deja de sumar en el tope (`where used < limit`): una ráfaga que pasa el chequeo previo se atiende y no se cuenta, sin log. Una escritura fallida se saltea (con log `usage.consume_failed`) |
| El reparto FREE / PRO de esos números | **Plan de hoy, no el del mes** | El plan en el momento del uso no se guarda en ningún lado. Una fila que el plan de hoy no pudo escribir (la cuenta es PRO+ hoy, o usó más que su tope actual) va a «Plan changed» en vez de forzarla a una columna. Una cuenta que pasó de FREE a PRO aparece en PRO también en los meses en que era FREE |
| Ordenaciones con IA de cuentas PRO+, por mes o por cuenta | **No se puede saber** | PRO+ no escribe `feature_usage`, y `smart_order_runs` no dice de quién es la fila. **La resta «todos − con tope» no es un conteo de PRO+**: cada lado pierde filas por razones distintas (escrituras de monitoreo fallidas de un lado, ráfagas en el tope del otro), así que la diferencia no es ni cota superior ni inferior. El panel no la muestra |
| Lo que cuesta cualquier cuenta, en tokens o en dólares | **No se puede saber** | Ninguna tabla guarda tokens. La respuesta del modelo los trae (`response.usage`, que la ruta ya lee para el log de respuesta truncada) y se descartan |
| El top de cuentas que más la usan | **Cota inferior, y sin PRO+** | Sólo cuentas con tope. Las PRO+, las únicas que pueden pesar en costo, no aparecen: el top puede estar dejando afuera a quienes más la usan |

Otras dos cosas que el panel no puede ver y vale saber:

- **Los aciertos de caché no cuestan y no se registran.** La ruta devuelve un
  orden en caché antes del registro y antes de cobrar la cuota. Está bien: no
  hubo llamada al modelo.
- **Las caídas por `timeout` sí pueden costar.** Una ordenación que espera 120
  s y cae a la heurística aborta el stream; lo que el modelo generó hasta ahí
  no vuelve en `usage`. **Sin confirmar** cómo lo factura Anthropic. Con la
  migración de abajo, esas filas quedan con tokens `null`, que es la verdad («no
  sabemos»), no cero.

Datos personales en el panel: identifica a las cuentas por **email**, como ya
lo hacen la tabla de usuarios y «Most active users» del backstage. Muestra diez,
no un listado. No lee nombres de WorkOS, ni fechas de uso, ni nada de
`smart_order_runs` más allá de fecha y fuente. La página vive dentro del layout
del backstage, cuyo `requireBackstageSession()` corre antes que cualquier
página (test: «only admins reach it»). `feature_usage` **no estaba en el RoPA**:
este PR la declara en T4 (Facturación), porque el panel le da una finalidad
nueva (mirar el uso de la IA por cuenta) además de la original (hacer cumplir el
tope).

---

## 2. La propuesta: dos fases, la primera sin datos personales

### Fase 1 — plan, modelo y tokens en cada fila (recomendada)

Con el plan **en el momento** de la ordenación y los tokens, el costo de un
PRO+ promedio sale sin saber quién es nadie:

> costo PRO+ del mes = Σ tokens de las filas `plan = 'pro_plus'` × precio por
> token del modelo de cada fila
>
> costo por cuenta PRO+ = eso ÷ cuentas PRO+ con derecho ese mes (de
> `profiles` y `billing_events`, que ya existen)

El precio por token **no se fija acá**: se lee de la página de precios de
Anthropic el día que se calcula, por modelo (`SMART_ORDER_MODEL` puede
cambiar). Este documento no cita precios a propósito.

```sql
-- PROPUESTA, NO APLICADA. Fase 1: sin datos personales.
-- Iría como supabase/migrations/00NN_smart_order_run_cost.sql cuando Robertino
-- lo decida; el número lo da la próxima migración libre de ese día.

alter table public.smart_order_runs
  -- El plan con derecho en el momento de la ordenación (entitledPlan, que la
  -- ruta ya tiene cargado para el tope). 'comp' separa las cuentas de
  -- COMP_PRO_PLUS_EMAILS — la del dueño entre ellas — para que las pruebas
  -- propias no se cuenten como costo de un cliente PRO+.
  add column if not exists plan text
    check (plan is null or plan in ('free', 'pro', 'pro_plus', 'comp')),
  -- El modelo que contestó: el precio depende de él.
  add column if not exists model text,
  -- response.usage de la respuesta final. Null cuando no hubo respuesta final
  -- (timeout, abort, error): «no sabemos», no cero.
  add column if not exists input_tokens integer
    check (input_tokens is null or input_tokens >= 0),
  add column if not exists output_tokens integer
    check (output_tokens is null or output_tokens >= 0),
  add column if not exists cache_read_input_tokens integer
    check (cache_read_input_tokens is null or cache_read_input_tokens >= 0),
  add column if not exists cache_creation_input_tokens integer
    check (cache_creation_input_tokens is null or cache_creation_input_tokens >= 0);

create index if not exists smart_order_runs_plan_created_at_idx
  on public.smart_order_runs (plan, created_at desc);
```

Cambio de código asociado (no hecho): `claudeOrder` devuelve `response.usage` y
`response.model`; `recordSmartOrderRun` los escribe con `billing.entitledPlan`
(o `'comp'`), con el mismo reintento sin columnas nuevas que ya usa para la
0036. El panel pasa a mostrar PRO+ por mes como **exacto** y una columna de
tokens. Estimación: ~½ día con tests.

Qué contesta: cuánto cuesta un PRO+ **promedio**, el costo por plan y por mes,
y el costo por ordenación según el tamaño del set (`track_count` ya está).
Qué no contesta: si unos pocos PRO+ concentran el gasto. Para eso hace falta el
quién: fase 2.

**Privacidad de la fase 1.** Plan, modelo y tokens de una fila sin
`profile_id` no identifican a nadie. Con muy pocos PRO+, un mes con un único
PRO+ activo haría que «las filas PRO+ de ese mes» sean de una sola persona
identificable para quien mira el backstage. El riesgo es bajo (el admin ya ve
el plan de cada cuenta en la tabla de usuarios, y estas filas sólo agregan
cuántas ordenaciones y de qué tamaño), pero no es cero. **Supuesto:** se acepta
sin declararla en el RoPA, igual que la 0035. Si Robertino prefiere ser
estricto, va una línea en T4.

### Fase 2 — el quién (sólo si la fase 1 muestra que hace falta)

```sql
-- PROPUESTA, NO APLICADA. Fase 2: dato personal (seudónimo directo).

alter table public.smart_order_runs
  -- on delete set null: borrar la cuenta deja la fila (cuenta como costo del
  -- mes) pero ya sin dueño.
  add column if not exists profile_id uuid
    references public.profiles(id) on delete set null;

create index if not exists smart_order_runs_profile_created_at_idx
  on public.smart_order_runs (profile_id, created_at desc)
  where profile_id is not null;
```

Análisis de privacidad de la fase 2:

| | |
|---|---|
| **Datos** | `smart_order_runs.profile_id` junto a fecha, plan, tamaño de set, duración y tokens. Es un seudónimo directo: `profiles` lo resuelve a un email |
| **Finalidad** | Controlar el costo de un plan sin tope: ver si unas pocas cuentas concentran el gasto y, si pasa, decidir un uso razonable con datos. No se usa para marketing, ni para perfilar, ni para decidir nada automáticamente sobre una cuenta |
| **Base legal** | Interés legítimo (Art. 6.1.f), el mismo criterio que la telemetría de operación del T5. Hace falta una evaluación de interés legítimo escrita (corta): el interés es la sostenibilidad del plan; el impacto es bajo (no revela nada del repertorio, sólo cuántas ordenaciones y de qué tamaño); la expectativa razonable de un cliente de un plan «sin tope» es que el proveedor mida el uso. **No** es ejecución del contrato: el contrato se cumple sin saber esto |
| **Minimización** | Sólo el id, nunca el email ni el nombre en la tabla. El panel muestra el top (diez), no un listado. Nada de `playlist_id`, nombres de temas ni el prompt |
| **Retención** | `profile_id` se pone en `null` a los **90 días** con un barrido nuevo en `services/retention-service.ts`, como `sweepAnalysisBlobs`. Un trimestre alcanza para ver concentración; el costo agregado (plan + tokens) queda para siempre, ya sin dueño. **Supuesto:** 90 días; decide Robertino |
| **RoPA** | Fila nueva en T4 (o un T propio «Costo de la IA»): tabla y columna, finalidad, base legal, retención de 90 días, borrado. `tests/ropa-accuracy.test.ts` hoy no cubre `smart_order_runs`; habría que sumarla a `PERSONAL_TABLES` |
| **Export de datos** | Entra: `services/data-export-service.ts` exporta por `profile_id` cada tabla con dueño (`byProfile`). Sin esto el export dejaría de ser completo |
| **Borrado de cuenta** | `on delete set null` lo cubre sin código nuevo: la fila sigue contando para el costo, sin dueño |
| **Política de privacidad** | Probablemente necesita una frase («medimos cuántas ordenaciones con IA usa cada cuenta para controlar el costo de los planes sin tope»). Es texto legal publicado: **no se toca sin Robertino** |
| **Encargados** | Ninguno nuevo: la fila vive en Supabase, como el resto |

Alternativa que se descartó: un hash de `profile_id` con sal por mes. Sigue
siendo dato personal seudonimizado (se puede recalcular teniendo la sal), así
que no ahorra el RoPA ni el export, y complica el borrado. Si hace falta el
quién, mejor el id directo con retención corta.

---

## 3. Mientras tanto, sin migración

- **Gasto total del mes**: lo dice la consola de Anthropic. Dividido por las
  ordenaciones exactas del panel (todos los planes), da un costo medio por
  ordenación. **Límite:** si la misma key o el mismo workspace atiende dev y
  pruebas, ese gasto no es sólo de clientes; y no separa planes.
- **Cuentas PRO+**: la tabla de usuarios del backstage las cuenta. Lo que falta
  es cuántas ordenaciones hace cada una, y eso no hay forma de sacarlo hoy.

## Qué se necesita de Robertino

1. Decidir la fase 1 (~10 min de lectura; ~½ día de código después).
2. Si la fase 1 muestra concentración: decidir la fase 2, la retención y la
   frase de la política (~30 min, más la revisión legal que corresponda).
