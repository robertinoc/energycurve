# Presupuestos de Lighthouse CI — SEO-E29 y SEO-E32

Qué vigila `lighthouserc.json`, de dónde sale cada número, y por qué el umbral
de LCP **no** es el objetivo que pide el plan.

> **Corrección del 19/09/2026.** La versión anterior de este documento culpaba
> del LCP a `components/marketing/section-reveal.tsx`. **Ese diagnóstico era
> incorrecto.** La causa real es el banner de consentimiento. Abajo está la
> evidencia; el error original está explicado al final para que no se repita.

---

## 26/12/2026: el banner ya no marca el LCP, y qué quedaba detrás

**Resumen:** en un teléfono lento de verdad, la portada pasó de 3,1 s a 1,0 s. El
número simulado de `lighthouserc.json` bajó de 5,8 s a unos 4 s y no baja más: no
está midiendo la página. Las tres salidas de SEO5.3 dejaron de hacer falta.

### Dos instrumentos que no dicen lo mismo

- **Simulado** (el de `lighthouserc.json`): carga la página a toda velocidad y
  *calcula* cuánto habría tardado. Contra un servidor local, todo el JavaScript
  llega antes del primer paint, y el cálculo supone que el texto lo necesitaba.
  No lo necesita: viene en el HTML. En esas mismas corridas, el FCP y el LCP
  observados son iguales (138 ms los dos).
- **Aplicado** (`node scripts/measure-lcp.mjs`): frena la red a 1,6 Mbps con
  150 ms de latencia y la CPU ×4, y mira cuándo pinta. Es lo que vive alguien con
  un teléfono lento.

### Antes y después

Build de producción local, 412×823, sin responder el banner. Mediana y corridas,
en segundos.

