/* sw.js — service worker de la PWA (Spec W14 G.5.5, T-127). Guarda el «cascarón» de la aplicación para abrirla sin
   conexión y nunca deja al sitio desactualizado cuando hay red:
   · páginas, JS, CSS, idiomas y datos JSON: RED PRIMERO y, sin red, lo último guardado (la interfaz avisa con la franja
     «Sin conexión» y la fecha de corte de los datos);
   · íconos, sprite y ECharts de la CDN (versión fija 5.5.1): CACHÉ PRIMERO;
   · MediaPipe (cámara, bajo demanda) y los datos reales históricos pesados: solo red, no se guardan por adelantado.
   Rutas relativas al alcance del service worker: funciona igual en GitHub Pages (/<repositorio>/) y en local. */
"use strict";
const VERSION = "1.5.0-tg15";
const CASCARON = "eia-cascaron-" + VERSION, DINAMICA = "eia-dinamica-" + VERSION;
const PAGINAS = ["index.html", "activo.html", "comparador.html", "watchlist.html", "ordenes.html", "clasificacion.html", "regresion.html",
  "recomendaciones.html", "optimizador.html", "portafolios.html", "backtesting.html", "clustering_carteras.html", "texto_noticias.html", "trading.html", "leaderboard.html", "perfil.html",
  "configuracion.html", "ayuda.html", "acerca.html", "404.html"];
const CODIGO = ["css/styles.css", "js/common.js", "js/dashboard.js", "js/activo.js", "js/comparador.js", "js/watchlist.js", "js/ordenes.js",
  "js/clasificacion.js", "js/regresion.js", "js/recomendaciones.js", "js/optimizador.js", "js/portafolios.js", "js/backtesting.js", "js/clustering_carteras.js", "js/texto_noticias.js",
  "js/trading.js", "js/leaderboard.js", "js/perfil.js", "js/configuracion.js", "js/ayuda.js", "js/acerca.js", "js/no-encontrada.js",
  "js/lib/almacen.js", "js/lib/backtest.js", "js/lib/clustering.js", "js/lib/estadistica.js", "js/lib/i18n-calidad.js", "js/lib/markowitz.js", "js/lib/mercado.js",
  "js/lib/nsga2.js", "js/lib/nsga3.js", "js/lib/prng.js", "js/lib/senales.js", "js/lib/simplex.js",
  "js/a11y/panel.js", "js/a11y/voz.js", "js/a11y/sonificacion.js", "js/workers/backtest.worker.js", "js/workers/optimizador.worker.js"];
const RECURSOS = ["manifest.webmanifest", "assets/iconos.svg", "assets/app/icono-192.png", "assets/app/icono-512.png",
  "assets/app/icono-maskable-192.png", "assets/app/icono-maskable-512.png", "assets/app/apple-touch-icon.png",
  "locales/index.json", "locales/es-PE.json", "locales/en-US.json"];
/** Datos del Modo profesor (el modo por defecto): pocos KB y así la app abre con datos aunque no haya red. */
const DATOS = ["01_universo_tickers.json", "02_precios_sinteticos_504d.json", "03_ohlcv_sintetico_120d.json", "04_matriz_correlacion_covarianza.json",
  "05_clasificadores_binarios.json", "06_regresores_precio_30d.json", "07_optimizador_markowitz_nsga.json", "08_portafolios_3_niveles_riesgo.json",
  "09_backtesting_portafolios.json", "10_dashboard_mercado.json", "11_watchlist_alertas_portafolio_demo.json", "12_leaderboard_liga.json",
  "13_patrones_y_parametros.json"].map(n => "data/" + n);
const PRECARGA = [...PAGINAS, ...CODIGO, ...RECURSOS, ...DATOS];
const ECHARTS = "https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js";

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CASCARON);
    // Uno por uno: si un archivo falla, el resto igual queda guardado (y se reintenta en la próxima visita)
    await Promise.all(PRECARGA.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => null)));
    try { await c.add(new Request(ECHARTS, { mode: "no-cors" })); } catch (x) { /* sin red: se guardará al usarla */ }
  })());
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("eia-") && k !== CASCARON && k !== DINAMICA) await caches.delete(k);
    await self.clients.claim();
  })());
});

// La página pide activar la versión nueva cuando la persona elige «Actualizar»
self.addEventListener("message", e => { if (e.data && e.data.tipo === "saltar") self.skipWaiting(); });

/** Red primero; sin red, lo guardado (sin mirar ?v= ni los parámetros de la vista). */
async function redPrimero(req, esPagina) {
  try {
    const r = await fetch(req);
    if (r && r.ok) { const c = await caches.open(r.url.includes("/data_real/") ? DINAMICA : CASCARON); c.put(req, r.clone()); }
    return r;
  } catch (x) {
    const guardada = await caches.match(req, { ignoreSearch: true });
    if (guardada) return guardada;
    // Una página que nunca se abrió con red: la 404 del sitio, con salidas (y su base para cualquier profundidad)
    if (esPagina) return (await caches.match("404.html")) || Response.error();
    return Response.error();
  }
}
/** Caché primero (recursos que no cambian dentro de una versión). */
async function cachePrimero(req) {
  const guardada = await caches.match(req, { ignoreSearch: req.url.startsWith(self.registration.scope) });
  if (guardada) return guardada;
  const r = await fetch(req);
  if (r && (r.ok || r.type === "opaque")) (await caches.open(CASCARON)).put(req, r.clone());
  return r;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.href === ECHARTS) { e.respondWith(cachePrimero(req)); return; }
  if (url.origin !== self.location.origin) return;                 // MediaPipe y cualquier otro origen: solo red
  if (url.pathname.includes("/assets/mediapipe/")) return;          // modelos de la cámara: bajo demanda, sin guardar
  if (req.mode === "navigate") { e.respondWith(redPrimero(req, true)); return; }
  if (/\.(png|svg|webmanifest)$/.test(url.pathname)) { e.respondWith(cachePrimero(req)); return; }
  e.respondWith(redPrimero(req, false));
});
