#!/usr/bin/env node
// Sonde de présentation : aucun module FERRO ou BITUME, aucune géométrie, aucun shader.
// Exemple Linux : xvfb-run -a node tools/qualification/webgpu-presentation.mjs \
//   --chrome google-chrome --sortie resultat-mire --configuration swiftshader-vulkan-blit
// Code retour 0 seulement si la couleur WebGPU attendue est présente dans la page ET dans l'export du canvas.
// Références : https://developer.chrome.com/blog/supercharge-web-ai-testing
// https://www.w3.org/TR/webgpu/#canvas-context ; https://www.w3.org/TR/webgpu/#html-hooks
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { argumentsWebGPU } from '../diagnostic-webgpu.mjs';
import { decoderPng } from '../visuel-images.mjs';

export const CONFIGURATIONS_PRESENTATION = Object.freeze(['native', 'vulkan-mesa-blit', 'swiftshader-standard', 'swiftshader-vulkan-blit']);
const COULEUR = Object.freeze([255, 0, 255, 255]);
const BUDGET_MS = 45000, LARGEUR = 660, HAUTEUR = 440;

// Même contrat importé par ciel-captures.mjs. Ne pas confondre un nom de configuration avec l'adaptateur
// effectivement choisi : le JSON de la sonde consigne GPUAdapter.info dans tous les cas.
export function argumentsPresentationWebGPU(configuration) {
  // La mire compare des octets sRGB. Le compositeur de Chrome peut sinon exporter la page en Display P3.
  if (configuration === 'native') return [...argumentsWebGPU('native'), '--force-color-profile=srgb'];
  if (configuration === 'vulkan-mesa-blit') return [...argumentsWebGPU('vulkan-mesa'), '--disable-vulkan-surface'];
  if (configuration === 'swiftshader-standard') return [...argumentsWebGPU('swiftshader')];
  if (configuration === 'swiftshader-vulkan-blit') return [...argumentsWebGPU('swiftshader'), '--ozone-platform=x11',
    '--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE', '--disable-vulkan-surface'];
  throw new Error('Configuration attendue : ' + CONFIGURATIONS_PRESENTATION.join(', '));
}

export function optionsPresentation(args) {
  const valeurs = {}, connus = new Set(['chrome', 'sortie', 'configuration']);
  for (let i = 0; i < args.length; i += 2) {
    const cle = args[i].replace(/^--/, '');
    if (!args[i].startsWith('--') || !connus.has(cle) || valeurs[cle] !== undefined || !args[i + 1] || args[i + 1].startsWith('--'))
      throw new Error('Option inconnue ou incomplète : ' + args[i]);
    valeurs[cle] = args[i + 1];
  }
  for (const cle of connus) if (!valeurs[cle]) throw new Error('--' + cle + ' requis');
  argumentsPresentationWebGPU(valeurs.configuration);
  return { chrome: valeurs.chrome, sortie: path.resolve(valeurs.sortie), configuration: valeurs.configuration };
}

