# Vulnerabilidades de dependencias — triage del 16/12/2026

**Lote del 16/12, tarea 16.** Reemplaza a
[`dependencias-2026-10.md`](dependencias-2026-10.md) como el triage vigente; el
de octubre queda como registro de lo que se hizo entonces. Alimenta la fase F7
(`spec-f7-pentest-remediacion.md`) igual que aquel: `npm audit` no es un
pentest, pero es la parte de F7 que se puede cerrar sin uno.

Cada número de este documento salió de un comando el 16/12/2026, sobre la rama
`claude/dependencias-2026-12`; el comando está al lado. El «antes» es el
lockfile de `main` (`654b952`), que la rama tenía intacto al empezar. Node
local 25.8.0, npm 11.11.0; el CI usa Node 22.23.4.

## El resultado, en una tabla

| Paso | Todo (`npm audit`) | Sólo producción (`npm audit --omit=dev`) |
|---|---|---|
| Antes (`main`, `654b952`) | **50**: 3 críticas · 17 altas · 28 moderadas · 2 bajas | **6**: 1 crítica · 3 altas · 2 moderadas |
| Después (esta rama) | **27**: 0 críticas · 14 altas · 11 moderadas · 2 bajas | **0** |

**Lo que cambió desde octubre no es el repo, son los avisos.** El lockfile de
`main` es el mismo que dejó el lote 20 (producción en 0 el 21/10); entre el
22/10 y el 15/12 se publicaron avisos nuevos contra versiones que ya estaban
instaladas: nueve contra `next` (dos críticos), uno alto contra `zod`, uno alto
contra `ws`, dos contra `fast-xml-parser`, uno contra `dompurify`, uno contra
`semver`. Y uno se **retiró**: el de `braces` (GHSA-vfj7-8cjw-p6xm, retirado el
23/10), que en octubre explicaba cinco de las veinte altas.

## Lo que corría en producción con aviso, y si nos tocaba

`npm audit --omit=dev --json` sobre `main`. La columna «¿Nos tocaba?» sale de
leer cada aviso (`gh api /advisories/<GHSA>`) contra el código; no es una
prueba de explotación.

| Paquete | Aviso | ¿Nos tocaba? | Arreglo |
|---|---|---|---|
| `next` 16.3.8 | GHSA-2464-fhr4-w9xw, **crítica**: RCE en Image Optimization con SVG, vía una librería de imagen en Linux glibc | **Mitigado desde octubre**: el aviso dice que alcanza con `sharp` ≥ 0.35.5, y el lote 20 ya había dejado 0.35.5 en el lockfile. Vigente en producción sólo si producción corre ese lockfile | `next` 16.4.6 |
| `next` 16.3.8 | GHSA-673q-mjm6-r5xr, **crítica**: RCE en funciones `use cache` que devuelven typed arrays | **No**: el repo no tiene ninguna función `use cache` (`grep -rlE "use cache\|unstable_cache"` sobre `app`, `lib`, `services`, `components`: 0). El aviso pide actualizar igual | ídem |
| `next` 16.3.8 | GHSA-p3m5-59mp-jv5r, alta: DoS en App Router con Server Actions | **Sí**: hay 13 archivos con `"use server"`, entre ellos la importación de playlists | ídem |
| `next` 16.3.8 | seis moderadas: `use cache` y root params (dos), SVG en el optimizador *self-hosted*, cookies HttpOnly en rutas *Edge*, respuestas reenviadas en *self-hosted*, caché con argumentos binarios | No: sin `use cache`, sin rutas Edge, y desplegado en Vercel, no *self-hosted* | ídem |
| `zod` 4.3.6 | GHSA-mrhx-c7xc-m3w5, alta: un array grande contra un esquema de array sin tope de largo agota la memoria | Posible: `zod` valida lo que entra por las server actions y las rutas. No se auditó esquema por esquema cuáles tienen `.max()` | `zod` 4.6.7 |
| `ws` 8.22.0 | GHSA-37g9-w4hg-h9qr, alta: el par remoto llena la memoria con pings | Baja: llega por `@supabase/realtime-js`, y el par es Supabase | `ws` 8.23.3 (transitiva) |
| `fast-xml-parser` 5.11.1 | GHSA-474x-hrwr-fgx4 y GHSA-7cfw-w2rf-f3jc, moderadas: tiempo cuadrático (CPU) | **Sí, en principio**: Rekordbox XML y Traktor NML se parsean **en el servidor**, dentro de una server action, con archivos de hasta 12 MB. `lib/playlists/xml-guard.ts` rechaza DOCTYPE, entidades y anidamiento, no un escaneo cuadrático | `fast-xml-parser` 5.12.1 |
| `dompurify` 3.4.17 | GHSA-qm7q-q8h9-jg8q y GHSA-hrxw-jjj6-2g2j: bypass de `SAFE_FOR_TEMPLATES` | No: llega por `posthog-js`, y el ataque necesita un motor de templates sobre el DOM (Vue, AngularJS) | `dompurify` 3.5.1 (transitiva) |
| `semver` 7.8.5 | GHSA-rfgr-cjwv-66j6, moderada: ReDoS al parsear rangos | No: lo usa `sharp` con rangos propios, no con entrada del usuario | `semver` 7.8.6 (transitiva) |

