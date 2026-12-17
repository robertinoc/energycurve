# Auditoría de seguridad — hallazgos, septiembre 2026

Primera pasada de ejecución del proyecto *2. Auditoría de Seguridad*. Base:
`main` @ `d45ec1d` más la rama `claude/qa-plan-2026-09`. Fecha: 11/09/2026.

**Reglas de ejecución respetadas:** contra producción solo lectura pasiva y sin
sesión (cabeceras, TLS, robots, `/api/health`). Todo lo que escribe corrió en
local contra Supabase de dev.

---

## El plan estaba escrito para otro producto

Las 43 tareas hablan de medidores, empresas de servicios públicos, buckets
públicos, KMS propio y alcance PCI completo. EnergyCurve no tiene nada de eso:
no hay object storage, el cifrado en reposo lo gestiona Supabase, y el pago es
Stripe Checkout hospedado, lo que deja el alcance PCI en SAQ-A.

Lo que el plan **no** ve, y es donde está el riesgo real de este producto:

1. El limitador de tasa vive en memoria del proceso, así que en serverless el
   límite es por instancia y se reinicia en cada arranque en frío.
2. La service-role key es el único camino a la base. RLS está activo con cero
   políticas, que es denegar-por-defecto para `anon`, pero la app entera pasa por
   una llave que saltea RLS por diseño. Un compromiso de esa llave es total.
3. Los tokens de `/c/` no se pueden revocar de a uno ni expiran.
4. El panel de administración no tiene MFA y su lista de admins tiene un mail
   hardcodeado como fallback.
5. Se mandan datos a Anthropic y a GetSongBPM.
6. Las invitaciones a sets compartidos no requieren aceptación.
7. Documentos XML de 12 MB se parsean del lado del servidor.

---

## Lo que se verificó y está bien

No todo hallazgo es un problema; decir qué resistió importa tanto como decir qué no.

| Qué | Resultado |
|---|---|
| TLS en producción | TLSv1.3, AEAD-CHACHA20-POLY1305, certificado válido |
| HSTS | Presente, `max-age=63072000` |
| `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` | Los cuatro servidos |
| `X-Powered-By` | Desactivado |
| Supabase REST sin key | 401. La postura de denegar-por-defecto aguanta desde afuera |
| Secretos en el historial de git | **Ninguno.** Escaneo de todo `git log --all -p` buscando claves live, ids de AWS, tokens de GitHub y Slack, y cabeceras de clave privada. El único `.env` que se commiteó alguna vez es `.env.example` |
| Firma de webhooks de Stripe | Verificada sobre el cuerpo crudo, con idempotencia por clave primaria. Probado con el SDK real |
| Licencias de producción | 409 MIT, 27 ISC, 13 Apache-2.0. **Sin AGPL ni GPL** |

---

## Hallazgos

### S-01 · Bypass de middleware en Next.js, en el mecanismo que protege todas las rutas privadas
**Severidad: alta. CORREGIDO.**

16.2.3 traía bypass de middleware en App Router (CVSS 8,1 por inyección en
parámetros de ruta dinámica; 7,5 por rutas de segment-prefetch), SSRF en server
actions (8,6) y una ejecución remota de código crítica en la API de optimización
de imágenes.

La protección de rutas de este producto **es** `proxy.ts`. Un bypass ahí es un
bypass de autenticación.

Subido a 16.3.4, que no es un salto mayor, y verificado contra la suite completa
en vez de darlo por bueno: typecheck limpio, 1.512 tests, build y E2E.

> **16/12/2026.** `next` está en 16.3.8 desde el lote 19 (la RCE de `next/og`),
> y `tests/security-closures.test.ts` fija el piso en el lockfile. Hay una
> crítica **nueva** en `next` ≤ 16.4.4: es S-10, reabierto.

### S-02 · Expansión de entidades en el parser de XML, en el camino de import
**Severidad: alta. CORREGIDO, con doble protección.**

