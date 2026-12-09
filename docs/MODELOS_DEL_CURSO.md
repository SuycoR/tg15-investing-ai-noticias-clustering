# Modelos del curso: qué quedó desplegado y qué no (Tema 15, Misión 3, parte B)

Estado al 8 de diciembre de 2026. La tabla 4 de la especificación pide desplegar los modelos de los Temas 9 a 15; cuando uno no se puede, se documenta la razón. Este documento no afirma nada que el sitio no muestre.

| Tema | Modelo o técnica | Estado | Dónde se ve | Referencia ingenua |
|---|---|---|---|---|
| 9 | Clustering jerárquico de activos | Desplegado (como clustering de carteras) | `clustering_carteras.html`, `13_clustering_carteras.json`, pruebas contra scipy | Agrupación por sector, visible en `clustering_carteras.html` (sección «Referencia ingenua»); cálculo de Python en [`docs/referencias/clustering_vs_sector.json`](referencias/clustering_vs_sector.json) |
| 10 | Series de tiempo (ARIMA o volatilidad) | **No desplegado** | — | — |
| 11 | Grafos de correlación con centralidad | **No desplegado** | — | — |
| 12 | Regresión a 30 sesiones con banda | Existía en la línea base; se conserva | `regresion.html`, `06_regresores_precio_30d.json` | Persistencia del último precio (campo `mejora_vs_persistencia_pct`) |
| 13 | Clasificación SUBE/BAJA con tasa base | Existía en la línea base; se conserva | `clasificacion.html`, `05_clasificadores_binarios.json` | Tasa base de la clase (campo `tasa_base_sube`) |
| 14 | Interpretabilidad y semáforo de monitoreo | **No desplegado** | — | — |
| 15 | Minería de textos: noticias, calidad y señal de texto | Desplegado | `texto_noticias.html`, `11_noticias_calidad.json`, `12_senal_texto.json` | Tasa base de la clase; AUC frente a 0,5; permutación entre activos |

## Por qué no se desplegaron tres

1. **Series de tiempo.** Exige elegir y validar un modelo por activo (orden de ARIMA o especificación de volatilidad), con ventanas móviles y sin mirar el futuro, para 26 activos. El plazo de la entrega (el trabajo se asignó con días de margen) no alcanzó para hacerlo con ese rigor; un modelo sin su validación habría contradicho la regla del proyecto de no publicar afirmaciones sin sustento.
2. **Grafos de correlación.** La matriz de correlación ya existe (`04_matriz_correlacion_covarianza.json`) y alimenta el clustering, pero falta construir el grafo, calcular la centralidad y generar la red aleatoria de igual densidad como referencia. No se hizo.
3. **Interpretabilidad y semáforo de monitoreo.** Requiere la importancia por permutación sobre los 18 modelos de clasificación y un criterio de monitoreo que, para ser válido, necesita historial de varias semanas. Ese historial hoy es de 0 días (ver `dias_historial_prospectivo` en `12_senal_texto.json`).

El mayor obstáculo fue el tiempo, no una limitación técnica de fondo: los tres son extensiones del pipeline que ya existe.

## Referencias ingenuas pendientes

- **Importancia por permutación** (Tema 14): depende de la interpretabilidad, no desplegada.

## Lo que sí se midió contra su referencia

- Clustering de activos contra la agrupación por sector (`python -m pipeline.referencia_sector`, misma distancia √(½(1−ρ)) y enlace promedio que el sitio, 26 activos, 21 sectores, 2 000 barajadas de sectores con semilla 2026). Al corte principal de 0,5 hay 9 grupos y el acuerdo con el sector es pequeño pero no es azar: ARI 0,107, NMI 0,729, probabilidad por azar 0,022. A 0,3 el NMI sube a 0,910 porque casi cada activo queda solo y hay un sector casi por activo (varios ETF son su propio sector), así que ese valor no dice nada; su ARI es −0,018. A 0,7 quedan 2 grupos y no se distingue del azar (ARI 0,004, probabilidad 0,691). La página `clustering_carteras.html` la muestra y la recalcula en el navegador con la matriz cargada (`referenciaSector` en `js/lib/clustering.js`); ARI, NMI y grupos coinciden con Python, y la probabilidad por azar sale algo distinta (0,026 en vez de 0,022 al corte 0,5) porque el navegador usa otro generador aleatorio con la misma semilla. En DataLab usa la matriz sintética, no la real.
- Señal de texto: AUC 0,637 con intervalo del 95 % de 0,588 a 0,686, frente a 0,5 (azar). El AUC mide si el texto distingue el ánimo de los autores, no si anticipa el precio.
- Prueba de permutación de la recomendación: 0 de 26 activos cambian al agregar el texto y la probabilidad es 1,000; el texto no cambia nada que el azar no cambie. Se publica tal como salió.
- Validación prospectiva: no hay; 0 días de historial.
