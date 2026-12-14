import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../src/poste/agave.js',import.meta.url),'utf8');
const graines=[0,1,43,20261214,0xffffffff,-17];
const budgets=[2600,280];
const matieres=new Set([16,17,1.125,1.25,7,7.125,7.25,7.375,18.125,23,27,28,29.125]);
const etiquettes=['agave bleu','agave vert','figuier de Barbarie','touffe sèche'];
let controles=0;
const ok=(nom,verifier)=>{verifier();controles++;console.log('ok '+nom);};

function charger(){
  const precedent={poste:{temoin:43}};
  const contexte=vm.createContext({BITUME:precedent});
  vm.runInContext("Math.random=()=>{throw new Error('Hasard non déterministe interdit');};",contexte);
  vm.runInContext(source,contexte,{filename:'src/poste/agave.js',timeout:1000});
  assert.equal(contexte.BITUME,precedent,'le module conserve BITUME');
  assert.equal(precedent.poste.temoin,43,'le module conserve les autres pièces');
  assert.equal(typeof precedent.poste.agave.creer,'function');
  assert.deepEqual(Object.keys(contexte),['BITUME'],'aucun autre global ajouté');
  return precedent.poste.agave.creer;
}
const creer=charger();
const soustraire=(a,b)=>a.map((v,i)=>v-b[i]);
const produit=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const scalaire=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function verifier(pieces,niveau,contexte){
  assert(Array.isArray(pieces)&&pieces.length>0,contexte+' : pièces absentes');
  const noms=new Set(),minimum=[Infinity,Infinity,Infinity],maximum=[-Infinity,-Infinity,-Infinity];
  let triangles=0,normalesLissees=0,volume=0;
  for(const piece of pieces){
    assert.equal(typeof piece.nom,'string');
    assert(piece.nom.startsWith('poste-agave-'),contexte+' : préfixe du nom');
    assert(!noms.has(piece.nom),contexte+' : noms uniques');noms.add(piece.nom);
    assert.equal(piece.groupe,'agave',piece.nom);
    assert(matieres.has(piece.mat),piece.nom+' : matière du contrat');
    assert(Array.isArray(piece.couleur)&&piece.couleur.length===3,piece.nom+' : couleur RGB');
    assert(piece.couleur.every(v=>Number.isFinite(v)&&v>=0&&v<=1),piece.nom+' : couleur linéaire bornée');
    assert(Array.isArray(piece.tri)&&piece.tri.length>0,piece.nom+' : pièce non vide');
    triangles+=piece.tri.length;
    for(let i=0;i<piece.tri.length;i++){
      const face=piece.tri[i],nom=contexte+' / '+piece.nom+' / face '+i;
      assert(Array.isArray(face)&&face.length===6,nom+' : six vecteurs');
      for(const vecteur of face){
        assert(Array.isArray(vecteur)&&vecteur.length===3,nom+' : vecteur XYZ');
        assert(vecteur.every(Number.isFinite),nom+' : aucune valeur NaN ou infinie');
      }
      for(const point of face.slice(0,3))for(let axe=0;axe<3;axe++){
        minimum[axe]=Math.min(minimum[axe],point[axe]);
        maximum[axe]=Math.max(maximum[axe],point[axe]);
      }
      const croix=produit(soustraire(face[1],face[0]),soustraire(face[2],face[0]));
      const aireDouble=Math.hypot(...croix);
      assert(aireDouble>1e-13,nom+' : triangle non dégénéré');
      const normaleFace=croix.map(v=>v/aireDouble);
      let somme=0;
      for(const normale of face.slice(3)){
        assert(Math.abs(Math.hypot(...normale)-1)<1e-6,nom+' : normale unitaire');
        const alignement=scalaire(normaleFace,normale);
        assert(alignement>=-1e-6,nom+' : normale orientée avec la face');
        somme+=alignement;
        if(alignement<.99999)normalesLissees++;
      }
      assert(somme>1e-6,nom+' : face et normales sortantes cohérentes');
      volume+=scalaire(face[0],produit(face[1],face[2]))/6;
    }
  }
  assert(triangles>=8&&triangles<=budgets[niveau],contexte+' : budget '+triangles+'/'+budgets[niveau]);
  assert(minimum[1]>=-1e-8&&minimum[1]<=1e-7,contexte+' : ancrage au sol y=0');
  assert(maximum[1]>.2&&maximum[1]<=2.4,contexte+' : hauteur en mètres');
  for(const axe of [0,2]){
    assert(minimum[axe]>=-1.8&&maximum[axe]<=1.8,contexte+' : emprise au sol en mètres');
    assert(maximum[axe]-minimum[axe]>.04,contexte+' : volume visible dans les deux axes');
  }
  assert(normalesLissees>0,contexte+' : normales lissées présentes');
  assert(volume>0,contexte+' : volume signé global positif');
  return {triangles,minimum,maximum};
}

