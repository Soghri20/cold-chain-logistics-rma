# Semaine 2 — Back-office ColdChain

Démarrer FastAPI et l’API .NET selon le [guide de la semaine 1](semaine-1-evaluation.md). Ouvrir `http://localhost:5090/exploitation/` dans le navigateur. Les comptes sont créés au premier démarrage en mode Development. Le formulaire est pré-rempli avec `admin` / `admin`, qui ouvre le compte gestionnaire. Saisir `agent` / `admin` pour l’agent d’assurance. Les adresses complètes ci-dessous fonctionnent aussi, avec le mot de passe `admin`.

| Compte | Parcours dans le back-office |
|---|---|
| `manager@coldchain.local` | Planifier un trajet, sélectionner chauffeur et véhicule, lancer l’évaluation, lire météo/score/prime, puis émettre la police de démo. |
| `agentassurance@coldchain.local` | Consulter les trajets, cotations et polices, ouvrir une déclaration, prendre en charge le dossier et le clôturer avec une conclusion. |
| `driver@coldchain.local` | Utilise [l’application Expo](semaine-3-chauffeur.md) ou l’API chauffeur via Swagger pour démarrer le trajet et envoyer une déclaration. |

## Scénario de démonstration

1. En mode météo `Demo`, se connecter comme gestionnaire. Planifier Casablanca → Marrakech avec départ dans quelques heures, 245 km, 3,5 h, une cargaison de produits frais à 80 000 MAD et le véhicule de démo `12345-A-6`.
2. Sur la fiche, dans le bloc « Prochaine étape », cliquer sur **Évaluer le risque** puis **Souscrire la police de démo**. La cotation expose la météo, le score, la prime et les facteurs. Relever l’identifiant du trajet dans Swagger (`GET /api/trips`) si nécessaire.
3. Dans Swagger, s’authentifier comme chauffeur et autoriser les appels avec son jeton. Envoyer `POST /api/trips/{id}/start`, puis `POST /api/damage-reports` avec l’identifiant du trajet, `hasDamage: true`, `severity: "Moderate"`, `estimatedLossMad: 5000` et une description. `POST /api/trips/{id}/deliver` confirme l’arrivée.
4. Se connecter comme agent d’assurance. Ouvrir la déclaration, cliquer sur **Prendre en charge**, saisir la conclusion et cliquer sur **Clôturer le dossier**. Le dossier clôturé affiche la conclusion et l’agent.

## Vérification du parcours

Test de bout en bout exécuté dans Edge sur une largeur de 1 440 px, avec vérification de la fiche d’assurance à 390 px. Le gestionnaire a créé le trajet Casablanca → Marrakech n° 5, obtenu la prime de démo de 464,64 MAD et émis la police POL-20261215-000005. Le chauffeur a démarré le trajet, déclaré une avarie et confirmé la livraison via l’API. L’agent d’assurance a passé le dossier n° 1 en instruction puis l’a clôturé depuis le portail.

## Architecture pour la soutenance

Le portail est servi par ASP.NET Core depuis `ColdChain.Api/wwwroot/exploitation`. La page, la feuille de styles et le JavaScript sont des fichiers statiques. Le navigateur utilise les API JSON sur la même origine, sans serveur web supplémentaire. Le JWT reste en mémoire jusqu’à la déconnexion ou au rechargement de la page. L’affichage dépend du rôle du compte. Les autorisations sont vérifiées par les contrôleurs .NET.

- **.NET** — montrer les appels authentifiés, la création de trajet et les transitions métier du dossier.
- **Expo** — les mêmes endpoints alimentent le parcours chauffeur Expo. Le portail vérifie que les deux rôles back-office voient les déclarations créées avec le JWT du chauffeur.
- **Big Data** — montrer comment la provenance météo et les facteurs du modèle, persistés dans le snapshot SQL, deviennent lisibles dans la fiche trajet.
