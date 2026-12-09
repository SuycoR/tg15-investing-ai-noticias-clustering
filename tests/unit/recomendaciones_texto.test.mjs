// Misión 3, parte A (Tema 15): regla de cuatro señales y prueba de permutación de 2 000 barajadas.
// Se prueba desde la regla escrita: SUBE con 3 o más votos de 4, BAJA con 1 o menos, y con 2 contra 2 desempatan los clasificadores.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { leer, leerJSON } from "./_util.mjs";

const require = createRequire(import.meta.url);
const R = require("../../js/recomendaciones.js");
const s = dir => ({ dir });

test("regla de cuatro señales: tabla de verdad completa (16 combinaciones)", () => {
  for (let m = 0; m < 16; m++) {
    const d = [0, 1, 2, 3].map(i => (m >> i) & 1 ? "SUBE" : "BAJA"), votos = d.filter(x => x === "SUBE").length;
    const r = R.recomendar4(s(d[0]), s(d[1]), s(d[2]), s(d[3]));
    const esperada = votos >= 3 ? "SUBE" : votos <= 1 ? "BAJA" : d[0];   // con 2 contra 2 manda el primero: los clasificadores
    assert.equal(r.direccion, esperada, d.join(","));
    assert.equal(r.votosSube, votos);
    assert.equal(r.desempate, votos === 2);
    assert.equal(r.apoyan, d.filter(x => x === esperada).length, "la fuerza es cuántas señales apoyan");
    assert.ok(["SUBE", "BAJA"].includes(r.direccion), "nunca una tercera clase");
  }
});

test("si falta alguna de las cuatro señales no se aplica la regla de cuatro (vale la de tres)", () => {
  assert.equal(R.recomendar4(s("SUBE"), null, s("SUBE"), s("SUBE")), null);
  assert.equal(R.recomendar4(s("SUBE"), s("SUBE"), s("SUBE"), null), null);
});

test("el desempate lo deciden los clasificadores, no el texto", () => {
  assert.equal(R.recomendar4(s("SUBE"), s("BAJA"), s("BAJA"), s("SUBE")).direccion, "SUBE");
  assert.equal(R.recomendar4(s("BAJA"), s("SUBE"), s("SUBE"), s("BAJA")).direccion, "BAJA");
});

test("señal de texto: lee el lado del archivo 12 y es null para un activo ausente", () => {
  const c12 = { senal: [{ ticker: "A", lado: "BAJA", prob_texto: 0.4, mensajes: 12 }] };
  assert.deepEqual(R.senalTexto("A", c12), { id: "texto", dir: "BAJA", prob: 0.4, mensajes: 12 });
  assert.equal(R.senalTexto("Z", c12), null);
  assert.equal(R.senalTexto("A", null), null);
});

// Mundo sintético: 3 señales todas SUBE para cada activo salvo lo que se indique; el texto se reparte a voluntad.
function mundo(textos, c05v, c06v, c10v) {
  const tk = textos.map((_, i) => "T" + i);
  return {
    c10: tk.map((t, i) => ({ ticker: t, nombre: t, grupo: "g", var_1m_pct: c10v[i], volatilidad_anual_pct: 20 })),
    c05: { predicciones: Object.fromEntries(tk.map((t, i) => [t, { votos_sube: c05v[i] ? 9 : 1, votos_baja: c05v[i] ? 1 : 9, prob_media: 0.5 }])) },
    c06: { predicciones: Object.fromEntries(tk.map((t, i) => [t, { ensamble_mediana: [c06v[i] ? 110 : 90], banda_p10: [80], banda_p90: [120], precio_ultimo: 100, retorno_proyectado_30d_pct: 0 }])) },
    c12: { senal: tk.map((t, i) => ({ ticker: t, lado: textos[i], prob_texto: 0.5, mensajes: 5 })) }
  };
}

test("integración: el texto solo cambia una recomendación cuando las otras tres quedan 2 contra 1 y el texto va en contra", () => {
  // Activo 0: tres SUBE y texto BAJA → sigue SUBE. Activo 1: 2 SUBE y 1 BAJA, texto BAJA → 2 contra 2, clasificadores SUBE → sigue SUBE.
  // Activo 2: clasificadores BAJA, 2 SUBE, texto BAJA → 2 contra 2, clasificadores BAJA → cambia de SUBE (tres señales) a BAJA.
  const D = mundo(["BAJA", "BAJA", "BAJA"], [1, 1, 0], [1, 1, 1], [1, 0, 1]);
  const i = R.integrarTexto(D);
  assert.deepEqual(i.filas.map(f => f.rec3), ["SUBE", "SUBE", "SUBE"]);
  assert.deepEqual(i.filas.map(f => f.rec4.direccion), ["SUBE", "SUBE", "BAJA"]);
  assert.equal(i.cambian, 1);
  assert.equal(i.evaluables, 3);
});

