#!/usr/bin/env bash
# Met https://bitume.estrasse.fr à jour avec la page construite du commit courant. Commande manuelle, sans timer :
#     BITUME_PUBLICATIONS=/chemin/des/fichiers ./deposer.sh   pour de nouvelles publications natives
#     ./deposer.sh                                            si elles sont déjà en cache
# Sur amiga, compte ddd, sans root, même schéma que pdr.estrasse.fr :
#     ~/apps/bitume/releases/<commit>/             accueil, bitume.html et versions/ du commit
#     ~/apps/bitume/publications/sha256/<sha256>   ZIP et WebP immuables, hors Git et hors releases
#     ~/apps/bitume/current                        lien vers la version en ligne, basculé d'un coup
#     ~/apps/caddy-shared/vhosts.d/bitume.estrasse.fr.Caddyfile   copie de deploiement/, appliquée par caddy-shared-apply
#     ~/apps/bitume/salon/salon.mjs                 salon du jeu en ligne (serveur/salon.mjs), service utilisateur
#     ~/apps/bitume/salon/visites.mjs               compteur global ; données durables dans donnees/, hors releases
#     ~/.config/systemd/user/bitume-salon.service   bitume-salon sur 127.0.0.1:8790, servi par Caddy sous /salon ;
#                                                   reposé et relancé seulement s'il a changé (les parties en cours tombent)
# Le VPS n'a pas accès au dépôt privé. Le manifeste versionné se construit dans le dossier des publications
# avec shasum -a 256 *.zip *.webp et ne contient que des noms de base, un fichier par ligne.
# Refuse de déposer une page qui ne serait pas celle du commit : sources, page, vhost et ce script doivent être
# commités, avant et après la construction.
# Retour arrière : ssh amiga 'ln -sfn releases/<commit> ~/apps/bitume/current.new && mv -T ~/apps/bitume/current.new ~/apps/bitume/current'
# Couper le jeu en ligne : ssh amiga 'systemctl --user disable --now bitume-salon' (la page affiche alors « Le salon ne
# répond pas »).
set -euo pipefail

depot=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
hote=${BITUME_HOTE:-amiga}
racine=/home/ddd/apps/bitume
vhost_local="$depot/deploiement/bitume.estrasse.fr.Caddyfile"
vhost_distant=/home/ddd/apps/caddy-shared/vhosts.d/bitume.estrasse.fr.Caddyfile
url=https://bitume.estrasse.fr/

propre() { [ -z "$(git -C "$depot" status --porcelain -- src serveur construire.py dist SIZE.json VERSION.json deploiement deposer.sh)" ]; }
propre || { echo "src, serveur, construire.py, dist, SIZE.json, VERSION.json, deploiement ou deposer.sh ont des modifications non commitées : committer d'abord." >&2; exit 1; }
commit=$(git -C "$depot" rev-parse HEAD)

python3 "$depot/construire.py"
[ "$(git -C "$depot" rev-parse HEAD)" = "$commit" ] && propre || { echo "La page construite diffère de celle du commit : committer dist/bitume.html et SIZE.json, puis relancer." >&2; exit 1; }
git -C "$depot" ls-files --error-unmatch deploiement/index.html deploiement/publications.sha256 deploiement/versions.txt deploiement/redirection.html >/dev/null

paquet=$(mktemp -d)
temp_distante=
motif_temp="^$racine/releases/\\.tmp-$commit\\.[[:alnum:]]{8}$"
nettoyer() {
  rm -rf -- "$paquet"
  if [[ "$temp_distante" =~ $motif_temp ]]; then
    ssh -o BatchMode=yes "$hote" "rm -rf -- '$temp_distante'" || true
  fi
}
trap nettoyer EXIT

