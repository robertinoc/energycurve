# Artefactos de calidad — índice para las auditorías

Fase F7 del *Plan Integral de Pruebas*: el traspaso a los proyectos de Seguridad,
Privacy & Compliance y Auditoría 360.

Existe para que esos proyectos **no vuelvan a medir lo ya medido**, y para que
cuando afirmen algo puedan enlazar la evidencia en vez de repetir el trabajo.

Un índice sirve si dice también qué NO hay, así que cada sección lo dice.

---

## Qué usar para qué

| Si tenés que afirmar… | Usá | Qué prueba de verdad |
|---|---|---|
| "los datos de un DJ no son visibles para otro" | `tests/services-tenancy.test.ts` | Que sacarle el filtro de dueño a `getOwnedPlaylist` pone 7 de 16 tests en rojo |
| "el motor calcula bien" | `tests/precision-oracle.test.ts` | Coincidencia en tolerancia cero contra un oráculo escrito desde la especificación, 60-220 BPM en centésimas, doce géneros |
| "los permisos pagos no se pueden falsificar" | `tests/api-billing-webhook.test.ts` | Firma real de Stripe, cuerpo alterado después de firmar, idempotencia ante reentrega |
| "el checkout no se puede manipular" | `tests/api-billing-guards.test.ts` | Un test manda `priceId`, `price` y `amount: 0` y verifica que ninguno llega a Stripe |
| "el export no destruye la librería del usuario" | `tests/export.test.ts`, `tests/source-entry.test.ts` | Forzar `preservedEntry` a null pone 7 de 63 en rojo, incluido cada hotcue con su posición |
| "las rutas privadas están protegidas" | `tests/protected-routes.test.ts` | Recorre `app/` y compara con el matcher de `proxy.ts` |
| "una feature paga no se regala" | `tests/capabilities.test.ts` | Toda capability shipeada y de pago tiene que estar citada con `can(...)` en `app/` o `services/` |
| "el producto es accesible" | `e2e/accessibility.spec.ts` | axe WCAG 2.1 AA sobre 17 páginas públicas, dos idiomas, cuatro navegadores |
| "no rastreamos sin consentimiento" | `tests/consent.test.ts`, `e2e/consent.spec.ts` | Con la key de PostHog presente: cero cookies sin responder y rechazado; cookie al aceptar |
| "solo mandamos artista y título a terceros" | `tests/title-lookup-service.test.ts` | Verifica que la key no salga de la query string y que no viaje nada del usuario |
| "el esquema sigue su propia convención" | `tests/migrations.test.ts` | RLS en toda tabla nueva, numeración única, idempotencia, nada destructivo |

---

## Documentos

| Documento | Para qué sirve fuera de QA |
|---|---|
| `docs/qa/test-strategy.md` | Matriz de riesgo por módulo y umbrales. La entrada para priorizar cualquier auditoría |
| `docs/qa/quality-report-2026-09.md` | Estado, hallazgos ordenados por costo, y **qué no puede afirmar** |
| `docs/qa/findings-f5-precision.md` | El score no monótono, con las tres salidas posibles. Va al plan único de remediación |
| `docs/qa/performance-baseline-2026-09.md` | Latencias medidas. La sonda de uptime tarda hasta 3,57 s |
| `docs/runbooks/deploy-and-rollback.md` | El gate de despliegue que no gatea, y qué NO deshace un rollback |
| `docs/security/threat-model.md` | STRIDE con estado medido por amenaza |
| `docs/security/findings-2026-09.md` | Diez hallazgos, con el motivo de los tres que quedaron abiertos |
| `docs/security/incident-response.md` | Plan y el tabletop que encontró tres huecos |
| `docs/compliance/ropa.md` | Registro de tratamientos derivado del esquema |

---

## Números, con su fecha

Medidos el 11/09/2026. Sirven como línea base; hay que re-medirlos, no citarlos
de memoria dentro de seis meses.

| | |
|---|---|
| Tests unitarios | 1.651 en 110 archivos |
| Tests E2E | 228, cuatro navegadores |
| Cobertura de sentencias | 69,0% |
| Cobertura de `services/` | 8,3% |
| Cobertura de `app/api/` | 46,1% |
| Duplicación de código | 0,69% sobre 272 archivos |
| Vulnerabilidades de dependencias | 18, ninguna crítica |
| Licencias copyleft en producción | 1, LGPL transitiva, no llega al navegador |

Reproducir todo: `npm run lint && npm run typecheck && npm run test:coverage && npm run build && npm run test:e2e`.

---

## Las mutaciones, que es lo que hace creíble al resto

Un test que pasa contra código roto es peor que no tener test. A cada suite se le
inyectó el bug que dice prevenir.

