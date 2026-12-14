(function(B){'use strict';B.poste=B.poste||{};
  const TAU=2*Math.PI, N='sapin-neige';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 81;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Chaque composante est fermée ; normales pondérées par angle, indépendantes
  // des autres rameaux. Le volume signé corrige le sens global des faces.
  function mesh(p,v,f){
    const origin=v[0];let volume=0;
    for(const [a,b,c] of f)volume+=dot(sub(v[a],origin),cross(sub(v[b],origin),sub(v[c],origin)));
    if(volume<0)f=f.map(([a,b,c])=>[a,c,b]);
    const ns=v.map(()=>[0,0,0]), fn=[];
    for(const ids of f){const [a,b,c]=ids.map(i=>v[i]);const n=unit(cross(sub(b,a),sub(c,a)));fn.push(n);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(v[ids[(j+1)%3]],v[i]),w=sub(v[ids[(j+2)%3]],v[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}}
    const smooth=ns.map(unit);
    f.forEach((ids,j)=>{const n=fn[j];p.tri.push([...ids.map(i=>v[i]),...ids.map(i=>dot(smooth[i],n)>1e-7?smooth[i]:n)]);});
  }
  function frame(w){const u=unit(cross(Math.abs(w[1])<.98?[0,1,0]:[1,0,0],w));return [u,cross(w,u)];}
  // Tube effilé, section orthogonale à l'axe global (ou horizontale pour le tronc).
  function tube(p,centers,radii,sides,phase,horizontal,relief){
    const [u,v]=horizontal?[[1,0,0],[0,0,-1]]:frame(unit(sub(centers.at(-1),centers[0]))), pts=[], faces=[];
    for(let k=0;k<centers.length;k++)for(let j=0;j<sides;j++){
      const a=phase+j*TAU/sides, r=radii[k]*(relief?1+.10*Math.sin(3*a+.4*k)+.055*Math.cos(5*a-.2*k):1);
      pts.push(add(centers[k],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}
    for(let k=0;k<centers.length-1;k++)for(let j=0;j<sides;j++){
      const a=k*sides+j,b=k*sides+(j+1)%sides;faces.push([a,b,b+sides],[a,b+sides,a+sides]);}
    const last=(centers.length-1)*sides, lo=pts.push(centers[0])-1,hi=pts.push(centers.at(-1))-1;
    for(let j=0;j<sides;j++){const k=(j+1)%sides;faces.push([lo,k,j],[hi,last+j,last+k]);}
    mesh(p,pts,faces);
  }
  // Bouquet aiguillé : fuseau aplati, pointe distale et section dissymétrique.
  // Les axes suivent les rameaux, jamais une enveloppe conique de l'arbre.
  function spray(p,a,b,width,depth,sides,phase,belly=.43){
    const [u,v]=frame(unit(sub(b,a))), m=mix(a,b,belly), pts=[a,b],f=[];
    for(let j=0;j<sides;j++){const t=phase+j*TAU/sides;
      pts.push(add(m,add(mul(u,width*Math.cos(t)),mul(v,depth*Math.sin(t)))));}
    for(let j=0;j<sides;j++){const k=2+j,l=2+(j+1)%sides;f.push([0,l,k],[1,k,l]);}mesh(p,pts,f);
  }
  // Neige posée sur les faces supérieures des bouquets ; dessous enfoui,
  // bord irrégulier, hauteur dissymétrique. Pas de sphère blanche flottante.
  function snow(p,c,dir,len,width,height,sides,r){
    const d=unit([dir[0],0,dir[2]]),q=[-d[2],0,d[0]],pts=[add(c,[0,-height*.55,0])],f=[];
    if(sides===6){pts.push(add(c,add(mul(d,len*.29),[0,height,0])),add(c,add(mul(d,-len*.30),[0,height*.85,0])));}
    else pts.push(add(c,add(mul(d,len*.07),[0,height,0])));
    const offset=pts.length;
    for(let j=0;j<sides;j++){const a=j*TAU/sides,k=.81+.19*r();pts.push(add(c,add(add(mul(d,len*Math.cos(a)*k),mul(q,width*Math.sin(a)*k)),[0,height*(.20+.28*r()),0])));}
    for(let j=0;j<sides;j++){const k=j+offset,l=(j+1)%sides+offset,top=sides===6&&j>=2&&j<=4?2:1;f.push([0,k,l],[top,l,k]);}
    if(sides===6)f.push([offset+2,1,2],[offset+5,2,1]);
    mesh(p,pts,f);
  }
  // Point d'appui calculé sur un bouquet ; le manteau de neige l'intersecte.
  function support(a,b,width,depth,phase,sides){
    const axis=unit(sub(b,a)),[u,v]=frame(axis),m=mix(a,b,.43);let high=0;
    for(let j=0;j<sides;j++){const t=phase+j*TAU/sides;high=Math.max(high,u[1]*width*Math.cos(t)+v[1]*depth*Math.sin(t));}
    return {c:add(m,[0,high*.70,0]),axis,len:Math.hypot(...sub(b,a))*.53,width};
  }
  const palette={
    printemps:[[.027,.073,.035],[.040,.103,.047],[.069,.145,.061],[.105,.188,.075]],
    ete:[[.018,.048,.025],[.026,.071,.036],[.043,.096,.047],[.057,.115,.052]],
    automne:[[.022,.052,.029],[.031,.076,.041],[.047,.098,.050],[.065,.118,.053]],
    hiver:[[.018,.043,.028],[.027,.061,.038],[.040,.082,.048],[.054,.100,.055]]
  };
  B.poste[N]={placement:{recul:[5.5,16],pas:9,souplesse:.20,rayon:5.5,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
      const season=Object.hasOwn(palette,o.saison)?o.saison:'automne';
      const amount=typeof o.neige==='boolean'?+o.neige:typeof o.neige==='number'&&Number.isFinite(o.neige)?clamp(o.neige,0,1):season==='hiver'?1:0;
      const wind=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const parts=[], byName=Object.create(null), r0=rng(s^0x9e3779b9),phase=r0()*TAU;
      const piece=(name,mat,color)=>byName[name]||(parts.push(byName[name]={nom:'poste-'+N+'-'+name,tri:[],mat,couleur:color.slice(),groupe:N}),byName[name]);
      const wood=piece('tronc',26,[.083,.054,.034]), branches=lod===2?wood:piece('rameaux',26,[.055,.038,.023]);
      const leaf=k=>piece('aiguilles-'+k,27,palette[season][k]);
      const blanc=k=>piece('neige-'+k,7,k?[.75,.80,.83]:[.57,.65,.72]);
      const bendX=(r0()-.5)*.24,bendZ=(r0()-.5)*.24;
      const center=y=>{const t=y/16;return [bendX*t*t+.36*wind*t*t,y,bendZ*t*t];};
      const heights=lod===0?[0,.22,.75,1.8,3.8,6,8.5,11,13,14.7,15.7]:lod===1?[0,.45,3.8,8.5,13,15.7]:[0,.45,8.5,15.7];
      const radius=y=>.29*Math.pow(1-y/16,.88)*(1+.54*Math.exp(-y*4))+.012;
      tube(wood,heights.map(center),heights.map(radius),lod===0?10:lod===1?7:4,phase,true,lod!==2);
      const counts=[6,6,6,6,5,5,5,5,4,4,3];
      const layers=counts.map((_,i)=>i);
      for(const i of layers){
        const h=2.8+12.1*(1-Math.pow(1-i/10,1.18)),t=(h-2.8)/13.2, n=lod===2?3:counts[i];
        const tier=rng(s^Math.imul(i+1,0x85ebca6b)), shift=phase+i*2.39996323+(tier()-.5)*.32;
        for(let j=0;j<n;j++){
          const r=rng(s^Math.imul(i+1,0x27d4eb2d)^Math.imul(j+1,0x165667b1)), rs=rng(s^Math.imul(i+1,0x7feb352d)^Math.imul(j+1,0x846ca68b));
          const a=shift+j*TAU/n+(r()-.5)*.24, d=[Math.cos(a),0,Math.sin(a)],q=[-d[2],0,d[0]];
          const y=h+(r()-.5)*.68, root=center(y), L=(4.12*Math.pow(1-t,1.03)+.23)*(.86+.24*r());
          const point=u=>add(root,add(mul(d,L*u),add(mul(q,L*.10*Math.sin(Math.PI*u)*(r0bend)),[0,L*(.12*u-.49*u*u)-.18*amount*u*u,0])));
          const r0bend=2*r()-1, mid=point(.53),end=point(1);
          if(lod===0)tube(branches,[root,mid,end],[.078*(L/4+.22),.036*(L/4+.2),.006],4,a,false,false);
          else if(lod===1)spray(branches,root,end,.035*(L/4+.22),.035*(L/4+.22),3,a);
          const size=.56+.54*L/4.5, anchors=[];
          if(lod===0){
            // Six ramilles pennées par branche, quatre petits bouquets sur chacune.
            for(let k=0;k<3;k++)for(const sign of [-1,1]){
              const u=.26+k*.23+(sign>0?.025:0),p=point(u), len=L*(.34-.06*k)*(.9+.2*r());
              const dir=unit(add(mul(d,.63+.12*k),mul(q,sign*(.88-.14*k))));
              const tip=add(p,add(mul(dir,len),[0,-len*(.32+.24*r()),0]));
              spray(branches,p,tip,.010*size,.010*size,3,0);
              for(let m=0;m<4;m++){
                const base=mix(p,tip,.06+m*.24), az=sign*(.40-.25*m)+(r()-.5)*.45;
                const axis=unit(add(mul(dir,Math.cos(az)),mul([-dir[2],0,dir[0]],Math.sin(az))));
                const lng=(.82+.53*r())*size*(1-.09*m);
                const fin=add(base,add(mul(axis,lng),[0,-lng*(.34+.42*r()),0]));
                const w=(.19+.10*r())*size,e=(.12+.10*r())*size,rot=(r()-.5)*.85;
                spray(leaf((j+k+m+(sign>0?1:0))%4),base,fin,w,e,3,rot);
                if(m===1&&((k===0&&sign===-1)||(k===2&&sign===1)))anchors.push(support(base,fin,w,e,rot,3));
              }
            }
            for(const u of [.12,.52]){const p=point(u),b=add(point(Math.min(1,u+.43)),[0,-.18*size,0]);spray(leaf((j+i)%4),p,b,.40*size,.31*size,4,.10);}
          }else if(lod===1){
            for(let k=0;k<2;k++)for(const sign of [-1,1]){
              const p=point(.22+k*.40),b=add(p,add(mul(d,L*(.48-.12*k)),add(mul(q,sign*L*(.33-.08*k)),[0,-L*.22,0])));
              spray(leaf((i+j+k+(sign>0?1:0))%4),p,b,.54*size,.43*size,3,.18);}
            for(const u of [.12,.52]){const p=point(u),b=point(Math.min(1,u+.48));spray(leaf((i+j)%4),p,b,.58*size,.43*size,3,.15);if(u===.52)anchors.push(support(p,b,.58*size,.43*size,.15,3));}
          }else{
            const p=point(.05),b=add(end,[0,-.28*size,0]);spray(leaf((i+j)%4),p,b,1.18*size,.82*size,4,.12);anchors.push(support(p,b,1.18*size,.82*size,.12,4));
          }
          // Tirage neige indépendant : la charge infléchit légèrement les branches.
          const snowCount=lod===0?2:1;
          for(let k=0;k<snowCount;k++)if(rs()<amount){
            const a=anchors[k];
            snow(blanc((i+j+k)%2),a.c,a.axis,a.len*(.88+.20*rs()),a.width*(.84+.24*rs()),(.16+.11*rs())*size,lod===0?6:lod===1?4:3,rs);
          }
          // Cônes dressés du sapin, dans la cime (jamais pendants).
          if(lod===0&&i>=7&&i<=9&&j===0&&(season==='ete'||season==='automne')){
            const p=add(point(.43),[0,.08,0]);spray(piece('cones',26,season==='ete'?[.12,.13,.06]:[.19,.10,.045]),p,add(p,[0,.24,0]),.071,.067,6,.2);
          }
        }
      }
      const tip=center(16),p=center(13.9);
      spray(leaf(1),p,tip,lod===2?.42:.32,lod===2?.39:.29,lod===0?6:3,.12);
      if(lod!==2)for(let j=0;j<3;j++){const a=phase+j*TAU/3,b=add(center(15.15),[.34*Math.cos(a),-.08,.34*Math.sin(a)]);spray(leaf(j),center(14.75),b,.16,.12,3,.1);}
      return parts;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
