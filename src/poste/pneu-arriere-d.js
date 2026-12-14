(function(B){'use strict';B.poste=B.poste||{};
  // Pneu arrière slick, axe de rotation z, centre à 0,34 m du sol.
  // Profil fermé du sommet de la bande de roulement à la doublure interne.
  const NOM='pneu-arriere-d', TAU=2*Math.PI;
  const PROFIL=[
    [.340,0],[.3398,.048],[.3392,.104],[.338,.152],[.335,.179],
    [.327,.198],[.314,.211],[.297,.218],[.273,.220],[.247,.215],
    [.224,.205],[.207,.195],[.200,.188],[.194,.193],[.180,.182],
    [.179,.151],[.213,.137],[.273,.115],[.300,.060],[.304,0]
  ];
  const LOD=[0,2,4,6,8,10,12,14,16,19];
  const PALETTE={
    roulement:[7.25,[.056,.060,.068]],
    poli:[7.25,[.054,.058,.065]],
    granule:[7.25,[.058,.061,.068]],
    epaule:[7.25,[.051,.055,.062]],
    flanc:[7.25,[.045,.048,.053]],
    flancPatine:[7.25,[.047,.049,.053]],
    poussiere:[7.25,[.049,.045,.041]],
    talon:[7.25,[.040,.041,.043]],
    doublure:[7.25,[.027,.029,.032]],
    depot:[7.25,[.071,.068,.064]],
    abrasion:[7.25,[.063,.065,.069]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const d=Math.hypot(...a);return a.map(v=>v/d);};
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function hash(s,i,j){let n=(s^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b))>>>0;
    n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);return ((n^(n>>>16))>>>0)/4294967296;}
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const N=loin?24:64, demi=loin?LOD:PROFIL.map((_,j)=>j);
    const profil=demi.map(j=>({j,r:PROFIL[j][0],z:PROFIL[j][1]}));
    for(let k=demi.length-2;k>0;k--){const j=demi[k];profil.push({j,r:PROFIL[j][0],z:-PROFIL[j][1]});}
    const M=profil.length, p=[], n=[], pieces=[], parNom=Object.create(null);
    const phase=TAU*hash(s,0,0);
    const piece=nom=>{if(!parNom[nom]){const [mat,couleur]=PALETTE[nom];parNom[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(parNom[nom]);}return parNom[nom];};
    for(let i=0;i<N;i++){
      const a=i*TAU/N, c=Math.cos(a), t=Math.sin(a), rang=[];
      for(const {j,r,z} of profil){
        // Relief très faible du mélange de gomme, sans dessin de sculpture.
        const h=hash(s,i,j+(z<0?31:0));
        const amplitude=j<=5?.00115:j<=13?.00042:.00014;
        let rr=r-(loin?.3:1)*amplitude*h;
        if(j===0&&i%(N/4)===0)rr=.340;
        // Les points de largeur maximale restent à ±0,22 m.
        const zz=j===8||z===0?z:z+(loin?.3:1)*.00035*(h-.5);
        rang.push([rr*c,.340+rr*t,zz]);
      }
      p.push(rang);
    }
    // Normale centrale continue, identique même à cheval sur deux teintes.
    for(let i=0;i<N;i++){
      const rang=[];
      for(let j=0;j<M;j++)rang.push(unit(cross(sub(p[(i+1)%N][j],p[(i+N-1)%N][j]),sub(p[i][(j+1)%M],p[i][(j+M-1)%M]))));
      n.push(rang);
    }
    function teinte(i,j){
      const a=(i+.5)*TAU/N, u=profil[j],v=profil[(j+1)%M], k=(u.j+v.j)*.5;
      const signe=u.z+v.z<0?-1:1;
      const nuage=.55*Math.sin(a*7+phase+signe*.6)+.28*Math.sin(a*13-phase+k*.21)+.17*(2*hash(s,i,Math.floor(k/2))-1);
      if(k<4.5){
        if(nuage>.46)return 'granule';
        if(nuage<-.38)return 'poli';
        return 'roulement';
      }
      if(k<7)return 'epaule';
      if(k<11)return nuage>.48?'flancPatine':'flanc';
      if(k<13.5)return nuage>-.35?'poussiere':'talon';
      if(k<15.5)return 'talon';
      return 'doublure';
    }
    for(let i=0;i<N;i++)for(let j=0;j<M;j++){
      const I=(i+1)%N,J=(j+1)%M, tri=piece(teinte(i,j)).tri;
      tri.push([p[i][j],p[I][j],p[I][J],n[i][j],n[I][j],n[I][J]],
        [p[i][j],p[I][J],p[i][J],n[i][j],n[I][J],n[i][J]]);
    }
    // Inclusions de gomme et traces de frottement aplaties, enchâssées
    // dans les triangles de la carcasse (aucune texture ni plan flottant).
    if(!loin)for(let k=0;k<50;k++){
      let i=Math.floor(hash(s,k,71)*N);
      if(i%(N/4)===0||i%(N/4)===N/4-1)i=(i+2)%N;
      const cote=hash(s,k,72)<.5?-1:1, poussiere=k>=38;
      const b=poussiere?11+Math.floor(hash(s,k,73)*2):Math.floor(hash(s,k,73)*6);
      const j=cote>0?b:M-1-b, I=(i+1)%N,J=(j+1)%M;
      const a=p[i][j],bb=p[I][j],c=p[I][J];
      const u=unit(sub(bb,a)),w=unit(cross(sub(bb,a),sub(c,a))),v=cross(w,u);
      const f=.24+.12*hash(s,k,74),g=.23+.08*hash(s,k,75);
      const centre=add(a,add(mul(sub(bb,a),f),mul(sub(c,a),g)));
      const angle=(hash(s,k,76)-.5)*.8, U=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))),V=cross(w,U);
      const l=poussiere?.0012+.0016*hash(s,k,77):.003+.005*hash(s,k,77);
      const largeur=poussiere?.001+.0012*hash(s,k,78):.0008+.0018*hash(s,k,78);
      const haut=add(centre,mul(w,.00028+.00022*hash(s,k,79))),bas=add(centre,mul(w,-.00050)),q=[],norm=[];
      for(let m=0;m<6;m++){
        const t=m*TAU/6, cs=Math.cos(t), sn=Math.sin(t), r=.75+.25*hash(s,k,m+81);
        q.push(add(centre,add(mul(U,l*cs*r),mul(V,largeur*sn*r))));
        norm.push(unit(add(mul(U,cs/l),mul(V,sn/largeur))));
      }
      const tri=piece(poussiere?'depot':'abrasion').tri;
      for(let m=0;m<6;m++){const m1=(m+1)%6;tri.push([haut,q[m],q[m1],w,norm[m],norm[m1]], [bas,q[m1],q[m],mul(w,-1),norm[m1],norm[m]]);}
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.68,souplesse:0,rayon:.34,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
