"""Misión 1 del Tema 15: noticias de varias fuentes y calidad por activo (11_noticias_calidad.json).

Reglas de conducta: se identifica el programa (User-Agent), se consulta robots.txt antes de cada fuente, se espera entre
peticiones y toda falla se registra con su detalle en lugar de ocultarse. Solo se conservan título, enlace, fecha y fuente;
no se copia el cuerpo de ningún artículo.

Las funciones de cálculo (normalizar, deduplicar, calidad por activo, contrato) son puras y se prueban sin red.
"""
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from urllib import robotparser
from urllib.error import HTTPError, URLError
from urllib.parse import quote_plus, urlsplit
from urllib.request import Request, urlopen
import json
import re
import time
import unicodedata
import xml.etree.ElementTree as ET

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .descarga_cierres import ROOT

AGENTE = "EIA-UNMSM-TG15/1.0 (curso Mineria de Datos FISI80; uso academico; contacto: via repositorio del grupo)"
UMBRAL_COSENO = 0.9          # casi duplicado: coseno mayor que 0,9 sobre TF-IDF (modificación b)
UMBRAL_BAJA_CONFIANZA = 20   # menos de 20 documentos únicos (modificación c)
VENTANA_DIAS = 7
ESPERA_S = 1.0               # frecuencia respetuosa entre peticiones a una misma fuente
TIMEOUT_S = 20
AVISO = "Material educativo; no es asesoría de inversión. Los titulares se usan solo para medir cobertura y calidad."

# Nombre de búsqueda por activo para las fuentes que buscan por texto y no por símbolo.
NOMBRES = {
    "AAPL": "Apple", "MSFT": "Microsoft", "GOOGL": "Alphabet Google", "AMZN": "Amazon", "NVDA": "Nvidia", "META": "Meta Platforms",
    "TSLA": "Tesla", "BVN": "Buenaventura mining", "FSM": "Fortuna Mining", "SCCO": "Southern Copper", "BHP": "BHP Group",
    "B": "Barrick Mining", "XLK": "Technology Select Sector SPDR", "XLF": "Financial Select Sector SPDR",
    "XLE": "Energy Select Sector SPDR", "XLV": "Health Care Select Sector SPDR", "XLY": "Consumer Discretionary Select Sector SPDR",
    "XLP": "Consumer Staples Select Sector SPDR", "XLI": "Industrial Select Sector SPDR", "XLU": "Utilities Select Sector SPDR",
    "XLB": "Materials Select Sector SPDR", "XLRE": "Real Estate Select Sector SPDR", "XLC": "Communication Services Select Sector SPDR",
    "SPY": "SPDR S&P 500 ETF", "QQQ": "Invesco QQQ", "EPU": "iShares MSCI Peru ETF",
}

# Fuentes: id, tipo, licencia/condiciones (texto que se publica) y plantilla de URL. «nueva» marca la de la modificación (a).
FUENTES = [
    {"id": "yahoo_finance_rss", "tipo": "rss", "nueva": False,
     "licencia": "RSS público de Yahoo Finance; uso personal y académico, se guarda solo título y enlace",
     "url": "https://feeds.finance.yahoo.com/rss/2.0/headline?s={ticker}&region=US&lang=en-US"},
    {"id": "google_news_rss", "tipo": "rss", "nueva": False,
     "licencia": "RSS de Google News; condiciones de Google, uso no comercial; se guarda solo título y enlace",
     "url": "https://news.google.com/rss/search?q={consulta}+stock&hl=en-US&gl=US&ceid=US:en"},
    {"id": "stocktwits_api", "tipo": "json", "nueva": False,
     "licencia": "API pública sin clave de StockTwits; condiciones de uso de StockTwits, se guarda solo el texto breve del mensaje",
     "url": "https://api.stocktwits.com/api/2/streams/symbol/{ticker}.json"},
    {"id": "hacker_news_algolia", "tipo": "json", "nueva": True,
     "licencia": "API pública y gratuita de Hacker News vía Algolia, sin clave; se guarda solo título, enlace y fecha de cada historia",
     "url": "https://hn.algolia.com/api/v1/search_by_date?query={consulta}&tags=story&hitsPerPage=50"},
]


# ---------- funciones puras (sin red) ----------

