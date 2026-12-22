# Constitución del proyecto

Principios que guían todas las decisiones. Si una spec, un plan o un cambio de código los contradice, hay que cambiar la propuesta o modificar primero esta constitución (dejando constancia en el historial al final).

## 1. La especificación manda
- Ninguna función se implementa sin `spec.md` aprobada.
- Si el código y la spec no coinciden, se corrige uno de los dos en el mismo cambio.

## 2. Primero la tablet
- El dispositivo principal es una **Samsung Galaxy Tab S FE con S Pen**, con Obsidian para Android.
- Todo debe funcionar en Obsidian móvil: `isDesktopOnly` es `false`.
- Prohibido usar APIs de Node.js o Electron (`fs`, `path`, `child_process`, `electron`…) en el código del plugin. Solo APIs web y la API de Obsidian.
- La interfaz se diseña para dedos y lápiz: objetivos táctiles de al menos 44 px y sin depender de pasar el ratón por encima.

## 3. El lápiz escribe, el dedo navega
- Los eventos de puntero con `pointerType === "pen"` dibujan.
- Los toques con el dedo desplazan y hacen zoom; nunca dibujan mientras se usa el lápiz (rechazo de palma).

## 4. Los datos del usuario son sagrados
- Nunca se modifica un PDF sin una acción explícita de guardar (o un autoguardado que el usuario haya activado).
- Antes de sobrescribir un PDF existente se conserva una copia o se puede deshacer.
- Los archivos se leen y escriben solo a través de la bóveda de Obsidian (`app.vault`), nunca rutas absolutas.
- Ningún dato sale del dispositivo: nada de telemetría ni servicios externos.

## 5. PDF estándar
- Lo que se guarda debe abrirse correctamente en cualquier lector de PDF (Adobe, navegadores, Samsung Notes…).
- Sin formatos propietarios obligatorios.

## 6. Rendimiento
- Abrir un PDF de 50 páginas no debe bloquear la interfaz: renderizado perezoso de páginas visibles.
- El trazo debe seguir al lápiz sin retraso perceptible.

## 7. Código simple y tipado
- TypeScript estricto (`strictNullChecks`, `noImplicitAny`).
- Módulos pequeños con una sola responsabilidad (ver [arquitectura.md](arquitectura.md)).
- Liberar recursos en `onunload` (eventos, vistas, workers).
- Dependencias nuevas solo si funcionan en navegador y se justifican en el `plan.md`.

## 8. Idioma
- Documentación, specs, comentarios y textos de la interfaz en **español**.
- Nombres de código (variables, clases, funciones) pueden ir en español o inglés, pero de forma coherente dentro de cada módulo.

## Historial de cambios
- 2026-12-20: versión inicial.
