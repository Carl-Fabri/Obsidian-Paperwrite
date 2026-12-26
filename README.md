# Paperwrite

Plugin para [Obsidian](https://obsidian.md) que te deja **crear PDF con páginas dentro de tu bóveda y escribir en ellos a mano con lápiz**, como en un cuaderno. Está pensado para tablets **Samsung con S Pen**, y también funciona en el escritorio con ratón o tableta gráfica.

> **In English:** Paperwrite lets you create paged PDFs inside your vault and handwrite on them with a stylus, with palm rejection, a tool wheel, cover pages and an embeddable PDF gallery. It is designed for Samsung tablets with the S Pen. The interface is currently in Spanish. Issues and pull requests in English are welcome.

## Características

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

## Instalación

**Desde Obsidian**, cuando esté en el directorio de la comunidad: *Ajustes → Plugins de la comunidad → Explorar*, busca "Paperwrite", instálalo y actívalo.

**A mano:** descarga `main.js`, `manifest.json` y `styles.css` de la [última versión](https://github.com/Carl-Fabri/Obsidian-Paperwrite/releases/latest), cópialos en `<bóveda>/.obsidian/plugins/paperwrite/`, reinicia Obsidian y activa el plugin.

Necesita Obsidian 1.5.7 o posterior.

## Primeros pasos

1. Haz clic derecho en una carpeta y elige *Nuevo PDF a mano*.
2. Elige el tamaño, el tipo de hoja y, si quieres, una portada.
3. Escribe con el lápiz. Un dedo desplaza la página y dos hacen zoom.
4. Guarda con el botón de la barra o con `Ctrl/Cmd + S`.

Para ver los PDF desde una nota, usa el comando *Insertar galería de PDF en la nota*.

## Antes de usarlo

- **Los trazos quedan fijos al guardar.** Se dibujan dentro del PDF para que se vean en cualquier lector. Después ya no se pueden borrar ni mover desde el editor.
- **Los PDF se abren en este editor por defecto.** Esto usa una función interna de Obsidian que podría cambiar; si dejara de funcionar, se abrirían en el visor normal. Se desactiva en los ajustes.
- **Las copias de seguridad están en la carpeta del plugin** (`copias/`). No se borran solas y se pierden si desinstalas el plugin.
- **Los PDF protegidos no se pueden modificar.** El plugin avisa y deja el archivo como estaba.

## Privacidad

Paperwrite no se conecta a internet, no recoge datos y no necesita cuenta. Solo lee y escribe dentro de tu bóveda.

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

## Contribuir

Las ideas, los avisos de errores y el código son bienvenidos. Empieza por [CONTRIBUTING.md](CONTRIBUTING.md), que explica cómo compilar el plugin, probarlo y enviar cambios.

Lo que está planeado: duplicar y reordenar páginas, anotaciones que se puedan editar después de guardar, enlaces entre notas y PDF y, por decidir, un lienzo infinito. El detalle está en [`specs/`](specs/README.md).

### Estructura del proyecto

```
Obsidian-Paperwrite/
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

## Licencia

[MIT](LICENSE) © Carlos Fabricio. El plugin incluye [pdf-lib](https://pdf-lib.js.org) y otras bibliotecas, cuyas licencias están en [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
