// Protocole de la simulation p65 entre BITUME.exe et son moteur JavaScript.
// Le même texte sert aux deux hôtes : le processus Node (physique.cjs, tubes
// anonymes) et la page du WebView2 de Windows (physique-page.js, mémoire
// partagée). Seuls le transport et le chargement des modules diffèrent.
(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else racine.protocoleP65 = fabrique();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // Un nom collé avec sa marque d'ordre des octets reste tel quel.
  const encodeur = new TextEncoder(), decodeur = new TextDecoder('utf-8', { ignoreBOM: true });
  const octetsTexte = s => encodeur.encode(s).byteLength;
  const vue = t => new Uint8Array(t.buffer, t.byteOffset, t.byteLength);

  // transport.lire(octets, finPermise) remplit le tableau entier et rend vrai,
  // ou faux si le flux se ferme proprement avant le premier octet. Il peut
  // rendre une promesse, et publie alors les réponses en attente avant de
  // patienter. transport.ecrire(octets) est immédiat. transport.vider()
  // publie sans attendre (après une erreur). transport.ceder() rend la main
  // au transport réseau du salon.
  function creer(transport) {
    const commande = new Float64Array(24), demande = vue(commande);
    const entete = new Uint8Array(8), lecteurEntete = new DataView(entete.buffer);
    const taille = new Uint8Array(4), lecteurTaille = new DataView(taille.buffer);

    function transmettre(b, etat = 1) {
      if (typeof b === 'string') b = encodeur.encode(b);
      lecteurEntete.setUint32(0, etat, true);
      lecteurEntete.setUint32(4, b.byteLength, true);
      transport.ecrire(entete);
      transport.ecrire(b);
    }
    async function segment(Type = Uint8Array, max = 64 * 1024 * 1024) {
      await transport.lire(taille);
      const octets = lecteurTaille.getUint32(0, true);
      if (octets > max || octets % Type.BYTES_PER_ELEMENT) throw new Error('Taille de segment p65 invalide');
      const v = new Type(octets / Type.BYTES_PER_ELEMENT);
      await transport.lire(vue(v));
      return v;
    }
    const texte = async max => decodeur.decode(await segment(Uint8Array, max));
    async function profil() {
      const description = await texte(1024 * 1024);
      const colonnes = await segment(Float64Array, 32 * 25000 * 8);
      const faces = [];
      for (let i = 0; i < 5; i++) faces.push(await segment(Float32Array));
      return [description, colonnes, ...faces];
    }

    // Le profil de conduite et les points de dessin ne se déduisent pas l'un
    // de l'autre. Transmettre les deux sans conversion en texte ni arrondi.
    async function generer(charger) {
      const { routeMetal } = await charger(['circuit', 'route-sans-fin', 'route-sans-fin-fenetre',
        'route-sans-fin-seance', 'pont'].map(n => 'route/' + n));
      transmettre('route');
      while (await transport.lire(demande, true)) {
        if (commande[0] !== 7) throw new Error('Commande de route inconnue');
        const f = routeMetal(commande[1] ? commande[2] : undefined);
        const meta = new Float64Array([f.n, f.longueur, f.origine, f.bascule, f.troncons.length, f.stations.length]);
        transmettre(vue(meta));
        transmettre(vue(f.points));
        for (const t of f.troncons) {
          transmettre(vue(new Float64Array([t.fin])));
          transmettre(t.theme);
          transmettre(t.label);
        }
        for (const s of f.stations) transmettre(vue(new Float32Array([
          s.debut, s.fin, s.garage0, s.garage1, s.cote, s.mur0, s.mur1, s.dMur, s.sBox, s.dBox, s.d, s.demi, s.dFond, s.vitesse
        ])));
        transmettre(f.description);
        transmettre(vue(f.colonnes));
      }
    }

    // Le salon p65 possède déjà le protocole de la page Web et celui du Mac.
    // Cette liaison ne fait que transporter ses messages et dater les arrivées.
    // Le constructeur de socket est injecté pour les bancs entièrement en mémoire.
    class LiaisonSalon {
      constructor(contexte, Socket) {
        this.s = contexte.salonMetal;
        this.horloge = contexte.performance;
        this.maintenant = this.horloge.now;
        this.adresse = contexte.BITUME.reseau.adresseSalon();
        this.Socket = Socket;
        this.etat = {};
        this.ws = null;
        this.lot = [];
      }
      ouvrir(nom, code, joueurs, pneus) {
        this.fermer();
        this.options = { nom, code, joueurs, pneus };
        this.essais = 0;
        this.connecter();
      }
      connecter() {
        const { nom, code, joueurs, pneus } = this.options;
        this.etat = { ouvert: true, hote: !code, joueurs, message: 'Connexion…', reconnexion: this.essais };
        this.change = true;
        this.perdu = false;
        this.limite = this.reprise = 0;
        this.volume = 0;
        this.s.ouvrir(nom, code, joueurs, pneus);
        try {
          const ws = this.ws = new this.Socket(this.adresse);
          ws.binaryType = 'arraybuffer';
          ws.onerror = ws.onclose = () => { if (ws === this.ws) this.perdu = true; };
          ws.onmessage = ({ data }) => {
            if (ws !== this.ws || this.perdu) return;
            const estTexte = typeof data === 'string', n = estTexte ? octetsTexte(data) : data.byteLength;
            if (!n || n > 65536 || (this.volume += n) > 1048576 || this.lot.length >= 512) {
              this.perdu = true; return;
            }
            this.lot.push(estTexte ? data : new Uint8Array(data));
          };
        } catch { this.perdu = true; }
      }
      fermer(message = '') {
        const ws = this.ws;
        this.ws = null;
        this.lot.length = 0;
        if (ws) try { ws.close(); } catch { }
        this.s.fermer();
        // Le module Mac rétablit Date.now à la fermeture. Hors ligne, rendre
        // au contexte son horloge monotone sans modifier celle de l'hôte.
        this.horloge.now = this.maintenant;
        this.etat = { message };
        this.change = true;
      }
      interrompre(t) {
        const { code, joueurs } = this.options;
        const reprendre = code && !this.etat.course && !this.etat.depart && this.essais < 3;
        this.fermer('Liaison interrompue');
        if (reprendre) {
          this.reprise = t + (500 << this.essais);
          this.etat = { ouvert: true, code, joueurs, reconnexion: ++this.essais,
            message: 'Liaison interrompue, reconnexion…' };
        }
      }
      pret(pneus) {
        const e = this.etat;
        if (e.connecte && (e.hote || e.synchronise)) this.s.pret(pneus);
      }
      annoncer(...args) { this.s.annoncer(...args); }
      async actualiser(t) {
        if (!this.etat.ouvert) return;
        if (this.reprise) {
          if (t >= this.reprise) this.connecter();
          return;
        }
        // Les échanges de conduite sont synchrones. Céder la main au transport
        // avant chaque lot, uniquement si le joueur a ouvert un salon.
        await transport.ceder();
        if (!this.limite) this.limite = t + 15000;
        if (this.perdu || (!this.etat.code && t > this.limite)) return this.interrompre(t);
        const ws = this.ws;
        try {
          this.s.dater(t);
          for (const m of this.lot) this.s.entree(m);
          this.lot.length = 0; this.volume = 0;
          const e = this.s.actualiser(t, ws.readyState === 1, ws.bufferedAmount);
          // creerSalon/rejoindreSalon attendent une promesse d'ouverture.
          await Promise.resolve();
          for (const m of this.s.sorties()) {
            const n = typeof m === 'string' ? octetsTexte(m) : m.byteLength;
            if (n > 65536 || ws.bufferedAmount + n > 1048576) return this.interrompre(t);
            ws.send(m);
          }
          if (e?.erreur) return this.fermer(e.message);
          if (e) { this.etat = e; this.change = true; }
        } catch { this.interrompre(t); }
      }
      repondre() {
        const e = this.etat;
        const etat = new Float64Array([+!!e.ouvert, +!!e.hote, +!!e.connecte, +!!e.confirmation, +!!e.pret,
          +!!e.depart, +!!e.course, +!!e.synchronise, e.rtt || 0, e.reconnexion || 0, e.pilotes || 0, e.machines || 0,
          e.prets || 0, e.joueurs || 1, e.circuit || 0, e.tours || 3, e.difficulte ?? 1, e.saison ?? 2, e.vent || 0,
          e.moment ?? 1, e.pluie || 0, e.course ? this.s.retard() : 0]);
        transmettre(vue(etat), this.change ? 1 : 0);
        if (this.change) {
          transmettre(String(e.code || '').slice(0, 4));
          transmettre(String(e.message || '').slice(0, 120));
          this.change = false;
        }
      }
    }

    async function conduire(charger, Socket) {
      const contexte = await charger(['physique-p65']);
      const p = contexte.physiqueMetal;
      let liaison = null;
      while (!p.version) {
        if (p.erreur) throw new Error(p.erreur);
        await transport.ceder();
      }
      const t = p.table, page = vue(t);
      if (t.length !== 1103) throw new Error('Version de la trame p65 incompatible');
      // Buffer compact réutilisé sans allocation : [en-tête 64+2*F][pièces×20][grains×8].
      const MAX_F = 64, MAX_PIECES = 1536, MAX_GRAINS = 512, DEBUT_LOTS = 64;
      const tamponScene = new Float32Array(DEBUT_LOTS + 2 * MAX_F + MAX_PIECES * 20 + MAX_GRAINS * 8);
      const octetsScene = vue(tamponScene);
      let derniereTrameScene = -1;
      function extraireScene() {
        const s = p.scene;
        // Sous Node la table vient du contexte vm du moteur : instanceof y serait faux.
        if (Object.prototype.toString.call(s) !== '[object Float32Array]' || s.length < DEBUT_LOTS) return null;
        const trame = s[0];
        if (!Number.isInteger(trame) || trame < 0 || trame > 16777216 || trame === derniereTrameScene) return null;
        const F = s[3], nP = s[1], nG = s[2];
        if (!Number.isInteger(F) || F < 1 || F > MAX_F ||
            !Number.isInteger(nP) || nP < 0 || nP > MAX_PIECES ||
            !Number.isInteger(nG) || nG < 0 || nG > MAX_GRAINS) return null;
        const enteteLen = DEBUT_LOTS + 2 * F;
        const debutGrains = enteteLen + MAX_PIECES * 20;
        if (s.length < debutGrains + MAX_GRAINS * 8) return null;
        tamponScene.set(s.subarray(0, enteteLen), 0);
        let curseur = enteteLen;
        if (nP > 0) {
          const npf = nP * 20;
          tamponScene.set(s.subarray(enteteLen, enteteLen + npf), curseur);
          curseur += npf;
        }
        if (nG > 0) {
          const ngf = nG * 8;
          tamponScene.set(s.subarray(debutGrains, debutGrains + ngf), curseur);
          curseur += ngf;
        }
        derniereTrameScene = trame;
        return octetsScene.subarray(0, curseur * 4);
      }
      function transmettreAvecScene(b, etat = 1) {
        const sc = extraireScene();
        if (!sc) { transmettre(b, etat); return; }
        lecteurEntete.setUint32(0, etat, true);
        lecteurEntete.setUint32(4, b.byteLength + sc.byteLength, true);
        transport.ecrire(entete);
        transport.ecrire(b);
        transport.ecrire(sc);
      }
      transmettre(p.version);
      const q = commande;
      while (await transport.lire(demande, true)) {
        switch (q[0]) {
          case 1: {
            const id = await texte(128);
            derniereTrameScene = -1;
            p.depart(id, q[1], q[2], q[3], q[4], q[5], q[6], q[7], Array.from(q.subarray(12, 16)),
              q[8], !!q[9], q[10], q[11], id === 'sans-fin' ? await profil() : []);
            transmettreAvecScene(page);
            break;
          }
          case 2: {
            if (!Number.isInteger(q[1]) || q[1] < 1 || q[1] > 120) throw new Error('Nombre de pas p65 incorrect');
            t[8] = q[2]; t[9] = q[3]; t[10] = q[4]; t[11] = q[5]; t[537] = q[6];
            t.set(q.subarray(8), 16);
            // Une seule commande pour les deux pas d'une image à 60 Hz. Les
            // impulsions de boîte ne sont valides que sur le premier pas.
            for (let i = 0; i < q[1]; i++) {
              if (i === 1) for (let k = 19; k < 32; k += 4) t[k] &= ~3;
              p.pas();
              transmettreAvecScene(page);
              if (t[4]) break;
            }
            break;
          }
          case 3: transmettre(page, p.demanderPneus(q[1], q[2]) ? 1 : 0); break;
          case 4: transmettre(page, p.replacer(q[1]) ? 1 : 0); break;
          case 5: transmettre(page, p.finirClassement(q[1]) ? 1 : 0); break;
          case 6: p.preparerRoute(await profil()); transmettre(page); break;
          case 8: p.basculerRoute(q[1], q[2]); transmettre(page); break;
          case 9: derniereTrameScene = -1; p.liberer(); transmettre(page); break;
          case 10: {
            const nom = await texte(128), code = await texte(4);
            if ((code && !/^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/.test(code)) || (q[1] !== 1 && q[1] !== 2))
              throw new Error('Code ou nombre de pilotes incorrect');
            if (!liaison) liaison = new LiaisonSalon(contexte, Socket);
            liaison.ouvrir(nom, code, q[1], [q[2], q[3]]);
            liaison.repondre();
            break;
          }
          case 11: liaison.annoncer(...q.subarray(1, 8)); liaison.repondre(); break;
          case 12: liaison.pret([q[1], q[2]]); liaison.repondre(); break;
          case 13: await liaison.actualiser(q[1]); liaison.repondre(); break;
          case 14: liaison.fermer(); liaison.repondre(); liaison = null; break;
          // Captures --stand et --ejecte.
          case 15: p.standCapture(q[1], !!q[2]); transmettreAvecScene(page); break;
          case 16: p.ejecteCapture(q[1]); transmettreAvecScene(page); break;
          default: throw new Error('Commande de simulation inconnue');
        }
      }
      liaison?.fermer();
      p.liberer();
    }

    // Toute erreur part vers le jeu dans une trame d'état 2, puis remonte.
    const garder = tache => async (...args) => {
      try { await tache(...args); }
      catch (err) {
        try { transmettre(String(err.stack || err).slice(0, 4096), 2); if (transport.vider) transport.vider(); } catch { }
        throw err;
      }
    };
    return { transmettre, conduire: garder(conduire), generer: garder(generer), LiaisonSalon };
  }
  return { creer };
});
