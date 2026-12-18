# Registro de remediación — antes, después, y con qué se prueba

> **Qué es esto.** Un registro de cierre, hallazgo por hallazgo, de los
> dieciocho que produjo la auditoría interna de septiembre de 2026: severidad,
> explotabilidad real, qué había antes, qué hay ahora, y **con qué archivo o
> test se comprueba**. Es lo que un data room pide cuando pregunta "¿esto se
> arregló, o se anotó?".
>
> **Qué NO es.** No es un informe de pentest, y el registro no lo disimula:
> **no hubo pentest.** Tampoco hubo verificación contra cuentas reales, que es
> el bloqueante abierto desde la fase F3 del plan de pruebas. Las cuatro tareas
> de la fase F7 de Seguridad que dependen de un pentest —ejecutarlo, priorizar
> *sus* hallazgos, remediarlos y re-testearlos— **siguen abiertas**. Este
> documento cierra las dos que no dependían de él: la priorización de los
> hallazgos que sí existen, y el registro de evidencia de cierre.
>
> Escrito el 21/09/2026, a partir de
> [`findings-2026-09.md`](findings-2026-09.md) y
> [`rbac-matrix.md`](rbac-matrix.md), que son las fuentes y siguen siendo el
> detalle. Acá está la vista de una sola pantalla.
>
> **Revisado el 16/12/2026** contra el código de `main`, la suite, el historial
> de PRs y lo que producción sirve por HTTP público. Qué cambió y por qué está
> en la sección 6; la tabla de lo que queda, en la 7.

---

## 1 · El resumen en tres números

**18 hallazgos · 13 corregidos · 0 reabiertos · 4 abiertos por decisión o
infraestructura · 1 que depende de un panel.** Aparte, **G-3** (la restauración
de backups), que no es de esta auditoría y sigue abierta.

El 21/09 este párrafo decía «11 corregidos · 3 abiertos por decisión · 4 de
panel», que suma 18 sólo contando G-3, que no es uno de los dieciocho, y
dejando afuera a S-08, que estaba en la tabla de decisión. Desde el 16/12
`tests/remediation-register.test.ts` cuenta las filas de cada tabla y las
compara con estos números.

Y una cosa que conviene decir con precisión, porque es lo que más le importa a
quien lee esto y también lo más fácil de exagerar:

> **De los dieciocho, dos eran caminos que un desconocido podía recorrer desde
> internet** —S-01, el bypass de middleware de Next.js, y S-02, la expansión de
> entidades del parser de XML— **y los dos están corregidos con doble
> protección.** Los otros dieciséis son de otras tres clases: defensa en
> profundidad ausente, rastro de auditoría insuficiente, y datos personales
> donde no correspondía. Ninguna de esas tres necesita un atacante para ser un
> problema, y ninguna es un agujero por el que entrar.
>
> **Lo que esta afirmación no cubre:** que no exista un camino que la auditoría
> no miró. Eso no lo puede decir una auditoría hecha por quien escribió el
> código, y es exactamente para lo que existe un pentest. **Y no cubre lo que
> apareció después:** el 16/12/2026 `npm audit --omit=dev` reporta una crítica
> nueva en `next` (≤ 16.4.4) y dos moderadas en `fast-xml-parser` (≤ 5.12.0),
> los mismos dos paquetes de S-01 y S-02. Los arreglos de septiembre siguen en
> pie; lo nuevo fue S-10, que se reabrió ese día y volvió a cerrarse con #348
> (`next` 16.4.6, `fast-xml-parser` 5.12.1).

---

## 2 · Cómo está priorizado, y por qué no es una lista de CVSS

La fase pedía priorizar "por severidad y explotabilidad, con CVSS más contexto
de negocio". Se hizo, con una corrección al método que vale escribir:

**Para nueve de los dieciocho, la explotabilidad no es la dimensión
relevante.** Un rastro de auditoría que dura un día (S-14) no se explota: falla
solo, seis semanas después, cuando alguien pregunta quién borró una cuenta que
estaba pagando. Un log con el texto de los mensajes de la gente (S-03) es una
brecha de datos personales **sin que nadie ataque nada**. Forzar esos a una
escala de explotabilidad los hunde al fondo de la lista, que es justo donde no
tienen que estar.

