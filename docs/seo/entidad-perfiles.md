# La entidad, lista para pegar — SEO-E22

**06/10/2026, lote 18. Actualizado el 16/12/2026** (lote del 16/12, tarea 12)
contra el producto y los precios de ese día, con las capturas a tomar y los
pasos de cada alta. Lo que hace lento dar de alta seis perfiles no es abrirlos:
es redactar seis veces lo mismo con límites distintos. Esto es eso redactado.
**Abrir las cuentas, completar los formularios y elegir los handles es de
Robertino.** Ni este documento ni sus dos versiones abrieron una cuenta ni
completaron un formulario.

Tres reglas que no se aflojan, y por qué:

- **La misma frase en todos lados.** El punto de SEO-E22 es que un motor
  resuelva «EnergyCurve» a una sola cosa. Cada descripción de abajo sale de la
  frase canónica del sitio, la del pie, que es también la `description` del
  `Organization` en `lib/seo.ts`. Donde hay que acortar, se recorta esa frase;
  donde sobra lugar, se le suma la frase siguiente que ya está publicada en el
  hero. La única frase nueva es la de los planes (abajo), que repite los
  números de `/pricing` y nada más.
- **Desambiguar sin sonar a defensa.** `energycurve.com` es una empresa
  agrícola de Missouri (`docs/brand-name-collision.md`). Ningún perfil la
  nombra: alcanza con que el nuestro diga «DJ» temprano y se escriba en una
  palabra, como manda la decisión 3 de ese documento.
- **Nada que no podamos sostener.** Ni usuarios, ni precisión, ni premios, ni
  testimonios. Nada marcado «Pronto» en `/pricing` aparece como incluido. La
  palabra «AI» no va en ningún nombre, eslogan, bio ni descripción: si va en
  el posicionamiento es una decisión de Robertino, pendiente (fila 20 de
  `docs/pendientes-robertino.md`). Sólo aparece, opcional y marcada, como el
  nombre de una función de plan en el comentario de Product Hunt, porque así
  figura en `/pricing`.

**El nombre es «EnergyCurve», no «EnergyCurve — DJ set copilot».** El plan
(SEO-E22) proponía el segundo, pero «copilot» no aparece en ninguna página del
sitio. Un perfil que se llama distinto que el `Organization` es justo la
inconsistencia que E22 quiere evitar. El «DJ» va en el eslogan y en la
descripción, y como `alternateName` en el schema.

---

## Lo canónico, una vez

| Campo | Valor | De dónde sale |
|---|---|---|
| Nombre | **EnergyCurve**: una palabra, siempre | `lib/seo.ts`, `buildOrganization().name` |
| Nombre alternativo | **EnergyCurve DJ** | `lib/seo.ts`, `alternateName` |
| URL canónica | **https://energycurve.app** | `SITE_URL`; la decisión 2 de `docs/brand-name-collision.md` |
| Frase canónica (en) | EnergyCurve helps DJs understand set energy, transitions, and performance flow. (**79 caracteres**) | `lib/content/site-copy.ts`, `footer.description` |
| Frase canónica (es) | EnergyCurve ayuda a DJs a entender la energía del set, las transiciones y el flujo de la performance. (**101 caracteres**) | ídem |
| Frase siguiente (en) | Import from Rekordbox, Traktor, or your own audio files. EnergyCurve scores the set out of 10, draws the energy curve it actually traces, and names the exact move that fixes it — then exports the new order back to your DJ software. (**231 caracteres**) | `hero.subtitle` |
| Frase de los planes (en) | Free tier with no time limit, including native export to Rekordbox, Traktor and M3U8. PRO is US$9.99/month or US$99/year; PRO+ is US$19.99/month or US$199/year. Operated by StageLink LLC. (**187 caracteres**) | Los números de `PLAN_PRICING` (`lib/product/plans.ts`), que son los de `/pricing`. «No time limit», de `pricing.questionsBody`. El export gratis, de `native_export` |
| Operador | **StageLink LLC** | `OPERATING_COMPANY` en `lib/seo.ts` |
| Mail | hello@energycurve.app | `Organization.email` |

Los largos se contaron con un script el 16/12, no a ojo: caracteres Unicode,
así que «—» cuenta uno.