| | `/` simulado (3) | `/es` simulado (3) | `/` aplicado | `/es` aplicado | Elemento LCP |
|---|---|---|---|---|---|
| Portada vieja (`436d8f0`) | 5,78 (4,32–5,87) | 5,63 | **3,08** (3) | **2,97** (3) | el párrafo del banner |
| Portada nueva (#383) | 4,17 (4,15–5,18) | 3,98 (3,98–5,04) | **1,08** (5) | **1,08** (5) | la bajada del hero |
| Este cambio | 4,26 (3,67–4,26) | 3,68 (3,60–3,75) | **1,02** (5) | **1,02** (5) | la bajada del hero |

El simulado se mueve entre 3,6 y 4,3 s de una corrida a la otra sin que cambie
nada: la diferencia entre las dos últimas filas es ruido. El salto grande lo hizo
el hero nuevo, porque su bajada es más grande que el párrafo del banner (45 120
contra 25 080 px²) y pinta en el primer paint. Con el aplicado, `/pricing`,
`/es/pricing` y el artículo dan entre 1,0 y 1,1 s. En computadora, con la misma
red, `/` da 1,04 s.

### Qué hizo este cambio, si el LCP local ya estaba

| | Antes | Después |
|---|---|---|
| Descarga hasta que la página termina de cargar, `/` | 441 kB | **367 kB** |
| Lo mismo, `/es` | 415 kB | **364 kB** |
| Fin de la carga, `/` (red aplicada) | 2,81 s | **2,43 s** |
| Ícono de la pestaña (no entra en las filas de arriba) | 160 kB | **4 kB** |
| Páginas públicas que salen prearmadas del CDN | ninguna | **todas** |

1. **Las páginas públicas vuelven a ser estáticas.** Los dos `not-found.tsx`
   leían una cookie, y Next los compila dentro de todas las rutas: cada visita a
   cualquier página se armaba en Virginia (`x-vercel-cache: MISS`). El idioma del
   404 ahora se resuelve en el navegador. El blog, el sitemap y `llms.txt` se
   rehacen como mucho una vez por hora, para que un artículo con fecha futura
   aparezca solo.
2. **PostHog se descarga con el «sí»**, no con la visita: 69 kB menos para quien
   no contestó o dijo que no.
3. **Space Mono ya no se adelanta.** Son etiquetas chicas; iba delante del título.
4. **El ícono de la pestaña** eran 437 px y 160 kB para pintar 16.

### Producción

Antes de este cambio, con #383 y #384 desplegados, 26/12, tres corridas del
aplicado desde Sudamérica (`gru1`): `/` **2,28 s** (1,60–2,60), `/es` **2,30 s**
(2,15–2,38), `/pricing` **2,16 s**. El HTML tardó 0,34–0,41 s en empezar a llegar;
un archivo del CDN, 0,18 s. Esa diferencia es la que ataca el punto 1.

Después, con #388 desplegado, mismo día y mismo lugar, cinco corridas
(`node scripts/measure-lcp.mjs --base https://energycurve.app`): `/` **1,97 s**,
`/es` **1,94 s**, `/pricing` **1,83 s**. El HTML empieza a llegar en 0,19–0,23 s,
con `x-vercel-cache: HIT`. La primera visita después de un deploy, sin caché,
espera entre 0,5 y 1 s. Con datos y en un teléfono de verdad falta (banco PERF26).

Los 7,1 s de la auditoría del 26/12 fueron una sola carga con la portada vieja.
No se reprodujeron.

### Qué queda igual, y qué lo vigila

- El umbral de 7 s no se tocó. El simulado permitiría bajarlo a 5,5 s, pero
  primero hay que ver qué mide el runner de CI con esta portada.
- `e2e/static-marketing.spec.ts` falla si una página pública deja de ser estática
  o si el banner vuelve a ser lo más grande que pinta. **En `/pricing` el margen es
  chico**: el título mide 26 334 px² y el banner 25 080. Un título más corto o un
  banner más largo lo dan vuelta, y el test avisa.

---

## 06/10/2026 (lote 18): medido otra vez, y las tres salidas con número

> **Superado el 26/12/2026.** Con la portada nueva el banner ya no es el elemento
> LCP, así que no hace falta elegir ninguna de las tres.

**Nada de esto elige una salida.** Elegir es de Robertino (banco SEO5.3,
`docs/pendientes-robertino.md` fila 16). Lo que faltaba era ponerle número a
cada una, y eso es esta sección.

### Hoy, las cuatro rutas

Mobile, mediana de 3 corridas, la configuración de `lighthouserc.json`. Dos
entornos, porque dan números distintos y conviene no mezclarlos:

```bash
# local: build de main (b375896)
npm run build && npx @lhci/cli collect
# producción: la misma configuración, con las URLs de energycurve.app y sin
# startServerCommand. Lectura pasiva: sin consentimiento no sale ningún evento.
npx @lhci/cli collect --config=<copia con las URLs de producción>
```

| Ruta | Local | Producción | Elemento LCP (en los dos) |
|---|---|---|---|
| `/` | **5,72 s** (5,14–5,88) | **3,48 s** (3,43–3,60) | el párrafo del banner |
| `/es` | **5,49 s** (5,05–5,64) | **3,34 s** (3,33–4,56) | el párrafo del banner |
| `/pricing` | 3,62 s (3,33–3,63) | 4,17 s (2,05–4,19) | `header > p.mt-4` |
| `/es/blog/antes-de-tocar-no-despues` | 3,61 s (3,32–3,61) | 2,81 s (2,81–4,02) | un párrafo del cuerpo |

Entre paréntesis, el rango de las tres corridas. Accesibilidad 1 en las ocho
mediciones; TBT entre 8 y 20 ms; CLS 0. Producción respondió desde `iad1`
(cabecera `x-vercel-id`, 06/10, 17:25 UTC).

**Los 4,8 s que cita `docs/pendientes-robertino.md` (02/10) no se
reproducen hoy en ninguno de los dos entornos**, y la fila no dice cómo se
midieron. La variación entre corridas de producción —`/pricing` fue de 2,05
a 4,19 s en el mismo minuto— es más grande que varias de las diferencias que se
discuten abajo: una sola corrida no alcanza para afirmar nada.

### Las tres salidas, medidas

Las dos primeras se midieron con un cambio **experimental, no commiteado**,
sobre un worktree de `main`, construido y medido con la misma configuración
sólo en `/` y `/es`. Por eso se comparan contra la columna **local** de
arriba, no contra producción.

| Salida | Cómo se midió | `/` | `/es` | Elemento LCP |
|---|---|---|---|---|
| Hoy, sin cambios | build de `main` | 5,72 s | 5,49 s | el párrafo del banner |
| **A. Recortar el texto a ~95 caracteres** | el párrafo reemplazado por un texto de relleno de 93 caracteres en cada idioma — no es una propuesta de copy, es el largo | **4,09 s** | **3,80 s** | el logo de la portada (`img`) |
| **B. Pintar el banner en el primer paint** | el banner renderizado en el servidor (se confirmó que el texto está en el HTML), sin el script inline que haría falta para no mostrárselo a quien ya respondió | **4,09 s** | **3,63 s** | el párrafo del banner, igual |
| **C. Dejarlo y el umbral en 7 s** | — | 5,72 s | 5,49 s | el párrafo del banner |

Lo que esto cambia de lo escrito más abajo:

- **Ninguna de las dos llega a 2,5 s.** Las dos bajan unos 1,6–1,9 s en el
  entorno local y se quedan en un piso de ~3,6–4,1 s.
- **La hipótesis de la vía B estaba equivocada en el número.** Este documento
  decía que con el banner en el primer paint el LCP sería «~1,2 s». Medido, el
  banner está en el HTML, es el elemento LCP y da 4,09 s: Lighthouse no lo
  registra en el primer paint. Por qué, **sin confirmar**: lo más probable es la
  fuente web, porque el texto se registra cuando pinta con la tipografía final y
  no con la de respaldo. No se midió.
- **Con A, el que gana es el logo**, a 4,09 s. El «techo sin banner» de 1,1 s
  de la sección de abajo salió de `PerformanceObserver` en un navegador real, no
  de Lighthouse simulado: los dos instrumentos no son intercambiables, y el
  presupuesto lo mide el segundo.
- **En producción, ninguna está medida.** Hace falta un deploy de cada una.
  No se estimó cuánto daría allá: con la variación de arriba, un número
  estimado sería una impresión con decimales.
- B tiene el costo que ya estaba escrito: un script bloqueante en el `<head>` y
  los bytes del banner para todo el mundo. A tiene el suyo: un texto un 30 %
  más corto que el que aprobaste.

Lo prohibido sigue prohibido, y no se probó: partir el párrafo, bajarle la
opacidad, sacarlo del viewport o retrasarlo con `requestIdleCallback`.

---

## Lo medido (19/09/2026)

Build de producción local (`npx next start`), Lighthouse mobile con throttling
simulado (4G lento, CPU ×4), **mediana de 3 corridas** por ruta
(`npx @lhci/cli collect`, la configuración de `lighthouserc.json`).

Las dos columnas son antes y después de acortar el párrafo del banner
(SEO-E32, 19/09/2026). Las dos se midieron hoy con el mismo comando sobre el
mismo build; ninguna viene del historial.

| Ruta | LCP antes | LCP después | Elemento LCP después |
|---|---|---|---|
| `/` | 5,57 s | 5,64 s | el párrafo del banner, **todavía** |
| `/es` | 5,49 s | 5,56 s | el párrafo del banner, **todavía** |
| `/pricing` | 5,12 s | **3,62 s** | `header > p.mt-4` — contenido de la página |
| `/es/blog/antes-de-tocar-no-despues` | 3,46 s | 3,48 s | un párrafo del cuerpo (no cambió) |

Una sola ruta mejoró. `/` y `/es` se movieron ±0,07 s, que es ruido entre
corridas y no un cambio.

CLS quedó en 0,000 en las cuatro rutas antes y después. TBT varía bastante
entre corridas (9–48 ms hoy); sigue muy por debajo de su umbral, y el rango
está acá para que nadie lea un movimiento de 40 ms como una regresión.
Performance: `/` y `/es` 0,79; `/pricing` subió 0,81 → 0,90; el artículo 0,91.

---

## El LCP: qué elemento es, con evidencia

**En `/` y `/es` el elemento LCP sigue siendo el párrafo del banner de
consentimiento**, incluso después de acortarlo. En `/pricing` dejó de serlo, y
por eso esa ruta bajó 1,5 s.

El dato sale del campo del propio reporte, no de una inferencia:

```
/          selector: div.fixed > div.mx-auto > div.flex-1 > p.mt-1
           texto:    "We use PostHog to see which parts of the app get used. It ne…"
/pricing   selector: main.relative > div.relative > header.max-w-3xl > p.mt-4
           texto:    "EnergyCurve is free to use, and the free tier stays free. PR…"
```

### El techo: qué elemento gana cuando el banner no está

Con `PerformanceObserver` y throttling real (4G lento, CPU ×4, 412×823),
sembrando `localStorage` con `ec.analytics-consent.v1 = "granted"` para que el
banner no monte:

| Ruta | LCP sin banner | Elemento que gana | Su tamaño |
|---|---|---|---|
| `/` | **1168 ms** | una `<img>` | **17 856 px²** |
| `/es` | **1112 ms** | una `<img>` | **17 856 px²** |
| `/pricing` | 984 ms | `header > p.mt-4` | 38 372 px² |
| `/es/blog/antes-de-tocar…` | 956 ms | un párrafo del cuerpo | 43 344 px² |

Eso explica por qué el mismo párrafo, con el mismo tamaño, gana en unas rutas y
no en otras: **el rival más chico es el de `/` y `/es`, y mide 17 856 px².** Ése
es el techo real, y es el número que hay que bajar.

### Qué mide el párrafo, exactamente

Medido con `getBoundingClientRect` sobre el banner real en 412×823:

| | ancho | line-height | líneas | caracteres | tamaño que reporta el LCP |
|---|---|---|---|---|---|
| antes (en) | 380 px | 24 px | 5 | 250 | 43 206 px² |
| antes (es) | 380 px | 24 px | 4 | 238 | 33 480 px² |
| **después (en)** | 380 px | 24 px | **3** | **134** | **25 080 px²** |
| **después (es)** | 380 px | 24 px | **3** | **131** | **24 486 px²** |

(El tamaño que reporta el LCP para texto es la suma del ancho de cada línea por
el `line-height`, no la caja entera: la última línea va a media asta. Por eso
25 080 y no los 27 360 px² de la caja de 380×72.)

---

## Qué se hizo en SEO-E32, en dos lotes

### Lote 4 — `SectionReveal` en modo `eager`

Se cambió `SectionReveal` para que acepte `eager` y se aplicó al hero: la
primera pantalla se renderiza visible desde el servidor en vez de revelarse con
un `IntersectionObserver`.

**Eso no movió el LCP, y no podía moverlo**: el elemento medido es el banner.

**Se hizo igual, y se deja, porque arregla un problema real que no es esta
métrica.** Antes, todo el contenido de la primera pantalla vivía dentro de un
`opacity: 0` hasta que React atachaba. Con JavaScript deshabilitado — o en la
ventana de varios segundos antes de hidratar en un teléfono lento — la página
llegaba completa y se veía vacía. Verificado con una captura a JS apagado.

### Lote 5 — el párrafo del banner, acortado

Texto aprobado por Robertino el 19/09/2026, en `lib/content/site-copy.ts`
(`consent.body`). Pasó de 250 a 134 caracteres en inglés y de 238 a 131 en
español, conservando las tres promesas — pantalla, IP, música — y que decir que
no no rompe nada. El link a la política de cookies no se tocó.

**Resultado: el párrafo bajó de 43 206 a 25 080 px², pero el objetivo no se
cumplió.** Sigue ganando el LCP en `/` y `/es`. Ganó `/pricing`, donde el rival
es más grande: −1,5 s.

Lo que **no** se hizo, y no hay que hacer: mover el banner fuera del viewport,
pintarlo con `opacity` baja, o retrasarlo con `requestIdleCallback` para que
Lighthouse no lo cuente. Todo eso mejora el número sin mejorar nada de lo que el
número mide.

El banner sigue sin renderizarse en el servidor, y eso es correcto:
`components/privacy/consent-banner.tsx` lo explica en el archivo — la respuesta
vive en `localStorage`, así que un render de servidor se lo mostraría a quien ya
respondió. Ese bug ya se arregló una vez.

---

## Los presupuestos, y por qué

| Métrica | Umbral | Nivel | Margen contra lo medido |
|---|---|---|---|
| CLS | ≤ 0,1 | error | grande: el peor es 0,013 |
| TBT | ≤ 350 ms (era 200 hasta el 01/10) | error | el runner de CI mide medianas de 201–269 ms; local, 9–100 ms |
| Accesibilidad | = 100 | error | exacto: hoy es 100 |
| SEO | = 100 | error | exacto: hoy es 100 |
| LCP | ≤ 7000 ms | **error** | ~24% sobre el peor medido (5,64 s) |
| LCP | ≤ 2500 ms | *objetivo del plan, no asertado* | **no se cumple** |
| Performance | ≥ 90 | warn | hoy 0,79–0,91 |

**El umbral de LCP sigue en 7000 ms y no se bajó en el lote 5 tampoco**, porque
el objetivo no se cumple: dos de las cuatro rutas siguen en 5,6 s. Un techo que
falla desde el primer commit deja `main` en rojo y termina desactivado; eso es
lo que el lote 3 evitó a propósito y sigue valiendo.

Bajarlo a 2500 era condicional a que las cuatro rutas cumplieran. Cumplieron
dos. Un techo que no se cumple es peor que uno alto y honesto.

---

## El umbral de TBT se subió una vez, y acá está el número

El 200 ms salió de corridas locales, donde el peor valor fue 100 ms. En el
runner de GitHub la misma página mide el doble: entre el 30/09 y el 01/10 el
paso «Lighthouse budgets» se puso rojo en tres PRs seguidos — #268 (sólo
documentación, cero código), #270 (un bump de Dependabot) y una rama de
herramientas — siempre por TBT y nunca por otra métrica. Las medianas de tres
corridas que el runner devolvió: `/` 201, 214 y 269 ms; `/es` 204 y 208 ms.
La primera corrida de cada tanda es en frío y llega a 500–1100 ms; por eso la
aserción agrega por mediana y no por máximo.

