"""Misión 2 del Tema 15: motores de sentimiento y señal de texto (12_senal_texto.json).

Los motores se comparan contra la etiqueta que puso el propio autor del mensaje (alcista=1, bajista=0), con la tasa base y la
exactitud balanceada, e informando siempre la cobertura (la fracción de mensajes en que el motor se atreve a opinar).
La señal de texto es una probabilidad por activo con encogimiento hacia la media del universo. Se valida con división
cronológica (se entrena con lo más antiguo y se prueba con lo más reciente), AUC con intervalo por bootstrap y calibración.
No hay validación prospectiva: la señal nace hoy, y así se declara.
"""
from datetime import datetime, timezone
import json
import re
import time

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold

from .descarga_cierres import CACHE, ROOT
from .noticias import NOMBRES

SEMILLA = 2026
FRACCION_PRUEBA = 0.3
REMUESTRAS = 2000          # bootstrap del AUC
K_ENCOGIMIENTO = (3, 30)   # fuerza del encogimiento hacia la media del universo
NIVEL_IC_PCT = 95          # nivel del intervalo del AUC (percentiles 2,5 y 97,5)
BINES = 5
MODELOS_HF = {"finbert": "ProsusAI/finbert", "roberta_twitter": "cardiffnlp/twitter-roberta-base-sentiment-latest"}
AVISO_PROSPECTIVA = ("Sin validación prospectiva todavía: la señal se validó contra las etiquetas de los autores de mensajes ya "
                     "publicados, no contra rendimientos futuros. Se necesitan semanas de historial propio para medirla.")


# ---------- funciones puras ----------

def limpiar(t):
    """Quita enlaces y menciones; deja los cashtags porque llevan información del activo."""
    return re.sub(r"\s+", " ", re.sub(r"https?://\S+|@\w+", " ", t or "")).strip()


def sin_palabras_de_activo(t, tickers):
    """Ablación: quita símbolos y nombres de los activos para ver si el modelo aprende texto o solo quién es el activo."""
    t = re.sub(r"\$[A-Za-z.]{1,6}\b", " ", t)
    for tk in tickers:
        t = re.sub(rf"\b{re.escape(tk)}\b", " ", t, flags=re.I)
    for nombre in NOMBRES.values():
        for palabra in nombre.split():
            if len(palabra) > 3:
                t = re.sub(rf"\b{re.escape(palabra)}\b", " ", t, flags=re.I)
    return re.sub(r"\s+", " ", t).strip()


def division_cronologica(fechas, fraccion=FRACCION_PRUEBA):
    """Índices de entrenamiento (los más antiguos) y de prueba (los más recientes). Sin barajar: no se mira el futuro."""
    orden = np.argsort(np.asarray(fechas))
    corte = int(round(len(orden) * (1 - fraccion)))
    return orden[:corte], orden[corte:]


def auc_con_intervalo(y, p, remuestras=REMUESTRAS, semilla=SEMILLA):
    """AUC y su intervalo del 95 % por bootstrap con semilla fija (remuestrea mensajes con reposición)."""
    y, p = np.asarray(y), np.asarray(p)
    auc = float(roc_auc_score(y, p))
    rng = np.random.default_rng(semilla)
    valores = []
    for _ in range(remuestras):
        i = rng.integers(0, len(y), len(y))
        if len(set(y[i])) == 2:
            valores.append(roc_auc_score(y[i], p[i]))
    lo, hi = np.percentile(valores, [2.5, 97.5])
    return auc, float(min(lo, auc)), float(max(hi, auc))


def calibracion(y, p, bines=BINES):
    """Por tramo de probabilidad predicha: media predicha y frecuencia observada de alcistas (tramos por cuantiles)."""
    y, p = np.asarray(y, float), np.asarray(p, float)
    orden = np.argsort(p)
    salida = []
    for k, idx in enumerate(np.array_split(orden, bines)):
        if len(idx):
            salida.append({"bin": k, "n": int(len(idx)), "media_pred": float(p[idx].mean()), "frec_obs": float(y[idx].mean())})
    return salida


def encoger(media, n, global_, k):
    """Estimador con encogimiento: con pocos mensajes se parece a la media del universo; con muchos, a la media del activo."""
    return (n * media + k * global_) / (n + k)


def metricas_motor(y, pred):
    """Cobertura y exactitud balanceada de un motor que puede abstenerse (pred None). Devuelve (cobertura, exactitud)."""
    y = np.asarray(y)
    cubiertos = np.array([p is not None for p in pred])
    cobertura = float(cubiertos.mean()) if len(pred) else 0.0
    if cubiertos.sum() < 2 or len(set(y[cubiertos])) < 2:
        return cobertura, 0.5
    return cobertura, float(balanced_accuracy_score(y[cubiertos], np.array([p for p in pred if p is not None])))


