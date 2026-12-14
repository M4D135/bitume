(function(B){'use strict';B.poste=B.poste||{};
  // Nappes volumiques : origine dans la canopée, direction de propagation
  // (opposée au vecteur vers le soleil), longueur et largeur en mètres.
  const N=14, TAU=2*Math.PI;
  const borne=(v,a,b)=>Math.max(a,Math.min(b,v));
  function doux(a,b,v){const t=borne((v-a)/(b-a),0,1);return t*t*(3-2*t);}
  function nombre(v,d){return Number.isFinite(v)?v:d;}
  function composante(v,i,d){
    if(v==null)return d;
    return nombre(v[i],nombre(i===0?v.x:i===1?v.y:v.z,d));
  }
  function graineEntiere(g){
    if(Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;
    let h=2166136261;
    for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function bruit(g,i,k){
    let h=(g^Math.imul(i+1,0x9e3779b1)^Math.imul(k+1,0x85ebca6b))>>>0;
    h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
    return ((h^(h>>>16))>>>0)/4294967296;
  }
  // Une fenêtre périodique centrée devant le regard, ancrée dans le monde.
  // Le recyclage hors champ est masqué par un fondu jusqu'à zéro.
  function replier(v,c,p){const d=v-c;return d-p*Math.floor(d/p+.5);}
  function creer(){
    const sortie=new Array(N);
    for(let i=0;i<N;i++)sortie[i]={position:[0,0,0],direction:[0,-1,0],longueur:0,largeur:0,opacite:0};
    return sortie;
  }
  const tampon=creer();
  // Tampon fourni (creer) ou tampon de secours partagé, jamais alloué par image.
  // Consommer immédiatement le résultat ; un tampon par vue si plusieurs vues.
  function calculer(o){
    const sortie=o&&o.sortie||tampon;
    const s=o&&(o.soleil?.direction||o.soleil),c=o&&(o.camera?.position||o.camera);
    let sx=composante(s,0,.65),sy=composante(s,1,.33),sz=composante(s,2,.69);
    const echelle=Math.max(Math.abs(sx),Math.abs(sy),Math.abs(sz));
    if(echelle>0){sx/=echelle;sy/=echelle;sz/=echelle;}else{sx=.65;sy=.33;sz=.69;}
    const n=Math.hypot(sx,sy,sz);sx/=n;sy/=n;sz/=n;
    const cx=borne(composante(c,0,0),-1e9,1e9),cz=borne(composante(c,2,0),-1e9,1e9);
    const cy=borne(composante(c,1,1.4),-100,100);
    const g=graineEntiere(o&&o.graine), t=nombre(o&&o.temps,0);
    const jour=doux(.015,.13,sy)*(1-.68*doux(.55,.95,sy));
    // Les ouvertures sont distribuées en quatre bouquets, chacun de largeur,
    // profondeur et intensité différentes. Petites ouvertures plus fines et nettes.
    for(let i=0;i<N;i++){
      const groupe=i<4?0:i<8?1:i<11?2:3, j=i-(groupe<2?groupe*4:8+(groupe-2)*3);
      const r=sortie[i], p=r.position,d=r.direction;
      const phase=TAU*bruit(g,i,0), e=bruit(g,i,1);
      const ancreX=15+groupe*11+5*bruit(g,groupe,12);
      const ancreZ=(groupe===0?-1:1)*(8+groupe*5+5*bruit(g,groupe,13));
      const brutX=ancreX+(j-1.5)*2.4+3.1*(bruit(g,i,2)-.5);
      const brutZ=ancreZ+(j-1.5)*1.8+2.4*(bruit(g,i,3)-.5);
      const ax=cx+25, az=cz;
      const dx=replier(brutX,ax,80), dz=replier(brutZ,az,76);
      const h=8.7+6.6*bruit(g,i,4);
      p[0]=ax+dx+.10*Math.sin(t*.23+phase);
      p[1]=h+.08*Math.sin(t*.19+phase);
      p[2]=az+dz+.12*Math.sin(t*.17+phase*1.7);
      d[0]=-sx;d[1]=-sy;d[2]=-sz;
      r.longueur=Math.min(43+7*e,(p[1]-.30)/Math.max(.05,sy));
      r.largeur=.94+2.60*e*e+.20*bruit(g,i,5);
      const bord=(1-doux(30,40,Math.abs(dx)))*(1-doux(30,38,Math.abs(dz)));
      const relief=.78+.12*Math.sin(t*.37+phase)+.08*Math.sin(t*.71+phase*2.1);
      const proche=doux(1,8,Math.hypot(p[0]-cx,p[1]-cy,p[2]-cz));
      r.opacite=borne((.040+.18*bruit(g,i,6))*(.70+.30*e)*(groupe===0?.73:1)*jour*bord*relief*proche,0,.24);
    }
    return sortie;
  }
  B.poste['rayons-soleil-c']={creer,calculer};
})(globalThis.BITUME=globalThis.BITUME||{});