Así que el orden es por **consecuencia × probabilidad de que la consecuencia
ocurra**, y cada fila dice cuál de las dos la pone donde está:

| Prioridad | Hallazgos | Qué los junta |
|---|---|---|
| **P1 — camino abierto** | S-01, S-02 | Explotables desde afuera, con CVE público. Probabilidad alta por existir el exploit, consecuencia alta por lo que protegen |
| **P2 — la consecuencia llega sola** | S-03, S-14, S-06 | No hace falta atacante: un log que nadie borra, un rastro que expira, un límite que no limita |
| **P3 — control irreversible sin segunda barrera** | S-08, S-16, S-18 | El panel que borra cuentas, y los controles escritos que no corrían |
| **P4 — defensa en profundidad ausente** | S-04, S-05, S-12 | Su ausencia no es explotable por sí misma; su presencia es lo que contiene el error de otro |
| **P5 — corrección y deuda** | S-13, S-15, S-07, S-17 | Reales, acotados, y ninguno con impacto sobre datos de terceros |
| **Informativo** | S-09, S-10 | Licencias y vulnerabilidades de dependencias, con veredicto escrito. S-10 se reabrió el 16/12 y volvió a cerrarse con #348: ver Corregidos |

---

## 3 · El registro

> **Sobre dos identificadores.** `findings-2026-09.md` numera S-01 a S-10 y
> `rbac-matrix.md` numera S-12 a S-18: **S-11 nunca se asignó**, y la integridad
> del pipeline de build —que fue un hallazgo real, con nueve mutaciones
> verificadas— quedó sin número. Este registro se lo asigna. El otro hueco es al
> revés: la restauración de backups no es un hallazgo de esta auditoría sino la
> brecha del Art. 32(1)(c), y ya tiene identificador propio (**G-3**) en el
> informe de consolidación. Se usa ése en vez de inventarle un S-19, porque dos
> numeraciones para lo mismo es cómo una lista de pendientes empieza a tener
> filas duplicadas.

**Cómo leer la columna PR.** El número del PR que llevó el arreglo a `main`,
sacado de `gh api repos/robertinoc/energycurve/commits/<sha>/pulls` sobre el
commit que creó el archivo de evidencia. Donde el cierre fue una acción en una
consola, la columna lo dice. "Corregido" sigue significando "en `main`": ver la
sección 5.

### Corregidos

