(function(B){'use strict';B.poste=B.poste||{};
  // Quatorze feuilles d'érable sèches, sans support ni texture, en mètres.
  const NOM='feuilles-route-b';
  const TAU=Math.PI*2;
  const PALETTES={
    automne:[[.15,.096,.016],[.30,.155,.029],[.48,.26,.044],[.21,.074,.025],[.09,.049,.024],[.27,.20,.045],[.39,.12,.038],[.62,.36,.06]],
    hiver:[[.085,.047,.024],[.115,.066,.031],[.15,.081,.036],[.095,.055,.035],[.058,.039,.025],[.17,.12,.055],[.14,.067,.034],[.19,.13,.059]],
    printemps:[[.11,.095,.034],[.16,.13,.042],[.18,.19,.045],[.09,.11,.029],[.073,.052,.025],[.22,.19,.052],[.12,.14,.036],[.25,.22,.059]],
    ete:[[.075,.088,.023],[.14,.14,.036],[.24,.19,.048],[.10,.067,.029],[.073,.045,.023],[.23,.20,.043],[.13,.098,.033],[.32,.24,.055]]
  };
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 368;
  }
  function alea(g){let s=g>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales lissées par surface. Le bord d'une feuille mince est une couture
  // franche, jamais la moyenne de deux normales presque opposées.
  function surface(piece,p,faces,lisse=true){
    const normals=p.map(()=>[0,0,0]);
    const fn=faces.map(f=>unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]))));
    faces.forEach((f,i)=>f.forEach((j,k)=>{
      const a=sub(p[f[(k+1)%3]],p[j]),b=sub(p[f[(k+2)%3]],p[j]);
      normals[j]=add(normals[j],mul(fn[i],Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
    }));
    const n=normals.map(v=>Math.hypot(...v)>1e-14?unit(v):[0,1,0]);
    faces.forEach((f,i)=>piece.tri.push([...f.map(j=>p[j]),...f.map(j=>lisse&&dot(n[j],fn[i])>1e-8?n[j]:fn[i])]));
  }
  function volume(piece,p,faces,lisse=false){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length);
    surface(piece,p,faces.map(f=>dot(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])),sub(p[f[0]],c))>0?f:[f[0],f[2],f[1]]),lisse);
  }
  // Cinq lobes, sinus profonds et petites dents irrégulières. Les angles
  // restent triés : le maillage étoilé ne croise jamais son propre contour.
  const PROFIL=[[0,.72],[10,.46],[21,.51],[32,.21],[49,.42],[60,.63],[78,.43],[91,.23],[125,.41],[146,.29],[180,.34]];
  const ANCRES=[[-.48,-.17],[-.37,.12],[-.23,-.38],[-.16,-.05],[-.10,.32],[.04,-.24],[.08,.04],[.18,.40],[.29,-.44],[.33,-.12],[.45,.17],[.53,-.30],[-.43,.38],[.0,.56]];
  function contour(r){
    const p=[],largeur=.82+.33*r(),asym=(r()-.5)*.23;
    for(let i=0;i<20;i++){
      const j=i<=10?i:20-i,side=i<=10?1:-1;
      const [a,d]=PROFIL[j];
      const ang=side*a*Math.PI/180+(i===0||i===10?0:(r()-.5)*.11);
      const rad=d*(.84+.32*r());
      p.push([rad*Math.cos(ang)+asym*rad*Math.sin(ang),largeur*rad*Math.sin(ang)]);
    }
    return p;
  }
  function feuille(i,r,pieces,palette,loin){
    const p=contour(r), taille=.096+.042*r();
    const stem=[p[10][0]-.16-.06*r(),(r()-.5)*.09];
    const all=p.concat([stem]);let diam=0;
    for(const a of all)for(const b of all)diam=Math.max(diam,Math.hypot(a[0]-b[0],a[1]-b[1]));
    const s=taille/diam, a=TAU*r(), ca=Math.cos(a), sa=Math.sin(a);
    const cx=ANCRES[i][0]+.10*(r()-.5),cz=ANCRES[i][1]+.10*(r()-.5);
    const twist=(r()-.5)*.37, tilt=(r()-.5)*.18, curl=.08+.46*r(), bias=(r()-.5)*.23;
    const pli=r()<.5?-1:1, torsion=.12+.31*r();
    const heights=p.map(([x,z],k)=>{
      const pointe=k===0||k===5||k===8||k===12||k===15;
      return s*(tilt*x+twist*z+curl*(.36*x*x+.95*z*z)+bias*x*z+torsion*Math.max(0,pli*z-.18)**2+(.01+.065*r())*(pointe?1:.14));
    });
    const plane=([x,z])=>s*(tilt*x+twist*z);
    let rim,top,bottom,petiole;
    if(loin){
      rim=[0,3,5,10,15,17].map(k=>[p[k][0]*s,plane(p[k]),p[k][1]*s]);
      top=[0,s*.055,0];
    }else{
      rim=p.map(([x,z],k)=>[x*s,heights[k],z*s]);
      top=[0,s*.018,0];bottom=[0,-s*.0009,0];
      petiole=[stem[0]*s,heights[10]+s*(.012+.035*r()),stem[1]*s];
    }
    // Pétiole conique à section triangulaire (8 faces), à peine 1 mm.
    const stemPts=[];
    if(!loin){
      const base=rim[10],d=unit(sub(petiole,base)),u=unit(cross(d,[0,1,0])),v=cross(d,u);
      for(let k=0;k<2;k++)for(let j=0;j<3;j++){
        const theta=TAU*j/3,rr=k?.00022:.00055;
        stemPts.push(add(k?petiole:base,add(mul(u,rr*Math.cos(theta)),mul(v,rr*Math.sin(theta)))));
      }
    }
    const blade=rim.concat([top],loin?[]:[bottom]),ensemble=blade.concat(stemPts);
    const diameter=points=>{let d=0;for(const a of points)for(const b of points)d=Math.max(d,Math.hypot(...sub(a,b)));return d;};
    const facteur=Math.min(Math.max(1,.082/diameter(blade)),.138/diameter(ensemble));
    // Une extrémité touche exactement l'enrobé. Aucun sol fictif ni ombre peinte.
    const min=Math.min(...ensemble.map(q=>q[1]));
    const tr=q=>[cx+facteur*(q[0]*ca-q[2]*sa),facteur*(q[1]-min),cz+facteur*(q[0]*sa+q[2]*ca)];
    const piece=pieces('limbe-'+(i%8),palette[i%8],27);
    const pts=rim.concat([top]).map(tr),n=rim.length;
    const faces=Array.from({length:n},(_,k)=>[n,(k+1)%n,k]);
    surface(piece,pts,faces);
    if(loin){
      // Bord coplanaire, base triangulée depuis le pétiole ; volume fermé.
      surface(piece,pts,[[3,4,5],[3,5,0],[3,0,1],[3,1,2]]);
      return;
    }
    surface(piece,rim.concat([bottom]).map(tr),Array.from({length:n},(_,k)=>[n,k,(k+1)%n]));
    const nerv=pieces('nervures-'+(i%3),palette[(i%3)+1].map(v=>v*.65),18.125);
    volume(nerv,stemPts.map(tr),[[0,1,2],[3,5,4],[0,3,4],[0,4,1],[1,4,5],[1,5,2],[2,5,3],[2,3,0]],true);
    // Quatre nervures en fuseaux de papier, fines, à l'intérieur des triangles
    // radiaux. Les deux nervures latérales ne sont jamais parfaitement paires.
    function surLimbe(q){
      for(let j=0;j<rim.length;j++){
        const a=rim[j],b=rim[(j+1)%rim.length],det=a[0]*b[2]-a[2]*b[0];
        const u=(q[0]*b[2]-q[2]*b[0])/det,v=(a[0]*q[2]-a[2]*q[0])/det;
        if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)return [q[0],top[1]+u*(a[1]-top[1])+v*(b[1]-top[1]),q[2]];
      }
      return q;
    }
    for(const [k,f0,f1] of [[10,.06,.94],[0,.03,.87],[5,.09,.75],[15,.13,.71]]){
      const q=mix(top,rim[k],f0),e=mix(top,rim[k],f1-.08*r());
      const dir=unit(sub(e,q)),side=unit(cross(dir,[0,1,0]));
      const w=s*(k===0||k===10?.0048:.0033)*(.8+.4*r()),lift=s*.003;
      const mid=mix(q,e,.21);
      const points=[surLimbe(add(q,mul(side,w))),surLimbe(add(q,mul(side,-w))),e,add(mid,[0,lift,0])].map(tr);
      volume(nerv,points,[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[-.95,-.22],pas:3.8,souplesse:0,rayon:.77,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const palette=Object.prototype.hasOwnProperty.call(PALETTES,o.saison)?PALETTES[o.saison]:PALETTES.automne;
      const result=[],map=Object.create(null);
      const pieces=(nom,couleur,mat)=>{if(!map[nom]){map[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};result.push(map[nom]);}return map[nom];};
      for(let i=0;i<14;i++)feuille(i,alea(g^Math.imul(i+1,0x9e3779b1)),pieces,palette,loin);
      return result;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
