// Adaptateur privé de Simulation.hpp. Les deux flux sont des tubes Win32
// anonymes. Le monde de conduite est le module p65 assemblé pour macOS.
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const os = require('node:os');

const commande = new Float64Array(24);
const demande = Buffer.from(commande.buffer);
const entete = Buffer.alloc(8);
const taille = Buffer.alloc(4);

function lire(b, finPermise = false) {
  let i = 0;
  while (i < b.length) {
    const n = fs.readSync(0, b, i, b.length-i, null);
    if (!n) {
      if (!i && finPermise) return false;
      throw new Error('Trame de commande tronquée');
    }
    i += n;
  }
  return true;
}
function ecrire(b) {
  for (let i=0; i<b.length;) {
    const n = fs.writeSync(1, b, i, b.length-i);
    if (!n) throw new Error('Sortie du moteur fermée');
    i += n;
  }
}
function transmettre(b, etat=1) {
  if (typeof b==='string') b=Buffer.from(b);
  entete.writeUInt32LE(etat);
  entete.writeUInt32LE(b.byteLength,4);
  ecrire(entete);
  ecrire(b);
}
function segment(Type=Uint8Array,max=64*1024*1024) {
  lire(taille);
  const octets=taille.readUInt32LE();
  if (octets>max || octets%Type.BYTES_PER_ELEMENT) throw new Error('Taille de segment p65 invalide');
  const v=new Type(octets/Type.BYTES_PER_ELEMENT);
  lire(Buffer.from(v.buffer));
  return v;
}
const texte=max=>Buffer.from(segment(Uint8Array,max).buffer).toString('utf8');
function profil() {
  const description=texte(1024*1024);
  const colonnes=segment(Float64Array,32*25000*8);
  const faces=Array.from({length:5},()=>segment(Float32Array));
  return [description,colonnes,...faces];
}

// DONT_CONTEXTIFY évite les accès aux globaux via Proxy à chaque calcul de
// roue. Le contexte garde ses propres minuteurs et l'horloge de salon p65.
function charger(fichiers) {
  if (!vm.constants?.DONT_CONTEXTIFY || os.endianness()!=='LE')
    throw new Error('Node x64 22.8 ou ultérieur requis pour PhysX');
  const global=vm.createContext(vm.constants.DONT_CONTEXTIFY);
  const journal=(...args)=>console.error(...args);
  Object.assign(global,{window:global,atob,performance:{now:performance.now.bind(performance)},
    console:{warn:journal,error:journal,log:journal},
    URL:class {constructor(nom){this.href=nom;}}});
  for (const nom of fichiers) vm.runInContext(fs.readFileSync(nom+'.js','utf8'),global,{filename:nom+'.js'});
  return global;
}

// Le profil de conduite et les points de dessin ne se déduisent pas l'un
// de l'autre. Transmettre les deux sans conversion en texte ni arrondi.
function generer() {
  const {routeMetal}=charger(['circuit','route-sans-fin','route-sans-fin-fenetre',
    'route-sans-fin-seance','pont'].map(n=>'route/'+n));
  transmettre('route');
  while (lire(demande,true)) {
    if (commande[0]!==7) throw new Error('Commande de route inconnue');
    const f=routeMetal(commande[1] ? commande[2] : undefined);
    const meta=new Float64Array([f.n,f.longueur,f.origine,f.bascule,f.troncons.length,f.stations.length]);
    transmettre(Buffer.from(meta.buffer));
    transmettre(Buffer.from(f.points.buffer));
    for (const t of f.troncons) {
      transmettre(Buffer.from(new Float64Array([t.fin]).buffer));
      transmettre(t.theme);
      transmettre(t.label);
    }
    for (const s of f.stations) transmettre(Buffer.from(new Float32Array([
      s.debut,s.fin,s.garage0,s.garage1,s.cote,s.mur0,s.mur1,s.dMur,s.sBox,s.dBox,s.d,s.demi,s.dFond,s.vitesse
    ]).buffer));
    transmettre(f.description);
    transmettre(Buffer.from(f.colonnes.buffer));
  }
}

