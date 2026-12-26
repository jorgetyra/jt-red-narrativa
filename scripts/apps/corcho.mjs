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
import { HOJA, acercar, claveActor, colocar, encuadrar, hilo, huecos, repartir } from "../red.mjs";
import { ACCIONES, intentar } from "./acciones.mjs";
import { Baraja } from "./baraja.mjs";
import { Cartas } from "./cartas.mjs";
import { Editor } from "./editor.mjs";
import { Sesion } from "./sesion.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const SVG = "http://www.w3.org/2000/svg";
/** Filtro de las cartas cerradas; el asterisco evita que coincida con el ID de un tipo. */
const CERRADAS = "*cerradas";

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
      sesion: () => Sesion.abrir(),
      zoom: Corcho.#pulsarZoom,
      encajar: Corcho.#encajar,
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
  #vista = { x: 0, y: 0, zoom: 1 };
  /** La vista se ajusta sola a los retratos hasta que el usuario la mueve o mueve un retrato. */
  #automatica = true;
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
    this.#hilos = repartir(
      visibles.filter((c) => !this.#apagados.has(c.tipo) && !(c.cerrada && this.#apagados.has(CERRADAS)))
    );
    const elegida = visibles.find((c) => c.id === this.#eleccion.hilo);
    const nodo = nodos.has(this.#eleccion.nodo) ? this.#eleccion.nodo : null;
    const encendido = ({ conexion, de, a }) =>
      elegida ? conexion.id === elegida.id : !nodo || de === nodo || a === nodo;

    const protagonistas = actores.filter(esProtagonista).map((a) => a.id);
    const activos = enJuego.filter((x) => x.activo);
    return {
      ...(await super._prepareContext(options)),
      esDJ,
      hoja: HOJA,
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
      cerradas: {
        id: CERRADAS,
        cuantas: visibles.filter((c) => c.cerrada).length,
        encendido: !this.#apagados.has(CERRADAS),
      },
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
    const cartas = visibles
      .filter((c) => claveActor(c.origen) === clave || c.clave === clave)
      .sort((a, b) => a.cerrada - b.cerrada);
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
    this.#observador = new ResizeObserver(() => this.#aplicarVista());
    this.#observador.observe(tablero);
    this.#crearHilos(tablero);
    this.#moverHilos();
    this.#aplicarVista();

    tablero.addEventListener("wheel", (evento) => this.#rueda(evento, tablero), { passive: false });
    tablero.addEventListener("pointerdown", (evento) => {
      if (!evento.target.closest("button")) this.#desplazar(evento, tablero);
    });

    for (const nodo of tablero.querySelectorAll(".jtrn-nodo")) {
      nodo.addEventListener("pointerdown", (evento) => this.#arrastrar(evento, nodo));
      nodo.addEventListener("click", (evento) => {
        // Con ratón ya lo resuelve el arrastre; detail 0 es un clic de teclado
        if (evento.detail === 0) this.#elegirNodo(nodo.dataset.clave);
      });
      nodo.addEventListener("focus", () => this.#asomar(nodo));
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
      const { id, estado, cerrada, tipoCarta } = h.conexion;
      const chapa = tablero.querySelector(`.jtrn-chapa[data-conexion="${id}"]`);
      const trazo = document.createElementNS(SVG, "path");
      trazo.setAttribute("class", `jtrn-hilo ${estado}`);
      trazo.classList.toggle("cerrada", cerrada);
      trazo.classList.toggle("apagada", chapa.classList.contains("apagada"));
      trazo.style.stroke = tipoCarta.color;
      trazo.style.color = tipoCarta.color;
      svg.append(trazo);
      return { hilo: h, trazo, chapa };
    });
  }

  /** Lleva los hilos a su sitio; con `clave`, solo los de ese retrato. */
  #moverHilos(clave = null) {
    const px = (k) => {
      const p = this.#puntos.get(k);
      return { x: p.x * HOJA.ancho, y: p.y * HOJA.alto };
    };
    for (const { hilo: h, trazo, chapa } of this.#trazos) {
      if (clave && h.de !== clave && h.a !== clave) continue;
      const { d, x, y } = hilo(px(h.de), px(h.a), h);
      trazo.setAttribute("d", d);
      chapa.style.left = `${x}px`;
      chapa.style.top = `${y}px`;
    }
  }

  /* ---------------------------------------- Vista ---------------------------------------- */

  #aplicarVista() {
    const tablero = this.element?.querySelector(".jtrn-tablero");
    if (!tablero) return;
    if (this.#automatica)
      this.#vista = encuadrar([...this.#puntos.values()], {
        ancho: tablero.clientWidth,
        alto: tablero.clientHeight,
      });
    const { x, y, zoom } = this.#vista;
    tablero.style.setProperty("--jtrn-x", `${x}px`);
    tablero.style.setProperty("--jtrn-y", `${y}px`);
    tablero.style.setProperty("--jtrn-zoom", zoom);
    tablero.classList.toggle("lejos", zoom < 0.6);
    tablero.querySelector(".jtrn-porcentaje").textContent = `${Math.round(zoom * 100)} %`;
  }

  #ponerVista(vista) {
    this.#automatica = false;
    this.#vista = vista;
    this.#aplicarVista();
  }

  /** Punto del ratón dentro del tablero, sin contar el marco. */
  #enTablero({ clientX, clientY }, tablero) {
    const caja = tablero.getBoundingClientRect();
    return { x: clientX - caja.left - tablero.clientLeft, y: clientY - caja.top - tablero.clientTop };
  }

  #rueda(evento, tablero) {
    evento.preventDefault();
    if (this.#arrastrando) return;
    // Firefox puede medir la rueda en líneas; un panel táctil manda muchos pasos pequeños
    const paso = evento.deltaY * (evento.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1);
    const factor = Math.exp(-Math.max(-150, Math.min(150, paso)) * 0.0015);
    this.#ponerVista(acercar(this.#vista, factor, this.#enTablero(evento, tablero)));
  }

  #desplazar(evento, tablero) {
    const { x, y, zoom } = this.#vista;
    this.#seguir(evento, tablero, {
      mover: (dx, dy) => this.#ponerVista({ x: x + dx, y: y + dy, zoom }),
    });
  }

  /** Al llegar con el teclado a un retrato que no se ve, se centra. */
  #asomar(nodo) {
    if (!nodo.matches(":focus-visible")) return;
    const tablero = this.element.querySelector(".jtrn-tablero");
    const [n, caja] = [nodo.getBoundingClientRect(), tablero.getBoundingClientRect()];
    if (n.left >= caja.left && n.right <= caja.right && n.top >= caja.top && n.bottom <= caja.bottom) return;
    const { x, y, zoom } = this.#vista;
    this.#ponerVista({
      x: x + (caja.left + caja.right - n.left - n.right) / 2,
      y: y + (caja.top + caja.bottom - n.top - n.bottom) / 2,
      zoom,
    });
  }

  static #pulsarZoom(_evento, target) {
    const { clientWidth, clientHeight } = this.element.querySelector(".jtrn-tablero");
    this.#ponerVista(
      acercar(this.#vista, Number(target.dataset.factor), { x: clientWidth / 2, y: clientHeight / 2 })
    );
  }

  static #encajar() {
    this.#automatica = true;
    this.#aplicarVista();
  }

  /* ---------------------------------------- Arrastrar ---------------------------------------- */

  /**
   * Sigue al puntero desde que se pulsa `elemento` hasta que se suelta. `mover(dx, dy)` se llama como mucho una vez
   * por fotograma; `soltar()`, si se ha movido; `pulsar()`, si no. Mientras tanto la ventana no se repinta: si algo
   * cambia, se hace al soltar.
   */
  #seguir(evento, elemento, { mover, soltar, pulsar }) {
    if (evento.button !== 0 || this.#arrastrando) return;
    const inicio = { x: evento.clientX, y: evento.clientY };
    let raton = inicio;
    let movido = false;
    let fotograma = 0;
    elemento.setPointerCapture(evento.pointerId);

    const pintar = () => {
      fotograma = 0;
      mover(raton.x - inicio.x, raton.y - inicio.y);
    };
    const alMover = (e) => {
      raton = { x: e.clientX, y: e.clientY };
      if (!movido) {
        if (Math.hypot(raton.x - inicio.x, raton.y - inicio.y) < 5) return;
        movido = this.#arrastrando = true;
        elemento.classList.add("arrastrando");
      }
      fotograma ||= requestAnimationFrame(pintar);
    };
    const alSoltar = (e) => {
      elemento.removeEventListener("pointermove", alMover);
      elemento.removeEventListener("pointerup", alSoltar);
      elemento.removeEventListener("pointercancel", alSoltar);
      cancelAnimationFrame(fotograma);
      if (!movido) {
        if (e.type === "pointerup") pulsar?.();
        return;
      }
      if (fotograma) pintar();
      elemento.classList.remove("arrastrando");
      this.#arrastrando = false;
      const repintar = this.#repintar;
      this.#repintar = false;
      intentar(async () => {
        await soltar?.();
        if (repintar) this.render();
      });
    };
    elemento.addEventListener("pointermove", alMover);
    elemento.addEventListener("pointerup", alSoltar);
    elemento.addEventListener("pointercancel", alSoltar);
  }

  /** El retrato se mueve con `translate` y solo arrastra sus hilos. Al soltar no hace falta repintar la ventana. */
  #arrastrar(evento, nodo) {
    const { clave } = nodo.dataset;
    const partida = this.#puntos.get(clave);
    const { zoom } = this.#vista;
    this.#seguir(evento, nodo, {
      mover: (dx, dy) => {
        this.#automatica = false;
        const punto = { x: partida.x + dx / zoom / HOJA.ancho, y: partida.y + dy / zoom / HOJA.alto };
        const p = colocar([clave], { [clave]: punto }).get(clave);
        this.#puntos.set(clave, p);
        nodo.style.translate = `${(p.x - partida.x) * HOJA.ancho}px ${(p.y - partida.y) * HOJA.alto}px`;
        this.#moverHilos(clave);
      },
      soltar: () => {
        const p = this.#puntos.get(clave);
        nodo.style.left = `${p.x * 100}%`;
        nodo.style.top = `${p.y * 100}%`;
        nodo.style.translate = "";
        return this.#guardarPuntos();
      },
      pulsar: () => this.#elegirNodo(clave),
    });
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
    const { x, y } = this.#enTablero(evento, tablero);
    const vista = this.#vista;
    this.#automatica = false;
    this.#puntos.set(claveActor(actor.id), {
      x: (x - vista.x) / vista.zoom / HOJA.ancho,
      y: (y - vista.y) / vista.zoom / HOJA.alto,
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
      this.#automatica = true;
      this.render();
    });
  }

  static #baraja() {
    new Baraja().render({ force: true });
  }
}
