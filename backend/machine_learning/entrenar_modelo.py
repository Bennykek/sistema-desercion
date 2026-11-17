
import numpy as np
import pandas as pd
import joblib

from pathlib import Path
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score

# 1. Generar datos sintéticos
rng = np.random.default_rng(42)
cantidad = 3000

datos = pd.DataFrame({
    "asistencia": rng.uniform(55, 100, cantidad),
    "promedio": rng.uniform(5, 20, cantidad),
    "cursos_desaprobados": rng.integers(0, 7, cantidad),
    "observaciones": rng.integers(0, 6, cantidad)
})

# 2. Crear etiquetas iniciales mediante criterios simulados
puntaje = (
    0.40 * (100 - datos["asistencia"]) / 100 +
    0.35 * (20 - datos["promedio"]) / 20 +
    0.15 * datos["cursos_desaprobados"] / 6 +
    0.10 * datos["observaciones"] / 5
)

datos["riesgo"] = np.select(
    [puntaje < 0.25, puntaje < 0.45],
    ["Bajo", "Medio"],
    default="Alto"
)

# 3. Separar variables y etiquetas
X = datos.drop(columns=["riesgo"])
y = datos["riesgo"]

X_entrenamiento, X_prueba, y_entrenamiento, y_prueba = (
    train_test_split(
        X,
        y,
        test_size=0.20,
        random_state=42,
        stratify=y
    )
)

# 4. Entrenar clasificador
modelo = RandomForestClassifier(
    n_estimators=150,
    max_depth=10,
    random_state=42,
    class_weight="balanced"
)

modelo.fit(X_entrenamiento, y_entrenamiento)

# 5. Evaluar el modelo
predicciones = modelo.predict(X_prueba)

print("RESULTADOS DEL ENTRENAMIENTO")
print("----------------------------")
print("Registros:", cantidad)
print("Exactitud:", accuracy_score(y_prueba, predicciones))
print("\nReporte de clasificación:")
print(classification_report(y_prueba, predicciones))

# 6. Guardar el modelo
ruta = Path(__file__).with_name("modelo_riesgo.joblib")
joblib.dump(modelo, ruta)

print("\nModelo guardado en:", ruta)
