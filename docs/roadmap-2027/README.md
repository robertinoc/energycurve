# Roadmap 2027: cómo se mantiene

El plan del año, para seguirlo desde las dos cuentas de Claude sin que diverja.
Ninguna cuenta puede editar los artifacts de la otra, así que lo común es este
repo.

| Archivo | Qué es |
|---|---|
| [`roadmap.html`](roadmap.html) | La fuente del artifact, tal cual se publica |
| [`LOG.md`](LOG.md) | Qué se hizo en cada sesión, lo más nuevo arriba |

## Quién manda en qué

- **Asana es la fuente de verdad del estado de cada tarea.**
- **`roadmap.html` es la fuente del artifact.** El estado de las tareas está en
  el objeto `STATUS` del script: es lo único que cambia cuando avanza el
  trabajo. Valores: `prog` (en curso), `done` (hecha), `block` (bloqueada). Lo
  que no figura está por hacer.

| Proyecto de Asana | ID |
|---|---|
| 1. Producto | 1221839753199630 |
| 2. Conversión y Pricing | 1221869800781038 |
| 3. Marketing y Contenido | 1221869800772327 |
| 4. SEO | 1221839825251023 |
| 5. Data | 1221839792935999 |
| 6. Calidad, Seguridad y Privacidad | 1221869800790499 |

## Los artifacts

Cada cuenta republica sólo el suyo.

| Cuenta | Artifact |
|---|---|
| robertino.calcaterra@migbirds.com | <https://claude.ai/artifact/Njw2pzBoxvKoDBtrwnEkbU> |
| robertinoc@gmail.com | Todavía no existe. Se crea la primera vez que se trabaje desde esa cuenta, y su URL se anota acá |

## Al empezar una sesión

1. Leer [`LOG.md`](LOG.md).
2. Comparar `STATUS` con Asana. Si difieren, sincronizar `STATUS`: manda Asana.

## Al cerrar o avanzar una tarea, en este orden

1. Actualizar Asana, con las reglas de abajo.
2. Editar `STATUS` en `roadmap.html`. La clave es el nombre exacto de la tarea.
3. Sumar una línea al `LOG.md`.
4. Commitear. El archivo se publica desde `main`: el PR se mergea.
5. Republicar el artifact de la cuenta en la que estés, desde el archivo de
   `main`. **Antes**, comparar el artifact vivo contra el repo y traer al
   archivo lo que el vivo tenga de más: Cowork lo edita directo.

## Reglas de Asana de Robertino

- Antes de tocar Asana, mostrar una tabla con cada cambio y esperar su OK.
- Nunca marcar «verificado en producción» si él no lo verificó.

## Lo que cuida el test

`tests/roadmap-2027.test.ts`: que el archivo exista, que tenga `STATUS`, que sus
valores sean los tres de arriba y que cada clave nombre una tarea, y una sola.
«Tres revisiones mensuales» está en Q2 y en Q3: para marcar una, primero hay que
darle un nombre propio.
