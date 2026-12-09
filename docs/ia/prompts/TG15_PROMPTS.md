# Prompts del Tema 15 y su verificación

Herramienta: Claude Code (Claude Sonnet 5.5), sesión del 8 de diciembre de 2026. La fuente de verdad fue `especificacion_b03.md`, convertida desde el PDF de la especificación. Los prompts del grupo fueron mensajes cortos en español; se reproducen resumidos pero sin cambiar su sentido.

| # | Pedido del grupo | Qué produjo la IA | Cómo se verificó |
|---|---|---|---|
| 1 | Pasar el PDF a `.md` y leer solo ese archivo | `especificacion_b03.md` | Lectura de las secciones de misiones y rúbricas |
| 2 | Revisar el proyecto y ver qué mejoras eran viables, con las misiones como prioridad | `auditoria_tema15.md` con lo que faltaba | Comparación punto por punto con la especificación |
| 3 | Misión 4: clustering de carteras | `clustering_carteras.html`, `js/lib/clustering.js`, `13_clustering_carteras.json` | 379 pruebas de JavaScript; dendrograma comparado con scipy (`tests/fixtures/clustering_scipy.json`) |
| 4 | Misión 1: noticias de varias fuentes | `pipeline/noticias.py`, `11_noticias_calidad.json` | 11 pruebas de Python; contrato validado con `tools/validar_contrato.py`; se verificó que Yahoo y Google se omiten por `robots.txt` |
| 5 | Misión 2: sentimiento y señal de texto | `pipeline/texto_datos.py`, `pipeline/texto.py`, `12_senal_texto.json` | 9 pruebas de Python; validación cronológica, intervalo bootstrap y ablación de palabras del activo |
| 6 | Misión 3: señal de texto en la recomendación | `js/recomendaciones.js` con cuatro señales y permutación | 10 pruebas escritas desde la regla de la especificación; resultado real: 0 de 26 cambian, probabilidad 1,000 |
| 7 | Vista de noticias, calidad y señal de texto | `texto_noticias.html`, `js/texto_noticias.js`, textos en 12 idiomas | Revisión en el navegador y pruebas de paridad de idiomas |
| 8 | Cuatro diagramas UML con PNG | `docs/uml/TG15_M1` a `TG15_M4` | Render con PlantUML 1.2026.10 y revisión visual de cada PNG |
| 9 | README, prompts y modelos no desplegados | este archivo, `docs/MODELOS_DEL_CURSO.md` y la sección del README | Las cifras se copiaron de los JSON, no se escribieron de memoria |

## Lo que la IA no verificó

- El encabezado BATD de los diagramas: su formato no está en el repositorio.
- Las traducciones distintas de español e inglés: son borradores de IA, sin revisión de hablantes.
- Que el quechua, el árabe y el hebreo se vean bien en pantalla real.
- Las pruebas E2E y de accesibilidad automatizadas (Playwright, axe): no se ejecutaron.
