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

## Módulos
```
src/
├── main.ts                  # Vista, comandos, menús, tema y copias de seguridad
├── settings.ts              # Ajustes y pestaña de configuración
├── archivos.ts              # Rutas, carpetas, esPdf y asociación de .pdf al editor
├── ink/
│   ├── tipos.ts             # Trazo, PuntoTrazo, herramientas y límites de tamaño
│   ├── entrada.ts           # Pointer Events, rechazo de palma, gestos y botón del lápiz
│   ├── suavizado.ts         # Filtro 1 € para quitar el temblor
│   ├── tramos.ts            # Convierte los puntos de un trazo en curvas
│   ├── dibujo.ts            # Pintar trazos en canvas y recortarlos con el borrador
│   ├── borrado.ts           # Pasada del borrador como un solo cambio
│   └── historial.ts         # Trazos en memoria, deshacer y rehacer
├── pdf/
│   ├── pdfjs.ts             # Tipos mínimos y apertura con loadPdfJs()
│   ├── crear.ts             # PDF nuevo con portada
│   ├── fondos.ts            # Tipos de hoja, insertar y eliminar páginas
│   ├── guardar.ts           # Incrustar trazos en el PDF con pdf-lib
│   └── color.ts             # Colores hexadecimales para pdf-lib
└── vistas/
    ├── EditorPdfView.ts     # Editor: herramientas, trazos, zoom, navegación, tema
    ├── paginas.ts           # Tamaños, renderizado perezoso y coordenadas
    ├── barra.ts             # Barra de herramientas táctil
    ├── rueda.ts             # Rueda de herramientas del botón del lápiz
    ├── modales.ts           # Selector de PDF y diálogos de pregunta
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
