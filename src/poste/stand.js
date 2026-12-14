/* BITUME — stand procédural de 6 m. Façade +x, haut +y, droite +z.
 * Corps x[-5.4,0], z[-3,3] ; dalle y[0,.12] ; baie 4.50 × 2.92 m.
 * Porte relevée sous plafond ; niveau 0 proche, niveau 1 lointain.
 * Couleurs linéaires, courbes lissées, aucune ressource extérieure.
 */
(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const TAU = Math.PI * 2;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const lineaire = c => c.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  function bruit(i) {
    let n=Math.imul(i+73,374761393);
    n=Math.imul(n^(n>>>13),1274126177);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  function triangle(p,a,b,c,na,nb,nc) {
    const n=unit(cross(sub(b,a),sub(c,a)));
    na=na||n; nb=nb||na; nc=nc||na;
    if(dot(n,add(add(na,nb),nc))<0) { [b,c]=[c,b]; [nb,nc]=[nc,nb]; }
    p.tri.push([a.slice(),b.slice(),c.slice(),na.slice(),nb.slice(),nc.slice()]);
  }
  function quad(p,a,b,c,d,n) { triangle(p,a,b,c,n); triangle(p,a,c,d,n); }
  function boite(p,x0,y0,z0,x1,y1,z1) {
    quad(p,[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1],[1,0,0]);
    quad(p,[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0]);
    quad(p,[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[0,1,0]);
    quad(p,[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0]);
    quad(p,[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]);
    quad(p,[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[x1,y0,z0],[0,0,-1]);
  }
  // Petits chanfreins réels : le soleil accroche les arêtes sans gonfler les cotes.
  function chanfrein(p,x0,y0,z0,x1,y1,z1) {
    const c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],h=[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2];
    const r=Math.min(.016,...h.map(v=>v*.4));
    for(let axe=0;axe<3;axe++) for(const s of [-1,1]) {
      const autres=[0,1,2].filter(i=>i!==axe),n=[0,0,0];n[axe]=s;
      const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
        const q=[0,0,0];q[axe]=s*h[axe];q[autres[0]]=u*(h[autres[0]]-r);q[autres[1]]=v*(h[autres[1]]-r);return add(c,q);
      });
      quad(p,...points,n);
    }
    for(const [a,b] of [[0,1],[0,2],[1,2]]) for(const sa of [-1,1]) for(const sb of [-1,1]) {
      const k=3-a-b,n=[0,0,0];n[a]=sa;n[b]=sb;
      const point=(t,face)=>{
        const q=[0,0,0];q[a]=sa*(h[a]-(face?r:0));q[b]=sb*(h[b]-(face?0:r));q[k]=t*(h[k]-r);return add(c,q);
      };
      quad(p,point(-1,0),point(1,0),point(1,1),point(-1,1),unit(n));
    }
    for(const x of [-1,1]) for(const y of [-1,1]) for(const z of [-1,1]) {
      const s=[x,y,z],points=[0,1,2].map(axe=>add(c,h.map((v,i)=>s[i]*(v-(i===axe?0:r)))));
      triangle(p,...points,unit(s));
    }
  }
  function repere(a,b) {
    const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[1])<.95?[0,1,0]:[0,0,1]));
    return [d,u,cross(d,u)];
  }
  function poutre(p,a,b,largeur,epaisseur) {
    const [d,u,v]=repere(a,b);
    const anneau=c=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(c,add(mul(u,i*largeur/2),mul(v,j*epaisseur/2))));
    const aa=anneau(a),bb=anneau(b);
    for(let i=0;i<4;i++) {
      const j=(i+1)%4,n=unit(sub(mul(add(aa[i],aa[j]),.5),a));
      quad(p,aa[i],aa[j],bb[j],bb[i],n);
    }
    quad(p,...aa,mul(d,-1)); quad(p,...bb,d);
  }
  function cylindre(p,a,b,rayon,segments) {
    const [d,u,v]=repere(a,b),normal=t=>add(mul(u,Math.cos(t)),mul(v,Math.sin(t)));
    for(let i=0;i<segments;i++) {
      const na=normal(TAU*i/segments),nb=normal(TAU*(i+1)/segments);
      const aa=add(a,mul(na,rayon)),ab=add(a,mul(nb,rayon)),ba=add(b,mul(na,rayon)),bb=add(b,mul(nb,rayon));
      triangle(p,aa,ab,bb,na,nb,nb); triangle(p,aa,bb,ba,na,nb,na);
      triangle(p,a,ab,aa,mul(d,-1)); triangle(p,b,ba,bb,d);
    }
  }
  function tole(p,detail) {
    const n=detail?120:1;
    const sommet=(x,i,dessous)=>[x,3.34-(x-.04)*.125+(detail?.012*Math.cos(i*Math.PI/3):0)-(dessous?.035:0),-2.94+5.88*i/n];
    const normale=i=>unit([.125,1,detail?.012*TAU*20/5.88*Math.sin(i*Math.PI/3):0]);
    for(let i=0;i<n;i++) {
      const a=sommet(.04,i,false),b=sommet(1.42,i,false),c=sommet(1.42,i+1,false),d=sommet(.04,i+1,false);
      const na=normale(i),nb=normale(i+1);
      triangle(p,a,b,c,na,na,nb);triangle(p,a,c,d,na,nb,nb);
      const aa=sommet(.04,i,true),bb=sommet(1.42,i,true),cc=sommet(1.42,i+1,true),dd=sommet(.04,i+1,true);
      triangle(p,aa,bb,cc,mul(na,-1),mul(na,-1),mul(nb,-1));triangle(p,aa,cc,dd,mul(na,-1),mul(nb,-1),mul(nb,-1));
      quad(p,a,d,dd,aa,[-1,0,0]); quad(p,b,bb,cc,c,[1,0,0]);
    }
    quad(p,sommet(.04,0,false),sommet(.04,0,true),sommet(1.42,0,true),sommet(1.42,0,false),[0,0,-1]);
    quad(p,sommet(.04,n,false),sommet(1.42,n,false),sommet(1.42,n,true),sommet(.04,n,true),[0,0,1]);
  }
  function gouttiere(p,detail) {
    const n=detail?12:3,x=1.43,y=3.168;
    const pos=(r,a,z)=>[x+r*Math.cos(a),y-r*Math.sin(a),z];
    const norm=(a,s)=>[s*Math.cos(a),-s*Math.sin(a),0];
    for(let i=0;i<n;i++) {
      const a=Math.PI*i/n,b=Math.PI*(i+1)/n;
      for(const [r,s] of [[.073,1],[.058,-1]]) {
        const aa=pos(r,a,-2.94),ab=pos(r,b,-2.94),ba=pos(r,a,2.94),bb=pos(r,b,2.94);
        triangle(p,aa,ab,bb,norm(a,s),norm(b,s),norm(b,s));
        triangle(p,aa,bb,ba,norm(a,s),norm(b,s),norm(a,s));
      }
      for(const z of [-2.94,2.94]) quad(p,pos(.073,a,z),pos(.073,b,z),pos(.058,b,z),pos(.058,a,z),[0,0,Math.sign(z)]);
    }
    for(const a of [0,Math.PI]) quad(p,pos(.073,a,-2.94),pos(.058,a,-2.94),pos(.058,a,2.94),pos(.073,a,2.94),[0,1,0]);
  }
  function pneu(p,centre,detail) {
    const profil=detail?[[.212,-.105],[.253,-.125],[.31,-.125],[.346,-.094],[.36,-.054],[.36,.054],[.346,.094],[.31,.125],[.253,.125],[.212,.105]]:
      [[.212,-.125],[.31,-.125],[.36,-.055],[.36,.055],[.31,.125],[.212,.125]];
    const n=detail?28:8;
    const normales=profil.map((_,j)=>{
      const a=profil[(j+profil.length-1)%profil.length],b=profil[j],c=profil[(j+1)%profil.length];
      return unit(add(unit([b[1]-a[1],-(b[0]-a[0]),0]),unit([c[1]-b[1],-(c[0]-b[0]),0])));
    });
    const point=(i,j)=>[centre[0]+profil[j][0]*Math.cos(TAU*i/n),centre[1]+profil[j][1],centre[2]+profil[j][0]*Math.sin(TAU*i/n)];
    const normal=(i,j)=>[normales[j][0]*Math.cos(TAU*i/n),normales[j][1],normales[j][0]*Math.sin(TAU*i/n)];
    for(let i=0;i<n;i++) for(let j=0;j<profil.length;j++) {
      const k=(j+1)%profil.length;
      triangle(p,point(i,j),point(i+1,j),point(i+1,k),normal(i,j),normal(i+1,j),normal(i+1,k));
      triangle(p,point(i,j),point(i+1,k),point(i,k),normal(i,j),normal(i+1,k),normal(i,k));
    }
  }
  B.poste['stand']={
    creer(options) {
      const detail=!(options&&Number.isFinite(options.niveau)&&options.niveau>=1),pieces=[];
      function piece(nom,mat,couleur) {
        const p={nom:'poste-stand-'+nom,tri:[],mat,couleur:lineaire(couleur),groupe:'stand'};
        pieces.push(p);return p;
      }
      const murs=piece('maconnerie',23,[.79,.775,.71]);
      const bloc=detail?chanfrein:boite;
      bloc(murs,-5.4,.12,-3,0,3.84,-2.76);bloc(murs,-5.4,.12,2.76,0,3.84,3);
      bloc(murs,-5.4,.12,-2.76,-5.18,3.84,2.76);
      bloc(murs,-.28,.12,-2.76,0,3.84,-2.25);bloc(murs,-.28,.12,2.25,0,3.84,2.76);
      bloc(murs,-.28,3.04,-2.25,0,3.84,2.25);
      const dalle=piece('dalle',23,[.37,.37,.345]);boite(dalle,-5.4,0,-3,.43,.12,3);
      const rampe=piece('rampe',23,[.395,.395,.365]);
      quad(rampe,[.43,.12,-2.25],[1.03,0,-2.25],[1.03,0,2.25],[.43,.12,2.25],unit([.2,1,0]));
      quad(rampe,[.43,0,-2.25],[.43,0,2.25],[1.03,0,2.25],[1.03,0,-2.25],[0,-1,0]);
      quad(rampe,[.43,0,-2.25],[.43,.12,-2.25],[.43,.12,2.25],[.43,0,2.25],[-1,0,0]);
      triangle(rampe,[.43,0,-2.25],[1.03,0,-2.25],[.43,.12,-2.25],[0,0,-1]);
      triangle(rampe,[.43,0,2.25],[.43,.12,2.25],[1.03,0,2.25],[0,0,1]);
      const toit=piece('toiture',7,[.235,.255,.255]);bloc(toit,-5.4,3.84,-3,0,3.96,3);
      const couvertines=piece('couvertines',1.125,[.37,.40,.39]);
      bloc(couvertines,-5.4,3.947,-3,0,4.012,-2.94);
      bloc(couvertines,-5.4,3.947,2.94,0,4.012,3);
      bloc(couvertines,-5.4,3.947,-2.94,-5.34,4.012,2.94);
      if(detail) for(const z of [-1.8,-.6,.6,1.8])
        poutre(couvertines,[-5.32,3.974,z],[-.07,3.974,z],.019,.026);
      const interieur=piece('enduit-interieur',18.125,[.60,.59,.535]);
      quad(interieur,[-5.178,.12,-2.76],[-5.178,3.84,-2.76],[-5.178,3.84,2.76],[-5.178,.12,2.76],[1,0,0]);
      for(const s of [-1,1]) {const z=s*2.758;quad(interieur,[-5.18,.12,z],[-.28,.12,z],[-.28,3.84,z],[-5.18,3.84,z],[0,0,-s]);}
      quad(interieur,[-5.18,3.838,-2.76],[-.28,3.838,-2.76],[-.28,3.838,2.76],[-5.18,3.838,2.76],[0,-1,0]);
      const bandeau=piece('bandeau',17,[.30,.32,.30]);boite(bandeau,-.024,3.43,-3,.075,3.83,3);
      const metal=piece('habillage-metal',1.125,[.46,.48,.46]);
      boite(metal,-.035,3.83,-3,.09,3.875,3);boite(metal,-.035,3.402,-3,.09,3.437,3);
      const auvent=piece('auvent',17,[.44,.465,.445]);tole(auvent,detail);
      const supports=piece('supports-auvent',17,[.20,.225,.21]);
      for(const z of [-2.67,2.67]) poutre(supports,[.025,2.68,z],[1.23,3.13,z],.05,.065);
      const goutte=piece('gouttiere',1.125,[.43,.455,.44]);gouttiere(goutte,detail);
      const descente=piece('descente',1.125,[.385,.405,.385]);
      if(detail) {
        cylindre(descente,[1.41,3.10,2.82],[.12,2.85,2.82],.047,12);
        cylindre(descente,[.12,2.85,2.82],[.12,.28,2.82],.047,12);
        cylindre(descente,[.12,.28,2.82],[.29,.17,2.82],.047,12);
      } else {
        poutre(descente,[1.41,3.10,2.82],[.12,2.85,2.82],.085,.085);
        poutre(descente,[.12,2.85,2.82],[.12,.14,2.82],.085,.085);
      }
      // Recul derrière les 28 cm du linteau : aucun panneau ne le traverse.
      const porte=piece('porte-relevee',17,[.65,.67,.64]),panneaux=detail?6:1;
      for(let i=0;i<panneaux;i++) {const x=-3.17+i*2.69/panneaux;boite(porte,x,3.045,-2.20,x+2.69/panneaux-(detail?.009:0),3.105,2.20);}
      const rails=piece('rails-porte',1.125,[.33,.36,.35]);
      for(const z of [-2.235,2.235]) boite(rails,-3.34,3.115,z-.025,-.45,3.175,z+.025);
      const joints=piece('joints-porte',7.25,[.09,.105,.10]);
      if(detail) for(const z of [-2.25,2.25]) boite(joints,-.18,.12,z-.015,-.09,3.02,z+.015);
      for(let i=1;i<=4;i++) {const x=-3.17+i*2.69/5;quad(joints,[x-.005,3.043,-2.19],[x+.005,3.043,-2.19],[x+.005,3.043,2.19],[x-.005,3.043,2.19],[0,-1,0]);}
      const plateau=piece('etabli-plateau',18.125,[.62,.49,.32]);bloc(plateau,-4.76,.94,-2.28,-4.01,1.015,.48);
      const chassis=piece('etabli-chassis',17,[.30,.39,.37]);
      if(detail) {
        for(const x of [-4.70,-4.10]) for(const z of [-2.18,.38]) boite(chassis,x,.12,z,x+.055,.94,z+.055);
        boite(chassis,-4.72,.35,-2.21,-4.08,.385,.43);boite(chassis,-4.7,.83,-2.21,-4.1,.94,.43);
      } else {
        boite(chassis,-4.68,.12,-2.15,-4.1,.94,-2.08);boite(chassis,-4.68,.12,.29,-4.1,.94,.36);boite(chassis,-4.68,.35,-2.08,-4.1,.39,.29);
      }
      const pneus=piece('pneus',7.25,[.115,.123,.119]);
      for(let i=0;i<3;i++) pneu(pneus,[-1.42+(i===1?.018:0),.245+.25*i,1.26+(i===2?.016:0)],detail);
      const soubassement=piece('soubassement',23,[.51,.515,.455]);
      const hauteurPied=t=>detail?.355+.035*Math.sin(t*5.7)+.018*Math.sin(t*13.9):.39;
      for(const [a,b] of [[-3,-2.25],[2.25,3]]) {
        const n=detail?6:1;
        for(let i=0;i<n;i++) {
          const u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n;
          quad(soubassement,[.001,.12,u],[.001,.12,v],[.001,hauteurPied(v),v],[.001,hauteurPied(u),u],[1,0,0]);
        }
      }
      for(const z of [-3.001,3.001]) {
        const n=detail?32:1;
        for(let i=0;i<n;i++) {
          const a=-5.4+5.4*i/n,b=-5.4+5.4*(i+1)/n;
          quad(soubassement,[a,.12,z],[b,.12,z],[b,hauteurPied(b),z],[a,hauteurPied(a),z],[0,0,Math.sign(z)]);
        }
      }
      if(detail) {
        const fixations=piece('fixations',1.125,[.49,.50,.475]);
        for(const z of [-2.67,2.67]) {
          boite(supports,-.015,2.60,z-.085,.045,2.91,z+.085);
          for(const y of [2.65,2.86]) cylindre(fixations,[.046,y,z],[.059,y,z],.016,6);
          cylindre(fixations,[1.07,3.17,z],[1.07,3.20,z],.014,6);
        }
        for(const y of [.60,1.65,2.65]) {boite(supports,.012,y-.02,2.74,.19,y+.02,2.90);cylindre(fixations,[.195,y,2.82],[.205,y,2.82],.012,6);}
        for(const z of [-2.235,2.235]) {
          boite(rails,-.465,.16,z-.026,-.425,2.82,z+.026);
          for(let i=0;i<7;i++) {
            const a=i*Math.PI/14,b=(i+1)*Math.PI/14;
            poutre(rails,[-.74+.30*Math.cos(a),2.82+.30*Math.sin(a),z],[-.74+.30*Math.cos(b),2.82+.30*Math.sin(b),z],.04,.04);
          }
          for(let i=0;i<6;i++) cylindre(fixations,[-.67-.43*i,3.08,z-.045],[-.67-.43*i,3.08,z+.045],.025,8);
        }
        const tiroirs=piece('etabli-tiroirs',17,[.36,.42,.39]);
        const ferrures=piece('etabli-ferrures',1.125,[.60,.61,.58]);
        for(let i=0;i<3;i++) {const z=-2.15+i*.83;boite(tiroirs,-4.085,.74,z,-3.985,.91,z+.77);boite(ferrures,-3.98,.812,z+.23,-3.95,.832,z+.54);}
        const etau=piece('etau',17,[.20,.265,.255]);
        boite(etau,-4.30,1.015,-1.91,-4.04,1.075,-1.64);boite(etau,-4.25,1.075,-1.88,-4.08,1.18,-1.67);
        boite(etau,-4.28,1.18,-1.88,-4.02,1.24,-1.82);boite(etau,-4.28,1.18,-1.71,-4.02,1.24,-1.65);
        cylindre(ferrures,[-4.15,1.12,-1.98],[-4.15,1.12,-1.80],.024,10);cylindre(ferrures,[-4.15,1.02,-1.99],[-4.15,1.22,-1.99],.012,8);
        const usure=piece('gomme-usee',7.25,[.14,.146,.14]);
        for(let k=0;k<3;k++) for(let i=0;i<24;i++) {
          const a=TAU*(i+.1)/24,b=a+.035,cx=-1.42+(k===1?.018:0),cz=1.26+(k===2?.016:0),cy=.245+.25*k;
          const point=(t,y)=>[cx+.3604*Math.cos(t),cy+y,cz+.3604*Math.sin(t)];
          quad(usure,point(a,-.045),point(b,-.045),point(b,.045),point(a,.045),[Math.cos((a+b)/2),0,Math.sin((a+b)/2)]);
        }
        // Emplacements disjoints : aucun décalque superposé ni mosaïque de taches.
        for(let teinte=0;teinte<3;teinte++) {
          const salissures=piece('patine-'+teinte,18.125,[[.72,.71,.65],[.747,.733,.67],[.765,.75,.686]][teinte]);
          for(let i=teinte;i<18;i+=3) {
            const x=-.23-i*.28+.045*bruit(i+140),l=.014+.025*bruit(i+30),h=.13+.33*bruit(i+90);
            for(const z of [-3.0015,3.0015]) {
              quad(salissures,[x-l,3.83,z],[x+l,3.83,z],[x+l*.25,3.83-h,z],[x-l*.18,3.86-h,z],[0,0,Math.sign(z)]);
              const pied=hauteurPied(x)+.008,montee=.08+.15*bruit(i+305);
              quad(salissures,[x-l*1.6,pied,z],[x+l*1.3,pied,z],[x+l*.2,pied+montee,z],[x-l*.3,pied+montee*.83,z],[0,0,Math.sign(z)]);
            }
          }
          for(const s of [-1,1]) {
            const z=s*(2.37+.20*teinte),l=.019+.009*bruit(teinte+99),h=.23+.38*bruit(teinte+80);
            quad(salissures,[.0015,3.34,z-l],[.0015,3.34,z+l],[.0015,3.34-h,z+l*.25],[.0015,3.36-h,z-l*.2],[1,0,0]);
          }
        }
        const jointsSol=piece('joints-sol',7,[.205,.213,.195]);
        for(const z of [-1.5,0,1.5]) quad(jointsSol,[-5.16,.121,z-.004],[.425,.121,z-.004],[.425,.121,z+.004],[-5.16,.121,z+.004],[0,1,0]);
        for(const x of [-3.55,-1.72]) quad(jointsSol,[x-.004,.121,-2.75],[x+.004,.121,-2.75],[x+.004,.121,2.75],[x-.004,.121,2.75],[0,1,0]);
      }
      // Le mobilier reste au fond, assez avancé pour être lisible depuis la baie.
      for(const p of pieces) if(p.nom.startsWith('poste-stand-etabli-')||p.nom==='poste-stand-etau')
        for(const t of p.tri) for(let i=0;i<3;i++) t[i][0]+=.50;
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
