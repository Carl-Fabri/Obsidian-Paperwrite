# Plan técnico 004: Editor de PDF con lápiz

- **Spec:** [spec.md](spec.md)
- **Estado:** Aprobado (2026-12-21)

## Enfoque
- Vista `EditorPdfView` que extiende `FileView`, registrada como `mi-plugin-editor-pdf` **sin** `registerExtensions`, para no reemplazar el visor de Obsidian. Se abre con `leaf.setViewState({ type, state: { file } })`.
- pdf.js de Obsidian (`loadPdfJs()`) pinta cada página en un `canvas`. Encima hay otro `canvas` transparente para la tinta.
- Las páginas se crean con su tamaño real y un `IntersectionObserver` pinta solo las cercanas a la pantalla y libera las demás.
- Los trazos se guardan en memoria en **coordenadas PDF** (`viewport.convertToPdfPoint`), así no dependen del zoom ni de la rotación de la página.
- Al guardar, `pdf-lib` dibuja cada trazo con `drawLine` (bolígrafo, un segmento por par de puntos con su grosor según presión) o `drawSvgPath` (resaltador, un solo camino con opacidad).

## Rechazo de palma (`src/ink/entrada.ts`)
1. `touch-action: none` en el contenedor: el navegador no desplaza ni hace zoom por su cuenta; el plugin decide.
2. `pointerType === "pen"` o ratón → dibuja. Si había dedos o palma apoyados, se cancelan sus gestos.
3. `pointerType === "touch"` se ignora si:
   - el lápiz está dibujando, o
   - el lápiz se usó o pasó cerca de la pantalla (hover del S Pen) hace menos de `retrasoPalma` ms, o
   - el contacto es más grande que `tamanoPalma` px (`PointerEvent.width/height`).
4. Un dedo válido desplaza; dos dedos hacen zoom alrededor del punto medio.
5. Se detienen `touchstart/touchmove` para que Obsidian móvil no abra las barras laterales con el gesto.
6. Botón lateral del S Pen (`button 2` / `buttons & 2`) o extremo borrador (`button 5` / `buttons & 32`) → borrador temporal.

## Grosor y borrador
- `LIMITES_GROSOR` y `LIMITES_BORRADOR` (en `ink/tipos.ts`) definen mínimos, máximos, paso y tamaños rápidos. La barra usa un único control de tamaño que cambia según la herramienta.
- El historial guarda cambios como "quitar estos trazos y añadir estos" (`reemplazar`), así un borrado parcial (un trazo pasa a ser varios trozos) se deshace en un paso.
- `borrarDeTrazo` (en `ink/dibujo.ts`) añade puntos intermedios a los tramos largos y corta el trazo donde el borrador lo toca; en modo Trazo devuelve una lista vacía.
- El radio del borrador está en píxeles de pantalla, así se siente igual con cualquier zoom.

## Colores, precisión y botón del lápiz (2026-12-24)
- Colores: ajustes `coloresBoligrafo/Resaltador` (predeterminados), `personalizadosBoligrafo/Resaltador` y `colorBoligrafo/Resaltador` (último usado). Las paletas antiguas de 4 colores se migran a las nuevas de 5 al cargar.
- Precisión: `ink/suavizado.ts` (filtro 1 € en 2D con la velocidad compartida entre ejes, aplicado en px de pantalla antes de pasar a coordenadas PDF; al levantar el lápiz se añade el punto real final). `ink/tramos.ts` convierte los puntos en curvas cuadráticas por puntos medios; las usan el canvas y `pdf/guardar.ts` (`drawSvgPath` con `Q`). Canvas de tinta con `desynchronized: true`.
- Botón del lápiz: en Pointer Events, pulsar el botón con el lápiz en el aire dispara `pointerdown` con `button === 2`; tocar con la punta mientras se mantiene es un `pointermove` con `buttons & 1`. `ink/entrada.ts` distingue pulsación corta y larga con un temporizador y `vistas/rueda.ts` dibuja la rueda (anillo exterior: acciones; interior: colores) y elige por ángulo y distancia.
- Riesgo: el menú Air Command de Samsung puede quedarse con el botón; se indica en los ajustes cómo desactivarlo.

## Tema claro/oscuro
- Clases `mp-claro` / `mp-oscuro` en el editor con variables CSS propias (`--mp-fondo`, `--mp-barra`, `--mp-texto`…), para no depender del tema de Obsidian cuando el usuario lo fija a mano.
- En oscuro, cada página (PDF + tinta) recibe `filter: invert(0.88) hue-rotate(180deg)`: el papel blanco pasa a gris oscuro y el texto negro a claro, conservando los tonos. Es solo visual; los datos y el PDF guardado no cambian.
- En modo Automático se escucha el evento `css-change` de Obsidian.

## Comprobación con la constitución
- [x] Funciona en móvil, sin APIs de Node/Electron (`app.vault` y `vault.adapter`).
- [x] Lápiz dibuja, dedo navega.
- [x] No pierde datos: guardado explícito, aviso al cerrar, copia de seguridad.
- [x] PDF estándar: los trazos son gráficos vectoriales normales.

## Módulos y archivos
| Archivo | Cambio |
| --- | --- |
| `src/main.ts` | Registra la vista, comandos, icono, menú contextual, copia de seguridad |
| `src/settings.ts` | Ajustes de lápiz, rechazo de palma y guardado |
| `src/ink/*` | Tipos, entrada, dibujo, historial |
| `src/pdf/*` | Apertura con pdf.js y guardado con pdf-lib |
| `src/vistas/*` | Vista, gestor de páginas, barra de herramientas y modales |
| `styles.css` | Estilos de la vista |

## Dependencias nuevas
- `pdf-lib` ^1.17.1 (MIT): modificar el PDF en el navegador. Aumenta `main.js` a unos 450 KB.

## Riesgos y alternativas
- **Hover del S Pen en el WebView:** si Android no envía eventos de hover, el rechazo se basa en el tiempo tras levantar el lápiz y en el tamaño del contacto. Ajustable en ajustes.
- **PDF grandes:** el guardado reescribe todo el archivo; puede tardar en PDF muy pesados.
- **PDF cifrados:** se abren con `ignoreEncryption`; algunos pueden no guardarse.
- **Trazos fijos tras guardar:** alternativa futura, guardarlos como anotaciones Ink (pregunta abierta).

## Cómo se prueba
- Escritorio: abrir un PDF, dibujar con el ratón (clic derecho borra), zoom, navegación, guardar y abrir en otro lector.
- Tablet: escribir con la palma apoyada, desplazar con un dedo, zoom con dos, botón lateral para borrar, guardar.
- Automático (hecho 2026-12-21): `npm run build` sin errores; prueba de `incrustarTrazos`, historial y borrador generando un PDF y revisándolo con `pdftoppm`.
