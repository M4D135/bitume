/* BITUME natif. Le bâti de Marseille pour Metal et Direct3D 11, à partir des
   mêmes emprises BD TOPO® que le Web (src/marseille-bati-data.js). Le jeu Web
   garde ses îlots fusionnés ; ici chaque immeuble reçoit des murs à coordonnées
   de façade, un toit à croupes, à deux pans ou plat à acrotère épais, et le
   premier rang sur rue ses saillies. Tout est calculé : aucune image.
   Format, disposition des travées et constantes : natif/macos/DECOR.md. */
'use strict';
const zlib=require('node:zlib'),assert=require('node:assert/strict');

const CLE=0x42415431;                 // « BAT1 »
const CASE=84;                        // même pas que les lots d'objets de decor.cjs
const PENTE=.30,MONTEE_MAX=.22;       // tuiles canal : 17° au plus, montée bornée à 22 % de la hauteur
const ACROTERE=.28;                   // épaisseur de l'acrotère des toits plats
const COURONNEMENT=.45;               // bande pleine sous l'égout, sans baie
const MARGE=.9;                       // trumeau d'angle avant la première travée, 22 % du mur s'il fait moins de 4,1 m
const PREMIER_RANG=45;                // distance à l'axe sous laquelle un immeuble reçoit ses saillies
const PARTIE={mur:0,tuiles:1,plat:2,saillie:3};
const SAILLIE={genoise:0,corniche:1,bandeau:2,soubassement:3,dalle:4,ferronnerie:5,store:6,devanture:7,
  souche:8,acrotere:9,edicule:10,repere:11,colline:12,emissif:13,allege:14,coiffe:15};
// Les deux premiers bits donnent la nature du mur : 0 ordinaire, 1 sur rue (rien
// entre la façade et la piste), 2 aveugle (mitoyen dépassant du voisin), 3 sur
// rue mais dont la travée d'entrée tombe trop loin du sol pour porter une porte.
// egout : haut de mur horizontal, sous un égout de tuiles ou une couvertine.
// Les trois bits suivants portent le vis-à-vis du mur (0 à 7, voir VISAVIS).
const DRAPEAU={rue:1,aveugle:2,sansPorte:3,nature:3,egout:4};
// Écart admis entre le seuil d'une porte ou d'un garage et le sol devant lui ;
// une vitrine, dont l'allège monte à 42 cm, en supporte un peu plus. Au-delà
// de SEUIL_PIRE, ou d'un tiers de vitrines mal posées, la rue est trop en pente
// pour un commerce.
const SEUIL=.40,SEUIL_VITRINE=.60,SEUIL_PIRE=1.2;
// Immeuble d'en face : distance (m) et hauteur rapportée à l'égout du mur. Le
// fragment en tire l'ombre du mur au-delà de la carte d'ombres. 0 : dégagé.
// Même table dans Piste.metal (facade).
const VISAVIS=[[0,0],[5,.6],[5,1.1],[11,.6],[11,1.1],[22,.7],[22,1.3],[5,1.8]];
// Panneaux de ferronnerie : le fragment peint entre les barreaux le mur que le
// regard trouve derrière. Leur genre vaut GARDE_CORPS + vis-à-vis du mur, leurs
// coordonnées sont l'abscisse de ce mur et la distance qui les en sépare, leur
// normale est la sienne. Barreaux aux multiples de BARREAU : chaque angle a le sien.
// Huit de plus quand ce mur n'a pas de porte.
const GARDE_CORPS=40,BARREAU=.12;
const nomSaillie=genre=>genre>=GARDE_CORPS?'ferronnerie':Object.keys(SAILLIE)[genre];
const STYLE={rapport:0,trois:1,villa:2,cabanon:3,village:4,filants:5,residence:6,pierre:7,hangar:8,rempart:9,repere:15};
// Ouvrages du tour du Vieux-Port (rive-nord-data.json) : forts, clochers,
// cathédrale, musée. Pas d'étage ; les trois bits de baie donnent l'appareil.
const APPAREIL={fort:0,clocher:1,rayures:2,resille:3,lisse:4};
const FRUIT=.10,FRUIT_MAX=1.7;        // retrait du haut d'un rempart, par mètre de haut et au plus
const PARAPET=.8,CHEMIN=1.15;         // épaisseur du parapet, chemin de ronde sous sa crête
const LOINTAIN=150;                   // au-delà, la rive d'en face suit l'anneau à longue portée
const ANNEAU={volumes:0,detail:1,reperes:2};

// Albédos linéaires bornés comme dans src/marseille-bati.js (.50 à .63 au
// plus clair) et saturés à dessein : à l'ombre, sous le seul ciel bleu,
// l'ocre et la crème tournent au gris. Teintes choisies de mémoire d'après
// les enduits des quais, de la Corniche et des cabanons : aucune photo de
// référence dans le projet.
const ENDUITS={
  [STYLE.rapport]:[[.62,.48,.24],[.60,.40,.28],[.63,.55,.33],[.56,.34,.18],[.62,.56,.40],[.58,.50,.36],[.57,.44,.34],[.61,.45,.20]],
  [STYLE.trois]:[[.62,.56,.40],[.61,.50,.30],[.60,.45,.36],[.58,.54,.46],[.63,.57,.36],[.58,.50,.36]],
  [STYLE.villa]:[[.63,.60,.50],[.60,.44,.32],[.63,.54,.30],[.58,.51,.38],[.61,.42,.30]],
  [STYLE.cabanon]:[[.63,.61,.54],[.40,.52,.60],[.64,.52,.18],[.60,.36,.33],[.58,.40,.18],[.38,.56,.52]],
  [STYLE.village]:[[.62,.56,.40],[.60,.48,.28],[.59,.43,.34],[.61,.54,.38],[.56,.50,.40]],
  [STYLE.filants]:[[.63,.59,.48],[.62,.52,.36],[.60,.48,.32],[.58,.45,.34],[.61,.55,.40]],
  [STYLE.residence]:[[.58,.54,.45],[.60,.52,.38],[.62,.58,.48]],
  [STYLE.pierre]:[[.62,.53,.36],[.60,.50,.34]],
  [STYLE.hangar]:[[.50,.50,.48],[.57,.53,.45]],
  [STYLE.rempart]:[[.56,.42,.31]]
};
// Pierre blonde du quai du Port, vue de loin et souvent à contre-jour : plus
// rouge que les autres, sinon le bleu du ciel la verdit.
const RIVE=[[.71,.53,.35],[.67,.50,.33],[.73,.56,.39],[.69,.55,.40]];
// Terre cuite et gravillons restent sombres : en plein soleil, un toit plus
// clair que .45 sature le film et vire au rose pâle.
const TUILES=[[.44,.215,.14],[.40,.19,.125],[.47,.26,.17],[.39,.24,.175]];
const VOLETS=[[.42,.50,.46],[.36,.44,.52],[.70,.70,.66],[.16,.28,.20],[.36,.17,.13],[.40,.45,.60],[.78,.77,.72]];
const STORES=[[.42,.08,.09],[.10,.30,.18],[.72,.66,.52],[.12,.25,.48],[.75,.58,.14],[.62,.20,.10]];
// étage, rez-de-chaussée, travée (m), part d'immeubles à balcons, toit plat d'office
const GABARITS={
  [STYLE.rapport]:[3.35,4.2,2.5,.62,false],[STYLE.trois]:[3.15,3.5,2.35,.25,false],
  [STYLE.villa]:[3.2,3.4,2.9,.45,false],[STYLE.cabanon]:[2.7,2.7,2.4,0,false],
  [STYLE.village]:[2.9,3.0,2.6,.10,false],[STYLE.filants]:[2.9,3.2,3.4,1,true],
  [STYLE.residence]:[2.85,3.3,3.3,.5,true],[STYLE.pierre]:[3.3,4.6,3.0,.3,false],
  [STYLE.hangar]:[4.5,4.5,5,0,true],[STYLE.rempart]:[3.2,3.4,3.6,0,false]
};

