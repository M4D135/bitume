// Contrat réel jeu/module : secondes, pause, cadence, projection et budgets de projection et soumissions de rendu.
import { pluieMesuree } from './helpers/projection-pluie.mjs';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const fichier=process.argv[2]||fileURLToPath(new URL('../src/jeu.js',import.meta.url));
const source=readFileSync(fichier,'utf8');
await import(pathToFileURL(resolve(dirname(fichier),'meteo.js')));
const B=globalThis.BITUME,M=B.meteo;
let controles=0;const check=(v,msg)=>{assert.ok(v,msg);controles++};
const signature='  function majMeteo(S, dt) { return B.meteo.avancer(S, dt); }';
check(source.includes(signature),'jeu délègue la météo au module');
// Un seul raccord fait avancer la météo ; la chauffe sous le voile la lit à dt = 0 (pas ignoré plus bas), sans l'avancer.
const appels=source.match(/const meteo = majMeteo\(S,\s*\w+\);/g)||[];
const appel=appels.filter(a=>!/majMeteo\(S,\s*0\)/.test(a));
check(appel.length===1,'un raccord météo');
check(appels.length-appel.length<=1,'au plus une lecture à dt = 0, celle de la chauffe');
const image=new Function('B','S','dureeImage','dtImage',signature+'\n'+appel[0]+'return meteo;');
const fin=[];
for(const hz of [20,30,60,120,144]){
 const S={};for(let i=0;i<200*hz;i++)image(B,S,1000/hz,1/hz);
 check(Math.abs(S.meteo.t-200)<1e-8,`${hz}Hz horloge 200s`);
 check(S.meteo.phase==='pluie'&&Math.abs(S.meteo.tp-10)<1e-8,`${hz}Hz phase/reliquat`);
 const avant=JSON.stringify(S.meteo);for(let i=0;i<40;i++)image(B,S,250,0);
 check(JSON.stringify(S.meteo)===avant,`${hz}Hz pause exacte`);
 for(let i=0;i<hz;i++)image(B,S,1000/hz,1/hz);
 check(Math.abs(S.meteo.t-201)<1e-8,`${hz}Hz reprise`);fin.push(S.meteo);
}
for(const m of fin)for(const k of ['pluie','nuage','eclair','ventX','ventZ'])check(Math.abs(m[k]-fin[0][k])<1e-8,`cadence ${k}`);
for(const m of fin)check(Math.abs(m.mouille-fin[0].mouille)<.0001,'mouillage stable malgré clamps');
const orages=[];
for(const hz of [30,60,120]){const S={};for(let i=0;i<61.3*hz;i++)M.avancer(S,1/hz);check(S.meteo.eclair>0&&S.meteo.eclair<1,'éclair orage visible puis décroissant');orages.push(S.meteo)}
for(const m of orages)for(const k of ['eclair','prochainEclair'])check(Math.abs(m[k]-orages[0][k])<1e-8,`orage stable ${k}`);
const old={meteo:{t:1,phase:'clair',tp:1,pluie:0,nuage:.12,eclair:0,prochainEclair:0}};
M.avancer(old,1/60);check(Number.isFinite(old.meteo.mouille)&&old.meteo.phase==='clair','ancien état accepté');
const after=JSON.stringify(old);for(const dt of [0,-1,NaN,Infinity])M.avancer(old,dt);check(JSON.stringify(old)===after,'pas invalide ignoré');
function surface(w=1280,h=720){
 const traces=[],styles=[];let point=null,strokes=0;
 const ctx={setTransform(){},clearRect(){traces.length=styles.length=0;strokes=0},beginPath(){},moveTo(x,y){point=[x,y]},lineTo(x,y){traces.push([...point,x,y])},stroke(){strokes++;styles.push([this.lineWidth,this.strokeStyle,this.globalAlpha])}};
 const canvas={clientWidth:w,clientHeight:h,width:0,height:0,getContext:()=>ctx};
 return {canvas,ctx,traces,styles,get strokes(){return strokes}};
}
const results=[];
for(const hz of [30,60,120]){
 const s=surface(),p=pluieMesuree(M, s.canvas);let m={t:12,pluie:1,nuage:1,eclair:0};
 const cam={pos:[0,1.2,0],yaw:0,pitch:-.02,roll:.02,fov:60};p.dessiner(m,cam,1/hz,{cockpit:true,dpr:2});
 for(let i=1;i<=hz;i++){m.t=12+i/hz;cam.pos=[i/hz*2,1.2,-i/hz*20];p.dessiner(m,cam,1/hz,{cockpit:true,dpr:2})}
 check(p.stats.visibles>8&&p.stats.visibles<840,`${hz}Hz gouttes projetées`);
 check(s.strokes<=3&&s.strokes>0,'au plus 3 lots');
 // 1280 × 720 à dpr 2 : borné à 1,5, soit 1920 × 1080 = 2,07 Mpx, au-delà du plafond de 2 Mpx commun avec la
 // visière ; la toile descend donc à la plus grande définition sous le plafond, aux proportions de la taille CSS.
 const k=Math.sqrt(M.MAX_PIXELS/(1280*720));
 check(s.canvas.width===Math.floor(1280*k)&&s.canvas.height===Math.floor(720*k)&&s.canvas.width*s.canvas.height<=M.MAX_PIXELS,'DPR borné à 1,5, plafond de 2 Mpx et taille CSS respectée');
 check(s.traces.every(v=>v.every(Number.isFinite)&&Math.hypot(v[2]-v[0],v[3]-v[1])<=18 * 1.30 + .0001),'traits finis et longueur bornée');
 // L'opacité des lots passe désormais par globalAlpha, la couleur restant une chaîne constante.
 check(s.styles.every(v=>[1.25,1,.75].includes(v[0])&&v[1]==='rgb(190,210,225)'&&Math.abs(v[2]-({1.25:.49,1:.42,.75:.31}[v[0]]))<1e-8),'traits fins et translucides');
 const before=JSON.stringify(s.traces);p.dessiner(m,cam,0,{cockpit:true,dpr:2});check(JSON.stringify(s.traces)===before,'pause garde projection/traînée exactes');
 results.push(s.traces.map(v=>v.map(n=>Math.round(n*1000)/1000)));
 cam.yaw=.7;p.dessiner(m,cam,0,{cockpit:true});check(JSON.stringify(s.traces)!==before,'orientation caméra change projection');
 cam.pos=[10000,2000,-10000];p.dessiner(m,cam,1/hz,{cockpit:true});check(s.traces.every(v=>v.every(Number.isFinite)),'coupe/teleport sans traits infinis');
 m.pluie=0;p.dessiner(m,cam,1/hz);check(p.stats.visibles===0&&s.traces.length===0&&s.strokes===0,'temps sec transparent sans traits');
 s.canvas.clientWidth=390;s.canvas.clientHeight=844;m.pluie=1;p.dessiner(m,cam,1/hz,{dpr:3});check(s.canvas.width===585&&s.canvas.height===1266,'portrait resize correct');
}
assert.deepEqual(results[0],results[1]);assert.deepEqual(results[0],results[2]);controles+=2;
const a=M.ambiance({pluie:1,nuage:1,eclair:1,mouille:.8,ventX:2,ventZ:.3});
check(a.pluie===.72&&a.nuage===.86&&a.eclair===.3&&a.mouille===.8,'contrat ambiance borné et mouillage pour renderer');
// Exécuter le raccord courant : le véhicule filmé est désormais nécessaire pour
// la vitesse et l'exclusion de ses propres embruns, y compris après un changement
// de plan. Des sentinelles distinctes détectent aussi un mauvais tampon ou des ms.
const appelsOverlay = source.match(/^\s*dessinerMeteo\([^\n]+;/gm) || [];
check(appelsOverlay.length === 1, 'un raccord de rendu météo par vue');
const overlay = { S: {}, dtImage: 1/60, dureeImage: 1000/60, cam: {}, vue: 'cockpit', P: {}, suivie: {} };
let argumentsOverlay;
overlay.dessinerMeteo = (...args) => { argumentsOverlay = args; };
vm.runInNewContext(appelsOverlay[0], overlay);
check(argumentsOverlay.length === 6 && argumentsOverlay.every((v, i) =>
  v === [overlay.S, overlay.dtImage, overlay.cam, overlay.vue, overlay.P, overlay.suivie][i]),
  'overlay reçoit secondes, caméra rendue, profil courant et véhicule filmé');
// Exécuter les vrais appels de rendu avec une frontière instrumentée : le tampon
// de météo et les sources de sillage doivent être communs à la scène et aux miroirs.
const appelsRendu=[],rendu={draw:(cam,objets,fx)=>appelsRendu.push(fx)};
const contexte={B,S:{lumiere:1,sillage:{sources:[{id:0}]},modeles:[{vehicule:'monoplace'},{vehicule:'205'}]},meteo:{pluie:1,nuage:1,eclair:0,mouille:.8,ventX:2,ventZ:.3},
  cam:{},camR:{},ps:{},suivie:{id:1},vue:'cockpit',sortie:[],objets:[],rendu,retro:{rendu},horlogeReelle:2,
  P:{rendu:{msaa:4,shadowMapScale:2},palier:'medium',qualite:'medium'},avecOmbres:()=>true,avecReflets:()=>false,
  haloInt:true,lampes:[],dureeImage:16,eclair:0,scene:{decor:{tunnelLampes:[]},index:0},
  // locales du chemin d'image lu par la ligne rendu.draw : scène sans visibilité ni enrichissement,
  // profil sans optimisations → fovea null, opt par défaut, vis et couverture absents.
  vis:undefined,opt:{foveal:true,raycast:true},fovea:null,couverture:undefined,masquePrairie:undefined,
  foveaRetro:new Float32Array([.5,.5,.26,.82]),
  G:{},i:0,dtImage:1/60,dtGlace:1/30,lampesTunnel:()=>[],oeilGlace:()=>1,ombresVue:{},planGlaces:{},optionsVisibilite:{},verrePourVue:()=>null,
  // filet du chemin d'image (jeu.js) : le tampon manquant naît ici et compte comme création tardive
  tardives:[],creationTardive(nom,valeur){contexte.tardives.push(nom);return valeur;}};
const preparation=source.match(/^\s*S\.ambianceImage = B\.meteo\.ambiance\([^\n]+;/m)?.[0];
check(!!preparation,'préparation de l’ambiance par image');
vm.runInNewContext(preparation,contexte);
const tampon=contexte.S.ambianceImage;
contexte.peindreGlacesPlanifiees=(...args)=>{contexte.ambiance=args[5];};
const passageMiroirs=source.match(/^\s*peindreGlacesPlanifiees\(S, planGlaces, cam, ps, sortie, [^\n]+;/m)?.[0];
check(!!passageMiroirs,'passage de production vers les miroirs');
vm.runInNewContext(passageMiroirs,contexte);
const appelVue=source.match(/^\s*rendu\.draw\(cam, sortie, [^\n]+;/m)?.[0];
const debutOmbre=source.indexOf('      const profilOmbrePluie = ');
const dessinerVue='{'+source.slice(debutOmbre,source.indexOf(appelVue)+appelVue.length)+'}';
Object.assign(contexte,{ferroviewScene:null,session:contexte.S,reglages:{ombres:'profil',anticrenelage:'profil'},precipitationsNeige:()=>false});
// 0.2.512 (15/12/2026) : l'ombre de pluie est un allègement automatique (jeu.js, allegementActif) ; actif hors Maximale.
contexte.allegementActif=()=>true;
rendu.stats={backend:'webgpu'};
const debutGlace=source.indexOf('    const effetsGlace = ');
const finGlace=source.indexOf('    if (B.mesures.actif)',debutGlace);
check(!!dessinerVue && debutGlace>=0 && finGlace>debutGlace,'appels de production disponibles');
vm.runInNewContext(dessinerVue,contexte);
const dessinerGlace='{'+source.slice(debutGlace,finGlace)+'}';
let copies=0,directes=0;
contexte.G.surfaces=[{draw(cam,objets,fx){directes++;rendu.draw(cam,objets,fx);}}];
vm.runInNewContext(dessinerGlace,contexte);
contexte.G.surfaces=[{present(){copies++;}}];
vm.runInNewContext(dessinerGlace,contexte);
check(directes===1 && copies===1,'présentation directe et copie de repli exercées');
check(appelsRendu[0].prepassOpaqueOverlay===true && appelsRendu.slice(1).every(fx=>!fx.prepassOpaqueOverlay),'prépasse du cockpit réservée à la vue principale');
check(appelsRendu.length===3&&appelsRendu.every(fx=>fx.weather===tampon&&fx.windSources===contexte.S.sillage.sources),'même ambiance et sillage dans la scène et les deux chemins de miroir');
for(const [id,vue,palier] of [[0,'cockpit','medium'],[1,'poursuite','medium'],[1,'cockpit','high'],[1,'cockpit','low']]){
  contexte.suivie.id=id;contexte.vue=vue;contexte.P.palier=palier;
  vm.runInNewContext(dessinerVue,contexte);
  check(appelsRendu.at(-1).prepassOpaqueOverlay===(vue==='cockpit'),'prépasse selon la vue, pour les deux véhicules et tous les paliers');
}
// 0.2.512 (15/12/2026) : sous une pluie soutenue l'ombre se simplifie avec l'allègement ; sans lui (Maximale), atlas et
// intervalle du profil restent.
check(contexte.S.ombrePluie===true&&appelsRendu.at(-1).shadowMapScale===1,'pluie soutenue : ombre simplifiée avec l’allègement');
contexte.allegementActif=()=>false;vm.runInNewContext(dessinerVue,contexte);
check(contexte.S.ombrePluie===false&&appelsRendu.at(-1).shadowMapScale===2&&appelsRendu.at(-1).sunShadowInterval===0,'sans allègement, la pluie ne simplifie plus l’ombre');
contexte.allegementActif=()=>true;
contexte.meteo.pluie=0;vm.runInNewContext(preparation,contexte);
check(contexte.S.ambianceImage===tampon&&tampon.pluie<.72,'tampon conservé et actualisé à l’image suivante');
check(contexte.tardives.length===1&&contexte.tardives[0]==='ambiance','tampon né une seule fois, compté comme création tardive');
console.log(`météo : ${controles} contrôles horloge, pause, projection, profondeur, paramètres et cadence tenus`);
