# Transferencias internacionales y encargados

**Proyecto 3 · Privacy & Compliance · F4.** Fecha: 2026-09-11. **Revisado el 2026-10-02 (lote 16):** dónde está cada encargado, verificado; ver §2. **16/12/2026:** filas de Anthropic y Sentry corregidas por la auditoría de flujos (`auditoria-flujos-anthropic-sentry-2026-12.md`). **17/12/2026:** mapa completado proveedor por proveedor (qué recibe según el código, y la región con su fuente); Sentry y GetSongBPM **no están activos en producción**; aparece **ImprovMX**, que nadie había listado; región de Resend leída en el DNS. Ver §2 y §2.3.
Documento interno. La versión pública y abreviada es `/subprocessors`.

---

## 1. Qué cambió respecto del RoPA

El RoPA listaba **Crisp** entre los encargados, con la nota "tiene variable en
Vercel pero no se carga en el código". Verificado en esta pasada: **no hay una
sola referencia a Crisp en `app/`, `lib/`, `components/` ni `services/`**.

O sea que hoy Crisp **no es un encargado**. Que exista una variable en el
proyecto de Vercel no crea un tratamiento; lo crea el código que la usa, y no
existe. Declararlo en una página pública habría sido anunciar un flujo de datos
inexistente — un error más chico que omitir uno real, pero igual de falso.

Queda anotado: si algún día se activa, entra a la lista **en el mismo PR** que
lo activa, y `tests/subprocessors-accuracy.test.ts` está escrito para que esa
omisión se note.

---

## 2. Mapa de transferencias

Revisado el **02/10/2026** y otra vez el **17/12/2026**. Cada ubicación dice de
dónde salió; donde no se pudo leer de una fuente, dice «sin confirmar» y quién
puede confirmarlo. Todos los destinos son fuera del EEE.

**Cómo se leyó el 17/12, sin tocar datos:** el código en `main` (`72c005a`); los
**nombres** de las variables de Vercel Production con `vercel env ls production`
(nunca los valores); la cabecera `x-vercel-id` de la portada; los bundles JS
públicos de la portada; y el DNS público de `energycurve.app`. «Activo en
producción» quiere decir que la variable que lo prende está en esa lista.

