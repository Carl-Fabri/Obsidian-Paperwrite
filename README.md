# Mi Plugin para Obsidian

> Nombre provisional. Se definirá junto con el diseño de las funciones del plugin.

Plugin para [Obsidian](https://obsidian.md) escrito en TypeScript. Esta es la base inicial del proyecto: estructura, compilación, comando de ejemplo y pestaña de ajustes. Las funciones propias del plugin se diseñarán en las siguientes etapas.

## Características

Base actual:

- ⚙️ **Pestaña de ajustes** en *Ajustes → Mi Plugin*, con opciones que se guardan automáticamente.
- 🧩 **Comando de ejemplo** disponible desde la paleta de comandos (`Ctrl/Cmd + P` → "Mi Plugin: Mostrar saludo").
- ✨ **Icono en la barra lateral** para acceder rápido a la acción principal.
- 🐞 **Modo depuración** opcional que escribe mensajes en la consola de desarrollador.
- 📱 Compatible con escritorio y móvil.

Planificadas (por definir):

- [ ] Función principal del plugin
- [ ] Vistas o paneles propios
- [ ] Ajustes específicos de cada función

## Estructura del proyecto

```
ObsidianProy/
├── src/
│   ├── main.ts          # Punto de entrada del plugin
│   └── settings.ts      # Ajustes y pestaña de configuración
├── manifest.json        # Metadatos que lee Obsidian
├── versions.json        # Versión mínima de Obsidian por versión del plugin
├── styles.css           # Estilos del plugin
├── esbuild.config.mjs   # Configuración de compilación
├── version-bump.mjs     # Sincroniza versiones al ejecutar npm version
├── package.json
└── tsconfig.json
```

## Desarrollo

Requisitos: [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install       # Instala las dependencias
npm run dev       # Compila en modo observación (recompila al guardar)
npm run build     # Comprueba tipos y genera main.js optimizado
```

### Probar el plugin en Obsidian

1. Crea (o usa) una bóveda de pruebas.
2. Copia o enlaza esta carpeta en `<bóveda>/.obsidian/plugins/mi-plugin/`.
3. Ejecuta `npm run dev`.
4. En Obsidian, ve a *Ajustes → Plugins de la comunidad* y activa **Mi Plugin**.
5. Tras cada cambio, recarga Obsidian (`Ctrl/Cmd + R`) o usa el plugin *Hot Reload*.

Los archivos que necesita Obsidian son `main.js`, `manifest.json` y `styles.css`.

### Publicar una nueva versión

```bash
npm version patch   # o minor / major
```

Esto actualiza `manifest.json` y `versions.json`. Después crea un release en GitHub con `main.js`, `manifest.json` y `styles.css` adjuntos.

## Ajustes

| Ajuste | Descripción | Valor por defecto |
| --- | --- | --- |
| Habilitar plugin | Activa o desactiva las funciones del plugin | Activado |
| Texto de ejemplo | Texto que muestra el comando de ejemplo | "Hola desde Mi Plugin" |
| Modo depuración | Muestra mensajes en la consola | Desactivado |

## Licencia

MIT © Carlos Fabricio
