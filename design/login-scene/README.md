# Scène 3D de la connexion

Source du visuel du panneau gauche de la connexion back-office : un camion frigorifique sur une route en lacet vers l’Atlas.

| Fichier | Rôle |
| --- | --- |
| `scene.html` | Scène three.js 0.170 : camion (cabine avancée profilée, groupe froid, caisse isotherme, jantes alu), route, balises, panneau « Marrakech ». |
| `render.py` | Ouvre la scène dans Chrome ou Edge sans tête et écrit `wwwroot/exploitation/assets/route-truck-3d.webp` (2400 × 1080, fond transparent). |

## Régénérer l’image

Prérequis : Chrome ou Edge, Python avec Pillow (`pip install pillow`), accès réseau (three.js et Inter viennent de jsDelivr et Google Fonts).

```bash
python design/login-scene/render.py
```

Le script affiche la ligne d’horizon du rendu, par exemple `y = 116 dans le viewBox 800 x 360`.
Si la caméra change, reportez cette valeur dans `index.html` : groupe des montagnes `translate(0 116) …`, arbres `translate(0 -34)` (horizon − 150) et sol `M0 116h…`.

Options utiles : `--cam`, `--look` et `--fov` pour le cadrage, `--png chemin.png` pour une copie de contrôle, `--scale 1` pour un essai rapide, `--no-road` pour le camion seul, `--out` pour le fichier de sortie.

## Rendus studio

Les guides du back-office et l’application chauffeur utilisent deux vues du camion seul :

```bash
python design/login-scene/render.py --no-road --cam 9,3.2,10 --look 0,1.9,0 --fov 30 --width 1200 --height 800 --out-width 1200 --out backend-dotnet/ColdChain.Api/wwwroot/exploitation/assets/truck-studio.webp
python design/login-scene/render.py --no-road --cam 6.5,5.2,8.5 --look 0,2.6,1.2 --fov 30 --width 1200 --height 800 --out-width 1200 --out backend-dotnet/ColdChain.Api/wwwroot/exploitation/assets/truck-cab.webp
```

Copier ensuite les deux fichiers dans `mobile-react-native/assets/`.

## Choix de conception

- Le rendu est une image : la page de connexion ne charge ni WebGL ni three.js.
- Le camion et la route partagent la même caméra. Les montagnes restent en SVG, sous l’image, calées sur son horizon.
- Couleurs : blanc nacré, graphite, un seul accent cobalt `#1c44d4`, le même que le bouton de connexion.
- Le panneau « Marrakech » reprend le trajet de démo Casablanca ↔ Marrakech.
