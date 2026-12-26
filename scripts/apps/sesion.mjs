/** Preparar la sesión (solo DJ): conexiones abiertas de cada protagonista, primero las que llevan más sin salir. */
import { MODULE_ID, t } from "../constants.mjs";
import { conexiones, esProtagonista, haceCuanto, participantes } from "../datos.mjs";
import { porProtagonista } from "../red.mjs";
import { ACCIONES } from "./acciones.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class Sesion extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "jtrn-sesion",
    classes: ["jtrn", "jtrn-sesion", "themed", "theme-dark"],
    window: { title: "JTRN.Sesion.Titulo", icon: "fa-solid fa-clapperboard", resizable: true },
    position: { width: 680, height: 760 },
    actions: ACCIONES,
  };

  static PARTS = {
    cuerpo: { template: `modules/${MODULE_ID}/templates/sesion.hbs`, scrollable: [""] },
  };

  static abrir() {
    if (!game.user.isGM) return ui.notifications.warn(t("Avisos.SoloDJ"));
    return (foundry.applications.instances.get("jtrn-sesion") ?? new Sesion()).render({ force: true });
  }

  async _prepareContext(options) {
    const protagonistas = participantes().filter(esProtagonista);
    return {
      ...(await super._prepareContext(options)),
      esDJ: game.user.isGM,
      grupos: porProtagonista(
        protagonistas.map((a) => a.id),
        conexiones()
      ).map(({ actor, cartas, ultima }) => ({
        nombre: game.actors.get(actor)?.name ?? t("Sesion.Resto"),
        img: game.actors.get(actor)?.img,
        ultima: haceCuanto(ultima),
        cartas,
      })),
    };
  }
}
