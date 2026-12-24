# Spec 004: Editor de PDF con lápiz (S Pen)

- **Estado:** En implementación
- **Fecha:** 2026-12-20 (actualizada 2026-12-24, editor por defecto y zoom)
- **Relacionada con:** 002, 003

## Resumen
Una interfaz dentro de Obsidian para abrir un PDF, recorrer sus páginas y escribir o dibujar encima con el S Pen de la Samsung Galaxy Tab S FE, sin que la mano apoyada en la pantalla cause trazos ni movimientos. Las anotaciones se guardan dentro del PDF.

## Decisiones del usuario (2026-12-21)
- Es el primer apartado que se construye.
- El editor se muestra **solo dentro de una ventana (pestaña) de Obsidian**, como vista propia del plugin.
- Al apoyar la mano no debe haber ningún conflicto (rechazo de palma).
- Se puede navegar por las páginas.
- Se permite usar librerías.
- (2026-12-22) El editor debe poder cambiar entre tema claro y oscuro.
- (2026-12-22) El grosor del lápiz se configura desde el propio editor, y hay un borrador para borrar lo escrito.
- (2026-12-24) El lápiz tiene 5 colores predeterminados y se pueden añadir colores personalizados. Mejorar la precisión del trazo. El botón del lápiz es configurable: pulsación corta cambia al borrador y pulsación larga abre una rueda de herramientas.

## Historias de usuario
- Como usuario, quiero abrir un PDF de mi bóveda en el editor y escribir con el S Pen sin retraso.
- Como usuario, quiero apoyar la mano en la pantalla mientras escribo sin que se dibuje nada ni se mueva la página.
- Como usuario, quiero pasar de página fácilmente y saber en qué página estoy.
- Como usuario, quiero cambiar entre bolígrafo, resaltador y borrador, y elegir color y grosor.
- Como usuario, quiero deshacer, rehacer y guardar.

## Requisitos funcionales
- **RF-1:** El editor es una vista propia de Obsidian que se abre en una pestaña. Desde el 2026-12-24 es la vista predeterminada de los `.pdf` (ajuste `abrirPdfEnEditor`, activado); el visor de Obsidian sigue disponible en el menú del archivo y vuelve al desactivar el ajuste o el plugin.
- **RF-2:** Se abre desde el icono de la barra lateral, la paleta de comandos ("Abrir un PDF en el editor de lápiz", "Editar el PDF actual con lápiz") y el menú contextual de un PDF ("Editar con lápiz").
- **RF-3:** Solo el lápiz (`pointerType === "pen"`) y el ratón dibujan. El dedo desplaza (un dedo) y hace zoom (dos dedos).
- **RF-4:** Rechazo de palma: se ignoran los toques mientras el lápiz está apoyado o cerca (hover), durante un tiempo configurable tras usarlo, y los contactos mayores que un tamaño configurable.
- **RF-5:** El grosor del bolígrafo varía con la presión.
- **RF-6:** Herramientas: bolígrafo, resaltador y borrador. El botón lateral del S Pen se comporta según RF-18.
- **RF-7:** Navegación: página anterior/siguiente, campo con el número de página, total de páginas, teclas RePág/AvPág.
- **RF-8:** Zoom con botones, con dos dedos, con Ctrl + rueda (arriba acerca, abajo aleja) y "ajustar al ancho". Al abrir, 100 %.
- **RF-9:** Deshacer y rehacer.
- **RF-10:** Guardar dibuja los trazos como vectores dentro de las páginas del PDF y hace antes una copia de seguridad (configurable).
- **RF-11:** Al cerrar con trazos sin guardar, se pregunta si guardar o descartar.
- **RF-12:** Opción para dibujar con el dedo (para usar sin lápiz).
- **RF-14:** Grosor desde la barra del editor: tres tamaños rápidos con muestra del color actual, deslizador para el ajuste fino y valor en puntos. El último grosor usado se recuerda como valor inicial.
- **RF-15:** Borrador con dos modos, elegibles desde la barra: **Parcial** (borra solo la parte del trazo que toca, cortándolo en trozos) y **Trazo** (borra el trazo completo). Tamaño del borrador con tamaños rápidos y deslizador, y un círculo guía que muestra su tamaño bajo el lápiz o el ratón. Cada pasada del borrador se deshace de una vez.
- **RF-16:** Colores: 5 predeterminados por herramienta (bolígrafo: negro, azul, rojo, verde y naranja; resaltador: amarillo, verde, rosa, azul y naranja). Botón + en la barra para añadir colores personalizados con el selector del sistema (máximo 8 por herramienta); pulsación larga o clic derecho sobre uno lo quita. También se gestionan desde los ajustes. El último color usado se recuerda.
- **RF-17:** Precisión: el trazo pasa por un filtro de suavizado (1 €) que quita el temblor al escribir despacio sin retrasar los trazos rápidos (intensidad configurable, 0 = desactivado), se dibuja con curvas en lugar de segmentos rectos (igual en pantalla y en el PDF guardado), usa un canvas de baja latencia y guarda puntos con una separación mínima de medio píxel de pantalla.
- **RF-18:** Botón lateral del lápiz configurable: (a) pulsación corta alterna entre el borrador y la herramienta anterior, pulsación larga abre una rueda de herramientas junto al lápiz (bolígrafo, resaltador, borrador, deshacer, rehacer, guardar y los colores); se elige apuntando y soltando el botón, o tocando la opción; (b) borrar mientras se mantiene pulsado; (c) ninguna. Duración de la pulsación larga configurable. En todos los modos salvo "ninguna", escribir con el botón pulsado borra.
- **RF-13:** Tema claro u oscuro del editor (barra, fondo y páginas). Un botón sol/luna en la barra y un comando lo alternan; en los ajustes se elige Automático (sigue a Obsidian), Claro u Oscuro. El modo oscuro solo cambia cómo se ve: el PDF guardado no cambia.

