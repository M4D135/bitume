// Banc uniquement. Le service et le client navigateur tournent dans deux
// contextes isolés, sans import HTTP ni accès réseau. Une ligne JSON par pas.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createInterface}=require('node:readline');
const lire=n=>fs.readFileSync(path.resolve(__dirname,'../../..',n),'utf8');
const code=lire('serveur/salon.mjs');
const debut=code.indexOf('const MAX_OCTETS'),fin=code.indexOf('serveur.listen(');
assert(debut>0&&fin>debut);
const serveur=new EventEmitter();
const horloge={t:0};
vm.runInNewContext(code.slice(debut,fin),{
  crypto:require('node:crypto'),Buffer,TextDecoder,Date:{now:()=>horloge.t},
  clearInterval(){},clearTimeout(){},setInterval(){},setTimeout(){return {unref(){}};},
  creerRouteVisites:()=>null,creerCompteurVisites:()=>null,http:{createServer:()=>serveur}
});
const canaux=new Map();
function ouvrir(id,livrer){
  const fil=new EventEmitter();
  fil.setNoDelay=()=>{};
  fil.write=trame=>{
    if(typeof trame==='string')return assert(trame.startsWith('HTTP/1.1 101'));
    const o=trame[1]<126?2:trame[1]===126?4:10;
    const donnees=trame.subarray(o);
    livrer((trame[0]&15)===1?donnees.toString('utf8'):donnees);
  };
  fil.end=fil.destroy=()=>fil.emit('close');
  canaux.set(id,fil);
  serveur.emit('upgrade',{method:'GET',url:'/salon',headers:{upgrade:'websocket',
    'sec-websocket-version':'13','sec-websocket-key':Buffer.alloc(16,3).toString('base64')}},fil,Buffer.alloc(0));
}
function envoyer(id,x){
  const texte=typeof x==='string',corps=Buffer.from(x),n=corps.length;
  assert(n<65536);
  const cadre=n<126?Buffer.from([texte?129:130,128+n]):Buffer.from([texte?129:130,254,n>>8,n&255]);
  const masque=Buffer.from([19,31,42,3]);
  for(let i=0;i<n;++i)corps[i]^=masque[i&3];
  canaux.get(id).emit('data',Buffer.concat([cadre,masque,corps]));
}
const versWeb=[],minuteurs=new Map();
let compteur=0,web,depart,paquets=[0,0,0],reponse=0;
const client={performance:{now:()=>horloge.t+3000},
  setTimeout(f,t){minuteurs.set(++compteur,{f,fin:horloge.t+t});return compteur;},
  clearTimeout(id){minuteurs.delete(id);},
  WebSocket:class {
    constructor(){
      this.bufferedAmount=0;this.readyState=1;
      ouvrir(3,x=>versWeb.push(typeof x==='string'?x:x.buffer.slice(x.byteOffset,x.byteOffset+x.length)));
      queueMicrotask(()=>this.onopen());
    }
    send(x){envoyer(3,x);}
    close(){canaux.get(3).emit('end');}
  }
};
vm.runInNewContext(lire('src/reseau.js'),client);
const reseau=client.BITUME.reseau;
async function heberger(){
  web=reseau.creer({nom:'Navigateur',joueurs:1,url:'memoire'});
  // L’hôte navigateur annonce une météo variable et, contrairement au
  // client macOS, ne joint plus le champ eau à la configuration de départ.
  const annonce={i:0,tours:3,difficulte:1,vehicule:'monoplace',versionChoixPneus:2,
    protocolePneus:1,saison:'automne',vent:'brise',meteo:'variable',moment:'jour',
    forcePluie:'forte',schemaTroll:1,piste:{id:'forets-du-pacifique',physique:'p65',
      revision:JSON.parse(lire('VERSION.json')).empreinte}};
  web.on('pair',id=>{
    web.envoyer({t:'course',...annonce,eau:0},id);
    web.envoyer({t:'confirmer',course:{...annonce,eau:0}},id);
  });
  web.on('message',(m,de)=>{
    if(m.t!=='pret'||!m.oui)return;
    assert.equal(m.troll.schema,1);
    assert.equal(m.pneusPilotes.length,1);
    web.envoyer({t:'prets',liste:[0,de]},de);
    const cfg={...annonce,graine:42,T0:web.horloge()+4000,dateDepart:Date.now()+4000,
      arbitrageBox:1,seance:'test-2-42',pneus:['inter',m.pneusPilotes[0]],
      humains:web.membres.map(x=>({nom:x.nom,machine:x.id,local:0}))};
    web.envoyer({t:'depart',cfg},de);
  });
  await web.creerSalon();
}
async function rejoindre(code){
  web=reseau.creer({nom:'Navigateur',joueurs:1,url:'memoire'});
  web.on('message',(m,de)=>{
    if(de!==0)return;
    if(m.t==='confirmer'){
      assert.equal(m.course.piste.physique,'p65');
      web.envoyer({t:'pret',oui:true,versionChoixPneus:2,pneus:'inter',pneusPilotes:['inter'],
        troll:{schema:1,pilotes:[{geste:'salut',klaxon:'ancien'}]}},0);
    }
    if(m.t==='depart'){
      assert.equal(m.cfg.humains.length,4);
      assert.equal(m.cfg.troll.pilotes[3].geste,'salut');
      assert.equal(m.cfg.pneus[3],'inter');depart=m.cfg;
    }
  });
  web.on('etat',(p,de)=>{
    assert(depart&&p.voitures.length&&p.voitures.every(v=>v.physx));
    const k=depart.humains.findIndex(h=>h.machine===de);
    assert(k>=0&&k<3);paquets[k]++;
    if(k===0){
      // Commandes du quatrième pilote. Utiliser le format Web réel sans
      // instancier une quatrième simulation PhysX dans le processus Node.
      const etat={s:350,v:12,regime:8100,rapport:2,gaz:.4,_physx:{
        velocity:[12,0,0],angular:[0,0,0],offsets:[0,0,0,0],groundCount:4}};
      web.envoyerEtat(reseau.emballer(p.t,[{id:3,etat}]));
      reponse++;
    }
  });
  await web.rejoindreSalon(code);
}
let sortie;
async function traiter(ligne){
  const {t,operations,code}=JSON.parse(ligne);
  horloge.t=t;sortie=[];
  for(const [id,op,x] of operations){
    if(op==='ouvrir')ouvrir(id,m=>sortie.push([id,typeof m==='string'?m:null,typeof m==='string'?null:m.toString('base64')]));
    else if(op==='fermer')canaux.get(id)?.emit('end');
    else envoyer(id,op==='texte'?x:Buffer.from(x,'base64'));
  }
  if(code==='creer')await heberger();else if(code)await rejoindre(code);
  if(web){
    for(const [id,r] of minuteurs)if(r.fin<=t){minuteurs.delete(id);r.f();}
    for(const data of versWeb.splice(0)){
      // Le moteur Web construit le WebSocket dans son contexte isolé.
      socketWeb.onmessage({data});
    }
  }
  process.stdout.write(JSON.stringify({sortie,paquets,reponse,synchro:!!web?.synchro,code:web?.code||''})+'\n');
}
let socketWeb;
const Base=client.WebSocket;
client.WebSocket=class extends Base {constructor(){super();socketWeb=this;}};
(async()=>{for await(const ligne of createInterface({input:process.stdin}))await traiter(ligne);})();