| # | Hallazgo | Severidad | Antes | Después | Evidencia | PR | Cómo se verificó el arreglo |
|---|---|---|---|---|---|---|---|
| **S-01** | Bypass de middleware en Next.js | Alta | 16.2.3, con bypass de middleware en App Router (CVSS 8,1 / 7,5), SSRF en server actions (8,6) y una RCE crítica en optimización de imágenes. **La protección de rutas de este producto es `proxy.ts`**, así que un bypass ahí es un bypass de autenticación | 16.3.4 en septiembre; **16.3.8** desde el lote 19, que además cerró la RCE de `next/og` | `package-lock.json`, `proxy.ts`, `tests/protected-routes.test.ts`, `tests/security-closures.test.ts` | #181; #280 (16.3.8) | Suite completa contra el salto de versión: typecheck, 1.512 tests, build y E2E en cuatro navegadores. **Desde el 16/12 un test fija el piso** (16.3.6) leyendo el lockfile: antes la evidencia citada era `package.json`, que habría seguido "probando" el arreglo después de un downgrade. ⚠️ Ver S-10: hay una crítica nueva en `next` ≤ 16.4.4 |
| **S-02** | Expansión de entidades en el parser de XML | Alta | `fast-xml-parser` 5.9.3: DOCTYPE repetidos reinician el límite de expansión. Es el parser de los imports de Rekordbox y Traktor, **del lado del servidor**, sobre documentos de hasta 12 MB | 5.11.1 **más** una guarda propia que rechaza DOCTYPE, declaraciones de entidad, instrucciones de proceso y anidamiento >40 **antes** de que el parser construya nada | `lib/playlists/xml-guard.ts`, `tests/xml-guard.test.ts`, `tests/security-closures.test.ts` | #181 | Los tests que más pesan son los de falsos positivos: `<` dentro de un valor de atributo, comentarios y CDATA llenos de símbolos, 500 tracks auto-cerrados. **Rechazar una librería real sería peor que el ataque.** Piso de versión fijado por test desde el 16/12. ⚠️ Ver S-10: dos avisos de DoS cuadrático nuevos en ≤ 5.12.0, que la guarda no cubre porque no son de entidades |
| **S-03** | El formulario de contacto copiaba los mensajes a los logs | Media | Nombre, dirección, **el texto completo del mensaje** e IP, en un log sin retención, sin redacción y sin control de acceso | Identificador, timestamp, longitudes, y el **dominio** del mail | `services/contact-service.ts`, `tests/contact-pii.test.ts`, `tests/api-contact.test.ts` | #181; completado en este PR | Un test verifica que el cuerpo, la dirección, la IP y el nombre del local **no aparecen** en el log del servicio. **Completado el 16/12:** la ruta seguía poniendo la IP en dos líneas propias (`contact.rate_limited` y `contact.submission_failed`). Sacadas, con un test que agota el límite y busca la IP en todo lo que se logueó; se verificó volviéndola a poner |
| **S-06** | El limitador de tasa vivía en memoria del proceso | Media | Un `Map` a nivel de módulo: en Vercel el límite era **por instancia** y se reiniciaba en cada arranque en frío. "Tres exports por hora" significaba tres por instancia. Los tres que más importaban —reset de contraseña, contacto y ordenamiento con IA— eran orientativos | Estado compartido en Postgres, con **ventanas alineadas a la época** para que dos instancias floreen el reloj igual sin coordinarse | `lib/rate-limit.ts`, `services/rate-limit-service.ts`, `supabase/migrations/0029_rate_limit_buckets.sql`, `tests/rate-limit.test.ts` | #206, #210 | El compromiso queda **escrito en vez de descubierto después**: una ráfaga a caballo de un borde puede alcanzar 2× el límite entre dos ventanas. La 0029 está aplicada en los dos proyectos (S-16) |
| **S-12** | El chequeo de origen estaba repartido al revés | Media | `isTrustedOrigin` existía en **un solo lugar**: el formulario de contacto, que es público. Los endpoints autenticados que **suspenden y borran cuentas** no lo tenían | Vive en un módulo y lo usan **todas** las rutas de backstage que escriben, más el contacto | `lib/http/trusted-origin.ts`, `tests/api-contact.test.ts`, `tests/backstage-rbac.test.ts`, `tests/backstage-write-guards.test.ts` | #190; completado en este PR | **Reabierto y cerrado el 16/12.** Se cerró en septiembre como "lo usan los tres". El 06/10 llegó un cuarto endpoint, `users/[id]/message` (#276, mandar un mail a un cliente desde el panel), **sin** el chequeo, y nada lo notó porque el test nombraba sus rutas. Ahora el test lee del disco todos los handlers que escriben bajo `app/api/backstage/` y exige el chequeo en cada uno; se verificó quitándolo |
| **S-13** | Un id malformado devolvía 500 | Baja | `/api/backstage/users/not-a-uuid` llegaba a Postgres, que respondía `22P02`, que se convertía en throw fuera de todo `try` | Valida la forma antes de consultar: 404 sin tocar la base, en las tres rutas | `app/api/backstage/users/[id]`, `lib/backstage/write-guard.ts`, `tests/backstage-rbac.test.ts`, `tests/backstage-write-guards.test.ts` | #190; completado en este PR | El registro citaba `tests/backstage-users.test.ts`, que prueba la agregación de la tabla de usuarios y **no** la validación; el test real es «answers 404 for a malformed id» en `backstage-rbac`. Y la ruta de mensajes tampoco validaba: completada el 16/12 con su test |
| **S-14** | El rastro de auditoría duraba lo que el log | Media | Suspender y borrar son las dos cosas irreversibles que el producto puede hacerle a un cliente, y el único registro era un `logInfo` a stdout. Vercel retiene logs **un día** en Hobby, y ninguno es consultable por "quién borró esta cuenta" | Tabla `admin_audit_log`, mostrada en el panel al lado de la tabla desde la que se ejecuta la acción | `supabase/migrations/0027_admin_audit_log.sql`, `services/admin-audit-service.ts`, `tests/backstage-admin-actions.test.ts` | #190, #220 | Tres decisiones explícitas en la migración: `target_profile_id` **no** es FK, el email se limpia a los 365 días, y escribir en el log **no bloquea** la acción pero su fallo se reporta con evento propio. La 0027 corre en los dos proyectos desde el 22/09 (S-16), así que la advertencia que tenía esta fila ya no aplica |
| **S-15** | `resolveTarget` parecía discriminar y no discriminaba | Baja | `{ error } \| { email }` con `if ("error" in target)`: TypeScript ensancha la unión, así que no estrechaba nada | Unión discriminada real | `app/api/backstage/users/[id]`, `npx tsc --noEmit` | #190 | Funcionaba en runtime y estaba **a un refactor** de no funcionar. Apareció cuando el suite de RBAC importó los handlers y leyó `.status` |
| **S-11** | Integridad del pipeline de build | Baja | Las cuatro actions de CI referenciadas por **tag**. Un tag es un puntero que su dueño puede mover | Pinneadas a SHA con la versión en un comentario, `permissions: contents: read` **declarado**, `persist-credentials: false` en checkout, y Semgrep pinneado | `.github/workflows/ci.yml`, `.github/dependabot.yml`, `tests/workflow-integrity.test.ts` | #195 | **Nueve mutaciones, todas detectadas — y una no, al principio:** quitar `persist-credentials: false` dejó los tests en verde, porque el regex matcheaba la palabra dentro del propio comentario. El arreglo es un `stripComments` con nombre y sus propios tests. El workflow de CWV (`contents: write`) es la única excepción y el test la acota |
| **S-09** | Una dependencia LGPL transitiva | Informativa | `@img/sharp-libvips-*`, LGPL-3.0-or-later, vía la optimización de imágenes de Next | Declarada, con el razonamiento: binario nativo enlazado dinámicamente y sin modificar, no llega al navegador, y la LGPL obliga al **distribuir** — esto es un SaaS | `docs/security/sbom/energycurve-sbom.cdx.json`, `docs/audit/f6-ip-licences-risks-2026-09.md`, `tests/security-closures.test.ts` | #185 | Verificado sobre el **árbol instalado**. **Desde el 16/12 lo sostiene un test** sobre `package-lock.json`: nada GPL ni AGPL en los 1.216 paquetes, y LGPL sólo en la familia `@img/sharp-*`. Un segundo paquete LGPL no está prohibido: falla el test para que alguien escriba su razonamiento |
| **S-16** | Las migraciones `0027`, `0028` y `0029` sin aplicar | Media | Escritas y no corridas: el log de auditoría de S-14 no registraba nada y el limitador de S-06 no tenía tabla | Aplicadas en dev y en producción el 22/09/2026 | `docs/qa/migraciones-revision-2026-10.md`, `scripts/migration-status.mjs` | consola (Robertino) | Verificado **contra el esquema** el 21/10/2026 con la consulta de `migration-status.mjs --sql` en los dos proyectos: dev 34 de 34, producción 33 de 34. La que faltaba en producción era la **0032**, no ninguna de éstas: la aplicó Robertino el 17/12/2026 (fila 34 de pendientes, resuelta) |
| **S-18** | `CRON_SECRET` sin setear: el barrido de retención nunca corría | Media | `/api/cron/retention` respondía 503: la dirección correcta de fallo, y también la prueba de que nunca había corrido | Seteado en producción | `app/api/cron/retention/route.ts`, `vercel.json`, `tests/compliance-claims.test.ts` | consola (Robertino) | **401 sin el bearer**, que sólo puede pasar si el secreto existe: visto el 20/09, el 02/10 y **otra vez el 16/12/2026** pidiendo la URL pública sin credenciales. Con el secreto, 200 (20/09, A2.4). **Lo que no se vio:** una corrida diaria con filas efectivamente borradas — los logs de Vercel no se miraron desde acá. `spec-f5-datos-cifrado-backups.md` dice lo mismo |
| **S-10** | Vulnerabilidades de dependencias (reabierto el 16/12/2026) | Alta | El 16/12 `npm audit --omit=dev` daba **6: 1 crítica, 3 altas, 2 moderadas** (`next` ≤ 16.4.4, `zod`, `ws`, `dompurify`, `fast-xml-parser` ≤ 5.12.0, `semver`) por avisos publicados después del lote 20; todo el árbol, 50 (3 críticas) | `next` 16.4.6, `zod` 4.6.7, `fast-xml-parser` 5.12.1 y parches dentro de rango: producción en **0** otra vez; todo el árbol, 27 (0 críticas, 14 altas, todas de desarrollo) | [`dependencias-2026-12.md`](dependencias-2026-12.md) | #348 | `npm audit --omit=dev` y `npm audit` sobre la rama, la suite entera y el build; el detalle aviso por aviso, con si nos tocaba, está en el triage. Producción lo sirve recién después del deploy |