function hacher(ref){
  let h=0x811c9dc5;
  for(const c of String(ref)){h^=c.charCodeAt(0);h=Math.imul(h,0x01000193);}
  return h>>>0;
}
function suite(graine){
  let a=graine>>>0;
  return()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
}
// Mêmes tirages et même disposition des travées que le fragment (entier,
// cleBaie et facade dans Piste.metal) : portes, garages et stores se posent ici
// sur le sol devant eux, le fragment les dessine.
const produit=(a,b)=>Math.imul(a,b)>>>0;
function entier(x){
  x=(x^(x>>>16))>>>0;x=produit(x,0x7feb352d);
  x=(x^(x>>>15))>>>0;x=produit(x,0x846ca68b);
  return (x^(x>>>16))>>>0;
}
const numeroMur=L=>Math.min(1023,Math.round(L*8));
function travees(im,L){
  const mur=numeroMur(L),Lq=mur/8,marge=Math.min(MARGE,.22*Lq),utile=Lq-2*marge;
  const nombre=Math.max(1,Math.floor(utile/Math.fround(im.travee)));
  return {mur,marge,utile,nombre,pas:utile/nombre};
}
// Un commerce occupe deux travées ; trois sur cinq déroulent un store.
const devantures=nombre=>Math.max(1,Math.floor(.5*nombre+.5));
const storePose=(im,k,mur)=>(entier((((im.graine^produit(k,0x9e3779b1)^0x85ebca6b^produit(mur,0xc2b2ae35))>>>0)+17)>>>0)&255)<154;
// Travée de la porte et du garage d'un mur. « decalage » (0 à 7, porté par la
// fiche) avance l'entrée jusqu'à une travée de plain-pied.
function entrees(im,L,decalage){
  const v=travees(im,L),tirage=entier((im.graine^produit(v.mur,0x27d4eb2f))>>>0);
  const porte=(Math.floor((tirage&255)*v.nombre/256)+decalage)%v.nombre;
  const garage=[STYLE.villa,STYLE.village,STYLE.residence,STYLE.hangar].includes(im.style)&&v.nombre>=2&&(tirage&1024)?(porte+1)%v.nombre:-1;
  return {...v,porte,garage,arriere:!(tirage&768),possible:v.utile>=1.1};
}
function pigment(c,m){
  const q=t=>Math.round(Math.sqrt(Math.max(0,Math.min(1,t)))*255);
  return (q(c[0])|(q(c[1])<<8)|(q(c[2])<<16)|(Math.round(m*8)<<24))>>>0;
}
const surface=P=>{let a=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];a+=p[0]*q[1]-q[0]*p[1];}return a/2;};
function dedans(P,x,z){
  let oui=false;
  for(let i=0,j=P.length-1;i<P.length;j=i++){
    const a=P[i],b=P[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])oui=!oui;
  }
  return oui;
}
function croise(a,b,c,d){
  const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0;
}
// Onglets aux angles. d > 0 rentre l'anneau (aire positive : l'extérieur
// d'une arête a → b est (dz, −dx)), d < 0 le sort.
function decaler(P,d){
  const n=P.length,Q=[];
  for(let i=0;i<n;i++){
    const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n];
    let ux=b[0]-a[0],uz=b[1]-a[1],vx=c[0]-b[0],vz=c[1]-b[1];
    const lu=Math.hypot(ux,uz),lv=Math.hypot(vx,vz);
    if(lu<1e-6||lv<1e-6)return null;
    ux/=lu;uz/=lu;vx/=lv;vz/=lv;
    const k=1+ux*vx+uz*vz;
    if(k<.12)return null;             // rebroussement : onglet démesuré
    Q.push([b[0]+d*(-uz-vz)/k,b[1]+d*(ux+vx)/k]);
  }
  return Q;
}
// Anneau rentré de d, ou null s'il se croise, se retourne ou s'écrase.
function retrait(P,d){
  const Q=decaler(P,d),n=P.length;
  if(!Q||surface(Q)<Math.max(1.5,.06*surface(P)))return null;
  for(let i=0;i<n;i++){
    const j=(i+1)%n,dx=P[j][0]-P[i][0],dz=P[j][1]-P[i][1],l=Math.hypot(dx,dz);
    if((dx*(Q[j][0]-Q[i][0])+dz*(Q[j][1]-Q[i][1]))/l<.06)return null;
  }
  for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){
    if(!i&&j===n-1)continue;
    if(croise(Q[i],Q[(i+1)%n],Q[j],Q[(j+1)%n]))return null;
  }
  // Tout l'anneau rentré reste à d du contour : une aile plus mince que
  // 2 d poserait sa face intérieure dans le plan du mur d'en face.
  const loin=(q,a,b)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dz)/(dx*dx+dz*dz)));
    return Math.hypot(q[0]-a[0]-t*dx,q[1]-a[1]-t*dz);
  };
  for(let i=0;i<n;i++){
    const q=Q[i],m=[(q[0]+Q[(i+1)%n][0])/2,(q[1]+Q[(i+1)%n][1])/2];
    if(!dedans(P,q[0],q[1]))return null;
    for(let j=0;j<n;j++)if(Math.min(loin(q,P[j],P[(j+1)%n]),loin(m,P[j],P[(j+1)%n]))<.9*d)return null;
  }
  return Q;
}
// Rectangle englobant d'aire minimale, aligné sur une arête.
function cadre(P,direction){
  let meilleur=null;
  const essais=direction?[direction]:P.map((a,i)=>{const b=P[(i+1)%P.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return l>1e-6?[(b[0]-a[0])/l,(b[1]-a[1])/l]:null;});
  for(const u of essais){
    if(!u)continue;
    const v=[-u[1],u[0]];
    let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
    for(const p of P){
      const a=p[0]*u[0]+p[1]*u[1],b=p[0]*v[0]+p[1]*v[1];
      u0=Math.min(u0,a);u1=Math.max(u1,a);v0=Math.min(v0,b);v1=Math.max(v1,b);
    }
    const du=u1-u0,dv=v1-v0;
    if(meilleur&&du*dv>=meilleur.aire)continue;
    // faîtage le long du grand côté, sauf direction imposée
    const long=direction||du>=dv;
    meilleur={aire:du*dv,faitage:long?u:v,travers:long?v:u,
      milieu:long?(v0+v1)/2:(u0+u1)/2,demi:(long?dv:du)/2,petit:Math.min(du,dv),a0:long?u0:v0,a1:long?u1:v1};
  }
  return meilleur;
}

function construire(B,c,options={}){
  const D=B.marseilleBatiData,trianguler=B.marseilleBati.trianguler;
  assert(D&&trianguler,'Emprises du bâti de Marseille absentes');
  const interroger=B.decor.indexAxe(c),S=c.stands;
  // Terrain réellement dessiné (decor.cjs), sinon la surface analytique.
  const terrain=options.terrain||(()=>null);
  function dansReserve(x,z,rayon){
    if(!S)return false;
    const i=interroger(x,z,Math.abs(S.dFond)+rayon+40,true).i;
    if(i<0)return false;
    const dx=x-c.x[i],dz=z-c.z[i],co=Math.cos(c.cap[i]),si=Math.sin(c.cap[i]);
    return B.circuit.empriseStands(c,i*c.pas+dx*co+dz*si,-dx*si+dz*co,rayon);
  }
  const stats={immeubles:0,exclus:[],remplaces:[],sansRetrait:0,mitoyennes:0,memeSens:0,toitures:{A:0,B:0,C:0},styles:{},premierRang:0,
    triangles:[0,0,0],parties:[0,0,0,0],saillies:{},assises:[],pignonsPerces:0};

  // Pied d'un immeuble. La BD TOPO donne la médiane du terrain sous
  // l'emprise : sur une pente, la façade qu'on voit de la piste flotterait
  // d'un à trois mètres au-dessus de la rue. Le rez-de-chaussée se cale donc
  // sur le terrain dessiné à 50 cm devant les murs tournés vers la piste, sur
  // rue d'abord. Le faîte garde l'altitude relevée : c'est la hauteur des
  // façades qui change, donc le nombre de niveaux de bati.cjs et du fragment.
  function asseoir(im){
    const {f,P}=im,releve=f.solCm.map(x=>x/100),points=[];
    let bas=releve[0];
    const axe=interroger(f.x/100,f.z/100,700,true).i;
    const vers=axe<0?[0,0]:[c.x[axe]-f.x/100,c.z[axe]-f.z/100],l=Math.hypot(...vers)||1;
    // Distance réelle : la piste est ouverte, et ce qui se trouve derrière le
    // départ n'a qu'un petit écart latéral à l'abscisse 0.
    im.lointain=!!f.genre&&(axe<0||l>LOINTAIN);
    for(const e of im.aretes){
      if(e.L<.6)continue;
      const face=(e.n[0]*vers[0]+e.n[1]*vers[1])/l,poids=e.rue?4:f.rue.length?0:Math.max(0,face-.25);
      const n=Math.max(2,Math.ceil(e.L/1.5));
      for(let k=0;k<n;k++){
        const t=(k+.5)/n*e.L,y=terrain(e.a[0]+e.u[0]*t+.5*e.n[0],e.a[1]+e.u[1]*t+.5*e.n[1]);
        if(y===null)continue;
        bas=Math.min(bas,y);
        if(poids>0)points.push([y,poids*e.L/n]);
      }
    }
    points.sort((p,q)=>p[0]-q[0]);
    const total=points.reduce((s,p)=>s+p[1],0);
    const quantile=q=>{let s=0;for(const p of points)if((s+=p[1])>=q*total)return p[0];return releve[1];};
    const sommet=releve[1]+f.h/100;
    if(f.y1!==undefined){
      // Ouvrage : pied et crête en altitude. Un volume porté (tambour,
      // porte-à-faux) part au-dessus du sol le plus haut de son emprise.
      im.porte=f.y0>f.solCm[2];
      im.base=im.porte?f.y0/100:Math.min(f.y0/100,bas-.6);
      im.sol=im.porte?im.base:Math.min(f.y1/100-1.6,Math.max(releve[0],total>0?quantile(.5):releve[1]));
      im.h=f.y1/100-im.sol;im.denivele=0;
      return;
    }
    im.sol=total>0?quantile(.5):releve[1];
    im.denivele=total>0?quantile(.95)-quantile(.05):0;
    im.h=Math.max(Math.min(3,f.h/100),sommet-im.sol);
    im.base=bas-.6;
    stats.assises.push(releve[1]-im.sol);
  }

  // ------------------------------------------------------------ immeubles
  const immeubles=[],remplaces=new Set((options.complement||[]).map(f=>f.remplace).filter(Boolean));
  for(const f of [...D.batiments,...options.complement||[]]){
    // La base tient deux corps du fort Ganteaume pour des bâtiments ordinaires.
    if(remplaces.has(f.ref)){stats.remplaces.push(f.num);continue;}
    const P=[];
    for(let i=0;i<f.cm.length;i+=2)P.push([(f.x+f.cm[i])/100,(f.z+f.cm[i+1])/100]);
    // Réserve des stands : ne retirer que les emprises qui y entrent vraiment.
    let reserve=dansReserve(f.x/100,f.z/100,.5);
    for(let i=0;i<P.length&&!reserve;i++){
      const a=P[i],b=P[(i+1)%P.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
      for(let k=0;k<n&&!reserve;k++)reserve=dansReserve(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,.5);
    }
    if(reserve){stats.exclus.push(f.num);continue;}
    const tri=trianguler(P);
    if(!tri)continue;
    const graine=hacher(f.ref),aire=surface(P);
    const im={f,P,tri,graine,aire,n:P.length,indice:immeubles.length,
      aretes:[],premier:!f.genre&&(f.rue.length>0||Math.abs(f.d)<PREMIER_RANG),
      ouvrage:f.genre==='rempart'};
    for(let i=0;i<P.length;i++){
      const a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      im.aretes.push({a,b,L,u:[(b[0]-a[0])/L,(b[1]-a[1])/L],n:[(b[1]-a[1])/L,-(b[0]-a[0])/L],voisins:[],rue:f.rue.includes(i),
        vide:!!f.vide?.includes(i)});   // bord d'un relevé, sans mur
    }
    asseoir(im);
    immeubles.push(im);
  }
  assert(immeubles.length<65536,'Trop d’immeubles pour un indice de 16 bits');

  // ------------------------------------------------------------ mitoyenneté
  // Arêtes opposées à moins de 15 cm (30 sur l'autre rive) : leurs murs se recouvrent. Chacun ne
  // garde que ce que le voisin ne cache pas, sans face commune ni trou.
  const grille=new Map(),PAS=12;
  const cases=(e,f)=>{
    const x0=Math.floor((Math.min(e.a[0],e.b[0])-.3)/PAS),x1=Math.floor((Math.max(e.a[0],e.b[0])+.3)/PAS);
    const z0=Math.floor((Math.min(e.a[1],e.b[1])-.3)/PAS),z1=Math.floor((Math.max(e.a[1],e.b[1])+.3)/PAS);
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)f(x+','+z);
  };
  for(const im of immeubles)for(const e of im.aretes){
    e.im=im;
    cases(e,k=>{let l=grille.get(k);if(!l)grille.set(k,l=[]);l.push(e);});
  }
  for(const im of immeubles)for(const e of im.aretes){
    const vus=new Set();
    cases(e,k=>{
      for(const o of grille.get(k)){
        if(o.im===im||vus.has(o))continue;
        vus.add(o);
        const sens=e.u[0]*o.u[0]+e.u[1]*o.u[1];
        if(Math.abs(sens)<.99)continue;
        const ta=(o.a[0]-e.a[0])*e.u[0]+(o.a[1]-e.a[1])*e.u[1],tb=(o.b[0]-e.a[0])*e.u[0]+(o.b[1]-e.a[1])*e.u[1];
        const t0=Math.max(0,Math.min(ta,tb)),t1=Math.min(e.L,Math.max(ta,tb));
        if(t1-t0<.03)continue;
        const ecart=t=>{
          const k=(t-ta)/(tb-ta),x=o.a[0]+(o.b[0]-o.a[0])*k,z=o.a[1]+(o.b[1]-o.a[1])*k;
          return Math.abs((x-e.a[0])*e.n[0]+(z-e.a[1])*e.n[1]);
        };
        // Les emprises de la rive d'en face sont simplifiées à 35 cm près.
        const jeu=im.f.genre&&o.im.f.genre?.30:.15;
        if(ecart(t0)>jeu||ecart(t1)>jeu)continue;
        // Deux emprises qui se chevauchent posent leurs murs dans le même
        // plan et le même sens : le second venu ne dessine que ce que le
        // premier ne montre pas, au-dessus de lui ou sous un volume porté.
        if(sens>0){
          if(o.im.indice<im.indice&&!o.vide){e.voisins.push({t0,t1,im:o.im});stats.memeSens++;}
          continue;
        }
        e.voisins.push({t0,t1,im:o.im});
        stats.mitoyennes++;
      }
    });
    e.libre=!e.voisins.length;
    e.couvert=e.voisins.reduce((s,v)=>s+v.t1-v.t0,0);
  }

  // ------------------------------------------------------------ style et toiture
  for(const im of immeubles){
    const {f,h,aire}=im,s=f.s,alea=suite(im.graine);
    im.alea=alea;
    const secteur=s<720?0:s<1100?1:s<1450?2:s<2172?3:s<2260?4:s<2900?5:s<5000?6:7;
    const plat=f.toit==='p',perimetre=im.aretes.reduce((t,e)=>t+e.L,0);
    im.mitoyen=im.aretes.reduce((t,e)=>t+e.couvert,0)/perimetre;
    let style;
    if(f.u==='I'&&aire>900&&h<9)style=STYLE.hangar;
    else if(secteur===0)style=plat&&h>24?STYLE.residence:f.d>120?STYLE.pierre:STYLE.rapport;
    else if(secteur===1)style=plat&&h>12?(alea()<.5?STYLE.residence:STYLE.filants):h<9?STYLE.villa:STYLE.rapport;
    else if(secteur===2)style=plat||h>15?STYLE.filants:h>=8?STYLE.trois:STYLE.village;
    else if(secteur===3)style=plat&&h>14?STYLE.filants:h>=7.5?STYLE.trois:aire>110?STYLE.villa:STYLE.village;
    else if(secteur===4)style=h<8?STYLE.cabanon:STYLE.village;
    else if(secteur===5)style=plat&&h>14?STYLE.filants:h<6&&aire<70?STYLE.cabanon:STYLE.village;
    else if(secteur===6)style=plat&&h>14?STYLE.residence:aire>120&&h<14?STYLE.villa:STYLE.village;
    else style=plat&&h>24?STYLE.residence:plat&&h>10?STYLE.filants:STYLE.villa;
    if(f.genre)style=STYLE[f.genre];
    im.style=style;im.secteur=secteur;
    stats.styles[style]=(stats.styles[style]||0)+1;
    const [etage,rdc,travee,balcons,terrasse]=GABARITS[style];
    // Les îlots anciens des quais, fusionnés par la BD TOPO, sont couverts
    // de tuiles (connaissance générale, comme src/marseille-bati.js:240).
    const ancienQuai=!f.genre&&secteur===0&&style===STYLE.rapport;
    im.toiture=terrasse||(plat&&!ancienQuai)?'C':'T';
    im.moderne=style===STYLE.filants||style===STYLE.residence;
    im.commerce=style!==STYLE.hangar&&(f.u==='C'||(secteur===0&&style!==STYLE.residence)||
      ((style===STYLE.filants||style===STYLE.village||style===STYLE.trois)&&alea()<.18));
    // Une rue trop en pente enterrerait une vitrine sur deux.
    if(im.denivele>1.8)im.commerce=false;
    if(f.genre)im.commerce=!f.monument&&f.rue.length>0&&(style===STYLE.rapport||style===STYLE.pierre);
    im.balcons=alea()<balcons;
    const palette=f.genre==='pierre'?RIVE:ENDUITS[style];
    im.enduit=palette[Math.floor(alea()*palette.length)];
    if(f.enduit)im.enduit=f.enduit;
    im.tuile=TUILES[Math.floor(alea()*TUILES.length)];
    im.volet=VOLETS[Math.floor(alea()*VOLETS.length)];
    im.store=STORES[Math.floor(alea()*STORES.length)];
    im.mecanique=!im.moderne&&style!==STYLE.rapport&&alea()<.3;     // tuiles de Marseille, 1900-1930
    im.etage0=etage*(.96+.08*alea());im.rdc0=rdc*(.95+.1*alea());im.travee=travee*(.94+.12*alea());
    im.baie=Math.floor(alea()*8);
    if(im.ouvrage){
      im.baie=f.baies?APPAREIL.clocher:f.raye?APPAREIL.rayures:f.resille?APPAREIL.resille:
        im.enduit[2]/im.enduit[0]>.9?APPAREIL.lisse:APPAREIL.fort;
      im.moderne=false;
    }
    if(f.ardoise){im.tuile=[.17,.18,.205];im.mecanique=true;}
  }

  // Hauteur du mur d'un immeuble à la verticale d'un point de son contour.
  for(const im of immeubles){
    const {P,h,sol}=im,sommet=sol+h;
    im.haut=()=>im.rive;
    im.pli=()=>null;
    if(im.ouvrage&&im.toiture==='C'){
      // Fruit : la crête d'un rempart rentre, sauf contre un voisin.
      let F=P;
      if(im.f.fruit&&!im.porte&&!im.mitoyen){
        const d=Math.min(FRUIT_MAX,FRUIT*(sommet-im.base));
        for(const k of [1,.6,.35])if(F===P)F=retrait(P,d*k)||P;
      }
      im.triF=F===P?im.tri:trianguler(F);
      if(!im.triF){F=P;im.triF=im.tri;}
      im.F=F;im.rive=im.crete=sommet;im.egout=h;
      if(im.f.coiffe||im.f.dome){
        // Flèche de pierre ou coupole : le mur s'arrête à sa naissance.
        const rayon=Math.sqrt(im.aire/Math.PI);
        im.montee=im.f.dome?1.05*rayon:im.f.coiffe;
        if(im.f.dome)im.rive=im.crete=sommet-im.montee;
        im.egout=im.rive-sol;
      }else{
        const fort=im.baie===APPAREIL.fort;
        im.Q=retrait(F,fort?PARAPET:ACROTERE)||retrait(F,ACROTERE);
        im.triQ=im.Q&&trianguler(im.Q);
        if(!im.triQ)im.Q=null;
        im.dessus=im.Q?sommet-(fort?CHEMIN:.5):sommet;
      }
      stats.toitures.C++;
      continue;
    }
    if(im.toiture==='C'){
      im.dessus=sommet;
      im.Q=retrait(P,ACROTERE);
      im.triQ=im.Q&&trianguler(im.Q);
      if(!im.triQ){im.Q=null;stats.sansRetrait++;}
      im.crete=im.Q?sommet+(im.moderne?.9+.25*im.alea():.4+.5*im.alea()):sommet;
      im.rive=im.crete;im.egout=h;
      stats.toitures.C++;
      continue;
    }
    // Croupes sur tout le pourtour pour un immeuble isolé ou un grand îlot,
    // deux pans à pignons mitoyens pour une maison de rang.
    const libre=cadre(P),rang=im.mitoyen>=.18&&im.aire<420;
    if(!rang){
      const d0=Math.min(7,.45*libre.petit);
      for(const k of [1,.7,.45,.28]){
        const d=d0*k;
        if(d<.8)break;
        const Q=retrait(P,d),triQ=Q&&trianguler(Q);
        if(!triQ)continue;
        const montee=Math.min(h*MONTEE_MAX,d*PENTE);
        Object.assign(im,{toiture:'A',Q,triQ,recul:d,montee,rive:sommet-montee,egout:h-montee});
        break;
      }
    }
    if(im.toiture==='A'){stats.toitures.A++;continue;}
    // Faîtage parallèle à la façade sur rue, sinon à la plus longue arête libre.
    let guide=null;
    for(const e of im.aretes)if(e.rue&&(!guide||e.L>guide.L))guide=e;
    if(!guide)for(const e of im.aretes)if(e.libre&&(!guide||e.L>guide.L))guide=e;
    const r=guide?cadre(P,guide.u):libre;
    const montee=Math.min(h*MONTEE_MAX,r.demi*PENTE),pente=montee/r.demi,rive=sommet-montee;
    const coupe=p=>p[0]*r.travers[0]+p[1]*r.travers[1]-r.milieu;
    Object.assign(im,{toiture:'B',cadre:r,montee,pente,rive,egout:h-montee,coupe});
    im.haut=p=>rive+pente*Math.max(0,r.demi-Math.abs(coupe(p)));
    im.pli=(a,b)=>{const ca=coupe(a),cb=coupe(b);return ca*cb<0?ca/(ca-cb):null;};
    stats.toitures.B++;
  }
  // Niveaux : le rez-de-chaussée puis des étages égaux, de 2,5 à 5 m,
  // jusqu'au couronnement. Une maison basse n'a que son rez-de-chaussée.
  for(const im of immeubles){
    const utile=im.egout-COURONNEMENT,rdc=Math.min(im.rdc0,utile),reste=utile-rdc;
    let n=Math.round(reste/im.etage0);
    if(n>0&&reste/n<2.5)n=Math.floor(reste/2.5);
    if(n>0&&reste/n>4.3&&reste/Math.ceil(reste/4.3)>=2.5)n=Math.ceil(reste/4.3);
    n=im.ouvrage?0:Math.min(n,15);
    im.niveaux=n;
    im.rdc=n?rdc:Math.max(1.4,Math.min(utile,6));
    im.etage=n?reste/n:im.etage0;
  }

  // ------------------------------------------------------------ pans de mur
  // Balayage d'une arête par colonnes, entre le pied (ou le voisin) et le haut.
  function decouper(im,e){
    const coupes=new Set([0,e.L]);
    const pli=im.pli(e.a,e.b);
    if(pli!==null)coupes.add(pli*e.L);
    const pt=t=>[e.a[0]+e.u[0]*t,e.a[1]+e.u[1]*t];
    for(const v of e.voisins){
      coupes.add(v.t0);coupes.add(v.t1);
      const k=v.im.pli(pt(v.t0),pt(v.t1));
      if(k!==null)coupes.add(v.t0+k*(v.t1-v.t0));
    }
    // Pas de colonne de moins de 3 cm : la coupe la plus proche l'absorbe.
    const ts=[];
    for(const t of [...coupes].sort((a,b)=>a-b)){
      if(!ts.length||t-ts[ts.length-1]>=.03)ts.push(t);
      else if(t===e.L&&ts.length>1)ts[ts.length-1]=t;
    }
    if(ts[ts.length-1]!==e.L)ts.push(e.L);
    // Colonnes : ce que le mur montre entre deux coupes, au-dessus du voisin
    // qu'il touche. Un pan réunit les colonnes contiguës devant le même
    // voisin, ou sans voisin. Chaque pan a son abscisse et sa longueur, donc
    // ses propres travées : aucune baie n'est tranchée à la limite d'un toit.
    // Un voisin porté ne cache que sa hauteur : sous lui, le mur forme un
    // second rang de pans.
    const rangs=[];
    for(let i=1;i<ts.length;i++){
      const ta=ts[i-1],tb=ts[i];
      if(tb-ta<.002)continue;
      const milieu=(ta+tb)/2,contre=e.voisins.filter(v=>v.t0<=milieu&&v.t1>=milieu);
      const bas=t=>contre.reduce((y,v)=>v.im.porte?y:Math.max(y,v.im.haut(pt(t))),im.base);
      let morceaux=[{la:bas(ta),lb:bas(tb),ua:im.haut(pt(ta)),ub:im.haut(pt(tb))}];
      for(const {im:o} of contre)if(o.porte)morceaux=morceaux.flatMap(m=>[
        {...m,la:Math.max(m.la,o.haut(pt(ta))),lb:Math.max(m.lb,o.haut(pt(tb)))},
        {...m,ua:Math.min(m.ua,o.base),ub:Math.min(m.ub,o.base)}]).filter((m,k)=>!k||m.ua-m.la>.02||m.ub-m.lb>.02);
      const cle=contre.map(v=>v.im.indice).sort((p,q)=>p-q).join();
      morceaux.forEach((m,k)=>{
        const pans=rangs[k]||=[];
        let pan=pans[pans.length-1];
        if(!pan||pan.cle!==cle||ta-pan.t1>.01)pans.push(pan={cle,contre,t0:ta,t1:tb,colonnes:[]});
        pan.t1=tb;
        pan.colonnes.push({ta,tb,...m});
      });
    }
    return rangs.flat();
  }
  for(const im of immeubles)for(const e of im.aretes)e.pans=decouper(im,e);

  // ------------------------------------------------------------ portes de plain-pied
  // Le rez-de-chaussée est à la médiane du sol devant l'immeuble : dans une rue
  // en pente, une porte tirée au hasard flottait ou s'enterrait de plusieurs
  // mètres. L'entrée glisse d'une travée à l'autre jusqu'à trouver son sol ;
  // un mur qui n'en a aucun garde ses seules fenêtres.
  const ecartAu=(im,e,t,demi)=>{
    let pire=0;
    for(const k of [-.9,0,.9]){
      const y=terrain(e.a[0]+e.u[0]*(t+k*demi)+.5*e.n[0],e.a[1]+e.u[1]*(t+k*demi)+.5*e.n[1]);
      if(y!==null)pire=Math.max(pire,Math.abs(y-im.sol));
    }
    return pire;
  };
  stats.entrees={portes:0,garages:0,sans:0,decalees:0,arriere:0,vitrinesRetirees:0};
  for(const im of immeubles){
    const rues=im.aretes.filter(e=>e.rue&&e.libre);
    // Pans dégagés des autres murs : même droite, abscisse propre.
    const autres=im.aretes.filter(e=>!e.rue||!e.libre).flatMap(e=>e.pans.filter(q=>!q.contre.length)
      .map(q=>({a:[e.a[0]+e.u[0]*q.t0,e.a[1]+e.u[1]*q.t0],u:e.u,n:e.n,L:q.t1-q.t0})));
    const milieu=(v,k)=>v.marge+(k+.5)*v.pas;
    const bonnePorte=(e,v)=>v.possible&&ecartAu(im,e,milieu(v,v.porte),Math.min(.65,.5*(v.pas-.5)))<=SEUIL;
    const bonGarage=(e,v)=>ecartAu(im,e,milieu(v,v.garage),Math.min(1.25,.5*(v.pas-.4)))<=SEUIL;
    if(im.commerce&&im.niveaux&&im.rdc>=2.9){
      const pieds=rues.flatMap(e=>{
        const v=travees(im,e.L),n=v.utile>=1.1?devantures(v.nombre):0,pas=v.utile/n;
        return Array.from({length:n},(_,k)=>ecartAu(im,e,v.marge+(k+.5)*pas,.5*pas-.28));
      });
      if(pieds.some(y=>y>SEUIL_PIRE)||pieds.filter(y=>y>SEUIL_VITRINE).length>pieds.length/3){
        im.commerce=false;stats.entrees.vitrinesRetirees+=pieds.length;
      }
    }
    const boutiques=im.commerce&&im.niveaux&&im.rdc>=2.9;
    let meilleur=null;
    for(let d=0;d<8&&!boutiques;d++){
      let note=0;
      for(const e of rues){
        const v=entrees(im,e.L,d);
        if(bonnePorte(e,v))note+=2;
        if(v.garage>=0&&bonGarage(e,v))note++;
      }
      if(!meilleur||note>meilleur.note)meilleur={d,note};
    }
    im.entree=meilleur?meilleur.d:0;
    if(im.entree)stats.entrees.decalees++;
    // Le garage vaut pour tout l'immeuble, la porte pour chaque mur sur rue.
    im.garages=true;
    for(const e of rues){
      const v=entrees(im,e.L,im.entree);
      e.sansPorte=!boutiques&&!bonnePorte(e,v);
      if(boutiques)continue;
      stats.entrees[e.sansPorte?'sans':'portes']++;
      if(!e.sansPorte&&v.garage>=0&&!bonGarage(e,v))im.garages=false;
    }
    for(const e of rues){
      const v=entrees(im,e.L,im.entree);
      if(!boutiques&&!e.sansPorte&&im.garages&&v.garage>=0)stats.entrees.garages++;
    }
    // Murs hors rue : une porte de service sur quatre, si toutes ont leur sol.
    im.arriere=autres.every(e=>{const v=entrees(im,e.L,im.entree);return !v.arriere||!v.possible||bonnePorte(e,v);});
    if(im.arriere)stats.entrees.arriere+=autres.filter(e=>{const v=entrees(im,e.L,im.entree);return v.arriere&&v.possible;}).length;
  }

  // ------------------------------------------------------------ vis-à-vis
  const quartier=new Map(),MAILLE=16;
  for(const im of immeubles){
    const xs=im.P.map(p=>p[0]),zs=im.P.map(p=>p[1]);
    for(let x=Math.floor(Math.min(...xs)/MAILLE);x<=Math.floor(Math.max(...xs)/MAILLE);x++)
      for(let z=Math.floor(Math.min(...zs)/MAILLE);z<=Math.floor(Math.max(...zs)/MAILLE);z++){
        const k=x*65536+z;let l=quartier.get(k);if(!l)quartier.set(k,l=[]);l.push(im);
      }
  }
  // Code du vis-à-vis d'un mur, vu du point d'abscisse t à la hauteur y : le
  // toit qui lui cache le plus de ciel à moins de 36 m, ou 0.
  stats.visavis=new Array(8).fill(0);
  function visavis(im,e,t,y){
    const x0=e.a[0]+e.u[0]*t,z0=e.a[1]+e.u[1]*t;
    let masque=.10,vu=null;
    for(let d=.8;d<=36;d+=d<9?1:2){
      const x=x0+e.n[0]*d,z=z0+e.n[1]*d;
      for(const o of quartier.get(Math.floor(x/MAILLE)*65536+Math.floor(z/MAILLE))||[]){
        const haut=o.sol+o.h;
        if((haut-y)/d<=masque||!dedans(o.P,x,z))continue;
        masque=(haut-y)/d;vu=[d,(haut-im.sol)/im.egout];
      }
    }
    let code=0;
    if(vu){
      const ecart=k=>Math.abs(Math.log(vu[0]/VISAVIS[k][0]))+1.5*Math.abs(Math.min(1.8,vu[1])-VISAVIS[k][1]);
      code=1;
      for(let k=2;k<8;k++)if(ecart(k)<ecart(code))code=k;
    }
    stats.visavis[code]++;
    return code<<3;
  }

  // ------------------------------------------------------------ faces
  const anneaux=[new Map(),new Map(),new Map()],plats=new Map();
  function face(anneau,im,points,partie,drapeaux,L,uv,cle){
    const [a,b,c]=points;
    const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if(points.length===4){
      // normale de Newell : un quadrilatère garde son plan moyen
      const d=points[3],w=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
      n=[n[0]+v[1]*w[2]-v[2]*w[1],n[1]+v[2]*w[0]-v[0]*w[2],n[2]+v[0]*w[1]-v[1]*w[0]];
    }
    const l=Math.hypot(...n);
    if(l<1e-5)return;
    if(im.lointain&&anneau===ANNEAU.volumes)anneau=ANNEAU.reperes;
    // Aiguille de moins de 12 mm sous sa plus grande arête (oreille presque
    // alignée) : le centimètre des positions la retournerait. Non émise.
    if(points.length===3&&l<.012*Math.max(Math.hypot(...u),Math.hypot(...v),Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])))return;
    n=n.map(x=>x/l);
    // Deux saillies horizontales d'immeubles différents peuvent tomber à la
    // même cote au centimètre (dessous d'une corniche, dessus d'une autre).
    // La seconde venue s'efface plutôt que de partager le plan de la première.
    if(anneau===ANNEAU.detail&&Math.abs(n[1])>.99){
      const xs=points.map(p=>p[0]),zs=points.map(p=>p[2]),y=Math.round(a[1]*50);
      const boite=[Math.min(...xs)-.03,Math.max(...xs)+.03,Math.min(...zs)-.03,Math.max(...zs)+.03,im.indice];
      for(const cote of [y-1,y,y+1])for(const o of plats.get(cote)||[])
        if(o[4]!==im.indice&&o[0]<boite[1]&&boite[0]<o[1]&&o[2]<boite[3]&&boite[2]<o[3])return;
      let liste=plats.get(y);
      if(!liste)plats.set(y,liste=[]);
      liste.push(boite);
    }
    const k=cle||(im.lointain?'n'+Math.floor(im.cx/CASE/3)+','+Math.floor(im.cz/CASE/3):Math.floor(im.cx/CASE)+','+Math.floor(im.cz/CASE));
    let lot=anneaux[anneau].get(k);
    if(!lot)anneaux[anneau].set(k,lot=[]);
    const posee={im:im.indice,points,n,partie,drapeaux,L:L||0,uv};
    lot.push(posee);
    stats.triangles[anneau]+=points.length-2;
    stats.parties[partie]+=points.length-2;
    return posee;
  }
  const saillie=(im,points,genre,L,uv,anneau=ANNEAU.detail)=>{
    const nom=nomSaillie(genre);
    stats.saillies[nom]=(stats.saillies[nom]||0)+points.length-2;
    return face(anneau,im,points,PARTIE.saillie,genre,L,uv);
  };
  // Boîte droite : quatre flancs et un dessus, sans fond (posée sur un toit).
  function boite(im,centre,u,demiU,demiV,y0,y1,genre,anneau){
    const v=[-u[1],u[0]],coin=(a,b,y)=>[centre[0]+u[0]*a*demiU+v[0]*b*demiV,y,centre[1]+u[1]*a*demiU+v[1]*b*demiV];
    const tour=[[-1,-1],[1,-1],[1,1],[-1,1]];
    for(let i=0;i<4;i++){
      const [a,b]=tour[i],[d,e]=tour[(i+1)%4],l=i%2?2*demiV:2*demiU;
      saillie(im,[coin(a,b,y0),coin(a,b,y1),coin(d,e,y1),coin(d,e,y0)],genre,0,[[0,0],[0,y1-y0],[l,y1-y0],[l,0]],anneau);
    }
    saillie(im,[0,3,2,1].map(i=>coin(...tour[i],y1)),genre,0,[[0,0],[0,2*demiV],[2*demiU,2*demiV],[2*demiU,0]],anneau);
  }

  for(const im of immeubles){
    const {P,f,sol,base}=im;
    im.cx=f.x/100;im.cz=f.z/100;
    stats.immeubles++;
    if(im.premier)stats.premierRang++;
    const s3=(p,y)=>[p[0],y,p[1]];
    // Point d'un mur : à l'aplomb de l'emprise, ou rentré du fruit du rempart.
    const surMur=(e,t,y)=>{
      const x=e.a[0]+e.u[0]*t,z=e.a[1]+e.u[1]*t,F=im.F;
      if(!F||F===P)return [x,y,z];
      const i=im.aretes.indexOf(e),a=F[i],b=F[(i+1)%F.length],k=(y-base)/(im.rive-base),v=t/e.L;
      return [x+(a[0]+(b[0]-a[0])*v-x)*k,y,z+(a[1]+(b[1]-a[1])*v-z)*k];
    };
    // -------- murs
    for(const e of im.aretes){
      e.vis=[];
      if(e.vide)continue;
      // Un pignon monte en pointe : ni génoise ni ombre d'égout à dessiner dessus.
      const egout=im.toiture!=='B'||(im.pli(e.a,e.b)===null&&Math.abs(im.haut(e.a)-im.haut(e.b))<.03);
      for(const {contre,t0,t1,colonnes} of e.pans){
        // Au moins un huitième de mètre, le pas de la longueur dans l'archive.
        const L=Math.max(.125,t1-t0),montre=k=>Math.min(k.ua-k.la,k.ub-k.lb);
        // Pignon dégagé : au-dessus du premier plancher qui passe le toit du
        // voisin, le mur reprend des baies. Il reste aveugle en dessous, et
        // entièrement s'il ne dépasse que d'un étage et demi.
        let coupe=null;
        if(contre.length&&im.niveaux&&Math.min(...colonnes.map(montre))>1.6*im.etage){
          const toit=Math.max(...colonnes.flatMap(k=>[k.la,k.lb])),cime=Math.min(...colonnes.flatMap(k=>[k.ua,k.ub]));
          const k=Math.max(0,Math.ceil((toit+.4-sol-im.rdc)/im.etage)),y=sol+im.rdc+k*im.etage;
          if(k<im.niveaux&&cime-y>.8*im.etage)coupe=y;
        }
        if(coupe!==null)stats.pignonsPerces++;
        for(const {ta,tb,la,lb,ua,ub} of colonnes){
          // Le voisin et l'immeuble peuvent se croiser dans la colonne.
          const da=ua-la,db=ub-lb;
          if(da<=.02&&db<=.02)continue;
          const enFace=visavis(im,e,(ta+tb)/2,(la+lb+ua+ub)/4);
          e.vis.push([ta,enFace>>3]);
          const nature=contre.length||im.ouvrage?DRAPEAU.aveugle:e.rue&&e.libre?(e.sansPorte?DRAPEAU.sansPorte:DRAPEAU.rue):0;
          const drapeaux=nature|(egout?DRAPEAU.egout:0)|enFace;
          const mur=(points,drapeaux)=>face(ANNEAU.volumes,im,points.map(([t,y])=>surMur(e,t,y)),
            PARTIE.mur,drapeaux,L,points.map(([t,y])=>[t-t0,y-sol]));
          if(da>.02&&db>.02){
            if(coupe!==null){
              mur([[ta,la],[ta,coupe],[tb,coupe],[tb,lb]],drapeaux&~DRAPEAU.egout);
              mur([[ta,coupe],[ta,ua],[tb,ub],[tb,coupe]],drapeaux&~DRAPEAU.nature);
            }else mur([[ta,la],[ta,ua],[tb,ub],[tb,lb]],drapeaux);
          }else{
            // le mur naît ou s'éteint dans la colonne : au croisement, sinon au bord
            const k=(da<0)!==(db<0)?da/(da-db):da>.02?1:0,tc=ta+(tb-ta)*k,yc=la+(lb-la)*k;
            mur(da>.02?[[ta,la],[ta,ua],[tc,yc]]:[[tc,yc],[tb,ub],[tb,lb]],drapeaux);
          }
        }
      }
    }
    // -------- toits
    // Dessous d'un volume porté : plat, ou culot d'une échauguette.
    if(im.porte&&f.culot){
      const g=P.reduce((s,p)=>[s[0]+p[0]/P.length,s[1]+p[1]/P.length],[0,0]);
      for(let i=0;i<P.length;i++)saillie(im,[s3(P[i],base),s3(P[(i+1)%P.length],base),s3(g,base-f.culot)],SAILLIE.coiffe,im.aretes[i].L,
        [[0,0],[im.aretes[i].L,0],[0,-f.culot]],ANNEAU.volumes);
    }else if(im.porte)for(const t of im.tri)saillie(im,[s3(P[t[0]],base),s3(P[t[1]],base),s3(P[t[2]],base)],SAILLIE.dalle,0,
      [P[t[0]],P[t[1]],P[t[2]]].map(q=>[q[0]-im.cx,q[1]-im.cz]),ANNEAU.volumes);
    if(im.ouvrage&&im.montee&&im.toiture==='C'){
      // Coupole en quatre assises, ou flèche d'un seul jet.
      const g=P.reduce((s,p)=>[s[0]+p[0]/P.length,s[1]+p[1]/P.length],[0,0]),n=im.f.dome?4:1;
      const assise=k=>{
        const w=k/n*Math.PI/2,r=im.f.dome?Math.cos(w):1-k/n,y=im.rive+im.montee*(im.f.dome?Math.sin(w):k/n);
        return P.map(p=>[g[0]+(p[0]-g[0])*r,y,g[1]+(p[1]-g[1])*r]);
      };
      for(let k=0;k<n;k++){
        const A=assise(k),H=assise(k+1);
        for(let i=0;i<P.length;i++){
          const j=(i+1)%P.length,L=im.aretes[i].L,q=[A[i],H[i],H[j],A[j]],uv=q.map((p,m)=>[m<2?0:L,p[1]-sol]);
          if(k===n-1)saillie(im,[A[i],H[i],A[j]],SAILLIE.coiffe,L,[uv[0],uv[1],uv[3]],ANNEAU.volumes);
          else saillie(im,q,SAILLIE.coiffe,L,uv,ANNEAU.volumes);
        }
      }
    }else if(im.toiture==='C'){
      const F=im.F||P,Q=im.Q||F,tri=im.Q?im.triQ:im.triF||im.tri;
      for(const t of tri)face(ANNEAU.volumes,im,[s3(Q[t[0]],im.dessus),s3(Q[t[2]],im.dessus),s3(Q[t[1]],im.dessus)],
        PARTIE.plat,0,0,[Q[t[0]],Q[t[2]],Q[t[1]]].map(q=>[q[0]-im.cx,q[1]-im.cz]));
      if(im.Q)for(let i=0;i<P.length;i++){
        const j=(i+1)%P.length,e=im.aretes[i];
        if(e.vide)continue;
        // couvertine puis face intérieure de l'acrotère, en retrait de 28 cm
        saillie(im,[s3(F[i],im.crete),s3(Q[i],im.crete),s3(Q[j],im.crete),s3(F[j],im.crete)],im.ouvrage?SAILLIE.coiffe:SAILLIE.acrotere,e.L,
          [[0,0],[0,ACROTERE],[e.L,ACROTERE],[e.L,0]],ANNEAU.volumes);
        saillie(im,[s3(Q[i],im.dessus),s3(Q[j],im.dessus),s3(Q[j],im.crete),s3(Q[i],im.crete)],im.ouvrage?SAILLIE.coiffe:SAILLIE.acrotere,e.L,
          [[0,0],[e.L,0],[e.L,im.crete-im.dessus],[0,im.crete-im.dessus]],ANNEAU.volumes);
      }
      // Édicules d'escalier et d'ascenseur des terrasses.
      if(im.Q&&im.aire>180&&!im.ouvrage){
        const long=im.aretes.reduce((a,e)=>e.L>a.L?e:a);
        for(let k=0,poses=0;k<8&&poses<(im.aire>700?2:1);k++){
          const t=tri[Math.floor(im.alea()*tri.length)],w=[im.alea(),im.alea(),im.alea()],somme=w[0]+w[1]+w[2];
          const centre=[0,1].map(j=>(Q[t[0]][j]*w[0]+Q[t[1]][j]*w[1]+Q[t[2]][j]*w[2])/somme);
          const du=1.5+im.alea(),dv=1.2+.8*im.alea(),v=[-long.u[1],long.u[0]];
          const coins=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>[centre[0]+(long.u[0]*a*du+v[0]*b*dv)*1.3,centre[1]+(long.u[1]*a*du+v[1]*b*dv)*1.3]);
          if(!coins.every(q=>dedans(Q,q[0],q[1])))continue;
          boite(im,centre,long.u,du,dv,im.dessus,im.dessus+2.3+.8*im.alea(),SAILLIE.edicule,ANNEAU.volumes);
          poses++;
        }
      }
    }else if(im.toiture==='A'){
      const {Q,recul,montee,rive}=im,yHaut=rive+montee,rampant=Math.hypot(recul,montee);
      for(let i=0;i<P.length;i++){
        const j=(i+1)%P.length,e=im.aretes[i];
        // l'abscisse des tuiles suit l'arête, leur rang monte de l'égout au terrasson
        const ti=(Q[i][0]-e.a[0])*e.u[0]+(Q[i][1]-e.a[1])*e.u[1],tj=(Q[j][0]-e.a[0])*e.u[0]+(Q[j][1]-e.a[1])*e.u[1];
        // « L » d'un pan de toit : longueur du rampant, pour le faîtage du fragment
        face(ANNEAU.volumes,im,[s3(P[i],rive),s3(Q[i],yHaut),s3(Q[j],yHaut),s3(P[j],rive)],PARTIE.tuiles,0,rampant,
          [[0,0],[ti,rampant],[tj,rampant],[e.L,0]]);
      }
      for(const t of im.triQ)face(ANNEAU.volumes,im,[s3(Q[t[0]],yHaut),s3(Q[t[2]],yHaut),s3(Q[t[1]],yHaut)],
        PARTIE.tuiles,0,0,[Q[t[0]],Q[t[2]],Q[t[1]]].map(q=>[q[0]-im.cx,q[1]-im.cz]));
    }else{
      const {cadre:r,coupe,pente}=im,biais=Math.hypot(1,pente);
      const interp=(a,b)=>{const k=coupe(a)/(coupe(a)-coupe(b));return [a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1])];};
      for(const t of im.tri)for(const cote of [-1,1]){
        const decoupe=[];
        for(let i=0;i<3;i++){
          const a=P[t[i]],b=P[t[(i+1)%3]],da=coupe(a)*cote,db=coupe(b)*cote;
          if(da>=0)decoupe.push(a);
          if(da*db<0)decoupe.push(interp(a,b));
        }
        const q=decoupe.map(p=>s3(p,im.haut(p)));
        const uv=decoupe.map(p=>[p[0]*r.faitage[0]+p[1]*r.faitage[1]-r.a0,(r.demi-Math.abs(coupe(p)))*biais]);
        for(let i=2;i<q.length;i++)face(ANNEAU.volumes,im,[q[0],q[i],q[i-1]],PARTIE.tuiles,0,r.demi*biais,[uv[0],uv[i],uv[i-1]]);
      }
    }
    if(!im.premier)continue;
    // ------------------------------------------------------ saillies du premier rang
    const tuiles=im.toiture!=='C';
    const dehors=tuiles?decaler(P,-.40):decaler(P,-.16);
    for(let i=0;i<P.length;i++){
      const j=(i+1)%P.length,e=im.aretes[i];
      if(!e.libre||e.L<.8)continue;
      const pt=(t,y,avance=0)=>[e.a[0]+e.u[0]*t+e.n[0]*avance,y,e.a[1]+e.u[1]*t+e.n[1]*avance];
      // débord de tuiles et génoise, ou corniche sous la couvertine
      const egout=im.toiture==='B'?im.haut(e.a):im.rive;
      const horizontal=im.toiture!=='B'||(Math.abs(im.haut(e.a)-im.haut(e.b))<.03&&im.pli(e.a,e.b)===null);
      if(dehors&&horizontal){
        // Onglet seulement entre deux arêtes libres : contre un mitoyen,
        // l'about reste d'équerre et ne mord pas sur le débord du voisin.
        const sortie=tuiles?.40:.16,avant=im.aretes[(i+P.length-1)%P.length],apres=im.aretes[j];
        const A=avant.libre?dehors[i]:[e.a[0]+e.n[0]*sortie,e.a[1]+e.n[1]*sortie];
        const Z=apres.libre?dehors[j]:[e.b[0]+e.n[0]*sortie,e.b[1]+e.n[1]*sortie];
        if(tuiles){
          const pente=im.toiture==='A'?im.montee/im.recul:im.pente,bord=egout-.40*pente;
          const a=s3(A,bord),b=s3(Z,bord);
          // Le débord prolonge les colonnes de tuiles du pan qu'il borde.
          const r=im.cadre,enPan=q=>[q[0]*r.faitage[0]+q[1]*r.faitage[1]-r.a0,(r.demi-Math.abs(im.coupe(q)))*Math.hypot(1,pente)];
          face(ANNEAU.detail,im,[s3(P[i],egout),s3(P[j],egout),b,a],PARTIE.tuiles,0,0,
            im.toiture==='B'?[P[i],P[j],Z,A].map(enPan):[[0,0],[e.L,0],[e.L,-.42],[0,-.42]]);
          saillie(im,[pt(0,egout-.34),a,b,pt(e.L,egout-.34)],SAILLIE.genoise,e.L,[[0,egout-.34-sol],[0,bord-sol],[e.L,bord-sol],[e.L,egout-.34-sol]]);
        }else if(im.Q){
          const a=s3(A,im.crete-.08),b=s3(Z,im.crete-.08),a0=s3(A,im.crete-.34),b0=s3(Z,im.crete-.34);
          saillie(im,[pt(0,im.crete-.08),pt(e.L,im.crete-.08),b,a],SAILLIE.corniche,e.L,[[0,0],[e.L,0],[e.L,.16],[0,.16]]);
          saillie(im,[a0,a,b,b0],SAILLIE.corniche,e.L,[[0,im.crete-.34-sol],[0,im.crete-.08-sol],[e.L,im.crete-.08-sol],[e.L,im.crete-.34-sol]]);
          saillie(im,[pt(0,im.crete-.34),a0,b0,pt(e.L,im.crete-.34)],SAILLIE.corniche,e.L,[[0,0],[0,.16],[e.L,.16],[e.L,0]]);
        }
      }
      if(!e.rue||e.L<3||im.style===STYLE.hangar)continue;
      // Bandeau du premier étage : sa seule face, 7 cm devant le mur. Le
      // dessous faisait moins d'un pixel au-delà de 17 m et se rendait en
      // pointillés sombres ; le fragment peint son ombre, filtrée. Il peint
      // aussi le soubassement : en relief, il passait devant les portes, les
      // garages et les vitrines.
      if(im.niveaux&&!im.moderne){
        const y0=sol+im.rdc-.11,y1=sol+im.rdc+.11;
        saillie(im,[pt(0,y0,.07),pt(0,y1,.07),pt(e.L,y1,.07),pt(e.L,y0,.07)],SAILLIE.bandeau,e.L,
          [[0,y0-sol],[0,y1-sol],[e.L,y1-sol],[e.L,y0-sol]]);
      }
      // Travées : même disposition que le fragment de façade (DECOR.md).
      const {mur,marge,utile,nombre,pas}=travees(im,e.L);
      // À l'angle de deux façades sur rue, une saillie s'arrête avant celle de l'autre.
      const angle0=im.aretes[(i+P.length-1)%P.length].rue,angle1=im.aretes[j].rue;
      const bornes=(marge,avance)=>[angle0?Math.max(marge,avance+.2):marge,e.L-(angle1?Math.max(marge,avance+.2):marge)];
      const balcon=(t0,t1,y,avance,plein)=>{
        // dalle, puis garde-corps sur trois côtés, un barreau à chaque angle
        if(!plein)[t0,t1]=[Math.ceil((t0+.03)/BARREAU)*BARREAU-.03,Math.floor((t1-.03)/BARREAU)*BARREAU+.03];
        const d=[pt(t0,y-.14),pt(t1,y-.14),pt(t1,y-.14,avance),pt(t0,y-.14,avance)];
        const h=d.map(p=>[p[0],y,p[2]]);
        saillie(im,[d[0],d[3],d[2],d[1]],SAILLIE.dalle,e.L,[[t0,0],[t0,avance],[t1,avance],[t1,0]]);
        saillie(im,[h[0],h[1],h[2],h[3]],SAILLIE.dalle,e.L,[[t0,0],[t1,0],[t1,avance],[t0,avance]]);
        saillie(im,[d[3],h[3],h[2],d[2]],SAILLIE.dalle,e.L,[[t0,y-.14-sol],[t0,y-sol],[t1,y-sol],[t1,y-.14-sol]]);
        saillie(im,[d[0],h[0],h[3],d[3]],SAILLIE.dalle,e.L,[[0,y-.14-sol],[0,y-sol],[avance,y-sol],[avance,y-.14-sol]]);
        saillie(im,[d[1],d[2],h[2],h[1]],SAILLIE.dalle,e.L,[[0,y-.14-sol],[avance,y-.14-sol],[avance,y-sol],[0,y-sol]]);
        const g=avance-.04,r=y+1,a=t0+.03,b=t1-.03;
        const k=[pt(a,y,0),pt(a,y,g),pt(b,y,g),pt(b,y,0)],m=k.map(p=>[p[0],r,p[2]]);
        const vis=e.vis.reduce((v,[t,code])=>t<=(a+b)/2?code:v,0);
        const panneau=(points,allege,devant)=>{
          const q=saillie(im,points,plein?SAILLIE.allege:GARDE_CORPS+(e.sansPorte?8:0)+vis,e.L,plein?allege:devant);
          if(q&&!plein)q.n=[e.n[0],0,e.n[1]];
        };
        panneau([k[1],m[1],m[2],k[2]],[[a,0],[a,1],[b,1],[b,0]],[[a,g],[a,g],[b,g],[b,g]]);
        panneau([k[0],m[0],m[1],k[1]],[[0,0],[0,1],[g,1],[g,0]],[[a,0],[a,0],[a,g],[a,g]]);
        panneau([k[2],m[2],m[3],k[3]],[[g,0],[g,1],[0,1],[0,0]],[[b,g],[b,g],[b,0],[b,0]]);
      };
      if(im.balcons&&im.niveaux){
        if(im.moderne){
          // balcons filants à tous les étages
          const [t0,t1]=bornes(marge*.5,1.15);
          if(t1-t0>1.5)for(let n=1;n<=im.niveaux;n++)balcon(t0,t1,sol+im.rdc+(n-1)*im.etage,1.15,true);
        }else{
          // étage noble, parfois le deuxième : filant un immeuble sur quatre
          const etages=im.niveaux>=4&&(im.graine&8)?[1,2]:[1],filant=(im.graine&3)===0&&im.style===STYLE.rapport;
          for(const n of etages){
            const y=sol+im.rdc+(n-1)*im.etage;
            if(filant&&n===1){balcon(...bornes(marge*.6,.64),y,.64,false);continue;}
            for(let k=0;k<nombre;k++){
              if(im.style!==STYLE.rapport&&nombre>2&&k!==Math.floor(nombre/2))continue;
              const centre=marge+(k+.5)*pas,demi=Math.min(pas-.5,1.7)/2;
              balcon(centre-demi,centre+demi,y,.52,false);
            }
          }
        }
      }
      // Stores bannes des commerces. Le fragment peint leur ombre sur la
      // vitrine : il tire la même pose, sur la même devanture.
      if(im.commerce&&im.niveaux&&im.rdc>=2.9){
        const larges=devantures(nombre),largeur=utile/larges,haut=sol+Math.min(im.rdc-.55,3.1);
        for(let k=0;k<larges;k++){
          if(!storePose(im,k,mur))continue;
          const a=1.35,[debut,fin]=bornes(marge,a);
          const t0=Math.max(debut,marge+k*largeur+.25),t1=Math.min(fin,marge+(k+1)*largeur-.25);
          if(t1-t0<1.2)continue;
          saillie(im,[pt(t0,haut,.06),pt(t1,haut,.06),pt(t1,haut-.48,a),pt(t0,haut-.48,a)],SAILLIE.store,e.L,
            [[t0,0],[t1,0],[t1,1.38],[t0,1.38]]);
          saillie(im,[pt(t0,haut-.72,a),pt(t0,haut-.48,a),pt(t1,haut-.48,a),pt(t1,haut-.72,a)],SAILLIE.store,e.L,
            [[t0,1.62],[t0,1.38],[t1,1.38],[t1,1.62]]);
        }
      }
    }
    // souches de cheminée des toits de tuiles
    if(tuiles&&im.style!==STYLE.hangar){
      const voulu=im.style===STYLE.rapport?2+Math.floor(im.alea()*3):im.style===STYLE.cabanon?Math.floor(im.alea()*2):1+Math.floor(im.alea()*2);
      const posees=[];
      for(let k=0,poses=0;k<voulu*3&&poses<voulu;k++){
        let centre,y,u;
        if(im.toiture==='A'){
          const i=Math.floor(im.alea()*im.Q.length),q=im.Q[i],g=im.Q.reduce((a,p)=>[a[0]+p[0]/im.Q.length,a[1]+p[1]/im.Q.length],[0,0]);
          const l=Math.hypot(g[0]-q[0],g[1]-q[1])||1,retraite=Math.min(.9,l*.4);
          centre=[q[0]+(g[0]-q[0])/l*retraite,q[1]+(g[1]-q[1])/l*retraite];y=im.rive+im.montee;u=im.aretes[i].u;
          if(!dedans(im.Q,centre[0],centre[1]))continue;
        }else{
          const r=im.cadre,a=r.a0+1+(r.a1-r.a0-2)*im.alea(),c0=(im.alea()-.5)*.6;
          centre=[r.faitage[0]*a+r.travers[0]*(r.milieu+c0),r.faitage[1]*a+r.travers[1]*(r.milieu+c0)];
          if(r.a1-r.a0<2.4||!dedans(P,centre[0],centre[1]))continue;
          y=im.haut(centre);u=r.faitage;
        }
        const large=im.style===STYLE.rapport?.8+.7*im.alea():.45+.3*im.alea();
        // Deux souches ne se touchent pas, et aucune ne déborde du toit :
        // leurs flancs partageraient un plan entre elles ou avec un mur.
        if(posees.some(q=>Math.hypot(q[0]-centre[0],q[1]-centre[1])<3.2))continue;
        const contour=im.toiture==='A'?im.Q:P,w=[-u[1],u[0]];
        if(![[-1,-1],[1,-1],[1,1],[-1,1]].every(([a,b])=>dedans(contour,centre[0]+u[0]*a*(large+.1)+w[0]*b*.38,centre[1]+u[1]*a*(large+.1)+w[1]*b*.38)))continue;
        posees.push(centre);
        boite(im,centre,u,large,.28,y-.45,y+1+.5*im.alea(),SAILLIE.souche,ANNEAU.detail);
        poses++;
      }
    }
  }

  // ------------------------------------------------------------ repères lointains
  // Objets FERRO que la coupe de 622 m ne laisse jamais voir : triangles en
  // coordonnées monde, une fiche par objet (teinte et matière d'origine).
  const fiches=[];
  for(const im of immeubles){
    const carreaux=im.secteur===0&&!im.moderne&&!im.ouvrage;
    const toit=im.toiture==='C'?(carreaux?[.41,.225,.15]:im.ouvrage?im.enduit.map(x=>.62*x):[.37,.36,.34]):im.tuile;
    const matiereToit=im.toiture==='C'?(carreaux?23.75:22.375):im.mecanique?23.75:24.25;
    const matiereMur=im.style===STYLE.pierre||im.ouvrage?im.baie===APPAREIL.lisse&&im.ouvrage?22.375:23.125:im.style===STYLE.residence||im.style===STYLE.hangar?22.375:22.25;
    const style=im.style|(im.niveaux<<4)|(im.baie<<8)|(im.commerce?1<<11:0)|(im.balcons?1<<12:0)|(im.toiture==='C'?1<<13:0)|
      (im.premier?1<<14:0)|(im.moderne?1<<15:0)|(im.secteur<<16)|((im.toiture==='A'?1:im.toiture==='B'?2:0)<<20)|
      (im.entree<<22)|(im.arriere?1<<25:0)|(im.garages?1<<26:0);
    fiches.push({u:[pigment(im.enduit,matiereMur),pigment(toit,matiereToit),pigment(im.volet,10.25),pigment(im.store,0)],
      f:[im.sol,im.egout,im.rdc,im.etage,im.travee,im.f.d],v:[style>>>0,im.graine]});
  }
  const R=options.R;
  for(const o of options.reperes||[]){
    const plage=R.ranges[o.shape];
    assert(plage&&plage.count%3===0,'Forme de repère absente '+o.shape);
    const im={indice:fiches.length,cx:0,cz:0};
    assert(im.indice<65536);
    const [rx,ry,rz]=o.r||[0,0,0],cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
    const X=[cz*cy,sz*cy,-sy],Y=[cz*sy*sx-sz*cx,sz*sy*sx+cz*cx,cy*sx],Z=[cz*sy*cx+sz*sx,sz*sy*cx-cz*sx,cy*cx];
    const monde=k=>{
      const p=R.vertices.subarray(k*6,k*6+3).map((t,j)=>t*o.s[j]);
      return [0,1,2].map(j=>o.p[j]+X[j]*p[0]+Y[j]*p[1]+Z[j]*p[2]);
    };
    for(let i=plage.offset/4;i<plage.offset/4+plage.count;i+=3){
      const t=[monde(R.indices[i]),monde(R.indices[i+1]),monde(R.indices[i+2])];
      face(ANNEAU.reperes,im,t,PARTIE.saillie,o.emissive?SAILLIE.emissif:SAILLIE.repere,0,
        t.map(p=>[0,Math.max(-500,Math.min(500,p[1]-o.p[1]))]),
        'r'+Math.floor((t[0][0]+t[1][0]+t[2][0])/1200)+','+Math.floor((t[0][2]+t[1][2]+t[2][2])/1200));
    }
    fiches.push({u:[pigment(o.color,o.mat||0),0,0,0],f:[o.p[1]-Math.abs(o.s[1])/2,Math.abs(o.s[1]),0,0,0,0],v:[STYLE.repere,hacher(fiches.length)]});
  }

  // ------------------------------------------------------------ archive
  // Sommets rangés par colonnes, 18 octets chacun : position en centimètres
  // autour du centre du lot (x, y, z en i16), immeuble (u16), coordonnées de
  // façade au 1/64 m (u, v en i16), longueur du mur au 1/8 m sur 10 bits et
  // drapeaux sur 6 bits (u16), normale 3 × 10 bits et partie sur 2 bits (u32).
  // Les colonnes se compriment mieux que des sommets entrelacés. Les trois
  // colonnes de position et les indices (16 bits, relatifs au premier sommet
  // du lot) sont écrits en écarts successifs modulo 65 536.
  const lots=[],tampons=[],listes=[];
  let nombre=0,total=0;
  const court=(x,quoi)=>{assert(Number.isInteger(x)&&x>=-32768&&x<=32767,quoi+' hors bornes '+x);return x&65535;};
  for(const [anneau,table] of anneaux.entries())for(const toutes of table.values()){
    // Un lot ne dépasse ni 65 536 sommets ni ±327 m autour de son centre.
    for(let debut=0;debut<toutes.length;){
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      let fin=debut,sommetsLot=0;
      while(fin<toutes.length&&sommetsLot+toutes[fin].points.length<=65536){
        const q=toutes[fin],m=min.slice(),M=max.slice();
        for(const p of q.points)for(let k=0;k<3;k++){m[k]=Math.min(m[k],p[k]);M[k]=Math.max(M[k],p[k]);}
        if(fin>debut&&M.some((x,k)=>x-m[k]>640))break;
        m.forEach((x,k)=>{min[k]=x;max[k]=M[k];});
        sommetsLot+=q.points.length;fin++;
      }
      const centre=min.map((x,k)=>Math.round((x+max[k])*50)/100),ref=new Map(),indices=[],octets=[];
      for(const q of toutes.slice(debut,fin)){
        const n511=q.n.map(x=>Math.round(x*511)&1023);
        const normale=(n511[0]|(n511[1]<<10)|(n511[2]<<20)|(q.partie<<30))>>>0;
        const mur=Math.min(1023,Math.round(q.L*8))|(q.drapeaux<<10);
        const ids=q.points.map((p,i)=>{
          const xyz=p.map((x,k)=>court(Math.round((x-centre[k])*100),'Position'));
          const uv=q.uv[i].map(x=>court(Math.round(x*64),'Coordonnée de façade'));
          const cle=xyz.join()+'/'+q.im+'/'+normale+'/'+uv.join()+'/'+mur;
          let k=ref.get(cle);
          if(k===undefined){
            ref.set(cle,k=ref.size);
            octets.push([...xyz,q.im,...uv,mur,normale]);
          }
          return k;
        });
        for(let i=2;i<ids.length;i++)indices.push(ids[0],ids[i-1],ids[i]);
      }
      assert(ref.size<=65536);
      const rayon=Math.hypot(...max.map((x,k)=>Math.max(x-centre[k],centre[k]-min[k])))+.01;
      lots.push([...centre,rayon,total,indices.length,nombre,ref.size,anneau]);
      tampons.push(...octets);listes.push(Buffer.from(new Uint16Array(indices).buffer));
      nombre+=ref.size;total+=indices.length;
      debut=fin;
    }
  }
  const arbres=options.arbres||[];
  const enTete=Buffer.alloc(32);
  [CLE,nombre,total,lots.length,fiches.length,arbres.length,0,0].forEach((v,j)=>enTete.writeUInt32LE(v,4*j));
  const bl=Buffer.alloc(lots.length*36);
  lots.forEach((l,i)=>{l.slice(0,4).forEach((v,j)=>bl.writeFloatLE(v,36*i+4*j));l.slice(4).forEach((v,j)=>bl.writeUInt32LE(v,36*i+16+4*j));});
  const bf=Buffer.alloc(fiches.length*48);
  fiches.forEach((q,i)=>{
    q.u.forEach((v,j)=>bf.writeUInt32LE(v,48*i+4*j));q.f.forEach((v,j)=>bf.writeFloatLE(v,48*i+16+4*j));
    q.v.forEach((v,j)=>bf.writeUInt32LE(v,48*i+40+4*j));
  });
  const ba=Buffer.alloc(arbres.length*32);
  arbres.forEach((a,i)=>a.forEach((v,j)=>{assert(Number.isFinite(v));ba.writeFloatLE(v,32*i+4*j);}));
  const ecarts=t=>{for(let i=t.length-1;i>0;i--)t[i]-=t[i-1];return Buffer.from(t.buffer,t.byteOffset,t.byteLength);};
  const colonnes=[0,1,2,3,4,5,6].map(k=>{
    const t=Uint16Array.from(tampons,t=>t[k]);
    return k<3?ecarts(t):Buffer.from(t.buffer);
  });
  colonnes.push(Buffer.from(Uint32Array.from(tampons,t=>t[7]).buffer));
  const tous=Buffer.concat(listes);
  ecarts(new Uint16Array(tous.buffer,tous.byteOffset,total));
  // Les lots et les fiches d'abord : le lecteur connaît les centres avant les sommets.
  const brut=Buffer.concat([enTete,bl,bf,ba,...colonnes,tous]);
  Object.assign(stats,{sommets:nombre,indices:total,lots:lots.length,fiches:fiches.length,arbres:arbres.length,brut:brut.length});
  return {brut,donnees:zlib.deflateRawSync(brut,{level:9}),stats};
}