export function pagePresentationWebGPU() {
  return `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Sonde WebGPU</title>
<style>html,body{margin:0;background:#20242a;color:#eee;font:16px sans-serif}canvas{display:block;margin:24px;width:600px;height:360px;outline:4px solid #00c8e8;background:#000}p{margin:0 24px}</style>
<canvas id="mire" width="600" height="360"></canvas><p id="etat">Initialisation WebGPU…</p>
<script>
'use strict';
const canvas=document.getElementById('mire'),label=document.getElementById('etat');
const etat={pret:false,cadres:0,erreurs:[],perdu:null,adaptateur:null,format:null,
  navigateur:navigator.userAgent,contexteSecurise:isSecureContext,webgpu:!!navigator.gpu};
window.__MIRE_WEBGPU=etat;
const erreur=(type,e)=>etat.erreurs.push({type,message:String(e?.message||e)});
addEventListener('error',e=>erreur('javascript',e.error||e.message));
addEventListener('unhandledrejection',e=>erreur('promesse',e.reason));
window.observerMire=()=>{const r=canvas.getBoundingClientRect();return {...etat,
  visibilite:document.visibilityState,rectangle:{x:r.x,y:r.y,width:r.width,height:r.height},
  toile:{width:canvas.width,height:canvas.height},devicePixelRatio};};
(async()=>{
  if(!navigator.gpu)throw new Error('navigator.gpu absent');
  const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
  if(!adapter)throw new Error('Aucun adaptateur WebGPU');
  const info=adapter.info||(adapter.requestAdapterInfo?await adapter.requestAdapterInfo():{});
  etat.adaptateur={vendor:info.vendor||'',architecture:info.architecture||'',device:info.device||'',description:info.description||'',
    logiciel:!!(info.isFallbackAdapter??adapter.isFallbackAdapter)};
  const device=await adapter.requestDevice();
  device.addEventListener('uncapturederror',e=>erreur('webgpu',e.error));
  device.lost.then(e=>{etat.perdu={reason:e.reason,message:e.message};});
  const context=canvas.getContext('webgpu');
  if(!context)throw new Error('Contexte WebGPU absent');
  etat.format=navigator.gpu.getPreferredCanvasFormat();
  context.configure({device,format:etat.format,alphaMode:'opaque',colorSpace:'srgb'});
  function peindre(){
    // Acquisition, encodage et soumission dans la même tâche : la texture du canvas peut expirer ensuite.
    const encoder=device.createCommandEncoder();
    const pass=encoder.beginRenderPass({colorAttachments:[{view:context.getCurrentTexture().createView(),
      clearValue:{r:1,g:0,b:1,a:1},loadOp:'clear',storeOp:'store'}]});
    pass.end();device.queue.submit([encoder.finish()]);etat.cadres++;
  }
  let arrete=false;
  function cadre(){if(arrete)return;try{peindre();etat.pret=etat.cadres>=4;
    if(etat.pret)label.textContent='Mire attendue : rectangle magenta';requestAnimationFrame(cadre);
  }catch(e){arrete=true;erreur('rendu',e);}}
  window.exporterMire=()=>new Promise((resolve,reject)=>requestAnimationFrame(()=>{
    try{peindre();
      // toDataURL attend les écritures déjà soumises (WebGPU, HTML Specification Hooks).
      // L'export dans cette même tâche évite toute ambiguïté sur la texture courante.
      resolve({png:canvas.toDataURL('image/png'),observation:observerMire()});
    }catch(e){erreur('export',e);reject(e);}
  }));
  window.attendreMire=()=>device.queue.onSubmittedWorkDone();
  requestAnimationFrame(cadre);
})().catch(e=>{erreur('initialisation',e);label.textContent='Échec WebGPU : '+e.message;});
</script></html>`;
}

// Le rectangle est mesuré sur le canvas : aucun libellé DOM ne peut suffire à valider une mire noire.
export function pixelsPresentation(buffer, rectangle) {
  const im = decoderPng(buffer), r = rectangle || { x: 0, y: 0, width: im.width, height: im.height };
  if (![r.x, r.y, r.width, r.height].every(Number.isFinite) || r.width < 40 || r.height < 40)
    throw new Error('Rectangle de mire invalide');
  const x0 = Math.ceil(r.x + r.width * .1), y0 = Math.ceil(r.y + r.height * .1);
  const x1 = Math.floor(r.x + r.width * .9), y1 = Math.floor(r.y + r.height * .9);
  if (x0 < 0 || y0 < 0 || x1 > im.width || y1 > im.height || x1 <= x0 || y1 <= y0)
    throw new Error('Rectangle de mire hors image');
  let conformes = 0, noirs = 0, opaques = 0, ecartMax = 0;
  const somme = [0, 0, 0, 0], total = (x1 - x0) * (y1 - y0), tolerance = 3;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * im.width + x) * im.canaux, rgba = [im.pixels[i], im.pixels[i + 1], im.pixels[i + 2], im.canaux === 4 ? im.pixels[i + 3] : 255];
    const ecart = Math.max(...rgba.map((v, k) => Math.abs(v - COULEUR[k])));
    if (ecart <= tolerance) conformes++;
    if (Math.max(...rgba.slice(0, 3)) <= 1) noirs++;
    if (rgba[3] >= 252) opaques++;
    ecartMax = Math.max(ecartMax, ecart);
    for (let k = 0; k < 4; k++) somme[k] += rgba[k];
  }
  return { taille: [im.width, im.height], rectangle: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 },
    attenduRGBA: [...COULEUR], tolerance, pixels: total, fractionConforme: conformes / total, fractionNoire: noirs / total,
    fractionOpaque: opaques / total, moyenneRGBA: somme.map(v => v / total), ecartMax,
    valide: conformes / total >= .995 && opaques / total >= .995 };
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const empreinte = b => ({ octets: b.length, sha256: createHash('sha256').update(b).digest('hex') });

