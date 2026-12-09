// Clustering de carteras (js/lib/clustering.js): se compara con scipy y scikit-learn (tests/fixtures/clustering_scipy.json)
// y se prueban las reglas del módulo de la Misión 4 del Tema 15 con casos pequeños calculados a mano.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dato, leerJSON } from "./_util.mjs";

const require = createRequire(import.meta.url);
const K = require("../../js/lib/clustering.js");
const mat = dato("04_matriz_correlacion_covarianza.json");
const ref = leerJSON("tests", "fixtures", "clustering_scipy.json");
const cerca = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const particion = grupos => grupos.map(g => g.slice().sort()).sort((a, b) => a[0].localeCompare(b[0]));

for (const [nombre, c] of Object.entries(ref.carteras)) {
  const r = K.analizar(mat, c.pesos), e = c.esperado;
  test(`${nombre}: el árbol coincide con scipy (enlace promedio)`, () => {
    assert.deepEqual(r.tickers, e.tickers);
    assert.equal(r.Z.length, e.Z.length);
    r.Z.forEach((z, i) => {
      assert.deepEqual([z[0], z[1], z[3]], [e.Z[i][0], e.Z[i][1], e.Z[i][3]], "fusión " + i);
      cerca(z[2], e.Z[i][2], 1e-9, "altura " + i);
    });
  });
  test(`${nombre}: grupos y métricas por corte coinciden con scipy y scikit-learn`, () => {
    for (const h of K.CORTES) {
      const a = r.cortes[String(h)], b = e.cortes[String(h)];
      assert.equal(a.k, b.k, "k al corte " + h);
      assert.deepEqual(particion(a.grupos), particion(b.particion.map(g => g)), "grupos al corte " + h);
      cerca(a.enc, b.enc, 1e-9, "ENC " + h); cerca(a.peso_mayor_grupo, b.peso_mayor_grupo, 1e-9, "peso mayor " + h);
      cerca(a.peso_2_mayores_grupos, b.peso_2_mayores_grupos, 1e-9, "peso 2 mayores " + h); cerca(a.silueta, b.silueta, 1e-9, "silueta " + h);
    }
  });
  test(`${nombre}: razón de diversificación, correlación ponderada y cofenética`, () => {
    cerca(r.metricas.razon_diversificacion, e.razon_diversificacion, 1e-9, "DR");
    cerca(r.metricas.correlacion_media_ponderada, e.correlacion_media_ponderada, 1e-9, "ρ ponderada");
    cerca(r.metricas.cofenetica, e.cofenetica, 1e-9, "cofenética");
  });
}

test("Distancia de correlación: 0 con ρ = 1, ½√2 con ρ = 0 y 1 con ρ = −1", () => {
  const d = K.distanciaCorrelacion([[1, 0, -1], [0, 1, 0], [-1, 0, 1]]);
  cerca(d[0][0], 0, 1e-12, "ρ=1"); cerca(d[0][1], Math.SQRT1_2, 1e-12, "ρ=0"); cerca(d[0][2], 1, 1e-12, "ρ=−1");
});

test("Cartera de dos pares muy correlacionados: dos grupos a 0,5 y ENC = 2 con pesos iguales", () => {
  const m = { tickers: ["A", "B", "C", "D"], correlacion: [[1, 0.95, 0, 0], [0.95, 1, 0, 0], [0, 0, 1, 0.95], [0, 0, 0.95, 1]],
    covarianza_anual: [[1, 0.95, 0, 0], [0.95, 1, 0, 0], [0, 0, 1, 0.95], [0, 0, 0.95, 1]] };
  const r = K.analizar(m, { A: 1, B: 1, C: 1, D: 1 });
  assert.equal(r.cortes["0.5"].k, 2);
  cerca(r.metricas.enc, 2, 1e-12, "ENC");
  cerca(r.metricas.peso_mayor_grupo, 0.5, 1e-12, "peso mayor");
  cerca(r.metricas.peso_2_mayores_grupos, 1, 1e-12, "peso 2 mayores");
  // Los pares se unen a √(½·0,05) ≈ 0,158; los dos pares entre sí, a √½ ≈ 0,707, que queda por encima del corte 0,7
  assert.equal(r.cortes["0.3"].k, 2);
  assert.equal(r.cortes["0.7"].k, 2);
  // Con un corte más alto los cuatro forman un solo grupo: ENC = 1 y la silueta no está definida (se informa 0)
  const uno = K.cortar(r.Z, 4, 0.8);
  assert.equal(uno.grupos.length, 1);
  assert.equal(K.silueta(r.distancia, uno.etiquetas), 0);
});

test("ENC entre 1 y el número de grupos, y razón de diversificación mayor o igual que 1", () => {
  const iguales = Object.fromEntries(mat.tickers.map(t => [t, 1]));
  const a = K.analizar(mat, iguales);
  assert.ok(a.metricas.enc >= 1 && a.metricas.enc <= a.cortes["0.5"].k + 1e-9, "1 ≤ ENC ≤ k");
  assert.ok(a.metricas.razon_diversificacion >= 1 - 1e-9, "DR ≥ 1");
});

