/* BITUME Mac. Les nappes et les objets viennent de decor.js. Une forme
   enregistrée par FERRO n'est écrite qu'une fois pour les neuf circuits. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const destination=process.argv[2];
const ctx=vm.createContext({console,atob,btoa,performance,TextDecoder,TextEncoder});
ctx.window=ctx;
const lire=nom=>fs.readFileSync(path.resolve(__dirname,'../../src/'+nom+'.js'),'utf8');
for(const nom of [
  // Comme sur le Web, résoudre les finitions avant le décor. Sans le catalogue,
  // les buttes de la Sierra et l’îlot du phare héritent de la roche générique.
  'moteur/renderer','world/ferro-world','world/ferro-surfaces','world/ferro-objects','catalogue-ferro',
  'world/ferro-human','pilote-anatomie','public','carene','circuit','couverts','circuit-raccords-data','circuit-raccords',
  'route-des-cimes','route-des-cimes-decor','coniferes-alpins','marseille','marseille-relief-data',
  'marseille-bati-data','marseille-bati','marseille-frioul-data','marseille-frioul','marseille-decor',
  'destinations','virages','ferro/vehicle-dynamics','pneus','usure-pneus','chaussee','conduite',
  'obstacles','course','ecologie','saisons','soleil','bords','baikal','batiments','lieux',
  'lagon','ovale-forges-decor','signalisation-course','mouvements-stand-data','mouvements-stand','equipe-stands'
])vm.runInContext(lire(nom),ctx,{filename:nom});
const B=ctx.BITUME;
// Garder les chevrons statiques de decor.js (ligne 2515 masque tout quand
// B.signalisationCourse existe), mais exposer les glyphes PIT IN / PIT OUT à equipe-stands.js.
if(B.signalisationCourse&&B.equipeStands?.construireDecors){
  const sig=B.signalisationCourse,construireBox=B.equipeStands.construireDecors;
  delete B.signalisationCourse;
  B.equipeStands.construireDecors=function(...args){
    B.signalisationCourse=sig;
    try{return construireBox.apply(this,args);}
    finally{delete B.signalisationCourse;}
  };
}
// Reprendre l'index d'axe du décor pour le semis des fougères. Le contexte
// sans FRender évite d'inscrire les maillages de prairie, déjà natifs.
vm.runInContext(lire('decor').replace('B.decor = { construire,','B.decor = { indexAxe, construire,'),ctx,{filename:'decor'});
assert.equal(typeof B.decor.indexAxe,'function');
vm.runInNewContext(lire('vegetation'),{BITUME:B},{filename:'vegetation'});
const formesSousBois=new Set(['fougeres-val','humus-val']);
for(const nom of formesSousBois)ctx.FRender.forme(nom,B.vegetation.forme(nom));
// Rendre accessibles les trois poseurs locaux dans la seule VM d’export.
// Les formes, les pivots, la cinématique et les teintes restent ceux du jeu.
vm.runInContext(lire('animaux').replace('B.animaux = { PAS,',
  'B.animaux = { objetVide,poserQuadrupede,poserOiseau,poserBaleine,PAS,'),ctx,{filename:'animaux'});
assert.equal(typeof B.animaux.poserOiseau,'function');
vm.runInContext(lire('faune-colonies'),ctx,{filename:'faune-colonies'});
const catalogue=vm.runInContext(lire('jeu').match(/  const CATALOGUE = \[[\s\S]*?\n  \];/)[0]+'\nCATALOGUE',ctx);
assert.equal(catalogue.length,9);

// Positions non quantifiées. La normale signée et les pigments sont chacun
// rangés dans un mot. La racine carrée garde plus de nuances près du noir.
function normale(x,y,z){
  const n=511/(Math.hypot(x,y,z)||1);
  return ((Math.round(x*n)&1023)|((Math.round(y*n)&1023)<<10)|((Math.round(z*n)&1023)<<20))>>>0;
}
function pigment(x,y,z,m){
  const c=t=>Math.round(Math.sqrt(Math.max(0,Math.min(1,t)))*255);
  return (c(x)|(c(y)<<8)|(c(z)<<16)|(Math.round(m*8)<<24))>>>0;
}
function reel(b,k,x){assert(Number.isFinite(Math.fround(x)));b.writeFloatLE(x,k);}
function entier(b,k,x){assert(Number.isInteger(x));b.writeUInt32LE(x,k);}
class Archive {
  constructor(){this.n=0;this.m=0;this.sommets=[];this.indices=[];this.lots=[];this.poses=[];this.bandes=[];}
  // Les indices locaux des nappes restent intacts, hormis le déplacement
  // de leur origine dans le tampon partagé par les tuiles d'une piste.
  ajouter(nv,indices,position){
    const s=Buffer.alloc(nv*20),ii=Buffer.alloc(indices.length*4);
    for(let i=0;i<nv;++i){
      const [x,y,z,nx,ny,nz,teinte]=position(i),j=20*i;
      reel(s,j,x);reel(s,j+4,y);reel(s,j+8,z);
      entier(s,j+12,normale(nx,ny,nz));entier(s,j+16,teinte);
    }
    for(let i=0;i<indices.length;++i){
      assert(indices[i]>=0&&indices[i]<nv);
      entier(ii,i*4,this.n+indices[i]);
    }
    const depart=this.m;
    this.sommets.push(s);this.indices.push(ii);this.n+=nv;this.m+=indices.length;
    return [depart,indices.length];
  }
  ecrire(id,abris=[],sol=null){
    const enTete=Buffer.alloc(48);
    [0x42445432,this.n,this.m,this.lots.length,this.poses.length,abris.length,
     sol?.nx||0,sol?.nz||0].forEach((v,j)=>entier(enTete,j*4,v));
    [sol?.x0||0,sol?.z0||0,sol?.pas||0].forEach((v,j)=>reel(enTete,32+j*4,v));
    entier(enTete,44,this.bandes.length/4);
    const lots=Buffer.alloc(this.lots.length*36);
    this.lots.forEach(([x,y,z,r,deb,n,p,q,f],i)=>{
      [x,y,z,r].forEach((v,j)=>reel(lots,36*i+j*4,v));
      [deb,n,p,q,f].forEach((v,j)=>entier(lots,36*i+16+j*4,v));
    });
    const poses=Buffer.alloc(this.poses.length*48);
    this.poses.forEach((o,i)=>{
      const offset=48*i;
      [...o.p,...o.s,...(o.r||[0,0,0])].forEach((v,j)=>reel(poses,offset+4*j,v));
      entier(poses,offset+36,pigment(...o.color,o.mat||0));
      // 4 : ampoule de Noël, dont l'éclat varie dans Piste.metal.
      reel(poses,offset+40,o.clignote?4:o.emissive?1:0);
      reel(poses,offset+44,o.outdoor===false?1:0);
    });
    const tunnels=Buffer.alloc(abris.length*16);
    abris.forEach((a,i)=>[a.debut,a.fin,a.mur||0,a.type==='stands'?2:a.type==='galerie'?1:a.type==='reserve'?3:0].forEach((v,j)=>reel(tunnels,16*i+4*j,v)));
    const hauteurs=sol?Buffer.from(sol.altitudes.buffer):Buffer.alloc(0);
    const bandes=Buffer.alloc(this.bandes.length*4);
    this.bandes.forEach((v,i)=>entier(bandes,4*i,v));
    const brut=Buffer.concat([enTete,...this.sommets,...this.indices,lots,poses,tunnels,hauteurs,bandes]);
    const donnees=zlib.deflateRawSync(brut,{level:6});
    fs.writeFileSync(path.join(destination,id+'.btd'),donnees);
    console.log(JSON.stringify({id,sommets:this.n,triangles:this.m/3,lots:this.lots.length,
      objets:this.poses.length,spectateurs:this.spectateurs||0,abris:abris.filter(a=>a.type!=='stands'&&a.type!=='reserve').length,bandes:this.bandes.length/4,octets:donnees.length}));
  }
}
const bibliotheque=new Archive(),formes=new Map();
const foule=require('./foule.cjs')(B,bibliotheque);
function enregistrer(nom,R){
  if(formes.has(nom))return formes.get(nom);
  const plage=R.ranges[nom];assert(plage&&plage.count>0,'Forme FERRO absente '+nom);
  const ref=new Map(),vertices=[],indices=[];
  let rayon=0;
  for(let i=plage.offset/4;i<plage.offset/4+plage.count;++i){
    const k=R.indices[i];
    const cle=Buffer.from(R.vertices.buffer,R.vertices.byteOffset+k*24,24).toString('latin1');
    if(!ref.has(cle)){
      ref.set(cle,vertices.length);
      const sommet=R.vertices.subarray(k*6,k*6+6);
      rayon=Math.max(rayon,Math.hypot(...sommet.subarray(0,3)));
      vertices.push(sommet);
    }
    indices.push(ref.get(cle));
  }
  // Le mot de teinte du prototype est libre pour les instances du mobilier.
  // L'hiver et les profils sans fougères cachent ensemble fronde et litière.
  const sousBois=Number(formesSousBois.has(nom));
  const plageMetal=bibliotheque.ajouter(vertices.length,indices,i=>[...vertices[i],sousBois]);
  const prototype={rayon,plageMetal};
  formes.set(nom,prototype);
  return prototype;
}
function circuit(k){
  const c=k.troncons?B.raccords.creer(k):k.id==='marseille'?B.marseille.creer(k.graine):
    B.circuit.creer(k.graine,{theme:k.theme,longueur:k.longueur,nom:k.nom,partition:k.partition});
  B.circuit.adoucirRelief(c,c.croisement?{garder:[{debut:c.croisement.haut-63,fin:c.croisement.haut+63}]}:undefined);
  if(k.sauts)B.circuit.poserSauts(c,typeof k.sauts==='number'?{nombre:k.sauts}:k.sauts);
  if(!c.ouvert)B.bords.limites(c,B.bords.planifier(c));
  return c;
}
function paysage(c,saison){
  // Les arbres et les brins sont déjà créés sur place dans Monde.hpp.
  return B.decor.construire(c,{qualite:'high',saison,public:true,vegetation:false,arbres:0,organique:true,
    matieres:true,solsProceduraux:true,pierresProcedurales:true,herbierWasm:false});
}
function sousBois(c,decor){
  if(c.theme!=='foret'&&c.theme!=='pacifique')return [];
  // Même tirage spatial et mêmes exclusions que vegetation.js. Une liste
  // vide de triangles épargne le calcul du tapis d'herbe et de son herbier.
  const v=B.vegetation.construire(c,{limites:decor.limites,interroger:B.decor.indexAxe(c),
    qualite:'high',organique:true,saison:decor.saison,ecologie:decor.ecologie,surfaces:{triangles:[],aire:0}});
  const lots=[];
  for(const l of v.lots)for(const nom of formesSousBois){
    const objets=l.objets.filter(o=>o.shape===nom);
    if(objets.length)lots.push({objets});
  }
  return lots;
}
// Les masques de neige, les raccords du littoral et les mélanges des pistes
// multibiomes sont calculés dans le module de terrain, avant l'export.
// La position, le matériau et les indices restent ceux de l'unique BTD.
// 0 terrain, 1 accotement, 2 eau, 3 panorama : le type des lots de Decor.hpp.
const genreNappe=n=>n.surfaceType==='accotement'?1:n.sommets[9]===12?2:n.surfaceType==='panorama'?3:0;
function palettes(k,reference,n){
  if(process.argv.includes('--garder-palettes')){
    const existante=path.join(destination,k.id+'.saisons');
    const brut=zlib.inflateRawSync(fs.readFileSync(existante));
    assert.equal(brut.length,8+12*n);
    assert.equal(brut.readUInt32LE(0),0x42545331);
    assert.equal(brut.readUInt32LE(4),n);
    return;
  }
  const nappes=reference.nappes.filter(t=>t.indices.length);
  const brut=Buffer.alloc(8+12*n);
  entier(brut,0,0x42545331);entier(brut,4,n);
  let curseur=8;
  for(const saison of ['printemps','ete','hiver']){
    const autres=paysage(circuit(k),saison).nappes.filter(t=>t.indices.length);
    assert.equal(autres.length,nappes.length);
    const seche=k.id==='marseille'?garrigue(saison,circuit(k)):null;
    for(let i=0;i<autres.length;i++){
      const a=nappes[i],b=autres[i],s=b.sommets;
      assert.equal(a.sommets.length,s.length);
      assert.equal(a.indices.length,b.indices.length);
      for(let j=0;j<a.indices.length;j++)assert.equal(a.indices[j],b.indices[j]);
      const sec=b.surfaceType==='terrain'||b.surfaceType==='accotement'?seche:null;
      for(let j=0;j<s.length;j+=13){
        for(let l=0;l<6;l++)assert.equal(a.sommets[j+l],s[j+l]);
        assert.equal(a.sommets[j+9],s[j+9]);
        let teinte=[s[j+10],s[j+11],s[j+12],false];
        if(sec&&(b.surfaceType==='terrain'||s[j+9]===25))teinte=sec(s[j],s[j+2],s[j+4],teinte,b.surfaceType==='accotement');
        const [rouge,vert,bleu,maquis]=teinte;
        entier(brut,curseur,pigment(rouge,vert,bleu,k.id==='marseille'&&genreNappe(b)===0&&s[j+9]===25?solVille(maquis):s[j+9]));
        curseur+=4;
      }
    }
  }
  assert.equal(curseur,brut.length);
  const donnees=zlib.deflateRawSync(brut,{level:6});
  fs.writeFileSync(path.join(destination,k.id+'.saisons'),donnees);
  console.log(JSON.stringify({id:k.id,palettes:3,octets:donnees.length}));
}
// Chaque morphologie conserve les trois maillages du Web. Les 16 clés
// articulées sont partagées entre les robes, tailles et saisons d'une espèce.
// Les translations mises à part, les quaternions évitent les bras d'aile
// raccourcis et les retournements au franchissement de ±π.
function faune(k,c,decor,R){
  const A=B.animaux,tour=2*Math.PI,cles=16;
  const modeles=new Map(),pieces=[],membres=[],positions=[],couleurs=[];
  const reserve=Array.from({length:48},()=>A.objetVide());
  function rotation([x,y,z]){
    const [a,b,c]=[x,y,z].map(t=>Math.sin(t*.5)),[d,e,f]=[x,y,z].map(t=>Math.cos(t*.5));
    return [a*e*f-d*b*c,d*b*f+a*e*c,d*e*c-a*b*f,d*e*f+a*b*c];
  }
  function modele(g,an,genre){
    const vol=genre>=1&&genre<=3, marin=genre===4;
    const cle=[g.cle,an.cornes,vol].join('/');
    const poser=g.md.q?A.poserQuadrupede:marin?A.poserBaleine:A.poserOiseau;
    const ps={x:0,y:0,z:0,echelle:1,cap:0,tangage:0,roulis:0,cornes:an.cornes,
      vol:+vol,phase:0,v:0,debout:0,couche:0,enfoui:0,lueur:0,patte:0,souffle:0,caudale:0,
      diedre:genre===1?.14:.05,bat:genre===1?.12:.66};
    const connu=modeles.get(cle),debut=couleurs.length;
    const offsets=[],formes=[];
    let rayon=0;
    for(let lod=1;lod<=3;lod++){
      offsets.push(pieces.length);
      for(let j=0;j<(connu?1:cles);j++){
        const phase=tour*j/cles;
        ps.cou=-.74+.13*Math.cos(phase*3)+1.4*Math.pow(.5+.5*Math.cos(phase),6);
        ps.regard=.29*Math.sin(phase*2);ps.queue=.35*Math.sin(phase*3);
        ps.battement=j/cles;ps.caudale=marin?.17*Math.sin(phase):0;
        const n=poser(ps,g.e,g.md,lod,reserve,0,an.couleurs,null);
        for(let i=0;i<n;i++){
          const o=reserve[i];
          if(!j){
            couleurs.push(pigment(...o.color,o.mat));
            if(connu)continue;
            const [premier,nombre]=enregistrer(o.shape,R).plageMetal;
            pieces.push({premier,nombre,taille:o.s.slice(),cles:[]});
            formes.push(o.shape);
          }
          const indice=offsets[lod-1]+i;
          assert.equal(o.shape,formes[indice-offsets[0]]);
          pieces[indice].cles.push([...o.p,...rotation(o.r)]);
          rayon=Math.max(rayon,Math.hypot(...o.p)+.5*Math.hypot(...o.s));
        }
      }
    }
    offsets.push(pieces.length);
    if(!connu)modeles.set(cle,{offsets,rayon});
    const m=modeles.get(cle);
    assert.equal(couleurs.length-debut,m.offsets[3]-m.offsets[0]);
    return {offsets:m.offsets,rayon:m.rayon,debut};
  }
  // La grille d'habitat dépend des reliefs et des bords, identiques pour
  // les quatre palettes. Les naissances, robes et migrations en dépendent.
  const grilleAnimaux=A.grille(c,decor);
  for(const [saison,nom] of ['printemps','ete','automne','hiver'].entries()){
    const etat=A.creer(c,{...decor,grilleAnimaux},{saison:nom});
    function ajouter(g,an,genre,poses,temps,duree,periode,frequence){
      const m=modele(g,an,genre),echelle=poses[0].echelle;
      const hauteur=genre===4?g.md.longueur*.3:genre>0&&genre<4?g.md.envergure*.5:g.md.rig?.hauteur||g.md.hauteur;
      membres.push({u:[...m.offsets,m.debut,saison,genre,positions.length,poses.length],
        f:[m.rayon*echelle,hauteur*echelle,echelle,an.graine,temps,duree,periode,frequence]});
      for(const p of poses)positions.push([p.x,p.y,p.z,p.cap,p.tangage,p.roulis]);
    }
    for(const [i,an] of etat.animaux.entries()){
      const g=etat.groupes[an.g],p=A.poseAnimal(etat,i,0);
      ajouter(g,an,0,[p],0,1,1,.095+.055*an.graine);
    }
    // Les pâturages secondaires gardent les appuis exacts du maillage.
    for(const site of etat.colonies.patures.sites)for(let i=0;i<site.n;i++){
      const g=site.groupe,an=etat.animaux[g.debut+i%g.n];
      const angle=site.phase+i*2.399963,rayon=1.8+2.25*Math.sqrt(i+.5);
      A.poserBrouteur(etat,site,i,site.x+Math.cos(angle)*rayon,site.z+Math.sin(angle)*rayon,0,1,1,reserve,0);
      ajouter(g,an,5,[site.appuis[i]],0,1,1,.095+.055*an.graine);
    }
    for(const g of etat.volants)for(const [i,o] of g.oiseaux.entries()){
      const genre={plane:1,cotier:2,migrateur:3,marin:4}[g.famille];
      const an={cornes:0,couleurs:g.e.couleurs[0],graine:o.flap%1};
      const rayon=genre===1?o.r:Math.hypot(g.A,g.B)/Math.SQRT2;
      const ouvert=genre>=3, duree=genre===3?2*g.D/g.v:genre===4?.24*g.periode:tour*rayon/g.v;
      if(genre===3)g.periode=Math.max(duree+1,g.periode);
      const periode=ouvert?g.periode:duree,temps=ouvert?g.phase%periode:0;
      const poses=[],nombre=genre===3?Math.ceil(g.D/4):48;
      // Une boucle de thermique ou de côte, une traversée en V, une
      // remontée de cétacé. Les hauteurs proviennent du sol de FERRO.
      for(let j=0;j<nombre+(ouvert?1:0);j++){
        const p={},t=ouvert?Math.min(j/nombre,.999999)*duree-g.phase:j*duree/nombre;
        assert(A.poseVolant(etat,g,i,t,p));
        poses.push(p);
      }
      ajouter(g,an,genre,poses,temps,duree,periode,[0,3.1,g.cle==='pelican'?1.9:3.4,2.9,.45][genre]);
    }
  }
  const brut=Buffer.alloc(20+68*membres.length+(20+28*cles)*pieces.length+24*positions.length+4*couleurs.length);
  let j=0;
  const u=x=>{entier(brut,j,x);j+=4;},f=x=>{reel(brut,j,x);j+=4;};
  [0x42464131,membres.length,pieces.length,positions.length,couleurs.length].forEach(u);
  for(const m of membres){m.u.forEach(u);m.f.forEach(f);}
  for(const p of pieces){
    assert.equal(p.cles.length,cles);
    u(p.premier);u(p.nombre);p.taille.forEach(f);
    for(const cle of p.cles)cle.forEach(f);
  }
  for(const pos of positions)pos.forEach(f);
  couleurs.forEach(u);
  assert.equal(j,brut.length);
  const donnees=zlib.deflateRawSync(brut,{level:6});
  fs.writeFileSync(path.join(destination,k.id+'.faune'),donnees);
  console.log(JSON.stringify({id:k.id,modeles:modeles.size,animaux:membres.length,octets:donnees.length}));
}
// Les obstacles de bords.js restent des prismes physiques. Retirer uniquement
// leurs trois pièces visuelles, sans toucher aux lots communs à la faune et au sol.
// Un même pied exact relie les pièces quel que soit leur ordre dans les lots.
function allees(decor){
  const pied=o=>o.p[0]+'/'+o.p[2],arbres=new Map(),retirer=new Set();
  for(const o of decor.obstacles)if(o.genre==='tronc'){
    const cle=pied(o);
    assert(o.type==='prism'&&!arbres.has(cle),'Obstacle de bord ambigu '+cle);
    arbres.set(cle,{obstacle:o});
  }
  for(const lot of decor.lots)for(const o of lot.objets){
    const piece=o.collision==='tronc'?'tronc':o.shape==='foliage'?'couronne':
      o.shape==='cylinder'&&o.s[1]===.45&&(o.mat===24||o.mat===16)?'bande':null;
    if(!piece)continue;
    const cle=pied(o),a=arbres.get(cle);
    if(piece==='couronne'&&!a&&o.mat!==11)continue;
    if(piece==='bande'&&(!a||Math.abs(o.p[1]-a.obstacle.p[1]+a.obstacle.s[1]/2-1.1)>1e-5))continue;
    assert(a&&!a[piece],'Pièce d’arbre isolée ou en double '+piece+' '+cle);
    a[piece]=o;retirer.add(o);
  }
  const poses=[];
  for(const [cle,{obstacle,tronc,bande,couronne}] of arbres){
    assert(tronc&&bande&&couronne,'Arbre de bord incomplet '+cle);
    const hauteur=tronc.s[1]/.84,y=tronc.p[1]-tronc.s[1]/2;
    assert(tronc.shape==='cylinder'&&tronc.mat===10&&couronne.mat===11&&
      obstacle.p[1]===tronc.p[1]&&obstacle.s[1]===tronc.s[1]&&
      Math.abs(couronne.p[1]-y-.8*hauteur)<1e-5&&Math.abs(couronne.s[1]-.4*hauteur)<1e-5&&
      ['conifere','feuillu'].includes(tronc.essenceArbre)&&couronne.essenceArbre===tronc.essenceArbre,
      'Géométrie ou essence de bord inattendue '+cle);
    // Tuile 8 sans triangles. La pose contient le pied, la largeur du houppier,
    // la hauteur totale et le diamètre du tronc. Le champ emissive code ici
    // le conifère. Le shader redessine la bande ivoire à 1,10 m du pied.
    poses.push({p:[tronc.p[0],y,tronc.p[2]],s:[couronne.s[0],hauteur,tronc.s[0]],
      r:[0,couronne.r[1],0],mat:10,color:tronc.color,emissive:tronc.essenceArbre==='conifere'});
  }
  return {retirer,poses};
}
// Marseille hors des parcs : calcaire clair et garrigue sèche, pas du gazon.
// Les teintes de terrain du Web partent d'un vert de prairie ; l'export natif
// remplace ce vert par de l'herbe sèche, des plaques de roche et des touffes
// de chêne kermès, au grain de la maille de 12 m. Le calcaire de la côte, les
// talus et le sol des îlots, presque blancs au soleil, prennent le gris chaud
// de la pierre de Cassis. Le sable et les pelouses du Prado gardent leur teinte.
// Quatrième valeur rendue : vrai où la garrigue pousse. Elle passe dans la
// matière du sommet (solVille), et le fragment y dessine les touffes.
const HERBE_SECHE={printemps:[.250,.245,.125],ete:[.325,.270,.160],automne:[.290,.245,.145],hiver:[.255,.235,.140]};
function garrigue(saison,c){
  const seche=HERBE_SECHE[saison],roche=[.272,.254,.214],touffe=[.098,.110,.056];
  const axe=B.decor.indexAxe(c);
  const tirage=(a,b)=>{
    let h=(Math.imul(a|0,2654435761)^Math.imul(b|0,40503))>>>0;
    h=Math.imul((h>>>16)^h,0x45d9f3b)>>>0;h=Math.imul((h>>>16)^h,0x45d9f3b)>>>0;
    return (((h>>>16)^h)&0x7fffffff)/0x7fffffff;
  };
  const lisse=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const bruit=(x,z)=>{
    const i=Math.floor(x),j=Math.floor(z),u=lisse(0,1,x-i),v=lisse(0,1,z-j);
    return (tirage(i,j)*(1-u)+tirage(i+1,j)*u)*(1-v)+(tirage(i,j+1)*(1-u)+tirage(i+1,j+1)*u)*v;
  };
  return (x,z,ny,[r,g,b],accotement)=>{
    // Part végétale de la teinte : le jaune-vert de l'herbe, quelle que soit la
    // saison. Le sable, la roche et le sol des rues n'en ont pas.
    const clair=Math.max(r,g),vif=(Math.min(r,g)-b)/clair;
    let vert=Math.max(lisse(.16,.34,vif)*lisse(.90,.97,g/r),lisse(1.02,1.25,g/r));
    // Pelouses arrosées des plages du Prado et du parc Borély.
    const i=axe(x,z,300,true).i,arrose=i>=0?lisse(4950,5300,i*c.pas):0,pente=1-ny;
    const mineral=accotement?0:lisse(.26,.40,Math.min(r,g,b))*(1-lisse(.36,.46,(r-b)/clair))*(1-vert);
    vert*=1-.72*arrose;
    if(vert<=0&&mineral<=0)return [r,g,b,false];
    const large=bruit(x*.021,z*.021),fin=bruit(x*.061+7.3,z*.061-3.1),grain=tirage(Math.round(x),Math.round(z));
    const pierre=accotement?.15*fin:Math.min(.90,.80*lisse(.48,.80,.45*large+.55*fin+1.1*(1-ny))+.5*lisse(.25,.48,clair));
    const kermes=accotement?.25*grain:.85*lisse(.46,.66,.5*bruit(x*.034-11,z*.034+5)+.5*grain)*(1-.60*pierre);
    // Roche nue des talus, dallage à plat ; un peu d'herbe sèche sur les replats
    // des pentes. La côte garde un peu de sa clarté.
    const talus=lisse(.02,.12,pente),herbe=.45*talus*(1-lisse(.25,.45,pente))*lisse(.42,.70,fin);
    const teinte=[r,g,b].map((t,k)=>{
      let q=seche[k]+(roche[k]-seche[k])*pierre;
      q+=(touffe[k]-q)*kermes;
      if(accotement)q*=.74;
      let m=(roche[k]*talus+[.212,.203,.185][k]*(1-talus))*(.84+.32*large);
      m+=(seche[k]-m)*herbe;
      return t+(q*(.92+.16*grain)-t)*vert+(.10*t+.90*m-t)*mineral;
    });
    const pousse=Math.max(vert*(.45+.55*talus),mineral*talus)*(1-arrose);
    return [...teinte,!accotement&&pousse*(.40+1.1*bruit(x*.034-11,z*.034+5))>.42];
  };
}
// Matière du sol de Marseille hors accotements : 25,25, ou 25,375 où pousse la
// garrigue (même couche de sol que 25). Interpolée, elle ouvre le semis en douceur.
const solVille=maquis=>maquis?25.375:25.25;
// Blocs du rivage et quai de Rive-Neuve : presque blancs dans la palette du
// Web, ils passaient pour du plâtre. Ils prennent la pierre des talus.
const pierreVille=o=>{
  const ton=/^bitume-lieu-galet/.test(o.shape)?.40:o.shape==='box'&&o.mat===23.125&&o.s[0]>20&&o.s[1]<4?.36:1;
  return ton===1?o:{...o,color:o.color.map(x=>x*ton)};
};
// Terrain réellement dessiné : nappes de terrain, accotements et soutènements,
// sans l'eau ni le panorama. Rend la plus haute surface à la verticale d'un
// point, ou null. Les façades s'y calent (bati.cjs).
function terrainDessine(decor){
  const PAS=12,cases=new Map(),triangles=[];
  for(const n of decor.nappes){
    if(!n.indices.length||n.sommets[9]===12||n.surfaceType==='panorama')continue;
    const s=n.sommets;
    for(let i=0;i<n.indices.length;i+=3){
      const t=[0,1,2].flatMap(k=>[...s.subarray(13*n.indices[i+k],13*n.indices[i+k]+3)]);
      if(Math.abs((t[5]-t[8])*(t[0]-t[6])+(t[6]-t[3])*(t[2]-t[8]))<1e-6)continue;
      const [x0,x1,z0,z1]=[Math.min(t[0],t[3],t[6]),Math.max(t[0],t[3],t[6]),Math.min(t[2],t[5],t[8]),Math.max(t[2],t[5],t[8])].map(v=>Math.floor(v/PAS));
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        const cle=x*65536+z;let l=cases.get(cle);if(!l)cases.set(cle,l=[]);l.push(t);
      }
    }
  }
  return (x,z)=>{
    let y=-Infinity;
    for(const [ax,ay,az,bx,by,bz,cx,cy,cz] of cases.get(Math.floor(x/PAS)*65536+Math.floor(z/PAS))||[]){
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det;
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)y=Math.max(y,u*ay+v*by+(1-u-v)*cy);
    }
    return y>-Infinity?y:null;
  };
}
// Marseille : le bâti BD TOPO quitte les lots d'objets et le registre commun
// pour sa propre archive (bati.cjs). Les repères que la coupe des objets à
// 622 m ne laisse jamais voir (Notre-Dame de la Garde à 993 m de l'axe, la
// Joliette, les Cinq-Avenues) l'accompagnent dans un anneau à longue portée.
const batiNatif=require('./bati.cjs');
// Tour du Vieux-Port vu de la piste : quai du Port, Panier, quai des Belges,
// Canebière, forts, Major, Pharo (tools/preparer-marseille-rive-nord.mjs).
const riveNord=require('./rive-nord-data.json').batiments;
// Ils remplacent les volumes simples du Web, boîtes sans façade : rangée du
// quai, Panier, hôtel de ville, Joliette, forts, musée et palais du Pharo.
// Restent le quai, l'Ombrière, les bateaux et la passerelle du fort.
function volumeRemplace(o){
  if(o.collision||o.arbreVille||!['box','bevel','sphere'].includes(o.shape))return false;
  const [x,,z]=o.p,dans=(x0,x1,z0,z1)=>x>x0&&x<x1&&z>z0&&z<z1,pres=(cx,cz,r)=>Math.hypot(x-cx,z-cz)<r;
  if(dans(-700,260,-700,39))return true;
  if(pres(-1004,-59,62))return o.s[0]!==76;
  if(pres(-940,70,40))return o.mat===23.125&&o.s[0]<60;
  return pres(-898,567,66)&&[23.125,23].includes(o.mat)||pres(-1222,226,62)&&[13.2,23.875,22.125].includes(o.mat);
}
const JAMAIS_VU=700;   // la coupe des objets est à 622 m, plus le rayon de leur lot
// Pins, cyprès et platanes de src/marseille-decor.js. Le module botanique du
// Web n'est pas chargé ici (ses maillages d'arbres n'ont pas d'usage natif) :
// un relevé prend sa place le temps de construire le décor et ne garde que
// le pied, la taille, le cap et l'essence de chaque arbre.
function avecArbres(construire){
  const reel=B.botanique;
  B.botanique={VARIANTES:1,nomForme:()=>'',matiere:()=>26.25,
    modeles:(essence,qualite,pose)=>({proche:[{shape:'box',p:pose.p.slice(),s:pose.s.slice(),r:pose.r.slice(),
      mat:0,color:[0,0,0],arbreVille:essence}],loin:[]})};
  try{return construire();}
  finally{if(reel)B.botanique=reel;else delete B.botanique;}
}
function ville(c,decor){
  const versAxe=(x,z)=>{
    let d=Infinity;
    for(let i=0;i<c.n;i++)d=Math.min(d,Math.hypot(c.x[i]-x,c.z[i]-z));
    return d;
  };
  const retires=new Set(),reperes=[],arbres=[];
  for(const l of decor.lots)for(const o of l.objets){
    if(o.architecture==='marseille-bati'){retires.add(o);continue;}
    if(o.arbreVille){
      // Plante native : pied enterré de 50 cm, hauteur, cap, largeur
      // relative, graine, genre. Genre 1 : épicéa serré en fuseau, qui tient
      // lieu de cyprès de Provence. Genre .5 : pin, silhouette du chêne (cap sous π), vert en
      // toute saison. Genre 0 et cap au-dessus de π : hêtre (platane).
      const cypres=o.arbreVille==='conifere',pin=o.arbreVille==='pin';
      const cap=(o.r[1]%Math.PI+Math.PI)%Math.PI+(cypres||pin?0:Math.PI);
      arbres.push([o.p[0],o.p[1]-o.s[1]/2-.5,o.p[2],o.s[1]+.5,cap,cypres?.16:Math.min(.98,o.s[0]/o.s[1]),
        (Math.abs(o.p[0]*.731+o.p[2]*.377)%1),cypres?1:pin?.5:0]);
      retires.add(o);continue;
    }
    if(volumeRemplace(o)){retires.add(o);continue;}
    if(!o.shape||o.collision||versAxe(o.p[0],o.p[2])<=JAMAIS_VU)continue;
    retires.add(o);reperes.push(o);
  }
  // Aucun arbre dans un mur, sous la terrasse d'un fort ni dans un immeuble.
  const emprises=riveNord.map(f=>{
    const P=[];
    for(let i=0;i<f.cm.length;i+=2)P.push([(f.x+f.cm[i])/100,(f.z+f.cm[i+1])/100]);
    return {P,crete:f.y1/100,rayon:Math.max(...P.map(p=>Math.hypot(p[0]-f.x/100,p[1]-f.z/100))),x:f.x/100,z:f.z/100};
  });
  const libre=([x,y,z])=>!emprises.some(({P,crete,rayon,x:cx,z:cz})=>{
    if(Math.hypot(x-cx,z-cz)>rayon+2)return false;
    let dans=false;
    for(let i=0,j=P.length-1;i<P.length;j=i++){
      const [ax,az]=P[i],[bx,bz]=P[j],dx=bx-ax,dz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
      if(Math.hypot(x-ax-k*dx,z-az-k*dz)<1.8)return true;
      if((az>z)!==(bz>z)&&x<dx*(z-az)/dz+ax)dans=!dans;
    }
    return dans&&!(y+.5>crete-1.2);
  });
  return {retires,reperes,arbres:arbres.filter(libre)};
}
function ecrireBati(c,decor,R,urbain){
  const {donnees,stats}=batiNatif.construire(B,c,{reperes:urbain.reperes,R,arbres:urbain.arbres||[],complement:riveNord,terrain:terrainDessine(decor)});
  fs.writeFileSync(path.join(destination,c.id+'.bati'),donnees);
  console.log(JSON.stringify({id:c.id+'.bati',immeubles:stats.immeubles,stands:stats.exclus.length,reperes:urbain.reperes.length,
    sommets:stats.sommets,volumes:stats.triangles[0],detail:stats.triangles[1],lointain:stats.triangles[2],lots:stats.lots,
    pignonsPerces:stats.pignonsPerces,entrees:stats.entrees,
    arbres:stats.arbres,premierRang:stats.premierRang,toitures:stats.toitures,mitoyennes:stats.mitoyennes,
    emprisesEnDouble:stats.memeSens,toitsPlatsSansAcrotere:stats.sansRetrait,brut:stats.brut,octets:donnees.length}));
  return stats;
}
// Largeur libre de part et d'autre de la chaussée, pour les caméras de bord de
// piste de la démonstration (Realisateur.hpp). Un octet par point de l'axe et
// par côté, en décimètres au-delà du bord : la limite de la conduite, ramenée
// au muret des stands, puis à l'obstacle le plus proche qui masquerait la vue.
// Troncs, panneaux et poteaux comptent ; un arc ou un portique enjambe la piste.
function couloir(k,c,decor,retires){
  const brut=fs.readFileSync(path.join(destination,k.id+'.bin')),n=brut.readUInt32LE(0);
  assert.equal(n,c.n,'Axe et couloir différents '+k.id);
  const bord=[-1,1].map(cote=>Array.from({length:n},(_,i)=>B.circuit.largeurA(c,i*c.pas,cote)));
  const libre=[-1,1].map((cote,j)=>Array.from({length:n},(_,i)=>B.conduite.limiteCote(c,i*c.pas,cote)-bord[j][i]));
  const S=c.stands;
  if(S)for(let i=0;i<n;i++){
    const s=i*c.pas,j=+(S.cote>0),dans=[0,c.longueur].some(t=>s+t>=S.debut-4&&s+t<=S.fin+4);
    if(dans)libre[j][i]=Math.min(libre[j][i],Math.abs(S.dMur)-.3-bord[j][i]);
  }
  const axe=B.decor.indexAxe(c);
  let obstacles=0;
  for(const l of decor.lots)for(const o of l.objets){
    if(retires?.has(o)||Math.max(...o.s)>100)continue;
    const r=axe(o.p[0],o.p[2],60,true);
    if(!r||r.i<0)continue;
    const dx=o.p[0]-c.x[r.i],dz=o.p[2]-c.z[r.i],ct=Math.cos(c.cap[r.i]),st=Math.sin(c.cap[r.i]);
    const d=dz*ct-dx*st,j=+(d>0);
    // Demi-encombrement de la boîte tournée (rz·ry·rx, comme dans FERRO) en
    // long, en hauteur et en travers de la piste.
    const [cx,cy,cz]=[0,1,2].map(i=>Math.cos(o.r?.[i]||0)),[sx,sy,sz]=[0,1,2].map(i=>Math.sin(o.r?.[i]||0));
    const axes=[[cy*cz,cy*sz,-sy],[sx*sy*cz-cx*sz,sx*sy*sz+cx*cz,sx*cy],[cx*sy*cz+sx*sz,cx*sy*sz-sx*cz,cx*cy]];
    const demi=f=>axes.reduce((t,a,i)=>t+.5*o.s[i]*Math.abs(f(a)),0);
    const haut=demi(a=>a[1]),y=o.p[1]-c.y[r.i];
    if(y+haut<.95||y-haut>3.4)continue;
    const long=demi(a=>a[0]*ct+a[2]*st)+2,reste=Math.abs(d)-demi(a=>a[2]*ct-a[0]*st)-bord[j][r.i];
    if(Math.abs(d)<bord[j][r.i]||reste>6)continue;
    ++obstacles;
    for(let m=Math.ceil(long/c.pas),i=-m;i<=m;i++){
      const q=c.ouvert?Math.max(0,Math.min(n-1,r.i+i)):(r.i+i+n)%n;
      libre[j][q]=Math.min(libre[j][q],reste);
    }
  }
  const table=Buffer.alloc(4+2*n);
  entier(table,0,n);
  for(let i=0;i<n;i++)for(const j of [0,1])table[4+2*i+j]=Math.max(0,Math.min(255,Math.floor(10*libre[j][i])));
  fs.writeFileSync(path.join(destination,k.id+'.rails'),table);
  console.log(JSON.stringify({id:k.id+'.rails',points:n,obstacles,octets:table.length}));
}
function exporter(k){
  const c=circuit(k),decor=k.id==='marseille'?avecArbres(()=>paysage(c,'automne')):paysage(c,'automne');
  const archive=new Archive();
  const R=ctx.FRender.shared.geometry(false);
  const urbain=k.id==='marseille'?ville(c,decor):null,seche=urbain&&garrigue('automne',c);
  const centres=[];
  for(const a of c.couverts||[])for(let u=a.debut-4;u<=a.fin+4;u+=4)centres.push(B.circuit.point(c,u,0));
  // La dalle du garage couvre le terre-plein : pas de brins à travers le béton.
  const atelier=decor.lots.flatMap(l=>l.objets.filter(o=>o.partie==='socle-atelier'));
  const cap=atelier.length&&B.circuit.echantillon(c,Number.isFinite(c.stands.sBox)?c.stands.sBox:(c.stands.garage0+c.stands.garage1)/2,{}).cap;
  const couverte=(s,bande)=>atelier.some(o=>{
    const co=Math.cos(cap),si=Math.sin(cap),coins=bande.map(i=>[s[13*i]-o.p[0],s[13*i+2]-o.p[2]]);
    const large=coins.map(([x,z])=>z*co-x*si),milieu=coins.reduce((m,[x,z])=>m+(x*co+z*si)/4,0);
    return Math.abs(milieu)<o.s[0]/2&&Math.min(...large)<o.s[2]/2&&Math.max(...large)>-o.s[2]/2;
  });
  for(const n of decor.nappes){
    if(!n.indices.length)continue;
    const s=n.sommets;
    let genre=genreNappe(n);
    // À Marseille, les immeubles se voient jusqu'à 1 500 m. Le sol ordinaire
    // sort à 622 m et prend la couleur du ciel dès 294 m : tours, pins et
    // colline de la Garde flottaient au-dessus de la brume. Tout le terrain
    // de la ville y garde donc la portée du panorama, sans fondu vers lui.
    // Sa matière (solVille) le signale au fragment.
    const ville=urbain&&!genre;
    if(ville)genre=3;
    // Les triangles enherbables sont explicitement marqués par FERRO.
    // Ne jamais semer sur le terre-plein vertical qui ferme le talus.
    if(genre===1&&n.herbeTriangles){
      for(let j=0;j<n.herbeTriangles.length;j+=2){
        const i=n.herbeTriangles[j],ii=n.indices;
        assert(n.herbeTriangles[j+1]===i+3&&ii[i]===ii[i+3]&&ii[i+2]===ii[i+4]);
        const [a,b,c,d]=[ii[i],ii[i+1],ii[i+2],ii[i+5]];
        if(Math.max(Math.abs(s[13*a+1]-s[13*b+1]),Math.abs(s[13*c+1]-s[13*d+1]))>1.8)continue;
        // Les galeries et les tunnels ont une dalle rapportée.
        if(centres.some(p=>Math.pow(p[0]-s[13*a],2)+Math.pow(p[2]-s[13*a+2],2)<17*17))continue;
        if(couverte(s,[a,b,c,d]))continue;
        archive.bandes.push(archive.n+a,archive.n+b,archive.n+c,archive.n+d);
      }
    }
    const sec=n.surfaceType==='terrain'||genre===1?seche:null;
    const plage=archive.ajouter(s.length/13,n.indices,i=>{
      const j=13*i;
      let teinte=[s[j+10],s[j+11],s[j+12],false];
      if(sec&&(genre!==1||s[j+9]===25))teinte=sec(s[j],s[j+2],s[j+4],teinte,genre===1);
      const [rouge,vert,bleu,maquis]=teinte;
      return [s[j],s[j+1],s[j+2],s[j+3],s[j+4],s[j+5],pigment(rouge,vert,bleu,ville&&s[j+9]===25?solVille(maquis):s[j+9])];
    });
    archive.lots.push([...n.centre,n.rayon,...plage,0,1,genre]);
  }
  const groupes=new Map(),bords=allees(decor);
  for(const l of decor.lots)for(const o of l.objets){
    if(bords.retirer.has(o)||urbain?.retires.has(o))continue;
    const g=enregistrer(o.shape,R);
    const cle=[o.shape,Math.floor(o.p[0]/84),Math.floor(o.p[2]/84)].join('/');
    if(!groupes.has(cle))groupes.set(cle,{g,liste:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
    const groupe=groupes.get(cle),r=g.rayon*Math.max(...o.s.map(Math.abs));
    for(let i=0;i<3;i++){
      groupe.min[i]=Math.min(groupe.min[i],o.p[i]-r);groupe.max[i]=Math.max(groupe.max[i],o.p[i]+r);
    }
    groupe.liste.push(urbain?pierreVille(o):o);
  }
  // Les lots de 420 m du sous-bois sont déjà regroupés par forme.
  for(const {objets} of sousBois(c,decor)){
    const g=enregistrer(objets[0].shape,R);
    const centre=[0,1,2].map(j=>objets.reduce((total,o)=>total+o.p[j],0)/objets.length);
    const rayon=Math.max(...objets.map(o=>Math.hypot(...o.p.map((x,j)=>x-centre[j]))+g.rayon*Math.max(...o.s)));
    archive.lots.push([...centre,rayon,...g.plageMetal,archive.poses.length,objets.length,4]);
    archive.poses.push(...objets);
  }
  for(const {liste,g,min,max} of groupes.values()){
    const centre=min.map((x,i)=>(x+max[i])/2),rayon=Math.hypot(...max.map((x,i)=>x-centre[i]));
    archive.lots.push([...centre,rayon,...g.plageMetal,archive.poses.length,liste.length,4]);
    archive.poses.push(...liste);
  }
  // Une hauteur par nœud de la grille source, également utilisée par les
  // plantations. Le fond immergé reste visible mais n'accueille pas d'arbre.
  // Marseille possède son propre bâti et une grille par îlot. On n'y plante
  // pas de forêt rurale supplémentaire.
  const sol={nx:0,nz:0,...decor.maillageSol};
  sol.altitudes=new Float32Array(sol.nx*sol.nz);
  for(let j=0;j<sol.nz;++j)for(let i=0;i<sol.nx;++i){
    const x=sol.x0+i*sol.pas,z=sol.z0+j*sol.pas,y=sol.H[j*sol.nx+i];
    const eau=decor.niveauEauA?decor.niveauEauA(x,z):decor.niveauEau;
    sol.altitudes[j*sol.nx+i]=Number.isFinite(eau)&&y<eau+.12?-1e5:y;
  }
  archive.spectateurs=foule(c,decor,archive);
  faune(k,c,decor,R);
  if(bords.poses.length){
    const poses=bords.poses;
    const centre=[0,1,2].map(j=>poses.reduce((s,o)=>s+o.p[j],0)/poses.length);
    const rayon=Math.max(...poses.map(o=>Math.hypot(...o.p.map((p,j)=>p-centre[j]))+Math.hypot(o.s[0]/2,o.s[1])));
    archive.lots.push([...centre,rayon,0,0,archive.poses.length,poses.length,8]);
    archive.poses.push(...poses);
  }
  const sections=[...(c.couverts||(c.tunnel?[c.tunnel]:[]))];
  if(c.stands)sections.push({...c.stands,type:'stands'});
  // La voie détachée de l'ovale traverse le bois planté par Monde.hpp : des disques
  // gardent libres la chaussée, le box et ses mécaniciens.
  if(c.stands?.detachee){
    for(let s=c.stands.debut;s<=c.stands.fin;s+=8){
      const bande=B.circuit.bandeStands(c,s,{}),q=B.circuit.echantillon(c,s,{}),d=(bande.min+bande.max)/2;
      sections.push({debut:q.x-Math.sin(q.cap)*d,fin:q.z+Math.cos(q.cap)*d,mur:(bande.max-bande.min)/2+6,type:'reserve'});
    }
  }
  archive.ecrire(k.id,sections,sol);
  palettes(k,decor,archive.n);
  if(urbain)ecrireBati(c,decor,R,urbain);
  couloir(k,c,decor,urbain?.retires);
  fetes.ecrire(k,c,decor);
}
const fetes=require('./fetes.cjs')({B,Archive,terrainDessine,R:ctx.FRender.shared.geometry(false)});
const personnages=require('./scene.cjs');
if(require.main===module){
  assert(destination,'node decor.cjs <dossier Resources>');
  fs.mkdirSync(destination,{recursive:true});
  for(const k of catalogue)exporter(k);
  bibliotheque.ecrire('formes');
  personnages.ecrire(destination);
}else module.exports={catalogue,circuit,paysage,fetes,sousBois,pigment,garrigue,couloir,B,
  // Régénère la seule archive du bâti (node bati.cjs <dossier Resources>).
  ecrireBati(){
    assert(destination,'node bati.cjs <dossier Resources>');
    const k=catalogue.find(k=>k.id==='marseille'),c=circuit(k),decor=avecArbres(()=>paysage(c,'automne'));
    return {c,stats:ecrireBati(c,decor,ctx.FRender.shared.geometry(false),ville(c,decor))};
  }};
