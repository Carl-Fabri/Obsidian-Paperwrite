# Spec 002: Crear PDF a mano

- **Estado:** En implementación
- **Fecha:** 2026-12-20 (actualizada 2026-12-24)
- **Relacionada con:** 003, 004

## Resumen
Crear desde Obsidian un PDF nuevo para escribir a mano, con el fondo elegido y una portada opcional, guardarlo en la carpeta deseada y abrirlo en el editor.

## Decisiones del usuario (2026-12-24)
- Se crea al pulsar en una carpeta (menú contextual) o desde un botón +.
- Diálogo como el de la referencia: nombre y estilos de fondo.
- Portada personalizable (referencia visual: el plugin Inkling; diseño propio, sin copiar código).

## Historias de usuario
- Como usuario, quiero crear un PDF nuevo desde el menú de una carpeta para que quede en esa carpeta.
- Como usuario, quiero elegir el fondo de las páginas (en blanco, rayado, puntos o cuadrícula) y el tamaño.
- Como usuario, quiero una portada con título, subtítulo, fecha y color.

## Requisitos funcionales
- **RF-1:** Diálogo "Nuevo PDF a mano" con: nombre, tamaño (A4, A5, Carta) y orientación, número de páginas (1–30), fondo con vista previa y portada opcional.
- **RF-2:** Portada: título (por defecto, el nombre), subtítulo, fecha opcional, color (7 rápidos + selector) y estilo (color completo, franja, minimalista), con vista previa en vivo.
- **RF-3:** Puntos de entrada: menú contextual de una carpeta ("Nuevo PDF a mano", se crea en esa carpeta), icono de la barra lateral y comando "Crear un PDF a mano nuevo" (se crean en la carpeta configurada o junto a la nota abierta).
- **RF-4:** Si el nombre existe, se añade " 1", " 2"… Tras crearlo, se abre en el editor.
- **RF-5:** El diálogo recuerda las últimas opciones (tamaño, fondo, portada, color, estilo).
- **RF-6:** Fondos y portada son gráficos y texto vectoriales del PDF: se ven en cualquier lector.

## Criterios de aceptación
- [ ] Dado el menú contextual de una carpeta, cuando elijo "Nuevo PDF a mano" y pulso Crear, entonces aparece un `.pdf` en esa carpeta y se abre en el editor.
- [ ] Dado el fondo "Puntos", cuando creo el PDF, entonces sus páginas tienen la rejilla de puntos.
- [ ] Dada la portada activada con título y color, cuando creo el PDF, entonces la primera página es la portada con ese título y color.

## Fuera de alcance (por ahora)
- Lienzo infinito (la referencia lo ofrece; pendiente de decidir).
- Plantillas propias de página.
- El botón "+" de nueva pestaña o de "Nueva nota" del explorador de Obsidian: no se pueden ampliar desde un plugin; se usan el menú de carpeta, el icono lateral y el comando.

## Preguntas abiertas
- [ ] ¿Hace falta lienzo infinito?
- [ ] ¿Más campos en la portada (autor, imagen)?