El umbral pasa a **350 ms**, una sola vez, con estos números al lado. Cubre
todas las medianas vistas con ~30 % de margen y sigue agarrando una regresión
real: un PR de código que lleve la mediana arriba de 350 es un hallazgo, no
ruido. Si vuelve a fallar sin que el PR toque la página, la respuesta no es
subirlo otra vez — es medir qué cambió en el runner. Un gate que se afloja dos
veces ya no es un gate.

---

## Qué falta para llegar a 2,5 s

El lote 5 acortó el párrafo y no alcanzó. Esto es por qué, con la aritmética a
la vista, para que la próxima decisión se tome sabiendo cuánto cuesta.

### El párrafo tendría que entrar en menos de dos líneas

El tamaño que el LCP le asigna a un bloque de texto es **la suma del ancho de
cada línea por el `line-height`**. Con las medidas reales del banner — líneas de
380 px, `line-height` 24 px:

| | ancho total de texto | tamaño LCP |
|---|---|---|
| 1 línea llena | 380 px | 9 120 px² |
| 2 líneas llenas | 760 px | **18 240 px²** |
| 3 líneas (hoy) | ~1 045 px | 25 080 px² |
| el techo a batir | **744 px** | **17 856 px²** |

**Dos líneas llenas ya se pasan.** El techo de 17 856 px² cae *por debajo* de lo
que ocupan dos líneas completas, así que el párrafo tiene que entrar en unos
744 px de texto: a los 7,8 px por carácter medidos, **unos 95 caracteres**.

