# Roadmap 2027: log

Una entrada por sesión, la más nueva arriba: fecha, cuenta, qué se hizo, tareas
de Asana tocadas y PRs. El circuito está en [`README.md`](README.md).

## 26/12/2026 · cuenta Migbirds (Claude Code), Users con resumen y subpáginas

- **Qué se hizo:** «Details» pasa de cuatro filas de texto a cuatro tarjetas, y
  cada una abre su página: Revenue, Origin, Audience y Operations, también en el
  menú. Los avisos de arriba de Users llevan a esas páginas.
- **Asana:** nada tocado.
- **PRs:** el de `claude/backstage-users-subpaginas`, sin mergear. Va tercero,
  después de Year y de Opportunities.

## 26/12/2026 · cuenta Migbirds (Claude Code), Opportunities como tablero

- **Qué se hizo:** Opportunities pasa a tarjetas por nivel (actuar, mirar, saber),
  sin nombres ni emails, cada una con el trabajo que ya tiene detrás. Se suman
  pagos fallando, checkouts sin pagar, registros del mes contra el anterior y
  origen desconocido. Lo resuelto (#387, #393) va aparte.
- **Para quien cierre una tarea del roadmap o una fila de pendientes:** si está
  citada en `lib/backstage/opportunity-work.ts`, un test falla hasta actualizarla.
- **Asana:** nada tocado.
- **PRs:** el de `claude/backstage-oportunidades-tablero`, sin mergear. Va después
  del de Year.

## 26/12/2026 · cuenta Migbirds (Claude Code), Year por año

- **Qué se hizo:** el backstage tiene una página por año (2026, 2027 y las que
  vengan), con seis tarjetas y sus barras por mes. El texto largo pasó a un ícono
  por fila, a la vista «Report» y al CSV. `/backstage/year-2026` redirige.
- **Migración 0042 escrita y sin aplicar** (pendientes, fila 67): guarda cada mes
  cuántas cuentas pagan por plan y cuántas son de cortesía. Un cron diario
  reescribe la fila del mes en curso.
- **Asana:** nada tocado.
- **PRs:** el de `claude/backstage-year-por-anio`, sin mergear.

## 26/12/2026 · cuenta Migbirds (Claude Code)

- **Qué se hizo:** los avisos de arriba de Users en el backstage se pueden
  ocultar (los de riesgo, sólo 24 h) y el de pago fallando dice quién, abre
  Stripe y permite escribirle. **Asana:** nada tocado.

## 26/12/2026 · cuenta Migbirds (Claude Code), 0041 aplicada

- **Qué se hizo:** Robertino mergeó #393 y corrió la 0041 en dev y producción.
  En dev, con la cuenta FREE de tests: la pregunta aparece, guarda la respuesta
  y no vuelve. Producción sin mirar.
- **Asana:** nada tocado.
- **PRs:** el de `claude/0041-applied`, sin mergear.

## 26/12/2026 · cuenta Migbirds (Claude Code), «¿Cómo nos conociste?»

- **Qué se hizo:** pregunta opcional tras un análisis, una vez por cuenta, sin
  texto libre; panel «What they told us»; política EN/ES, RoPA con ponderación,
  export. Borrado: con la fila del perfil.
- **Migración 0041 escrita y sin aplicar** (pendientes, fila 66).
- **Asana:** nada tocado.
- **PRs:** el de `claude/heard-from-survey`, sin mergear.

## 26/12/2026 · cuenta Migbirds (Claude Code), contrato de backstage

- **Qué se hizo:** `docs/backstage-contract.md`, común con StageLink, aplicado
  acá: menú lateral con grupo Product, ancho completo, «Reached value» y
  «Gifted», y ningún porcentaje con menos de 20 casos.
- **Cuentas internas:** la regla está en `lib/backstage/internal-accounts.ts` y
  la pestaña Users dice cuántas coinciden. **No se descuentan todavía.**
- **Sin Feedback:** no hay encuesta. **Asana:** nada tocado.
- **PRs:** el de `claude/backstage-contract`, sin mergear.

## 26/12/2026 · cuenta Migbirds (Claude Code), export de datos

- **Qué se hizo:** la descarga de datos de la cuenta suma los campos del perfil
  que faltaban: primer contacto, última visita y país, suspensión, pedido de
  borrado y motivo de cancelación. El ROPA decía que el primer contacto ya salía.
- **Fuera de este cambio:** `privacy_requests`, `billing_events` y
  `admin_audit_log` siguen sin salir en el archivo.
- **Asana:** nada tocado.
- **PRs:** el de `claude/account-export-completeness`, sin mergear.

## 26/12/2026 · cuenta Migbirds (Claude Code), filas de PostHog

- **Qué se hizo:** la consulta de país y origen del backstage no tenía `LIMIT` y
  PostHog devuelve 100 filas por defecto, así que Country y Source salían
  cortados. Ahora pide hasta 10.000 y la pestaña Users avisa si llega al tope.
- **Revisado:** las otras consultas del archivo devuelven pocas filas por
  construcción o ya tenían límite. Sin ver contra el PostHog real.
- **Asana:** nada tocado.
- **PRs:** el de `claude/posthog-person-facts-limit`, sin mergear.

## 26/12/2026 · cuenta Migbirds (Claude Code), rendimiento

- **Qué se hizo:** cuarto y último bloque del sitio público. Las páginas públicas
  vuelven a salir prearmadas del CDN (una cookie en la página de error lo
  impedía), PostHog se descarga recién con el «sí», y la portada baja 74 kB hasta
  cargar. LCP en teléfono lento, en local: 3,1 s la portada vieja, 1,0 s ahora. En
  producción falta medirlo después del deploy (banco PERF26). La fila 16 (SEO5.3)
  se cerró porque dejó de hacer falta.
- **Asana:** nada tocado.
- **PRs:** el de `perf/portada-lcp`, apilado sobre medición (#385).

## 26/12/2026 · cuenta Migbirds (Claude Code, primer import)

- **Qué se hizo:** el primer import de una cuenta que nunca analizó lleva a la
  pantalla del análisis, con el resumen del archivo arriba. Eventos con `auto`,
  y cómo medirlo en `docs/conversion-plan.md` §6.
- **Sin migración.** Scoring, planes y cupos sin cambios. Sin ver en producción.
- **Asana:** nada tocado.
- **PRs:** el de `claude/first-import-analysis-2612`, sin mergear.

## 26/12/2026 · cuenta Migbirds (Claude Code), medición

- **Qué se hizo:** tercer bloque del sitio público. La portada y `/pricing`
  mandan seis eventos a PostHog, detrás del consentimiento: botones del hero, uso
  de la caja, clic por plan, mensual o anual, pregunta abierta y sección vista.
  La lista está en `docs/analytics/eventos-sitio-publico.md`. Falta marcarlos en
  PostHog (fila 65).
- **Asana:** nada tocado.
- **PRs:** el de `feat/medicion-sitio-publico`, apilado sobre planes (#384).

## 26/12/2026 · cuenta Migbirds (Claude Code), planes

- **Qué se hizo:** segundo bloque del sitio público. `/pricing` tiene el menú de
  la portada, cuatro preguntas sobre el pago con su FAQPage, las viñetas de PRO
  y PRO+ ordenadas por lo que gana el DJ, «En camino» aparte de la tabla y el
  ahorro del anual en cada tarjeta. Ningún precio ni límite cambió.
- **Asana:** nada tocado.
- **PRs:** el de `feat/planes-que-venden`, apilado sobre la portada (#383).

## 26/12/2026 · cuenta Migbirds (Claude Code, panel Revenue)

- **Qué se hizo:** panel «Revenue» en Users (quién paga, quién pagó y dejó, y
  por qué), embudo por muro de venta a 90 días, oportunidad «N paid and
  stopped», «stuck-at-wall» dice cuántos pagaron y cuántos pagan hoy, y
  «country-no-paid» sólo salta cuando el cero es raro.
- **Límites:** mensual o anual sólo sale de los payloads de Stripe, que se borran
  a los 90 días; si a una cuenta que paga le falta, no se estima. Los clics de
  muro cuentan sólo a quien aceptó la analítica. Sin ver en producción.
- **Sin migración.** Sólo lectura: no toca precios, gating, checkout ni webhooks.
- **Asana:** nada tocado.
- **PRs:** el de `claude/backstage-revenue-2612`, sin mergear.

## 26/12/2026 · cuenta Migbirds (Claude Code)

- **Qué se hizo:** portada nueva, primero de cuatro bloques sobre el sitio
  público (auditoría del 26/12, 6/10). El título y la herramienta gratis pasan a
  la primera pantalla, de 12 bloques a 8, con una captura real del análisis en
  vez de los gráficos dibujados.
- **Medido (Chromium, build local, `/`):** alto de 8.454 a 6.130 px en
  1440 × 900 y de 16.343 a 10.719 px en 390 × 844; el título pasó de 951 a
  137 px del borde de arriba en el teléfono.
- **Asana:** nada tocado.
- **PRs:** el de `feat/portada-que-vende`. Siguen `/pricing`, medición y
  rendimiento.

## 26/12/2026 · cuenta Migbirds (Cowork)

- **Qué se hizo:** se creó el Roadmap 2027. El artifact muestra el estado por
  tarea.
- **Asana:** los seis proyectos, con 110 tareas (75 nuevas y las 35 abiertas de
  2026 sumadas a los proyectos nuevos), fechas, STATUS, Priority y dependencias.
- **En curso:** foto de fin de año, KPIs del backstage, monitor de caídas y
  conclusión de mayor/menor.
- **PRs:** ninguno en esa sesión.
