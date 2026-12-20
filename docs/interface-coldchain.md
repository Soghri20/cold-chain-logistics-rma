# Interface ColdChain

La palette de ColdChain est commune au back-office et à l’application chauffeur. Le bleu nuit **#0B1640** structure la navigation et les scènes de connexion. Le blanc **#FFFFFF** sert aux formulaires et aux données. Le vert menthe **#3DDC97** signale les actions principales et les sélections, avec un texte bleu nuit pour le contraste. Les erreurs et les avertissements gardent leurs couleurs fonctionnelles.

Les courbes de niveau de l’Atlas et le tracé pointillé menthe habillent le fond des écrans de travail. Le web utilise le SVG source et Expo utilise son rendu WebP adapté au format portrait. Les cartes et formulaires restent opaques pour garder le texte lisible.

## Back-office

- La connexion concentre les deux champs dans une carte blanche, à côté d’une illustration du transport frigorifique sur fond bleu nuit.
- Le registre et la fiche restent côte à côte sur grand écran et s’empilent sur un écran étroit. Le menu latéral donne accès aux trajets et aux déclarations. Dans le navigateur, la recherche et les actions rapides s’ouvrent aussi avec le raccourci Ctrl K ou ⌘ K.
- La fiche affiche la progression du dossier. Un clic sur une étape ouvre la section correspondante et place le focus sur son titre. La fiche du trajet rend la prime de la dernière cotation ou de la police de démo visible dès l’ouverture, avec les détails de couverture plus bas.
- La fiche assurance reprend cette navigation pour la déclaration, l’instruction et la conclusion. Les libellés d’état accompagnent les couleurs.

## Application chauffeur

L’écran **Mes tournées** présente en premier le trajet en cours ou, à défaut, le prochain départ prévu. Les autres trajets en service sont regroupés dessous. L’onglet **Historique** affiche les trajets livrés et annulés. La recherche retrouve un trajet par ville, véhicule, cargaison ou numéro, ainsi que les actions disponibles. Sur le web, elle s’ouvre aussi avec `Ctrl K` ou `⌘ K`. Le menu du compte donne accès aux deux listes et à la déconnexion.

La fiche reprend la ligne d’itinéraire sur fond bleu nuit. L’étape suivante reste visible avant les sections repliables de planification, d’assurance, de suivi et de déclarations. La fiche affiche le numéro de police et son statut quand ils existent. Le formulaire de déclaration indique où retrouver la conclusion de l’agent d’assurance.

Dans `src/motion.tsx`, l’entrée de la carte passe de 97 % à sa taille normale, les boutons principaux réagissent à la pression en 150 ms et les onglets glissent dans le sens du déplacement. Un refus d’authentification souligne et secoue le champ du mot de passe. Les accordéons animent leur hauteur sur iOS et Android. Les effets d’entrée, de pression et de déplacement respectent le réglage de réduction des animations. La [référence TikTok](https://www.tiktok.com/@charles.unemployed/video/7709207277240159494) explique ces principes.

La connexion s’ouvre sur le flocon au centre. Le décor logistique apparaît, le flocon rejoint le haut de l’écran et le formulaire remonte. La séquence dure environ 1,2 seconde. Le réglage de réduction des animations affiche directement le formulaire. La connexion continue à utiliser l’adresse e-mail et le mot de passe du compte chauffeur.

Sur un iPhone déjà associé à Expo Go, recharger le projet depuis le menu Expo pour voir l’interface mise à jour. Le [guide de démarrage chauffeur](../mobile-react-native/README.md) décrit le lancement LAN et l’adresse de l’API.

## Visuel de connexion

`backend-dotnet/ColdChain.Api/wwwroot/exploitation/assets/route-truck-3d.webp` est un rendu three.js à fond transparent. La source et le script de rendu sont dans [`design/login-scene/`](../design/login-scene/README.md) : `python design/login-scene/render.py` régénère l’image et donne la ligne d’horizon à reporter dans le SVG des montagnes.

Les sources de toutes les images générées (scène 3D, icônes et fond du mobile) sont dans [`design/`](../design/README.md).

Références de conception : [Samsara Fleet Telematics](https://www.samsara.com/products/telematics) pour la lisibilité opérationnelle et [Stripe](https://stripe.com/) pour la hiérarchie typographique et le traitement des données.