export async function sonderPresentation(o) {
  mkdirSync(o.sortie, { recursive: true });
  if (existsSync(path.join(o.sortie, 'rapport.json'))) throw new Error('Dossier de sonde déjà utilisé');
  const debut = Date.now(), limite = debut + BUDGET_MS;
  const rapport = { format: 'webgpu-presentation-v1', date: new Date().toISOString(), configuration: o.configuration,
    chrome: path.basename(o.chrome), argumentsConfiguration: argumentsPresentationWebGPU(o.configuration),
    budgetMs: BUDGET_MS, systeme: process.platform, node: process.version,
    affichageDisponible: process.platform === 'linux' ? !!process.env.DISPLAY : null,
    modulesJeuCharges: false, attenduRGBA: [...COULEUR], observation: null, captures: {}, erreurs: [], avertissements: [],
    valide: false, autoriseEssaiBitume: false,
    limiteQualification: 'Valide seulement une présentation WebGPU simple ; ne qualifie ni BITUME, ni sa cadence.',
    sources: ['https://developer.chrome.com/blog/supercharge-web-ai-testing', 'https://www.w3.org/TR/webgpu/#html-hooks'] };
  const page = path.join(o.sortie, 'mire.html'); writeFileSync(page, pagePresentationWebGPU());
  const profil = mkdtempSync(path.join(tmpdir(), 'webgpu-presentation-'));
  let chrome, ws, termine = false, lancement = null, journal = '', suivant = 0;
  const demandes = new Map();
  const restant = (maximum = 10000) => {
    const n = Math.min(maximum, limite - Date.now());
    if (n <= 0) throw new Error('Budget total de 45 s épuisé');
    return n;
  };
  const borne = (promesse, maximum = 10000) => new Promise((resolve, reject) => {
    const delai = setTimeout(() => reject(new Error('Délai de sonde dépassé')), restant(maximum));
    Promise.resolve(promesse).then(v => { clearTimeout(delai); resolve(v); }, e => { clearTimeout(delai); reject(e); });
  });
  const envoyer = (method, params = {}) => new Promise((resolve, reject) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return reject(new Error('Connexion DevTools fermée'));
    const id = ++suivant, delai = setTimeout(() => { demandes.delete(id); reject(new Error('DevTools expiré : ' + method)); }, restant());
    demandes.set(id, { resolve, reject, delai }); ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluer = async expression => {
    const r = await envoyer('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  const enregistrerCapture = (nom, buffer, rectangle) => {
    const fichier = nom + '.png'; writeFileSync(path.join(o.sortie, fichier), buffer);
    const entree = rapport.captures[nom] = { fichier, ...empreinte(buffer) };
    entree.pixels = pixelsPresentation(buffer, rectangle);
  };
  try {
    if (process.platform === 'linux' && !process.env.DISPLAY) throw new Error('DISPLAY absent : lancer la sonde en fenêtre avec xvfb-run -a');
    const args = ['--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0', '--user-data-dir=' + profil,
      '--window-size=' + LARGEUR + ',' + HAUTEUR, '--no-first-run', '--no-default-browser-check', '--disable-gpu-watchdog',
      '--disable-background-networking', '--disable-component-update', '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...rapport.argumentsConfiguration, 'about:blank'];
    chrome = spawn(o.chrome, args, { detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
    chrome.on('error', e => { lancement = e; }); chrome.on('exit', () => { termine = true; });
    chrome.stderr.on('data', b => { journal = (journal + b.toString()).slice(-1024 * 1024); });
    const departChrome = Date.now(); let port;
    while (!port && Date.now() - departChrome < 10000) {
      if (lancement) throw lancement; if (termine) throw new Error('Chrome arrêté avant DevTools');
      try { port = Number(readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch {}
      if (!port) await pause(50);
    }
    if (!port) throw new Error('Port DevTools absent après 10 s');
    const liste = await (await fetch('http://127.0.0.1:' + port + '/json/list', { signal: AbortSignal.timeout(restant(5000)) })).json();
    const cible = liste.find(t => t.type === 'page'); if (!cible) throw new Error('Page Chrome absente');
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await borne(new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; }));
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data), p = demandes.get(m.id);
      if (p) { clearTimeout(p.delai); demandes.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
      else if (m.method === 'Runtime.exceptionThrown') rapport.erreurs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
        rapport[m.params.type === 'error' ? 'erreurs' : 'avertissements'].push(m.params.args.map(v => v.value ?? v.description ?? v.type).join(' ').slice(0, 2000));
    };
    await envoyer('Runtime.enable'); await envoyer('Page.enable');
    await envoyer('Emulation.setDeviceMetricsOverride', { width: LARGEUR, height: HAUTEUR, deviceScaleFactor: 1, mobile: false });
    await envoyer('Page.navigate', { url: pathToFileURL(page).href }); await envoyer('Page.bringToFront');
    for (;;) {
      restant();
      rapport.observation = await evaluer('window.observerMire ? observerMire() : null');
      if (rapport.observation?.erreurs.length) throw new Error('Initialisation/rendu WebGPU en erreur');
      if (rapport.observation?.pret) break;
      if (termine) throw new Error('Chrome arrêté pendant la mire');
      await pause(50);
    }
    await evaluer('attendreMire()');
    // La boucle rAF reste active jusqu'à la fermeture : la capture voit une mire actuellement présentée.
    const capture = await envoyer('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    enregistrerCapture('page', Buffer.from(capture.data, 'base64'), rapport.observation.rectangle);
    const exportee = await evaluer('exporterMire()'); rapport.observation = exportee.observation;
    if (!exportee.png?.startsWith('data:image/png;base64,')) throw new Error('Export du canvas PNG absent');
    enregistrerCapture('canvas', Buffer.from(exportee.png.split(',')[1], 'base64'));
    if (rapport.observation.visibilite !== 'visible') throw new Error('Page masquée');
    if (rapport.observation.perdu || rapport.observation.erreurs.length || rapport.erreurs.length) throw new Error('Erreurs WebGPU ou JavaScript');
    rapport.valide = !!(rapport.captures.page.pixels.valide && rapport.captures.canvas.pixels.valide);
    rapport.autoriseEssaiBitume = rapport.valide;
    if (!rapport.valide) rapport.echec = 'Couleur magenta attendue absente de la page ou du canvas';
  } catch (e) {
    rapport.echec = String(e?.message || e); rapport.valide = false; rapport.autoriseEssaiBitume = false;
    // Même un échec d'initialisation conserve la page si DevTools reste disponible, sans attendre le budget entier.
    if (ws?.readyState === WebSocket.OPEN && !rapport.captures.page && Date.now() + 1000 < limite) {
      try {
        const r = await envoyer('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        enregistrerCapture('page', Buffer.from(r.data, 'base64'), rapport.observation?.rectangle);
      } catch (captureErreur) { rapport.erreurs.push('Capture diagnostic : ' + String(captureErreur?.message || captureErreur)); }
    }
  } finally {
    for (const d of demandes.values()) { clearTimeout(d.delai); d.reject(new Error('Sonde terminée')); } demandes.clear();
    try { ws?.close(); } catch {}
    if (chrome?.pid && !termine) { try { process.kill(-chrome.pid, 'SIGKILL'); } catch { try { chrome.kill('SIGKILL'); } catch {} } }
    try { rmSync(profil, { recursive: true, force: true, maxRetries: 2, retryDelay: 20 }); } catch {}
    rapport.dureeMs = Date.now() - debut;
    rapport.diagnosticChrome = { skSurface: (journal.match(/Unable to initialize SkSurface/g) || []).length,
      lectureImageInaccessible: (journal.match(/Source shared image is not accessible/g) || []).length,
      swapChain: (journal.match(/WebgpuSwapChainTexture/g) || []).length };
    writeFileSync(path.join(o.sortie, 'chrome.log'), journal);
    writeFileSync(path.join(o.sortie, 'rapport.json'), JSON.stringify(rapport, null, 2) + '\n');
  }
  return rapport;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.includes('--aide')) {
      console.log('xvfb-run -a node tools/qualification/webgpu-presentation.mjs --chrome google-chrome --sortie dossier-neuf --configuration ' + CONFIGURATIONS_PRESENTATION.join('|'));
    } else {
      const rapport = await sonderPresentation(optionsPresentation(process.argv.slice(2)));
      console.log(JSON.stringify({ configuration: rapport.configuration, valide: rapport.valide, autoriseEssaiBitume: rapport.autoriseEssaiBitume,
        dureeMs: rapport.dureeMs, adaptateur: rapport.observation?.adaptateur || null, echec: rapport.echec || null }));
      if (!rapport.valide) process.exitCode = 1;
    }
  } catch (e) { console.error(String(e?.message || e)); process.exitCode = 1; }
}
