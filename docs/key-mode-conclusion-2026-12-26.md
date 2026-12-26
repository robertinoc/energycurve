# Mayor o menor en la tonalidad: conclusión — 26/12/2026

**Qué es esto:** el cierre de los tres informes de diciembre sobre la confusión
entre mayor y menor. No hay ninguna medición nueva: todos los números salen de
[07/12](key-accuracy-2026-12-07.md), [08/12](key-accuracy-mode-2026-12-08.md) y
[16/12](key-accuracy-edm-profiles-2026-12-16.md).

**Recomendación: cerrar la tarea.** Lo que se podía probar con la señal que hay
ya se probó, y nada separa mejor los modos. Seguir pide otra cosa (temas con la
tonalidad verificada a oído y otra señal), que sería una tarea nueva, no la
continuación de ésta. Decide Robertino: fila 41 de
[`pendientes-robertino.md`](pendientes-robertino.md).

## El problema

Contra Traktor, sobre 715 temas de la colección de Robertino, el detector
(`wide + temperley`) coincide en el 35 %. En el 44 % da **otro modo**. El caso
típico es acertar la tónica y decir mayor donde Traktor dice menor: 169 temas,
contra 13 al revés.

## Qué se probó

| Qué | Cuándo | Resultado contra Traktor | Veredicto |
|---|---|---|---|
| **Cambiar el croma y los perfiles conocidos** (10 combinaciones) | 07/12 | `wide + temperley` sube la coincidencia de 27 % a 35 % (p ≈ 0,0004) porque encuentra mejor la tónica. El modo sigue mal | Adoptado el 08/12. No arregla el modo |
| **A. Modo por mayoría** de las 10 variantes | 08/12 | 39 % fuera de la muestra; los mayores bien bajan de 44 a 23 de 71 | Descartada: se corre a menor |
| **B. Margen para contestar mayor** | 08/12 | 48 % fuera de la muestra, igual que contestar siempre menor (50 %, p ≈ 0,70); quedan bien 4 de 71 mayores | Descartada: apuesta al modo más común. El parámetro existe, en 0 |
| **C. Perfiles de electrónica**, derivados de esta biblioteca | 16/12 | La tónica sube de 62 % a 75 % (p < 0,0001). En el modo no hay mejora consistente: el AUC baja de 0,72 a 0,68 en una mitad y sube de 0,54 a 0,72 en la otra | Descartada **para el modo**. Para la tónica es una mejora, aparte |

AUC es qué tan bien un número separa mayores de menores: 0,5 es no saber nada y
1 es separarlos siempre.

## Por qué no alcanza con insistir

- **El problema es la señal, no la regla.** La diferencia entre el mejor mayor y
  el mejor menor casi no distingue los modos de Traktor: AUC 0,63 sobre los 715,
  y entre 0,53 y 0,73 según la mitad que se mire. Una regla más fina sobre ese
  número sólo cambia mayores por menores.
- **La coincidencia exacta engaña.** Traktor dice menor en el 80 % de esta
  biblioteca, así que contestar siempre menor da 49 % sin saber nada del modo.
  Ninguna opción medida le ganó con claridad sin apostar a lo mismo.
- **En esta música, la tercera casi no se ve.** En el perfil menor que salió de
  la biblioteca, la tercera menor y la mayor pesan casi igual (0,72 y 0,71). Es
  justo la nota que distingue un modo del otro.

## Qué queda sin probar

| Qué | Por qué no lo recomiendo ahora |
|---|---|
| **Los perfiles publicados** (Faraldo et al.) | No se pudieron leer en la fuente, y la tesis es CC BY-NC, que habría que revisar para un producto pago. Se reprodujo su método con datos propios (C) y el modo no mejoró: la expectativa es baja |
| **D. Inclinar a menor según el género** | Sin medir. Es la misma apuesta a la tasa base que B, por etiqueta: rompe los mayores de cada género |
| **E. Mostrar la tónica y marcar el modo como dudoso** | No mejora la detección: es una decisión de producto, para el día en que la función se vaya a publicar |
| **Otra señal** (un modelo entrenado, o separar el bajo y la melodía) | Es lo único que ataca la causa. Necesita temas con la tonalidad verificada a oído, que hoy no existen: entrenar contra Traktor es aprender también sus errores. No está estimado |

## Por qué cerrarla y no pasarla a 2027

1. **No hay un próximo paso listo.** Pasarla de año dejaría abierta una tarea
   que nadie puede empezar: falta la referencia a oído.
2. **No bloquea nada publicado.** `key_detection` está `planned` y «Soon» en
   precios. Con 35 % de coincidencia no se puede vender, con o sin esta tarea.
3. **Tampoco se sabe cuánto del error es nuestro.** Nadie verificó a Traktor.

**Cuándo volver a abrirla**, con cualquiera de las dos:

- hay un conjunto de temas con la tonalidad verificada a oído, con mayores y
  menores suficientes para medir los dos;
- se decide publicar la detección de tonalidad. Ahí E pasa a ser la primera
  opción a discutir.

## Lo que no se cierra con esto

- **La mejora de la tónica (C)** es otra pregunta: si se adopta el perfil
  derivado, el detector acertaría más seguido la tónica de Traktor. Antes hace
  falta la prueba a oído de 10 temas (~1 h) que pide el informe del 16/12,
  porque el perfil salió de una sola biblioteca y aprende de Traktor.
- **La prueba a oído de cinco temas** (fila 39, sesión TONO del banco) sigue
  siendo lo único que convierte «coincide con Traktor» en «acierta».

El producto no cambia: `DEFAULT_KEY_VARIANT` sigue en `wide + temperley` con el
margen en 0.
