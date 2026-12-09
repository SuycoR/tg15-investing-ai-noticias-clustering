// Módulo de clustering de carteras (js/clustering_carteras.js): modelo de vista puro, contrato 13 y registro en el sitio.
// Se prueba desde la especificación de la Misión 4 del Tema 15, con los archivos de DataLab (data/, que no cambian nunca).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dato, leer, leerJSON, PAGINAS_SITIO } from "./_util.mjs";

const require = createRequire(import.meta.url);
const K = require("../../js/lib/clustering.js");
const M = require("../../js/clustering_carteras.js");
const mat = dato("04_matriz_correlacion_covarianza.json"), c07 = dato("07_optimizador_markowitz_nsga.json"), c08 = dato("08_portafolios_3_niveles_riesgo.json");
const t = (k, p) => k + (p ? JSON.stringify(p) : ""); // texto de prueba: la clave más sus parámetros
const sistema = M.carterasDelSistema(c07, c08, mat.tickers);

test("Las carteras del sistema son Conservador, Moderado, Agresivo, Markowitz de máximo Sharpe y la de pesos iguales", () => {
  assert.deepEqual(sistema.map(c => c.id), ["conservador", "moderado", "agresivo", "markowitz", "uniforme_26"]);
  const mk = sistema.find(c => c.id === "markowitz"), mejor = Math.max(...c07.markowitz_elegibles.map(x => x.sharpe));
  assert.equal(mk.sharpe, mejor, "es la de mayor Sharpe de las elegibles");
});

test("La quinta cartera reparte el mismo peso entre los activos del universo (mod. a)", () => {
  const u = sistema.find(c => c.id === "uniforme_26");
  assert.equal(Object.keys(u.pesos).length, mat.tickers.length);
  for (const w of Object.values(u.pesos)) assert.ok(Math.abs(w - 1 / mat.tickers.length) < 1e-12);
});

test("Los pesos de las carteras del sistema vienen de los archivos 07 y 08, no del código", () => {
  const cons = sistema.find(c => c.id === "conservador");
  assert.deepEqual(cons.pesos, c08.niveles.find(n => n.nivel === "Conservador").pesos);
});

const analizadas = M.analizarCarteras(mat, sistema);

test("Las cinco carteras se analizan sin error y cada una trae sus métricas completas, incluido el peso de los 2 mayores grupos (mod. b)", () => {
  for (const c of analizadas) {
    assert.ok(c.analisis, c.id + ": " + c.error);
    for (const m of K.METRICAS) assert.ok(Number.isFinite(c.analisis.metricas[m]), c.id + " · " + m);
    assert.ok(c.analisis.metricas.peso_2_mayores_grupos >= c.analisis.metricas.peso_mayor_grupo - 1e-12);
  }
});

test("Contrato 13: cinco carteras, cortes 0,3 / 0,5 / 0,7, pesos que suman 1 y una lectura por métrica", () => {
  const doc = M.construirContrato(analizadas, { corte: "2026-11-11", generado: "2026-12-08T00:00:00Z", pct: v => v.toFixed(3), num: v => v.toFixed(2) }, t);
  assert.deepEqual(doc.cortes, [0.3, 0.5, 0.7]);
  assert.equal(doc.carteras.length, 5);
  assert.ok(doc.carteras.some(c => c.id === "uniforme_26"));
  for (const c of doc.carteras) {
    assert.ok(Math.abs(Object.values(c.pesos).reduce((a, b) => a + b, 0) - 1) < 1e-6, c.id + ": pesos");
    assert.deepEqual(Object.keys(c.lectura).sort(), [...K.METRICAS].sort(), c.id + ": lectura de cada métrica");
    assert.deepEqual(Object.keys(c.grupos), ["0.3", "0.5", "0.7"]);
    assert.deepEqual(Object.keys(c.sensibilidad), ["0.3", "0.5", "0.7"]);
  }
  assert.ok(doc.aviso && doc.semilla === 2026);
  assert.doesNotMatch(JSON.stringify(doc), /NaN|Infinity/);
});

