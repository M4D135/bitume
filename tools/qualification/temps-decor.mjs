// Mesure à froid sur la machine indiquée. Exécuter dans un nouveau processus à chaque répétition.
import { createRequire } from 'node:module';
import { cpus } from 'node:os';
import { performance } from 'node:perf_hooks';
const charger = createRequire(import.meta.url);
for (const module of ['carene','circuit','decor']) charger('../../src/'+module+'.js');
const { circuit, decor } = globalThis.BITUME;
const circuits = [
  ['Val-Brûlé',11,'foret',4200], ['Port-Sable',29,'cote',3600],
  ['Haut-Col',47,'montagne',5200], ['Route-des-Cimes',73,'cimes',9700]
];
const mesures = [];
for (const [nom,graine,theme,longueur] of circuits) {
  const c = circuit.creer(graine,{nom,theme,longueur});
  const debut = performance.now();
  const d = decor.construire(c);
  mesures.push({nom,ms: Math.round((performance.now()-debut)*10)/10,nappes:d.nappes.length});
}
console.log(JSON.stringify({plateforme:process.platform,architecture:process.arch,node:process.version,cpu:cpus()[0].model,mesures}));
