# Revisión SEO mensual — diciembre de 2026 (SEO-E27)

**Fecha:** 16/12/2026. Es la primera que se escribe: no hay informes de
meses anteriores, así que el formato es el que pide
`docs/seo/runbook-revision-mensual.md` (la nota de 11 líneas) más el detalle
de cada paso con su comando. Rama `claude/seo-revision-diciembre`, base
`654b952` (`main`).

**Está hecha la mitad de la máquina, no la revisión entera.** Todo lo de abajo
se midió leyendo páginas públicas de `https://energycurve.app` por HTTP, sin
credenciales. Search Console y los cinco motores de IA necesitan las cuentas de
Robertino: están al final, con el paso exacto y el tiempo, y en la nota figuran
como «sin dato».

## La nota de Asana

```
Revisión SEO 16/12/2026 — sitemap 116 URLs
GSC sitemap: sin dato (necesita la cuenta), 116 en el curl
Indexadas sin dato · no indexadas sin dato (rastreada sin dato · detectada sin dato · otras sin dato)
Rastreadas sin indexar: sin dato (necesita la cuenta)
28 días: sin dato (necesita la cuenta)
Clics sin marca: sin dato (meta 150/mes al 15/12: la fecha pasó sin medir)
CWV mobile: sin dato · cwv-log: sin filas (el job falla 10 lunes seguidos por falta de PAGESPEED_API_KEY)
Mejoras no válidas: sin dato en GSC · JSON-LD propio: 108 bloques en 108 páginas, 0 sin parsear; 2 defectos arreglados en este PR
IA: ChatGPT sin dato · Perplexity sin dato · Google sin dato · Claude sin dato · Gemini sin dato
Comparaciones vencidas: 0 de 6 (leídas el 07/12; vencen el 11/01/2027)
Malas señales: ninguna de las medibles sin cuenta
```

## Lo que se midió

### 1. `verify-seo-phases` — 27 de 27 en verde

```
node scripts/verify-seo-phases.mjs https://energycurve.app
```

**27 verdes, 0 rojos** (exit 0). Las doce comparaciones responden 200, con
`WebPage` + `BreadcrumbList` + `FAQPage` que parsean y están en el sitemap; los
pies de `/` y `/es` enlazan las seis; `/llms.txt` responde texto plano, 17.522
caracteres, con las seis comparaciones, la sección de artículos en inglés, el
precio y StageLink LLC; `Organization` lleva `alternateName` y `/` lleva
`WebSite`; las seis páginas de E28 tienen su CTA a la herramienta.

Un verde no cierra ninguna fase. Lo que el script lista como abierto fuera del
código sigue igual que en noviembre: E22 (cinco perfiles; `sameAs` tiene uno,
Instagram), E25 (menciones), E26 (stagelink.art), E27 (esta revisión, su mitad
con cuentas), E28 (key events en PostHog), E31 (`PAGESPEED_API_KEY`).

### 2. Comparaciones vencidas — 0 de 6

```
CHECK_REVIEW_AGE=1 npx vitest run tests/comparison-review-age.test.ts   # 12 pasan
npx vitest run tests/comparison-review-age.test.ts                      # 6 pasan, 6 skipped: sin la variable no mira la edad
```

Las seis tienen `verifiedAt: 2026-12-07` (la relectura completa de
`docs/seo/competitor-facts-2026-12-07.md`), y el `lastReviewed` del JSON-LD en
producción dice lo mismo (mirado en `/compare/mixed-in-key`,
`/es/comparar/lexicon` y `/compare/best-dj-software`). Tienen nueve días; el
umbral es 35. **No se releyó ninguna fuente de terceros**: no hacía falta.

**Para enero:** el primer lunes es el 04/01/2027 y las seis tendrán 28 días,
en verde. Vencen todas juntas el **11/01/2027**. Conviene releerlas en esa
misma semana, no en la revisión de febrero.

