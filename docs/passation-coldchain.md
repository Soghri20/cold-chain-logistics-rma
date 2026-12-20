# Reprendre le projet ColdChain

Ce guide permet à un nouveau membre de démarrer sur une base locale vide, de jouer le scénario complet et de repérer le code à modifier. Le [cahier des charges](Cahier-des-charges-ColdChain.pdf) fixe le périmètre du MVP et la répartition proposée à quatre.

## Installer et démarrer

Le parcours Windows utilise le SDK .NET 10, SQL Server Express (instance `SQLEXPRESS`), Python 3.12, Node.js 24 et PowerShell 7.

Ouvrir trois terminaux à la racine du dépôt cloné. Démarrer d’abord Redis (cache) avec Docker. MongoDB (audit) utilise le service Windows sur le port 27017, ou le conteneur du `docker-compose.yml` (voir le [guide Redis et MongoDB](redis-mongodb-connexion-demo.md)). Les deux sont optionnels.

```powershell
$env:MSSQL_SA_PASSWORD = 'Inutilise-Ici1!'   # exigé par docker-compose.yml
docker compose up -d redis
```

**Terminal 1 · service de risque**

```powershell
Set-Location .\ml-service-python
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe model.py   # jeu de données et modèle .joblib
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

La route [health](http://127.0.0.1:8000/health) confirme que FastAPI répond. [FastAPI Swagger](http://127.0.0.1:8000/docs) permet d’examiner le contrat du modèle.

**Terminal 2 · API .NET, SQL Server et back-office**

```powershell
Set-Location .\backend-dotnet
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:ConnectionStrings__SqlServer = 'Server=lpc:.\SQLEXPRESS;Database=ColdChain;Trusted_Connection=True;TrustServerCertificate=True'
$env:Weather__Mode = 'Demo'

# À faire une fois par poste de développement
$jwt = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
$demoPassword = 'admin'   # mot de passe local des trois comptes de démo
dotnet user-secrets set 'Jwt:Key' $jwt --project .\ColdChain.Api
dotnet user-secrets set 'Seed:DefaultPassword' $demoPassword --project .\ColdChain.Api

