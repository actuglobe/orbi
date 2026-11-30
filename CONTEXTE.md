# CONTEXTE DU PROJET ORBI : fichier de passation

> **À lire en premier par toute nouvelle conversation Claude (ou tout humain) qui reprend le projet.**
> Ce fichier dit ce qui est **vrai et vérifié**. Ce qui n'y est pas ne doit pas être supposé : il faut le demander ou aller le vérifier dans les fichiers.
> Dernière mise à jour : 29/11/2026.

---

## 1. Le projet en une phrase

**Orbi** (nom provisoire) est une web app : un globe 3D coloré qu'on fait tourner du doigt ou à la souris. On touche un pays pour voir son actualité, et des filtres (Tout, Good news, Géopolitique, Foot, Économie) changent ce que montre la carte.

- **Cadre** : projet de groupe (3 étudiants) pour la matière **Marketing de l'innovation**, M2 Management de l'innovation. Le sujet imposé est de réaliser une **user-innovation**.
- **Problème de départ** : en dehors des news sur Instagram et Twitter, le groupe avait du mal à suivre l'actualité mondiale (géopolitique, bonnes nouvelles, foot, économie).
- **Répartition** : le groupe n'a **aucun développeur**. Claude fait tout le site. Le groupe s'occupe de la partie chiffrée (finance, marché) et de l'oral.

## 2. Liens et accès

| Quoi | Où |
|---|---|
| **Site en ligne** | https://actuglobe.github.io/orbi/ |
| **Dépôt GitHub** (public) | https://github.com/actuglobe/orbi (compte GitHub : `actuglobe`) |
| Raccourcis de démo | `?mode=geo` · `?mode=foot` · `?mode=eco` · `?mode=good` · `?pays=FR` (code ISO), cumulables : `?mode=geo&pays=CD` |

- **Coût : 0 €.** Pas de carte bancaire, pas de clé d'API, aucun appel à Claude dans le fonctionnement du site.
- **Mise à jour automatique** chaque jour vers 5h UTC (GitHub Actions). **Vérifié** : les exécutions du 26, 27, 28 et 29/11/2026 ont réussi, et la dernière collecte date du 29/11/2026 à 05:55 UTC.

## 3 bis. VERSION 2 (faite le 29/11/2026 au soir) : à lire en priorité

Elle a été construite à partir de `oral/retours-prof.md` et `oral/entretiens-synthese.md`.

| Fonction | Détail | Justification |
|---|---|---|
| Écran d'accueil et ⚙️ Préférences | 12 thèmes à cocher, 8 sports, mode zen, mots bloqués. Enregistré dans le navigateur (`localStorage`, clé `orbi.prefs.v2`), sans compte. `?accueil=1` le rouvre | La prof (2 personas, personnalisation) ; 14 sur 15 évitent parfois l'actu ; Louis (bloquer un parti) |
| Barre de filtres dynamique | Affiche seulement « Tout » et les thèmes cochés, plus « ＋ Mes thèmes » | « L'algorithme vous design ce tableau de bord » (la prof) |
| Médias reconnus | `data/sources.json` : 220 noms en 8 groupes. Seuls ces médias passent pour la presse francophone | 12 sur 15 citent « sources fiables » comme fonction la plus utile |
| Presse locale traduite | 67 éditions Google Actualités (`editions` dans sources.json). Traduction par `clients5.google.com` (non officiel, gratuit), avec MyMemory en secours | Entretiens : « un média sénégalais, pas un média français qui parle du Sénégal » |
| Regroupement | « ✔ Confirmé par X médias », avec les liens des autres médias | 14 sur 15 croisent les sources ; Adèle et Nolan (« 12 news par jour sur le même truc ») |
| Thèmes rares | Flux thématiques mondiaux placés sur le pays cité (la presse régionale française sans pays cité est placée sur la France) | Animaux demandé par la prof ; les Good news n'incluent plus le sport |
| Page « ℹ️ Nos sources » | Méthode, limites, liste des médias, chiffres du jour | La prof (fake news, « comment vous choisissez vos sources ? ») |
| Favoris | ⭐ dans le panneau du pays, avec une liste « Mes pays » | Louis |
| « ✅ Tu es à jour » | Fin de liste au lieu d'un fil infini | La prof (sortir du scroll) |
| ✨ Premium | Fenêtre Gratuit / Premium (2,99 €/mois ou 24 €/an). Cadenas sur 💡 Comprendre, 🔔 Alertes, 📰 Récap. Paiement simulé | Business model freemium. Disposition à payer : 8 sur 15 « gratuit », 7 sur 15 « 5 € maximum » |

