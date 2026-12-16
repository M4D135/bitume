// Caméras de production, vraies cotes de la 126 CK et réglages persistés.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {test} from 'node:test';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
require('../src/son.js');
require('../src/ombres.js');
for (const f of ['graphismes','pneus','ambiance','saisons','chaussee','meteo','conditions-course','cadence','menu-arcade','championnat',
  'camera-transition','carene','main','ferro/vehicle-dynamics','usure-pneus','conduite','voiture']) require('../src/' + f + '.js');
const B = globalThis.BITUME, source = readFileSync(new URL('../src/jeu.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
function bloc(a,b) { const i=source.indexOf(a), j=source.indexOf(b,i); assert(i>=0 && j>i); return source.slice(i,j); }
function extraire(nom) {
  const i=source.indexOf('  function '+nom+'('); assert(i>=0,nom); let j=source.indexOf('{',i), n=1;
  for(j++;n;j++){if(source[j]==='{')n++;else if(source[j]==='}')n--;assert(j<source.length);}
  return source.slice(i,j);
}
const ligne = nom => {const m=source.match(new RegExp('^  const '+nom+' = [^\\n]+;', 'm'));assert(m,nom);return m[0];};
const vues = ['aileron-avant','nez','cockpit','arceau','poursuite-proche','poursuite'];
const CATALOGUE = vm.runInNewContext(source.match(/const CATALOGUE = (\[[\s\S]*?\n  \]);/)[1]);
const prefs = new Function('B','prefs',`
  let session=null,ecran='titre';const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),matchMedia=()=>({matches:false}),setTimeout=()=>0;
  const stock={'bitume.reglages':JSON.stringify(prefs)},localStorage={getItem:k=>stock[k]||null,setItem:(k,v)=>{stock[k]=v}};
  const CATALOGUE = ${JSON.stringify(CATALOGUE)};
  ${bloc('  function initialiserChoixPneus(', '  function choixPneusLocaux(')}
  ${bloc('  function lireStock(', '  // records et fantômes')}
  return {reglages,sauver:sauverReglages,stock};
`);
const fabriquer = new Function('B','reglages','session',`
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),angle=a=>Math.atan2(Math.sin(a),Math.cos(a)),PORTEE_VUE=6000;
  const estTactile=false,canvas={clientWidth:1280,clientHeight:720},scene={decor:{sol:()=>0}};
  const retro={echec:false},cameraEssai=null,profilDe=()=>({effets:{retroImages:true}});let sauvegardes=0;
  const sauverReglages=()=>{sauvegardes++};
  ${['VUES_COURSE','INCLINAISON_COCKPIT','CAMERAS_DEMO','PS_PILOTE','ETAT_SUIVI_PILOTE'].map(ligne).join('\n')}
  ${bloc('  const ANCRAGES_CAMERAS =', '  function cameraEmbarquee(')}
  ${['champCockpit','cameraCockpit','champAdapte','cameraEmbarquee','cameraPoursuite','cameraDemo','retroVoulu',
    'reglerVue','changerVue','vueDehorsVoulue','pilotePisteDehors','posePilote','delaiResultatsAbandon'].map(extraire).join('\n')}
  return {cockpit:cameraCockpit,embarquee:cameraEmbarquee,poursuite:cameraPoursuite,demo:cameraDemo,retro:retroVoulu,
    cycle:changerVue,choisir:reglerVue,canvas,ancrages:ANCRAGES_CAMERAS,etatPilote:ETAT_SUIVI_PILOTE,
    vueDehors:vueDehorsVoulue,pilotePisteDehors,posePilote,delai:delaiResultatsAbandon,
    get sauvegardes(){return sauvegardes;},get vuesDemo(){return [...CAMERAS_DEMO];}};
`);
function jeu(options={}) {
  const reglages={vue:'cockpit',vue2:'poursuite',champ:70,secousses:0,retro:'oui',...options};
  const S={type:'course',camCap:null}; S.vueJ2=Object.assign(Object.create(S),{camCap:null});
  return {reglages,S,api:fabriquer(B,reglages,S)};
}
const pose={x:0,y:0,z:0,cap:0,tangage:0,roulis:0};
const etat={v:0,alat:0,along:0,volant:0,surface:'route'};

test('les choix anciens et les six nouveaux choix survivent au stockage sans migration du champ',()=>{
  for(const vue of vues)for(const vue2 of vues){const p=prefs(B,{vue,vue2,champ:83,champRevu:true});
    assert.equal(p.reglages.vue,vue);assert.equal(p.reglages.vue2,vue2);assert.equal(p.reglages.champ,83);
    p.sauver();const stock=JSON.parse(p.stock['bitume.reglages']);assert.equal(stock.vue,vue);assert.equal(stock.vue2,vue2);}
  assert.equal(prefs(B,{}).reglages.vue,'cockpit');assert.equal(prefs(B,{}).reglages.vue2,'poursuite');
  const invalide=prefs(B,{vue:'inconnue',vue2:'ancienne-faute'}).reglages;
  assert.equal(invalide.vue,'cockpit');assert.equal(invalide.vue2,'poursuite');
});
test('un cycle complet et un choix direct changent seulement le joueur concerné',()=>{
  const {api,reglages,S}=jeu();S.camCap=.7;S.vueJ2.camCap=1.1;
  const idx0 = vues.indexOf('cockpit');
  for(const vue of vues.slice(idx0+1).concat(vues.slice(0,idx0+1))){api.cycle();assert.equal(reglages.vue,vue);assert.equal(reglages.vue2,'poursuite');assert.equal(S.vueJ2.camCap,1.1);}
  api.cycle(1);assert.equal(reglages.vue2,'aileron-avant');assert.equal(reglages.vue,'cockpit');
  assert(api.choisir(1,'nez'));assert.equal(reglages.vue2,'nez');assert.equal(api.sauvegardes,8);
  assert(!api.choisir(0,'tele'));assert.equal(reglages.vue,'cockpit');assert.equal(api.sauvegardes,8);
});
test('changer la vue d’un pilote laisse la transition des autres à son point de départ',()=>{
  const {api,S,reglages}=jeu({secousses:.5,vue3:'poursuite',vue4:'poursuite'});
  S.champsFaune=[];S.camTransition=B.cameraTransition.creer();S.etatOmbres=B.ombres.creer();
  const creer=new Function('B','S','reglages',`
    const i=0, joueursLocauxVoitures=[0,1,2,3].map(id=>({id})), course={voitures:joueursLocauxVoitures};
    const graine32=v=>v, creerVisibiliteActeurs=()=>({});
    ${bloc('      const creerVue = n =>','      S.vueJ2 = creerVue(1);')}
    return creerVue;
  `)(B,S,reglages);
  const vuesJoueurs=S.vuesJoueurs=[S,creer(1),creer(2),creer(3)];
  assert.equal(new Set(vuesJoueurs.map(v=>v.etatOmbres)).size,4);
  for(const [n,V] of vuesJoueurs.entries())V.camera={pos:[10*n,2,0],yaw:0,fov:64};
  for(const n of [1,3,2,0]){
    api.cycle(n);
    assert.deepEqual(vuesJoueurs.map(V=>V.camTransition.actif),vuesJoueurs.map((_,k)=>k===n));
    assert.deepEqual(vuesJoueurs[n].camTransition.de.pos,[10*n,2,0]);
    vuesJoueurs[n].camTransition.actif=false;
  }
});
test('les six cadrages ont les mêmes noms et le même ordre dans chaque menu',()=>{
  const noms = ['Aileron avant','Capot','Pilote','Derrière le pilote','Poursuite proche','Poursuite éloignée'];
  const choix = vues.map((vue,i)=>[vue,noms[i]]);
  for(const nom of ['vue','vue2','vuePret','vuePret2']){
    const radios = new RegExp('name="'+nom+'" value="([^"]+)"><span>([^<]+)</span>', 'g');
    assert.deepEqual([...html.matchAll(radios)].map(m=>m.slice(1)),choix,nom);
  }
  for(const nom of ['vueDepart','vueDepart2','vueDepart3','vueDepart4']){
    const select=html.match(new RegExp('<select[^>]+name="'+nom+'"[^>]*>([\\s\\S]*?)</select>'));assert(select,nom);
    assert.deepEqual([...select[1].matchAll(/value="([^"]+)">([^<]+)<\/option>/g)].map(m=>m.slice(1)),choix,nom);
  }
});
test('la 126 CK garde les six vues pour chaque joueur, même après rechargement',()=>{
  for (const vehicule of ['monoplace']) {
    const cles=['vue','vue2','vue3','vue4'];
    const {api,S,reglages} = jeu({vehicule,...Object.fromEntries(cles.map(c=>[c,'poursuite']))});
    S.vuesJoueurs=[S,S.vueJ2,{},{}];
    for (const [n,cle] of cles.entries()) for (const vue of vues) {
      api.cycle(n);
      assert.deepEqual(cles.map(c=>reglages[c]),cles.map(c=>c===cle?vue:'poursuite'));
      const p=prefs(B,reglages); p.sauver();
      assert.equal(prefs(B,JSON.parse(p.stock['bitume.reglages'])).reglages[cle],vue);
    }
  }
  const {reglages}=prefs(B,{vue:'tele',vue2:'arriere',vue3:'orbite',vue4:'roue'});
  assert.deepEqual([reglages.vue,reglages.vue2,reglages.vue3,reglages.vue4],['cockpit','poursuite','poursuite','poursuite']);
});
test('le bouton tactile cycle J1 avec un véritable événement DOM',()=>{
  const {api,reglages}=jeu({vue:'poursuite',vue2:'cockpit'}), bouton=new EventTarget();
  const ecouteur=source.match(/^    \$\('t-vue'\)\.addEventListener\([^\n]+;/m);
  assert(ecouteur);
  new Function('$','changerVue',ecouteur[0])(id=>id==='t-vue'?bouton:null,api.cycle);
  for(const vue of vues){bouton.dispatchEvent(new Event('click'));assert.equal(reglages.vue,vue);assert.equal(reglages.vue2,'cockpit');}
});
test('supports embarqués hors de la coque, portés par la vraie attitude avec modèle inchangé',()=>{
  const {api,S}=jeu(), geometrie=JSON.stringify([B.voiture.OEIL,B.voiture.POSTE_126CK,B.voiture.ARRIERE_126CK,B.voiture.FORMES]);
  const p={x:23,y:8,z:-17,cap:.71,tangage:.18,roulis:-.24},M=B.voiture.attitude(p.cap,p.tangage,p.roulis);
  assert(api.ancrages.arceau.p[0]<B.voiture.ARRIERE_126CK.arceauX);assert(api.ancrages.arceau.p[1]>1.05);
  const [xNez,yNez,zNez]=api.ancrages.nez.p;
  assert(xNez >= .98 && xNez < B.voiture.ROUES[0].x && yNez > B.voiture.POSTE_126CK.planche[1] + .20 && zNez === 0, 'le support laisse passer le regard au-dessus de la planche et de la tôle du nez');
  assert(api.ancrages['aileron-avant'].p[0]>B.voiture.ROUES[0].x+B.voiture.ROUES[0].r);
  assert(api.ancrages['aileron-avant'].p[2]>.46, 'support hors du nez');
  for(const vue of ['arceau','nez','aileron-avant']){
    const cam=api.embarquee(p,{...etat,v:75},vue),q=B.voiture.mul(M,api.ancrages[vue].p);
    assert.deepEqual(cam.pos,[p.x+q[0],p.y+q[1],p.z+q[2]]);assert.equal(cam.roll,-p.roulis);
    assert(cam.pos.concat(cam.yaw,cam.pitch,cam.fov).every(Number.isFinite));
  }
  // Mission Spark 10/12 : l'œil du siège est avancé de 3 cm devant OEIL (l'ancre anatomique OEIL ne bouge pas).
  const cam=api.cockpit(S,pose,etat,0,1/60);
  assert.deepEqual(cam.pos,B.voiture.OEIL.map((v,k)=>k===0?v+.03:v));assert(Math.abs(cam.fov-70)<1e-10);
  assert.equal(JSON.stringify([B.voiture.OEIL,B.voiture.POSTE_126CK,B.voiture.ARRIERE_126CK,B.voiture.FORMES]),geometrie);
});
test('les deux poursuites restent distinctes, l’ancien cadre et le format partagé sont conservés',()=>{
  const {api,S}=jeu();const loin=api.poursuite(S,pose,etat,0),pres=api.poursuite(S,pose,etat,0,'poursuite-proche');
  assert.deepEqual(loin.pos,[-7.4,2.45,0]);assert.deepEqual(pres.pos,[-4.65,1.65,0]);assert.equal(loin.fov,64);
  S.type='duo';api.canvas.clientWidth=640;api.canvas.clientHeight=720;
  const a=api.poursuite(S,pose,etat,0),b=api.poursuite(S.vueJ2,pose,etat,0,'poursuite-proche');
  assert(a.fov>loin.fov && b.fov>pres.fov);assert.equal(S.camCap,0);assert.equal(S.vueJ2.camCap,0);
});
test('poursuite vivante : ressort à l’accélération et au freinage, champ avec la vitesse, glisse, à-coups ; fixe à zéro',()=>{
  const dist=(c,p=pose)=>Math.hypot(c.pos[0]-p.x,c.pos[2]-p.z);
  const rouler=(api,S,e,secondes,dt=1/60,p=pose,vue)=>{let c;for(let k=0;k<Math.round(secondes/dt);k++)c=api.poursuite(S,p,e,dt,vue);return c;};
  // secousses à zéro (mouvement réduit du système) : l'ancien cadre fixe, même en pleine accélération
  {const {api,S}=jeu({secousses:0});const c=rouler(api,S,{...etat,v:70,along:14,alat:18,beta:.3,rapport:5},2);
    assert.deepEqual(c.pos.map(x=>+x.toFixed(9)),[-7.4,2.45,0]);assert.equal(c.roll,0);assert.equal(S.camCap,0);}
  const {api,S}=jeu({secousses:.5});
  const base=dist(rouler(api,S,{...etat,v:40,rapport:4},2));
  assert(Math.abs(base-7.4*1.033)<.05,'distance de croisière '+base);
  const loin=dist(rouler(api,S,{...etat,v:40,along:14,rapport:4},1));
  assert(loin>base+.6,'l’accélération n’éloigne pas la caméra : '+loin);
  const pres=dist(rouler(api,S,{...etat,v:40,along:-24,rapport:4},1));
  assert(pres<base-.6,'le freinage ne rapproche pas la caméra : '+pres);
  // champ : s'ouvre avec la vitesse
  const lent=rouler(api,S,{...etat,v:10,rapport:2},2).fov,vite=rouler(api,S,{...etat,v:85,rapport:6},2).fov;
  assert(vite-lent>12,'champ '+lent+' → '+vite);assert(vite<=92);
  // glisse : le cap tiré vers la trajectoire (caisse − angle de dérive)
  rouler(api,S,{...etat,v:40,beta:.3,rapport:4},2);assert(S.camCap<-.12&&S.camCap>-.2,'cap en dérive '+S.camCap);
  rouler(api,S,{...etat,v:40,rapport:4},3);assert(Math.abs(S.camCap)<.01);
  // rapport passé : la voiture bondit, la caméra recule un instant puis revient
  const avant=dist(rouler(api,S,{...etat,v:40,rapport:4},1));let pire=0;
  for(let k=0;k<30;k++)pire=Math.max(pire,dist(api.poursuite(S,pose,{...etat,v:40,rapport:5},1/60)));
  assert(pire>avant+.03,'aucun à-coup au passage de rapport');
  assert(Math.abs(dist(rouler(api,S,{...etat,v:40,rapport:5},2))-avant)<.01,'la caméra ne revient pas');
  // virage : déport vers l'extérieur et léger roulis, bornés
  const v1=rouler(api,S,{...etat,v:40,alat:24,rapport:4},1);assert(v1.pos[2]<-.4&&Math.abs(v1.roll)<.06);
  // la seconde vue garde ses propres ressorts
  rouler(api,S.vueJ2,{...etat,v:10,rapport:2},1);
  assert(Object.prototype.hasOwnProperty.call(S.vueJ2,'dynPoursuite')&&S.vueJ2.dynPoursuite!==S.dynPoursuite);
  const d2=S.vueJ2.dynPoursuite.d;rouler(api,S,{...etat,v:80,along:14,rapport:6},1);assert.equal(S.vueJ2.dynPoursuite.d,d2);
  // stabilité : commandes au hasard, cadences irrégulières, jamais de valeur folle
  let g=12345;const h=()=>(g=(g*1103515245+12345)>>>0)/4294967296;
  for(let k=0;k<4000;k++){const e={...etat,v:h()*95,along:(h()*2-1)*30,alat:(h()*2-1)*35,beta:(h()*2-1)*.6,rapport:1+Math.floor(h()*6),
      surface:h()<.1?'vibreur':'route',turbo:{reste:h()<.02?1:0}},p={...pose,y:(h()*2-1)*.3,roulis:(h()*2-1)*.2};
    const c=api.poursuite(S,p,e,1/(30+h()*114),k%2?'poursuite':'poursuite-proche');
    assert(c.pos.concat(c.yaw,c.pitch,c.roll,c.fov).every(Number.isFinite));assert(dist(c,p)>2.5&&dist(c,p)<11,'distance '+dist(c,p));
    assert(c.fov>=40&&c.fov<=92&&Math.abs(c.roll)<.12&&Math.abs(c.pitch)<.6);}
});
test('glaces réelles seulement dans le cockpit et la T-cam avant ; plans démo préservés',()=>{
  const {api,S}=jeu();for(const vue of vues)assert.equal(api.retro(S,vue),vue==='cockpit'||vue==='arceau');
  S.regardArriere=true;for(const vue of vues)assert(!api.retro(S,vue));
  assert.deepEqual(api.vuesDemo,['roue','aileron','arriere','travelling','orbite']);
  const cam=api.demo({tRendu:0},pose,{vue:'aileron',debut:0});assert.deepEqual(cam.pos,[-.66,1.17,0]);
});

// ---------------------------------------------------------------- mission X3 (10/12/2026) : éjection en piste
test('éjection en piste : les vues de bord passent dehors et suivent le pilote',()=>{
  const {api,S}=jeu();
  // sans module ni scène, les vues restent dedans
  assert(!api.vueDehors(S,'cockpit',0));assert(!api.pilotePisteDehors(S,0));
  const precedent=B.pilotePiste;
  B.pilotePiste={position:()=>[10,1,20],cap:()=>1.2,auBasCote:()=>false};
  try{
    S.pilotePiste={piloteDehors:0};
    assert(api.vueDehors(S,'cockpit',0),'le cockpit passe dehors');
    for(const vue of ['arceau','nez','aileron-avant'])assert(api.vueDehors(S,vue,0),vue+' : support embarqué, dehors aussi');
    for(const vue of ['poursuite','poursuite-proche','tele'])assert(!api.vueDehors(S,vue,0),vue+' : déjà une vue de l\'extérieur');
    assert(!api.vueDehors(S,'cockpit',1),'l\'autre voiture reste dedans');
    // la pose du pilote vient du module ; sans position (pas encore sorti), la caméra reste sur la voiture
    const ps=api.posePilote(S,0);
    assert.deepEqual([ps.x,ps.y,ps.z],[10,1,20]);assert.equal(ps.cap,1.2);
    B.pilotePiste={position:()=>null,cap:()=>1.2};
    assert.equal(api.posePilote(S,0),null,'sans position : pas de suivi');
    B.pilotePiste=undefined;delete S.pilotePiste;
    assert.equal(api.posePilote(S,0),null);assert(!api.vueDehors(S,'cockpit',0));
  }finally{if(precedent===undefined)delete B.pilotePiste;else B.pilotePiste=precedent;}
});
test('la poursuite suit le pilote éjecté : derrière lui, à distance close, hauteur et champ tenus',()=>{
  const {api,S}=jeu({secousses:0});
  const ps={x:30,y:2,z:-12,cap:.7,tangage:0,roulis:0};
  let cam;for(let k=0;k<240;k++)cam=api.poursuite(S,ps,api.etatPilote,1/60,'poursuite-proche');
  const dH=Math.hypot(cam.pos[0]-ps.x,cam.pos[2]-ps.z);
  assert(Math.abs(dH-4.65)<.05,'distance de suivi '+dH);
  const devant=(cam.pos[0]-ps.x)*Math.cos(ps.cap)+(cam.pos[2]-ps.z)*Math.sin(ps.cap);
  assert(devant< -4,'la caméra est derrière le pilote : '+devant);
  assert(Math.abs(cam.pos[1]-(ps.y+1.65))<.05,'hauteur de caméra '+cam.pos[1]);
  assert(Number.isFinite(cam.fov)&&cam.fov>=40&&cam.fov<=92,'champ '+cam.fov);
  const dyaw=cam.yaw-(ps.cap+Math.PI/2),ecartYaw=Math.abs(Math.atan2(Math.sin(dyaw),Math.cos(dyaw)));
  assert(ecartYaw<.02,'la caméra regarde où va le pilote : '+ecartYaw);
});
test('écran partagé : seul l’écran touché passe dehors, l’autre continue la course ; le box est conservé',()=>{
  const {api,S}=jeu();
  const J2=Object.assign(Object.create(S),{camCap:null});   // comme creerVue : hérite de la séance
  S.pilotePiste={piloteDehors:1};
  assert(api.vueDehors(S,'cockpit',1),'l\'écran du pilote éjecté passe dehors');
  assert(!api.vueDehors(S,'cockpit',0),'l\'autre écran continue la course');
  assert(!api.vueDehors(J2,'cockpit',0));
  assert(api.pilotePisteDehors(J2,1),'la scène est lue par héritage, comme au box');
  delete S.pilotePiste;
  S.equipeStands={piloteDehors:0};
  assert(api.vueDehors(S,'cockpit',0),'le box garde exactement son comportement');
  assert(!api.vueDehors(S,'cockpit',1));
  delete S.equipeStands;
});
test('résultats après éjection fatale : au bas-côté, 6 s au plus tard, Entrée pour passer ; 3 s sinon',()=>{
  const {api,S}=jeu();
  const j={id:0,abandon:true,causeAbandon:'explosion',tAbandon:100};
  S.course={horloge:100};
  const precedent=B.pilotePiste;let auBasCote=false;
  B.pilotePiste={auBasCote:()=>auBasCote};S.pilotePiste={};
  try{
    S.course.horloge=105.9;assert(!api.delai(S,j),'5,9 s : attend le bas-côté');
    S.course.horloge=106;assert(api.delai(S,j),'6 s : au plus tard');
    auBasCote=true;S.course.horloge=101;assert(api.delai(S,j),'le bas-côté atteint ouvre plus tôt');
    auBasCote=false;S.passerResultats=true;assert(api.delai(S,j),'la touche de passage ouvre');
    S.passerResultats=false;
    const autre={id:0,abandon:true,causeAbandon:null,tAbandon:100};
    S.course.horloge=102.9;assert(!api.delai(S,autre),'abandon ordinaire : 2,9 s non');
    S.course.horloge=103;assert(api.delai(S,autre),'abandon ordinaire : 3 s comme avant');
  }finally{S.passerResultats=false;delete S.pilotePiste;if(precedent===undefined)delete B.pilotePiste;else B.pilotePiste=precedent;}
});
