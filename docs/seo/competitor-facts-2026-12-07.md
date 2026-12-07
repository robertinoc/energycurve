# Hechos de competidores: relectura del 07/12/2026

Segunda lectura completa de las fuentes de las seis páginas `/compare/*` (y sus
gemelas `/es/comparar/*`). Las seis estaban vencidas: el chequeo de antigüedad
(`CHECK_REVIEW_AGE=1 npx vitest run tests/comparison-review-age.test.ts`) daba
**6 de 6 en rojo** antes de este cambio, y 6 de 6 en verde después.

Misma regla que `competitor-facts-2026-09-26.md`, que queda como registro de
la lectura anterior: sólo entra lo que dice **la página pública del propio
fabricante**, con la URL y la fecha. Todo lo de abajo se leyó el **07/12/2026**,
desde Madrid. Cada página se bajó con `curl` y se buscó cada cita
literalmente en el texto. Las que el HTML no traía, porque la página las arma
con JavaScript, se leyeron en Chrome con la página ya cargada.

**Las veinte fuentes abrieron.** Ninguna dio bloqueo, login ni error, y eso
incluye a `serato.com`, que el lote 21 no había podido abrir. Por eso las seis
comparaciones pasan a `verifiedAt: 2026-12-07`.

## Lo que cambia la geolocalización

Desde España, cuatro sitios muestran otra moneda que la de la lectura
anterior. Cómo se resolvió cada uno:

| Sitio | Qué mostró | Qué se publica |
|---|---|---|
| Rekordbox | Euros, sin selector de moneda | **Euros**, con los mismos números que antes estaban en dólares, y la aclaración de que la página cobra por región. Los dólares no se pudieron leer hoy, así que no se publican |
| Lexicon | Euros, y **otros números**: 9,49 / 18,99 / 229 / 449 € contra los 10.49 / 20.99 / 249 / 499 US$ publicados. `?currency=USD` no cambia nada | **Euros**, como se leyeron. El JSON-LD de la página dice 10.49 para USD, EUR y GBP a la vez, y contradice lo que la página muestra, así que no se usa como fuente |
| Traktor | €149,00 de precio regular (y €74,50 de oferta) | **US$149**, leído con la región «United States» del selector del propio sitio (cookie `localization=US`): «Regular price $149.00». La oferta (US$74.50) no se publica: un precio promocional no es el precio del producto |
| VirtualDJ | `/buy/` en euros (5 € / 21 € / 110 €) | **US$4 / 19 / 99**, de su página de licencias, `virtualdj.com/products/virtualdj/price.html`, que publica dólares fijos. Se suma a las fuentes |
| DJ.Studio | Redirige a `?currency=EUR` | **US$99 / 129**, leído con `?currency=USD`, el parámetro del propio sitio |
| Mixed In Key | Euros | Nada: la página sigue sin fila de precio (antes mostraba pesos argentinos) |

Serato muestra dólares («USD/m») desde España, y SetFlow, libras.

---

## Mixed In Key: el sitio se rehízo

Ninguna de las citas que publicábamos de la tienda sigue ahí. `shop.mixedinkey.com`
redirige a `mixedinkey.com/shop/`, que hoy es una grilla de productos en oferta
(«Cyber Monday · Save up to 80%»). La descripción del producto vive en
`/learn-more/`.

