# Spec 003: Editar páginas de un PDF

- **Estado:** Borrador
- **Fecha:** 2026-12-20
- **Relacionada con:** 002, 004

## Resumen
Abrir un PDF de la bóveda en una vista propia del plugin y gestionar sus páginas.

## Historias de usuario
- Como usuario, quiero abrir cualquier PDF de mi bóveda en el editor del plugin.
- Como usuario, quiero añadir una página en blanco después de la actual para seguir escribiendo.
- Como usuario, quiero reordenar, duplicar y eliminar páginas.

## Requisitos funcionales (propuesta)
- **RF-1:** Vista de documento con desplazamiento vertical y zoom con dos dedos.
- **RF-2:** Panel de miniaturas para navegar y reordenar páginas.
- **RF-3:** Añadir, duplicar y eliminar páginas, con deshacer.
- **RF-4:** Guardar los cambios en el mismo PDF (con copia de seguridad) o como copia nueva.

## Criterios de aceptación
- [ ] Dado un PDF de 10 páginas, cuando elimino la 3 y guardo, entonces el archivo tiene 9 páginas y se abre bien en otro lector.

## Preguntas abiertas
- [ ] ¿Sustituir el visor PDF de Obsidian o abrir el editor solo con un comando/botón?
- [ ] ¿Insertar páginas de otro PDF o imágenes?
- [ ] ¿Cómo hacer la copia de seguridad (carpeta, sufijo, papelera de Obsidian)?
