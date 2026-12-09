# Entrega del Tema 15: lista de control del grupo

Fecha límite: **miércoles 9 de diciembre de 2026, 23:59**, por Classroom. Fuente: sección 9 de `especificacion_b03.md`.

## Se entrega

1. URL del repositorio (público, sin datos personales ni secretos).
2. URL del sitio publicado (GitHub Pages).
3. URL del video, no listado.
4. Archivo `TG15_GrupoX.zip` con la estructura de abajo (informe de máximo 15 páginas).

```
TG15_GrupoX/
  informe/TG15_GrupoX_Informe.docx   módulos nuevos y sus salidas .txt con fecha
  py/                                contratos 11, 12 y 13 validados
  contrato/                          4 .puml modificados y sus PNG
  uml/                               prompts usados y su verificación
  hpe/                               capturas del sitio, ejecución de Actions y QA
  evidencias/
```

## Ya está en el repositorio

| Entregable | Dónde |
|---|---|
| Contratos 11 y 12 | `data_real/11_noticias_calidad.json`, `data_real/12_senal_texto.json` |
| Los 4 diagramas `.puml` y sus PNG | `docs/uml/TG15_M1…M4_*` |
| Prompts y su verificación | `docs/ia/prompts/TG15_PROMPTS.md` |
| Modelos del curso: desplegados y no | `docs/MODELOS_DEL_CURSO.md` |
| Limitaciones declaradas | `README.md`, sección «Limitaciones declaradas» |

## Solo lo puede hacer el grupo

- [ ] **Exportar el contrato 13** desde `clustering_carteras.html` (se calcula en el navegador) y validarlo con `python tools/validar_contrato.py`.
- [ ] **Grabar el video** de 8 a 10 minutos, con todos hablando, sin IA generativa y sin voz sintética. Guion: sistema funcionando, recomendación con fuerza, «Enviar» al clustering, honestidad (qué no se pudo probar, incluida la validación prospectiva), reparto y aprendizajes.
- [ ] **Responder y firmar las 16 preguntas del T3.** Cada respuesta debe ser del grupo.
- [ ] **Informe .docx** (máximo 15 páginas) con las salidas `.txt` fechadas.
- [ ] **Carpeta `hpe/`:** capturas del sitio en Pages, de la ejecución de Actions (`actualizar-datos`) y de QA.
- [ ] **Revisar las 10 traducciones en borrador** con hablantes.
- [ ] **Armar el ZIP y subirlo** junto con las tres URL.

## Preguntar al profesor

(El tamaño del grupo, 10 integrantes frente a los 3 a 4 del PDF, ya lo conoce el profesor: no hace falta preguntarlo.)

- Formato exacto del encabezado BATD de los `.puml` (hoy llevan un encabezado simple y una nota de pendiente).
- Qué es la «invitación de verificación» de la fila de entrega.

## Estado de QA al entregar

Todo está en verde salvo `test_cortes`, que falla por un desfase de cortes mensuales explicado en el README. No se relajó la prueba. Si la ejecución `incremental` de Actions termina bien, el desfase se corrige solo y esta nota sobra.
