// node tools/qualification/arbres-circuits.mjs HTML SORTIE [rapport.json témoin] [ids de circuits séparés par des virgules] [famille exigée pour un circuit]
// Captures du vrai cockpit et des arbres en place. Playwright local ou CODEX_PRIMARY_RUNTIME_NODE_MODULES,
// Chrome via BITUME_CHROMIUM ou CHROME. JPEG compacts, compteurs de la dernière image et poses rejouables.
// BITUME_EMPREINTE_IMAGE=oui ajoute une empreinte RGBA du rendu principal avant composition HTML.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {horlogeCapture,attendreDemarrage} from '../controle-visuel.mjs';
import {installerPassageDetectionBanc} from './banc-detection.mjs';

const [fichier,dossier,reference,filtre,famille]=process.argv.slice(2);
assert(fichier && dossier,'Indiquer le HTML et le dossier de sortie');
const html=resolve(fichier),destination=resolve(dossier);
const avant=reference && reference!=='-'?JSON.parse(readFileSync(reference)):null;
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/playwright':'playwright');
const browser=await chromium.launch({executablePath:process.env.BITUME_CHROMIUM||process.env.CHROME,headless:true,args:['--enable-gpu','--disable-gpu-watchdog']});
mkdirSync(destination,{recursive:true});
const saisonDemandee=process.env.BITUME_SAISON||'ete';
const rapport={html:basename(html),sha256:createHash('sha256').update(readFileSync(html)).digest('hex'),temoin:avant?.sha256,
  resolution:[1120,700,1],conditions:`WebGL2, ${saisonDemandee}, soleil, jour, qualité Fine, F1, horloge rAF pilotée, vue cockpit puis deux caméras libres. Les compteurs couvrent toutes les passes de la dernière image.`,
  circuits:[],erreurs:[],saison:saisonDemandee};
