# JT - Red Narrativa

Red narrativa de deudas, rencores y secretos entre personajes jugadores y PNJ, con cartas para los jugadores y un corcho para el DJ.

Módulo de Foundry VTT v13. Autor: Jorge Villalonga.

## Instalación

Descarga el código (*Code → Download ZIP*), descomprímelo en `Data/modules/jt-red-narrativa`, de forma que
`module.json` quede justo dentro de esa carpeta, reinicia Foundry y activa el módulo en tu mundo.

## Cómo se usa

1. **DJ, preparar**: asigna a cada jugador su personaje (*Configurar jugador*). Mete en la red los PNJ que se puedan
   elegir: botón derecho en la pestaña de actores → *Meter en la red narrativa*, o arrástralos al corcho.
2. **Jugadores**: en la pestaña de actores, **Mis cartas**. Cada uno juega su deuda, su rencor y su secreto con alguien
   distinto: otro personaje, un PNJ, él mismo o un nombre libre (una diosa, un gremio, una espada…).
3. **Responder**: quien recibe una carta la acepta, la rechaza o pide hablarla. Por los PNJ contesta el DJ. Si la carta
   cambia después, hay que volver a responderla.
4. **Corcho**: retratos e hilos de colores. El DJ ve la red entera y las cartas sin jugar; cada jugador, lo suyo y lo
   revelado. Cada usuario coloca las fotos a su gusto. La rueda acerca y aleja, arrastrando el fondo te
   desplazas y el corcho no tiene bordes: puede crecer con la campaña.
5. **Revelar**: desde un hilo, el DJ se lo enseña a un jugador o a toda la mesa, también en el chat.

6. **Durante la campaña** (DJ): marca *Ha salido* cuando una conexión aparezca en la partida y **ciérrala** cuando acabe
   su historia, contando cómo. El hilo queda tenue en el corcho y el personaje puede jugar otra carta como esa. Se
   puede reabrir. **Preparar sesión**, en el corcho, ordena las conexiones abiertas por quién lleva más sin salir.

El DJ puede crear cartas **ocultas** (nadie las ve hasta revelarlas) y añadir notas privadas. En *Cartas en juego*
elige otras cartas (vergüenza, envidia, amor, admiración) o crea las suyas sobre la carta en blanco.

> Los secretos se ocultan en la interfaz, no en los datos: un jugador que sepa usar la consola del navegador podría
> leerlos, como pasa con los diarios ocultos de Foundry.

Para macros: `game.modules.get("jt-red-narrativa").api.abrirCartas()`, `.abrirCorcho()` y
`.abrirSesion()` (DJ).

## Créditos

La técnica de la red narrativa y las cartas ilustradas (`assets/cartas/`) son de
[LynxD&D](https://www.youtube.com/@lynxdnd): vídeo
[«Mi SECRETO para OBSESIONAR a mis JUGADORES»](https://www.youtube.com/watch?v=czm_TXpssyU) y
[ayuda de juego gratuita en Patreon](https://www.patreon.com/LynxDnD/posts/ayuda-de-juego-179184018). Su autor las
publica bajo Creative Commons, según explica en el vídeo. Aquí están recortadas de las hojas originales y convertidas a
WebP; la carta en blanco también sale de ellas. Este módulo no es oficial ni está avalado por LynxD&D.

## Licencia

El código es [MIT](LICENSE). Quedan fuera las cartas de `assets/cartas/`, que son de LynxD&D (ver *Créditos*), y las
skills de `.claude/skills/` adaptadas de terceros, que conservan la licencia indicada en cada una.

## Desarrollo

Requisitos: Node.js LTS y Foundry VTT v13 (comprueba lo instalado con `npm run -s plataforma`).

```bash
npm install
npm run link        # enlaza el proyecto en Data/modules y las referencias de consulta
npm run verify      # lint + formato + validación
npm run packs:build # compila los compendios (con el mundo de Foundry cerrado)
```

Más información en [CLAUDE.md](CLAUDE.md) y en [docs/](docs/). Creado desde `foundry-module-boilerplate`.
