# Mi Plugin para Obsidian

> Nombre provisional. Se definirá más adelante.

Plugin para [Obsidian](https://obsidian.md), escrito en TypeScript, para **crear y editar documentos PDF dentro de tu bóveda y anotarlos a mano con lápiz**. Está pensado sobre todo para usarse en una tablet **Samsung Galaxy Tab S FE con S Pen**, aunque también funcionará en escritorio con ratón o tableta gráfica.

La idea es tener en Obsidian un "cuaderno PDF": documentos con páginas que puedes crear desde cero, reorganizar y escribir encima con el lápiz, sin salir de tus notas.

## Estado

🚧 **En diseño.** Ya existe la base técnica (compilación, ajustes y comando de ejemplo). Las funciones de PDF se están especificando con *Spec-Driven Development* en la carpeta [`specs/`](specs/).

## Características

Primera versión del editor (spec 004):

- 📄 **Crear PDF a mano**: clic derecho en una carpeta → *Nuevo PDF a mano*, o el icono 📄+ de la barra lateral. Eliges nombre, tamaño, páginas, fondo (en blanco, rayado, puntos o cuadrícula) y una **portada** opcional con título, subtítulo, fecha, color y estilo.
- 📑 **Insertar páginas antes o después** de la actual desde el botón 📄+ de la barra, con el mismo tipo de hoja con que se creó el PDF (en blanco en PDF de otros programas), o eliminar la actual.
- 📂 **Los PDF se abren en el editor** al hacer clic. Se puede desactivar en los ajustes; el menú del archivo ofrece también el visor de Obsidian.
- 🖊️ **Editor con lápiz** en su propia pestaña de Obsidian: abre cualquier PDF de la bóveda con el botón de la barra lateral, la paleta de comandos o *clic derecho → Editar con lápiz*.
- ✋ **Rechazo de palma**: solo el lápiz dibuja; los toques grandes, los que ocurren con el lápiz apoyado o cerca de la pantalla, o justo después de usarlo, se ignoran.
- 🗂️ **Galería de PDF en tus notas**: escribe un bloque `galeria-pdf` (o usa el comando "Insertar galería de PDF en la nota") y verás los PDF de la carpeta como tarjetas con miniatura. Tócalos para abrirlos o crea uno nuevo desde el botón "Nuevo PDF". Opciones en [la spec 005](specs/005-galeria-pdf/spec.md).
- 📁 **Carpeta `resources` opcional**: el diálogo de nuevo PDF permite guardarlo en una subcarpeta `resources` y recuerda tu elección.
- 👆 Un dedo desplaza, dos dedos hacen zoom. También hay botones de zoom, "ajustar al ancho" y Ctrl + rueda (arriba acerca, abajo aleja). Se abre al 100 %.
- 📑 **Navegación por páginas**: anterior/siguiente, número de página y teclas RePág/AvPág.
- ✏️ Bolígrafo con presión y resaltador. **Grosor desde la barra** con tres tamaños rápidos y un deslizador; el último grosor se recuerda.
- 🎨 **Colores**: 5 predeterminados por herramienta y colores personalizados con el botón + (mantén pulsado uno para quitarlo).
- 🎯 **Más precisión**: suavizado del trazo ajustable, curvas en lugar de segmentos y menor latencia.
- 🔘 **Botón del S Pen configurable**: pulsación corta cambia al borrador; pulsación larga abre una **rueda de herramientas** junto al lápiz.
- 🧽 **Borrador** en dos modos: *Parcial* (borra solo la parte que tocas) o *Trazo* (borra el trazo completo), con tamaño ajustable y un círculo guía. Escribir con el botón del S Pen pulsado también borra.
- ↩️ Deshacer y rehacer (`Ctrl/Cmd + Z`, `Ctrl/Cmd + Shift + Z`).
- 🌗 **Tema claro u oscuro** con el botón sol/luna de la barra (o automático, siguiendo a Obsidian). El modo oscuro solo cambia cómo se ve; el PDF guardado conserva sus colores.
- 💾 Guardar (`Ctrl/Cmd + S`): los trazos se dibujan dentro del PDF y se guarda antes una copia de seguridad del original.

Planificadas:

- 📑 Duplicar y reordenar páginas.
- ♾️ Lienzo infinito (por decidir).
- ✍️ Anotaciones editables después de guardar.
- 🔗 **Integración con tus notas**: enlazar y abrir los PDF desde las notas de Obsidian.

Base:

- ⚙️ Pestaña de ajustes en *Ajustes → Mi Plugin*.
- 📱 Compatible con escritorio y móvil (Android).

## Desarrollo guiado por especificaciones (SDD)

Este proyecto sigue *Spec-Driven Development*: primero se escribe la especificación de cada función, después el plan técnico, después las tareas y, por último, el código.

- [`specs/constitucion.md`](specs/constitucion.md): principios y reglas que no se negocian.
- [`specs/vision.md`](specs/vision.md): qué es el producto, para quién y qué no es.
- [`specs/arquitectura.md`](specs/arquitectura.md): cómo está construido.
- [`specs/README.md`](specs/README.md): cómo funciona el proceso y el índice de especificaciones.
- [`AGENTS.md`](AGENTS.md): guía para cualquier IA que trabaje en el proyecto.

## Estructura del proyecto

```
ObsidianProy/
├── AGENTS.md            # Contexto para asistentes de IA (fuente principal)
├── CLAUDE.md / GEMINI.md / .github/copilot-instructions.md  # Apuntan a AGENTS.md
├── specs/               # Especificaciones (SDD)
├── src/
│   ├── main.ts          # Punto de entrada del plugin
│   ├── settings.ts      # Ajustes y pestaña de configuración
│   ├── archivos.ts      # Utilidades de archivos y rutas
│   ├── ink/             # Lápiz: entrada, rechazo de palma, trazos, historial
│   ├── pdf/             # Abrir (pdf.js) y guardar (pdf-lib)
│   └── vistas/          # Editor, páginas, barra, modales y galería de PDF
├── manifest.json        # Metadatos que lee Obsidian
├── versions.json        # Versión mínima de Obsidian por versión del plugin
├── styles.css           # Estilos del plugin
├── esbuild.config.mjs   # Configuración de compilación
├── version-bump.mjs     # Sincroniza versiones al ejecutar npm version
├── package.json
└── tsconfig.json
```

## Desarrollo

Requisitos: [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install       # Instala las dependencias
npm run dev       # Compila en modo observación (recompila al guardar)
npm run build     # Comprueba tipos y genera main.js optimizado
```

### Probar el plugin en Obsidian

1. Crea (o usa) una bóveda de pruebas.
2. Copia o enlaza esta carpeta en `<bóveda>/.obsidian/plugins/mi-plugin/`.
3. Ejecuta `npm run dev`.
4. En Obsidian, ve a *Ajustes → Plugins de la comunidad* y activa **Mi Plugin**.
5. Tras cada cambio, recarga Obsidian (`Ctrl/Cmd + R`) o usa el plugin *Hot Reload*.

Para probar en la tablet, sincroniza la bóveda (Obsidian Sync, Syncthing, etc.) incluyendo `main.js`, `manifest.json` y `styles.css` dentro de `.obsidian/plugins/mi-plugin/`.

### Publicar una nueva versión

```bash
npm version patch   # o minor / major
```

Esto actualiza `manifest.json` y `versions.json`. Después crea un release en GitHub con `main.js`, `manifest.json` y `styles.css` adjuntos.

## Ajustes

| Ajuste | Descripción | Valor por defecto |
| --- | --- | --- |
| Tema del editor | Automático, claro u oscuro | Automático |
| Grosor del bolígrafo / resaltador | Grosor inicial de cada herramienta | 1,5 / 12 pt |
| Colores del bolígrafo / resaltador | Colores predeterminados de la barra | 5 colores cada uno |
| Colores personalizados | Colores añadidos a cada paleta | Ninguno |
| Suavizado del trazo | De 0 (desactivado) a 100 | 35 |
| Acción del botón lateral | Corta: borrador · Larga: rueda / Mantener para borrar / Ninguna | Corta/larga |
| Duración de la pulsación larga | Tiempo para abrir la rueda | 400 ms |
| Modo del borrador | Parcial o trazo completo | Parcial |
| Tamaño del borrador | Radio en píxeles de pantalla | 14 px |
| Tiempo de bloqueo tras usar el lápiz | Durante cuánto se ignoran los toques después del lápiz | 500 ms |
| Tamaño mínimo de la palma | Contactos más grandes se ignoran | 40 px |
| Dibujar con el dedo | Para usar el editor sin lápiz | Desactivado |
| Carpeta para los PDF nuevos | Vacía: junto a la nota abierta | Vacía |
| Abrir los PDF en el editor de lápiz | Si no, se usa el visor de Obsidian | Activado |
| Guardar en una subcarpeta de recursos | Los PDF nuevos van a `<carpeta>/resources` | Desactivado |
| Nombre de la subcarpeta de recursos | También la usa la galería por defecto | `resources` |
| Copia de seguridad antes de guardar | Copia el original en la carpeta del plugin (`copias/`) | Activado |

## Licencia

MIT © Carlos Fabricio
