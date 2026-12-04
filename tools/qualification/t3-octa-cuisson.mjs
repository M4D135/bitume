// node tools/qualification/t3-octa-cuisson.mjs HTML SORTIE
// Coût de la cuisson T3 à froid, navigateur neuf, Grand Huit en été au cockpit : durée CPU du premier
// appel de preparer (celui qui cuit l'atlas) face à la médiane des suivants, et délai entre l'envoi de
// l'encodeur « T3 • cuisson » et la fin du travail GPU soumis. Ce délai inclut le travail déjà en file :
// c'est une borne haute du coût GPU de la cuisson.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {optionsCapture, capturer} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';
const [html, sortie] = process.argv.slice(2);
if (!html || !sortie) throw Error('Usage : node tools/qualification/t3-octa-cuisson.mjs HTML SORTIE');
function sonde() {
  const t = globalThis.__T3_CUISSON = {appels: []};
  const ce = GPUDevice.prototype.createCommandEncoder;
  GPUDevice.prototype.createCommandEncoder = function (d) { if (d?.label === 'T3 • cuisson') t.encodeur = performance.now(); return ce.call(this, d); };
  const sub = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (b) {
    const avant = performance.now(), r = sub.call(this, b);
    if (t.encodeur && !t.soumis) { t.soumis = avant; this.onSubmittedWorkDone().then(() => { t.fini = performance.now(); }); }
    return r;
  };
  let B = {};
  const piege = {set(o, k, v) {
    if (k === 'foretsOcta' && v?.creer && !v.__sonde) {
      const creer = v.creer; v.__sonde = true;
      v.creer = function (...a) { const x = creer.apply(this, a), p = x.preparer;
        x.preparer = function (...b) { const d = performance.now(), r = p.apply(this, b); t.appels.push(performance.now() - d); return r; }; return x; };
    }
    o[k] = v; return true; }};
  Object.defineProperty(globalThis, 'BITUME', {configurable: true, get() { return B; }, set(v) { B = new Proxy(v, piege); }});
  B = new Proxy({}, piege);
}
const o = optionsCapture(['--url', pathToFileURL(resolve(html)).href + '?moteur=webgpu', '--sortie', sortie, '--scenario', 'piste',
  '--angle', 'native', '--taille', '1280,800', '--circuit', '9', '--saison', 'ete', '--meteo', 'sec', '--graine', '18496', '--depart', '160',
  '--retro', 'oui', '--vitesse', '0', '--images', '2', '--chauffe', '16', '--pas', String(1 / 60), '--attendre', '120000']);
o.referenceJeu.pilote = false;
o.avantNavigation = async ({envoyer}) => {
  await envoyer('Page.addScriptToEvaluateOnNewDocument', {source: '(' + installerPassageDetectionBanc.toString() + ')()'});
  await envoyer('Page.addScriptToEvaluateOnNewDocument', {source: '(' + sonde.toString() + ')()'});
};
o.observer = async ({evaluer, i}) => i ? null : evaluer(`(async()=>{const t=globalThis.__T3_CUISSON;const fin=performance.now()+20000;
  while(!t.fini&&performance.now()<fin)await new Promise(r=>setTimeout(r,10));
  const a=t.appels.slice(),premier=a[0],reste=a.slice(1).sort((x,y)=>x-y);
  return {appels:a.length,premierMs:premier,medianSuivantsMs:reste[reste.length>>1],gpuApresEnvoiMs:t.fini-t.soumis,encodageMs:t.soumis-t.encodeur,
    octa:BITUME_JEU.session.sc.octas?.[0]?.mesure?{...BITUME_JEU.session.sc.octas[0].mesure}:null};})()`);
const r = await capturer(o);
if (r.fatal) throw Error(r.fatal);
console.log(JSON.stringify({version: r.environnement.version, ...r.images[0].observation}));
