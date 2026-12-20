# Images de l’application chauffeur

L’application Expo n’embarque pas `react-native-svg`. Les icônes et le fond sont donc des images générées une fois, puis versionnées dans `mobile-react-native/assets/`.

| Fichier | Rôle |
| --- | --- |
| `assets/icons/*.png` | Icônes lucide (trait 1,75, 72 px) en noir. `Icon` dans `src/ui.tsx` les teinte avec `tintColor`. |
| `assets/backdrop.webp` | Fond 1080 × 2160 : courbes de niveau et trajet en pointillé de `backend-dotnet/.../assets/backdrop.svg`, avec un tracé menthe sur fond bleuté. Il reste visible autour des cartes et formulaires. |

## Régénérer

Prérequis : Chrome, Python avec Pillow et websocket-client (`pip install pillow websocket-client`). Définir `CHROME` si Chrome n’est pas dans `C:/Program Files/Google/Chrome/Application/`.

```bash
python design/mobile-assets/render.py
```

Pour ajouter une icône : copier son tracé depuis [lucide.dev](https://lucide.dev) dans le dictionnaire `icons` du script, relancer le script, puis l’ajouter à `icons` dans `mobile-react-native/src/ui.tsx`.
