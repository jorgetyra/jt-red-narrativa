/**
 * Punto de entrada de JT - Red Narrativa: ajustes, plantillas, accesos en la barra de actores, avisos y refresco.
 */
import { MODULE_ID, log, t } from "./constants.mjs";
import { Baraja } from "./apps/baraja.mjs";
import { Cartas } from "./apps/cartas.mjs";
import { Corcho } from "./apps/corcho.mjs";
import { Sesion } from "./apps/sesion.mjs";
import { conexion, esProtagonista, estaEnRed, meterEnRed, pendientes, registrarAjustes } from "./datos.mjs";

/** Repinta las ventanas abiertas y el contador de la barra lateral. */
const refrescar = foundry.utils.debounce(() => {
  for (const id of ["jtrn-cartas", "jtrn-corcho", "jtrn-sesion"])
    foundry.applications.instances.get(id)?.render();
  for (const barra of document.querySelectorAll(".jtrn-accesos")) contador(barra);
}, 50);

function contador(barra) {
  const cuantas = pendientes().length;
  const globo = barra.querySelector(".jtrn-globo");
  globo.textContent = cuantas;
  globo.hidden = !cuantas;
}

/** Avisa a quien le toque contestar una carta nueva y a quien espera una respuesta. */
function avisar(cambios) {
  const { conexiones = {}, respuestas = {} } = cambios;
  for (const [id, datos] of Object.entries(conexiones)) {
    const c = conexion(id);
    if (!c) continue;
    if (datos?.cierre?.fecha > 0 && !game.user.isGM)
      ui.notifications.info(t("Avisos.Cerrada", { nombre: c.a.nombre, carta: c.tipoCarta.nombre }));
    if (datos?.rev && c.meToca && c.estado === "pendiente")
      ui.notifications.info(t("Avisos.TePropone", { nombre: c.de.nombre, carta: c.tipoCarta.nombre }));
  }
  for (const id of Object.keys(respuestas)) {
    const c = conexion(id);
    if (c && c.puedeEditar && !game.user.isGM && c.estado !== "pendiente")
      ui.notifications.info(
        t(`Avisos.Respuesta.${c.estado}`, { nombre: c.a.nombre, carta: c.tipoCarta.nombre })
      );
  }
}

Hooks.once("init", () => {
  log("Inicializando");
  registrarAjustes(refrescar);
  game.settings.registerMenu(MODULE_ID, "baraja", {
    name: "JTRN.Baraja.Titulo",
    label: "JTRN.Baraja.Abrir",
    hint: "JTRN.Baraja.Pista",
    icon: "fa-solid fa-cards-blank",
    type: Baraja,
    restricted: true,
  });
  game.modules.get(MODULE_ID).api = {
    abrirCartas: (actorId) => Cartas.abrir(actorId),
    abrirCorcho: () => Corcho.abrir(),
    abrirSesion: () => Sesion.abrir(),
  };
  const plantilla = (nombre) => `modules/${MODULE_ID}/templates/${nombre}.hbs`;
  foundry.applications.handlebars.loadTemplates({
    "jtrn-carta": plantilla("carta"),
    "jtrn-ficha": plantilla("ficha"),
  });
});

Hooks.once("ready", () => {
  const cuantas = pendientes().length;
  if (cuantas) ui.notifications.info(t("Avisos.Pendientes", { cuantas }));
  refrescar();
  log(`Listo (v${game.modules.get(MODULE_ID)?.version})`);
});

Hooks.on("updateActor", (_actor, cambios, _opciones, usuario) => {
  const nuestros = cambios.flags?.[MODULE_ID];
  if (!nuestros && !("name" in cambios || "img" in cambios || "ownership" in cambios)) return;
  if (nuestros && usuario !== game.user.id) avisar(nuestros);
  refrescar();
});
Hooks.on("deleteActor", refrescar);
Hooks.on("createActor", refrescar);
Hooks.on("updateUser", (_usuario, cambios) => {
  if ("character" in cambios || "role" in cambios) refrescar();
});

/* ---------------------------------------- Barra de actores ---------------------------------------- */

Hooks.on("renderActorDirectory", (_app, html) => {
  const cabecera = html.querySelector(".directory-header");
  if (!cabecera || cabecera.querySelector(".jtrn-accesos")) return;
  const barra = document.createElement("div");
  barra.className = "jtrn-accesos action-buttons flexrow";
  const boton = (icono, texto, abrir) => {
    const b = document.createElement("button");
    b.type = "button";
    const i = document.createElement("i");
    i.className = icono;
    const nombre = document.createElement("span");
    nombre.textContent = texto;
    b.append(i, nombre);
    b.addEventListener("click", () => abrir());
    barra.append(b);
    return b;
  };
  const cartas = boton("fa-solid fa-cards", t("Accesos.Cartas"), () => Cartas.abrir());
  const globo = document.createElement("span");
  globo.className = "jtrn-globo";
  cartas.append(globo);
  boton("fa-solid fa-thumbtack", t("Accesos.Corcho"), () => Corcho.abrir());
  cabecera.append(barra);
  // Antes de «ready» los ajustes y los actores ya están; el contador se repasa entonces de todas formas
  contador(barra);
});

Hooks.on("getActorContextOptions", (_app, opciones) => {
  const actorDe = (li) => game.actors.get(li.dataset.entryId);
  opciones.push(
    {
      name: "JTRN.Accesos.Meter",
      icon: '<i class="fa-solid fa-thumbtack"></i>',
      condition: (li) => game.user.isGM && !!actorDe(li) && !estaEnRed(actorDe(li)),
      callback: (li) => meterEnRed(actorDe(li)),
    },
    {
      name: "JTRN.Accesos.Sacar",
      icon: '<i class="fa-solid fa-link-slash"></i>',
      condition: (li) =>
        game.user.isGM && !!actorDe(li) && estaEnRed(actorDe(li)) && !esProtagonista(actorDe(li)),
      callback: (li) => meterEnRed(actorDe(li), false),
    },
    {
      name: "JTRN.Accesos.VerCartas",
      icon: '<i class="fa-solid fa-cards"></i>',
      condition: (li) => !!actorDe(li) && actorDe(li).isOwner && estaEnRed(actorDe(li)),
      callback: (li) => Cartas.abrir(li.dataset.entryId),
    }
  );
});