**Que algo «no nos tocaba» no es motivo para no arreglarlo**: los nueve de
`next` se van con la misma subida, y los otros con versiones dentro de los
rangos que `package.json` ya declaraba.

## Lo que se aplicó

Seis cambios en `package.json` (piso del rango) y el resto en el lockfile. Todo
es patch o minor; ninguno es mayor.

| Paquete | Antes → después | Tipo | Por qué |
|---|---|---|---|
| `next` | 16.3.8 → **16.4.6** | minor, producción | Los nueve avisos de arriba. **No se fue a 16.5.2**: es la última, pero salió el 15/12, un día antes de este triage; 16.4.6 (09/11) ya cierra todo lo publicado (los rangos terminan en ≤ 16.4.4). Ver «Lo que no se aplicó» |
| `zod` | 4.3.6 → **4.6.7** | minor, producción | GHSA-mrhx-c7xc-m3w5 |
| `fast-xml-parser` | 5.11.1 → **5.12.1** | minor, producción | Los dos avisos de CPU |
| `vitest`, `@vitest/coverage-v8` | 4.1.11 → **4.1.12** | patch, desarrollo | GHSA-qxg6-89mg-rqv8 y GHSA-xp26-3454-mjgp (`@vitest/mocker`); y `vite` 8.3.4 → 8.4.4, fuera del rango de GHSA-p4f5-76q4-ffq7, la tercera crítica (servidor de desarrollo expuesto a la red) |
| `sharp` (transitiva de `next`) | 0.35.5 → **0.35.6** | patch, producción | Sin aviso; es el binario que corre en las funciones. Dentro del rango `^0.35.5` de `next` |
| `web-audio-beat-detector` | 8.2.38 → **8.2.39** | patch, producción (navegador) | Sin aviso. El paquete publicado cambia sólo su `package.json` (dependencias); el código es el mismo |
| `@types/node`, `eslint`, `pg` | 20.19.39 → 20.19.43, 9.39.4 → 9.39.5, 8.23.0 → 8.23.1 | patch, desarrollo | Sin aviso |
| Transitivas, con `npm audit fix` **sin `--force`** | `ws`, `dompurify`, `semver`, `cross-spawn`, `body-parser`, `qs`, `hono`, `@hono/node-server`, `typescript-eslint` y su `minimatch`, `shadcn` 4.22.1 → 4.24.1 | dentro de rango | `cross-spawn` 7.0.6 → 7.1.2 era la segunda crítica (inyección de comandos en Windows, vía `eslint` y otras herramientas de desarrollo) |

Contra el lockfile de `main` cambiaron **254 entradas**: 174 de versión, 33
nuevas y 47 que ya no se instalan (el script está en «Cómo se midió»).

**`shadcn` 4.24.1 dejó de traer el servidor HTTP.** Ya no instala `express`,
`hono`, `@modelcontextprotocol/sdk`, `body-parser` ni `cors`: de ahí salen 47
entradas menos. `dist/tailwind.css`, lo único que el sitio usa de `shadcn`, es
**idéntico byte a byte** entre 4.22.1 y 4.24.1 (`diff` sobre los dos tarballs
de npm). `tests/dependency-classification.test.ts` sigue verde: nada lo importa
desde código.

