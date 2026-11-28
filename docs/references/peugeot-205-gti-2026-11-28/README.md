# Références utilisateur — Peugeot 205 GTI

Ce dossier conserve les références visuelles fournies pour poursuivre la modélisation de la **205 GTI 1.9, cible 1989 / phase 1.5, conduite à gauche, sellerie Ramier**. Il doit accompagner le prompt de reprise : les photos permettent de vérifier les formes, les raccords et les différences de présentation, sans dépendre de fichiers temporaires d’une ancienne conversation.

**12 fichiers reçus, 10 images uniques.** Les copies sont strictement identiques aux fichiers fournis : aucun recadrage, aucune retouche, aucun réencodage ; inscriptions et filigranes conservés. Les noms ont été rendus descriptifs. [`manifest.json`](manifest.json) conserve les noms d’origine, les SHA-256, les dimensions, les rôles et les réserves pour chaque image.

Ces images servent à **observer et comparer**. Elles ne doivent pas être incorporées comme textures, matériaux, images de référence embarquées ou ressources chargées par le jeu. Le modèle et ses matériaux restent construits séparément. L’origine complète et le millésime de chaque exemplaire ne sont pas certifiés par les fichiers seuls ; distinguer observation visuelle et mesure constructeur.

## Référence principale de l’habitacle

[`01-interieur-gti-ramier-reference-principale.png`](01-interieur-gti-ramier-reference-principale.png), reçue comme `image(10).png` puis reconnue identique à `image(9).png`, fait foi pour la cohérence de l’habitacle : volant GTI à trois branches, six instruments, trois molettes de chauffage, sellerie Ramier, moquette rouge et présentation de la planche.

La joue gauche est particulièrement importante. L’aérateur est logé dans une vraie partie du tableau de bord, avec une surface pleine sous la grille, de la matière autour et un retour arrondi vers le joint de porte. Il ne doit pas paraître posé sur la contre-porte ou engagé dans la casquette du combiné. La vue frontale 02 et la vue oblique 03 servent de contrôles complémentaires.

## Catalogue et ordre d’emploi

| Fichier | Rôle | Éléments utiles | Réserves |
|---|---|---|---|
| [01-interieur-gti-ramier-reference-principale.png](01-interieur-gti-ramier-reference-principale.png) | `principale_interieur` | Joue gauche portant l’aérateur, retour arrondi contre le joint de porte, casquette, consoles, sellerie et matières. | Le millésime n’est pas prouvé par le fichier seul ; la perspective et l’exposition interdisent d’en extraire directement des cotes ou des valeurs colorimétriques. Le toit ouvrant visible ne vaut pas instruction de modifier le toit du modèle. |
| [02-interieur-gti-vue-frontale.png](02-interieur-gti-vue-frontale.png) | `secondaire_interieur` | Contrôle frontal du rapport entre aérateur gauche, joue, combiné et volant. | Petite définition, cadrage partiel et légende déjà présents ; ne pas inventer les éléments hors champ. |
| [03-interieur-gti-planche-vue-oblique.png](03-interieur-gti-planche-vue-oblique.png) | `secondaire_interieur` | Confirmer la joue gauche, la casquette, le bandeau inférieur et les raccords de console. | Perspective marquée, définition limitée ; teinte des plastiques, volant et équipements de cet exemplaire ne sont pas des mesures de référence. |
| [04-interieur-gti-autre-sellerie-benzin.png](04-interieur-gti-autre-sellerie-benzin.png) | `secondaire_volumes_seulement` | Largeur de la joue gauche, panneau plein sous l’aérateur, séparation avec la porte, creux passager. | Ne pas recopier sellerie quadrillée, moquette sombre, pédale rapportée, autoradio remplacé, usure ni accessoires ; millésime précis non établi. |
| [05-interieur-205-non-gti-reference-secondaire.png](05-interieur-205-non-gti-reference-secondaire.png) | `secondaire_volumes_seulement` | Organisation générale de planche, raccord porte/joue et continuité des volumes. | Exclure volant, combiné, commandes, sellerie et équipements de cette voiture pour la restitution GTI. Ne pas composer un habitacle hybride. |
| [06-interieur-gti-ancienne-planche-exclue.png](06-interieur-gti-ancienne-planche-exclue.png) | `exclue_equipements_cible` | Documenter explicitement le contre-exemple à ne pas mélanger au modèle cible. | Exclure le dessin du volant, les glissières, la console et les équipements modifiés (pédales, radio) ; ne pas s’en servir pour corriger la planche cible. |
| [07-exterieur-trois-quarts-avant-vignette.png](07-exterieur-trois-quarts-avant-vignette.png) | `secondaire_exterieur` | Impression générale du nez, pente du capot, bouclier, pare-brise et attitude. | 267 × 189 pixels seulement, fond de présentation et perspective ; aucune mesure ni détail fin ne doit être déduit de cette vignette. |
| [08-exterieur-profil-illustration-reference-secondaire.png](08-exterieur-profil-illustration-reference-secondaire.png) | `secondaire_silhouette` | Ordre et continuité des volumes : capot, pare-brise, toit, hayon, vitrages, passages de roue et moulures. | Ce n’est ni une photographie étalonnée, ni un plan coté. Ne pas copier les jantes, les proportions stylisées ou en déduire le millésime. |
| [09-exterieur-trois-quarts-arriere-bnys.png](09-exterieur-trois-quarts-arriere-bnys.png) | `principale_exterieur_arriere` | Galbe du hayon, raccord aile/pavillon, montants arrière, jantes creusées, hauteur des moulures et bouclier. | Conserver les effets de perspective à l’esprit. Le toit ouvrant, les pneus et la finition de cet exemplaire ne valent pas instructions d’équipement. |
| [10-exterieur-trois-quarts-arriere-benzin.png](10-exterieur-trois-quarts-arriere-benzin.png) | `secondaire_exterieur` | Lecture de l’épaisseur du pavillon, du hayon, du becquet, du montant C et du retour des boucliers. | Ne pas recopier le dessin de feux, les vitrages teintés, l’échappement, les marquages ni l’état d’usure pour la cible 1989 ; corroborer les volumes avec la référence principale. |