// Lecture de contrôle, pour les tests et les mesures : sommets et indices
// absolus, comme les tampons que construit natif/macos/Bati.hpp.
function decoder(donnees){
  const b=zlib.inflateRawSync(donnees),u=k=>b.readUInt32LE(k),f=k=>b.readFloatLE(k);
  assert.equal(u(0),CLE,'Signature du bâti');
  const [ns,ni,nl,nf,na]=[1,2,3,4,5].map(k=>u(4*k));
  assert.equal(b.length,32+36*nl+48*nf+32*na+18*ns+2*ni,'Longueur du bâti');
  let p=32;
  const a={sommets:new Array(ns),indices:new Uint32Array(ni),lots:[],fiches:[],arbres:[],octets:b.length};
  for(let i=0;i<nl;i++,p+=36)a.lots.push({centre:[f(p),f(p+4),f(p+8)],rayon:f(p+12),premier:u(p+16),nombre:u(p+20),
    origine:u(p+24),sommets:u(p+28),anneau:u(p+32)});
  for(let i=0;i<nf;i++,p+=48)a.fiches.push({mur:u(p),toit:u(p+4),menuiserie:u(p+8),accent:u(p+12),sol:f(p+16),egout:f(p+20),
    rdc:f(p+24),etage:f(p+28),travee:f(p+32),recul:f(p+36),style:u(p+40),graine:u(p+44)});
  for(let i=0;i<na;i++,p+=32)a.arbres.push([0,1,2,3,4,5,6,7].map(j=>f(p+4*j)));
  // défaire les écarts des trois colonnes de position et des indices
  for(const [debut,n] of [[p,ns],[p+2*ns,ns],[p+4*ns,ns],[p+18*ns,ni]])
    for(let i=1;i<n;i++)b.writeUInt16LE((b.readUInt16LE(debut+2*i)+b.readUInt16LE(debut+2*i-2))&65535,debut+2*i);
  const s10=x=>((x&1023)<<22>>22)/511,indices=p+18*ns,i16=(k,i)=>b.readInt16LE(p+2*(k*ns+i));
  for(const l of a.lots){
    assert(l.origine+l.sommets<=ns&&l.premier+l.nombre<=ni&&l.nombre%3===0,'Plage de lot');
    for(let i=l.origine;i<l.origine+l.sommets;i++){
      const n=u(p+14*ns+4*i),mur=i16(6,i)&65535;
      a.sommets[i]={p:[0,1,2].map(k=>Math.fround(l.centre[k]+i16(k,i)/100)),n:[s10(n),s10(n>>>10),s10(n>>>20)],partie:n>>>30,
        uv:[i16(4,i)/64,i16(5,i)/64],im:i16(3,i)&65535,L:(mur&1023)/8,drapeaux:mur>>>10,lot:l};
    }
    for(let i=l.premier;i<l.premier+l.nombre;i++){
      const k=b.readUInt16LE(indices+2*i);
      assert(k<l.sommets,'Indice hors du lot');
      a.indices[i]=l.origine+k;
    }
  }
  return a;
}
module.exports={construire,decoder,nomSaillie,CLE,CASE,PARTIE,SAILLIE,GARDE_CORPS,DRAPEAU,VISAVIS,STYLE,APPAREIL,ANNEAU,MARGE,COURONNEMENT,ACROTERE,PREMIER_RANG};
if(require.main===module){
  // node bati.cjs <dossier Resources> : régénère seulement marseille.bati.
  require('./decor.cjs').ecrireBati();
}
