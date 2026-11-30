# Bitume 0.2.398 — projeter les voitures sur la piste

**30 novembre 2026.** Sur deux captures de conduite réelle, la projection prend **57 % de temps CPU en moins pour la 205 à Marseille** et **50 % de moins pour la F1 au Grand Huit** qu’en 0.2.397. Les 6 048 appels rendent exactement la même abscisse et le même écart latéral.

| Peloton | Appels | .397, µs/appel | Carré seul, µs/appel | .398, µs/appel | Gain sur le carré |
|---|---:|---:|---:|---:|---:|
| 205 · Marseille | 2 928 | 0,429 | 0,256 | 0,184 | 28,2 % |
| F1 · Grand Huit | 3 120 | 0,464 | 0,287 | 0,232 | 19,2 % |

Le rejeu entier de Marseille passe de **1,255 à 0,538 ms** et celui du Grand Huit de **1,449 à 0,723 ms**. Le tableau mesure la fonction de projection sur Mac M5, avec Node 24.18.0, dans cinq processus successifs. La dispersion de quatre paires de simulations complètes de dix secondes sur le Mac partagé empêche de chiffrer un gain de cadence du jeu.

## Pourquoi sept segments suffisent parfois

La .397 examine jusqu’à 25 segments autour de la dernière position connue. Le témoin intermédiaire écarte les segments situés entièrement hors d’un carré centré sur la voiture. La .398 y ajoute un disque autour du sommet au début du segment indiqué par la dernière abscisse connue.

Soient **A** ce sommet, **P** la voiture et **H** une borne inférieure de la distance entre A et les 18 segments extérieurs. Si **2 × distance(P,A) < H**, l’inégalité triangulaire garantit que chaque segment extérieur est plus loin de P que A. Comme A appartient à l’un des sept segments centraux, chercher parmi ces sept suffit. Hors du disque, la recherche reprend les 25 segments dans leur ordre initial.

Le disque a été retenu après l’essai de quinze variantes sur la 205. Il couvre **100 %** des positions de cette capture et **80,8 %** de celles de la F1, gardée pour le contrôle indépendant. Le cache coûte huit octets par sommet, soit 11,7 Kio à Marseille et 6,0 Kio au Grand Huit. Sur treize tracés et fenêtres visités à raison d’un appel par sommet, le remplissage progressif ajoute 6,1 ms au total pour 40 433 sommets.

## Contrôles et reproduction

Les 269 238 projections de contrôle couvrent notamment les épingles, les égalités de distance, les segments de longueur nulle, les extrémités ouvertes et les chemins de rallye. Les quatre paires de simulations PhysX retrouvent également les douze états finaux et les mêmes contacts. Le test autonome d’épingle vérifie 280 positions et détecte la suppression du repli.

Dans l’archive extraite, exécuter `node tester-repli.mjs`, puis `node rejouer.mjs > mon-rejeu.json`. Les deux captures, les trois fonctions comparées et les mesures originales sont incluses.
