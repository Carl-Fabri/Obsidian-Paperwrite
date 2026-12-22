# Spec 002: Crear PDF con páginas

- **Estado:** Borrador
- **Fecha:** 2026-12-20
- **Relacionada con:** 003, 004

## Resumen
Crear desde Obsidian un PDF nuevo con un número de páginas y un tipo de fondo, guardarlo en la bóveda y abrirlo para escribir.

## Historias de usuario
- Como usuario, quiero crear un cuaderno PDF nuevo desde la paleta de comandos para empezar a escribir a mano.
- Como usuario, quiero elegir el tipo de página (en blanco, líneas, cuadrícula, puntos) y el tamaño.

## Requisitos funcionales (propuesta)
- **RF-1:** Comando "Crear PDF nuevo" que abre un diálogo con nombre, carpeta, tamaño, orientación, tipo de fondo y nº de páginas.
- **RF-2:** El PDF se crea en la carpeta elegida (por defecto, una carpeta configurable en ajustes).
- **RF-3:** Tras crearlo, se abre en la vista de edición.
- **RF-4:** Opción de insertar un enlace al nuevo PDF en la nota activa.

## Requisitos no funcionales
- **RNF-1:** Funciona en la tablet sin teclado físico.

## Criterios de aceptación
- [ ] Dado el diálogo relleno, cuando pulso "Crear", entonces aparece un `.pdf` válido en la bóveda con las páginas pedidas.

## Preguntas abiertas
- [ ] ¿Qué tamaños y fondos son imprescindibles?
- [ ] ¿Plantillas propias (por ejemplo, una página de agenda)?
- [ ] ¿Nombre por defecto (fecha, título de la nota…)?
