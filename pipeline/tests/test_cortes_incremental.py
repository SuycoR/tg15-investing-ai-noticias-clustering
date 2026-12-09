"""Modo incremental: la ventana de 12 cortes se desplaza y solo se genera el corte que falta."""
import tempfile
import unittest
from pathlib import Path

import os
import time

from pipeline.cortes import ejecutar_cortes, lista_cortes, reutilizar_cortes

FECHAS = ["2025-11-28", "2025-12-15", "2025-12-31", "2026-01-30", "2026-02-27", "2026-03-31", "2026-04-30",
          "2026-05-29", "2026-06-30", "2026-07-31", "2026-08-31", "2026-09-30", "2026-10-30",
          "2026-11-30", "2026-12-01", "2026-12-07"]


class Cortes(unittest.TestCase):
    def test_ventana_de_doce_meses_cerrados_sin_el_mes_actual(self):
        c = lista_cortes(FECHAS)
        self.assertEqual(len(c), 12)
        self.assertEqual((c[0], c[-1]), ("2025-12-31", "2026-11-30"))
        self.assertNotIn("2026-12-07", c)

    def test_reutiliza_los_publicados_y_solo_pide_el_nuevo(self):
        previos = lista_cortes(FECHAS[:-2])  # publicado cuando el último dato era 30-nov: 2025-11-28 .. 2026-10-30
        with tempfile.TemporaryDirectory() as t:
            salida, staging = Path(t) / "data_real", Path(t) / "staging"
            for f in previos:
                (salida / "cortes" / f).mkdir(parents=True)
                (salida / "cortes" / f / "auditoria.json").write_text("{}", encoding="utf-8")
            staging.mkdir()
            faltan = reutilizar_cortes(salida, staging, lista_cortes(FECHAS))
            self.assertEqual(faltan, ["2026-11-30"])
            copiados = sorted(p.name for p in (staging / "cortes").iterdir())
            self.assertEqual(copiados, previos[1:])  # el de 2025-11-28 sale de la ventana

    def test_un_corte_sin_auditoria_se_regenera(self):
        with tempfile.TemporaryDirectory() as t:
            salida, staging = Path(t) / "data_real", Path(t) / "staging"
            (salida / "cortes" / "2026-11-30").mkdir(parents=True)
            staging.mkdir()
            self.assertEqual(reutilizar_cortes(salida, staging, ["2026-11-30"]), ["2026-11-30"])


def _suma(base, fecha, extra):
    return f"{base}:{fecha}:{extra}:{os.getpid()}"


def _colgada(fecha):
    time.sleep(600)  # simula el bloqueo observado en Actions


class EjecutarCortes(unittest.TestCase):
    def test_un_solo_corte_corre_en_el_mismo_proceso(self):
        r = ejecutar_cortes(["2026-11-30"], _suma, ("b",), ("x",))
        self.assertEqual(r["2026-11-30"], f"b:2026-11-30:x:{os.getpid()}")

    def test_varios_cortes_corren_en_hijos_con_spawn(self):
        r = ejecutar_cortes(["2026-10-30", "2026-11-30"], _suma, ("b",), ("x",), limite_s=120)
        self.assertEqual(sorted(r), ["2026-10-30", "2026-11-30"])
        self.assertTrue(all(not v.endswith(str(os.getpid())) for v in r.values()))

    def test_un_bloqueo_falla_con_error_claro_y_no_cuelga(self):
        inicio = time.monotonic()
        with self.assertRaisesRegex(RuntimeError, "posible bloqueo"):
            ejecutar_cortes(["2026-10-30", "2026-11-30"], _colgada, (), (), procesos=2, limite_s=3)
        self.assertLess(time.monotonic() - inicio, 60)


if __name__ == "__main__":
    unittest.main()
