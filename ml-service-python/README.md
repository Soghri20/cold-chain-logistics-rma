# Service FastAPI de risque d’avarie

`POST /predict/spoilage-risk` reçoit les données du trajet, de la cargaison, du véhicule et de la météo. Il retourne une probabilité d’avarie, la version du modèle et les facteurs les plus contributifs.

Le service entraîne au démarrage une régression logistique scikit-learn sur des trajets synthétiques reproductibles. Exécuter `python model.py` dans l’environnement virtuel pour afficher le résultat de validation. `GET /health` permet de vérifier le démarrage.

Voir [la documentation de la semaine 1](../docs/semaine-1-evaluation.md) pour l’installation, le contrat .NET et le scénario Casablanca → Marrakech.