### 3. Sitemap — 116 URLs, ninguna mentira

```
curl -s https://energycurve.app/sitemap.xml | grep -c '<loc>'   # 116
```

Cada una de las 116 URLs se pidió sin seguir redirecciones:

| Chequeo | Resultado |
|---|---|
| Responde 200 | 116 de 116 |
| `noindex` (meta o `X-Robots-Tag`) | 0 |
| Canónica igual a la URL del sitemap | 116 de 116 (`/` declara `https://energycurve.app`, sin barra: es la misma URL) |
| `lastmod` en el futuro | 0. Ninguno es el día del build: el más reciente es el 08/12 (la guía) |
| `hreflang` con destino fuera del sitemap | 0 |
| `hreflang` no recíproco | 0 (115 `en`, 109 `es`, 116 `x-default`; los huecos son los artículos sin gemelo) |
| `www` y `http` | `https://www.energycurve.app/`, `http://energycurve.app/` y `https://www.energycurve.app/pricing` dan 308 a la versión canónica |
| `robots.txt` | Permite todo menos `/api/`, `/dashboard`, `/backstage` y las pantallas de cuenta; declara el sitemap |
| `/llms.txt` | 73 rutas, todas en el sitemap. No lista las páginas en español salvo los artículos: es deliberado (lo dice su sección «In Spanish») |

### 4. Enlaces internos — 0 huérfanas

```
node scripts/inbound-links.mjs https://energycurve.app links.json
```

Contra producción, no contra un build local. Sin contar la propia página:

| | Producción, 16/12 |
|---|---|
| Páginas rastreadas | 116 |
| Con 0 enlaces entrantes | **0** |
| Con 1 o 2 | 1: `/es/glosario/b2b` (1, el índice). Justificada desde el lote 19, ver `docs/seo/enlazado-interno-2026-10.md` |
| Con 3 a 5 / 6 a 10 / 11 a 20 / >20 | 31 / 32 / 11 / 41 |
| Mediana | 9 |
| Las más enlazadas | `/` 60 · `/privacy`, `/terms`, `/cookie-policy` 59 · `/energy-tags`, `/pricing` 56 · `/tools/energy-curve`, `/tools` 55 |
| Destinos internos fuera del sitemap | `/login`, `/signup` (fuera a propósito) y `/camelot-wheel.svg`. Los tres dan 200 |

`/tools` y `/pricing` están arriba, que es lo que el runbook pide mirar en la
pantalla 8 de Search Console. La guía pilar en inglés tiene 3 enlaces
entrantes en producción contra 8 de la española; el PR de la tarea 9 de este
lote la lleva a 14.

### 5. Datos estructurados — dos defectos, arreglados

Los 108 bloques `application/ld+json` de las 116 páginas parsean (las 8 sin
bloque son las legales: decisión del lote 19). Los tipos por clase de página
coinciden con la tabla de `docs/seo/datos-estructurados-2026-10.md`. Los
`Offer` de `/`, `/es`, `/pricing` y `/es/pricing` dicen 0 / 9.99 / 19.99 USD,
`InStock`. Los 106 `BreadcrumbList` tienen posiciones correlativas, y sus 107
URLs de ítems responden 200.

Lo que no estaba bien:

| Defecto | Qué pasaba | Arreglo, en este PR |
|---|---|---|
| **`/es/pricing` declaraba su rastro en inglés** | `buildPricingStructuredData` escribía `${SITE_URL}/pricing` sin mirar el idioma: el `BreadcrumbList` de `/es/pricing` empezaba en `/` y terminaba en `/pricing`, y el `Product` decía `url: /pricing`. Es la única página en español cuyo rastro llevaba al inglés; todas las demás usan `localizedPath` | Las tres URLs pasan por `localizedPath`. `/pricing` no cambia. Test nuevo en `tests/pricing-copy.test.ts`, en rojo sin el arreglo |
| **La guía no mandaba `datePublished`** | El `TechArticle` de `/guide/energy-curve-in-a-dj-set` y su gemela sólo tenía `dateModified`. Las tres páginas de referencia mandan las dos fechas desde el lote 21, con la razón escrita: la guía de Google para `Article` pide ambas | `Guide.publishedAt`, `2026-09-26` (el commit `866ad63` que publicó la guía), al `datePublished`. Test nuevo en `tests/content-seo.test.ts`, en rojo sin el arreglo |