**Chiffres de la collecte du 29/11** (affichés dans « Nos sources ») : environ 3 800 articles de médias reconnus gardés, environ 1 000 de presse locale (environ 1 200 titres traduits), **environ 12 000 articles de sites non reconnus écartés**.

**Business model recommandé** (pour les slides) : freemium. Les fonctions qui coûtent cher (IA, traduction illimitée, notifications) sont payantes, le reste est gratuit. Revenus complémentaires possibles : partenariats médias (commission sur les abonnements générés), puis B2B bibliothèques et CDI. **Pas de publicité**, ce qui est cohérent avec la promesse anti-anxiété et anti-scroll.

**Mode « foot »** : l'ancien filtre Foot est devenu le thème Sport, avec un sous-filtre par sport. `?mode=foot` reste accepté et ouvre Sport → Foot.

### Corrections du 30/11/2026 (nuit), après les tests du groupe

| Problème constaté | Correction |
|---|---|
| Article sur une coopération militaire classé en Musique (« opéra » dans « coopération ») | Tri par **mots entiers** : listes `KW` dans `update-data.mjs`, `*` = toutes les fins de mot |
| Rugby classé en Environnement (« un océan de bonheur ») | Un article de sport n'est plus classé aussi en environnement, culture, sciences, santé ou animaux. « Océan » ne compte que dans des expressions précises |
| Articles hors sujet dans un pays (élections espagnoles en Russie) | **Filtre de pertinence** : le titre doit citer le pays, ses habitants, sa capitale ou une personnalité ou institution (`scripts/aliases.json`, 177 pays). France : accepté si aucun autre pays n'est cité. Environ 1 500 articles hors sujet écartés par jour |
| Section locale avec des sujets étrangers (Harry Styles en Éthiopie) | La presse locale **cherche les articles qui parlent du pays**, dans la langue du pays. Sont retirés : médias internationaux, sites non-presse, communiqués, sites boursiers. Titre : « 📍 Vu par les médias du pays » |
| Musique et Cinéma trop vides | Fusion en **🎭 Culture** (musique, cinéma, séries, expos, musées, théâtre, livres…) + recherche culture dans la langue de chaque pays. Les préférences existantes Musique et Cinéma sont converties automatiquement |
| Un sous-marin nucléaire classé Good news | Un sujet militaire ou de conflit n'est jamais une bonne nouvelle |
| Compteur « traduits » supérieur au nombre d'articles | On ne compte que les titres traduits réellement affichés |
| Difficile de changer d'onglet sur ordinateur | Flèches ‹ ›, molette et glisser à la souris (onglets du panneau et barre de filtres) |
| Publication GitHub qui échouait ou push refusé | Workflow en 2 étapes (collecte, puis publication), `checkout ref: main`, `git pull --rebase -X theirs` avant le push |

### Corrections du 30/11/2026 (suite)

| Problème | Correction |
|---|---|
| Good news pleines de rugby | Le vocabulaire sportif (victoire, exploit, champion, médaille, sacré, record) ne compte plus comme « bonne nouvelle ». Le sport est mieux reconnu (« les Bleus », tournoi, podium, qualifiés, ouvreur…) |
| Bloquer « rugby » ne cachait pas tout | Bloquer un sport (rugby, foot, tennis, F1, basket, cyclisme, équitation, sport) cache tous les articles classés dans ce sport, même sans le mot |
| Logos de clubs au centre du pays | **Top 3 de chaque championnat placé sur la ville du club** (géolocalisation OpenStreetMap / Nominatim, mémorisée dans `data/clubs-geo.json`). Le 1er est toujours visible, les 2e et 3e quand on zoome, avec une pastille de rang |
| Gros points bleus à l'arrivée des flèches | Supprimés. **Vraie pointe de flèche** (« > ») dessinée à l'arrivée et orientée dans le sens du trajet. Tirets qui avancent sur toute la flèche, mouvement lent |
| Économie : la liste de gauche ne montrait que les rachats | La liste montre d'abord **l'actu éco de tous les pays**, puis les rachats. Idem en Géopolitique : zones, puis l'actu de tous les pays |
| Fiches pays | Enrichies (villes, régions, institutions, personnalités) et nettoyées des mots ambigus (réunion, Hollande, Valence, Porto, tigre…). Mots ambigus retirés aussi des catégories (parti, climat, culture, frappe, front, Sciences Po) |

**Repérage des pays dans les titres (version finale du 30/11)** : la comparaison se fait sans accents ni majuscules (Pékin = PEKIN). Mais un nom collé à un autre par un tiret (Saint-Genès, Nord-Kivu, Nouvelle-Guinée) ou précédé de Saint/San/Port/New… ne compte pas. Les mots marqués `!` dans `aliases.json` exigent l'accent exact (tigré ≠ tigre, gênes ≠ gènes, bâle ≠ Bale). `_exclure` sépare les pays aux noms proches (Guinée / Guinée équatoriale, Soudan / Soudan du Sud, Congo / RD Congo, Irlande / Irlande du Nord, Dakar / rallye Dakar). Tests : 39 titres pièges sur 40 justes (seul « GENES » en capitales sans accent est volontairement ignoré), et 40 articles tirés au hasard sur 40 bien rattachés à leur pays.