`fast-xml-parser` 5.9.3: declaraciones DOCTYPE repetidas reinician el límite de
expansión de entidades, que es justo el mecanismo que hacía de billion-laughs un
problema resuelto.

Subido a 5.11.1. Y además una guarda propia (`lib/playlists/xml-guard.ts`),
porque el límite interno de una librería está a un CVE de ser lo que falló. La
guarda rechaza DOCTYPE, declaraciones de entidad, instrucciones de procesamiento
que no sean la declaración XML, y anidamiento de más de 40 niveles, **antes** de
que el parser construya nada.

Los tests que más importan son los que prueban que **no** rechaza archivos
honestos: un `<` dentro del valor de un atributo (rutas tipo
`weird <name>.aiff`), comentarios y CDATA llenos de `<`, 500 tracks
auto-cerrados, y un árbol de carpetas más profundo que el de cualquier DJ.
Rechazar una librería real sería peor que el ataque.

### S-03 · El formulario de contacto copiaba los mensajes de la gente a los logs
**Severidad: media. CORREGIDO.**

Registraba nombre, dirección de mail, **el texto completo del mensaje** e IP en un
log de aplicación sin política de retención, sin capa de redacción y sin control
de acceso más allá del panel de hosting. Alguien escribiendo por un problema de
facturación, o citando un setlist privado, tenía eso duplicado en un lugar donde
nadie pensaría en buscar sus datos, y nada lo borraba nunca. La política de
privacidad tampoco lo menciona.

Ahora: identificador de referencia, timestamp, longitud del mensaje y del nombre,
y el **dominio** del mail. Alcanza para distinguir un mensaje real de una avalancha
de bots y para responder "¿llegó?" cuando falla el envío.

Hay un test que verifica que el nombre del local, la dirección, el cuerpo y la IP
no aparecen en el log, porque "agreguemos el mensaje al log para poder debuggear"
es un cambio razonable que alguien va a volver a proponer.

> **16/12/2026.** El test miraba el log del servicio. La ruta tenía dos líneas
> propias con la IP (`contact.rate_limited` y `contact.submission_failed`):
> sacadas, con un test en `tests/api-contact.test.ts` que agota el límite y la
> busca en todo lo logueado.

### S-04 · No había Content-Security-Policy
**Severidad: media. PARCIALMENTE CORREGIDO — va en modo reporte, y desde el 16/12/2026 reporta a algún lado.**

Ahora se sirve una CSP en `Report-Only`. No es tibieza: una política que le falta
una directiva tira el sitio abajo, y no hay forma de saber que le falta una sin
mirar tráfico real. En modo reporte toda violación se ve en la consola sin romper
nada, y pasar a enforcement es editar una palabra.

`script-src` y `style-src` permiten `'unsafe-inline'` por una razón estructural:
Next inlinea su propio bootstrap y el payload RSC, y `lib/seo.ts` renderiza
cuatro bloques JSON-LD. El arreglo limpio es un nonce por request, lo que obliga a
leer el request en el layout raíz, lo que saca a **todas** las páginas del
renderizado estático. Doce rutas de marketing prerenderizan hoy.

**Queda pendiente:** mirar los reportes durante un par de semanas y después pasar a
enforcement.

> **16/12/2026.** Hasta hoy no había reportes que mirar: la política no tenía
> `report-uri` ni `report-to`, así que cada violación quedaba en la consola del
> navegador que la causaba. Ahora tiene los dos, y `/api/csp-report` loguea
> cada una como `csp.violation` con la directiva, el origen bloqueado y la forma
> de la ruta — nunca el token de `/c/`, la IP ni el user agent
> (`lib/http/csp-report.ts`, `tests/csp-report.test.ts`). Lo pendiente empieza
> a contar desde el deploy.

### S-05 · HSTS no cubre subdominios, y el panel de admin es un subdominio
**Severidad: media. NO CORREGIDO — necesita tu decisión.**

