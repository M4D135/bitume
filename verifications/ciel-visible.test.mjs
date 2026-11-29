// C1 : régressions de direction, de cadrage et de volume d'ombre. Aucun verdict visuel ou FPS en Node.
// Les caméras, le catalogue, la sélection du thème et la profondeur sont extraits du code exécuté par le jeu.
import assert from 'node:assert/strict';
import { chargerCiel, analyserCiel, echantillons, orientation, projeter, vues } from '../tools/qualification/ciel-geometrie.mjs';

const ctx = chargerCiel(), B = ctx.B, RAD = Math.PI / 180;
const rapport = analyserCiel(ctx);
const copieThemes = () => JSON.stringify([B.decor.THEMES, B.destinations.THEMES]);
const avant = copieThemes();
const egal = (a, b, message) => assert.ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-12), message);
let controles = 0;
const verifier = (nom, test) => { test(); controles++; console.log('ok ' + nom); };

verifier('midi est entre 18 et 25 degrés dans les neuf parcours et toutes les variantes de Route sans fin', () => {
  const themes = new Set(Object.values(B.routeSansFin.VARIANTES).flat());
  for (const k of ctx.catalogue) themes.add(k.theme);
  const directions = rapport.circuits.map(c => [c.id, c.direction]);
  for (const theme of themes) directions.push(['thème ' + theme, ctx.theme({ theme }).atmosphere.sunDirection]);
  for (const [nom, d] of directions) {
    const h = orientation(d).hauteur;
    assert.ok(d.length === 3 && d.every(Number.isFinite), nom + ' : direction finie');
    assert.ok(h >= 18 - 1e-9 && h <= 25 + 1e-9, nom + ' : hauteur ' + h);
    assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-9, nom + ' : vecteur unitaire');
  }
});

verifier('Larche et les Cimes gardent leurs directions propres sans muter le thème montagne ; c.soleil reste prioritaire', () => {
  const cimes = ctx.circuit(5), larche = ctx.circuit(6);
  const dCimes = ctx.theme(cimes).atmosphere.sunDirection.slice(), dLarche = ctx.theme(larche).atmosphere.sunDirection.slice();
  assert.ok(Math.abs(orientation(dLarche).azimut - orientation(dCimes).azimut) > 30, 'deux descentes orientées différemment');
  const fixe = [.7, .35, -.62], c = { id: 'larche', theme: 'montagne', soleil: fixe.slice() };
  for (const qualite of ['low', 'medium', 'high']) for (const organique of [false, true]) {
    const resultat = ctx.theme(c, { qualite, organique });
    egal(resultat.atmosphere.sunDirection, fixe, 'soleil fixe prioritaire même sur un identifiant Larche');
    assert.notStrictEqual(resultat.atmosphere.sunDirection, c.soleil, 'la direction de fenêtre est copiée');
    resultat.atmosphere.sunDirection[0] = -7;
    egal(c.soleil, fixe, 'une atmosphère ne peut déplacer le soleil de la fenêtre');
    egal(ctx.theme(larche, { qualite, organique }).atmosphere.sunDirection, dLarche, 'Larche conserve son soleil');
    egal(ctx.theme(cimes, { qualite, organique }).atmosphere.sunDirection, dCimes, 'Cimes conserve son soleil');
  }
  assert.equal(copieThemes(), avant, 'aucun thème partagé modifié');
});

verifier('le contrôle projette le disque entier, pas seulement son centre', () => {
  const camera = { yaw: 0, pitch: 0, roll: 0, fov: 60 }, d = a => [0, Math.sin(a * RAD), -Math.cos(a * RAD)];
  assert.ok(projeter(ctx, d(20), camera, 16 / 9).disque, 'disque intérieur');
  const coupe = projeter(ctx, d(29), camera, 16 / 9);
  assert.ok(coupe.centre && !coupe.disque, 'centre à 29°, disque de rayon supérieur à 1° coupé');
  assert.ok(!projeter(ctx, d(45), camera, 16 / 9).centre, 'astre hors champ');
  assert.ok(!projeter(ctx, [0, .3, 1], camera, 16 / 9).centre, 'astre derrière la caméra');
});

