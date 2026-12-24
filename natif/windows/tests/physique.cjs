// Exécute les vrais tubes du pont et le module p65 assemblé sans fenêtre.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const cwd=process.argv[2];
assert(cwd,'node tests/physique.cjs DOSSIER_RESSOURCES');
const circuits=fs.readFileSync(path.join(cwd,'index.txt'),'utf8').trim().split(/\r?\n/).map(s=>s.split('\t'));
assert.equal(circuits.length,9);
const cmd=(...args)=>{
  const q=new Float64Array(24);
  q.set(args);
  return Buffer.from(q.buffer);
};
const depart=(i,participants,joueurs=1,pluie=0,feux=0,gommes=[-1,-1,-1,-1])=>{
  const id=Buffer.from(circuits[i][0]);
  const taille=Buffer.alloc(4);
  taille.writeUInt32LE(id.length);
  return Buffer.concat([cmd(1,+circuits[i][3],participants,3,pluie,joueurs,1,1,42,feux,2,0,...gommes),taille,id]);
};
const pas=(n,...entrees)=>cmd(2,n,0,1,0,1,-1,0,...entrees);
const ia=(n,pluie=0)=>cmd(2,n,pluie,1,1,0,-1);
const ovale=circuits.findIndex(([nom])=>nom==='ovale-des-forges');
// Un paquet complet porte son propre moteur : c'est lui que BITUME.exe lance.
const duPaquet=path.join(cwd,'physique.cjs');
const pont=fs.existsSync(duPaquet)?duPaquet:path.join(__dirname,'..','physique.cjs');
function verifierSceneCompacte(buf){
  assert(buf.byteLength>=1103*8);
  if(buf.byteLength===1103*8)return null;
  const surplus=buf.byteLength-1103*8;
  assert.equal(surplus%4,0,'scène compacte non alignée sur Float32');
  const s=new Float32Array(Uint8Array.from(buf.subarray(1103*8)).buffer);
  assert(s.length>=64,'en-tête de scène tronqué');
  const nP=s[1],nG=s[2],F=s[3];
  assert(Number.isInteger(F)&&F>=1&&F<=64,'F invalide : '+F);
  assert(Number.isInteger(nP)&&nP>=0&&nP<=1536,'nbPieces invalide : '+nP);
  assert(Number.isInteger(nG)&&nG>=0&&nG<=512,'nbGrains invalide : '+nG);
  const entete=64+2*F;
  assert.equal(s.length,entete+nP*20+nG*8,'taille compacte inattendue');
  for(let i=0;i<s.length;i++)assert(Number.isFinite(s[i]),'flottant non fini dans la scène');
  let curseur=0;
  for(let f=0;f<F;f++){
    const prem=s[64+2*f],nb=s[64+2*f+1];
    assert(Number.isInteger(prem)&&Number.isInteger(nb)&&nb>=0);
    if(nb>0){assert.equal(prem,curseur);curseur+=nb;}
  }
  assert.equal(curseur,nP,'somme des lots != nbPieces');
  return {s,F,nP,nG,entete,octets:surplus};
}
function lancer(input,mode=[],echec=false,script=pont,repertoire=cwd){
  const rep=spawnSync(process.execPath,[script,...mode],{
    cwd:repertoire,input:Buffer.concat(input),maxBuffer:192*1024*1024
  });
  assert.ifError(rep.error);
  const b=rep.stdout;
  let p=0;
  function prochain(attendu=1){
    const etat=b.readUInt32LE(p),n=b.readUInt32LE(p+4);
    p+=8;
    const r=b.subarray(p,p+n);
    p+=n;
    if(etat===2&&attendu!==2)throw new Error(r.toString());
    assert.equal(etat,attendu);
    assert.equal(r.byteLength,n);
    return r;
  }
  if(!echec&&rep.status!==0)throw new Error(rep.stderr+' '+b.subarray(-512));
  assert.equal(rep.status,echec?1:0);
  assert.equal(prochain().toString(),mode.length?'route':'5.12.0');
  let derniereScene=null,scenesRecues=0,tramesSansScene=0,octetsMax=0;
  return {
    prochain, fini:()=>assert.equal(p,b.length),
    stats:()=>({derniereScene,scenesRecues,tramesSansScene,octetsMax}),
    trame(n=1){
      let t;
      for(let i=0;i<n;i++){
        const buf=prochain();
        const sc=verifierSceneCompacte(buf);
        if(sc){derniereScene=sc;scenesRecues++;octetsMax=Math.max(octetsMax,sc.octets);}
        else tramesSansScene++;
        t=new Float64Array(Uint8Array.from(buf.subarray(0,1103*8)).buffer);
      }
      return t;
    }
  };
}
for(let i=0;i<9;i++){
  const r=lancer([depart(i,12,1,1),...Array(6).fill(ia(120,1))]);
  const grille=r.trame(),t=r.trame(720);
  assert.equal(grille[14],12);
  assert.equal(grille[5],0);
  assert.equal(t[5],720);
  assert(Math.abs(t[0]-6)<1e-8 && t[13]>1000);
  assert(t.every(Number.isFinite));
  const places=new Set();
  for(let k=48;k<528;k+=40){
    assert(t[k+37]-grille[k+37]>20&&t[k+23]>=2);
    assert.equal(t[k+19],2);
    assert(t[k+27]>0&&t[k+27]<1);
    for(const d of t.subarray(k+31,k+35))assert(d>=-.085&&d<=.075);
    places.add(t[k+22]);
  }
  assert.equal(places.size,12);
  r.fini();
  console.log(circuits[i][0],t[13],'triangles, 12 monoplaces, 720 pas');
}
{
  const r=lancer([depart(0,12,4,0,0,[0,1,2,3]),cmd(3,3,0),
    pas(85,1,0,0,0,0,0,0,0,.5,0,0,1,.75),cmd(4,3),
    pas(1,0,1,0,0,0,0,0,0,0,0,0,0,0,1),pas(1,0,0,0,0,0,1,0,0,0,1),
    depart(ovale,1),pas(120,0,1),pas(120,1,0)]);
  assert(r.trame()[32]);
  assert.equal(r.trame()[48+20],3);
  const t=r.trame(85);
  assert.equal(t[128+5],2);
  assert(t[49]>t[169]&&t[169]>t[129]&&t[129]>t[89]);
  assert.equal(r.trame()[168+36],0);
  assert.equal(r.trame()[982],9);
  assert.equal(r.trame()[982],6);
  assert.equal(r.trame()[982],0);
  assert.equal(r.trame()[982],1);
  assert.equal(r.trame(119)[982],0);
  assert.equal(r.trame()[982],1);
  assert.equal(r.trame(119)[982],0);
  r.fini();
}
{
  const r=lancer([depart(ovale,12,1,0,1),...Array(4).fill(ia(120)),...Array(4).fill(ia(120)),
    depart(0,1),...Array(8).fill(ia(120)),ia(3)]);
  r.trame();const retenue=r.trame(480),vert=r.trame(480);
  assert(retenue[6]>0&&retenue[0]===0&&vert[6]<0&&vert[0]>0);
  r.trame();
  const avant=r.trame(962),frein=r.trame();
  assert.equal(avant[982],0);
  assert.equal(frein[982],1);
  assert(frein[538]>0&&[543,551,559,567].some(i=>frein[i]>0));
  r.fini();
}
{
  // Une épave sur la piste : jaune, voiture de sécurité, puis piste libre. Le mot
  // des feux stop le dit au tableau de bord et tout le peloton ralentit.
  const r=lancer([depart(0,12,2),cmd(16,0),...Array(42).fill(ia(120))]);
  r.trame(2);
  const suite=[0],allures=[];
  for(let i=0;i<5040;i++){
    const t=r.trame(),etat=t[982]/4096&3;
    if(etat!==suite.at(-1))suite.push(etat);
    if(etat===2)allures.push(Math.max(...[...Array(11).keys()].map(k=>t[88+40*k+1])));
  }
  assert.deepEqual(suite,[0,1,2,3,0]);
  console.log(`Épave sur la piste : voiture de sécurité ${(allures.length/120).toFixed(1)} s, puis piste libre.`);
  assert(allures.at(-1)<27,'allure sous voiture de sécurité : '+allures.at(-1));
  r.fini();
}
{
  // Drapeau bleu : le joueur reste sur la grille de l'ovale. Il ne le voit que
  // quand le meneur, un tour devant, arrive à moins de 120 m derrière lui.
  const i=circuits.findIndex(c=>c[0]==='ovale-des-forges'),L=+circuits[i][3];
  const r=lancer([depart(i,12),...Array(46).fill(cmd(2,120,0,0,0,0,-1,0,0,1))]);
  r.trame();
  let vus=0,dernier=0;
  for(let k=0;k<5520;k++){
    const t=r.trame(),qui=t[982]/16384&15;
    if(!qui)continue;
    const s=j=>t[48+40*j],tours=(t[48+40*(qui-1)+37]-t[48+37])/L;
    if(!vus++)assert(((s(0)-s(qui-1))%L+L)%L<=120,'drapeau bleu trop tôt');
    assert(tours>.85&&tours<1.9,'drapeau bleu sans tour de retard : '+tours);
    dernier=k;
  }
  assert(vus>60&&vus<1200&&dernier<5519,'durée du drapeau bleu : '+vus/120+' s');
  console.log(`Tour de retard : drapeau bleu pendant ${(vus/120).toFixed(1)} s.`);
  r.fini();
}
{
  // Captures --stand et --ejecte : pilote sorti au box en feu, puis éjecté en piste.
  const r=lancer([depart(0,12),cmd(15,2,1),depart(0,12),cmd(16,3)]);
  for(const [pieces,dehors] of [[200,1],[10,2]]){
    r.trame(2);
    const s=r.stats().derniereScene;
    assert(s.nP>pieces&&s.nG>0&&s.s[18]===dehors,`scène de capture : ${s.nP} pièces, ${s.nG} grains, pilote ${s.s[18]}`);
  }
  r.fini();
}
{
  const r=lancer([cmd(7,1,1),cmd(7)],['--route']);
  for(let n=0;n<2;n++){
    const b=r.prochain();
    const [points,longueur,origine,bascule,passages,stations]=new Float64Array(Uint8Array.from(b).buffer);
    assert(longueur>3000&&bascule<longueur&&points>1000&&stations>=1&&passages>=1);
    assert(n===0?origine===0:origine>0);
    assert.equal(r.prochain().length,points*10*4);
    for(let i=0;i<passages;i++){
      assert.equal(r.prochain().length,8);
      assert(r.prochain().length&&r.prochain().length);
    }
    for(let i=0;i<stations;i++)assert.equal(r.prochain().length,56);
    const {infos,noms}=JSON.parse(r.prochain());
    assert.equal(infos.n,points);
    assert.equal(r.prochain().length,noms.length*points*8);
  }
  r.fini();
}
{
  const r=lancer([cmd(2,1).subarray(0,27)],[],true);
  assert.match(r.prochain(2).toString(),/tronquée/);
  r.fini();
}
// Transport compact de la scène par les vrais tubes de protocole.js :
// scène partielle, trame inchangée (0 octet), scène vide (en-tête seul),
// scène pleine (1536 pièces, 512 grains) et moteur ancien sans scene.
{
  const pontSource=path.join(__dirname,'..','physique.cjs');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bitume-scene-tube-'));
  try{
    const stubScene=`'use strict';
const F=12,MAX_P=1536,MAX_G=512,ENTETE=64+2*F,GRAINS=ENTETE+MAX_P*20;
const table=new Float64Array(1103),scene=new Float32Array(GRAINS+MAX_G*8);
let coup=0;
function remplir(trame,nP,nG){
  scene.fill(0);scene[0]=trame;scene[1]=nP;scene[2]=nG;scene[3]=F;
  scene[4]=trame;scene[5]=11;scene[6]=2;scene[7]=-5;scene[8]=2.5;
  scene[16]=0.125;scene[17]=9;scene[18]=1;
  scene[16+4*4+2]=2;
  scene[64]=0;scene[65]=nP;
  for(let i=0;i<nP;i++){
    const b=ENTETE+i*20;
    scene[b]=i+0.5;scene[b+1]=2;scene[b+2]=-i;scene[b+3]=1;
    scene[b+4]=1;scene[b+8]=1;scene[b+12]=1;
    scene[b+16]=0.25;scene[b+17]=0.5;scene[b+18]=0.75;scene[b+19]=7;
  }
  for(let i=0;i<nG;i++){
    const b=GRAINS+i*8;
    scene[b]=i+1;scene[b+1]=1.5;scene[b+2]=-i-1;scene[b+3]=0.25;
    scene[b+4]=0.9;scene[b+5]=0.4;scene[b+6]=0.1;scene[b+7]=(i%2)?-0.8:0.6;
  }
}
globalThis.physiqueMetal={
  version:'5.12.0',table,scene,
  depart(){coup=0;table[5]=0;remplir(1,250,17);},
  pas(){coup++;table[5]=coup;if(coup===2)remplir(2,0,0);else if(coup===3)remplir(3,1536,512);},
  demanderPneus(){return true;},replacer(){return true;},finirClassement(){return true;},
  preparerRoute(){},basculerRoute(){},liberer(){}
};`;
    fs.writeFileSync(path.join(tmp,'physique-p65.js'),stubScene);
    const id=Buffer.from('essai');const taille=Buffer.alloc(4);taille.writeUInt32LE(id.length);
    const dep=Buffer.concat([cmd(1,1000,1,1,0,1,1,1,42,0,2,0,-1,-1,-1,-1),taille,id]);
    const r=lancer([dep,pas(3)],[],false,pontSource,tmp);
    const b0=r.prochain();
    const s0=verifierSceneCompacte(b0);
    assert(s0&&s0.s[0]===1&&s0.nP===250&&s0.nG===17&&s0.F===12);
    assert.equal(s0.octets,(64+24+250*20+17*8)*4);
    assert.equal(s0.s[4],1);assert.equal(s0.s[16],0.125);assert.equal(s0.s[17],9);assert.equal(s0.s[18],1);
    assert.equal(s0.s[16+4*4+2],2);
    assert.equal(s0.s[s0.entete],0.5);
    assert.equal(s0.s[s0.entete+249*20],249.5);
    assert.equal(s0.s[s0.entete+249*20+19],7);
    assert.equal(s0.s[s0.entete+250*20],1);
    assert.equal(s0.s[s0.entete+250*20+16*8],17);
    const b1=r.prochain();
    assert.equal(b1.byteLength,1103*8,'trame inchangée : aucun octet de scène attendu');
    const b2=r.prochain();
    const s2=verifierSceneCompacte(b2);
    assert(s2&&s2.s[0]===2&&s2.nP===0&&s2.nG===0);
    assert.equal(s2.octets,(64+24)*4,'scène vide : en-tête minimal seulement');
    const b3=r.prochain();
    const s3=verifierSceneCompacte(b3);
    assert(s3&&s3.s[0]===3&&s3.nP===1536&&s3.nG===512);
    assert.equal(s3.octets,(64+24+1536*20+512*8)*4);
    assert.equal(s3.s[s3.entete],0.5);
    assert.equal(s3.s[s3.entete+1535*20],1535.5);
    assert.equal(s3.s[s3.entete+1536*20],1);
    assert.equal(s3.s[s3.entete+1536*20+511*8],512);
    r.fini();
    console.log(`Scène compacte par tubes : partielle ${s0.octets} o, inchangée 0 o, vide ${s2.octets} o, pleine ${s3.octets} o.`);

    const stubAncien=`'use strict';
const table=new Float64Array(1103);
globalThis.physiqueMetal={
  version:'5.12.0',table,
  depart(){table[5]=0;},pas(){table[5]++;},
  demanderPneus(){return true;},replacer(){return true;},finirClassement(){return true;},
  preparerRoute(){},basculerRoute(){},liberer(){}
};`;
    fs.writeFileSync(path.join(tmp,'physique-p65.js'),stubAncien);
    const ra=lancer([dep,pas(2)],[],false,pontSource,tmp);
    for(let i=0;i<3;i++)assert.equal(ra.prochain().byteLength,1103*8);
    ra.fini();
    console.log('Moteur ancien sans scène : trames inchangées (8824 o).');
  }finally{
    fs.rmSync(tmp,{recursive:true,force:true});
  }
}
console.log('PhysX 5.12.0, boîte et pneus, feux, recul, pots, scène compacte et deux fenêtres de route validés.');
