# Diagramas UML (Spec W14 G.7.6)

Cinco tipos de diagrama, en PlantUML (`.puml`, la fuente) y PNG (renderizado). Todos usan cuerpos blancos, como el
material de referencia del docente.

| Diagrama | Fuente | Imagen | Qué muestra |
|---|---|---|---|
| Clases (modelo conceptual) | [`../modelo-conceptual/S14_UML_clases.puml`](../modelo-conceptual/S14_UML_clases.puml) | [PNG](../modelo-conceptual/S14_UML_clases.png) | Los 27 conceptos del dominio en 8 paquetes, con atributos, operaciones y relaciones |
| Componentes | [`S14_UML_componentes.puml`](S14_UML_componentes.puml) | [PNG](S14_UML_componentes.png) | Páginas, núcleo, módulos, `js/lib`, workers, accesibilidad, service worker, datos, pipeline y GitHub Actions |
| Secuencia: cambiar de activo y Atrás | [`S14_UML_secuencia_ruta.puml`](S14_UML_secuencia_ruta.puml) | [PNG](S14_UML_secuencia_ruta.png) | `pushState` al cambiar de recurso, `replaceState` al refinar, `popstate`, foco y ruta inválida |
| Secuencia: orden simulada | [`S14_UML_secuencia_orden.puml`](S14_UML_secuencia_orden.puml) | [PNG](S14_UML_secuencia_orden.png) | Validación, diálogo con «SIMULACIÓN», confirmar o cancelar |
| Actividades: recomendación | [`S14_UML_actividades_recomendacion.puml`](S14_UML_actividades_recomendacion.puml) | [PNG](S14_UML_actividades_recomendacion.png) | Señales, regla de 2 de 3, fuerza, perfil y aceptar o descartar con deshacer |
| Casos de uso | [`S14_UML_casos_de_uso.puml`](S14_UML_casos_de_uso.puml) | [PNG](S14_UML_casos_de_uso.png) | Lo que hacen la persona, el docente y el bot de datos, por bloque de la Spec (G.4) |
| Tema 15 · M1 actividades | [`TG15_M1_actividades_noticias.puml`](TG15_M1_actividades_noticias.puml) | [PNG](TG15_M1_actividades_noticias.png) | Recolección con rama «fuente falla», deduplicación y decisión «baja confianza» |
| Tema 15 · M2 componentes | [`TG15_M2_componentes_texto.puml`](TG15_M2_componentes_texto.puml) | [PNG](TG15_M2_componentes_texto.png) | Cinco motores, señal de texto, validación y registro prospectivo (por implementar) |
| Tema 15 · M3 secuencia | [`TG15_M3_secuencia_integracion.puml`](TG15_M3_secuencia_integracion.puml) | [PNG](TG15_M3_secuencia_integracion.png) | Publicación con validador, instantánea diaria y recomendación de cuatro señales con permutación |
| Tema 15 · M4 clases | [`TG15_M4_clases_clustering.puml`](TG15_M4_clases_clustering.puml) | [PNG](TG15_M4_clases_clustering.png) | QuintaCartera, ExportadorDeReporte y ReporteDeClustering |

## Cómo se renderizan

Con `plantuml.jar` 1.2026.10 (release oficial de github.com/plantuml/plantuml) y Java. No hace falta Graphviz: se usa el
motor de diagramación propio de PlantUML (`smetana`).

```powershell
java -jar plantuml.jar -Playout=smetana -tpng -charset UTF-8 docs/uml/*.puml docs/modelo-conceptual/S14_UML_clases.puml
```
