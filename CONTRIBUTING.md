# Contribuir a Paperwrite

Gracias por querer ayudar. Puedes escribir en español o en inglés. *(You can write in English too.)*

## Avisar de un error o proponer una idea

Abre una [incidencia](https://github.com/Carl-Fabri/Obsidian-Paperwrite/issues/new/choose). Para un error, indica el dispositivo, el lápiz y la versión de Obsidian: el rechazo de palma y el botón del lápiz cambian mucho de un modelo a otro. No adjuntes PDF con datos privados.

## Preparar el entorno

Necesitas [Node.js](https://nodejs.org) 22.13 o posterior.

```bash
git clone https://github.com/Carl-Fabri/Obsidian-Paperwrite.git paperwrite
cd paperwrite
npm install
npm run dev     # recompila al guardar
```

Para probarlo, usa una bóveda de pruebas:

1. Clona o enlaza la carpeta en `<bóveda>/.obsidian/plugins/paperwrite/`.
2. Activa **Paperwrite** en *Ajustes → Plugins de la comunidad*.
3. Tras cada cambio, recarga Obsidian con `Ctrl/Cmd + R`.

En la tablet, copia `main.js`, `manifest.json` y `styles.css` en esa misma carpeta de su bóveda.

## Enviar un cambio

1. Si es una función nueva o cambia cómo se comporta el plugin, abre antes una incidencia. El proyecto escribe primero una especificación en [`specs/`](specs/README.md) y después el código. Los arreglos pequeños no la necesitan.
2. Crea una rama y haz el cambio.
3. Comprueba que pasan `npm run lint` y `npm run build`. Los avisos (*warnings*) sobre funciones obsoletas son conocidos: sus reemplazos exigen una versión más reciente de Obsidian.
4. Abre un *pull request* que explique qué cambia y en qué dispositivo lo probaste.

Reglas que conviene conocer:

- Todo debe funcionar en Obsidian para móvil, así que no se usan APIs de Node ni de Electron.
- El plugin no se conecta a internet ni recoge datos.
- Un PDF del usuario solo se modifica cuando guarda.
- La interfaz, los comentarios y los mensajes de commit van en español, con el formato `feat:`, `fix:`, `docs:`…

El resto está en la [constitución del proyecto](specs/constitucion.md). Al contribuir, aceptas que tu código se publique con la [licencia MIT](LICENSE).

## Publicar una versión (mantenedores)

```bash
npm version patch            # o minor / major
git push --follow-tags
```

GitHub compila el plugin y crea un borrador en *Releases* con los tres archivos. Revísalo y publícalo. Para la primera versión, que ya figura en `manifest.json`, basta con crear la etiqueta: `git tag -a 1.0.0 -m "1.0.0"` y `git push origin 1.0.0`.
