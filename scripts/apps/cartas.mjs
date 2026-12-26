/** Ventana de cartas de un personaje: las que juega, las que le dedican y lo que le han revelado. */
import { MODULE_ID, t } from "../constants.mjs";
import { conexiones, misActores, tipos } from "../datos.mjs";
import { ACCIONES } from "./acciones.mjs";
import { Editor } from "./editor.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class Cartas extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "jtrn-cartas",
    classes: ["jtrn", "jtrn-cartas", "themed", "theme-dark"],
    window: { title: "JTRN.Cartas.Titulo", icon: "fa-solid fa-cards", resizable: true },
    position: { width: 820, height: 760 },
    actions: { ...ACCIONES, nueva: Cartas.#nueva },
  };

  static PARTS = {
    cuerpo: { template: `modules/${MODULE_ID}/templates/cartas.hbs`, scrollable: [""] },
  };

  /** Actor que se está viendo; sin elegir, el personaje del usuario. */
  actorId = null;

  /** Abre la ventana (es única) con las cartas de un actor. */
  static abrir(actorId) {
    const app = foundry.applications.instances.get("jtrn-cartas") ?? new Cartas();
    if (actorId) app.actorId = actorId;
    return app.render({ force: true });
  }

  async _prepareContext(options) {
    const contexto = await super._prepareContext(options);
    const actores = misActores();
    const actor = actores.find((a) => a.id === this.actorId) ?? actores[0];
    const visibles = conexiones();
    const reveladas = visibles.filter(
      (c) => c.meLaRevelaron && c.origen !== actor?.id && c.destino.id !== actor?.id
    );
    if (!actor) return { ...contexto, reveladas, esDJ: game.user.isGM };

    this.actorId = actor.id;
    const suyas = visibles.filter((c) => c.origen === actor.id && !c.cerrada);
    const huecos = tipos().filter((x) => x.activo && !suyas.some((c) => c.tipo === x.id));
    const esDJ = game.user.isGM;
    return {
      ...contexto,
      esDJ,
      actor: { id: actor.id, nombre: actor.name, img: actor.img },
      actores: actores.map((a) => ({ id: a.id, nombre: a.name, elegido: a === actor })),
      variosActores: actores.length > 1,
      suyas,
      huecos,
      puedeOtra: !huecos.length && (esDJ || !game.settings.get(MODULE_ID, "sinRepetir")),
      recibidas: visibles.filter((c) => c.destino.id === actor.id && !c.consigo && !c.cerrada),
      cerradas: visibles.filter((c) => c.cerrada && (c.origen === actor.id || c.destino.id === actor.id)),
      reveladas: esDJ ? [] : reveladas,
      explicacion: t("Cartas.Explicacion", { nombre: actor.name }),
    };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    this.element.querySelector("[name=actor]")?.addEventListener("change", (evento) => {
      this.actorId = evento.target.value;
      this.render();
    });
  }

  static #nueva(_evento, target) {
    new Editor({ origen: this.actorId, tipo: target.dataset.tipo }).render({ force: true });
  }
}
