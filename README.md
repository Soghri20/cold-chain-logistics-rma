# Smart Cold-Chain & Assurance

Projet universitaire (3 semaines) : planification de trajets frigorifiques, estimation de la
probabilité d'avarie avant départ par un modèle de Machine Learning, et calcul d'une prime
d’assurance dynamique pour le trajet. Le projet fonctionne sans matériel IoT. Le risque est estimé à partir des données déclaratives du trajet, de l'historique du véhicule
et des prévisions météo.

| Dossier | Contenu | État |
|---|---|---|
| `backend-dotnet/` | API ASP.NET Core (EF Core, SQL Server Express, JWT) | Migrations, API métier, évaluation et back-office |
| `ml-service-python/` | FastAPI et modèle scikit-learn entraîné sur données synthétiques | Implémenté |
| `mobile-react-native/` | Application chauffeur (Expo, TypeScript) | Connexion, trajets, transitions et déclarations |
| `docs/` | Passation, cahier des charges, guides et script de recette | Disponible |

## Commencer ici

Le [guide de passation](docs/passation-coldchain.md) couvre le démarrage sur un nouveau poste, les comptes de démo, le parcours Casablanca → Marrakech et les dossiers à modifier. Le [cahier des charges (PDF)](docs/Cahier-des-charges-ColdChain.pdf) décrit le MVP et propose une répartition à quatre. Le [sommaire](docs/README.md) regroupe les guides par composant.

## Rôles

- **FleetManager** : véhicules, catégories, trajets, souscription des polices.
- **Driver** (mobile) : ses trajets, départ, livraison, déclaration d'avarie.
- **InsuranceAgent** : consultation des scores et polices, instruction et clôture des déclarations.

## Semaine 1

Consulter le [guide d’évaluation et de soutenance](docs/semaine-1-evaluation.md) pour démarrer SQL Server, .NET et FastAPI, puis reproduire une cotation Casablanca → Marrakech. Le guide couvre les trois matières (.NET, Expo et Big Data).

## Back-office web

L’espace gestionnaire et assurance est disponible à http://localhost:5090/exploitation/ après le démarrage de l’API. Consulter le [guide de la semaine 2](docs/semaine-2-back-office.md) pour les deux parcours et la soutenance.

## Application chauffeur

Le [guide Expo](mobile-react-native/README.md) indique comment démarrer l'application sur navigateur, émulateur ou téléphone. Le [parcours de la semaine 3](docs/semaine-3-chauffeur.md) relie les écrans chauffeur au suivi du dossier d’assurance.

## Démarrage du backend

Prérequis : SDK .NET 10, SQL Server Express (instance `localhost\SQLEXPRESS` par défaut).

```bash
cd backend-dotnet/ColdChain.Api

# Secrets de développement (jamais dans appsettings ni dans git)
dotnet user-secrets set "Jwt:Key" "<au moins 32 caractères aléatoires>"
dotnet user-secrets set "Seed:DefaultPassword" "<mot de passe des comptes de démo>"

cd ..
dotnet tool restore
dotnet tool run dotnet-ef database update --project ColdChain.Api

cd ColdChain.Api
dotnet run --launch-profile http
# Swagger : http://localhost:5090/swagger
```

En environnement Development, si la table `Users` est vide, trois comptes de démonstration sont
créés avec le mot de passe `Seed:DefaultPassword` : `manager@coldchain.local`,
`driver@coldchain.local`, `agentassurance@coldchain.local` (plus deux véhicules).

Pour utiliser le SQL Server du `docker-compose.yml` plutôt qu'une instance locale :

```bash
cp .env.example .env      # puis changer le mot de passe
docker compose up -d
dotnet user-secrets set "ConnectionStrings:SqlServer" \
  "Server=localhost,14333;Database=ColdChain;User Id=sa;Password=<MSSQL_SA_PASSWORD>;TrustServerCertificate=True"
```

## API (état actuel)

| Endpoint | Rôles |
|---|---|
| `POST /api/auth/login`, `GET /api/auth/me` | public / connecté |
| `GET/POST /api/users`, `POST /api/users/{id}/deactivate\|activate` | FleetManager |
| `GET /api/vehicles`, `GET /api/vehicles/{id}` | FleetManager, InsuranceAgent |
| `POST/PUT /api/vehicles`, `POST /api/vehicles/{id}/deactivate\|activate` | FleetManager |
| `GET /api/cargo-categories` | tous |
| `POST/PUT /api/cargo-categories`, `.../deactivate\|activate` | FleetManager |
| `GET /api/trips`, `GET /api/trips/{id}` | tous (un chauffeur ne voit que ses trajets) |
| `POST/PUT /api/trips`, `POST /api/trips/{id}/cancel` | FleetManager |
| `POST /api/trips/{id}/evaluate` | FleetManager |
| `POST /api/trips/{id}/start`, `POST /api/trips/{id}/deliver` | Driver (ses trajets) |
| `GET /api/damage-reports`, `POST /api/damage-reports` | tous / Driver |
| `POST /api/damage-reports/{id}/review\|close` | InsuranceAgent |
| `GET /api/insurance/quotes`, `GET /api/insurance/policies[/{id}[/verify]]` | FleetManager, InsuranceAgent |
| `GET /api/insurance/quotes/{id}/evaluation` | FleetManager, InsuranceAgent |
| `POST /api/insurance/quotes/{id}/subscribe` | FleetManager |

Règles notables : rien n'est supprimé physiquement (désactivation / annulation), une seule police
par trajet (index unique), un trajet assuré ou démarré n'est plus modifiable, et chaque police
porte une empreinte SHA-256 de ses champs contractuels, vérifiable via `/verify`.

L’évaluation utilise Open-Meteo ou le scénario météo local de démonstration, puis appelle FastAPI. SQL Server conserve la cotation et les entrées de l’évaluation. Le cache Redis et l’audit MongoDB restent prévus au cahier des charges.
