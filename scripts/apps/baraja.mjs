/** Ajuste del DJ: qué cartas están en juego y cartas propias sobre la carta en blanco. */
import { MODULE_ID, t } from "../constants.mjs";
import { tipos } from "../datos.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class Baraja extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "jtrn-baraja",
    classes: ["jtrn", "jtrn-baraja", "themed", "theme-dark"],
    tag: "form",
    window: { title: "JTRN.Baraja.Titulo", icon: "fa-solid fa-cards-blank", resizable: true },
    position: { width: 760, height: "auto" },
    form: { handler: Baraja.#guardar, closeOnSubmit: false },
    actions: { anadir: Baraja.#anadir, quitar: Baraja.#quitar },
  };

  static PARTS = { cuerpo: { template: `modules/${MODULE_ID}/templates/baraja.hbs` } };

  /** Copia de trabajo: nada se guarda hasta pulsar «Guardar». */
  #cartas = null;

  async _prepareContext(options) {
    this.#cartas ??= tipos();
    return { ...(await super._prepareContext(options)), cartas: this.#cartas };
  }

  #leer() {
    const { elements } = this.element;
    for (const carta of this.#cartas) {
      carta.activo = elements[`activo-${carta.id}`].checked;
      if (!carta.propia) continue;
      carta.nombre = elements[`nombre-${carta.id}`].value.trim();
      carta.color = elements[`color-${carta.id}`].value;
    }
  }

  static #anadir() {
    this.#leer();
    this.#cartas.push({
      id: foundry.utils.randomID(),
      nombre: "",
      color: "#6b4e2e",
      img: `modules/${MODULE_ID}/assets/cartas/en-blanco.webp`,
      propia: true,
      activo: true,
    });
    return this.render();
  }

  static #quitar(_evento, target) {
    this.#leer();
    this.#cartas = this.#cartas.filter((c) => c.id !== target.dataset.carta);
    return this.render();
  }

  static async #guardar() {
    this.#leer();
    const activos = this.#cartas.filter((c) => c.activo).map((c) => c.id);
    if (!activos.length) return ui.notifications.warn(t("Avisos.SinCartas"));
    const propios = this.#cartas
      .filter((c) => c.propia)
      .map(({ id, nombre, color }) => ({ id, nombre, color }));
    if (propios.some((p) => !p.nombre)) return ui.notifications.warn(t("Avisos.SinNombre"));
    await game.settings.set(MODULE_ID, "tipos", { activos, propios });
    await this.close();
  }
}
