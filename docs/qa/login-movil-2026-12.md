# Login en el teléfono · auditoría de diciembre 2026

Todo lo de abajo se probó en local contra WorkOS de desarrollo. Nada se probó en
producción ni en un iPhone físico.

## 1 · Causas confirmadas

**A. Dos cookies de sesión en el mismo aparato.** Quien había entrado antes de
que la sesión se compartiera con los subdominios (6/10/2026) conserva la cookie
vieja. AuthKit sólo reemplaza y borra la nueva. WebKit (Safari e iPhone) manda
las dos en un orden en el que el servidor lee **la vieja**.
*Prueba:* con WorkOS real y una cookie vieja ya vencida en el aparato, la versión
anterior deja en `/login` en iPhone y en Safari de Mac aunque la contraseña sea
correcta (se borra la sesión recién creada). En Chromium entra. Con el arreglo
entran los tres y queda una sola cookie. `tests/auth-duplicate-cookie.test.ts`.

**B. Un corte de red al renovar cerraba la sesión.** El token dura 5 minutos, así
que casi toda reapertura de la app renueva, muchas veces con la red recién
despertando. AuthKit 3.0.0 borraba la cookie ante cualquier error.
*Prueba:* `tests/auth-session-resilience.test.ts` (red caída y 503: rojo antes).

**C. Google: recargar o precargar `/login` en el medio rompía el ingreso**
(«OAuth state mismatch»). Había una sola cookie de verificación para todo.
*Prueba:* `tests/auth-google-flow.test.ts` (rojo antes).

## 2 · Hallazgos

| Hallazgo | A quién | Gravedad | Arreglado | PR |
|---|---|---|---|---|
| A. Cookie vieja gana en WebKit | iPhone y Mac con sesión anterior al 6/10 | Alta | Sí | 2 |
| B. Fallo de red cierra la sesión | Todos, sobre todo la app instalada | Alta | Sí | 1 |
| C. Verificador de Google pisado | Quien entra con Google | Media | Sí | 1 |
| Con la red caída se veía un formulario sin explicación | Todos | Media | Sí | 1 |
| Con sesión, `/login` ignoraba a dónde volver | Enlaces y backstage | Baja | Sí | 2 |
| El mail se borraba tras un error | Teléfono | Media | Sí | 3 |
| Sin señal de carga; se podía tocar dos veces | Todos | Baja | Sí | 3 |
| Sin red, la app instalada muestra el error del navegador | App instalada | Baja | No | – |

Para contar cuántas veces pasa, en los logs: `auth.session_refresh_failed`
(`reason`, `transient`, `app`), `auth.callback_failed` (`reason`, `app`) y
`auth.duplicate_session_cookie` (`app`). Sin mail ni tokens. `app` distingue la
app instalada del navegador con la cookie `ec_app`, declarada en la política de
cookies.

### Qué cambió con AuthKit 3.0.0 → 4.7.0

| Versión | Cambio que rompe | Acá |
|---|---|---|
| 4.0.0 | Pide `@workos-inc/node` 9 o más, como dependencia aparte | Subido de 8.13 a 12.6 |
| 4.0.0 | Node 22.11 como mínimo | CI usa 22.23; **mirar Vercel** |
| node 9 | Sin Node 20; `portal` pasa a `adminPortal`; paginación de autorización | No se usan |
| node 10 y 11 | Cambios en `listResources` y en Pipes | No se usan |
| node 12 | Fechas como `Date`; enums y nulos según la API | No se leen esas fechas; `tsc` en verde |
| 4.x (menor) | El token tiene que traer `auth_time` | Lo trae (leído del tenant de desarrollo) |

Google ya no escribe su propia cookie: `getSignInUrl` empieza el flujo y se
redirige a Google con el mismo `state`. La API pública no permite elegir
proveedor, así que es lo más cerca de la vía oficial.

## 3 · Pistas descartadas

- **Dos pedidos a la vez con el mismo refresh token.** En este tipo de cliente el
  token no rota: dos renovaciones simultáneas contra WorkOS funcionaron las dos.
- **Service worker.** Sólo atiende archivos con hash y Gig Mode; no toca login,
  callback ni formularios. `tests/service-worker-auth.test.ts`.
- **`start_url` en `/login`.** Con sesión, sin ella y con el token vencido llega a
  destino en un salto. El problema era ignorar `returnTo`, ya corregido.
- **Backstage.** La app no enlaza al subdominio. En la app instalada conviene
  `energycurve.app/backstage`: otro origen puede abrirse en una vista aparte
  (esto sólo se puede ver en un iPhone).

## 4 · Qué probar en el iPhone

No borres la app instalada antes: la idea es ver que se arregla sola.

1. Abrí la app instalada. Entrá si te lo pide. Tiene que quedar en el dashboard.
2. Cerrala, esperá 10 minutos y abrila: sin pedir la contraseña.
3. Modo avión, abrila, sacá el modo avión, abrila de nuevo: seguís adentro.
4. Cerrá sesión y abrila: tiene que pedir ingreso, y entrar al primer intento.
5. Entrá con Google desde la app instalada (la ventana de Google sólo se puede
   probar en el aparato).
6. Contraseña mal a propósito: el mail sigue escrito y el botón avisa.
7. Repetí 1, 2 y 4 en Safari.
8. Registro, verificación de mail y recuperar contraseña con un mail de prueba.
9. Entrá a `energycurve.app/backstage` desde la app instalada.

Sólo si el paso 1 falla: mirá en los logs de Vercel los tres eventos de arriba,
y recién después borrá la app y volvé a agregarla a la pantalla de inicio.

## 5 · Orden de merge y vuelta atrás

1. **PR 1** (AuthKit y registro). Antes: en Vercel → proyecto → Settings → Build
   and Deployment → Node.js Version, 22.x o 24.x.
2. **PR 2** (cookies y redirecciones). Incluye los commits del PR 1.
3. **PR 3** (formulario). Independiente.

Conviene mergear 1 y 2 juntos: la causa A está en el 2.

Volver atrás: revertir el merge en orden inverso. Una sesión creada con la
versión nueva sigue entrando con la anterior (probado). Un ingreso con Google que
esté a mitad de camino en el momento del cambio puede fallar una vez.

Nadie con una sesión sana tiene que volver a entrar: una sesión abierta con
3.0.0 y ya vencida entró con 4.7.0 en Chromium y en iPhone. La limpieza de la
cookie vieja no toca la vigente. Si cerrar sesión en un aparato afectado no
"tomó" antes, después de la limpieza cerrar sesión funciona normal.

## Cómo se probó

Suite completa, build, e2e con las tres cuentas de prueba (100 pasan, 86 se
saltean por plan o datos) y un recorrido en WebKit iPhone 15, Chromium Pixel 7 y
Safari de escritorio: ingreso, volver a la página pedida, recargar, dos pestañas,
sin red y vuelta, cerrar sesión, registro y recuperar (sólo que carguen) y la
redirección a Google. En el e2e público quedan 4 pruebas de eventos de PostHog
que fallan igual sin estos cambios en esta máquina, y Firefox no está instalado
acá: lo corre CI.