// Reconstituer les coques à travers les séparations de matières/couleurs.
// Les volumes peuvent se recouvrir ; seules leurs arêtes sont appariées.
function verifierCoques(pieces,contexte){
  const faces=pieces.flatMap(p=>p.tri),sommets=new Map(),aretes=new Map();
  const parents=faces.map((_,i)=>i),origines=new Map(),volumes=new Map();
  const indice=point=>{
    const cle=point.map(v=>Math.round(v*1e9)).join(',');
    if(!sommets.has(cle))sommets.set(cle,sommets.size);
    return sommets.get(cle);
  };
  const racine=i=>{
    while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}
    return i;
  };
  faces.forEach((face,i)=>{
    const points=face.slice(0,3).map(indice);
    for(let j=0;j<3;j++){
      const a=points[j],b=points[(j+1)%3],cle=Math.min(a,b)+','+Math.max(a,b);
      if(!aretes.has(cle))aretes.set(cle,[]);
      aretes.get(cle).push({face:i,sens:a<b?1:-1});
    }
  });
  for(const [cle,adjacentes] of aretes){
    assert.equal(adjacentes.length,2,contexte+' : coque fermée, arête '+cle);
    assert.equal(adjacentes[0].sens+adjacentes[1].sens,0,contexte+' : orientation continue, arête '+cle);
    parents[racine(adjacentes[0].face)]=racine(adjacentes[1].face);
  }
  faces.forEach((face,i)=>{
    const coque=racine(i);
    if(!origines.has(coque))origines.set(coque,face[0]);
    const origine=origines.get(coque),[a,b,c]=face.slice(0,3).map(p=>soustraire(p,origine));
    volumes.set(coque,(volumes.get(coque)||0)+scalaire(a,produit(b,c))/6);
  });
  for(const [coque,volume] of volumes){
    assert(volume>1e-14,contexte+' : faces extérieures de la coque '+coque);
  }
}

const mesures=Array.from({length:4},()=>[]);
for(let type=0;type<4;type++)for(let niveau=0;niveau<2;niveau++){
  ok(etiquettes[type]+' niveau '+niveau+' : géométrie, normales, cotes, budget et coques sur six graines',()=>{
    let plafond=0;
    for(const graine of graines){
      const options=Object.freeze({graine,type,niveau});
      const contexte=etiquettes[type]+' niveau '+niveau+' graine '+graine,pieces=creer(options);
      const mesure=verifier(pieces,niveau,contexte);
      verifierCoques(pieces,contexte);
      plafond=Math.max(plafond,mesure.triangles);
      if(graine===43)mesures[type][niveau]=mesure;
    }
    mesures[type][niveau].maximumTriangles=plafond;
  });
}

for(let type=0;type<4;type++){
  ok(etiquettes[type]+' : déterminisme, indépendance de l’ordre des appels et variation de la graine',()=>{
    const nouveau=charger();
    for(let niveau=0;niveau<2;niveau++){
      const options={graine:43,type,niveau};
      const premier=creer(options),empreinte=JSON.stringify(premier);
      const autre=creer({...options,graine:44});
      creer({graine:123,type:(type+1)%4,niveau:1-niveau});
      assert.equal(JSON.stringify(creer(options)),empreinte,'un appel intermédiaire ne change pas la graine');
      assert.equal(JSON.stringify(nouveau(options)),empreinte,'un nouveau chargement reproduit le maillage');
      const positions=pieces=>JSON.stringify(pieces.flatMap(p=>p.tri.map(t=>t.slice(0,3))));
      assert.notEqual(positions(premier),positions(autre),'la graine change la géométrie');
    }
  });
  ok(etiquettes[type]+' : silhouette conservée avec la baisse du niveau de détail',()=>{
    const [proche,loin]=mesures[type];
    assert(loin.triangles<proche.triangles,'le niveau 1 réduit le nombre de triangles');
    for(let axe=0;axe<3;axe++){
      const etendue=proche.maximum[axe]-proche.minimum[axe];
      const tolerance=Math.max(.16,etendue*.25);
      assert(Math.abs(proche.minimum[axe]-loin.minimum[axe])<=tolerance,'limite basse axe '+axe);
      assert(Math.abs(proche.maximum[axe]-loin.maximum[axe])<=tolerance,'limite haute axe '+axe);
    }
  });
}

ok('les quatre types donnent des géométries distinctes',()=>{
  for(const niveau of [0,1]){
    const formes=new Set(Array.from({length:4},(_,type)=>JSON.stringify(creer({graine:43,type,niveau}).map(p=>p.tri))));
    assert.equal(formes.size,4);
  }
});

ok('les valeurs par défaut et les options numériques non finies restent exploitables',()=>{
  assert.equal(JSON.stringify(creer()),JSON.stringify(creer({})));
  verifier(creer(),0,'options omises');
  for(const options of [null,{graine:NaN,type:NaN,niveau:NaN},{graine:Infinity,type:-Infinity,niveau:Infinity}]){
    const pieces=creer(options);
    verifier(pieces,0,'options invalides');
    assert.equal(JSON.stringify(creer(options)),JSON.stringify(pieces),'repli déterministe');
  }
});

ok('une modification du résultat ne contamine pas les appels suivants',()=>{
  const options={graine:43,type:0,niveau:0},pieces=creer(options),attendu=JSON.stringify(pieces);
  pieces[0].tri[0][0][0]=999;
  pieces[0].couleur[0]=NaN;
  pieces[0].mat=-1;
  assert.equal(JSON.stringify(creer(options)),attendu);
});

console.log(JSON.stringify({controles,trianglesMax:mesures.map((niveaux,type)=>({type,niveau0:niveaux[0].maximumTriangles,niveau1:niveaux[1].maximumTriangles})),cotesGraine43:mesures.map((niveaux,type)=>({type,minimum:niveaux[0].minimum,maximum:niveaux[0].maximum}))}));
