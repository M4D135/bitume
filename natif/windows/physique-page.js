// Adaptateur privé de MoteurWeb.hpp pour l'hôte WebView2. Même protocole que
// physique.cjs (protocole.js), transporté par deux anneaux d'octets dans une
// mémoire partagée avec BITUME.exe : « aller » du jeu vers la page, « retour »
// de la page vers le jeu. Le jeu réveille la page par un message quand elle
// attend une commande ; il lit les réponses directement dans l'anneau.
(function () {
  'use strict';
  const hote = window.chrome && window.chrome.webview;
  const dire = m => { try { hote.postMessage(String(m)); } catch { } };
  // En-tête de 64 octets, en entiers de 32 bits. Les compteurs d'octets
  // tournent librement modulo 2^32 ; les capacités sont des puissances de deux.
  const CAP_ALLER = 0, ECRIT_ALLER = 1, LU_ALLER = 2, ATTENTE = 3, FERME = 4, CAP_RETOUR = 8, ECRIT_RETOUR = 9, LU_RETOUR = 10;
  let E = null, aller = null, retour = null, capAller = 0, capRetour = 0, reveil = null;

  const transport = {
    async lire(b, finPermise = false) {
      let i = 0;
      while (i < b.length) {
        const lu = Atomics.load(E, LU_ALLER) >>> 0;
        const dispo = ((Atomics.load(E, ECRIT_ALLER) >>> 0) - lu) >>> 0;
        if (!dispo) {
          if (Atomics.load(E, FERME)) {
            if (!i && finPermise) return false;
            throw new Error('Trame de commande tronquée');
          }
          // Annoncer l'attente, puis revérifier : le jeu a pu écrire entre-temps.
          Atomics.store(E, ATTENTE, 1);
          if (((Atomics.load(E, ECRIT_ALLER) >>> 0) - lu) >>> 0 || Atomics.load(E, FERME)) {
            Atomics.store(E, ATTENTE, 0);
            continue;
          }
          await new Promise(suite => { reveil = suite; });
          continue;
        }
        const n = Math.min(dispo, b.length - i), pos = lu & (capAller - 1), bout = Math.min(n, capAller - pos);
        b.set(aller.subarray(pos, pos + bout), i);
        if (n > bout) b.set(aller.subarray(0, n - bout), i + bout);
        Atomics.store(E, LU_ALLER, (lu + n) | 0);
        i += n;
      }
      return true;
    },
    ecrire(b) {
      let i = 0, limite = 0;
      while (i < b.length) {
        const ecrit = Atomics.load(E, ECRIT_RETOUR) >>> 0;
        const libre = capRetour - ((ecrit - (Atomics.load(E, LU_RETOUR) >>> 0)) >>> 0);
        if (!libre) {
          // Le jeu lit l'anneau en ce moment : la place revient en quelques
          // microsecondes. Renoncer si personne ne lit plus.
          const t = performance.now();
          if (!limite) limite = t + 10000;
          if (t > limite) throw new Error('Sortie du moteur fermée');
          continue;
        }
        limite = 0;
        const n = Math.min(libre, b.length - i), pos = ecrit & (capRetour - 1), bout = Math.min(n, capRetour - pos);
        retour.set(b.subarray(i, i + bout), pos);
        if (n > bout) retour.set(b.subarray(i + bout, i + n), 0);
        Atomics.store(E, ECRIT_RETOUR, (ecrit + n) | 0);
        i += n;
      }
    },
    vider() { },
    // Tâche à part entière, jamais bridée comme un minuteur de page cachée :
    // les messages du salon passent entre deux échanges.
    ceder: () => new Promise(suite => {
      const canal = new MessageChannel();
      canal.port1.onmessage = () => { canal.port1.close(); suite(); };
      canal.port2.postMessage(0);
    })
  };

  // Les modules s'exécutent dans la page elle-même, l'un après l'autre.
  function charger(fichiers) {
    return fichiers.reduce((suite, nom) => suite.then(() => new Promise((ok, echec) => {
      // Un script qui lève une exception émet quand même « load » : garder la
      // cause, seul message utile si le moteur ne démarre pas chez un joueur.
      const s = document.createElement('script');
      let cause = null;
      const noter = e => { cause = cause || e.error || new Error(e.message); };
      window.addEventListener('error', noter);
      const finir = suite => { window.removeEventListener('error', noter); suite(); };
      s.src = nom + '.js';
      s.onload = () => finir(() => cause ? echec(cause) : ok());
      s.onerror = () => finir(() => echec(new Error('Module introuvable : ' + nom + '.js')));
      document.head.appendChild(s);
    })), Promise.resolve()).then(() => window);
  }

  function demarrer(tampon, route) {
    E = new Int32Array(tampon, 0, 16);
    capAller = E[CAP_ALLER]; capRetour = E[CAP_RETOUR];
    const puissance = n => n >= 4096 && !(n & (n - 1));
    if (!puissance(capAller) || !puissance(capRetour) || tampon.byteLength < 64 + capAller + capRetour)
      throw new Error('Mémoire partagée invalide');
    aller = new Uint8Array(tampon, 64, capAller);
    retour = new Uint8Array(tampon, 64 + capAller, capRetour);
    const moteur = window.protocoleP65.creer(transport);
    const tache = route ? moteur.generer(charger) : moteur.conduire(charger, window.WebSocket);
    tache.then(() => dire('fin'), err => dire('erreur ' + String(err && err.stack || err).slice(0, 2000)));
  }

  if (!hote) { document.title = 'BITUME : hôte WebView2 absent'; return; }
  // Les natifs passent par le relais du salon, comme sous Node et JavaScriptCore
  // où cette liaison n'existe pas : aucun appel aux serveurs STUN.
  window.RTCPeerConnection = undefined;
  window.addEventListener('error', e => dire('erreur ' + (e.message || e)));
  window.addEventListener('unhandledrejection', e => dire('erreur ' + String(e.reason && e.reason.stack || e.reason).slice(0, 2000)));
  hote.addEventListener('message', e => {
    if (e.data === 'r' && reveil) { const suite = reveil; reveil = null; suite(); }
  });
  hote.addEventListener('sharedbufferreceived', e => {
    try { demarrer(e.getBuffer(), !!(e.additionalData && e.additionalData.route)); }
    catch (err) { dire('erreur ' + String(err && err.stack || err)); }
  });
  dire('pret');
})();