| Encargado | ¿Activo en producción? | Qué recibe, según el código | Dónde, y cómo se sabe | Mecanismo | Estado del mecanismo |
|---|---|---|---|---|---|
| **Vercel** | Sí (aloja todo) | **Todo lo que viaje en un request**, y los logs de ejecución: `profileId`, `playlistId`, el mail del admin que actúa en el backstage. El país de la última visita lo deriva su edge de la IP (`last_seen_country`). Desde el 17/12 el log de fin de borrado ya no lleva el mail de la persona borrada | **EE.UU. — funciones en `iad1` (Washington D.C.).** `x-vercel-id: gru1::iad1::…` en la portada de producción, leído el 02/10 y **otra vez el 17/12**. `gru1` es el borde de CDN que atendió, no donde se procesa | DPA propio con SCC | **Sin verificar** |
| **Supabase** | Sí | **Todo el dato de la aplicación:** cuenta (mail, nombre, plan, primer contacto, última visita), sets, temas, análisis, versiones, colaboraciones, contadores de uso, pedidos de privacidad, `billing_events` | **Producción: EE.UU. — `us-east-2` (Ohio).** Leído en la consola por Robertino el 20/09 (A2.6). **Dev (`djoutoutkukpjrdgjqkb`): sin confirmar** | DPA propio | **Sin verificar** |
| **WorkOS** | Sí | Mail, contraseña (nunca pasa por nuestra base), nombre y apellido si se dieron o si vienen de Google, el user agent en cada login (`lib/auth/password-auth.ts`). Con Google, el navegador pasa por WorkOS antes de volver a la app: ve la IP. Manda los mails de código de verificación | EE.UU. según la empresa; **ubicación de los datos no releída** | DPA propio | **Sin verificar** |
| **Stripe** | Sí | Mail (`customer_email` en el checkout si todavía no hay cliente), `profile_id` en `metadata` y `client_reference_id` (`app/api/billing/checkout/route.ts`). Nombre, dirección y tarjeta los carga la persona en el checkout de Stripe: no pasan por nuestros servidores | EE.UU. según la empresa; no releído | DPA propio con SCC | **Sin verificar** |
| **PostHog** | Sí, sólo con consentimiento | `profileId` (`identify`), eventos de producto, vistas de página con la query redactada, eventos del servidor (`signup` con el método, muros de venta), y **la IP de la conexión**, porque el navegador le habla directo; PostHog la descarta desde el **17/12/2026** («Discard client IP data», proyecto 398680). Hasta ese día el ajuste estaba apagado y pudo guardarla (H-17) | **EE.UU. — `us.i.posthog.com`.** Leído en el código, en el request real del SDK (`e2e/posthog-payload.spec.ts`) y, **el 17/12, en el bundle JS de producción**: `init(…, {api_host: "https://us.i.posthog.com"})`. Ubicación física del US Cloud: no releída | DPA propio | **Sin verificar** |
| **Resend** | Sí | Dirección y contenido de cada mail: restablecer contraseña, compra, pago fallido, borrado de cuenta, pedidos de privacidad, alerta de ordenación (al admin), formulario de contacto y avisos de pedidos de privacidad (a nuestra casilla, ver la fila de Gmail) y, cuando se prenda el flag, bienvenida y recordatorio. Los códigos de verificación los manda **WorkOS**, no Resend (`sendVerificationEmail`, `lib/auth/email-verification.ts`) | **Región del dominio: São Paulo (`sa-east-1`), deducido del DNS público el 17/12:** el MX de `send.energycurve.app` es `feedback-smtp.sa-east-1.amazonses.com`, y Resend da ese registro según la región elegida al dar de alta el dominio. **Falta mirarlo en Resend → Domains** (1 min): el DNS dice dónde rebota, la consola dice la región | DPA propio | **Sin verificar** |
| **Anthropic** | Sí (`ANTHROPIC_API_KEY` en Production) | Por tema: título, artista, BPM, tonalidad y la energía calculada, numerados por posición; del set: género, contexto y curva objetivo. Ningún id ni dato de la cuenta (`tests/anthropic-payload-shape.test.ts`; detalle en `auditoria-flujos-anthropic-sentry-2026-12.md` §1) | EE.UU. según la empresa; no releído | DPA incorporado por referencia en los Commercial Terms (vigentes desde el 17/06/2025), con SCC módulos 2 y 3 «deemed executed»; sin mención al DPF. Leído el 16/12/2026 | **Leído; falta confirmar** en la consola que la cuenta está bajo esos términos |
| **Sentry** | **No.** `SENTRY_DSN` no está en Vercel Production (17/12), y sin DSN el reportero no manda nada (`lib/observability/sentry.ts`) | **Hoy, nada.** Si se activara: nombre y mensaje del error con los mails tapados, y `profileId` (seudónimo). Detalle: `auditoria-flujos-anthropic-sentry-2026-12.md` §2 | No aplica mientras no haya DSN. Si se activa, el host del DSN dice la región (`us` o `de`) | DPA por aceptar si se activa (no es automático). DPF con SCC de respaldo, leído el 16/12 | No aplica hoy |
| **GetSongBPM** | **No.** `GETSONGBPM_API_KEY` no está en Vercel Production (17/12), y sin ella la búsqueda por título no se ofrece (`services/title-lookup-service.ts`) | Si se activara: artista y título, sólo en los sets donde se prende | EE.UU. según la empresa | **Ninguno disponible** | Confirmado: no hay |
| **ImprovMX** — *fuera del código; no estaba en este mapa* | Sí, por DNS | **Todo mail que llega a `@energycurve.app`**, incluido `hello@energycurve.app`, la dirección que la política publica para contacto y **pedidos de privacidad**: remitente, contenido y adjuntos. El MX de `energycurve.app` es `mx1/mx2.improvmx.com` (DNS público, 17/12). A dónde reenvía, y quién es el destino final, no se ve desde acá | **Sin confirmar** | **Sin confirmar** | **Sin verificar** |

