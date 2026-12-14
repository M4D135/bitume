(function (B) {
  'use strict';
  B.poste = B.poste || {};

  // Temps écoulé depuis l'ouverture en ms. Rayon en pixels du fond.
  const DUREE = 250;
  const RAYON_MAX = 20;
  const NOIR_MAX = .4;

  function progression(temps) {
    if (typeof temps !== 'number' || Number.isNaN(temps) || temps <= 0) return 0;
    if (temps >= DUREE) return 1;
    const t = temps / DUREE;
    return t * t * (3 - 2 * t);
  }
  function rayon(temps) { return RAYON_MAX * progression(temps); }
  function assombrissement(temps) { return NOIR_MAX * progression(temps); }

  // Noyau symétrique : poids[0] au centre, poids[i] aux deux côtés.
  // Les paires adjacentes se prêtent à l'échantillonnage linéaire GPU.
  // Deux passes orthogonales, bords clamp-to-edge, gain à la fin seulement.
  // Le dernier anneau fractionnaire s'estompe sans saut de coefficient.
  function evaluer(temps, sortie) {
    const p = progression(temps);
    const r = RAYON_MAX * p;
    // Troncature à 2 sigma : le paysage reste identifiable à 20 px.
    const sigma = r / 2;
    const limite = Math.ceil(r);
    const poids = sortie.poids;
    let somme = 1;
    poids[0] = 1;
    for (let i = 1; i <= RAYON_MAX; i++) {
      const couverture = Math.min(1, Math.max(0, r + 1 - i));
      const w = couverture > 0 && sigma > 0 ? couverture * Math.exp(-.5 * (i / sigma) ** 2) : 0;
      poids[i] = w;
      somme += 2 * w;
    }
    for (let i = 0; i <= RAYON_MAX; i++) poids[i] /= somme;
    const paires = sortie.poidsPaires, decalages = sortie.decalages;
    paires[0] = poids[0];
    decalages[0] = 0;
    let nombre = 1;
    for (let i = 1, j = 1; i <= RAYON_MAX; i += 2, j++) {
      const a = poids[i], b = poids[i + 1], w = a + b;
      paires[j] = w;
      decalages[j] = w > 0 ? i + b / w : 0;
      if (w > 0) nombre = j + 1;
    }
    sortie.progression = p;
    sortie.rayon = r;
    sortie.sigma = sigma;
    sortie.assombrissement = NOIR_MAX * p;
    sortie.gain = 1 - sortie.assombrissement;
    sortie.limite = limite;
    sortie.nombrePaires = nombre;
    return sortie;
  }

  // Sans dimensions : seulement les coefficients pour le rendu GPU.
  // Avec dimensions : tampon CPU optionnel alloué une seule fois.
  function creer(options) {
    options = options || {};
    const largeur = options.largeur === undefined ? 0 : options.largeur;
    const hauteur = options.hauteur === undefined ? 0 : options.hauteur;
    const canaux = options.canaux === undefined ? 4 : options.canaux;
    const taille = largeur * hauteur * canaux;
    if (!Number.isSafeInteger(largeur) || !Number.isSafeInteger(hauteur) ||
        largeur < 0 || hauteur < 0 || (largeur === 0) !== (hauteur === 0) ||
        (canaux !== 3 && canaux !== 4) || !Number.isSafeInteger(taille)) {
      throw new RangeError('Dimensions du fond invalides');
    }
    return evaluer(0, {
      largeur, hauteur, canaux,
      tampon: new Float32Array(taille),
      poids: new Float64Array(RAYON_MAX + 1),
      poidsPaires: new Float64Array(RAYON_MAX / 2 + 1),
      decalages: new Float64Array(RAYON_MAX / 2 + 1),
      progression: 0, rayon: 0, sigma: 0, assombrissement: 0,
      gain: 1, limite: 0, nombrePaires: 1
    });
  }

  // Référence CPU séparable, RGB(A) linéaire prémultiplié, pixels contigus.
  // Le fond seul est fourni, avant composition de la modale. Le noir n'est
  // appliqué qu'à la seconde passe ; l'alpha n'est pas assombri.
  function filtrer(source, destination, etat) {
    const l = etat.largeur, h = etat.hauteur, c = etat.canaux;
    const tmp = etat.tampon, taille = l * h * c;
    if (!taille || source.length !== taille || destination.length !== taille ||
        source.buffer === tmp.buffer || destination.buffer === tmp.buffer) {
      throw new RangeError('Tampons du fond invalides');
    }
    const gain = etat.gain, limite = etat.limite, poids = etat.poids;
    if (limite === 0) {
      // Deux vues décalées du même buffer peuvent se recouvrir.
      if (source.buffer && source.buffer === destination.buffer && source.byteOffset !== destination.byteOffset) {
        tmp.set(source);
        source = tmp;
      }
      for (let i = 0; i < taille; i++) destination[i] = source[i] * (c === 4 && i % c === 3 ? 1 : gain);
      return destination;
    }
    const ligne = l * c;
    for (let y = 0; y < h; y++) {
      const base = y * ligne;
      for (let x = 0; x < l; x++) {
        const pos = base + x * c;
        for (let k = 0; k < c; k++) {
          let v = source[pos + k] * poids[0];
          for (let i = 1; i <= limite; i++) {
            const a = base + Math.max(0, x - i) * c + k;
            const b = base + Math.min(l - 1, x + i) * c + k;
            v += (source[a] + source[b]) * poids[i];
          }
          tmp[pos + k] = v;
        }
      }
    }
    for (let y = 0; y < h; y++) {
      const base = y * ligne;
      for (let x = 0; x < l; x++) {
        const pos = base + x * c;
        for (let k = 0; k < c; k++) {
          let v = tmp[pos + k] * poids[0];
          for (let i = 1; i <= limite; i++) {
            const a = Math.max(0, y - i) * ligne + x * c + k;
            const b = Math.min(h - 1, y + i) * ligne + x * c + k;
            v += (tmp[a] + tmp[b]) * poids[i];
          }
          destination[pos + k] = v * (c === 4 && k === 3 ? 1 : gain);
        }
      }
    }
    return destination;
  }

  B.poste['overlay-flou'] = {
    duree: DUREE, rayonMax: RAYON_MAX, assombrissementMax: NOIR_MAX,
    progression, rayon, assombrissement, creer, evaluer, filtrer
  };
})(globalThis.BITUME = globalThis.BITUME || {});
