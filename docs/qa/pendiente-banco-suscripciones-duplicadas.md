# Filas de banco: suscripciones duplicadas, pendientes de integrar

> **Integradas el 16/12/2026** (tarea 19 del lote del 16/12): la sesión `DUP` está en
> `docs/qa/banco-de-pruebas.html`, al final del array, con una marca de máquina por
> fila (las siete «solo a mano»). Este archivo queda como registro; no hace falta
> pegarlas otra vez.

**13/12/2026.** El banco (`docs/qa/banco-de-pruebas.html`) y su artifact son de
otra cuenta, así que estas filas viven acá, en el formato del array `SESSIONS`,
listas para pegar. **Quien las integre:** copiar el bloque de la sesión `DUP`
arriba de la primera sesión, sumar las filas al número declarado
(`tally-total`) y recontar con

```bash
grep -c 'code: "[A-Z0-9]*\.[0-9a-z]*"' docs/qa/banco-de-pruebas.html
```

Son **siete filas nuevas** (seis desde el 16/12: DUP.3 ya está en el banco
como la sesión `UPG`). Todas en **modo test de Stripe**, con la app local
(`npm run dev`) o un preview que use claves `sk_test_`, y el listener puesto:
`stripe listen --forward-to http://127.0.0.1:3010/api/billing/webhook`.

## La sesión DUP

