# Hechos de competidores verificados — 26/09/2026

La base de evidencia de las páginas `/compare/*` (SEO-E23). **Una fila de una
página de comparación no puede decir nada que no esté acá** o en una relectura
posterior.

> **Releído el 07/12/2026:** las seis páginas, las veinte fuentes. Lo que cambió
> desde esta lectura (citas que ya no están, precios, requisitos) está en
> [`competitor-facts-2026-12-07.md`](competitor-facts-2026-12-07.md), que manda
> sobre esto donde difieren. La tabla de antigüedad de abajo es la del 21/10.

## Antigüedad de cada página, al 21/10/2026 (lote 21)

Lo que cada comparación declara como fecha de lectura de sus fuentes
(`verifiedAt`, publicado como `lastReviewed`), de la más vieja a la más nueva.
**No se releyó ninguna fuente para armar esta lista**; es la lista de qué
releer.

| Página | Declara | Días al 21/10 | Fuentes | Vence (35 días) |
|---|---|---|---|---|
| `/compare/mixed-in-key` | 2026-09-26 | 25 | 2 | 31/10 |
| `/compare/setflow` | 2026-09-26 | 25 | 1 | 31/10 |
| `/compare/dj-studio` | 2026-09-26 | 25 | 2 | 31/10 |
| `/compare/best-dj-software` | 2026-09-27 | 24 | 10 | 01/11 — **y tiene H-24 pendiente de relectura (L21.2)** |
| `/compare/lexicon` | 2026-10-02 | 19 | 2 | 06/11 |
| `/compare/rekordbox-vs-serato-vs-traktor` | 2026-10-20 | 1 | 10 | 24/11 |

Las gemelas en español (`/es/comparar/…`) comparten la fecha.

**El umbral, 35 días:** la revisión es mensual (SEO-E27), más una semana de
margen. Una página pasada de eso quiere decir que se salteó una lectura. No es
una predicción de cuándo cambia una fuente: las dos derivas de octubre
aparecieron a los ≤ 4 días (Lexicon, H-15) y a los 22 días (Serato, H-24) de
leídas, y ningún umbral fijo atrapa eso.

**Cómo se recalcula**, en la revisión mensual:

```bash
CHECK_REVIEW_AGE=1 npx vitest run tests/comparison-review-age.test.ts
```

Falla con el nombre de cada página vencida. No corre en CI a propósito: un test
que se pone rojo solo con el paso del tiempo bloquea PRs que no tienen nada que
ver, la misma razón por la que `npm audit` es advisory en CI.

## La regla

Sólo entra un hecho que se pueda citar de **la página pública del propio
competidor**, con la URL y la fecha en que se leyó. Nada de memoria, nada de
inferencia, nada de reseñas de terceros, nada de resúmenes de buscador.

Lo que no se pudo sostener así está en la última sección, sin publicar.

Todo lo de abajo se leyó el **26/09/2026** desde el navegador, no de un índice.

---

## Mixed In Key

