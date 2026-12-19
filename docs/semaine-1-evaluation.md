# Semaine 1 — Évaluation d’un trajet frigorifique

Le parcours part d’un trajet planifié dans `ColdChain` et produit une cotation de démonstration. Le gestionnaire peut ensuite souscrire cette cotation via l’API existante. Le scénario de référence transporte 80 000 MAD de produits frais, de Casablanca à Marrakech, sur une distance déclarée de 245 km et une durée estimée de 3 h 30.

## Démarrer sur Windows

Prérequis du dépôt : SDK .NET 10, SQL Server Express avec authentification Windows et Python 3.12. Les commandes suivantes sont à lancer depuis la racine du dépôt avec PowerShell 7.

**Terminal 1 — service de risque**

```powershell
Set-Location .\ml-service-python
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Le service expose `GET http://127.0.0.1:8000/health` et sa documentation à `http://127.0.0.1:8000/docs`. Depuis le dossier Python, `.\.venv\Scripts\python.exe model.py` lance aussi l’entraînement et affiche le ROC-AUC du jeu de test synthétique.

**Terminal 2 — SQL Server et .NET**

```powershell
Set-Location .\backend-dotnet
dotnet tool restore
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ConnectionStrings__SqlServer = 'Server=lpc:.\SQLEXPRESS;Database=ColdChain;Trusted_Connection=True;TrustServerCertificate=True'
```

Sur une nouvelle installation, initialiser les secrets locaux avant la première exécution. Le mot de passe choisi (`admin` pour la démo locale) servira aux trois comptes de démo lors du premier démarrage sur une base vide.

```powershell
$jwt = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$demoPassword = 'admin'
dotnet user-secrets set 'Jwt:Key' $jwt --project .\ColdChain.Api
dotnet user-secrets set 'Seed:DefaultPassword' $demoPassword --project .\ColdChain.Api
```

Pour conserver les données d’une installation précédente, renommer sa base locale en ColdChain avant de lancer les migrations. La migration de terminologie conserve les identifiants, les montants et les mots de passe. Le numéro affiché des polices adopte le préfixe POL. La migration vérifie chaque empreinte existante avant de la recalculer.

Lancer les migrations puis l’API. Swagger est disponible à `http://localhost:5090/swagger`.

```powershell
dotnet tool run dotnet-ef database update --project .\ColdChain.Api
$env:Weather__Mode = 'Demo'
dotnet run --project .\ColdChain.Api --launch-profile http
```

En mode `Demo`, réservé à l’environnement `Development`, les températures du scénario Casablanca ↔ Marrakech sont de 28 °C et 39 °C. La réponse identifie la source comme `demo`. Pour tester les prévisions réelles, retirer `Weather__Mode` ou utiliser `OpenMeteo`, puis redémarrer l’API. `RiskService__BaseUrl` permet de changer l’adresse de FastAPI. Elle vaut `http://127.0.0.1:8000` par défaut.

**Terminal 3 — test de bout en bout**

```powershell
.\docs\test-casa-marrakech.ps1
# Avec l’API relancée en mode Open-Meteo
.\docs\test-casa-marrakech.ps1 -ExpectedWeatherSource open-meteo
```

Le script demande les mots de passe du chauffeur et du gestionnaire et crée un nouveau trajet et une police à chaque exécution réussie. Il vérifie le refus au chauffeur, l’expiration de la première cotation après une réévaluation, la prime et les données persistées, la visibilité du score côté chauffeur, puis l’empreinte de la police et le refus de réévaluer un trajet déjà assuré.

### Résultats vérifiés le 15 décembre 2026

| Source météo | Trajet / cotation | Max. / moy. | Risque | Prime finale | Police |
|---|---|---:|---:|---:|---|
| Démo | 3 / 6 | 39 / 33,5 °C | 16,16 % (faible) | 464,64 MAD | POL-20261215-000003 |
| Open-Meteo | 4 / 8 | 16,7 / 14,55 °C | 2,91 % (faible) | 411,64 MAD | POL-20261215-000004 |

Les deux exécutions ont validé l’empreinte SHA-256 de leur police. En mode Open-Meteo, les
températures et la prime varient avec la date et l’heure. Le ROC-AUC de 0,830 a été mesuré sur le
jeu de test synthétique.



## Contrat HTTP et règles métier

| Appel | Rôle | Résultat |
|---|---|---|
| `POST /api/trips/{id}/evaluate` | Gestionnaire | Calcule puis enregistre une cotation. Corps vide. Retourne `quote` (score, niveau, prime, échéance) et `evaluation` (météo, données d’entrée, version et facteurs ML). |
| `GET /api/insurance/quotes/{id}/evaluation` | Gestionnaire, agent d’assurance | Lit le snapshot enregistré de cette cotation. Une ancienne cotation issue d’un parcours sans snapshot retourne 404. |
| `GET /api/trips/{id}` | Gestionnaire, agent d’assurance, chauffeur affecté | Retourne le statut, le dernier niveau de risque et la police éventuelle. |
| `POST /api/insurance/quotes/{id}/subscribe` | Gestionnaire | Convertit une cotation encore valide en police de démonstration. |