El texto aprobado tiene 131 en español y 134 en inglés. Faltan ~36 caracteres,
un 27% más corto que lo que ya se acortó.

Ojo con una salida falsa: **achicar la caja no sirve.** El tamaño depende del
ancho total del texto, no del ancho del contenedor — una caja más angosta da más
líneas, no menos píxeles. Los únicos dos parámetros que mueven el número son la
cantidad de caracteres y el `line-height`.

### La otra vía, que no toca el texto

El párrafo pesa 25 080 px² **y aparece tarde**: el banner sólo puede montar
después de hidratar, o sea a los ~2,8 s en la escala de `PerformanceObserver`.
De los dos problemas, el que domina el LCP es el segundo — bajar el tamaño sin
bajar el momento deja el número donde está, que es exactamente lo que pasó en
`/` y `/es`.

Si el banner se pintara en el primer paint en vez de después de hidratar, sería
el elemento LCP **a ~1,2 s**, y el objetivo se cumpliría sin borrar una sola
palabra. El patrón conocido es el mismo del "no-flash" de tema oscuro: un script
inline chico en el `<head>` que lee `localStorage` antes del primer paint y
marca el `<html>`, más una regla CSS que esconde el banner para quien ya
respondió. Así el banner puede renderizarse en el servidor sin volver a
mostrárselo a quien ya contestó, que es el bug que el comentario de
`consent-banner.tsx` documenta.