### Reabiertos

Ninguno. S-10 estuvo acá del 16/12 hasta el merge de #348, que lo cerró: ver Corregidos.

### Abiertos por decisión de producto o por infraestructura

| # | Hallazgo | Severidad | Estado | Qué falta, y de quién es |
|---|---|---|---|---|
| **S-04** | CSP en `Report-Only` sin recolección | Media | **Parcial — avanzó el 16/12** | La política ahora tiene `report-uri` y `report-to`, y `/api/csp-report` loguea cada violación como `csp.violation`, reducida a directiva, origen bloqueado y forma de la ruta (nunca el token de `/c/`, la IP ni el user agent). Las violaciones pasan de "en ningún lado" a "en los logs de Vercel", que es lo que el plan del modo necesitaba. **Lo que falta:** (1) desplegar y mirar los reportes un par de semanas; (2) decidir el paso a enforcement, que es cambiar una palabra en `next.config.ts`. Los logs duran lo que el plan de Vercel retiene: alcanza para decidir, no para guardar historia. Reenviarlos a Sentry es una línea, y depende de la fila 8 de pendientes (si Sentry se declara como encargado) |
| **S-05** | HSTS no cubre subdominios | Media | **Abierto — decisión** | Producción sirve `max-age=63072000` sin `includeSubDomains` ni `preload` (cabeceras leídas el 16/12). **Corrección al razonamiento de septiembre:** `backstage.energycurve.app` **sí** manda su propio HSTS, así que el panel queda cubierto para un navegador que ya lo visitó por HTTPS. Lo que `includeSubDomains` agrega es la primera visita y los subdominios que no mandan nada; y desde el 06/10 la cookie de sesión vive en `.energycurve.app` (`WORKOS_COOKIE_DOMAIN`), lo que vuelve a todos los subdominios parte del perímetro. **No se cambió a propósito:** los navegadores cachean HSTS dos años y no se revierte esperando. La recomendación sigue siendo agregarlo. Se configura en `next.config.ts` o en Vercel; **5 min** después de decidir |
| **S-07** | Los links públicos de curva no se revocan ni expiran | Baja | **Abierto — decisión** | HMAC sin estado (`lib/playlists/share-token.ts`): rotar `CURVE_SHARE_SECRET` invalida **todos** a la vez y es la única revocación que hay. La página no muestra tracklist ni dueño, así que lo que se filtra es la forma de un set. Consecuencia operativa, en [`../runbooks/secret-rotation.md`](../runbooks/secret-rotation.md) §3: `/c/[token]` devuelve el **mismo 404** para una firma inválida que para un set borrado. Revocación por link es una tabla nueva y una migración: **~1 día** de código después de decidir |
| **S-08** | El panel de admin no tiene MFA y tiene un admin hardcodeado | Media | **Abierto — avanzó el 16/12** | **Hecho:** el límite de tasa que faltaba en `/api/backstage/*` (30 escrituras por admin cada 10 minutos, compartido entre suspender, borrar, mandar mail y cerrar pedidos de datos; `lib/backstage/write-guard.ts`). **Falta:** setear `BACKSTAGE_ADMIN_EMAILS` en producción (sin confirmar si está: no se ve desde afuera), confirmar que el panel abre, y **recién ahí** hacer que "sin variable" signifique "sin admins" (código, ~30 min). La MFA es S-17 |

