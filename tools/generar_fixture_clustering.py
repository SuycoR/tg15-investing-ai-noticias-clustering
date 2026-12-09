"""Genera tests/fixtures/clustering_scipy.json: la referencia de js/lib/clustering.js calculada con scipy y scikit-learn.

Usa data/04 (DataLab, que no cambia nunca) para que la referencia no caduque con los datos reales.
Uso: python tools/generar_fixture_clustering.py
"""
import json
from pathlib import Path
import numpy as np
from scipy.cluster.hierarchy import linkage, fcluster, cophenet
from scipy.spatial.distance import squareform
from sklearn.metrics import silhouette_score

RAIZ = Path(__file__).resolve().parents[1]
CORTES = [0.3, 0.5, 0.7]
M = json.loads(next((RAIZ / "data").glob("04_*.json")).read_text(encoding="utf-8"))
T, R, C = M["tickers"], np.array(M["correlacion"]), np.array(M["covarianza_anual"])

def carteras():
    yield "uniforme_26", {t: 1 / len(T) for t in T}
    sub = T[:10]
    yield "pesos_desiguales_10", {t: (i + 1) / 55 for i, t in enumerate(sub)}

def referencia(pesos):
    idx = [i for i, t in enumerate(T) if pesos.get(t, 0) >= 0.005]
    w = np.array([pesos[T[i]] for i in idx]); w = w / w.sum()
    r, c = R[np.ix_(idx, idx)], C[np.ix_(idx, idx)]
    d = np.sqrt(0.5 * (1 - np.clip(r, -1, 1))); np.fill_diagonal(d, 0)
    Z = linkage(squareform(d, checks=False), "average")
    coph_corr, coph = cophenet(Z, squareform(d, checks=False))
    vol = np.sqrt(np.diag(c))
    mask = ~np.eye(len(idx), dtype=bool)
    salida = {"tickers": [T[i] for i in idx], "pesos": w.tolist(), "Z": Z.tolist(), "cofenetica": float(coph_corr),
              "razon_diversificacion": float((w * vol).sum() / np.sqrt(w @ c @ w)),
              "correlacion_media_ponderada": float((np.outer(w, w)[mask] * r[mask]).sum() / np.outer(w, w)[mask].sum()), "cortes": {}}
    for h in CORTES:
        et = fcluster(Z, t=h, criterion="distance")
        grupos = {}
        for i, g in enumerate(et): grupos.setdefault(int(g), []).append(i)
        pesos_g = sorted((float(w[g].sum()) for g in grupos.values()), reverse=True)
        k = len(grupos)
        salida["cortes"][str(h)] = {
            "k": k, "particion": sorted(sorted(salida["tickers"][i] for i in g) for g in grupos.values()),
            "enc": float(1 / sum(p * p for p in pesos_g)), "peso_mayor_grupo": pesos_g[0], "peso_2_mayores_grupos": pesos_g[0] + (pesos_g[1] if k > 1 else 0),
            "silueta": float(silhouette_score(d, et, metric="precomputed")) if 2 <= k < len(idx) else 0.0}
    return salida

fixture = {"nota": "Generado con tools/generar_fixture_clustering.py (scipy y scikit-learn) sobre data/04_matriz_correlacion_covarianza.json",
           "carteras": {nombre: {"pesos": p, "esperado": referencia(p)} for nombre, p in carteras()}}
destino = RAIZ / "tests" / "fixtures" / "clustering_scipy.json"
destino.write_text(json.dumps(fixture, ensure_ascii=False), encoding="utf-8")
print("escrito", destino, destino.stat().st_size, "bytes")