### El producto, el 16/12: qué se puede listar

Verificado contra `lib/product/capabilities.ts` (`status`), `PLAN_PRICING` y
`PLAN_LIMITS` (`lib/product/plans.ts`), y la matriz de
`lib/content/site-copy.ts` (`pricing.rows` y `pricing.plans`), en `origin/main`
`654b952`. `tests/capabilities.test.ts` garantiza que la matriz y el registro
coinciden. Este documento no tiene test: si cambia un precio o una función,
hay que tocar esta sección y los perfiles ya publicados (ver «Si cambia un
precio o una función», al final).

| Plan | Precio | Lo que se puede listar (todo `shipped`) |
|---|---|---|
| FREE | US$0, sin límite de tiempo y sin tarjeta | 3 playlists activas; import de Rekordbox (XML y TXT), Traktor (NML), M3U8, CSV, archivos de audio y lista pegada; análisis completo (score del set de 1 a 10, curva de energía, marcadores); arreglos aplicados ilimitados; reordenamiento heurístico; export nativo (XML de Rekordbox, NML de Traktor, M3U8), más CSV y TXT; 2 géneros o contextos propios; búsqueda y organización |
| PRO | **US$9,99/mes o US$99/año** | Lo de FREE sin límite de playlists ni de géneros; BPM leído del audio, en el navegador; historial de versiones; planificación por horario de slot; curvas objetivo con nombre; planificado vs. tocado; set sheet imprimible en PDF; partir una lista larga en sets de alrededor de una hora |
| PRO+ | **US$19,99/mes o US$199/año** | Lo de PRO, más: plantillas de curva propias; modo residencia; compartir un set con otro DJ, que lo ve y sugiere cambios sin necesitar plan; comparar dos sets; Gig Mode (vista offline para la cabina); librería global de temas; completar BPM y tonalidad por nombre del tema; transiciones sugeridas tema a tema; soporte prioritario |

Ordenamiento con IA: 1 por mes en FREE, 3 en PRO, ilimitado en PRO+
(`PLAN_LIMITS.aiOrderingsPerMonth`). Ver la regla de la palabra «AI», arriba.

**No se lista como incluido**, en ningún plan:

| Qué | Por qué |
|---|---|
| Tonalidad leída del audio | `key_detection: "planned"`, «Pronto» en `/pricing` |
| Energy Model v3 | `energy_model_v3: "planned"`, «Pronto» |
| Sets B2B/B3B armados entre varios DJs a la vez | El bullet de PRO+ lleva `soon: true`. Lo que existe es compartir y sugerir, con un solo editor por vez |
| Cue points sugeridos | Se sacaron de `/pricing` el 01/11/2026 |
| Serato | El FAQ lo pone en el roadmap |

**El audio no se sube:** los tags se leen en el navegador y sólo viaja el
texto (FAQ «Do I have to upload my music?»). Es verdad hoy y se puede decir.

### Los logos

Medidos con `file` y con `sharp` (transparencia en la esquina) el 16/12, en
`public/brand-kit/`:

| Archivo | Medidas | Fondo | Para |
|---|---|---|---|
| `app-icon.png` | 437 × 437 | transparente | avatar cuadrado en todos lados. AlternativeTo pide 280 × 280 o más, con fondo transparente |
| `app-icon-standalone.png` | 437 × 437 | blanco | donde el fondo transparente se vea mal (un avatar que se recorta en círculo sobre fondo oscuro) |
| `logo-horizontal.png` | 875 × 187 | oscuro | donde se pida un logo apaisado; es el `logo` del `Organization` |
| `logo-horizontal-trans.png` | 875 × 187 | transparente | apaisado sobre fondo claro |
| `logo-icon-lockup.png` | 437 × 437 | oscuro | alternativa cuadrada con el nombre, si el avatar se ve muy chico sin texto |

---

## Las capturas

Una sola tanda sirve para todos los directorios. Product Hunt es el que más
pide (1270 × 760, al menos una), así que se toman a ese tamaño. Los demás
aceptan esas mismas imágenes o no piden ninguna.

**Reglas para las seis:**

- Desde producción (`https://energycurve.app`), en inglés, con el banner de
  cookies ya contestado para que no tape nada.
