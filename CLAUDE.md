# JT - Red Narrativa: guía para Claude

Módulo de **Foundry VTT v13**, sin sistema de juego concreto. Autor: Jorge Villalonga.
ID `jt-red-narrativa`, prefijo i18n `JTRN`, clase CSS `.jtrn`. Creado desde `foundry-module-boilerplate`.

## Reglas de trabajo (OBLIGATORIAS)

0. **Plataforma antes que nada.** Al empezar a trabajar en el módulo (cada sesión, antes de cualquier tarea),
   ejecuta `npm run -s plataforma`: compara la versión de Foundry y el sistema que declara `module.json` con lo
   instalado. Si falta algo o no coincide, **para y pregunta** qué versión de Foundry y qué sistema usar (lista lo
   instalado con `npm run -s plataforma -- --instalado`) antes de escribir código o contenido:
   - **Versión de Foundry**: la base es v13 (los MDs están escritos para ella). Si se elige otra, adapta en ese
     momento los MDs a esa versión leyendo el código real de `.foundry-src/`: crea `docs/foundry-v<N>.md`
     (verificado contra el código), actualiza las referencias a v13 de este fichero, del agente
     `revisor-js-foundry` y de las skills (`grep -rn "v13" CLAUDE.md docs .claude`), y fija
     `module.json → compatibility`.
   - **Sistema**: si cambia o se actualiza, revisa `docs/sistema.md` (si no hay sistema, créalo con la
     plantilla del boilerplate) contra `.<sistema>-src/` y actualiza `relationships.systems[].compatibility.verified`.
   Registra la decisión en `docs/decisiones.md`.
1. **Pregunta antes de cualquier decisión comprometida.** Usa la herramienta de preguntas con opciones y una
   recomendación. Son comprometidas, entre otras:
   - estructura de compendios, IDs, nombres de ficheros o claves que luego sean difíciles de cambiar;
   - dependencias nuevas (npm, pip, módulos de Foundry), cambios en `module.json` (relaciones, packs, versión);
   - borrar o sobrescribir datos fuera del proyecto (mundos, `Data/modules`, compendios ya publicados);
   - escribir en Notion, git push, publicación o releases, y cualquier cosa sobre derechos de autor o
     distribución.
   Lo trivial y reversible (nombres de variables, refactor local, formato) no requiere preguntar.
2. **Registra las decisiones** confirmadas en `docs/decisiones.md` (fecha, decisión, motivo).
3. **Documentación viva** (skill `registrar-preferencia`): cada vez que el usuario corrija cómo trabajas, exprese
   una preferencia o confirme un criterio nuevo, **actualiza en ese momento** el fichero de guía donde se va a
   leer (este `CLAUDE.md`, `docs/*.md` o la `SKILL.md` de la tarea) y dilo en una línea. Si sirve para otros
   módulos, apúntalo también en `docs/para-el-boilerplate.md`.
4. Escribe en **español** el código comentado, la documentación, los mensajes de commit y la interfaz. Los
   identificadores del código pueden ir en español o en inglés; mantén el estilo del fichero.
5. **Nada se da por terminado sin pruebas frescas** (skill `verificar-antes-de-terminar`): ejecuta
   `npm run verify` y di el resultado real. Lo que solo se pueda comprobar dentro de Foundry, indícalo como
   «pendiente de probar en Foundry» con los pasos concretos.
6. **Ante un fallo, primero la causa** (skill `depuracion-sistematica`): nada de arreglos a ciegas.
7. **Reglas de juego**: consulta las referencias (`referencia/<nombre>/reglas/00-indice.md`, skill
   `procesar-manual`) y cita la página. No inventes reglas de memoria.

## Mapa del proyecto

