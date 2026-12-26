# CI: qué depende de servicios externos y qué pasa si se caen

**Escrito el 16/12/2026 (lote del 16/12, tarea 15).** Un inventario de cada job y
cada check que aparece en un PR o en `main`, del servicio externo del que depende
y de qué pasa cuando ese servicio no contesta. Al final, la historia de los tres
fallos recurrentes que se arreglaron acá y lo que quedó afuera.

Qué bloquea un merge: **nada, formalmente.** `main` no tiene branch protection ni
rulesets (`gh api repos/robertinoc/energycurve/branches/main/protection` → 404,
`.../rulesets` → `[]`). Ningún check es «requerido» para GitHub; que un rojo
detenga un merge es una convención, no una regla. Si algún día se activa la
protección, **no** marques como requerido «Supabase Preview» (ver abajo).

## Workflows del repo (`.github/workflows/`)

### `ci.yml`: en cada PR y en cada push a `main`

| Job / paso | Servicio externo | Si se cae |
|---|---|---|
| Todos: `actions/checkout`, `setup-node` | GitHub (código, acciones fijadas por SHA, Node 22.23.4 del toolcache o de las releases de `actions/node-versions`) | El job no arranca o falla en el primer paso. No hay nada que hacer desde el repo: relanzar cuando GitHub vuelva. |
| Todos: `npm ci` | Registro de npm (`registry.npmjs.org`); el caché de npm de Actions lo acelera pero no lo reemplaza | Falla `Install dependencies`. Relanzar. |
| `verify` → `Dependency audit (advisory)` | API de advisories del registro de npm | `continue-on-error`: nunca pone rojo el job, sólo deja de informar. |
| `verify` → `Install Semgrep` | PyPI (`pipx install semgrep==1.177.0`) | Falla el job. Relanzar. |
| `verify` y cada shard → `Production build` | **Ninguno desde el 16/12/2026.** Antes, Google Fonts (ver §1) | Un rojo acá es un error del código. Por eso ya no se reintenta. |
| `verify` → `Lighthouse budgets` | Ninguno: usa el Chrome que trae la imagen del runner y guarda los reportes en disco (`upload.target: filesystem`) | No depende de afuera, pero **sí es ruidoso**: el presupuesto de TBT depende de la CPU del runner (ver §5). |
| `e2e-shard` → `Cache Playwright browsers`, `Cache browser system packages` | Caché de GitHub Actions | Un miss no rompe nada: el paso siguiente descarga lo que falta. |
| `e2e-shard` → `Install browser system dependencies` | Mirror de Ubuntu de Azure/EC2 y `packages.microsoft.com`, **sólo si faltan paquetes y no están en el caché** | Si el mirror está lento, el paso tarda; si no contesta, falla con nombre y número a los 9 minutos como mucho. Ver §2. |
| `e2e-shard` → `Install Playwright browsers` | CDN de Playwright (`cdn.playwright.dev` y espejos), sólo con el caché frío | Falla el shard. Relanzar. |
| `e2e-shard` → `End-to-end tests` | Ninguno: corre contra `next start` local; PostHog apunta a `127.0.0.1:9` y los specs que lo prueban usan hosts `.invalid` interceptados | — |
| `e2e-shard (auth)` | En CI, ninguno: sin `.env.e2e.local` los proyectos `auth-*` se saltean | Si algún día corren en CI: WorkOS y la base de dev. |
| `e2e` (merge de reportes) | Artifacts de GitHub Actions | Falla el merge; el resultado de cada shard sigue visible en su propio job. |

### `cwv-log.yml`: lunes 07:23 UTC y a mano

| Job | Servicio externo | Si se cae |
|---|---|---|
| `measure` | API de PageSpeed Insights (`www.googleapis.com/pagespeedonline/v5`) con el secret `PAGESPEED_API_KEY` | **Sin el secret:** el run se saltea con un aviso (`::notice::` y el resumen del job dicen «salteado, no medido») y no escribe nada. **Con el secret:** si las seis URLs fallan, el script sale con 1 y el run se pone rojo, a propósito; si fallan algunas, la fila las marca con el error de la API. |
| `commit` | GitHub (push a `main` con el token del job) | Corre sólo si `measure` produjo una fila. Si el push falla, la fila se pierde esa semana (la medición queda en el resumen de `measure`). |

### `keep-supabase-alive.yml`: lunes y jueves 09:17 UTC

