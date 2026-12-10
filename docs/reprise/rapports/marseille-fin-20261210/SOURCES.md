# Sources web — lot marseille-fin, enquête « Sainte-Croix » (10 décembre 2026)

Toutes les pages ont été consultées le 10 décembre 2026 (outil de fetch puis extraction
locale). Le repère métrique du jeu est celui de `docs/references/marseille-2026/coeur.json`
(OpenStreetMap et ses contributeurs, ODbL ; projet emprise) : origine 43,2962 N / 5,3734 E,
x Est / z Sud en mètres, facteurs exacts livrés par `docs/references/marseille-2026/grille.json`
(kx = 81 148,19357771498 m/deg de longitude, kz = 111 098,5093482959 m/deg de latitude).
Ce repère a été vérifié au mètre sur quatre repères joués avant toute conversion :
NDG (jeu −175,2 ; 1361,4 ↔ OSM 43,2839455 / 5,3712420), MuCEM (−1004 ; −59 ↔ 43,2967288 /
5,3610255), fort Saint-Nicolas (−898 ; 567 ↔ 43,2910966 / 5,3623351), basilique Saint-Victor
(−634,8 ; 654,3 ↔ 43,2903106 / 5,3655786). Les distances au parcours sont mesurées contre la
polyligne jouée de la Spéciale Marseille (`src/marseille.js`, 1 499 points au pas de 4 m,
graine 313) : minimum sur tous les points du tracé.

| Candidat « Sainte-Croix » | Ce que c'est | OSM | Position | Repère jeu | Distance au parcours | Pourquoi il n'est pas le long du parcours |
|---|---|---|---|---|---|---|
| Mont Sainte-Croix | pic et viewpoint, 319 m (AllTrails/Mapcarta) ; promenade de 3 km au départ de Saint-Tronc (Decathlon Outdoor) ; quartiers Les Prud'hommes et Saint-Tronc, 10e arrondissement (13010) | nœud 4818234986 | 43,2666406 / 5,4386051 | (5291 ; 3284) | 5 207 m (au point le plus proche du tracé, s = 5992, rond-point du David) | 5,2 km à l'est de l'arrivée ; hors corridor du parcours (Vieux-Port → Corniche → Prado) |
| H.L.M. Sainte-Croix | ensemble de logements HLM, quartier Saint-Loup, 10e arrondissement | relation 18941905 | 43,2731946 / 5,4299631 | (4590 ; 2556) | 4 675 m | 4,7 km à l'est du tracé ; aucun rapport avec le parcours |
| Chemin de Sainte-Croix | voie communale, Les Prud'hommes / Saint-Loup, 10e arrondissement | way 115628909 | 43,2715300 / 5,4431843 | (5663 ; 2741) | 5 666 m | 5,7 km à l'est du tracé |
| Avenue de Sainte-Croix | avenue urbaine de Cassis (13260), ville limitrophe à l'est | way 30779088 | 43,2182080 / 5,5465600 | (14052 ; 8665) | 14 702 m | 14,7 km ; Cassis, hors commune du parcours joué |
| Rue Sainte-Croix | rue de Cabriès (13480), au nord d'Aix-en-Provence | way 175846695 | 43,4407393 / 5,3795517 | (499 ; −16058) | 16 424 m | 16,4 km au nord ; hors du corridor |
| Saint-Tronc (quartier) | quartier réel du 10e arrondissement (13010) ; node 2200072205 au boulevard Paul Claudel | relation 6598485 + nœud 2200072205 | 43,2724326 / 5,4282499 | (4451 ; 2641) | 4 019 à 4 518 m | citée par le lot V1 comme voisinage du mont Sainte-Croix : exact, mais 4,0–4,5 km à l'est du tracé, pas « le long » de lui |

Voies et monuments « Croix » les plus proches du corridor, tous distincts de « Sainte-Croix »
et aucun le long du parcours : Rue de la Croix (way 28150614, quartier Saint-Victor) à 153 m du
tracé en s ≈ 260 — une voie, présente dans les données locales (`coeur.json` rues, BDTOPO
`bdtopo-quais.geojson` « R DE LA CROIX ») mais jamais un lieu dit ; les rues ne sont pas
dessinées comme objets par ce décor ; Montée de la Croix (Vauban) à 1 179 m ; Croix Gardianne
(Le Terrail / Roucas-Blanc) à 986 m ; Croix de Pierre (Grand Saint-Giniez) à 719 m au-delà de
la fin du tracé. Aucun n'est nommé « Sainte-Croix » ; aucun n'est posé par ce lot.

