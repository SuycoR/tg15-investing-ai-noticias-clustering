"""Los contratos 11 y 12 los genera otro script: la publicación diaria no debe borrarlos."""
import tempfile
import unittest
from pathlib import Path

from pipeline.externos import EXTERNOS, conservar_externos


class ConservarExternos(unittest.TestCase):
    def test_copia_los_externos_que_existen_y_no_pisa_los_generados(self):
        with tempfile.TemporaryDirectory() as t:
            salida, staging = Path(t) / "data_real", Path(t) / "staging"
            salida.mkdir(); staging.mkdir()
            (salida / EXTERNOS[0]).write_text("viejo11", encoding="utf-8")
            (salida / EXTERNOS[1]).write_text("viejo12", encoding="utf-8")
            (staging / EXTERNOS[1]).write_text("nuevo12", encoding="utf-8")
            conservar_externos(staging, salida)
            self.assertEqual((staging / EXTERNOS[0]).read_text(encoding="utf-8"), "viejo11")
            self.assertEqual((staging / EXTERNOS[1]).read_text(encoding="utf-8"), "nuevo12")

    def test_sin_externos_en_la_salida_no_falla_ni_inventa_archivos(self):
        with tempfile.TemporaryDirectory() as t:
            salida, staging = Path(t) / "data_real", Path(t) / "staging"
            salida.mkdir(); staging.mkdir()
            conservar_externos(staging, salida)
            self.assertEqual(list(staging.iterdir()), [])


if __name__ == "__main__":
    unittest.main()
