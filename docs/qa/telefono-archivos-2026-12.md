# Elegir archivos desde el teléfono · diciembre 2026

## Qué pasaba

En un iPhone, el `.nml` de Traktor salía en gris y no se podía elegir.

iOS no usa `accept` como sugerencia: convierte cada extensión en un tipo del
sistema, **descarta las que no conoce** y deja en gris todo lo que no coincide
con las que quedan. Sólo si ninguna se reconoce, deja elegir cualquier cosa.

Fuentes: [WKFileUploadPanel.mm](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm),
[MIMETypeRegistryCocoa.mm](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/cocoa/MIMETypeRegistryCocoa.mm),
[bug 327518](https://bugs.webkit.org/show_bug.cgi?id=327518),
[bug 242110](https://bugs.webkit.org/show_bug.cgi?id=242110).

## Extensión por extensión

Los tipos se leyeron en macOS 15.6, que se usa como referencia de iOS. No se
probó en un dispositivo.

| Extensión | Tipo del sistema | Con un filtro mixto en iOS |
|---|---|---|
| .xml | public.xml | se puede elegir |
| .txt | public.plain-text | se puede elegir |
| .m3u8, .m3u | public.m3u-playlist | se puede elegir |
| .csv | public.comma-separated-values-text | se puede elegir |
| .nml | ninguno | **en gris** |
| .mp3 | public.mp3 | se puede elegir |
| .m4a | com.apple.m4a-audio | se puede elegir |
| .aac | public.aac-audio | se puede elegir |
| .flac | org.xiph.flac | se puede elegir |
| .wav | com.microsoft.waveform-audio | se puede elegir |
| .aiff, .aif | public.aiff-audio | se puede elegir |
| .ogg | org.xiph.ogg-audio | se puede elegir |
| .opus | ninguno | **en gris** |
| «set.nml 4», sin extensión | public.data | **en gris** |

`audio/*` no ayuda: WebKit lo traduce a «película».

## Qué se hizo

- **iPhone y iPad:** ningún selector lleva `accept`. Contra: iOS muestra antes el
  menú Fototeca / Hacer foto / Seleccionar archivo.
- **El resto:** el filtro de siempre. En Android, una extensión desconocida
  (`.nml`) ya desactiva el filtro
  ([SelectFileDialog.java](https://chromium.googlesource.com/chromium/src/+/main/ui/android/java/src/org/chromium/ui/base/SelectFileDialog.java)).
  El selector de audio sí filtra: ahí «tema.mp3 1» puede quedar oculto.
- **Decide el contenido:** el conversor y el audio dejaron de mirar sólo el nombre.
- **Carpetas:** iOS las elige desde la 18.4
  ([bug 271705](https://bugs.webkit.org/show_bug.cgi?id=271705)) y Chrome de
  Android desde la 132. Antes la propiedad existe pero no hace nada, así que el
  botón se oculta. Elegir varios archivos hace lo mismo.