// Le salon p65 possède déjà le protocole de la page Web et celui du Mac.
// Cette liaison ne fait que transporter ses messages et dater les arrivées.
// Le constructeur de socket est injecté pour les bancs entièrement en mémoire.
class LiaisonSalon {
  constructor(contexte, Socket) {
    this.s=contexte.salonMetal;
    this.horloge=contexte.performance;
    this.maintenant=this.horloge.now;
    this.adresse=contexte.BITUME.reseau.adresseSalon();
    this.Socket=Socket;
    this.etat={};
    this.ws=null;
    this.lot=[];
  }
  ouvrir(nom,code,joueurs,pneus) {
    this.fermer();
    this.options={nom,code,joueurs,pneus};
    this.essais=0;
    this.connecter();
  }
  connecter() {
    const {nom,code,joueurs,pneus}=this.options;
    this.etat={ouvert:true,hote:!code,joueurs,message:'Connexion…',reconnexion:this.essais};
    this.change=true;
    this.perdu=false;
    this.limite=this.reprise=0;
    this.volume=0;
    this.s.ouvrir(nom,code,joueurs,pneus);
    try {
      const ws=this.ws=new this.Socket(this.adresse);
      ws.binaryType='arraybuffer';
      ws.onerror=ws.onclose=()=>{if(ws===this.ws)this.perdu=true;};
      ws.onmessage=({data})=>{
        if(ws!==this.ws||this.perdu)return;
        const texte=typeof data==='string', n=texte?Buffer.byteLength(data):data.byteLength;
        if(!n||n>65536||(this.volume+=n)>1048576||this.lot.length>=512){
          this.perdu=true;return;
        }
        this.lot.push(texte?data:new Uint8Array(data));
      };
    } catch {this.perdu=true;}
  }
  fermer(message='') {
    const ws=this.ws;
    this.ws=null;
    this.lot.length=0;
    if(ws)try {ws.close();}catch {}
    this.s.fermer();
    // Le module Mac rétablit Date.now à la fermeture. Hors ligne, rendre
    // à la VM son horloge monotone sans modifier celle du processus Node.
    this.horloge.now=this.maintenant;
    this.etat={message};
    this.change=true;
  }
  interrompre(t) {
    const {code,joueurs}=this.options;
    const reprendre=code&&!this.etat.course&&!this.etat.depart&&this.essais<3;
    this.fermer('Liaison interrompue');
    if(reprendre){
      this.reprise=t+(500<<this.essais);
      this.etat={ouvert:true,code,joueurs,reconnexion:++this.essais,
        message:'Liaison interrompue, reconnexion…'};
    }
  }
  pret(pneus) {
    const e=this.etat;
    if(e.connecte&&(e.hote||e.synchronise))this.s.pret(pneus);
  }
  annoncer(...args) {this.s.annoncer(...args);}
  async actualiser(t) {
    if(!this.etat.ouvert)return;
    if(this.reprise){
      if(t>=this.reprise)this.connecter();
      return;
    }
    // Les tubes de conduite sont synchrones. Céder la main au transport
    // avant chaque lot, uniquement si le joueur a ouvert un salon.
    await new Promise(setImmediate);
    if(!this.limite)this.limite=t+15000;
    if(this.perdu||(!this.etat.code&&t>this.limite))return this.interrompre(t);
    const ws=this.ws;
    try {
      this.s.dater(t);
      for(const m of this.lot)this.s.entree(m);
      this.lot.length=0;this.volume=0;
      const e=this.s.actualiser(t,ws.readyState===1,ws.bufferedAmount);
      // creerSalon/rejoindreSalon attendent une promesse d'ouverture.
      await Promise.resolve();
      for(const m of this.s.sorties()){
        const n=typeof m==='string'?Buffer.byteLength(m):m.byteLength;
        if(n>65536||ws.bufferedAmount+n>1048576)return this.interrompre(t);
        ws.send(m);
      }
      if(e?.erreur)return this.fermer(e.message);
      if(e){this.etat=e;this.change=true;}
    } catch {this.interrompre(t);}
  }
  repondre(){
    const e=this.etat;
    const etat=new Float64Array([+!!e.ouvert,+!!e.hote,+!!e.connecte,+!!e.confirmation,+!!e.pret,
      +!!e.depart,+!!e.course,+!!e.synchronise,e.rtt||0,e.reconnexion||0,e.pilotes||0,e.machines||0,
      e.prets||0,e.joueurs||1,e.circuit||0,e.tours||3,e.difficulte??1,e.saison??2,e.vent||0,
      e.moment??1,e.pluie||0,e.course?this.s.retard():0]);
    transmettre(Buffer.from(etat.buffer),this.change?1:0);
    if(this.change){
      transmettre(String(e.code||'').slice(0,4));
      transmettre(String(e.message||'').slice(0,120));
      this.change=false;
    }
  }
}