Y uno de texto, del mismo barrido:

| Defecto | Arreglo |
|---|---|
| `/llms.txt` decía de los artículos «some have a twin in the other language …, most do not». Hay 24 y 16 están en pares (8 pares declarados con `translationOf`) | «most have a twin …, some do not». Test nuevo en `tests/reference-seo.test.ts` que cuenta los pares con el mismo mapa de hreflang que emiten las páginas, así una tanda de artículos sin gemelo lo pone en rojo |

Ninguno cambia copy visible de una página, así que no se movió ninguna fecha
de `PAGE_LAST_MODIFIED` ni el `updatedAt` de la guía.

## Lo que necesita una decisión (propuesto, no aplicado)

**Dieciocho descripciones fuera de 140–155 caracteres**, medidas sobre el HTML
servido con las entidades decodificadas. El test de largo cubre artículos,
guías, glosario y comparaciones; estas páginas quedaron afuera desde antes
(el lote 19 ya anotó cuatro):

| Página | EN | ES | Por qué no se tocó |
|---|---|---|---|
| `/` | 188 | (146, bien) | Es la descripción de la portada: es copy de producto |
| `/pricing` | 134 | (bien) | Está cerca de precios; `PLAN_PRICING` y su copy no se tocan sin Robertino |
| `/tools/traktor-rekordbox-converter` | 163 | 164 | Copy |
| `/blog` | 123 | 130 | Copy |
| `/install` | 89 | 102 | Copy |
| `/import-formats` | 177 | 181 | Copy |
| `/privacy`, `/terms`, `/cookie-policy`, `/subprocessors` | 62, 46, 49, 94 | 63, 47, 61, 81 | Son metadatos de textos legales publicados |

La propuesta: reescribir las de `/tools/traktor-rekordbox-converter`, `/blog`,
`/install` e `/import-formats` dentro de la banda y sumarlas al test de largo;
dejar las legales cortas (nadie busca la política de privacidad por su
descripción) y decidir aparte la de `/` y la de `/pricing`. Es una tarea de
~30 min de redacción más la revisión.

## Lo que necesita las cuentas de Robertino

En el orden del runbook. Antes de abrir nada, el denominador ya está: **116
URLs**. Para la corrida de IA, **no abras `energycurve.app` ese día desde el
navegador que vas a usar** (regla 5 del tracker): por eso conviene hacerla
antes que Search Console, o desde otro navegador.

### Search Console — unos 25 minutos

Propiedad `energycurve.app`, período **últimos 28 días comparado con los 28
anteriores**. Cada paso, una línea de la nota de arriba.

| # | Dónde | Qué anotar | Tiempo |
|---|---|---|---|
| 1 | Indexación → **Sitemaps** | Estado y «URLs descubiertas». Mala señal: distinto de «Correcto» o distinto de 116 | 1 min |
| 2 | Indexación → **Páginas** | Indexadas · No indexadas, y las no indexadas por motivo. Cada URL en «Rastreada: actualmente sin indexar», con su ruta | 7 min |
| 3 | Rendimiento → **Resultados de búsqueda** | Clics · Impresiones · CTR · Posición media, con el período anterior | 2 min |
| 4 | Rendimiento, filtro **Consulta** → «No contiene» `energycurve` | Clics sin marca. Es el KPI con meta 150/mes al 15/12: la fecha ya pasó | 2 min |
| 5 | Rendimiento, pestaña **Páginas** | Las 5 primeras, con sus impresiones | 2 min |
| 6 | Experiencia → **Métricas web principales**, mobile | Buenas · Necesitan mejora · Deficientes. «Sin datos suficientes» es esperable | 2 min |
| 7 | **Mejoras** (cada informe que aparezca) | Válidos · no válidos, por informe. Los dos defectos de este PR no eran «no válidos» para Google (URL en otro idioma, fecha recomendada que faltaba), así que no deberían aparecer; si algo aparece, es otro | 4 min |
| 8 | Enlaces → **Enlaces internos** | Las 5 más enlazadas. Las nuestras, arriba en §4 | 2 min |

