# Spec 001: Base del plugin

- **Estado:** Terminada
- **Fecha:** 2026-12-20

## Resumen
Estructura inicial del plugin en TypeScript sobre la que se construirán las funciones de PDF.

## Requisitos funcionales
- **RF-1:** El plugin se carga en Obsidian (escritorio y Android).
- **RF-2:** Tiene una pestaña de ajustes con: habilitar plugin, texto de ejemplo y modo depuración.
- **RF-3:** Los ajustes se guardan en `data.json` y se recuperan al reiniciar.
- **RF-4:** Hay un comando "Mostrar saludo" y un icono en la barra lateral que lo ejecuta.

## Criterios de aceptación
- [x] `npm run build` compila sin errores y genera `main.js`.
- [ ] El plugin aparece y se activa en *Plugins de la comunidad* (pendiente de probar en Obsidian).
- [ ] Los ajustes persisten tras recargar Obsidian.

## Nota (2026-12-22)
Los ajustes y el comando de ejemplo (habilitar plugin, texto de ejemplo, modo depuración, "Mostrar saludo") se eliminaron al limpiar el código: los sustituyen los ajustes reales del editor (spec 004).

## Implementación
- `src/main.ts`, `src/settings.ts`, `esbuild.config.mjs`, `manifest.json`.