test("Los pesos se renormalizan, los activos con peso despreciable se descartan y se informa cuáles", () => {
  const pesos = Object.fromEntries(mat.tickers.map(t => [t, 0]));
  mat.tickers.slice(0, 6).forEach(t => { pesos[t] = 10; });
  pesos[mat.tickers[7]] = K.PESO_MINIMO / 100;
  const r = K.analizar(mat, pesos);
  assert.equal(r.tickers.length, 6);
  cerca(r.pesos.reduce((a, b) => a + b, 0), 1, 1e-12, "suma de pesos");
  assert.deepEqual(r.descartados, [mat.tickers[7]]);
});

test("Con menos de 3 activos con peso se rechaza la cartera", () => {
  const pesos = Object.fromEntries(mat.tickers.map(t => [t, 0]));
  pesos[mat.tickers[0]] = 1; pesos[mat.tickers[1]] = 1;
  assert.throws(() => K.analizar(mat, pesos), /al menos/);
});

test("La peor lectura gana: umbrales de nivel según la dirección de cada métrica", () => {
  assert.equal(K.nivel("enc", 4), "bien"); assert.equal(K.nivel("enc", 2.5), "medio"); assert.equal(K.nivel("enc", 1.4), "alerta");
  assert.equal(K.nivel("peso_mayor_grupo", 0.3), "bien"); assert.equal(K.nivel("peso_mayor_grupo", 0.45), "medio"); assert.equal(K.nivel("peso_mayor_grupo", 0.7), "alerta");
  assert.equal(K.nivel("silueta", 0.6), "bien"); assert.equal(K.nivel("silueta", 0.3), "medio"); assert.equal(K.nivel("silueta", 0.1), "alerta");
  assert.deepEqual(K.METRICAS.filter(m => !(m in K.UMBRALES)), [], "toda métrica tiene umbrales");
});

test("La métrica «peso de los 2 mayores grupos» nunca baja del peso del mayor ni pasa de 1", () => {
  const r = K.analizar(mat, Object.fromEntries(mat.tickers.map(t => [t, 1])));
  for (const h of K.CORTES) {
    const c = r.cortes[String(h)];
    assert.ok(c.peso_2_mayores_grupos >= c.peso_mayor_grupo - 1e-12 && c.peso_2_mayores_grupos <= 1 + 1e-12, "corte " + h);
  }
});

test("Más concentrada: la de menor ENC", () => {
  const lista = [{ id: "a", analisis: { metricas: { enc: 3 } } }, { id: "b", analisis: { metricas: { enc: 1.5 } } }, { id: "c", analisis: { metricas: { enc: 2 } } }];
  assert.equal(K.masConcentrada(lista).id, "b");
});

// ───── Referencia ingenua por sector (Tema 9): se compara con la calculada en Python (docs/referencias) ─────
const real = leerJSON("data_real", "04_matriz_correlacion_covarianza.json");
const universo = leerJSON("data_real", "10_dashboard_mercado.json");
const refSector = leerJSON("docs", "referencias", "clustering_vs_sector.json");

test("sector: ARI y NMI coinciden con scikit-learn y los grupos con scipy en cada corte", () => {
  const sector = Object.fromEntries(universo.map(a => [a.ticker, a.sector]));
  const R = K.referenciaSector(real.correlacion, real.tickers.map(t => sector[t]));
  assert.equal(R.resultados.length, refSector.resultados.length);
  R.resultados.forEach((r, i) => {
    const e = refSector.resultados[i];
    assert.equal(r.corte, e.corte);
    assert.equal(r.grupos, e.grupos);
    assert.equal(r.sectores, e.sectores);
    cerca(r.ari, e.ari, 5e-5, "ARI al corte " + r.corte);
    cerca(r.nmi, e.nmi, 5e-5, "NMI al corte " + r.corte);
    cerca(r.p_azar, e.p_azar, 0.05, "probabilidad por azar al corte " + r.corte); // generadores distintos (numpy y mulberry32): con 2 000 barajadas cada estimación tiene un error de unos 0,01; 0,05 deja más de tres desviaciones de la diferencia
  });
});

test("sector: ARI y NMI valen uno si las particiones son iguales y el ARI no depende de los nombres de las etiquetas", () => {
  const a = ["x", "x", "y", "y", "z"], b = [3, 3, 7, 7, 1];
  assert.equal(K.indiceRandAjustado(a, b), 1);
  assert.equal(K.informacionMutuaNormalizada(a, b), 1);
});

test("sector: con bloques de correlación iguales a los sectores el acuerdo es total y el azar no lo alcanza; es determinista", () => {
  const n = 9, sectores = [0, 0, 0, 1, 1, 1, 2, 2, 2];
  const corr = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : sectores[i] === sectores[j] ? 0.9 : 0)));
  const op = { cortes: [0.5], permutaciones: 300 };
  const r1 = K.referenciaSector(corr, sectores, op), r2 = K.referenciaSector(corr, sectores, op);
  assert.deepEqual(r1, r2);
  assert.equal(r1.resultados[0].ari, 1);
  assert.ok(r1.resultados[0].p_azar < 0.05);
});
