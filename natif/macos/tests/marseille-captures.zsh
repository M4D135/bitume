#!/bin/zsh
# Captures cadrées de Marseille, identiques avant et après une retouche du bâti.
# zsh natif/macos/tests/marseille-captures.zsh <BITUME.app> <dossier de sortie> [fixes|lumieres|pres|series|tout]
#   fixes     grille (portique bleu) et quatorze portions, au crépuscule, à sec et sous la pluie
#   lumieres  les mêmes portions de jour et de nuit, quatre d'entre elles aussi sous la pluie
#   pres      devantures, balcons, toits et repères vus de près ou de côté, rive nord du port, et la poursuite
#   series    glisses d'un millimètre par image, puis séries roulantes ; mesures en .txt
# Vue cockpit, 1920 × 1200, profil Max, crépuscule d'automne par défaut.
# Les PNG pleine taille ne sont pas conservés : JPEG de 1 920 px pour les
# vues fixes, de 1 280 px pour les images des séries roulantes.
set -eu
app=${1:?Indiquer BITUME.app}
sortie=${2:?Indiquer le dossier de sortie}
quoi=${3:-tout}
jeu="${app:A}/Contents/MacOS/BITUME"
ici=${0:A:h}
mkdir -p "$sortie"
sortie=${sortie:A}
commun=(--circuit 2 --largeur 1920 --hauteur 1200 --profil 4 --muet)
# Douzième place de grille puis quatorze portions du tracé de 6 004 m.
portions=(60 400 650 1016 1448 1900 2180 2584 3120 3656 4260 4500 5300 5700)
voulu(){ [[ $quoi == tout || $quoi == $1 ]]; }
prendre(){  # nom, options…
  local nom=$1; shift
  "$jeu" "${commun[@]}" --temps 0 "$@" --capture "$sortie/$nom.png" >/dev/null 2>&1
  sips -s format jpeg -s formatOptions 88 "$sortie/$nom.png" --out "$sortie/$nom.jpg" >/dev/null
  rm -f "$sortie/$nom.png"
}
if voulu fixes; then
  for meteo in sec pluie; do
    eau=(--sec); [[ $meteo == pluie ]] && eau=(--pluie 1)
    prendre grille-$meteo "${eau[@]}"
    for s in $portions; do prendre $(printf 's%04d-%s' $s $meteo) "${eau[@]}" --abscisse $s; done
  done
