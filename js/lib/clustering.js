/* js/lib/clustering.js — clustering jerárquico de activos y métricas de diversificación por grupos. Lógica pura, sin DOM.
   Entrada: la matriz de correlación y la covarianza anual del archivo 04 y los pesos de una cartera.
   Método (declarado en pantalla): distancia de correlación d = √(½·(1 − ρ)), que va de 0 (ρ = 1) a 1 (ρ = −1);
   enlace promedio (UPGMA); los grupos son las ramas que quedan unidas por debajo del corte.
   Las seis métricas más la del peso de los 2 mayores grupos están definidas en leerMetricas() y se prueban contra scipy
   (tests/unit/lib.clustering.test.mjs). Formato dual: EIALib.clustering y module.exports. */
(function (global) {
  "use strict";
  const L = global.EIALib = global.EIALib || {};
  const prng = L.prng || (typeof require !== "undefined" ? require("./prng.js") : null);

  /** Cortes del dendrograma pedidos por la especificación del trabajo (sensibilidad) y el corte principal del reporte. */
  const CORTES = [0.3, 0.5, 0.7], CORTE_PRINCIPAL = 0.5;
  /** Un activo con menos de este peso no entra al agrupamiento de la cartera (es ruido del optimizador, p. ej. 1e-9). */
  const PESO_MINIMO = 0.005;
  const MIN_ACTIVOS = 3;
  /** La métrica «peso de los mayores grupos» suma los dos grupos más pesados. */
  const GRUPOS_MAYORES = 2;
  const TOL = 1e-12;
  const METRICAS = ["enc", "peso_mayor_grupo", "peso_2_mayores_grupos", "razon_diversificacion", "correlacion_media_ponderada", "cofenetica", "silueta"];
  /** Umbrales de lectura: «bien» y «medio» por métrica; dir = +1 si más alto es mejor, −1 si más bajo es mejor.
      Silueta: Kaufman y Rousseeuw (0,25 y 0,5). Cofenética: referencia usual de 0,75. El resto son convenciones de este
      módulo (la Guía 5 del Tema 15 no está en el repositorio) y se declaran en la página con su cifra. */
  const UMBRALES = {
    enc: { dir: 1, medio: 2, bien: 3.5 },
    peso_mayor_grupo: { dir: -1, medio: 0.5, bien: 0.35 },
    peso_2_mayores_grupos: { dir: -1, medio: 0.8, bien: 0.65 },
    razon_diversificacion: { dir: 1, medio: 1.2, bien: 1.5 },
    correlacion_media_ponderada: { dir: -1, medio: 0.6, bien: 0.35 },
    cofenetica: { dir: 1, medio: 0.6, bien: 0.75 },
    silueta: { dir: 1, medio: 0.25, bien: 0.5 }
  };

  const suma = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };

  /** d = √(½(1 − ρ)). Se recorta ρ a [−1, 1] por si el redondeo del JSON se pasa por 1e-6. */
  function distanciaCorrelacion(corr) {
    return corr.map(fila => fila.map(r => Math.sqrt(0.5 * (1 - Math.max(-1, Math.min(1, r))))));
  }

  /** Enlace promedio. Devuelve Z como scipy: filas [a, b, distancia, tamaño] con a < b; los clusters nuevos son n, n+1, …
      Los empates se rompen por el par de identificadores más bajo, así el resultado es siempre el mismo. */
  function enlace(d) {
    const n = d.length;
    if (n < 2) throw new Error("Hacen falta al menos 2 activos");
    const D = d.map(f => f.slice()), activo = new Array(n).fill(true), id = Array.from({ length: n }, (_, i) => i), tam = new Array(n).fill(1);
    const Z = [];
    for (let paso = 0; paso < n - 1; paso++) {
      let mejor = Infinity, bi = -1, bj = -1;
      for (let i = 0; i < n; i++) {
        if (!activo[i]) continue;
        for (let j = i + 1; j < n; j++) {
          if (!activo[j]) continue;
          if (D[i][j] < mejor - TOL || (Math.abs(D[i][j] - mejor) <= TOL && (id[i] < id[bi] || (id[i] === id[bi] && id[j] < id[bj])))) { mejor = D[i][j]; bi = i; bj = j; }
        }
      }
      const a = Math.min(id[bi], id[bj]), b = Math.max(id[bi], id[bj]), ni = tam[bi], nj = tam[bj];
      Z.push([a, b, mejor, ni + nj]);
      for (let k = 0; k < n; k++) {
        if (!activo[k] || k === bi || k === bj) continue;
        const nuevo = (ni * D[bi][k] + nj * D[bj][k]) / (ni + nj);
        D[bi][k] = D[k][bi] = nuevo;
      }
      activo[bj] = false; id[bi] = n + paso; tam[bi] = ni + nj;
    }
    return Z;
  }

  /** Hojas en el orden del dendrograma (hijo izquierdo primero): es el orden en que se dibujan. */
  function ordenHojas(Z, n) {
    const salida = [];
    const bajar = x => { if (x < n) salida.push(x); else { bajar(Z[x - n][0]); bajar(Z[x - n][1]); } };
    bajar(n + Z.length - 1);
    return salida;
  }

  /** Grupos al cortar a la altura h: dos activos quedan juntos si su distancia cofenética es ≤ h (criterio «distance» de scipy).
      grupos: listas de índices con las hojas en el orden del dendrograma; etiquetas[i] = número del grupo (0, 1, …) del activo i. */
  function cortar(Z, n, h) {
    const padre = Array.from({ length: n + Z.length }, (_, i) => i);
    const raiz = x => { while (padre[x] !== x) { padre[x] = padre[padre[x]]; x = padre[x]; } return x; };
    Z.forEach((z, k) => { if (z[2] <= h + TOL) { padre[raiz(z[0])] = n + k; padre[raiz(z[1])] = n + k; } });
    const orden = ordenHojas(Z, n), grupos = [], de = new Map();
    for (const i of orden) {
      const r = raiz(i);
      if (!de.has(r)) { de.set(r, grupos.length); grupos.push([]); }
      grupos[de.get(r)].push(i);
    }
    const etiquetas = new Array(n);
    grupos.forEach((g, k) => g.forEach(i => { etiquetas[i] = k; }));
    return { grupos, etiquetas };
  }

  /** Matriz cofenética: la altura a la que se unen por primera vez dos activos. */
  function cofenetica(Z, n) {
    const C = Array.from({ length: n }, () => new Array(n).fill(0)), miembros = Array.from({ length: n }, (_, i) => [i]);
    Z.forEach((z, k) => {
      const A = miembros[z[0]], B = miembros[z[1]];
      for (const i of A) for (const j of B) C[i][j] = C[j][i] = z[2];
      miembros[n + k] = A.concat(B);
    });
    return C;
  }

  /** Correlación de Pearson entre dos listas. Devuelve 0 si alguna no varía (no hay con qué correlacionar). */
  function pearson(x, y) {
    const n = x.length, mx = suma(x) / n, my = suma(y) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
    return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  }
  /** Correlación cofenética: cuánto respeta el árbol las distancias originales (1 = las respeta del todo). */
  function correlacionCofenetica(d, C) {
    const x = [], y = [], n = d.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { x.push(d[i][j]); y.push(C[i][j]); }
    return pearson(x, y);
  }

  /** Silueta media. Con un solo grupo o con un grupo por activo no está definida: se informa 0 y la página lo declara.
      Un grupo de un activo cuenta como 0 (convención de scikit-learn). */
  function silueta(d, etiquetas) {
    const n = d.length, k = Math.max.apply(null, etiquetas) + 1;
    if (k < 2 || k === n) return 0;
    let total = 0;
    for (let i = 0; i < n; i++) {
      const propios = [], otros = new Array(k).fill(0), cuenta = new Array(k).fill(0);
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        if (etiquetas[j] === etiquetas[i]) propios.push(d[i][j]); else { otros[etiquetas[j]] += d[i][j]; cuenta[etiquetas[j]]++; }
      }
      if (!propios.length) continue; // grupo unitario: aporta 0
      const a = suma(propios) / propios.length;
      let b = Infinity;
      for (let g = 0; g < k; g++) if (cuenta[g]) b = Math.min(b, otros[g] / cuenta[g]);
      total += (b - a) / Math.max(a, b);
    }
    return total / n;
  }

  /** Nivel de una métrica según UMBRALES: "bien" | "medio" | "alerta". */
  function nivel(clave, valor) {
    const u = UMBRALES[clave];
    const ok = (v, ref) => (u.dir > 0 ? v >= ref - TOL : v <= ref + TOL);
    return ok(valor, u.bien) ? "bien" : ok(valor, u.medio) ? "medio" : "alerta";
  }

  /** Subconjunto de activos con peso suficiente, con los pesos renormalizados (suman 1). */
  function seleccionar(tickers, pesos) {
    const idx = [];
    tickers.forEach((t, i) => { if ((pesos[t] || 0) >= PESO_MINIMO) idx.push(i); });
    if (idx.length < MIN_ACTIVOS) throw new Error("La cartera necesita al menos " + MIN_ACTIVOS + " activos con peso ≥ " + PESO_MINIMO);
    const total = suma(idx.map(i => pesos[tickers[i]]));
    return { idx, w: idx.map(i => pesos[tickers[i]] / total) };
  }

  /** Reporte completo de una cartera.
      mat = {tickers, correlacion, covarianza_anual} (archivo 04); pesos = {ticker: peso}, con cualquier escala (se renormaliza).
      Devuelve {tickers, pesos, Z, orden, cofenetica, cortes: {"0.3": {...}}, metricas, niveles}; metricas es el corte principal. */
  function analizar(mat, pesos, opciones) {
    const cortes = (opciones && opciones.cortes) || CORTES, principal = (opciones && opciones.principal) || CORTE_PRINCIPAL;
    const { idx, w } = seleccionar(mat.tickers, pesos), n = idx.length;
    const corr = idx.map(i => idx.map(j => mat.correlacion[i][j])), cov = idx.map(i => idx.map(j => mat.covarianza_anual[i][j]));
    const d = distanciaCorrelacion(corr), Z = enlace(d), C = cofenetica(Z, n), orden = ordenHojas(Z, n);
    const cof = correlacionCofenetica(d, C);
    // Razón de diversificación: promedio ponderado de volatilidades entre la volatilidad de la cartera
    const vol = cov.map((f, i) => Math.sqrt(f[i]));
    let varP = 0, num = 0, den = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      varP += w[i] * w[j] * cov[i][j];
      if (i !== j) { num += w[i] * w[j] * corr[i][j]; den += w[i] * w[j]; }
    }
    const dr = suma(w.map((x, i) => x * vol[i])) / Math.sqrt(varP), corrMedia = den > 0 ? num / den : 0;
    const porCorte = {};
    for (const h of cortes) {
      const { grupos, etiquetas } = cortar(Z, n, h);
      const pesosGrupo = grupos.map(g => suma(g.map(i => w[i]))), ordenados = pesosGrupo.slice().sort((a, b) => b - a);
      porCorte[String(h)] = {
        corte: h, k: grupos.length, grupos: grupos.map(g => g.map(i => mat.tickers[idx[i]])), pesosGrupo,
        enc: 1 / suma(pesosGrupo.map(p => p * p)), peso_mayor_grupo: ordenados[0], peso_2_mayores_grupos: suma(ordenados.slice(0, GRUPOS_MAYORES)),
        silueta: silueta(d, etiquetas)
      };
    }
    const base = porCorte[String(principal)];
    const metricas = {
      enc: base.enc, peso_mayor_grupo: base.peso_mayor_grupo, peso_2_mayores_grupos: base.peso_2_mayores_grupos,
      razon_diversificacion: dr, correlacion_media_ponderada: corrMedia, cofenetica: cof, silueta: base.silueta
    };
    const niveles = {};
    for (const m of METRICAS) niveles[m] = nivel(m, metricas[m]);
    return {
      tickers: idx.map(i => mat.tickers[i]), pesos: w, descartados: mat.tickers.filter((t, i) => !idx.includes(i) && (pesos[t] || 0) > 0),
      Z, orden, cofenetica: C, distancia: d, cortes: porCorte, principal, metricas, niveles
    };
  }

  /** Entre varias carteras ya analizadas, la más concentrada por grupos: la de menor ENC. */
  function masConcentrada(lista) {
    return lista.reduce((p, c) => (c.analisis.metricas.enc < p.analisis.metricas.enc ? c : p));
  }


  /* ───── Referencia ingenua: agrupar por sector (Tema 9) ───── */
  const PERMUTACIONES_SECTOR = 2000, SEMILLA_SECTOR = 2026;
  const c2 = x => x * (x - 1) / 2;

  /** Tabla de contingencia entre dos particiones (etiquetas cualesquiera). */
  function contingencia(a, b) {
    const ia = new Map(), ib = new Map(), celdas = new Map();
    a.forEach((x, i) => {
      if (!ia.has(x)) ia.set(x, ia.size);
      if (!ib.has(b[i])) ib.set(b[i], ib.size);
      const k = ia.get(x) + "|" + ib.get(b[i]);
      celdas.set(k, (celdas.get(k) || 0) + 1);
    });
    const fa = new Array(ia.size).fill(0), fb = new Array(ib.size).fill(0);
    a.forEach((x, i) => { fa[ia.get(x)]++; fb[ib.get(b[i])]++; });
    return { celdas: [...celdas.entries()].map(([k, n]) => ({ i: +k.split("|")[0], j: +k.split("|")[1], n })), fa, fb };
  }

  /** Índice de Rand ajustado (igual que scikit-learn): 1 = misma partición, 0 = lo esperable al azar. */
  function indiceRandAjustado(a, b) {
    const n = a.length, { celdas, fa, fb } = contingencia(a, b);
    const indice = suma(celdas.map(c => c2(c.n))), sa = suma(fa.map(c2)), sb = suma(fb.map(c2));
    const esperado = sa * sb / c2(n), maximo = (sa + sb) / 2;
    return maximo === esperado ? 1 : (indice - esperado) / (maximo - esperado);
  }

  /** Información mutua normalizada con la media aritmética de las entropías (igual que scikit-learn). */
  function informacionMutuaNormalizada(a, b) {
    const n = a.length, { celdas, fa, fb } = contingencia(a, b);
    const H = f => -suma(f.map(x => (x / n) * Math.log(x / n)));
    const ha = H(fa), hb = H(fb);
    if (ha === 0 && hb === 0) return 1;
    const mi = suma(celdas.map(c => (c.n / n) * Math.log((c.n * n) / (fa[c.i] * fb[c.j]))));
    return mi / ((ha + hb) / 2);
  }

  /** Compara los grupos del dendrograma, a cada corte, con los sectores. Probabilidad por azar: barajando los sectores,
      fracción de veces (con +1 en numerador y denominador) que el ARI iguala o supera al observado. Determinista (semilla). */
  function referenciaSector(corr, sectores, opciones) {
    const o = Object.assign({ cortes: CORTES, permutaciones: PERMUTACIONES_SECTOR, semilla: SEMILLA_SECTOR }, opciones || {});
    const n = sectores.length, Z = enlace(distanciaCorrelacion(corr)), azar = prng.crearPRNG(o.semilla);
    const resultados = o.cortes.map(h => {
      const etiquetas = cortar(Z, n, h).etiquetas, ari = indiceRandAjustado(sectores, etiquetas);
      let iguales = 0;
      for (let r = 0; r < o.permutaciones; r++) if (indiceRandAjustado(azar.barajar(sectores), etiquetas) >= ari - TOL) iguales++;
      return {
        corte: h, grupos: Math.max.apply(null, etiquetas) + 1, sectores: new Set(sectores).size,
        ari, nmi: informacionMutuaNormalizada(sectores, etiquetas), p_azar: (1 + iguales) / (1 + o.permutaciones)
      };
    });
    return { activos: n, permutaciones: o.permutaciones, semilla: o.semilla, resultados };
  }

  const api = {
    CORTES, CORTE_PRINCIPAL, PESO_MINIMO, MIN_ACTIVOS, GRUPOS_MAYORES, METRICAS, UMBRALES, distanciaCorrelacion, enlace, ordenHojas, cortar, cofenetica,
    correlacionCofenetica, pearson, silueta, nivel, seleccionar, analizar, masConcentrada,
    indiceRandAjustado, informacionMutuaNormalizada, referenciaSector
  };
  L.clustering = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : globalThis);
