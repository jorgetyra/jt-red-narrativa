/**
 * Lógica de la red narrativa sin depender de Foundry (se prueba en tests/red.test.mjs).
 *
 * Una conexión es una carta que `origen` (un actor) dedica a un `destino`: otro actor, él mismo o un nombre libre
 * (una diosa, una espada, un gremio…). Se guarda en las flags del actor de origen; la respuesta, en las del destino.
 */

/** Cartas ilustradas que trae el módulo, en el orden de los arcanos. */
export const TIPOS_BASE = [
  { id: "rencor", color: "#a3121f", icono: "fa-solid fa-heart-crack" },
  { id: "verguenza", color: "#a04a00", icono: "fa-solid fa-eye" },
  { id: "envidia", color: "#4f6b00", icono: "fa-solid fa-staff-snake" },
  { id: "deuda", color: "#1f5f3a", icono: "fa-solid fa-scale-unbalanced" },
  { id: "amor", color: "#c2266b", icono: "fa-solid fa-heart" },
  { id: "admiracion", color: "#0b5c8a", icono: "fa-solid fa-crown" },
  { id: "secreto", color: "#3b2a7a", icono: "fa-solid fa-key" },
];

/** El trío del vídeo de LynxD&D. */
export const TIPOS_ACTIVOS = ["deuda", "rencor", "secreto"];

const texto = (v) => (typeof v === "string" ? v.trim() : "");

/** Nombre comparable: sin tildes, mayúsculas ni espacios de más. */
export const normalizar = (nombre) =>
  texto(nombre).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ");

/** Clave de nodo: los actores por ID y los destinos libres por nombre, para que dos jugadores compartan nodo. */
export const claveActor = (id) => `actor:${id}`;
export const claveDestino = (destino) =>
  destino.id ? claveActor(destino.id) : `libre:${normalizar(destino.nombre)}`;

/** Conexión con todos sus campos y tipos correctos, o null si le falta lo imprescindible. */
export function limpiar(id, datos) {
  const destino = { id: texto(datos?.destino?.id), nombre: texto(datos?.destino?.nombre) };
  if (!texto(datos?.tipo) || !texto(datos?.origen) || (!destino.id && !destino.nombre)) return null;
  return {
    id,
    origen: datos.origen,
    tipo: datos.tipo,
    destino,
    texto: texto(datos.texto),
    nota: texto(datos.nota),
    rev: Number(datos.rev) || 1,
    oculta: datos.oculta === true,
    revelada: {
      todos: datos.revelada?.todos === true,
      a: Array.isArray(datos.revelada?.a) ? datos.revelada.a.filter((u) => typeof u === "string") : [],
    },
  };
}

/** Si se cambia la carta después de responderla (rev distinta), vuelve a estar pendiente. */
export function estadoDe(conexion, respuesta) {
  if (!respuesta || respuesta.rev !== conexion.rev) return "pendiente";
  return ["aceptada", "rechazada", "hablar"].includes(respuesta.estado) ? respuesta.estado : "pendiente";
}

export const estaRevelada = (c, usuario) => c.revelada.todos || c.revelada.a.includes(usuario);

/** El DJ lo ve todo; un jugador, lo que le han revelado y las cartas de sus personajes que no estén ocultas. */
export function esVisible(c, { esDJ, usuario, misActores }) {
  if (esDJ || estaRevelada(c, usuario)) return true;
  if (c.oculta) return false;
  return misActores.has(c.origen) || misActores.has(c.destino.id);
}

/** Reglas del vídeo que incumple `nueva` frente a las demás cartas de su mismo origen: «tipo» o «destino». */
export function repeticiones(nueva, conexiones) {
  const otras = conexiones.filter((c) => c.origen === nueva.origen && c.id !== nueva.id);
  const repetidas = [];
  if (otras.some((c) => c.tipo === nueva.tipo)) repetidas.push("tipo");
  if (otras.some((c) => claveDestino(c.destino) === claveDestino(nueva.destino))) repetidas.push("destino");
  return repetidas;
}

