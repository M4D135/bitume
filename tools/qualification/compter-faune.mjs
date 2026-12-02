// node tools/qualification/compter-faune.mjs HTML|sources [circuit|sans-fin|fenetres]
// Compte les individus placés, puis échantillonne les champs de cockpit sur le tracé.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInThisContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
const [entree,filtre]=process.argv.slice(2);
if(!entree)throw Error('Indiquer un HTML du jeu ou sources');
const racine=fileURLToPath(new URL('../../src/',import.meta.url));
const html=entree==='sources'?null:readFileSync(entree,'utf8');
const scripts=html&&new Map(Array.from(html.matchAll(/<script>\n\/\/ ---- ([^\n]+) ----\n([\s\S]*?)<\/script>/g),m=>[m[1],m[2]]));
const source=nom=>scripts?scripts.get(nom):readFileSync(racine+nom,'utf8');
const modules=['moteur/renderer','solides-physx','circuit','rallye','couverts','circuit-raccords-data','circuit-raccords','route-sans-fin','route-sans-fin-fenetre',
  'route-des-cimes','route-des-cimes-decor','larche-vinadio-data','larche-vinadio','larche-relief','coniferes-alpins','pietraporzio-data','argentera-data','pietraporzio','larche-vinadio-decor',
  'marseille','marseille-decor','destinations','virages','pneus','usure-pneus','chaussee','carene','botanique','ecologie','saisons','vegetation','prairie-proche','bosquets','forets','bords','baikal','batiments','lieux',
  'herbier-wasm','lagon','ovale-forges-decor','signalisation-course','decor','ambiance','faune','faune-colonies','animaux'];
for(const f of modules){const s=source(f+'.js');if(s)runInThisContext(s,{filename:f+'.js'});}
const B=globalThis.BITUME, jeu=source('jeu.js');
const catalogue=runInThisContext(jeu.match(/const CATALOGUE = (\[[\s\S]*?\n  \]);/)[1]);
const fabrique=Function('B','CATALOGUE','circuits',jeu.match(/  function circuit\(i\) \{[\s\S]*?\n  \}/)[0]+';return circuit(0)');
const conditions={organique:true,qualite:'high',vegetation:true,vegetationQualite:'high',saison:'ete',decorProgressif:true,decorCinema:true,neigeVolume:true,solsProceduraux:true,matieres:true,horizon:'complet'};
const rapport={sha256:html?createHash('sha256').update(html).digest('hex'):null,conditions,circuits:[]};
function* parcours(){
  if(filtre==='fenetres'){
    for(const graine of [31,359,18496,4294967295]){
      const f=B.routeSansFinFenetre.creer(graine);
      for(const abscisse of [0,2400,5400,10800,20000,32000]){
        if(abscisse)B.routeSansFinFenetre.avancer(f,[abscisse]);
        yield {id:'sans-fin',graine,c:f.c,fenetre:{abscisse,k0:f.k0,k1:f.k1}};
      }
    }
    return;
  }
  for(const d of [...catalogue,{id:'sans-fin',graine:18496}]){
    if(filtre&&filtre!==d.id)continue;
    yield {...d,c:d.id==='sans-fin'?B.routeSansFinFenetre.creer(d.graine).c:fabrique(B,[d],[])};
  }
}
for(const def of parcours()){
  const c=def.c;
  if(!c.ouvert)B.bords.limites(c,B.bords.planifier(c));
  const decor=B.decor.construire(c,conditions), a=B.animaux.creer(c,decor,{saison:'ete'}), f=B.faune.creer(c,decor);
  const an=a.groupes.reduce((s,g)=>s+g.n,0)+a.volants.reduce((s,g)=>s+g.n,0);
  const base=f.habitats.reduce((s,h)=>s+h.abeilles+h.insectes+(f.montagne?h.lucioles:0),0);
  const compte=h=>h?.sites.reduce((s,t)=>s+(h.espece==='oiseau'?9*t.n:h.espece==='pature'?t.n:99*(t.jour+t.nuit)),0)||0;
  let maxBandes=0,maxEssaims=0,maxBrouteurs=0,poses=0,stations=0,maxCellules=0,maxObjets=0,maxTriangles=0;
  const temps=[],sortie=[];
  for(let d=c.ouvert?c.depart:0;d<(c.ouvert?c.arrivee:c.longueur);d+=95){
    const p=B.circuit.echantillon(c,d), contexte={vue:0,qualite:'high',hauteur:800,aspect:1.6,camera:{pos:[p.x,p.y+1.25,p.z],yaw:p.cap+Math.PI/2,pitch:Math.atan(p.pente||0),fov:66}};
    if(B.colonies){
      sortie.length=0;
      const debut=performance.now();
      const o=B.colonies.dessiner(a.colonies,2,contexte,sortie);
      const i=B.colonies.dessiner(f.colonies,2,contexte,sortie);
      const p=B.colonies.dessiner(a.colonies.patures,2,contexte,sortie,a);
      temps.push(performance.now()-debut);
      maxObjets=Math.max(maxObjets,sortie.length);
      maxCellules=Math.max(maxCellules,o.cases+i.cases+p.cases);
      maxTriangles=Math.max(maxTriangles,o.triangles+i.triangles+p.triangles);
      maxBandes=Math.max(maxBandes,o.groupes);maxEssaims=Math.max(maxEssaims,i.groupes);
      maxBrouteurs=Math.max(maxBrouteurs,p.individus);poses+=o.groupes+i.groupes+p.individus;
    }
    stations++;
  }
  temps.sort((a,b)=>a-b);
  const centile=f=>temps.length?Math.round(1000*temps[Math.floor((temps.length-1)*f)])/1000:null;
  rapport.circuits.push({id:def.id,graine:def.graine,fenetre:def.fenetre,vertebres:an+compte(a.colonies)+compte(a.colonies?.patures),vertebresHistoriques:an,
    brouteurs:compte(a.colonies?.patures),patures:a.colonies?.patures?.sites.length||0,
    oiseauxColoniaux:compte(a.colonies),cellulesOiseaux:a.colonies?.sites.length||0,insectesAnimes:base,
    insectesColoniaux:compte(f.colonies),insectes:base+compte(f.colonies),stations,maxBandes,maxEssaims,maxBrouteurs,maxCellulesOccupeesTestees:maxCellules,maxObjets,maxTriangles,posesMoyennes:poses/stations,
    preparationColoniesCpuMs:{p50:centile(.50),p95:centile(.95)}});
}
console.log(JSON.stringify(rapport,null,2));
