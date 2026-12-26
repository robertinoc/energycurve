# Eventos del sitio público

Qué le mandan a PostHog la portada (`/`, `/es`) y los planes (`/pricing`,
`/es/pricing`). El código está en `lib/analytics/public-site-events.ts`, y
`tests/public-site-events.test.ts` falla si esta lista y el código no coinciden.

## Cómo leerlos

- **Sólo cuentan a quien aceptó la analítica.** Sin respuesta, con «no» o con Do
  Not Track no sale nada. Sirven para proporciones y embudos, no para totales.
- **No dicen nada del archivo ni de la música**: ni nombre, ni tamaño, ni
  formato, ni cantidad de temas.
- Todos llevan `locale` (`en` o `es`). PostHog agrega la URL por su cuenta.

## La lista

| Evento | Cuándo sale | Propiedades | Qué responde |
|---|---|---|---|
| `hero_click` | Se aprieta un botón de la primera pantalla | `button`: `choose_file`, `example`, `signup` | Qué puerta usa la gente |
| `hero_tool_used` | Un archivo entra por la caja del hero | `method`: `picked`, `dropped` | Cuántos de los que abren el selector eligen un archivo |
| `plan_click` | Se aprieta un plan | `page`: `landing`, `pricing`; `plan`: `free`, `pro`, `pro_plus`, `all`; `interval` (sólo en `/pricing`): `monthly`, `yearly` | Qué plan interesa. `all` es el botón de la portada que lleva a todos |
| `billing_interval_change` | Se cambia entre mensual y anual | `interval`: el elegido | Si el ahorro anual mueve a alguien |
| `faq_open` | Se abre una pregunta | `page`; `question`: el `id` en `lib/content/site-copy.ts`, igual en los dos idiomas | Qué duda queda sin resolver |
| `section_view` | Una sección estuvo un segundo en pantalla. Una vez por carga | `page`; `section`; `position`: su orden, desde 1 | Hasta dónde baja la gente |

Secciones de la portada, en orden: `hero`, `how-it-works`, `features`,
`pricing`, `story`, `faq`, `contact`. De los planes: `plans`, `table`, `coming`,
`faq`. «En pantalla» es la mitad de la sección o el 40 % del alto de la pantalla,
lo que pase primero. El pie no se cuenta.

## Con qué se encadenan

- `hero_click` con `example`, o `hero_tool_used` → `tool_result_shown` →
  `tool_signup_click` → `signup`. Los tres últimos ya existían.
- `plan_click` con `pro` o `pro_plus` en `/pricing` → `checkout_started` →
  `subscription_started`. Estos dos los manda el servidor, para todos: el paso
  entre uno y otro mezcla bases distintas, así que no es una tasa exacta.

## Qué falta

Marcarlos en PostHog y armar los embudos: fila 65 de
`docs/pendientes-robertino.md`.
