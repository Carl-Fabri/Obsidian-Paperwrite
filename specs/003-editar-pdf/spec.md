# Spec 003: Editar páginas de un PDF

- **Estado:** En implementación (insertar y eliminar páginas hechos)
- **Fecha:** 2026-12-20 (actualizada 2026-12-24)
- **Relacionada con:** 002, 004

## Resumen
Abrir un PDF de la bóveda en una vista propia del plugin y gestionar sus páginas.

## Hecho (2026-12-24)
- Botón "Insertar o eliminar página" en la barra del editor (junto a la navegación): inserta después de la actual una página del mismo tamaño con fondo en blanco, rayado, puntos o cuadrícula, o elimina la actual (con confirmación).
- Los cambios de páginas quedan en memoria y se escriben al guardar, junto con los trazos; la copia de seguridad guarda el archivo original.
- Los trazos sin guardar se mueven de página al insertar; eliminar una página borra sus trazos y vacía el historial de deshacer.
- Comando "Insertar una página en blanco después de la actual".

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