**`next` 16.4.6 trae una dependencia nueva de producción:
`@opentelemetry/api` 1.9.1** (Apache-2.0). Aparece en 107 de los 108 traces
`.nft.json` del build: se despliega.

### Lo que se revirtió

| Paquete | Qué pasó | Decisión |
|---|---|---|
| `eslint-config-next` 16.2.3 → 16.4.6 | Arrastra `eslint-plugin-react-hooks` 7.0.1 → 7.1.1, que marca **6 errores nuevos** de `react-hooks/set-state-in-effect` y `refs` en tres componentes (`AudioSpikePanel.tsx`, `analysis-workbench.tsx`, `audio-files-import.tsx`). `npm run lint` corre en CI y es bloqueante | **Revertido.** Queda en 16.2.3 y el plugin en 7.0.1. El aviso que justificaba subirlo (`braces`) se retiró, así que no hay motivo de seguridad. Actualizar después, junto con el arreglo de esos tres efectos: es un cambio de componentes, no de dependencias |

## Licencias de lo que cambió

Las **207 entradas** que el lockfile nuevo instala con otra versión o por
primera vez, leídas del campo `license` de cada una:

| Licencia | Entradas |
|---|---|
| MIT | 152 |
| Apache-2.0 | 18 |
| ISC | 12 |
| LGPL-3.0-or-later (sola o combinada con Apache/MIT) | 14 |
| BSD-3-Clause, BSD-2-Clause | 5 |
| BlueOak-1.0.0 | 4 |
| MPL-2.0 OR Apache-2.0 (`dompurify`) | 1 |
| MIT OR CC0-1.0 (`type-fest`) | 1 |

**Sin GPL ni AGPL.** Las 14 LGPL son los binarios de `libvips` de `sharp`
(0.35.5 → 0.35.6), los mismos que ya estaban declarados en S-09 del registro:
binario nativo enlazado dinámicamente, no llega al navegador. Los paquetes
directos que cambiaron (`next`, `zod`, `fast-xml-parser`, `vitest`,
`@vitest/coverage-v8`, `web-audio-beat-detector`) siguen en MIT.

## Lo que no se aplicó, con veredicto

### Con aviso abierto: 14 altas, todas de desarrollo

| Raíz (desarrollo) | Lo que trae con aviso | Lo que arregla | Veredicto |
|---|---|---|---|
| `@lhci/cli` 0.15.1 (Lighthouse CI) | `@lhci/utils`, `lighthouse`, `puppeteer-core`, `@puppeteer/browsers`, `chromium-bidi` (y su `zod` 3.25.76), `extract-zip`, `tmp`, `basic-ftp`, `get-uri`, `pac-proxy-agent`, `proxy-agent`, `uuid`, `glob`, `minimatch`, `rimraf`, `inquirer`: **13 de las 14 altas** | `@lhci/cli` **0.17.0** (09/12), la primera versión nueva desde junio de 2025. Para npm es un salto de major (0.15 → 0.17) | **Actualizar después, en un PR propio.** Corre en CI (`npm run lhci`), no sólo en local, y sube `lighthouse` de 12.6 a 13.8: los puntajes contra los presupuestos de `lighthouserc.json` dejan de ser comparables con la serie anterior. Pide Node ≥ 22.19.0; el CI usa 22.23.4. Nunca se despliega: corre contra URLs propias |
| `@cyclonedx/cyclonedx-npm` 6.0.1 (genera el SBOM) | `libxmljs2` → `node-gyp` → `make-fetch-happen`, `cacache`, `tar` 7.5.24: **la 14.ª alta** (`tar`, 22 avisos de extracción de symlinks y PAX) y 6 de las 11 moderadas | `@cyclonedx/cyclonedx-npm` 7.0.1 (13/11), mayor. `tar` ≥ 8.0.2 no entra en el `^7.4.3` que pide `node-gyp` 11 | **Actualizar después.** Sólo se corre a mano con `npx` para regenerar `docs/security/sbom/energycurve-sbom.cdx.json`; ningún script ni workflow lo usa. Lo que hace `tar` acá es desempaquetar los headers de Node al compilar `libxmljs2` en la instalación. Conviene subirlo la próxima vez que se regenere el SBOM, y regenerarlo con la 7 |

