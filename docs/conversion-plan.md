# Plan de conversión Free → PRO

**Este archivo es la fuente de verdad del plan.** Sobre EnergyCurve trabajan dos
cuentas de Claude distintas (robertino.calcaterra@migbirds.com y
robertinoc@gmail.com) y ninguna puede editar los artifacts de la otra; el repo
es lo único que las dos ven. Cada paso que se hace actualiza la tabla de abajo
**en el mismo commit** que hace el trabajo, así el estado nunca queda atrás del
código.

Decidido por Robertino el 01/11/2026.

## 1. El embudo, medido al 01/11/2026

Los números salen del backstage (pestaña Users) ese día:

- **188** registrados.
- **121** crearon algo; **67** nunca usaron nada.
- **48** corrieron al menos un análisis.
- **1** paga.

Estos cuatro salen de Supabase, no del evento `signup` de PostHog, así que el
hueco del registro con Google (ver el paso 0.3) no los toca.

**Una ambigüedad anotada, y lo que dice el código.** En el panel, el 48 aparece
debajo de la tarjeta «nuevos en 30 días», así que leído en pantalla no queda
claro si es sobre los 188 o sobre los 99 nuevos. El código lo cuenta sobre todos
los perfiles: `usersWithAnalyses` filtra la lista entera de usuarios
(`lib/backstage/users.ts`, en `computeUserKpis`), y la línea dice «of all users».
Según el código, entonces, son 48 de 188. Igual queda como paso de Robertino
(0.2) confirmarlo contra lo que ve, porque el panel lo presenta en un lugar que
invita a leerlo de la otra manera.

> **26/12/2026:** la ambigüedad se saca de la pantalla. «Ran an analysis» pasa a
> ser una tarjeta propia, con el total sobre el que se calcula escrito al lado
> («26% of all 188 users, whenever they signed up»), y la de «New · 30 days» deja
> de nombrarlo. La cuenta es la misma de siempre: todos los perfiles.

**Cualquier número que toque la ordenación inteligente, de antes del 26/11, está
contaminado.** La función que sostiene PRO estuvo caída por lo menos del 12/09
al 26/11 y cada pedido cayó al heurístico sin que nada avisara; los datos de uso
de esa función no se pueden leer como demanda. Ver la sección 7.

## 2. Diagnóstico

**El plan gratis hace el trabajo completo de un DJ.** Import, análisis, curva,
puntaje, reordenamiento heurístico y export nativo a Rekordbox, Traktor y M3U8
están todos en FREE, y `docs/plan-gating.md` lo dice con esas palabras: la
escalera pone en FREE «Import, analysis, curve, score», «Heuristic reordering» y
el export nativo, este último gratis para siempre. No es que la gente no quiera
pagar: no hay qué comprar. Lo que PRO agrega hoy (planificación por slot, formas
de curva con nombre, set sheet en PDF, historial de órdenes, planificado contra
tocado, BPM real del audio) mejora el trabajo, pero no hace uno que el plan
gratis no haga.

**No hay atribución.** El backstage no puede decir de dónde viene cada usuario
ni qué usó cada uno de las herramientas gratis, porque en producción faltan
`POSTHOG_PERSONAL_API_KEY` y `POSTHOG_PROJECT_ID`. Sin esas dos variables, las
columnas que leen de PostHog quedan vacías y el panel lo avisa.

> **07/12/2026:** este párrafo describe el diagnóstico de cuando se escribió el
> plan. Las dos variables están en producción desde el 10/11/2026 (paso 0.1).
> Lo que sigue sin atribución son los usuarios que no aceptaron la analítica, y
> los que llegaron antes de que existiera el primer contacto.

**Los que nunca usaron y los dormidos son dos problemas distintos.** El panel
muestra 113 «dormidos», pero ojo con cómo se cuenta: en el código, `dormant`
suma a los inactivos **y** a los que nunca usaron nada (`lib/backstage/users.ts`).
Los 113 incluyen a los 67. Separados, si los dos números son de la misma foto:

- **67 nunca usaron nada.** Se registraron y no crearon ni un set. Es un problema
  de activación: no llegaron a ver lo que el producto hace.
