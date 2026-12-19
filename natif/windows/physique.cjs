// Adaptateur privé de Simulation.hpp pour l'hôte Node. Les deux flux sont des
// tubes Win32 anonymes. Le monde de conduite est le module p65 assemblé pour
// macOS, et le protocole est celui de protocole.js, commun à la page WebView2.
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const os = require('node:os');
const path = require('node:path');
const protocole = require(path.join(__dirname, 'protocole.js'));

// Lectures bloquantes : le jeu attend chaque réponse avant de continuer.
const tubes = {
  lire(b, finPermise = false) {
    let i = 0;
    while (i < b.length) {
      const n = fs.readSync(0, b, i, b.length - i, null);
      if (!n) {
        if (!i && finPermise) return false;
        throw new Error('Trame de commande tronquée');
      }
      i += n;
    }
    return true;
  },
  ecrire(b) {
    for (let i = 0; i < b.length;) {
      const n = fs.writeSync(1, b, i, b.length - i);
      if (!n) throw new Error('Sortie du moteur fermée');
      i += n;
    }
  },
  ceder: () => new Promise(setImmediate)
};
const moteur = protocole.creer(tubes);

// DONT_CONTEXTIFY évite les accès aux globaux via Proxy à chaque calcul de
// roue. Le contexte garde ses propres minuteurs et l'horloge de salon p65.
function charger(fichiers) {
  if (!vm.constants?.DONT_CONTEXTIFY || os.endianness() !== 'LE')
    throw new Error('Node x64 22.8 ou ultérieur requis pour PhysX');
  const global = vm.createContext(vm.constants.DONT_CONTEXTIFY);
  const journal = (...args) => console.error(...args);
  Object.assign(global, { window: global, atob, performance: { now: performance.now.bind(performance) },
    console: { warn: journal, error: journal, log: journal },
    URL: class { constructor(nom) { this.href = nom; } } });
  for (const nom of fichiers) vm.runInContext(fs.readFileSync(nom + '.js', 'utf8'), global, { filename: nom + '.js' });
  return global;
}

if (require.main === module) (async () => {
  if (process.argv[2] === '--route') await moteur.generer(charger);
  else await moteur.conduire(charger, globalThis.WebSocket);
})().catch(() => { process.exitCode = 1; });

module.exports = { charger, LiaisonSalon: moteur.LiaisonSalon };
