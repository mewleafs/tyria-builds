# TyriaBuilds

**Editor de builds de Guild Wars 2 en español, y también en inglés (fansite no oficial).**

Elige profesión, especializaciones, habilidades, armas y equipo, mira tus atributos al momento y comparte la build con un enlace. Gratis y sin cuenta.

> Estado: en preparación. El plan está en [BACKLOG.md](BACKLOG.md).

## Cómo funciona

- Es un sitio estático en GitHub Pages: no hay servidor ni base de datos.
- Cada build va guardada dentro de su propio enlace.
- Los datos, en los dos idiomas, salen de la API oficial de Guild Wars 2 y se guardan con el sitio.

## Actualizar los datos

Con [Node.js](https://nodejs.org) 24 o posterior, después de un parche del juego:

```
npm run data
```

Tarda cerca de dos minutos y muestra qué cambió. Si la descarga llega incompleta, no guarda nada. Después, haz commit de `public/data` y push a `main`. El sitio se actualiza al pasar `main` a la rama `publish`.

Para correr las pruebas: `npm test`.

## Aviso

TyriaBuilds es un fansite no oficial, sin afiliación con ArenaNet ni NCSOFT, que tampoco lo respaldan.

© ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2, Heart of Thorns, Path of Fire, End of Dragons, Secrets of the Obscure, Janthir Wilds, Visions of Eternity, and all associated logos, designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. All other trademarks are the property of their respective owners.
