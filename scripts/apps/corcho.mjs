/** El corcho: retratos con chinchetas e hilos de colores. Cada usuario ve solo las conexiones que le tocan. */
import { MODULE_ID, t } from "../constants.mjs";
import {
  conexiones,
  esProtagonista,
  estaEnRed,
  meterEnRed,
  misActores,
  participantes,
  tipos,
} from "../datos.mjs";
import { claveActor, colocar, hilo, huecos, repartir } from "../red.mjs";
import { ACCIONES, intentar } from "./acciones.mjs";
import { Baraja } from "./baraja.mjs";
import { Cartas } from "./cartas.mjs";
import { Editor } from "./editor.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const SVG = "http://www.w3.org/2000/svg";

export class Corcho extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "jtrn-corcho",
    classes: ["jtrn", "jtrn-corcho", "themed", "theme-dark"],
    window: { title: "JTRN.Corcho.Titulo", icon: "fa-solid fa-thumbtack", resizable: true },
    position: { width: 1120, height: 720 },
    actions: {
      ...ACCIONES,
      filtrar: Corcho.#filtrar,
      elegirHilo: Corcho.#elegirHilo,
      cerrarDetalle: Corcho.#cerrarDetalle,
      verCartas: Corcho.#verCartas,
      sacar: Corcho.#sacar,
      rellenar: Corcho.#rellenar,
      recolocar: Corcho.#recolocar,
      baraja: Corcho.#baraja,
    },
  };

  static PARTS = {
    cuerpo: { template: `modules/${MODULE_ID}/templates/corcho.hbs`, scrollable: [".jtrn-panel"] },
  };

  /** Lo elegido en el panel: { hilo: id } o { nodo: clave }. */
  #eleccion = {};
  #apagados = new Set();
  #hilos = [];
  #puntos = new Map();
  /** Lo ya pintado de cada hilo, para moverlo sin volver a crearlo: { hilo, trazo, chapa }. */
  #trazos = [];
  #observador = null;
  #arrastrando = false;
  /** Se pidió repintar durante un arrastre: se hace al soltar. */
  #repintar = false;

  static abrir() {
    return (foundry.applications.instances.get("jtrn-corcho") ?? new Corcho()).render({ force: true });
  }

  /** No se repinta a mitad de un arrastre: el retrato se escaparía del ratón. Al soltarlo se repinta. */
  _canRender(options) {
    if (this.#arrastrando) {
      this.#repintar = true;
      return false;
    }
    return super._canRender(options);
  }

  async _prepareContext(options) {
    const esDJ = game.user.isGM;
    const visibles = conexiones();
    const actores = participantes();
    const nodos = new Map(
      actores.map((a) => [claveActor(a.id), { nombre: a.name, img: a.img, pj: esProtagonista(a) }])
    );
    for (const c of visibles) {
      const de = claveActor(c.origen);
      if (!nodos.has(de)) nodos.set(de, c.de);
      if (!nodos.has(c.clave)) nodos.set(c.clave, c.a);
    }
    this.#puntos = colocar([...nodos.keys()], game.settings.get(MODULE_ID, "posiciones"));

    const enJuego = tipos().filter((x) => x.activo || visibles.some((c) => c.tipo === x.id));
    this.#hilos = repartir(visibles.filter((c) => !this.#apagados.has(c.tipo)));
    const elegida = visibles.find((c) => c.id === this.#eleccion.hilo);
    const nodo = nodos.has(this.#eleccion.nodo) ? this.#eleccion.nodo : null;
    const encendido = ({ conexion, de, a }) =>
      elegida ? conexion.id === elegida.id : !nodo || de === nodo || a === nodo;

    const protagonistas = actores.filter(esProtagonista).map((a) => a.id);
    const activos = enJuego.filter((x) => x.activo);
    return {
      ...(await super._prepareContext(options)),
      esDJ,
      vacio: !nodos.size,
      nodos: [...nodos].map(([clave, n]) => {
        const { x, y } = this.#puntos.get(clave);
        return { ...n, clave, izquierda: x * 100, arriba: y * 100, elegido: clave === nodo };
      }),
      chapas: this.#hilos.map((h) => ({ ...h.conexion, apagada: !encendido(h) })),
      tipos: enJuego.map((x) => ({
        ...x,
        encendido: !this.#apagados.has(x.id),
        cuantas: visibles.filter((c) => c.tipo === x.id).length,
      })),
      elegida,
      nodo: nodo && this.#detalleNodo(nodo, nodos.get(nodo), visibles),
      huecos: esDJ
        ? huecos(
            protagonistas,
            visibles,
            activos.map((x) => x.id)
          ).map((h) => ({
            actor: h.actor,
            nombre: game.actors.get(h.actor).name,
            tipos: activos.filter((x) => h.tipos.includes(x.id)),
          }))
        : [],
    };
  }

  #detalleNodo(clave, nodo, visibles) {
    const actor = clave.startsWith("actor:") ? game.actors.get(clave.slice("actor:".length)) : null;
    const cartas = visibles.filter((c) => claveActor(c.origen) === clave || c.clave === clave);
    return {
      ...nodo,
      cartas,
      actorId: actor?.id,
      puedeVer: !!actor && misActores().includes(actor),
      puedeSacar: game.user.isGM && !!actor && estaEnRed(actor) && !esProtagonista(actor) && !cartas.length,
    };
  }

  /* ---------------------------------------- Pintar ---------------------------------------- */

  async _onRender(context, options) {
    await super._onRender(context, options);
    const tablero = this.element.querySelector(".jtrn-tablero");
    this.#observador?.disconnect();
    this.#observador = new ResizeObserver(() => this.#moverHilos());
    this.#observador.observe(tablero);
    this.#crearHilos(tablero);
    this.#moverHilos();

    for (const nodo of tablero.querySelectorAll(".jtrn-nodo")) {
      nodo.addEventListener("pointerdown", (evento) => this.#arrastrar(evento, nodo));
      nodo.addEventListener("click", (evento) => {
        // Con ratón ya lo resuelve el arrastre; detail 0 es un clic de teclado
        if (evento.detail === 0) this.#elegirNodo(nodo.dataset.clave);
      });
    }
    if (!context.esDJ) return;
    tablero.addEventListener("dragover", (evento) => evento.preventDefault());
    tablero.addEventListener("drop", (evento) => intentar(() => this.#soltarActor(evento, tablero)));
  }

  _onClose(options) {
    super._onClose(options);
    this.#observador?.disconnect();
    this.#arrastrando = this.#repintar = false;
  }

  #crearHilos(tablero) {
    const svg = tablero.querySelector("svg");
    svg.querySelectorAll(".jtrn-hilo").forEach((trazo) => trazo.remove());
    this.#trazos = this.#hilos.map((h) => {
      const { id, estado, tipoCarta } = h.conexion;
      const chapa = tablero.querySelector(`.jtrn-chapa[data-conexion="${id}"]`);
      const trazo = document.createElementNS(SVG, "path");
      trazo.setAttribute("class", `jtrn-hilo ${estado}`);
      trazo.classList.toggle("apagada", chapa.classList.contains("apagada"));
      trazo.style.stroke = tipoCarta.color;
      trazo.style.color = tipoCarta.color;
      svg.append(trazo);
      return { hilo: h, trazo, chapa };
    });
  }

  /** Lleva los hilos a su sitio; con `clave`, solo los de ese retrato. */
  #moverHilos(clave = null, medidas = this.element?.querySelector(".jtrn-tablero")) {
    if (!medidas) return;
    const { clientWidth: ancho, clientHeight: alto } = medidas;
    const px = (k) => {
      const p = this.#puntos.get(k);
      return { x: p.x * ancho, y: p.y * alto };
    };
    for (const { hilo: h, trazo, chapa } of this.#trazos) {
      if (clave && h.de !== clave && h.a !== clave) continue;
      const { d, x, y } = hilo(px(h.de), px(h.a), h);
      trazo.setAttribute("d", d);
      chapa.style.left = `${x}px`;
      chapa.style.top = `${y}px`;
    }
  }

  /* ---------------------------------------- Arrastrar ---------------------------------------- */

  /**
   * El retrato sigue al ratón con `translate` y como mucho una vez por fotograma. Solo se mueven sus hilos, y el
   * tablero se mide una vez, al empezar. Al soltar no se repinta la ventana, salvo que algo cambiara entretanto.
   */
  #arrastrar(evento, nodo) {
    if (evento.button !== 0 || this.#arrastrando) return;
    const { clave } = nodo.dataset;
    const { clientWidth, clientHeight } = nodo.parentElement;
    const medidas = { clientWidth, clientHeight };
    const inicio = { x: evento.clientX, y: evento.clientY };
    const partida = this.#puntos.get(clave);
    let raton = inicio;
    let movido = false;
    let fotograma = 0;
    nodo.setPointerCapture(evento.pointerId);

    const pintar = () => {
      fotograma = 0;
      const punto = {
        x: partida.x + (raton.x - inicio.x) / clientWidth,
        y: partida.y + (raton.y - inicio.y) / clientHeight,
      };
      const p = colocar([clave], { [clave]: punto }).get(clave);
      this.#puntos.set(clave, p);
      nodo.style.translate = `${(p.x - partida.x) * clientWidth}px ${(p.y - partida.y) * clientHeight}px`;
      this.#moverHilos(clave, medidas);
    };
    const mover = (e) => {
      raton = { x: e.clientX, y: e.clientY };
      if (!movido) {
        if (Math.hypot(raton.x - inicio.x, raton.y - inicio.y) < 5) return;
        movido = this.#arrastrando = true;
        nodo.classList.add("arrastrando");
      }
      fotograma ||= requestAnimationFrame(pintar);
    };
    const soltar = (e) => {
      nodo.removeEventListener("pointermove", mover);
      nodo.removeEventListener("pointerup", soltar);
      nodo.removeEventListener("pointercancel", soltar);
      cancelAnimationFrame(fotograma);
      if (!movido) {
        if (e.type === "pointerup") this.#elegirNodo(clave);
        return;
      }
      if (fotograma) pintar();
      const p = this.#puntos.get(clave);
      nodo.style.left = `${p.x * 100}%`;
      nodo.style.top = `${p.y * 100}%`;
      nodo.style.translate = "";
      nodo.classList.remove("arrastrando");
      this.#arrastrando = false;
      const repintar = this.#repintar;
      this.#repintar = false;
      intentar(async () => {
        await this.#guardarPuntos();
        if (repintar) this.render();
      });
    };
    nodo.addEventListener("pointermove", mover);
    nodo.addEventListener("pointerup", soltar);
    nodo.addEventListener("pointercancel", soltar);
  }

  /** Se guardan todos los nodos: así, al entrar uno nuevo, los que ya estaban no se mueven. */
  async #guardarPuntos() {
    const puntos = { ...game.settings.get(MODULE_ID, "posiciones"), ...Object.fromEntries(this.#puntos) };
    await game.settings.set(MODULE_ID, "posiciones", puntos);
  }

  /** El DJ suelta un actor de la barra lateral para meterlo en la red. */
  async #soltarActor(evento, tablero) {
    evento.preventDefault();
    const datos = foundry.applications.ux.TextEditor.implementation.getDragEventData(evento);
    if (datos.type !== "Actor") return;
    const actor = await fromUuid(datos.uuid);
    if (!actor || game.actors.get(actor.id) !== actor) return ui.notifications.warn(t("Avisos.SoloMundo"));
    const caja = tablero.getBoundingClientRect();
    this.#puntos.set(claveActor(actor.id), {
      x: (evento.clientX - caja.left) / caja.width,
      y: (evento.clientY - caja.top) / caja.height,
    });
    if (!estaEnRed(actor)) await meterEnRed(actor);
    await this.#guardarPuntos();
    this.render();
  }

  /* ---------------------------------------- Acciones ---------------------------------------- */

  #elegirNodo(clave) {
    this.#eleccion = this.#eleccion.nodo === clave ? {} : { nodo: clave };
    this.render();
  }

  static #elegirHilo(_evento, target) {
    const { conexion } = target.dataset;
    this.#eleccion = this.#eleccion.hilo === conexion ? {} : { hilo: conexion };
    this.render();
  }

  static #cerrarDetalle() {
    this.#eleccion = {};
    this.render();
  }

  static #filtrar(_evento, target) {
    const { tipo } = target.dataset;
    if (!this.#apagados.delete(tipo)) this.#apagados.add(tipo);
    this.render();
  }

  static #verCartas(_evento, target) {
    Cartas.abrir(target.dataset.actor);
  }

  static #sacar(_evento, target) {
    return intentar(() => meterEnRed(game.actors.get(target.dataset.actor), false));
  }

  static #rellenar(_evento, target) {
    new Editor({ origen: target.dataset.actor, tipo: target.dataset.tipo }).render({ force: true });
  }

  static #recolocar() {
    return intentar(async () => {
      await game.settings.set(MODULE_ID, "posiciones", {});
      this.render();
    });
  }

  static #baraja() {
    new Baraja().render({ force: true });
  }
}