| Job | Servicio externo | Si se cae |
|---|---|---|
| `ping` | `https://energycurve.app/api/health` (Vercel) que consulta la base de **producción** en Supabase | Se pone rojo con `::error::`. Acá el rojo **es** la señal: o la app está caída o Supabase pausó el proyecto. Mirar `docs/runbooks/operations.md`. |

### `uptime.yml`: cada 15 minutos y a mano

| Job | Servicio externo | Si se cae |
|---|---|---|
| `check` | `https://energycurve.app/api/health` (Vercel y la base de **producción** en Supabase); si falla dos veces, la API de GitHub para saber si ya se avisó y Resend para el mail | Rojo = producción no contestó dos veces seguidas. **El rojo es la señal**, no un fallo del CI. Si GitHub no da el historial, manda el mail igual; si Resend falla, lo dice el log y el run siguiente reintenta. Ver `docs/security/alerting.md`, «Monitor de caídas». |

## Checks que no son workflows del repo

Aparecen en cada PR o en cada commit de `main`, pero los publican integraciones
instaladas en GitHub; no se configuran desde `.github/`.

| Check | De dónde sale | Qué hace | Si falla |
|---|---|---|---|
| `Vercel` (status) y `Vercel Preview Comments` | La app de Vercel en GitHub | Despliega un preview por PR y producción en cada push a `main` | El deploy no sale. Independiente del CI. |
| **`Supabase Preview`** | La integración de GitHub de Supabase (app `supabase`), instalada en el proyecto **de dev** `djoutoutkukpjrdgjqkb` con `main` como su rama «de producción» | En los PR: nada. Los 192 checks de los últimos 200 PR dicen `skipped`: «Creating a new preview branch per PR is disabled». En cada push a `main`: se conecta a la base de dev | Ver §3. |
| Dependabot | `.github/dependabot.yml` (acciones de GitHub, mensual) | Abre PRs de bump de las acciones fijadas por SHA | Nada se rompe; deja de proponer bumps. |

## Historia: los tres fallos recurrentes

### §1. Google Fonts en el build (arreglado el 16/12/2026)

`next/font/google` descargaba Manrope, Space Grotesk y Space Mono de
`fonts.googleapis.com` **durante el build**. Cuando Google no contestaba, Turbopack
fallaba el build entero con `Can't resolve
'@vercel/turbopack-next/internal/font/google/font'` («next/font/google queries
have exactly one entry»). Con seis builds por run (verify y cinco shards) se veía
seguido: 8 de los 26 runs rojos de CI entre el 25/11 y el 08/12/2026 tienen al
menos un shard caído en `Production build` con ese error, en los tres intentos.

Arreglo: las fuentes están en el repo (`components/layout/fonts/`, licencia OFL
1.1 con sus textos al lado). El archivo latino de cada familia va por
`next/font/local` (que lo hashea y lo precarga, como antes); los otros subsets y
los fallbacks métricos van en `components/layout/fonts/subsets.css`, porque
`next/font/local` no puede darle a cada archivo su propio `unicode-range`.
Verificado contra el build anterior: las mismas 54 reglas `@font-face` (familia,
peso, estilo, `display: swap`, rango y métricas del fallback), los mismos 15
archivos byte a byte, los mismos 4 preloads en el header `Link`, y capturas de
`/pricing`, `/es/pricing` y `/glossary` idénticas píxel a píxel en escritorio y
celular (la landing difiere sólo en la zona de la onda animada). El paso de build
volvió a un solo intento.

### §2. El lock de apt al instalar las dependencias de Playwright (arreglado el 16/12/2026)

El síntoma: `E: Unable to acquire the dpkg frontend lock ... It is held by
process N (apt-get)`. El arreglo del 26/10 (que apt espere el lock con
`DPkg::Lock::Timeout`) era correcto pero no alcanzaba, y los logs dicen por qué:
**los 38 jobs (22 runs) que fallaron en ese paso entre el 26/10 y el 16/12/2026
fallaron igual**:

1. Cada shard pedía las dependencias de los tres navegadores (~138 MB), corriera
   el que corriera.
2. Los días en que el mirror de Ubuntu servía a menos de 1 MB/s, el primer intento
   pasaba de los 240 s del `timeout` que lo envolvía.
3. `timeout` mataba a `npx`, pero no al `sudo apt-get` de abajo, que seguía vivo
   con el lock tomado.
4. El segundo intento esperaba 180 s a ese huérfano —nuestro, no el
   `unattended-upgrades` del runner— y se rendía.