- **46 usaron y dejaron** (113 − 67). Vieron el producto y no volvieron. Es un
  problema de valor: lo que vieron no les alcanzó para volver, o lo resolvieron
  una vez y no necesitaron más.

A unos se los arregla mostrando el producto antes; a los otros, dándoles algo
que no tengan en el plan gratis.

> **26/12/2026:** el panel ya no suma los dos grupos. `dormant` desapareció: hay
> una tarjeta «Used and left» (tiene un set o un análisis y no entra hace 30 días)
> y otra «Never used», y las cuatro partes (activos, usaron y dejaron, nunca
> usaron, suspendidos) suman el total. Las cuentas de cortesía
> (`COMP_PRO_PLUS_EMAILS`) también tienen categoría propia: antes figuraban como
> Free, así que los conteos de Free anteriores a esta fecha las incluyen. No
> entran ni en Paying ni en PRO+ ni en la conversión Free → Pro.

## 3. Las cinco fases

**Fase 0 — Ver.** Antes de cambiar nada, poder medirlo: las variables de
PostHog en producción, la duda del 48 resuelta, y el embudo de activación
instrumentado (registro → primer set → primer análisis → vuelta). Sin esta fase,
cualquier cambio de las siguientes se juzga a ojo.

**Fase 1 — Activación.** Que los que se registran lleguen a ver el producto
funcionando antes de tener que traer su propia lista. El primer paso es un set de
ejemplo precargado, para que el dashboard vacío no sea lo primero que ven.

**Fase 2 — Una razón para pagar.** Funciones con valor real para un DJ que
trabaja, que nacen en PRO desde el primer día. Las dos primeras eran los CUE
sugeridos y partir una lista larga en varios sets; los CUE quedaron frenados
el 01/11 (ver la sección 5). **No se le saca nada al plan
gratis**: el export nativo sigue en FREE y las 3 playlists siguen siendo 3.
Quitar algo que ya se dio quema confianza y no es parte de esta decisión.

**Fase 3 — Muros de venta en la app.** Que un usuario FREE vea las funciones de
PRO en el momento en que las necesita, en vez de no enterarse de que existen. Un
muro de venta, no una ausencia: la función se muestra, se explica y dice que es
de PRO.

**Fase 4 — Web y social.** Llevar lo nuevo de PRO a la web y a las redes, y
volver a hablarles a los que ya probaron el producto, empezando por los 48 que
corrieron un análisis.

## 4. Estado por paso

Se actualiza en el mismo commit que hace cada trabajo. «Hecho» quiere decir
mergeado en el código, no verificado en producción; si algo además se verificó
en producción, se dice al lado.

**Al 26/12/2026:** producción sirve el último `main` (`279e4b4`, desplegado el
18/12), así que todo lo que abajo dice «hecho en el código» está desplegado.
Faltan tres cosas, y las tres son de mirar o de decidir: verificar con una
cuenta real 1.1, 1.2, 1.3, 2.2 y 3.1; confirmar el 48 (0.2); y el mail a los 48
(4.1).