const garder=()=>writeFileSync(join(destination,'rapport.json'),JSON.stringify(rapport,null,2)+'\n');
async function ouvrir(){
  const page=await browser.newPage({viewport:{width:1120,height:700},deviceScaleFactor:1});
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>rapport.erreurs.push(String(e)));
  page.on('console',e=>{if(e.type()==='error')rapport.erreurs.push(e.text());});
  await page.addInitScript(horlogeCapture(31));
  await page.addInitScript(installerPassageDetectionBanc);
  await page.goto(pathToFileURL(html).href+'?moteur=webgl2',{waitUntil:'domcontentloaded'});
  await attendreDemarrage(x=>page.evaluate(x),180000);
  return page;
}
const liste=['forets-du-pacifique','marseille','karst-et-lagon','sierra','nord-atlantique','route-des-cimes','larche','baikal','ovale-des-forges','grand-huit','sans-fin'];
function choisir({id,ancien,famille}){
  const J=BITUME_JEU,B=BITUME,S=J.session,c=S.c,d=S.sc.decor;
  const preference=famille||{'forets-du-pacifique':'feuillu','marseille':'pin','karst-et-lagon':'feuillu','sierra':'pin','nord-atlantique':'conifere','route-des-cimes':'conifere','larche':'alpin','baikal':'conifere','ovale-des-forges':'palmes','grand-huit':'feuillu','sans-fin':'feuillu'}[id];
  const disponibles=[];
  for(const l of (d.lotsHerbier||d.lots))for(const o of (l.objets||[])){
    const nom=o.shape;if(typeof nom!=='string')continue;
    const alpin=!!o.essenceAlpine||nom.startsWith('arbre-alpin-')&&!nom.includes('loin')&&!/-v\d+-/.test(nom),palme=/^alizes-palmes/.test(nom)&&!nom.includes('loin')&&o.s[0]>6;
    if(!(o.boisArbre||alpin||palme))continue;
    const fam=palme?'palmes':o.essenceAlpine?'alpin-'+o.essenceAlpine:alpin?nom.split('-').slice(1,3).join('-'):nom.match(/^arbre-([^-]+)/)?.[1];
    if(!fam||(!ancien&&famille&&fam!==famille))continue;
    const [x,y,z]=o.p,h=o.hauteurArbre??(palme?Math.max(7,y-d.sol(x,z)+1):o.s[1]);
    if(h<4)continue;
    disponibles.push({famille:fam,forme:nom,position:[...o.p],echelle:[...o.s],hauteur:h,sol:palme?y-h+1:y-h*.5});
  }
  if(!disponibles.length)throw Error('Aucun arbre individuel reconnu sur '+id);
  if(ancien){
    const t=ancien.sujet,p=t.position;
    const proche=disponibles.reduce((a,b)=>Math.hypot(b.position[0]-p[0],b.position[2]-p[2])<Math.hypot(a.position[0]-p[0],a.position[2]-p[2])?b:a);
    const ecart=Math.hypot(proche.position[0]-p[0],proche.position[2]-p[2]);
    // Les palmiers peuvent changer de maillage : le pied réel et le cadrage d'origine sont vérifiés séparément.
    if(ecart>1)throw Error('Sujet absent au repère '+id+' : pied reconnu à '+ecart.toFixed(2)+' m');
    return {...t,formeApres:proche.forme,familleApres:proche.famille,ecartAuSujet:ecart};
  }
  // Grille de la chaussée : seules les abscisses réellement proches d'un arbre sont examinées.
  const cases=new Map(),taille=44;
  for(let s=35;s<Math.min(c.longueur-38,id==='sans-fin'?820:Infinity);s+=12){
    const q=B.circuit.echantillon(c,s),cle=Math.floor(q.x/taille)+','+Math.floor(q.z/taille);
    if(!cases.has(cle))cases.set(cle,[]);cases.get(cle).push({s,x:q.x,y:q.y,z:q.z,tx:Math.cos(q.cap),tz:Math.sin(q.cap)});
  }
  const candidats=[];
  for(const t of disponibles){
    const [x,,z]=t.position,ix=Math.floor(x/taille),iz=Math.floor(z/taille);
    let meilleur=null;
    for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++)for(const p of cases.get(i+','+j)||[]){
      const dx=x-p.x,dz=z-p.z,avant=dx*p.tx+dz*p.tz,travers=-dx*p.tz+dz*p.tx;
      if(avant<16||avant>83||Math.abs(travers)/avant>.78||Math.abs(travers)<5)continue;
      const ratio=t.hauteur/Math.hypot(dx,dz),note=22*Math.abs(ratio-.43)+5*Math.abs(Math.abs(travers)/avant-.44)+18*Math.max(0,Math.abs((t.sol-p.y)/avant)-.32)+(t.famille.includes(preference)?0:28);
      if(!meilleur||note<meilleur.note)meilleur={note,s:p.s,route:[p.x,p.y+1.35,p.z]};
    }
    if(meilleur)candidats.push({...t,...meilleur});
  }
  candidats.sort((a,b)=>a.note-b.note);
  for(const t of candidats){
    const [x,,z]=t.position,dy=t.sol+t.hauteur*.62-t.route[1],dx=x-t.route[0],dz=z-t.route[2],dist=Math.hypot(dx,dy,dz);
    const hit=S.course.physique.world.raycast(t.route,[dx/dist,dy/dist,dz/dist],dist-2,{mask:3,staticOnly:true});
    if(!hit?.hit || hit.distance>=dist-2)return t;
  }
  throw Error('Aucun arbre cadrable depuis la piste sur '+id+' ('+candidats.length+' candidats)');
}
try {
  for(const id of liste.filter(v=>!filtre||filtre.split(',').includes(v))){
    const page=await ouvrir(),ancien=avant?.circuits.find(r=>r.id===id);
    try {
      await page.evaluate(async({id,saisonDemandee})=>{
        await FPhysX.init();
        const J=BITUME_JEU;
        J.pauseAuto=false;J.reglages.vehicule='monoplace';J.reglages.demo='non';
        // La séance ouverte restaure les réglages précédant reference() pendant son chargement.
        if(id==='sans-fin')Object.assign(J.reglages,{qualite:'high',meteo:'soleil',saison:saisonDemandee,moment:'jour',
          saisonMode:'manuel',meteoMode:'manuel',momentMode:'manuel',vue:'cockpit',retro:'non'});
        J.reference({circuit:Math.max(0,J.CATALOGUE.findIndex(c=>c.id===id)),graine:31,meteo:'sec',moment:'jour',saison:saisonDemandee,qualite:'high',vue:'cockpit',retro:'non',pilote:false,vitesse:0,depart:160});
        if(id==='sans-fin'){
          window.finPrepa=null;
          J.preparer({type:'sans-fin',conditions:{meteo:'soleil',moment:'jour',saison:saisonDemandee}}).then(()=>{window.finPrepa=true;}).catch(e=>{window.finPrepa=String(e);});
        }
      },{id,saisonDemandee});
      if(id==='sans-fin'){
        const limite=Date.now()+180000;
        while(!await page.evaluate(()=>window.finPrepa)&&Date.now()<limite){await page.evaluate(()=>__BITUME_CAPTURE.avancer(16));await page.waitForTimeout(20);}
        assert.equal(await page.evaluate(()=>window.finPrepa),true);
      }
      const sujet=await page.evaluate(choisir,{id,ancien,famille});
      const circuit=await page.evaluate(({s,id})=>{
        const J=BITUME_JEU,B=BITUME,S=J.session,c=S.c,co=S.course,j=co.joueur,e=j.etat;
        co.phase='course';co.feux.vert=true;co.temps=co.horloge=6;
        // La grille est décalée en arrière du pilote pour laisser la ligne de vue libre.
        for(const v of co.voitures){const e=v.etat,route=v===j?s:Math.max(0,s-90-v.id*9);e.s=route;e.d=v===j?0:e.d;e.v=0;e.psi=e.beta=e.omega=0;e.rapport=1;co.sAvant[v.id]=route;}
        B.physique.repositionner(co);J.avancer(1/40,false);J.public.visible=false;
        const gl=J.rendu.gl,r=gl.getExtension('WEBGL_debug_renderer_info');
        return {id,nom:id==='sans-fin'?'Route sans fin':J.CATALOGUE.find(k=>k.id===id).nom,
          vegetation:{reglage:J.reglages.vegetation,palier:S.sc.palier,qualite:S.sc.vegetationQualite},
          ref:S.reference,reglages:{vue:J.reglages.vue,qualite:J.reglages.qualite,saison:J.reglages.saison,meteo:J.reglages.meteo,moment:J.reglages.moment,phase:S.meteo?.phase,saisonLocale:S.saisonLocale?.id||S.nature?.saison?.id},semence:c.graine,fenetre:c.sansFinFenetre||null,render:gl.getParameter(r?r.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};
      },{s:sujet.s,id});
      assert.equal(circuit.reglages.qualite,'high');assert.equal(circuit.reglages.saison,saisonDemandee);
      assert.equal(circuit.reglages.phase,'clair');
      if(ancien){
        if(ancien.reglages.saison!==saisonDemandee){
          assert.deepEqual({...circuit.reglages,saison:ancien.reglages.saison,saisonLocale:ancien.reglages.saisonLocale},ancien.reglages);
        }else{
          assert.deepEqual(circuit.reglages,ancien.reglages);
        }
        assert.equal(circuit.semence,ancien.semence);
        assert.deepEqual(circuit.fenetre,ancien.fenetre);
      }
      circuit.sujet=sujet;circuit.vues=[];rapport.circuits.push(circuit);
      for(const nom of ['cockpit','contrechamp','detail']){
        const pose=await page.evaluate(({nom,t,poseAvant})=>{
          const J=BITUME_JEU,d=J.session.sc.decor;
          if(nom==='cockpit'){J.camera=null;return null;}
          if(poseAvant){J.camera=()=>poseAvant;return poseAvant;}
          const [x,,z]=t.position,[rx,,rz]=t.route,dist=Math.hypot(rx-x,rz-z);
          const ux=(rx-x)/dist,uz=(rz-z)/dist,detail=nom==='detail',palme=t.famille==='palmes';
          const recul=(detail?(palme?.88:.70):1.63)*t.hauteur;
          const cible=[x,t.sol+t.hauteur*(detail?(palme?.95:.70):.54),z];
          // Éviter qu’un autre houppier ou une construction masque le sujet depuis la caméra libre.
          const ecrans=[];
          for(const l of (d.lotsHerbier||d.lots))for(const o of (l.objets||[])){
            const [px,py,pz]=o.p||[];if(!Number.isFinite(px)||Math.hypot(px-x,pz-z)>recul+16)continue;
            if(Math.hypot(px-x,pz-z)<1)continue;
            const arbre=o.boisArbre||String(o.shape).startsWith('arbre-alpin-')||o.shape==='alizes-palmes';
            const mur=/^(box|cube|bevel)$/.test(o.shape)&&o.s[1]>2.5;
            if(!arbre&&!mur)continue;
            ecrans.push({x:px,y:py+(arbre?o.s[1]*.19:0),z:pz,r:Math.max(o.s[0],o.s[2])*(arbre?.37:.55),h:o.s[1]*(arbre?.32:.5)});
          }
          let p,meilleur=Infinity;
          for(const angle of (detail?[.28,-.45,.8,-1.2,1.65,-2,2.55,-2.8]:[-.56,.55,-1.1,1.3,-1.7,1.85,-2.35,2.8])){
            const dx=ux*Math.cos(angle)-uz*Math.sin(angle),dz=uz*Math.cos(angle)+ux*Math.sin(angle);
            const px=x+dx*recul,pz=z+dz*recul;
            const pos=[px,Math.max(d.sol(px,pz)+1.55,t.sol+t.hauteur*(detail?(palme?.7:.47):.20)),pz];
            const D=cible.map((v,k)=>v-pos[k]),long=Math.hypot(...D);
            let penalite=Math.abs(angle)*.10+Math.abs(pos[1]-(t.sol+t.hauteur*(detail?.53:.2)))/t.hauteur*.08;
            const obstacle=J.session.course.physique.world.raycast(pos,D.map(v=>v/long),long-2,{mask:3,staticOnly:true});
            if(obstacle?.hit)penalite+=20;
            for(const o of ecrans){
              const u=Math.min(1,Math.max(0,((o.x-px)*D[0]+(o.z-pz)*D[2])/(recul*recul)));
              const ecart=Math.hypot(o.x-(px+u*D[0]),o.z-(pz+u*D[2]));
              if(ecart<o.r+1&&Math.abs(o.y-(pos[1]+u*D[1]))<o.h+.6)penalite+=2+4*(1-u);
            }
            if(penalite<meilleur){
              meilleur=penalite;
              p={pos,yaw:Math.atan2(D[0],-D[2]),pitch:Math.atan2(D[1],Math.hypot(D[0],D[2])),fov:detail?44:49,roll:0};
            }
          }
          J.camera=()=>p;return p;
        },{nom,t:sujet,poseAvant:ancien?.vues.find(v=>v.nom===nom)?.pose});
        await page.evaluate(n=>{for(const id of ['hud','retroviseurs']){const e=document.getElementById(id);if(e)e.style.visibility=n==='cockpit'?'':'hidden';}},nom);
        // Pour une comparaison stricte du jeu, lire la dernière image au retour du draw,
        // avant composition des calques HTML (HUD, transitions) par Chrome.
        if(process.env.BITUME_EMPREINTE_IMAGE==='oui')await page.evaluate(()=>{
          const moteur=BITUME_JEU.rendu,draw=moteur.draw;
          let restantes=5;window.empreinteArbre=null;
          moteur.draw=function(...args){
            const r=draw.apply(this,args);
            if(--restantes===0){
              moteur.draw=draw;
              const gl=this.gl,largeur=gl.drawingBufferWidth,hauteur=gl.drawingBufferHeight;
              const pixels=new Uint8Array(largeur*hauteur*4);
              gl.readPixels(0,0,largeur,hauteur,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
              const couleurs=new Set();
              for(let i=0;i<pixels.length;i+=4*313)couleurs.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2]);
              window.empreinteArbre=crypto.subtle.digest('SHA-256',pixels).then(o=>({
                largeur,hauteur,couleursEchantillonnees:couleurs.size,
                sha256:Array.from(new Uint8Array(o),n=>n.toString(16).padStart(2,'0')).join('')}));
            }
            return r;
          };
        });
        for(let i=0;i<5;i++){await page.evaluate(()=>__BITUME_CAPTURE.avancer(1000/60));await page.waitForTimeout(35);}
        let imagePrincipale;
        if(process.env.BITUME_EMPREINTE_IMAGE==='oui'){
          imagePrincipale=await page.evaluate(()=>window.empreinteArbre);
          assert(imagePrincipale?.couleursEchantillonnees>32,'Image principale vide ou non lue');
        }
        const etat=await page.evaluate(()=>{
          const J=BITUME_JEU,stats=J.rendu.stats,e=J.session.course.joueur.etat;
          return {ecran:J.ecran,perdu:J.rendu.gl.isContextLost(),s:e.s,d:e.d,v:e.v,triangles:stats.triangles,appels:stats.drawCalls,
            backend:stats.backend};
        });
        assert.equal(etat.ecran,'course');assert(!etat.perdu&&etat.triangles>0&&etat.appels>0);
        if(ancien){
          const temoin=ancien.vues.find(v=>v.nom===nom);
          assert.deepEqual(pose,temoin.pose);
          assert(Math.abs(etat.s-temoin.s)<.03&&Math.abs(etat.d-temoin.d)<.03,'Voiture déplacée par rapport au témoin');
          etat.trianglesTemoin=temoin.triangles;etat.appelsTemoin=temoin.appels;
        }
        const fichier=id+'-'+nom+'.jpg';await page.screenshot({path:join(destination,fichier),quality:84});
        circuit.vues.push({nom,pose,fichier,...etat,imagePrincipale});
      }
      garder();console.log(id,sujet.forme,circuit.vues.map(v=>v.triangles).join('/'));
    } finally {await page.close();}
  }
  assert.equal(rapport.erreurs.length,0);
} catch(e){rapport.fatal=e.stack||String(e);console.error(rapport.fatal);process.exitCode=1;}
finally{garder();await browser.close();}