Total ~25 min, más 5 si hay que mirar alguna URL con «Inspeccionar URL».

### Los cinco motores de IA — unos 55 minutos

Procedimiento completo en `docs/seo/ai-visibility-tracker.md`: diez consignas
(E1–E5 en inglés, S1–S5 en español) pegadas **tal cual**, una conversación
nueva por consigna, sin repreguntar, captura de cada respuesta en una carpeta
con la fecha, y todo el mismo día. La primera corrida es la línea de base: se
copia la planilla vacía debajo, con «16/12/2026» (o el día que se corra) en el
título.

| Motor | Antes de la primera consigna | Por consigna | Tiempo |
|---|---|---|---|
| **ChatGPT** | Anotar el modelo del selector. Abrir un **chat temporal** (o memoria apagada en Ajustes → Personalización). Anotar si la búsqueda web está en automático y la región | Chat nuevo, pegar, anotar las 6 columnas, captura | ~12 min |
| **Perplexity** | Anotar el modo (Search / Pro) y el modelo si lo muestra; sesión iniciada o no | Hilo nuevo, pegar, las fuentes que cita son la columna «Fuentes» | ~10 min |
| **Google** (AI Overviews / AI Mode) | **Ventana privada**, sin sesión. Anotar `hl`/`gl` de la URL y la región | Buscar la consigna; si no hay AI Overview, la fila dice `no` y `sin AI Overview` en Nota | ~10 min |
| **Claude** | claude.ai con sesión, **fuera de cualquier proyecto** y sin instrucciones personalizadas. Anotar el modelo y si la búsqueda web está prendida | Conversación nueva por consigna | ~12 min |
| **Gemini** | Anotar el modelo; **Actividad en apps de Gemini apagada** (myactivity.google.com) | Chat nuevo por consigna | ~10 min |

Total ~55 min para los cincuenta casilleros. Después, la tabla «Resumen de la
corrida» del tracker y la línea «IA:» de la nota.

### Fuera del runbook, pero de esta revisión

- **`PAGESPEED_API_KEY`** (fila 23 de `docs/pendientes-robertino.md`, 10 min):
  el job «Core Web Vitals log» falló los **diez lunes** del 12/10 al 15/12,
  siempre con «Falta PAGESPEED_API_KEY» (`gh run list --workflow cwv-log.yml`).
  Sin la key, la línea «CWV» de esta nota no tiene número de laboratorio, y
  `docs/seo/cwv-log.md` sigue sin filas.

## Qué no se verificó

- Nada de Search Console ni de los motores de IA (ver arriba).
- Que producción sea exactamente `654b952`: se midió lo que el dominio servía
  el 16/12 a la noche (hora de Madrid). Los dos defectos de datos estructurados
  están en el código de `main`, así que se arreglan en el código, no en el
  deploy.
- Cómo lee Google los tres arreglos: se ve en «Mejoras» y en «Inspeccionar
  URL» semanas después del deploy.
- `e2e/sitemap-links.spec.ts` no se corrió: el barrido de §3 hace lo mismo
  contra producción.
- Core Web Vitals: ni laboratorio ni campo (falta la key, y la API sin key no
  se usó).
