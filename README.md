<div align="center">

# Investing AI

**Sistema web de modelos predictivos para el mercado bursátil: clasificación de tendencia, regresión de precios y optimización de carteras, con datos reales de Yahoo Finance actualizados automáticamente en la nube.**

[![Demo](https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f?logo=github)](https://suycor.github.io/tg15-investing-ai-noticias-clustering/)
[![QA](https://github.com/SuycoR/tg15-investing-ai-noticias-clustering/actions/workflows/qa.yml/badge.svg)](https://github.com/SuycoR/tg15-investing-ai-noticias-clustering/actions/workflows/qa.yml)
[![Datos](https://github.com/SuycoR/tg15-investing-ai-noticias-clustering/actions/workflows/actualizar-datos.yml/badge.svg)](https://github.com/SuycoR/tg15-investing-ai-noticias-clustering/actions/workflows/actualizar-datos.yml)
[![WCAG 2.2 AA](https://img.shields.io/badge/accesibilidad-WCAG%202.2%20AA-005a9c)](#accesibilidad)
[![Licencia](https://img.shields.io/badge/licencia-CC%20BY%204.0-lightgrey)](LICENSE)

https://suycor.github.io/tg15-investing-ai-noticias-clustering/

</div>

> [!IMPORTANT]
> Proyecto **educativo y de demostración**. Los pronósticos, las carteras y los backtests **no son asesoría de inversión**. El Trading y la liga son **simulados**: no se conectan cuentas ni se ejecutan órdenes reales.

## Contenido

- [Qué es](#qué-es)
- [Demo y URLs](#demo-y-urls)
- [Los dos modos de datos: DataLab y Reales · Yahoo](#los-dos-modos-de-datos-datalab-y-reales--yahoo)
- [Cómo funciona de punta a punta](#cómo-funciona-de-punta-a-punta)
- [Automatización en la nube (GitHub Actions)](#automatización-en-la-nube-github-actions)
- [Qué se ejecuta dónde: Python vs JavaScript](#qué-se-ejecuta-dónde-python-vs-javascript)
- [Módulos del sitio](#módulos-del-sitio)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Empezar: ejecutar, copiar y desplegar tu propia versión](#empezar-ejecutar-copiar-y-desplegar-tu-propia-versión)
- [Cómo extender el sistema con un módulo nuevo](#cómo-extender-el-sistema-con-un-módulo-nuevo)
- [Pruebas y calidad](#pruebas-y-calidad)
- [Accesibilidad e idiomas](#accesibilidad)
- [Limitaciones declaradas](#limitaciones-declaradas)
- [Origen, créditos y licencia](#origen-créditos-y-licencia)

## Qué es

Un sitio web completo (HTML, CSS y JavaScript puros, sin compilación) que muestra, para un universo fijo de **26 activos** (acciones, ETF sectoriales, ETF globales y mineras con operaciones en Perú):

- **Clasificación binaria de tendencia a 30 sesiones** (SUBE ▲ o BAJA ▼) con **18 modelos** (11 de Machine Learning y 7 de Deep Learning).
- **Regresión de precio a 30 sesiones** con **18 modelos** (11 de ML y 7 de DL), con mediana, banda p10–p90 y cono de volatilidad.
- **Optimización de carteras**: frontera de Markowitz y frentes multiobjetivo NSGA-II y NSGA-III (con CVaR).
- **Portafolios en 3 niveles de riesgo** y **backtesting walk-forward** frente a SPY, QQQ, EPU y 1/N.
- **Recomendaciones educativas**, comparador, vigilancia con alertas, trading simulado y liga ficticia.
- Accesibilidad avanzada (teclado, voz, cámara, un interruptor) y **13 idiomas**.

Todo el cómputo pesado (descarga de datos, entrenamiento, optimización y backtesting) lo hace **Python en GitHub Actions**, sin servidor propio, y publica **archivos JSON** dentro del mismo repositorio. La interfaz, alojada en **GitHub Pages**, **lee esos JSON** y calcula en el navegador solo lo que se indica en [Qué se ejecuta dónde](#qué-se-ejecuta-dónde-python-vs-javascript).

Es una **línea base** reutilizable: la estructura, las convenciones y el contrato de datos están pensados para que otros equipos la copien, la personalicen y le agreguen módulos.

## Demo y URLs

Base del sitio: `https://suycor.github.io/tg15-investing-ai-noticias-clustering/`

| Página | Qué muestra | URL |
|---|---|---|
| Dashboard (inicio) | Indicadores del mercado, velas y universo de 26 activos | https://suycor.github.io/tg15-investing-ai-noticias-clustering/index.html |
| Detalle de activo | Precio, velas, qué dicen los modelos de un activo | https://suycor.github.io/tg15-investing-ai-noticias-clustering/activo.html?t=XLV |
| Comparador | Hasta 5 activos en base 100 | https://suycor.github.io/tg15-investing-ai-noticias-clustering/comparador.html |
| Watchlist y alertas | Seguimiento con alertas de precio o variación | https://suycor.github.io/tg15-investing-ai-noticias-clustering/watchlist.html |
| Historial de órdenes | Órdenes simuladas, filtros y exportación CSV | https://suycor.github.io/tg15-investing-ai-noticias-clustering/ordenes.html |
| Clasificación | 18 modelos: SUBE o BAJA, consenso, métricas | https://suycor.github.io/tg15-investing-ai-noticias-clustering/clasificacion.html |
| Regresión | Pronóstico de precio a 30 sesiones | https://suycor.github.io/tg15-investing-ai-noticias-clustering/regresion.html |
| Recomendaciones | Sugerencia educativa por activo (2 de 3 señales) | https://suycor.github.io/tg15-investing-ai-noticias-clustering/recomendaciones.html |
| Optimizador | Markowitz, NSGA-II y NSGA-III | https://suycor.github.io/tg15-investing-ai-noticias-clustering/optimizador.html |
| Portafolios | Tres niveles de riesgo con la razón de cada activo | https://suycor.github.io/tg15-investing-ai-noticias-clustering/portafolios.html |
| Backtesting | Curvas de capital y caídas frente a SPY, QQQ, EPU y 1/N | https://suycor.github.io/tg15-investing-ai-noticias-clustering/backtesting.html |
| Trading simulado | Órdenes simuladas con confirmación | https://suycor.github.io/tg15-investing-ai-noticias-clustering/trading.html |
| Leaderboard | Liga ficticia con tu posición | https://suycor.github.io/tg15-investing-ai-noticias-clustering/leaderboard.html |
| Perfil | Perfil de riesgo orientativo y datos locales | https://suycor.github.io/tg15-investing-ai-noticias-clustering/perfil.html |
| Configuración | Idioma, zona horaria, formatos, auditoría i18n | https://suycor.github.io/tg15-investing-ai-noticias-clustering/configuracion.html |
| Ayuda | Primeros pasos, atajos, voz, glosario | https://suycor.github.io/tg15-investing-ai-noticias-clustering/ayuda.html |
| Acerca de | Qué es real y qué es sintético, modelos, tecnologías | https://suycor.github.io/tg15-investing-ai-noticias-clustering/acerca.html |
| Clustering de carteras | Cinco carteras, «Enviar» al clustering, dendrograma, siete métricas y referencia por sector | https://suycor.github.io/tg15-investing-ai-noticias-clustering/clustering_carteras.html |
| Noticias y señal de texto | Calidad de las noticias por activo, motores de sentimiento y señal de texto | https://suycor.github.io/tg15-investing-ai-noticias-clustering/texto_noticias.html |
| Página no encontrada | Salida para rutas desconocidas | https://suycor.github.io/tg15-investing-ai-noticias-clustering/404.html |

**Vistas listas para presentar** (el estado de la vista vive en la URL):

| Vista | URL |
|---|---|
| Datos reales de Yahoo, Dashboard | https://suycor.github.io/tg15-investing-ai-noticias-clustering/index.html?modo=real |
| Datos reales, Clasificación | https://suycor.github.io/tg15-investing-ai-noticias-clustering/clasificacion.html?modo=real |
| Datos reales, Regresión | https://suycor.github.io/tg15-investing-ai-noticias-clustering/regresion.html?modo=real |
| Datos reales, Optimizador | https://suycor.github.io/tg15-investing-ai-noticias-clustering/optimizador.html?modo=real |
| Datos reales, Backtesting del nivel Moderado | https://suycor.github.io/tg15-investing-ai-noticias-clustering/backtesting.html?modo=real&nivel=Moderado |
| Datos reales, activo con rango personalizado | https://suycor.github.io/tg15-investing-ai-noticias-clustering/?modo=real&t=XLV&rango=3m&desde=2025-06-01&hasta=2026-11-18 |
| Comparador con activos elegidos | https://suycor.github.io/tg15-investing-ai-noticias-clustering/comparador.html?activos=NVDA,AAPL |
| Interfaz en inglés | https://suycor.github.io/tg15-investing-ai-noticias-clustering/index.html?lang=en-US |

Parámetros de URL: `modo` (`real` o `profesor`, este último es el identificador interno de **DataLab**), `lang` (cualquiera de los 13 idiomas), `t` (activo), `nivel` (`Conservador`, `Moderado`, `Agresivo`), `activos` y `periodo` (Comparador), `rango`, `desde` y `hasta` (rango de fechas).

**Datos y automatización** (también públicos):

| Recurso | URL |
|---|---|
| Metadatos de los datos reales (fecha de corte, versiones, duración) | https://suycor.github.io/tg15-investing-ai-noticias-clustering/data_real/meta.json |
| Pronósticos y modelos de clasificación (reales) | https://suycor.github.io/tg15-investing-ai-noticias-clustering/data_real/05_clasificadores_binarios.json |
| Pronósticos y modelos de regresión (reales) | https://suycor.github.io/tg15-investing-ai-noticias-clustering/data_real/06_regresores_precio_30d.json |
| Optimización (reales) | https://suycor.github.io/tg15-investing-ai-noticias-clustering/data_real/07_optimizador_markowitz_nsga.json |
| Repositorio | https://github.com/SuycoR/tg15-investing-ai-noticias-clustering |
| Workflow de actualización de datos | https://github.com/SuycoR/tg15-investing-ai-noticias-clustering/actions/workflows/actualizar-datos.yml |
| Workflow de pruebas (QA) | https://github.com/SuycoR/tg15-investing-ai-noticias-clustering/actions/workflows/qa.yml |
| Ejecutar la actualización a mano | https://github.com/SuycoR/tg15-investing-ai-noticias-clustering/actions/workflows/actualizar-datos.yml (botón **Run workflow**) |

## Los dos modos de datos: DataLab y Reales · Yahoo

El selector de la barra superior alterna entre dos fuentes con **el mismo código y el mismo esquema de datos**:

| Modo | Qué son los datos | Dónde están | Para qué sirve |
|---|---|---|---|
| **DataLab** (por defecto al abrir por primera vez) | Datos **precargados durante el desarrollo**, para pruebas de laboratorio. Historia, OHLCV, probabilidades, pronósticos, frentes de optimización y backtesting son **sintéticos**, anclados al último precio y a la volatilidad, beta y correlación reales de cada activo al 11-nov-2026 | `data/` (13 JSON, no se modifican) | Practicar y probar la interfaz con un escenario fijo y reproducible |
| **Reales · Yahoo [fecha]** | Datos **vivos**: precios ajustados de Yahoo Finance descargados con `yfinance`, y modelos entrenados con ellos. La fecha del rótulo es la del último cierre publicado | `data_real/` (13 JSON + `precios/` + 12 `cortes/` mensuales) | Ver el sistema funcionando con mercado real, que se actualiza solo |

Detalles verificados en el código:

- En **DataLab** los frentes NSGA-II y NSGA-III están construidos a partir de la curva de Markowitz con pequeñas perturbaciones: **no se ejecutó ningún algoritmo evolutivo** (lo declara la propia interfaz). Los modelos de clasificación y regresión de DataLab tampoco se entrenaron: sus probabilidades y precios son sintéticos. El generador de estos 13 archivos **no está incluido** en este repositorio.
- En **Reales · Yahoo** todo lo que muestran Clasificación, Regresión, Optimizador, Portafolios y Backtesting lo **calculó Python** con esos precios (ver [Qué se ejecuta dónde](#qué-se-ejecuta-dónde-python-vs-javascript)).
- La interfaz recuerda el último modo elegido en el navegador (`localStorage`, clave `eia_modo`). Con `?modo=real` se abre directamente en datos reales.

## Cómo funciona de punta a punta

```mermaid
flowchart LR
    Y[Yahoo Finance] -->|yfinance, Python| A
    subgraph A[GitHub Actions - Python 3.12]
        D[Descarga y validación OHLCV] --> V[Variables causales]
        V --> M[36 modelos: 18 clasificadores y 18 regresores]
        M --> O[Markowitz, NSGA-II y NSGA-III]
        O --> B[Backtesting walk-forward]
        B --> VC[Validador de contrato]
    end
    VC -->|commit solo a data_real| R[(Repositorio: JSON)]
    R -->|reconstruye| P[GitHub Pages]
    P --> W[Navegador: HTML + JavaScript]
    W -->|lee JSON, recalcula con Web Workers| U[Usuario]
```

1. **Cron de GitHub Actions** ejecuta `python -m pipeline.ejecutar` (Python 3.12, `ubuntu-latest`, CPU).
2. El pipeline **descarga** los precios, **construye variables**, **entrena y evalúa** los 36 modelos, **optimiza** carteras y hace el **backtesting**. Todo se genera primero en una carpeta temporal.
3. `tools/validar_contrato.py` **valida** estructura, nombres, coherencia, embargo temporal y un presupuesto de 15 MB. Solo si pasa se reemplaza `data_real/`.
4. El workflow hace **commit únicamente de `data_real/`** a `main` (comprueba que ningún otro archivo cambió) y pide **reconstruir GitHub Pages**.
5. El navegador abre el sitio estático, **lee los JSON** y pinta. Con datos reales y un rango personalizado, **recalcula en Web Workers** (JavaScript) Markowitz, NSGA y backtesting.

No hay servidor, base de datos ni claves: el "backend" es Python en Actions y el "almacenamiento" son los JSON del repositorio.

## Automatización en la nube (GitHub Actions)

Dos workflows en `.github/workflows/`:

| Workflow | Cuándo corre | Qué hace |
|---|---|---|
| **Actualizar datos reales** (`actualizar-datos.yml`) | **Lunes a viernes a las 22:15 UTC** (17:15 en Lima), modo `diario`. **Domingos a las 06:00 UTC** (01:00 en Lima), modo `cortes`. Y **a pedido** (`workflow_dispatch`) con modo `diario`, `cortes` o `completo` | Descarga, entrena, optimiza, hace backtesting, valida y publica `data_real/` |
| **QA** (`qa.yml`) | En cada push y pull request a `main` | Pruebas unitarias (Node y Python), validador de contrato, escaneo de secretos (Gitleaks) y pruebas E2E con accesibilidad (Playwright + axe) |

Modos del pipeline:

| Modo | Qué genera | Duración típica |
|---|---|---|
| `diario` | Los 13 JSON del corte más reciente y conserva los cortes históricos existentes. **Reentrena los 36 modelos** con el último dato | unos 9 minutos (547 s en la última ejecución publicada del sistema de origen) |
| `cortes` | Lo anterior, más **12 cortes históricos mensuales** (se reentrena todo en cada corte) | bastante más |
| `completo` | Igual que `cortes` | bastante más |

**Frecuencia y desfase.** El cron corre una vez por día hábil, **después del cierre de Nueva York** (16:00 hora de NY son las 20:00 o 21:00 UTC según el horario de verano). La fecha de corte es **la última sesión de NYSE ya cerrada** al momento de ejecutar (calendario `exchange-calendars`, con festivos y cierres anticipados). Por eso un visitante ve normalmente datos del cierre más reciente o del anterior. Puede verse un desfase mayor porque GitHub **retrasa** a veces los cron programados, o porque una ejecución **falla** y se conserva la última publicación validada. Ocurrió el 03-dic-2026: el pipeline abortó con `EPU: OHLC incoherente` (validación de coherencia de un dato de Yahoo) y se mantuvo el corte anterior. La interfaz marca los datos como vencidos si superan el umbral de días hábiles.

**Controles del pipeline** (todo en `pipeline/` y `tools/validar_contrato.py`):

- Reintentos con espera al descargar, cierres ajustados por splits y dividendos, y rechazo de huecos mayores a 2 sesiones, precios no positivos u OHLC incoherentes.
- Variables **causales**: cada ventana solo usa información hasta el cierre de su fecha. Prueba externa de las **últimas 252 fechas**, con **embargo de 30 sesiones** entre entrenamiento y prueba; el escalado se ajusta solo con el entrenamiento.
- `diario` **no reutiliza pesos de DL** entrenados antes: reentrena con el mismo presupuesto reducido (3 épocas, máximo 15, *early stopping* con paciencia 3).
- Publicación atómica con respaldo: si falla el reemplazo de `data_real/`, se restaura el anterior.
- Un workflow en curso no se pisa (`concurrency`), y solo corre en la rama `main`.

> **Nota sobre cron en GitHub:** en repositorios públicos, GitHub **pausa los workflows programados** tras 60 días sin actividad en el repositorio. Basta con reactivar el workflow desde la pestaña *Actions* o con un commit.

Detalle del método (embargo, hiperparámetros, métricas y limitaciones) en [`pipeline/README.md`](pipeline/README.md).

## Qué se ejecuta dónde: Python vs JavaScript

**Regla general:** los modelos de Machine Learning, Deep Learning y la extracción de datos corren **solo en Python (GitHub Actions)**. El navegador **no entrena ni hace inferencia de ML**: lee resultados ya calculados. Lo único que el navegador **recalcula** es optimización (Markowitz, NSGA-II, NSGA-III) y backtesting, y solo en modo *Reales · Yahoo* cuando eliges otra ventana de fechas.

Dónde se serializa cada cosa:

| Qué | Formato | Dónde |
|---|---|---|
| Resultados publicados (pronósticos, métricas, frentes, carteras, curvas) | **JSON** | `data_real/` (versionado en el repositorio) |
| Predicciones intermedias de cada modelo por corte | `.npz` (NumPy comprimido) | `pipeline/.cache/modelos/` (caché de Actions, **no versionado**) |
| Pesos de los modelos de DL | `.pt` (`torch.save`) | `pipeline/.cache/modelos/` (caché, **no versionado**) |
| Modelos de ML de scikit-learn, XGBoost y LightGBM | **No se serializan** (ni Joblib ni Pickle): se entrenan en cada ejecución y solo se guardan sus predicciones | no aplica |
| Precios por activo (OHLCV) | JSON | `data_real/precios/<TICKER>.json` |

### Extracción de datos

| Componente | Python | JavaScript | Dónde corre | Cuándo |
|---|:---:|:---:|---|---|
| Descarga de precios y VIX de Yahoo Finance (`yfinance`), calendario NYSE, validación, relleno de huecos ≤ 2 sesiones | **Sí (100 %)** | No | GitHub Actions | Cada día hábil 22:15 UTC y a pedido |
| Lectura de los JSON ya publicados | No | **Sí** | Navegador | Al abrir cada página |

El navegador **nunca** contacta a Yahoo Finance: solo lee archivos del mismo sitio.

### Modelos de clasificación (18): SUBE o BAJA a 30 sesiones

Entrenados en Python, con los 26 activos juntos (modelo de panel). Etiqueta: ¿el retorno a 30 sesiones es positivo? Salida: probabilidad de SUBE.

| # | Modelo | Implementación | Python | JavaScript | Entrenado y ejecutado en | Persistencia |
|---|---|---|:---:|:---:|---|---|
| 1 | Regresión logística | scikit-learn `LogisticRegression` | Sí | No | Actions (CPU) | Solo predicciones (JSON) |
| 2 | SVC (kernel RBF) | scikit-learn `SVC(probability=True)`, ≤ 12.000 filas recientes | Sí | No | Actions | Solo predicciones |
| 3 | k-vecinos (kNN, k=50) | scikit-learn `KNeighborsClassifier`, ≤ 12.000 filas | Sí | No | Actions | Solo predicciones |
| 4 | Naive Bayes gaussiano | scikit-learn `GaussianNB` | Sí | No | Actions | Solo predicciones |
| 5 | Árbol de decisión (prof. 5) | scikit-learn `DecisionTreeClassifier` | Sí | No | Actions | Solo predicciones |
| 6 | Random Forest (80 árboles, prof. 6) | scikit-learn `RandomForestClassifier` | Sí | No | Actions | Solo predicciones |
| 7 | Extra Trees (80 árboles, prof. 6) | scikit-learn `ExtraTreesClassifier` | Sí | No | Actions | Solo predicciones |
| 8 | AdaBoost (50 estimadores) | scikit-learn `AdaBoostClassifier` | Sí | No | Actions | Solo predicciones |
| 9 | Gradient Boosting (80 iter., 15 hojas) | scikit-learn `HistGradientBoostingClassifier` | Sí | No | Actions | Solo predicciones |
| 10 | XGBoost (80 árboles, prof. 4) | `xgboost.XGBClassifier` | Sí | No | Actions | Solo predicciones |
| 11 | LightGBM (80 árboles, 15 hojas) | `lightgbm.LGBMClassifier` | Sí | No | Actions | Solo predicciones |
| 12 | MLP (red densa, 20 sesiones aplanadas) | PyTorch | Sí | No | Actions (CPU) | Predicciones (JSON); pesos `.pt` en caché |
| 13 | RNN simple (60 sesiones) | PyTorch `nn.RNN` | Sí | No | Actions | ídem |
| 14 | LSTM | PyTorch `nn.LSTM` | Sí | No | Actions | ídem |
| 15 | GRU | PyTorch `nn.GRU` | Sí | No | Actions | ídem |
| 16 | BiLSTM | PyTorch `nn.LSTM(bidirectional)` | Sí | No | Actions | ídem |
| 17 | CNN 1D | PyTorch `nn.Conv1d` | Sí | No | Actions | ídem |
| 18 | Transformer (2 capas, 4 cabezas, posición entrenable) | PyTorch `nn.TransformerEncoder` | Sí | No | Actions | ídem |

En el navegador (JavaScript) solo se **muestra** el resultado y se calcula el **consenso** (votos SUBE/BAJA, probabilidad media y mapa de calor) a partir de las 18 probabilidades publicadas.

### Modelos de regresión (18): precio a 30 sesiones

Los regresores de ML estiman log-retornos a 5, 10, 15, 20, 25 y 30 sesiones y se **interpolan** desde el horizonte cero; los de DL aprenden los 30 log-retornos directamente. Mediana y bandas salen de los 18 caminos publicados, con un cono de volatilidad de 252 días.

| # | Modelo | Implementación | Python | JavaScript | Entrenado y ejecutado en | Persistencia |
|---|---|---|:---:|:---:|---|---|
| 1 | Regresión lineal | scikit-learn `LinearRegression` (vía `MultiOutputRegressor`) | Sí | No | Actions | Solo predicciones (JSON) |
| 2 | Ridge (α = 1) | scikit-learn `Ridge` | Sí | No | Actions | Solo predicciones |
| 3 | Lasso (α = 0,001) | scikit-learn `Lasso` | Sí | No | Actions | Solo predicciones |
| 4 | Elastic Net (α = 0,001; l1 = 0,5) | scikit-learn `ElasticNet` | Sí | No | Actions | Solo predicciones |
| 5 | SVR (kernel RBF) | scikit-learn `SVR`, ≤ 12.000 filas | Sí | No | Actions | Solo predicciones |
| 6 | k-vecinos (kNN, k=50) | scikit-learn `KNeighborsRegressor`, ≤ 12.000 filas | Sí | No | Actions | Solo predicciones |
| 7 | Árbol de decisión (prof. 5) | scikit-learn `DecisionTreeRegressor` | Sí | No | Actions | Solo predicciones |
| 8 | Random Forest | scikit-learn `RandomForestRegressor` | Sí | No | Actions | Solo predicciones |
| 9 | Gradient Boosting | scikit-learn `HistGradientBoostingRegressor` | Sí | No | Actions | Solo predicciones |
| 10 | XGBoost | `xgboost.XGBRegressor` | Sí | No | Actions | Solo predicciones |
| 11 | LightGBM | `lightgbm.LGBMRegressor` | Sí | No | Actions | Solo predicciones |
| 12–18 | MLP, RNN, LSTM, GRU, BiLSTM, CNN 1D, Transformer | PyTorch (misma arquitectura que en clasificación, 30 salidas) | Sí | No | Actions (CPU) | Predicciones (JSON); pesos `.pt` en caché |

El sistema **no incluye modelos econométricos de series de tiempo** (por ejemplo ARIMA o GARCH): la regresión es de panel con variables técnicas (retornos, volatilidad, RSI, MACD, medias móviles, volumen, beta y correlación con SPY, mercado, VIX y grupo). La regresión lineal existe **solo en Python** (scikit-learn); no hay una versión en JavaScript.

### Optimización, backtesting y estadística

| Componente | Python | JavaScript | Detalle |
|---|:---:|:---:|---|
| **Markowitz** (frontera eficiente, tope 25 % por activo, sin cortos) | **Sí** | **Sí** | Python: `cvxpy` con el solver CLARABEL, 35 objetivos de retorno, μ mezcla de mediana anualizada y CAPM, Σ Ledoit-Wolf de 252 días. JavaScript: `js/lib/markowitz.js`, algoritmo de pares con condiciones KKT |
| **NSGA-II** (retorno y volatilidad) | **Sí** | **Sí** | Python: `pymoo`, 200 generaciones, semilla 2026, reparación al símplex. JavaScript: implementación propia en `js/lib/nsga2.js` (población 100 y 150 generaciones por defecto, cruce SBX, mutación polinómica) |
| **NSGA-III** (retorno, volatilidad y CVaR 95 %) | **Sí** | **Sí** | Python: `pymoo`, 200 generaciones, direcciones Das-Dennis. JavaScript: implementación propia en `js/lib/nsga3.js` |
| **Tres carteras de riesgo** (mínima volatilidad, máximo Sharpe, máximo retorno) | **Sí** | No | `pipeline/optimizador.py`, elegidas del frente NSGA-II |
| **Backtesting walk-forward** (252 sesiones, rebalanceo cada 21, comisión 5 pb) | **Sí** | **Sí** | Python: `pipeline/backtesting.py` (`cvxpy`, SciPy SLSQP). JavaScript: `js/lib/backtest.js` |
| **Estadística** (retornos, volatilidad, Sharpe, Ledoit-Wolf, CVaR, percentiles) | Sí | Sí | Python en el pipeline; JavaScript en `js/lib/estadistica.js` |
| **Recomendaciones** (gana la dirección que sostienen 2 de 3 señales) | No | **Sí** | Regla determinista en `js/recomendaciones.js` sobre los JSON publicados |
| **Trading simulado, watchlist, liga, perfil** | No | **Sí** | Estado local en el navegador (`localStorage`, claves `eia_*`) |

**¿Dónde se ejecuta lo que ves al elegir un algoritmo?**

| Lo que haces en la interfaz | Quién lo calcula |
|---|---|
| Abrir Clasificación, Regresión, Optimizador, Portafolios o Backtesting con la vista por defecto | **Python** lo calculó antes, en Actions. El navegador **lee JSON** |
| Elegir un **corte histórico** mensual | **Python**: son 12 instantáneas ya generadas (`data_real/cortes/`). El navegador las lee |
| En **Reales · Yahoo**, usar **Recalcular con otras fechas** en Optimizador o Backtesting | **JavaScript** en un **Web Worker** del navegador (`js/workers/*.worker.js`), con los cierres reales de `cierres_historicos.json`. Markowitz, NSGA-II y NSGA-III se ejecutan en tu equipo |
| En **DataLab**, intentar recalcular | Está **deshabilitado**: las fronteras y el backtesting se leen del archivo |
| Filtrar, ordenar, cambiar idioma, tema o activo | **JavaScript** (solo presentación) |

### ¿Hay reentrenamiento? ¿Corre en segundo plano?

- **Sí.** Cada ejecución del workflow **reentrena los 36 modelos desde cero** con los datos más recientes (el modo `diario` mantiene un presupuesto reducido de épocas para DL). Corre **en segundo plano en GitHub Actions**, de forma programada, **sin que nadie abra el sistema**.
- **Inferencia.** La predicción "actual" de cada modelo se calcula en Python al final del entrenamiento (se reajusta con todos los datos etiquetados hasta el corte y se predice el último día) y se publica en JSON. **No hay inferencia en el navegador.**
- **Reentrenar desde la interfaz: no.** Es un sitio estático sin servidor. Para forzar nuevos datos y reentrenamiento a pedido, se ejecuta el workflow a mano (botón **Run workflow** en la pestaña *Actions*, modo `diario`). Con ello se actualiza el sitio en unos minutos.

## Módulos del sitio

| Módulo | Qué hace |
|---|---|
| **Dashboard** | Indicadores del mercado, velas OHLC por periodo o fechas y universo de 26 activos con filtros |
| **Watchlist y alertas** | Seguimiento con minigráficos y alertas de precio o variación |
| **Trading simulado** | Órdenes a mercado con vista previa, validación, posiciones e historial (en el navegador) |
| **Leaderboard** | Liga ficticia con tu posición calculada desde tu cartera simulada |
| **Clasificación** | 18 modelos dicen SUBE o BAJA a 30 sesiones: mapa de calor, consenso, métricas y matriz de confusión |
| **Regresión a 30 sesiones** | Mediana, banda p10–p90 y cono de volatilidad; verificación del último precio |
| **Recomendaciones** | Una sugerencia educativa por activo con su fuerza, las señales en contra y una advertencia según tu perfil de riesgo |
| **Optimizador** | Markowitz, NSGA-II y NSGA-III (con CVaR), composición de cada cartera y paso a Trading |
| **Portafolios** | Tres niveles de riesgo con la razón de cada activo |
| **Clustering de carteras** | Dendrograma, grupos y siete métricas de diversificación por cartera, con sensibilidad al corte, comparación y reporte descargable |
| **Noticias y señal de texto** | Fuentes con licencia y `robots.txt`, calidad por activo, cinco motores de sentimiento comparados y validación de la señal |
| **Backtesting** | Curvas de capital y caídas frente a SPY, QQQ, EPU y 1/N, con rebalanceos |
| **Pantallas de apoyo** | Detalle de activo, Comparador, Historial de órdenes, Perfil, Configuración, Ayuda y Acerca de |

## Estructura del repositorio

```text
├── index.html … acerca.html        Páginas (contenedores vacíos + data-i18n)
├── 404.html                        Salida para rutas desconocidas (base dinámica para GitHub Pages)
├── sw.js, manifest.webmanifest     PWA: se instala y abre sin conexión con la última copia guardada
├── assets/                         Iconos SVG, íconos de la app, MediaPipe (cámara)
├── css/styles.css                  Única hoja de estilos (temas, alto contraste, componentes)
├── js/
│   ├── common.js                   Núcleo EIA: datos, modos, i18n, formatos, componentes, ciclo de vida
│   ├── <módulo>.js                 Modelo de vista puro (probado en Node) + pintado
│   ├── lib/                        Algoritmos puros: markowitz, nsga2, nsga3, backtest, estadística, símplex…
│   ├── workers/                    Recálculo fuera del hilo de la interfaz (Modo Reales)
│   └── a11y/                       Panel, teclado, cámara, voz, sonido, barrido
├── locales/                        Un JSON por idioma + index.json
├── data/                           DataLab: 13 JSON precargados (no se modifican)
├── data_real/                      Reales · Yahoo: mismo esquema + cortes/ + precios/ (lo escribe el pipeline)
├── pipeline/                       Python: descarga, variables, modelos ML/DL, optimización, backtesting
│   └── requirements.txt            Dependencias de Python con versiones fijas
├── requirements.txt                Atajo: instala las dependencias del pipeline
├── tools/                          Validador de contrato, i18n, capturas, PWA, generación de informes
├── tests/                          unit/ (Node), e2e/ y a11y/ (Playwright + axe), datos/ (Python)
├── docs/                           Contrato de datos, plan maestro, UML, guías, informes
└── .github/workflows/              actualizar-datos.yml (datos) y qa.yml (pruebas)
```

Cada módulo sigue el mismo patrón: `EIA.modulo({ id, cargar, pintar })`. Las funciones de "modelo de vista" son puras y tienen pruebas. El pintado se repite al cambiar idioma, modo, tema o corte sin recargar. El **contrato de datos** (qué archivos, qué campos) está en [`docs/CONTRATO_DATOS.md`](docs/CONTRATO_DATOS.md) y es la pieza que une Python con JavaScript.

## Empezar: ejecutar, copiar y desplegar tu propia versión

### Ejecutar el sitio en local

```bash
git clone https://github.com/SuycoR/tg15-investing-ai-noticias-clustering.git
cd tg15-investing-ai-noticias-clustering
python -m http.server 8000
```

Abre http://127.0.0.1:8000 (la cámara y la voz necesitan `localhost` o HTTPS).

### Regenerar los datos reales en tu equipo (opcional)

```bash
python -m venv .venv
.venv/Scripts/python -m pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu
.venv/Scripts/python -m pip install -r requirements.txt
.venv/Scripts/python -m pipeline.ejecutar --salida data_real --modo diario
.venv/Scripts/python tools/validar_contrato.py data_real --modo real
```

(En Linux o macOS, `.venv/bin/python`.) Instala primero PyTorch desde el índice de CPU: es mucho más liviano que el predeterminado. Python 3.12.

### Tener tu propia copia con despliegue y actualización automáticos

1. Crea tu copia: botón **Fork** del repositorio, o **Use this template** si está habilitado, o clona y sube a un repositorio nuevo **público** tuyo.
2. **Settings → Pages**: *Source* = *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
3. **Actions**: habilita los workflows (en un fork vienen desactivados). Si pide permisos de escritura, deja *Read and write permissions* en **Settings → Actions → General → Workflow permissions**.
4. En **Actions → Actualizar datos reales → Run workflow**, elige `diario`. Al terminar, el sitio se reconstruye con los datos nuevos.
5. El cron queda activo solo en la rama por defecto. Desde entonces los datos se actualizan solos cada día hábil.

El sitio usa rutas relativas y `sw.js` calcula su alcance, así que funciona igual bajo `/<repositorio>/` en Pages y en local. Cambia las URLs de este README por las de tu usuario y repositorio.

## Cómo extender el sistema con un módulo nuevo

El diseño es modular: el sitio y el pipeline solo se hablan por **JSON con un contrato**. Para sumar un módulo (por ejemplo, uno que genere señales a partir de noticias):

1. **Datos (Python).** Agrega un archivo en `pipeline/` que produzca un JSON y regístralo en `pipeline/ejecutar.py` junto con los demás. Documenta su esquema en `docs/CONTRATO_DATOS.md` y valida sus campos en `tools/validar_contrato.py`. El workflow ya publica toda la carpeta `data_real/` y **rechaza cualquier cambio fuera de ella**.
2. **Página (HTML).** Crea `<modulo>.html` copiando la estructura de `clasificacion.html` (contenedores vacíos con `data-i18n`).
3. **Lógica (JS).** Crea `js/<modulo>.js` con el patrón de `js/clasificacion.js` (modelo de vista puro + pintado + `EIA.modulo`). Lee tus datos con `EIA.datos("NN_archivo.json")`.
4. **Navegación y PWA.** Agrega la página en `js/common.js` (tablas `PAGES` y `NAVEGACION`) y los archivos nuevos en las listas de `sw.js` (`PAGINAS`, `CODIGO`).
5. **Textos.** Agrega las claves en `locales/es-PE.json` y `locales/en-US.json` (los demás idiomas caen a español si faltan).
6. **Pruebas.** Añade una prueba en `tests/unit/` siguiendo las existentes. Las pruebas de PWA e i18n fallan si algo queda sin registrar, y es lo esperado.

Reglas que conviene respetar: no se modifica `data/`; ninguna cifra se escribe a mano en el código (se lee del JSON o se deriva y se declara); la clasificación es solo SUBE o BAJA; nunca solo color (palabra y símbolo); los comentarios del código están en español.

## Pruebas y calidad

```bash
node --test "tests/unit/*.test.mjs"                                  # 340 pruebas unitarias del sitio
python -m unittest discover -s tests/datos -p "test_*.py" -v         # contratos e integridad de datos
python -m unittest discover -s pipeline/tests -p "test_*.py" -v      # causalidad y descarga
python tools/validar_contrato.py data --modo profesor                # DataLab
python tools/validar_contrato.py data_real --modo real               # Reales · Yahoo
npm ci --prefix tests --ignore-scripts
npx --prefix tests playwright install chromium
npm --prefix tests run test:e2e                                      # navegador + axe, ambos temas y anchos
```

Cada push y pull request pasa por GitHub Actions: pruebas, escaneo de secretos con Gitleaks y la suite de navegador.

## Accesibilidad

El sitio apunta a **WCAG 2.2 AA**. El **Centro de accesibilidad** (`Alt+Shift+A`) ofrece: teclado y lector de pantalla, lectura y sonificación de gráficos, preferencias visuales (tamaño de texto, alto contraste, reducir movimiento), **puntero con la cabeza o las manos** (MediaPipe, procesado solo en el navegador), **un interruptor** (barrido) y **voz**. La cámara y la voz piden consentimiento; para entender la voz, Chrome y Edge envían el audio a su propio servicio. Guía en [`docs/guia-usuario/accesibilidad.md`](docs/guia-usuario/accesibilidad.md).

**Idiomas (13):** español (Perú) como fuente, English (completo) y árabe, hebreo, japonés, chino, coreano, hindi, ruso, portugués, francés, alemán y quechua (borradores generados con IA, **no revisados por hablantes**; el sitio lo indica). Se cambia en la barra superior, en Configuración o con `?lang=<etiqueta>`; hay soporte de derecha a izquierda. Detalle en [`docs/i18n/`](docs/i18n/README.md).

## Tema 15: noticias, texto y clustering

Agregado al sistema para el trabajo grupal del Tema 15 (Minería de Datos, FISI80). Detalle de lo desplegado y de lo que no: [`docs/MODELOS_DEL_CURSO.md`](docs/MODELOS_DEL_CURSO.md).

| Misión | Qué se agregó | Contrato | Cómo regenerarlo |
|---|---|---|---|
| 1. Noticias | `pipeline/noticias.py`: cuatro fuentes con `robots.txt`, deduplicación por título y por coseno, calidad por activo | `data_real/11_noticias_calidad.json` | `python -m pipeline.noticias` |
| 2. Sentimiento y señal de texto | `pipeline/texto_datos.py` y `pipeline/texto.py`: cinco motores comparados con las etiquetas de los autores y señal con encogimiento | `data_real/12_senal_texto.json` | `python -m pipeline.texto_datos` y luego `python -m pipeline.texto` (unos 20 minutos por FinBERT y RoBERTa) |
| 3. Integración | `js/recomendaciones.js`: regla de cuatro señales, fuerza y prueba de permutación (2 000 barajadas, semilla 2026) | usa 05, 06, 10 y 12 | se calcula en el navegador |
| 4. Clustering de carteras | `clustering_carteras.html` y `js/lib/clustering.js`, verificado contra scipy | `13_clustering_carteras.json` | se calcula en el navegador |

Pruebas del tema: `python -m unittest pipeline.tests.test_noticias pipeline.tests.test_texto` y `node --test "tests/unit/*.test.mjs"`.

Diagramas UML del tema (`.puml` y PNG): [`docs/uml/`](docs/uml/README.md). Prompts usados y su verificación: [`docs/ia/prompts/TG15_PROMPTS.md`](docs/ia/prompts/TG15_PROMPTS.md).

Resultados publicados tal como salieron: AUC de la señal de texto 0,637; la prueba de permutación no encuentra efecto del texto sobre la recomendación (0 de 26 cambian, probabilidad 1,000); no hay validación prospectiva (0 días de historial); tres modelos del curso no se desplegaron y su razón está documentada.

## Limitaciones declaradas

- Los precios de Yahoo Finance (por `yfinance`, proyecto no afiliado a Yahoo) pueden tener retrasos o errores. La historia ajustada puede revisarse después de un corte; no es una base *point-in-time*.
- El universo es fijo (26 activos): hay **sesgo de supervivencia**.
- Los modelos predicen poco y los resultados se publican **tal como salen**, aunque sean desfavorables. Las fichas de cada módulo lo muestran.
- En DataLab los modelos, frentes y backtesting son sintéticos y no sirven para sacar conclusiones de mercado.
- Las traducciones distintas de español e inglés no están revisadas por hablantes.
- **No hay validación prospectiva todavía:** el registro empieza a acumular días desde la primera señal guardada; hasta entonces la señal de texto solo se valida con división cronológica, AUC con intervalo y calibración.
- **Cortes mensuales:** el modo `diario` copia los cortes ya publicados, así que al cambiar de mes el índice queda sin el corte nuevo hasta la siguiente ejecución. El modo `incremental` (`python -m pipeline.ejecutar --modo incremental`) reutiliza los cortes publicados y genera solo los que faltan; `cortes` y `completo` reentrenan los 12. Mientras falte ese corte, la prueba `tests/datos/test_cortes.py` falla y se deja así a propósito, sin relajarla.
- El pipeline es **determinista** (semilla 2026) pero depende de las versiones fijadas en `pipeline/requirements.txt` y de que Yahoo entregue los mismos datos.

## Origen, créditos y licencia

Este repositorio es una copia independiente, administrada por separado, del sistema desarrollado por el **Equipo A** del curso de Interacción Humano-Computador (IHC 2026-II, FISI-UNMSM), a partir del material base de **Ernesto D. Cancho-Rodríguez**. Repositorio de referencia: https://github.com/JosMart04/EquipoA_ErnestoInvestingAI. Se conserva el historial de commits original.

El código se desarrolló con asistencia de IA (Claude Code y Codex), declarada en [`docs/ia/DECLARACION_USO_IA.md`](docs/ia/DECLARACION_USO_IA.md); los prompts literales están en [`PROMPTS_USADOS.md`](PROMPTS_USADOS.md).

Este repositorio parte de la línea base `w14-investing-ai-linea-base` (https://github.com/mbaernestocr-tech/w14-investing-ai-linea-base), del docente. El código, los textos y los datos sintéticos del material base se distribuyen bajo [CC BY 4.0](LICENSE): conserva la licencia y la atribución al reutilizarlos. Los datos de Yahoo Finance de `data_real/` **no** se incluyen bajo esa licencia y se usan con fines educativos.