async function conduire() {
  const contexte=charger(['physique-p65']);
  const p=contexte.physiqueMetal;
  let liaison=null;
  while (!p.version) {
    if (p.erreur) throw new Error(p.erreur);
    await new Promise(setImmediate);
  }
  const t=p.table, page=Buffer.from(t.buffer,t.byteOffset,t.byteLength);
  if (t.length!==983) throw new Error('Version de la trame p65 incompatible');
  transmettre(p.version);
  const q=commande;
  while (lire(demande,true)) {
    switch (q[0]) {
      case 1: {
        const id=texte(128);
        p.depart(id,q[1],q[2],q[3],q[4],q[5],q[6],q[7],Array.from(q.subarray(12,16)),
          q[8],!!q[9],q[10],q[11],id==='sans-fin'?profil():[]);
        transmettre(page);
        break;
      }
      case 2: {
        if (!Number.isInteger(q[1]) || q[1]<1 || q[1]>120) throw new Error('Nombre de pas p65 incorrect');
        t[8]=q[2];t[9]=q[3];t[10]=q[4];t[11]=q[5];t[537]=q[6];
        t.set(q.subarray(8),16);
        // Une seule commande pour les deux pas d'une image à 60 Hz. Les
        // impulsions de boîte ne sont valides que sur le premier pas.
        for (let i=0;i<q[1];i++) {
          if (i===1) for (let k=19;k<32;k+=4) t[k]&=~3;
          p.pas();
          transmettre(page);
          if (t[4]) break;
        }
        break;
      }
      case 3: transmettre(page,p.demanderPneus(q[1],q[2])?1:0);break;
      case 4: transmettre(page,p.replacer(q[1])?1:0);break;
      case 5: transmettre(page,p.finirClassement(q[1])?1:0);break;
      case 6: p.preparerRoute(profil());transmettre(page);break;
      case 8: p.basculerRoute(q[1],q[2]);transmettre(page);break;
      case 9: p.liberer();transmettre(page);break;
      case 10: {
        const nom=texte(128),code=texte(4);
        if((code&&!/^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/.test(code))||(q[1]!==1&&q[1]!==2))
          throw new Error('Code ou nombre de pilotes incorrect');
        if(!liaison)liaison=new LiaisonSalon(contexte,globalThis.WebSocket);
        liaison.ouvrir(nom,code,q[1],[q[2],q[3]]);
        liaison.repondre();
        break;
      }
      case 11: liaison.annoncer(...q.subarray(1,8));liaison.repondre();break;
      case 12: liaison.pret([q[1],q[2]]);liaison.repondre();break;
      case 13: await liaison.actualiser(q[1]);liaison.repondre();break;
      case 14: liaison.fermer();liaison.repondre();liaison=null;break;
      default: throw new Error('Commande de simulation inconnue');
    }
  }
  liaison?.fermer();
  p.liberer();
}

if(require.main===module)(async()=>{
  if (process.argv[2]==='--route') generer();
  else await conduire();
})().catch(err=>{
  process.exitCode=1;
  try {transmettre(String(err.stack||err).slice(0,4096),2);} catch {}
});

module.exports={charger,LiaisonSalon};