Authentification par JWT. Une évaluation exige un trajet planifié, dont le départ est à venir et sans police. Une nouvelle évaluation réussie rend les cotations précédentes en attente inutilisables. La cotation expire au plus tôt entre le départ prévu et 24 h après son émission.

En mode réel, .NET géocode les deux villes marocaines, puis relève la température extérieure prévue à l’heure du départ et à celle de l’arrivée, en UTC. Le maximum et la moyenne résument ces deux points. La forte chaleur est définie à partir de 35 °C. Une ville inconnue ou un départ/arrivée hors horizon remonte en HTTP 422. Un échec du fournisseur météo ou du modèle donne HTTP 502 sans enregistrer de nouvelle cotation. Un trajet modifié durant le calcul, déjà assuré ou qui a quitté l’état planifié donne HTTP 409. Les réponses d’erreur utilisent le format Problem Details.

Seuils du cahier des charges : faible si `p < 0,25`, modéré si `0,25 ≤ p < 0,65`, élevé à partir de `0,65`. `p` est la probabilité arrondie à quatre décimales qui est stockée dans SQL. La prime de démo est une règle du projet : `base = valeur assurée × 0,005`, `prime = valeur assurée × 0,005 × (1 + p)`. Les montants sont arrondis au centime. Pour le scénario à 80 000 MAD, la base vaut 400 MAD. La règle est paramétrée dans le code pour la démonstration académique. Toute souscription émise par le projet est une police de démo.

## Ce qu’on peut expliquer à l’oral

### .NET — API, orchestration et cohérence

`TripsController` impose le rôle puis appelle `TripEvaluation`. `RouteWeather` collecte la météo et le client HTTP .NET appelle FastAPI. Le calcul externe se fait avant la transaction. Avant l’écriture, .NET reprend les données du trajet et compare les entrées. Le verrou SQL par trajet sérialise la création de cotation avec la modification du trajet, ses changements d’état et la souscription. L’expiration des cotations précédentes et l’insertion de la nouvelle se font dans la même transaction EF Core.

### Dev mobile Expo — contrat chauffeur

L’application Expo peut réutiliser `POST /api/auth/login`, puis appeler `GET /api/trips` et `GET /api/trips/{id}` avec `Authorization: Bearer …`. Elle affiche `latestRiskLevel` et `policyStatus`, obtenus depuis .NET. Les actions prévues restent `start`, `deliver` et la déclaration d’avarie. La décision d’évaluer et de souscrire appartient au gestionnaire. Le [parcours chauffeur de la semaine 3](semaine-3-chauffeur.md) met ces appels en pratique.

### Big Data — pipeline, validation et traçabilité

`model.py` génère 5 000 observations synthétiques avec une graine fixe. Les classes sont issues d’un mécanisme simulé de Bernoulli dont les paramètres dépendent de la météo, de la durée, du véhicule et de la cargaison. La régression logistique est entraînée sur 80 % des observations, avec un scaler ajusté sur ces mêmes données, puis évaluée sur 20 % via le ROC-AUC. Les facteurs affichés sont les trois plus grandes contributions positives au score linéaire, relatives à la moyenne du jeu d’entraînement. Les performances mesurent uniquement la qualité sur les données synthétiques. La prévision de température extérieure sert d’indicateur de risque, et la température de la cargaison reste inconnue.

Chaque cotation conserve sa probabilité, sa météo et sa prime en colonnes SQL. La migration `AddQuoteEvaluationSnapshot` ajoute un JSON nullable avec la provenance météo, les entrées du modèle, sa version, les facteurs et les paramètres du tarif. Cela permet de comparer deux évaluations et d’expliquer pourquoi une police est associée à une prime donnée. Chaque évaluation est aussi copiée dans la collection MongoDB `ml_risk_assessments`, et son résultat est mis en cache dans Redis sous `risk:trip:{tripId}`.

```sql
SELECT Id, TripId, SpoilageProbability, RiskLevel, DynamicPremiumMad,
       JSON_VALUE(EvaluationJson, '$.weather.source') AS WeatherSource,
       JSON_VALUE(EvaluationJson, '$.modelVersion') AS ModelVersion
FROM dbo.InsuranceQuotes
WHERE EvaluationJson IS NOT NULL
ORDER BY Id DESC;
```

## Références météo

- [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api)
- [Open-Meteo Weather Forecast API](https://open-meteo.com/en/docs)