- **Ningún dato personal ni ninguna música real.** Ni el mail de la cuenta, ni
  el avatar, ni el nombre de un tema o de un artista que existan. El set es el
  de ejemplo del sitio, con nombres inventados (`lib/tools/example-set.ts`).
- Ventana de **1270 × 760 de contenido**. En Chrome: DevTools → barra de
  dispositivos → «Responsive» con 1270 × 760 y zoom al 100 %, y después
  «Capture screenshot» desde el menú de tres puntos de esa barra.
- Sin retocar números ni curvas. Lo que muestra la captura es lo que el
  producto dio.

| # | Pantalla | Estado | Cuenta | Se usa en |
|---|---|---|---|---|
| C1 | `/` (landing) | Arriba de todo: el título, el subtítulo y la vista previa de la curva | Sin sesión | Product Hunt (primera imagen), AlternativeTo |
| C2 | `/tools/energy-curve` | Después de «Try it with an example set»: el score del set, la curva y «What it found» a la vista. Bajar hasta que entren los tres | Sin sesión | Product Hunt, AlternativeTo |
| C3 | La página de análisis de la playlist importada desde el CSV de abajo (`/dashboard/playlists/<id>/analysis`) | Recién importada, **antes** de aplicar arreglos: la curva con sus marcadores y la lista de arreglos con «Apply this fix» | La de Robertino. Cualquier plan alcanza: es del plan FREE | Product Hunt, AlternativeTo |
| C4 | La misma página | **Después** de aplicar un arreglo: el score y la curva nuevos | La misma | Product Hunt |
| C5 | La página de la playlist | El menú de export abierto, con Rekordbox, Traktor y M3U8 a la vista | La misma | Product Hunt: muestra lo que es gratis |
| C6 | `/pricing` | Mensual, con las tres tarjetas enteras a la vista | Sin sesión | Product Hunt, última imagen |

**El CSV para C3 a C5.** Es el set de ejemplo del sitio, con los mismos
nombres, BPM, tonalidades y energías, guardado como `.csv` e importado desde el
dashboard. El 16/12 se comprobó que `parseCsv` (`lib/playlists/parse-csv.ts`)
lo lee entero: 12 temas, cada uno con BPM, tonalidad, energía y duración.

```
Artist,Title,BPM,Key,Genre,Energy,Duration
Halvard Esk,First Light,122,8A,Techno,4,5:30
Mirela Sond,Slow Burn,124,8A,Techno,5,6:30
Teo Vaasko,Pressure Drop,128,9A,Techno,7,5:00
Kessa Lune,Ceiling,136,9A,Techno,9,5:30
Orrin Malkov,Breather,126,4A,Techno,4,4:00
Ysolde Trace,Undertow,130,9A,Techno,6,6:00
Tolvesk,Back Up,134,10A,Techno,7,4:30
Anouk Veldt,Hold It,138,10A,Techno,8,6:30
Lior Haskane,Second Wind,140,2A,Techno,8,4:00
Juna Rielle,Long Way Down,134,11A,Techno,7,4:30
Corvin Tamsel,Come Down,128,11A,Techno,6,5:00
Edda Vonlauf,Last One,122,4A,Techno,4,5:30
```

El set está mal armado a propósito: llega al pico en el tema 4 de 12 y baja de
8 a 4 en una transición. Por eso sirve: la captura muestra para qué es la
herramienta. Al terminar las capturas, borrá la playlist si estás en FREE,
porque ocupa una de las tres activas.

**No se tomaron las capturas.** Ni este documento ni la tarea que lo
actualizó abrieron producción con una sesión.

---

## Por destino

### Product Hunt

