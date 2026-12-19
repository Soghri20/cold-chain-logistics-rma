# Redis, MongoDB, modèle ML et connexion de démo

Ce guide décrit ce qui a été ajouté après la livraison du MVP pour couvrir la section 4.2 du [cahier des charges](Cahier-des-charges-ColdChain.pdf) : le cache Redis, l’audit MongoDB, l’enregistrement du modèle ML et une connexion simplifiée sur le poste de développement.

## Pourquoi

Le MVP gardait toute la persistance dans SQL Server. Le cahier des charges demande une persistance polyglotte :

| Base | Rôle demandé | État |
|---|---|---|
| SQL Server Express | Données transactionnelles (trajets, cotations, polices, déclarations) | Source de vérité, inchangée |
| Redis | Cache météo `weather:{origin}:{destination}:{date}` et résultat d’évaluation `risk:trip:{tripId}` avec expiration | Ajouté |
| MongoDB | `ml_risk_assessments` et `incident_audit_logs` | Ajouté |

## Démarrer Redis et MongoDB

```powershell
# Redis (et MongoDB si aucun MongoDB n’est installé sur le poste)
$env:MSSQL_SA_PASSWORD = 'Inutilise-Ici1!'   # exigé par docker-compose.yml, même si SQL Server n’est pas lancé
docker compose up -d redis
docker compose up -d mongodb                  # facultatif, port hôte 27018
```

Chaînes par défaut dans `appsettings.json` :

| Clé | Valeur |
|---|---|
| `ConnectionStrings:Redis` | `localhost:6379` |
| `ConnectionStrings:MongoDb` | `mongodb://localhost:27017/coldchain` (service MongoDB Windows) |

Avec le MongoDB du `docker-compose.yml` :

```powershell
dotnet user-secrets set 'ConnectionStrings:MongoDb' 'mongodb://localhost:27018/coldchain' --project .\backend-dotnet\ColdChain.Api
```

Au démarrage, l’API journalise `Redis : connecté · MongoDB : configuré`. Les deux bases sont **optionnelles** : si l’une est arrêtée, l’API continue avec SQL Server seul et journalise un avertissement. Une chaîne vide désactive l’intégration.

## Redis

Code : `backend-dotnet/ColdChain.Api/Services/RedisCache.cs`.

| Clé | Contenu | Durée |
|---|---|---|
| `weather:casablanca:marrakech:2026-12-19T22+3.5h` | Prévision (max, moyenne, forte chaleur, source) | 1 h |
| `risk:trip:{tripId}` | Dernière cotation et détail de l’évaluation | Jusqu’à l’expiration de la cotation (10 min si elle est acceptée ou expirée) |

- Les villes sont normalisées : minuscules, sans accents, `Casa` devient `casablanca`. La clé météo contient l’heure de départ UTC et la durée, car la prévision lit la température au départ et à l’arrivée.
- `risk:trip:{id}` est supprimée quand le trajet est modifié ou annulé, ou quand une police est souscrite.
- Nouvel endpoint `GET /api/trips/{id}/risk` (gestionnaire, agent d’assurance). L’en-tête `X-Cache` vaut `HIT` si la réponse vient de Redis, `MISS` si elle a été relue dans SQL Server puis remise en cache.

Contrôle rapide :

```powershell
docker exec coldchain-redis redis-cli --scan --pattern '*'
docker exec coldchain-redis redis-cli TTL risk:trip:1
```

## MongoDB

Code : `Services/AuditStore.cs` et `Controllers/AuditController.cs`.

| Collection | Écrite lors de | Contenu |
|---|---|---|
| `ml_risk_assessments` | `POST /api/trips/{id}/evaluate` | Trajet, cotation, auteur, variables envoyées au modèle, météo, probabilité, niveau, facteurs, version du modèle, taux et primes |
| `incident_audit_logs` | Déclaration, prise en charge, clôture d’une avarie | Action, auteur et rôle, horodatage, état complet du dossier à cette étape |

Lecture (gestionnaire, agent d’assurance ; un chauffeur reçoit 403) :

- `GET /api/audit/risk-assessments?tripId=3`
- `GET /api/audit/incidents?damageReportId=1` ou `?tripId=3`

Si MongoDB est injoignable, l’opération métier réussit quand même (SQL Server est la source de vérité) et la lecture de l’audit répond 503.

## Service ML

- `python model.py` écrit le jeu de données `data/synthetic_trips.csv` et le modèle `artifacts/spoilage_model.joblib`. Ces deux dossiers sont ignorés par Git : chacun les régénère, le résultat est reproductible (graine fixe).
- Au démarrage, FastAPI charge le `.joblib` s’il correspond à la version du code, sinon il entraîne le modèle en mémoire. `GET /health` indique `model_source` (`joblib` ou `memory`).
- La réponse de `POST /predict/spoilage-risk` inclut `risk_level` : `FAIBLE`, `MODÉRÉ` ou `ÉLEVÉ` (seuils 0,25 et 0,65).

## Connexion de démo

Sur le poste de développement, les trois comptes de démo utilisent le mot de passe `admin`, et les écrans de connexion sont pré-remplis avec `admin` / `admin`.

| Écran | Identifiant saisi | Compte ouvert |
|---|---|---|
| [Back-office](http://localhost:5090/exploitation/) | `admin` | `manager@coldchain.local` |
| [Back-office](http://localhost:5090/exploitation/) | `agent` | `agentassurance@coldchain.local` |
| [Application chauffeur](http://localhost:8081/) | `admin` | `driver@coldchain.local` |

- Les alias `admin` et `agent` sont traduits par le client, uniquement quand le back-office est ouvert sur `localhost` ou `127.0.0.1`, et dans Expo seulement en mode développement (`__DEV__`). L’API ne connaît que les adresses e-mail réelles.
- Le mot de passe vient toujours de `Seed:DefaultPassword` lors de la création d’une base vide. Pour obtenir `admin` sur une nouvelle base : `dotnet user-secrets set 'Seed:DefaultPassword' 'admin' --project .\backend-dotnet\ColdChain.Api`.
- Sur une base déjà peuplée, le seeder ne modifie pas les comptes : il faut recréer la base ou mettre à jour `Users.PasswordHash` avec un hachage BCrypt de `admin`.
- La limite de connexion passe de 5 à 30 tentatives par minute en Development (`RateLimit:LoginPerMinute` dans `appsettings.Development.json`). Elle reste à 5 ailleurs.

Ces raccourcis servent la démonstration locale. Ne pas les reprendre sur un serveur accessible par d’autres personnes.

## Vérification réalisée

Parcours Casablanca → Marrakech, météo `Demo` :

1. Évaluation : P(avarie) 0,4576, niveau MODÉRÉ, prime 583,04 MAD. La seconde évaluation lit la météo dans Redis (≈ 25 ms au lieu de ≈ 1 s).
2. `GET /api/trips/{id}/risk` : `HIT`, puis `MISS` juste après la souscription (statut `Accepted`), puis de nouveau `HIT`.
3. Départ, déclaration d’avarie, livraison, prise en charge et clôture : `incident_audit_logs` contient `Submitted/Driver → UnderReview/InsuranceAgent → Closed/InsuranceAgent`.
4. `ml_risk_assessments` contient les deux évaluations du trajet avec leurs facteurs.
5. Redis arrêté : `GET /api/trips/{id}/risk` répond toujours 200 (`MISS`).
