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
4. **Boîtier 3D** : afficher le verso ScreenScraper dans le bon sens par rapport au recto (à vérifier aussi quand on retourne la boîte par le haut). En option, les vraies tranches sur l'étagère et sur le boîtier, à la place des tranches dessinées.
5. **Les autres consoles**, une par une, avec le même essai sur 10 jeux d'abord : PS2 (système 58), Dreamcast (23), puis Saturn (22), Nintendo 64 (14), GameCube (13), PS3 (59), PSP (61). Compter 1 à 3 jours de quota par console.

## Questions ouvertes

- **Stockage** : **Cloudflare R2 retenu** (2026-12-02). Seau `carte-memoire-images` (Europe de l'Ouest) créé par l'utilisateur, clés dans `.env.r2` ; envoi, lecture publique (r2.dev, pour les essais) et suppression vérifiés avec `node scripts/r2-verifier.mjs`. Avant la mise en ligne : un sous-domaine à nous (`images.carte-memoire.app`), ce qui demande que le domaine soit géré par Cloudflare.
- **Images envoyées par les membres** (photos de leurs propres boîtes, versos proposés) : les remplacer aussi, ou les garder quand elles existent ?
- **Sociétés contradictoires** : relecture d'une liste (proposé), ou ScreenScraper gagne toujours malgré ses erreurs ?

---
Données et images : [ScreenScraper](https://www.screenscraper.fr/), licence CC BY-NC-SA 4.0.
