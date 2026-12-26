# AGENTS.md — Guía para asistentes de IA

Este archivo es la **fuente principal de contexto** para cualquier IA que trabaje en este repositorio (Claude, Codex, Gemini, Copilot, Cursor…). `CLAUDE.md`, `GEMINI.md` y `.github/copilot-instructions.md` solo apuntan aquí.

## Qué es el proyecto
Plugin de **Obsidian** en **TypeScript** para **crear y editar PDF con páginas y anotarlos a mano con el S Pen** de una tablet **Samsung Galaxy Tab S FE** (Obsidian para Android). Se llama **Paperwrite** (id `paperwrite`) y es de código abierto (MIT).

## Antes de escribir código, lee
1. [`specs/constitucion.md`](specs/constitucion.md) — reglas obligatorias.
2. [`specs/vision.md`](specs/vision.md) — qué es y qué no es el producto.
3. [`specs/arquitectura.md`](specs/arquitectura.md) — módulos y tecnologías.
4. La spec de la función en la que trabajas: `specs/NNN-*/spec.md` (+ `plan.md` y `tasks.md` si existen).

## Cómo trabajar (Spec-Driven Development)
- **No implementes nada sin una `spec.md` en estado Aprobada.** Si te piden algo sin spec, propón primero la spec usando `specs/_plantillas/`.
- Orden: `spec.md` → aclarar preguntas abiertas → `plan.md` → `tasks.md` → código.
- Al terminar una tarea, márcala en `tasks.md`. Si cambias el comportamiento, actualiza la spec en el mismo cambio.
- Si una decisión cambia la arquitectura, actualiza `specs/arquitectura.md` (tabla de decisiones).
- Las preguntas abiertas las responde el usuario: no las des por resueltas.

## Reglas técnicas clave
- Debe funcionar en **Obsidian móvil**: nada de `fs`, `path`, `electron` ni otras APIs de Node. Usa `app.vault` (`readBinary`, `createBinary`, `modifyBinary`).
- **El lápiz dibuja (`pointerType === "pen"`), el dedo navega.**
- No modifiques PDF del usuario sin guardado explícito; conserva copia o deshacer.
- TypeScript estricto; libera recursos en `onunload` (usa `this.register*`).
- Nuevas dependencias: solo si funcionan en navegador y están justificadas en un `plan.md`.

## Comandos
```bash
npm install
npm run dev     # compila en modo observación
npm run build   # comprueba tipos (tsc) y genera main.js
npm run lint    # reglas de la revisión de Obsidian
```
Comprueba siempre que `npm run build` y `npm run lint` pasan (sin errores) antes de dar una tarea por terminada.

## Estructura
```
src/main.ts        # entrada del plugin: vista, comandos, menú, tema, copias
src/settings.ts    # ajustes y pestaña de configuración
src/ink/           # entrada del lápiz (rechazo de palma), trazos, historial
src/pdf/           # abrir con pdf.js de Obsidian, guardar, fondos, páginas y crear PDF con pdf-lib
src/vistas/        # EditorPdfView, gestor de páginas, barra, modales
specs/             # especificaciones SDD
manifest.json      # metadatos de Obsidian (isDesktopOnly: false)
esbuild.config.mjs # build
```

## Estilo
- Idioma: **español** en documentación, specs, comentarios y textos de interfaz.
- Indentación con tabuladores (ver `.editorconfig`).
- Textos de interfaz en *sentence case*, como recomienda Obsidian.

## Estado actual
- Spec 001 (base) terminada.
- Spec 004 (editor con lápiz) **en implementación**: ver `specs/004-anotar-con-s-pen/tasks.md` para lo hecho y lo pendiente.
- Specs 002 (crear PDF con fondos y portada), 003 (insertar/eliminar páginas) y 005 (galería de PDF y carpeta `resources`) **en implementación**.
- Dependencia en tiempo de ejecución: `pdf-lib`. pdf.js se toma de Obsidian con `loadPdfJs()`.