# Un manifeste strict évite qu'un nom soit interprété comme une option,
# un chemin relatif ou une seconde commande. Même règle sur Mac et Linux.
python3 - "$depot/deploiement/publications.sha256" > "$paquet/NATIFS" <<'MANIFESTE'
import pathlib, re, sys
noms = set()
for i, ligne in enumerate(pathlib.Path(sys.argv[1]).read_bytes().splitlines(), 1):
    m = re.fullmatch(rb"([0-9a-f]{64})  ([a-zA-Z0-9][a-zA-Z0-9._+-]*\.(?i:zip|webp))", ligne)
    if not m or len(m[2]) > 255 or m[2].lower() in noms:
        sys.exit(f"publications.sha256, ligne {i} invalide ou dupliquée")
    noms.add(m[2].lower())
    print(ligne.decode("ascii"))
if not noms:
    sys.exit("publications.sha256 est vide")
MANIFESTE

cp "$depot/deploiement/index.html" "$paquet/index.html"
cp "$depot/deploiement/versions.txt" "$paquet/versions.txt"
# Les anciens favoris ouvrent les téléchargements. Le jeu HTML reste réservé aux essais locaux.
cp "$depot/deploiement/redirection.html" "$paquet/bitume.html"
python3 - "$paquet/versions.txt" "$paquet/NATIFS" "${BITUME_PUBLICATIONS:-}" "$depot/tools/publication" <<'VERSIONS'
import pathlib, re, sys
sys.dont_write_bytecode = True
sys.path.insert(0, sys.argv[4])
import versions
publies = {}
for ligne in pathlib.Path(sys.argv[2]).read_text("ascii").splitlines():
    empreinte, nom = ligne.split("  ", 1)
    publies[nom] = empreinte
brut = pathlib.Path(sys.argv[1]).read_bytes()
if b"\r" in brut or b"\0" in brut:
    sys.exit("versions.txt contient des caractères interdits")
lignes = brut.decode("utf-8").splitlines()
if not lignes or lignes[0] != "BITUME versions 1":
    sys.exit("versions.txt : en-tête invalide")
dossier_pub = pathlib.Path(sys.argv[3]) if sys.argv[3] else None
plateformes = set()
for i, l in enumerate(lignes[1:], 2):
    if not l or l.startswith("#") or l.startswith("- "):
        continue
    m = re.fullmatch(r"([a-z][a-z0-9-]*) ([0-9]+\.[0-9]+\.[0-9]+) ([1-9][0-9]*) ([A-Za-z0-9][A-Za-z0-9._-]*\.zip) ([1-9][0-9]*) ([0-9a-f]{64})", l)
    if not m or m[1] in plateformes:
        sys.exit(f"versions.txt, ligne {i} invalide ou dupliquée")
    plateformes.add(m[1])
    nom, octets, empreinte = m[4], int(m[5]), m[6]
    if publies.get(nom) != empreinte:
        sys.exit(f"versions.txt : {nom} absent de publications.sha256 ou empreinte différente")
    if dossier_pub:
        local = dossier_pub / nom
        if local.is_file() and local.stat().st_size != octets:
            sys.exit(f"versions.txt : taille locale de {nom} ({local.stat().st_size}) différente de {octets}")
        # Le jeu refuse un paquet dont la version interne n'est pas celle de la liste (0.2.16-19 du
        # 19 décembre 2026 : Info.plist resté en 0.2.15). Ouvrir l'archive avant tout envoi.
        if local.is_file():
            if m[1] == "macos":
                versions.verifier_macos(local, m[2], m[3])
            elif m[1] in ("windows", "windows-autonome"):
                versions.verifier_windows(local, m[2], m[3], autonome=m[1] == "windows-autonome")
if not plateformes:
    sys.exit("versions.txt ne cite aucune archive")
VERSIONS
for page in index.html bitume.html; do
  node "$depot/deploiement/precompresser.mjs" "$paquet/$page"
done
(cd "$paquet" && shasum -a 256 {index,bitume}.html{,.br,.gz} versions.txt NATIFS > SHA256SUMS)
[ "$(git -C "$depot" rev-parse HEAD)" = "$commit" ] && propre || { echo "Le dépôt a changé pendant la préparation." >&2; exit 1; }

