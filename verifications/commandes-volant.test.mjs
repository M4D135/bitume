// Trois boîtiers USB indépendants, cycle de calibration puis commande directe de la voiture.
import assert from 'node:assert/strict';
import {B, CD, DT, circuit, commande} from './phase2/outils.mjs';
import '../src/commandes-volant.js';
const W=B.commandesVolant;
const device=(index,id,axes,nb)=>({index,id,axes,connected:true,buttons:Array(nb).fill(0)});
const volant=device(2,'Direction',[0],0), pedales=device(0,'Pédales',[1,1,1],0), boite=device(3,'Boîte',[],10);
const pads=[pedales,volant,boite], profil={mode:'h'};
function apprendre(action,p,key,i,cible) {
  const c=W.capture(pads), repos=p[key][i];
  p[key][i]=cible;W.affecter(profil,action,W.observer(c,pads,action));p[key][i]=repos;
}
apprendre('gauche',volant,'axes',0,-.92);apprendre('droite',volant,'axes',0,.96);
for(const [i,a] of ['gaz','frein','embrayage'].entries())apprendre(a,pedales,'axes',i,-1);
for(const [i,a] of ['r1','r2','r3','r4','r5','r6','ar'].entries())apprendre(a,boite,'buttons',i,1);
const lecture=()=>W.lire(pads,profil,{});
assert.equal(lecture().rapportDirect,0);assert.equal(lecture().gaz,0);
volant.axes[0]=.96;assert.equal(lecture().volant,1);volant.axes[0]=-.92;assert.equal(lecture().volant,-1);volant.axes[0]=0;
pedales.axes[0]=0;assert(Math.abs(lecture().gaz-.5)<.01);
boite.buttons[1]=1;assert.equal(lecture().rapportDirect,2);boite.buttons[0]=1;assert.equal(lecture().rapportDirect,0);boite.buttons.fill(0);
boite.index=5;boite.buttons[6]=1;assert.equal(lecture().rapportDirect,-1);
boite.connected=false;assert.equal(lecture().rapportDirect,0);boite.connected=true;
assert.deepEqual(W.lire([boite,volant,pedales],JSON.parse(JSON.stringify(profil)),{}),lecture());
const c=circuit({}), e=CD.creer(0,0,'205');
const avancer=(patch,frames=120)=>{for(let i=0;i<frames;i++)CD.pas(e,commande({boite:'manuelle',marcheArriere:true,gaz:1,rapportDirect:0,...patch}),c,DT);};
avancer({});assert.equal(e.rapport,0);assert.equal(e.v,0);assert(e.regime>4500);
avancer({rapportDirect:2,embrayage:1});assert.equal(e.rapport,2);assert.equal(e.v,0);
avancer({rapportDirect:2,embrayage:0},180);assert(e.v>2);
avancer({rapportDirect:-1},1);assert.equal(e.rapport,0);assert(e.v>0);
e.v=0;avancer({rapportDirect:-1},180);assert.equal(e.rapport,-1);assert(e.v<-.5);
avancer({rapportDirect:-1,gaz:0,frein:1},120);assert.equal(e.v,0);assert.equal(e.rapport,-1);
avancer({rapportDirect:6},10);assert.equal(e.rapport,0);
avancer({rapportDirect:1,embrayage:0},20);assert.equal(e.rapport,0);
avancer({rapportDirect:1,embrayage:.8},20);assert.equal(e.rapport,1);
console.log('Calibration multi-USB, pédales inversées, boîte H à cinq rapports, point mort et freinage arrière vérifiés.');
