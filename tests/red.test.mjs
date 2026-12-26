import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import {
  HOJA,
  TIPOS_ACTIVOS,
  TIPOS_BASE,
  ZOOM,
  acercar,
  alternarSalida,
  claveDestino,
  colocar,
  diasEntre,
  encuadrar,
  esVisible,
  estadoDe,
  hilo,
  huecos,
  limpiar,
  porProtagonista,
  repartir,
  repeticiones,
} from "../scripts/red.mjs";

const carta = (id, origen, tipo, destino, extra = {}) =>
  limpiar(id, {
    origen,
    tipo,
    destino: destino.startsWith("*") ? { nombre: destino.slice(1) } : { id: destino },
    ...extra,
  });

test("cada carta base tiene imagen y textos, y el trío por defecto existe", () => {
  const { Tipos } = JSON.parse(fs.readFileSync("lang/es.json", "utf8")).JTRN;
  for (const { id } of TIPOS_BASE) {
    assert.ok(Tipos[id].Nombre && Tipos[id].Pista, id);
    assert.ok(fs.existsSync(`assets/cartas/${id}.webp`), id);
  }
  assert.ok(TIPOS_ACTIVOS.every((id) => TIPOS_BASE.some((x) => x.id === id)));
});

test("los datos incompletos se descartan y los raros se corrigen", () => {
  assert.equal(limpiar("x", null), null);
  assert.equal(limpiar("x", { origen: "a", tipo: "deuda", destino: {} }), null);
  const c = carta("x", "a", "deuda", "b", { revelada: { a: "todos" }, rev: "no", texto: 3 });
  assert.deepEqual([c.revelada, c.rev, c.texto, c.oculta], [{ todos: false, a: [] }, 1, "", false]);
});

test("cambiar la carta anula la respuesta anterior", () => {
  const c = carta("x", "a", "deuda", "b", { rev: 2 });
  assert.equal(estadoDe(c), "pendiente");
  assert.equal(estadoDe(c, { estado: "aceptada", rev: 1 }), "pendiente");
  assert.equal(estadoDe(c, { estado: "aceptada", rev: 2 }), "aceptada");
  assert.equal(estadoDe(c, { estado: "inventado", rev: 2 }), "pendiente");
});

test("un jugador ve lo suyo y lo revelado, nunca lo oculto ni lo ajeno", () => {
  const ana = { usuario: "ana", misActores: new Set(["a"]) };
  const c = (extra) => carta("x", "b", "deuda", "c", extra);
  assert.equal(esVisible(carta("x", "a", "deuda", "b"), ana), true);
  assert.equal(esVisible(carta("x", "b", "deuda", "a"), ana), true);
  assert.equal(esVisible(c(), ana), false);
  assert.equal(esVisible(carta("x", "b", "deuda", "*Loviatar"), ana), false);
  assert.equal(esVisible(c({ revelada: { a: ["ana"] } }), ana), true);
  assert.equal(esVisible(c({ revelada: { a: ["luis"] } }), ana), false);
  assert.equal(esVisible(c({ revelada: { todos: true } }), ana), true);
  assert.equal(esVisible(carta("x", "a", "deuda", "b", { oculta: true }), ana), false);
  assert.equal(
    esVisible(carta("x", "a", "deuda", "b", { oculta: true, revelada: { a: ["ana"] } }), ana),
    true
  );
  assert.equal(esVisible(c({ oculta: true }), { esDJ: true, misActores: new Set() }), true);
});

test("no se repite ni carta ni personaje, tampoco con un nombre libre escrito de otra forma", () => {
  const previas = [carta("1", "a", "deuda", "b"), carta("2", "a", "rencor", "*La Diosa del Dolor")];
  assert.deepEqual(repeticiones(carta("3", "a", "secreto", "c"), previas), []);
  assert.deepEqual(repeticiones(carta("3", "a", "deuda", "b"), previas), ["tipo", "destino"]);
  assert.deepEqual(repeticiones(carta("3", "a", "secreto", "*la  diosa del dólor"), previas), ["destino"]);
  assert.deepEqual(
    repeticiones(carta("1", "a", "deuda", "b"), previas),
    [],
    "cambiar la propia carta no la repite"
  );
  assert.deepEqual(repeticiones(carta("3", "z", "deuda", "b"), previas), [], "otro personaje");
  assert.equal(claveDestino({ id: "", nombre: "Árbol" }), "libre:arbol");
});

test("huecos por personaje", () => {
  const cs = [carta("1", "a", "deuda", "b"), carta("2", "a", "rencor", "c"), carta("3", "a", "secreto", "d")];
  assert.deepEqual(huecos(["a", "b"], cs, TIPOS_ACTIVOS), [{ actor: "b", tipos: TIPOS_ACTIVOS }]);
});

test("una carta cerrada deja sitio a otra igual; reabierta, vuelve a ocuparlo", () => {
  const cerrada = carta("1", "a", "deuda", "b", { cierre: { texto: " Pagó ", fecha: 5 } });
  assert.deepEqual([cerrada.cerrada, cerrada.cierre], [true, "Pagó"]);
  assert.deepEqual(repeticiones(carta("2", "a", "deuda", "b"), [cerrada]), []);
  assert.deepEqual(huecos(["a"], [cerrada], ["deuda"]), [{ actor: "a", tipos: ["deuda"] }]);
  const reabierta = carta("1", "a", "deuda", "b", { cierre: { texto: "Pagó", fecha: 0 } });
  assert.deepEqual([reabierta.cerrada, reabierta.cierre], [false, "Pagó"]);
  assert.deepEqual(repeticiones(carta("2", "a", "deuda", "b"), [reabierta]), ["tipo", "destino"]);
});

