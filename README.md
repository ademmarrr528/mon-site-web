# Mon site web : portfolio

Portfolio de graphiste et direction artistique (BUT MMI), pensé pour décrocher un stage en agence de communication.

**Inspirations :**
- structure et animations : [ownitt.fr](https://ownitt.fr/) ;
- couleurs, menu et ambiance : le [lookbook Quechua SS25](https://quechua-lookbook.com/ss25/fr/) (papier crème avec grain, charbon, vert sauge, rouille, coins arrondis, annotations manuscrites, menu en pastille de verre dépoli) ;
- élément 3D après l'accueil, section « Quoi de neuf sur mes réseaux » et pied de page : [landonorris.com](https://landonorris.com/) ;
- galerie « Et ce n'est qu'un aperçu » : [duda.works](https://www.duda.works/) ;
- univers : sport (foot, F1), musique (rap, R&B), jeux vidéo, affiche et pub.

**Identité :** le symbole est un *macaron* (le badge à bords festonnés des stickers « Nouveau ! » en pub). Il sert de logo avec « AM » découpé dedans, et il reprend les animations de l'accueil, de la frise et de la définition. Le nom complet « Adem Marine » n'apparaît qu'à l'accueil et dans le pied de page.

## Voir le site sur ton ordi

Le site n'a besoin d'aucune installation : c'est du HTML, du CSS et du JavaScript.

1. Ouvre le dossier dans **VS Code**.
2. Installe l'extension **Live Server**.
3. Clic droit sur `index.html`, puis **Open with Live Server**.

Il faut une connexion internet (polices et bibliothèques d'animation chargées en ligne).

## Comment c'est organisé

```
index.html          → la structure de la page et tous les textes
css/style.css       → la mise en forme (couleurs, typos, mise en page)
js/projets.js       → LA LISTE DE TES PROJETS (les 8 premiers sont affichés)
js/main.js          → les animations et les interactions
js/son.js           → la musique d'ambiance (générée en direct)
assets/projets/     → les visuels des projets (affiches provisoires)
assets/img/         → les photos d'ambiance (provisoires)
archives/           → mon premier exercice de grille CSS
bruma/              → site concept en 3D, à part du portfolio (voir plus bas)
adem/               → mon nouveau portfolio en 3D, avec mon personnage (voir plus bas)
```

## Les sections de la page (dans l'ordre)

| Section | Ce qui se passe |
| --- | --- |
| Écran de chargement | Pile de photos qui s'empilent, compteur en %, annotations manuscrites |
| Accueil | Comme ownitt.fr, sur fond noir : le contour de chaque lettre d'« Adem Marine » se dessine en blanc l'une après l'autre, les lettres se remplissent, « Étudiant en communication » s'écrit et un trait se tire dessous ; puis un flash et les couleurs s'inversent (fond crème, texte noir) ; macaron, disciplines qui défilent |
| Sphère | Au scroll, le macaron grossit jusqu'à remplir l'écran de vert, puis une sphère 3D d'affiches apparaît et tourne (scroll + souris) ; on peut aussi l'attraper et la faire tourner en glissant |
| Parcours | Frise chronologique en défilement horizontal : chaque niveau se « débloque » quand il arrive à l'écran |
| Sélection | Le cadre arrondi grandit au scroll et fait défiler les affiches jusqu'à prendre tout l'écran |
| Réseaux | Comme « What's up on socials » de landonorris.com : petite icône qui change (manette, ballon, casque, crayon), titre en gras + serif, éventail de cartes qui s'ouvre en remontant au scroll ; au survol la carte grossit et les voisines s'écartent, clic pour agrandir |
| Définition | Comme ownitt.fr : grands crochets qui arrivent des côtés, « ADEM » géant et étoile qui tourne, définition en serif qui s'allume mot par mot, « Vu dans » avec des logos qui défilent (provisoires) |
| IMPACT | Le mot rempli d'une photo de bureau de graphiste, puis une question |
| Projets | Une diapositive par projet, chacune recouvre la précédente |
| Et ce n'est qu'un aperçu | Espace sombre rempli d'affiches qu'on explore en faisant glisser (souris ou doigt), clic pour agrandir |
| Méthode | Cinq terrains ; au survol, le mot défile et les détails apparaissent |
| Encore un doute ? | Photo qui s'assombrit, question |
| Pied de page | Comme celui de landonorris.com : le fond passe du crème au vert sauge, grande plaque sombre avec languette et courbes de niveau, signature manuscrite, titre « Toujours dans le jeu. », photo détourée au centre (provisoire), liens à gauche et réseaux à droite, bandeau qui défile derrière la photo, bouton « Proposer un stage » |

Le menu (en haut à droite) affiche le nom de la section en cours et se déplie au survol, comme sur le lookbook Quechua.

## Ajouter ou modifier un projet

1. Mets ton visuel dans `assets/projets/` (format portrait 2:3 idéal, en `.webp` ou `.jpg`).
2. Ouvre `js/projets.js`, copie un bloc `{ ... }` et change les infos.
3. Enregistre : les diapositives, la sélection, la sphère et la galerie se mettent à jour toutes seules.

Pour un projet avec plusieurs visuels (par exemple des bannières en version ordinateur et mobile), ajoute une `galerie` : toutes ses images s'affichent les unes sous les autres quand on clique sur « Voir le projet ». L'`image` principale sert de couverture (sphère, sélection, cartes) : garde-la au format portrait. Exemple : le projet Coccinelle, dont les visuels sont dans `assets/projets/coccinelle/`.

Les diapositives alternent crème et gris pierre ; la `couleur` du projet sert de fond au cadre du visuel.

## Les outils utilisés (à savoir expliquer en entretien)

| Outil | À quoi il sert |
| --- | --- |
| [GSAP](https://gsap.com/) | La bibliothèque d'animation |
| ScrollTrigger (plugin GSAP) | Épingle les sections et pilote les animations avec le scroll |
| SplitText (plugin GSAP) | Découpe les textes en lettres, mots ou lignes pour les animer |
| [Lenis](https://lenis.darkroom.engineering/) | Défilement fluide |

Polices (Google Fonts, gratuites) : **Big Shoulders Display Black** pour le nom de l'accueil (converti en tracés SVG, avec le point du i rendu carré) et « ADEM » de la définition, **Instrument Serif** pour le texte de la définition, **Figtree** pour les textes, **Instrument Sans** condensée pour les grands mots (IMPACT, années de la frise) et **Covered By Your Grace** pour les annotations manuscrites.

**Musique d'ambiance** (`js/son.js`) : il n'y a pas de fichier audio, la musique est générée en direct par le navigateur (Web Audio API) : nappes douces, basse ronde et petites notes avec écho sur une boucle d'accords « chill » à 72 BPM. Elle est coupée par défaut et démarre avec le bouton « Son » en haut à droite (les navigateurs interdisent le son automatique). Pour la remplacer par un vrai morceau libre de droits, il suffira d'ajouter un fichier `.mp3`.

Couleurs : crème `#f4f2ec`, charbon `#252422`, gris pierre `#dad6cd`, vert sauge `#546a55` et une seule couleur d'accent, la rouille `#c4512f`, utilisée par petites touches. Le pied de page ajoute un vert sauge clair `#b3bd9c` et une plaque vert très sombre `#262922`.

## Crédits des images provisoires

Les photos de `assets/img/` viennent de [Lorem Picsum](https://picsum.photos/), qui diffuse des images d'[Unsplash](https://unsplash.com/) (licence Unsplash : utilisation libre). Elles sont là en attendant tes propres visuels. Les affiches de `assets/projets/` sont des exemples créés pour remplir le site.

## Reste à faire

- [ ] Vérifier les dates et les textes de la frise (bac, BUT, stage)
- [ ] Remplacer les logos provisoires de « Vu dans » (L'Équipe, LCI, BBC…) par les vraies marques : à faire avant la mise en ligne
- [ ] Réécrire les textes provisoires avec tes mots
- [ ] Remplacer les affiches d'exemple par tes vrais projets
- [ ] Remplacer les photos d'ambiance (idéalement par tes propres photos ou visuels)
- [ ] Ajouter ton e-mail, ton téléphone, tes liens et ton CV (liens des réseaux dans la section Réseaux et dans le pied de page)
- [ ] Mettre ta photo détourée dans le pied de page : un PNG sans fond, à mettre dans `assets/img/` à la place de `portrait-provisoire.svg` (et changer le nom dans `index.html`)
- [ ] Personnaliser : ce qu'on garde, ce qu'on change, ce qu'on ajoute (Lando Norris, Aengel…)
- [x] Mettre le site en ligne (GitHub Pages, gratuit) : https://ademmarrr528.github.io/mon-site-web/

## Le site concept BRUMA (`bruma/`)

Une page produit en 3D pour une marque fictive, accessible à l'adresse `/bruma/`. C'est un exercice de reproduction : le concept, la mise en page, les textes visibles et les animations viennent d'une [vidéo de @webloved](https://www.tiktok.com/@webloved/video/7720716433621077270). À citer si tu montres ce projet. Le code, le produit en 3D et les décors ont été refaits de zéro, sans reprendre ses fichiers.

| Fichier | Rôle |
| --- | --- |
| `index.html`, `style.css` | Textes et mise en page |
| `js/main.js` | Les décors, le parcours du produit au scroll (tableau `E`) et les interactions |
| `js/produit.js` | Les neuf pièces de l'objet, modélisées en code avec Three.js |
| `js/intro.js` | La dalle gravée au laser puis brisée |
| `js/logo.js` | Le dessin des lettres BRUMA |
| `js/vent.js` | Le son du vent, généré en direct |
| `outils/` | Les scripts qui ont calculé les images de `img/` (inutiles pour afficher le site) |
| `vendor/` | Three.js, GSAP et Lenis, copiés sur place |

Ajouter `?direct` à l'adresse saute l'intro.

## Le portfolio 3D : `adem/`

Une deuxième version du portfolio, entièrement en 3D. Un personnage de dessin animé (boucles brunes, yeux marron, hoodie noir) guide la visite : il suit la souris du regard, présente les projets et fait des clins d'œil.

**À voir avec Live Server** : ouvre `adem/index.html`, puis *Open with Live Server*. Ajoute `?direct` à l'adresse pour passer l'intro.

| Étape | Ce qui se passe |
|---|---|
| Intro | un laser grave « ADEM » dans la pierre, la dalle éclate |
| Accueil | le jour se lève sur la vallée, les lettres de pierre s'écartent autour du personnage |
| Présentation | « Salut, moi c'est Adem. », puis les projets sortent du hoodie et tournent autour de lui |
| Parcours | gros plans sur le hoodie : un patch se colle à chaque étape |
| Projets | 5 projets, un seul à la fois, sur une grande carte aux coins ronds : 3 images chacun, et la vallée prend leur couleur |
| Voir plus | « Vous voulez en voir plus ? » : clin d'œil, puis la caméra plonge dans sa pupille |
| Galerie | dans l'œil, un mur sans fin des 13 projets (3 visuels chacun), à attraper et faire glisser, et la liste complète |
| Contact | on ressort de l'œil, retour à l'accueil |

- **Tes projets** sont dans `adem/js/projets.js` (l'autre site garde sa propre liste, `js/projets.js`). `haut: true` = la couverture est en hauteur (800 × 1200 px), sinon en largeur (1200 × 800 px). Le mode d'emploi est en haut du fichier.
- **Choisir les projets mis en avant** : ceux qui ont une ligne `vedette` passent sur la grande carte, dans l'ordre du fichier (4 ou 5, c'est l'idéal). Elle liste 3 images de la galerie du projet, avec une petite légende : `vedette: [[0, 'La couverture'], [2, 'Les pages'], [1, 'Le dos']]`. La ligne `tel` choisit les 3 images montrées sur téléphone, où la carte est en hauteur. Pour en retirer un, supprime ses lignes `vedette` et `tel` : il reste dans la galerie.
- **Le rythme du défilement** : la ligne `RYTHME` dans `adem/js/main.js` (accueil, présentation, parcours), avec les hauteurs `.hero`, `.bonj` et `.parc` dans `adem/style.css`.
- **Le teint du personnage** : la ligne `TEINT` dans `adem/js/avatar.js` (plus bas = plus bronzé).
- **Remplacer un projet** : supprime son bloc et mets le nouveau à sa place. Les compteurs et la galerie se recalculent tout seuls.
- **Sur téléphone** : menu plein écran, personnage allégé (`modele/adem-leger.bin`, même visage), le bouton « retour » ferme les fenêtres et le site garde sa place quand on tourne l'écran. Si la 3D ne peut pas démarrer, `adem/js/secours.js` affiche une version classique de la page.
- **Ton CV** : textes dans `adem/outils/cv/cv.html`, puis `node adem/outils/cv/fabriquer.js` refait `adem/cv/cv-adem-marine.pdf` (celui du site, sans téléphone). Avec ton numéro entre guillemets à la suite et un chemin hors du dépôt, tu obtiens la version à envoyer aux agences : ne la mets jamais ici, tout le monde peut lire ce dépôt.
- **Ton e-mail et tes réseaux** se remplissent dans `adem/js/reglages.js`. Tant qu'une ligne est vide, le lien reste caché.
- **Le personnage** est sculpté en code dans `adem/outils/sculpter.mjs` (`node adem/outils/sculpter.mjs` pour le recalculer), puis habillé et animé dans `adem/js/avatar.js`. Aucun modèle 3D ni photo importés.

**Inspirations :** l'ambiance du concept BRUMA de @webloved et le personnage 3D qui raconte un parcours, comme sur [about.senbuzy.com](https://about.senbuzy.com/).