/** Cartas activas que a cada actor le faltan por jugar. */
export function huecos(actores, conexiones, activos) {
  return actores
    .map((actor) => ({
      actor,
      tipos: activos.filter((tipo) => !conexiones.some((c) => c.origen === actor && c.tipo === tipo)),
    }))
    .filter((h) => h.tipos.length);
}

const acotar = (v) => Math.min(0.94, Math.max(0.06, v));

/** Posición (0-1) de cada nodo: la guardada o, si no hay, su sitio en una elipse. */
export function colocar(claves, guardadas = {}) {
  return new Map(
    claves.map((clave, i) => {
      const g = guardadas[clave];
      if (Number.isFinite(g?.x) && Number.isFinite(g?.y)) return [clave, { x: acotar(g.x), y: acotar(g.y) }];
      const angulo = (2 * Math.PI * i) / claves.length - Math.PI / 2;
      return [clave, { x: 0.5 + 0.38 * Math.cos(angulo), y: 0.48 + 0.36 * Math.sin(angulo) }];
    })
  );
}

/** Lo que ocupa una foto alrededor de su punto: a los lados, por encima y por debajo (con el nombre). */
const FOTO = { lado: 46, arriba: 48, abajo: 62 };

/**
 * Hilo entre dos puntos en píxeles. `indice` de `total` separa los hilos de una misma pareja. La punta se
 * queda en el borde de la foto. Devuelve el trazado SVG y el punto donde va la chapa.
 */
export function hilo(a, b, { indice = 0, total = 1 } = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const largo = Math.hypot(dx, dy);
  if (largo < 1) {
    // Consigo mismo: un lazo por encima del retrato
    const alto = 74 + indice * 26;
    const lado = 40 + indice * 10;
    return {
      d: `M ${a.x - 18} ${a.y - FOTO.arriba} C ${a.x - lado} ${a.y - FOTO.arriba - alto} ${a.x + lado} ${a.y - FOTO.arriba - alto} ${a.x + 18} ${a.y - FOTO.arriba}`,
      x: a.x,
      y: a.y - FOTO.arriba - alto * 0.75,
    };
  }
  const separacion = (indice - (total - 1) / 2) * 46;
  const control = {
    x: (a.x + b.x) / 2 - (dy / largo) * separacion * 2,
    y: (a.y + b.y) / 2 + (dx / largo) * separacion * 2,
  };
  const hacia = (p) => {
    const l = Math.hypot(control.x - p.x, control.y - p.y) || 1;
    const u = { x: (control.x - p.x) / l, y: (control.y - p.y) / l };
    const borde = Math.min(
      FOTO.lado / Math.abs(u.x || 1e-6),
      (u.y < 0 ? FOTO.arriba : FOTO.abajo) / Math.abs(u.y || 1e-6)
    );
    const r = Math.min(borde, largo / 3);
    return { x: p.x + u.x * r, y: p.y + u.y * r };
  };
  const [ini, fin] = [hacia(a), hacia(b)];
  return {
    d: `M ${ini.x} ${ini.y} Q ${control.x} ${control.y} ${fin.x} ${fin.y}`,
    x: (ini.x + 2 * control.x + fin.x) / 4,
    y: (ini.y + 2 * control.y + fin.y) / 4,
  };
}

/** Agrupa las conexiones por pareja (sin importar el sentido) y da a cada una su índice y el total. */
export function repartir(conexiones) {
  const parejas = new Map();
  const claves = conexiones.map((c) => [claveActor(c.origen), claveDestino(c.destino)]);
  const pareja = ([a, b]) => [a, b].sort().join("|");
  for (const par of claves) parejas.set(pareja(par), (parejas.get(pareja(par)) ?? 0) + 1);
  const vistas = new Map();
  return conexiones.map((conexion, i) => {
    const [de, a] = claves[i];
    const clave = pareja(claves[i]);
    const orden = vistas.get(clave) ?? 0;
    vistas.set(clave, orden + 1);
    const total = parejas.get(clave);
    // El hilo de vuelta se curva al revés: se invierte el índice para que no caiga encima del de ida
    return { conexion, de, a, total, indice: de <= a ? orden : total - 1 - orden };
  });
}
