#!/bin/bash
# Fautes volontaires, chacune sur une copie temporaire du module : le banc doit toutes les voir.
# Usage, après comparer-chronometrage.sh : controles/chronometrage-fautes.sh [DOSSIER] [MOTIF]
# Sans « lourd » devant : chaque compilation prend son tour, une exécution dure quelques secondes. MOTIF limite les noms.
set -euo pipefail
ici=$(cd "$(dirname "$0")" && pwd)
out=${1:-$SORTIES/chronometrage}
motif=${2:-}
copie=$(mktemp -d "${TMPDIR:-/tmp/}chronometrage.XXXXXX")
trap 'rm -rf "$copie"' EXIT
echo 'pub mod chronometrage;' > "$copie/lib.rs"
essayer() {
  [[ -z $motif || $1 == témoin* || $1 =~ $motif ]] || return 0
  python3 - "$ici/../route/src/chronometrage.rs" "$copie/chronometrage.rs" "$2" "$3" <<'P'
import sys
source, cible, avant, apres = sys.argv[1:]
texte = open(source).read().split('#[cfg(test)]')[0]
assert texte.count(avant) == 1, f'{texte.count(avant)} fois : {avant}'
open(cible, 'w').write(texte.replace(avant, apres))
P
  lourd rustc --edition 2024 -O -A warnings --crate-type rlib --crate-name bitume -o "$copie/libbitume.rlib" "$copie/lib.rs"
  lourd rustc --edition 2024 -O -A warnings --extern bitume="$copie/libbitume.rlib" -o "$copie/banc" "$ici/../bitume/examples/chronometrage.rs"
  etat='NON DÉTECTÉE'
  # La suite de relecture, plus courte, passe la première.
  for suite in relecture- ""; do
    if ! "$copie/banc" "$out/${suite}entrees.f64" "$copie/sortie.f64" > /dev/null 2>&1; then etat="détectée (arrêt, ${suite:-principale})"; break; fi
    if ! cmp -s "$out/${suite}node.f64" "$copie/sortie.f64"; then etat="détectée (${suite:-principale})"; break; fi
  done
  [ "$etat" != 'NON DÉTECTÉE' ] || manquees=$((manquees + 1))
  echo "$1 : $etat"
}
manquees=0
essayer 'témoin sans faute (doit rester non détecté)' 'pub const ECART_BOUCLES: f64 = 100.;' 'pub const ECART_BOUCLES: f64 = 100.0;'
[ $manquees = 1 ] || { echo 'Le témoin diffère : banc inutilisable'; exit 1; }
manquees=0
essayer 'creer : arrondi vers le bas' '.round().max(12.)' '.floor().max(12.)'
essayer 'creer : limite 2 égale à la longueur admise' 'b < longueur =>' 'b <= longueur =>'
essayer 'creer : limites confondues admises' 'b > a && b' 'b >= a && b'
essayer 'secteur : temps nul homologué' 'temps <= 0.' 'temps < 0.'
essayer 'secteur : égalité avec le meilleur personnel' 'temps < self.perso_secteurs[k]' 'temps <= self.perso_secteurs[k]'
essayer 'secteur : détenteur oublié' 'seance.detenteurs_secteurs[k] = id as i16;' ''
essayer 'borne : tour du passage sans le + 1' 'v.tours.wrapping_add(1)' 'v.tours'
essayer 'borne : secteur 2 non déduit du premier' 'cumul - self.cumuls[0]' 'cumul'
essayer 'marquer : détenteur gardé sans référence' 'm.detenteur as i16
        } else {
            -1' 'm.detenteur as i16
        } else {
            m.detenteur as i16'
essayer 'avancer : borne atteinte exactement' 'a < s && b >= s' 'a < s && b > s'
essayer 'avancer : ordre du calcul de l’heure' 't0 + dt * (s - a) / (b - a)' 't0 + dt * ((s - a) / (b - a))'
essayer 'avancer : saut d’un quart de tour' 'b - a > 0.25 * l' 'b - a >= 0.25 * l'
essayer 'avancer : heure de la ligne' '(l - a) / (l - a + b)' '(l - a) / (l - (a - b))'
essayer 'boucle : tours pair et impair confondus' 'f64::from(tour & 1)' '0.'
essayer 'boucle : saturation au lieu du modulo 2³²' 'x.rem_euclid(4_294_967_296.) as u32 as i32' 'x as i32'
essayer 'ligne : cumuls personnels oubliés' 'p.perso_cumuls = p.cumuls;' ''
essayer 'ligne : égalité avec le meilleur tour' 'temps < seance.meilleur_tour' 'temps <= seance.meilleur_tour'
essayer 'ligne : référence infinie conservée' '                f64::NAN
            },
            detenteur,' '                reference
            },
            detenteur,'
essayer 'ligne : secteurs manqués non déclassés' 'p.couleurs[k..].fill(Couleur::Invalide);' ''
essayer 'replacer : borne atteinte exactement' '&& b >= self.bornes' '&& b > self.bornes'
essayer 'heure : tour relevé non vérifié' 'if self.tours_boucles[case] == tour as i32' 'if true'
essayer 'ecart : tour de retard à la boucle près' 'avance >= self.n' 'avance > self.n'
# Fautes de la relecture.
essayer 'creer : limite 1 nulle admise' 'if a > 0. &&' 'if a >= 0. &&'
essayer 'creer : pas de cent mètres au lieu de L / n' 'pas: longueur / n,' 'pas: ECART_BOUCLES,'
essayer 'secteur : égalité avec le meilleur de la séance' 'temps < seance.meilleurs_secteurs[k]' 'temps <= seance.meilleurs_secteurs[k]'
essayer 'avancer : trois quarts de tour exactement' 'a > 0.75 * l' 'a >= 0.75 * l'
essayer 'avancer : boucle n admise' 'kb < self.n as f64' 'kb <= self.n as f64'
essayer 'avancer : pas supposé de 1/120 s à la boucle' 't0 + dt * (kb * self.pas - a) / (b - a)' 't0 + (kb * self.pas - a) / (b - a) / 120.'
essayer 'ligne : boucle de la ligne non relevée' 'self.boucle(v.id, v.passages, 0., t);' ''
essayer 'ligne : référence lue après la mise à jour' 'reference: if reference.is_finite()' 'reference: if seance.meilleur_tour.is_finite()'
# Garder le cumul du secteur sauté ne se verrait pas : à la borne attendue il vaut déjà NaN, dans l'original aussi.
essayer 'replacer : secteur sauté non déclassé' 'p.couleurs[k] = Couleur::Invalide;' ''
essayer 'heure : un seul tour gardé' '(boucle / self.n, boucle % self.n)' '(boucle / self.n & 1, boucle % self.n)'
echo "Fautes non détectées : $manquees"
[ $manquees = 0 ]
