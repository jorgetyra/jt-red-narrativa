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
    // Al reabrirla se quita la fecha, pero se guarda el texto por si se vuelve a cerrar
    cerrada: Number(datos.cierre?.fecha) > 0,
    cierre: texto(datos.cierre?.texto),
    salidas: Array.isArray(datos.salidas)
      ? datos.salidas.filter((f) => Number.isFinite(f)).sort((a, b) => a - b)
      : [],
  };
}

/** Días de calendario entre dos fechas (ms), no periodos de 24 horas: anoche es ayer. */
export function diasEntre(antes, ahora) {
  const dia = (ms) => {
    const f = new Date(ms);
    return Date.UTC(f.getFullYear(), f.getMonth(), f.getDate());
  };
  return Math.round((dia(ahora) - dia(antes)) / 86_400_000);
}

/** Marca que la carta ha salido hoy o, si ya estaba marcada hoy, lo quita. */
export function alternarSalida(salidas, ahora) {
  const otras = salidas.filter((f) => diasEntre(f, ahora) !== 0);
  return otras.length < salidas.length ? otras : [...otras, ahora];
}

/**
 * Para preparar la sesión: las cartas en firme y abiertas de cada protagonista (las que juega y las que le dedican),
 * primero quien lleva más tiempo sin que salga ninguna. Lo que no toca a ningún protagonista va al final, con
 * `actor` null.
 */
export function porProtagonista(protagonistas, conexiones) {
  const ultima = (c) => c.salidas.at(-1) ?? 0;
  const abiertas = conexiones
    .filter((c) => !c.cerrada && c.estado === "aceptada")
    .sort((a, b) => ultima(a) - ultima(b));
  const toca = (c, actor) => c.origen === actor || c.destino.id === actor;
  const grupos = protagonistas
    .map((actor) => {
      const cartas = abiertas.filter((c) => toca(c, actor));
      // Una carta ya cerrada también le dio protagonismo
      const suyas = conexiones.filter((c) => toca(c, actor));
      return { actor, cartas, ultima: Math.max(0, ...suyas.map(ultima)) };
    })
    .sort((a, b) => a.ultima - b.ultima);
  const resto = abiertas.filter((c) => !protagonistas.some((actor) => toca(c, actor)));
  if (resto.length) grupos.push({ actor: null, cartas: resto, ultima: Math.max(...resto.map(ultima)) });
  return grupos;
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

/**
 * Reglas del vídeo que incumple `nueva` frente a las demás cartas de su mismo origen: «tipo» o «destino». Las
 * cerradas no cuentan: al acabar una historia queda sitio para otra.
 */
export function repeticiones(nueva, conexiones) {
  const otras = conexiones.filter((c) => c.origen === nueva.origen && c.id !== nueva.id && !c.cerrada);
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
      tipos: activos.filter(
        (tipo) => !conexiones.some((c) => c.origen === actor && c.tipo === tipo && !c.cerrada)
      ),
    }))
    .filter((h) => h.tipos.length);
}

/**
 * Medida de referencia del corcho, en píxeles a zoom 1. Las posiciones se guardan en fracciones de esta hoja, pero no
 * terminan en ella: el corcho sigue por todos lados. El tope solo evita que un retrato se pierda muy lejos.
 */
export const HOJA = { ancho: 780, alto: 660 };
const acotar = (v) => Math.min(8, Math.max(-7, v));

/** Lo que ocupa una foto alrededor de su punto: a los lados, por encima y por debajo (con el nombre). */
const FOTO = { lado: 46, arriba: 48, abajo: 62 };

const seTocan = (p, q) =>
  Math.abs(p.x - q.x) * HOJA.ancho < FOTO.lado * 2 + 8 &&
  Math.abs(p.y - q.y) * HOJA.alto < FOTO.arriba + FOTO.abajo;

/**
 * Posición de cada nodo, en fracciones de la hoja: la guardada o, si no hay, su sitio en una elipse que crece con el
 * número de nodos. Si ese sitio está ocupado, se aleja del centro hasta encontrar hueco.
 */
export function colocar(claves, guardadas = {}) {
  const puntos = new Map();
  for (const clave of claves) {
    const g = guardadas[clave];
    if (Number.isFinite(g?.x) && Number.isFinite(g?.y)) puntos.set(clave, { x: acotar(g.x), y: acotar(g.y) });
  }
  for (const [i, clave] of claves.entries()) {
    if (puntos.has(clave)) continue;
    const angulo = (2 * Math.PI * i) / claves.length - Math.PI / 2;
    const en = (radio) => ({
      x: 0.5 + 0.38 * radio * Math.cos(angulo),
      y: 0.48 + 0.36 * radio * Math.sin(angulo),
    });
    let radio = Math.max(1, claves.length / 10);
    while ([...puntos.values()].some((p) => seTocan(p, en(radio))) && radio < 15) radio += 0.2;
    puntos.set(clave, en(radio));
  }
  // En el orden pedido: el de los retratos en pantalla
  return new Map(claves.map((clave) => [clave, puntos.get(clave)]));
}

/** Vista del corcho: un punto de la hoja (px) se pinta en `p * zoom + desplazamiento`. */
export const ZOOM = { min: 0.2, max: 2 };
const limitarZoom = (z) => Math.min(ZOOM.max, Math.max(ZOOM.min, z));

/** Cambia el zoom dejando quieto el punto `centro` (px de la ventana), que es donde está el ratón. */
export function acercar({ x, y, zoom }, factor, centro) {
  const nuevo = limitarZoom(zoom * factor);
  const k = nuevo / zoom;
  return { x: centro.x - (centro.x - x) * k, y: centro.y - (centro.y - y) * k, zoom: nuevo };
}

/** Vista en la que caben todos los nodos, centrados y sin ampliarlos por encima de su tamaño. */
export function encuadrar(puntos, { ancho, alto }) {
  if (!puntos.length || !ancho || !alto) return { x: 0, y: 0, zoom: 1 };
  const xs = puntos.map((p) => p.x * HOJA.ancho);
  const ys = puntos.map((p) => p.y * HOJA.alto);
  const [izq, der] = [Math.min(...xs) - FOTO.lado, Math.max(...xs) + FOTO.lado];
  const [arr, aba] = [Math.min(...ys) - FOTO.arriba, Math.max(...ys) + FOTO.abajo];
  const margen = 24;
  const zoom = limitarZoom(
    Math.min(1, (ancho - margen * 2) / (der - izq), (alto - margen * 2) / (aba - arr))
  );
  return { x: ancho / 2 - ((izq + der) / 2) * zoom, y: alto / 2 - ((arr + aba) / 2) * zoom, zoom };
}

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
