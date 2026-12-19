/* Contrôle de l'archive du bâti de Marseille (bati.cjs), telle que livrée :
   node natif/macos/tests/bati.cjs <dossier Resources> [--detail]
   Couverture des emprises BD TOPO et du tour du Vieux-Port
   (rive-nord-data.json), réserve des stands, normales sortantes,
   coordonnées de façade, niveaux, pied des façades posé sur le sol livré à
   côté (marseille.btd), portes, garages et vitrines de plain-pied, pignons
   dégagés percés, baies entières, vis-à-vis, budgets de triangles par anneau,
   et surtout aucune paire de faces dans un même plan
   qui se recouvrent, de sens opposé ou non : c'est elle qui clignotait sur
   les acrotères et les mitoyens. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const bati=require('../bati.cjs');
const {catalogue,circuit,B}=require('../decor.cjs');
const dossier=process.argv[2];
assert(dossier,'node natif/macos/tests/bati.cjs <dossier Resources>');
const a=bati.decoder(fs.readFileSync(path.join(dossier,'marseille.bati')));
const c=circuit(catalogue.find(k=>k.id==='marseille')),D=B.marseilleBatiData;
const {PARTIE,DRAPEAU,STYLE,APPAREIL,ANNEAU,VISAVIS,GARDE_CORPS,SAILLIE,nomSaillie}=bati;
// Seconde moitié des emprises : la rive d'en face, les forts et les monuments.
const rive=require('../rive-nord-data.json'),toutes=[...D.batiments,...rive.batiments];
assert.equal(new Set(toutes.map(f=>f.ref)).size,toutes.length,'Deux emprises de même référence');
for(const f of rive.batiments)assert(STYLE[f.genre]!==undefined&&(f.genre==='rempart')===(f.y1!==undefined),'Genre '+f.ref);

// ---------------------------------------------------------------- structure
let sommets=0,indices=0;
const parAnneau=[0,0,0],lotsAnneau=[0,0,0];
for(const l of a.lots){
  assert.equal(l.origine,sommets);assert.equal(l.premier,indices);
  sommets+=l.sommets;indices+=l.nombre;
  assert(l.anneau<=2&&l.rayon>0&&l.rayon<700,'Lot démesuré '+l.rayon);
  parAnneau[l.anneau]+=l.nombre/3;lotsAnneau[l.anneau]++;
  for(let i=l.origine;i<l.origine+l.sommets;i++){
    const d=Math.hypot(...a.sommets[i].p.map((x,k)=>x-l.centre[k]));
    assert(d<=l.rayon+.02,'Sommet hors de la sphère de son lot');
  }
}
assert.equal(sommets,a.sommets.length);assert.equal(indices,a.indices.length);
// Budgets : la cadence se joue sur les triangles soumis dans cinq vues.
assert(parAnneau[ANNEAU.volumes]>60000&&parAnneau[ANNEAU.volumes]<=150000,'Volumes '+parAnneau[0]);
assert(parAnneau[ANNEAU.detail]>8000&&parAnneau[ANNEAU.detail]<=60000,'Détail '+parAnneau[1]);
assert(parAnneau[ANNEAU.reperes]<=32000,'Lointains '+parAnneau[2]);

// ---------------------------------------------------------------- emprises
const interroger=B.decor.indexAxe(c),S=c.stands;
function reserve(x,z,rayon){
  const i=interroger(x,z,Math.abs(S.dFond)+rayon+40,true).i;
  if(i<0)return false;
  const dx=x-c.x[i],dz=z-c.z[i],co=Math.cos(c.cap[i]),si=Math.sin(c.cap[i]);
  return B.circuit.empriseStands(c,i*c.pas+dx*co+dz*si,-dx*si+dz*co,rayon);
}
{
  // La réserve existe bien : un point de la voie des stands y tombe.
  const p=B.circuit.point(c,S.sBox,S.cote*S.dBox);
  assert(reserve(p[0],p[2],.5),'Réserve des stands introuvable');
}
const hacher=ref=>{let h=0x811c9dc5;for(const k of String(ref)){h^=k.charCodeAt(0);h=Math.imul(h,0x01000193);}return h>>>0;};
const emprises=[];
let retires=0,remplaces=0;
for(const f of toutes){
  const P=[];
  for(let i=0;i<f.cm.length;i+=2)P.push([(f.x+f.cm[i])/100,(f.z+f.cm[i+1])/100]);
  const fiche=a.fiches[emprises.length];
  // Deux corps du fort Ganteaume, que la base tient pour des bâtiments
  // ordinaires, cèdent la place à l'ouvrage relevé au même endroit.
  const monument=!f.genre&&rive.batiments.find(m=>m.remplace===f.ref);
  if(monument){
    assert(!fiche||fiche.graine!==hacher(f.ref),'Bâtiment remplacé encore présent '+f.ref);
    assert(Math.hypot(monument.x-f.x,monument.z-f.z)<150&&100*monument.h/f.h>100,'Remplaçant de '+f.ref);
    remplaces++;continue;
  }
  if(!fiche||fiche.graine!==hacher(f.ref)){
    // Seule une emprise qui entre dans la réserve des stands peut manquer.
    let dedans=reserve(f.x/100,f.z/100,.5);
    for(let i=0;i<P.length&&!dedans;i++){
      const p=P[i],q=P[(i+1)%P.length],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/2));
      for(let k=0;k<n&&!dedans;k++)dedans=reserve(p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n,.5);
    }
    assert(dedans,'Immeuble absent hors de la réserve des stands : '+f.num);
    retires++;continue;
  }
  assert(!reserve(f.x/100,f.z/100,.5),'Immeuble gardé dans la réserve des stands : '+f.num);
  // Distance réelle à la piste. L'écart latéral « d » ne la donne pas derrière
  // le départ, où l'abscisse reste à 0.
  let axe=Infinity;
  if(f.genre)for(let i=0;i<c.x.length;i++)axe=Math.min(axe,Math.hypot(c.x[i]-f.x/100,c.z[i]-f.z/100));
  emprises.push({f,P,fiche,axe});
}
const reperes=a.fiches.length-emprises.length;
assert(emprises.length+retires+remplaces===toutes.length&&reperes>=20,'Fiches d’immeubles et de repères');
assert.equal(remplaces,rive.batiments.filter(m=>m.remplace).length,'Bâtiments remplacés par un monument');
for(let i=emprises.length;i<a.fiches.length;i++)assert.equal(a.fiches[i].style&15,STYLE.repere);
// Îlots 18 et 19 (s de 4 320 à 4 800 m), vidés par l'ancienne réserve en bloc.
const ilots=emprises.filter(e=>e.f.s>=4320&&e.f.s<4800).length;
assert(ilots>=150,'Îlots 18 et 19 : '+ilots+' immeubles');

// ---------------------------------------------------------------- fiches
const styles=new Set();
let premier=0;
for(const {f,fiche:q} of emprises){
  const style=q.style&15,niveaux=(q.style>>>4)&15;
  styles.add(style);
  if(q.style&(1<<14))premier++;
  assert(style<=STYLE.rempart&&Math.abs(q.recul-f.d)<1e-3);
  if(style===STYLE.rempart){
    // Ouvrage : la crête tombe à l'altitude demandée, sans étage ni commerce.
    const crete=q.sol+q.egout;
    assert(!niveaux&&!(q.style&(1<<11|1<<12|1<<14))&&((q.style>>>8)&7)<=APPAREIL.lisse,'Ouvrage habité '+f.ref);
    assert(q.egout>.5&&crete<=f.y1/100+.01&&(f.dome||f.toit==='t'||Math.abs(crete-f.y1/100)<.01),'Crête de '+f.ref+' '+crete);
    continue;
  }
  // Le pied suit la rue, le faîte garde l'altitude relevée par la BD TOPO.
  assert(q.egout>1.5&&q.sol+q.egout<=Math.max(f.solCm[1]+f.h,100*q.sol+Math.min(300,f.h))/100+1e-3,'Faîte au-dessus du relevé '+f.num);
  assert(q.rdc>=1.4&&q.rdc<=6&&q.travee>=1.8&&q.travee<=6,'Gabarit '+f.num);
  if(niveaux)assert(q.etage>=2.49&&q.etage<=5.01,'Étage '+q.etage+' '+f.num);
  assert(q.rdc+niveaux*q.etage<=q.egout-bati.COURONNEMENT+.02,'Niveaux au-dessus de l’égout '+f.num);
  for(const p of [q.mur,q.toit,q.menuiserie])assert((p&0xffffff)!==0,'Pigment noir');
}
assert(styles.size>=8&&premier>=450,'Variété des styles ou premier rang');

// ---------------------------------------------------------------- pied des façades
// Sol de l'archive du décor : terrain, accotements, et terrain de la ville à
// longue portée (type 3). Hauteur du triangle le plus haut en (x, z).
const solLivre=(()=>{
  const b=zlib.inflateRawSync(fs.readFileSync(path.join(dossier,'marseille.btd')));
  const u=k=>b.readUInt32LE(k),f=k=>b.readFloatLE(k),PAS=12,cases=new Map();
  const [ns,ni,nl]=[1,2,3].map(k=>u(4*k)),indices=48+20*ns,lots=indices+4*ni;
  for(let l=0;l<nl;l++){
    const o=lots+36*l,type=u(o+32);
    if(type!==0&&type!==1&&type!==3)continue;
    for(let i=u(o+16),fin=i+u(o+20);i<fin;i+=3){
      const t=[0,1,2].flatMap(k=>{const s=48+20*u(indices+4*(i+k));return [f(s),f(s+4),f(s+8)];});
      const bornes=[Math.min(t[0],t[3],t[6]),Math.max(t[0],t[3],t[6]),Math.min(t[2],t[5],t[8]),Math.max(t[2],t[5],t[8])].map(v=>Math.floor(v/PAS));
      // Les nappes du panorama lointain sont hors de la ville.
      if(bornes[1]-bornes[0]>12||bornes[3]-bornes[2]>12)continue;
      for(let x=bornes[0];x<=bornes[1];x++)for(let z=bornes[2];z<=bornes[3];z++){
        const k=x*65536+z;let c=cases.get(k);if(!c)cases.set(k,c=[]);c.push(t);
      }
    }
  }
  return (x,z)=>{
    let y=null;
    for(const [ax,ay,az,bx,by,bz,cx,cy,cz] of cases.get(Math.floor(x/PAS)*65536+Math.floor(z/PAS))||[]){
      const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      if(Math.abs(det)<1e-6)continue;
      const p=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det,q=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det;
      if(p>=-1e-6&&q>=-1e-6&&p+q<=1+1e-6){const h=p*ay+q*by+(1-p-q)*cy;if(y===null||h>y)y=h;}
    }
    return y;
  };
})();
const ecarts=[];
for(const {f,P,fiche} of emprises){
  const h=[];
  for(const i of f.rue){
    const a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L];
    for(let t=.3;t<L;t+=1){const y=solLivre(a[0]+u[0]*t+.5*u[1],a[1]+u[1]*t-.5*u[0]);if(y!==null)h.push(y);}
  }
  if(h.length<3)continue;
  h.sort((p,q)=>p-q);
  ecarts.push({num:f.num,s:f.s,e:fiche.sol-h[h.length>>1],pente:h[h.length-1]-h[0]});
}
ecarts.sort((p,q)=>p.e-q.e);
const rangEcart=k=>ecarts[Math.round(k*(ecarts.length-1))].e;
// Une façade se pose au milieu de sa rue : 8 sur 10 à moins de 25 cm du sol
// dessiné devant elles, les autres dans la pente de leur propre trottoir.
assert(ecarts.length>=450,'Façades sur rue contrôlées : '+ecarts.length);
assert(rangEcart(.1)>-.25&&rangEcart(.9)<.25,'Pieds de façade décalés du sol : '+rangEcart(.1)+' '+rangEcart(.9));
const detachee=ecarts.find(k=>Math.abs(k.e)>.5+.2*k.pente);
assert(!detachee,'Façade détachée du sol '+JSON.stringify(detachee));

// ---------------------------------------------------------------- ouvertures
// Le pied d'une façade est une médiane : il ne dit rien de la travée où tombe
// la porte. Refaire ici, depuis la seule archive, les tirages du fragment
// (facade, Piste.metal) et relever le sol livré devant chaque porte, garage et
// vitrine, les stores et l'étendue des pans percés.
const produit=(x,y)=>Math.imul(x,y)>>>0;
const entier=x=>{x=(x^(x>>>16))>>>0;x=produit(x,0x7feb352d);x=(x^(x>>>15))>>>0;x=produit(x,0x846ca68b);return (x^(x>>>16))>>>0;};
const pans=new Map();
for(let k=0;k<a.indices.length;k+=3){
  const s=[0,1,2].map(j=>a.sommets[a.indices[k+j]]);
  if(s[0].partie!==PARTIE.mur||s[0].im>=emprises.length)continue;
  const nature=s[0].drapeaux&DRAPEAU.nature;
  if(nature===DRAPEAU.aveugle)continue;
  // Droite du mur : deux sommets d'abscisses distinctes donnent son origine.
  const [x,y]=[[0,1],[1,2],[0,2]].map(([i,j])=>[s[i],s[j]]).sort((m,n)=>Math.abs(n[0].uv[0]-n[1].uv[0])-Math.abs(m[0].uv[0]-m[1].uv[0]))[0];
  const du=y.uv[0]-x.uv[0];
  if(Math.abs(du)<.2)continue;
  const u=[(y.p[0]-x.p[0])/du,(y.p[2]-x.p[2])/du],o=[x.p[0]-u[0]*x.uv[0],x.p[2]-u[1]*x.uv[0]];
  const bas=Math.min(...s.map(w=>w.uv[1]))<.5;
  const cle=[s[0].im,s[0].L,bas].join();
  let liste=pans.get(cle);
  if(!liste)pans.set(cle,liste=[]);
  // Sur une colonne étroite, le centimètre des positions et le 1/64 m des
  // abscisses faussent la direction de quelques pour cent.
  const flou=.3+.03*Math.abs(x.uv[0])/Math.min(1,Math.abs(du));
  let pan=liste.find(q=>Math.hypot(q.o[0]-o[0],q.o[1]-o[1])<flou&&(q.u[0]*u[0]+q.u[1]*u[1])/Math.hypot(...q.u)/Math.hypot(...u)>.97);
  if(!pan)liste.push(pan={im:s[0].im,L:s[0].L,o,u,nature,bas,min:Infinity,max:-Infinity});
  for(const w of s){pan.min=Math.min(pan.min,w.uv[0]);pan.max=Math.max(pan.max,w.uv[0]);}
}
const ouvertures={portes:0,garages:0,vitrines:0,service:0},malPosees=[],tranchees=[];
for(const q of [...pans.values()].flat()){
  const {fiche,f}=emprises[q.im],style=fiche.style,sorte=style&15,niveaux=(style>>>4)&15;
  const mur=Math.round(q.L*8),marge=Math.min(.9,.22*q.L),utile=q.L-2*marge;
  if(utile<1.1)continue;
  // Un pan porte ses travées d'un bout à l'autre, sinon une baie est coupée net.
  // Les colonnes de moins de 20 cm, laissées de côté plus haut, n'en portent pas.
  if(q.min>.21||q.max<q.L-.33)tranchees.push([f.ref,q.L,q.min,q.max,q.o,q.u]);
  if(!q.bas)continue;
  const travees=Math.max(1,Math.floor(utile/fiche.travee)),rue=(q.nature&1)!==0;
  const boutique=!!(style&2048)&&rue&&niveaux>0&&fiche.rdc>=2.9;
  const nombre=boutique?Math.max(1,Math.floor(.5*travees+.5)):travees,pas=utile/nombre;
  const ecart=(k,demi)=>Math.max(...[-.8,0,.8].map(j=>{
    const x=marge+(k+.5)*pas+j*demi,y=solLivre(q.o[0]+q.u[0]*x+.5*q.u[1],q.o[1]+q.u[1]*x-.5*q.u[0]);
    return y===null?0:Math.abs(y-fiche.sol);
  }));
  const tirage=entier((fiche.graine^produit(mur,0x27d4eb2f))>>>0);
  const porte=(Math.floor((tirage&255)*nombre/256)+((style>>>22)&7))%nombre;
  const noter=(genre,e,limite)=>{ouvertures[genre]++;if(e>limite)malPosees.push([genre,f.ref,Math.round(f.s),Math.round(fiche.recul),+e.toFixed(2)]);};
  if(boutique){for(let k=0;k<nombre;k++)noter('vitrines',ecart(k,.5*pas-.28),1.25);continue;}
  const entree=rue?q.nature===DRAPEAU.rue:(style&(1<<25))!==0&&(tirage&768)===0;
  if(!entree)continue;
  noter(rue?'portes':'service',ecart(porte,.6),.45);
  if(rue&&(style&(1<<26))&&[2,4,6,8].includes(sorte)&&nombre>=2&&(tirage&1024))noter('garages',ecart((porte+1)%nombre,1.1),.45);
}
assert(!malPosees.length,malPosees.length+' ouvertures au-dessus ou au-dessous du sol '+JSON.stringify(malPosees.sort((x,y)=>y[4]-x[4]).slice(0,8)));
assert(!tranchees.length,tranchees.length+' pans percés plus courts que leurs travées '+JSON.stringify(tranchees.slice(0,8)));
assert(ouvertures.portes>=350&&ouvertures.vitrines>=150&&ouvertures.garages>=50,'Ouvertures du premier rang '+JSON.stringify(ouvertures));
// Stores : sur un immeuble à commerce et à étage, à la pose que tire le
// fragment pour peindre leur ombre. Balcons isolés : au droit de leur travée.
const stores=new Set();
for(let k=0;k<a.indices.length;k+=3){
  const s=[0,1,2].map(j=>a.sommets[a.indices[k+j]]);
  if(s[0].partie!==PARTIE.saillie||s[0].im>=emprises.length)continue;
  const {fiche,f}=emprises[s[0].im],L=s[0].L,genre=s[0].drapeaux,us=s.map(w=>w.uv[0]);
  const marge=Math.min(.9,.22*L),utile=L-2*marge,travees=Math.max(1,Math.floor(utile/fiche.travee));
  const milieu=(Math.min(...us)+Math.max(...us))/2,large=Math.max(...us)-Math.min(...us);
  if(genre===6){
    assert((fiche.style&2048)&&((fiche.style>>>4)&15)&&fiche.rdc>=2.9,'Store sans devanture, immeuble '+f.num);
    const n=Math.max(1,Math.floor(.5*travees+.5)),rang=Math.floor((milieu-marge)/utile*n);
    const cle=(fiche.graine^produit(rang,0x9e3779b1)^0x85ebca6b^produit(Math.round(L*8),0xc2b2ae35))>>>0;
    assert((entier((cle+17)>>>0)&255)<154,'Store absent du fragment, immeuble '+f.num);
    stores.add(s[0].im+'/'+L+'/'+rang);
  }else if(genre>=GARDE_CORPS&&large>.3&&large<1.75){
    const x=(milieu-marge)/utile*travees-.5;
    assert(Math.abs(x-Math.round(x))*utile/travees<.17,'Balcon décalé de sa travée, immeuble '+f.num+' '+x);
  }
}
assert(stores.size>=80,'Stores '+stores.size);

// ---------------------------------------------------------------- triangles
const dansEmprise=(P,x,z)=>{
  let oui=false;
  for(let i=0,j=P.length-1;i<P.length;j=i++){
    const p=P[i],q=P[j];
    if((p[1]>z)!==(q[1]>z)&&x<(q[0]-p[0])*(z-p[1])/(q[1]-p[1])+p[0])oui=!oui;
  }
  return oui;
};
const N=a.indices.length/3;
const plan=new Float64Array(4*N),coins=new Float64Array(9*N),boite=new Float32Array(6*N),toits=new Uint8Array(emprises.length);
const repere=new Uint8Array(N);
const parties=[0,0,0,0],saillies={},vis=new Array(8).fill(0);
let perces=0;
const gardeCorps=[0,0];
let fins=0;
const mauvaisToits=[];
for(let t=0;t<N;t++){
  const s=[0,1,2].map(k=>a.sommets[a.indices[3*t+k]]),[p,q,r]=s.map(x=>x.p);
  const u=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],v=[r[0]-p[0],r[1]-p[1],r[2]-p[2]];
  let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const l=Math.hypot(...n);
  // Le centimètre des positions peut aplatir un éclat de toit.
  if(l<2e-4){fins++;plan[4*t+1]=2;continue;}
  n=n.map(x=>x/l);
  plan.set([...n,0],4*t);coins.set([...p,...q,...r],9*t);repere[t]=s[0].im>=emprises.length?1:0;
  for(let k=0;k<3;k++){boite[6*t+k]=Math.min(p[k],q[k],r[k]);boite[6*t+3+k]=Math.max(p[k],q[k],r[k]);}
  const {partie,im,drapeaux,L,lot}=s[0];
  const large=l/Math.max(Math.hypot(...u),Math.hypot(...v),Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2]));
  // Éclat de moins de 2 cm de large : ni orientation fiable, ni surface visible.
  if(large<.02){fins++;plan[4*t+1]=2;continue;}
  assert(s.every(x=>x.partie===partie&&x.im===im&&x.drapeaux===drapeaux&&x.L===L),'Attributs de face incohérents');
  parties[partie]++;
  if(partie===PARTIE.saillie){const nom=nomSaillie(drapeaux);saillies[nom]=(saillies[nom]||0)+1;}
  // La normale rangée est celle du triangle (au pas de 1/511 et du centimètre près).
  // Sur une face de moins de 30 cm de large, le centimètre fausse l'angle.
  // Le côté d'un garde-corps porte la normale de son mur, pas la sienne.
  if(partie!==PARTIE.saillie||drapeaux<GARDE_CORPS)for(const x of s){
    const accord=x.n[0]*n[0]+x.n[1]*n[1]+x.n[2]*n[2];
    assert(accord>(large>.3?.985:.5),'Normale d’un sommet contraire à sa face '+accord+' '+JSON.stringify([partie,drapeaux,large,p,q,r,x.n,n]));
  }
  if(im>=emprises.length){assert(lot.anneau===ANNEAU.reperes);continue;}
  const {P,fiche,f}=emprises[im],g=[0,1,2].map(k=>(p[k]+q[k]+r[k])/3),ouvrage=f.genre==='rempart';
  // La rive d'en face se voit dans tous les profils : anneau à longue portée.
  const volumes=f.genre&&emprises[im].axe>150?ANNEAU.reperes:ANNEAU.volumes;
  assert(lot.anneau===volumes||!f.genre&&lot.anneau===ANNEAU.detail,'Anneau de '+f.ref);
  if(partie===PARTIE.mur){
    // Le fruit d'un rempart le couche de 10 % au plus.
    assert(lot.anneau===volumes&&(ouvrage&&f.fruit?n[1]>-.02&&n[1]<.12:Math.abs(n[1])<.02),'Mur incliné '+n[1]+' '+f.ref);
    if(ouvrage)assert((drapeaux&DRAPEAU.nature)===DRAPEAU.aveugle,'Baie dans un rempart');
    // Sortante : 12 cm devant la face, on est hors de l'emprise ; 12 cm derrière, dedans.
    if(l>.5)assert(!(dansEmprise(P,g[0]+.12*n[0],g[2]+.12*n[2])&&!dansEmprise(P,g[0]-.12*n[0],g[2]-.12*n[2])),
      'Normale de mur rentrante, immeuble '+emprises[im].f.num);
    assert(L>0&&drapeaux<64,'Mur sans longueur');
    vis[drapeaux>>>3]++;
    const ys=[p[1],q[1],r[1]].sort((x,y)=>x-y),niveaux=(fiche.style>>>4)&15;
    // Un pignon qui dépasse nettement son voisin porte des baies : ce qui
    // reste aveugle ne couvre jamais deux étages et demi.
    if((drapeaux&DRAPEAU.nature)===DRAPEAU.aveugle)assert(!niveaux||ys[2]-ys[0]<2.6*fiche.etage+.5||l<.5*(ys[2]-ys[0])*1.2,
      'Mur aveugle de '+(ys[2]-ys[0]).toFixed(1)+' m, immeuble '+emprises[im].f.num);
    else if(!(drapeaux&DRAPEAU.rue)&&ys[0]-fiche.sol>fiche.rdc-.02&&Math.abs((ys[0]-fiche.sol-fiche.rdc)/fiche.etage%1)<.01)perces++;
    for(const x of s){
      assert(x.uv[0]>=-.02&&x.uv[0]<=L+.09,'Abscisse de façade hors du mur '+x.uv[0]+' / '+L+' '+JSON.stringify([emprises[im].f.num,s.map(y=>[y.p,y.uv]),emprises[im].P]));
      assert(Math.abs(x.uv[1]-(x.p[1]-fiche.sol))<.03,'Hauteur de façade');
    }
  }else if(partie===PARTIE.saillie){
    // Garde-corps : le fragment retrouve le mur qui passe derrière, à partir
    // de son abscisse et de la distance qui l'en sépare.
    if(ouvrage&&drapeaux===SAILLIE.coiffe&&n[1]>.1)toits[im]=1;
    if(drapeaux<GARDE_CORPS)continue;
    assert(L>=3&&drapeaux<GARDE_CORPS+16,'Garde-corps sans mur');
    for(const x of s){
      assert(x.uv[0]>0&&x.uv[0]<L&&x.uv[1]>=0&&x.uv[1]<=.61,'Garde-corps hors de son mur '+x.uv);
      const h=(x.p[1]-fiche.sol-fiche.rdc)%fiche.etage;
      assert(h>-.02&&h<1.02||h>fiche.etage-.02,'Garde-corps hors de son plancher '+h);
    }
    // De face, les deux angles ; sur un côté, l'un des deux : un barreau chacun.
    const us=s.map(x=>x.uv[0]);
    for(const x of us)assert(Math.abs(x/.12-Math.round(x/.12))<.08,'Angle de garde-corps sans barreau '+x);
    gardeCorps[Math.max(...us)-Math.min(...us)>.1?0:1]++;
  }else{
    if(!(n[1]>.2)){mauvaisToits.push([emprises[im].f.num,partie,lot.anneau,(fiche.style>>>20)&3,+l.toFixed(4),+large.toFixed(3),n.map(x=>+x.toFixed(2)),[p,q,r].map(w=>w.map(x=>+x.toFixed(2)))]);continue;}
    if(lot.anneau===volumes)toits[im]=1;
  }
}
if(mauvaisToits.length){console.error(mauvaisToits.length+' toits mal tournés');for(const m of mauvaisToits.slice(0,12))console.error(JSON.stringify(m));}
assert.equal(mauvaisToits.length,0,'Toit tourné vers le bas');
// Les bits 3 à 5 d'un mur désignent le vis-à-vis dans la table partagée avec
// le fragment : des murs dégagés, des rues étroites et des rues larges.
assert(VISAVIS.length===8&&vis[0]>.1*parties[PARTIE.mur]&&vis[0]<.8*parties[PARTIE.mur]&&vis.filter(Boolean).length>=6,'Vis-à-vis '+vis);
assert(perces>=800,'Pignons dégagés percés : '+perces);
// Le soubassement est peint par le fragment, jamais en relief.
assert(!saillies.soubassement&&saillies.ferronnerie>500&&saillies.genoise>500,'Saillies du premier rang');
assert(gardeCorps[1]===2*gardeCorps[0],'Garde-corps à trois panneaux '+gardeCorps);
// Tout immeuble a un toit, donc une silhouette, même enclavé entre ses voisins.
assert(toits.every(Boolean),'Immeuble sans toit');

// ---------------------------------------------------------------- murs sous les toits
// Un bord de toit repose sur un mur, le sien ou celui d'un voisin, ou sur le
// volume d'un voisin au moins aussi haut. Le long de chaque arête, à quatre
// hauteurs entre le sol et la rive, un regard venu de la rue doit être arrêté.
const sansMur=new Map();
{
  const PAS=6,murs=new Map(),voisins=new Map(),couverts=new Map();
  const ranger=(table,x0,x1,z0,z1,v)=>{
    for(let x=Math.floor(x0/PAS);x<=Math.floor(x1/PAS);x++)for(let z=Math.floor(z0/PAS);z<=Math.floor(z1/PAS);z++){
      const k=x*65536+z;let l=table.get(k);if(!l)table.set(k,l=[]);l.push(v);
    }
  };
  const au=(table,x,z)=>table.get(Math.floor(x/PAS)*65536+Math.floor(z/PAS))||[];
  const corps=emprises.map(({f,P,fiche})=>({P,f,haut:fiche.sol+fiche.egout,
    // Seul un volume porté a du vide sous lui.
    bas:f.y0!==undefined&&f.y0>f.solCm[2]?f.y0/100:-Infinity}));
  corps.forEach((o,i)=>{
    const xs=o.P.map(p=>p[0]),zs=o.P.map(p=>p[1]);
    ranger(voisins,Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),i);
  });
  for(let t=0;t<N;t++){
    const s=a.sommets[a.indices[3*t]];
    if(s.im>=emprises.length)continue;
    if(s.partie===PARTIE.mur)ranger(murs,boite[6*t]-2,boite[6*t+3]+2,boite[6*t+2]-2,boite[6*t+5]+2,t);
    else if(Math.abs(plan[4*t+1])>.2&&plan[4*t+1]!==2)ranger(couverts,boite[6*t],boite[6*t+3],boite[6*t+2],boite[6*t+5],t);
  }
  // Toit ou couvertine le plus haut d'un immeuble à l'aplomb d'un point.
  const couverture=(m,x,z)=>{
    let y=-Infinity;
    for(const t of au(couverts,x,z)){
      if(a.sommets[a.indices[3*t]].im!==m)continue;
      const [ax,ay,az,bx,by,bz,cx,cy,cz]=coins.subarray(9*t,9*t+9),det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
      const p=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det,q=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det;
      if(p>=-.01&&q>=-.01&&p+q<=1.01)y=Math.max(y,p*ay+q*by+(1-p-q)*cy);
    }
    return y;
  };
  // Triangle de mur traversé par l'horizontale (x, z) ± portée le long de n ?
  const mure=(x,y,z,n,portee)=>au(murs,x,z).some(t=>{
    if(boite[6*t+1]>y||boite[6*t+4]<y)return false;
    const A=coins.subarray(9*t,9*t+9),d=[n[0],0,n[1]],e1=[A[3]-A[0],A[4]-A[1],A[5]-A[2]],e2=[A[6]-A[0],A[7]-A[1],A[8]-A[2]];
    const p=[d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]],det=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];
    if(Math.abs(det)<1e-9)return false;
    const w=[x-A[0],y-A[1],z-A[2]],u=(w[0]*p[0]+w[1]*p[1]+w[2]*p[2])/det;
    if(u<-.002||u>1.002)return false;
    const q=[w[1]*e1[2]-w[2]*e1[1],w[2]*e1[0]-w[0]*e1[2],w[0]*e1[1]-w[1]*e1[0]],v=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])/det;
    if(v<-.002||u+v>1.002)return false;
    return Math.abs((e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2])/det)<portee;
  });
  corps.forEach((o,i)=>{
    const bas=o.bas>-Infinity?o.bas:emprises[i].fiche.sol,portee=o.f.fruit?2:.35;
    for(let j=0;j<o.P.length;j++){
      if(o.f.vide?.includes(j))continue;
      const p=o.P[j],q=o.P[(j+1)%o.P.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]),u=[(q[0]-p[0])/L,(q[1]-p[1])/L],n=[u[1],-u[0]];
      // Le fruit d'un rempart (1,70 m au plus) rentre aussi les bouts de ses
      // arêtes, d'autant plus que l'angle est aigu.
      const bout=k=>{
        const r=o.P[(j+k+o.P.length)%o.P.length],s=o.P[(j+k+1)%o.P.length],w=o.P[(j+k+2)%o.P.length];
        const v=[s[0]-r[0],s[1]-r[1]],m=[w[0]-s[0],w[1]-s[1]],tour=Math.atan2(v[0]*m[1]-v[1]*m[0],v[0]*m[0]+v[1]*m[1]);
        return o.f.fruit&&tour>0?.15+1.7*Math.tan(Math.min(1.4,tour/2)):.15;
      };
      const t0=bout(-1),utile=L-t0-bout(0),pas=Math.max(1,Math.ceil(utile/1.5));
      if(utile>.2)for(let k=0;k<pas;k++)for(const part of [.1,.4,.7,1]){
        const t=t0+utile*(k+.5)/pas,x=p[0]+u[0]*t,z=p[1]+u[1]*t,y=bas+part*(o.haut-.25-bas);
        if(mure(x,y,z,n,portee))continue;
        // Derrière le mur absent, un voisin qui monte aussi haut le remplace.
        const couvert=[.12,.2,.45].some(d=>au(voisins,x+d*n[0],z+d*n[1]).some(m=>m!==i&&corps[m].bas<=y+.05&&
          dansEmprise(corps[m].P,x+d*n[0],z+d*n[1])&&couverture(m,x+d*n[0],z+d*n[1])>=y-.1));
        if(couvert)continue;
        const v=sansMur.get(o.f.ref)||{points:0,aire:0,s:o.f.s,d:o.f.d};
        v.points++;v.aire+=utile/pas*.3*(o.haut-bas);sansMur.set(o.f.ref,v);
      }
    }
  });
}
if(sansMur.size){
  const pires=[...sansMur].sort((x,y)=>y[1].aire-x[1].aire);
  for(const [ref,v] of pires.slice(0,process.argv.includes('--detail')?70:10))console.error(ref+' : '+v.points+' points sans mur, '+v.aire.toFixed(0)+' m², s '+v.s+', d '+v.d);
}
assert.equal(sansMur.size,0,sansMur.size+' toits sans mur dessous');

// ---------------------------------------------------------------- faces coplanaires
// Deux triangles sont en conflit quand ils partagent un plan à 12 mm près
// (normales parallèles, de même sens ou non) et se recouvrent sur une bande
// de plus de 4 cm. Grille de 6 m ; une paire n'est examinée qu'une fois.
const PAS=6,grille=new Map();
for(let t=0;t<N;t++){
  if(plan[4*t+1]===2)continue;
  for(let x=Math.floor(boite[6*t]/PAS);x<=Math.floor(boite[6*t+3]/PAS);x++)
    for(let z=Math.floor(boite[6*t+2]/PAS);z<=Math.floor(boite[6*t+5]/PAS);z++){
      const k=x*65536+z;let l=grille.get(k);if(!l)grille.set(k,l=[]);l.push(t);
    }
}
function recouvrement(i,j){
  const n=plan.subarray(4*i,4*i+3);
  // repère du plan
  const axe=Math.abs(n[1])<.9?[0,1,0]:[1,0,0];
  let u=[axe[1]*n[2]-axe[2]*n[1],axe[2]*n[0]-axe[0]*n[2],axe[0]*n[1]-axe[1]*n[0]];
  const lu=Math.hypot(...u);u=u.map(x=>x/lu);
  const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
  const tri=t=>[0,1,2].map(k=>{const p=a.sommets[a.indices[3*t+k]].p;return [p[0]*u[0]+p[1]*u[1]+p[2]*u[2],p[0]*v[0]+p[1]*v[1]+p[2]*v[2]];});
  let poly=tri(i);
  const autre=tri(j),sens=(autre[1][0]-autre[0][0])*(autre[2][1]-autre[0][1])-(autre[1][1]-autre[0][1])*(autre[2][0]-autre[0][0])>0?1:-1;
  for(let k=0;k<3&&poly.length;k++){
    const p=autre[k],q=autre[(k+1)%3],cote=r=>sens*((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));
    const suite=[];
    for(let m=0;m<poly.length;m++){
      const r=poly[m],s=poly[(m+1)%poly.length],dr=cote(r),ds=cote(s);
      if(dr>=0)suite.push(r);
      if(dr*ds<0)suite.push([r[0]+(s[0]-r[0])*dr/(dr-ds),r[1]+(s[1]-r[1])*dr/(dr-ds)]);
    }
    poly=suite;
  }
  if(poly.length<3)return 0;
  let aire=0,tour=0;
  for(let m=0;m<poly.length;m++){
    const r=poly[m],s=poly[(m+1)%poly.length];
    aire+=r[0]*s[1]-s[0]*r[1];tour+=Math.hypot(s[0]-r[0],s[1]-r[1]);
  }
  aire=Math.abs(aire)/2;
  // largeur moyenne de la zone commune : une couture d'un centimètre ne compte pas
  return tour>0&&2*aire/tour>.02?aire:0;
}
const conflits=[];
let paires=0,lointains=0;
for(const [cle,liste] of grille){
  const cx=Math.floor(cle/65536+.5),cz=cle-cx*65536;
  for(let x=0;x<liste.length;x++){
    const i=liste[x],ni=4*i;
    for(let y=x+1;y<liste.length;y++){
      const j=liste[y],nj=4*j;
      const scalaire=plan[ni]*plan[nj]+plan[ni+1]*plan[nj+1]+plan[ni+2]*plan[nj+2];
      if(Math.abs(scalaire)<.9995)continue;
      // Écart au plan mesuré sur place : loin de l'origine, comparer deux
      // constantes de plan amplifierait la moindre différence d'angle.
      let ecart=0;
      for(let k=0;k<3;k++){
        const dx=coins[9*j+3*k]-coins[9*i],dy=coins[9*j+3*k+1]-coins[9*i+1],dz=coins[9*j+3*k+2]-coins[9*i+2];
        ecart=Math.max(ecart,Math.abs(dx*plan[ni]+dy*plan[ni+1]+dz*plan[ni+2]));
      }
      if(ecart>.012)continue;
      // Les repères lointains gardent la géométrie FERRO d'origine, à plus
      // de 700 m de l'axe : solides fermés dessinés sans leurs faces arrière.
      // Leurs recouvrements sont comptés, pas refusés.
      const lointain=repere[i]&&repere[j];
      if(lointain&&scalaire<0)continue;
      // boîtes disjointes, ou paire déjà vue dans une case précédente
      if(boite[6*i]>boite[6*j+3]||boite[6*j]>boite[6*i+3]||boite[6*i+1]>boite[6*j+4]||boite[6*j+1]>boite[6*i+4]||
         boite[6*i+2]>boite[6*j+5]||boite[6*j+2]>boite[6*i+5])continue;
      if(Math.floor(Math.max(boite[6*i],boite[6*j])/PAS)!==cx||Math.floor(Math.max(boite[6*i+2],boite[6*j+2])/PAS)!==cz)continue;
      paires++;
      const aire=recouvrement(i,j);
      if(aire>.01&&lointain)lointains++;
      else if(aire>.01)conflits.push({i,j,aire,sens:scalaire>0?'même':'opposé'});
    }
  }
}
if(conflits.length){
  conflits.sort((p,q)=>q.aire-p.aire);
  for(const k of conflits.slice(0,process.argv.includes('--detail')?24:8)){
    const d=t=>{const s=a.sommets[a.indices[3*t]];return {im:s.im<emprises.length?emprises[s.im].f.ref:'repère',partie:s.partie,genre:s.drapeaux,
      anneau:s.lot.anneau,p:s.p.map(x=>+x.toFixed(2)),n:[...plan.subarray(4*t,4*t+3)].map(x=>+x.toFixed(3))};};
    console.error(JSON.stringify({aire:+k.aire.toFixed(3),sens:k.sens,a:d(k.i),b:d(k.j)}));
  }
}
assert.equal(conflits.length,0,conflits.length+' paires de faces coplanaires superposées');
console.log(JSON.stringify({immeubles:emprises.length,rive:rive.batiments.length,stands:retires,remplaces,ilots18et19:ilots,reperes,styles:styles.size,premierRang:premier,
  pieds:{facades:ecarts.length,p10:+rangEcart(.1).toFixed(3),p90:+rangEcart(.9).toFixed(3),pire:+Math.max(-ecarts[0].e,ecarts[ecarts.length-1].e).toFixed(2)},
  visavis:vis,pignonsPerces:perces,ouvertures,stores:stores.size,
  triangles:{volumes:parAnneau[0],detail:parAnneau[1],reperes:parAnneau[2]},lots:lotsAnneau,
  parties:{murs:parties[0],tuiles:parties[1],plats:parties[2],saillies:parties[3]},saillies,
  eclats:fins,pairesCoplanairesExaminees:paires,conflits:0,recouvrementsDesReperes:lointains,octetsBruts:a.octets}));
console.log('Bâti de Marseille : emprises couvertes, façades posées sur la rue, portes et vitrines de plain-pied, normales sortantes, aucune face coplanaire superposée.');