test("permutación: 2 000 barajadas por defecto, reproducible con la misma semilla y entre 0 y 1", () => {
  assert.equal(R.BARAJADAS, 2000);
  const D = mundo(Array.from({ length: 12 }, (_, i) => (i % 2 ? "SUBE" : "BAJA")), Array(12).fill(0).map((_, i) => i % 3 === 0 ? 0 : 1), Array(12).fill(1), Array(12).fill(1).map((_, i) => i % 4 === 0 ? 0 : 1));
  const a = R.permutacion(D), b = R.permutacion(D);
  assert.equal(a.barajadas, 2000);
  assert.deepEqual(a, b);
  assert.ok(a.probabilidad >= 0 && a.probabilidad <= 1);
  assert.equal(a.activos, 12);
});

test("permutación: si el texto real no cambia nada la probabilidad es 1 (no supera al azar)", () => {
  const D = mundo(Array(8).fill("SUBE"), Array(8).fill(1), Array(8).fill(1), Array(8).fill(1));
  const r = R.permutacion(D, 200);
  assert.equal(r.observado, 0);
  assert.equal(r.probabilidad, 1);
});

test("permutación: un texto que sí cambia muchas recomendaciones supera al azar", () => {
  // 20 activos. Los 10 primeros están «al límite» (clasificadores BAJA, regresión y tendencia SUBE): solo un texto BAJA los cambia.
  // Los otros 10 tienen las tres señales SUBE y ningún texto los cambia. El texto real es BAJA justo en los 10 del límite: 10 cambios,
  // el máximo posible. Barajado, el texto cae al azar en el límite y cambia en promedio la mitad (5).
  const textos = [...Array(10).fill("BAJA"), ...Array(10).fill("SUBE")];
  const D = mundo(textos, [...Array(10).fill(0), ...Array(10).fill(1)], Array(20).fill(1), Array(20).fill(1));
  const r = R.permutacion(D);
  assert.equal(r.observado, 10);
  assert.ok(r.probabilidad <= R.ALFA, "p = " + r.probabilidad);
  assert.ok(Math.abs(r.media_azar - 5) < 0.5, "media al azar = " + r.media_azar);
});

test("con los datos reales publicados: cuántos activos cambian y la probabilidad salen de los archivos, no del código", () => {
  const D = { c10: leerJSON("data_real", "10_dashboard_mercado.json"), c05: leerJSON("data_real", "05_clasificadores_binarios.json"),
    c06: leerJSON("data_real", "06_regresores_precio_30d.json"), c12: leerJSON("data_real", "12_senal_texto.json") };
  const i = R.integrarTexto(D), p = R.permutacion(D);
  assert.equal(i.filas.length, D.c10.length);
  assert.ok(i.filas.every(f => f.rec4 && ["SUBE", "BAJA"].includes(f.rec4.direccion)));
  assert.equal(p.observado, i.cambian);
  assert.ok(i.filas.every(f => f.rec4.apoyan >= 2 && f.rec4.apoyan <= 4));
});

test("el módulo no escribe cifras ni terceras clases y los textos de la prueba existen en las lenguas obligatorias", () => {
  const js = leer("js", "recomendaciones.js");
  assert.doesNotMatch(js, /NEUTRO|MANTENER|HOLD/);
  for (const tag of ["es-PE", "en-US"]) {
    const d = leerJSON("locales", tag + ".json").recomendaciones.texto;
    for (const k of ["titulo", "intro", "sin_datos", "resultado", "permutacion", "lectura_azar", "lectura_supera", "caption", "apoyan_de"]) assert.ok(d[k], tag + " · " + k);
  }
  const html = leer("recomendaciones.html");
  assert.match(html, /id="texto"/);
  assert.match(html, /js\/lib\/prng\.js/, "el navegador no tiene require: la biblioteca del PRNG debe cargarse en la página");
  assert.ok(html.indexOf("js/lib/prng.js") < html.indexOf("js/common.js"), "las bibliotecas van antes de common.js");
});
