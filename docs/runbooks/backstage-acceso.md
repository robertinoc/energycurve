# Entrar al backstage

> El panel de administración (usuarios, suspensiones, bajas, pedidos de
> privacidad, analítica). Escrito el 16/12/2026 (lote 16/12, tarea 6) leyendo
> `proxy.ts`, `lib/backstage/*`, `next.config.ts`, `lib/auth/*` y el código de
> `@workos-inc/authkit-nextjs` 3.0.0 que está en `node_modules`. Cada afirmación
> dice de dónde sale; lo que no se pudo comprobar está al final.

## 1 · Las dos puertas

| Puerta | Cómo funciona | Cuándo usarla |
|---|---|---|
| `https://energycurve.app/backstage` | Una ruta más de la app: `app/(en)/backstage/`. La protege `proxy.ts` (matcher `/backstage/:path*`) y, adentro, cada página llama a `requireBackstageSession()` antes de leer nada (el layout también, para el marco) | **Siempre funciona.** Es la que hay que usar en local (`http://localhost:3010/backstage`) y la de respaldo en producción |
| `https://backstage.energycurve.app` | El mismo proyecto de Vercel. `next.config.ts` reescribe en `beforeFiles` `/` → `/backstage` y `/{x}` → `/backstage/{x}` cuando el host es exactamente ese (las rutas `api/`, `_next/`, `_vercel/` y los archivos con extensión pasan sin reescribir) | Atajo. Necesita la cookie compartida (§3) para mostrar el panel con sesión |

Las dos terminan en el mismo código: el subdominio no tiene páginas propias.

### El subdominio, paso a paso

1. El proxy corre **antes** de los rewrites, así que ve `/` y no `/backstage`.
   Por eso traduce el pathname con `backstageEffectivePathname()`
   (`lib/backstage/hosts.ts`) antes de decidir si la ruta está protegida.
2. Sin sesión, `resolveAuthRoute()` (`lib/auth/auth-routing.ts`) pide
   `/login?returnTo=/backstage…`. El proxy arma esa URL contra el **origen
   principal**, no contra el subdominio: `buildRedirectUrl()` en `proxy.ts` usa
   `resolveMainOrigin()`, que sale del origen de
   `NEXT_PUBLIC_WORKOS_REDIRECT_URI`. Un `/login` relativo se reescribiría a
   `/backstage/login` y daría 404.
3. El login y el callback de WorkOS viven en `energycurve.app`. El `returnTo` es
   una ruta relativa (`getSafeReturnTo()` sólo acepta rutas que empiezan con
   `/`), así que **después de loguearte desde el subdominio quedás en
   `energycurve.app/backstage`**, no de vuelta en el subdominio. Es lo esperado:
   el panel es el mismo.
4. Si después volvés a `backstage.energycurve.app` con la cookie compartida,
   el proxy ve la sesión y la página te deja pasar (si sos admin).

Comprobado el 16/12/2026 con `curl -sI`, sin sesión, contra producción:
`https://backstage.energycurve.app/` responde `307` a
`https://energycurve.app/login?returnTo=%2Fbackstage`, `/analytics` a
`…returnTo=%2Fbackstage%2Fanalytics`, y
`/api/backstage/analytics/summary` contesta `401` (la API no se reescribe y
su guard devuelve status, no redirect). Eso es el código de este repo corriendo en el
subdominio: el hallazgo F4-02 de la auditoría 360 (septiembre: «el host
devuelve 404, no está atado al proyecto») ya no describe producción. El alias
lo confirmó la API de Vercel el 20/10 (`docs/pendientes-robertino.md`, fila 0).

## 2 · Quién entra: admins y no admins

`requireBackstageSession()` en `lib/backstage/guard.ts`:

| Visitante | Qué pasa |
|---|---|
| Sin sesión, o con el chequeo de WorkOS fallando | Redirect a `{origen principal}/login?returnTo=/backstage` |
| Con sesión, email **no** está en la lista | Redirect **silencioso** a `{origen principal}/dashboard`. Sin 403, sin página de error, sin `returnTo`: el panel no anuncia que existe. Deja un `logWarn("backstage.non_admin_attempt", { workosUserId })` (el id, no el email) para que un sondeo repetido se vea en los logs |
| Con sesión y email en la lista | Pasa |

El control va en cada `page.tsx`, no sólo en el layout: Next ejecuta la página
aunque su layout redirija. Una página nueva sin el control pone en rojo
`tests/backstage-page-guards.test.ts`.

Las rutas `/api/backstage/*` usan `getBackstageApiSession()`, que devuelve
`null` en vez de redirigir, y la ruta contesta con su propio status.

La lista sale de `BACKSTAGE_ADMIN_EMAILS` (separada por comas, sin distinguir
mayúsculas). Si la variable falta o no tiene ningún email válido, cae a un
email fijo en `lib/backstage/config.ts` y lo avisa en los logs
(`backstage.admin_allowlist_fallback`). Es el hallazgo S-08: el orden para
cerrarlo está escrito en el comentario de ese archivo.

