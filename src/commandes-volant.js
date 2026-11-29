// Un poste de conduite peut être exposé comme un, deux ou trois Gamepads USB.
// La calibration enregistre le repos et la butée réellement atteints, pour chaque pilote.
(function (B) {
  'use strict';
  const noms = Object.freeze({ gauche: 'Butée gauche', droite: 'Butée droite', gaz: 'Accélérateur', frein: 'Frein',
    embrayage: 'Embrayage', derive: 'Frein à main / dérive', vue: 'Changer de vue', pause: 'Pause', haut: 'Palette +', bas: 'Palette −', r1: '1ʳᵉ', r2: '2ᵉ', r3: '3ᵉ', r4: '4ᵉ', r5: '5ᵉ', r6: '6ᵉ', ar: 'Marche arrière' });
  const rapports = ['ar', '', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6'];
  const valeurBouton = b => typeof b === 'number' ? b : b?.value || (b?.pressed ? 1 : 0);
  function appareil(liste, l) {
    if (!l) return null;
    let rang = 0;
    for (const p of liste) if (p?.connected && p.id === l.id && rang++ === l.rang) return p;
    return null;
  }
  function capture(liste) {
    const origines = new Map(), rangs = new Map();
    for (const p of liste) if (p?.connected) {
      const rang = rangs.get(p.id) || 0;
      origines.set(p.index, { id: p.id, rang, axes: Array.from(p.axes), boutons: Array.from(p.buttons, valeurBouton) });
      rangs.set(p.id, rang + 1);
    }
    return { origines, choix: null, amplitude: 0 };
  }
  function observer(c, liste, action) {
    for (const [i, ref] of c.origines) {
      const p = appareil(liste, ref);
      if (!p || p.index !== i) continue;
      for (const type of ['axe', 'bouton']) {
        const axes = type === 'axe', valeurs = axes ? p.axes : p.buttons, repos = axes ? ref.axes : ref.boutons;
        // Les pédales analogiques peuvent être dupliquées comme boutons numériques par le pilote.
        for (let k = 0; k < valeurs.length; k++) {
          const fin = axes ? valeurs[k] : valeurBouton(valeurs[k]), debut = repos[k], d = Math.abs(fin - debut);
          if (!(d > .26) || (!axes && fin <= debut)) continue;
          const analogique = ['gauche','droite','gaz','frein','embrayage'].includes(action);
          const priorite = analogique === axes ? 3 : 0;
          if (priorite + d <= c.amplitude) continue;
          c.amplitude = priorite + d;
          c.choix = { id: ref.id, rang: ref.rang, type, index: k, debut, fin };
        }
      }
    }
    return c.choix;
  }
  function valeur(liste, l) {
    const p = appareil(liste, l);
    if (!p) return 0;
    const v = l.type === 'axe' ? p.axes[l.index] : valeurBouton(p.buttons[l.index]);
    const f = (v - l.debut) / (l.fin - l.debut);
    return Number.isFinite(f) ? Math.max(0, Math.min(1, (f - .015) / .985)) : 0;
  }
  function affecter(profil, action, l) {
    if (!Object.hasOwn(noms, action) || !l) return;
    for (const [a, ancien] of Object.entries(profil)) {
      if (ancien?.id === l.id && ancien.rang === l.rang && ancien.index === l.index && ancien.type === l.type &&
          Math.sign(ancien.fin - ancien.debut) === Math.sign(l.fin - l.debut)) delete profil[a];
    }
    profil[action] = l;
  }
  function lire(liste, profil, s) {
    s.volant = valeur(liste, profil.droite) - valeur(liste, profil.gauche);
    s.gaz = valeur(liste, profil.gaz); s.frein = valeur(liste, profil.frein);
    s.embrayage = profil.embrayage ? valeur(liste, profil.embrayage) : undefined;
    s.rapportDirect = undefined;
    if (profil.mode === 'h') {
      let choisi = 0;
      for (let i = 0; i < rapports.length; i++) if (rapports[i] && valeur(liste, profil[rapports[i]]) > .55) {
        if (choisi) { choisi = 0; break; }
        choisi = i - 1;
      }
      s.rapportDirect = choisi;
    }
    s.haut = valeur(liste, profil.haut) > .55; s.bas = valeur(liste, profil.bas) > .55;
    s.derive = valeur(liste, profil.derive) > .5; s.vue = valeur(liste, profil.vue) > .5; s.pause = valeur(liste, profil.pause) > .5;
    return s;
  }
  B.commandesVolant = Object.freeze({ noms, appareil, affecter, capture, observer, lire });
})(globalThis.BITUME = globalThis.BITUME || {});
