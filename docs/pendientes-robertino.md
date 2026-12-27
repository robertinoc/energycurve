# Lo que espera algo tuyo

**Actualizado el 21/10/2026 (lote 22); podado el mismo día en el lote 21.** Una
tabla ordenada por **lo que destraba**, no por antigüedad ni por número. El
número de cada fila es su nombre, no su puesto: no se renumera, para no romper
las referencias de otros documentos («fila 10», «fila 16», «fila 20»).

**26/12/2026 (Year por año):** entra la **67**: aplicar la 0042, que guarda cada
mes cuántas cuentas pagan. Cambia la **61**: el CSV pasa a ser un respaldo.

**26/12/2026 (monitor de caídas):** entra la **63**: cargar tres secrets en
GitHub para que el monitor pueda mandar el mail.

**17/12/2026 (decisiones legales de Robertino):** salen la **52** (la IA va bajo
ejecución de un contrato), la **29** (el primer contacto, publicado), la **1** (el
ajuste de IP de PostHog, prendido hoy; estaba apagado) y la **2** (la frase de
la IP, publicada). Las cuatro, en el PR de textos legales del 17/12: el merge
es la aprobación.

**26/12/2026 (mayor o menor en la tonalidad):** cambia la **41**: la conclusión
de los tres informes está escrita y recomienda cerrar la tarea.

**17/12/2026 (cierre de cinco tareas de Asana):** la **0038** entra a «Resuelto»
(producción, aplicada por Robertino hoy) junto con las tres migraciones en dev.
Con `vercel env ls production` (sólo nombres) se contestaron cuatro preguntas
de consola: `SENTRY_DSN` **no** está (la **8** pasa a ser sólo una decisión),
`BACKSTAGE_ADMIN_EMAILS` **sí** (la **51** pierde su parte 1),
`WORKOS_COOKIE_DOMAIN` está **sólo** en Production (la **48** queda en la sesión
del banco) y `CRON_SECRET` sigue puesto. Cambian la **6** (procedimiento escrito)
y la **9** (el DNS dice São Paulo). Entra la **55**: ImprovMX y la casilla de
Gmail reciben los mails de la gente y no estaban declarados.

**18/12/2026 (regla 4 del prompt):** sale la **59**: Robertino decidió que la
ordenación con IA termine donde termina la curva ideal (un cierre fuerte sólo
cuando la curva termina arriba). Aplicada sin la prueba previa en dev: queda
para mirar en el banco, PROD20.1.

**18/12/2026 (la IA con la curva del DJ, aplicada):** sale la **58**: la
ordenación con IA recibe la forma y la plantilla del DJ, con gating, igual que
el análisis (3.1 a 3.5 de la propuesta). Entra la **59**: la regla 4 del prompt
(3.6), que sigue sin tocar.

**18/12/2026 (la IA y la curva del DJ):** entra la **58**: decidir si la
ordenación con IA recibe la forma y la plantilla del DJ. La **54** corrige el
número de su migración propuesta: 0041, porque la 0039 y la 0040 se usaron hoy.

**26/12/2026 (limpieza):** cambia la **50**: #348 está mergeado y desplegado;
quedan la sesión DEPS12 y las alertas de Dependabot. La **48** deja de nombrar
la fila A2.7 del banco, que se retiró: la variable está desde el 17/12.

**18/12/2026 (Sentry):** cambia la **8**: #360 (Sentry en la lista pública y
en la política) se revirtió porque `SENTRY_DSN` no está en producción. La fila
dice ahora la condición para volver a aplicarlo.