temp_distante=$(ssh -o BatchMode=yes "$hote" "mkdir -p '$racine/releases' && mktemp -d '$racine/releases/.tmp-$commit.XXXXXXXX'")
[[ "$temp_distante" =~ $motif_temp ]]
scp -q -o BatchMode=yes "$paquet"/{index,bitume}.html{,.br,.gz} "$paquet"/{versions.txt,NATIFS,SHA256SUMS} "$hote:$temp_distante/"

# Le cache est adressé par contenu. Un changement du seul accueil ne
# transfère donc jamais les archives, même avec BITUME_PUBLICATIONS défini.
ssh -o BatchMode=yes "$hote" bash -s -- "$racine" "$temp_distante" > "$paquet/absents" <<'INVENTAIRE'
set -euo pipefail
cache=$1/publications/sha256
cd "$2"
sha256sum -c --quiet SHA256SUMS
while read -r hash nom; do
  if [ ! -f "$cache/$hash" ]; then printf '%s  %s\n' "$hash" "$nom"; fi
done < NATIFS | awk '!vus[$1]++'
INVENTAIRE
while read -r hash nom; do
  grep -Fqx -- "$hash  $nom" "$paquet/NATIFS" || { echo "Réponse d'inventaire invalide." >&2; exit 1; }
  if [ -z "${BITUME_PUBLICATIONS:-}" ] || [ ! -f "$BITUME_PUBLICATIONS/$nom" ]; then
    echo "$nom est absent du cache. Définir BITUME_PUBLICATIONS avec son dossier." >&2
    exit 1
  fi
  source_locale=$(cd -- "$BITUME_PUBLICATIONS" && pwd -P)/$nom
  [ "$(shasum -a 256 < "$source_locale" | cut -d' ' -f1)" = "$hash" ] || {
    echo "Empreinte locale incorrecte pour $nom." >&2; exit 1;
  }
  scp -q -o BatchMode=yes "$source_locale" "$hote:$temp_distante/$hash" </dev/null
done < "$paquet/absents"

ssh -o BatchMode=yes "$hote" bash -s -- "$racine" "$commit" "$temp_distante" > "$paquet/tailles" <<'DISTANT'
set -euo pipefail
racine=$1 commit=$2 tmp=$3
cache=$racine/publications/sha256
version=$racine/releases/$commit
(cd "$tmp" && sha256sum -c --quiet SHA256SUMS)
exec 9>>"$racine/.publication.lock"
flock 9
mkdir -p "$cache"
mkdir -m 755 "$tmp/versions"
while read -r hash nom; do
  objet=$cache/$hash
  if [ ! -e "$objet" ]; then
    # Vérifier avant toute insertion. Un dépôt simultané peut avoir
    # rempli le cache entre l'inventaire et l'acquisition du verrou.
    (cd "$tmp" && printf '%s  %s\n' "$hash" "$hash" | sha256sum -c --quiet -)
    chmod 444 "$tmp/$hash"
    if ! ln "$tmp/$hash" "$objet" 2>/dev/null; then
      # Si le cache est sur un autre volume, y préparer une copie privée.
      copie=$(mktemp "$cache/.tmp-$hash.XXXXXXXX")
      trap 'rm -f -- "$copie"' EXIT
      cp "$tmp/$hash" "$copie"
      chmod 444 "$copie"
      printf '%s  %s\n' "$hash" "$copie" | sha256sum -c --quiet -
      mv -nT "$copie" "$objet"
      rm -f -- "$copie"
      trap - EXIT
    fi
  fi
  [ -f "$objet" ] && [ ! -L "$objet" ] || { echo "Objet en cache invalide pour $nom." >&2; exit 1; }
  rm -f -- "$tmp/$hash"
  ln "$objet" "$tmp/versions/$nom" 2>/dev/null || cp -p "$objet" "$tmp/versions/$nom"