Producción sirve `max-age=63072000` sin `includeSubDomains` y sin `preload`. El
panel de administración vive en `backstage.energycurve.app`, que por lo tanto no
queda cubierto.

No lo cambié por mi cuenta y quiero ser explícito sobre por qué: **los navegadores
cachean HSTS, en este caso por dos años.** Agregar `includeSubDomains` fuerza HTTPS
en todo subdominio presente y futuro, y si alguno alguna vez necesita servir HTTP,
no se puede revertir esperando: hay que esperar a que expire en cada navegador que
lo vio. Es una decisión que se toma una vez y se vive dos años.

Mi recomendación es agregarlo: todo lo que tenés está en Vercel sobre HTTPS, y
Resend usa registros DNS, no HTTP. Pero es tuya.

> **Corrección del 16/12/2026.** "Por lo tanto no queda cubierto" era
> impreciso. HSTS se aplica al host que lo manda, y `backstage.energycurve.app`
> manda el suyo (`max-age=63072000`, leído ese día): para un navegador que ya lo
> visitó por HTTPS, el panel está cubierto. Lo que `includeSubDomains` agrega es
> la **primera** visita y los subdominios que no mandan nada. Y pesa más que en
> septiembre: desde el 06/10 la cookie de sesión vive en `.energycurve.app`
> (`WORKOS_COOKIE_DOMAIN`), así que todo subdominio es parte del perímetro de la
> sesión. La recomendación no cambia; el argumento, sí.

### S-06 · El limitador de tasa vivía en memoria del proceso
**Severidad: media. CORREGIDO.**

`lib/rate-limit.ts` guardaba los buckets en un `Map` a nivel de módulo. En Vercel
eso significa que el límite es **por instancia** y se reinicia en cada arranque en
frío. Los límites que importaban: reset de contraseña 5/15min (anti-enumeración y
anti-bombardeo de mails), contacto 5/10min, y el ordenamiento con IA 6/5min, que
es el que cuesta plata por llamada. **El límite que anunciábamos no era el que
aplicaba.**

Resuelto con estado compartido en Postgres: `services/rate-limit-service.ts` y la
migración `0029_rate_limit_buckets.sql`. La parte pura —alineación de ventana y
forma del resultado— se queda en `lib/rate-limit.ts`, donde se testea sin base.

Dos cosas del arreglo que conviene tener escritas:

- **Las ventanas se alinean a la época.** La ventana vieja arrancaba cuando una
  instancia veía la primera request, así que dos instancias calculaban dos
  expiraciones distintas para la misma clave y ninguna podía ser la autoridad —
  esa ventana no es compartible ni en principio. Ahora todas flooran el reloj
  igual y caen en el mismo bucket sin coordinarse.
- **El compromiso queda dicho y no descubierto después:** una ráfaga a caballo de
  un borde puede alcanzar 2× el límite entre dos ventanas adyacentes. Es el mismo
  compromiso que ya hacía la versión en memoria, y está bien para límites de "no
  martilles esto". No estaría bien para una cuota de facturación, y por eso las
  cuotas mensuales viven en `feature_usage` con período de calendario.

**Depende de que la migración `0029` esté aplicada.** Ver S-16.

> Este hallazgo estuvo reportado acá como *"NO CORREGIDO — requiere
> infraestructura"* después de haberse corregido. Lo encontró el registro de
> remediación del 21/09/2026 al citar la evidencia de cada fila, y está anotado
> en su sección 4 en vez de arreglado en silencio: es la sexta vez que esta
> auditoría encuentra prosa afirmando algo falso, y la clase de error fue la
> misma las seis veces.

### S-07 · Los links públicos de curva no se pueden revocar ni expiran
**Severidad: baja. NO CORREGIDO — decisión de producto.**

`/c/[token]` usa un HMAC sin estado sobre el id de la playlist. No hay revocación
por link: rotar `CURVE_SHARE_SECRET` invalida **todos** a la vez. Tampoco expiran.

