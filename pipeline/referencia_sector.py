"""Referencia ingenua del clustering (Tema 9): agrupar los activos por su sector.

Compara los grupos del dendrograma (misma distancia y enlace que js/lib/clustering.js) con los sectores
del universo. Se publica tal como sale; no se ajusta el corte para que coincidan.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.cluster.hierarchy import fcluster, linkage
from scipy.spatial.distance import squareform
from sklearn.metrics import adjusted_rand_score, normalized_mutual_info_score

ROOT = Path(__file__).resolve().parents[1]
CORTES = (0.3, 0.5, 0.7)  # mismos cortes que el sitio
PERMUTACIONES, SEMILLA = 2000, 2026


def etiquetas_dendrograma(corr, h):
    """d = √(½(1 − ρ)), enlace promedio, corte por distancia h (criterio «distance» de scipy)."""
    r = np.clip(np.asarray(corr, dtype=float), -1, 1)
    d = np.sqrt(0.5 * (1 - r))
    np.fill_diagonal(d, 0.0)
    return fcluster(linkage(squareform(d, checks=False), "average"), h, criterion="distance")


def comparar(corr, sectores, cortes=CORTES, permutaciones=PERMUTACIONES, semilla=SEMILLA):
    """ARI y NMI contra los sectores, con la probabilidad de igualar o superar el ARI al barajar los sectores."""
    rng = np.random.default_rng(semilla)
    _, real = np.unique(sectores, return_inverse=True)
    salida = []
    for h in cortes:
        grupos = etiquetas_dendrograma(corr, h)
        ari = adjusted_rand_score(real, grupos)
        barajados = [adjusted_rand_score(rng.permutation(real), grupos) for _ in range(permutaciones)]
        salida.append({
            "corte": h, "grupos": int(len(set(grupos))), "sectores": int(len(set(real))),
            "ari": round(float(ari), 4),
            "nmi": round(float(normalized_mutual_info_score(real, grupos)), 4),
            "p_azar": round(float((1 + sum(b >= ari for b in barajados)) / (1 + permutaciones)), 4),
        })
    return salida


def ejecutar(datos, destino):
    corr = json.loads((datos / "04_matriz_correlacion_covarianza.json").read_text(encoding="utf-8"))
    universo = json.loads((datos / "01_universo_tickers.json").read_text(encoding="utf-8"))
    sector = {u["ticker"]: u["sector"] for u in universo}
    tickers = corr["tickers"]
    faltan = [t for t in tickers if t not in sector]
    if faltan:
        raise ValueError(f"Activos sin sector: {faltan}")
    resultado = {
        "referencia": "Agrupación por sector (Tema 9)",
        "metodo": "distancia √(½(1−ρ)), enlace promedio; ARI y NMI contra el sector; probabilidad por barajar sectores",
        "semilla": SEMILLA, "permutaciones": PERMUTACIONES, "activos": len(tickers),
        "fuente": "04_matriz_correlacion_covarianza.json y 01_universo_tickers.json",
        "resultados": comparar(corr["correlacion"], [sector[t] for t in tickers]),
    }
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(resultado, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return resultado


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--datos", type=Path, default=ROOT / "data_real")
    p.add_argument("--salida", type=Path, default=ROOT / "docs/referencias/clustering_vs_sector.json")
    a = p.parse_args()
    print(json.dumps(ejecutar(a.datos, a.salida), indent=2))  # ASCII: la consola de Windows no admite √
