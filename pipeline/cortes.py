"""Cortes mensuales: lista de los 12 previos y reutilización de los ya publicados (sin numpy ni modelos)."""
import concurrent.futures as cf
import faulthandler
import math
import multiprocessing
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


def _vigilar(segundos):
    """Initializer de cada hijo: si se cuelga, vuelca la pila de todos sus hilos al log antes de que el padre lo mate."""
    faulthandler.enable()
    faulthandler.dump_traceback_later(max(segundos - 120, 60), exit=False)


def ejecutar_cortes(pendientes, funcion, antes, despues=(), procesos=2, limite_s=2400):
    """Genera los cortes pendientes y devuelve {fecha: resultado}.

    - Con un solo corte no crea procesos: se ejecuta en el actual (nada que repartir).
    - Los hijos se crean con `spawn`: con `fork` después de usar torch/OpenMP el hijo puede quedar
      bloqueado para siempre (ocurrió en Actions: 3 h 44 min sin una línea de log).
    - Cada tanda de `procesos` cortes tiene `limite_s` segundos; si se pasa, se matan los hijos y falla con error claro.
    """
    if len(pendientes) <= 1:
        return {f: funcion(*antes, f, *despues) for f in pendientes}
    resultados = {}
    contexto = multiprocessing.get_context("spawn")
    pool = cf.ProcessPoolExecutor(max_workers=procesos, mp_context=contexto, initializer=_vigilar, initargs=(limite_s,))
    try:
        trabajos = {pool.submit(funcion, *antes, f, *despues): f for f in pendientes}
        plazo = limite_s * math.ceil(len(pendientes) / procesos)
        try:
            for trabajo in cf.as_completed(trabajos, timeout=plazo):
                fecha = trabajos[trabajo]
                resultados[fecha] = trabajo.result()
                print("CORTE HISTÓRICO LISTO " + fecha, flush=True)
        except cf.TimeoutError:
            faltan = sorted(f for f in pendientes if f not in resultados)
            raise RuntimeError(f"Cortes sin terminar tras {plazo} s (posible bloqueo): {', '.join(faltan)}") from None
    finally:
        # Si hubo un bloqueo, shutdown(wait=True) tampoco volvería: se cancelan los pendientes y se matan los hijos.
        hijos = list((getattr(pool, "_processes", None) or {}).values())  # shutdown() vacía el atributo: copiar antes
        pool.shutdown(wait=False, cancel_futures=True)
        for hijo in hijos:
            if hijo.is_alive():
                hijo.terminate()
    return resultados
