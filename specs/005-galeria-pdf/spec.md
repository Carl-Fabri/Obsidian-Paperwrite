# Spec 005: Galería de PDF en las notas

- **Estado:** En implementación
- **Fecha:** 2026-12-24
- **Relacionada con:** 002, 004

## Resumen
Un bloque que se incrusta en cualquier nota y muestra, como tarjetas con miniatura, los PDF de una carpeta, para abrirlos en el editor o crear uno nuevo desde ahí. Opcionalmente, los PDF nuevos se guardan en una subcarpeta `resources` junto a la nota.

## Decisiones del usuario (2026-12-24)
- Quiere ver desde una nota (por ejemplo, su página principal o una nota de estudio) los PDF de la carpeta donde se crearon, o los que están sueltos junto a la nota.
- Quiere poder crear los PDF dentro de una carpeta llamada `resources`, solo si lo desea.
- Referencia: su nota "Estructura de estudio" con una vista de tarjetas "Resources" y una carpeta `resources` junto a la nota.

## Historias de usuario
- Como usuario, quiero incrustar en una nota una galería con los PDF de su carpeta para abrirlos con un toque.
- Como usuario, quiero crear un PDF nuevo desde la galería y que aparezca en ella.
- Como usuario, quiero elegir si los PDF nuevos se guardan en una subcarpeta `resources`.

## Requisitos funcionales
- **RF-1:** Bloque de código `galeria-pdf`. Sin opciones muestra los PDF junto a la nota y los de su subcarpeta de recursos (con sus subcarpetas).
- **RF-2:** Opciones, una por línea `clave: valor`: `carpeta` (relativa a la nota, `/` = desde la raíz, `.` = la carpeta de la nota, `*` = toda la bóveda), `subcarpetas` (sí/no), `orden` (`modificado` o `nombre`), `crear` (sí/no), `miniaturas` (sí/no).
- **RF-3:** Cada tarjeta muestra la miniatura de la primera página, el nombre y la fecha de modificación. Tocar abre el PDF en el editor; el clic derecho abre el menú de archivo de Obsidian.
- **RF-4:** Botón "Nuevo PDF": con carpeta indicada, crea en ella; en modo automático, junto a la nota con la opción de recursos.
- **RF-5:** La galería se actualiza sola al crear, borrar, renombrar o modificar PDF.
- **RF-6:** Comando "Insertar galería de PDF en la nota".
- **RF-7:** Ajustes "Guardar en una subcarpeta de recursos" (desactivado) y "Nombre de la subcarpeta de recursos" (`resources`). El diálogo "Nuevo PDF a mano" muestra el interruptor y recuerda la última elección.

## Requisitos no funcionales
- Las miniaturas se generan de una en una, solo al hacerse visibles, y se guardan en memoria por ruta y fecha.

## Criterios de aceptación
- [ ] Dada una nota con el bloque vacío y una carpeta `resources` con PDF a su lado, cuando la abro, entonces veo esos PDF con miniatura.
- [ ] Dado el botón "Nuevo PDF" de la galería, cuando creo un PDF, entonces aparece en la galería sin recargar.
- [ ] Dado el interruptor de recursos activado, cuando creo un PDF desde el menú de una carpeta, entonces se guarda en `<carpeta>/resources`.
- [ ] Dado un PDF en la galería, cuando lo toco en la tablet, entonces se abre en el editor.

## Preguntas abiertas
- [ ] El usuario mencionó una carpeta de inspiración sin decir cuál.
- [ ] ¿Integración con Bases de Obsidian (miniaturas en sus vistas de tarjetas)?