| Bug inyectado | Tests en rojo |
|---|---|
| Sacar el filtro de dueño en `getOwnedPlaylist` | 7 de 16 |
| Anular la idempotencia del webhook | 1 de 6 |
| Reconstruir el export en vez de devolver la entrada del usuario | 7 de 63 |
| Aceptar un precio mandado por el cliente | 1 de 10 |
| Devolver 422 en vez de 404 ante un set ajeno | 2 de 8 |
| `/api/health` 200 con la base caída | 3 de 6 |
| Desactivar el honeypot del contacto | 1 de 10 |
| Mediana → promedio en la duración del set | 2 de 31 |
| Sacar el tope de outlier de duración | 2 de 31 |
| Tabla sin RLS, número duplicado, `drop column` | 1 de 9 cada uno |

**Ninguna sobrevivió. Y en dos casos el primer intento pasó por la razón
equivocada, con el defecto en la herramienta de medición y no en el producto.**
Eso es lo que este paso existe para encontrar, y por qué la tabla vale más que
el número de cobertura.

---

## Las pruebas manuales: dónde se anotan y cómo llegan al repo

Las **129 pruebas en 23 sesiones** que ningún test puede correr —las que
necesitan una consola, un oído, un teléfono o una tarjeta— se anotan en una
página, no en este archivo. El número es del 25/09, contado sobre el array
`SESSIONS` de `banco-de-pruebas.html`; decía «~36» desde antes de que existieran
la mitad de las sesiones:

