// Régression du dessous des Lacets vu depuis les virages 9 et 10 : contrôler
// les triangles envoyés au rendu, leur raccord au terrain et les deux chemins PhysX.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
for (const f of ['circuit','couverts','route-des-cimes','carene','botanique','ecologie','saisons','bords','virages','lieux','decor','solides-physx'])
  require('../src/' + f + '.js');
const B=globalThis.BITUME;
const { catalogueJeu, creerCircuitCatalogue } = await import('../tools/qualification/circuit-catalogue.mjs');
let controles=0;
const verifier=(nom,f)=>{ f(); controles++; console.log('ok ' + nom); };
function empreinte(v) {
  const h=createHash('sha256');
  function lire(x) {
    if(ArrayBuffer.isView(x)) { h.update(x.constructor.name); h.update(Buffer.from(x.buffer,x.byteOffset,x.byteLength)); }
    else if(Array.isArray(x)) { h.update('['); x.forEach(lire); h.update(']'); }
    else if(x && typeof x==='object') { h.update('{'); for(const k of Object.keys(x).sort()) {h.update(k);lire(x[k]);} h.update('}'); }
    else h.update(JSON.stringify(x)??'undefined');
  }
  lire(v); return h.digest('hex');
}
const point=(v,i)=>Array.from(v.subarray(13*i,13*i+3));
const moins=(a,b)=>a.map((v,k)=>v-b[k]);
const produit=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
const croix=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function triangles(nappes) {
  const resultat=[];
  for(const n of nappes) for(let k=0;k<n.indices.length;k+=3)
    resultat.push([point(n.sommets,n.indices[k]),point(n.sommets,n.indices[k+1]),point(n.sommets,n.indices[k+2])]);
  return resultat;
}
// Intersections barycentriques indépendantes du générateur de terrain.
function hauteurTerrain(nappes) {
  const cases=new Map(), maille=32;
  for(const t of triangles(nappes.filter(n=>n.surfaceType==='terrain'))) {
    const minX=Math.floor(Math.min(...t.map(p=>p[0]))/maille),maxX=Math.floor(Math.max(...t.map(p=>p[0]))/maille);
    const minZ=Math.floor(Math.min(...t.map(p=>p[2]))/maille),maxZ=Math.floor(Math.max(...t.map(p=>p[2]))/maille);
    for(let i=minX;i<=maxX;i++) for(let j=minZ;j<=maxZ;j++) {
      const cle=i+','+j, liste=cases.get(cle)||[]; if(!cases.has(cle)) cases.set(cle,liste); liste.push(t);
    }
  }
  return (x,z)=>{
    let hauteur=-Infinity;
    for(const [a,b,c] of cases.get(Math.floor(x/maille)+','+Math.floor(z/maille))||[]) {
      const det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
      if(Math.abs(det)<1e-10) continue;
      const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/det;
      const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/det,w=1-u-v;
      if(Math.min(u,v,w)>=-1e-6) hauteur=Math.max(hauteur,u*a[1]+v*b[1]+w*c[1]);
    }
    return hauteur;
  };
}
function intersectionRayon(tris,origine,direction) {
  let distance=Infinity;
  for(const [a,b,c] of tris) {
    const e1=moins(b,a),e2=moins(c,a),p=croix(direction,e2),det=produit(e1,p);
    if(Math.abs(det)<1e-9) continue;
    const t=moins(origine,a),u=produit(t,p)/det;
    if(u<0 || u>1) continue;
    const q=croix(t,e1),v=produit(direction,q)/det;
    if(v<0 || u+v>1) continue;
    const d=produit(e2,q)/det;
    if(d>=0) distance=Math.min(distance,d);
  }
  return distance;
}
function monde() {
  const appels=[];
  return { appels, addTriangleMesh(...a){appels.push(['triangles',...a]);return appels.length;},
    addBox(...a){appels.push(['boite',...a]);return appels.length;},
    addCompound(...a){appels.push(['compose',...a]);return appels.length;}, remove(){} };
}
for(const [qualite,saison,organique] of [['low','ete',false],['high','ete',true],['high','hiver',true]]) {
  const c=B.routeDesCimes.creer();
  B.circuit.adoucirRelief(c); B.circuit.poserSauts(c,{nombre:1,penteMax:.1}); B.bords.limites(c,B.bords.planifier(c));
  const champs=['x','y','z','cap','courbure','pente','devers','limiteG','limiteD','vitesse'];
  const avant=empreinte(champs.map(k=>c[k]));
  const decor=B.decor.construire(c,{qualite,vegetation:false,saison,organique,arbres:0,neigeVolume:organique});
  const murs=decor.nappes.filter(n=>n.surfaceType==='soutenement');
  const sans=Object.assign(Object.create(decor),{nappes:decor.nappes.filter(n=>n.surfaceType!=='soutenement')});
  const lieu=c.lieux.find(l=>l.n===3), nom=qualite+' '+saison;
  verifier(nom+' : vingt virages, soutènements aux Lacets et sur les vides du reste du circuit, tracé inchangé',()=>{
    assert.equal(B.virages.planifier(c).length,20);
    assert.ok(murs.length>0,'aucun soutènement réellement construit');
    assert.equal(empreinte(champs.map(k=>c[k])),avant);
    assert.ok(murs.flatMap(n=>n.plagesSoutenement).some(p=>p.cote===-1));
    assert.ok(murs.flatMap(n=>n.plagesSoutenement).some(p=>p.cote===1));
    // Les Lacets restent fermés : la reproduction du dessous de David (rive gauche, s=3632).
    assert.ok(murs.flatMap(n=>n.plagesSoutenement).some(p=>p.cote===-1 && p.debut<=3632 && p.fin>=3632));
    // La fermeture s'étend hors des Lacets (mission du 6 décembre 2026) : le vide de la
    // rive gauche vers s=4200, bien au-delà de la fin des Lacets.
    assert.ok(lieu.fin < 4200);
    assert.ok(murs.flatMap(n=>n.plagesSoutenement).some(p=>p.cote===-1 && p.debut<=4200 && p.fin>=4200));
    for(const n of murs) for(const p of n.plagesSoutenement) {
      assert.ok(![...c.ponts,...c.couverts,...c.sauts].some(o=>p.fin>o.debut-c.pas && p.debut<o.fin+c.pas));
    }
  });
  verifier(nom+' : normales orientées, bornes de visibilité et absence de face dégénérée',()=>{
    for(const n of murs) {
      assert.ok(n.sommets.every(Number.isFinite)); assert.equal(n.cellulesHerbier.length,0);
      for(let k=0;k<n.sommets.length;k+=13) {
        assert.ok(Math.hypot(n.sommets[k]-n.centre[0],n.sommets[k+1]-n.centre[1],n.sommets[k+2]-n.centre[2])<=n.rayon+.001);
        assert.ok(Math.abs(Math.hypot(...n.sommets.subarray(k+3,k+6))-1)<1e-6);
      }
      for(let k=0;k<n.indices.length;k+=3) {
        const [a,b,c]=Array.from(n.indices.subarray(k,k+3),i=>point(n.sommets,i));
        const no=croix(moins(b,a),moins(c,a));
        assert.ok(Math.hypot(...no)>1e-7,'triangle dégénéré');
        assert.ok(produit(no,Array.from(n.sommets.subarray(13*n.indices[k]+3,13*n.indices[k]+6)))>0,'face retournée');
      }
    }
  });
  verifier(nom+' : chaque pied rejoint les vrais triangles du terrain, y compris entre deux rangées',()=>{
    const hauteur=hauteurTerrain(decor.nappes);
    for(const n of murs) for(let k=0;k<n.sommets.length;k+=52) {
      const a=point(n.sommets,k/13+3),b=point(n.sommets,k/13+2);
      for(const t of [0,.25,.5,.75,1]) {
        const p=a.map((v,j)=>v+(b[j]-v)*t), sol=hauteur(p[0],p[2]);
        if(Number.isFinite(sol)){
          assert.ok(p[1]<=sol+.002,'fente sous le mur : '+(p[1]-sol)+' m');
        } else {
          // Case volontairement masquée par la chaussée (aucun triangle n'y est dessiné) :
          // le mur descend jusqu'au sol rendu, qui ferme le dessous à leur place.
          const rendu=decor.sol(p[0],p[2],true);
          assert.ok(Number.isFinite(rendu) && p[1]<=rendu+.002,'pied sans relief sous le mur : '+p);
        }
      }
    }
  });
  verifier(nom+' : aucun soutènement ne traverse la chaussée basse',()=>{
    for(const n of murs) for(let k=0;k<n.sommets.length;k+=52) {
      const a=point(n.sommets,k/13),b=point(n.sommets,k/13+1);
      for(let i=0;i<c.n;i++) {
        const dx=c.x[i]-a[0],dz=c.z[i]-a[2],ux=b[0]-a[0],uz=b[2]-a[2];
        const t=Math.max(0,Math.min(1,(dx*ux+dz*uz)/(ux*ux+uz*uz)));
        assert.ok(Math.hypot(dx-ux*t,dz-uz*t)>c.largeur/2+1.2,'mur dans une chaussée à s='+i*c.pas);
      }
    }
  });
  verifier(nom+' : contacts directs et préparés en Worker identiques sans l’habillage',()=>{
    assert.equal(empreinte(B.solidesPhysX.extraire(c,decor)),empreinte(B.solidesPhysX.extraire(c,sans)));
    const a=monde(),b=monde(); B.solidesPhysX.installer(a,c,decor); B.solidesPhysX.installer(b,c,sans);
    assert.equal(empreinte(a.appels),empreinte(b.appels));
  });
  if(organique && saison==='ete') verifier('une visée horizontale à mi-hauteur de l’ancien vide rencontre maintenant la pierre',()=>{
    let choisi;
    for(const n of murs) for(let k=0;k<n.plagesSoutenement.length;k++) {
      const p=n.plagesSoutenement[k];
      if(p.debut<=3632 && p.fin>=3632 && p.cote===-1) choisi={n,k};
    }
    assert.ok(choisi,'rive de reproduction absente');
    const {n,k}=choisi,vs=[0,1,2,3].map(i=>point(n.sommets,4*k+i));
    const milieu=[0,1,2].map(j=>vs.reduce((s,p)=>s+p[j],0)/4),normale=Array.from(n.sommets.subarray(k*52+3,k*52+6));
    const origine=milieu.map((v,j)=>v+normale[j]*5),direction=normale.map(v=>-v);
    assert.ok((vs[0][1]+vs[1][1]-vs[2][1]-vs[3][1])/2>10,'le témoin ne vise pas le grand vide');
    assert.ok(intersectionRayon(triangles(sans.nappes),origine,direction)>6,'la visée témoin était déjà bouchée');
    assert.ok(Math.abs(intersectionRayon(triangles(murs),origine,direction)-5)<.002,'la pierre ne ferme pas la visée');
  });
}
verifier('le tremplin du Grand Huit ne reçoit aucun soutènement de lacet',()=>{
  const c=B.circuit.creer(359,{theme:'foret',partition:'grand-huit'});
  const d=B.decor.construire(c,{qualite:'low',vegetation:false,arbres:0});
  assert.ok(d.nappes.every(n=>n.surfaceType!=='soutenement'));
});
// Marseille : son terrain est tuilé (12 m), sans maillageSol standard ; la grille
// annoncée par marseille-decor (diagonales inversées) doit y recevoir les mêmes
// fermetures, et chaque pied doit rejoindre le relief réellement dessiné.
verifier('marseille : les vides urbains sont refermés, pied enterré dans le relief dessiné',()=>{
  const def=catalogueJeu.find(k=>k.id==='marseille');
  const cm=creerCircuitCatalogue(B,def);
  const dm=B.decor.construire(cm,{qualite:'high',vegetation:false,saison:'ete',organique:true,arbres:0,neigeVolume:false});
  const mursM=dm.nappes.filter(n=>n.surfaceType==='soutenement');
  assert.ok(mursM.length>0,'marseille : aucun soutènement construit');
  const plagesM=mursM.flatMap(n=>n.plagesSoutenement);
  // Témoin repris sur le relief RGE ALTI (lot marseille-relief) : la culée d'entrée du viaduc du Vallon
  // des Auffes (s≈2 166), murée des deux côtés au-dessus de la calanque réelle. L'ancien témoin (s=2 084)
  // était un vide du relief procédural ; l'anse de la Fausse-Monnaie porte désormais son pont maçonné.
  for(const cote of [-1,1])
    assert.ok(plagesM.some(p=>p.cote===cote && p.debut<=2166 && p.fin>=2166),'marseille : rive '+cote+' sans mur vers s=2166');
  // Les ponts maçonnés de la Corniche portent leurs faces de pierre : aucun soutènement générique n'y est posé.
  for(const o of B.marseilleDecor.ouvrages(cm))
    assert.ok(!plagesM.some(p=>p.fin>o.debut && p.debut<o.fin),'marseille : soutènement générique sur '+o.nom);
  const hauteurM=hauteurTerrain(dm.nappes);
  let quads=0;
  for(const n of mursM) for(let k=0;k<n.sommets.length;k+=52){
    const a=point(n.sommets,k/13+3),b=point(n.sommets,k/13+2);
    for(const t of [0,.25,.5,.75,1]){
      const p=a.map((v,j)=>v+(b[j]-v)*t),sol=hauteurM(p[0],p[2]);
      assert.ok(Number.isFinite(sol),'marseille : pied sans triangle de terrain : '+p);
      assert.ok(p[1]<=sol+.002,'marseille : fente sous le mur : '+(p[1]-sol)+' m');
    }
    quads++;
  }
  assert.ok(quads>50,'marseille : trop peu de panneaux de mur : '+quads);
});
console.log(`Soutènements des Lacets : ${controles} vérifications réussies`);
