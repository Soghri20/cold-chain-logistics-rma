# Interface ColdChain

Le back-office et l’application chauffeur partagent une palette bleu nuit, bleu actif, bleu pâle et blanc. Les couleurs d’état s’ajoutent aux libellés. La police système et les images locales permettent de démarrer sans dépendance réseau pour l’affichage.

## Back-office

- Connexion en deux panneaux sur grand écran. La photographie illustre le parc frigorifique.
- Le registre rend le numéro de trajet, le véhicule, le départ, le statut et le risque visibles avant l’ouverture de la fiche. La recherche rapproche les villes, le chauffeur, la catégorie, le véhicule et le numéro de trajet. Les indicateurs « Tous les trajets », « En cours » et « À évaluer » filtrent le registre.
- La fiche rassemble la planification, le score, la cotation, la police de démo et les déclarations. L’écran assurance utilise la même hiérarchie pour la file de dossiers, la gravité, la perte estimée et la conclusion.
- Sur un écran étroit, le registre et la fiche passent sur une colonne. Le tableau garde son propre défilement si nécessaire.

## Application chauffeur

Les trajets affichent le numéro, le statut, les deux arrêts et l’horaire. La fiche sépare transport, assurance et déclarations. Les actions disponibles restent visibles en bas de la fiche. La sélection de la gravité et du type de déclaration indique l’option active.

## Image de connexion

`backend-dotnet/ColdChain.Api/wwwroot/exploitation/assets/reefer-depot.webp` a été créée avec l’outil intégré ImageGen et encodée en WebP pour le site.

Prompt de génération :

> Use case: photorealistic-natural. Asset: vertical login photograph for a Moroccan refrigerated transport operations platform. Editorial industrial photograph of a contemporary clean white refrigerated rigid truck at a real Moroccan logistics depot during blue hour, photographed from the front three-quarter angle at street level, visible refrigeration unit high on the white box. Truck on right half, wheels grounded on lightly damp pavement, believable loading-dock doors, cool navy ambient light with a little soft practical lighting. Keep the top third dark with low visual detail so a reader can read white type placed by CSS. Restrained corporate logistics photography, subtle natural grain, honest metallic and concrete textures, realistic scale, deep blue and slate tones. Portrait 4:5 composition. No written text, no logos, no identifiable registration plates, no people, no science-fiction effects.

Références de conception : [Samsara Fleet Telematics](https://www.samsara.com/products/telematics) pour la lisibilité opérationnelle et [Stripe](https://stripe.com/) pour la hiérarchie typographique et le traitement des données.