La página no muestra el tracklist ni el dueño, así que lo que se filtra es la forma
de un set. Bajo, pero vale saberlo antes de promocionar la función.

### S-08 · El panel de administración no tiene MFA y tiene un admin hardcodeado
**Severidad: media. NO CORREGIDO — requiere decisión. Dos de sus cuatro partes, corregidas: la auditoría (S-14) y el rate limiting (16/12/2026).**

`lib/backstage/config.ts` usa una lista blanca de mails desde
`BACKSTAGE_ADMIN_EMAILS`, con un fallback hardcodeado en el código fuente para
cuando la variable no está. Si esa variable alguna vez queda vacía en producción,
esa cuenta pasa a ser admin en silencio.

No hay MFA en ningún lado, incluido el panel que puede suspender y borrar
usuarios. WorkOS lo soporta. Tampoco hay tabla de auditoría de acciones de admin:
queda solo en `logInfo` a stdout. Y `/api/backstage/*` no tiene rate limiting.

> **Estado al 16/12/2026.** La tabla de auditoría existe y corre (S-14, con la
> migración 0027 aplicada en los dos proyectos). El rate limiting, desde hoy:
> 30 escrituras por admin cada 10 minutos, compartidas entre todas las rutas de
> backstage que escriben (`lib/backstage/write-guard.ts`). Siguen abiertas la
> variable `BACKSTAGE_ADMIN_EMAILS` en producción —que no se puede ver desde
> afuera— y la MFA (S-17).

### S-09 · Una dependencia LGPL transitiva
**Severidad: informativa.**

`@img/sharp-libvips-darwin-arm64@1.3.3`, LGPL-3.0-or-later, entra transitivamente
por la optimización de imágenes de Next. Es un binario nativo enlazado
dinámicamente, que es el caso estándar y de bajo riesgo, y **no llega al
navegador** — que es donde `AGENTS.md` pone la restricción dura.

Vale declararlo en el data room de due-diligence en vez de que lo encuentre un
comprador. El resto son 409 MIT, 27 ISC y 13 Apache-2.0. Sin AGPL ni GPL.

### S-10 · Quedan 18 vulnerabilidades transitivas
**Severidad: alta desde el 16/12/2026. CORREGIDO otra vez con #348.**

Después de los dos bumps: 0 críticas, 7 altas, 8 moderadas, 3 bajas. Las que
quedan son transitivas y casi todas del toolchain (browserslist, postcss,
js-yaml, @babel/core), no de algo que atienda un request.

`npm audit --audit-level=high` quedó en el CI como **advisory y no bloqueante**, a
propósito: un aviso nuevo en una dependencia transitiva bloquearía todos los PRs
sin relación hasta que alguien río arriba publique un fix, y un gate que hay que
saltear para shipear deja de leerse.

> **Reabierto el 16/12/2026.** En octubre (lote 20) `npm audit --omit=dev`
> quedó en 0 (`dependencias-2026-10.md`). El 16/12 da 6: **1 crítica** (`next`
> ≤ 16.4.4, RCE en optimización de imágenes con SVG), 3 altas (`zod`, `ws`,
> `dompurify`) y 2 moderadas (`fast-xml-parser` ≤ 5.12.0, DoS cuadrático;
> `semver`). **Cerrado otra vez con #348**: `next` 16.4.6, `zod` 4.6.7,
> `fast-xml-parser` 5.12.1, producción de nuevo en 0. Detalle en
> `dependencias-2026-12.md`; estado en `remediation-register.md`, «Corregidos».

---

## Lo que falta para cerrar el proyecto

- **Las pruebas activas de IDOR, XSS y escalamiento de privilegios necesitan las
  tres cuentas de prueba.** La capa de servicios ya tiene tests de aislamiento de
  datos, pero eso es el límite lógico, no el ejercicio contra la app corriendo.