## Recherches menées (10 décembre 2026)

| Source | Requête | Résultat utile |
|---|---|---|
| OpenStreetMap via Nominatim | `q=Sainte-Croix` borné au rectangle 5,20–5,55 E / 43,15–43,45 N (couvre tout le corridor élargi et toute l'agglomération) ; recherches structurées `city=Marseille` ; reverse géocodages | 5 entités nommées « Sainte-Croix » dans tout le rectangle (tableau ci-dessus) ; aucune église, aucun lieu dit, aucune fortification le long du corridor |
| OpenStreetMap via Nominatim (chapelles) | `q=chapelle` borné au rectangle du mont Sainte-Croix (43,260–43,273 / 5,430–5,448) | 0 résultat : pas de chapelle au pied ni au sommet du mont |
| DuckDuckGo | « Mont Sainte-Croix Marseille » ; « chapelle Sainte-Croix Marseille 13010 OR Saint-Loup OR mont » ; « Sainte-Croix Marseille ancien nom rue OR chemin OR lieu-dit histoire cassini » ; « Sainte-Croix Marseille cadastre OR rue disparue OR calvaire OR chemin de croix Endoume OR Malmousque OR Corniche » | AllTrails / Mapcarta / Decathlon Outdoor confirment le pic de 319 m près de Saint-Tronc ; aucune chapelle marseillaise ; aucune toponymie historique « Sainte-Croix » le long du corridor |
| Wikipédia FR (API recherche + résumé REST) | « Sainte-Croix Marseille » ; « chapelle Sainte-Croix » | aucun article sur une église ou chapelle marseillaise de ce nom ; « Chapelle de la Sainte-Croix » = Turku (Finlande) |
| POP — Plateforme ouverte du patrimoine (pop.culture.gouv.fr, recherche site:) | « Sainte-Croix Marseille » | aucune notice Mérimée marseillaise de ce nom (les hits sont d'autres villes : Turku, Martigues, Pierrefeu-du-Var, Bayonne, Saint-Malo…) |
| marseille-tourisme.fr et marseille.fr (recherche site:) | « Sainte-Croix » | aucun résultat |
| Données locales du dépôt | `docs/references/marseille-2026/coeur.json` (119 repères + 10 repères lointains + 1 177 rues + 5 274 emprises) ; `sources/emprise-marseille.js` (EMPRISE 0,6,8, commit cc004826) ; `sources/voirie-p05-20261120/bdtopo-quais.geojson` (BDTOPO) | aucun « Sainte-Croix » : seule mention « Rue de la Croix » (rues et BDTOPO) — voir plus haut |

## Corrections apportées au relevé du lot V1 (rapport marseille-reel-2026-12-09, SOURCES.md)

- « mont et chapelle Sainte-Croix (310-319 m, quartier Saint-Tronc, 13500) » : le mont est réel
  (319 m, viewpoint OSM, près de Saint-Tronc/Les Prud'hommes) ; **la chapelle n'existe pas**
  dans OSM autour du mont (rectangle ci-dessus), ni sur le web, ni dans la base Mérimée —
  affirmation retirée. Le code postal du quartier est 13010 (10e arrondissement), pas 13500.
- « à environ 6 km au nord du parcours » : mesuré, le mont est à **5,2 km à l'est** du point de
  tracé le plus proche (rond-point du David) ; la direction indiquée par V1 (nord) est fausse.
- La conclusion de V1 (« aucun lieu dit Sainte-Croix le long du tracé ») est **confirmée** par
  cette enquête élargie ; seule sa description était approximate.

## Verdict

Aucun lieu réel nommé « Sainte-Croix » (église, lieu-dit, boulevard, fortification) ne borde le
parcours de la Spéciale Marseille : les cinq entités OSM de ce nom dans l'agglomération sont à
4,6–16,4 km, les bases patrimoniales et touristiques marseillaises n'en citent aucune, les
données locales du parcours (OSM/emprise, BDTOPO) n'en portent aucune. Le point est clos par
absence documentée ; rien n'est placé dans le jeu (mandat : pas de fabrication).