## Requisitos no funcionales
- **RNF-1:** Funciona en Obsidian para Android (sin APIs de Node/Electron).
- **RNF-2:** El trazo sigue al lápiz sin retraso perceptible (se pinta solo el último tramo y se usan eventos agrupados `getCoalescedEvents`).
- **RNF-3:** Solo se pintan las páginas cercanas a la pantalla; las lejanas liberan memoria.
- **RNF-4:** Botones de al menos 44 px.

## Criterios de aceptación
- [ ] Dado un PDF abierto en la tablet, cuando escribo con el S Pen con la palma apoyada, entonces solo aparece el trazo del lápiz y la página no se mueve.
- [ ] Dado el editor abierto, cuando deslizo un dedo, entonces la página se desplaza; con dos dedos, cambia el zoom.
- [ ] Dado un PDF de varias páginas, cuando pulso "Página siguiente" o escribo un número, entonces se muestra esa página y el indicador se actualiza.
- [ ] Dado un PDF anotado, cuando pulso Guardar, entonces el PDF de la bóveda contiene los trazos y se ven en otro lector; existe una copia del original en `copias/`.
- [ ] Dado un trazo dibujado, cuando pulso Deshacer, desaparece; con Rehacer vuelve.
- [ ] Dado el editor en tema claro, cuando pulso el botón de la luna, entonces la barra, el fondo y las páginas pasan a oscuro y la preferencia se recuerda al reabrir.
- [ ] Dado un PDF anotado en tema oscuro, cuando lo guardo, entonces en otro lector se ve con sus colores originales.
- [ ] Dado el bolígrafo, cuando pulso un tamaño rápido o muevo el deslizador, entonces los trazos nuevos usan ese grosor y se mantiene al reabrir el editor.
- [ ] Dado un trazo y el borrador en modo Parcial, cuando paso el borrador por el medio, entonces el trazo queda cortado en dos y Deshacer lo recupera entero.
- [ ] Dado el borrador en modo Trazo, cuando toco un trazo, entonces desaparece completo.
- [ ] Dado el bolígrafo, cuando pulso + y elijo un color, entonces aparece en la paleta tras los 5 predeterminados, queda seleccionado y sigue ahí al reabrir.
- [ ] Dado el S Pen en el aire, cuando pulso y suelto rápido el botón, entonces cambia al borrador; otra pulsación corta vuelve a la herramienta anterior.
- [ ] Dado el S Pen en el aire, cuando mantengo el botón, entonces aparece la rueda; si muevo el lápiz hacia una opción y suelto, se aplica.
- [ ] Dado un trazo lento y tembloroso, cuando lo dibujo con suavizado, entonces sale más limpio que con suavizado 0.
- [ ] Dado el ajuste "Abrir los PDF en el editor" activado, cuando abro un PDF con clic, se abre el editor; desactivado, se abre el visor normal.

## Fuera de alcance (en esta versión)
- Editar trazos ya guardados (quedan fijos dentro del PDF).
- Añadir, quitar o reordenar páginas (spec 003).
- Texto, formas y selección de trazos.

## Preguntas abiertas
- [ ] ¿Guardar también como anotaciones PDF editables (Ink) para poder borrarlas después?
- [ ] ¿Autoguardado (por tiempo o al cambiar de página)?
- [ ] ¿Relación con Samsung Notes (importar sus PDF exportados)?
- [ ] ¿Barra de herramientas arriba, abajo o flotante en la tablet?
