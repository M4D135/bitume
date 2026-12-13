// Observation de qualification seulement. Aucune API ni aucun shader du jeu livré n'est ajouté.
// La fonction s'injecte telle quelle après la référence et avant la chauffe de la capture.
export function installerSondeVitrages3D(J, B) {
  const contrat = 'bitume-vitrages-3d-v1', S = J.session, R = J.rendu;
  if (!S?.modeles?.length || !R?.gpu?.device || typeof R.draw !== 'function' || typeof B.sauteVentWebGPU?.avancer !== 'function')
    throw new Error('Sonde vitrages 3D : hôte WebGPU ou état physique absent');
  const misesAJour = new WeakMap(), vues = {}, images = {}, sources = {}, originaux = [];
  const copier = x => x == null ? null : JSON.parse(JSON.stringify(x));
  const camera = c => c ? { pos: Array.from(c.pos || []), yaw: c.yaw, pitch: c.pitch, roll: c.roll || 0, fov: c.fov } : null;
  const etat = e => e ? Object.fromEntries(['id', 'vitesse', 'mouillage', 'neige', 'phase', 'ombre', 'abri'].map(k => [k, e[k]])) : null;
  const remplacer = (objet, cle, fn) => {
    const propre = Object.getOwnPropertyDescriptor(objet, cle);
    Object.defineProperty(objet, cle, { configurable: true, writable: true, value: fn });
    return () => propre ? Object.defineProperty(objet, cle, propre) : delete objet[cle];
  };
  const avancer = B.sauteVentWebGPU.avancer;
  originaux.push(remplacer(B.sauteVentWebGPU, 'avancer', function (verre, dt, vitesse, pluie, abri) {
    const retour = Reflect.apply(avancer, this, arguments);
    if (verre) {
      const ancien = misesAJour.get(verre);
      misesAJour.set(verre, { appels: (ancien?.appels || 0) + 1, pasPositifs: (ancien?.pasPositifs || 0) + Number(dt > 0),
        temps: (ancien?.temps || 0) + (dt > 0 ? dt : 0), dt, vitesse, pluie, abri, apres: etat(verre) });
    }
    return retour;
  }));

  const draw = R.draw;
  originaux.push(remplacer(R, 'draw', function (cam, liste, fx) {
    const candidats = [['j1', S], ['j2', S.vueJ2]].filter(([, V]) => V && V.sortie === liste);
    if (candidats.length !== 1) return Reflect.apply(draw, this, arguments);
    const [joueur, V] = candidats[0], verre = S.modeles[V.suivie || 0]?.surfaceVerre;
    const voiture = S.course.voitures.find(v => v.id === V.suivie);
    const image = { numero: images[joueur] = (images[joueur] || 0) + 1, joueur, suivie: V.suivie,
      camera: camera(cam), profil: copier(J.profil), source: etat(verre), vitesseVoiture: voiture?.etat?.v,
      sourceCourante: !!verre && J.vitres?.[joueur] === verre, avancement: copier(misesAJour.get(verre)),
      peripheriquePrincipal: this === R && !!R.gpu.device, collectes: [], passes: [], erreurs: [] };
    vues[joueur] = image;
    sources[joueur] = verre;
    const surface = fx?.surfaceGPU;
    if (!surface || typeof surface.collecter !== 'function' || typeof surface.dessiner !== 'function')
      return Reflect.apply(draw, this, arguments);
    const collecter = surface.collecter, dessiner = surface.dessiner;
    const restorations = [];
    try {
      restorations.push(remplacer(surface, 'collecter', function (mesh) {
        const accepte = Reflect.apply(collecter, this, arguments);
        if (accepte) {
          const index = S.modeles.findIndex(m => m.surfaceVerre === mesh?.surfaceVerre);
          image.collectes.push({ indexModele: index, bonJoueur: mesh?.surfaceVerre === verre, overlay: !!mesh?.overlay,
            forme: mesh?.shape, formeAttendue: B.voiture?.FORMES?.bulle?.nom || null, etat: etat(mesh?.surfaceVerre) });
        }
        return accepte;
      }));
      restorations.push(remplacer(surface, 'dessiner', function (pass, vue, overlay) {
        const preuve = { overlay: !!overlay, sceneCouleur: !!vue.sceneCouleur, dimensions: [vue.largeur, vue.hauteur],
          pipeline: null, groupeVue: false, groupeScene: false, dessins: [], transferts: [], resultat: null, erreur: null };
        image.passes.push(preuve);
        const queue = R.gpu.device.queue, writeBuffer = queue.writeBuffer, transferts = new Map(), vertex = new Map();
        let restaurerQueue;
        try {
          restaurerQueue = remplacer(queue, 'writeBuffer', function (buffer, destination, donnees, debut = 0, taille) {
            const retour = Reflect.apply(writeBuffer, this, arguments);
            const typage = ArrayBuffer.isView(donnees), unite = typage ? donnees.BYTES_PER_ELEMENT || 1 : 1;
            const octets = (taille === undefined ? donnees.byteLength / unite - debut : taille) * unite;
            if (destination === 0 && octets > 0 && octets <= 65536 && octets % 4 === 0) {
              const copie = new Uint8Array(donnees.buffer || donnees, (typage ? donnees.byteOffset : 0) + debut * unite, octets).slice();
              transferts.set(buffer, Array.from(new Float32Array(copie.buffer)));
              preuve.transferts.push({ octets, label: buffer.label || '' });
            }
            return retour;
          });
          // Chaque méthode appelle le véritable GPU avec son véritable receveur. Le proxy n'émet aucune commande.
          const observe = new Proxy(pass, { get(cible, cle) {
            const valeur = Reflect.get(cible, cle, cible);
            if (typeof valeur !== 'function') return valeur;
            return function (...args) {
              const retour = Reflect.apply(valeur, cible, args);
              if (cle === 'setPipeline') preuve.pipeline = args[0]?.label || '';
              if (cle === 'setBindGroup' && args[0] === 0) preuve.groupeVue = !!args[1];
              if (cle === 'setBindGroup' && args[0] === 1) preuve.groupeScene = !!args[1];
              if (cle === 'setVertexBuffer') vertex.set(args[0], { buffer: args[1], offset: args[2] || 0 });
              if (cle === 'draw') {
                const instance = vertex.get(1), geometrie = vertex.get(0), donnees = transferts.get(instance?.buffer);
                const n = args[1] === undefined ? 1 : args[1], debut = args[3] || 0;
                const lignes = donnees && instance?.offset === 0 ? Array.from({ length: Math.min(n, 256) }, (_, k) =>
                  donnees.slice((debut + k) * 24, (debut + k + 1) * 24)) : [];
                preuve.dessins.push({ sommets: args[0], instances: n, premierSommet: args[2] || 0, premiereInstance: debut,
                  geometrieOctets: geometrie?.buffer?.size || 0, donnees: lignes,
                  uniformes: [...transferts].some(([b, t]) => b !== instance?.buffer && b !== geometrie?.buffer && t.length === 48) });
              }
              return retour;
            };
          } });
          const args = Array.from(arguments); args[0] = observe;
          const retour = Reflect.apply(dessiner, this, args);
          preuve.resultat = copier(retour);
          return retour;
        } catch (e) {
          preuve.erreur = e.message || String(e); throw e;
        } finally { restaurerQueue?.(); }
      }));
      return Reflect.apply(draw, this, arguments);
    } catch (e) {
      image.erreurs.push(e.message || String(e)); throw e;
    } finally { for (const restaurer of restorations.reverse()) restaurer(); }
  }));
  return {
    contrat,
    observer() {
      const copie = copier(vues);
      for (const [joueur, v] of Object.entries(copie)) {
        const V = joueur === 'j1' ? S : S.vueJ2, courant = S.modeles[V?.suivie]?.surfaceVerre;
        v.sourceCourante = v.sourceCourante && courant === sources[joueur] && J.vitres?.[joueur] === courant &&
          misesAJour.get(courant)?.appels === v.avancement?.appels && JSON.stringify(etat(courant)) === JSON.stringify(v.source);
      }
      return { contrat, methode: 'collecter/dessiner réels, appels GPU et writeBuffer observés sans commande supplémentaire',
        limite: 'Commandes et transferts observés ; ne prouve pas à elle seule les pixels de chaque goutte ni la cadence matérielle.',
        vues: copie };
    },
    liberer() { for (const restaurer of originaux.reverse()) restaurer(); }
  };
}