verifier('chaque parcours a au moins deux poses hors tunnel où le soleil entier entre en poursuite et cockpit réglé à 60°', () => {
  for (const c of rapport.circuits) {
    assert.ok(c.positions.length >= 2, c.id + ' : ' + c.positions.length + ' poses communes');
    for (const p of c.positions) {
      assert.equal(p.couvert, false, c.id + ' : pose hors ouvrage et marge de 30 m');
      for (const vue of ['cockpit', 'poursuite']) {
        assert.ok(p.solo[vue].disque, c.id + '/' + vue + ' à ' + p.s);
        assert.ok(p.solo[vue].margeDeg > ctx.rayons.soleil, c.id + '/' + vue + ' : marge au bord');
      }
    }
    // Témoin négatif : remettre un midi à 45° doit refaire échouer la poursuite, comme le défaut initial.
    const az = c.azimut * RAD, haut = [Math.sin(az) * Math.SQRT1_2, Math.SQRT1_2, -Math.cos(az) * Math.SQRT1_2];
    const p = echantillons(ctx, ctx.circuit(c.index)).find(p => Math.abs(p.s - c.positions[0].s) < 1e-6);
    const v = vues(ctx, p);
    assert.ok(!projeter(ctx, haut, v.cameras.poursuite, v.aspect).centre, c.id + ' : ancien soleil trop haut détecté');
  }
});

verifier('la lune retrouve les poses de midi la nuit, dans les mêmes deux caméras', () => {
  for (const c of rapport.circuits) {
    const atmosphere = ctx.theme(ctx.circuit(c.index)).atmosphere;
    const a = B.ambiance.creer(atmosphere, c.theme === 'montagne');
    for (const [mode, temps] of [['nuit', 0], ['cycle', 200]]) {
      B.ambiance.appliquer(a, mode, temps);
      assert.equal(a.nuit, 1, c.id + ' : nuit pleine');
      egal(a.atmosphere.sunDirection, c.direction, c.id + ' : direction de lune');
      for (const p of c.positions) {
        const pose = { x: p.position[0], y: p.position[1], z: p.position[2], cap: p.azimutRoute * RAD - Math.PI / 2,
          pente: p.pente, devers: p.roulis };
        const v = vues(ctx, pose);
        for (const vue of ['cockpit', 'poursuite']) assert.ok(projeter(ctx, a.atmosphere.sunDirection, v.cameras[vue], v.aspect, ctx.rayons.lune).disque,
          c.id + '/' + mode + '/' + vue + ' : lune entière géométriquement dans le cadre');
      }
    }
  }
});

verifier('le cycle de 360 secondes garde les directions finies et revient au même midi sans modifier les décors', () => {
  assert.equal(B.ambiance.DUREE_CYCLE, 360);
  for (const c of rapport.circuits) {
    const atmosphere = ctx.theme(ctx.circuit(c.index)).atmosphere, copie = JSON.stringify(atmosphere);
    const a = B.ambiance.creer(atmosphere, c.theme === 'montagne');
    let coucher = false, lever = false, pleineNuit = false;
    for (let t = 0; t <= 360; t++) {
      B.ambiance.appliquer(a, 'cycle', t);
      const normalisee = ctx.ferro.environmentInfo(a.atmosphere).sunDirection;
      assert.ok(normalisee.every(Number.isFinite), c.id + ' : cycle fini à ' + t);
      if (a.phase === 'coucher' && orientation(normalisee).hauteur < 10) coucher = true;
      if (a.phase === 'lever' && orientation(normalisee).hauteur < 10) lever = true;
      if (a.nuit === 1) pleineNuit = true;
    }
    assert.ok(coucher && lever && pleineNuit, c.id + ' : coucher, nuit, lever parcourus');
    egal(a.atmosphere.sunDirection, c.direction, c.id + ' : boucle exacte à 360 s');
    assert.equal(JSON.stringify(atmosphere), copie, c.id + ' : décor intact');
  }
});

