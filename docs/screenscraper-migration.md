# Passer Carte Mémoire sur ScreenScraper — bilan et ordre proposé

Rédigé le 2026-12-02 après l'essai sur 10 jeux PS1 ([bilan chiffré](screenscraper-essai-ps1.md)).
**Rien n'est importé tant que ce plan n'est pas validé.**

Décisions déjà prises par l'utilisateur :

- ScreenScraper devient **la source principale** : jaquettes, livrets si besoin, genres, éditeurs, développeurs, résumés… tout ce qu'il a.
- Les jaquettes actuelles sont **remplacées** par les siennes, redimensionnées et compressées au format du site.
- Une jaquette pour **chaque version** (française, allemande, anglaise, japonaise…), pas seulement une par zone.
- Toujours en respectant les limites de l'API.

## Ce que l'essai a montré

| | Résultat |
|---|---|
| Jeux retrouvés | **10 / 10** : 9 par le seul code produit, 1 par le nom et les empreintes Redump. La recherche par nom n'a pas servi. |
| Coût | 1,1 requête par jeu pour la fiche ; une requête par image. |
| Quotas du compte | 20 000 requêtes par jour, 1 à la fois, 2 000 « non trouvés » par jour. |
| Noms | 10 identiques. |
| Dates | 8 identiques, 1 apportée, aucune contradiction. |
| Joueurs, classification (PEGI, ESRB, USK, CERO…) | Apportés pour 10 jeux sur 10 : nous n'avons ni l'un ni l'autre. |
| Résumés | Apportés là où nous n'en avons pas (3 en français, 2 en anglais). Textes plus courts que Wikipédia, de style « dos de boîte ». |
| Genres | Apportés pour 3 jeux qui n'en avaient pas. Leur classement est différent du nôtre (« Casino / Machine à sous », « Tir avec accessoire »…). |
| Éditeurs, développeurs | 3 éditeurs et 2 développeurs différents. **Au moins une erreur chez eux** : Spawn: The Eternal donné à Capcom (c'est Sony / 989 Studios). |
| Images | Recto, verso, tranche et CD pour 9 jeux sur 10 dans la bonne région. Ce sont surtout de **vrais scans** : vrai code-barres, vrai texte légal, et le verso espagnol pour la version espagnole de Lifeforce Tenka. |

### Pièges repérés

1. **Boîtes reconstituées.** Le verso PAL de Spawn est un montage fait par un fan : son code-barres porte la mention « UNOFFICIAL GAME BOX », et son texte légal vient d'un autre jeu (Vivendi / Coktel). On ne peut pas le repérer automatiquement à coup sûr. Il faudra une relecture par échantillon (planche) et le bouton « Signaler une erreur » des membres.
2. **Jamais l'image d'une autre région.** Pour Riven japonais, ScreenScraper n'a que le CD européen. Une version ne reçoit que les images de sa région exacte ; sinon, elle garde ce qu'elle a.
3. **« eu » est ambigu.** Leur région « Europe » peut être en anglais, en espagnol… Elle va à notre version européenne de base. Une version française, allemande ou espagnole ne reçoit que les images `fr`, `de`, `sp`, etc.
4. **Tailles.** Recto 680 px (notre format en garde 480), verso 792 × 680 (sans les tranches : il colle directement au dos du boîtier 3D), tranche 37 × 680, CD 600 × 600. Les rectos américains incluent la bande noire « PlayStation ».
5. **Les URL de médias renvoyées par l'API contiennent les mots de passe.** Le client les efface avant toute écriture (testé).

## Deux choses à régler avant les images

### 1. Le stockage

Mesuré le 2026-12-02 : les jaquettes occupent déjà **947 Mo sur 1 Go** (offre gratuite de Supabase ; 44 725 fichiers, vignettes comprises).

Au format du site, une image ScreenScraper pèse en moyenne : recto 29 Ko, verso 110 Ko, CD 45 Ko, tranche 4 Ko. Pour **toutes les versions PS1**, cela fait **≈ 1,1 Go**, un peu moins une fois les anciennes jaquettes PS1 supprimées. Avec les autres consoles, compter **4 à 5 Go**. Il faut donc plus de place :

| Solution | Prix | Place | Trafic sortant | Travail |
|---|---|---|---|---|
| Supabase Pro | 25 $/mois (≈ 300 $/an) | 100 Go inclus, puis 0,021 $/Go | 250 Go/mois inclus | Aucun changement de code. Plafond de dépenses actif par défaut. |
| Cloudflare R2 | **Gratuit** jusqu'à 10 Go, puis 0,015 $/Go/mois | 10 Go gratuits | **Gratuit** et sans limite | Compte Cloudflare, un « bucket » public, des clés dans un fichier `.env`, et les adresses des images à adapter dans le site (un après-midi). |

Le trafic compte aussi : l'offre gratuite de Supabase n'inclut que 5 Go de sortie par mois, et des versos à 110 Ko le feront monter vite. **Recommandation : Cloudflare R2**. C'est gratuit pour un site gratuit et sans publicité, et le trafic n'est jamais facturé. Supabase Pro reste le plus simple si le prix vous convient.

Les livrets (PDF de 2,5 Mo en moyenne, ≈ 3 Go pour la PS1 seule) ne seraient pas stockés en masse. On pourra les ajouter plus tard, à la demande ou en n'en gardant que la couverture.

### 2. La licence

Le catalogue est publié sous **CC BY-SA 4.0** (page Mentions légales). Les données ScreenScraper sont sous **CC BY-NC-SA 4.0** (pas d'usage commercial). Les deux ne se fondent pas. Avant de mettre en ligne quoi que ce soit venant d'eux :

- page Mentions légales (FR et EN) : crédit à ScreenScraper, avec lien et licence CC BY-NC-SA 4.0 ;
- chaque donnée garde sa source (colonnes « source », comme `summary_source` aujourd'hui) ;
- les exports (CSV, sauvegardes publiques) signalent les données ScreenScraper et leur licence.

## Ordre proposé

Rythme pour tous les lots : une requête à la fois, au plus une toutes les 1,2 s, arrêt à 19 900 requêtes par jour, une console à la fois. Grâce au cache, un import interrompu reprend le lendemain sans redemander ce qui est déjà reçu.

1. **Mentions légales et fiches PS1** (texte seulement, pas de stockage). Crédit et licence sur la page Mentions légales, colonnes de source. Récupération des 4 348 fiches PS1 (≈ 4 800 requêtes, moins d'une journée). Une migration SQL qui remplace :
   - joueurs ;
   - classification, rangée par zone (PEGI/ELSPA/USK pour le PAL, ESRB pour le NTSC-U, CERO pour le NTSC-J) ;
   - dates par région ;
   - éditeurs ;
   - développeurs ;
   - résumés FR/EN.

   **Garde-fou** : quand ScreenScraper contredit une société déjà en base (cas Spawn → Capcom), la valeur va dans une liste à relire au lieu d'écraser en silence. Genres : une table de correspondance « genre ScreenScraper → genre du site », pour ne pas casser la progression par famille de genres.
2. **Le stockage** : votre choix entre R2 et Supabase Pro, puis la mise en place.
3. **Images PS1** : recto, verso, tranche et CD de **chaque version**, dans sa région exacte (≈ 24 600 requêtes, 2 jours). WebP au format du site, puis remplacement des anciennes jaquettes. Les versions sans image ScreenScraper gardent la leur. Planche de relecture par échantillon pour repérer les boîtes reconstituées. Suppression des anciens fichiers par vous, avec une commande unique, comme pour la recompression d'octobre.
4. **Boîtier 3D** : afficher le verso ScreenScraper dans le bon sens par rapport au recto (à vérifier aussi quand on retourne la boîte par le haut). Les vraies tranches sur l'étagère et sur le boîtier, à la place des tranches dessinées (fait : voir « Vraies tranches » plus bas).
5. **Les autres consoles**, une par une, avec le même essai sur 10 jeux d'abord : PS2 (système 58), Dreamcast (23), puis Saturn (22), Nintendo 64 (14), GameCube (13), PS3 (59), PSP (61). Compter 1 à 3 jours de quota par console.

## Images PS1 : comment c'est fait (lot 3, décembre 2026)

**Rangement.** Les images ScreenScraper sont dans le seau Cloudflare R2 `carte-memoire-images`, sous la clé `ps1/<n° de version>/<type>-<empreinte>.webp` (verso et CD : `.avif` ; vignette du recto : `…-240.webp`). Dans la table `image`, leur chemin commence par `r2/` : `r2/ps1/12/front-0fa10a01.webp`. Le site fabrique l'adresse d'après ce préfixe (`web/src/lib/imagePaths.ts`) : `r2/…` → `VITE_IMAGES_URL` (adresse publique du seau, pas secrète ; `https://images.carte-memoire.app` par défaut), le reste → stockage Supabase, comme avant. Même règle dans `web/scripts/prerender.mjs`. Le nom contient l'empreinte de l'image d'origine : un fichier ne change jamais de contenu, d'où le cache d'un an chez les visiteurs.

Le site ne peut que **lire** dans R2 (les clés d'envoi ne quittent jamais `scripts/`). Quand un modérateur remplace ou supprime une image R2, la fiche change mais le fichier reste dans le seau ; le ménage (fichiers qu'aucune fiche n'utilise) se fera depuis `scripts/`.

**Règle CORS du seau** (à poser dans le tableau de bord Cloudflare : R2 › `carte-memoire-images` › Settings › CORS Policy ; le jeton des scripts n'y a pas accès). Sans elle, la carte de collection (dessinée dans un `<canvas>`) et le téléchargement d'une image par un modérateur échouent :

```json
[
  {
    "AllowedOrigins": ["https://carte-memoire.app", "http://localhost:5173", "http://localhost:4173"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 86400
  }
]
```

**Import** : `scripts/import-screenscraper-images.mjs` (règles testées dans `scripts/lib/screenscraper-images.mjs`).

- Versions concernées : éditions standard, en boîte, de région sûre. Les rééditions (Platinum, The Best…) et les éditions collector gardent leur image : ScreenScraper n'a que la boîte standard.
- Fiche du jeu : par le code produit d'une de ses versions, puis par nom de fichier Redump + empreintes, puis, en dernier recours, par une recherche de nom qui ne retient qu'un jeu au nom **identique**. Une fiche suffit en général pour toutes les versions du jeu ; une version dont la région manque à cette fiche est cherchée à son tour par son propre code.
- Images : seulement celles de la **région exacte** de la version. Version européenne de base → `eu` ; version française → `fr` seulement, allemande → `de`… ; américaine → `us` ; japonaise → `jp`. CD : le disque 1.
- Contrôle : le jeu trouvé doit porter l'un de nos titres (sinon : liste à relire, rien d'importé).
- Format du site : recto 480 × 672 WebP q72 + vignette 240 px (comme les envois des membres ; les aperçus des réseaux sociaux lisent mal l'AVIF) ; tranche WebP q80 (petit texte, 4 Ko) ; verso et CD 1 000 px au plus, **AVIF q45** (`IMAGE_KINDS`). Essai du 2026-12-03 sur 40 images par type : l'AVIF q45 pèse moitié moins que le WebP q80, le petit texte des versos reste lisible ; un WebP plus compressé ne gagnait que 25 à 30 %. Un changement de format est appliqué aux images déjà importées au lancement suivant (réencodage du fichier local, nouvelle clé, ancienne retirée du seau) : à faire seulement **avant** la mise en ligne de la migration.
- Reprise : `.r2-import/ps1/etat.json` + cache de ScreenScraper. Relancer la même commande reprend là où le quota du jour s'est arrêté. Les originaux PNG sont effacés une fois convertis (plus de 10 Go pour la console).
- Fin : migration `…_screenscraper_images_ps1.sql`. Elle remplace, pour chaque version et chaque type importé, la ligne de la table `image`, avec un garde-fou (même version, même zone, même code produit). Elle écrit aussi la liste des anciens fichiers à supprimer après le db push : `node scripts/delete-replaced-images.mjs .r2-import/ps1/anciens-fichiers-supabase.txt --confirmer`.

**Bilan de l'import PS1 (2026-12-03).** 6 695 versions examinées en trois jours de quota (≈ 31 000 requêtes au total ; quota ScreenScraper : 20 000 requêtes et 2 000 « non trouvés » **par jour**, le client s'arrête à 19 900). 5 441 versions ont des images : recto 4 880, verso 4 798, tranche 4 883, CD 4 493. Sans image : jeu introuvable 875, nom différent (à relire) 10, aucune image de sa région 369 ; 77 images rejetées (exclusion, image unie). Seau R2 : 23 934 fichiers, **518 Mo** (870 Mo avant le passage des versos et CD en AVIF). Migration `20261128103500_screenscraper_images_ps1.sql` : 19 054 lignes, toutes vérifiées en lecture seule sur la base en ligne (garde-fou passé par les 5 441 versions, aucun chemin en double) ; elle remplace 3 905 rectos actuels, dont 17 envoyés par des membres (leurs fichiers restent dans le stockage). Après le db push : 7 776 anciens fichiers Supabase à supprimer (commande ci-dessus), puis couper l'adresse r2.dev du seau.

**Vraies tranches** (étagère et boîtier 3D, `web/src/components/Spine.tsx`) : quand la version a son image `spine`, elle remplace la tranche dessinée ; si elle ne se charge pas, on revient au dessin.

- Les tranches ScreenScraper ont la même largeur dans toute une région : 65 × 680 px en Europe (12,4 mm pour un boîtier de 130 mm), 37 × 680 au Japon (l'obi, 7,1 mm), 7,5 mm pour 130 aux États-Unis.
- L'épaisseur d'un boîtier en plastique = la largeur de sa tranche + ses faces avant et arrière, 1,5 mm chacune (`CASE_WALL_MM`, `CaseViewer.tsx`) ; rien ne s'ajoute pour une boîte en carton. Avec un scan, l'épaisseur suit exactement ses proportions ; sans scan, celle du format, alignée dessus : PS1 Europe 15,4 mm, États-Unis 10,2 mm, Japon 10,1 mm. Sur l'étagère, la tranche prend la largeur du scan à sa hauteur, plus les faces.
- Japon : la vraie tranche est l'obi. Elle ne s'affiche que si l'exemplaire l'a encore (`has_spine_card`) ; ses rabats sur la face et le dos deviennent blancs, comme les obis PS1.
- Page publique d'un membre : `public_collection` renvoie aussi `spine_path` et `back_path` (migration `20261128102900_public_collection_spines.sql`). Avant ce db push, la page garde les tranches dessinées.

## Questions ouvertes

- **Stockage** : **Cloudflare R2 retenu** (2026-12-02). Seau `carte-memoire-images` (Europe de l'Ouest) créé par l'utilisateur, clés dans `.env.r2` ; envoi, lecture publique (r2.dev, pour les essais) et suppression vérifiés avec `node scripts/r2-verifier.mjs`. Avant la mise en ligne : un sous-domaine à nous (`images.carte-memoire.app`), ce qui demande que le domaine soit géré par Cloudflare.
- **Images envoyées par les membres** : **remplacées aussi** (décision du 2026-12-02) quand ScreenScraper a l'image de la région exacte. Leurs fichiers restent dans le stockage Supabase (rien de perdu pour de bon).
- **Sociétés contradictoires** : relecture d'une liste (proposé), ou ScreenScraper gagne toujours malgré ses erreurs ?

---
Données et images : [ScreenScraper](https://www.screenscraper.fr/), licence CC BY-NC-SA 4.0.
