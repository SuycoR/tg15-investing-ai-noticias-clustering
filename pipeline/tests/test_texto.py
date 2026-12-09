"""Misión 2 (Tema 15): reglas de la señal de texto y de la comparación de motores, desde la especificación y sin red."""
import unittest

import numpy as np

from pipeline.texto import (auc_con_intervalo, calibracion, division_cronologica, encoger, limpiar, metricas_motor, senal_y_validacion,
                            sin_palabras_de_activo)
from tools.validar_contrato import validar_texto


class Reglas(unittest.TestCase):
    def test_division_cronologica_prueba_es_siempre_mas_reciente_que_entrenamiento(self):
        fechas = ["2026-12-0%dT10:00:00+00:00" % d for d in (5, 1, 9, 3, 7, 2, 8, 4, 6)]
        ent, prueba = division_cronologica(fechas, 0.3)
        self.assertLess(max(fechas[i] for i in ent), min(fechas[i] for i in prueba))
        self.assertEqual(len(ent) + len(prueba), len(fechas))

    def test_encogimiento_con_cero_mensajes_es_la_media_global_y_con_muchos_la_del_activo(self):
        self.assertAlmostEqual(encoger(0.9, 0, 0.5, 30), 0.5)
        self.assertAlmostEqual(encoger(0.9, 100000, 0.5, 30), 0.9, places=3)
        self.assertLess(abs(encoger(0.9, 10, 0.5, 30) - 0.5), abs(encoger(0.9, 10, 0.5, 3) - 0.5))  # más k, más encogimiento

    def test_auc_ic_contiene_al_auc_y_es_reproducible(self):
        rng = np.random.default_rng(0)
        y = rng.integers(0, 2, 200)
        p = y * 0.3 + rng.random(200)
        a, lo, hi = auc_con_intervalo(y, p, remuestras=300)
        self.assertTrue(lo <= a <= hi)
        self.assertEqual((a, lo, hi), auc_con_intervalo(y, p, remuestras=300))

    def test_auc_de_un_azar_puro_queda_cerca_de_medio(self):
        rng = np.random.default_rng(1)
        a, lo, hi = auc_con_intervalo(rng.integers(0, 2, 400), rng.random(400), remuestras=300)
        self.assertTrue(lo < 0.5 < hi)

    def test_cobertura_y_exactitud_balanceada_con_abstenciones(self):
        y = [1, 1, 1, 0]
        cob, exa = metricas_motor(y, [1, None, 1, 0])
        self.assertAlmostEqual(cob, 0.75)
        self.assertAlmostEqual(exa, 1.0)
        self.assertEqual(metricas_motor(y, [None] * 4), (0.0, 0.5))      # sin cobertura no se inventa exactitud

    def test_calibracion_reparte_todos_los_mensajes(self):
        c = calibracion([0, 1] * 25, np.linspace(0, 1, 50), bines=5)
        self.assertEqual(sum(x["n"] for x in c), 50)

    def test_ablacion_quita_simbolos_y_nombres_de_activos(self):
        t = sin_palabras_de_activo("$AAPL and Apple look strong, NVDA too", ["AAPL", "NVDA"])
        self.assertNotRegex(t.lower(), r"aapl|apple|nvda")
        self.assertIn("strong", t)

    def test_limpiar_quita_enlaces_y_menciones_pero_conserva_cashtags(self):
        self.assertEqual(limpiar("@juan mira https://x.co/a $TSLA sube"), "mira $TSLA sube")


class Integracion(unittest.TestCase):
    def test_senal_con_datos_sinteticos_pasa_el_validador(self):
        rng = np.random.default_rng(2)
        pos, neg = ["strong beat rally", "bullish breakout", "great growth"], ["weak miss crash", "bearish breakdown", "terrible loss"]
        msgs = []
        for i in range(300):
            et = int(rng.integers(0, 2))
            msgs.append({"id": i, "ticker": "A" if i % 2 else "B", "texto": " ".join(rng.choice(pos if et else neg, 2)) + f" word{i % 7}",
                         "fecha": "2026-12-%02dT%02d:00:00+00:00" % (1 + i // 24, i % 24), "etiqueta": et})
        docs = {"A": [m["texto"] for m in msgs if m["ticker"] == "A"], "B": [m["texto"] for m in msgs if m["ticker"] == "B"], "C": []}
        senal, mediana, val, tasa = senal_y_validacion(msgs, docs, ["A", "B", "C"])
        self.assertGreater(val["auc"], 0.8)                       # el texto de juguete sí separa: la validación detecta señal real
        self.assertEqual(senal[2]["mensajes"], 0)                  # un activo sin texto cae a la media del universo, sin inventar
        motores = [{"id": f"m{i}", "cobertura": 0.5, "exactitud_balanceada": 0.6, "tiempo_s": 0.1} for i in range(5)]
        validar_texto({"semilla": 2026, "motores": motores, "tasa_base": tasa, "mediana_universo": mediana, "senal": senal, "validacion": val,
                       "dias_historial_prospectivo": 0, "aviso_validacion_prospectiva": "x"}, ["A", "B", "C"])


if __name__ == "__main__":
    unittest.main()
