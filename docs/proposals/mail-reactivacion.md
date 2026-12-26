# Mail de reactivación: qué hay y qué falta para poder prenderlo

**Propuesta, 26/12/2026. No sale ningún mail.** Existen los cuatro textos, el
conteo de destinatarios y un flag apagado. No existe el código que envía, a
propósito: las condiciones de la sección 3 no se cumplen, y un script capaz de
escribirle a toda cuenta dormida es más seguro sin escribir que apagado.

## 1. Qué hay

| Pieza | Dónde |
|---|---|
| Textos (dos grupos, EN y ES) | `lib/email/reactivation-emails.ts` |
| Los grupos y las exclusiones, en una función pura | `classifyForReactivation`, `lib/email/reactivation-audience.ts` |
| Conteo | `node --env-file=.env.local scripts/reactivation-emails.mjs --dry-run` |
| Vista previa en HTML | `node scripts/preview-reactivation-emails.mjs` |
| Tests | `tests/reactivation-emails.test.ts` |

`REACTIVATION_EMAILS_ENABLED` arranca apagado. Prendido tampoco manda nada: el
script contesta que no tiene código de envío. Ningún cron, ruta ni servicio
conoce estos mails.

## 2. A quién contaría

- **Nunca creó nada:** sin playlist y sin análisis. Es el «never used» del
  backstage. Una cuenta que creó algo y lo borró entero también cae acá: la base
  no guarda rastro. Por eso el texto dice «en tu cuenta no hay ningún set» y no
  «nunca creaste uno».
- **Analizó y no volvió:** al menos un análisis de un set que sigue en la
  cuenta, y ni visita ni análisis en 30 días (`ACTIVE_WINDOW_DAYS`, el mismo
  número con el que el backstage llama «inactive»).

Quien creó un set y nunca lo analizó no está en ninguno de los dos.

Quedan afuera, además: suspendidas, con borrado pedido, con baja anotada, con
una oposición registrada desde Cuenta (contestada o no), con un pedido de
privacidad abierto, admins del backstage, cuentas de cortesía, direcciones de
prueba, cuentas que pagan (también con un pago fallando: ya les escribimos por
la suscripción), quien ya recibió este mail, altas de menos de 7 días (todavía
en la ventana de los mails de activación) y **quien recibió el recordatorio de
activación**, porque ese mail dice «Es el único recordatorio que mandamos».

**Última visita desconocida.** `last_seen_at` existe desde la migración 0033
(06/10/2026) y no se rellenó hacia atrás. Quien analizó y no tiene visita
registrada se cuenta aparte y no es destinatario. En producción ese renglón
puede ser grande: quien se fue antes del 06/10 está ahí. Pasados más de 30 días
desde que se registran visitas, un `null` probablemente quiera decir «no volvió»,
pero una escritura fallida deja el mismo `null`. Incluirlos es una decisión.

## 3. Qué falta para poder prenderlo

1. **Base legal.** La política publicada dice «como mucho, un recordatorio si
   todavía no importaste ningún set», a los pocos días del registro. Ninguno de
   los dos mails entra ahí. Nadie dio consentimiento para mails de marketing: el
   producto no lo pide, y `analytics_consent_records` es sobre la analítica. Las
   opciones son interés legítimo, con la ponderación escrita y sabiendo que
   puede leerse como marketing directo (y ePrivacy pide consentimiento, salvo la
   excepción para clientes, que en un plan gratis es discutible), o pedir
   consentimiento y escribirle sólo a quien lo dio. **Lo tiene que mirar alguien
   que sepa de esto**: acá no se resuelve.
2. **Texto de la política** (EN y ES), que nombre estos mails, su base y cómo
   oponerse, publicado **antes** del primer envío. No se tocó ningún texto legal.
   También hay que decidir qué pasa con «el único recordatorio que mandamos».
3. **Una baja que funcione.** Hoy hay dos caminos: responder el mail, que nada
   registra, y la oposición desde Cuenta, que sí queda en `privacy_requests` y el
   conteo respeta, pero pide iniciar sesión. RoPA T10 ya lo decía: un segundo
   mail de este tipo necesita link firmado, `List-Unsubscribe` y un registro que
   se lea antes de cada envío. Hace falta la columna de la sección 4 y su ruta.
4. **Que las respuestas lleguen.** El mail pide responder: confirmar a qué
   casilla llega lo que se contesta a `RESEND_FROM_EMAIL` (relacionado:
   `docs/pendientes-robertino.md`, fila 55).
5. **RoPA T10**: finalidad, base legal y la columna nueva.
6. **El código de envío**, en un PR aparte: lee la baja justo antes de cada
   mail y se niega si la columna no existe, reclama `lifecycle_email.reactivation`
   con `consume_feature_quota` antes de mandar (un solo mail por persona, entre
   los dos grupos), de a uno, con un tope por corrida.
7. **Los textos aprobados** por Robertino.

Las direcciones sin verificar no se pueden filtrar desde nuestra base (el dato lo
tiene WorkOS). Es el riesgo ya aceptado en T10, pero acá pesa más: son cuentas
viejas, y los rebotes afectan al dominio que también manda los recibos.

## 4. La migración propuesta

**No está aplicada ni existe como archivo.** `tests/migrations.test.ts` no admite
huecos en la numeración y la 0041 la usa la pregunta «¿Cómo nos conociste?», así
que toma el siguiente número libre el día que se escriba.

```sql
-- Cuándo pidió no recibir más mails de este tipo. Null = no lo pidió.
-- No afecta a los transaccionales. Se borra con la cuenta y sale en el export.
alter table public.profiles
  add column if not exists lifecycle_emails_opted_out_at timestamptz;
```

El conteo ya la busca: mientras no exista, dice que ese filtro no se pudo
aplicar; cuando exista, la respeta sin cambios. El recordatorio de activación
tendría que leerla también.