**Es una hipótesis, no una promesa: habría que medirla.** Y tiene su costo — un
script bloqueante, chico pero bloqueante, y bytes de banner para todo el mundo.
No se hizo en este lote porque no estaba pedido.

### Lo tentador que no hay que hacer

Partir el párrafo en dos `<p>`. El LCP mide por elemento, así que dos mitades de
12 500 px² pasarían el techo y el número bajaría solo. **El visitante vería
exactamente lo mismo.** Es la definición de mejorar la métrica sin mejorar nada
de lo que la métrica mide, igual que esconderlo con `opacity` o retrasarlo con
`requestIdleCallback`.

---

## El error que hay que no repetir

La versión anterior de este documento decía que el LCP lo causaba
`SectionReveal`, a partir de dos observaciones correctas — FCP 1,2 s, TTI 5,6 s,
y el hero efectivamente oculto hasta hidratar — y una inferencia que nadie
comprobó: que el elemento medido era el hero.

La comprobación costaba un campo del reporte,
`largest-contentful-paint-element`, y decía otra cosa. La prueba más barata de
todas estaba a mano y tampoco se hizo: **`/pricing` no usa `SectionReveal` en
absoluto y tenía exactamente el mismo LCP**. Eso solo descartaba la hipótesis.

---

## Cómo correrlo a mano

```bash
npm run build && npx @lhci/cli autorun
```

Para ver **qué elemento** es el LCP, que es la pregunta que importa antes de
tocar nada:

```bash
npx lighthouse http://127.0.0.1:3011/ --output=json --output-path=/tmp/lh.json --quiet
node -e "const a=require('/tmp/lh.json').audits['largest-contentful-paint-element'];console.dir(a.details.items,{depth:9})"
```

Y para ver **cuánto mide** ese elemento, que es lo que decide si gana o no, hace
falta `PerformanceObserver` — el reporte de Lighthouse nombra el elemento pero
no imprime su tamaño:

```js
new PerformanceObserver((l) => {
  const e = l.getEntries().at(-1)
  console.log(e.size, e.element)
}).observe({ type: "largest-contentful-paint", buffered: true })
```

Para medir el techo — qué elemento ganaría si el banner no estuviera — sembrá
`localStorage.setItem("ec.analytics-consent.v1", "granted")` antes de navegar.
Es el string pelado, no un JSON: `lib/privacy/consent.ts` guarda el estado tal
cual.