## Ne pas mélanger les présentations

- **01 est la référence intérieure principale.** 02 et 03 corroborent sa famille de planche. Le fichier 04 montre une autre sellerie, des accessoires remplacés et de l’usure : ses volumes peuvent aider, ses équipements ne remplacent pas ceux de 01.
- **05 est une 205 non-GTI** : les grands raccords de planche et de porte peuvent être observés, mais ni son volant, ni son combiné, ni ses garnitures ne doivent être repris.
- **06 montre une ancienne présentation à chauffage par glissières** : elle est exclue pour les équipements de la cible à trois molettes.
- **08 est une illustration**, pas une photographie ou un plan coté. Son dessin de jantes est différent de celui de la 1.9 retenue. Ne pas calculer les cotes du modèle à partir de ses pixels.
- **09 est la principale vue extérieure arrière de ce lot** pour les volumes et les raccords. **10 montre un autre dessin de feux** : conserver la cohérence du millésime cible et utiliser cette dernière pour les volumes seulement.
- L’éclairage, les reflets et l’exposition diffèrent d’une image à l’autre. Les couleurs des photos ne sont pas des valeurs PBR étalonnées. Ne pas changer une cote de construction uniquement pour compenser une perspective.

## Doublons conservés comme noms source

| Copie conservée | Fichiers reçus strictement identiques |
|---|---|
| `01-interieur-gti-ramier-reference-principale.png` | `image(10).png`, `image(9).png` |
| `07-exterieur-trois-quarts-avant-vignette.png` | `image(20261128-221152).png`, `image(20261128-221206).png` |

## Contrôle des copies

Toutes les copies ont été ouvertes comme PNG et leur SHA-256 a été comparé aux fichiers reçus. Le manifeste fournit des empreintes sur les fichiers complets, pas sur des vignettes ou des pixels réencodés. Les fichiers d’origine restent intacts ; aucune déduplication ne supprime les fichiers du dossier de réception.

Pour vérifier ultérieurement ce dossier, depuis la racine du dépôt :

```bash
python3 - <<'PY_CHECK'
from pathlib import Path
from hashlib import sha256
import json
root = Path('docs/references/peugeot-205-gti-2026-11-28')
manifest = json.loads((root / 'manifest.json').read_text())
for entry in manifest['entries']:
    data = (root / entry['file']).read_bytes()
    assert len(data) == entry['size_bytes'], entry['file']
    assert sha256(data).hexdigest() == entry['sha256'], entry['file']
print(f"{len(manifest['entries'])} références intactes")
PY_CHECK
```