Ninguna corre en producción ni en el navegador: con el build de esta rama,
**ninguno** de los 108 traces `.nft.json` contiene `@lhci`, `lighthouse`,
`puppeteer-core`, `tar`, `cross-spawn`, `@cyclonedx`, `libxmljs2`, `shadcn`,
`ts-morph`, `@modelcontextprotocol`, `express` ni `hono`, y `ts-morph`,
`@lhci`, `@modelcontextprotocol` y `systeminformation` no aparecen en el JS
compilado (`.next/server` + `.next/static`).

**No se agregó ningún `override` ni ningún «ignore».** El criterio sigue siendo
el de octubre: ignorar sólo un aviso sin parche y sólo de desarrollo, con el
GHSA nombrado. Hoy no hace falta: el CI corre `npm audit --audit-level=high`
como informativo (S-10).

### Sin aviso: los minors que se dejaron, y los mayores

`npm outdated` después de los cambios. Ninguno tiene un aviso abierto.

| Paquete | Actual → disponible | Veredicto | Por qué |
|---|---|---|---|
| `next` | 16.4.6 → 16.5.2 (minor) | **Esperar** | 16.5.2 salió el 15/12. Cuando tenga una o dos semanas, o cuando aparezca un aviso que sólo arregle la 16.5, se sube. Ojo: los parches de seguridad nuevos van a salir para la 16.5, no para la 16.4 |
| `@workos-inc/authkit-nextjs` | 3.0.0 → 3.0.1 (patch) · 4.7.0 (mayor) | **Actualizar después, con un cambio de código** | Riesgoso aunque sea patch: 3.0.1 le cambia el nombre a la cookie PKCE (`wos-auth-verifier` → `wos-auth-verifier-<hash del state>`). `lib/auth/social-auth.ts` arma esa cookie **a mano** para el login con Google, con el nombre viejo. Con 3.0.1 el callback todavía la lee (tiene un respaldo al nombre viejo «hasta que la 3.0.x deje de tener soporte»), pero borra la del nombre nuevo, y la vieja queda viva diez minutos: el caso de «OAuth state mismatch» que el comentario de ese archivo describe. Subir junto con el cambio de `social-auth.ts` a `getPKCECookieNameForState` y con una prueba de login a mano, que esta tarea no puede hacer |
| `eslint-config-next` | 16.2.3 → 16.4.6 / 16.5.2 | **Actualizar después** | Ver «Lo que se revirtió» |
| `@supabase/supabase-js` | 2.103.0 → 2.120.1 (minor) | Actualizar después | Todo el acceso a datos pasa por acá y la suite lo mockea: la base no se ejercita. Con una corrida e2e contra dev |
| `stripe` | 22.5.0 → 22.6.2 (minor) · 23.3.0 (mayor) | Actualizar después | Cobra en modo live. El minor no debería cambiar la API fijada, pero no se puede probar sin claves de test locales |
| `posthog-js`, `posthog-node` | 1.396.6 → 1.464.1, 5.39.4 → 5.74.0 (minor) · 6.10.1 (mayor) | Actualizar después | Sesenta y ocho minors del lado cliente; el consentimiento de analítica tiene tests e2e propios y conviene correrlos con la subida |
| `@base-ui/react`, `lucide-react`, `tailwindcss` + `@tailwindcss/postcss`, `tailwind-merge`, `tw-animate-css`, `@types/react`, `@types/react-dom` | 1.4 → 1.9, 1.8 → 1.93, 4.2 → 4.3, 3.5 → 3.7, 1.4 → 1.5, 19.2 → 19.3 (minors) | Actualizar después, juntos | Cambian lo que se ve (componentes, íconos, CSS generado) y la suite no renderiza: hace falta una pasada visual en celular y en la PWA |
| `@playwright/test`, `@axe-core/playwright` | 1.62.1 → 1.66.0, 4.13.0 → 4.14.1 (minors) | Actualizar después | Sólo corren en el e2e del CI; subir Playwright cambia los navegadores que el CI instala |
| `react`, `react-dom` | 19.2.4 → 19.3.1 | Esperar | Fijados exactos en `package.json` a propósito; un minor de React va con su propio PR |
| `@anthropic-ai/sdk` | 0.115.0 → 1.22.0 (mayor) | Esperar | Mayor, y la tarea no puede llamar a la API para probarlo |
| `music-metadata` | 11.16.1 → 13.6.1 (mayor) | Esperar | Lee los tags en el navegador al importar audio local. Dos mayores |
| `iron-session` | 8.0.4 → 9.1.1 (mayor) | Esperar | Sella la cookie de sesión y el `state` de OAuth: va con WorkOS, no antes |
| `eslint` | 9.39.5 → 10.17.0 (mayor) | Esperar | `eslint-config-next` tiene que soportarlo primero |
| `typescript` | 5.9.3 → 7.0.2 (mayor) | Esperar | Mayor del compilador |
| `@types/node` | 20.19.43 → 26.6.12 (mayor) | Ignorar | Tiene que seguir a la versión de Node del runtime (20+), no a la última |
| `@vitest/coverage-v8` | 4.1.12 → 5.1.2 (mayor) | Esperar | Tiene que ir con `vitest` 5, que todavía no es la última que npm marca para el rango |