| **Google (Gmail)** — *fuera de la lista pública; no estaba en este mapa* | Sí: `CONTACT_INBOX_EMAIL` no está en Production, así que rige el valor por defecto del código, una casilla de Gmail | **El formulario de contacto** (nombre, mail y mensaje de quien escribe) y **los avisos de pedidos de privacidad**, mandados por Resend a esa casilla (`services/contact-service.ts`, `services/privacy-request-email-service.ts`). Posiblemente también lo que reenvíe ImprovMX | **Sin confirmar** | **Sin confirmar**: depende de si la casilla es de Gmail personal o de Workspace | **Sin verificar** |

**Crisp** sigue sin ser encargado: `NEXT_PUBLIC_CRISP_WEBSITE_ID` está en Vercel
Production, y ninguna línea del código lo carga (§1).

"Sin verificar" en la columna del mecanismo significa exactamente eso: **es
plausible que cada uno tenga SCC en sus condiciones estándar, y ninguno fue
leído ni confirmado.** Un documento de compliance que escribe "SCC ✓" sobre un
supuesto es peor que uno que deja la celda vacía, porque el vacío se completa y
el tilde no se vuelve a mirar.

### 2.1 Lo que cambió el 02/10, y por qué importa

- **Supabase dejó de ser una incógnita y pasó a ser el encargado más material.**
  Hasta el 20/09 este documento decía que la región era lo único que separaba la
  frase «Supabase (región UE)» de ser verdadera o falsa. Era falsa: la base vive
  en Ohio. Eso cambia el TIA de §3 en un punto concreto — lo que se transfiere ya
  no es «metadata de sets» en el peor caso, es **todo** lo que la app guarda.
- **Vercel y Supabase están en regiones distintas** (`iad1` y `us-east-2`). No
  cambia el mecanismo, los dos son EE.UU.; está anotado porque explica parte de la
  latencia medida en `docs/qa/carga-2026-10.md`.
- **Sentry es un encargado que nadie había listado.** El código lo usa desde el
  11/09 (`lib/observability/sentry.ts`) y no figura en `/subprocessors`, ni en el
  RoPA, ni en `tests/subprocessors-accuracy.test.ts` — que compara la página
  contra una lista escrita a mano, así que no podía notarlo. **No se agregó a la
  página pública** porque no está confirmado que esté activo en producción; si lo
  está, entra en el mismo cambio que lo confirme, con su región.
- **PostHog recibe la IP.** El evento ya no la lleva (H-17), pero la conexión sí,
  porque el navegador le habla directo. Ver la pregunta 2 de §2.2.

### 2.2 Preguntas que son legales, no técnicas

Escritas como preguntas a propósito. Este documento no las contesta y no es
asesoramiento legal.

1. Con **toda** la base en EE.UU., ¿alcanzan las SCC de los DPA estándar de
   Supabase y Vercel para el tratamiento principal del producto, o hace falta
   algo más que un TIA ligero?
2. Si PostHog **recibe** la IP en la conexión pero la descarta por un ajuste del
   proyecto, ¿la frase correcta para la política es «no la guarda»? ¿Y eso
   necesita mencionarse como transferencia de un dato personal aunque no se
   conserve?
3. Si Sentry está activo en la región `us`, ¿un reporte de error sin PII es una
   transferencia de datos personales que hay que declarar, o queda fuera?
   **Dato para esta pregunta (16/12/2026):** el reporte no lleva mail ni IP,
   pero sí `profileId`, un identificador seudónimo; el considerando 26 del RGPD
   trata lo seudonimizado como dato personal cuando el responsable puede
   reidentificarlo. La pregunta sigue siendo legal; el dato es técnico.