| Ruta | Qué es |
| --- | --- |
| `module.json` | Manifiesto |
| `scripts/*.mjs` | Código del módulo (ES modules, sin bundler). Entrada: `scripts/main.mjs` |
| `scripts/red.mjs` | Lógica pura (visibilidad, repeticiones, huecos, trazado de hilos); probada en `tests/` |
| `scripts/datos.mjs` | Lectura y escritura en flags y ajustes |
| `scripts/apps/` | Ventanas: `cartas`, `editor`, `corcho`, `baraja`, y `acciones` (comunes a cartas y corcho) |
| `scripts/constants.mjs` | `MODULE_ID`, `I18N`, `t()` para localizar y `log()` |
| `lang/es.json` | Textos de la interfaz. **El módulo es solo en español**: `module.json` usa este fichero también para el idioma inglés. No hay `en.json` |
| `templates/*.hbs` | Plantillas Handlebars de ApplicationV2 |
| `styles/modulo.css` | Estilos con el prefijo `.jtrn` (guía en `docs/estilo.md`) |
| `src/packs/<pack>/` | **Fuente** de los compendios en YAML. Compendios `Adventure`: un fichero por documento (`_aventura.yml` y las subcarpetas `carpetas/`, `actores/`, `objetos/`, `diarios/`, `escenas/`, `tablas/`, `macros/`), con `folder:` apuntando a la carpeta raíz de su tipo (`carpetas/raiz-*.yml`) y `flags.jt-red-narrativa.clave` |
| `packs/` | Compendios compilados (LevelDB). Se generan; están en `.gitignore` |
| `assets/` | Imágenes, tokens y audio propios del módulo (`assets/escenas/`: fondos de escena) |
| `referencia/<nombre>/` | Enlaces a `../_referencia/<nombre>` (manuales divididos en apartados con páginas; **fuera de git**). Se declaran en `package.json` → `referencias` |
| `tools/` | Scripts: enlaces, compilación de packs, validación, IDs, texto de PDF (`requirements.txt` para Python) |
| `docs/` | Contexto del proyecto (ver abajo) |
| `.foundry-src/` | Enlace al código de Foundry instalado (consulta de la API real; solo lectura) |

### Documentación de contexto: léela cuando toque

- `docs/foundry-v13.md`: API de v13, patrones y errores típicos. **Léela antes de escribir código de Foundry.**
- `docs/decisiones.md`: decisiones tomadas y pendientes.
- `docs/estilo.md`: paleta, tipografía y clases de los componentes. **Léela antes de escribir HTML o CSS.**
- `docs/futuras-integraciones.md`: ideas aplazadas. Pregunta antes de empezar cualquiera.
- `docs/para-el-boilerplate.md`: mejoras de este proyecto que pueden subir al boilerplate.
- `docs/babele.md`: traducir compendios con Babele (registro, formato de los ficheros, claves por `_id`, qué cambia
  al traducir). **Léela antes de añadir traducciones a `lang/babele/`.**

## Comandos

```bash
npm run -s plataforma   # Foundry y sistema de module.json frente a lo instalado (regla 0; -- --instalado lista)
npm run verify          # lint + prettier --check + JSON/i18n/manifiesto + Babele + pruebas (siempre antes de terminar)
npm run check:babele    # traducciones de Babele (lang/babele): una por documento, con los mismos @UUID y [[…]]
npm run check:json      # JSON válido, idiomas, claves i18n usadas que existen, @UUID de lang válidos, rutas del manifiesto
npm run packs:build     # compila src/packs/** en packs/ (CIERRA el mundo de Foundry antes: LevelDB queda bloqueado)
npm run packs:extract   # packs/ -> src/packs/** (tras editar contenido dentro de Foundry)
npm run -s id -- 5      # genera 5 _id nuevos de Foundry (16 caracteres); nunca los inventes a mano
npm run link | unlink   # enlaces de desarrollo (módulo en Data/modules, .foundry-src, referencias)
python tools/extraer_texto_pdf.py <pdf> <txt>   # texto de un PDF con marcas de página
```

Node está en `C:\Program Files\nodejs`. Si `node` no aparece en el PATH de Bash, usa
`export PATH="/c/Program Files/nodejs:$PATH"`. Python: `pip install -r tools/requirements.txt`.

