/* Clustering de carteras (clustering_carteras.html) — Misión 4 del Tema 15.
   La persona elige una cartera (las cuatro del sistema, la de pesos iguales entre los 26 activos u otra que arma) y la
   envía al módulo: en el navegador se calcula, desde 04_matriz_correlacion_covarianza.json, la distancia de correlación,
   el dendrograma, los grupos y las métricas (js/lib/clustering.js), y se muestra el reporte con la lectura de cada una.
   Estructura igual a js/clasificacion.js: modelo de vista puro + pintado + EIA.modulo. Ninguna cifra está escrita aquí. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const K = (global.EIALib && global.EIALib.clustering) || require("./lib/clustering.js");
  const ARCHIVOS = { c04: "04_matriz_correlacion_covarianza.json", c07: "07_optimizador_markowitz_nsga.json", c08: "08_portafolios_3_niveles_riesgo.json", c13: "13_patrones_y_parametros.json" };
  const ARCHIVO_CONTRATO = "13_clustering_carteras.json", PESO_TOTAL = 1; // los pesos de una cartera se normalizan para sumar 1
  const ALFA_SECTOR = 0.05; // por debajo de este valor el acuerdo con el sector se declara mayor que el azar
  const ID_IGUAL = "uniforme_26", ID_PROPIA = "propia", ID_DEFECTO = "conservador";
  const COMPARADAS = ["conservador", "moderado", "agresivo", "markowitz"]; // «Comparar las 4 carteras»; la de pesos iguales va de referencia
  const SIMBOLO_NIVEL = { bien: "✔", medio: "◐", alerta: "✖" }; // palabra + símbolo, nunca solo color (▲/▼ quedan para SUBE/BAJA)

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  /** Las carteras que el sistema ya genera (archivos 07 y 08) más la de pesos iguales: [{id, pesos: {ticker: peso}}]. */
  function carterasDelSistema(c07, c08, tickers) {
    const lista = [];
    for (const nivel of ["Conservador", "Moderado", "Agresivo"]) {
      const n = c08.niveles.find(x => x.nivel === nivel);
      if (n) lista.push({ id: nivel.toLowerCase(), pesos: n.pesos });
    }
    const mk = c07.markowitz_elegibles.reduce((mejor, c) => (c.sharpe > mejor.sharpe ? c : mejor));
    lista.push({ id: "markowitz", pesos: mk.pesos, sharpe: mk.sharpe });
    lista.push({ id: ID_IGUAL, pesos: Object.fromEntries(tickers.map(t => [t, 1 / tickers.length])) });
    return lista;
  }

  /** Analiza cada cartera; las que no se pueden analizar (menos de 3 activos con peso) quedan con error en vez de analisis. */
  function analizarCarteras(mat, carteras) {
    return carteras.map(c => {
      try { return Object.assign({}, c, { analisis: K.analizar(mat, c.pesos) }); }
      catch (e) { return Object.assign({}, c, { analisis: null, error: e.message }); }
    });
  }

  /** Posiciones del dendrograma: hojas en el orden del árbol y cada unión como una «U» (xa, ha, xb, hb, altura).
      grupo = número del grupo (1, 2, …) de las uniones que quedan bajo el corte, o 0 si están por encima. */
  function trazosDendrograma(A, corte) {
    const n = A.tickers.length, Z = A.Z, x = new Array(n + Z.length), y = new Array(n + Z.length).fill(0);
    A.orden.forEach((i, pos) => { x[i] = pos; });
    const grupoDe = new Map();
    A.cortes[String(corte)].grupos.forEach((g, k) => g.forEach(t => grupoDe.set(t, k + 1)));
    const hoja = A.orden.map(i => A.tickers[i]);
    const uniones = Z.map((z, k) => {
      const [a, b, h] = z;
      x[n + k] = (x[a] + x[b]) / 2; y[n + k] = h;
      const bajo = h <= corte + 1e-12, g = bajo ? grupoDe.get(primeraHoja(Z, n, n + k, A.tickers)) : 0;
      return { xa: x[a], ha: y[a], xb: x[b], hb: y[b], h, grupo: g || 0 };
    });
    return { hojas: hoja.map(t => ({ ticker: t, grupo: grupoDe.get(t) })), uniones };
  }
  function primeraHoja(Z, n, nodo, tickers) { while (nodo >= n) nodo = Z[nodo - n][0]; return tickers[nodo]; }

  /** Cifra y nivel de cada métrica, listos para mostrar: [{clave, valor, nivel}]. */
  function filasMetricas(A) { return K.METRICAS.map(clave => ({ clave, valor: A.metricas[clave], nivel: A.niveles[clave] })); }

  /** Contrato 13_clustering_carteras.json (docs/CONTRATO_DATOS.md §10). t = EIA.t para la lectura de cada métrica. */
  function construirContrato(lista, ctx, t) {
    const pct = ctx.pct, num = ctx.num;
    return {
      version_contrato: "1.0.0", generado_en: ctx.generado, fecha_corte: ctx.corte, semilla: 2026, cortes: K.CORTES.slice(), corte_principal: K.CORTE_PRINCIPAL,
      metodo: { distancia: "sqrt(0,5·(1−correlación))", enlace: "promedio", peso_minimo_activo: K.PESO_MINIMO, fuente: "04_matriz_correlacion_covarianza.json" },
      carteras: lista.filter(c => c.analisis).map(c => {
        const A = c.analisis;
        return {
          id: c.id, pesos: Object.fromEntries(A.tickers.map((tk, i) => [tk, A.pesos[i]])), metricas: Object.assign({}, A.metricas), niveles: Object.assign({}, A.niveles),
          lectura: Object.fromEntries(K.METRICAS.map(m => [m, textoLectura(t, m, A, pct, num)])),
          grupos: Object.fromEntries(K.CORTES.map(h => [String(h), A.cortes[String(h)].grupos])),
          sensibilidad: Object.fromEntries(K.CORTES.map(h => { const c2 = A.cortes[String(h)]; return [String(h), { k: c2.k, enc: c2.enc, peso_mayor_grupo: c2.peso_mayor_grupo, peso_2_mayores_grupos: c2.peso_2_mayores_grupos, silueta: c2.silueta }]; }))
        };
      }),
      aviso: t("clustering_carteras.aviso_educativo")
    };
  }

  /** Lectura de una métrica: qué significa con esta cifra y qué nivel tiene. */
  function textoLectura(t, clave, A, pct, num) {
    const u = K.UMBRALES[clave], base = A.cortes[String(A.principal)];
    const f = v => (["peso_mayor_grupo", "peso_2_mayores_grupos"].includes(clave) ? pct(v) : num(v));
    return t("clustering_carteras.lec." + clave, { v: f(A.metricas[clave]), k: base.k, n: A.tickers.length, bien: f(u.bien), medio: f(u.medio) }) + " " + t("clustering_carteras.lec_nivel." + A.niveles[clave]);
  }

  const Clustering = { carterasDelSistema, analizarCarteras, trazosDendrograma, filasMetricas, construirContrato, textoLectura, SIMBOLO_NIVEL, ID_IGUAL, ID_PROPIA };
  if (typeof module !== "undefined" && module.exports) module.exports = Clustering;
  if (typeof document === "undefined") return;
  global.ClusteringCarteras = Clustering;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $, $$ } = comun, esc = EIA.esc;
  /** Cifras que los textos reciben como parámetros {nNN} (los diccionarios no llevan cifras): todas salen de constantes o de los datos. */
  const numeros = () => ({
    n1: EIA.fmt.ent(PESO_TOTAL), n2: EIA.fmt.ent(K.GRUPOS_MAYORES), n3: EIA.fmt.ent(K.MIN_ACTIVOS), n4: EIA.fmt.ent(COMPARADAS.length),
    n26: EIA.fmt.ent(D ? D.mat.tickers.length : 0), n100: EIA.fmt.ent(PESO_TOTAL * 100), n04: ARCHIVOS.c04.slice(0, 2), n13: ARCHIVO_CONTRATO.slice(0, 2)
  });
  const t = (k, p) => EIA.t(k, Object.assign(numeros(), p));
  const num = (v, d) => EIA.fmt.num(v, d == null ? 2 : d);
  const pct = (fraccion, d) => EIA.fmt.pct(fraccion * 100, d == null ? 1 : d, { signo: false });
  const nombreCartera = id => t("clustering_carteras.cartera." + id);
  const conNivel = nivel => SIMBOLO_NIVEL[nivel] + " " + t("clustering_carteras.nivel." + nivel);
  const valorMetrica = (clave, v) => (clave === "peso_mayor_grupo" || clave === "peso_2_mayores_grupos" ? pct(v) : num(v));
  const leer = (A, clave) => textoLectura(t, clave, A, pct, num);

  let D = null, carteras = [], elegida = ID_DEFECTO, corteVista = String(K.CORTE_PRINCIPAL), abierto = null, comparando = false, enlazado = false;
  const propia = { incluidos: new Set(), pesos: {} }; // la cartera que arma la persona: marcas y pesos en %
  const ruta = EIA.ruta.vista("clustering_carteras", { cartera: ID_DEFECTO, corte: String(K.CORTE_PRINCIPAL) }, "cartera");

  function pesosPropios() {
    return Object.fromEntries(D.mat.tickers.filter(tk => propia.incluidos.has(tk)).map(tk => [tk, Math.max(0, Number(propia.pesos[tk]) || 0)]));
  }
  function carteraPropia() {
    const pesos = pesosPropios();
    return analizarCarteras(D.mat, [{ id: ID_PROPIA, pesos }])[0];
  }
  const buscar = id => (id === ID_PROPIA ? carteraPropia() : carteras.find(c => c.id === id));

  function leerVista() {
    const r = ruta.leer();
    elegida = [...carteras.map(c => c.id), ID_PROPIA].includes(r.cartera) ? r.cartera : ID_DEFECTO;
    corteVista = K.CORTES.map(String).includes(r.corte) ? r.corte : String(K.CORTE_PRINCIPAL);
  }

  function pintarFicha() {
    EIA.ui.fichaIA($("#ficha"), {
      que_hace: t("clustering_carteras.ficha_que_hace", { n: D.mat.tickers.length }),
      que_tan_bien: t("clustering_carteras.ficha_que_tan_bien", { silueta: num(K.UMBRALES.silueta.medio), cof: num(K.UMBRALES.cofenetica.bien) }),
      por_que: t("clustering_carteras.ficha_por_que"),
      controlas: t("clustering_carteras.ficha_controlas", { c1: num(K.CORTES[0], 1), c2: num(K.CORTES[1], 1), c3: num(K.CORTES[2], 1) }),
      ignorar: t("clustering_carteras.ficha_ignorar")
    });
  }

  /* ───── 1. Lista de carteras ───── */
  function pintarLista() {
    const filas = carteras.concat([carteraPropia()]);
    const cuerpo = filas.map(c => {
      const A = c.analisis, id = c.id, marcada = id === elegida, desactivada = !A;
      return `<tr><th scope="row" class="l"><label class="casilla"><input type="radio" name="cartera" value="${esc(id)}"${marcada ? " checked" : ""}${desactivada ? " disabled" : ""}> ${esc(nombreCartera(id))}</label></th>
<td>${A ? esc(EIA.fmt.ent(A.tickers.length)) : "—"}</td><td>${A ? esc(pct(Math.max.apply(null, A.pesos))) : "—"}</td>${
        desactivada ? `<td class="l mut">${esc(t("clustering_carteras.propia_incompleta", { min: K.MIN_ACTIVOS }))}</td>` : `<td class="l mut">${esc(t("clustering_carteras.fila_" + (id === ID_PROPIA ? "propia" : "sistema")))}</td>`}</tr>`;
    }).join("");
    $("#lista-carteras").innerHTML = `<div class="tw" role="region" tabindex="0" aria-label="${esc(t("clustering_carteras.tabla_carteras_caption"))}"><table id="tabla-carteras"><caption class="sr">${esc(t("clustering_carteras.tabla_carteras_caption"))}</caption>
<thead><tr><th scope="col" class="l">${esc(t("clustering_carteras.col_cartera"))}</th><th scope="col">${esc(t("clustering_carteras.col_activos"))}</th><th scope="col">${esc(t("clustering_carteras.col_mayor_peso"))}</th><th scope="col" class="l">${esc(t("clustering_carteras.col_origen"))}</th></tr></thead><tbody>${cuerpo}</tbody></table></div>`;
  }

  /* ───── Editor de la cartera propia ───── */
  function repartirIguales() {
    const marcados = D.mat.tickers.filter(tk => propia.incluidos.has(tk));
    D.mat.tickers.forEach(tk => { propia.pesos[tk] = propia.incluidos.has(tk) ? 100 / marcados.length : 0; });
  }
  function pintarEditor() {
    const nombres = new Map(D.universo.map(a => [a.ticker, a]));
    const cuerpo = D.mat.tickers.map(tk => {
      const on = propia.incluidos.has(tk), a = nombres.get(tk);
      return `<tr><th scope="row" class="l"><label class="casilla"><input type="checkbox" data-incluir="${esc(tk)}"${on ? " checked" : ""}> <strong>${esc(tk)}</strong> <span class="mut">${esc(a ? a.nombre : "")}</span></label></th>
<td><label class="sr" for="peso-${esc(tk)}">${esc(t("clustering_carteras.peso_de", { ticker: tk }))}</label><input type="number" id="peso-${esc(tk)}" data-peso="${esc(tk)}" min="0" max="100" step="0.1" value="${on ? Number(propia.pesos[tk] || 0).toFixed(1) : ""}"${on ? "" : " disabled"}></td></tr>`;
    }).join("");
    $("#editor").innerHTML = `<div class="tw" role="region" tabindex="0" aria-label="${esc(t("clustering_carteras.editor_caption"))}"><table><caption class="sr">${esc(t("clustering_carteras.editor_caption"))}</caption>
<thead><tr><th scope="col" class="l">${esc(t("clustering_carteras.col_activo"))}</th><th scope="col">${esc(t("clustering_carteras.col_peso"))}</th></tr></thead><tbody>${cuerpo}</tbody></table></div>`;
    pintarEstadoEditor();
  }
  function pintarEstadoEditor() {
    const n = propia.incluidos.size, suma = Object.values(pesosPropios()).reduce((a, b) => a + b, 0);
    $("#estado-editor").textContent = n < K.MIN_ACTIVOS ? t("clustering_carteras.estado_pocos", { n, min: K.MIN_ACTIVOS }) : t("clustering_carteras.estado_editor", { n, suma: num(suma, 1) });
  }

  /* ───── 2. Reporte de una cartera ───── */
  function textoGrupos(A, h) {
    return A.cortes[String(h)].grupos.map((g, k) => t("clustering_carteras.grupo_n", { n: k + 1 }) + ": " + g.join(", ")).join("; ");
  }

  function pintarReporte() {
    const caja = $("#reporte");
    const c = abierto && buscar(abierto);
    if (!c || !c.analisis) { caja.hidden = true; caja.innerHTML = ""; return; }
    const A = c.analisis;
    caja.hidden = false;
    const filas = filasMetricas(A);
    caja.innerHTML = `<h2 id="h-reporte">${esc(t("clustering_carteras.reporte_titulo", { cartera: nombreCartera(c.id) }))}</h2>
<p>${esc(t("clustering_carteras.reporte_intro", { n: A.tickers.length, corte: num(A.principal, 1), k: A.cortes[String(A.principal)].k, fecha: EIA.fmt.fecha(D.corte, "larga") }))}</p>
<p class="mut">${esc(t("clustering_carteras.metodo"))}</p>${A.descartados.length ? `<p class="mut">${esc(t("clustering_carteras.descartados", { lista: A.descartados.join(", "), min: pct(K.PESO_MINIMO) }))}</p>` : ""}
<div id="tabla-metricas"></div>
<div id="sensibilidad"></div>
<h3>${esc(t("clustering_carteras.dendro_titulo"))}</h3>
<div id="corte-seg"></div>
<div id="dendrograma"></div>
<div id="tabla-grupos"></div>
<p class="acciones"><button type="button" class="btn" data-descargar="txt">${esc(t("clustering_carteras.descargar_txt"))}</button> <button type="button" class="btn" data-descargar="json">${esc(t("clustering_carteras.exportar_json"))}</button></p>
<p class="aviso-edu" role="note">${esc(t("clustering_carteras.aviso_educativo"))}</p>`;
    EIA.ui.tabla($("#tabla-metricas"), {
      id: "metricas", titulo: t("clustering_carteras.tabla_metricas_caption", { cartera: nombreCartera(c.id), corte: num(A.principal, 1) }),
      columnas: [
        { clave: "metrica", titulo: t("clustering_carteras.col_metrica"), tipo: "texto", valor: f => t("clustering_carteras.m." + f.clave), fmt: (v, f) => `${esc(v)}<br><span class="mut">${esc(t("clustering_carteras.d." + f.clave))}</span>` },
        { clave: "valor", titulo: t("clustering_carteras.col_valor"), tipo: "num", fmt: (v, f) => esc(valorMetrica(f.clave, v)) },
        { clave: "nivel", titulo: t("clustering_carteras.col_nivel"), tipo: "texto", fmt: v => esc(conNivel(v)) },
        { clave: "lectura", titulo: t("clustering_carteras.col_lectura"), tipo: "texto", valor: f => leer(A, f.clave), fmt: v => esc(v) }
      ],
      filas, claveFila: f => f.clave
    });
    EIA.ui.tabla($("#sensibilidad"), {
      id: "sensibilidad-tabla", titulo: t("clustering_carteras.sens_caption"),
      columnas: [
        { clave: "corte", titulo: t("clustering_carteras.col_corte"), tipo: "texto", valor: f => num(f.corte, 1), fmt: v => esc(v) },
        { clave: "k", titulo: t("clustering_carteras.col_k"), tipo: "num", fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "enc", titulo: t("clustering_carteras.m.enc"), tipo: "num", fmt: v => esc(num(v)) },
        { clave: "peso_mayor_grupo", titulo: t("clustering_carteras.m.peso_mayor_grupo"), tipo: "num", fmt: v => esc(pct(v)) },
        { clave: "peso_2_mayores_grupos", titulo: t("clustering_carteras.m.peso_2_mayores_grupos"), tipo: "num", fmt: v => esc(pct(v)) },
        { clave: "silueta", titulo: t("clustering_carteras.m.silueta"), tipo: "num", fmt: v => esc(num(v)) }
      ],
      filas: K.CORTES.map(h => A.cortes[String(h)]), claveFila: f => String(f.corte)
    });
    EIA.ui.segmentado($("#corte-seg"), {
      etiqueta: t("clustering_carteras.corte_rotulo"), valor: corteVista,
      opciones: K.CORTES.map(h => [String(h), t("clustering_carteras.corte_opcion", { h: num(h, 1) })]),
      alCambiar(v) { corteVista = v; ruta.escribir({ corte: v }); pintarDendrograma(A); }
    });
    pintarDendrograma(A);
  }

  function pintarDendrograma(A) {
    const h = Number(corteVista), tr = trazosDendrograma(A, h), n = tr.hojas.length, grupos = A.cortes[corteVista];
    const etiqueta = hj => t("clustering_carteras.etiqueta_hoja", { g: hj.grupo, ticker: hj.ticker }); // «G1 AAPL»: el grupo va también en palabras
    const resumen = () => t("clustering_carteras.grafico_resumen", { n, k: grupos.k, corte: num(h, 1), grupos: textoGrupos(A, corteVista) });
    EIA.ui.grafico($("#dendrograma"), {
      id: "dendro", alto: 420, titulo: t("clustering_carteras.grafico_titulo", { cartera: nombreCartera(abierto), corte: num(h, 1) }),
      resumen,
      opciones: c => ({
        textStyle: { color: c.fg },
        grid: { left: 64, right: 16, top: 28, bottom: 92 },
        tooltip: { trigger: "item", formatter: p => (p.seriesType === "custom" ? esc(t("clustering_carteras.tt_union", { h: num(p.value[4], 2) })) : "") },
        xAxis: { type: "category", data: tr.hojas.map(etiqueta), axisLabel: { color: c.fg, rotate: 60, interval: 0 }, axisLine: { lineStyle: { color: c.bd } }, axisTick: { alignWithLabel: true } },
        yAxis: { type: "value", min: 0, max: 1, name: t("clustering_carteras.eje_distancia"), nameLocation: "middle", nameGap: 42, nameTextStyle: { color: c.mut }, axisLabel: { color: c.mut }, splitLine: { lineStyle: { color: c.bd } } },
        series: [
          { type: "custom", name: t("clustering_carteras.serie_arbol"), data: tr.uniones.map(u => [u.xa, u.ha, u.xb, u.hb, u.h, u.grupo]), encode: { x: [0, 2], y: [1, 3, 4] },
            renderItem: (params, api) => {
              const v = i => api.value(i), g = v(5), color = g ? c.serie[(g - 1) % c.serie.length] : c.mut;
              return { type: "polyline", shape: { points: [api.coord([v(0), v(1)]), api.coord([v(0), v(4)]), api.coord([v(2), v(4)]), api.coord([v(2), v(3)])] }, style: { fill: null, stroke: color, lineWidth: 2.5 } };
            } },
          { type: "line", name: t("clustering_carteras.serie_corte"), data: tr.hojas.map(() => h), showSymbol: false, silent: true, lineStyle: { type: "dashed", width: 1.5, color: c.warn }, itemStyle: { color: c.warn },
            endLabel: { show: true, color: c.warn, formatter: () => t("clustering_carteras.serie_corte") } }
        ]
      }),
      // Alternativa en tabla: el árbol se lee como grupos con sus activos y su peso
      tabla: () => ({
        titulo: t("clustering_carteras.grupos_caption", { corte: num(h, 1) }),
        columnas: [
          { clave: "grupo", titulo: t("clustering_carteras.col_grupo"), tipo: "texto", fmt: v => esc(t("clustering_carteras.grupo_n", { n: v })) },
          { clave: "activos", titulo: t("clustering_carteras.col_activos_grupo"), tipo: "texto", fmt: v => esc(v.join(", ")) },
          { clave: "peso", titulo: t("clustering_carteras.col_peso_grupo"), tipo: "num", fmt: v => esc(pct(v)) }
        ],
        filas: grupos.grupos.map((g, k) => ({ grupo: k + 1, activos: g, peso: grupos.pesosGrupo[k] })), claveFila: f => f.grupo
      })
    });
    EIA.ui.tabla($("#tabla-grupos"), {
      id: "grupos-tabla", titulo: t("clustering_carteras.grupos_caption", { corte: num(h, 1) }),
      columnas: [
        { clave: "grupo", titulo: t("clustering_carteras.col_grupo"), tipo: "texto", fmt: v => esc(t("clustering_carteras.grupo_n", { n: v })) },
        { clave: "activos", titulo: t("clustering_carteras.col_activos_grupo"), tipo: "texto", fmt: v => esc(v.join(", ")) },
        { clave: "peso", titulo: t("clustering_carteras.col_peso_grupo"), tipo: "num", fmt: v => esc(pct(v)) }
      ],
      filas: grupos.grupos.map((g, k) => ({ grupo: k + 1, activos: g, peso: grupos.pesosGrupo[k] })), claveFila: f => f.grupo
    });
  }

  /* ───── 3. Comparación ───── */
  function pintarComparacion() {
    const caja = $("#comparacion");
    if (!comparando) { caja.hidden = true; caja.innerHTML = ""; return; }
    const lista = COMPARADAS.map(id => carteras.find(c => c.id === id)).concat(carteras.filter(c => c.id === ID_IGUAL)).filter(c => c && c.analisis);
    const cuatro = lista.filter(c => c.id !== ID_IGUAL), peor = K.masConcentrada(cuatro), mt = peor.analisis.metricas;
    caja.hidden = false;
    caja.innerHTML = `<h2 id="h-comparacion">${esc(t("clustering_carteras.comparar_titulo"))}</h2>
<p>${esc(t("clustering_carteras.comparar_conclusion", { cartera: nombreCartera(peor.id), enc: num(mt.enc), pmax: pct(mt.peso_mayor_grupo), p2: pct(mt.peso_2_mayores_grupos), k: peor.analisis.cortes[String(peor.analisis.principal)].k }))}</p>
<div id="tabla-comparacion"></div><p class="mut">${esc(t("clustering_carteras.comparar_referencia", { cartera: nombreCartera(ID_IGUAL) }))}</p>`;
    EIA.ui.tabla($("#tabla-comparacion"), {
      id: "comparacion-tabla", titulo: t("clustering_carteras.comparar_caption", { corte: num(K.CORTE_PRINCIPAL, 1) }),
      columnas: [{ clave: "metrica", titulo: t("clustering_carteras.col_metrica"), tipo: "texto", valor: f => t("clustering_carteras.m." + f), fmt: v => esc(v) }].concat(lista.map(c => ({
        clave: c.id, titulo: nombreCartera(c.id), tipo: "num", valor: f => f, fmt: (f, fila) => esc(valorMetrica(f, c.analisis.metricas[f]) + " " + SIMBOLO_NIVEL[c.analisis.niveles[f]] + " " + t("clustering_carteras.nivel." + c.analisis.niveles[f]))
      }))),
      filas: K.METRICAS, claveFila: f => f
    });
  }

  /* ───── Descargas ───── */
  function descargar(nombre, contenido, tipo) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo + ";charset=utf-8" })), a = document.createElement("a");
    a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000); // se genera en el navegador: no se envía nada a ningún servidor
  }
  const hoy = () => new Date().toISOString().slice(0, 10);
  function textoReporte(c) {
    const A = c.analisis, linea = (k, p) => t(k, p);
    const sens = K.CORTES.map(h => { const s = A.cortes[String(h)]; return `  ${t("clustering_carteras.corte_opcion", { h: num(h, 1) })}: ${t("clustering_carteras.txt_sens", { k: s.k, enc: num(s.enc), pmax: pct(s.peso_mayor_grupo), p2: pct(s.peso_2_mayores_grupos), sil: num(s.silueta) })}`; });
    return [
      t("clustering_carteras.reporte_titulo", { cartera: nombreCartera(c.id) }), "",
      linea("clustering_carteras.txt_fecha", { fecha: hoy() }), linea("clustering_carteras.txt_corte", { corte: D.corte }), linea("clustering_carteras.txt_modo", { modo: EIA.modo() }), "",
      t("clustering_carteras.metodo"), "", t("clustering_carteras.tabla_metricas_caption", { cartera: nombreCartera(c.id), corte: num(A.principal, 1) }),
      ...filasMetricas(A).map(f => `- ${t("clustering_carteras.m." + f.clave)}: ${valorMetrica(f.clave, f.valor)} [${conNivel(f.nivel)}]. ${leer(A, f.clave)}`), "",
      t("clustering_carteras.sens_caption"), ...sens, "",
      t("clustering_carteras.grupos_caption", { corte: num(A.principal, 1) }), textoGrupos(A, String(A.principal)), "",
      t("clustering_carteras.aviso_educativo"), ""
    ].join("\n");
  }
  function exportarReporte(c) {
    descargar(`clustering_${c.id}_${hoy()}_corte-${D.corte}.txt`, textoReporte(c), "text/plain");
    EIA.ui.anunciar(t("clustering_carteras.descargado"));
  }
  function exportarContrato() {
    const todas = carteras.concat(abierto === ID_PROPIA && carteraPropia().analisis ? [carteraPropia()] : []);
    const doc = construirContrato(todas, { corte: D.corte, generado: new Date().toISOString(), pct: v => pct(v), num: v => num(v) }, t);
    descargar(ARCHIVO_CONTRATO, JSON.stringify(doc, null, 2), "application/json");
    EIA.ui.anunciar(t("clustering_carteras.exportado", { n: doc.carteras.length }));
  }

  /* ───── Eventos y arranque ───── */
  function enviar() {
    const c = buscar(elegida);
    if (!c || !c.analisis) { EIA.ui.anunciar(t("clustering_carteras.propia_incompleta", { min: K.MIN_ACTIVOS })); return; }
    abierto = elegida;
    pintarReporte();
    EIA.ui.anunciar(t("clustering_carteras.enviado", { cartera: nombreCartera(elegida) }));
    $("#reporte").scrollIntoView({ block: "start", behavior: EIA.movimientoReducido() ? "auto" : "smooth" });
  }
  function enlazar() {
    if (enlazado) return;
    enlazado = true;
    const main = $("main");
    main.addEventListener("click", e => {
      if (e.target.closest("#enviar")) enviar();
      else if (e.target.closest("#comparar")) { comparando = true; pintarComparacion(); $("#comparacion").scrollIntoView({ block: "start" }); }
      else if (e.target.closest("#repartir")) { repartirIguales(); pintarEditor(); pintarLista(); }
      else if (e.target.closest("#limpiar")) { propia.incluidos.clear(); propia.pesos = {}; pintarEditor(); pintarLista(); }
      else if (e.target.closest('[data-descargar="txt"]')) { const c = buscar(abierto); if (c && c.analisis) exportarReporte(c); }
      else if (e.target.closest('[data-descargar="json"]')) exportarContrato();
    });
    main.addEventListener("change", e => {
      const el = e.target;
      if (el.name === "cartera") { elegida = el.value; ruta.escribir({ cartera: elegida }); }
      else if (el.dataset.incluir) {
        if (el.checked) propia.incluidos.add(el.dataset.incluir); else propia.incluidos.delete(el.dataset.incluir);
        repartirIguales(); pintarEditor(); pintarLista();
        $$("[data-incluir]").find(x => x.dataset.incluir === el.dataset.incluir).focus();
      } else if (el.dataset.peso) {
        propia.pesos[el.dataset.peso] = Number(el.value) || 0;
        pintarEstadoEditor(); pintarLista();
        if (abierto === ID_PROPIA) pintarReporte();
      }
    });
  }

  /** Textos con cifras: no pueden ir en el HTML con data-i18n porque reciben parámetros. */
  function pintarTextosFijos() {
    $("#carteras-ayuda").textContent = t("clustering_carteras.carteras_ayuda");
    $("#armar-ayuda").textContent = t("clustering_carteras.armar_ayuda");
    $("#comparar").textContent = t("clustering_carteras.comparar");
  }

  /** Referencia ingenua (Tema 9): ¿los grupos del dendrograma son solo los sectores? Se calcula con la matriz cargada. */
  function pintarSector() {
    const sector = Object.fromEntries(D.universo.map(a => [a.ticker, a.sector]));
    const caja = $("#sector");
    if (D.mat.tickers.some(tk => !sector[tk])) { caja.hidden = true; return; }
    const R = K.referenciaSector(D.mat.correlacion, D.mat.tickers.map(tk => sector[tk]));
    const P = R.resultados.find(r => r.corte === K.CORTE_PRINCIPAL);
    const mejorQueAzar = P.ari > 0 && P.p_azar < ALFA_SECTOR;
    caja.hidden = false;
    caja.innerHTML = `<h2 id="h-sector">${esc(t("clustering_carteras.sector_titulo"))}</h2>
<p>${esc(t("clustering_carteras.sector_intro", { n: R.activos }))}</p>
<div id="tabla-sector"></div>
<p>${esc(t("clustering_carteras.sector_lectura", { corte: num(P.corte, 1), k: P.grupos, s: P.sectores, ari: num(P.ari, 3), nmi: num(P.nmi, 3), p: num(P.p_azar, 3) }))} ${esc(t(mejorQueAzar ? "clustering_carteras.sector_mejor" : "clustering_carteras.sector_azar"))}</p>
<p class="mut">${esc(t("clustering_carteras.sector_nota", { barajadas: EIA.fmt.ent(R.permutaciones), semilla: String(R.semilla) }))}</p>`;
    EIA.ui.tabla($("#tabla-sector"), {
      id: "sector-tabla", titulo: t("clustering_carteras.sector_caption"),
      columnas: [
        { clave: "corte", titulo: t("clustering_carteras.col_corte"), tipo: "texto", valor: f => num(f.corte, 1), fmt: v => esc(v) },
        { clave: "grupos", titulo: t("clustering_carteras.col_k"), tipo: "num", fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "sectores", titulo: t("clustering_carteras.col_sectores"), tipo: "num", fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "ari", titulo: t("clustering_carteras.col_ari"), tipo: "num", fmt: v => esc(num(v, 3)) },
        { clave: "nmi", titulo: t("clustering_carteras.col_nmi"), tipo: "num", fmt: v => esc(num(v, 3)) },
        { clave: "p_azar", titulo: t("clustering_carteras.col_azar"), tipo: "num", fmt: v => esc(num(v, 3)) }
      ],
      filas: R.resultados, claveFila: f => String(f.corte)
    });
  }

  function pintarHonestidad() {
    $("#honestidad").innerHTML = `<h2>${esc(t("clustering_carteras.honestidad_titulo"))}</h2>
<p>${esc(t("clustering_carteras.honestidad_p1", { sil: num(K.UMBRALES.silueta.medio), bien: num(K.UMBRALES.silueta.bien) }))}</p>
<p>${esc(t("clustering_carteras.honestidad_p2"))}</p>
<p>${esc(t("clustering_carteras.honestidad_p3", { min: pct(K.PESO_MINIMO), cortes: K.CORTES.map(h => num(h, 1)).join(" / ") }))}</p>`;
  }

  function pintar(datos) {
    D = datos;
    carteras = analizarCarteras(D.mat, carterasDelSistema(D.c07, D.c08, D.mat.tickers));
    leerVista();
    enlazar();
    pintarTextosFijos();
    pintarFicha();
    pintarLista();
    pintarEditor();
    pintarReporte();
    pintarComparacion();
    pintarSector();
    pintarHonestidad();
  }

  EIA.modulo({
    id: "clustering_carteras",
    async cargar() {
      const [mat, c07, c08, c13, universo] = await EIA.todos([EIA.datos(ARCHIVOS.c04), EIA.datos(ARCHIVOS.c07), EIA.datos(ARCHIVOS.c08), EIA.datos(ARCHIVOS.c13), EIA.universo()]);
      return { mat, c07, c08, universo, corte: c13.fecha_ancla_precios };
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
