"""Misión 2: mensajes de StockTwits con etiqueta del autor (alcista/bajista), con paginación respetuosa.

Solo se conservan texto breve, fecha, activo y la etiqueta que el propio autor puso. Se identifica el programa y se
espera entre peticiones; si la fuente limita (HTTP 429) se detiene y se registra, no se insiste.
"""
from datetime import datetime, timezone
import json
import time

from .descarga_cierres import CACHE, ROOT
from .noticias import AGENTE, _pedir

URL = "https://api.stocktwits.com/api/2/streams/symbol/{t}.json"
PAGINAS = 10       # por activo: 30 mensajes por página
ESPERA_S = 1.2


def recolectar(tickers, paginas=PAGINAS, pedir=_pedir, espera=ESPERA_S):
    """Devuelve (mensajes etiquetados, registro). Un mensaje sin etiqueta del autor no sirve para validar y se descarta."""
    msgs, vistos, registro = [], set(), {"peticiones": 0, "errores": 0, "mensajes_crudos": 0, "detalle": []}
    for t in tickers:
        maximo = None
        for _ in range(paginas):
            url = URL.format(t=t) + (f"?max={maximo}" if maximo else "")
            registro["peticiones"] += 1
            try:
                d = json.loads(pedir(url))
            except Exception as e:
                registro["errores"] += 1
                registro["detalle"].append(f"{t}: {type(e).__name__}: {str(e)[:100]}")
                break
            lote = d.get("messages", [])
            if not lote:
                break
            registro["mensajes_crudos"] += len(lote)
            for m in lote:
                s = (m.get("entities") or {}).get("sentiment")
                if s and s.get("basic") in ("Bullish", "Bearish") and m["id"] not in vistos:
                    vistos.add(m["id"])
                    msgs.append({"id": m["id"], "ticker": t, "texto": (m.get("body") or "").replace("\n", " ").strip(),
                                 "fecha": m.get("created_at"), "etiqueta": 1 if s["basic"] == "Bullish" else 0})
            maximo = min(m["id"] for m in lote) - 1
            time.sleep(espera)
    return msgs, registro


def ejecutar(tickers=None):
    tickers = tickers or [a["ticker"] for a in json.loads((ROOT / "data/01_universo_tickers.json").read_text(encoding="utf-8"))]
    msgs, reg = recolectar(tickers)
    CACHE.mkdir(exist_ok=True)
    (CACHE / "stocktwits_etiquetados.json").write_text(
        json.dumps({"generado_en": datetime.now(timezone.utc).isoformat(), "agente": AGENTE, "registro": reg, "mensajes": msgs}, ensure_ascii=False),
        encoding="utf-8")
    return msgs, reg


if __name__ == "__main__":
    m, r = ejecutar()
    print(len(m), r["peticiones"], r["errores"], r["detalle"][:3])
