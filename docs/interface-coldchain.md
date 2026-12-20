# Interface ColdChain

Le back-office suit une direction « exacte, calme, froide » : chrome neutre (rampe d’encre `#111827` / `#4b5565` / `#6b7487`, fond `#f6f7f9`), un seul accent cobalt `#1c44d4`, police Inter en 400 à 600, espacements en px sur une grille de 4. L’application chauffeur suit la même direction.

Le logo est un flocon dont les six branches finissent par des nœuds : le froid et le réseau logistique. Il est défini une fois dans `index.html` (symbole `#logo-mark`, couleurs via `--tile` et `--glyph`) ; `assets/logo.svg` sert de favicon et l’application mobile en utilise une copie PNG.

## Back-office

- Connexion en deux panneaux. À gauche, un dégradé bleu avec une scène : camion frigorifique et route en lacet rendus en 3D, montagnes de l’Atlas en SVG, panneau « Marrakech » (trajet de démo). À droite, le formulaire neutre.
- Matière : verre dépoli (blanc translucide, flou de 20 px) sur la barre latérale, la barre du haut, les cartes et les dialogues. Derrière, `assets/backdrop.svg` dessine des courbes de niveau et un trajet en pointillé qui transparaissent légèrement. Sans `backdrop-filter`, ou avec « réduire la transparence », les surfaces redeviennent blanches.
- Barre latérale flottante en deux groupes nommés : « Opérations » (Trajets, Déclarations, avec leurs compteurs) et « Outils » (Actions rapides, Comment ça marche). Le compte est replié en bas : un clic ouvre le menu « Se déconnecter ».
- Barre du haut : fil d’Ariane et petit champ « Rechercher » avec le raccourci `Ctrl K` (`⌘ K` sur Mac). Le raccourci ou un clic ouvre les actions rapides : planifier un trajet, changer d’écran, filtres prêts (à évaluer, en cours, à instruire), guide, déconnexion, et recherche dans les trajets et les déclarations. « #12 » cherche le trajet n° 12 ; « Filtrer le registre » applique la recherche au tableau sous forme d’étiquette amovible.
- Appel à l’action principal « Planifier un trajet » : icône d’envoi ; au survol, le libellé devient « En route » et l’avion s’envole puis revient, en boucle (désactivé avec « réduire les animations »).
- La hiérarchie suit l’ordre des opérations : titre et action principale, guide « Comment ça marche » replié en accordéon juste dessous, indicateurs-filtres, puis registre et fiche.
- Les trois indicateurs (« Tous les trajets », « En cours », « À évaluer ») sont des filtres : un libellé, un chiffre en chiffres tabulaires, bordure cobalt quand ils sont actifs.
- Le registre rend le trajet, le véhicule, le départ, le statut et le risque visibles avant l’ouverture de la fiche. Les statuts sont un point de couleur suivi du libellé, sans pastille.
- La fiche s’ouvre sur la ligne de trajet origine ● — ● destination, la signature visuelle de l’interface, puis « Prochaine étape » avec l’action à faire (évaluer, souscrire) ou l’état d’attente. Viennent ensuite les étapes numérotées et repliables : Planification, Risque d’avarie, Police d’assurance, Déclarations. Une coche marque les étapes faites, un anneau cobalt l’étape en cours, et chaque étape repliée garde un résumé. La jauge du risque (seuils du modèle à 25 % et 65 %) reste ouverte ; les facteurs du modèle et la météo sont repliés dessous.
- La fiche déclaration suit le même modèle : Prochaine étape (prendre en charge, rédiger la conclusion), puis Déclaration, Instruction, Conclusion.
- Le dialogue de planification a un bouton de fermeture à icône, « Annuler » et « Enregistrer le trajet ».
- Sur un écran étroit, la barre latérale passe en haut, le registre et la fiche passent sur une colonne.

## Application chauffeur

Même direction que le back-office : rampe neutre, accent cobalt, ligne de trajet, verre dépoli et fond de courbes de niveau (`assets/backdrop.webp`, rendu depuis `backdrop.svg`).

- Verre : `expo-blur` (`BlurView`, teinte claire). Sur le web, c’est un `backdrop-filter` ; sur Android sans méthode de flou native, la surface reste un blanc translucide.
- Icônes : lucide rendues en PNG noir dans `assets/icons/`, teintées par `tintColor` (l’application n’embarque pas `react-native-svg`).
- Barre du haut collante en verre : logo, petit champ « Rechercher » (`Ctrl K` / `⌘ K` dans la version web) et avatar. L’avatar ouvre le menu du compte avec « Se déconnecter ».
- Actions rapides : actions du trajet ouvert (démarrer, confirmer la livraison, déclarer, actualiser), retour à la liste, actualisation, recherche dans les trajets (ville, immatriculation, cargaison, numéro) et déconnexion.
- « Mes trajets » : « Comment ça marche » en tête (accordéon replié : démarrer, livrer, déclarer, avec le camion en 3D), puis les trajets groupés dans l’ordre du travail : « En cours », « À démarrer », et « Terminés » replié. Chaque carte indique l’action attendue.
- Fiche du trajet : le camion et le trajet, puis « Prochaine étape » avec le bouton principal. Au survol, à l’appui ou pendant l’envoi, son libellé devient « En route » ou « Livraison réussie » et l’avion en papier s’envole en boucle (désactivé avec « réduire les animations »). Viennent ensuite les étapes repliables : Planification, Assurance (jauge du risque), Départ et livraison, Déclarations.
- Déclaration : même barre du haut, encart « Et ensuite ? », formulaire en verre ; « Envoyer la déclaration » devient « Direction l’assureur ».

## Visuel de connexion

`backend-dotnet/ColdChain.Api/wwwroot/exploitation/assets/route-truck-3d.webp` est un rendu three.js à fond transparent. La source et le script de rendu sont dans [`design/login-scene/`](../design/login-scene/README.md) : `python design/login-scene/render.py` régénère l’image et donne la ligne d’horizon à reporter dans le SVG des montagnes.

Les sources de toutes les images générées (scène 3D, icônes et fond du mobile) sont dans [`design/`](../design/README.md).

Références de conception : [Samsara Fleet Telematics](https://www.samsara.com/products/telematics) pour la lisibilité opérationnelle et [Stripe](https://stripe.com/) pour la hiérarchie typographique et le traitement des données.
