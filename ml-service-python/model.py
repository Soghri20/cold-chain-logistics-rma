"""Entraînement reproductible sur des trajets synthétiques (démonstration)."""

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


def train():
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

    x_train, x_test, y_train, y_test = train_test_split(
        features, labels, test_size=0.2, random_state=42, stratify=labels
    )
    model = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500))
    model.fit(x_train, y_train)
    auc = roc_auc_score(y_test, model.predict_proba(x_test)[:, 1])
    return model, auc


if __name__ == "__main__":
    _, auc = train()
    print(f"{MODEL_VERSION} | ROC-AUC sur test synthétique : {auc:.3f}")
