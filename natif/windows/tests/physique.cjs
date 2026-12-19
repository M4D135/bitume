// Exécute les vrais tubes du pont et le module p65 assemblé sans fenêtre.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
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
function lancer(input,mode=[],echec=false){
  const rep=spawnSync(process.execPath,[pont,...mode],{
    cwd,input:Buffer.concat(input),maxBuffer:96*1024*1024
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
  return {
    prochain, fini:()=>assert.equal(p,b.length),
    trame(n=1){
      let t;
      for(let i=0;i<n;i++){
        const buf=prochain();
        assert.equal(buf.byteLength,1055*8);
        t=new Float64Array(Uint8Array.from(buf).buffer);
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
console.log('PhysX 5.12.0, boîte et pneus, feux, recul, pots et deux fenêtres de route validés.');
