# Semaine 3 — Application chauffeur

## Parcours de démonstration

1. **Gestionnaire web** — planifier un trajet, sélectionner le chauffeur de démo et le véhicule, puis évaluer et souscrire si l’on veut afficher une police sur la fiche chauffeur.
2. **Chauffeur Expo** — ouvrir l’application et se connecter avec `driver@coldchain.local`. Depuis « Mes trajets », choisir le trajet affecté et ouvrir sa fiche. Vérifier l’itinéraire, le départ prévu, le véhicule, le score et la police.
3. **Chauffeur Expo** — démarrer le trajet, ouvrir le formulaire d’avarie, choisir « Modérée », saisir une perte estimée et une description. Envoyer la déclaration puis confirmer la livraison. L’identifiant du dossier s’affiche dans la fiche.
4. **Agent d’assurance web** — retrouver le dossier dans « Déclarations », le prendre en charge et le clôturer avec une conclusion.
5. **Chauffeur Expo** — actualiser la fiche pour relire la conclusion et le statut « Clôturée ».

## Résultat vérifié

Le 15 décembre 2026, test de bout en bout sur Expo Web dans Edge à 390 px de large. Le gestionnaire a préparé le trajet Casa → Marrakech n° 6 et la police POL-20261215-000006. L’application a refusé le rôle gestionnaire, puis le chauffeur a démarré le trajet, transmis la déclaration n° 2 et confirmé la livraison. L’agent a clôturé le dossier depuis le back-office, et le chauffeur a relu la conclusion après actualisation.

## Ce qu’on explique en soutenance

### Dev mobile — UI et appels HTTP

Le client Expo réutilise l’API JSON. Il conserve le jeton JWT en mémoire pendant la session et l’envoie dans l’en-tête `Authorization`. Le chauffeur peut actualiser sa liste et ses fiches. Les actions disponibles dépendent de l’état du trajet. Le formulaire valide description, gravité et montant. En cas de résultat d’envoi incertain, il propose de consulter les déclarations enregistrées avant une nouvelle tentative.

### .NET — Autorisations et transitions

| Action chauffeur | Endpoint |
|---|---|
| Connexion | `POST /api/auth/login` |
| Trajets affectés et fiche | `GET /api/trips`, `GET /api/trips/{id}` |
| Départ et livraison | `POST /api/trips/{id}/start`, `POST /api/trips/{id}/deliver` |
| Déclaration et historique | `POST /api/damage-reports`, `GET /api/damage-reports?tripId={id}` |

.NET limite les trajets accessibles et les actions au chauffeur affecté. L’agent d’assurance utilise les contrôleurs existants pour instruire et clôturer. Le CORS d’Expo Web est limité aux origines locales sur le port 8081 en développement. Les requêtes natives utilisent directement l’adresse de l’API configurée sur l’appareil.

### Big Data — Données associées à un trajet

La fiche chauffeur lit le score et la police produits par le pipeline .NET → météo → Python de la semaine 1. Les déclarations portent le même identifiant de trajet. Ce lien permet de comparer prévision, événement déclaré et conclusion de l’agent dans une analyse ultérieure.

[Voir les commandes de lancement et exemples d’adresses](../mobile-react-native/README.md).
