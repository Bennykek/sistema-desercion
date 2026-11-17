
import joblib
import pandas as pd
from pathlib import Path

RUTA_MODELO = Path(__file__).with_name("modelo_riesgo.joblib")
modelo = joblib.load(RUTA_MODELO)


def predecir_riesgo(
    asistencia: float,
    promedio: float,
    cursos_desaprobados: int,
    observaciones: int
):
    datos = pd.DataFrame([{
        "asistencia": asistencia,
        "promedio": promedio,
        "cursos_desaprobados": cursos_desaprobados,
        "observaciones": observaciones
    }])

    riesgo = modelo.predict(datos)[0]
    probabilidades = modelo.predict_proba(datos)[0]

    confianza = {
        clase: round(float(probabilidad) * 100, 2)
        for clase, probabilidad in zip(
            modelo.classes_, probabilidades
        )
    }

    return {
        "riesgo": riesgo,
        "confianza": confianza,
        "indicadores": {
            "asistencia": round(asistencia, 2),
            "promedio": round(promedio, 2),
            "cursos_desaprobados": cursos_desaprobados,
            "observaciones": observaciones
        }
    }
