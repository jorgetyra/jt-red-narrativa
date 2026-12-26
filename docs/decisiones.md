# Registro de decisiones

Formato: fecha · decisión · motivo. Las decisiones pendientes se preguntan a Jorge Villalonga antes de implementarlas.

## Tomadas

### Proyecto
- **2026-12-26** · ID `jt-red-narrativa`, título «JT - Red Narrativa», autor Jorge Villalonga. Prefijo i18n `JTRN` y
  clase CSS `.jtrn`.
- **2026-12-26** · Proyecto creado desde `foundry-module-boilerplate`: Node LTS, junction en `Data/modules`, packs en
  YAML con `@foundryvtt/foundryvtt-cli`, ESLint y Prettier. Git solo local (rama `main`).
- **2026-12-26** · **Módulo solo en español**: `module.json` declara `es` y `en` apuntando a `lang/es.json`, porque el
  Foundry de Jorge Villalonga está en inglés y así se ven los textos en español.
- **2026-12-26** · **Repositorio público** en GitHub (`jorgetyra/jt-red-narrativa`), decidido por Jorge Villalonga. Antes
  era de uso privado. Las publicaciones (releases) se siguen preguntando. Commits con el correo anónimo de GitHub.
- **2026-12-26** · Código con licencia **MIT**; las cartas y las skills de terceros conservan la suya.

### Contenido y Foundry
- **2026-12-26** · Aplica la técnica del vídeo «Mi SECRETO para OBSESIONAR a mis JUGADORES» (LynxD&D,
  https://www.youtube.com/watch?v=czm_TXpssyU): cada personaje tiene una **deuda**, un **rencor** y un **secreto**,
  sin repetir ni carta ni personaje. Los PNJ rellenan los huecos.
- **2026-12-26** · **Cualquier sistema**: solo se usan nombre, retrato y permisos de los actores.
- **2026-12-26** · Una carta con el personaje de otro jugador la **acepta ese jugador**; con un PNJ o un nombre libre,
  el DJ. El DJ lo ve todo y puede contestar por cualquiera.
- **2026-12-26** · En el corcho, cada jugador ve **sus conexiones y las reveladas**.
- **2026-12-26** · Los datos van en **flags de los actores**, ocultos solo en la interfaz: Foundry envía todos los
  documentos y ajustes a todos los clientes, así que desde la consola se pueden leer (igual que los diarios
  ocultos). A cambio, los jugadores no necesitan que el DJ esté conectado. Descartado: cifrarlos.
- **2026-12-26** · **Cerrar cartas**: solo el DJ, y solo las aceptadas; quien ve la carta lee cómo acabó. Una cerrada
  no cuenta para no repetir carta ni personaje. Reabrirla conserva el texto.
- **2026-12-26** · **Preparar sesión**: fechas reales en que salió cada conexión (`salidas`), marcadas a mano por el DJ;
  revelar o cerrar una carta también la marca.
- **2026-12-26** · Descartado un botón en la ficha del personaje: el módulo sigue siendo agnóstico del sistema.
- **2026-12-26** · **Corcho sin bordes, con zoom y desplazamiento**, para que crezca como un mapa de relaciones. Las
  posiciones son fracciones de una hoja fija (`HOJA`), no de la ventana; al abrirlo se encuadra todo.
- **2026-12-26** · Mundo de pruebas: `cyberpunktest`.

## Pendientes (preguntar cuando toquen)

- Licencia exacta de las cartas: en el vídeo dicen «Creative Commons» sin la variante. Mirarla en Patreon
  (https://www.patreon.com/LynxDnD/posts/ayuda-de-juego-179184018) antes de compartir el módulo.