**Questions du jury préparées** : `oral/questions-jury-sources-et-couts.md` (sélection des sources, droits voisins, coûts à l'échelle, point mort).
**Piste encore ouverte** : une liste de médias validée **par pays** pour la presse locale, adossée à des critères externes (JTI de RSF, classement RSF, CPPAP). Pas encore faite.

## 3. Ce que fait l'appli (version 1, avant le 29/11/2026)

| Filtre | Globe | Panneau du pays |
|---|---|---|
| 🌍 Tout | Continents en couleurs vives (style « Zwift / Duolingo », thème clair) | Jusqu'à 12 actus des 3 derniers jours (médias francophones via Google Actualités), avec la source, l'heure et des étiquettes Géopo / Éco / Foot / Good |
| 🌈 Good news | « Humeur » de l'actu par pays : part des titres positifs moins part des titres négatifs, analysée par mots-clés. Plus c'est vert, plus c'est positif | Bonnes nouvelles de la semaine |
| ⚔️ Géopolitique | 14 zones de tension colorées par gravité (rouge, orange, jaune ; rose pâle = pays « concerné »), avec pictogrammes, flèches d'offensive, ligne de front en Ukraine et routes maritimes bloquées en pointillés rouges (Ormuz, Bab-el-Mandeb) | Fiche sourcée par zone, avec des titres « En direct » des 7 derniers jours |
| ⚽ Foot | Logo du leader de 29 championnats, flèches des 9 plus gros transferts du mercato d'été 2026 | Classement du championnat + transferts + actus foot |
| 💼 Économie | Flèches acheteur → cible pour 7 grands rachats de 2026 | Fiche du rachat + presse du jour + actus éco du pays |

Autres fonctions :
- carte « À la une » à gauche (liste cliquable adaptée au filtre) ;
- légende ;
- recherche de pays ;
- version mobile (filtres en bas, panneau qui monte par le bas) ;
- installation comme une appli sur téléphone (PWA) et mode hors ligne basique ;
- le globe tourne seul quand personne n'y touche.

**Logo** : créé par Claude (fichier `icons/icon.svg`, plus des PNG en 192 et 512 px). C'est un globe bleu aux continents colorés avec un anneau rouge. Original et libre d'usage.

## 4. Architecture technique

```
Chaque matin (GitHub Actions, .github/workflows/update-data.yml)
  scripts/update-data.mjs (Node, sans dépendance)
    • Google Actualités RSS (fr) × 177 pays : 3 requêtes par pays (général, positif, éco) + foot pour 29 pays
    • tri par mots-clés (expressions régulières RX / POS / NEG dans le script)
    • classements de foot : API publique non officielle ESPN (site.api.espn.com)
    • titres récents par zone de tension (champ "query") et par rachat
  → data/daily.json (résumé : counts + mood, football, zoneNews, dealNews)
  → data/news/<ISO>.json (un fichier par pays, chargé au clic)
  → commit par « orbi-bot », puis publication GitHub Pages (artefact)
Site statique : index.html + css/style.css + js/app.js
  globe.gl@2 (CDN jsdelivr, basé sur three.js), police Nunito (Google Fonts), drapeaux flagcdn.com
```

### Fichiers

| Fichier | Rôle | Qui le met à jour |
|---|---|---|
| `index.html`, `css/style.css`, `js/app.js` | Le site | Claude |
| `data/geopolitics.json` | 14 zones : type de pictogramme, gravité de 1 à 3, `countries` (colorés) / `related` (rose pâle), résumé, sources, flèches, lignes, `ring` | **À la main** (rédigé le 25/11/2026) |
| `data/transfers.json` | 9 transferts de l'été 2026 (montants vérifiés dans la presse) | À la main |
| `data/business.json` | 7 rachats 2026 (Sanofi→Insmed, CrowdStrike→Zscaler, Paramount→WBD, NextEra→Dominion, Kone→TK Elevator, PIF→EA, Kimberly-Clark→Kenvue), vérifiés dans la presse | À la main |
| `data/daily.json`, `data/news/*.json` | Actus, humeur, foot, titres en direct | **Automatique** |
| `data/countries.geojson`, `scripts/countries.json` | Frontières (Natural Earth 1:110m), 177 pays, noms français, centroïdes | Ne pas toucher (régénérables avec `scripts/build-countries.mjs`) |
| `manifest.webmanifest`, `sw.js`, `icons/` | Installation sur téléphone et mode hors ligne | Claude |
| `README.md` | Guide du groupe : utilisation, mise en ligne, modification du contenu, architecture, feuille de route, scénario de démo | Claude |

### Zones géopolitiques (au 25/11/2026)

- **Gravité 3** : Ukraine, Israël / États-Unis–Iran (guerre depuis fin février 2026), détroit d'Ormuz, mer Rouge / Bab-el-Mandeb (Houthis), Gaza (trêve fragile), Soudan, est de la RDC (M23 / FRN), Sahel.
- **Gravité 2** : Liban, Birmanie, Venezuela (intervention américaine de janvier 2026), Somalie.
- **Gravité 1** : Colombie, Taïwan.

## 5. Leçons apprises (pièges déjà rencontrés)

- **Envoyer des fichiers sur GitHub** : il n'y a **pas de git** sur le PC fixe. On passe par le site GitHub (« Add file → Upload files », glisser-déposer).
  - Le glisser-déposer **ignore les dossiers commençant par un point** (`.github`). Il faut les créer à la main avec « Add file → Create new file ».
  - Le dossier `data/news` n'a pas besoin d'être envoyé : il est régénéré chaque matin.
- **Versions des outils GitHub** : avec `upload-pages-artifact@v3` et `deploy-pages@v4`, la publication échouait (« No artifacts named github-pages »). La version qui fonctionne utilise `checkout@v5`, `configure-pages@v6`, `upload-pages-artifact@v5` et `deploy-pages@v5`, sans `setup-node` (le Node préinstallé suffit).
- **Après une modification d'un fichier sur GitHub**, la publication est automatique et prend environ 1 minute (déclencheur `push`, sans nouvelle collecte).
- **Les recherches web peuvent donner des chiffres faux.** Les montants NextEra (119 Md$ annoncés, en réalité ≈67 Md$) et Kone ont été corrigés après vérification dans Google Actualités. Toujours **recouper** avant d'écrire un chiffre.

## 6. Limites connues (à assumer à l'oral)

- Le flux Google Actualités est réservé à un usage personnel et non commercial. Ça va pour un prototype, mais une version commerciale demanderait des sources sous licence.
- L'API ESPN est non officielle.
- Le tri « bonne nouvelle » par mots-clés est approximatif et fait souvent remonter du sport. La V3 prévoit une IA.
- Les fiches géopolitiques, transferts et rachats ne se mettent pas à jour seuls : elles doivent être relues avant l'oral.
- Après environ 60 jours sans activité sur le dépôt, GitHub peut mettre en pause la tâche planifiée (prévenu par mail, un clic pour la réactiver).

## 7. Feuille de route (déjà rédigée dans le README)

| Étape | Contenu |
|---|---|
| **V1** | MVP actuel |
| **V2** | Quasi temps réel : GDELT toutes les 15 min, base de données, notifications |
| **V3** | IA éditoriale : résumés, détection des bonnes nouvelles, traduction des médias locaux, détection de nouvelles zones avec validation humaine |
| **V4** | Données sous licence : AFP / Event Registry, API-Football, ACLED |

Idées de filtres déjà proposées : 🌋 séismes en temps réel (flux USGS gratuit, bonne preuve de « temps réel »), 🗳️ élections.

## 8. Ce qui reste à faire (au 29/11/2026)

1. ✅ **Fait le 29/11 au soir** : la version 2 de l'appli (voir la section 3 bis). Les synthèses sont dans `oral/retours-prof.md` et `oral/entretiens-synthese.md`.
   - ⚠️ Le dossier `oral/` contient des **prénoms d'étudiants** et leurs réponses : **ne jamais l'envoyer sur GitHub**, car le dépôt est public. Le transférer par clé USB, OneDrive ou mail.
2. **Oral le mardi 1er décembre 2026** : **pitch de 5 minutes à 3 personnes**, avec des slides. La prof attend au minimum un **benchmark**, un **business model** et des **personas**, entre autres : voir les consignes, qui seront dans `oral/consignes-oral.md`.
3. **Lundi 30/11 au matin, sur le portable** : le groupe apprend le script, regarde les slides, et on fait les retouches avec Claude.

### Règles de travail pour éviter les erreurs
- Les gros documents (cours, consignes) sont lus **une fois** et résumés dans `oral/*.md` **avec les numéros de diapo**. On travaille ensuite à partir de ces fiches.
- Les consignes de l'oral sont recopiées **mot pour mot** et servent de liste de contrôle finale.
- Aucun chiffre ni aucune affirmation dans le pitch sans source : fichier du projet, fiche, ou article vérifié.