### 2.3 Lo que cambió el 17/12, y qué hacer con cada cosa

- **Sentry no recibe nada en producción.** No hay `SENTRY_DSN` en Production.
  Por el criterio de Crisp no se declara. El texto para el día que se active
  está preparado en un PR aparte, sin mergear (H-20, fila 8).
- **GetSongBPM tampoco está prendido en producción.** La página pública lo
  nombra como «se usa sólo en los sets donde lo activás»: no es falso, porque
  sin la clave nadie puede activarlo, pero lo describe como disponible. Queda
  anotado; no se tocó el texto legal.
- **ImprovMX y una casilla de Gmail reciben los mails que la gente nos
  escribe**, incluidos los pedidos de derechos: ImprovMX por el MX del dominio,
  Gmail por el default de `CONTACT_INBOX_EMAIL`. No estaban en el RoPA, ni en `/subprocessors`, ni en este mapa
  hasta hoy (agregados al RoPA como «sin confirmar»), porque no salen del
  código: uno está en el DNS y el otro es un valor por defecto. Decidir si se
  declara es de Robertino (fila 55); antes hay que saber a qué casilla
  reenvía ImprovMX, y si la de Gmail es personal o de Workspace.
- **Resend manda desde São Paulo**, según el DNS. La página pública dice
  «Resend (United States)», que es dónde está la empresa, y le atribuye sólo
  «restablecer contraseña y códigos de verificación», cuando hoy también manda
  los mails de compra, pago fallido, borrado y pedidos de privacidad.
  **Propuesta, no aplicada** (texto legal, fila 9): «Resend (United States;
  our email is sent from its São Paulo region) — transactional email: password
  resets, purchase and payment receipts, account deletion and privacy request
  notices, and replies to the contact form. Receives your address and the
  message, nothing else.» / «Resend (EE.UU.; nuestros mails salen de su región
  de São Paulo) — mails transaccionales: restablecer contraseña, compras y
  pagos, avisos de borrado de cuenta y de pedidos de privacidad, y respuestas al
  formulario de contacto. Recibe tu dirección y el mensaje, nada más.»

## 3. TIA ligero (Transfer Impact Assessment)

No es un TIA formal de los que pide una autoridad para un tratamiento de alto
riesgo: es el análisis proporcionado a lo que este producto realmente transfiere.

**Qué se transfiere, en el peor caso para el titular:** su dirección de mail, el
nombre si lo cargó, la metadata de los sets que armó (títulos, artistas, BPM,
tonalidad) y su estado de suscripción. **No** se transfiere audio, ni ubicación,
ni datos de categoría especial del Art. 9, ni nada que permita inferirlos con
alguna fiabilidad.

**Riesgo del país de destino (EE.UU.):** el problema conocido es el acceso
gubernamental bajo FISA 702 y EO 12333, que fue lo que tumbó Privacy Shield en
*Schrems II*. Aplicado a este caso concreto:

- Los proveedores de arriba son *electronic communication service providers*
  alcanzables por 702 en principio.
- Lo que podría obtenerse de EnergyCurve mediante ese acceso es **la lista de
  temas que un DJ pensaba pasar en una fiesta**. No es información de interés
  para inteligencia de señales bajo ningún criterio razonable.
- El dato con verdadero potencial de daño en la pila es el de pago, y ese vive
  en Stripe, donde el régimen de cumplimiento (PCI, SAQ-A) es considerablemente
  más estricto que el nuestro.

**Conclusión:** el riesgo residual es bajo, y la medida que más lo reduce **no
es contractual sino arquitectónica** — el audio nunca sale del dispositivo, así
que la grabación, que es lo único verdaderamente sensible que un DJ nos confía,
nunca es transferible por nadie.

**Lo que sigue haciendo falta igual:** un riesgo bajo no reemplaza el mecanismo.
Hacen falta los DPAs firmados y las SCC verificadas, y eso es el punto 4.