fi
if voulu lumieres; then
  for heure in jour:2 nuit:3; do
    moment=(--moment ${heure#*:}); heure=${heure%:*}
    prendre grille-$heure --sec $moment
    prendre grille-$heure-pluie --pluie 1 $moment
    for s in $portions; do prendre $(printf 's%04d-%s' $s $heure) --sec $moment --abscisse $s; done
    for s in 400 1448 2584; do prendre $(printf 's%04d-%s-pluie' $s $heure) --pluie 1 $moment --abscisse $s; done
  done
fi
if voulu pres; then
  # abscisse, décalage (m, > 0 à droite), lacet (degrés, < 0 à gauche), moment
  while read -r nom s d a m; do
    prendre $nom --sec --abscisse $s --decalage $d --lacet $a --moment $m
  done <<'FIN'
rive-neuve-devantures 140 -14 -70 2
rive-neuve-devantures-crepuscule 140 -14 -70 1
rive-neuve-devantures-nuit 140 -14 -70 3
rive-neuve-balcons 420 -5 -60 2
rive-neuve-balcons-crepuscule 420 -5 -60 1
rive-neuve-facade-de-pres 330 0 -50 2
repere-notre-dame-depuis-le-port 500 260 -100 2
catalans-balcons-filants 1400 0 -48 1
catalans-de-pres 1448 -4 -55 2
malmousque-maisons 2230 0 -40 2
prophete-colline 3120 0 -35 2
prado-vers-la-ville 5500 0 -172 2
port-tour-du-roi-rene 60 0 35 2
port-quai-du-port 500 0 85 2
port-forts-et-major-crepuscule 600 0 72 1
port-forts-et-major-nuit 600 0 72 3
port-fanal-et-mucem 900 0 75 2
fort-saint-nicolas 690 0 -20 2
fort-saint-nicolas-nuit 725 0 -25 3
fort-saint-nicolas-boulevard 780 0 -35 2
FIN
  prendre poursuite-0400 --sec --abscisse 400 --vue 1 --moment 2
  prendre poursuite-2584 --sec --abscisse 2584 --vue 1
fi
if voulu series; then
  : > "$sortie/scintillement.txt"
  # Série de $n images à 1/60 s, en BMP : nom, abscisse, décalage, vitesse
  # (km/h), météo, multiple de la définition, moment (1), lacet (0).
  serie(){
    local eau=($5); [[ $5 == --pluie ]] && eau=(--pluie 1)
    eau+=(--moment ${7:-1} --lacet ${8:-0})
    "$jeu" --circuit 2 --largeur $((1920*$6)) --hauteur $((1200*$6)) --profil 4 --muet "${eau[@]}" --temps 0 \
      --abscisse $2 --decalage $3 --vitesse $4 --serie $n --capture "$sortie/$1.png" >/dev/null 2>&1
    for f in "$sortie/$1"-??.png; do sips -s format bmp "$f" --out "${f:r}.bmp" >/dev/null; rm -f "$f"; done
  }
  # Les façades commencent à droite du classement, qui ne bouge pas. De côté,
  # elles remplissent l'image jusqu'au chrono.
  face=(facades:530,120,830,510 horizon:830,300,1920,560) flanc=(facades:530,20,1580,520)
  # Une glisse avance d'un millimètre par image (0,216 km/h) : l'image d'une
  # scène saine ne change pas, deux faces à la même profondeur ou un motif
  # mal filtré se départagent autrement à chaque image.
  for champs in "glisse-grille 10 2.4 1 0" "glisse-0080 80 0 1 0" "glisse-0650 650 0 1 0" "glisse-2584 2584 0 1 0" "glisse-4500 4500 0 1 0" \
                "glisse-jour-0400 400 0 2 0" "glisse-jour-1448 1448 0 2 0" "glisse-jour-3120 3120 0 2 -35" \
                "glisse-gauche-0420 420 0 2 -60" "glisse-gauche-1900 1900 0 2 -60" "glisse-gauche-4500 4500 0 2 -60" "glisse-droite-2600 2600 0 2 60" \
                "glisse-port-0060 60 0 2 35" "glisse-port-0600 600 0 2 72" "glisse-fort-0700 700 0 2 0"; do
    champs=(${=champs}); n=14; zones=($face); [[ ${champs[5]} == 0 ]] || zones=($flanc)
    serie ${champs[1,3]} 0.216 --sec 1 ${champs[4,5]}
    node "$ici/scintillement.cjs" "$sortie/${champs[1]}" $n $zones >> "$sortie/scintillement.txt"
    rm -f "$sortie/${champs[1]}"-??.bmp
  done
  # En roulant, tout bouge : le scintillement se lit contre la même série
  # rendue en définition double (voir scintillement.cjs).
  for champs in "roule-0300-sec 300 0 180 --sec 1 0" "roule-1448-sec 1448 0 160 --sec 1 0" \
                "roule-2500-pluie 2500 0 160 --pluie 1 0" "roule-5300-sec 5300 0 200 --sec 1 0" \
                "roule-0300-jour 300 0 180 --sec 2 0" "roule-4500-jour 4500 0 180 --sec 2 0" "roule-gauche-0420 420 0 160 --sec 2 -60" \
                "roule-port-0400 400 0 160 --sec 2 60" "roule-fort-0680 680 0 160 --sec 2 0"; do
    champs=(${=champs}); n=7; nom=${champs[1]}; zones=($face); [[ ${champs[7]} == 0 ]] || zones=($flanc)
    serie ${champs[1,5]} 1 ${champs[6,7]}
    serie ${nom}x2 ${champs[2,5]} 2 ${champs[6,7]}
    node "$ici/scintillement.cjs" "$sortie/$nom" $n $zones --reference "$sortie/${nom}x2" >> "$sortie/scintillement.txt"
    rm -f "$sortie/${nom}"-??.bmp "$sortie/${nom}x2"-??.bmp
    # Quatorze images de deux séries, pour les rejouer dans une page.
    [[ $nom == roule-0300-sec || $nom == roule-2500-pluie ]] || continue
    n=14; serie ${champs[1,5]} 1 ${champs[6,7]}
    for f in "$sortie/$nom"-??.bmp; do
      sips -s format jpeg -s formatOptions 82 --resampleWidth 1280 "$f" --out "${f:r}.jpg" >/dev/null; rm -f "$f"
    done
  done
  cat "$sortie/scintillement.txt"
fi