done < "$tmp/NATIFS"
# Contrôler aussi les fichiers du cache réutilisés et les copies inter-volumes.
(cd "$tmp/versions" && sha256sum -c --quiet ../NATIFS)
# Contrôler sur le serveur la taille de chaque archive citée avant la bascule.
while IFS=' ' read -r plat ver build nom octets hash reste || [ -n "${plat:-}" ]; do
  case "$plat" in ''|'#'*|'-'|'BITUME') continue ;; esac
  [ -z "${reste:-}" ] && [ -f "$tmp/versions/$nom" ] || { echo "Archive citée par versions.txt absente : $nom." >&2; exit 1; }
  [ "$(stat -c %s "$tmp/versions/$nom")" = "$octets" ] || { echo "Taille serveur incorrecte pour $nom." >&2; exit 1; }
done < "$tmp/versions.txt"
if [ -d "$version" ]; then
  # Un autre dépôt du même commit ne doit pas retoucher une version en ligne.
  for fichier in {index,bitume}.html{,.br,.gz} versions.txt; do cmp "$tmp/$fichier" "$version/$fichier"; done
  (cd "$version/versions" && sha256sum -c --quiet "$tmp/NATIFS")
else
  # Ne jamais appliquer chmod -R aux liens durs du cache.
  chmod 644 "$tmp"/{index,bitume}.html{,.br,.gz} "$tmp/versions.txt"
  chmod 755 "$tmp"
fi
while read -r hash nom; do
  printf '%s %s\n' "$(stat -c %s "$tmp/versions/$nom")" "$nom"
done < "$tmp/NATIFS"
if [ -d "$version" ]; then
  rm -rf -- "$tmp"
else
  rm "$tmp/SHA256SUMS" "$tmp/NATIFS"
  mv -T "$tmp" "$version"
fi

precedente=$(readlink "$racine/current" || true)
ln -sfn "releases/$commit" "$racine/current.new"
mv -T "$racine/current.new" "$racine/current"
echo "Version en ligne $commit, précédente ${precedente:-aucune}" >&2
# Conserver au moins trois versions, dont le retour arrière immédiat.
# Les dépôts en cours et les dossiers étrangers ne sont jamais candidats.
cd "$racine/releases"
ls -1t | while read -r ancienne; do
  [[ $ancienne =~ ^[0-9a-f]{40}$ ]] || continue
  [ -d "$ancienne" ] && [ ! -L "$ancienne" ] || continue
  printf '%s\n' "$ancienne"
done | tail -n +4 | while read -r ancienne; do
  if [ "$ancienne" != "$commit" ] && [ "releases/$ancienne" != "$precedente" ]; then
    rm -rf -- "$ancienne"
    echo "Version retirée $ancienne" >&2
  fi
done
DISTANT
temp_distante=

# Salon du jeu en ligne : posé et relancé s'il a changé (fichier ou unité)
salon_local="$depot/serveur/salon.mjs"
visites_local="$depot/serveur/visites.mjs"
unite_local="$depot/deploiement/bitume-salon.service"
unite_distante=.config/systemd/user/bitume-salon.service
if ! ssh -o BatchMode=yes "$hote" "cmp -s - $racine/salon/salon.mjs" < "$salon_local" ||
   ! ssh -o BatchMode=yes "$hote" "cmp -s - $racine/salon/visites.mjs" < "$visites_local" ||
   ! ssh -o BatchMode=yes "$hote" "cmp -s - $unite_distante" < "$unite_local" ||
   ! ssh -o BatchMode=yes "$hote" "systemctl --user is-active --quiet bitume-salon"; then
  ssh -o BatchMode=yes "$hote" "install -d -m 755 $racine/salon .config/systemd/user"
  scp -q -o BatchMode=yes "$salon_local" "$hote:$racine/salon/salon.mjs.new"
  scp -q -o BatchMode=yes "$visites_local" "$hote:$racine/salon/visites.mjs.new"
  scp -q -o BatchMode=yes "$unite_local" "$hote:$unite_distante.new"
  ssh -o BatchMode=yes "$hote" "chmod 644 $racine/salon/salon.mjs.new $racine/salon/visites.mjs.new $unite_distante.new && mv $racine/salon/visites.mjs.new $racine/salon/visites.mjs && mv $racine/salon/salon.mjs.new $racine/salon/salon.mjs && mv $unite_distante.new $unite_distante && systemctl --user daemon-reload && systemctl --user enable --quiet bitume-salon && systemctl --user restart bitume-salon"
  echo "salon posé et relancé"
