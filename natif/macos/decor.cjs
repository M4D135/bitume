/* BITUME Mac. Les nappes et les objets viennent de decor.js. Une forme
   enregistrée par FERRO n'est écrite qu'une fois pour les neuf circuits. */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const destination=process.argv[2];
assert(destination,'node decor.cjs <dossier Resources>');
fs.mkdirSync(destination,{recursive:true});
const ctx=vm.createContext({console,atob,btoa,performance,TextDecoder,TextEncoder});
ctx.window=ctx;
const lire=nom=>fs.readFileSync(path.resolve(__dirname,'../../src/'+nom+'.js'),'utf8');
for(const nom of [
  'moteur/renderer','world/ferro-human','pilote-anatomie','public','carene','circuit','couverts','circuit-raccords-data','circuit-raccords',
  'route-des-cimes','route-des-cimes-decor','coniferes-alpins','marseille','marseille-relief-data',
  'marseille-bati-data','marseille-bati','marseille-frioul-data','marseille-frioul','marseille-decor',
  'destinations','virages','ferro/vehicle-dynamics','pneus','usure-pneus','chaussee','conduite',
  'obstacles','course','ecologie','saisons','soleil','bords','baikal','batiments','lieux',
  'lagon','ovale-forges-decor','decor'
])vm.runInContext(lire(nom),ctx,{filename:nom});
const B=ctx.BITUME;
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
    [0x42445431,this.n,this.m,this.lots.length,this.poses.length,abris.length,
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
      reel(poses,offset+40,o.emissive?1:0);
      reel(poses,offset+44,o.outdoor===false?1:0);
    });
    const tunnels=Buffer.alloc(abris.length*16);
    abris.forEach((a,i)=>[a.debut,a.fin,a.mur||0,a.type==='stands'?2:a.type==='galerie'?1:0].forEach((v,j)=>reel(tunnels,16*i+4*j,v)));
    const hauteurs=sol?Buffer.from(sol.altitudes.buffer):Buffer.alloc(0);
    const bandes=Buffer.alloc(this.bandes.length*4);
    this.bandes.forEach((v,i)=>entier(bandes,4*i,v));
    const brut=Buffer.concat([enTete,...this.sommets,...this.indices,lots,poses,tunnels,hauteurs,bandes]);
    const donnees=zlib.deflateRawSync(brut,{level:6});
    fs.writeFileSync(path.join(destination,id+'.btd'),donnees);
    console.log(JSON.stringify({id,sommets:this.n,triangles:this.m/3,lots:this.lots.length,
      objets:this.poses.length,spectateurs:this.spectateurs||0,abris:abris.filter(a=>a.type!=='stands').length,bandes:this.bandes.length/4,octets:donnees.length}));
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
  const plageMetal=bibliotheque.ajouter(vertices.length,indices,i=>[...vertices[i],0]);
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
// Les masques de neige, les raccords du littoral et les mélanges des pistes
// multibiomes sont calculés dans le module de terrain, avant l'export.
// La position, le matériau et les indices restent ceux de l'unique BTD.
function palettes(k,reference,n){
  const nappes=reference.nappes.filter(t=>t.indices.length);
  const brut=Buffer.alloc(8+12*n);
  entier(brut,0,0x42545331);entier(brut,4,n);
  let curseur=8;
  for(const saison of ['printemps','ete','hiver']){
    const autres=paysage(circuit(k),saison).nappes.filter(t=>t.indices.length);
    assert.equal(autres.length,nappes.length);
    for(let i=0;i<autres.length;i++){
      const a=nappes[i],b=autres[i],s=b.sommets;
      assert.equal(a.sommets.length,s.length);
      assert.equal(a.indices.length,b.indices.length);
      for(let j=0;j<a.indices.length;j++)assert.equal(a.indices[j],b.indices[j]);
      for(let j=0;j<s.length;j+=13){
        for(let l=0;l<6;l++)assert.equal(a.sommets[j+l],s[j+l]);
        assert.equal(a.sommets[j+9],s[j+9]);
        entier(brut,curseur,pigment(s[j+10],s[j+11],s[j+12],s[j+9]));
        curseur+=4;
      }
    }
  }
  assert.equal(curseur,brut.length);
  const donnees=zlib.deflateRawSync(brut,{level:6});
  fs.writeFileSync(path.join(destination,k.id+'.saisons'),donnees);
  console.log(JSON.stringify({id:k.id,palettes:3,octets:donnees.length}));
}
function exporter(k){
  const c=circuit(k),decor=paysage(c,'automne');
  const archive=new Archive();
  const R=ctx.FRender.shared.geometry(false);
  const centres=[];
  for(const a of c.couverts||[])for(let u=a.debut-4;u<=a.fin+4;u+=4)centres.push(B.circuit.point(c,u,0));
  for(const n of decor.nappes){
    if(!n.indices.length)continue;
    const s=n.sommets;
    const genre=n.surfaceType==='accotement'?1:s[9]===12?2:n.surfaceType==='panorama'?3:0;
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
        archive.bandes.push(archive.n+a,archive.n+b,archive.n+c,archive.n+d);
      }
    }
    const plage=archive.ajouter(s.length/13,n.indices,i=>{
      const j=13*i;
      return [s[j],s[j+1],s[j+2],s[j+3],s[j+4],s[j+5],pigment(s[j+10],s[j+11],s[j+12],s[j+9])];
    });
    archive.lots.push([...n.centre,n.rayon,...plage,0,1,genre]);
  }
  const groupes=new Map();
  for(const l of decor.lots)for(const o of l.objets){
    const g=enregistrer(o.shape,R);
    const cle=[o.shape,Math.floor(o.p[0]/84),Math.floor(o.p[2]/84)].join('/');
    if(!groupes.has(cle))groupes.set(cle,{g,liste:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
    const groupe=groupes.get(cle),r=g.rayon*Math.max(...o.s.map(Math.abs));
    for(let i=0;i<3;i++){
      groupe.min[i]=Math.min(groupe.min[i],o.p[i]-r);groupe.max[i]=Math.max(groupe.max[i],o.p[i]+r);
    }
    groupe.liste.push(o);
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
  const sections=[...(c.couverts||(c.tunnel?[c.tunnel]:[]))];
  if(c.stands)sections.push({...c.stands,type:'stands'});
  archive.ecrire(k.id,sections,sol);
  palettes(k,decor,archive.n);
}
for(const k of catalogue)exporter(k);
bibliotheque.ecrire('formes');