### Abiertos y dependen de una acción en un panel

| # | Qué | Costo | Qué desbloquea |
|---|---|---|---|
| **S-17** | MFA en WorkOS para las cuentas admin | 15 min | Cierra la mitad de S-08 que no es una variable de entorno |

Fuera de los dieciocho, y del mismo tipo: **G-3**, probar una restauración de
backup (1–2 h, fila 10 de pendientes). La brecha más seria del Art. 32. Tiene
procedimiento: [`../runbooks/backup-restore.md`](../runbooks/backup-restore.md),
con la tabla de resultados para llenar.

S-16 y S-18 vivían en esta tabla hasta el 16/12, cuando se movieron a
Corregidos. Estaban resueltos **desde septiembre**: ver la sección 6.

---

## 4 · Una deriva que apareció escribiendo este documento

`findings-2026-09.md` describía **S-06 como "NO CORREGIDO — requiere
infraestructura"**. Ya no era cierto: el limitador tiene estado compartido en
Postgres desde la migración `0029`, y `lib/rate-limit.ts` documenta el cambio en
su propio encabezado.

O sea que el informe de hallazgos estuvo reportando como abierto un hallazgo
cerrado. Corregido en ese mismo cambio.

**Vale anotarlo en vez de arreglarlo en silencio**, por dos razones. La primera
es que es la sexta vez que esta auditoría encuentra un documento afirmando algo
falso, y las seis veces la clase de error fue la misma: **prosa que no se rompe
sola.** La segunda es que esta deriva es la menos visible de todas — una brecha
reportada como abierta cuando ya está cerrada no hace daño obvio, y por eso nadie
la busca. Pero le cuesta al lector exactamente lo mismo: si una fila de la tabla
es vieja, ninguna de las otras se puede tomar al pie de la letra.

