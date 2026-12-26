# Arquitectura

> Documento vivo. Se actualiza cuando un `plan.md` introduce un cambio de arquitectura.

## Plataforma
- **Obsidian** (escritorio y Android). El plugin se ejecuta en el WebView de Obsidian.
- **TypeScript** compilado con **esbuild** a un único `main.js` (formato CommonJS).
- Sin APIs de Node/Electron (ver constitución, punto 2).

## Tecnologías previstas
| Necesidad | Opción prevista | Motivo |
| --- | --- | --- |
| Mostrar páginas PDF | **pdf.js** incluido en Obsidian (`loadPdfJs()` de la API) | No añade peso al plugin |
| Crear y modificar PDF | **pdf-lib** | Funciona en navegador, crea páginas, inserta dibujos y anotaciones |
| Capturar el lápiz | **Pointer Events** (`pointerType`, `pressure`) | Estándar web; el S Pen los emite en Android |
| Dibujar trazos | Canvas 2D sobre cada página | Simple y rápido |

Estas opciones se confirman en el `plan.md` de cada función.

## Módulos (objetivo)
```
src/
├── main.ts              # Registro del plugin: vistas, comandos, ajustes
├── settings.ts          # Ajustes y pestaña de configuración
├── pdf/                 # Leer, crear y guardar PDF (pdf-lib / pdf.js)
├── views/               # Vista de documento PDF (ItemView/FileView)
├── ink/                 # Captura de lápiz, trazos, herramientas, deshacer
└── utils/               # Utilidades compartidas
```
Estado actual (spec 004):
```
src/
├── main.ts                  # Registro de la vista, comandos, menú contextual
├── settings.ts              # Ajustes (tema, lápiz, rechazo de palma, guardado)
├── archivos.ts              # Rutas, carpetas, esPdf y asociación de .pdf al editor
├── ink/
│   ├── tipos.ts             # Trazo, PuntoTrazo, Herramienta
│   ├── entrada.ts           # Pointer Events + rechazo de palma + gestos de dedos
│   ├── dibujo.ts            # Pintar trazos en canvas y detectar trazos para borrar
│   └── historial.ts         # Trazos en memoria + deshacer/rehacer
├── pdf/
│   ├── pdfjs.ts             # Tipos mínimos y apertura con loadPdfJs()
│   └── guardar.ts           # Incrustar trazos en el PDF con pdf-lib
└── vistas/
    ├── EditorPdfView.ts     # FileView propia: herramientas, trazos, zoom, navegación, tema
    ├── paginas.ts           # Gestor de páginas: tamaños, renderizado perezoso, coordenadas
    ├── barra.ts             # Barra de herramientas táctil
    ├── modales.ts           # Selector de PDF, aviso de cambios sin guardar, confirmar
    ├── NuevoPdfModal.ts     # Diálogo "Nuevo PDF a mano"
    └── GaleriaPdf.ts        # Bloque `galeria-pdf` con miniaturas
```

## Flujo de datos (previsto)
1. El usuario abre un `.pdf` de la bóveda → `app.vault.readBinary()`.
2. pdf.js renderiza las páginas visibles en canvas.
3. El lápiz genera trazos en una capa encima de cada página (modelo en memoria).
4. Al guardar, pdf-lib escribe los trazos y los cambios de páginas → `app.vault.modifyBinary()`.

## Decisiones (ADR resumidas)
| Fecha | Decisión | Estado |
| --- | --- | --- |
| 2026-12-20 | TypeScript + esbuild, base del plugin oficial de ejemplo | Aceptada |
| 2026-12-20 | Compatible con móvil desde el inicio | Aceptada |
| 2026-12-21 | Editor en una `FileView` propia (`mi-plugin-editor-pdf`) que no reemplaza al visor PDF de Obsidian | Sustituida el 2026-12-24 |
| 2026-12-24 | El editor es la vista predeterminada de `.pdf` mediante `app.viewRegistry` (API no pública), con ajuste para desactivarlo; al descargar el plugin vuelve al visor | Aceptada |
| 2026-12-24 | Cada página creada por el plugin guarda su tipo de hoja en `/MiPluginFondo` para insertar páginas iguales | Aceptada |
| 2026-12-21 | Trazos guardados en coordenadas PDF; al guardar se dibujan como vectores dentro de la página (pdf-lib) | Aceptada (primera versión) |
| 2026-12-21 | El plugin gestiona el desplazamiento/zoom con los dedos (`touch-action: none`) para controlar el rechazo de palma | Aceptada |
| 2026-12-22 | Tema oscuro del editor por filtro CSS sobre la página (solo visual) | Aceptada |
| 2026-12-26 | El plugin se llama Paperwrite: id `paperwrite`, vista `paperwrite-editor-pdf`, clave de página `/PaperwriteFondo` (se sigue leyendo `/MiPluginFondo`) | Propuesta (nombre por confirmar) |
| — | Guardar también como anotaciones PDF editables (Ink) | Pendiente |
