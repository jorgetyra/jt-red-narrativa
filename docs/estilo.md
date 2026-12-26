# Guía de estilo de JT - Red Narrativa

Propuesta inicial, pendiente de que Jorge Villalonga la confirme en Foundry. Dos ambientes: **cartas de tarot**
(ventanas oscuras con cartas blancas) y **corcho** (tablero con fotos y chinchetas).

## Paleta

| Variable | Hex | Uso |
| --- | --- | --- |
| `--jtrn-acento` | `#c9a45c` | Títulos, bordes destacados, elección |
| `--jtrn-texto` | `#efe8da` | Texto sobre fondo oscuro |
| `--jtrn-noche` | `#211d2b` | Fondo de las ventanas |
| `--jtrn-noche-clara` | `#312b3f` | Fondo de los retratos (los iconos por defecto de Foundry son blancos) |
| `--jtrn-papel` / `--jtrn-tinta` | `#f6f0e2` / `#221c18` | Fichas de conexión y fotos |
| `--jtrn-corcho` | `#c49a68` | Tablero |
| `--jtrn-hilo` | según la carta | Color del tipo de conexión (`TIPOS_BASE` en `scripts/red.mjs`) |

Las ventanas usan siempre el tema oscuro de Foundry (`themed theme-dark`), sea cual sea el del usuario.

## Tipografía

- Títulos: Modesto Condensed (la trae Foundry).
- Cuerpo: la de Foundry (Signika).

## Componentes

| Clase | Para qué |
| --- | --- |
| `.jtrn-cuerpo` | Contenido de cada ventana y quien se desplaza; `.jtrn-pie` (guardar) queda siempre visible |
| `.jtrn-baraja-corta` | Cartas del formulario: la elegida, en grande; las demás, en miniatura |
| `.jtrn-carta` | Imagen de la carta; en las propias, el nombre va sobre la banda gris |
| `.jtrn-ficha` | Una conexión escrita, con sus acciones (`templates/ficha.hbs`) |
| `.jtrn-nodo`, `.jtrn-chapa`, `.jtrn-hilo` | Foto, botón del hilo e hilo SVG del corcho |

Hilo continuo: en firme. Discontinuo: pendiente o por hablar. De puntos: rechazada.

## Referencias

- Cartas de LynxD&D (`assets/cartas/`), recortadas de «A4 Formato Tarot 01/02.png».

## Historial

- **2026-12-26** · Plantilla inicial del boilerplate.
- **2026-12-26** · Textura del corcho: grano irregular, nunca una cuadrícula de puntos (cansa la vista). Las vetas se ven de cerca y se
  desvanecen al alejar el zoom.