test("Dendrograma: cada unión parte de sus dos hijos y las que quedan bajo el corte llevan grupo", () => {
  const A = analizadas[0].analisis, tr = M.trazosDendrograma(A, K.CORTE_PRINCIPAL);
  assert.equal(tr.hojas.length, A.tickers.length);
  assert.equal(tr.uniones.length, A.tickers.length - 1);
  for (const u of tr.uniones) {
    assert.equal(u.grupo > 0, u.h <= K.CORTE_PRINCIPAL + 1e-12, "grupo solo bajo el corte");
    assert.ok(u.h >= u.ha - 1e-12 && u.h >= u.hb - 1e-12, "la unión queda sobre sus hijos");
  }
  assert.ok(tr.hojas.every(h => h.grupo >= 1), "toda hoja tiene su grupo (también en palabras, no solo en color)");
});

test("La métrica de cada fila de lectura trae su nivel con palabra y símbolo, nunca solo color", () => {
  assert.deepEqual(Object.keys(M.SIMBOLO_NIVEL).sort(), ["alerta", "bien", "medio"]);
  for (const s of Object.values(M.SIMBOLO_NIVEL)) assert.ok(!/[▲▼]/.test(s), "▲/▼ quedan reservados para SUBE y BAJA");
});

test("El módulo no escribe cifras ni terceras clases: lee de los JSON y usa claves de texto", () => {
  const js = leer("js", "clustering_carteras.js");
  assert.doesNotMatch(js, /\b(NEUTRO|NEUTRAL|MANTENER|HOLD)\b/);
  for (const a of ["04_matriz_correlacion_covarianza.json", "07_optimizador_markowitz_nsga.json", "08_portafolios_3_niveles_riesgo.json"]) assert.ok(js.includes(a), a);
});

test("La página está registrada: navegación, service worker, pruebas de páginas, ECharts y sus dos scripts", () => {
  assert.ok(PAGINAS_SITIO.includes("clustering_carteras.html"));
  const html = leer("clustering_carteras.html"), sw = leer("sw.js"), common = leer("js", "common.js");
  assert.match(html, /echarts@5\.5\.1/);
  assert.match(html, /src="js\/lib\/clustering\.js"/);
  assert.match(html, /src="js\/clustering_carteras\.js"/);
  assert.match(sw, /"clustering_carteras\.html"/);
  assert.match(sw, /"js\/clustering_carteras\.js"/);
  assert.match(sw, /"js\/lib\/clustering\.js"/);
  assert.match(common, /\["clustering_carteras\.html", "nav\.clustering_carteras"/);
});

test("Accesibilidad: el HTML trae el aviso, el foco por teclado en las tablas y alternativa textual del dendrograma", () => {
  const js = leer("js", "clustering_carteras.js");
  assert.match(js, /grafico_resumen/, "texto alternativo del dendrograma");
  assert.match(js, /tabla: \(\) =>/, "tabla alternativa del gráfico");
  assert.match(js, /etiqueta_hoja/, "el grupo viaja también en la etiqueta de cada activo");
  assert.match(js, /role="region" tabindex="0"/, "las tablas anchas se recorren con teclado");
});

test("Los diccionarios de las dos lenguas obligatorias traen todos los textos del módulo", () => {
  for (const tag of ["es-PE", "en-US"]) {
    const d = leerJSON("locales", tag + ".json").clustering_carteras;
    for (const k of ["titulo", "enviar", "comparar", "descargar_txt", "exportar_json", "aviso_educativo", "honestidad_p2"]) assert.ok(d[k], tag + " · " + k);
    for (const m of K.METRICAS) { assert.ok(d.m[m] && d.d[m] && d.lec[m], tag + " · métrica " + m); }
    for (const n of ["bien", "medio", "alerta"]) assert.ok(d.nivel[n] && d.lec_nivel[n], tag + " · nivel " + n);
  }
});
