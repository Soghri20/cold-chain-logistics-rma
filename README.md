# Smart Cold-Chain & Assurance RMA

Projet universitaire (3 semaines) : planification de trajets frigorifiques, estimation de la
probabilité d'avarie avant départ par un modèle de Machine Learning, et calcul d'une prime
d'assurance voyage dynamique pour la Royale Marocaine d'Assurance (RMA). Aucun matériel IoT :
le risque est estimé à partir des données déclaratives du trajet, de l'historique du véhicule
et des prévisions météo.

| Dossier | Contenu | État |
|---|---|---|
| `backend-dotnet/` | API ASP.NET Core (EF Core, SQL Server Express, JWT) | Modèle de données, migration initiale, contrôleurs CRUD et cycle de vie |
| `ml-service-python/` | Service FastAPI `POST /predict/spoilage-risk` | À faire |
| `mobile-react-native/` | Application chauffeur (Expo, TypeScript) | À faire |
| `docs/` | Documentation et support de soutenance | À faire |

## Rôles

- **FleetManager** : véhicules, catégories, trajets, souscription des polices.
- **Driver** (mobile) : ses trajets, départ, livraison, déclaration d'avarie.
- **RMAUnderwriter** : consultation des scores et polices, instruction et clôture des déclarations.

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
`driver@coldchain.local`, `underwriter@coldchain.local` (plus deux véhicules).

Pour utiliser le SQL Server du `docker-compose.yml` plutôt qu'une instance locale :

```bash
cp .env.example .env      # puis changer le mot de passe
docker compose up -d
dotnet user-secrets set "ConnectionStrings:SqlServer" \
  "Server=localhost,14333;Database=ColdChainRma;User Id=sa;Password=<MSSQL_SA_PASSWORD>;TrustServerCertificate=True"
```

## API (état actuel)

| Endpoint | Rôles |
|---|---|
| `POST /api/auth/login`, `GET /api/auth/me` | public / connecté |
| `GET/POST /api/users`, `POST /api/users/{id}/deactivate\|activate` | FleetManager |
| `GET /api/vehicles`, `GET /api/vehicles/{id}` | FleetManager, RMAUnderwriter |
| `POST/PUT /api/vehicles`, `POST /api/vehicles/{id}/deactivate\|activate` | FleetManager |
| `GET /api/cargo-categories` | tous |
| `POST/PUT /api/cargo-categories`, `.../deactivate\|activate` | FleetManager |
| `GET /api/trips`, `GET /api/trips/{id}` | tous (un chauffeur ne voit que ses trajets) |
| `POST/PUT /api/trips`, `POST /api/trips/{id}/cancel` | FleetManager |
| `POST /api/trips/{id}/start`, `POST /api/trips/{id}/deliver` | Driver (ses trajets) |
| `GET /api/damage-reports`, `POST /api/damage-reports` | tous / Driver |
| `POST /api/damage-reports/{id}/review\|close` | RMAUnderwriter |
| `GET /api/insurance/quotes`, `GET /api/insurance/policies[/{id}[/verify]]` | FleetManager, RMAUnderwriter |
| `POST /api/insurance/quotes/{id}/subscribe` | FleetManager |

Règles notables : rien n'est supprimé physiquement (désactivation / annulation), une seule police
par trajet (index unique), un trajet assuré ou démarré n'est plus modifiable, et chaque police
porte une empreinte SHA-256 de ses champs contractuels, vérifiable via `/verify`.

Prochaine étape : `POST /api/trips/{id}/evaluate` (météo + cache Redis, appel du service ML,
audit MongoDB, calcul de la prime RMA et création de la cotation).
