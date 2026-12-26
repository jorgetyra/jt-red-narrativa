import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import {
  TIPOS_ACTIVOS,
  TIPOS_BASE,
  claveDestino,
  colocar,
  esVisible,
  estadoDe,
  hilo,
  huecos,
  limpiar,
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

test("la posición guardada manda y nada se sale del corcho", () => {
  const p = colocar(["a", "b", "c"], { a: { x: 5, y: -1 }, b: { x: "mal" } });
  assert.deepEqual(p.get("a"), { x: 0.94, y: 0.06 });
  for (const { x, y } of p.values()) assert.ok(x > 0 && x < 1 && y > 0 && y < 1);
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