| URL | Cita textual, 07/12/2026 | Respecto de la lectura anterior |
|---|---|---|
| [mixedinkey.com/learn-more/](https://mixedinkey.com/learn-more/) | «Unique Energy Level ratings show you how danceable each track is.» | **Sigue**, pero se mudó de la home a esta página |
| ídem | «Find out energy levels, cue points, tempo, and other meta-data – all in a matter of seconds.» | Nueva. Reemplaza a «Analyze your tracks for Cue Points, Energy Level, and BPM», que ya no está |
| ídem | «You can customize your ID3 tagging to store Mixed In Key results inside your music files.» | Nueva. Reemplaza a «Organize your library with custom tags, playlists, and emoji labels» |
| ídem | «Mixed In Key 12 will give you up to 8 automatic Cue Points per track.» | Sostiene la fila «Detección de cue points: Sí» |
| ídem | «Mixed In Key 12 (One time purchase)» · «this is not a subscription.» | No se publica (la página no tiene fila de licencia) |
| [mixedinkey.com/pro/](https://mixedinkey.com/pro/) | «Build a gig playlist. Dynamic Playlist finds tracks that fit by key and energy.» · «Try transitions and save playlists in DJ Mix» · «Load a track and Dynamic Playlist pulls up records from your collection that fit its key and energy.» | **Nuevo, y cambia la comparación.** La edición Pro sugiere el tema siguiente. La página ahora lo dice, en vez de seguir afirmando que Mixed In Key sólo mira el tema |
| [mixedinkey.com/shop/](https://mixedinkey.com/shop/) | «Download for Windows» · «Download for Mac» (sección de descarga del HTML servido) | Reemplaza a «Buy for MacOS» / «Buy for Windows», que ya no están |
| ídem | Precios en euros (Mixed In Key 12: 58 € tachado, 40 €) | Sigue sin precio citable: antes pesos argentinos, hoy euros |
| [mixedinkey.com](https://mixedinkey.com/) | Ya no están «Instantly see the Key, BPM, and notes…», «Mixed In Key Live (Mac Only)» ni «30-day money-back guarantee» | Ninguna de las tres estaba publicada |

**Sin publicar:** el menú de productos de `mixedinkey.com` lista «DJ.Studio —
Make DJ sets and radio shows super fast», y el bundle aclara «DJ.Studio is sold
separately». Las páginas no dicen qué relación de empresa hay entre los dos, así
que no se afirma ninguna.

## DJ.Studio: todo sigue, y aparece una suscripción

| URL | Cita textual | Respecto de la lectura anterior |
|---|---|---|
| [dj.studio](https://dj.studio/) | «the timeline-based DAW for DJs on Mac and Windows» · «mashups, DJ mixes, radio shows and video mixes» · «Auto-order your playlist» · «Using millions of calculations, Harmonize orders your playlist perfectly based on tempo, and Camelot Wheel» · «No credit card required. Free for 7 days.» | Sin cambios |
| [dj.studio/pricing?currency=USD](https://dj.studio/pricing?currency=USD) | «STUDIOplan $99 One time license» · «PROplan $129 One time license» · «Your one-time payment includes a perpetual license, along with 12-months of updates, and pro-level support. All prices are excl. taxes. Prices are displayed in US Dollar.» | Precios sin cambios |
| ídem | «Prefer to subscribe? Pro + Stems for $29 per month» · «No refund for monthly subscriptions.» | **Nuevo.** Se suma a la fila de precio |
| ídem | «Library integration with rekordbox, Serato, Traktor Pro, Virtual DJ, Engine DJ, Mixed In Key and Apple Music» | Sin cambios |
| ídem | «Winter sale up to 66% off DJ.Studio bundles» (Pro + Stems $277 → $149, Ultimate $524 → $179) | Promoción: no se publica, igual que la de septiembre |

## SetFlow: sube el Weekend Pass y cambia el texto de la home

| URL | Cita textual | Respecto de la lectura anterior |
|---|---|---|
| [setflow.app](https://www.setflow.app/) | «Import your Rekordbox, Serato or Traktor library and auto-build harmonically mixed DJ sets in seconds — Camelot matching, BPM sync and energy curves.» (meta description) | Sin cambios |
| ídem | «A mixed set in seconds.» | **Cambió.** Antes: «A MIXED SET IN UNDER 3 SECONDS» |
| ídem | «Genre, era, length, set type, BPM tolerance — or plan the whole night in chapters.» | Reemplaza a «Five archetypes plus a planning canvas. Draw the curve of the night — warm-up, peak, close.», que ya no está. La página dejó de hablar de «arquetipos» de energía |
| ídem | «hands you the set, scored out of 100 for keys, tempo, energy and genre» | Nuevo. La página ahora dice que el set sale «con puntaje» |
| ídem | «Inspect every transition, hear the blend, then push to Rekordbox, Traktor, Serato, PDF or TribeXR.» | Sin cambios en los formatos |
| ídem | «Free Trial £0 /7d … Up to 500 tracks 3 sets to generate» · «Hobby £ 2.99 /mo or £ 1.49 /mo billed annually» · «Pro £ 4.99 /mo or £ 2.49 /mo billed annually» | Mensual sin cambios; **el precio anual es nuevo** |
| ídem | «Weekend Pass — full Pro for 72 hours. £ 3.99 , one-time, no subscription.» | **Cambió: de £2,99 a £3,99.** Estaba publicado en la tabla y en el «cuándo conviene» |
| ídem | «Start free. No card. Cancel any time.» | Sin cambios |

**Sin publicar:** «Paste a tracklist you love and SetFlow builds your version
from your own library» y «Shape a playlist track by track, with the best next
one ranked». Siguen siendo generar a partir de la librería, que es lo que la
página ya decía. Las cifras de uso («723,031 + Tracks managed», «1,454 + DJ
libraries») siguen fuera por la misma razón que en septiembre.

## Lexicon: las citas siguen y los precios no se pueden leer en dólares

| URL | Cita textual | Respecto de la lectura anterior |
|---|---|---|
| [lexicondj.com](https://www.lexicondj.com/) | «Lexicon is a robust music library management tool designed for DJs, by DJs.» · «Lexicon works on Windows & macOS.» · «Supports Rekordbox, Serato, Traktor, VirtualDJ, Engine DJ and djay Pro.» | Sin cambios |
| [lexicondj.com/pricing](https://www.lexicondj.com/pricing) | «Downloading Lexicon and converting your library between any of the DJ apps we support is 100% free. Upgrade to a paid plan when you want the library management tools.» · «30 day money-back guarantee» | Sin cambios |
| ídem | Essential «9,49 € Per month» · «229,00 € No subscription Lifetime access» · Ultimate «18,99 € Per month» · «449,00 €» | **Se publica en euros** (ver arriba). El aviso «Prices went up on September 8» ya no está |
| ídem | Essential: «+ iOS & Android app» | Nuevo. No se publica: la fila «Dónde corre» cita «Lexicon works on Windows & macOS», que sigue literal |

## Rekordbox

| URL | Cita textual | Respecto de la lectura anterior |
|---|---|---|
| [rekordbox.com/en/plan](https://rekordbox.com/en/plan/) | «Free — For people who want basic music management features and DJ experience.» · selector «Yearly Monthly» | Sin cambios |
| ídem, en Yearly | Professional «Monthly conversion € 30 /month · Payment amount € 360 /year» · Creative «€ 15 /month · € 180 /year» · Core «€ 10 /month · € 120 /year» · Free + Cloud Option «€ 9 /month · € 108 /year» · Core + Cloud Option «€ 19» · Creative + Cloud Option «€ 23» | **Mismos números, en euros.** Se publica así (ver arriba) |
| ídem | «*Cancel or change your plan anytime» · «*Subscription plans and pricing will be modified in the product page.» · «Beatport/Beatsource/TIDAL/SoundCloud and other music streaming services» · «*Some music streaming services are not available in some countries.» | Sin cambios |
| ídem | «Library sync across devices» · «High-speed analysis using the cloud» · «Store your collection in a large 5TB Dropbox» | Sostiene «los niveles pagos agregan nube, sincronización y análisis» |
| [rekordbox.com/en/download](https://rekordbox.com/en/download/) | «OS Windows 11 Windows 10 (The latest service pack) macOS Tahoe 26 (Updated to the latest version) macOS Sequoia 15 … macOS Ventura 13» | Sin cambios |

## Serato: precios iguales, la página de DJ Lite reescrita

| URL | Cita textual | Respecto de la lectura anterior |
|---|---|---|
| [serato.com/dj/pro/pricing](https://serato.com/dj/pro/pricing) | «Serato DJ Pro $ 11.99 USD/m … Subscribe or Buy 299 USD» · «Serato DJ Suite $ 14.99 USD/m … Subscribe or Buy 499 USD» · «Get started for free with Serato DJ Lite.» | Sin cambios. **H-24 confirmado:** la página de precios no menciona hardware que desbloquee DJ Pro |
| [serato.com/dj/pro](https://serato.com/dj/pro) | «If you have hardware that unlocks Serato DJ Pro when connected, you don't need a license or subscription.» | **Sigue, en esta página.** Cierra H-24: la atribución a «la página de Serato DJ Pro» que dejó el lote 21 es correcta |
| ídem | «a free, basic version of Serato DJ Pro that doesn't require DJ hardware» · «Serato DJ Pro supports the following music streaming services: Apple Music Beatport SoundCloud Spotify Tidal» (lista) · «Recording is not available if you: Play music from a streaming service.» | Sin cambios |
| ídem | «Serato DJ Pro is trusted by top DJs worldwide, and is the most popular professional DJ software globally.» | **Cambió.** Antes: «the most popular DJ software globally». Se actualizó la cita en `/compare/best-dj-software` |
| ídem | «Try Serato DJ Pro Free for 14 Days» | Nuevo. No se publica: la tabla de «gratis» habla de lo que queda gratis, no de pruebas |
| [serato.com/dj/lite](https://serato.com/dj/lite) | «Serato DJ Lite is free DJ software, no license or subscription required.» · «Start mixing on your laptop with Practice Mode, no controller needed.» · «Serato DJ Lite runs on the same core technology as Serato DJ Pro. Everything you learn carries over» | **Reemplazan** a «keeps things simple while you learn to DJ» y «without any DJ hardware», que ya no están |
| ídem | «Stream your favorite songs from Apple Music, Spotify, Tidal, and more.» | Nuevo. No cambia lo publicado: la página ya decía que Serato nombra a Spotify |
| [serato.com/dj/pro/downloads](https://serato.com/dj/pro/downloads) | «Serato DJ Pro – Download Professional DJ Software for Mac & PC» | Sin cambios |

## Traktor: suben los requisitos de macOS

| URL | Cita textual | Respecto de la lectura anterior |
|---|---|---|
| [native-instruments.com/products/traktor-pro](https://www.native-instruments.com/products/traktor-pro) | «Regular price $149.00» (región United States) · «Download: available immediately» · «If you already own Native Instruments products, you might qualify for a better price, log in to see.» | Precio sin cambios. Desde España: «Regular price €149,00» |
| ídem | «macOS 15, 26, 27 (latest update), iTunes 12 (latest update), Intel Core i5 or Apple M1, M2, M3, 4 GB RAM» · «Windows 11 (latest service pack), Intel Core i5 or equivalent CPU, 4 GB RAM» | **Cambió: antes «macOS 13, 14, 15».** Actualizado en las dos tablas de plataformas y en la prosa de «Mac o Windows» |
| ídem | «Why has Traktor Pro Plus been canceled?» · «Mix across four decks, including stem separation and Beatport streaming.» · «Get access to two months of free streaming directly connected to Traktor Pro 4 with Beatport Pro … Only available to new Beatport users.» · «used by hundreds of thousands of DJs» (meta description) | Sin cambios |

## VirtualDJ

| URL | Cita textual | Respecto de la lectura anterior |
|---|---|---|
| [virtualdj.com/buy](https://virtualdj.com/buy/) | «VIRTUALDJ HOME … Low cost for home use · Full featured software · Only entry-level controllers · Cannot remove audio branding · Cannot be used at paid gigs» · «VDJ PRO … Works with every DJ controller … Can be used in public or paid gigs» · «BUSINESS PLAN» | Textos sin cambios; los precios se muestran en euros desde España. Ya no está «prices shown in US dollars, before taxes» |
| [virtualdj.com/products/virtualdj/price.html](https://virtualdj.com/products/virtualdj/price.html) | «A HOME license costs only $4 per month.» · «A VDJ PRO license costs only $19 per month and can be canceled at any time.» · «A VirtualDJ Business license costs $99 per month (with 15% off if billed annually).» · «we are committed to our initial vision to keep VirtualDJ free for beginners» | **Fuente nueva.** Sostiene los precios en dólares. Se sacó «antes de impuestos», que ya no se lee en ninguna |
| [virtualdj.com/download](https://virtualdj.com/download/) | «VirtualDJ is free for home use» · «MINIMUM REQUIREMENTS: Windows 10 / macOS X 10.15 \| RECOMMENDED: Windows 11 / macOS 26» · «193,360,871 downloads» · build «VirtualDJ 2026 b9746» | Sin cambios en lo publicado. La misma página también dice «VirtualDJ 2026 requires Windows 10 64-bit or macOS 10.14», que contradice el mínimo; se publica el mínimo declarado (10.15) |
| [features.html](https://virtualdj.com/products/virtualdj/features.html) | «free for non-professional use» | Sin cambios |

## djay Pro: ahora es djay Pro 6, con requisitos nuevos

| URL | Cita textual | Respecto de la lectura anterior |
|---|---|---|
| [algoriddim.com/djay-pro-mac](https://www.algoriddim.com/djay-pro-mac) | «Requires macOS 12 or later» | **Cambió: antes «Requires macOS 10.15 or later».** Actualizado en las tablas y en la prosa |
| [algoriddim.com/djay-pro-windows](https://www.algoriddim.com/djay-pro-windows) | «Requires Windows 10 (version 22H2) or later» | **Cambió: antes «Requires Windows 11 or Windows 10 (version 21H1 or later)»** |
| las dos | «Instantly access your favorite songs from Spotify or Apple Music, dive into millions of tracks from TIDAL, SoundCloud, and Beatport, or browse your own local library» · «Spotify is now at the core of the djay Pro experience.» · «Mix millions of songs from Spotify's entire catalog right inside djay» · «Connect your Apple Music account directly within djay» | Sin cambios en la lista de servicios. Ya no está «Connect your Spotify or Apple Music account…»: la página decía «conectar una cuenta de Spotify» y ahora dice «tocar desde Spotify y Apple Music adentro de la app» |
| djay-pro-mac | «Starter Mode reduces djay Pro to the essentials — two decks, large controls and smart defaults — so new DJs can start mixing right away» | **Reemplaza** a «Whether you're a beginner or a seasoned DJ…», que ya no está |
| las dos | Pie: «djay Pro for Mac · djay Pro for Windows · djay for iOS · djay for Android» · ninguna cifra de precio | Sin cambios: sigue sin precio publicado |

---

## Lo que esta relectura corrigió de nuestro lado

Una frase de «cuándo conviene» (las dos páginas de mercado) decía que la FAQ de
Serato lista Spotify, «which the others' pages do not». Era falso ya en
septiembre: las páginas de djay Pro también nombran Spotify. Ahora dice «of the
other four, only djay Pro's pages name it too».

## Fuera de alcance, para otra tarea

- `docs/product-strategy-v2.md` todavía cita los precios de Lexicon en dólares
  (US$10,49 / 20,99). Es un documento interno, no una página publicada.
- Las guías y los textos de herramientas que nombran a Mixed In Key (sus tags de
  energía) no citan su sitio y no entran en esta revisión.
