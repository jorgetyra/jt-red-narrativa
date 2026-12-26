/** Lectura y escritura de la red en Foundry: flags de los actores del mundo y ajustes del módulo. */
import { MODULE_ID, t } from "./constants.mjs";
import {
  TIPOS_ACTIVOS,
  TIPOS_BASE,
  alternarSalida,
  claveDestino,
  diasEntre,
  esVisible,
  estaRevelada,
  estadoDe,
  limpiar,
  repeticiones,
} from "./red.mjs";

const CARTAS = `modules/${MODULE_ID}/assets/cartas`;
const SIN_RETRATO = "icons/svg/mystery-man.svg";

/* ---------------------------------------- Ajustes ---------------------------------------- */

export function registrarAjustes(refrescar) {
  game.settings.register(MODULE_ID, "tipos", {
    scope: "world",
    config: false,
    type: Object,
    default: { activos: TIPOS_ACTIVOS, propios: [] },
    onChange: refrescar,
  });
  game.settings.register(MODULE_ID, "sinRepetir", {
    name: "JTRN.Ajustes.SinRepetir",
    hint: "JTRN.Ajustes.SinRepetirPista",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: refrescar,
  });
  // Cada usuario coloca su corcho a su gusto
  game.settings.register(MODULE_ID, "posiciones", {
    scope: "user",
    config: false,
    type: Object,
    default: {},
  });
}

/* ---------------------------------------- Cartas (tipos) ---------------------------------------- */

/** Todas las cartas disponibles: las ilustradas y las que haya creado el DJ sobre la carta en blanco. */
export function tipos() {
  const { activos = [], propios = [] } = game.settings.get(MODULE_ID, "tipos");
  return [
    ...TIPOS_BASE.map((b) => ({
      ...b,
      nombre: t(`Tipos.${b.id}.Nombre`),
      pista: t(`Tipos.${b.id}.Pista`),
      img: `${CARTAS}/${b.id}.webp`,
    })),
    ...propios.map((p) => ({
      ...p,
      icono: "fa-solid fa-star",
      pista: t("Tipos.PropiaPista"),
      img: `${CARTAS}/en-blanco.webp`,
      propia: true,
    })),
  ].map((tipo) => ({ ...tipo, activo: activos.includes(tipo.id) }));
}

const tipoDe = (id) =>
  tipos().find((x) => x.id === id) ?? {
    id,
    nombre: t("Tipos.Borrada"),
    pista: "",
    color: "#555555",
    icono: "fa-solid fa-question",
    img: `${CARTAS}/en-blanco.webp`,
    propia: true,
    activo: false,
  };

/* ---------------------------------------- Personajes ---------------------------------------- */

const jugadores = () => game.users.filter((u) => !u.isGM);

/** Jugadores que llevan un actor. */
export const jugadoresDe = (actor) => jugadores().filter((u) => actor.testUserPermission(u, "OWNER"));

/** Personaje asignado a algún jugador. */
export const esProtagonista = (actor) => jugadores().some((u) => u.character?.id === actor.id);

/** Se puede elegir como destino: los personajes de los jugadores y los actores que el DJ mete en la red. */
export const estaEnRed = (actor) => esProtagonista(actor) || actor.getFlag(MODULE_ID, "enRed") === true;

export const participantes = () =>
  game.actors
    .filter(estaEnRed)
    .sort((a, b) => esProtagonista(b) - esProtagonista(a) || a.name.localeCompare(b.name, game.i18n.lang));

/** Personajes de la red que lleva el usuario (el DJ, todos). El suyo asignado va primero. */
export const misActores = () =>
  participantes()
    .filter((a) => a.isOwner)
    .sort((a, b) => (b.id === game.user.character?.id) - (a.id === game.user.character?.id));

export const meterEnRed = (actor, dentro = true) => actor.setFlag(MODULE_ID, "enRed", dentro);

const persona = (actor, nombre) => ({
  id: actor?.id ?? "",
  nombre: actor?.name ?? nombre,
  img: actor?.img || (actor ? SIN_RETRATO : ""),
});

/* ---------------------------------------- Conexiones ---------------------------------------- */

/** Usuarios que deben contestar una carta. Si no hay ningún otro jugador al otro lado, contesta el DJ (lista vacía). */
function quienContesta(conexion) {
  const destino = game.actors.get(conexion.destino.id);
  const origen = game.actors.get(conexion.origen);
  if (!destino || !origen) return [];
  return jugadoresDe(destino).filter((u) => !origen.testUserPermission(u, "OWNER"));
}

/** Actor en cuyas flags se guarda la respuesta: el destino o, si es un nombre libre, el origen. */
const buzon = (conexion) => game.actors.get(conexion.destino.id) ?? game.actors.get(conexion.origen);

// Los textos del módulo solo están en español, aunque Foundry esté en otro idioma
const relativa = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

/** «hoy», «ayer», «hace 12 días»…; vacío si no hay fecha. */
export const haceCuanto = (fecha) => (fecha ? relativa.format(-diasEntre(fecha, Date.now()), "day") : "");