| # | Paso | Quién | Estado |
|---|---|---|---|
| 0.1 | Cargar las dos variables de PostHog en producción | Robertino | Hecho: Robertino las cargó en producción el 10/11/2026 y el panel de Analytics mostró datos ese día. Es la fuente de la línea de base de la sección 6 («al 10/11/2026 PostHog registró…»). No lo verificó una sesión de Claude: no hay clave en esta Mac |
| 0.2 | Confirmar si el 48 es sobre 188 o sobre 99 | Robertino | Pendiente. El código dice 188 (ver la sección 1); falta que Robertino lo confirme contra el panel. Revisado el 16/12: `computeUserKpis` sigue filtrando la lista entera (`lib/backstage/users.ts`) y la tarjeta sigue diciendo «of all users», así que el código no cambió; lo que falta sigue siendo mirarlo en el panel. **26/12:** hay un PR aparte (`claude/backstage-kpis-2612`) para que la tarjeta diga sobre qué total se calcula; cuando esté desplegado, alcanza con leerla |
| 0.3 | Instrumentar el embudo de activación | Claude Code | Hecho en el código, verificado el 10/11 leyendo dónde se emite cada uno: `signup` (`lib/auth/password-auth.ts` y `lib/auth/email-verification.ts`), `playlist_created` (los cuatro caminos de creación en `app/(en)/dashboard/playlists/actions.ts`), `analysis_started` y `analysis_completed` (`services/analysis-service.ts`), `plan_limit_reached` (`services/playlist-service.ts`, `services/taxonomy-service.ts` y la ruta de smart-order) y `checkout_started` (`app/api/billing/checkout/route.ts`). El backstage ya arma registro → primer análisis y Free → Pro desde Supabase, sin PostHog (lote 20). Las dos variables del paso 0.1 están desde el 10/11, así que los paneles del backstage que leen de PostHog ya tienen de dónde leer. `plan_limit_reached` y `checkout_started` no los lee ningún panel: hoy se ven sólo en la consola de PostHog. **Límite encontrado el 17/12/2026:** el registro con Google (callback de OAuth) no emitía `signup`. El arreglo es #354, mergeado y desplegado ese día. Todo conteo de `signup` en PostHog anterior a ese deploy cuenta **sólo las altas con contraseña**: la tarjeta «registros» del panel de Analytics y cualquier embudo de PostHog que empiece en `signup` subestiman las altas, en una proporción que no se sabe. Desde ese deploy el evento sale también con Google, con `method`. Los conteos del backstage que salen de Supabase (los de la sección 1, registro → primer análisis) nunca dependieron del evento. Detalle y propuesta para ver los registros por método: `docs/proposals/metodo-de-registro.md` |
| 0.4 | Que una caída de la ordenación inteligente se vea el mismo día | Claude Code | Hecho y desplegado (#308, 25/11). El 26/11 el panel ya mostró la primera ordenación hecha por la IA. El botón deja de decir «Reordenado con IA» cuando el orden lo hizo el heurístico: dice «Ordenado sin IA». La ruta registra cada ordenación en `smart_order_runs` (migración 0035, sin datos personales), y el backstage la lee arriba de todo en Users: grita en rojo si la última cayó por un motivo que no se arregla reintentando (sin saldo, sin key, key rechazada, modelo no disponible), y distingue «nadie pidió ninguna» de «no lo puedo saber». No depende de PostHog. La 0035 está aplicada en dev y en producción desde el 26/11: **empieza a contar con el deploy**, y no reconstruye el pasado. **Desde el 16/12, además, llega un mail a los admins** cuando el motivo es de los que no se arreglan reintentando (`docs/security/alerting.md`); que el mail llegue de verdad está sin ver (banco ALERTA). Ver la sección 7 |
| 1.3 | Mails de activación (no estaba en el plan original) | Claude Code; los prendió Robertino | Prendidos en producción **desde el 17/12/2026** (`ACTIVATION_EMAILS_ENABLED=true`): una bienvenida al registrarse y un recordatorio a los 3 días a quien no creó ningún set, una sola vez cada uno. Falta verlos llegar y mirar en los logs el primer recordatorio enviado: fila 43 de `docs/pendientes-robertino.md`, banco MAILS. El recordatorio sólo alcanza a cuentas de entre 3 y 7 días: no le escribe a quien se registró antes |
| 2.1 | CUE sugeridos en PRO | Claude Code | **Frenado (01/11)**, por la decisión de la sección 5. La fila pública y el registro `cue_points` se sacaron: `/pricing` ya no los promete. El tier sigue decidido (PRO) y está anotado en la sección 5. Se retoma cuando se cumpla el prerrequisito de esa sección |
| 2.2 | Gating de varios sets a PRO | Claude Code | Hecho en el código (01/11): fila pública con «no» en FREE y «yes» en PRO y PRO+, registro `multi_set_split` con `minPlan: "pro"` y `status: "shipped"`. El servidor rechaza la división de una cuenta FREE antes de crear nada (`importAsSplitSets`), y el formulario le muestra la división como muro de venta: cuánto suena la lista, en cuántos sets se partiría, qué hace cada criterio, la insignia PRO y el enlace a los planes. La lista se sigue importando entera como un solo set. Desplegado; sin verificar en producción con una cuenta (banco SETS) |
| 1.1 | Set de ejemplo precargado | Claude Code | Hecho en el código (10/11), desplegado (producción sirve `main`: el 07/12 servía el cambio de #322, posterior a éste); sin verificar en producción con una cuenta: en la guía de primeros pasos, al lado del paso de importar y sólo para quien no importó nada, «Mirá primero un set de ejemplo» abre en un clic la curva, el puntaje y los problemas que el motor real encuentra en ese set, y termina en «Ahora probá con lo tuyo», que lleva al import de la misma página. Es de sólo lectura (no crea nada en la cuenta ni cuenta como playlist) y es igual en todos los planes. El set es real desde el 25/11: los temas 18 a 28 del «MINITEL RBRTN - FULL SET» de Robertino, hard techno, en horario central (`lib/product/example-set.ts`, `EXAMPLE_SET_IS_PLACEHOLDER = false`). Entre el 10/11 y el 25/11 estuvo mergeado con el placeholder. Se mide desde el navegador, con el mismo filtro de consentimiento que el resto de los eventos del navegador: `example_set_opened` (abrió el ejemplo) y `example_set_import_click` (tocó «Ahora probá con lo tuyo»). Cuántos importan después sale de un embudo de PostHog `example_set_opened` → `playlist_created`, que ya existe y comparte el id de la persona. Cuenta sólo a quien aceptó la analítica. La compuerta está probada en unidad; que los eventos lleguen a PostHog **no está verificado**: en el build de las E2E no sale ningún evento de PostHog (por dos causas: la CSP sólo permite el host de producción, y `posthog-js` descarta los eventos de un navegador automatizado. Su filtro de bots mira el user agent, los client hints, que dicen «HeadlessChrome», y `navigator.webdriver`. Lo comprobó la sesión de testing el 02/12 contra producción: con la analítica aceptada no salía ningún evento, y con esas tres señales enmascaradas por CDP salieron los 20. Ese «algo más» era el filtro: no hay nada roto en el código), y queda para la fila MUESTRA.1 del banco |
| 1.2 | Del import al análisis: que analizar sea el paso obvio | Claude Code | Hecho en el código (10/11), desplegado (producción sirve `main`: el 07/12 servía el cambio de #322, posterior a éste); sin verificar en producción con una cuenta. La pantalla de una playlist distingue dos estados. **Set que nunca se analizó** (y tiene al menos dos temas): «Analizar set» va primero, grande y a todo el ancho en el teléfono, con una línea que dice qué da; las demás acciones (Gig Mode, hoja del set, comparar, compartir, guardar forma, exportar) quedan debajo, agrupadas y con menos peso, todas a un toque. **Set ya analizado**: la fila de siempre. Además, el resumen del import ya no termina en el enlace a la documentación de energy tags: termina en «Lo que sigue», que dice qué hace el análisis (dibuja la curva, pone un puntaje, muestra los saltos y qué temas mover) y lleva a él; el enlace a energy tags sigue cuando corresponde. Esa nota aparece una sola vez, al llegar del import, y no vuelve. No es un modal ni un tour, no se guarda nada, y no es un muro: analizar es gratis en todos los planes y la nota lo dice. De paso, la fila de acciones ahora baja de línea en el teléfono en vez de empujar la pantalla de costado. Cómo se mide y la línea de base, en la sección 6 |
| 3.1 | Los tres muros de venta en la app | Claude Code | Hecho en el código (02/11), desplegado (producción sirve `main`: el 07/12 servía el cambio de #322, posterior a éste); sin verificar en producción con una cuenta. Los tres muros dicen qué cambia con el plan, muestran la insignia y llevan a los planes por `/api/sales-wall`. (1) La cuarta playlist en FREE, en los tres caminos de creación. (2) El ordenamiento con IA del mes gastado, debajo del botón apagado: PRO para FREE, PRO+ para PRO. (3) Una franja debajo del score cuando un reanálisis lo subió porque cambió el set (mismo algoritmo, género y contexto); si bajó o quedó igual, nada. Se mide con dos eventos por muro, con la misma propiedad `wall` (`playlist_limit`, `ai_ordering_limit`, `score_improved`): `sales_wall_shown` y `sales_wall_clicked`. Además, `score_improved` registra cada mejora en todos los planes, con `wallShown`. **Desde el 10/11 los tres eventos respetan el consentimiento de analítica** (decisión de Robertino): el servidor los emite sólo si el navegador aceptó en el banner, y si no lo puede saber, no los emite. Los embudos de los muros cuentan entonces a quienes aceptaron, no a todos: comparar muros entre sí sigue valiendo, sumarlos como total de personas no |
| 4.1 | Mail a los 48 que corrieron un análisis | Robertino | Pendiente: no se mandó nada. No lo cubren los mails del paso 1.3, que son para altas nuevas. **26/12:** hay un PR aparte (`claude/mail-reactivacion-2612`) con los textos y un script apagado, para quien analizó y no volvió y para quien nunca creó nada. Antes de mandar hacen falta tu aprobación de los textos y la base legal |

> **26/12/2026, sobre 0.3:** `plan_limit_reached`, `checkout_started`,
> `sales_wall_shown` y `sales_wall_clicked` ahora los lee el panel «Revenue» de
> la pestaña Users.

## 5. Los CUE sugeridos: frenados, con el tier decidido

**Decidido por Robertino el 01/11/2026:** la promesa pública de los CUE se saca
porque la Fase A (PR #292) desaconsejó construirlos sobre la detección de beat
actual. Una promesa en la página de precios que no se puede cumplir es lo
contrario de lo que este plan necesita. **Cuando salgan, los CUE sugeridos van en
PRO**: el tier no cambia, sólo deja de estar publicado.

Qué se sacó: la fila `cue_points` de `/pricing` («soon» en PRO y PRO+) y la
entrada `cue_points` de `lib/product/capabilities.ts`. Las dos van juntas porque
`tests/capabilities.test.ts` no permite una entrada del registro sin su fila
pública. `tests/cue-points-not-promised.test.ts` falla si la promesa vuelve
sin que se haya decidido.


### El prerrequisito: arreglar la detección de fase de beat

Antes de construir los CUE hay que arreglar la fase del beat. Hoy sale de
`guess()` (web-audio-beat-detector), y un CUE que cae fuera del beat no sirve en
un CDJ.

**El error medido, en milisegundos.** No está en `docs/`: está en la descripción
del PR #292, sección «Fase de `guess()` (error en ms)». Lo que dice:

- **Música real** (38 temas de la librería de Robertino con el BPM bien
  detectado, contra la grilla de Traktor): error absoluto **mediana 33,8 ms**,
  **máximo 204,8 ms**. Dentro de 10 ms, 3 de 38; de 20 ms, 6 de 38; de 50 ms,
  21 de 38. Cuatro temas lossless quedan a 0,40–0,46 de un beat, o sea, en el
  contratiempo.
- **Temas sintéticos** (verdad exacta): con BPM entero y bien detectado, entre
  +3,2 y +3,5 ms, siempre tarde. Con BPM no entero (124,5) el redondeo hace que la
  fase derive entre −57 y −168 ms a lo largo del tema.
- **Salvedad del mismo PR:** la grilla de Traktor es su autogrid, sin verificar,
  así que para música real no hay verdad de campo confiable.

El umbral que tendría que alcanzar la fase para retomar los CUE **no está
decidido** en ningún lado del repo ni del PR. Es lo primero a fijar antes de
volver a medir.

## 6. Del import al análisis (paso 1.2): línea de base y cómo se mide

**La línea de base son dos conteos de eventos, no playlists.** En los 7 días
al 10/11/2026 PostHog registró **105 eventos de playlist creada**
(`playlist_created`, +57 % contra los 7 días anteriores) y **49 eventos de
análisis corrido** (`analysis_completed`, −34 %). En la misma ventana hubo 37
usuarios activos (1,3 análisis por activo) y 4 de 34 que volvieron. Es lo que
muestra el backstage (`lib/backstage/posthog-reporting.ts`).

**49 sobre 105 no es una tasa de conversión, y no hay que dividirlos.**
`analysis_completed` se emite cada vez que alguien abre la pantalla del
análisis: un mismo set abierto tres veces cuenta tres, y un set analizado esta
semana pudo haberse creado el mes pasado. El cociente mezcla repeticiones con
sets de otras semanas; no dice qué parte de las playlists se analiza.

**Lo que sí se compara entre una ventana y otra es la variación de cada
serie**: +57 % en playlists creadas, −34 % en análisis. Ese es el diagnóstico
—cada vez más gente importa y cada vez menos analiza— y es lo que hay que
volver a mirar después del despliegue del paso 1.2: si las dos series dejan de
separarse.

**Cuántas playlists terminan analizadas, y cuánto tardan, sale sólo de la
base**, con la consulta de más abajo. Los eventos no lo contestan para la
semana de la línea de base: hasta el 10/11 el `playlist_created` de los imports
no llevaba el id de la playlist (el de la creación a mano sí), así que no había
forma de seguir un set importado hasta su análisis.

**Desde el cambio siguiente al paso 1.2, los eventos también siguen a una
playlist.** `playlist_created` lleva `playlistId` en los cuatro caminos (a mano,
import de archivo, import dividido en sets, archivos de audio), con el mismo
nombre que ya usaban `analysis_started` y `analysis_completed`. Vale para las
playlists creadas después de ese despliegue, no para atrás. Un límite que hay
que tener presente al armar un embudo: un import dividido en varios sets sigue
siendo un solo evento —para que el conteo de playlists creadas no salte—, con
el primer set en `playlistId` y todos en `playlistIds`; un embudo por
`playlistId` ve uno solo de esos sets.

La respuesta exacta, y para todos los usuarios, está en la base.
Cada playlist tiene su `created_at`, y la primera vez que se abre su análisis se
escribe una fila en `analyses`. Esta consulta, corrida en producción (sólo
lectura), da la línea de base por playlist para la misma semana:

```sql
with ventana as (
  select
    p.id,
    p.created_at,
    (select min(a.created_at) from analyses a where a.playlist_id = p.id) as primer_analisis
  from playlists p
  where p.created_at >= '2026-11-04' and p.created_at < '2026-11-11'
)
select
  count(*) as playlists_creadas,
  count(primer_analisis) as analizadas,
  round(100.0 * count(primer_analisis) / nullif(count(*), 0), 1) as pct_analizadas,
  count(*) filter (where primer_analisis - created_at <= interval '10 minutes') as analizadas_en_10_min,
  percentile_cont(0.5) within group (
    order by extract(epoch from primer_analisis - created_at) / 60
  ) filter (where primer_analisis is not null) as mediana_minutos_al_primer_analisis
from ventana;
```

Dos cosas para leerla bien: las fechas son UTC, así que el borde de la semana
puede diferir en horas del backstage; y una playlist que se borró ya no está (y
sus análisis tampoco), así que el total va a dar menos que 105. El set de ejemplo
del paso 1.1 no la afecta: es de sólo lectura y no crea ninguna playlist.
**Falta correrla**: es un paso de Robertino, porque Claude
Code no lee producción. Cuando esté, los cuatro números se anotan acá, y la misma
consulta con la semana posterior al despliegue dice si el paso sirvió.

**El evento nuevo.** `analyze_cta_click`, emitido desde el navegador
(`lib/analytics/analyze-cta-events.ts`) y por eso sólo para quien aceptó la
analítica. Lleva `placement` (`header`, `import_summary`, `next_step`),
`firstAnalysis` y `locale`, y nada del set. Contesta una sola cosa: desde cuál de
los lugares entra la gente al análisis. Sirve para comparar lugares entre sí, no
como total.

### El primer import lleva solo al análisis (26/12/2026)

Al 26/12, 102 de 361 cuentas habían importado un set y nunca corrido un
análisis, y el paso 1.2 casi no movió la tasa. Desde este cambio, el **primer**
import de una cuenta que nunca analizó termina en la pantalla del análisis, por
archivo y por audio. Siguen como antes: menos de dos temas, sin género o
contexto, import partido en varios sets, pegar una lista a mano, y del segundo
import en adelante.

**El porcentaje de altas que llega al primer análisis va a subir por
construcción**, así que solo no dice nada. **La que importa es qué parte vuelve
otro día**, sobre todas las altas: eso el cambio no lo puede fabricar.

La consulta, sólo lectura, en producción. Reemplazar `:despliegue` por el día en
que esto llegó a producción y correrla 14 días después o más tarde:

```sql
with altas as (
  select
    p.id,
    p.created_at,
    case when p.created_at < ':despliegue' then 'antes' else 'despues' end as tramo,
    exists (select 1 from analyses a where a.user_id = p.id) as analizo,
    exists (
      select 1 from (
        select created_at from analyses where user_id = p.id
        union all
        select created_at from playlists where user_id = p.id
      ) hecho
      where hecho.created_at::date > p.created_at::date
        and hecho.created_at < p.created_at + interval '7 days'
    ) as hizo_algo_otro_dia,
    p.last_seen_at::date > p.created_at::date as entro_otro_dia
  from profiles p
  where p.created_at >= timestamptz ':despliegue' - interval '28 days'
    and p.created_at < now() - interval '7 days'
)
select
  tramo,
  count(*) as altas,
  round(100.0 * count(*) filter (where analizo) / count(*), 1) as pct_primer_analisis,
  round(100.0 * count(*) filter (where hizo_algo_otro_dia) / count(*), 1) as pct_hizo_algo_otro_dia_7d,
  round(100.0 * count(*) filter (where entro_otro_dia) / count(*), 1) as pct_entro_otro_dia
from altas
group by tramo
order by tramo;
```

Para leerla:

- **`pct_hizo_algo_otro_dia_7d` es la comparación limpia**: los dos tramos
  tienen la misma ventana de 7 días. Cuenta crear un set o un análisis nuevo;
  mirar uno viejo no deja fila.
- `pct_entro_otro_dia` cuenta cualquier visita, pero sin tope: el tramo de antes
  tuvo más tiempo para volver, así que le juega a favor.
- Con menos de 20 altas en un tramo, no leer el porcentaje.
- No separa cortesías ni cuentas internas.

En PostHog, `analysis_started` y `analysis_completed` llevan `auto: true` cuando
los disparó el import. El panel Analytics cuenta sólo los pedidos. Los conteos
del backstage que salen de la base (`analyses`) no los pueden distinguir: haría
falta una columna, y este cambio no agrega ninguna.

## 7. La ordenación inteligente estuvo caída

Anotado el 25/11/2026; cerrado el 26/11, cuando volvió. **Lo que dice esta sección hay que tenerlo delante al
leer cualquier métrica anterior** que toque la ordenación inteligente: usos,
cupo, el muro 2 o una conversión atribuida a la IA.

**Qué pasó.** La cuenta de Anthropic que usa el producto no tenía saldo, así que
cada «Ordenación inteligente» caía al heurístico. El DJ recibe un orden usable y
un cartel cortés, y por eso nadie se quejó. El 25/11 Robertino apretó el botón
sobre un set propio en producción y recibió el cartel de `smartFallbackUnfunded`.

### Desde cuándo: lo que se puede probar

| Fecha | Qué hay | Fuente |
|---|---|---|
| 01/08/2026 | Sale la ordenación inteligente | Commit `14e95ec` |
| 14/08/2026 | Empieza a cobrarse el cupo (`feature_usage`). Antes, un uso que funcionaba no dejaba registro | Migración 0014, commit `e024ca7` |
| 20/08/2026, 07:18 UTC | **Último uso cobrado**: el único registro de `ai_ordering` en toda la tabla (período agosto, `used = 1`). Ese día la IA todavía ordenaba | `feature_usage` de producción, consultado por Robertino el 26/11 |
| 12/09/2026 | **Primera vez que se ve la falla**, en la primera ronda de pruebas contra producción: `400 invalid_request_error`, «Your credit balance is too low…». La tanda dice que para entonces llevaba «semanas»; el día que empezó no quedó escrito | `docs/qa/output-test-tanda-01.md`, H-9 y H-10 |
| 20/09, 02/10, 06/10, 21/10 | Cuatro documentos dicen que sigue sin crédito | PR #246; `docs/qa/carga-2026-10.md`; `docs/qa/quality-report-2026-09.md` (F2-01); `docs/pendientes-robertino.md` (fila 4) |
| 25/11/2026 | Sigue caída: Robertino ve el cartel de «sin crédito» en producción | PR #308 |
| 26/11/2026 | Robertino carga crédito. Ningún pedido llega a ordenarse con IA: el stream se corta a los 60 s (ver «Cómo volvió») | PR #310 |
| 26/11/2026, 10:34 UTC | **Primera ordenación hecha por la IA** que queda registrada: 21 temas, el score pasa de 5.5 a 8.8 | `smart_order_runs`, panel Users del backstage; PR #311 |
| 15/12/2026 | Robertino recarga el saldo de Anthropic. Si antes se había vuelto a agotar, y desde cuándo, **no se verificó desde acá**: lo contesta el panel Users (`smart_order_runs` con motivo `unfunded`), que desde el 26/11 sí lo registra | Robertino, 16/12; `docs/pendientes-robertino.md` («Resuelto») |

**Lo que se puede afirmar: caída como mínimo del 12/09/2026 al 26/11/2026, 75
días.** Ningún documento del repo registra que haya funcionado en el medio. **Empezó
entre el 20/08 a las 07:18 UTC (último uso cobrado) y el 12/09 (primera vez que se
vio)**, así que como máximo fueron 98 días. El día exacto no se puede saber: un
plan con cupo ilimitado pudo usarla después del 20/08 sin dejar fila.

### Cómo volvió

Cargar crédito no alcanzó. Sin saldo, la llamada a la IA fallaba en el primer
segundo, y eso escondía un segundo problema: el límite de 40 s que la ruta le
pasaba al SDK sólo cubre la espera de los encabezados, no el stream. Con saldo,
la IA pensaba más de 60 s, Vercel mataba la función en su tope y el DJ veía «no
está disponible» sin ningún orden, ni siquiera el del heurístico. Pasó en los
tres pedidos de producción de la mañana del 26/11.

Lo arreglaron dos PRs del mismo día:

- **#310** bajó el esfuerzo de la IA de `medium` a `low` y puso un corte real.
- **#311** reemplazó ese corte por un plazo de 120 s sobre toda la llamada,
  subió el tope de la función a 300 s y garantiza que todo pedido termine con
  un orden.

La espera de hasta 120 s antes de caer al heurístico era una decisión de
producto que quedó abierta en #311. **Decidida el 17/12/2026: 45 s**, con los
datos de producción del 08/12 al 17/12 (sin pensamiento: 10 ordenaciones de la
IA, típico 6,5 s, máximo 7,9 s, hasta 67 temas).

**Lo que no se puede saber desde acá, y por eso no se estima:**

- **El día exacto en que empezó**, dentro del rango de arriba. Los logs de
  `smart_order.completed` llevan el `reason`, pero los de esa época no están al
  alcance: `vercel logs` sólo muestra logs nuevos.

### Por qué los datos de uso de esa función no se pueden leer como demanda

**La cuota se cobra sólo cuando el orden lo hizo la IA** (`if (result.source ===
"claude")` en `app/api/playlists/[id]/smart-order/route.ts`). Es a propósito:
no se le gasta a nadie un uso que no recibió. Pero tiene estas consecuencias:

- `feature_usage` cuenta los éxitos de la IA, no los pedidos. Durante la caída
  marca cero aunque la gente apriete el botón. Que haya un solo registro en toda
  la historia no dice que la función no interese: dice que casi nunca funcionó.
- Tampoco cuenta los éxitos de PRO+: con cupo ilimitado, la ruta no escribe fila.
  Un registro en `feature_usage` es como mucho un piso, nunca un total. El 26/11,
  la primera ordenación de la IA después de la caída no dejó fila de noviembre:
  es lo esperable si la cuenta de Robertino tiene cupo ilimitado, pero su plan no
  se verificó.
- El muro 2 (`ai_ordering_limit`) y `plan_limit_reached` para `ai_ordering` no
  se pueden disparar durante la caída, porque el cupo nunca se gasta. Cero de esos
  eventos en ese período no es falta de interés.
- Todo lo que mida la ordenación inteligente antes del 25/11 mide un producto
  cuya función de pago no funcionaba.

### Desde el 25/11

`smart_order_runs` (migración 0035) registra cada ordenación con quién la hizo y,
si fue el heurístico, por qué. No depende de PostHog, así que cuenta a todos y no
sólo a quien aceptó la analítica. El panel Users del backstage lo lee y avisa
(paso 0.4). La 0035 está aplicada en dev y en producción desde el 26/11, y
el pasado no se reconstruye. Los tres pedidos que Vercel cortó el 26/11 no
dejaron registro: la función murió antes de escribirlo. Desde #311, todo pedido
lo escribe.