// Les rangs du tampon sont le contrat des instances du saute-vent (24 Float32 par vitre).
// Le résultat de dessiner n'est jamais suffisant : draw, transferts, identité et contenu sont vérifiés séparément.
export function verifierVitrages3D(o, s) {
  const fautes = [], sonde = o?.vitrages3d;
  if (sonde?.contrat !== 'bitume-vitrages-3d-v1') return ['Observation des vitrages 3D absente ou incompatible'];
  const proche = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 2e-6;
  for (const joueur of s.duo ? ['j1', 'j2'] : ['j1']) {
    const v = sonde.vues?.[joueur], e = v?.source, c = joueur === 'j1' ? o.camera : o.camera2;
    if (!v || !e || !v.sourceCourante || e.id !== v.suivie || !Number.isInteger(e.id) ||
        !proche(e.vitesse, v.vitesseVoiture)) { fautes.push('Vitrage 3D non raccordé à la voiture : ' + joueur); continue; }
    if (v.profil?.palier !== (s.qualite || 'high')) fautes.push('Qualité rendue différente du scénario');
    if (!v.camera || !c || JSON.stringify(v.camera) !== JSON.stringify(c)) fautes.push('Caméra du vitrage 3D différente de la vue : ' + joueur);
    if (!v.peripheriquePrincipal || v.erreurs?.length || !Number.isInteger(v.numero) || v.numero <= 1)
      fautes.push('Support WebGPU du vitrage 3D non préparé ou en erreur : ' + joueur);
    const a = v.avancement;
    if (!(a?.pasPositifs > 0) || !proche(a.vitesse, e.vitesse) || !proche(a.apres?.phase, e.phase) || !proche(a.apres?.mouillage, e.mouillage))
      fautes.push('Avancement réel du vitrage 3D absent : ' + joueur);
    const collecte = v.collectes?.filter(x => x.bonJoueur);
    if (collecte?.length !== 1 || collecte[0].indexModele !== v.suivie || !collecte[0].formeAttendue || collecte[0].forme !== collecte[0].formeAttendue ||
        !proche(collecte[0].etat?.mouillage, e.mouillage) || !proche(collecte[0].etat?.phase, e.phase)) {
      fautes.push('Saute-vent du bon joueur non collecté par FERRO : ' + joueur); continue;
    }
    const overlay = (joueur === 'j1' ? o.vue : o.vue2) === 'cockpit';
    if (collecte[0].overlay !== overlay) fautes.push('Passe du vitrage 3D différente de la vue : ' + joueur);
    const passes = v.passes?.filter(p => p.overlay === overlay) || [];
    let preuve = false;
    for (const p of passes) {
      if (p.erreur || !p.pipeline?.startsWith('BITUME · saute-vent ') || !p.groupeVue || !p.dimensions?.every(n => Number.isFinite(n) && n > 0)) continue;
      // Le monde n'est pas réfracté en poursuite. Le cockpit reçoit la vraie copie de la scène résolue.
      if (overlay && (!p.sceneCouleur || !p.groupeScene)) continue;
      for (const d of p.dessins || []) {
        if (!(d.sommets > 0 && d.sommets % 3 === 0 && d.instances > 0 && d.geometrieOctets >= d.sommets * 24 && d.uniformes) ||
            d.donnees?.length !== d.instances || d.premierSommet !== 0 || d.premiereInstance !== 0) continue;
        const lignes = d.donnees.filter(l => l[19] === e.id);
        if (lignes.length !== 1) continue;
        const l = lignes[0];
        if (l.length !== 24 || !l.every(Number.isFinite) || !proche(l[3], e.mouillage) ||
            !proche(l[7], Math.min(1, Math.abs(e.vitesse) / 72)) || !proche(l[11], e.phase) || !proche(l[20], e.neige || 0)) continue;
        if (!(p.resultat?.drawCalls > 0) || p.resultat.instances !== d.instances) continue;
        preuve = true;
      }
    }
    if (!preuve) fautes.push('Vitrage 3D non dessiné avec ses vrais transferts GPU : ' + joueur);
    if (o.visieresVisibles?.[joueur] !== false) fautes.push('Toile de lentille parasite devant le vitrage 3D : ' + joueur);
    if (!Number.isFinite(e.mouillage) || e.mouillage < 0 || e.mouillage > 1 || !Number.isFinite(e.neige) || e.neige < 0 || e.neige > 1)
      fautes.push('Dépôts du vitrage 3D invalides : ' + joueur);
    if (s.sec ? e.mouillage !== 0 || e.neige !== 0 : s.saison === 'hiver' ? !(e.neige > 0) : !(e.mouillage > .05))
      fautes.push('Dépôts du vitrage 3D différents des conditions : ' + joueur);
  }
  if (s.duo && sonde.vues?.j1?.source?.id === sonde.vues?.j2?.source?.id) fautes.push('Vitrages 3D des joueurs non indépendants');
  return [...new Set(fautes)];
}
