// Port du banc macos/tests/physique-salon.mm. Les deux moteurs et le
// relais restent en mémoire, sans requête réseau ni serveur local.
'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {charger,LiaisonSalon}=require('../physique.cjs');
assert(process.argv[2],'node tests/physique-salon.cjs DOSSIER_RESSOURCES');
process.chdir(process.argv[2]);
const circuit=fs.readFileSync('index.txt','utf8').split(/\r?\n/)[0].split('\t');
const canaux=[];
class PaireLocale {
  constructor() {
    this.id=canaux.length;
    this.readyState=1;
    this.bufferedAmount=this.paquets=this.pneus=0;
    canaux.push(this);
  }
  livrer(m){this.onmessage({data:JSON.stringify(m)});}
  send(d){
    const autre=canaux[1-this.id];
    if(typeof d!=='string'){
      const copie=Uint8Array.from(d);
      assert(copie.length>60);
      assert.equal(copie[0],autre.id);
      copie[0]=this.id;
      if(autre.readyState===1)autre.onmessage({data:copie.buffer});
      ++this.paquets;
      return;
    }
    const m=JSON.parse(d);
    if(m.t==='creer'||m.t==='rejoindre'){
      assert.equal(m.joueurs,2);
      if(this.id)assert.equal(m.code,'TEST');
      this.livrer({t:'salon',role:this.id?'invite':'hote',id:this.id,code:'TEST'});
      if(this.id){
        const salle={t:'salle',membres:[{id:0,nom:'Hôte',joueurs:2},{id:1,nom:'Invité',joueurs:2}]};
        this.livrer(salle);autre.livrer(salle);
      }
    }else{
      assert.equal(m.a,autre.id);
      if(m.m?.t==='pneus-etat')++this.pneus;
      if(autre.readyState===1)autre.livrer({...m,de:this.id});
    }
  }
  close(){this.readyState=3;this.onclose?.();}
}
async function creer(){
  const vm=charger(['physique-p65']),p=vm.physiqueMetal;
  while(!p.version){
    if(p.erreur)throw new Error(p.erreur);
    await new Promise(setImmediate);
  }
  return {liaison:new LiaisonSalon(vm,PaireLocale),s:vm.salonMetal,p,t:p.table,horloge:vm.performance};
}
async function tester(){
  const h=await creer(),g=await creer(),a=h.liaison,b=g.liaison;
  assert.equal(canaux.length,0);
  const horloge=g.horloge.now,processus=performance.now;
  a.ouvrir('Hôte','',2,[-1,-1]);b.ouvrir('Invité','TEST',2,[-1,-1]);
  a.annoncer(0,3,1,1,2,1,2);
  let t=1000;
  async function avancer(n=1){
    for(let i=0;i<n;++i){
      t+=1000/60;
      await a.actualiser(t);
      await b.actualiser(t+9000);
    }
  }
  await avancer(100);
  assert(a.etat.connecte&&b.etat.connecte&&a.etat.hote&&!b.etat.hote&&b.etat.synchronise);
  assert.equal(a.etat.pilotes,4);
  assert.equal(a.etat.machines,2);
  a.pret([2,1]);await avancer(2);
  assert(b.etat.confirmation&&a.etat.pret);
  b.pret([3,0]);await avancer(80);
  assert(a.etat.depart&&b.etat.depart&&a.etat.pluie===b.etat.pluie);
  for(const x of [h,g]){
    x.p.depart(circuit[0],+circuit[3],12,3,1,2,1,1,[-1,-1,-1,-1],42,true,2,1,[]);
    assert.equal(x.s.retard(),0);
  }
  const pneus=x=>[0,1,2,3].map(i=>x.t[48+40*i+19]);
  assert.deepEqual(pneus(h),[2,1,3,0]);
  assert.deepEqual(pneus(g),[3,0,2,1]);
  assert.equal(h.t[128],g.t[48]);
  function piloter(x,gaz1,gaz2){
    x.t[16]=gaz1;x.t[20]=gaz2;
    for(let n=x.s.retard();n>0;n--)x.p.pas();
  }
  for(let i=0;i<800;++i){
    await avancer();
    piloter(h,1,.3);piloter(g,.6,0);
  }
  const [x,y]=canaux;
  assert(Math.abs(h.t[5]-g.t[5])<=3&&h.t[5]>1000);
  assert(x.paquets>480&&y.paquets>480&&x.pneus>=15&&y.pneus>=15);
  assert(h.t[49]>10&&g.t[49]>5&&g.t[89]<.1);
  assert(Math.abs(g.t[129]-h.t[49])<1&&Math.abs(h.t[129]-g.t[49])<1);
  console.log('Salon en mémoire, 2 × 2 pilotes, pas',h.t[5],g.t[5],'paquets',x.paquets,y.paquets,'pneus',x.pneus,y.pneus);
  assert.notEqual(g.horloge.now,horloge);
  assert.equal(performance.now,processus);
  // Une machine en avance sur l'horloge commune le lit, pour l'attendre.
  for(let n=0;n<6;++n)g.p.pas();
  assert(g.s.retard()<=-3&&g.s.retard()>=-24,'avance non rendue '+g.s.retard());
  b.fermer();
  assert.equal(g.horloge.now,horloge);
  assert.notEqual(h.horloge.now,horloge);
  const arret=g.t[5];
  g.p.pas();
  assert(g.t[5]===arret+1&&!b.etat.ouvert&&!g.s.retard());
  x.livrer({t:'parti',id:1,hote:false});
  x.livrer({t:'salle',membres:[{id:0,nom:'Hôte',joueurs:2}]});
  const avant=h.t[48+40*3+37];
  for(let i=0;i<120;++i){await avancer();piloter(h,1,.3);}
  assert(a.etat.course&&h.t[48+40*3+37]>avant+1);
  x.close();await avancer();
  assert(!a.etat.ouvert&&a.etat.message);
  h.p.liberer();g.p.liberer();
  // Seul l'invité hors course retente une connexion. Aucun accès réseau.
  b.ouvrir('Invité','TEST',1,[-1,-1]);
  for(const [i,delai] of [500,1000,2000].entries()){
    canaux.at(-1).close();await b.actualiser(t);
    assert.equal(b.etat.reconnexion,i+1);
    const n=canaux.length;
    await b.actualiser(t+delai-1);assert.equal(canaux.length,n);
    await b.actualiser(t+=delai);assert.equal(canaux.length,n+1);
  }
  canaux.at(-1).close();await b.actualiser(t);
  assert(!b.etat.ouvert);
  console.log('Commandes, reprise IA, fermeture et trois reconnexions validées.');
}
tester().catch(e=>{console.error(e);process.exitCode=1;});
