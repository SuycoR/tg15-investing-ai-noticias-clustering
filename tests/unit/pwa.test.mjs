// PWA (Spec W14 G.5.5, T-127): manifiesto, íconos, service worker con el cascarón y aviso sin conexión con fecha de corte.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { leer, leerJSON, PAGINAS_SITIO } from "./_util.mjs";

const raiz = new URL("../../", import.meta.url);
const existe = r => existsSync(new URL(r, raiz));
/** Ancho y alto de un PNG (cabecera IHDR). */
function tamPNG(r) { const b = readFileSync(new URL(r, raiz)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }
const sw = leer("sw.js");
const lista = nombre => JSON.parse("[" + sw.match(new RegExp("const " + nombre + " = \\[([\\s\\S]*?)\\]"))[1].replace(/'/g, '"').replace(/,\s*$/, "") + "]");

test("Manifiesto: instalable, con rutas relativas (GitHub Pages), standalone, colores e íconos normales y maskable", () => {
  const m = leerJSON("manifest.webmanifest");
  for (const k of ["id", "name", "short_name", "start_url", "scope", "display", "theme_color", "background_color", "icons"]) assert.ok(m[k], k);
  assert.equal(m.scope, "./");
  assert.match(m.start_url, /^\.\//, "relativa: funciona en /<repositorio>/");
  assert.equal(m.display, "standalone");
  for (const [tam, proposito] of [["192x192", "any"], ["512x512", "any"], ["192x192", "maskable"], ["512x512", "maskable"]]) {
    const i = m.icons.find(x => x.sizes === tam && x.purpose === proposito);
    assert.ok(i, tam + " " + proposito);
    assert.deepEqual(tamPNG(i.src), tam.split("x").map(Number), i.src);
  }
  for (const s of m.screenshots) assert.deepEqual(tamPNG(s.src), s.sizes.split("x").map(Number), s.src);
  assert.ok(m.screenshots.some(s => s.form_factor === "wide") && m.screenshots.some(s => s.form_factor === "narrow"));
  for (const a of m.shortcuts) assert.ok(existe(a.url.replace(/^\.\//, "")), a.url);
});

test("Cada página enlaza el manifiesto, el color del tema y el ícono de iOS", () => {
  for (const p of [...PAGINAS_SITIO, "404.html"]) {
    const h = leer(p);
    assert.match(h, /<link rel="manifest" href="manifest\.webmanifest">/, p);
    assert.match(h, /<meta name="theme-color" content="#0b4f9c">/, p);
    assert.match(h, /<link rel="apple-touch-icon" href="assets\/app\/apple-touch-icon\.png">/, p);
  }
});

test("Service worker: el cascarón trae todas las páginas, el código, los idiomas base y los datos del Modo DataLab", () => {
  const paginas = lista("PAGINAS"), codigo = lista("CODIGO"), recursos = lista("RECURSOS");
  assert.deepEqual([...paginas].sort(), [...PAGINAS_SITIO, "404.html"].sort());
  for (const r of [...codigo, ...recursos]) assert.ok(existe(r), r);
  // Todo módulo de página del sitio está en el cascarón
  for (const p of PAGINAS_SITIO) {
    for (const src of (leer(p).match(/src="(js\/[^"]+)"/g) || []).map(x => x.slice(5, -1))) assert.ok(codigo.includes(src), p + " → " + src);
  }
  assert.match(sw, /\.map\(n => "data\/" \+ n\)/);
  for (const n of lista("DATOS")) assert.ok(existe("data/" + n), n);
});

test("Service worker: red primero (nunca desactualiza con conexión), caché primero para íconos y ECharts, MediaPipe fuera", () => {
  assert.match(sw, /if \(req\.mode === "navigate"\) \{ e\.respondWith\(redPrimero\(req, true\)\)/);
  assert.match(sw, /e\.respondWith\(redPrimero\(req, false\)\)/);
  assert.match(sw, /if \(url\.href === ECHARTS\) \{ e\.respondWith\(cachePrimero\(req\)\)/);
  assert.match(sw, /assets\/mediapipe\/"\)\) return;/);
  assert.match(sw, /if \(url\.origin !== self\.location\.origin\) return;/);
  // Sin red, una página nunca abierta cae en la 404 del sitio (con salidas)
  assert.match(sw, /caches\.match\("404\.html"\)/);
  // Las cachés viejas se borran al activar una versión nueva
  assert.match(sw, /caches\.delete\(k\)/);
});

test("Núcleo: registro, versión nueva sin recarga forzada, franja «Sin conexión» con fecha de corte e instalar la app", () => {
  const c = leer("js", "common.js");
  assert.match(c, /navigator\.serviceWorker\.register\("sw\.js"\)/);
  assert.match(c, /if \(_pidioActualizar\) \{ _pidioActualizar = false; global\.location\.reload\(\); \}/, "solo recarga si la persona lo pidió");
  assert.match(c, /w\.postMessage\(\{ tipo: "saltar" \}\)/);
  assert.match(c, /function franjaSinConexion\(\)/);
  assert.match(c, /EIA\.t\("pwa\.sin_conexion_fecha", \{ fecha \}\)/);
  assert.match(c, /\$\{franjaSinConexion\(\)\}\$\{franjaSimulacion\(\)\}\$\{franjaIdioma\(\)\}/);
  assert.match(c, /global\.addEventListener\("beforeinstallprompt"/);
  assert.match(leer("js", "configuracion.js"), /EIA\.ui\.instalarApp\(\$\("#instalar-app"\)\)/);
  assert.match(leer("js", "ayuda.js"), /EIA\.ui\.instalarApp\(\$\("#ayuda-instalar"\)\)/);
});

test("«Instalar app» a la vista: botón en la barra superior (solo si el navegador lo ofrece) y entrada fija en el menú de la cuenta", () => {
  const c = leer("js", "common.js");
  assert.match(c, /<button id="btn-instalar" type="button" class="ctl-ico btn-instalar"[^>]*\$\{EIA\.pwa && EIA\.pwa\.puedeInstalar\(\) \? "" : " hidden"\}>/);
  assert.match(c, /id="menu-instalar" class="menu-accion"/);
  assert.match(c, /else global\.location\.href = "configuracion\.html#h-instalar"/, "sin oferta del navegador, a las instrucciones");
  assert.match(c, /EIA\.on\("eia:pwa", \(\) => \{ if \(_listo\) pintarShell\(\); \}\)/, "la cabecera se repinta al llegar la oferta");
});

