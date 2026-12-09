/* Noticias y señal de texto (texto_noticias.html) — Tema 15, misiones 1 y 2: de dónde salen los titulares, su calidad por activo,
   los motores de sentimiento comparados y la señal de texto con su validación. Lee 11_noticias_calidad.json y 12_senal_texto.json
   (datos reales: no existen en DataLab). Ninguna cifra está escrita aquí: todo sale de los archivos o se deriva y se declara.
   Estructura igual a js/clasificacion.js: modelo de vista puro + pintado + EIA.modulo. */
(function (global) {
  "use strict";
  const comun = global.EIA ? global : require("./common.js");
  const EIA = comun.EIA;
  const ARCHIVOS = { c11: "11_noticias_calidad.json", c12: "12_senal_texto.json" };
  const SIMBOLO_ESTADO = { ok: "✔", falla: "✖", omitida: "⏭" };

  /* ═════════════ Modelo de vista (puro) ═════════════ */

  /** Activos cuyo lado frente a la mediana cambia al pasar de la señal sin encogimiento a la de K = 3 y a la de K = 30. */
  function cambiosDeLado(senal) {
    const cambia = (campo) => senal.filter(s => s[campo] !== s.lado).map(s => s.ticker);
    return { k3: cambia("lado_k3"), k30: cambia("lado_k30") };
  }
  /** Activos con baja confianza (menos documentos únicos que el umbral del contrato). */
  const bajaConfianza = c11 => c11.activos.filter(a => a.baja_confianza).map(a => a.ticker);
  /** Cuánto baja el AUC al quitar las palabras que identifican al activo. */
  const caidaAuc = v => v.auc - v.auc_sin_palabras_activo;
  /** Motor con mejor exactitud balanceada entre los que opinan (cobertura > 0); el desempate es la mayor cobertura. */
  function mejorMotor(motores) {
    return motores.slice().sort((a, b) => b.exactitud_balanceada - a.exactitud_balanceada || b.cobertura - a.cobertura)[0] || null;
  }
  /** Documentos que eliminó la regla de casi duplicados y no la de título normalizado. */
  const soloCoseno = d => d.tras_titulo_normalizado - d.tras_coseno;

  const TextoNoticias = { cambiosDeLado, bajaConfianza, caidaAuc, mejorMotor, soloCoseno, ARCHIVOS };
  if (typeof module !== "undefined" && module.exports) module.exports = TextoNoticias;
  if (typeof document === "undefined") return;
  global.TextoNoticias = TextoNoticias;

  /* ═════════════ Pintado (DOM) ═════════════ */
  const { $ } = comun, esc = EIA.esc;
  const t = (k, p) => EIA.t("texto_noticias." + k, p);
  const num = (v, d) => EIA.fmt.num(v, d == null ? 3 : d), pct = (v, d) => EIA.fmt.pct(v, d == null ? 1 : d, { signo: false });
  let D = null;

  function pintarFicha() {
    const v = D.c12.validacion;
    EIA.ui.fichaIA($("#ficha"), {
      que_hace: t("ficha_que_hace", { n: EIA.fmt.ent(D.c12.senal.length) }),
      que_tan_bien: t("ficha_que_tan_bien", { auc: num(v.auc), lo: num(v.auc_ic95[0]), hi: num(v.auc_ic95[1]), nivel: EIA.fmt.ent(v.nivel_ic_pct), dias: EIA.fmt.ent(D.c12.dias_historial_prospectivo) }),
      por_que: t("ficha_por_que"),
      controlas: t("ficha_controlas"),
      ignorar: t("ficha_ignorar")
    });
  }

  function seccionNoticias() {
    const c = D.c11, d = c.deduplicacion, baja = bajaConfianza(c), un = c.concentracion_7d;
    const ejemplos = (c.ejemplos_casi_duplicados || []).slice(0, 2).map(e => `<li>${esc(t("ejemplo", { ticker: e.ticker, cos: num(e.coseno, 2), a: e.conservado, b: e.descartado }))}</li>`).join("");
    return `<section class="card" aria-labelledby="h-noticias"><h2 id="h-noticias">${esc(t("noticias_titulo"))}</h2>
<div id="t-fuentes"></div>
<p>${esc(t("dedup", { brutos: EIA.fmt.ent(d.documentos_brutos), titulo: EIA.fmt.ent(d.tras_titulo_normalizado), coseno: EIA.fmt.ent(d.tras_coseno), umbral: num(d.umbral_coseno, 1), extra: EIA.fmt.ent(soloCoseno(d)) }))}</p>
${ejemplos ? `<p class="mut">${esc(t("ejemplos_titulo"))}</p><ul>${ejemplos}</ul>` : ""}
<div id="t-calidad"></div>
<p>${esc(baja.length ? t("baja_lista", { umbral: EIA.fmt.ent(c.umbral_baja_confianza), lista: EIA.fmt.lista(baja) }) : t("baja_ninguna", { umbral: EIA.fmt.ent(c.umbral_baja_confianza) }))}</p>
<p>${esc(t("una_fuente", { n: EIA.fmt.ent(un.activos_con_una_sola_fuente_7d), total: EIA.fmt.ent(c.activos.length), dias: EIA.fmt.ent(c.ventana_dias), docs: EIA.fmt.ent(un.documentos_7d) }))}</p></section>`;
  }

  function seccionSenal() {
    const c = D.c12, v = c.validacion, cam = cambiosDeLado(c.senal), mejor = mejorMotor(c.motores);
    const lista = a => a.length ? EIA.fmt.lista(a) : t("ninguno");
    const omit = (c.motores_omitidos || []).map(o => `<li>${esc(o.nombre || o.id)}: ${esc(o.motivo)}</li>`).join("");
    return `<section class="card" aria-labelledby="h-senal"><h2 id="h-senal">${esc(t("senal_titulo"))}</h2>
<div id="t-motores"></div>
${omit ? `<p class="mut">${esc(t("omitidos"))}</p><ul>${omit}</ul>` : ""}
<p>${esc(t("tasa_base", { tb: num(c.tasa_base), ent: num(v.tasa_base_entrenamiento), pru: num(v.tasa_base_prueba), n: EIA.fmt.ent(c.mensajes_etiquetados) }))}${mejor ? " " + esc(t("mejor_motor", { motor: mejor.nombre, exa: num(mejor.exactitud_balanceada), cob: pct(mejor.cobertura * 100, 0) })) : ""}</p>
<p>${esc(t("validacion", { auc: num(v.auc), lo: num(v.auc_ic95[0]), hi: num(v.auc_ic95[1]), nivel: EIA.fmt.ent(v.nivel_ic_pct), n: EIA.fmt.ent(v.mensajes_prueba), abl: num(v.auc_sin_palabras_activo), delta: num(Math.abs(caidaAuc(v))), sube: caidaAuc(v) < 0 ? t("abl_sube") : t("abl_baja") }))}</p>
<p>${esc(t("cambios_lado", { k1: EIA.fmt.ent(c.k_encogimiento[0]), l1: lista(cam.k3), k2: EIA.fmt.ent(c.k_encogimiento[1]), l2: lista(cam.k30) }))}</p>
<div id="t-senal"></div>
<p role="note"><strong>${esc(t("prospectivo", { dias: EIA.fmt.ent(c.dias_historial_prospectivo) }))}</strong> ${esc(c.aviso_validacion_prospectiva)}</p></section>`;
  }

  function tablas() {
    const c11 = D.c11, c12 = D.c12;
    EIA.ui.tabla($("#t-fuentes"), {
      id: "tabla-fuentes", titulo: t("fuentes_caption"),
      columnas: [
        { clave: "id", titulo: t("col_fuente"), tipo: "texto", fmt: (v, f) => esc(v) + (f.nueva_en_t15 ? ` <span class="mut">${esc(t("nueva"))}</span>` : "") },
        { clave: "estado", titulo: t("col_estado"), tipo: "texto", valor: f => `${SIMBOLO_ESTADO[f.estado]} ${t("estado_" + f.estado)}`, fmt: v => esc(v) },
        { clave: "docs", titulo: t("col_docs"), tipo: "num", fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "robots_txt", titulo: t("col_robots"), tipo: "texto", fmt: v => esc(v) },
        { clave: "licencia", titulo: t("col_licencia"), tipo: "texto", fmt: v => esc(v) },
        { clave: "detalle", titulo: t("col_detalle"), tipo: "texto", valor: f => f.detalle || "", fmt: v => esc(v) }
      ],
      filas: c11.fuentes, claveFila: f => f.id
    });
    EIA.ui.tabla($("#t-calidad"), {
      id: "tabla-calidad", titulo: t("calidad_caption"),
      columnas: [
        { clave: "ticker", titulo: t("col_activo"), tipo: "texto", ordenable: true, fmt: v => `<bdi>${esc(v)}</bdi>` },
        { clave: "documentos", titulo: t("col_documentos"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "fuentes", titulo: t("col_fuentes"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "pct_repeticion", titulo: t("col_repeticion"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "pct_ultimos_7d", titulo: t("col_7d"), tipo: "num", ordenable: true, fmt: v => esc(pct(v)) },
        { clave: "baja_confianza", titulo: t("col_confianza"), tipo: "texto", valor: f => (f.baja_confianza ? "⚠ " + t("baja") : "✔ " + t("suficiente")), fmt: v => esc(v) }
      ],
      filas: c11.activos, claveFila: f => f.ticker
    });
    EIA.ui.tabla($("#t-motores"), {
      id: "tabla-motores", titulo: t("motores_caption"),
      columnas: [
        { clave: "nombre", titulo: t("col_motor"), tipo: "texto", fmt: (v, f) => esc(v) + `<br><span class="mut">${esc(f.nota || "")}</span>` },
        { clave: "cobertura", titulo: t("col_cobertura"), tipo: "num", ordenable: true, fmt: v => esc(pct(v * 100)) },
        { clave: "exactitud_balanceada", titulo: t("col_exactitud"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "tiempo_s", titulo: t("col_tiempo"), tipo: "num", ordenable: true, fmt: v => esc(num(v, 1)) }
      ],
      filas: c12.motores, claveFila: f => f.id
    });
    EIA.ui.tabla($("#t-senal"), {
      id: "tabla-senal", titulo: t("senal_caption"),
      columnas: [
        { clave: "ticker", titulo: t("col_activo"), tipo: "texto", ordenable: true, fmt: v => `<bdi>${esc(v)}</bdi>` },
        { clave: "mensajes", titulo: t("col_mensajes"), tipo: "num", ordenable: true, fmt: v => esc(EIA.fmt.ent(v)) },
        { clave: "prob_texto", titulo: t("col_prob"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "prob_k3", titulo: t("col_k3"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "prob_k30", titulo: t("col_k30"), tipo: "num", ordenable: true, fmt: v => esc(num(v)) },
        { clave: "lado", titulo: t("col_lado"), tipo: "texto", fmt: v => EIA.ui.chipSenal(v) }
      ],
      filas: c12.senal, claveFila: f => f.ticker
    });
  }

  function pintar(datos) {
    D = datos;
    const cont = $("#contenido");
    if (!D.c11 || !D.c12) {
      $("#ficha").innerHTML = "";
      $("#aviso-real").textContent = "";
      cont.innerHTML = `<section class="card"><p>${esc(t("sin_datos", { a: ARCHIVOS.c11, b: ARCHIVOS.c12 }))}</p></section>`;
      return;
    }
    pintarFicha();
    $("#aviso-real").textContent = t("aviso_real", { fecha: EIA.fmt.fecha(D.c11.generado_en) });
    cont.innerHTML = seccionNoticias() + seccionSenal() +
      `<section class="card" id="honestidad"><h2>${esc(t("honestidad_titulo"))}</h2><p>${esc(t("honestidad_p1"))}</p><p>${esc(t("honestidad_p2"))}</p><p class="aviso-edu" role="note">${esc(D.c12.aviso)}</p></section>`;
    tablas();
  }

  EIA.modulo({
    id: "texto_noticias",
    async cargar() {
      // Son datos del mundo real: se leen de data_real/ aunque el modo activo sea DataLab (en DataLab no existen).
      const leer = n => EIA.datos(n, { modo: "real" }).catch(() => null);
      const [c11, c12] = await EIA.todos([leer(ARCHIVOS.c11), leer(ARCHIVOS.c12)]);
      return { c11, c12 };
    },
    pintar
  });
})(typeof window !== "undefined" ? window : globalThis);