**[Banco de Pruebas EnergyCurve](https://claude.ai/artifact/38iHNaBGmXVDtW5GfQCdsG)**
— copia de trabajo, cuenta migbirds. Es el único lugar donde se registra estado
y notas. (Desde el 17/12/2026 la copia de trabajo es ésta; antes era la de la
cuenta personal `S4cBUXpSRXp3X9z1REwQgA`, hoy secundaria y congelada.)

Su contenido —qué se prueba, con qué pasos— vive en
[`docs/qa/banco-de-pruebas.html`](banco-de-pruebas.html) y se revisa como
cualquier archivo del repo. Eso es también lo que permite que el mapa se mantenga
desde cualquier cuenta: cada una republica al artifact que le corresponde desde el
mismo archivo. El traspaso entre cuentas está en
[`docs/handoff-2026-09-17.md`](../handoff-2026-09-17.md). El orden es: editar el archivo, commitear, republicar
desde él. El estado y las notas no están ahí: cambian mientras alguien prueba, no
cuando alguien commitea.

### Cómo está hecha, porque determina qué se puede automatizar

La página guarda cada prueba como un documento en su propio almacén:

| | |
|---|---|
| Colección | `tests` |
| Id del documento | el código de la prueba (`A1.4`, `J2.3`, `UX.5`) |
| Campos | `status` (`pending` \| `running` \| `pass` \| `fail` \| `blocked`), `notes`, `updatedAt` |

Quien abre la página escribe ahí al tocar un estado o tipear una nota. Claude lee
y escribe el mismo almacén con la herramienta `ArtifactData` contra esa URL. Los
dos lados ven lo mismo porque **es el mismo almacén**, no una copia sincronizada.

### Lo que NO se puede hacer, y conviene no volver a intentarlo

- **La página no puede escribir en el repo.** Corre en el visor de claude.ai, sin
  acceso a git. No hay forma de que tocar "Pasa" produzca un commit.
- **El repo no puede escribir en la página.** Nada en CI tiene credenciales del
  almacén del artifact.
- **Las dos páginas no se sincronizan entre sí.** La copia de trabajo vive en la
  cuenta de `migbirds` y la otra en la personal; cada artifact tiene su propio
  almacén y son organizaciones distintas, así que no hay enlace posible ni en un
  sentido ni en el otro. La personal (`S4cBUXpSRXp3X9z1REwQgA`) quedó
  **congelada**: anotar en las dos es la forma segura de perder resultados.

### El puente es Claude, a pedido

1. Vos anotás en la página mientras probás.
2. Le pedís a Claude que lo traiga al repo.
3. Claude lee la colección `tests` y actualiza la tabla de abajo en un commit.

No hay un proceso que corra solo, y decirlo es parte del traspaso: si nadie pide
el paso 2, esta tabla envejece y la página tiene la verdad.

### Último estado leído — 17/09/2026 (después del PR #229)

Instantánea, no fuente de verdad. La fuente es la página.

| Sesión | Pruebas | Estado |
|---|---|---|
| A1 — las tres cuentas de prueba | 4 | **Las cuatro pasan (17/09).** Las tres cuentas existen y `.env.e2e.local` está escrito |
| J — feedback de Jordi | 8 | Sin correr |
| J2 — la tabla armónica (PR #225) | 4 | Sin correr |
| SEO — lo que el SEO técnico no puede probar solo (PR #227) | 9 | Sin correr |
| TOOL — la herramienta pública, con archivos de verdad (PR #229) | 9 | Sin correr |
| TOOL2 — rueda Camelot y chequeador de key/BPM (PR #231) | 8 | Sin correr — una necesita un CDJ |
| A2 — migraciones, cron y región | 7 | Sin correr |
| A3 — el pico objetivo | 1 | Sin correr |
| A4 — backups y restauración | 2 | Sin correr |
| A5 — recorrido como DJ real | 6 | Sin correr |
| A6 — consolas y continuidad | 3 | Sin correr |
| A7 — terceros | 2 | Sin correr |
| A8 — etiquetado por oído | 3 | Sin correr |
| UX — casos de borde | 5 | Sin correr |

Son **71 pruebas** en 14 sesiones. El contador de la página se calcula solo, así
que el que vale es el que muestra arriba: el encabezado de la página original
decía 32 mientras su propio plan ya tenía 41 filas, y ese número se arrastró
durante varias actualizaciones antes de que alguien lo contara.

**A1 está hecha, y con eso no queda nada bloqueado.** Desbloqueaba nueve pruebas
—las cinco de UX de la página más los cuatro E2E automatizados, que no son filas—
y las nueve están ahora disponibles. Las seis claves viven en `.env.e2e.local`,
que es lo que lee `e2e/helpers/accounts.ts`: hasta ahora salteaba los tests
anunciándolo en el reporte, y en la máquina donde está ese archivo ya no debería
saltear ninguno. **Ese archivo no está en el contenedor de Claude** —ni puede
estar, son credenciales—, así que los E2E se corren donde vive: `npm run test:e2e`.

Cómo se registró: Robertino las corrió y las marcó, pero **en la otra copia del
tracker**. Acá quedaron anotadas desde su reporte, no desde un click en esta
página. Es la divergencia que esta sección advierte dos párrafos más arriba, y la
primera vez que pasó de verdad.

**Las sesiones SEO y TOOL dependen del deploy, no de A1.** Los PRs #227 y #229 se
mergearon sin deployar y se verificaron contra builds locales. Robertino avisó el
17/09 que ya están en producción; **Claude no pudo confirmarlo** —el proxy de su
contenedor bloquea `energycurve.app`— así que el primer paso de las dos sesiones
sigue siendo mirar qué commit sirve producción.

Lo que un test puede afirmar sobre ese HTML ya está en `tests/locale-routing.test.ts`,
`tests/blog.test.ts` y `tests/tool-energy-curve.test.ts`, y `e2e/tools.spec.ts`
vigila cada request de la herramienta y falla si un título o un artista aparece en
una URL o un cuerpo. Lo que queda en las dos sesiones es lo que sólo se ve en el
sitio servido, con una librería real, en un teléfono o en una consola ajena.

**Un hueco que salió al leer el #229, y terminó siendo más grande:** ninguna de
las páginas de herramientas estaba en `PUBLIC_PAGES` de
`e2e/accessibility.spec.ts`. No eran cuatro sino **ocho** —el #231 sumó la rueda
Camelot y el chequeador de key/BPM en los dos idiomas y tampoco se agregó—, así
que las únicas páginas del sitio que un desconocido *opera* en vez de leer eran
las que axe nunca miraba. Ya están las ocho, y el barrido da cero violaciones.
`TOOL.7` sigue existiendo porque cubre lo que axe no ve: el recorrido por teclado
y lo que anuncia un lector de pantalla.

---

## El Roadmap 2027, con el mismo circuito que el banco

**[EnergyCurve Roadmap 2027](https://claude.ai/artifact/Njw2pzBoxvKoDBtrwnEkbU)**
es la copia de la cuenta migbirds. Su fuente es
[`docs/roadmap-2027/roadmap.html`](../roadmap-2027/roadmap.html) y el orden para
actualizarlo está en
[`docs/roadmap-2027/README.md`](../roadmap-2027/README.md).

Una diferencia con el banco: acá el estado sí vive en el archivo (el objeto
`STATUS`), copiado de Asana, que es la fuente de verdad. La página no guarda
nada.

---

## Lo que estos artefactos NO cubren

Decirlo es parte del traspaso. Una auditoría que herede este índice creyendo que
cubre todo va a firmar cosas que nadie probó.

- **Todo el producto detrás del login.** Import, análisis, arreglos, export,
  pago, Gig Mode, colaboración y borrado de cuenta: todo manual. Necesita tres
  cuentas de prueba en dev.
- **Dieciséis de los diecisiete servicios.** Se cubrió `playlist-service`, que
  concentra el riesgo de aislamiento de datos.
- **Carga y escalabilidad**, porque el pico objetivo no está definido.
- **Las pruebas activas de IDOR y escalamiento de privilegios**, que son de la
  auditoría de seguridad y necesitan las mismas cuentas.
- **La verificación del lado de Traktor del fix P0.** Solo Traktor puede decir
  qué hace Traktor al importar.
- **Si una migración se aplicó.** No hay tabla de migraciones ni runner. La 0021
  está ausente de dev ahora mismo y nada falla en voz alta.
- **Backups y restauración.** No hay procedimiento ni evidencia de una prueba.