| Qué | Dónde lo dice | Leído |
|---|---|---|
| «Analyze your tracks for Cue Points, Energy Level, and BPM. Organize your library with custom tags, playlists, and emoji labels. Powered by the Camelot Wheel for clean harmonic mixing.» | [shop.mixedinkey.com](https://shop.mixedinkey.com/?productCode=mixed-in-key) — descripción de Mixed In Key 11 | 26/09/2026 |
| «Unique Energy Level ratings show you how danceable each track is.» | [mixedinkey.com](https://mixedinkey.com/) | 26/09/2026 |
| «Instantly see the Key, BPM, and notes of any audio on your Mac or PC.» (Mixed In Key Live) | [mixedinkey.com](https://mixedinkey.com/) | 26/09/2026 |
| «Mixed In Key Live (Mac Only)» | pie de [mixedinkey.com](https://mixedinkey.com/) | 26/09/2026 |
| Se compra por plataforma: «Buy for MacOS» / «Buy for Windows»; «Instant Download» | [mixedinkey.com](https://mixedinkey.com/), [shop.mixedinkey.com](https://shop.mixedinkey.com/) | 26/09/2026 |
| «30-day money-back guarantee with every purchase» | [mixedinkey.com](https://mixedinkey.com/) | 26/09/2026 |

**Lo que la frase de ellos habilita decir:** su unidad de análisis es el tema
(«your tracks», «each track»). Es de ellos, no una caracterización nuestra.

---

## DJ.Studio

| Qué | Dónde lo dice | Leído |
|---|---|---|
| «Create mashups, DJ mixes, radio shows and video mixes faster with DJ.Studio, the timeline-based DAW for DJs on Mac and Windows.» | meta description de [dj.studio](https://dj.studio/) | 26/09/2026 |
| «Auto-order your playlist — Using millions of calculations, Harmonize orders your playlist perfectly based on tempo, and Camelot Wheel» | [dj.studio](https://dj.studio/) | 26/09/2026 |
| «No credit card required. Free for 7 days.» | [dj.studio](https://dj.studio/) | 26/09/2026 |
| STUDIO **US$ 99** · PRO **US$ 129**, licencia perpetua, pago único | [dj.studio/pricing](https://dj.studio/pricing) | 26/09/2026 |
| «Your one-time payment includes a perpetual license, along with 12-months of updates» · «All prices are excl. taxes. Prices are displayed in US Dollar.» | [dj.studio/pricing](https://dj.studio/pricing) | 26/09/2026 |
| Integra librería con «rekordbox, Serato, Traktor Pro, Virtual DJ, Engine DJ, Mixed In Key and Apple Music» | [dj.studio/pricing](https://dj.studio/pricing) | 26/09/2026 |

**Cuidado con los precios promocionales.** La página corre un contador «LIMITED
TIME: New Visitor Exclusive» y muestra dos paquetes tachados (US$ 277 → US$ 149,
US$ 524 → US$ 189). **Sólo se publican los dos precios sin tachar** (Studio y
Pro), porque un precio promocional no es el precio del producto.

---

## Lexicon

| Qué | Dónde lo dice | Leído |
|---|---|---|
| «Lexicon is a robust music library management tool designed for DJs, by DJs.» | [lexicondj.com](https://www.lexicondj.com/) | 26/09/2026 |
| «Lexicon works on Windows & macOS.» | [lexicondj.com](https://www.lexicondj.com/) | 26/09/2026 |
| «Supports Rekordbox, Serato, Traktor, VirtualDJ, Engine DJ and djay Pro.» | [lexicondj.com](https://www.lexicondj.com/) | 26/09/2026 |
| «Downloading Lexicon and converting your library between any of the DJ apps we support is 100% free. Upgrade to a paid plan when you want the library management tools.» · y «A big part of Lexicon is now free: library conversion» | [lexicondj.com/pricing](https://www.lexicondj.com/pricing) | 02/10/2026 |
| Essential **US$ 10,49/mes** o **US$ 249** de por vida · Ultimate **US$ 20,99/mes** o **US$ 499** de por vida | [lexicondj.com/pricing](https://www.lexicondj.com/pricing) | 26/09/2026 |
| «30 day money-back guarantee» | [lexicondj.com/pricing](https://www.lexicondj.com/pricing) | 26/09/2026 |

**Releído el 02/10/2026 (H-15).** De las tres citas de Lexicon que la tanda 01 dio
por cambiadas, **sólo una lo estaba**: la de la conversión gratis, que su página
de precios reescribió (la anterior decía «Lexicon is free to download and convert
your library to and from any DJ app we support, this is 100% free»). Las otras
dos siguen literales: «Lexicon works on Windows & macOS» está en el hero, con
cada palabra en su propio `<span>` — por eso una búsqueda que reemplazaba las
etiquetas por espacios no la encontraba —, y «Supports Rekordbox, Serato,
Traktor, VirtualDJ, Engine DJ and djay Pro» convive en la misma página con una
segunda redacción en otro orden. Precios releídos el mismo día: 10.49 / 20.99 /
249 / 499, sin cambios.

**Los precios subieron.** El sitio muestra un aviso propio: «Prices went up on
September 8.» Eso deja desactualizada la tabla de mercado de
`docs/product-strategy-v2.md`, que dice US$ 9,99 / US$ 19,99 y de por vida
US$ 199 / US$ 399.

---

## SetFlow

El más cercano de los cuatro, y el que más cuidado exige: hace análisis **del
set**, no del tema, que es justo lo que la estrategia describe como nuestro
terreno.

| Qué | Dónde lo dice | Leído |
|---|---|---|
| «Import your Rekordbox, Serato or Traktor library and auto-build harmonically mixed DJ sets in seconds — Camelot matching, BPM sync and energy curves.» | meta description de [setflow.app](https://www.setflow.app/) | 26/09/2026 |
| «Point SetFlow at your Rekordbox, Traktor or Serato library. Pick a vibe. Get a fully mixed set back — every transition graded for key, BPM and energy.» | [setflow.app](https://www.setflow.app/) | 26/09/2026 |
| «ENERGY SHAPING — Five archetypes plus a planning canvas. Draw the curve of the night — warm-up, peak, close.» | [setflow.app](https://www.setflow.app/) | 26/09/2026 |
| «Rekordbox XML, Traktor NML or a Serato folder. BPM, key and genre arrive intact — zero re-analysis.» | [setflow.app](https://www.setflow.app/) | 26/09/2026 |
| Exporta a «Rekordbox, Traktor, Serato, PDF or TribeXR» | [setflow.app](https://www.setflow.app/) | 26/09/2026 |
| FREE TRIAL **£0 / 7 días** (hasta 500 temas, 3 sets) · HOBBY **£2,99/mes** · PRO **£4,99/mes** · Weekend Pass **£2,99** por 72 h | [setflow.app/#pricing](https://www.setflow.app/#pricing) | 26/09/2026 |
| «Start free. No card. Cancel any time.» | [setflow.app](https://www.setflow.app/) | 26/09/2026 |

**Precios en libras, no en dólares.** Se publican como los muestra el sitio. No
se convierten: una conversión es una inferencia con fecha de vencimiento.

---

## Segunda tanda — 27/09/2026, lote 13

Cinco programas de DJ que **no compiten con EnergyCurve**: son el software con
el que se toca, y EnergyCurve es lo que se lee después de elegir uno. Las
páginas `/compare/rekordbox-vs-serato-vs-traktor` y `/compare/best-dj-software`
(y sus gemelas en `/es/comparar/`) salen de estas filas y de ninguna otra
fuente. Todo leído el **27/09/2026** desde el navegador.

### Rekordbox (AlphaTheta)

| Qué | Dónde lo dice | Leído |
|---|---|---|
| Cuatro planes: **Free**, **Core**, **Creative**, **Professional**; el Free se describe como «For people who want basic music management features and DJ experience» y no muestra precio | [rekordbox.com/en/plan](https://rekordbox.com/en/plan/) | 27/09/2026 |
| Con el selector en **Yearly**: Professional «$30USD/month» (monthly conversion) · «$360USD/year» · Creative + Cloud Option «$23USD/month» · «$276USD/year» · Core + Cloud Option «$19USD/month» · «$228USD/year» · Free + Cloud Option «$9USD/month» · «$108USD/year» | [rekordbox.com/en/plan](https://rekordbox.com/en/plan/) | 27/09/2026 |
| «*Cancel or change your plan anytime» · «*Subscription plans and pricing will be modified in the product page.» | [rekordbox.com/en/plan](https://rekordbox.com/en/plan/) | 27/09/2026 |
| «Compatible with music streaming services — Access tracks from Beatport/Beatsource/TIDAL/SoundCloud and other music streaming services. *Some music streaming services are not available in some countries.» | [rekordbox.com/en/plan](https://rekordbox.com/en/plan/), tabla «Compare plans» | 27/09/2026 |
| Requisitos: «Windows 11 / Windows 10 (The latest service pack) / macOS Tahoe 26 (Updated to the latest version)…»; se describe como «Application for music management and DJ players (for Windows/Mac)» | [rekordbox.com/en/download](https://rekordbox.com/en/download/) | 27/09/2026 |

**Ojo con los precios:** la página tiene un selector Yearly/Monthly y se leyó
con **Yearly**; los «$X/month» son la «Monthly conversion» de un pago anual, y
así se publican, con esa aclaración. El precio con facturación mensual no se
leyó y no se publica.

### Serato

| Qué | Dónde lo dice | Leído |
|---|---|---|
| «Serato DJ Pro — $11.99 USD/m … Subscribe or Buy 299 USD» · «Serato DJ Suite — $14.99 USD/m … Subscribe or Buy 499 USD» | [serato.com/dj/pro/pricing](https://serato.com/dj/pro/pricing) | 27/09/2026 |
| «Get started for free with Serato DJ Lite.» · «Serato DJ Lite is free to download, easy to access, and keeps things simple while you learn to DJ.» · «Serato DJ Lite comes with Practice Mode, so you can start mixing without any DJ hardware.» | [serato.com/dj/pro/pricing](https://serato.com/dj/pro/pricing), [serato.com/dj/lite](https://serato.com/dj/lite) | 27/09/2026 |
| «If you have hardware that unlocks Serato DJ Pro when connected, you don't need a license or subscription.» · «you can DJ with just your laptop using Practice Mode, which is a free, basic version of Serato DJ Pro that doesn't require DJ hardware» | [serato.com/dj/pro](https://serato.com/dj/pro), FAQ | 27/09/2026 |
| «Serato DJ Pro supports the following music streaming services: Apple Music, Beatport, SoundCloud, Spotify, Tidal» · «Recording is not available if you: Play music from a streaming service.» | [serato.com/dj/pro](https://serato.com/dj/pro), FAQ | 27/09/2026 |
| Descarga «for Mac & PC» (título de la página); versión leída: «Serato DJ Pro 4.0.10» | [serato.com/dj/pro/downloads](https://serato.com/dj/pro/downloads) | 27/09/2026 |

### Traktor (Native Instruments)

| Qué | Dónde lo dice | Leído |
|---|---|---|
| «Traktor Pro 4 — $149.00» · «Download: available immediately» · «If you already own Native Instruments products, you might qualify for a better price, log in to see.» | [native-instruments.com/products/traktor-pro](https://www.native-instruments.com/products/traktor-pro) | 27/09/2026 |
| «Mix across four decks, including stem separation and Beatport streaming.» · «plus Beatport or Beatsource Streaming» · «Get access to two months of free streaming directly connected to Traktor Pro 4 with Beatport Pro … Only available to new Beatport users.» | misma página | 27/09/2026 |
| Preguntas de la FAQ de la página: «Why has Traktor Pro Plus been canceled?» · «Does the cancellation of Traktor Pro Plus mean Traktor is moving away from a subscription model for good?» | misma página, sección FAQ (títulos) | 27/09/2026 |
| Requisitos: «Mac — macOS 13, 14, 15 (latest update), iTunes 12 (latest update), Intel Core i5 or Apple M1, M2, M3…» · «Win — Windows 11 (latest service pack), Intel Core i5 or equivalent CPU, 4 GB RAM» | misma página, «System Requirements» | 27/09/2026 |

### VirtualDJ (Atomix)

| Qué | Dónde lo dice | Leído |
|---|---|---|
| «VirtualDJ is free for home use» · «And best of all it's free for non-professional use.» | [virtualdj.com/download](https://virtualdj.com/download/), [virtualdj.com/products/virtualdj/features.html](https://virtualdj.com/products/virtualdj/features.html) | 27/09/2026 |
| «VIRTUALDJ HOME — $4/MO — Low cost for home use · Full featured software · Only entry-level controllers · Cannot remove audio branding · Cannot be used at paid gigs» · «VDJ PRO — $19/MO — Full DJ software, no limitations … Works with every DJ controller … Can be used in public or paid gigs» · «BUSINESS PLAN — $99/MO» · «prices shown in US dollars, before taxes» | [virtualdj.com/buy](https://virtualdj.com/buy/) | 27/09/2026 |
| «MINIMUM REQUIREMENTS: Windows 10 / macOS X 10.15 · RECOMMENDED: Windows 11 / macOS 26»; descargas «Windows — VirtualDJ 2026 b9644 PC» y «MacOS — VirtualDJ 2026 b9644 MAC» | [virtualdj.com/download](https://virtualdj.com/download/) | 27/09/2026 |
| «plug & play support for over 300+ controllers» (afirmación de ellos) | [features.html](https://virtualdj.com/products/virtualdj/features.html) | 27/09/2026 |

### djay Pro (Algoriddim)

| Qué | Dónde lo dice | Leído |
|---|---|---|
| «Requires macOS 10.15 or later» (Mac) · «Requires Windows 11 or Windows 10 (version 21H1 or later)» (Windows); el pie lista «djay Pro for Mac», «djay Pro for Windows», «djay for iOS», «djay for Android» | [algoriddim.com/djay-pro-mac](https://www.algoriddim.com/djay-pro-mac), [algoriddim.com/djay-pro-windows](https://www.algoriddim.com/djay-pro-windows) | 27/09/2026 |
| «Connect your Spotify or Apple Music account to access millions of songs instantly» · «Instantly access your favorite songs from Spotify or Apple Music, dive into millions of tracks from TIDAL, SoundCloud, and Beatport, or browse your own local library» · «Spotify is now at the core of the djay Pro experience.» | mismas páginas | 27/09/2026 |
| «Whether you're a beginner or a seasoned DJ, djay Pro gives you everything you need to mix, perform, and build DJ sets» (afirmación de ellos) | mismas páginas | 27/09/2026 |

---

## Lo que NO se pudo sostener, y por eso no se publica

1. **El precio de Mixed In Key.** Su tienda declara «(Prices in ARS)» y devuelve
   pesos argentinos por geolocalización; pasarle `?currency=USD` no la cambia
   (verificado el 26/09). No hay un precio único citable desde acá, y convertir
   sería inventar. `docs/product-strategy-v2.md` dice «$58 one-time» — sin
   confirmar contra la página. **La tabla de Mixed In Key sale sin fila de
   precio**, diciendo por qué.
2. **Cuántos usuarios tiene cada uno.** DJ.Studio dice «360.000+ HAPPY USERS» y
   SetFlow «369.628+ TRACKS MANAGED / 595+ DJ LIBRARIES». Son cifras
   autoinformadas y no verificables; no entran a ninguna tabla.
3. **Calidad o exactitud de la detección de tonalidad de cualquiera de ellos.**
   Nadie publica su metodología ni una medición reproducible. Nosotros tampoco
   afirmamos la nuestra fuera del spike.
4. **Si SetFlow es de la misma empresa que `setflowdj.com`.** Aparecen los dos
   dominios; no se verificó la relación, así que se cita sólo `setflow.app`.


**Agregado el 27/09/2026 (segunda tanda):**

5. **El precio de djay Pro.** `algoriddim.com` no publica una página de
   precios (`/pricing` devuelve 404, y las páginas de producto no muestran
   cifra); el precio vive en las tiendas de Apple y Microsoft. Sin cifra citable
   desde el sitio del fabricante, **la fila de precio de djay Pro sale vacía**,
   diciendo por qué.
6. **El precio de Rekordbox con facturación mensual.** La página se leyó con el
   selector en Yearly; los precios mensuales de facturación mensual no se
   leyeron y no se publican.
7. **Cuál es «el mejor».** Ninguna página de fabricante lo sostiene y la nuestra
   tampoco: las páginas de esta tanda comparan lo que cada uno dice y dejan la
   elección al lector. Un título puede contestar la consulta sin que el cuerpo
   diga un veredicto.
8. **Cifras de popularidad.** VirtualDJ dice «190,640,460 downloads» y «#1 MOST
   POPULAR DJ SOFTWARE»; Serato, «the most popular DJ software globally»;
   Traktor, «hundreds of thousands of DJs». Son autoinformadas, mutuamente
   incompatibles y no verificables; no entran a ninguna tabla.
9. **Si VirtualDJ integra Spotify.** No se leyó una lista de servicios de
   streaming en las páginas de VirtualDJ consultadas; la fila queda como «no
   verificado» en vez de inferido.