fi

if ! ssh -o BatchMode=yes "$hote" "cmp -s - $vhost_distant" < "$vhost_local"; then
  scp -q -o BatchMode=yes "$vhost_local" "$hote:$racine/bitume.estrasse.fr.Caddyfile"
  ssh -o BatchMode=yes "$hote" "install -m 644 $racine/bitume.estrasse.fr.Caddyfile $vhost_distant.tmp && mv $vhost_distant.tmp $vhost_distant && systemctl --user start caddy-shared-apply"
  echo "vhost posé et appliqué"
fi

for page in index.html bitume.html; do
  cible=$url
  if [ "$page" != index.html ]; then cible=$url$page; fi
  for format in identity br gzip; do
    case "$format" in identity) extension= ;; gzip) extension=.gz ;; br) extension=.br ;; esac
    attendue=$(shasum -a 256 "$paquet/$page$extension" | cut -d' ' -f1)
    for essai in $(seq 1 30); do
      servie=$(curl -fsS --max-time 30 -H "Accept-Encoding: $format" "$cible" 2>/dev/null | shasum -a 256 | cut -d' ' -f1 || true)
      [ "$servie" = "$attendue" ] && break
      sleep 2
    done
    [ "$servie" = "$attendue" ] || { echo "Réponse publique $cible ($format) différente du fichier déposé." >&2; exit 1; }
  done
  echo "EN LIGNE  $cible  commit ${commit:0:7}"
done

attendue=$(shasum -a 256 "$paquet/versions.txt" | cut -d' ' -f1)
for essai in $(seq 1 30); do
  servie=$(curl -fsS --max-time 30 -H "Accept-Encoding: identity" "${url}versions.txt" 2>/dev/null | shasum -a 256 | cut -d' ' -f1 || true)
  [ "$servie" = "$attendue" ] && break
  sleep 2
done
[ "$servie" = "$attendue" ] || { echo "Réponse publique ${url}versions.txt différente du fichier déposé." >&2; exit 1; }
echo "EN LIGNE  ${url}versions.txt  commit ${commit:0:7}"

# Le SHA-256 est déjà contrôlé sur les octets livrés. Vérifier les URL
# publiques sans télécharger à nouveau les deux jeux complets.
while read -r taille nom; do
  cible="${url}versions/$nom"
  longueur=$(curl -fsSI --retry 2 --max-time 30 -H 'Accept-Encoding: identity' "$cible" |
    awk 'tolower($1)=="content-length:"{gsub(/\r/,"",$2);print $2}')
  [ "$longueur" = "$taille" ] || { echo "Taille publique incorrecte pour $nom." >&2; exit 1; }
  echo "FICHIER   $cible  $taille octets"
done < "$paquet/tailles"

for essai in $(seq 1 30); do
  sante=$(curl -fsS -m 10 "${url}salon/sante" 2>/dev/null || true)
  case "$sante" in "salon BITUME"*) echo "SALON     ${url}salon  ${sante}"; exit 0 ;; esac
  sleep 2
done
echo "Le salon ne répond pas sur ${url}salon/sante (journal : ssh $hote journalctl --user -u bitume-salon -n 30)." >&2
exit 1
