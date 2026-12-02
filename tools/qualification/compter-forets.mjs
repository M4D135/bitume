// node tools/qualification/compter-forets.mjs HTML|sources [high|medium|low|ultra] [circuit|sans-fin] [--physique]
// Compte chaque pied une fois, indépendamment des matières, des ombres et du niveau de détail.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runInThisContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
const verifierPhysique=process.argv.includes('--physique');
const [entree,qualite='high',filtre]=process.argv.slice(2).filter(a=>a!=='--physique');
if(!entree)throw Error('Indiquer un HTML du jeu ou sources');
const racine=fileURLToPath(new URL('../../src/',import.meta.url));
const html=entree==='sources'?null:readFileSync(entree,'utf8');
const scripts=html&&new Map(Array.from(html.matchAll(/<script>\n\/\/ ---- ([^\n]+) ----\n([\s\S]*?)<\/script>/g),m=>[m[1],m[2]]));
const source=nom=>scripts?scripts.get(nom):readFileSync(racine+nom,'utf8');
const modules=['moteur/renderer','solides-physx','circuit','rallye','couverts','circuit-raccords-data','circuit-raccords','route-sans-fin','route-sans-fin-fenetre',
  'route-des-cimes','route-des-cimes-decor','larche-vinadio-data','larche-vinadio','larche-relief','coniferes-alpins','pietraporzio-data','argentera-data','pietraporzio','larche-vinadio-decor',
  'marseille','marseille-decor','destinations','virages','pneus','usure-pneus','chaussee','carene','botanique','ecologie','saisons','vegetation','prairie-proche','bosquets','forets','bords','baikal','batiments','lieux',
  'herbier-wasm','lagon','ovale-forges-decor','signalisation-course','decor','ambiance'];
for(const f of modules){const s=source(f+'.js');if(s)runInThisContext(s,{filename:f+'.js'});}
const B=globalThis.BITUME, jeu=source('jeu.js');
const catalogue=runInThisContext(jeu.match(/const CATALOGUE = (\[[\s\S]*?\n  \]);/)[1]);
const fabrique=Function('B','CATALOGUE','circuits',jeu.match(/  function circuit\(i\) \{[\s\S]*?\n  \}/)[0]+';return circuit(0)');
if(!['low','medium','high','ultra'].includes(qualite))throw Error('Profil inconnu');
const ancre=qualite==='ultra'?'high':qualite;
const conditions={organique:true,qualite:ancre,vegetation:true,vegetationQualite:qualite,saison:'ete',
  decorProgressif:true,decorCinema:true,neigeVolume:true,solsProceduraux:true,matieres:true,
  horizon:ancre==='high'?'complet':ancre==='low'?'couloir':'etendu'};
const rapport={sha256:html?createHash('sha256').update(html).digest('hex'):null,conditions,circuits:[]};
// Les nappes et les géométries cuites sont de grands tableaux typés. Le hachage
// conserve leur représentation binaire, le type et l’ordre des objets physiques.
function empreinte(v) {
  const h=createHash('sha256');
  function ajouter(x) {
    if(ArrayBuffer.isView(x)) {
      h.update(x.constructor.name+':'+x.byteLength+':');
      h.update(Buffer.from(x.buffer,x.byteOffset,x.byteLength));
    } else if(Array.isArray(x)) {
      h.update('[');for(const valeur of x)ajouter(valeur);h.update(']');
    } else if(x&&typeof x==='object') {
      h.update('{');for(const k of Object.keys(x).sort()){h.update(JSON.stringify(k));ajouter(x[k]);}h.update('}');
    } else h.update(JSON.stringify(x)??'undefined');
  }
  ajouter(v);return h.digest('hex');
}
for(const def of [...catalogue,{id:'sans-fin',graine:18496}]){
  if(filtre&&filtre!==def.id)continue;
  const c=def.id==='sans-fin'?B.routeSansFinFenetre.creer(def.graine).c:fabrique(B,[def],[]);
  const decor=B.decor.construire(c,conditions);
  let arbresDeBord=0,alpins=0,anciensBosquets=0,parcelles=0,adultes=0,jeunes=0;
  for(const l of decor.lotsHerbier)for(const o of l.objets){
    if(o.collision==='tronc')arbresDeBord++;
    if(o.essenceAlpine||/^arbre-alpin-(?:sapin|meleze(?:-nu)?)-(?:proche|leger)$/.test(o.shape))alpins++;
  }
  for(const l of decor.lots){
    if(l.bosquets){
      const sp=B.bosquets.serialiser(l).semisProgressif;
      anciensBosquets+=sp.semis.length/18;
    }
    if(l.foret){
      parcelles+=l.parcelles;adultes+=l.parcelles*B.forets.ADULTES;jeunes+=l.population-l.parcelles*B.forets.ADULTES;
    }
  }
  // Les deux couches partagent les mêmes parcelles du décor. Le profil règle les brins
  // du semis initial et la sélection rendue dans chaque vue.
  const brinsPrairie=decor.vegetation?.brins||0;
  const populationsPlantes={},vegetation=decor.vegetation;
  for(const famille of ['brins','fougeres','fleurs','taillis']){
    const base=vegetation?.[famille]||0,total=vegetation?.population?.[famille]??base;
    assert.equal(total,base*(1+(B.prairieProche?.brinsParSubdivision||0)),def.id+' '+famille);
    populationsPlantes[famille]={base,ajout:total-base,total};
  }
  let physique;
  if(verifierPhysique) {
    const {statiques,nappes,mobilesModeles}=B.solidesPhysX.extraire(c,decor);
    physique={statiques:empreinte(statiques),terrain:empreinte(nappes),mobiles:empreinte(mobilesModeles)};
  }
  const historique=arbresDeBord+alpins+anciensBosquets*5;
  rapport.circuits.push({id:def.id,graine:def.graine,physique,arbresDeBord,alpins,anciensBosquets,historique,
    parcelles,adultes,jeunes,total:historique+adultes+jeunes,
    brinsPrairie,jeunesBrins:populationsPlantes.brins.ajout,brinsTotaux:populationsPlantes.brins.total,populationsPlantes,
    ...(c.sansFinFenetre?{fenetre:c.sansFinFenetre}: {})});
}
console.log(JSON.stringify(rapport,null,2));
