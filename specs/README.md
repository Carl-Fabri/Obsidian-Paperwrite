# Especificaciones (Spec-Driven Development)

En este proyecto **la especificación es la fuente de verdad**. El código se escribe para cumplir una especificación aprobada, no al revés.

## Documentos globales

| Documento | Para qué sirve |
| --- | --- |
| [constitucion.md](constitucion.md) | Principios y reglas obligatorias. Si algo los contradice, gana la constitución. |
| [vision.md](vision.md) | Qué es el producto, para quién y qué queda fuera. |
| [arquitectura.md](arquitectura.md) | Módulos, tecnologías y decisiones técnicas. |

## Flujo de trabajo

Cada función vive en su propia carpeta `specs/NNN-nombre-corto/` y pasa por estas fases:

1. **Especificar** → `spec.md`: el *qué* y el *por qué*. Historias de usuario, requisitos y criterios de aceptación. Sin detalles de implementación.
2. **Aclarar** → se resuelven las preguntas abiertas de `spec.md` con el usuario.
3. **Planificar** → `plan.md`: el *cómo*. Módulos afectados, modelo de datos, librerías, riesgos.
4. **Desglosar** → `tasks.md`: tareas pequeñas, ordenadas y verificables.
5. **Implementar** → código que cumple las tareas; se marcan como hechas.
6. **Verificar** → se comprueban los criterios de aceptación (también en la tablet).

Las plantillas están en [`_plantillas/`](_plantillas/). Para empezar una función nueva, copia la carpeta de plantillas con el siguiente número libre.

## Estados

`Borrador` → `En aclaración` → `Aprobada` → `En implementación` → `Terminada`

Solo se implementa una spec en estado **Aprobada** o posterior.

## Índice

| Nº | Función | Estado |
| --- | --- | --- |
| [001](001-base-del-plugin/spec.md) | Base del plugin | Terminada |
| [002](002-crear-pdf/spec.md) | Crear PDF a mano (fondos y portada) | En implementación |
| [003](003-editar-pdf/spec.md) | Editar páginas de un PDF | En implementación |
| [004](004-anotar-con-s-pen/spec.md) | Anotar a mano con S Pen (editor con lápiz) | En implementación |
| [005](005-galeria-pdf/spec.md) | Galería de PDF en las notas y carpeta `resources` | En implementación |
