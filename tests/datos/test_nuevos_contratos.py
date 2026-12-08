"""Contratos nuevos del Tema 15 (11_noticias_calidad, 12_senal_texto, 13_clustering_carteras).

Las pruebas parten de la especificación del contrato (docs/CONTRATO_DATOS.md §10): un ejemplo válido mínimo debe
pasar y cada regla escrita debe rechazar su violación. No dependen de los datos publicados.
"""
import json
import shutil
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path

from tools.validar_contrato import (NUEVOS, ROOT, cargar, validar, validar_clustering, validar_noticias,
                                    validar_nuevos, validar_texto)

TS = [a['ticker'] for a in cargar(ROOT / 'data', 1)]


def noticias():
    return {
        'umbral_baja_confianza': 20, 'aviso': 'Material educativo; no es asesoría de inversión.',
        'fuentes': [
            {'id': 'a', 'estado': 'ok', 'docs': 10, 'licencia': 'RSS público', 'robots_txt': 'permitido'},
            {'id': 'b', 'estado': 'falla', 'docs': 0, 'licencia': 'API', 'robots_txt': 'permitido', 'detalle': 'HTTP 429'}],
        'deduplicacion': {'umbral_coseno': 0.9, 'documentos_brutos': 100, 'tras_titulo_normalizado': 80, 'tras_coseno': 70},
        'activos': [{'ticker': t, 'documentos': 25 if i else 5, 'fuentes': 3, 'pct_repeticion': 10.5, 'pct_ultimos_7d': 40,
                     'baja_confianza': not i} for i, t in enumerate(TS)]}


def texto():
    motores = [{'id': f'm{i}', 'cobertura': 0.5, 'exactitud_balanceada': 0.6, 'tiempo_s': 1.5} for i in range(5)]
    senal = [{'ticker': t, 'prob_texto': 0.55, 'prob_k3': 0.6, 'prob_k30': 0.5, 'lado': 'SUBE', 'lado_k3': 'SUBE', 'lado_k30': 'SUBE'}
             for t in TS]
    return {'semilla': 2026, 'motores': motores, 'tasa_base': 0.7, 'mediana_universo': 0.5, 'senal': senal,
            'validacion': {'auc': 0.65, 'auc_ic95': [0.57, 0.73], 'auc_sin_palabras_activo': 0.6,
                           'calibracion': [{'bin': 0, 'media_pred': 0.4, 'frec_obs': 0.45}, {'bin': 1, 'media_pred': 0.6, 'frec_obs': 0.55}]},
            'dias_historial_prospectivo': 0, 'aviso_validacion_prospectiva': 'Sin validación prospectiva todavía.'}


def clustering():
    lectura = {k: 'texto' for k in ['enc', 'peso_mayor_grupo', 'peso_2_mayores_grupos', 'razon_diversificacion',
                                    'correlacion_media_ponderada', 'cofenetica', 'silueta']}
    def cartera(i):
        return {'id': i, 'pesos': {TS[0]: 0.5, TS[1]: 0.5},
                'metricas': {'enc': 1.8, 'peso_mayor_grupo': 0.5, 'peso_2_mayores_grupos': 1.0, 'razon_diversificacion': 1.2,
                             'correlacion_media_ponderada': 0.4, 'cofenetica': 0.8, 'silueta': 0.1},
                'lectura': lectura, 'grupos': {'0.3': [[TS[0]], [TS[1]]], '0.5': [[TS[0], TS[1]]], '0.7': [[TS[0], TS[1]]]}}
    return {'cortes': [0.3, 0.5, 0.7], 'aviso': 'No es asesoría de inversión.',
            'carteras': [cartera(i) for i in ['conservador', 'moderado', 'agresivo', 'markowitz', 'uniforme_26']]}


CASOS = [
    ('noticias', noticias, validar_noticias,
     [lambda d: d.update(umbral_baja_confianza=10),
      lambda d: d['activos'][0].update(baja_confianza=False),          # 5 documentos deben marcar baja confianza
      lambda d: d['activos'][1].update(pct_repeticion=120),
      lambda d: d['deduplicacion'].update(tras_coseno=90),             # no puede quedar más tras el coseno que tras el título
      lambda d: d['fuentes'][1].pop('detalle'),                        # toda falla se registra
      lambda d: d['activos'].reverse(),
      lambda d: d.update(aviso='')]),
    ('texto', texto, validar_texto,
     [lambda d: d.update(semilla=1),
      lambda d: d.update(motores=d['motores'][:4]),                    # cuatro motores + el quinto de la modificación (a)
      lambda d: d['senal'][0].update(prob_texto=1.2),
      lambda d: d['senal'][0].update(lado='BAJA'),                     # 0,55 con mediana 0,5 es SUBE
      lambda d: d['validacion'].update(auc=0.9),                       # fuera de su intervalo
      lambda d: d['validacion'].update(calibracion=[]),
      lambda d: d.update(dias_historial_prospectivo=-1),
      lambda d: d.update(aviso_validacion_prospectiva='')]),
    ('clustering', clustering, validar_clustering,
     [lambda d: d.update(cortes=[0.3, 0.5]),
      lambda d: d['carteras'].pop(),                                   # falta la quinta cartera
      lambda d: d['carteras'][0]['pesos'].update({TS[1]: 0.9}),
      lambda d: d['carteras'][0]['metricas'].pop('peso_2_mayores_grupos'),
      lambda d: d['carteras'][0]['metricas'].update(peso_2_mayores_grupos=0.2),
      lambda d: d['carteras'][0]['lectura'].pop('silueta'),
      lambda d: d['carteras'][0]['grupos'].pop('0.7')]),
]


class NuevosContratos(unittest.TestCase):
    def test_ejemplos_validos_pasan(self):
        for nombre, fabrica, validador, _ in CASOS:
            with self.subTest(nombre=nombre):
                validador(fabrica(), TS)

    def test_cada_regla_rechaza_su_violacion(self):
        for nombre, fabrica, validador, mutaciones in CASOS:
            for i, mutar in enumerate(mutaciones):
                with self.subTest(contrato=nombre, regla=i):
                    d = deepcopy(fabrica())
                    mutar(d)
                    with self.assertRaises((ValueError, KeyError)):
                        validador(d, TS)

    def test_nombres_nuevos_no_chocan_con_la_linea_base(self):
        """El prefijo 11, 12 y 13 sigue identificando un solo archivo de la línea base aunque convivan con los nuevos."""
        with tempfile.TemporaryDirectory() as tmp:
            destino = Path(tmp) / 'pub'
            shutil.copytree(ROOT / 'data_real', destino)
            for n in (11, 12, 13):
                cargar(destino, n)                                     # base: ya existe uno por número
            (destino / NUEVOS['noticias']).write_text(json.dumps(noticias()), encoding='utf-8')
            (destino / NUEVOS['texto']).write_text(json.dumps(texto()), encoding='utf-8')
            (destino / NUEVOS['clustering']).write_text(json.dumps(clustering()), encoding='utf-8')
            for n in (11, 12, 13):
                cargar(destino, n)                                     # con los nuevos, sigue sin ser ambiguo
            r = validar(destino, 'real')
            self.assertEqual(sorted(r['nuevos_tema15']), sorted(NUEVOS.values()))

    def test_sin_archivos_nuevos_no_se_exige_nada(self):
        self.assertEqual(validar_nuevos(ROOT / 'data', TS), [])


if __name__ == '__main__':
    unittest.main()
