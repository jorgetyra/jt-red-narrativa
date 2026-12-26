/** Acciones sobre una carta que comparten la ventana de cartas y el corcho (data-action + data-conexion). */
import { MODULE_ID, t } from "../constants.mjs";
import { borrar, cerrar, conexion, marcarSalida, reabrir, responder, revelar } from "../datos.mjs";
import { Editor } from "./editor.mjs";

const { DialogV2 } = foundry.applications.api;
const { renderTemplate } = foundry.applications.handlebars;

/** Ejecuta una acción que escribe en Foundry y, si falla, avisa y deja el detalle en la consola. */
export async function intentar(accion) {
  try {
    return await accion();
  } catch (err) {
    console.error(`${MODULE_ID} |`, err);
    ui.notifications.error(t("Avisos.Error"));
  }
}

const plantilla = (nombre, datos) => renderTemplate(`modules/${MODULE_ID}/templates/${nombre}.hbs`, datos);

const ventana = (titulo, icono) => ({
  classes: ["jtrn", "jtrn-dialogo", "themed", "theme-dark"],
  window: { title: titulo, icon: icono },
  position: { width: 440 },
  rejectClose: false,
});

/** Conexión de la tarjeta en la que se ha pulsado; undefined si la han borrado mientras tanto. */
function deTarjeta(target) {
  const c = conexion(target.closest("[data-conexion]")?.dataset.conexion);
  if (!c) ui.notifications.warn(t("Avisos.YaNoExiste"));
  return c;
}

async function contestar(c) {
  const boton = (action, icon) => ({
    action,
    icon,
    label: t(`Responder.${action}`),
    callback: (_evento, b) => ({ estado: action, comentario: b.form.elements.comentario.value.trim() }),
  });
  const respuesta = await DialogV2.wait({
    ...ventana(t("Responder.Titulo"), "fa-solid fa-reply"),
    content: await plantilla("responder", { c }),
    buttons: [
      { ...boton("aceptada", "fa-solid fa-check"), default: true },
      boton("hablar", "fa-solid fa-comments"),
      boton("rechazada", "fa-solid fa-xmark"),
    ],
  });
  if (!respuesta) return;
  // Mientras el diálogo estaba abierto han podido cambiar la carta: no se contesta a un texto que no se ha leído
  const actual = conexion(c.id);
  if (actual?.rev !== c.rev) return ui.notifications.warn(t("Avisos.HaCambiado"));
  await responder(actual, respuesta.estado, respuesta.comentario);
}

async function pedirRevelar(c) {
  const usuarios = game.users
    .filter((u) => !u.isGM)
    .map((u) => ({ id: u.id, nombre: u.name, marcado: c.revelada.a.includes(u.id) }));
  const eleccion = await DialogV2.wait({
    ...ventana(t("Revelar.Titulo"), "fa-solid fa-eye"),
    content: await plantilla("revelar", { c, usuarios }),
    buttons: [
      {
        action: "guardar",
        icon: "fa-solid fa-eye",
        label: t("Revelar.Guardar"),
        default: true,
        callback: (_evento, b) => {
          const datos = new foundry.applications.ux.FormDataExtended(b.form).object;
          return {
            todos: datos.todos === true,
            a: usuarios.filter((u) => datos[`usuario-${u.id}`]).map((u) => u.id),
            chat: datos.chat === true,
          };
        },
      },
      { action: "cancelar", icon: "fa-solid fa-xmark", label: t("Cancelar"), callback: () => null },
    ],
  });
  if (!eleccion || typeof eleccion !== "object") return;
  const { todos, a, chat } = eleccion;
  await revelar(c, { todos, a });
  if (!chat || (!todos && !a.length)) return;
  await ChatMessage.create({
    content: await plantilla("chat", { c }),
    speaker: { alias: t("Titulo") },
    whisper: todos ? [] : a,
  });
}

async function pedirCerrar(c) {
  const texto = await DialogV2.wait({
    ...ventana(t("Cerrar.Titulo"), "fa-solid fa-flag-checkered"),
    content: await plantilla("cerrar", { c }),
    buttons: [
      {
        action: "guardar",
        icon: "fa-solid fa-flag-checkered",
        label: t("Cerrar.Guardar"),
        default: true,
        callback: (_evento, b) => ({ cierre: b.form.elements.cierre.value.trim() }),
      },
      { action: "cancelar", icon: "fa-solid fa-xmark", label: t("Cancelar"), callback: () => null },
    ],
  });
  if (typeof texto?.cierre !== "string") return;
  // Mientras el diálogo estaba abierto han podido cambiarla o borrarla
  const actual = conexion(c.id);
  if (!actual?.puedeCerrar || actual.rev !== c.rev) return ui.notifications.warn(t("Avisos.HaCambiado"));
  await cerrar(actual, texto.cierre);
}

async function pedirBorrar(c) {
  const si = await DialogV2.confirm({
    ...ventana(t("Borrar.Titulo"), "fa-solid fa-trash"),
    content: `<p>${t("Borrar.Texto", {
      carta: foundry.utils.escapeHTML(c.tipoCarta.nombre),
      nombre: foundry.utils.escapeHTML(c.a.nombre),
    })}</p>`,
  });
  if (si) await borrar(c);
}

const conCarta = (accion) => (_evento, target) => {
  const c = deTarjeta(target);
  return c && intentar(() => accion(c));
};

export const ACCIONES = {
  editar: conCarta((c) => new Editor({ conexion: c }).render({ force: true })),
  responder: conCarta(contestar),
  revelar: conCarta(pedirRevelar),
  borrar: conCarta(pedirBorrar),
  cerrar: conCarta(pedirCerrar),
  reabrir: conCarta(reabrir),
  salida: conCarta(marcarSalida),
};
