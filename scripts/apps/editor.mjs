/** Formulario para jugar una carta: con quién es la conexión y qué pasó. */
import { MODULE_ID, t } from "../constants.mjs";
import { guardar, incumple, jugadoresDe, participantes, tipos } from "../datos.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const LIBRE = "libre";

export class Editor extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "jtrn-editor-{id}",
    classes: ["jtrn", "jtrn-editor", "themed", "theme-dark"],
    tag: "form",
    window: { icon: "fa-solid fa-feather", resizable: true },
    position: { width: 900, height: 720 },
    form: { handler: Editor.#alEnviar, closeOnSubmit: false },
  };

  static PARTS = {
    cuerpo: { template: `modules/${MODULE_ID}/templates/editor.hbs`, scrollable: ["", ".jtrn-destinos"] },
  };

  /** @param {{conexion?: object, origen?: string, tipo?: string}} options  La carta que se cambia, o de quién es la nueva. */
  constructor({ conexion, origen, tipo, ...options }) {
    super(options);
    this.conexion = conexion;
    this.origen = conexion?.origen ?? origen;
    this.tipo = conexion?.tipo ?? tipo;
  }

  get title() {
    return t("Editor.Titulo", { nombre: game.actors.get(this.origen)?.name ?? "" });
  }

  async _prepareContext(options) {
    const c = this.conexion;
    const elegido = c ? c.destino.id || LIBRE : "";
    const actores = participantes();
    // Un destino que ya no está en la red se sigue ofreciendo al cambiar la carta
    const actual = game.actors.get(c?.destino.id);
    if (actual && !actores.includes(actual)) actores.push(actual);
    const cartas = tipos().filter((x) => x.activo || x.id === this.tipo);
    const marcado = this.tipo ?? cartas[0]?.id;
    return {
      ...(await super._prepareContext(options)),
      c,
      esDJ: game.user.isGM,
      tipos: cartas.map((x) => ({ ...x, marcado: x.id === marcado })),
      pista: cartas.find((x) => x.id === marcado)?.pista,
      destinos: actores
        .map((a) => ({
          id: a.id,
          nombre: a.name,
          img: a.img,
          detalle:
            a.id === this.origen
              ? t("Editor.Consigo")
              : jugadoresDe(a)
                  .map((u) => u.name)
                  .join(", ") || t("PNJ"),
          marcado: a.id === elegido,
        }))
        // Consigo mismo, al final
        .sort((a, b) => (a.id === this.origen) - (b.id === this.origen)),
      libre: { marcado: elegido === LIBRE, nombre: elegido === LIBRE ? c.destino.nombre : "" },
    };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    const { elements } = this.element;
    for (const radio of this.element.querySelectorAll("[name=tipo]"))
      radio.addEventListener("change", () => {
        elements.texto.placeholder = context.tipos.find((x) => x.id === radio.value).pista;
      });
    // Pulsar en el campo del nombre libre o escribir en él ya lo elige; pasar con el tabulador, no
    for (const suceso of ["click", "input"])
      elements.nombreLibre.addEventListener(suceso, () => {
        this.element.querySelector(`[name=destino][value=${LIBRE}]`).checked = true;
      });
  }

  static async #alEnviar(_evento, _form, formData) {
    const { tipo, destino, nombreLibre, texto, nota, oculta } = formData.object;
    const actor = game.actors.get(destino);
    const nombre = actor?.name ?? (destino === LIBRE ? (nombreLibre ?? "").trim() : "");
    if (!tipo) return ui.notifications.warn(t("Avisos.FaltaCarta"));
    if (!nombre) return ui.notifications.warn(t("Avisos.FaltaDestino"));

    const datos = {
      id: this.conexion?.id,
      origen: this.origen,
      tipo,
      destino: { id: actor?.id ?? "", nombre },
      texto: (texto ?? "").trim(),
      nota: (nota ?? "").trim(),
      oculta: oculta === true,
    };
    const repetidas = incumple(datos).map((r) => t(`Avisos.Repite.${r}`));
    if (repetidas.length) {
      ui.notifications.warn(repetidas.join(" "));
      // El DJ puede saltarse la regla; los jugadores, solo si el ajuste lo permite
      if (!game.user.isGM && game.settings.get(MODULE_ID, "sinRepetir")) return;
    }
    try {
      await guardar(datos);
    } catch (err) {
      console.error(`${MODULE_ID} |`, err);
      return ui.notifications.error(t("Avisos.Error"));
    }
    await this.close();
  }
}
