"""Referencia por sector: con bloques de correlación que coinciden con los sectores el acuerdo es total."""
import unittest

import numpy as np

from pipeline.referencia_sector import comparar, etiquetas_dendrograma


def bloques(tamanos, dentro=0.9, fuera=0.0):
    n = sum(tamanos)
    c = np.full((n, n), fuera)
    i = 0
    for t in tamanos:
        c[i:i + t, i:i + t] = dentro
        i += t
    np.fill_diagonal(c, 1.0)
    return c


class ReferenciaSector(unittest.TestCase):
    def test_bloques_separados_dan_un_grupo_por_bloque(self):
        g = etiquetas_dendrograma(bloques([3, 3, 2]), 0.5)
        self.assertEqual(len(set(g)), 3)
        self.assertEqual(g[0], g[2])
        self.assertNotEqual(g[0], g[3])

    def test_si_los_sectores_son_los_bloques_el_ari_es_uno_y_el_azar_no_lo_alcanza(self):
        sectores = ["A"] * 4 + ["B"] * 4 + ["C"] * 4
        r = comparar(bloques([4, 4, 4]), sectores, cortes=(0.5,), permutaciones=200)[0]
        self.assertEqual(r["ari"], 1.0)
        self.assertEqual(r["nmi"], 1.0)
        self.assertLess(r["p_azar"], 0.05)

    def test_es_determinista_con_la_misma_semilla(self):
        s = ["A"] * 3 + ["B"] * 3
        self.assertEqual(comparar(bloques([3, 3]), s, permutaciones=50), comparar(bloques([3, 3]), s, permutaciones=50))


if __name__ == "__main__":
    unittest.main()