Arreglo, en `scripts/ci/install-browser-deps.sh`: cada shard instala sólo lo de
su navegador (`--dry-run` dice qué falta), nunca se mata a apt a mitad de
camino (el techo es el `timeout-minutes` del paso, que termina el job entero),
apt espera el lock y reintenta las descargas, prueba primero con las listas de
paquetes de la imagen y sólo corre `apt-get update` si eso falla, y los `.deb`
quedan en `~/.cache/apt-archives`, que `actions/cache` guarda por navegador e
imagen del runner.

Lo que mostró el primer run del PR (#349, imagen `ubuntu24/20261129.29`, caché
frío):

- chromium (y el shard `auth`): faltaban 9 paquetes de fuentes, 21 MB, en
  11-15 s. Antes cada shard pedía los ~138 MB de los tres navegadores.
- firefox: 40 paquetes, 49 MB, 16 s.
- webkit: 181 paquetes, 114 MB. Con las listas de la imagen, 7 dieron 404 (la
  imagen tenía versiones que el mirror ya no sirve); el script avisó, corrió
  `apt-get update` y el segundo intento bajó sólo 5 MB, porque el resto ya
  estaba en el directorio cacheado. 32-33 s en total (webkit y mobile-safari).
- Todos los jobs del run en verde (firefox y webkit, 324 tests cada uno;
  mobile-safari, 321).

Con el caché caliente, los `.deb` salen del caché de Actions. El mirror todavía
se toca para `apt-get update` (~14 MB) cuando las listas de la imagen quedaron
viejas, que con webkit es lo normal: es una dependencia mucho más chica, no
cero. Lo que no se puede verificar: el comportamiento con el mirror lento (no se
puede provocar).

### §3. «Supabase Preview» (no se arregla desde el repo)

No es un workflow. Es la integración de GitHub de Supabase sobre el proyecto de
**dev**. En los PR se saltea siempre (las ramas de preview están apagadas). En
`main` corre en cada push y se conecta a la base de dev: de los últimos 64
commits de `main` con el check, 25 `success`, 34 `skipped`, **2 `failure`** y 3
que quedaron `in_progress` para siempre («Waiting for branch action run to
complete», cuando entraron varios pushes en el mismo minuto).

Los dos fallos (25/11 y 13/12/2026) son el mismo error del lado de Supabase:
`failed to connect to postgres ... dial tcp [IPv6]:5432: connect: connection
refused` (y `timeout: context deadline exceeded` el 25/11). Nada en
`supabase/config.toml`, en las migraciones ni en el seed lo cambia: la
integración no llegó a conectarse.

No bloquea nada (no hay checks requeridos), pero deja una cruz roja en `main` que
se confunde con el CI. **Lo que tiene que decidir Robertino**, en la consola de
Supabase → proyecto de dev `djoutoutkukpjrdgjqkb` → Project Settings →
Integrations → GitHub:

- Si las migraciones de dev se aplican a mano (es lo que dice
  `docs/runbooks/deploy-and-rollback.md`), **desconectá la integración** o apagá
  el despliegue automático a la rama de producción. El check deja de aparecer.
- Si alguien cuenta con que la integración aplique las migraciones a dev en cada
  merge, dejala y tomá su rojo como «Supabase no contestó», no como un fallo del
  código.
- En cualquier caso: si algún día se activa la protección de `main`, que
  «Supabase Preview» no esté entre los checks requeridos.

### §4. El job semanal de Core Web Vitals sin key (cambiado el 16/12/2026)

Fallaba cada lunes desde el 12/10/2026 con «Falta PAGESPEED_API_KEY». Ahora,
sin el secret, el run se saltea con un aviso explícito en el resumen («salteado,
no medido») y sin escribir nada; con el secret, las reglas del script siguen
iguales. Pendiente de Robertino: fila 23 de `docs/pendientes-robertino.md`.

### §5. Lo que sigue siendo ruidoso y no depende de afuera

- **Lighthouse, TBT.** Dos de esos 26 runs rojos fallaron en
  `Lighthouse budgets` por `total-blocking-time` sobre 350 ms: la CPU del runner
  varía. `docs/qa/lighthouse-budgets.md` explica el umbral; no se tocó acá. En el
  run del 08/12 también apareció `//tbt failure for auditRan assertion`: la
  clave de comentario `//tbt` dentro de `assertions` en `lighthouserc.json` se
  lee como un audit. No se tocó; vale revisarlo junto con el umbral.
- **Cobertura.** Dos runs rojos en `Unit tests with coverage`: fallos de tests,
  no de servicios.
