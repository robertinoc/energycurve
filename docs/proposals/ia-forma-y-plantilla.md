# La ordenación con IA y la curva del DJ: forma y plantilla

18/12/2026. **3.1 a 3.5, aplicados el mismo 18/12 por decisión de Robertino
(fila 58).** 3.6 (la regla 4 del prompt), aplicado también el 18/12 por
decisión de Robertino (fila 59), sin la prueba previa en dev que proponía la
sección 5: se mira a mano en la sesión PROD20 del banco. La sección 1 describe la ruta **antes** del
cambio; `tests/smart-order-target.test.ts` fija la versión aplicada de cada
punto (la IA recibe la curva del DJ, el plan B también, con gating, y el caché
la incluye). La función compartida es `resolveDjTarget`, en
`services/dj-target-service.ts`.

Sale de #366 (B22), que hizo que el orden sugerido por el motor apunte a la
forma o la plantilla del set. La ordenación con IA quedó afuera de ese cambio,
y al mirarla el problema resultó más grande que «no lee la plantilla».

---

## 1. Qué pasaba hasta el 18/12/2026

Todo en `app/api/playlists/[id]/smart-order/route.ts`.

| # | Qué | Dónde | Efecto |
|---|---|---|---|
| a | El set se analiza **sin forma y sin plantilla** | `analyzePlaylist({...})`, ~línea 667 | La `ideal_curve` que recibe la IA es siempre la curva de género y contexto. Un DJ con «landing» le pide a la IA una curva que no es la suya |
| b | La plantilla **no se lee nunca** | No hay `getCurveTemplate` en la ruta | Ni la IA ni el plan B ven la plantilla de un PRO+ |
| c | El plan B (`heuristicOrder` → `optimizeOrder`) **sí** recibe la forma | ~líneas 195 y 766 | Si la IA falla, el plan B apunta a la forma, y la IA no. Dos caminos, dos curvas |
| d | La forma no pasa por el gating | `parseCurveShape(playlist.target_shape)`, ~línea 580 | A FREE le toca una ordenación con IA por mes (`ai_ordering`, `minPlan: "free"`). Si guardó una forma (elegirla es gratis), su plan B apunta a ella, aunque puntuar contra una forma es PRO (`named_curve_shapes`) |
| e | La reparación de una respuesta chica (17/12, punto 7) usa la misma `targetCurve` | `repairOrder(order, tracks, targetCurve)`, ~línea 490 | Ubica los temas faltantes contra la curva genérica |
| f | La clave del caché no incluye ni forma ni plantilla | `cacheKey`, ~línea 124 | Si el DJ cambia la forma y vuelve a pedir, en el mismo proceso recibe el orden armado para la forma anterior, sin llamar a la IA |
| g | El prompt dice «follow the ideal curve for the given context» y, en la regla 4, «end on a strong, high-energy closer» | `system`, ~línea 337 | Si el DJ eligió una curva que termina abajo (landing, after hours, una plantilla que baja), la regla 4 le pide a la IA lo contrario |

**Y la pantalla sí usa la curva del DJ.** El workbench puntúa el orden de la IA
con `deriveScreenState({ options: analysisOptions, ... })`, y `analysisOptions`
trae la forma y la plantilla con su gating (`services/analysis-service.ts`).
Resultado: el DJ ve un orden armado para otra curva, medido contra la suya. A
diferencia de B22, **esto se ve en pantalla**, en una función paga.

## 2. Cuánto cuesta, medido

No se puede medir a la IA sin llamarla, y llamar a Anthropic está fuera de lo
permitido en estos lotes. Lo que sí se puede medir es el techo: el optimizador
del motor hace de una IA que sigue la curva a la perfección. «Apuntando a la
genérica» es lo mejor que puede salir con lo que la IA recibe hoy; «apuntando a
la del DJ», con lo que recibiría. Los dos puntuados contra la curva del DJ, como
en la pantalla.

Set de ejemplo (`lib/product/example-set.ts`, 11 temas reales, hard techno,
main):