dotnet tool restore
dotnet tool run dotnet-ef database update --project .\ColdChain.Api
dotnet run --project .\ColdChain.Api --launch-profile http
```

Au premier lancement sur une base vide, l’API crée trois comptes, deux véhicules et les migrations insèrent le référentiel de cargaisons. Le mot de passe `admin` sert aux trois comptes de la nouvelle base, et les écrans de connexion sont pré-remplis avec `admin` / `admin`. Sur une ancienne base, utiliser les mots de passe déjà attribués. Si une base d’une version précédente contient des données à conserver, suivre la procédure de migration dans le [guide de l’évaluation](semaine-1-evaluation.md#démarrer-sur-windows).

| Interface | Compte de démo | Saisie rapide |
|---|---|---|
| [Back-office gestionnaire](http://localhost:5090/exploitation/) | `manager@coldchain.local` | `admin` / `admin` |
| [Back-office assurance](http://localhost:5090/exploitation/) | `agentassurance@coldchain.local` | `agent` / `admin` |
| [Application chauffeur](http://localhost:8081/) | `driver@coldchain.local` | `admin` / `admin` |
| [Swagger .NET](http://localhost:5090/swagger) | Jeton JWT du rôle à tester |

Le mode météo `Demo` fournit une prévision fixe pour Casablanca ↔ Marrakech. Pour essayer Open-Meteo, arrêter l’API, exécuter `Remove-Item Env:Weather__Mode`, puis relancer `dotnet run` avec le même profil. Le [guide de l’évaluation](semaine-1-evaluation.md) couvre aussi les règles de cotation et les erreurs météo.

**Terminal 3 · Expo Web**

```powershell
Set-Location .\mobile-react-native
npm ci
npm run typecheck
npm run web -- --localhost --port 8081
```

Sous Windows PowerShell 5.1, `npm run web -- ...` perd ses options : lancer plutôt `npx.cmd expo start --web --localhost --port 8081`.

Ouvrir l’[application chauffeur](http://localhost:8081/). Le [guide Expo](../mobile-react-native/README.md) indique les adresses de l’API pour un émulateur ou un téléphone. Le parcours web local utilise le port 8081 et l’API .NET sur le port 5090.

## Démonstration Casablanca → Marrakech

1. Dans le back-office gestionnaire, planifier un trajet avec le véhicule `12345-A-6`, le chauffeur de démo et des produits frais. Indiquer 245 km, 3,5 h, une valeur de 80 000 MAD, 48 h de conservation restante et un départ prévu dans le futur.
2. Ouvrir la fiche, cliquer sur **Évaluer le risque**, contrôler le score et la prime, puis **Souscrire la police de démo**.
3. Dans Expo, ouvrir le trajet affecté, démarrer le trajet et déclarer une avarie avec description, gravité et perte estimée. Confirmer la livraison.
4. Dans l’espace assurance, prendre la déclaration en charge et clôturer le dossier avec une conclusion. Actualiser la fiche côté chauffeur pour lire cette conclusion.
5. Pour vérifier séparément la chaîne cotation et police, lancer `.\docs\test-casa-marrakech.ps1` depuis la racine avec les mots de passe du gestionnaire et du chauffeur. Le script crée un nouveau trajet de test.

## Où intervenir

| Dossier | Responsabilité |
|---|---|
| `backend-dotnet/ColdChain.Api/Controllers/` | Authentification, rôles, API trajets, polices et déclarations |
| `backend-dotnet/ColdChain.Api/Services/` | Intégration météo et ML, calcul de la prime, empreinte, verrou par trajet, cache Redis et audit MongoDB |
| `backend-dotnet/ColdChain.Api/Data/` | Modèle EF Core, migrations et données de démo |
| `backend-dotnet/ColdChain.Api/wwwroot/exploitation/` | Connexion web, registre, fiches et traitement des déclarations |
| `ml-service-python/` | Jeu de données synthétique, entraînement, facteurs explicatifs et service FastAPI |
| `mobile-react-native/src/` | Client API, tableau chauffeur, fiche du trajet, formulaire et composants visuels (`ui.tsx` : verre, bouton animé, étapes, actions rapides) |
| `design/` | Sources des images générées : scène three.js du camion, icônes et fond du mobile |

Le gestionnaire enregistre la planification dans SQL Server. L’évaluation récupère les prévisions, appelle Python, calcule la prime et conserve le détail des entrées avec la cotation. L’API .NET centralise les transitions et les autorisations. Le back-office et Expo affichent les états renvoyés par l’API.

## Interface

Le back-office et l’application chauffeur partagent la même direction, décrite dans [interface-coldchain.md](interface-coldchain.md) :

- surfaces en verre dépoli sur un fond de courbes de niveau ;
- un seul accent cobalt et la ligne de trajet origine ○ — ● destination ;
- « Comment ça marche » replié en tête de chaque écran ;
- une fiche qui commence par « Prochaine étape » (le bouton à utiliser), suivie des étapes repliables dans l’ordre du travail ;
- les actions rapides : `Ctrl K` (`⌘ K` sur Mac) ou le champ « Rechercher » de la barre du haut.

Les libellés des actions de la démonstration ci-dessus n’ont pas changé. Les images générées se régénèrent depuis [`design/`](../design/README.md).

## État du MVP et travail en équipe

- Le parcours complet a été exécuté dans le back-office et Expo Web. Les bundles Android et iOS ont été générés. La recette sur un appareil physique reste à faire.
- Le modèle et le tarif servent à la démo universitaire. SQL Server reste la source de vérité. Redis (cache météo et évaluations) et MongoDB (audit des évaluations et des dossiers d’avarie) sont branchés mais optionnels : l’API fonctionne sans eux.
- Ouvrir une branche par tâche, décrire le test dans la demande de fusion et faire relire par un autre membre. Mettre à jour le guide concerné si une commande, un contrat ou un écran change. Les paramètres locaux restent dans les secrets .NET ou les fichiers d’environnement ignorés par Git.
