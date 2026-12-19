# Service FastAPI de risque d’avarie

`POST /predict/spoilage-risk` reçoit les données du trajet, de la cargaison, du véhicule et de la météo. Il retourne une probabilité d’avarie, la version du modèle et les facteurs les plus contributifs.

Le modèle est une régression logistique scikit-learn entraînée sur des trajets synthétiques reproductibles. `python model.py` écrit le jeu de données dans `data/synthetic_trips.csv`, enregistre le modèle dans `artifacts/spoilage_model.joblib` et affiche le ROC-AUC. Au démarrage, le service charge ce fichier, ou entraîne le modèle en mémoire s’il est absent (`model_source` dans `/health`). La réponse inclut `risk_level` (FAIBLE, MODÉRÉ, ÉLEVÉ). `GET /health` permet de vérifier le démarrage.

Voir [la documentation de la semaine 1](../docs/semaine-1-evaluation.md) pour l’installation, le contrat .NET et le scénario Casablanca → Marrakech.
