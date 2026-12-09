"""Contratos del Tema 15 que generan sus propios scripts (pipeline.noticias y pipeline.texto).

La publicación diaria (pipeline.ejecutar) reemplaza todo data_real/, así que sin esta copia
cada corrida borraría el 11 y el 12.
"""
from pathlib import Path
import shutil

EXTERNOS = ("11_noticias_calidad.json", "12_senal_texto.json")


def conservar_externos(staging, salida):
    """Copia al staging los externos que existan en la salida, sin pisar los que el flujo sí generó."""
    for nombre in EXTERNOS:
        origen = Path(salida) / nombre
        if origen.exists() and not (Path(staging) / nombre).exists():
            shutil.copy2(origen, Path(staging) / nombre)
