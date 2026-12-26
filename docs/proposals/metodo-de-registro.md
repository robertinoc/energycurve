# Registros por método: Google o contraseña

**Propuesta, 17/12/2026. Nada de esto está aplicado salvo lo que dice «hecho».**
Robertino quiere saber cuántos usuarios entran con Google y cuántos con
contraseña. Este documento dice qué se puede saber hoy, qué cambió con el PR
que lo trae y qué haría falta para verlo en el backstage.

## Lo que había hasta el 17/12

- **La base no guarda el método.** `profiles` tiene `workos_user_id`, `email`,
  plan, idioma, presencia y primer contacto (migraciones 0001 a 0038): nada
  dice cómo se creó la cuenta. El primer contacto (`first_touch_*`, 0034) es
  la página por la que la persona llegó al sitio y su referrer, no el método
  de registro.
- **El evento `signup` sólo lo emitían los dos caminos de contraseña**
  (`lib/auth/password-auth.ts` y `lib/auth/email-verification.ts`, ambos con
  `method: "password"`). **El callback de OAuth (`app/auth/callback/route.ts`),
  por donde entra todo registro con Google, no emitía nada.** Un alta con Google
  no aparecía en el embudo de activación ni en el conteo «registros» del panel
  de Analytics del backstage, que cuenta ese evento
  (`lib/backstage/posthog-reporting.ts`).

## Hecho en este PR

El callback emite `signup` cuando el inicio de sesión **creó** el perfil:

- `method`: `"google"`, `"password"`, `"other"` o `"unknown"`, leído del
  `authenticationMethod` que WorkOS le pasa al callback
  (`lib/auth/signup-method.ts`). No se supone «Google» por la ruta: el único
  botón de nuestros formularios que va al callback es el de Google, pero
  `/auth/signup` todavía abre la página de WorkOS, donde también se puede
  registrar alguien con contraseña.
- `workosMethod`: el valor crudo de WorkOS (`"GoogleOAuth"`, …), para no perder
  el dato cuando cae en `other`.
- «Creó el perfil» lo dice `syncProfileFromWorkOSUserWithCreation`: inserta sin
  pisar y, si la fila ya existía, actualiza el mail como antes. Un login de
  alguien que ya tenía cuenta no es un `signup`. De dos callbacks simultáneos
  para la misma alta, sólo uno recibe la fila de vuelta.
- Consentimiento: el mismo que los otros `signup`. `signup` no está en
  `CONSENT_REQUIRED` (decisión del 10/11/2026), y `captureServerEvent` aplica esa
  regla por sí mismo.
- Tests: `tests/auth-callback-signup.test.ts`.

Desde el deploy de este PR, PostHog tiene `signup` con `method` para **todas**
las altas nuevas.

## Qué se puede saber de los que ya existen, sin llamar a nada externo

**Nada confiable.** Se revisó:

| Fuente propia | ¿Dice el método? |
|---|---|
| Columnas de `profiles` (0001 a 0038) | No |
| `first_touch_*` | No: es la llegada al sitio, no el alta |
| `feature_usage`, `smart_order_runs`, `analyses`, `playlists` | No |
| Logs de Vercel | `auth.signup_succeeded` se loguea sólo en el alta con contraseña, y Vercel guarda un día en Hobby |
| El dominio del mail (`@gmail.com`) | No sirve: mucha gente usa Gmail con contraseña |

Para los existentes, el backstage tiene que mostrar **«sin dato»** como
categoría propia, igual que el primer contacto, y nunca inferirlo.

Dos fuentes externas lo saben. **Ninguna se consultó.**

- **WorkOS** (exacto para Google): `userManagement.getUserIdentities(userId)`
  devuelve las identidades OAuth de cada usuario. Un usuario con identidad
  `GoogleOAuth` entró con Google **alguna vez**, que no es lo mismo que haberse
  registrado con Google (alguien puede registrarse con contraseña y después
  vincular Google). Sería un script de sólo lectura, una llamada por usuario
  (~330), y es decisión de Robertino.
- **PostHog**: los `signup` con `method: "password"` desde que existe el evento.
  Sirve para contar contraseñas, no Google: que falte el evento no prueba que
  haya sido Google.

## Cómo mostrarlo en el backstage de acá en adelante

### Opción A: desde PostHog, sin migración

En el panel de Analytics, partir «registros» por `properties.method`. El
evento sale del servidor y no depende del consentimiento, así que no lo
recortan ni los bloqueadores ni el banner.

- **A favor:** ~1 h de código y nada que aplicar.
- **En contra:**
  - depende de que PostHog esté configurado en producción;
  - sólo cuenta desde el deploy;
  - no se puede cruzar con lo que el backstage ya calcula desde Supabase (registro → primer análisis, Free → Pro por fuente).

### Opción B (recomendada): guardar el método en el perfil

Una columna escrita una sola vez, al crear la cuenta, con `null` para «sin
dato». Con eso, `lib/backstage/acquisition.ts` agrega una tabla «registros
por método» por cohorte semanal, y el mismo cruce que ya hace por fuente
(primer análisis, primer pago) sale por método sin otra fuente.

Migración propuesta (**no está aplicada ni existe como archivo** en
`supabase/migrations/`; tomaría el siguiente número libre el día que se
escriba. La 0041, que se le había reservado, la usa desde el 26/12/2026 la
pregunta «¿Cómo nos conociste?»):

```sql
-- Cómo se creó la cuenta. Escrito una vez, al crearla. Sin backfill:
-- null = sin dato (creada antes de esta migración, o método que no
-- reconocemos). El backstage muestra null como su propia categoría.
alter table public.profiles
  add column if not exists signup_method text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_signup_method_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_signup_method_check
      check (signup_method is null or signup_method in ('password', 'google', 'other'));
  end if;
end
$$;
```

El código que la escribiría, en un PR aparte y **después** de aplicada la
migración en dev y en producción (escribir una columna que no existe rompe el
alta):

- en el callback, cuando `created`, `update profiles set signup_method = $1
  where id = $2 and signup_method is null`;
- en el alta con contraseña (`password-auth.ts`, y en `email-verification.ts`
  cuando la verificación está prendida), lo mismo con `'password'`;
- el RoPA (fila T1, datos de cuenta) suma la columna, y hay que agregarla a mano
  al export de datos (`data-export-service`, campo por campo; un test lo exige).

**Costo:**
- la migración: 5 min en el SQL Editor de cada proyecto;
- el código y la tabla del backstage: ~½ día.

**Lo que no resuelve:** los ~330 existentes siguen en «sin dato», salvo que
se haga el script de WorkOS de arriba.
