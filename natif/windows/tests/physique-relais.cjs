// Le vrai gestionnaire de messages du serveur et un client Web sans
// navigateur, entièrement en mémoire, comme macos/tests/physique-relais.mm.
// Exécuter depuis les sources, avec un export de même révision que VERSION.json.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const {charger,LiaisonSalon}=require('../physique.cjs');
assert(process.argv[2],'node tests/physique-relais.cjs DOSSIER_RESSOURCES');
process.chdir(process.argv[2]);
const circuit=fs.readFileSync('index.txt','utf8').split(/\r?\n/)[0].split('\t');
const banc=path.resolve(__dirname,'../../macos/physique/serveur-test.cjs');

async function essai(){
  const contexte=charger(['physique-p65']),p=contexte.physiqueMetal;
  while(!p.version){
    if(p.erreur)throw new Error(p.erreur);
    await new Promise(setImmediate);
  }
  // Ce banc réutilise le traitement des salons sur des EventEmitter.
  // Seuls ses tubes privés d'entrée/sortie sont accessibles ici.
  const relai=spawn(process.execPath,[banc],{stdio:['pipe','pipe','inherit']});
  const lignes=createInterface({input:relai.stdout})[Symbol.asyncIterator]();
  const fin=new Promise((ok,ko)=>{relai.on('error',ko);relai.on('close',ok);});
  let t=1000,operations=[],socket;
  class SocketEnMemoire{
    constructor(){
      socket=this;this.bufferedAmount=0;this.readyState=1;
      operations.push([0,'ouvrir']);
    }
    send(m){
      operations.push(typeof m==='string'?[0,'texte',m]:[0,'binaire',Buffer.from(m).toString('base64')]);
    }
    close(){this.readyState=3;operations.push([0,'fermer']);}
  }
  const client=new LiaisonSalon(contexte,SocketEnMemoire);
  async function avancer(dt,code=''){
    t+=dt;
    relai.stdin.write(JSON.stringify({t,operations,code})+'\n');
    operations=[];
    const ligne=await lignes.next();
    assert(!ligne.done,'Le banc du serveur s’est arrêté');
    const bilan=JSON.parse(ligne.value);
    for(const [id,texte,binaire] of bilan.sortie){
      assert.equal(id,0);
      const data=texte??Uint8Array.from(Buffer.from(binaire,'base64')).buffer;
      socket.onmessage({data});
    }
    await client.actualiser(t+8500);
    return bilan;
  }
  try{
    const {code}=await avancer(0,'creer');
    assert.match(code,/^[A-HJ-NP-Z]{4}$/);
    client.ouvrir('Pilote PC',code,1,[-1,-1]);
    for(let i=0;i<80;i++)await avancer(1000/60);
    assert(client.etat.confirmation&&client.etat.synchronise&&!client.etat.hote,client.etat.message);
    client.pret([-1,-1]);
    for(let i=0;i<8;i++)await avancer(1000/60);
    assert(client.etat.depart&&client.etat.vent===2&&client.etat.pluie===0);
    p.depart(circuit[0],+circuit[3],12,3,0,1,1,1,[-1,-1,-1,-1],42,true,2,2,[]);
    assert.equal(p.table[48+40+19],1);
    for(let i=0;i<7;i++)await avancer(1000/60);
    for(let i=0;i<440;i++){
      await avancer(100);
      for(let n=contexte.salonMetal.retard();n>0;n--)p.pas();
    }
    assert(client.etat.course&&p.table[47]>.15&&p.table[5]>4700);
    console.log('Relais en mémoire, hôte Web, invitation, départ commun, pas',p.table[5],
      'pluie variable',p.table[47].toFixed(3));
  }finally{
    client.fermer();
    p.liberer();
    relai.stdin.end();
    assert.equal(await fin,0);
  }
}
essai().catch(e=>{console.error(e);process.exitCode=1;});