```js
{
  code: "DUP",
  title: "Un cliente, una suscripción: el caso del PRO comprado dos veces",
  meta: "~35 min · modo test de Stripe siempre · necesita el CLI de Stripe y una cuenta de prueba",
  why: "El 13/12/2026 un cliente PRO pagó PRO otra vez creyendo que sumaba ordenaciones con IA, y quedó con dos suscripciones activas. El checkout no lo impedía y el webhook aplicaba el último evento: cancelar la duplicada lo habría dejado en FREE. Los tests unitarios cubren las reglas; lo que no pueden afirmar es que Stripe de verdad mande los eventos en el orden y con la forma que suponen, ni que la página se lea bien.",
  tests: [
    {
      code: "DUP.1", initial: "validar", title: "Un PRO no puede comprar PRO otra vez desde precios", sub: "La página · el servidor dice lo mismo",
      steps: ["Con una cuenta de prueba en FREE, comprá PRO mensual con <code>4242 4242 4242 4242</code>", "Esperá a que el listener muestre los eventos con 200 y volvé a <code>/pricing</code>", "Mirá la tarjeta de PRO en mensual y en anual", "Repetí en <code>/es/pricing</code>"],
      expect: "La tarjeta de PRO dice «Your current plan» / «Tu plan actual» y la nota de que comprarlo otra vez solo cobraría dos veces. No hay botón de compra en PRO, en ningún intervalo. La tarjeta de PRO+ dice «Change plan» / «Cambiar de plan».",
      ifNot: "Si PRO sigue ofreciendo comprar, mirá en la pestaña de red qué devuelve <code>/api/billing/status</code>: tiene que decir <code>plan: \"pro\"</code>. Aunque la página falle, DUP.2 tiene que pasar."
    },
    {
      code: "DUP.2", initial: "validar", title: "Una pestaña vieja tampoco puede", sub: "El servidor es el límite",
      steps: ["Antes de comprar en DUP.1, dejá abierta otra pestaña en <code>/pricing</code>", "Después de comprar, en la pestaña vieja tocá el botón de PRO", "Probá también, desde la consola del navegador con sesión iniciada: <code>fetch('/api/billing/checkout',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({plan:'pro',interval:'yearly'})}).then(r=>r.status)</code>"],
      expect: "La pestaña vieja muestra «You already have this plan…» / «Ya tenés este plan…» y la tarjeta pasa a «Tu plan actual». El fetch devuelve <strong>409</strong>. En Stripe el cliente sigue con <strong>una</strong> suscripción.",
      ifNot: "Si se abre un checkout de Stripe, frená: es exactamente el defecto. No lo pagues; anotá la hora y avisá."
    },
    {
      code: "DUP.3", initial: "validar", title: "De PRO a PRO+ va por el portal", sub: "Cambio de plan, no una segunda suscripción · ya está en el banco como sesión UPG",
      steps: ["<strong>Integrada al banco el 16/12 como la sesión <code>UPG</code></strong> (UPG.1 a UPG.3), con el flujo nuevo: el cambio de plan abre directo la confirmación de Stripe sobre la suscripción existente, desde el muro y desde «Change plan». Al integrar DUP, no copies esta fila: corré UPG."],
      expect: "Lo que dicen UPG.1 a UPG.3.",
      ifNot: "Ver UPG."
    },
    {
      code: "DUP.4", initial: "validar", title: "Cancelar la duplicada no baja el plan", sub: "El caso real, reproducido · webhook",
      steps: ["Con una cuenta PRO de prueba, creá una segunda suscripción PRO para el mismo cliente desde el panel de Stripe (test) → Customers → el cliente → Create subscription → EnergyCurve PRO mensual", "En Supabase de dev: <code>select plan, plan_status, stripe_subscription_id from profiles where stripe_customer_id = 'cus_…'</code>", "En Stripe, cancelá la suscripción <strong>más nueva</strong> → Immediately", "Repetí la consulta"],
      expect: "Antes y después: <code>pro</code> / <code>active</code>, y <code>stripe_subscription_id</code> es la <strong>más vieja</strong>. En el log del servidor, <code>billing.duplicate_active_subscriptions</code> al crear la segunda.",
      ifNot: "Si queda en <code>canceled</code>, el webhook sigue aplicando el evento en vez de la vigente. Resolverlo a mano: <code>docs/runbooks/suscripciones-duplicadas.md</code>, paso 3b."
    },
    {
      code: "DUP.5", initial: "validar", title: "Un evento de la que no es vigente no la pisa", sub: "PRO y PRO+ en el mismo cliente",
      steps: ["En el cliente de DUP.4 (con una PRO viva), creá desde el panel una suscripción PRO+", "Comprobá que el perfil dice <code>pro_plus</code>", "Ahora editá la metadata de la suscripción <strong>PRO</strong> (agregá <code>prueba=1</code>; no toques <code>profile_id</code>) — eso manda un <code>updated</code> de la que no es vigente", "Repetí la consulta. Al terminar, cancelá ambas"],
      expect: "Sigue en <code>pro_plus</code>, apuntando a la PRO+. El log dice <code>billing.webhook.non_current_subscription_event</code>.",
      ifNot: "Si vuelve a <code>pro</code>, el último evento sigue mandando. Frená y avisá."
    },
    {
      code: "DUP.6", initial: "validar", title: "Cancelar la única sí termina el plan", sub: "Que el arreglo no rompa el caso normal",
      steps: ["Con una cuenta PRO de prueba con una sola suscripción, cancelala → Immediately", "Mirá el perfil"],
      expect: "<code>plan = pro</code>, <code>plan_status = canceled</code>, <code>stripe_subscription_id = null</code>. Volver a <code>/pricing</code> ofrece comprar PRO otra vez.",
      ifNot: "Si queda <code>active</code>, la selección está tratando como viva una suscripción cancelada."
    },
    {
      code: "DUP.7", initial: "validar", title: "El muro de un PRO sin ordenaciones dice las tres cosas", sub: "Tope mensual, día de reinicio, pagar PRO no suma · EN y ES",
      steps: ["Con una cuenta PRO, gastá las 3 ordenaciones con IA del mes (o en dev: <code>feature_usage</code> con <code>used = 3</code> para el período actual)", "Abrí el análisis de un set", "Leé el muro bajo el botón de ordenación, en inglés y en español", "Tocá el botón del muro"],
      expect: "Dice que el tope es mensual, que vuelven el <strong>1 del mes siguiente</strong> (en diciembre: «1 de enero» / «January 1»), y que pagar PRO otra vez no suma ninguna. El único botón es «Pasar a PRO+» / «Upgrade to PRO+» (desde el 16/12; antes «Ver PRO+»), y lleva directo a la confirmación de Stripe del cambio a PRO+ sobre la suscripción que ya tiene — no a <code>/pricing</code> ni a un checkout. No confirmes acá: el cambio completo es UPG.1.",
      ifNot: "Si el muro dice «Ver planes» o no nombra el día, el componente no recibió el caso PRO (<code>aiUpgrade = pro_plus</code>)."
    }
  ]
},
```
