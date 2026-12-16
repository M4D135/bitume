/* Deux exports p65 complets. L'ordre des clés JSON ne compte pas, celui des pas et des événements oui. */
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

const unites = { position_m: 'm', vitesse_m_s: 'm/s', rotation_rad_s: 'rad/s', quaternion_xyzw: 'sans unité',
  s_m: 'm', d_m: 'm', v_m_s: 'm/s', braquage_rad: 'rad', regime_tr_min: 'tr/min', masse_kg: 'kg',
  charges_N: 'N', contacts: 'points', rapport: 'rapports', feu: 'fraction', integrite: 'fraction' };
const montrer = x => x === undefined ? 'absent' : Object.is(x, -0) ? '-0' : JSON.stringify(x);
const max = new Map();
let lieu = 'en-tête', premier, ecarts = 0, etats = 0, inversions = 0;

function maximum(champ, valeur, unite) {
  const groupe = champ.replace(/\[\d+\]/g, '[]');
  if (!max.has(groupe) || valeur > max.get(groupe).valeur)
    max.set(groupe, { champ, valeur, unite, lieu });
}
function ecart(champ, a, b, unite) {
  ecarts++;
  let texte = champ + ' attendu ' + montrer(a) + ', obtenu ' + montrer(b);
  if (typeof a === 'number' && typeof b === 'number') {
    if (!Number.isFinite(a) || !Number.isFinite(b)) throw Error(champ + ' hors plage numérique');
    maximum(champ, Math.abs(b - a), unite);
    texte += ', écart signé ' + (b - a) + ' ' + unite;
  }
  premier ??= lieu + ' — ' + texte;
}

function quaternion(a, b, cle) {
  if (a.length !== 4 || !a.every(Number.isFinite) || !b.every(Number.isFinite)) throw Error(cle + ' invalide');
  const na = Math.hypot(...a), nb = Math.hypot(...b);
  if (!(na > 0 && nb > 0 && Number.isFinite(na + nb))) throw Error(cle + ' invalide');
  // La même rotation admet deux représentants. Aucun arrondi des composantes.
  if (a.reduce((s, v, i) => s + v * b[i], 0) < 0) {
    b = b.map(x => -x);
    inversions++;
  }
  if (a.every((x, i) => x === b[i])) return;
  const norme = signe => Math.hypot(...a.map((x, i) => x / na + signe * b[i] / nb));
  maximum(cle + '.angle', 4 * Math.atan2(norme(-1), norme(1)), 'rad');
  a.forEach((v, i) => { if (v !== b[i]) ecart(cle + '[' + i + ']', v, b[i], 'sans unité'); });
}

function comparer(a, b, cle = '', unite = 'sans unité') {
  if (typeof a === 'number' && !Number.isFinite(a)) throw Error(cle + ' hors plage numérique');
  if (Object.is(a, b)) return;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return ecart(cle + '.length', a.length, b.length, 'éléments');
    if (/^grille\[\d+\]$/.test(cle)) {
      comparer(a[0], b[0], cle + '.id');
      comparer(a.slice(1, 4), b.slice(1, 4), cle + '.position_m', 'm');
      return quaternion(a.slice(4), b.slice(4), cle + '.quaternion_xyzw');
    }
    if (cle === 'quaternion_xyzw') return quaternion(a, b, cle);
    if (['m', 'm/s', 'rad/s'].includes(unite) && b.every(Number.isFinite)) {
      const distance = Math.hypot(...a.map((x, i) => x - b[i]));
      if (distance) maximum(cle + '.distance', distance, unite);
    }
    return a.forEach((v, i) => comparer(v, b[i], cle + '[' + i + ']', unite));
  }
  const objet = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (objet(a) && objet(b)) {
    const chemin = k => cle === 'commandes' ? cle + '[' + k + ']' : cle ? cle + '.' + k : k;
    for (const k of Object.keys(a)) comparer(a[k], Object.hasOwn(b, k) ? b[k] : undefined, chemin(k), unites[k] || unite);
    for (const k of Object.keys(b)) if (!Object.hasOwn(a, k)) ecart(chemin(k), undefined, b[k], unite);
    return;
  }
  ecart(cle, a, b, unite);
}

function lire(fichier, role) {
  const lignes = readFileSync(fichier === '-' ? 0 : fichier, 'utf8').trimEnd().split(/\r?\n/);
  let i = 0;
  return {
    suivant() {
      if (i === lignes.length) throw Error(role + ' tronqué avant la ligne ' + (i + 1));
      let p;
      try { p = JSON.parse(lignes[i++]); } catch { throw Error(role + ' JSON invalide ligne ' + i); }
      if (!p || typeof p !== 'object' || Array.isArray(p)) throw Error(role + ' objet attendu ligne ' + i);
      return p;
    },
    fin() { if (i !== lignes.length) throw Error(role + ' ligne surnuméraire ' + (i + 1)); }
  };
}
function verifier() {
  if (process.argv.length !== 4) throw Error('node comparer.mjs reference.jsonl candidat.jsonl');
  const ref = lire(process.argv[2], 'référentiel'), test = lire(process.argv[3], 'candidat');
  const { moteur, ...a } = ref.suivant(), { moteur: autre, ...b } = test.suivant();
  if (a.format !== 'bitume-p65-1' || a.hz !== 120 || a.series?.length !== 3 ||
      !a.series.every(x => x.secondes === 18) || !moteur || !autre) throw Error('format p65 incomplet');
  if (!isDeepStrictEqual(a, b)) throw Error('configurations de simulation différentes');
  if (!isDeepStrictEqual(moteur, autre)) console.log('Moteurs', montrer(moteur), '→', montrer(autre));
  for (const [serie, config] of a.series.entries()) {
    for (let pas = 0; pas <= config.secondes * a.hz; pas++) {
      lieu = config.nom + ' pas ' + pas + ' (' + pas + '/120 s)';
      const x = ref.suivant(), y = test.suivant();
      for (const [nom, p] of [['référentiel', x], ['candidat', y]]) {
        if (p.serie !== serie || p.pas !== pas) throw Error(nom + ' désynchronisé, reçu série ' + p.serie + ' pas ' + p.pas);
      }
      if ((pas ? Object.keys(x.commandes || {}).length : x.grille?.length) !== 12 || !Number.isInteger(x.contacts))
        throw Error('référentiel incomplet, utiliser --complet');
      comparer(x, y);
      etats++;
    }
  }
  ref.fin(); test.fin();
  process.exitCode = ecarts ? 1 : 0;
}

try { verifier(); }
catch (erreur) {
  console.error('Arrêt', lieu, '—', erreur.message);
  process.exitCode = 2;
}
console.log(process.exitCode === 2 ? 'Comparaison interrompue' : 'Comparaison terminée', etats, 'états comparés,',
  ecarts, 'écarts,', inversions, 'quaternions de signe opposé');
if (premier) console.log('Premier écart', premier);
for (const m of max.values()) console.log('Maximum absolu', m.champ, m.valeur, m.unite, '—', m.lieu);