- **El tabletop de respuesta a incidentes** y el procedimiento de notificación de
  brechas a 72 horas, compartido con el proyecto de Privacy.
- **Lo que exige dashboards y es tuyo:** región de Supabase, backups y PITR,
  alcance de los secretos por entorno en Vercel, protección de deploys de preview,
  y MFA en WorkOS de producción.


---

## F1 · IDOR y control de acceso a nivel de objeto — 11/09/2026

**Veredicto: no se encontró ningún IDOR.** Se auditaron las 24 server actions y
las 32 funciones de servicio que reciben el id de un objeto. Todas las lecturas y
escrituras sobre objetos ajenos están cerradas por una de tres vías:

| Vía | Ejemplo |
|---|---|
| La consulta filtra por dueño | `getOwnedPlaylist(profileId, playlistId)`, usado por las 14 mutaciones de playlist y track |
| Una fila de colaborador | `getSharedPlaylist` exige `set_collaborators(playlist_id, invited_email)` antes de cargar nada |
| Una firma HMAC | `app/c/[token]` verifica el token antes de resolver el id |

Dos comprobaciones que valen más que el veredicto:

- **`releaseEditLock` y `touchEditLock` escriben con `.eq("edit_lock_holder", profileId)`**, así que sólo se puede soltar o renovar un turno que se tiene. No hace falta un chequeo previo porque la condición *es* el chequeo.
- **`takeEditLock` llama `mayHoldLock` y además hace el UPDATE condicional.** Dos que corren por el mismo lock libre pasan el primero; sólo uno pasa el segundo.

### Lo que sí hay que arreglar: el control vive en los llamadores y nada lo sostenía

Tres funciones **no verifican acceso por sí mismas** a propósito, porque lo que
hace de dueño está en el call site: `getPlaylistWithTracksById`, `listSuggestions`
y `getLockState`. Es un diseño correcto — un chequeo que se puede desactivar
desde un call site termina desactivado en todos — pero convierte la propiedad de
seguridad en una propiedad de *quién llama*, y eso no estaba sostenido por nada.

Ya se había corrido: `getPlaylistWithTracksById` llevaba escrito **"the only
caller is the signed-link route"** cuando hacía rato que existía un segundo
llamador en `collaboration-service`. Ese segundo llamador chequea acceso, así que
no hubo vulnerabilidad. Lo que falla es el comentario, y el comentario es
exactamente lo que lee el próximo antes de agregar un tercero.

**Remediación:** `tests/object-access-callers.test.ts` fija la lista de llamadores
de las tres, cada uno con la razón por la que es seguro. Agregar un llamador
ahora obliga a escribir qué hace de dueño ahí, o a pasar por una función que
filtre por usuario. El test se verificó rompiéndolo: un llamador nuevo lo pone en
rojo.

**Contexto que hace que esto pese.** RLS está activo con cero políticas y toda la
app llega a la base por la service-role key. La base concede todo; estas
funciones *son* el control de acceso. No hay una segunda línea debajo.

---

## Revisión del 16/12/2026

Hecha desde `remediation-register.md`, que es el resumen de este informe y de
`rbac-matrix.md`. Lo que cambia acá, además de las notas fechadas de cada
hallazgo:

- **S-16 y S-18 ya no dependen de nadie** (están en `rbac-matrix.md`): las
  migraciones 0027 a 0029 corren en los dos proyectos desde el 22/09, y
  `/api/cron/retention` responde 401 sin el bearer, que sólo pasa con
  `CRON_SECRET` seteado (leído otra vez el 16/12).
- **S-12 estaba cerrado a medias.** La ruta de backstage que manda mails a
  clientes (06/10) llegó sin chequeo de origen ni de uuid. Arreglada, con un
  test que enumera desde el disco todas las rutas de backstage que escriben.
- **Lo que este informe pedía "para cerrar el proyecto"** (las pruebas activas
  con tres cuentas, el tabletop, los dashboards) sigue igual: nada de eso se
  hizo.