| Curva del DJ | Distancia media entre la `ideal_curve` de hoy y la del DJ | Set original | Apuntando a la genérica (hoy) | Plan B hoy | Apuntando a la del DJ |
|---|---|---|---|---|---|
| peak time | 0,05 | 6.3 | 9.0 | 9.0 | 9.0 |
| after hours | 0,71 | 7.1 | 9.1 | 9.2 | 9.2 |
| journey | 1,20 | 6.1 | 9.1 | 9.4 | 9.4 |
| landing | 1,71 | 6.7 | **6.7** | 9.3 | **9.3** |
| warm-up | 3,94 | 3.4 | 4.8 | 5.0 | 5.0 |
| plantilla «sube» [0→3, 1→8] | 3,21 | 4.2 | 6.2 | 6.2 | 6.4 |
| plantilla «baja» [0→9, 1→4] | 2,81 | 4.9 | **4.6** | 4.6 | **7.2** |
| plantilla «dos picos» | 1,95 | 5.4 | 7.0 | 7.0 | 8.3 |

Lectura:
- Con landing, lo mejor que puede devolver hoy la IA no mejora el set (6.7 →
  6.7). Apuntando a landing, 9.3.
- Con una plantilla que baja, el orden de hoy queda **peor** que el set original
  (4.9 → 4.6). Apuntando a la plantilla, 7.2.
- Con peak time la curva casi coincide con la genérica (0,05): no cambia nada.
- Límite: un set, 11 temas, y un techo, no la IA real. La IA real además tiene
  la regla 4 empujando hacia un cierre alto.

## 3. Propuesta

1. **Una sola fuente para la curva del DJ.** Sacar de `analysis-service` a una
   función compartida (por ejemplo `resolveTargetOptions(profileId, playlist,
   billing)`) el cálculo de forma y plantilla con su gating. La usan el
   análisis y la ruta de IA, así no vuelven a separarse.
2. **La IA recibe la curva del DJ.** `analyzePlaylist` en la ruta con
   `targetShape` y `targetAnchors`. La `ideal_curve` cambia de valores, no de
   forma: mismo campo, mismo largo, mismas claves del payload
   (`tests/anthropic-payload-shape.test.ts` sigue igual salvo el valor). No
   viaja el nombre de la plantilla, sólo números. El RoPA T9 ya declara «la curva
   objetivo»; se le suma «(la que eligió el DJ, si eligió una)».
3. **El plan B, igual:** `heuristicOrder` con forma y plantilla con gating. Un
   FREE con forma guardada pasa a recibir el plan B contra la curva genérica,
   como en su análisis.
4. **La reparación** usa la misma `targetCurve`, así que queda bien sola con el
   punto 2.
5. **El caché** suma la curva objetivo (o forma y plantilla) a la clave.
6. **El prompt (opcional, aparte):** la regla 4 pasa de «terminar con un cierre
   fuerte y de alta energía» a «terminar donde termina la curva ideal (un
   cierre fuerte cuando la curva termina arriba)». Es el único cambio en el
   comportamiento del modelo. Recomiendo probarlo en dev antes, con unas 10
   llamadas reales (~40 ¢ con la estimación del banco de ~4 ¢ por ordenación),
   y aplicarlo sólo si la IA respeta las curvas que bajan.

## 4. A quién afecta

- **PRO con forma elegida:** la IA recibe su forma. Con peak time casi no cambia
  nada; con landing, warm-up, journey o after hours, sí.
- **PRO+ con plantilla:** la IA y el plan B reciben su plantilla por primera
  vez.
- **FREE con forma guardada:** sólo el plan B, que vuelve a la curva genérica.
- **Sin forma ni plantilla:** el payload sale byte por byte igual. Hay que
  fijarlo con un test.

## 5. Costo y riesgo

- **Costo por llamada:** igual. La `ideal_curve` tiene el mismo largo; no hay
  llamadas nuevas. La prueba del punto 3.6, ~40 ¢ una vez.
- **Riesgo:** la IA podría seguir peor una curva que baja que una que sube. La
  regla 4, si no se toca, empuja en contra. Por eso conviene probar 3.6 en dev.
- **No cambia:** modelo, pensamiento (apagado), `effort`, esquema de respuesta,
  claves del payload, plazo de 45 s, reintento.
- **Esfuerzo:** ~½ día de código y tests para 3.1 a 3.5. Sin migración.

## 6. Recomendación

Aplicar 3.1 a 3.5 juntos: es determinista, no cambia lo que se le pide al
modelo más allá de los números de la curva, y cierra la brecha que hoy se ve en
pantalla. 3.6 aparte, después de la prueba en dev.
