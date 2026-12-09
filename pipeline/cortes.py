"""Cortes mensuales: lista de los 12 previos y reutilización de los ya publicados (sin numpy ni modelos)."""
from pathlib import Path
import shutil


def lista_cortes(fechas, cantidad=12):
    """Último día hábil de cada mes cerrado (el mes del último dato no cuenta), los `cantidad` más recientes."""
    ultimo_mes = fechas[-1][:7]
    por_mes = {}
    for f in fechas:
        if f[:7] < ultimo_mes:
            por_mes[f[:7]] = f
    return list(por_mes.values())[-cantidad:]


def reutilizar_cortes(salida, staging, cortes):
    """Copia a `staging` los cortes ya publicados que siguen en la ventana; devuelve los que faltan generar."""
    faltan = []
    for fecha in cortes:
        origen = Path(salida) / "cortes" / fecha
        # Un corte a medias (sin auditoría) se considera ausente y se regenera.
        if (origen / "auditoria.json").exists():
            shutil.copytree(origen, Path(staging) / "cortes" / fecha)
        else:
            faltan.append(fecha)
    return faltan