**18/12/2026 (resto de las decisiones de producto del 17/12):** sale la **37**
(el plazo de la ordenación baja a 45 s, decidido con los datos de producción
del 08/12 al 17/12). Entra la **57**: aplicar las migraciones 0039 (registro
del consentimiento) y 0040 (qué tenía mal una respuesta de la IA). El mismo
18/12 sale la **57**: el PR mergeado (#364) y las dos migraciones aplicadas
por Robertino en dev y en producción.

**17/12/2026 (decisiones de documentación de Robertino):** salen la **5**
(R9: opción C, no se expira ninguna cuenta, revisión en junio de 2027), la
**12b** (H-23: el orden sugerido se queda en el render) y la **34** (la 0032,
aplicada en producción). La **43** pasa a ser sólo verificar: el flag está
prendido en Production desde el 17/12. La **45** pierde la parte de Resend en
Production. Entra la **56**, opcional: el ajuste de entrenamiento de IA de la
organización de PostHog.

**17/12/2026 (decisiones de producto de Robertino):** salen la **30** (retirar
el consentimiento con sesión borra el primer contacto del perfil) y la **53**
(la portada y el FAQ dejan de decir «el único»), en el PR de producto del
17/12.

**17/12/2026 (mails de activación y método de registro):** la **43** cambia: textos, base legal, política y T10 quedan decididos y aplicados en el PR; lo que sigue es mergear, mirar la política publicada y recién después prender el flag. Entra la **54**: cómo ver en el backstage los registros por método.

**16/12/2026 (arreglos de textos del lote):** entra la **53**: la portada dice
que EnergyCurve es «el único» que analiza el set entero, y desde el 07/12 hay dos
competidores que dicen algo parecido. Propuesta de frase en el PR, sin aplicar.

**16/12/2026 (lote del 16/12, tarea 20):** salen la **42** y la **36** (ver
«Resuelto»). La 42 la resolvió Robertino el 15/12 pasando al cliente a PRO+;
la 36 se comprobó en dev con una consulta de sólo lectura. El saldo de
Anthropic se recargó el 15/12 (anotado en `docs/conversion-plan.md` §7). La
0037 sigue aplicada en producción desde el 08/12 (fila 40, ya en «Resuelto»).
El resto de la tabla se revisó contra el código y el historial. Lo que se
pudo mirar en el repo sigue igual: la 24 (`cwv-log.yml` es todavía el único
workflow con `contents: write`) y la 0.2 del plan de conversión (el panel
sigue contando el 48 sobre todos los perfiles). Las demás dependen de una
consola o de una decisión, y ninguna se puede cerrar sin una acción tuya que
no se ve desde acá. `CRON_SECRET` está puesto: `/api/cron/retention` contesta
401 sin el bearer (16/12, tarea 17 del lote). Las filas
nuevas del lote (43 a 52) entran con su PR y no con éste.

**16/12/2026:** entra la **51**: lo que queda del panel de admin en el
registro de seguridad (variable de admins, MFA, HSTS y la CSP), todo de
consola o de decisión. El resto del registro se resolvió por código en el
mismo PR.

**13/12/2026:** entra la **42**, arriba de todo: el cliente con PRO comprado
dos veces. Se resuelve a mano en Stripe con
`docs/runbooks/suscripciones-duplicadas.md`, antes o después del PR que lo
impide.

**08/12/2026, al final del día:** entra la **41**, decidir si el margen para
contestar mayor sigue apagado. Se midió y sale igual que apostar siempre a
menor.

**08/12/2026, más tarde:** la **40** (aplicar la 0037) entró y salió el
mismo día: está en dev y en producción (ver «Resuelto»).

**08/12/2026:** entra la **39**, la prueba a oído de la detección de
tonalidad. El default pasó a `wide + temperley` por decisión tuya del 08/12;
esa prueba es lo que queda.

**07/12/2026:** sale la **31** (las variables de PostHog están en producción
desde el 10/11) y la **36** queda sólo para dev (en producción se aplicó el
02/12). La **23** suma un dato: el job de CWV falla cada lunes por falta de la
key. El resto se revisó contra el código y el historial, y no hay otra fila que
se pueda cerrar sin una acción tuya que no se puede comprobar desde acá.

**25/11/2026, sin re-verificar el resto de la tabla:** la **35** (aplicar
la 0035, la tabla que alimenta el aviso de ordenación inteligente del
backstage) entró y salió el 26/11 (ver «Resuelto»). **La 4 (cargar crédito
en Anthropic) también salió el 26/11.**

Qué cambió en el lote 22:

- **Salen la 28, la 11 y la 32**, resueltas el 21/10 (ver «Resuelto»): la 0034
  está en dev y en producción; las 34 migraciones se revisaron en los dos
  proyectos sin connection string; y producción sirve lo mismo que `main`.
- **Entra la 34**, arriba: la 0032 nunca corrió en producción (H-26).
- **Sube la 29** al segundo lugar: con la 0034 en producción, el dato del
  primer contacto ya se guarda, y la frase de la política que lo cuenta sigue
  sin aprobar.
- **Cambia la 3**: 9 de las 16 filas de L20 y L21 ya tienen su respuesta por
  máquina, y entra la sesión L22.
- Antes había **34 filas**. Ahora hay **32**.

Las filas que no cambiaron dicen lo mismo que el lote 21 y **no se volvieron a
verificar**. Lo que no se pudo confirmar dice «sin confirmar».

El costo es el tuyo, contando el rato de entrar a la consola. Donde una fila
abre trabajo de código después, va aparte. Los costos son estimaciones. Donde
la estimación es floja, lo dice.

## La tabla

| # | Qué | Qué destraba | Tu costo | Esperando desde | Detalle |
|---|---|---|---|---|---|
| 43 | **Verificar los mails de activación, ya prendidos.** `ACTIVATION_EMAILS_ENABLED=true` está en Vercel Production **desde el 17/12/2026** (lo prendió Robertino, después del merge del PR de la política), y `CRON_SECRET`, `RESEND_API_KEY` y `RESEND_FROM_EMAIL` existen en Production. Falta: correr la sesión MAILS del banco (MAILS.1 a MAILS.5; MAILS.4 y MAILS.5 ahora con los mails saliendo de verdad) y mirar en los logs de Vercel el primer `activation_email.reminders` con mails enviados. Sigue anotado, sin resolver: la oposición al recordatorio hoy es responder el mail, la respuesta llega a la casilla de `RESEND_FROM_EMAIL` y nada la registra | Pasar de «prendido» a «verificado»: que la bienvenida y el recordatorio se vean bien en un cliente de correo y que el botón deje en el formulario de importar. Es la fase 1 de `docs/conversion-plan.md` (activación) | ~35 min banco MAILS + 5 min de logs | 16/12 | Banco MAILS; `lib/email/activation-emails.ts`; `docs/compliance/ropa.md` T10; `docs/runbooks/operations.md` |
| 63 | **Cargar tres secrets en GitHub para el monitor de caídas** (Settings → Secrets and variables → Actions): `RESEND_API_KEY` (una clave **nueva** de Resend, sólo de envío, no la de Vercel), `RESEND_FROM_EMAIL` y `BACKSTAGE_ADMIN_EMAILS` (los mismos valores que en Vercel). Después, Actions → Uptime → Run workflow con el mail de prueba tildado | Que una caída de producción llegue por mail. Sin ellos el monitor chequea igual, pero sólo queda un run en rojo y el mail de GitHub al último que editó el horario | 10 min | 26/12 | Banco UPTIME; `docs/security/alerting.md`, «Monitor de caídas» |
| 64 | **Mandar dos cosas para la portada:** (1) una foto tuya, cuadrada y de 320 px o más; (2) una cita real de un DJ que use EnergyCurve, con su nombre y su permiso para publicarla | Que la portada muestre quién está detrás y que alguien la usa. Los dos lugares están hechos y ocultos: la foto va en `public/landing/founder.webp` + `lib/content/founder.ts`, la cita en `lib/content/testimonials.ts`. Mientras no estén, no se ve ningún hueco | 10 min | 26/12/2026 | PR de `feat/portada-que-vende`; tarjetas PORT26 del banco |
| 65 | **PostHog: marcar como key events** `hero_tool_used` y `plan_click`, y armar dos embudos: (1) `section_view` de la portada, por `position`; (2) `hero_click` → `tool_result_shown` → `signup`. Los otros cuatro eventos nuevos no hace falta marcarlos | Saber si la portada nueva funciona: cuántos usan la caja, hasta dónde bajan y qué plan miran. Sólo cuentan a quien aceptó la analítica, así que se leen como proporción. Hacelo unos días después del deploy: PostHog recién ofrece un evento cuando le llegó el primero | 15 min | 26/12/2026 | PR de `feat/medicion-sitio-publico`; `docs/analytics/eventos-sitio-publico.md`; banco MED26 |
| 44 | **Mirar que el portal de Stripe en live deja cambiar de plan** (banco UPG.3, solo mirar) y **correr UPG.1–UPG.2 en modo test** con la app local. En UPG.3: «cambiar de plan» habilitado, los cuatro precios de PRO y PRO+, prorrateo `create_prorations`. Si algo falta, `node scripts/create-portal-config.mjs` con la clave live lo deja así (decisión tuya; no se corrió) | Que un PRO suba a PRO+ solo, en un clic desde el muro de ordenaciones agotadas, sin trabajo a mano. El código ya está (PR de la rama `claude/upgrade-pro-plus`) y se probó contra Stripe test por API, pero nadie miró el portal de live ni apretó Confirm en un navegador. Si live no deja cambiar de plan, la app cae a la portada del portal: no rompe nada, pero el cliente no puede subir solo | ~5 min UPG.3 + ~20 min UPG.1–2 | 16/12 | `docs/qa/banco-de-pruebas.html`, sesión UPG; `docs/billing.md` |
| 50 | **Pasar la sesión `DEPS12` del banco y prender las alertas de Dependabot.** El PR de dependencias (#348) está mergeado desde el 17/12 y desplegado. Falta: (1) en producción, entrar con email y con Google, e importar una lista XML o NML; (2) GitHub → Settings → Code security → prender las alertas de Dependabot (sólo las alertas, no las PRs automáticas) | (1) Confirmar que `next` 16.4.6, `zod` y `fast-xml-parser` nuevos no rompieron el login ni la importación, que la suite no prueba de punta a punta. (2) Enterarse de un aviso cuando sale: los de diciembre se encontraron dos meses tarde. Al 26/12 siguen apagadas (`gh api`), y `npm audit --omit=dev` da 0 | ~10 min el banco + 2 min las alertas | 16/12 | Banco DEPS12; `docs/security/dependencias-2026-12.md` |
| 46 | **Decidir la migración propuesta para saber cuánto cuesta un PRO+**: fase 1 (plan, modelo y tokens en cada fila de `smart_order_runs`, sin datos personales) y, sólo si hace falta, fase 2 (`profile_id` con retención de 90 días, RoPA, export y quizá una frase de la política). **No está aplicada** ni existe como archivo de migración | Hoy no se puede saber: PRO+ no deja fila en `feature_usage` y `smart_order_runs` no dice de quién es cada orden ni cuántos tokens gastó. La pestaña nueva del backstage, «AI usage», lo dice en vez de aproximarlo. Con la fase 1, el costo de un PRO+ promedio sale exacto; con la 2, quién concentra el gasto | ~10 min la fase 1; ~30 min la 2 (más la revisión legal de la frase). Después, ~½ día de código por fase | 16/12 | `docs/proposals/costo-por-cuenta-ia.md`; banco COSTOIA |
| 41 | **Decidir dos cosas sobre la tonalidad:** (1) cerrar la tarea de la confusión entre mayor y menor (recomendado: sí); (2) si querés seguir con el perfil derivado de tu biblioteca, que encuentra mejor la tónica | (1) Se probaron el croma y los perfiles conocidos, la mayoría de variantes, el margen para contestar mayor y los perfiles de electrónica: ninguno distingue mejor los modos, y lo que queda pide temas con la tonalidad verificada a oído. (2) Es otra mejora: la tónica coincide con Traktor en 75 % en vez de 62 %, fuera de la muestra. Antes de adoptarlo hay que escuchar 10 temas donde cambia la tónica (~1 h). El producto no cambió | La decisión | 08/12 | `docs/key-mode-conclusion-2026-12-26.md` |
| 39 | **Escuchar cinco temas y decir quién acierta la tonalidad: Traktor o el detector.** Son cinco desacuerdos entre Traktor y `wide + temperley`, uno por tipo de diferencia, todos de tu `MUSICA/`. **Decidido el 08/12/2026:** el default de la detección es `wide + temperley`, que coincide con Traktor en el 35 % de 715 temas (contra 27 % del anterior) | Saber si el 35 % es precisión o solo coincidencia con otro detector. Sin esto no hay número honesto para decidir si `key_detection` sale de `planned`. Tampoco hay forma de saber si el error de modo (44 % de los temas) es del detector o de Traktor. **16/12:** TONO.1 quedó marcada «solo a mano» en el banco: los tests de tonalidad miden coincidencia con Traktor, no acierto | ~30 min | 08/12 | Banco TONO.1; `docs/key-accuracy-2026-12-07.md`, «Prueba a oído» |
| 3 | **Correr las sesiones del banco después de cada deploy**: L16 (L16.2 a L16.6), L20 (las siete), L21 (L21.2 a L21.4 y L21.9–10) y L22 (L22.1; L22.2 salió del banco el 18/12, la corre `tests/plan-card-no-date.test.ts`) | Pasar de «implementado» a «verificado». **El 21/10 se pre-verificaron por máquina 9 de las 16 de L20 y L21, las 9 como se esperaba** (`docs/qa/prevalidacion-banco-l20-l21.md`): a L20.7, L21.1, L21.6 y L21.7 no les queda nada a ojo; a L20.1, L21.2, L21.3, L21.4 y L21.5, la parte humana que dice cada fila. L20.2 a L20.6 ya tienen la 0034 que necesitaban **El 16/12 se pre-verificaron por máquina L20, L22 y otras nueve sesiones** (`docs/qa/prevalidacion-banco-2026-12-16.md`, marcas en el banco): L20.1, L20.7 y L22.2 dieron lo esperado (L20.1 con la fila vieja: la página dice 7 de diciembre y euros); L20.2 a L20.6 y L22.1 siguen solo a mano. No cierra la fila | ~40 min L16 + ~45 min L20 + ~20 min L21 + ~15 min L22, sin confirmar: estimaciones | 02/10 (L20: 20/10; L21 y L22: 21/10) | Banco; `docs/qa/prevalidacion-banco-l20-l21.md` |
| 45 | **Ver llegar la alerta de ordenación inteligente** (banco `ALERTA`): en un deploy de preview sin `ANTHROPIC_API_KEY` y con Resend configurado, pedir una ordenación inteligente y esperar el mail; pedir otra y confirmar que no llega un segundo. Antes, confirmar que `RESEND_API_KEY` y `RESEND_FROM_EMAIL` están en **Preview**: en Production **están** (17/12/2026), igual que `BACKSTAGE_ADMIN_EMAILS` (fila 51) | Pasar de «probado con mocks» a «llega». Desde el 16/12 la ordenación inteligente manda un mail a los admins del backstage cuando cae por falta de crédito, de key, key rechazada o modelo no disponible, **uno por día y por motivo**. **No necesita migración**: el tope reusa `rate_limit_buckets` (0029), que ya está en dev y en producción. Sin Resend en un entorno, ahí no se manda nada y queda un `smart_order.alert_skipped` en los logs | ~20 min, sin confirmar: depende de cuánto tarde el deploy de preview | 16/12 | Banco ALERTA; `docs/security/alerting.md`, «Alerta por mail de la ordenación inteligente» |
| 67 | **Aplicar la 0042** (`supabase/migrations/0042_monthly_plan_counts.sql`) en el SQL Editor: primero dev, después producción. Mejor antes del 31/12 a las 20 h de Buenos Aires (23 UTC), con el PR de `claude/backstage-year-por-anio` desplegado. Al día siguiente, mirar que Year → 2026 no diga «Monthly paying counts can't be read» | Que cada mes quede guardado cuántas cuentas pagan por plan y cuántas son de cortesía. Lo que no se guarda no se puede reconstruir. Si llega antes de fin de año, también queda diciembre y la fila 61 pasa a ser un respaldo | ~5 min | 26/12 | Banco YEAR27; `app/api/cron/monthly-counts/route.ts` |
| 61 | **Bajar el CSV de la foto 2026 el 31/12**: backstage → «Year» → «2026» → «Download CSV», en producción. Mejor antes de las 21 h de Buenos Aires, que es la medianoche UTC. Con la fila 67 hecha antes de fin de año es un respaldo; sin ella, es la única copia | Guardar las cuentas pagas por plan de diciembre. La base sólo sabe el plan de hoy: desde el 1/1 la pantalla ya no puede mostrarlas. El resto de la foto se puede volver a bajar después, aunque lo que se borre baja los números | ~2 min | 26/12 | `docs/roadmap-status.md` («Year 2026 snapshot»), banco FOTO26.2 |
| 3b | **Exportar tus datos en producción con una librería de más de ~7.000 temas** y contar los temas del archivo | Saber si el export pasa el tope de 4,5 MB de Vercel: sale en streaming desde el lote 17 y eso sólo se ve en producción. El resto de la sesión L17 se automatizó en el #279 (`e2e/large-library.auth.spec.ts`), contra dev; ésta es la parte que un test local no puede hacer | ~20 min, si hay una cuenta con esa librería | 06/10 | `docs/qa/carga-2026-10.md`, sección del lote 17 |
| 6 | **Correr `scripts/verify-deletion.mjs`** contra una cuenta descartable, **en local contra dev** (nunca producción), y mirar una corrida del cron de retención en los logs de Vercel | Saber que borrar una cuenta borra de verdad. El código y la configuración están completos (`CRON_SECRET` puesto; revisado el 17/12); lo que falta es verlo pasar. **17/12:** procedimiento paso a paso, con lo que hace falta (dirección `+e2e` o `@example.com`, `.env.local` de dev con claves `sk_test_`, el backstage local para borrar sin esperar 30 días) | ~20 min + ~5 min de logs | 25/09 | `docs/compliance/borrado-de-cuenta-verificacion.md` §3 |
| 15 | **H-1 y H-2: elegir A o B** en cada una. Hay maquetas de las cuatro opciones. En las dos de H-1, el aviso de pago fallido sigue donde está hoy: la franja en todas las páginas y la tarjeta arriba del dashboard | Que un lote los haga sin adivinar | ~10 min de lectura | 20/09 | `docs/qa/decisiones-h1-h2.md`; banco L21.9 |
| 14 | **H-6 y H-7: elegir** sobre la propuesta escrita: qué entra en «Settings / Ajustes» y qué en «Help Center / Ayuda», si la ruta `/dashboard/account` se mantiene, y si el formulario de contacto va al pie del Help Center | Dos cambios de navegación. **La lista ya no hay que armarla** (lote 21): está ítem por ítem, sacada de lo que el producto tiene. Faltan cinco sí o no | ~15 min de lectura | 20/09 | `docs/qa/propuesta-h6-h7.md`; banco L21.10 |
| 17 | **PostHog: marcar key events** `content_cta_click`, `signup` y `analysis_completed`, y armar el embudo | Ver si el contenido convierte (SEO-E28). Los tres nombres se verificaron contra el código el 06/10. El plan SEO y la lista de verificación de producción pedían `signup_completed` y `first_analysis`, que nunca existieron: **se corrigieron**, y un test falla si el plan vuelve a pedir un evento que el código no emite | 15 min | 26/09 | `lib/analytics/posthog-server.ts`, `lib/analytics/content-events.ts`, `tests/key-events-docs.test.ts` |
| 23 | **Cargar `PAGESPEED_API_KEY`** como secret del repo (GitHub → Settings → Secrets and variables → Actions) y correr una vez el workflow «Core Web Vitals log» | SEO-E31 deja de ser una tarea manual: cada lunes una fila en `docs/seo/cwv-log.md`, con commit del bot. Falló cada lunes del 12/10 al 15/12 con «Falta PAGESPEED_API_KEY» (`gh run list --workflow "Core Web Vitals log"`). **Desde el 16/12 (tarea 15 del lote) sin la key ya no falla: se saltea**, con un aviso en el resumen del run que dice «salteado, no medido», y no escribe nada. Un run verde de ese workflow con ese aviso **no** es una medición. `docs/seo/cwv-log.md` sigue sin filas. La key sale de Google Cloud (PageSpeed Insights API); nadie más la ve | 10 min | 10/10 | Banco L19.2; `scripts/psi-log.mjs` |
| 49 | **Decidir qué hacer con «Supabase Preview»** en la consola de Supabase: proyecto de **dev** `djoutoutkukpjrdgjqkb` → Project Settings → Integrations → GitHub. Si las migraciones de dev se aplican a mano (lo que dice `docs/runbooks/deploy-and-rollback.md`), desconectar la integración o apagar el despliegue automático a la rama de producción; si alguien cuenta con que aplique las migraciones a dev en cada merge, dejarla | Que deje de aparecer una cruz roja en `main` que no es del CI. No es un workflow del repo: en los PR se saltea siempre (las ramas de preview están apagadas) y en cada push a `main` se conecta a la base de dev. Falló 2 veces de 64 (25/11 y 13/12, «failed to connect to postgres … connection refused», del lado de Supabase) y 3 quedaron «in progress» para siempre. Nada del repo lo arregla. **No bloquea merges** (`main` no tiene checks requeridos); si algún día se activa la protección, no marcarlo como requerido | 5 min | 16/12 | `docs/ci.md` §3 |
| 24 | **Confirmar la excepción de escritura del workflow de CWV** | Es el primer workflow del repo con `contents: write`, en un job que no corre node ni npm; `tests/workflow-integrity.test.ts` lo permite sólo con esas condiciones. Si preferís que ningún workflow escriba, la salida es que el job abra un PR en vez de empujar a `main` | Una decisión, leyendo `.github/workflows/cwv-log.yml` | 10/10 | Resumen del lote 19 |
| 18 | **SEO-E22: crear los perfiles** de Product Hunt, AlternativeTo, Crunchbase (bajo StageLink LLC), X, TikTok y Wikidata, y completar el de Instagram | El `sameAs` de la entidad. Hoy tiene uno solo (Instagram, vacío). **El texto de cada perfil ya está escrito** (lote 18; **puesto al día el 16/12** contra los precios y las funciones de ese día), con el largo que acepta cada sitio, las seis capturas a tomar (con un CSV del set de ejemplo para importar) y los pasos de cada alta. El `sameAs` final está comentado en `lib/seo.ts`: sólo falta abrir las cuentas, pegar y pasar las URLs. Product Hunt cambió sus límites (el nombre, hasta 40) | ~2 h y media: ~30 min de capturas y ~2 h de cargar, ya sin redactar. Crunchbase, AlternativeTo y Wikidata revisan cada entrada nueva y pueden tardar días o rechazarla; el plazo no está confirmado. Wikidata conviene después de la primera mención en un medio (SEO-E25) | 19/09 | `docs/seo/entidad-perfiles.md`. Desde el lote 20, el enlace de cada perfil hacia el sitio va etiquetado: el ejemplo de Product Hunt está en `docs/seo/utm-convention.md`, «Tres ejemplos reales» |
| 25 | **La primera revisión mensual (SEO-E27)**: Search Console y la corrida de visibilidad en IA (SEO-E04), el primer lunes | Los dos instrumentos existen desde el lote 19 y están vacíos a propósito: correrlos necesita tus cuentas de los cinco motores y la consola. **Diciembre: la mitad de la máquina está hecha** (16/12, `docs/seo/revision-mensual-2026-12.md`: 0 huérfanas, 0 comparaciones vencidas, sitemap sano, dos defectos de JSON-LD arreglados); la nota tiene «sin dato» en todo lo que es tuyo, con el paso exacto de cada pantalla y cada motor | ~25 min de Search Console + ~55 min de los cinco motores | 19/09 | `docs/seo/runbook-revision-mensual.md`, `docs/seo/ai-visibility-tracker.md` |
| 19 | **SEO-E03: las diez búsquedas** de la línea de base, con Search Console abierto | La comparación contra agosto. `docs/seo-aeo-baseline-2026-09.md` no existe | ~1 h | 19/09 | `docs/seo/SEO-PLAN.md` SEO-E03 |
| 12 | **Una ventana para cargar contra Vercel** | Contestar si se cumple el pico (50 usuarios, 2 s). Un proceso local **no** lo cumple; sólo una medición contra el despliegue real dice si Vercel lo absorbe | Elegir día y hora | 02/10 | `docs/qa/carga-2026-10.md` |
| 21 | **J.3**: exportar un CSV, mirar el nombre y re-subirlo guardado desde Excel en español | Validar H-8 (el nombre ya no termina en `.app.csv`). Pasó la primera ronda; falta el nombre. J.4 es la fila 4 | ~10 min | 20/09 | Banco J.3, tanda 01 §H-8 |
| 22 | **A5.4: alguien que nunca usó el producto**, cronometrado | El hallazgo que más probablemente explique por qué la mayoría de los registrados tiene 0 o 1 playlist | Una persona y 30 min | 17/09 | Banco A5.4, `docs/qa/spec-auditoria360-f1-producto-ux.md` |
| 10 | **Restaurar un backup** a un proyecto descartable y cronometrarlo (A4.2). Antes, leer en la consola si PITR está habilitado | El número de tiempo de recuperación, y el único control de Operación que hoy es una hipótesis | 1–2 h, sin confirmar: nunca se corrió, y la primera vez suele tardar más | 17/09 | Banco A4.2, `docs/runbooks/backup-restore.md` |
| 51 | **El panel de admin, en dos consolas y dos decisiones** (hallazgos S-08, S-17, S-05 y S-04 del registro de seguridad): (1) ~~en Vercel, confirmar que `BACKSTAGE_ADMIN_EMAILS` está seteada en producción~~ **está** (`vercel env ls`, 17/12): falta sólo confirmar que el panel abre; (2) en WorkOS, prender MFA para las cuentas admin; (3) decidir si HSTS pasa a `includeSubDomains`; (4) después del deploy del PR de remediación, mirar en los logs de Vercel los eventos `csp.violation` durante un par de semanas y decidir si la CSP pasa a enforcement | (1) habilita el cambio de código que hace que «sin variable» signifique «sin admins» (hoy el fallback es un mail escrito en el código); (2) cierra S-17; (3) y (4) cierran S-05 y S-04. **Ya no son pendientes** `CRON_SECRET` ni las migraciones 0027–0029: se resolvieron en septiembre y el registro recién lo reconoció el 16/12 | ~25 min de consola + dos decisiones (la de CSP, con dos semanas de reportes a la vista) | 16/12 (S-08 y S-05 esperan desde el 11/09) | `docs/security/remediation-register.md` §7; banco REM |
| 26 | **IAM de Vercel y Supabase** (A6.1): miembros, roles, tokens; variables por entorno; si los deploys de preview abren sin sesión | El criterio que falta de la fase F4 de Seguridad. Hoy no se puede afirmar quién puede leer la service-role key ni hacer un deploy | ~1 h | 11/09 | `docs/security/spec-f4-infraestructura-cloud.md` |
| 48 | **Backstage por subdominio: correr la sesión SESION del banco (SESION.3 y SESION.4).** ~~Mirar en Vercel en qué entornos está `WORKOS_COOKIE_DOMAIN`~~: **sólo en Production** (`vercel env ls`, 17/12), que es lo correcto. **Verificado el 16/12 sin consola**: `backstage.energycurve.app` sirve esta app (redirige al login del origen principal con `returnTo=/backstage`) y producción emite las cookies de AuthKit con `Domain=.energycurve.app`, así que la variable está en producción con el valor correcto. **No verificado**: entrar al panel con sesión por el subdominio, los otros entornos, y que `BACKSTAGE_ADMIN_EMAILS`, que sí está (17/12), tenga el mail con el que entrás (ROB.1) | Que el subdominio muestre el panel con la sesión de `energycurve.app`. Si la variable estuviera en *Preview*, el login en los previews (`*.vercel.app`) no guardaría la sesión: el navegador descarta una cookie con un dominio ajeno. `energycurve.app/backstage` funciona igual en cualquier caso | ~10 min | 16/12 | `docs/runbooks/backstage-acceso.md` §3 y §5; banco SESION |
| 27 | **Una rotación de higiene** de una credencial que el usuario no vea, cronometrada (A6.2) | Ninguna de las 13 credenciales se rotó nunca; el runbook existe y no se probó. La primera rotación dice cuánto tarda el procedimiento sin costo para nadie | ~30 min | 21/09 | `docs/runbooks/secret-rotation.md`, `docs/security/spec-f5-datos-cifrado-backups.md` |
| 7 | **DPAs** (A7.2): Vercel, Supabase, WorkOS, Stripe, PostHog, Resend, Anthropic, y **Sentry**, que no estaba en la lista. **16/12: dos se leyeron.** Anthropic: el DPA va incorporado en los Commercial Terms y rige desde el primer uso de la API, con SCC; falta sólo confirmar en console.anthropic.com que la cuenta está bajo esos términos (~5 min). Sentry: su DPA **no** es automático, hay que aceptarlo — si la fila 8 confirma que está activo | Las tres preguntas legales de transferencias internacionales (`international-transfers.md` §2.2) y el registro de encargados | ~2 h, la mayoría autoservicio (Anthropic: ~5 min) | 17/09 (Sentry: 02/10) | Banco A7.2, `docs/compliance/auditoria-flujos-anthropic-sentry-2026-12.md` §6 |
| 8 | **Sentry (H-20): decidir si se activa.** **17/12:** `SENTRY_DSN` **no está** en Vercel Production (`vercel env ls production`, sólo nombres), y sin DSN el reportero no manda nada (`lib/observability/sentry.ts`): **hoy Sentry no recibe datos y no se declara** (criterio de Crisp). El texto para la lista pública y la política, EN y ES, se mergeó el 17/12 (#360) sin DSN y **se revirtió el 18/12**: declaraba un encargado que no recibe nada. **Condición para volver a aplicarlo, todo en el mismo momento:** (1) `SENTRY_DSN` cargado en Vercel Production; (2) el DPA de Sentry firmado (fila 7); (3) la región que diga el host del DSN (`us` o `de`) escrita en el texto; (4) revertir el revert (`git revert` del commit del revert de #360) y mover `SUBPROCESSORS_UPDATED` y `PAGE_LAST_MODIFIED["/subprocessors"]` a ese mes. Si no se va a activar, H-20 queda «no aplica» | Cerrar H-20 en Asana: con lo de hoy ya se puede, como «no aplica mientras no haya DSN» | La decisión; si se activa, ~15 min (DSN + DPA + mergear el PR) | 02/10 | `docs/compliance/international-transfers.md` §2 y §2.3; auditoría de flujos §2 |
| 9 | **Resend: confirmar la región del dominio** de envío en Resend → Domains, y **aprobar o no** la línea nueva de Resend para `/subprocessors` (propuesta, sin aplicar) | **17/12:** el DNS público dice **São Paulo** (MX de `send.energycurve.app` = `feedback-smtp.sa-east-1.amazonses.com`); falta leerlo en la consola. La página pública dice «Resend (United States)» y le atribuye sólo contraseñas y códigos, cuando hoy manda también compras, pagos, borrados y pedidos de privacidad (los códigos los manda WorkOS) | 1 min + leer la propuesta | 02/10 | `international-transfers.md` §2 y §2.3 |
| 55 | **ImprovMX y la casilla de Gmail: a dónde van los mails que la gente nos escribe.** (1) ImprovMX → `energycurve.app` → Aliases: a qué casilla reenvía `hello@` y los demás; (2) si la casilla de Gmail que es el default de `CONTACT_INBOX_EMAIL` (formulario de contacto y avisos de pedidos de privacidad) es personal o de Workspace; (3) decidir si los dos se declaran como encargados | Los pedidos de derechos llegan a `hello@energycurve.app`, que entra por ImprovMX (MX del dominio, DNS público del 17/12), y el formulario termina en Gmail. Ninguno de los dos estaba en el RoPA, en el mapa ni en `/subprocessors`, porque no salen del código sino del DNS y de un valor por defecto. Agregados al RoPA y al mapa el 17/12 como «sin confirmar» | ~15 min + la decisión | 17/12 | `international-transfers.md` §2 y §2.3; `ropa.md`, Encargados |
| 20 | **La palabra «AI»**: si el producto la quiere en su posicionamiento | Un hueco del mapa de keywords (`ai dj set planner free`) | La decisión | 27/09 | `docs/seo/keyword-map.md:251` |
| 54 | **Decidir cómo ver los registros por método** (Google o contraseña). Desde el PR de `claude/mails-activacion-politica`, el alta con Google emite `signup` con `method` (antes no emitía nada: las altas con Google faltaban del embudo de PostHog). Para el backstage hay dos opciones: A, partir «registros» del panel de Analytics por método, desde PostHog y sin migración; B (recomendada), una columna `profiles.signup_method` con su migración (**propuesta, sin archivo**, con el siguiente número libre: la 0041 pasó a «¿Cómo nos conociste?») para cruzarlo con activación y pago desde Supabase. De los ~330 usuarios que ya existen no se puede saber el método desde nuestra base: sólo WorkOS lo sabe, y consultarlo es un script de sólo lectura que no se corrió | Saber cuántos entran con Google y cuántos con contraseña, y si uno activa más que el otro | ~5 min decidir; si es B, 5 min de SQL por proyecto y ~½ día de código | 17/12 | `docs/proposals/metodo-de-registro.md` |
| 56 | **Opcional: apagar «Enable AI training on anonymized data»** en la configuración de la organización de PostHog. Robertino lo vio prendido el 17/12/2026 y decidió no tocarlo por ahora | Nada se rompe si queda prendido. Queda anotado para que sea una elección y no un default que nadie miró. No se sabe qué hace PostHog con eso más allá del nombre del ajuste | 2 min, si se decide | 17/12 | `docs/compliance/ropa.md` T5, Configuración; `docs/compliance/privacy-by-design.md` §6 |
| 62 | **Decidir sobre el mail de reactivación** (apagado, sin código de envío): (1) aprobar o corregir los cuatro textos, que están en el PR de `claude/mail-reactivacion-2612`; (2) la base legal: interés legítimo o pedir consentimiento, mirado por alguien que sepa, y la frase nueva de la política; (3) si se hace la baja de verdad (una columna en `profiles`, con el siguiente número de migración libre, más un link en el mail); (4) si quien analizó y no tiene última visita registrada cuenta como «no volvió». El flag `REACTIVATION_EMAILS_ENABLED` va último, y hoy prenderlo no manda nada | Escribirles a las cuentas que nunca crearon nada y a las que analizaron y no volvieron (paso 4.1 del plan de conversión y ROB.40). La política publicada promete como mucho un recordatorio, y el que ya sale dice que es el único | ~15 min los textos y el conteo (`scripts/reactivation-emails.mjs --dry-run`) + la consulta legal | 26/12 | `docs/proposals/mail-reactivacion.md`; banco REACT |

## Resuelto

**26/12/2026, «¿Cómo nos conociste?»:**

- **66 · Aplicar la migración 0041.** Robertino la corrió en dev y en
  producción después de mergear robertinoc/energycurve#393. El recorrido se
  probó en dev (aparece, guarda y no vuelve); en producción no se miró.

**Dejó de hacer falta el 26/12/2026:**

- **16 · SEO5.3, elegir una salida para el LCP del banner.** Con la portada nueva
  el banner ya no es lo más grande que pinta la página, así que no hay nada que
  elegir: ni recortar el texto, ni pintarlo antes. En un teléfono lento, `/` pasó
  de 3,1 s a 1,0 s en local. Un test avisa si el banner vuelve a ganar. Detalle:
  `docs/qa/lighthouse-budgets.md`, 26/12.

**Decidida y aplicada el 18/12/2026:**

- **58 · la IA con la curva del DJ.** La ruta de la ordenación con IA calcula
  la curva con `resolveDjTarget` (`services/dj-target-service.ts`), la misma
  función que usa el análisis: plantilla si es PRO+, forma si es PRO, curva de
  género y contexto si no. La reciben la IA (`ideal_curve`), el plan B, la
  reparación de respuestas y la clave del caché. Sin forma ni plantilla, el
  payload sale igual que antes. Tests: `tests/smart-order-target.test.ts`.
  Mergeada el 18/12 (#368).
- **59 · la regla 4 del prompt.** Decisión de Robertino: «que termine donde
  termina la curva». El prompt de sistema dice ahora «end where the ideal
  curve ends (a strong, high-energy closer when it ends high)», y la nota que
  acompaña al resultado con IA dice «un cierre donde termina la curva» (EN y
  ES). No se hizo la prueba con ~10 llamadas reales que proponía la propuesta
  (no se llama a la API de Anthropic desde estas sesiones): se mira a mano en
  PROD20.1. Tests: `tests/smart-order-target.test.ts`.

**Resuelta el 18/12/2026, con lo que corrió Robertino:**

- **57 · migraciones 0039 y 0040.** Aplicadas en dev y en producción el
  18/12, después del merge de #364. Desde ahí se guarda el registro de la
  respuesta sobre la analítica (`analytics_consent_records`) y
  `smart_order_runs` dice qué tenía mal una respuesta de la IA, si se reparó y
  si se reintentó. Para confirmarlo: `node scripts/migration-status.mjs --sql`.

**Decidida el 17/12/2026 por Robertino; aplicada en el PR de producto del
18/12:**

- **37 · el plazo de la ordenación.** Baja de 120 s a 45 s
  (`SMART_ORDER_DEADLINE_MS`). Dato de producción del 08/12 al 17/12, sin
  pensamiento: 10 ordenaciones hechas por la IA, típico 6,5 s, máximo 7,9 s,
  hasta 67 temas. 45 s es más de cinco veces la más lenta. Los textos de la
  espera leen el plazo del servidor («como máximo, 45 segundos»). Sin medir en
  esta configuración: 80 temas, el tope.

**Decididas el 17/12/2026 por Robertino; aplicadas en el PR de textos legales
del mismo día (`claude/decisiones-legales-1712`):**

- **52 · la base legal de la IA.** Opción (a): la política dice que la
  sugerencia con IA corre «porque la pediste» (ejecución de un contrato), y
  deja de listarla entre los consentimientos. La línea de Anthropic, en la
  política y en `/subprocessors`, nombra todo lo que sale según la auditoría
  del 16/12: energía, género, contexto y curva incluidos. RoPA T9 alineado.
- **29 · el primer contacto, en la política.** La frase aprobada, EN y ES,
  en «What we collect» / «Qué recopilamos».
- **1 · «Discard client IP data» en PostHog.** Robertino lo prendió en el
  proyecto 398680 el 17/12/2026. **Estaba apagado hasta ese día:** PostHog
  pudo guardar la IP de la conexión de los eventos de quien aceptó la
  analítica hasta el 17/12. El ajuste no es retroactivo: los eventos
  anteriores pueden tenerla todavía. Anotado con la fecha en
  `privacy-by-design.md`, el RoPA (T5) y §H-17 de la tanda 01.
- **2 · la frase de la IP, publicada.** `/subprocessors` dice ahora que la IP
  le llega a PostHog con cada pedido y que PostHog la descarta; el export de
  datos dice desde cuándo. El banner no cambia: con el ajuste prendido, «nunca
  graba tu IP» es cierto.

**Decididas o hechas el 17/12/2026 por Robertino; anotadas en el PR de
documentación del mismo día (`claude/decisiones-docs-1712`):**

- **5 · R9, cuentas inactivas: opción C.** No se expira ninguna cuenta, por
  decisión. Revisión en junio de 2027; la opción a evaluar entonces es A con 24
  meses. La política no cambia y no hay código. `r9-cuentas-inactivas.md`, gap
  assessment R9, RoPA T1, `privacy-by-design.md` §3.
- **12b · H-23: el orden sugerido se queda en el render** de la página de
  análisis. Revisión con más de 20 usuarios simultáneos o en junio de 2027.
  Tanda 01 §H-23, `docs/qa/carga-2026-10.md`.
- **34 · la 0032 en producción.** La aplicó Robertino el 17/12, junto con la
  0038. Tanda 01 §H-26, `docs/qa/migraciones-revision-2026-10.md`.
- **Retención de PostHog: 1 año** («Default (1 year)», plan Free), leída por
  Robertino en la consola el 17/12. No tenía fila: el RoPA decía «sin
  confirmar» en tres lugares y ahora dice el número.
- **`ACTIVATION_EMAILS_ENABLED=true` en Production desde el 17/12**, con
  `CRON_SECRET`, `RESEND_API_KEY` y `RESEND_FROM_EMAIL` presentes. La fila 43
  sigue, sólo para verificar.

**Resueltas el 17/12/2026:**

- **0038 · la migración de las cancelaciones de la ordenación, en
  producción.** La aplicó Robertino el 17/12 en el SQL Editor de
  `iwzkzybzadsmnwilcity`. No tenía fila: entró y salió el mismo día.
- **0036, 0037 y 0038 en dev.** El 17/12, consultas de sólo lectura contra
  `djoutoutkukpjrdgjqkb` con la service key del `.env.local` (nada impreso):
  `smart_order_runs.duration_ms` y `track_count` (0036),
  `tracks.musical_key_source` (0037) y la tabla `smart_order_cancellations`
  con `order_id` y `created_at` (0038) contestan sin error. Las tres ya
  estaban. **Lo que una consulta por PostgREST no ve** son las tres
  restricciones, el índice y el RLS. Para verlos, en el SQL Editor de dev
  (no hace falta connection string):

  ```sql
  select 'constraint' as tipo, conname as nombre from pg_constraint
   where conname in ('smart_order_runs_duration_ms_nonnegative',
                     'smart_order_runs_track_count_positive',
                     'tracks_musical_key_source_valid')
  union all
  select 'index', indexname from pg_indexes
   where schemaname = 'public' and indexname = 'smart_order_cancellations_created_at_idx'
  union all
  select 'rls', relname from pg_class
   where relname = 'smart_order_cancellations' and relrowsecurity;
  ```

  Tienen que salir **5 filas**. Si falta alguna, pegar en orden
  `supabase/migrations/0036_smart_order_run_duration.sql`,
  `0037_track_key_source.sql` y `0038_smart_order_cancellations.sql`: las tres
  son idempotentes (`if not exists`), así que pegarlas de nuevo no rompe lo que
  ya está. `node scripts/migration-status.mjs --sql` imprime la consulta de
  todas las migraciones, para el mismo SQL Editor.
- **`CRON_SECRET` en producción, otra vez confirmado.** Figura en `vercel env
  ls production` (creado el 20/09) y las dos rutas de cron contestan 401 sin
  el bearer. La tarea de Asana del borrado de cuenta lo daba por faltante: no
  falta. Siete documentos que decían lo contrario, corregidos en el PR del
  17/12.
- **30 · el primer contacto, al retirar el consentimiento.** Decidido por
  Robertino el 17/12: se borra también del perfil cuando el retiro pasa con
  sesión iniciada. `FirstTouchCapture` manda un `DELETE` en la transición de
  «sí» a otra cosa y el servidor borra las siete columnas
  (`eraseFirstTouch`). Sin sesión no hay perfil que tocar. Detalle y límites:
  `docs/seo/primer-contacto.md`, «Consentimiento».
- **53 · «el único» en la portada y el FAQ.** Decidido por Robertino el 17/12:
  la portada usa la frase aprobada («EnergyCurve lee el set que armaste vos y
  te muestra…»), el FAQ la misma idea, en EN y ES.
  `tests/positioning-no-exclusivity.test.ts` falla si vuelve «el único» / «the
  only one» en esos dos lugares.

**Resueltas el 15 y el 16/12/2026:**

- **42 · el cliente con dos suscripciones PRO.** Lo resolvió Robertino el
  15/12 con el caso «el cliente prefiere subir a PRO+ en vez del reembolso»:
  la suscripción del 04/12 se actualizó a PRO+ sin prorrateo, la del 11/12 se
  canceló sin reembolso, y el perfil se verificó como `pro_plus` en
  producción. Lo cuenta Robertino; desde acá no se consultó ni Stripe ni la
  base de producción. #332, que impide el duplicado, está desplegado desde el
  13/12 a las 04:17 UTC (API de deployments de GitHub, leída el 16/12). El
  procedimiento quedó escrito en `docs/runbooks/suscripciones-duplicadas.md`
  con el PR de la tarea 2 del lote (#344). Las siete filas `DUP` del banco
  (#350) comprueban el arreglo; todas son a mano, con Stripe en modo test.
- **36 · la 0036 en dev.** El 16/12, una consulta de sólo lectura contra dev
  (`select duration_ms, track_count from smart_order_runs limit 1`, con la
  service key del `.env.local`) contestó sin error: las dos columnas existen.
  En producción estaba desde el 02/12. No se corrió `migration-status.mjs`,
  que pide una connection string que no hay en esta Mac.
- **El saldo de Anthropic, recargado el 15/12 por Robertino.** No había fila
  abierta (la 4 salió el 26/11). Si el saldo se agotó antes y desde cuándo
  cayó la IA al heurístico **no se verificó desde acá**: lo dice el panel
  Users del backstage (`smart_order_runs`, motivo `unfunded`). La alerta por
  mail para que la próxima vez se sepa el mismo día es la tarea 3 del lote
  (#339).

**Resuelta el 08/12/2026, con lo que hizo Robertino:**

- **40 · la migración 0037** (`tracks.musical_key_source`, PR #326). Aplicada
  en producción por Robertino el 08/12/2026. En dev la columna ya estaba: una
  consulta de sólo lectura la encontró ese día. Desde ahí cada tonalidad
  guarda de dónde salió, y volver a medir puede rehacer una detectada.

**Resueltas el 07/12/2026, con lo que hizo Robertino:**

- **31 · `POSTHOG_PERSONAL_API_KEY` y `POSTHOG_PROJECT_ID` en producción.**
  Cargadas el 10/11/2026; el panel de Analytics mostró datos ese día (la línea
  de base de `docs/conversion-plan.md` §6 sale de ahí). La consulta de uso de
  herramientas (banco L20.6) sigue sin una corrida propia de una sesión de
  Claude: no hay clave en esta Mac.
- **36, la mitad de producción.** La 0036 se aplicó en producción el
  02/12/2026; Robertino confirmó `duration_ms` y `track_count`. La fila sigue
  abierta por dev.

**Resuelta el 07/12/2026, sin trabajo tuyo:**

- **33 · releer las fuentes de las comparaciones.** Se releyeron las 20
  fuentes de las seis páginas `/compare/*`. Abrieron todas, `serato.com`
  incluido, así que las seis pasan a `verifiedAt: 2026-12-07` y el chequeo de
  antigüedad da 6 de 6 en verde (antes, 6 de 6 en rojo). Lo que cambió en las
  fuentes:
  - Mixed In Key rehízo su sitio y ninguna cita de la tienda sigue: se
    reemplazaron por las de `/learn-more/`. Su edición Pro ahora sugiere el
    tema siguiente («Dynamic Playlist»), y la página lo dice.
  - El Weekend Pass de SetFlow subió de £2,99 a £3,99.
  - Traktor pide macOS 15, 26 o 27, y djay Pro, macOS 12 y Windows 10 22H2.
  - Serato reescribió DJ Lite y una frase de su FAQ.

  **Mitad pendiente de H-24, cerrada:** la frase del hardware que desbloquea
  DJ Pro sigue en `serato.com/dj/pro` y no en la página de precios; la
  atribución del lote 21 era correcta.

  **Lo que no se pudo leer en dólares:** Rekordbox y Lexicon muestran euros
  desde España y no tienen selector de moneda. Se publican en euros, con esa
  aclaración. Lexicon además cambia las cifras (9,49 € contra los US$10,49 de
  antes). Registro completo en `docs/seo/competitor-facts-2026-12-07.md`.

**Resuelta el 02/12/2026, con la decisión de Robertino:**

- **38 · apagar el pensamiento de la IA al ordenar.** Decidido: se apaga
  (`thinking: { type: "disabled" }` en el modelo por defecto, mismo modelo,
  mismo `effort: "low"`, mismo plazo). Se basa en 4 corridas sobre el
  MINITEL: con el pensamiento como estaba, 8 s o 93 s para la misma entrada;
  apagado, 7,9 s y 10,5 s, con puntaje y armonía parecidos. Es una muestra
  chica: se revisa con `smart_order_runs.duration_ms` cuando haya corridas
  reales (necesita la 0036, fila 36).

**Resueltas el 26/11/2026, con lo que corrió Robertino:**

- **4 · crédito en la cuenta de Anthropic (H-9).** Cargado el 26/11. Hizo falta
  además arreglar el corte de tiempo de la ruta (#310 y #311). La primera
  ordenación hecha por la IA quedó registrada a las 10:34 UTC: «Reordenado con
  IA», score de 5.5 a 8.8. Historia completa en `docs/conversion-plan.md`,
  sección 7.

- **35 · la migración 0035.** Pegada en el SQL Editor de dev y de producción:
  «Success. No rows returned» en los dos. Como la migración es
  `create table if not exists`, eso alcanza para saber que la tabla existe.
  La consulta de control (`select count(*)`) no se corrió. Desde ahí la ruta
  ya puede escribir en cuanto se despliegue #308.

**Resueltas el 21/10/2026 (lote 22), con lo que corrió Robertino:**

- **28 · la migración 0034.** Dev: la consulta del runbook decía «ESTÁ» antes
  de aplicar nada. Producción: «NO ESTÁ» → se pegó el bloque del runbook →
  «ESTÁ — 0034 aplicada: 7 de 7 columnas y la restricción». Desde ahora cada
  registro en producción guarda su primer contacto (si aceptó la analítica).
- **11 · qué migraciones tiene cada entorno.** Sin connection string: la
  consulta de `node scripts/migration-status.mjs --sql`, en el SQL Editor de
  los dos proyectos. Dev («TEST»): 34 de 34. Producción: 33 de 34, falta la
  0032 → fila 34. `docs/qa/migraciones-revision-2026-10.md`.
- **32 · qué commit sirve producción.** Lo mismo que `main` en `131d4df`:
  producción servía los tres cambios observables del lote 21 y entre el último
  (`ab58552`) y `131d4df` no cambia nada servido. Hash exacto sin confirmar.

Podado el 10/10 (lote 19). Lo resuelto vive en el historial de este archivo y
en el traspaso, no acá: las dos filas que había (`CRON_SECRET` en Vercel, 401
desde el 02/10, y las 32 migraciones de dev) se verificaron el 02/10 y no
esperan nada tuyo.

**La fila 0 se resolvió el 20/10 (lote 20), mirando producción:** la API de
Vercel (`vercel api /v9/projects/energycurve`, sólo lectura) dice que el target
de producción es **`472535c`**, READY, con los alias `energycurve.app`,
`www.energycurve.app` y `backstage.energycurve.app`; `f59cf52` es ancestro de
`472535c` y su lockfile tiene `next` **16.3.8**. La RCE de `next/og` ya no está
en producción. Lo que sigue abierto de ese deploy es el banco L19.1 (mirar las
tarjetas sociales).

**La 13 se hizo en el lote 21** (21/10): «Manage billing» pasó a «Manage
subscription» en los dos textos, en los dos idiomas, con un test que falla si
vuelven a divergir. Falta verlo en producción (L21.3).

**L19.1:** después del deploy que trajo `f59cf52`, Robertino mandó una captura de
`https://energycurve.app/opengraph-image` con la tarjeta bien. El estado de
esa fila del banco lo marca él: el lote 21 no toca filas existentes.
