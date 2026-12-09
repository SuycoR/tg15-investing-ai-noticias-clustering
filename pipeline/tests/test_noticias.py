"""Misión 1 (Tema 15): reglas de deduplicación y calidad por activo, desde la especificación y sin acceso a la red."""
from datetime import datetime, timedelta, timezone
import unittest

from pipeline.noticias import (UMBRAL_BAJA_CONFIANZA, construir_contrato, dedup_coseno, dedup_titulo, normalizar_titulo, procesar,
                               recolectar)
from tools.validar_contrato import validar_noticias

AHORA = datetime(2026, 12, 8, 12, tzinfo=timezone.utc)


def doc(t, titulo, dias=1, fuente="a"):
    return {"ticker": t, "titulo": titulo, "fuente": fuente, "url": "", "fecha": (AHORA - timedelta(days=dias)).isoformat()}


class Deduplicacion(unittest.TestCase):
    def test_titulo_normalizado_ignora_tildes_mayusculas_y_signos(self):
        self.assertEqual(normalizar_titulo("  ¡Apple SUBE, más!  "), normalizar_titulo("apple sube mas"))

    def test_regla_de_titulo_deja_pasar_casi_duplicados_que_el_coseno_si_elimina(self):
        docs = [doc("X", "Apple unveils new iPhone with faster chip and better camera today"),
                doc("X", "Apple unveils new iPhone with faster chip and better camera"),
                doc("X", "Tesla recalls vehicles over software issue")]
        self.assertEqual(len(dedup_titulo(docs)), 3)                 # títulos distintos: la regla de la guía no los junta
        conservados, pares = dedup_coseno(dedup_titulo(docs))
        self.assertEqual(len(conservados), 2)
        self.assertEqual(len(pares), 1)
        self.assertGreater(pares[0]["coseno"], 0.9)

    def test_documentos_distintos_no_se_eliminan(self):
        docs = [doc("X", "Oil prices climb as supply tightens"), doc("X", "Chipmaker beats earnings expectations")]
        self.assertEqual(len(dedup_coseno(docs)[0]), 2)

    def test_titulos_vacios_no_rompen(self):
        self.assertEqual(len(dedup_coseno([doc("X", "!!!"), doc("X", "???")])[0]), 2)

    def test_el_orden_de_las_reglas_nunca_aumenta_documentos(self):
        docs = [doc("X", f"titular numero {i} sobre mercados") for i in range(5)] + [doc("X", "titular numero 0 sobre mercados")]
        a, b = dedup_titulo(docs), dedup_coseno(dedup_titulo(docs))[0]
        self.assertGreaterEqual(len(docs), len(a))
        self.assertGreaterEqual(len(a), len(b))


class Calidad(unittest.TestCase):
    def test_baja_confianza_con_menos_de_20_documentos(self):
        docs = [doc("A", f"noticia única {chr(97 + i)}{chr(98 + i)} sobre empresa {i * 7}") for i in range(25)] + [doc("B", "una sola")]
        act = {a["ticker"]: a for a in procesar(docs, ["A", "B"], AHORA)[0]}
        self.assertTrue(act["B"]["baja_confianza"])
        self.assertEqual(UMBRAL_BAJA_CONFIANZA, 20)

    def test_porcentajes_de_repeticion_y_de_ultimos_7_dias(self):
        docs = [doc("A", "x unico alfa", 1), doc("A", "x unico alfa", 2), doc("A", "otra cosa distinta beta", 30, "b")]
        a = procesar(docs, ["A"], AHORA)[0][0]
        self.assertAlmostEqual(a["pct_repeticion"], 33.3, places=1)
        self.assertAlmostEqual(a["pct_ultimos_7d"], 50.0)
        self.assertEqual(a["fuentes"], 2)

    def test_activo_sin_documentos_no_divide_por_cero(self):
        a = procesar([], ["A"], AHORA)[0][0]
        self.assertEqual((a["documentos"], a["pct_repeticion"], a["pct_ultimos_7d"]), (0, 0.0, 0.0))
        self.assertTrue(a["baja_confianza"])

    def test_documento_sin_fecha_no_cuenta_como_reciente(self):
        d = doc("A", "sin fecha alguna"); d["fecha"] = None
        self.assertEqual(procesar([d], ["A"], AHORA)[0][0]["pct_ultimos_7d"], 0.0)


class Contrato(unittest.TestCase):
    def test_el_contrato_construido_pasa_el_validador(self):
        docs = [doc(t, f"titular {t} numero {i} del mercado") for t in ("A", "B") for i in range(3)]
        fuentes = [{"id": "a", "estado": "ok", "docs": 6, "licencia": "RSS", "robots_txt": "permitido"},
                   {"id": "b", "estado": "falla", "docs": 0, "licencia": "API", "robots_txt": "permitido", "detalle": "HTTP 429"}]
        validar_noticias(construir_contrato(docs, fuentes, ["A", "B"], AHORA), ["A", "B"])


class Recoleccion(unittest.TestCase):
    def test_una_fuente_caida_se_registra_y_el_resto_continua(self):
        fuentes = [{"id": "caida", "tipo": "json", "nueva": False, "licencia": "x", "url": "https://caida.invalid/{ticker}"},
                   {"id": "viva", "tipo": "json", "nueva": False, "licencia": "x", "url": "https://viva.invalid/{ticker}"}]

        def pedir(url):
            if "caida" in url:
                raise OSError("HTTP 429")
            return b'{"hits": [{"title": "Algo", "created_at": "2026-12-07T10:00:00Z", "url": "u"}]}'
        import pipeline.noticias as n
        original = n.robots
        n.robots = lambda base: (None, "sin restricciones")
        try:
            docs, reg = recolectar(["A"], fuentes, pedir=pedir, espera=0)
        finally:
            n.robots = original
        estados = {r["id"]: r for r in reg}
        self.assertEqual(estados["caida"]["estado"], "falla")
        self.assertIn("429", estados["caida"]["detalle"])
        self.assertEqual(estados["viva"]["estado"], "ok")
        self.assertEqual(len(docs), 1)


if __name__ == "__main__":
    unittest.main()