# ---------- motores ----------

def motor_vader(textos):
    from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
    a = SentimentIntensityAnalyzer()
    return [None if abs(c) < 0.05 else int(c >= 0.05) for c in (a.polarity_scores(t)["compound"] for t in textos)]


def motor_lm(textos):
    import pysentiment2 as ps
    lm = ps.LM()
    salida = []
    for t in textos:
        s = lm.get_score(lm.tokenize(t))
        salida.append(None if s["Positive"] == s["Negative"] else int(s["Positive"] > s["Negative"]))
    return salida


def motor_hf(textos, repo, lote=32):
    """Clasificador de Hugging Face en CPU. La clase neutra es abstención: el motor no se pronuncia."""
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer
    torch.manual_seed(SEMILLA)
    tok, mod = AutoTokenizer.from_pretrained(repo), AutoModelForSequenceClassification.from_pretrained(repo).eval()
    etiquetas = {i: n.lower() for i, n in mod.config.id2label.items()}
    salida = []
    with torch.no_grad():
        for i in range(0, len(textos), lote):
            x = tok(textos[i:i + lote], padding=True, truncation=True, max_length=128, return_tensors="pt")
            for k in mod(**x).logits.argmax(-1).tolist():
                e = etiquetas[k]
                salida.append(1 if e.startswith("pos") else 0 if e.startswith("neg") else None)
    return salida


def motor_tfidf(textos, y):
    """Motor nuevo (modificación a): TF-IDF + regresión logística entrenado con las etiquetas. Predicción fuera de pliegue (5 pliegues)."""
    y = np.asarray(y)
    pred = np.zeros(len(y), int)
    for ent, val in StratifiedKFold(5, shuffle=True, random_state=SEMILLA).split(textos, y):
        v = TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True)
        m = LogisticRegression(max_iter=1000, class_weight="balanced", random_state=SEMILLA)
        m.fit(v.fit_transform([textos[i] for i in ent]), y[ent])
        pred[val] = m.predict(v.transform([textos[i] for i in val]))
    return [int(p) for p in pred]


def evaluar_motores(textos, y):
    """Corre todos los motores. Los que no se pueden correr quedan en `omitidos` con su motivo, nunca con cifras inventadas."""
    corridas = [("vader", "VADER", lambda: motor_vader(textos), "léxico para redes sociales"),
                ("loughran_mcdonald", "Loughran-McDonald", lambda: motor_lm(textos), "diccionario financiero"),
                ("finbert", "FinBERT", lambda: motor_hf(textos, MODELOS_HF["finbert"]), "modelo ProsusAI/finbert"),
                ("roberta_twitter", "RoBERTa-Twitter", lambda: motor_hf(textos, MODELOS_HF["roberta_twitter"]), "modelo cardiffnlp, entrenado con tuits"),
                ("tfidf_logistica", "TF-IDF + logística (nuevo)", lambda: motor_tfidf(textos, y), "motor propio del grupo, fuera de pliegue")]
    motores, omitidos = [], [{"id": "llm_libre", "nombre": "LLM libre",
                              "motivo": "No hay servicio de modelo de lenguaje local (Ollama no responde en el puerto 11434) ni clave de API; no se simula."}]
    for id_, nombre, f, nota in corridas:
        t0 = time.perf_counter()
        try:
            pred = f()
        except Exception as e:
            omitidos.append({"id": id_, "nombre": nombre, "motivo": f"{type(e).__name__}: {str(e)[:150]}"})
            continue
        cob, exa = metricas_motor(y, pred)
        motores.append({"id": id_, "nombre": nombre, "nota": nota, "cobertura": round(cob, 4), "exactitud_balanceada": round(exa, 4),
                        "tiempo_s": round(time.perf_counter() - t0, 2)})
    return motores, omitidos


# ---------- señal y validación ----------