function completar(conexion) {
  const respuesta = buzon(conexion)?.getFlag(MODULE_ID, "respuestas")?.[conexion.id];
  const contestan = quienContesta(conexion);
  const origen = game.actors.get(conexion.origen);
  const estado = estadoDe(conexion, respuesta);
  return {
    ...conexion,
    clave: claveDestino(conexion.destino),
    tipoCarta: tipoDe(conexion.tipo),
    de: persona(origen),
    a: persona(game.actors.get(conexion.destino.id), conexion.destino.nombre),
    consigo: conexion.destino.id === conexion.origen,
    estado,
    estadoNombre: t(`Estados.${estado}`),
    comentario: estado === "pendiente" ? "" : (respuesta?.comentario ?? ""),
    esperando: contestan.map((u) => u.name).join(", ") || t("ElDJ"),
    meToca: !conexion.cerrada && (contestan.length ? contestan.some((u) => u.isSelf) : game.user.isGM),
    puedeEditar: origen.isOwner && (!conexion.cerrada || game.user.isGM),
    puedeCerrar: game.user.isGM && !conexion.cerrada && estado === "aceptada",
    puedeReabrir: game.user.isGM && conexion.cerrada,
    ultimaSalida: haceCuanto(conexion.salidas.at(-1)),
    salioHoy: conexion.salidas.some((f) => diasEntre(f, Date.now()) === 0),
    esRevelada: conexion.revelada.todos || conexion.revelada.a.length > 0,
    meLaRevelaron: estaRevelada(conexion, game.user.id),
  };
}

/** Todas las conexiones guardadas. Al duplicar un actor se copian sus flags: esas copias (otro origen) no cuentan. */
const todas = () =>
  game.actors.contents.flatMap((actor) =>
    Object.entries(actor.getFlag(MODULE_ID, "conexiones") ?? {})
      .map(([id, datos]) => limpiar(id, datos))
      .filter((c) => c?.origen === actor.id)
  );

/** Conexiones que puede ver el usuario actual, listas para pintar. */
export function conexiones() {
  const vista = {
    esDJ: game.user.isGM,
    usuario: game.user.id,
    misActores: new Set(misActores().map((a) => a.id)),
  };
  return todas()
    .filter((c) => esVisible(c, vista))
    .map(completar);
}

export const conexion = (id) => conexiones().find((c) => c.id === id);

/** Cartas que esperan la respuesta del usuario actual. */
export const pendientes = () => conexiones().filter((c) => c.meToca && c.estado === "pendiente");

/** Solo cuenta lo que el usuario ve: avisar por una carta oculta la delataría. */
export const incumple = (nueva) => repeticiones(nueva, conexiones());

/**
 * Crea o cambia una carta. Cambiarla la vuelve a dejar pendiente, salvo que la guarde el DJ y le toque contestar a
 * él, esté oculta o ya estuviera aceptada.
 */
export async function guardar({ id, origen, tipo, destino, texto, nota, oculta }) {
  const actor = game.actors.get(origen);
  if (!actor?.isOwner) throw new Error(`Sin permiso sobre el actor ${origen}`);
  const anterior = id ? conexion(id) : null;
  id ??= foundry.utils.randomID();
  const datos = {
    origen,
    tipo,
    destino: { id: destino.id ?? "", nombre: destino.nombre },
    texto,
    rev: (anterior?.rev ?? 0) + 1,
  };
  if (game.user.isGM) Object.assign(datos, { nota, oculta });
  await actor.update({ flags: { [MODULE_ID]: { conexiones: { [id]: datos } } } });

  if (!game.user.isGM) return;
  const nueva = conexion(id);
  if (nueva.meToca || oculta || anterior?.estado === "aceptada")
    await responder(nueva, "aceptada", anterior?.comentario);
}

export async function borrar(c) {
  const donde = buzon(c);
  await game.actors.get(c.origen).unsetFlag(MODULE_ID, `conexiones.${c.id}`);
  if (donde?.isOwner && donde.getFlag(MODULE_ID, "respuestas")?.[c.id])
    await donde.unsetFlag(MODULE_ID, `respuestas.${c.id}`);
}

export const responder = (c, estado, comentario = "") =>
  buzon(c).update({
    flags: { [MODULE_ID]: { respuestas: { [c.id]: { estado, comentario, rev: c.rev } } } },
  });

/** Cambia campos de una carta sin tocar su `rev`: no hace falta volver a responderla. */
const anotar = (c, campos) =>
  game.actors.get(c.origen).update({ flags: { [MODULE_ID]: { conexiones: { [c.id]: campos } } } });

/** Revelar o cerrar una carta cuenta como que ha salido hoy. */
const conSalidaHoy = (c) => (c.salioHoy ? c.salidas : alternarSalida(c.salidas, Date.now()));

export const revelar = (c, revelada) =>
  anotar(c, { revelada, ...((revelada.todos || revelada.a.length) && { salidas: conSalidaHoy(c) }) });

export const cerrar = (c, texto) =>
  anotar(c, { cierre: { texto, fecha: Date.now() }, salidas: conSalidaHoy(c) });

export const reabrir = (c) => anotar(c, { cierre: { fecha: 0 } });

export const marcarSalida = (c) => anotar(c, { salidas: alternarSalida(c.salidas, Date.now()) });
