# CLAUDE.md — Investing AI (línea base)

Instrucciones para asistentes de IA y para quien trabaje sobre este repositorio. Es una **línea base** de un sistema web de modelos predictivos bursátiles (clasificación, regresión y optimización de carteras). **Lee primero `README.md`** (qué es, qué se ejecuta en Python y qué en JavaScript, cómo se automatiza) y después `docs/CONTRATO_DATOS.md` (los archivos y campos que unen Python con la interfaz).

## Reglas no negociables

- **`data/` no se modifica nunca** (ni bytes ni finales de línea): es el escenario fijo de DataLab y una prueba verifica sus huellas. Los datos reales van en `data_real/`, con el mismo esquema, y los escribe solo el pipeline.
- **HTML + CSS + JavaScript puros, sin compilación ni frameworks.** ECharts 5.5.1 por CDN. MediaPipe Tasks Vision 1.2.3 solo bajo demanda, al activar la cámara.
- **Un solo `css/styles.css` y un solo `js/common.js`**; no se duplica código entre módulos.
- **DataLab se abre por defecto.** Su identificador interno es `profesor` (en `modo`, `eia_modo`, nombres de claves i18n y de pruebas): no lo renombres, solo cambia el texto visible en `locales/`.
- **Clasificación: solo SUBE o BAJA.** Nunca NEUTRO, MANTENER ni HOLD.
- **Nunca solo color:** palabra + símbolo ▲/▼. Contraste ≥ 4,5:1 en claro y oscuro. Todo con teclado, foco visible, «Saltar al contenido», tabla alternativa por gráfico y sin desborde a 390 px.
- **Ninguna cifra escrita a mano:** todo se lee de los JSON o se deriva y se declara.
- **Textos con i18n** (es-PE y en-US como mínimo) y `Intl`; sin concatenar cadenas visibles.
- **Sin secretos en el repositorio** (yfinance no necesita clave).
- **Sin mirar el futuro:** embargo de 30 sesiones y prueba fuera de muestra. Los resultados se publican tal como salgan; no se ajustan para que las carteras «ganen».
- **Las pruebas se escriben desde la especificación**, no desde el código; nunca se relaja una prueba para que pase.
- **Comentarios del código en español.**
- Atribución de Yahoo Finance / yfinance en `meta.json` y en el README; licencia y atribución CC BY 4.0 conservadas.

## Cómo trabajar

- Rama por cambio → pull request → integrar solo con **QA en verde** (`.github/workflows/qa.yml`). El bot de datos escribe directo en `data_real/**` y en ninguna otra ruta.
- Para agregar un módulo nuevo sigue la sección «Cómo extender el sistema con un módulo nuevo» del README.
- Cambios del contrato de datos: actualiza `docs/CONTRATO_DATOS.md`, `tools/validar_contrato.py`, el pipeline y las pruebas **en el mismo cambio**.

## Comandos

```powershell
python -m http.server 8000                       # http://127.0.0.1:8000
node --test "tests/unit/*.test.mjs"              # pruebas unitarias del sitio
python tools/validar_contrato.py data --modo profesor
python tools/validar_contrato.py data_real --modo real
python -m pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements.txt
python -m pipeline.ejecutar --salida data_real --modo diario
```

## Historial del trabajo previo

`docs/ia/` (bitácora, decisiones, tablero y prompts) y `docs/contexto/` (plan maestro y guía del curso) documentan cómo se construyó el sistema de origen. Son referencia histórica; no es obligatorio mantenerlos al día.