**Límites:** nombre **40**, eslogan **60**, descripción **500**, comentario
del maker **5.000**, hasta **3** etiquetas de lanzamiento. Logo recomendado
240 × 240 (JPG, PNG o GIF, hasta 2 MB). Al menos una imagen de galería,
recomendada de 1270 × 760. Precio: Free, Paid o «Free options». Fuente
primaria: la ayuda de Product Hunt, «Build your product page»
([help.producthunt.com/en/articles/17834537-4-build-your-product-page](https://help.producthunt.com/en/articles/17834537-4-build-your-product-page)),
leída el 16/12. La guía que citaba la versión del 06/10 hoy redirige ahí, y
el límite del nombre (40) es nuevo.

| Campo | Valor | Largo |
|---|---|---|
| Nombre | EnergyCurve | 11 / 40 |
| Eslogan | Helps DJs understand set energy, transitions, and flow | **54** / 60 |
| Descripción | EnergyCurve helps DJs understand set energy, transitions, and performance flow. Import from Rekordbox, Traktor, or your own audio files. EnergyCurve scores the set out of 10, draws the energy curve it actually traces, and names the exact move that fixes it — then exports the new order back to your DJ software. | **311** / 500 |
| Precio | **Free options**: hay plan gratis y planes pagos | — |
| Etiquetas | Tres de su lista. Propuesta: Music, Productivity, Audio. **Sin verificar que existan con esos nombres**: se eligen al cargar | — |
| Web | `https://energycurve.app/?utm_source=producthunt&utm_medium=directory&utm_campaign=2026-12-lanzamiento`. Si se lanza otro mes, cambiar el mes (formato de `docs/seo/utm-convention.md`) | — |
| Logo | `app-icon.png` | — |
| Galería | C1, C2, C3, C4, C5, C6, en ese orden | — |

El eslogan es la frase canónica sin el sujeto y con «performance flow»
recortado a «flow»: un recorte de la misma frase, no otra.

**Comentario del maker** (**1.678** caracteres de 5.000, sin la primera
línea, que escribe Robertino). Es lo único de este documento en primera
persona, y por eso la presentación la pone él. Va en inglés porque Product
Hunt es en inglés.

> [Primera línea: quién sos y por qué lo hiciste, con tus palabras.]
>
> EnergyCurve looks at the order of a DJ set rather than at single tracks. You import a playlist from Rekordbox (XML or TXT), Traktor (NML), M3U8 or CSV, paste a tracklist, or drop in your audio files, which are read in your browser and never uploaded. It scores the whole set from 1 to 10, draws the energy curve it traces, marks energy jumps, key clashes and peaks in the wrong place, and suggests track moves. You apply them, undo them or ignore them, then export the new order back to your DJ software.
>
> Free, with no time limit and no card: 3 active playlists, every import format, the full analysis, unlimited applied fixes, and native export to Rekordbox, Traktor and M3U8 (plus CSV and TXT). The export stays free on every plan.
>
> PRO, US$9.99/month or US$99/year: unlimited playlists, BPM read from your audio in the browser, slot-aware planning, named curve shapes (warm-up, peak time, after-hours), planned vs played, version history, a printable set sheet, and splitting a long list into sets of about an hour.
>
> PRO+, US$19.99/month or US$199/year: everything in PRO, plus Gig Mode (an offline view for the booth), residency mode, sharing a set with another DJ for suggestions, comparing two sets, your own curve templates, a global track library, filling in BPM and key by track name, and per-transition suggestions.
>
> Not built yet, and not on any plan: musical key read from the audio, and a multi-feature energy model. When a track has no energy tag, the value is estimated from BPM and genre, or from its position, and marked as an estimate.
>
> Payments are processed by StageLink LLC, the company that operates EnergyCurve, so that's the name on your card statement.

**Opcional, según la fila 20 de pendientes:** agregar «AI ordering: 1 a
month on Free, 3 on PRO, unlimited on PRO+.» al final del párrafo de PRO+.
Así figura en `/pricing`, pero es la única mención de «AI» del kit.

**Pasos:**

1. Iniciar sesión en Product Hunt con la cuenta de Robertino. El perfil de
   maker es personal; no hace falta otra cuenta.
2. Buscar «EnergyCurve» y «EnergyCurve DJ» antes de crear nada. Si ya hay una
   página del producto, reclamarla en vez de duplicarla.
3. Crear el producto y cargar los campos de la tabla, la galería en el orden
   indicado y el comentario del maker.
4. Elegir la fecha de lanzamiento. Si cae en otro mes, cambiar el mes de la
   campaña en la URL.
5. Copiar la URL del producto. Va descomentada a `ENTITY_PROFILES` en
   `lib/seo.ts` el día que exista; la propuesta es `/products/energycurve`.

### AlternativeTo

**Límites: sin cifras publicadas.** El FAQ de AlternativeTo
([alternativeto.net/faq](https://alternativeto.net/faq), leído el 16/12) no da
límites de caracteres. Sí dice:

- La entrada se propone desde «Suggest new application», con sesión iniciada
  y el mail verificado.
- Entra a una cola de revisión larga, sin plazo, y queda a criterio de los
  admins. Muchas se rechazan.
- Una sola entrada por producto. Un producto con plan gratis que cumple su
  función principal va como **Freemium**.
- La descripción no puede llevar enlaces, mails ni teléfonos.
- El ícono, cuadrado, PNG o SVG, de 280 × 280 o más y con fondo transparente.
- Si el nombre choca con otra app, se le suma contexto.
- El desarrollador puede pedir «developer access» para editar su página.

| Campo | Valor | Largo |
|---|---|---|
| Nombre | EnergyCurve. Si ya hay otra app con ese nombre: **EnergyCurve DJ** (el `alternateName`) | 11 |
| Descripción corta | EnergyCurve helps DJs understand set energy, transitions, and performance flow. | 79 |
| Descripción larga | EnergyCurve helps DJs understand set energy, transitions, and performance flow. Import from Rekordbox, Traktor, or your own audio files. EnergyCurve scores the set out of 10, draws the energy curve it actually traces, and names the exact move that fixes it — then exports the new order back to your DJ software. Free tier with no time limit, including native export to Rekordbox, Traktor and M3U8. PRO is US$9.99/month or US$99/year; PRO+ is US$19.99/month or US$199/year. Operated by StageLink LLC. | **499**. Sin enlaces ni mails, como pide el FAQ |
| Licencia | Freemium | — |
| Plataforma | Online / Web | — |
| Categoría | Audio & Music | — |
| Etiquetas | dj, dj-set, playlist, energy-analysis, rekordbox, traktor, harmonic-mixing. Las que su lista tenga | — |
| «Alternativa a» | Mixed In Key, DJ.Studio, SetFlow, Lexicon. Son los cuatro que el sitio ya compara con fuente (`/compare/*`), y ninguno más. Las dos comparaciones de mercado (Rekordbox vs Serato vs Traktor y la de elegir software) comparan programas para tocar, no alternativas | — |
| Web | `https://energycurve.app/?utm_source=alternativeto&utm_medium=directory&utm_campaign=perfil` | — |
| Ícono | `app-icon.png`: 437 × 437, transparente | — |
| Capturas | C1, C2, C3. El FAQ no dice cuántas ni de qué tamaño | — |

**Pasos:**

1. Iniciar sesión en AlternativeTo y verificar el mail de la cuenta.
2. Buscar «EnergyCurve». Si hay otra app con ese nombre, usar «EnergyCurve DJ».
3. «Suggest new application». Cargar la tabla, el ícono y las capturas.
4. Esperar la revisión, sin plazo. Si la aprueban, pedir «developer access»
   para poder corregir la página sin otra revisión.
5. Pasar la URL de la página: va a `ENTITY_PROFILES`. La propuesta es
   `/software/energycurve/`.

### Crunchbase, bajo StageLink LLC

**Límites: sin confirmar.** El centro de ayuda de Crunchbase devolvió 403 el
06/10, y la única cifra encontrada en una fuente secundaria (30–120 caracteres
para la descripción corta) no es verificable. Lo que sí está en su guía, según
los resultados de búsqueda: la descripción va en **tercera persona**. No se
volvió a intentar el 16/12.

La forma propuesta: el perfil de organización es **StageLink LLC**, que es la
empresa que factura y la que figura como `parentOrganization` en el schema, y
EnergyCurve va como su producto. Crear un «EnergyCurve» como empresa aparte
diría que hay dos compañías, que es justo lo que `lib/seo.ts` evita cuando no
pone `stagelink.art` en `sameAs`.

| Campo | Valor | Largo |
|---|---|---|
| Organización | StageLink LLC | — |
| Producto | EnergyCurve | — |
| Descripción corta del producto | EnergyCurve helps DJs understand set energy, transitions, and performance flow. | **79**, dentro de los 120 de la fuente secundaria |
| Descripción larga | la de Product Hunt, en tercera persona como está | 311 |
| Industrias | Music · Software · Audio | — |
| Web | `https://energycurve.app`, **sin etiqueta**: es un registro de entidad, como el `Organization` (`tests/utm-convention.test.ts` exige que el schema no lleve `utm_`) | — |
| Logo | `app-icon.png` | — |

Sin precios: Crunchbase describe empresas, y un precio en un perfil que nadie
revisa queda viejo sin que nadie lo note.

**Pasos:**

1. Buscar «StageLink» en Crunchbase. Si la organización ya existe, reclamarla
   en vez de crearla.
2. Si no existe, crearla con los datos de la empresa (los pone Robertino; este
   documento no los tiene).
3. Agregar EnergyCurve como producto de StageLink LLC, con la tabla.
4. Esperar la revisión: puede tardar días o rechazarse (sin confirmar).
5. Pasar la URL de la organización: va a `ENTITY_PROFILES`, con el comentario
   que ya tiene.

### X

**Límites:** nombre **50**, bio **160**. **Fuente secundaria**: el centro de
ayuda de X devolvió 403 a la lectura el 06/10 y otra vez el 16/12. Varias
guías coinciden en esas cifras. El handle sólo admite letras, números y guion
bajo, así que el `energycurve.app` de Instagram no se puede repetir.

| Campo | Valor | Largo |
|---|---|---|
| Nombre | EnergyCurve | 11 / 50 |
| Handle | `@energycurveapp` si está libre. **Comprobarlo al dar de alta** | — |
| Bio | EnergyCurve helps DJs understand set energy, transitions, and performance flow. Import from Rekordbox, Traktor, or your own audio files. | **136** / 160 |
| Web | `https://energycurve.app/?utm_source=x&utm_medium=social&utm_campaign=perfil-bio` | — |
| Avatar | `app-icon.png` | — |
| Banner | `logo-horizontal.png` (875 × 187). La medida que pide X: sin confirmar | — |

**Pasos:** crear la cuenta con un mail del dominio que elija Robertino;
comprobar el handle; cargar la tabla; pasar la URL del perfil para
`ENTITY_PROFILES`. **No publicar nada** hasta tener algo que decir: un perfil
vacío ya sirve como señal de entidad, igual que el de Instagram.

### TikTok

**Límites:** nombre **30**, bio **80**. **Fuente secundaria**, por la misma
razón: la página de soporte de TikTok no publica la cifra en el texto que se
puede leer; las guías coinciden.

| Campo | Valor | Largo |
|---|---|---|
| Nombre | EnergyCurve | 11 / 30 |
| Handle | `@energycurve.app`, el mismo que Instagram. **Comprobarlo al dar de alta** | — |
| Bio | EnergyCurve helps DJs understand set energy, transitions, and performance flow. | **79** / 80 |
| Web | `https://energycurve.app/?utm_source=tiktok&utm_medium=social&utm_campaign=perfil-bio`. TikTok puede no mostrar el enlace en cuentas nuevas: sin verificar | — |
| Avatar | `app-icon.png` | — |

La bio entra con un carácter de sobra. Si la plataforma cuenta distinto y no
entra, el recorte es el mismo del eslogan de Product Hunt (54).

**Pasos:** los mismos de X.

### Instagram, que ya existe

Está en `sameAs` desde el 19/09: existe, es nuestro y está vacío. Falta que
diga lo mismo que los demás.

**Límites:** nombre **30**, bio **150**. **Fuente secundaria**: no se leyó una
página de ayuda de Instagram que los publique.

| Campo | Valor | Largo |
|---|---|---|
| Nombre | EnergyCurve | 11 / 30 |
| Bio, si la cuenta habla en español | EnergyCurve ayuda a DJs a entender la energía del set, las transiciones y el flujo de la performance. Empezás gratis — sin plugin ni instalación. | **145** / 150 |
| Enlace, con esa bio | `https://energycurve.app/es/herramientas/curva-de-energia?utm_source=instagram&utm_medium=social&utm_campaign=perfil-bio`. Es el ejemplo de `docs/seo/utm-convention.md` | — |
| Bio, si habla en inglés | EnergyCurve helps DJs understand set energy, transitions, and performance flow. Free to start — no plugin, no install. | **118** / 150 |
| Enlace, con esa bio | `https://energycurve.app/tools/energy-curve?utm_source=instagram&utm_medium=social&utm_campaign=perfil-bio` | — |

Las dos frases que se suman salen de `hero.support`, en cada idioma. El
idioma de la cuenta lo elige Robertino: el sitio es inglés por defecto, y el
blog nació en español.

**Pasos:** editar el perfil desde la app (nombre, bio, enlace); nada más.

### Wikidata

**Límites:** etiqueta y descripción, **250** caracteres cada una
([Help:Label](https://www.wikidata.org/wiki/Help:Label), leída el 06/10). La
guía de estilo de [Help:Description](https://www.wikidata.org/wiki/Help:Description)
pide además: **entre dos y doce palabras**, minúscula al principio salvo nombre
propio, sin artículo inicial y sin punto final. Su función es **distinguir
ítems con la misma etiqueta**: es el campo donde se espera la desambiguación,
y ahí no suena a defensa.

| Campo | en | es |
|---|---|---|
| Etiqueta | EnergyCurve | EnergyCurve |
| Descripción | DJ set analysis software by StageLink LLC (41) | software de análisis de sets de DJ, de StageLink LLC (52) |
| También conocido como | EnergyCurve DJ | EnergyCurve DJ |

Declaraciones, sólo las que el sitio sostiene:

| Propiedad | Valor |
|---|---|
| instancia de (P31) | software (Q7397) |
| sitio web oficial (P856) | `https://energycurve.app`, **sin etiqueta** |
| desarrollador (P178) | StageLink LLC. Necesita su propio ítem; si no lo tiene, el ítem queda sin esta declaración |

Sin precio ni planes: Wikidata no los pide y quedarían viejos.

**Una advertencia, que no es una regla nuestra:** Wikidata borra ítems sin
referencias públicas y serias que los sostengan (su política de notabilidad).
Un ítem creado sólo con el propio sitio puede no sobrevivir. **Conviene
crearlo después de la primera mención en un medio** (SEO-E25) y citarla como
referencia. Esto no se verificó contra un caso concreto: es lo que dice la
política, no una predicción.

**Pasos:** iniciar sesión en Wikidata; buscar «EnergyCurve» y «StageLink» para
no duplicar; crear el ítem con la tabla y las declaraciones; agregar la
mención como referencia, si ya la hay; pasar el `Q…` para `ENTITY_PROFILES`.

---

## El orden

Del que menos espera al que más:

1. **Instagram**: ya existe, sólo se edita (~5 min).
2. **X y TikTok**: cuenta nueva, sin revisión (~10 min cada uno).
3. **Product Hunt**: el producto se puede crear antes del lanzamiento (~30 min
   con las capturas hechas).
4. **AlternativeTo**: cola de revisión sin plazo; cuanto antes entre, mejor
   (~15 min).
5. **Crunchbase**: revisión de días, sin confirmar (~20 min).
6. **Wikidata**: después de la primera mención en un medio (~15 min).

Las capturas, antes del paso 3 (~30 min, incluida la importación del CSV).

## Si cambia un precio o una función

La frase de los planes está en dos lugares que ningún test mira: la
descripción larga de AlternativeTo y el comentario del maker de Product Hunt.
Si cambia `PLAN_PRICING`, o una función pasa de `planned` a `shipped` (o al
revés), se corrigen esos dos a mano, y esta página primero. Los demás perfiles
no tienen precios, a propósito.

---

## El `sameAs` final

Comentado en `lib/seo.ts`, arriba de `ENTITY_PROFILES`, **sin aplicar**. Un
`sameAs` que apunta a un perfil que no existe es una señal de entidad rota,
peor que no tener la propiedad. Cada línea se descomenta el día que su perfil
existe, con la URL real que haya quedado. Los handles de arriba están sin
comprobar.

Instagram ya está en el array y sigue ahí: existe y es nuestro, aunque esté
vacío (verificado el 19/09, ver el comentario de `lib/seo.ts`).

Las URLs del `sameAs` van **sin** `utm_`. El enlace etiquetado es el que
cada perfil apunta hacia el sitio, no la URL del perfil.
