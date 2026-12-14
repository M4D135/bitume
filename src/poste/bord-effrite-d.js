(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='bord-effrite-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const lerp=(a,b,t)=>a+(b-a)*t;
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Sommets partagés sur chaque surface, pli net sur les chants de rupture.
  function mesh(p,pv,faces,doux){
    const ns=pv.map(()=>[0,0,0]), normals=faces.map(f=>unit(cross(sub(pv[f[1]],pv[f[0]]),sub(pv[f[2]],pv[f[0]]))));
    faces.forEach((f,i)=>{if(doux(i))for(const j of f)ns[j]=add(ns[j],normals[i]);});
    faces.forEach((f,i)=>{const n=normals[i];p.tri.push([...f.map(j=>pv[j]),...f.map(j=>{
      if(!doux(i)||Math.hypot(...ns[j])<1e-10)return n.slice();
      const m=unit(ns[j]);return dot(m,n)>.15?m:n.slice();
    })]);});
  }
  // Prisme à section variable. Le dessous et les deux abouts ferment la pièce.
  function bande(p,rows){
    const n=rows.length,k=rows[0].length, v=rows.flat(), f=[];
    const id=(i,j)=>i*k+j, bot=(i,j)=>n*k+2*i+j;
    for(const row of rows)v.push([row[0][0],0,row[0][2]],[row[0][0],0,row[k-1][2]]);
    for(let i=0;i<n-1;i++)for(let j=0;j<k-1;j++){
      const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
      f.push([a,c,b],[a,d,c]);
    }
    const nt=f.length;
    for(let i=0;i<n-1;i++){
      const a=bot(i,0),b=bot(i+1,0),c=bot(i+1,1),d=bot(i,1);
      f.push([a,b,c],[a,c,d],[a,id(i,0),id(i+1,0)],[a,id(i+1,0),b],
        [d,id(i+1,k-1),id(i,k-1)],[d,c,id(i+1,k-1)]);
    }
    for(const i of [0,n-1]){
      const fs=[];for(let j=0;j<k-1;j++)fs.push([bot(i,0),id(i,j),id(i,j+1)]);
      fs.push([bot(i,0),id(i,k-1),bot(i,1)]);
      for(const q of fs)f.push(i===0?q.reverse():q);
    }
    mesh(p,v,f,i=>i<nt);
  }
  // Éclats anguleux, fermés, avec une cassure mate et une silhouette asymétrique.
  function fuseau(p,a,b,ring,lisse){
    const v=[a,b,...ring],f=[];
    for(let j=0;j<ring.length;j++){const k=(j+1)%ring.length;f.push([0,j+2,k+2],[1,k+2,j+2]);}
    // Oriente le volume entier : une feuille courbée peut être non convexe.
    const volume=f.reduce((s,q)=>s+dot(sub(v[q[0]],a),cross(sub(v[q[1]],a),sub(v[q[2]],a))),0);
    if(volume<0)for(const q of f)q.reverse();
    mesh(p,v,f,()=>lisse);
  }
  // Echantillonne la vraie surface triangulée (même diagonale que bande).
  function altitude(rows,x,z){
    let i=0;while(i<rows.length-2&&rows[i+1][0][0]<x)i++;
    const a=rows[i],b=rows[i+1],t=(x-a[0][0])/(b[0][0]-a[0][0]);
    for(let j=0;j<a.length-1;j++){
      const zl=lerp(a[j][2],b[j][2],t),zr=lerp(a[j+1][2],b[j+1][2],t);
      if(z<=zr||j===a.length-2){
        const zd=lerp(a[j][2],b[j+1][2],t);
        if(z<=zd)return lerp(a[j][1],b[j][1],t)+(z-zl)*(b[j+1][1]-b[j][1])/(b[j+1][2]-b[j][2]);
        return lerp(a[j+1][1],b[j+1][1],t)+(z-zr)*(a[j+1][1]-a[j][1])/(a[j+1][2]-a[j][2]);
      }
    }
    return 0;
  }
  const saisons={printemps:[[.044,.076,.018],[.077,.106,.026]],ete:[[.057,.069,.018],[.106,.094,.027]],automne:[[.040,.049,.012],[.107,.079,.023]],hiver:[[.032,.039,.012],[.093,.067,.028]]};
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:.12,rayon:2.12,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=Object.hasOwn(saisons,o.saison)?o.saison:'automne', verts=saisons[saison];
    const pieces=[],p=(nom,mat,couleur)=>{const q={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(q);return q;};
    const bitume=p('enrobe',7,[.075,.062,.055]), terre=p('terre',7,[.060,.040,.026]);
    const eclats=[p('eclats-sombres',7,[.052,.045,.040]),p('eclats-poussiereux',7,[.100,.083,.065]),p('granulats',23,[.133,.118,.100])];
    const herbes=[p('herbe-olive',27,verts[0]),p('herbe-seche',27,verts[1])];
    const mottes=p('feutrage',27,verts[0].map((c,i)=>lerp([.048,.033,.019][i],c,.38)));
    const r=rng(s^0x9e3779b1), n=loin?9:42, asph=[],sol=[];
    for(let i=0;i<n;i++){
      const fin=i===0||i===n-1, x=fin?(i===0?-2:2):-2+4*(i+.58*(r()-.5))/(n-1);
      const fade=fin?0:Math.min(1,(2-Math.abs(x))/.18);
      // Les retraits localisés sont superposés à une ondulation lente, non périodique.
      const creux=r()<.24?(.018+.055*r()):0;
      const z=fade*(.031*Math.sin(3.2*x+.7)+.043*(r()-.5)-creux);
      const y=.031+fade*(.007*(r()-.5)-.012*r()-.065*creux), h=.009+fade*.009*(r()-.5);
      asph.push([[x,.034,-.32],[x,.034+fade*.002*(r()-.5),-.19],
        [x,lerp(.034,y,.42)+fade*.006*(r()-.5),lerp(-.19,z,.76)],[x,y,z]]);
      sol.push([[x,h,z],[x,.009+fade*.012*(r()-.5),lerp(z,.65,.53)],[x,.0015,.65]]);
    }
    bande(bitume,asph);bande(terre,sol);
    function bord(x){let i=0;while(i<asph.length-2&&asph[i+1][0][0]<x)i++;const a=asph[i][3],b=asph[i+1][3];return lerp(a[2],b[2],(x-a[0])/(b[0]-a[0]));}
    function pierre(q,x,z,rx,rz,h,base,r,cotes){
      const a=r()*TAU, ring=[];
      for(let j=0;j<cotes;j++){
        const t=a+TAU*j/cotes, k=.76+.24*r();
        ring.push([x+rx*k*Math.cos(t),base+h*(.12+.22*r()),z+rz*k*Math.sin(t)]);
      }
      fuseau(q,[x,Math.max(0,base-.004),z],[x+rx*.21*(r()-.5),base+h,z+rz*.32*(r()-.5)],ring,false);
    }
    const ro=rng(s^0xc2b2ae35);
    for(let i=0;i<(loin?10:52);i++){
      const x=-1.87+3.74*(i+.8*ro())/(loin?10:52)+(!loin?.043*Math.sin(i*1.73):0), z=bord(x)+.019+.19*Math.pow(ro(),2.5);
      const w=.009+.038*Math.pow(ro(),1.7), d=w*(.52+.42*ro());
      pierre(eclats[i%7===0?2:i%3===0?1:0],x,z,w,d,.005+.39*w,altitude(sol,x,z)-.002,ro,loin?3:5);
    }
    const rg=rng(s^0x85ebca6b);
    if(!loin)for(let i=0;i<30;i++){
      const x=-1.95+3.9*rg(), z=lerp(-.29,bord(x)-.015,Math.pow(rg(),.63)), w=.004+.005*rg();
      pierre(eclats[i%3===0?1:2],x,z,w,w*(.6+.3*rg()),.0018+.0025*rg(),altitude(asph,x,z)-.001,rg,4);
    }
    const rh=rng(s^0x27d4eb2f), count=loin?8:24;
    for(let i=0;i<count;i++){
      const x=-1.86+3.72*(i+.8*rh())/count,z=.14+.42*Math.pow(rh(),.8);
      if(!loin&&i%12<7){
        const rt=rng(s^Math.imul(i+1,0x632be59b)), w=.048+.044*rt(), h=.004+.005*rt(), a=rt()*TAU, base=altitude(sol,x,z)-.003;
        const ring=Array.from({length:5},(_,k)=>{const t=a+k*TAU/5, d=w*(.73+.27*rt()), px=x+d*Math.cos(t),pz=z+.48*d*Math.sin(t);return [px,altitude(sol,px,pz)-.0006,pz];});
        fuseau(mottes,[x,Math.max(0,base-.002),z],[x+.013,base+h,z-.009],ring,true);
      }
      for(let j=0;j<(loin?2:3);j++){
        const a=rh()*TAU, dx=Math.cos(a),dz=Math.sin(a), h=.034+.060*rh(), w=.004+.0055*rh(), lean=.025+.040*rh();
        const px=x+.055*(rh()-.5),pz=z+.045*(rh()-.5), base=Math.max(0,altitude(sol,px,pz)-.002),root=[px,base,pz],tip=[px+lean*dx,base+h,pz+lean*dz];
        const mid=[px+.33*lean*dx,base+.43*h,pz+.33*lean*dz],u=[-dz*w,0,dx*w],v=[dx*.00075,-.00075*lean/h,dz*.00075];
        const ring=loin?[add(mid,u),add(mid,v),sub(mid,u)]:[add(mid,u),add(mid,v),sub(mid,u),sub(mid,v)];
        fuseau(herbes[(i+j)%3===0?1:0],root,tip,ring,true);
      }
    }
    return pieces.filter(q=>q.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
