"""Entraînement reproductible sur des trajets synthétiques (démonstration).

`python model.py` génère le jeu de données (data/synthetic_trips.csv), entraîne le modèle et
l’enregistre dans artifacts/spoilage_model.joblib, que le service FastAPI charge au démarrage.
"""

from pathlib import Path

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

MODEL_VERSION = "synthetic-logistic-v1"
FACTOR_NAMES = (
    "Sensibilité de la cargaison",
    "Écart entre température extérieure et cible",
    "Température extérieure moyenne",
    "Durée du trajet",
    "Distance",
    "Durée de conservation insuffisante",
    "Âge du véhicule",
    "Taux historique d’incidents",
    "Forte chaleur",
)
FEATURE_COLUMNS = (
    "cargo_sensitivity",
    "temp_gap_c",
    "forecast_avg_temp_c",
    "estimated_duration_hours",
    "distance_km",
    "shelf_life_shortfall_hours",
    "vehicle_age_years",
    "vehicle_past_incident_rate",
    "heat_alert",
)
ROOT = Path(__file__).resolve().parent
DATASET_PATH = ROOT / "data" / "synthetic_trips.csv"
MODEL_PATH = ROOT / "artifacts" / "spoilage_model.joblib"


def risk_level(probability: float) -> str:
    """Seuils du cahier des charges : FAIBLE < 0,25 ; MODÉRÉ 0,25 à < 0,65 ; ÉLEVÉ ≥ 0,65."""
    if probability < 0.25:
        return "FAIBLE"
    return "MODÉRÉ" if probability < 0.65 else "ÉLEVÉ"


def generate_dataset():
    """Trajets synthétiques : (variables, étiquette avarie 0/1)."""
    rng = np.random.default_rng(42)
    size = 5000
    sensitivity = rng.choice([1.0, 1.3, 1.5, 2.0], size)
    target_max = rng.choice([4.0, -18.0, -20.0, 8.0], size)
    max_temp = rng.uniform(-2, 48, size)
    avg_temp = max_temp - rng.uniform(0, 12, size)
    duration = rng.uniform(0.5, 22, size)
    distance = duration * rng.uniform(45, 95, size)
    shelf_life = rng.uniform(2, 96, size)
    vehicle_age = rng.integers(0, 22, size)
    incident_rate = rng.beta(1.5, 12, size)

    features = np.column_stack((
        sensitivity,
        np.maximum(0, max_temp - target_max),
        avg_temp,
        duration,
        distance,
        np.maximum(0, duration - shelf_life),
        vehicle_age,
        incident_rate,
        max_temp >= 35,
    ))
    weights = np.array([0.9, 0.045, 0.025, 0.06, 0.0004, 0.19, 0.055, 4.8, 0.5])
    log_odds = -6.2 + features @ weights
    probability = 1 / (1 + np.exp(-log_odds))
    labels = rng.binomial(1, probability)
    return features, labels


def train():
    features, labels = generate_dataset()
    x_train, x_test, y_train, y_test = train_test_split(
        features, labels, test_size=0.2, random_state=42, stratify=labels
    )
    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500))
    model.fit(x_train, y_train)
    auc = roc_auc_score(y_test, model.predict_proba(x_test)[:, 1])
    return model, auc


def load_or_train():
    """Charge le modèle enregistré s’il correspond à la version du code, sinon entraîne en mémoire."""
    if MODEL_PATH.exists():
        saved = joblib.load(MODEL_PATH)
        if saved.get("version") == MODEL_VERSION:
            return saved["model"], "joblib"
    model, _ = train()
    return model, "memory"


def save_dataset(features, labels):
    DATASET_PATH.parent.mkdir(exist_ok=True)
    rows = np.column_stack((features, labels))
    np.savetxt(DATASET_PATH, rows, delimiter=",", fmt="%.4f",
               header=",".join(FEATURE_COLUMNS + ("spoiled",)), comments="")


if __name__ == "__main__":
    save_dataset(*generate_dataset())
    model, auc = train()
    MODEL_PATH.parent.mkdir(exist_ok=True)
    joblib.dump({"version": MODEL_VERSION, "model": model, "roc_auc": auc}, MODEL_PATH)
    print(f"{MODEL_VERSION} | ROC-AUC sur test synthétique : {auc:.3f}")
    print(f"Jeu de données : {DATASET_PATH}")
    print(f"Modèle : {MODEL_PATH}")