Por eso `tests/remediation-register.test.ts` verifica que los archivos citados
existan **y** que los hallazgos abiertos sigan descritos como abiertos. La
sección 6 cuenta por qué la segunda mitad, tal como estaba escrita, no
funcionó.

---

## 5 · Lo que este registro no prueba

- **No hubo pentest.** Ni interno con herramientas activas contra la app
  corriendo, ni externo independiente. Las cuatro tareas de F7 que lo requieren
  siguen abiertas y este documento no las toca.
- **No hubo verificación con cuentas reales.** Todo lo de RBAC e IDOR está
  probado a nivel de handler y de servicio con la sesión simulada. Lo que queda
  sin ejercitar: que la cookie de un DJ real no sea aceptada por el panel en un
  navegador, que el rewrite del subdominio de backstage no exponga rutas fuera
  de su layout, y el IDOR cruzado entre dos cuentas reales. **Se desbloquea con
  tres cuentas de prueba** y es el bloqueante más productivo que queda.
- **La auditoría la hizo quien escribió el código.** No tiene defensa retórica,
  está declarado en
  [`../audit360/adversarial-review.md`](../audit360/adversarial-review.md) como
  el ataque A-1, y lo único que lo compensa es el método: 40+ defectos
  inyectados, **incluidos los dos que no se detectaron** porque el defecto
  estaba en el instrumento. Los dos están publicados.