def normalizar_titulo(t):
    """Título normalizado: minúsculas, sin tildes, sin signos y con espacios únicos (la regla de la guía)."""
    t = unicodedata.normalize("NFKD", t or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", t)).strip()


def dedup_titulo(docs):
    """Conserva el primer documento de cada título normalizado (docs ordenados del más reciente al más antiguo)."""
    vistos, salida = set(), []
    for d in docs:
        k = normalizar_titulo(d["titulo"])
        if k and k not in vistos:
            vistos.add(k)
            salida.append(d)
    return salida


def dedup_coseno(docs, umbral=UMBRAL_COSENO):
    """Casi duplicados: descarta el documento cuyo coseno TF-IDF (sin min_df) con uno ya conservado supera el umbral.

    Devuelve (conservados, pares) con los pares {conservado, descartado, coseno} para poder mostrar ejemplos.
    """
    if len(docs) < 2:
        return list(docs), []
    textos = [normalizar_titulo(d["titulo"]) for d in docs]
    try:
        matriz = TfidfVectorizer(min_df=1).fit_transform(textos)
    except ValueError:  # vocabulario vacío (todos los títulos sin palabras)
        return list(docs), []
    sim = cosine_similarity(matriz)
    conservados, pares = [], []
    for i, d in enumerate(docs):
        previo = next((j for j in conservados if sim[i, j] > umbral), None)
        if previo is None:
            conservados.append(i)
        else:
            pares.append({"conservado": docs[previo]["titulo"], "descartado": d["titulo"], "coseno": round(float(sim[i, previo]), 3)})
    return [docs[i] for i in conservados], pares


def _fecha(d):
    return datetime.fromisoformat(d["fecha"]) if d.get("fecha") else None


def procesar(docs, tickers, ahora):
    """Aplica las dos deduplicaciones por activo y calcula la tabla de calidad. Devuelve (activos, dedup, ejemplos, una_fuente)."""
    activos, brutos, tras_t, tras_c, ejemplos = [], 0, 0, 0, []
    recientes_total, recientes_una_fuente = 0, 0
    for t in tickers:
        propios = sorted([d for d in docs if d["ticker"] == t], key=lambda d: d.get("fecha") or "", reverse=True)
        a = dedup_titulo(propios)
        b, pares = dedup_coseno(a)
        brutos += len(propios); tras_t += len(a); tras_c += len(b)
        ejemplos += [{"ticker": t, **p} for p in pares]
        corte = ahora - timedelta(days=VENTANA_DIAS)
        rec = [d for d in b if _fecha(d) and _fecha(d) >= corte]
        fuentes_rec = {d["fuente"] for d in rec}
        recientes_total += len(rec)
        if len(fuentes_rec) == 1:
            recientes_una_fuente += len(rec)
        activos.append({
            "ticker": t, "documentos": len(b), "fuentes": len({d["fuente"] for d in b}),
            "pct_repeticion": round(100 * (len(propios) - len(b)) / len(propios), 1) if propios else 0.0,
            "pct_ultimos_7d": round(100 * len(rec) / len(b), 1) if b else 0.0,
            "baja_confianza": len(b) < UMBRAL_BAJA_CONFIANZA})
    dedup = {"umbral_coseno": UMBRAL_COSENO, "documentos_brutos": brutos, "tras_titulo_normalizado": tras_t, "tras_coseno": tras_c,
             "eliminados_solo_por_coseno": tras_t - tras_c}
    ejemplos.sort(key=lambda e: -e["coseno"])
    una = {"documentos_7d": recientes_total, "activos_con_una_sola_fuente_7d": sum(1 for t in tickers if len({d["fuente"] for d in _recientes(docs, t, ahora)}) == 1)}
    return activos, dedup, ejemplos[:5], una


def _recientes(docs, t, ahora):
    corte = ahora - timedelta(days=VENTANA_DIAS)
    return [d for d in docs if d["ticker"] == t and _fecha(d) and _fecha(d) >= corte]


def construir_contrato(docs, fuentes, tickers, ahora):
    activos, dedup, ejemplos, una = procesar(docs, tickers, ahora)
    return {
        "version_contrato": 1, "generado_en": ahora.isoformat(), "agente": AGENTE, "umbral_baja_confianza": UMBRAL_BAJA_CONFIANZA,
        "ventana_dias": VENTANA_DIAS, "fuentes": fuentes, "deduplicacion": dedup, "ejemplos_casi_duplicados": ejemplos,
        "concentracion_7d": una, "activos": activos, "aviso": AVISO}


# ---------- acceso a la red ----------

def _pedir(url):
    req = Request(url, headers={"User-Agent": AGENTE, "Accept": "application/json, application/rss+xml, application/xml;q=0.9, */*;q=0.5"})
    with urlopen(req, timeout=TIMEOUT_S) as r:
        return r.read()


def robots(url_base):
    """Devuelve (permiso, texto): consulta robots.txt del host con el agente del programa (RFC 9309: 4xx = sin restricciones)."""
    partes = urlsplit(url_base)
    destino = f"{partes.scheme}://{partes.netloc}/robots.txt"
    rp = robotparser.RobotFileParser()
    try:
        contenido = _pedir(destino).decode("utf-8", "replace")
    except HTTPError as e:
        if 400 <= e.code < 500:
            return None, f"robots.txt no existe (HTTP {e.code}): sin restricciones declaradas"
        return False, f"robots.txt no disponible (HTTP {e.code}): por prudencia no se consulta la fuente"
    except (URLError, TimeoutError, OSError) as e:
        return False, f"robots.txt inaccesible ({type(e).__name__}): por prudencia no se consulta la fuente"
    if contenido.lstrip().lower().startswith(("<html", "<!doctype")):  # un host que responde HTML no publica reglas legibles
        return None, "robots.txt no publica reglas legibles (respuesta HTML): sin restricciones declaradas"
    rp.parse(contenido.splitlines())
    return rp, "robots.txt consultado"


def _parsear_rss(raw):
    docs = []
    for item in ET.fromstring(raw).iter("item"):
        titulo = (item.findtext("title") or "").strip()
        pub = item.findtext("pubDate")
        try:
            fecha = parsedate_to_datetime(pub).astimezone(timezone.utc).isoformat() if pub else None
        except (TypeError, ValueError):
            fecha = None
        if titulo:
            docs.append({"titulo": titulo, "url": (item.findtext("link") or "").strip(), "fecha": fecha})
    return docs


def _parsear_json(fuente_id, raw):
    d = json.loads(raw)
    docs = []
    if fuente_id == "stocktwits_api":
        for m in d.get("messages", []):
            docs.append({"titulo": (m.get("body") or "").replace("\n", " ").strip(), "url": f"https://stocktwits.com/message/{m.get('id')}",
                         "fecha": m.get("created_at")})
    else:
        for h in d.get("hits", []):
            if h.get("title"):
                docs.append({"titulo": h["title"].strip(), "url": h.get("url") or "", "fecha": h.get("created_at")})
    for x in docs:  # fechas ISO con Z → ISO con offset
        if x["fecha"]:
            x["fecha"] = datetime.fromisoformat(x["fecha"].replace("Z", "+00:00")).astimezone(timezone.utc).isoformat()
    return docs


def recolectar(tickers, fuentes=FUENTES, pedir=_pedir, espera=ESPERA_S):
    """Consulta cada fuente para cada activo. Devuelve (documentos, registro por fuente). Nunca lanza por una fuente caída."""
    docs, registro = [], []
    for f in fuentes:
        base = f["url"].format(ticker="X", consulta="x")
        permiso, nota_robots = robots(base)
        r = {"id": f["id"], "tipo": f["tipo"], "nueva_en_t15": f["nueva"], "licencia": f["licencia"], "estado": "ok", "docs": 0,
             "peticiones": 0, "errores": 0, "robots_txt": "permitido" if permiso is None or permiso else "no permitido", "robots_nota": nota_robots}
        if permiso is False:
            r.update(estado="omitida", detalle=nota_robots)
            registro.append(r)
            continue
        ultimo_error, bloqueados = None, 0
        for t in tickers:
            url = f["url"].format(ticker=quote_plus(t), consulta=quote_plus(NOMBRES.get(t, t)))
            if permiso not in (None, True) and not permiso.can_fetch(AGENTE, url):
                bloqueados += 1
                continue
            r["peticiones"] += 1
            try:
                crudos = _parsear_rss(pedir(url)) if f["tipo"] == "rss" else _parsear_json(f["id"], pedir(url))
                docs += [{**x, "ticker": t, "fuente": f["id"]} for x in crudos]
                r["docs"] += len(crudos)
            except Exception as e:  # una fuente caída se registra; el resto continúa
                r["errores"] += 1
                ultimo_error = f"{type(e).__name__}: {str(e)[:120]}"
            time.sleep(espera)
        if bloqueados == len(tickers):
            r.update(estado="omitida", robots_txt="no permitido", detalle="robots.txt no permite la ruta consultada; no se hizo ninguna petición")
        elif r["errores"] and r["docs"] == 0:
            r.update(estado="falla", detalle=f"{r['errores']} de {r['peticiones']} peticiones fallaron; último error: {ultimo_error}")
        elif r["errores"]:
            r["detalle"] = f"{r['errores']} de {r['peticiones']} peticiones fallaron; último error: {ultimo_error}"
        registro.append(r)
    return docs, registro


def ejecutar(salida="data_real", tickers=None):
    """Recolecta, deduplica y escribe 11_noticias_calidad.json en `salida` y los titulares en la caché local (los usa la Misión 2)."""
    from .descarga_cierres import CACHE
    tickers = tickers or [a["ticker"] for a in json.loads((ROOT / "data/01_universo_tickers.json").read_text(encoding="utf-8"))]
    ahora = datetime.now(timezone.utc)
    docs, registro = recolectar(tickers)
    contrato = construir_contrato(docs, registro, tickers, ahora)
    destino = ROOT / salida / "11_noticias_calidad.json"
    destino.write_text(json.dumps(contrato, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    CACHE.mkdir(exist_ok=True)
    (CACHE / "noticias_docs.json").write_text(json.dumps({"generado_en": ahora.isoformat(), "docs": docs}, ensure_ascii=False), encoding="utf-8")
    return contrato


if __name__ == "__main__":
    c = ejecutar()
    print(json.dumps({"fuentes": [(f["id"], f["estado"], f["docs"]) for f in c["fuentes"]], "dedup": c["deduplicacion"]}, ensure_ascii=False))