**El redirect silencioso es deliberado y lo fija `tests/backstage-guard.test.ts`**:
si alguien lo cambia por un 403 o por un login, el test se pone rojo.

## 3 · `WORKOS_COOKIE_DOMAIN`: la cookie compartida

AuthKit guarda la sesión en la cookie `wos-session` y el verificador PKCE en
`wos-auth-verifier`. Las dos toman sus opciones de `getCookieOptions()`
(`node_modules/@workos-inc/authkit-nextjs/dist/esm/cookie.js`), que agrega
`Domain=${WORKOS_COOKIE_DOMAIN}` **sólo si la variable está seteada**.

- **Seteada a `.energycurve.app`**: la cookie vale para `energycurve.app` y
  para todos sus subdominios. Un login en `energycurve.app` sirve en
  `backstage.energycurve.app`.
- **Sin setear**: la cookie es *host-only*. El navegador la manda sólo a
  `energycurve.app`.

El login con Google (`lib/auth/social-auth.ts`) escribe su propia
`wos-auth-verifier` y por eso copia el mismo `domain`: si una fuera de dominio y
la otra host-only habría dos cookies con el mismo nombre, el callback podría
leer la vieja («OAuth state mismatch» → `/login?error=auth`) y la limpieza de
AuthKit nunca borraría la otra. Si se toca una, se toca la otra.

### Qué pasa si no está seteada en producción

Siguiendo el código, sin suponer nada:

1. En `backstage.energycurve.app` el navegador no manda `wos-session`. El proxy
   ve `hasUser: false` y redirige a `energycurve.app/login?returnTo=/backstage`.
2. En `energycurve.app` la sesión **sí** existe. El proxy, para `/login` con
   usuario, redirige a `/dashboard` (`resolveAuthRoute`) y descarta el
   `returnTo`.
3. Resultado: **no hay loop**. Terminás en el dashboard, logueado, y el
   subdominio nunca muestra el panel. Si no estabas logueado en ningún lado, el
   login te deja en `energycurve.app/backstage`, que funciona. La puerta
   `/backstage` no depende de esta variable.

El paso 2 lo fija `tests/backstage-guard.test.ts` («the subdomain without a
shared cookie»).

### Dónde no tiene que estar seteada

En local (`localhost`) y en los previews de Vercel (`*.vercel.app`). Un
`Set-Cookie` con un `Domain` que no corresponde al host lo descarta el
navegador entero (RFC 6265, §5.3, paso 6): el callback «funciona», pero la
sesión nunca se guarda y cada página protegida vuelve a pedir login. Eso sí se
parece a un loop, aunque cada vuelta la dispara un clic. En Vercel tiene que
estar sólo en el entorno **Production**. `.env.example` la deja comentada por
eso.

### Cómo saber si producción la tiene, sin entrar a Vercel

Cualquier respuesta del proxy en producción trae el `Set-Cookie` del
verificador PKCE con las mismas opciones que la sesión:

```bash
curl -sI https://energycurve.app/login | grep -i '^set-cookie: wos-auth-verifier' | grep -io 'domain=[^;]*'
```

El 16/12/2026 eso devolvió `Domain=.energycurve.app`, en `energycurve.app/login`,
en `energycurve.app/backstage` y en `backstage.energycurve.app/`. Es decir:
**la variable está seteada en producción**, con el valor que espera este
documento. Lo que el `curl` no puede decir es en qué entornos de Vercel más
está (previews).

## 4 · Si no podés entrar

| Síntoma | Causa más probable | Qué hacer |
|---|---|---|
| Te manda al dashboard, sin error | Tu email no está en `BACKSTAGE_ADMIN_EMAILS` (o la variable cae al fallback y no sos ese email) | Revisar la variable en Vercel; mirar en los logs `backstage.non_admin_attempt` |
| En el subdominio te manda al login y de ahí al dashboard | Falta `WORKOS_COOKIE_DOMAIN` en producción (§3) | Entrar por `energycurve.app/backstage`; setear la variable y redeployar |
| `404` en el subdominio | El dominio dejó de estar atado al proyecto en Vercel | Entrar por `/backstage`; revisar *Domains* en Vercel |
| `/login?error=config` | El chequeo de WorkOS falló en el proxy | Ver logs `workos.runtime_error` |
| En local, el login no queda guardado | `WORKOS_COOKIE_DOMAIN` seteada en `.env.local` | Sacarla |

## 5 · Lo que este documento no verificó

- **No se entró al panel con una sesión real**, ni por el subdominio ni por
  `/backstage`: no hay cuentas de prueba para producción y las reglas del lote
  no lo permiten. Lo de §1 y §3 en producción sale de respuestas sin sesión.
- **Que el subdominio muestre el panel con sesión** (paso 4 de §1) se deduce
  del código y de la cookie con dominio; no se vio.
- **En qué entornos de Vercel está `WORKOS_COOKIE_DOMAIN`** además de
  producción, y si `BACKSTAGE_ADMIN_EMAILS` está seteada: requiere la consola.