verifier('les trois départs possibles de Route sans fin gardent le même soleil à travers les fenêtres et les biomes', () => {
  const R = B.routeSansFin, F = B.routeSansFinFenetre, graines = new Map();
  for (let graine = 0; graine < 100 && graines.size < R.VARIANTES.plage.length; graine++) {
    const theme = R.profilSegment(0, graine).theme;
    if (!graines.has(theme)) graines.set(theme, graine);
  }
  assert.equal(graines.size, R.VARIANTES.plage.length);
  for (const [theme, graine] of graines) {
    const fixe = R.soleil(graine), f = F.creer(graine), themesVus = new Set();
    for (let s = 0; s <= 18000; s += 1500) {
      const c = F.avancer(f, [s]);
      themesVus.add(c.theme);
      egal(c.soleil, fixe, theme + ' : même direction à ' + s + ' m');
      for (const organique of [false, true]) egal(ctx.theme(c, { organique }).atmosphere.sunDirection, fixe, theme + ' : décor de fenêtre cohérent');
      const a = B.ambiance.creer(ctx.theme(c).atmosphere, c.theme === 'montagne');
      B.ambiance.appliquer(a, 'nuit', 0);
      egal(a.atmosphere.sunDirection, fixe, theme + ' : même lune après changement de biome');
    }
    assert.ok(themesVus.size >= 3, theme + ' : plusieurs biomes réellement traversés');
    // Les premiers virages des trois variantes offrent aussi les deux cadrages ; aucune promesse pour toute pose.
    const c = F.creer(graine).c;
    const temoins = echantillons(ctx, c).filter(p => !p.couvert).some(p => {
      const v = vues(ctx, p);
      return ['cockpit', 'poursuite'].every(n => projeter(ctx, fixe, v.cameras[n], v.aspect).disque);
    });
    assert.ok(temoins, theme + ' : un témoin de soleil dans deux vues au départ');
  }
  assert.equal(copieThemes(), avant, 'les fenêtres ne modifient pas les thèmes');
});

verifier('les coins du sol restent dans la profondeur des ombres de 68/96 m pendant tout le cycle, lever et coucher inclus', () => {
  // Repère orthographique effectivement utilisé par FERRO sunShadowPass : œil à profondeur/2 vers le soleil,
  // near=1, far=profondeur. On reconstruit indépendamment les quatre coins du sol dans ce repère.
  // Une marge de 25 m le long de la lumière éprouve aussi les plans près/loin. Ce n'est pas un test du crénelage.
  for (const c of rapport.circuits) {
    const a = B.ambiance.creer(ctx.theme(ctx.circuit(c.index)).atmosphere, c.theme === 'montagne');
    for (let t = 0; t <= 360; t++) {
      B.ambiance.appliquer(a, 'cycle', t);
      const d = ctx.ferro.environmentInfo(a.atmosphere).sunDirection, h = Math.hypot(d[0], d[2]);
      const droite = [d[2] / h, 0, -d[0] / h], haut = [-d[0] * d[1] / h, h, -d[2] * d[1] / h];
      for (const etendue of [68, 96]) {
        const profondeur = ctx.profondeurOmbre(a.atmosphere.sunDirection, etendue);
        assert.ok(Number.isFinite(profondeur) && profondeur > 1, c.id + ' : profondeur finie');
        for (const u of [-etendue, etendue]) for (const v of [-etendue, etendue]) for (const marge of [-25, 25]) {
          const suivantLumiere = -haut[1] * v / d[1];
          const sol = d.map((x, i) => droite[i] * u + haut[i] * v + x * suivantLumiere);
          assert.ok(Math.abs(sol[1]) < 1e-9, 'coin reconstruit sur le sol');
          const z = profondeur / 2 - sol.reduce((s, x, i) => s + x * d[i], 0) + marge;
          assert.ok(z > 1 && z < profondeur,
            c.id + ' à ' + t + ' s : coin hors volume ' + etendue + ' m, z=' + z + ', profondeur=' + profondeur);
        }
      }
    }
  }
});

console.log(controles + ' contrôles du ciel passés (géométrie ; captures et performances à qualifier séparément)');
