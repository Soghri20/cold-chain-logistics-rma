# ColdChain Chauffeur

Application Expo / React Native en TypeScript. Le chauffeur s’authentifie, consulte ses trajets, confirme le départ ou la livraison et transmet une déclaration. L’écran du trajet permet aussi de relire le statut du dossier et la conclusion de l’agent d’assurance.

## Démarrage

Démarrer l’API .NET et SQL Server avec le [guide de la semaine 1](../docs/semaine-1-evaluation.md). Utiliser Node.js compatible avec Expo SDK 58, par exemple Node.js 24, puis lancer les commandes depuis ce dossier.

```powershell
npm ci
npm run typecheck
npm run web -- --localhost --port 8081
```

Ouvrir [l’application chauffeur](http://localhost:8081/). En développement, l’écran propose l’adresse `driver@coldchain.local`. Utiliser le mot de passe du compte configuré sur le serveur de démo. Sous Windows PowerShell 5.1, remplacer `npm run web -- ...` par `npx.cmd expo start --web --localhost --port 8081`.

| Cible | Accès à l’API .NET |
|---|---|
| Navigateur sur le PC | `http://localhost:5090`. Avec `Development`, l’API accepte l’origine Expo Web locale sur le port 8081. |
| Émulateur Android | `http://10.0.2.2:5090` par défaut. Lancer `npm run android`. |
| Téléphone physique | Définir `EXPO_PUBLIC_API_URL` vers une adresse de l’API que le téléphone peut joindre. Démarrer Expo avec `npm start -- --lan` puis scanner le QR code avec Expo Go compatible SDK 58. Le PC et le téléphone doivent être sur le même Wi-Fi pour ce mode. |

Pour un essai LAN, copier `.env.example` vers `.env`, renseigner l’adresse du PC sur le réseau (p. ex. `http://192.168.1.20:5090`) et redémarrer Metro. Sur le PC, faire écouter l’API de démo sur cette interface, par exemple via `ASPNETCORE_URLS` et `dotnet run --no-launch-profile`, avec `ASPNETCORE_ENVIRONMENT=Development`. Utiliser un réseau privé de test. La variable `EXPO_PUBLIC_API_URL` contient une adresse publique pour le client, sans clé ni mot de passe.

Sources : [démarrage Expo](https://docs.expo.dev/get-started/start-developing/), [variables d’environnement Expo](https://docs.expo.dev/guides/environment-variables/), [réseau de l’émulateur Android](https://developer.android.com/studio/run/emulator-networking-address).

## Interface

- `src/ui.tsx` regroupe les composants partagés :
  - `Glass` : verre dépoli via `expo-blur` ; sur Android sans flou natif, blanc translucide ;
  - `CtaButton` : bouton principal avec libellé de réussite et avion animé ;
  - `NextStep` et `Step` : fiche par étapes repliables ;
  - `Guide` : « Comment ça marche » ;
  - `TopBar`, `SearchPill` et `QuickActions` : barre du haut et actions rapides, `Ctrl K` dans la version web ;
  - `Icon` : icônes PNG teintées.
- Les icônes et le fond se trouvent dans `assets/`. Ils se régénèrent avec [`design/mobile-assets`](../design/mobile-assets/README.md).
- L’écran d’un trajet transmet ses actions à la palette par `setContext`. La palette appartient à `DriverWorkspace`.
- Détails visuels et comportements : [interface-coldchain.md](../docs/interface-coldchain.md).

Voir [le parcours de la semaine 3](../docs/semaine-3-chauffeur.md) pour les rôles, les tests et la soutenance.
