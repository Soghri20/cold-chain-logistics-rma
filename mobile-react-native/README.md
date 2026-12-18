# ColdChain Chauffeur

Application Expo / React Native en TypeScript. Le chauffeur s’authentifie, consulte ses trajets, confirme le départ ou la livraison et transmet une déclaration. L’écran du trajet permet aussi de relire le statut du dossier et la conclusion de l’agent d’assurance.

## Démarrage

Démarrer l’API .NET et SQL Server avec le [guide de la semaine 1](../docs/semaine-1-evaluation.md). Utiliser Node.js compatible avec Expo SDK 58, par exemple Node.js 24, puis lancer les commandes depuis ce dossier.

```powershell
npm ci
npm run typecheck
npm run web -- --localhost --port 8081
```

Ouvrir [l’application chauffeur](http://localhost:8081/). Le compte de démo est `driver@coldchain.local`. Utiliser le mot de passe actuel du compte. Pour une base de démo dont le mot de passe chauffeur est encore celui du peuplement initial, la commande suivante affiche uniquement ce mot de passe :

```powershell
dotnet user-secrets list --project ..\backend-dotnet\ColdChain.Api |
    Select-String '^Seed:DefaultPassword = '
```

| Cible | Accès à l’API .NET |
|---|---|
| Navigateur sur le PC | `http://localhost:5090`. Avec `Development`, l’API accepte l’origine Expo Web locale sur le port 8081. |
| Émulateur Android | `http://10.0.2.2:5090` par défaut. Lancer `npm run android`. |
| Téléphone physique | Définir `EXPO_PUBLIC_API_URL` vers une adresse de l’API que le téléphone peut joindre. Démarrer Expo avec `npm start -- --lan` puis scanner le QR code avec Expo Go compatible SDK 58. Le PC et le téléphone doivent être sur le même Wi-Fi pour ce mode. |

Pour un essai LAN, copier `.env.example` vers `.env`, renseigner l’adresse du PC sur le réseau (p. ex. `http://192.168.1.20:5090`) et redémarrer Metro. Sur le PC, faire écouter l’API de démo sur cette interface, par exemple via `ASPNETCORE_URLS` et `dotnet run --no-launch-profile`, avec `ASPNETCORE_ENVIRONMENT=Development`. Utiliser un réseau privé de test. La variable `EXPO_PUBLIC_API_URL` contient une adresse publique pour le client, sans clé ni mot de passe.

Sources : [démarrage Expo](https://docs.expo.dev/get-started/start-developing/), [variables d’environnement Expo](https://docs.expo.dev/guides/environment-variables/), [réseau de l’émulateur Android](https://developer.android.com/studio/run/emulator-networking-address).

Voir [le parcours de la semaine 3](../docs/semaine-3-chauffeur.md) pour les rôles, les tests et la soutenance.