- **"Corregido" significa "corregido en `main`"**, no "corriendo en
  producción". Lo de la revisión del 16/12 (S-03, S-04, S-08, S-12, S-13) llega
  a producción con el próximo deploy, no antes. S-16 y S-18 son lo contrario:
  se cerraron en las consolas y desde el repo sólo se pueden leer desde afuera.

---

## 6 · La revisión del 16/12/2026

Se pidió confirmar cada cierre con un test o con evidencia concreta, reabrir lo
que no aguantara, y avanzar lo abierto que no necesitara a Robertino ni una
consola. Lo que salió, en orden de cuánto le cambia algo a un lector:

**Dos hallazgos estaban cerrados hacía tres meses y el registro los daba por
abiertos.** `CRON_SECRET` responde 401 desde el 20/09 y las migraciones 0027 a
0029 corren en los dos proyectos desde el 22/09. Lo decían
`../compliance/security-measures.md` (con la línea tachada),
`spec-f4-infraestructura-cloud.md`, `spec-f7-pentest-remediacion.md` y la
sección «Resuelto» de pendientes. Este registro no, y el test que tenía que
avisar **no podía**: sus canarios buscaban las palabras `CRON_SECRET`, `0027` y
`0029` en el propio documento, que las iba a contener abiertas o cerradas. Es
otra vez el patrón del instrumento que mide un sustituto, el mismo que
documenta `compliance-claims.test.ts`; y el canario hermano en
`security-measures-evidence.test.ts` tenía la misma forma: pasaba porque la
frase seguía ahí, **tachada**. Los dos se reescribieron para leer el código
donde el estado vive en el código (la CSP, el HSTS, la lista de admins, la
revocación de links) y para decir abiertamente que son chequeos de palabras
donde el estado vive en una consola.

**Un cierre no aguantaba: S-12.** "Lo usan los tres" era verdad el 11/09. El
endpoint que manda mails a clientes desde el panel llegó el 06/10 sin chequeo de
origen ni de uuid. No hay daño conocido, y probablemente no había camino: el
`POST` espera JSON y, si la cookie de sesión viaja con `SameSite=Lax`, un
formulario cruzado no la lleva. Pero `request.json()` parsea un cuerpo
`text/plain`, que un navegador manda sin preflight, y apoyarse en el atributo
de una cookie que pone otra librería es exactamente lo que el chequeo existe
para no hacer. Arreglado, con un test que enumera las rutas desde el disco.

**Dos evidencias citaban el archivo equivocado.** S-13 citaba un test que no
prueba la validación, y S-01 citaba `package.json`, que no fija una versión.
S-01, S-02 y S-09 no tenían ningún test que los sostuviera; ahora
`tests/security-closures.test.ts` lee el lockfile.

**Uno estaba cerrado a medias: S-03.** El servicio de contacto no loguea la IP;
la ruta sí, en dos líneas. Sacadas.

**Uno se reabrió por el paso del tiempo: S-10.** No es una deriva del
documento sino del mundo: avisos publicados después de octubre. Se cerró
otra vez con #348, el PR de dependencias de diciembre.

**Lo que no se pudo confirmar:** que el barrido de retención haya borrado filas
alguna vez (no se miraron los logs de Vercel), si `BACKSTAGE_ADMIN_EMAILS`
está seteada, el estado de MFA en WorkOS, y qué `SameSite` lleva de verdad la
cookie de sesión en producción.

---

## 7 · Lo que queda, y de quién depende