test("las salidas se cuentan por días de calendario y se pueden quitar el mismo día", () => {
  const dia = (d, h) => new Date(2026, 2, d, h).getTime();
  assert.equal(diasEntre(dia(10, 23), dia(11, 1)), 1);
  assert.equal(diasEntre(dia(10, 1), dia(10, 23)), 0);
  assert.equal(diasEntre(dia(1, 12), dia(31, 12)), 30, "con cambio de hora de por medio");
  const una = alternarSalida([dia(1, 20)], dia(8, 20));
  assert.deepEqual(una, [dia(1, 20), dia(8, 20)]);
  assert.deepEqual(alternarSalida(una, dia(8, 22)), [dia(1, 20)]);
});

test("preparar la sesión: primero quien lleva más sin salir, y solo cartas abiertas y en firme", () => {
  const c = (id, de, a, salidas, extra) => ({
    ...carta(id, de, "deuda", a, { salidas, ...extra }),
    estado: extra?.estado ?? "aceptada",
  });
  const cs = [
    c("1", "a", "pnj", [50]),
    c("2", "a", "b", [10]),
    c("3", "c", "pnj", [], { estado: "pendiente" }),
    c("4", "b", "pnj", [90], { cierre: { fecha: 90 } }),
    c("5", "pnj", "*Gremio", []),
  ];
  const grupos = porProtagonista(["a", "b", "c"], cs);
  assert.deepEqual(
    grupos.map((g) => [g.actor, g.ultima, g.cartas.map((x) => x.id)]),
    [
      ["c", 0, []],
      ["a", 50, ["2", "1"]],
      ["b", 90, ["2"]],
      [null, 0, ["5"]],
    ]
  );
});

test("la posición guardada manda, los demás no se pisan y nada se pierde lejos", () => {
  const p = colocar(["a", "b", "c"], { a: { x: 1.5, y: -0.5 }, b: { x: "mal" }, c: { x: 1e9, y: 0 } });
  assert.deepEqual([...p.keys()], ["a", "b", "c"]);
  assert.deepEqual(p.get("a"), { x: 1.5, y: -0.5 });
  assert.equal(p.get("c").x, 8);

  // 40 nodos, uno de ellos guardado justo en el sitio que le tocaría a otro
  const claves = Array.from({ length: 40 }, (_, i) => `n${i}`);
  const libres = colocar(claves);
  const puntos = [...colocar(claves, { n0: libres.get("n7") }).values()];
  for (const [i, a] of puntos.entries())
    for (const b of puntos.slice(i + 1))
      assert.ok(Math.abs(a.x - b.x) * HOJA.ancho >= 92 || Math.abs(a.y - b.y) * HOJA.alto >= 100, "se pisan");
});

test("el zoom deja quieto el punto del ratón y respeta los límites", () => {
  const v = { x: 30, y: -20, zoom: 1 };
  const raton = { x: 200, y: 100 };
  const enHoja = (w) => [(raton.x - w.x) / w.zoom, (raton.y - w.y) / w.zoom];
  const cerca = acercar(v, 1.5, raton);
  assert.equal(cerca.zoom, 1.5);
  assert.deepEqual(enHoja(cerca).map(Math.round), enHoja(v).map(Math.round));
  assert.equal(acercar(v, 100, raton).zoom, ZOOM.max);
  assert.equal(acercar(v, 0.001, raton).zoom, ZOOM.min);
});

test("encuadrar mete todos los retratos en la ventana sin ampliarlos", () => {
  const caja = { ancho: 700, alto: 500 };
  const puntos = [
    { x: -1, y: 0.2 },
    { x: 2, y: 1.4 },
  ];
  const { x, y, zoom } = encuadrar(puntos, caja);
  for (const p of puntos) {
    const [px, py] = [p.x * HOJA.ancho * zoom + x, p.y * HOJA.alto * zoom + y];
    assert.ok(px > 0 && px < caja.ancho && py > 0 && py < caja.alto);
  }
  assert.equal(encuadrar([{ x: 0.5, y: 0.5 }], caja).zoom, 1);
  assert.equal(encuadrar([], caja).zoom, 1);
});

test("los hilos de una misma pareja no se pisan, vayan en el sentido que vayan", () => {
  const cs = [
    carta("1", "a", "deuda", "b"),
    carta("2", "b", "rencor", "a"),
    carta("3", "a", "secreto", "b"),
    carta("4", "a", "secreto", "a"),
  ];
  const puntos = { "actor:a": { x: 100, y: 100 }, "actor:b": { x: 400, y: 250 } };
  const chapas = repartir(cs).map(({ de, a, indice, total }) =>
    hilo(puntos[de], puntos[a], { indice, total })
  );
  for (const [i, p] of chapas.entries()) {
    assert.ok(!/NaN/.test(p.d));
    for (const q of chapas.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 28, "chapas separadas");
  }
});