## Dependabot

`gh api repos/robertinoc/energycurve/dependabot/alerts` responde **HTTP 403:
«Dependabot alerts are disabled for this repository»**. No es falta de permiso
del token: las alertas están apagadas en la configuración del repo. Lo único
que Dependabot hace hoy es vigilar los SHA de las actions
(`.github/dependabot.yml`), y npm queda afuera a propósito (comentario en ese
archivo).

Prender las **alertas** (no las PRs automáticas) es un cambio de configuración
del repo y no se hizo: es de Robertino (fila 50 de `docs/pendientes-robertino.md`).
Costaría nada en minutos de Actions y no abriría PRs; avisaría por mail lo
mismo que este triage encontró dos meses tarde.

## Cómo se verificó

- `npx vitest run`: **228 archivos, 3.485 tests pasan, 6 saltados, exit 0** (con
  los documentos de este PR; dos tests más porque `security-measures-evidence`
  y el registro ahora citan este archivo). La primera corrida dio dos tests vencidos por tiempo (`reorder.test.ts` y
  `audio-worker-baseline.test.ts`, 30 s) con la máquina a carga 114; corridos
  solos pasaron 12 de 12, y la segunda corrida entera pasó completa.
- `npx tsc --noEmit -p .`: sin errores.
- `npx eslint .`: 0 errores, 1 advertencia (`react-hooks/exhaustive-deps` en
  `analysis-workbench.tsx:337`), la misma que en `main`: el plugin no cambió.
- `npm run build` con las variables placeholder del CI: pasa; 108 traces.
- `next start` local: `/`, `/es`, `/pricing`, `/tools/camelot-wheel`, `/blog`,
  `/sitemap.xml`, `/robots.txt` → 200; `/dashboard` → 307 (al login). Las seis
  tarjetas sociales probadas (`/opengraph-image`, las cuatro herramientas y un
  artículo) → **200, `image/png`, 1200×630**, y una mirada a ojo.

## Cómo se midió

- Auditoría: `npm audit --json` y `npm audit --omit=dev --json`, antes y
  después; los conteos salen de `metadata.vulnerabilities`.
- Lockfile: comparando `packages` de los dos `package-lock.json` por clave
  (entrada que cambia de `version`, que aparece o que desaparece), y la licencia
  del campo `license` de cada entrada nueva o cambiada.
- Traces: `grep -l "node_modules/<paquete>"` sobre los `.nft.json` de `.next`.
- Avisos: `gh api /advisories/<GHSA>` para leer el impacto de cada uno.

## Para F7

- **Producción: 0 vulnerabilidades conocidas** según `npm audit --omit=dev`,
  igual que en octubre, pero ahora **sólo en esta rama**.
- **Implementado, no desplegado.** Hasta que Robertino mergee y Vercel
  despliegue, producción corre el lockfile de `main`, con `next` 16.3.8 y los
  avisos de la primera tabla.
- Lo que **no** dice este documento: que no haya vulnerabilidades en el código
  propio ni en dependencias sin aviso publicado. Tampoco se probó el login de
  punta a punta (WorkOS, Google) con `next` 16.4.6: la suite e2e autenticada no
  se corrió. Eso queda en el banco de pruebas (`DEPS12`).
- Próxima revisión: cuando salga un aviso contra algo de producción, o antes de
  subir `@lhci/cli`, `next` 16.5 o WorkOS, lo que pase primero.