---

## 4. Lo que hay que hacer, y cómo

Las cuatro son de Robertino porque requieren entrar a cuentas y aceptar
contratos. El orden es por lo que desbloquean.

1. ~~**Confirmar la región de Supabase.**~~ **Hecho el 20/09 (A2.6): `us-east-2`,
   Ohio.** La frase «región UE» ya se había sacado de la política y no vuelve.
   Quedan para confirmar en consola: la región del dominio de **Resend** (el DNS
   dice São Paulo, 17/12), la región de la base de **dev**, e **ImprovMX**. El
   `SENTRY_DSN` ya está contestado: no está en Production (17/12).

   **Lista corta para Robertino, del 17/12** (qué mirar, dónde, cuánto lleva):

   | Qué | Dónde | Tiempo |
   |---|---|---|
   | Región del dominio de envío | Resend → Domains → `energycurve.app` → Region. Esperado: São Paulo, por el DNS | 1 min |
   | A dónde reenvía `hello@` y los demás alias | ImprovMX → dominio `energycurve.app` → Aliases. Anotar el destino (otro proveedor de mail, que también sería un destino) | 3 min |
   | Dónde guarda ImprovMX los mails y si tiene DPA | Su página legal o su panel de cuenta | 10 min |
   | Región de la base de dev | Supabase → proyecto `djoutoutkukpjrdgjqkb` → Project Settings → General | 1 min |
   | ~~Que «Discard client IP data» está prendido~~ | **Prendido el 17/12/2026** por Robertino (estaba apagado) | — |
   | Que la cuenta de Anthropic está bajo los Commercial Terms | console.anthropic.com → Settings de la organización (ya es la fila 7) | 5 min |
   | Ubicación de datos de WorkOS y Stripe | La página de subencargados o el DPA de cada uno, al aceptarlo (fila 7) | 10 min |
   | Sentry | Nada que mirar mientras no se active. Si se activa: el host del DSN dice `us` o `de` | — |
2. **Aceptar o firmar el DPA de cada proveedor.** Los seis grandes lo tienen
   autoservicio: Vercel (Settings → Legal), Supabase (Settings → Legal),
   Stripe (Settings → Compliance), WorkOS y Resend (soporte), PostHog
   (Settings → Data management). Anotar fecha y versión de cada uno en la tabla
   del punto 2.
3. **Verificar el mecanismo, no asumirlo.** Para cada uno, chequear si el DPA
   incorpora SCC por referencia o si el proveedor está en la lista del EU-US
   Data Privacy Framework (dataprivacyframework.gov, buscable por nombre).
   Reemplazar "Sin verificar" por el mecanismo y la fecha.
4. **Decidir qué hacer con GetSongBPM.** Es el único sin DPA posible: API
   gratuita con backlink obligatorio y sin entidad contractual del otro lado.
   Tres salidas, y hay que elegir una: (a) dejarlo como está — opt-in por set,
   solo artista y título, declarado en `/subprocessors`; (b) sacarlo; (c)
   reemplazarlo por un proveedor con DPA. Hoy (a) es lo que está implementado y
   declarado, que es defendible mientras siga siendo una decisión y no un olvido.

---

## 5. Aviso de cambios en la lista

El Art. 28(2) pide dar al responsable la chance de oponerse a un sub-encargado
nuevo. Acá el responsable es StageLink LLC y los titulares son consumidores, así
que lo que corresponde es transparencia, no un derecho de veto contractual.

Mecanismo, que es el más barato que funciona: `/subprocessors` lleva la fecha de
`UPDATED` en `lib/content/legal-copy.ts`, y la convención del archivo ya dice que
esa fecha se mueve en el mismo cambio que edita cualquier documento. Sumar un
encargado sin mover la fecha deja la página mintiendo sobre su propia vigencia.

No hay notificación proactiva por mail y no se promete ninguna. Prometer un
aviso que nadie va a mandar es peor que no prometerlo.
