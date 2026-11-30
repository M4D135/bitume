import assert from 'node:assert/strict';

// Trois lignes dans la largeur d'une voiture et deux hauteurs de carrosserie.
// La cote de chaque extrémité vient de la chaussée réellement cuite dans PhysX.
export function verifierCouloir(B, c, branche, physique) {
  let rayons = 0;
  for (const decalage of [-.8, 0, .8]) {
    let precedent;
    const debut = Math.max(0, branche.debut), fin = Math.min(c.longueur - 2, branche.fin);
    for (let s = debut; s <= fin; s += 2) {
      const q = B.rallye.point(c,branche,s);
      const point = [q.x-Math.sin(q.cap)*decalage,q.y,q.z+Math.cos(q.cap)*decalage];
      const sol = physique.world.raycast([point[0], point[1] + 15, point[2]], [0,-1,0], 45, {mask: 1, staticOnly: true});
      assert(sol.hit, 'Sol absent au mètre ' + Math.round(s) + ' de ' + c.nom);
      point[1] = sol.y;
      if (precedent) {
        const dx = point[0] - precedent[0], dy = point[1] - precedent[1], dz = point[2] - precedent[2];
        const longueur = Math.hypot(dx, dy, dz);
        if (longueur > .01) for (const hauteur of [.35, 1.05]) {
          const h = physique.world.raycast([precedent[0], precedent[1] + hauteur, precedent[2]],
            [dx/longueur, dy/longueur, dz/longueur], longueur, {mask: 2, staticOnly: true});
          if (h.hit) assert.fail(c.nom + ' chemin ' + branche.id + ' au mètre ' + Math.round(s) + ' : ' + physique.solids.acteurs.get(h.body)?.genre);
          rayons++;
        }
      }
      precedent = point;
    }
  }
  return rayons;
}
