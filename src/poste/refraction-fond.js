(function (B) {
  'use strict';
  B.poste = B.poste || {};

  const borne = (x, min, max) => Math.min(max, Math.max(min, x));
  const fini = (x, secours = 0) => Number.isFinite(x) ? x : secours;
  const dimension = (x, secours) => Math.max(1, Math.floor(fini(x, secours)));

  B.poste['refraction-fond'] = {
    // Dimensions du fond échantillonné, en pixels physiques (pas CSS).
    // Un état par panneau/contexte ; à recréer si la cible change de taille.
    creer(options) {
      const o = options && typeof options === 'object' ? options : {};
      return Object.freeze({
        uv: new Float32Array(6),
        largeur: dimension(o.largeur, 1920),
        hauteur: dimension(o.hauteur, 1080),
        force: borne(fini(o.force, .018), 0, .05)
      });
    },

    // Normale en espace écran : x vers la droite, y vers le haut, z vers
    // la caméra. UV origine haut-gauche. Sortie entrelacée R, V, B.
    // Échantillonner le fond (avant composition du panneau) trois fois,
    // puis réunir les canaux. Aucun tampon temporaire ni état caché.
    calculer(etat, u, v, nx, ny, nz, force = etat.force) {
      const f = borne(fini(force), 0, .05);
      u = borne(fini(u), 0, 1);
      v = borne(fini(v), 0, 1);
      const uv = etat.uv;
      if (f === 0) {
        uv[0] = uv[2] = uv[4] = u;
        uv[1] = uv[3] = uv[5] = v;
        return uv;
      }

      // Normalisation robuste même pour une normale non unitaire, très
      // grande ou très petite. La normale nulle donne zéro déformation.
      nx = fini(nx); ny = fini(ny); nz = fini(nz);
      const m = Math.max(Math.abs(nx), Math.abs(ny), Math.abs(nz));
      if (m > 0) {
        nx /= m; ny /= m; nz /= m;
        const l = Math.hypot(nx, ny, nz);
        nx /= l; ny /= l;
      }
      const x = u + nx * f, y = v - ny * f;
      // Une dispersion horizontale stable évite les inversions de couleur
      // quand le panneau bascule. Rouge +1 px, bleu -1 px, vert au centre.
      const d = 1 / etat.largeur;
      uv[0] = borne(x + d, 0, 1);
      uv[2] = borne(x, 0, 1);
      uv[4] = borne(x - d, 0, 1);
      uv[1] = uv[3] = uv[5] = borne(y, 0, 1);
      return uv;
    }
  };
})(globalThis.BITUME = globalThis.BITUME || {});