def senal_y_validacion(msgs, docs_activo, tickers):
    """Entrena el modelo de texto, lo valida cronológicamente y construye la señal por activo."""
    textos = [limpiar(m["texto"]) for m in msgs]
    y = np.array([m["etiqueta"] for m in msgs])
    ent, prueba = division_cronologica([m["fecha"] for m in msgs])

    def modelo(f_textos):
        v = TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True)
        m = LogisticRegression(max_iter=1000, class_weight="balanced", random_state=SEMILLA)
        m.fit(v.fit_transform([f_textos[i] for i in ent]), y[ent])
        return lambda xs: m.predict_proba(v.transform(xs))[:, 1]

    pred = modelo(textos)([textos[i] for i in prueba])
    auc, lo, hi = auc_con_intervalo(y[prueba], pred)
    t_abl = [sin_palabras_de_activo(t, tickers) for t in textos]
    auc_abl = float(roc_auc_score(y[prueba], modelo(t_abl)([t_abl[i] for i in prueba])))

    # modelo final con todos los mensajes etiquetados; se aplica a todos los textos de cada activo (también los sin etiqueta)
    v = TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True)
    final = LogisticRegression(max_iter=1000, class_weight="balanced", random_state=SEMILLA).fit(v.fit_transform(textos), y)
    medias, ns = {}, {}
    for t in tickers:
        xs = [limpiar(x) for x in docs_activo.get(t, []) if limpiar(x)]
        ns[t] = len(xs)
        medias[t] = float(final.predict_proba(v.transform(xs))[:, 1].mean()) if xs else None
    con = [m for m in medias.values() if m is not None]
    global_ = float(np.mean(con))
    senal = []
    for t in tickers:
        m0, n = (medias[t] if medias[t] is not None else global_), ns[t]
        senal.append({"ticker": t, "mensajes": n, "prob_texto": round(m0, 4),
                      "prob_k3": round(encoger(m0, n, global_, K_ENCOGIMIENTO[0]), 4),
                      "prob_k30": round(encoger(m0, n, global_, K_ENCOGIMIENTO[1]), 4)})
    mediana = float(np.median([s["prob_texto"] for s in senal]))
    for s in senal:
        s["lado"] = "SUBE" if s["prob_texto"] >= round(mediana, 4) else "BAJA"
        s["lado_k3"] = "SUBE" if s["prob_k3"] >= round(mediana, 4) else "BAJA"
        s["lado_k30"] = "SUBE" if s["prob_k30"] >= round(mediana, 4) else "BAJA"
    validacion = {"auc": round(auc, 4), "auc_ic95": [round(lo, 4), round(hi, 4)], "nivel_ic_pct": NIVEL_IC_PCT, "remuestras_bootstrap": REMUESTRAS,
                  "auc_sin_palabras_activo": round(auc_abl, 4), "calibracion": calibracion(y[prueba], pred),
                  "mensajes_entrenamiento": int(len(ent)), "mensajes_prueba": int(len(prueba)),
                  "tasa_base_entrenamiento": round(float(y[ent].mean()), 4), "tasa_base_prueba": round(float(y[prueba].mean()), 4),
                  "fecha_corte_division": msgs[int(prueba[0])]["fecha"] if len(prueba) else None}
    return senal, round(mediana, 4), validacion, float(y.mean())


def ejecutar(salida="data_real"):
    from .descarga_cierres import CACHE as C
    tickers = [a["ticker"] for a in json.loads((ROOT / "data/01_universo_tickers.json").read_text(encoding="utf-8"))]
    msgs = json.loads((C / "stocktwits_etiquetados.json").read_text(encoding="utf-8"))["mensajes"]
    docs = json.loads((C / "noticias_docs.json").read_text(encoding="utf-8"))["docs"]
    por_activo = {t: [d["titulo"] for d in docs if d["ticker"] == t] for t in tickers}
    for m in msgs:
        por_activo[m["ticker"]].append(m["texto"])
    textos = [limpiar(m["texto"]) for m in msgs]
    y = np.array([m["etiqueta"] for m in msgs])
    motores, omitidos = evaluar_motores(textos, y)
    senal, mediana, validacion, tasa = senal_y_validacion(msgs, por_activo, tickers)
    doc = {"version_contrato": 1, "generado_en": datetime.now(timezone.utc).isoformat(), "semilla": SEMILLA,
           "mensajes_etiquetados": len(msgs), "k_encogimiento": list(K_ENCOGIMIENTO), "tasa_base": round(tasa, 4), "motores": motores, "motores_omitidos": omitidos,
           "mediana_universo": mediana, "senal": senal, "validacion": validacion, "dias_historial_prospectivo": 0,
           "aviso_validacion_prospectiva": AVISO_PROSPECTIVA,
           "aviso": "Material educativo; no es asesoría de inversión."}
    (ROOT / salida / "12_senal_texto.json").write_text(json.dumps(doc, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    return doc


if __name__ == "__main__":
    d = ejecutar()
    print(json.dumps({"n": d["mensajes_etiquetados"], "tasa_base": d["tasa_base"], "motores": [(m["id"], m["cobertura"], m["exactitud_balanceada"], m["tiempo_s"]) for m in d["motores"]],
                      "omitidos": [o["id"] for o in d["motores_omitidos"]], "validacion": {k: v for k, v in d["validacion"].items() if k != "calibracion"}}, ensure_ascii=False))
