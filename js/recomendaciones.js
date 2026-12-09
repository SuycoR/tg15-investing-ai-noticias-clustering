/* Recomendaciones (recomendaciones.html) — Spec W14 G.4, bloque nuevo. Una sugerencia EDUCATIVA por activo, con la regla
   a la vista, sus señales en conflicto y la decisión en manos de la persona (aceptar o descartar, con deshacer).
   Regla declarada en pantalla: tres señales direccionales y gana la que sostengan 2 de 3, siempre SUBE ▲ o BAJA ▼:
     1) consenso de los clasificadores (05): más votos SUBE que BAJA (empate: probabilidad media ≥ EIA.K.UMBRAL_SENAL);
     2) regresión a 30 sesiones (06): la mediana del ensamble frente al último precio;
     3) tendencia del último mes (10): variación de 1 mes mayor que cero.
   Fuerza: alta si coinciden las tres y la banda p10–p90 no incluye el precio actual; media si coinciden tres con la
   banda que lo incluye, o dos sin ella; baja si coinciden dos y la banda incluye el precio.
   Con la señal de texto (12_senal_texto.json, solo en datos reales) hay una CUARTA señal y otra regla escrita (Tema 15, Misión 3):
     SUBE con 3 o más votos SUBE de 4, BAJA con 1 o menos, y con 2 contra 2 desempatan los clasificadores. La fuerza es cuántas
     de las 4 señales apoyan la dirección final. La prueba de permutación baraja la señal de texto entre los activos y cuenta
     cuántas recomendaciones cambiaría un texto sin relación con el activo, para saber si el cambio observado supera al azar.
   El perfil de riesgo (Perfil) solo agrega una advertencia por volatilidad; nunca cambia la dirección. Los umbrales se
   derivan del universo (tercios de la volatilidad anual del archivo 10) y se muestran con su cifra.
   Estructura del módulo de referencia (js/clasificacion.js): modelo de vista puro + pintado + EIA.modulo. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const E = (global.EIALib && global.EIALib.estadistica) || require("./lib/estadistica.js");
  const ARCHIVOS = { c10: "10_dashboard_mercado.json", c05: "05_clasificadores_binarios.json", c06: "06_regresores_precio_30d.json" };
  const SENALES = ["clasificadores", "regresion", "tendencia"];
  const ARCHIVO_SENAL = { clasificadores: "05", regresion: "06", tendencia: "10" };
  const FUERZAS = ["alta", "media", "baja"];
  const ESTADOS = ["pendientes", "aceptadas", "descartadas"];
  const ARCHIVO_TEXTO = "12_senal_texto.json";
  const BARAJADAS = 2000;     // barajadas de la prueba de permutación (Tema 15, Misión 3, parte A)
  const ALFA = 0.05;          // convención del módulo: la permutación «supera al azar» con probabilidad ≤ ALFA
  const NUM_SENALES = 4;      // clasificadores, regresión, tendencia y texto
  const VOTOS_PARA_SUBIR = 3; // de 4 señales; con 1 o menos gana BAJA y con 2 contra 2 desempatan los clasificadores
  const prng = (global.EIALib && global.EIALib.prng) || require("./lib/prng.js");

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  const ultimo = a => a[a.length - 1];
  /** Las tres señales de un activo, en el orden de SENALES; cada una es null si su archivo no trae el activo. */
  function senales(ticker, c05, c06, c10) {
    const p = c05 && c05.predicciones && c05.predicciones[ticker];
    const r = c06 && c06.predicciones && c06.predicciones[ticker];
    const a = (c10 || []).find(x => x.ticker === ticker);
    const clasif = p ? {
      id: "clasificadores", sube: p.votos_sube, baja: p.votos_baja, prob: p.prob_media,
      dir: p.votos_sube > p.votos_baja ? "SUBE" : p.votos_sube < p.votos_baja ? "BAJA" : (p.prob_media >= EIA.K.UMBRAL_SENAL ? "SUBE" : "BAJA")
    } : null;
    let regr = null;
    if (r && r.ensamble_mediana && r.ensamble_mediana.length) {
      const mediana = ultimo(r.ensamble_mediana), p10 = ultimo(r.banda_p10), p90 = ultimo(r.banda_p90), precio = r.precio_ultimo;
      regr = { id: "regresion", mediana, p10, p90, precio, retorno: r.retorno_proyectado_30d_pct, cruza: p10 <= precio && precio <= p90, dir: mediana > precio ? "SUBE" : "BAJA" };
    }
    const tend = a && Number.isFinite(a.var_1m_pct) ? { id: "tendencia", variacion: a.var_1m_pct, dir: a.var_1m_pct > 0 ? "SUBE" : "BAJA" } : null;
    return [clasif, regr, tend];
  }
  /** Aplica la regla. Devuelve {direccion: "SUBE" | "BAJA" | null, fuerza, aFavor, enContra, cruza}. direccion es null
      (sin recomendación, nunca «mantener») si hay menos de dos señales o si las dos disponibles se contradicen. */
  function recomendar(lista) {
    const s = lista.filter(Boolean), sube = s.filter(x => x.dir === "SUBE").length, baja = s.length - sube;
    if (s.length < 2 || sube === baja) return { direccion: null, fuerza: null, aFavor: [], enContra: [], disponibles: s.length };
    const direccion = sube > baja ? "SUBE" : "BAJA";
    const aFavor = s.filter(x => x.dir === direccion), enContra = s.filter(x => x.dir !== direccion);
    const regr = s.find(x => x.id === "regresion"), cruza = regr ? regr.cruza : true; // sin regresión no se descarta la incertidumbre
    const fuerza = aFavor.length === 3 ? (cruza ? "media" : "alta") : (cruza ? "baja" : "media");
    return { direccion, fuerza, aFavor, enContra, cruza, disponibles: s.length };
  }
  /** Cuarta señal: el lado de la señal de texto (12) frente a la mediana del universo. null si el archivo no trae el activo. */
  function senalTexto(ticker, c12) {
    const x = c12 && c12.senal && c12.senal.find(y => y.ticker === ticker);
    return x ? { id: "texto", dir: x.lado, prob: x.prob_texto, mensajes: x.mensajes } : null;
  }
  /** Regla de cuatro señales. Devuelve null si falta alguna (entonces vale la regla de tres). Siempre SUBE o BAJA. */
  function recomendar4(clasif, regr, tend, texto) {
    const lista = [clasif, regr, tend, texto];
    if (lista.some(x => !x)) return null;
    const votosSube = lista.filter(x => x.dir === "SUBE").length;
    const direccion = votosSube >= VOTOS_PARA_SUBIR ? "SUBE" : votosSube === 2 ? clasif.dir : "BAJA";
    return { direccion, votosSube, apoyan: lista.filter(x => x.dir === direccion).length, de: lista.length, desempate: votosSube === 2 };
  }
  /** Por activo: la recomendación de tres señales, la de cuatro y si el texto la cambió. D = {c10, c05, c06, c12}. */
  function integrarTexto(D) {
    const filas = D.c10.map(a => {
      const [clasif, regr, tend] = senales(a.ticker, D.c05, D.c06, D.c10), texto = senalTexto(a.ticker, D.c12);
      const rec3 = recomendar([clasif, regr, tend]).direccion, rec4 = recomendar4(clasif, regr, tend, texto);
      return { ticker: a.ticker, clasif, regr, tend, texto, rec3, rec4, cambia: !!(rec3 && rec4 && rec3 !== rec4.direccion) };
    });
    return { filas, cambian: filas.filter(f => f.cambia).length, evaluables: filas.filter(f => f.rec3 && f.rec4).length };
  }
  /** Prueba de permutación: ¿cuántas recomendaciones cambiaría un texto sin relación con el activo? Baraja la señal de texto
      entre los activos `remuestras` veces (semilla fija) y calcula la fracción de barajadas con tantos o más cambios que
      el texto real. Una probabilidad alta dice que el cambio observado no supera al azar. */
  function permutacion(D, remuestras, semilla) {
    const n = remuestras == null ? BARAJADAS : remuestras, { filas, cambian } = integrarTexto(D);
    const base = filas.filter(f => f.rec3 && f.clasif && f.regr && f.tend && f.texto), gen = prng.crearPRNG(semilla);
    const textos = base.map(f => f.texto);
    let iguales = 0, suma = 0;
    for (let i = 0; i < n; i++) {
      const b = gen.barajar(textos);
      const c = base.reduce((acc, f, k) => acc + (recomendar4(f.clasif, f.regr, f.tend, b[k]).direccion !== f.rec3 ? 1 : 0), 0);
      suma += c;
      if (c >= cambian) iguales++;
    }
    return { observado: cambian, barajadas: n, probabilidad: n ? iguales / n : null, media_azar: n ? suma / n : null, activos: base.length };
  }
  /** Umbrales de volatilidad por perfil, derivados del universo: Conservador hasta el primer tercio, Moderado hasta el
      segundo, Agresivo sin límite. c10 = activos del archivo 10. */
  function umbralesPerfil(c10) {
    const v = (c10 || []).map(a => a.volatilidad_anual_pct).filter(Number.isFinite);
    return { Conservador: E.percentil(v, 100 / 3), Moderado: E.percentil(v, 200 / 3), Agresivo: Infinity };
  }
  /** ¿El activo queda fuera del perfil? Solo con un nivel conocido y una volatilidad numérica. */
  const fueraDePerfil = (vol, nivel, umbrales) => !!(nivel && umbrales && Number.isFinite(umbrales[nivel]) && Number.isFinite(vol) && vol > umbrales[nivel]);
  /** Estado de un activo según las decisiones guardadas: una decisión vale para el corte con que se tomó; con datos de
      otro corte, la recomendación vuelve a quedar pendiente. */
  function estadoDe(decision, corte) {
    if (!decision || decision.corte !== corte) return "pendientes";
    return decision.estado === "aceptada" ? "aceptadas" : decision.estado === "descartada" ? "descartadas" : "pendientes";
  }
  /** Tarjetas y cuentas. D = {c10, c05, c06}; decisiones = {ticker: {estado, corte, fecha, direccion}}; filtro = estado. */
  function modeloVista(D, decisiones, corte, filtro, nivel) {
    const umbrales = umbralesPerfil(D.c10), dec = decisiones || {};
    const todas = D.c10.map(a => {
      const s = senales(a.ticker, D.c05, D.c06, D.c10), rec = recomendar(s);
      return { ticker: a.ticker, nombre: a.nombre, grupo: a.grupo, vol: a.volatilidad_anual_pct, senales: s, rec,
        estado: estadoDe(dec[a.ticker], corte), decision: dec[a.ticker] || null, fueraPerfil: fueraDePerfil(a.volatilidad_anual_pct, nivel, umbrales) };
    }).filter(x => x.rec.direccion);
    const cuentas = Object.fromEntries(ESTADOS.map(e => [e, todas.filter(x => x.estado === e).length]));
    const orden = x => FUERZAS.indexOf(x.rec.fuerza);
    const tarjetas = todas.filter(x => x.estado === filtro).sort((a, b) => orden(a) - orden(b) || (a.ticker < b.ticker ? -1 : a.ticker > b.ticker ? 1 : 0));
    return { tarjetas, cuentas, umbrales, sinRecomendacion: D.c10.length - todas.length };
  }

  const Recomendaciones = { senales, recomendar, senalTexto, recomendar4, integrarTexto, permutacion, BARAJADAS, VOTOS_PARA_SUBIR, NUM_SENALES, ALFA, ARCHIVO_TEXTO, umbralesPerfil, fueraDePerfil, estadoDe, modeloVista, SENALES, FUERZAS, ESTADOS, ARCHIVOS };
  if (typeof module !== "undefined" && module.exports) module.exports = Recomendaciones;
  if (typeof document === "undefined") return;
  global.Recomendaciones = Recomendaciones;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $, $$ } = comun, esc = EIA.esc, t = (k, p) => EIA.t(k, p), I = (n, c) => EIA.ui.icono(n, c);
  let D = null, enlazado = false;
  const CLAVE = "eia_reco";
  // Estado de la vista en la URL (Spec W14 G.5.2): ?estado= refina la lista (replaceState); ?t= señala una tarjeta
  const ruta = EIA.ruta.vista("recomendaciones", { estado: "pendientes" });
  const decisiones = () => (EIA.estado.get(CLAVE) || {})[EIA.modo()] || {};
  function guardarDecision(tk, valor) {
    const todo = EIA.estado.get(CLAVE) || {}, m = Object.assign({}, todo[EIA.modo()]);
    if (valor) m[tk] = valor; else delete m[tk];
    todo[EIA.modo()] = m;
    EIA.estado.set(CLAVE, todo);
  }
  const nivelPerfil = () => { const r = (EIA.estado.get("eia_perfil") || {}).riesgo; return r && r.nivel ? r.nivel : null; };
  const filtro = () => { const e = ruta.leer().estado; return ESTADOS.includes(e) ? e : "pendientes"; };
  const pct = (v, d) => EIA.fmt.pct(v, d == null ? 1 : d, { signo: false });

  /** Texto de una señal con su cifra (palabra + símbolo, nunca solo color). */
  function textoSenal(s) {
    if (s.id === "clasificadores") return t("recomendaciones.senal_clasificadores", { sube: s.sube, baja: s.baja, n: s.sube + s.baja, prob: EIA.fmt.prob(s.prob) });
    if (s.id === "regresion") return t("recomendaciones.senal_regresion", { mediana: EIA.fmt.usd(s.mediana), precio: EIA.fmt.usd(s.precio), retorno: EIA.fmt.pct(s.retorno) });
    return t("recomendaciones.senal_tendencia", { variacion: EIA.fmt.pct(s.variacion) });
  }
  const chipFuerza = f => `<span class="chip chip-conf" data-fuerza="${esc(f)}"><span aria-hidden="true">${{ alta: "●●●", media: "●●○", baja: "●○○" }[f]}</span> ${esc(t("recomendaciones.fuerza_" + f))}</span>`;

  function pintarRegla(mv) {
    const nivel = nivelPerfil(), u = mv.umbrales;
    const perfil = nivel ? (nivel === "Agresivo" ? t("recomendaciones.perfil_agresivo") : t("recomendaciones.perfil_umbral", { nivel: EIA.nombre("nivel", nivel), umbral: pct(u[nivel]) }))
      : t("recomendaciones.perfil_sin");
    $("#regla").innerHTML = `<details class="regla"${EIA.estado.get("eia_reco_regla") === false ? "" : " open"}><summary>${esc(t("recomendaciones.regla_titulo"))}</summary>
<ol class="regla-lista">${SENALES.map(id => `<li>${esc(t("recomendaciones.regla_" + id, { umbral: EIA.fmt.prob(EIA.K.UMBRAL_SENAL), archivo: ARCHIVO_SENAL[id], h: D.h }))}</li>`).join("")}</ol>
<p>${esc(t("recomendaciones.regla_decision"))}</p>
<p>${esc(t("recomendaciones.regla_fuerza", { h: D.h }))}</p>
<p>${esc(t("recomendaciones.regla_perfil", { conservador: pct(u.Conservador), moderado: pct(u.Moderado) }))} ${esc(perfil)}${nivel ? "" : ` <a href="perfil.html#h-riesgo">${esc(t("recomendaciones.perfil_completar"))}</a>`}</p>
${mv.sinRecomendacion ? `<p class="mut">${esc(t("recomendaciones.sin_recomendacion", { n: mv.sinRecomendacion }))}</p>` : ""}</details>`;
    $("details", $("#regla")).addEventListener("toggle", e => EIA.estado.set("eia_reco_regla", e.target.open));
  }

  /** Bloque «Con la señal de texto»: regla de cuatro señales, activos que cambian y prueba de permutación. Solo con datos reales. */
  function pintarTexto() {
    const caja = $("#texto");
    if (!D.c12) { caja.hidden = false; caja.innerHTML = `<h2 id="h-texto">${esc(t("recomendaciones.texto.titulo"))}</h2><p class="mut">${esc(t("recomendaciones.texto.sin_datos", { archivo: ARCHIVO_TEXTO }))}</p>`; return; }
    const integ = integrarTexto(D), perm = permutacion(D, BARAJADAS, prng.SEMILLA);
    const n = { n1: EIA.fmt.ent(VOTOS_PARA_SUBIR - 2), n2: EIA.fmt.ent(NUM_SENALES / 2), n3: EIA.fmt.ent(VOTOS_PARA_SUBIR), n4: EIA.fmt.ent(NUM_SENALES) };
    caja.hidden = false;
    caja.innerHTML = `<h2 id="h-texto">${esc(t("recomendaciones.texto.titulo"))}</h2>
<p>${esc(t("recomendaciones.texto.intro", Object.assign({ archivo: ARCHIVO_TEXTO }, n)))}</p>
<p><strong>${esc(t("recomendaciones.texto.resultado", { cambian: EIA.fmt.ent(integ.cambian), total: EIA.fmt.ent(integ.evaluables) }))}</strong></p>
<p>${esc(t("recomendaciones.texto.permutacion", { barajadas: EIA.fmt.ent(perm.barajadas), p: EIA.fmt.num(perm.probabilidad, 3), media: EIA.fmt.num(perm.media_azar, 2) }))}
${esc(t(perm.probabilidad <= ALFA ? "recomendaciones.texto.lectura_supera" : "recomendaciones.texto.lectura_azar", { alfa: EIA.fmt.num(ALFA, 2) }))}</p>
<div id="tabla-texto"></div>`;
    EIA.ui.tabla($("#tabla-texto"), {
      id: "tabla-texto-t", titulo: t("recomendaciones.texto.caption"),
      columnas: [
        { clave: "ticker", titulo: t("recomendaciones.texto.col_activo"), tipo: "texto", ordenable: true, fmt: v => `<bdi>${esc(v)}</bdi>` },
        { clave: "apoyan", titulo: t("recomendaciones.texto.col_apoyan"), tipo: "num", ordenable: true, valor: f => f.rec4 ? f.rec4.apoyan : 0,
          fmt: (v, f) => esc(t("recomendaciones.texto.apoyan_de", { n: EIA.fmt.ent(v), de: EIA.fmt.ent(NUM_SENALES) })) + (f.rec4 && f.rec4.desempate ? ` · ${esc(t("recomendaciones.texto.desempate"))}` : "") },
        { clave: "texto", titulo: t("recomendaciones.texto.col_texto"), tipo: "texto", valor: f => f.texto ? f.texto.dir : "", fmt: v => v ? EIA.ui.chipSenal(v) : "" },
        { clave: "rec3", titulo: t("recomendaciones.texto.col_tres"), tipo: "texto", valor: f => f.rec3 || "", fmt: v => v ? EIA.ui.chipSenal(v) : "" },
        { clave: "rec4", titulo: t("recomendaciones.texto.col_cuatro"), tipo: "texto", valor: f => f.rec4 ? f.rec4.direccion : "", fmt: v => v ? EIA.ui.chipSenal(v) : "" },
        { clave: "cambia", titulo: t("recomendaciones.texto.col_cambia"), tipo: "texto", valor: f => t(f.cambia ? "recomendaciones.texto.si" : "recomendaciones.texto.no"), fmt: v => esc(v) }
      ],
      filas: integ.filas, claveFila: f => f.ticker
    });
  }

  function tarjeta(x, elegida) {
    const r = x.rec, sube = r.direccion === "SUBE", tk = encodeURIComponent(x.ticker), regr = x.senales[1];
    const lineas = x.senales.filter(Boolean).map(s => `<li class="${s.dir === r.direccion ? "a-favor" : "en-contra"}">${EIA.ui.chipSenal(s.dir)} <span><strong>${esc(t("recomendaciones.nombre_" + s.id, { h: D.h }))}:</strong> ${esc(textoSenal(s))}</span></li>`).join("");
    const conflicto = r.enContra.length ? t("recomendaciones.en_contra", { lista: EIA.fmt.lista(r.enContra.map(s => t("recomendaciones.nombre_" + s.id, { h: D.h }))) })
      : t(r.disponibles === 3 ? "recomendaciones.sin_conflicto" : "recomendaciones.sin_conflicto_dos");
    const banda = regr ? `<p class="mut">${esc(t(regr.cruza ? "recomendaciones.banda_cruza" : "recomendaciones.banda_no_cruza", { p10: EIA.fmt.usd(regr.p10), p90: EIA.fmt.usd(regr.p90), precio: EIA.fmt.usd(regr.precio), h: D.h }))}</p>` : "";
    const nivel = nivelPerfil();
    const perfil = x.fueraPerfil ? `<p class="reco-perfil" role="note"><span aria-hidden="true">⚠</span> ${esc(t("recomendaciones.fuera_perfil", { nivel: EIA.nombre("nivel", nivel), vol: pct(x.vol), umbral: pct(D.mv.umbrales[nivel]) }))}</p>` : "";
    const lado = sube ? "C" : "V";
    let acciones;
    if (x.estado === "pendientes") acciones = `<button type="button" class="primary" data-aceptar="${esc(x.ticker)}">${esc(t("recomendaciones.aceptar"))}</button>
<button type="button" data-descartar="${esc(x.ticker)}">${esc(t("recomendaciones.descartar"))}</button>`;
    else if (x.estado === "aceptadas") acciones = `<span class="mut">${esc(t("recomendaciones.aceptada_el", { fecha: EIA.fmt.fechaHora(x.decision.fecha) }))}</span>
<a class="btn primary" href="trading.html?t=${tk}&amp;lado=${lado}">${I("trading")}<span>${esc(t(sube ? "recomendaciones.llevar_compra" : "recomendaciones.llevar_venta", { ticker: x.ticker }))}</span></a>
<button type="button" data-pendiente="${esc(x.ticker)}">${esc(t("recomendaciones.volver_pendiente"))}</button>`;
    else acciones = `<span class="mut">${esc(t("recomendaciones.descartada_el", { fecha: EIA.fmt.fechaHora(x.decision.fecha) }))}</span>
<button type="button" data-pendiente="${esc(x.ticker)}">${esc(t("recomendaciones.recuperar"))}</button>`;
    return `<li class="card reco ${sube ? "reco-sube" : "reco-baja"}${elegida ? " elegida" : ""}" id="reco-${esc(x.ticker)}" aria-labelledby="reco-h-${esc(x.ticker)}">
<div class="reco-cab"><h2 class="reco-titulo" id="reco-h-${esc(x.ticker)}"><a href="activo.html?t=${tk}"><bdi>${esc(x.ticker)}</bdi></a> <span class="mut">${esc(x.nombre)}</span></h2>
<p class="reco-dir"><span class="sr">${esc(t("recomendaciones.direccion"))} </span>${EIA.ui.chipSenal(r.direccion)} ${chipFuerza(r.fuerza)}</p></div>
<ul class="reco-senales">${lineas}</ul>
<p class="reco-conflicto">${esc(conflicto)}</p>${banda}${perfil}
<p class="acciones">${acciones}</p></li>`;
  }

  function pintarLista() {
    const f = filtro(), mv = modeloVista(D, decisiones(), D.corte, f, nivelPerfil());
    D.mv = mv;
    pintarRegla(mv);
    EIA.ui.segmentado($("#filtro-estado"), {
      etiqueta: t("recomendaciones.filtro"), valor: f,
      opciones: ESTADOS.map(e => [e, t("recomendaciones.estado_" + e, { n: mv.cuentas[e] })]),
      alCambiar(v) { ruta.escribir({ estado: v }); pintarLista(); EIA.ui.anunciar(t("recomendaciones.anuncio_filtro", { estado: t("recomendaciones.estado_" + v, { n: D.mv.cuentas[v] }) })); }
    });
    const pedido = EIA.ruta.get("t");
    $("#tarjetas").innerHTML = mv.tarjetas.length ? `<ul class="reco-lista">${mv.tarjetas.map(x => tarjeta(x, x.ticker === pedido)).join("")}</ul>`
      : EIA.ui.vacio({ icono: "recomendacion", titulo: t("recomendaciones.vacio_titulo_" + f), texto: t("recomendaciones.vacio_" + f) });
  }

  /** Decide (aceptar, descartar o volver a pendiente) con «Deshacer». Aceptar suma el activo a la watchlist. */
  function decidir(tk, estado) {
    const previa = decisiones()[tk] || null, x = D.mv.tarjetas.find(y => y.ticker === tk), estabaEnWatch = EIA.watch.tiene(tk);
    const ahora = new Date().toISOString();
    if (estado) guardarDecision(tk, { estado, corte: D.corte, fecha: ahora, direccion: x ? x.rec.direccion : null });
    else guardarDecision(tk, null);
    if (estado === "aceptada" && !estabaEnWatch) EIA.watch.alternar(tk);
    pintarLista();
    const foco = $("#tarjetas [data-aceptar], #tarjetas [data-pendiente]") || $("#filtro-estado button[aria-pressed='true']"); if (foco) foco.focus();
    const texto = t(estado === "aceptada" ? "recomendaciones.aceptada" : estado === "descartada" ? "recomendaciones.descartada" : "recomendaciones.pendiente", { ticker: tk });
    EIA.ui.deshacer(texto, () => {
      guardarDecision(tk, previa);
      if (estado === "aceptada" && !estabaEnWatch && EIA.watch.tiene(tk)) EIA.watch.alternar(tk);
      pintarLista();
      const vuelta = $(`#reco-${CSS.escape(tk)} button`); if (vuelta) vuelta.focus();
    });
  }

  function enlazar() {
    if (enlazado) return;
    enlazado = true;
    $("main").addEventListener("click", e => {
      const a = e.target.closest("[data-aceptar]"), d = e.target.closest("[data-descartar]"), p = e.target.closest("[data-pendiente]");
      if (a) decidir(a.dataset.aceptar, "aceptada");
      else if (d) decidir(d.dataset.descartar, "descartada");
      else if (p) decidir(p.dataset.pendiente, null);
    });
  }

  function pintar(datos) {
    D = datos;
    // La vista sale de la URL en cada pintado: ?estado= se asienta; ?t= solo señala una tarjeta y, si no existe, avisa
    ruta.escribir({ estado: filtro() });
    const pedido = EIA.ruta.get("t");
    if (pedido) EIA.ruta.recurso("t", D.c10.map(a => a.ticker), "", (p) => t("ruta.reco_invalida", { pedido: p }));
    EIA.ruta.titulo(EIA.ruta.get("t") || null);
    enlazar();
    pintarLista();
    pintarTexto();
    const elegida = $(".reco.elegida");
    if (elegida) elegida.scrollIntoView({ block: "center" });
  }

  EIA.modulo({
    id: "recomendaciones",
    async cargar() {
      // 10 es imprescindible; 05 y 06 pueden faltar en una publicación real parcial (entonces quedan menos señales)
      const opcional = n => EIA.datos(ARCHIVOS[n]).catch(() => null);
      const [c10, c05, c06, meta, c12] = await EIA.todos([EIA.universo(), opcional("c05"), opcional("c06"), EIA.meta(), EIA.modo() === "real" ? EIA.datos(ARCHIVO_TEXTO).catch(() => null) : null]);
      // h: horizonte de la regresión en sesiones, leído de 06 (fechas_pronostico), nunca escrito a mano
      const h = c06 && c06.fechas_pronostico ? c06.fechas_pronostico.length : null;
      return { c10, c05, c06, c12, h, corte: (EIA.modo() === "real" && EIA.corte()) || meta.fecha_corte || null };
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