| Hallazgo | Severidad | Qué falta | Depende de | Tiempo |
|---|---|---|---|---|
| G-3 | Alta (Art. 32) | Restaurar un backup a un proyecto descartable y cronometrarlo | Robertino (consola de Supabase) | 1–2 h |
| S-08 | Media | ~~`BACKSTAGE_ADMIN_EMAILS` en Vercel~~ (está en Production: `vercel env ls`, 17/12); confirmar que el panel abre; después, código para que sin variable no haya admins | Robertino (abrir el panel), después código | 2 min + ~30 min |
| S-17 | Media | MFA en WorkOS para las cuentas admin | Robertino (consola de WorkOS) | 15 min |
| S-04 | Media | Desplegar, mirar `csp.violation` en los logs ~2 semanas, decidir enforcement | Deploy + decisión de Robertino | 2 semanas de espera, 30 min de lectura |
| S-05 | Media | Decidir `includeSubDomains` (y si `preload`) | Decisión de Robertino | 5 min después de decidir |
| S-18 (residual) | Baja | Ver una corrida del cron con filas borradas | Robertino (logs de Vercel) | 10 min |
| S-07 | Baja | Decidir si hace falta revocación por link | Decisión de Robertino; después ~1 día de código | La decisión |
| Pentest | — | Contratarlo o hacerlo; re-tests adversariales de S-01 y de la RCE de `next/og` | Robertino / terceros | Días, sin estimar |

## 8 · Críticos y altos abiertos al 17/12/2026: **ninguno**

Pedido para cerrar la tarea de Asana «Remediar hallazgos críticos y altos»,
después de #347 y #348. Releído contra §3, contra `findings-2026-09.md` y con
`npm audit` sobre `main` (`72c005a`).

**De los dieciocho hallazgos no queda ninguno crítico ni alto abierto.** Los
tres altos (S-01, S-02, S-10) están corregidos; ninguno fue crítico como
hallazgo. Los cinco abiertos son medios o bajos y dependen de una consola o de
una decisión, no del repo.

| Hallazgo | Severidad | Estado | Evidencia | Lo que queda depende de |
|---|---|---|---|---|
| **S-01** · bypass de middleware en Next.js | Alta | Corregido | #181; `next` 16.3.8 con #280 y 16.4.6 con #348 | Nadie. El re-test adversarial es del pentest (abajo) |
| **S-02** · entidades en el parser de XML | Alta | Corregido | #181; `tests/xml-guard.test.ts` | Nadie |
| **S-10** · avisos en dependencias | Alta desde el 16/12 (incluía una **crítica**: `next` ≤ 16.4.4) | Corregido con #348 | `npm audit --omit=dev` = **0** el 17/12 sobre `main`. El árbol completo tiene 14 altas y 0 críticas, **todas de desarrollo** (`@lhci/cli` y `@cyclonedx/cyclonedx-npm`), que no se despliegan: triadas en `dependencias-2026-12.md` | Nadie para cerrarlo. Subir esas dos herramientas es un PR propio, sin urgencia |
| S-04, S-05, S-08, S-17 | Media | Abiertos | §3 y §7 | Robertino: consola o decisión (fila 51) |
| S-07 | Baja | Abierto | §3 | Decisión de producto |

**Fuera de los dieciocho, y del mismo tamaño:**

- **G-3** (probar la restauración de un backup) está marcada **Alta (Art. 32)**
  en §7. No es un hallazgo de seguridad de esta auditoría sino una brecha del
  gap assessment de privacidad, y no tiene nada para hacer en el repo: el
  procedimiento está escrito (`../runbooks/backup-restore.md`). Depende de
  Robertino, 1–2 h, fila 10. **Si la tarea de Asana la incluye, no se puede
  cerrar todavía; si es sólo la del registro de seguridad, sí.**
- **El pentest independiente** no tiene severidad: es la verificación que falta
  de lo corregido. Fase F7, de Robertino o de terceros.
- **D1 de la auditoría de flujos** (`../compliance/auditoria-flujos-anthropic-sentry-2026-12.md`),
  peso «Alto», es una discrepancia de **texto legal** (la base legal de la IA),
  no un hallazgo de seguridad. **Decidida el 17/12/2026** (opción a, fila 52): la política la pone ahora bajo ejecución de un contrato.

**Dos datos nuevos del 17/12 que achican §7**, leídos con `vercel env ls
production` (sólo nombres): `BACKSTAGE_ADMIN_EMAILS` **está** en Production, que
era la parte (1) de S-08; y `WORKOS_COOKIE_DOMAIN` está **sólo** en Production,
que era lo que pedía la fila 48. Lo que queda de S-08 es la decisión y el
código para que «sin variable» signifique «sin admins».