## Entorno de Foundry

- Datos de usuario: `C:\Users\tyrae\AppData\Local\FoundryVTT` (`Data/modules`, `Data/systems`, `Data/worlds`).
  `C:\Users\tyrae\AppData\Roaming\Foundry Virtual Tabletop` es solo la caché de Electron.
- Aplicación: `C:\Program Files\Foundry Virtual Tabletop` (puerto 30000).
- El módulo está enlazado (junction) en `Data/modules/jt-red-narrativa`, así que los cambios en `scripts/`, `lang/`,
  `styles/` y `templates/` se ven al recargar el navegador (F5). Para los cambios en `module.json` hay que
  volver al menú de configuración y entrar de nuevo en el mundo.
- Mundo de pruebas: `cyberpunktest`. **No crees ni modifiques mundos sin preguntar.**

## Estilo de código

- ES modules `.mjs`, sin bundler ni TypeScript. JSDoc para las funciones públicas.
- **API de v13 con espacio de nombres** (`foundry.applications.api.ApplicationV2`, `DialogV2`,
  `foundry.applications.handlebars.renderTemplate`, `foundry.applications.ux.TextEditor.implementation`…). Nada
  de ApplicationV1, `Dialog`, `FormApplication` ni jQuery. Detalles en `docs/foundry-v13.md`.
- Todo texto visible pasa por `lang/*.json` mediante `t()`/`game.i18n`. El contenido de juego (diarios, fichas,
  tablas) va en los compendios, no en `lang`.
- Identificadores con espacio de nombres: ajustes `game.settings.register(MODULE_ID, …)`, flags
  `doc.setFlag(MODULE_ID, …)`, consultas `"jt-red-narrativa.nombre"`, CSS `.jtrn`.
- KISS/YAGNI: lo más simple que funcione. No crees abstracciones sin un segundo uso real. Early returns y menos
  de 4 niveles de anidación. Ficheros pequeños y por funcionalidad (el umbral orientativo son 400 líneas).
- Errores: nunca un `catch {}` vacío. Muestra al usuario `ui.notifications` con un mensaje claro y registra el
  detalle con `console.error`. Valida los datos que lleguen de flags, sockets o del usuario.
- Async: nada de `forEach(async …)`; usa `for…of` o `Promise.all`. Con `await` o `.catch()` en los hooks. Ten
  en cuenta que `Hooks.on` no espera a las promesas.
- HTML: no metas en `innerHTML` texto de usuarios sin escapar (`foundry.utils.escapeHTML`); el contenido
  enriquecido pasa por `TextEditor.implementation.enrichHTML`.
- Solo el GM modifica documentos compartidos. Si un jugador debe provocar un cambio, se hace con
  `User#query` hacia el GM activo (ver `docs/foundry-v13.md`).
- Integraciones con otros módulos sin API pública: todo acceso a sus datos internos va aislado en
  `scripts/integraciones/<modulo>.mjs`.

## Resumen de las decisiones clave (detalle en `docs/decisiones.md`)

- Conexiones en las flags del actor de **origen** (`conexiones.<id>`); respuestas en las del **destino**
  (`respuestas.<id>`), para que cada jugador escriba solo en su actor y no haga falta el DJ. `rev` invalida la
  respuesta si la carta cambia.
- Lo oculto se filtra solo en la interfaz (`esVisible` en `scripts/red.mjs`). Todo lo que se pinte sale de
  `conexiones()` en `scripts/datos.mjs`, que ya viene filtrado: no leas las flags por otro camino.

## Derechos de autor

El repositorio es **público**: no subas nada con copyright ajeno ni datos personales. No generes releases ni manifiestos
de descarga sin preguntar. Las cartas son de LynxD&D (Creative Commons): conserva la atribución del README.

- Las referencias de `referencia/` son manuales con copyright: están fuera de git (enlaces a `../_referencia`).
  No copies su contenido dentro del proyecto.
